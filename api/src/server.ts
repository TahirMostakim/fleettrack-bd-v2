import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { z, ZodError } from 'zod';
import type { PoolClient } from 'pg';
import { pool, query } from './db.js';
import { bookingTransitions, nextService, roadsideTransitions, serviceFlag, validTransition, bangladeshDate, canShareCheckin } from './rules.js';

const app = express();
const http = createServer(app);
const origin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const port = Number(process.env.PORT || 4000);
const secret = process.env.JWT_SECRET || '';
if (secret.length < 32) throw new Error('JWT_SECRET must contain at least 32 characters.');
app.use(helmet());
app.use(cors({ origin, credentials: true }));
app.use(express.json({ limit: '64kb' }));
app.use(cookieParser());
// Cookie-authenticated mutations require JSON and reject cross-site browser requests.
// Same-origin Codespaces/Vite proxy requests remain supported.
app.use('/api',(req,res,next)=>{
  if(['GET','HEAD','OPTIONS'].includes(req.method))return next();
  const supplied=req.get('origin');
  const fetchSite=req.get('sec-fetch-site');
  if((fetchSite==='cross-site' && supplied!==origin) ||
    (process.env.NODE_ENV==='production' && supplied && supplied!==origin))
    return res.status(403).json({error:'Cross-site request rejected'});
  if(!/^application\/json(?:\s*;|$)/i.test(req.get('content-type')||''))return res.status(415).json({error:'JSON request required'});
  next();
});
const io = new Server(http, { cors: { origin, credentials: true } });

type Identity = { id: string; role: 'dealer' | 'customer'; full_name: string };
type AuthRequest = Request & { identity?: Identity };
const today = bangladeshDate;
const inputText = (min = 1) => z.string().trim().min(min);
const idText = z.string().uuid();
const category = z.enum(['Car','Motorcycle','CNG','Truck','Bus']);
const price = z.coerce.number().finite().min(0);
const integer = z.coerce.number().int().min(0);
const nullableInt = z.union([z.coerce.number().int().positive(),z.null()]).optional();
const dateInput = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const optionalDate = z.union([dateInput,z.null()]).optional();

function problem(code: number, message: string): never { const err = new Error(message) as Error & { status: number }; err.status = code; throw err; }
const ensure = (ok: unknown, code: number, message: string): void => { if (!ok) problem(code,message); };
const getId = (req: AuthRequest) => { ensure(req.identity,401,'Please sign in'); return req.identity!; };
const isDealer = (req: AuthRequest) => getId(req).role === 'dealer';
const requireDealer = (req: Request, _res: Response, next: NextFunction) => { try { ensure(isDealer(req as AuthRequest),403,'Dealer access required'); next(); } catch(e) { next(e); } };
const format = (s: unknown) => s instanceof Date ? s.toISOString().slice(0,10) : typeof s === 'string' ? s.slice(0,10) : '';
const identityFromToken = (token?: string) => {
  if (!token) return null;
  try { const d = jwt.verify(token,secret) as Identity; return d && ['dealer','customer'].includes(d.role) ? d : null; } catch { return null; }
};
const sessionCookie='ft_session_v2';
const cookieOptions={httpOnly:true,sameSite:'lax' as const,secure:process.env.NODE_ENV==='production',path:'/'};
async function verifiedIdentity(token?:string):Promise<Identity|null>{
  const claims=identityFromToken(token);
  if(!claims||!idText.safeParse(claims.id).success)return null;
  const account=(await query('SELECT id,role,full_name FROM users WHERE id=$1',[claims.id])).rows[0];
  // A stale role claim never grants permissions after an account role changes.
  return account&&account.role===claims.role?account as Identity:null;
}
app.use('/api', async (req: Request, res, next) => {
  res.setHeader('Cache-Control','no-store, private');
  if(req.path==='/auth/login'||req.path==='/health')return next();
  const identity=await verifiedIdentity(req.cookies?.[sessionCookie]);
  const expected=req.get('X-FleetTrack-Account');
  if(expected&&(!identity||expected!==identity.id+':'+identity.role))
    return res.status(401).json({error:'Your session changed. Please sign in again.'});
  (req as AuthRequest).identity=identity||undefined;
  next();
});
const authenticated = (req: Request, _res: Response, next: NextFunction) => { try { getId(req as AuthRequest); next(); } catch(e) { next(e); } };

async function notice(to: string, key: string, title: string, body: string, db: PoolClient | typeof pool = pool) {
  await db.query('INSERT INTO notifications(recipient_id,event_key,title,body) VALUES($1,$2,$3,$4) ON CONFLICT(recipient_id,event_key) DO NOTHING', [to,key,title,body]);
}
async function notifyDealers(key: string, title: string, body: string, db: PoolClient | typeof pool = pool) {
  const { rows } = await db.query("SELECT id FROM users WHERE role='dealer'");
  for (const dealer of rows) await notice(dealer.id,key,title,body,db);
}
function broadcast(users: string[] = []) {
  for(const uid of users) io.to('user:'+uid).emit('records:changed');
  io.to('dealers').emit('records:changed');
}
async function transaction<T>(operation: (db: PoolClient)=>Promise<T>): Promise<T> {
  const db = await pool.connect();
  try { await db.query('BEGIN'); const result=await operation(db); await db.query('COMMIT'); return result; }
  catch(e){ await db.query('ROLLBACK'); throw e; } finally { db.release(); }
}
async function vehicleAccess(id: string,user: Identity,db: PoolClient | typeof pool = pool) {
  const {rows}=await db.query('SELECT * FROM vehicles WHERE id=$1',[id]);
  const v=rows[0]; ensure(v,404,'Vehicle not found');
  ensure(user.role==='dealer' || v.customer_id===user.id,403,'Not your vehicle'); return v;
}

const limiter = new Map<string,{attempts:number;until:number}>();
app.post('/api/auth/login', async(req,res)=>{
  const address = req.ip || 'unknown'; const state = limiter.get(address);
  if(state && state.until>Date.now() && state.attempts>=10) problem(429,'Too many login attempts. Try later.');
  const data=z.object({email:z.string().trim().email(),password:z.string().min(1),role:z.enum(['dealer','customer'])}).parse(req.body);
  const {rows}=await query('SELECT id,full_name,role,email,password_hash FROM users WHERE email=lower($1)',[data.email]);
  const account=rows[0];
  if (!account || !await bcrypt.compare(data.password,account.password_hash)) {
    const active=state&&state.until>Date.now()?state:{attempts:0,until:Date.now()+15*60*1000};
    active.attempts++; limiter.set(address,active);
    problem(401,'Invalid email or password');
  }
  limiter.delete(address);
  ensure(account.role===data.role,403,'This account belongs to the other workspace. Select the correct account type.');
  const user:Identity={id:account.id,role:account.role,full_name:account.full_name};
  const token=jwt.sign(user,secret,{expiresIn:'8h'});
  res.clearCookie('ft_session',cookieOptions);
  res.cookie(sessionCookie,token,{...cookieOptions,maxAge:8*60*60*1000});
  res.json({user});
});
app.post('/api/auth/logout',(_req,res)=>{res.clearCookie(sessionCookie,cookieOptions);res.clearCookie('ft_session',cookieOptions);res.json({ok:true});});
app.get('/api/health',async(_req,res)=>{await query('SELECT 1');res.json({status:'ok',database:'connected'});});
app.get('/api/me',authenticated,(req,res)=>res.json({user:getId(req as AuthRequest)}));
app.patch('/api/me/profile',requireDealer,async(req,res)=>{
  const {full_name}=z.object({full_name:z.string().trim().min(2).max(80)}).parse(req.body);
  const user=getId(req as AuthRequest);
  const {rows}=await query("UPDATE users SET full_name=$2 WHERE id=$1 AND role='dealer' RETURNING id,full_name,role",
    [user.id,full_name]);
  ensure(rows[0],404,'Dealer profile not found');
  res.json({user:rows[0]});
});

async function syncReminders(user:Identity) {
  const {rows:vs}=await query("SELECT v.*,u.id AS owner_id FROM vehicles v LEFT JOIN users u ON u.id=v.customer_id WHERE $1='dealer' OR v.customer_id=$2",[user.role,user.id]);
  const {rows:ds}=await query(`SELECT d.*,v.customer_id,v.make,v.model FROM documents d JOIN vehicles v ON v.id=d.vehicle_id WHERE $1='dealer' OR v.customer_id=$2`,[user.role,user.id]);
  const dealers = user.role==='dealer' ? (await query("SELECT id FROM users WHERE role='dealer'")).rows.map(r=>r.id) : [];
  for (const v of vs) {
    if (v.cleaning_interval_days && v.last_cleaned_at) {
      const last=format(v.last_cleaned_at);
      const age=Math.floor((Date.parse(today()+'T00:00:00Z')-Date.parse(last+'T00:00:00Z'))/86400000);
      if (age>=v.cleaning_interval_days) {
        const key=`cleaning:${v.id}:${last}:${v.cleaning_interval_days}`;
        const recipients=user.role==='dealer'?dealers:[];
        if(v.owner_id)recipients.push(v.owner_id);
        for(const id of new Set(recipients))await notice(id,key,'Cleaning reminder',`${v.make} ${v.model} is due for cleaning.`);
      }
    }
    if (!v.next_service_date && v.next_service_mileage==null) continue;
    const flag=serviceFlag({next_service_date:format(v.next_service_date)||null,next_service_mileage:v.next_service_mileage,mileage:v.mileage},today());
    if(flag==='ok') continue;
    const key=`service:${v.id}:${format(v.next_service_date)}:${v.next_service_mileage}:${flag}`;
    const recipients=user.role==='dealer'?dealers:[];
    if(v.owner_id)recipients.push(v.owner_id);
    for(const id of new Set(recipients)) await notice(id,key,flag==='overdue'?'Service overdue':'Service approaching',`${v.make} ${v.model} needs scheduled maintenance.`);
  }
  for(const d of ds) {
    if (!d.expires_on)continue;
    const remain=Math.ceil((Date.parse(format(d.expires_on)+'T00:00:00Z')-Date.parse(today()+'T00:00:00Z'))/86400000);
    if(remain>30)continue;
    const key=`document:${d.id}:${format(d.expires_on)}:${remain<0?'expired':'soon'}`;
    const recipients=user.role==='dealer'?dealers:[]; if(d.customer_id)recipients.push(d.customer_id);
    for(const id of new Set(recipients))await notice(id,key,remain<0?'Document expired':'Document expiry approaching',`${d.document_type}: ${d.make} ${d.model}`);
  }
}

app.use('/api', (req,res,next)=>{if(req.path.startsWith('/auth/')||req.path==='/health'||req.path==='/me')return next();authenticated(req,res,next);});

app.get('/api/overview',async(req,res)=>{
  const user=getId(req as AuthRequest);
  await syncReminders(user);
  const scope=user.role==='dealer'?[]:[user.id];
  const condition=user.role==='dealer'?'':' WHERE customer_id=$1';
  const vehicles=(await query(`SELECT * FROM vehicles${condition} ORDER BY created_at DESC`,scope)).rows;
  if(process.env.NODE_ENV==='production')for(const v of vehicles)v.demo_route=null;
  const checkins=(await query(`SELECT c.vehicle_id,c.latitude,c.longitude,c.accuracy_m,c.shared_at,v.make,v.model
    FROM vehicle_checkins c JOIN vehicles v ON v.id=c.vehicle_id
    WHERE v.gps_consent=true AND v.customer_id=c.owner_id
      AND c.shared_at>now()-interval '24 hours' ${user.role==='dealer'?'':'AND c.owner_id=$1'}
    ORDER BY c.shared_at DESC`,scope)).rows;
  const bookings=(await query(`SELECT b.*,v.make,v.model,c.name AS center_name,t.name AS technician_name FROM service_bookings b JOIN vehicles v ON b.vehicle_id=v.id JOIN service_centers c ON c.id=b.center_id LEFT JOIN technicians t ON t.id=b.technician_id ${user.role==='dealer'?'':'WHERE b.customer_id=$1'} ORDER BY b.created_at DESC`,scope)).rows;
  const requests=(await query(`
    SELECT r.*,v.make,v.model,t.name AS technician_name,t.phone AS technician_phone
      ${user.role==='dealer'?',owner.full_name AS customer_name,owner.phone AS customer_phone':''}
    FROM roadside_requests r
    JOIN vehicles v ON r.vehicle_id=v.id
    JOIN users owner ON owner.id=r.customer_id
    LEFT JOIN technicians t ON t.id=r.technician_id
    ${user.role==='dealer'?'':'WHERE r.customer_id=$1'}
    ORDER BY r.created_at DESC
  `,scope)).rows;
  const services=(await query(`SELECT s.*,v.make,v.model FROM service_records s JOIN vehicles v ON v.id=s.vehicle_id ${user.role==='dealer'?'':'WHERE v.customer_id=$1'} ORDER BY s.completed_on DESC LIMIT 100`,scope)).rows;
  const documents=(await query(`SELECT d.*,v.make,v.model FROM documents d JOIN vehicles v ON v.id=d.vehicle_id ${user.role==='dealer'?'':'WHERE v.customer_id=$1'} ORDER BY d.expires_on NULLS LAST`,scope)).rows;
  const centers=(await query('SELECT * FROM service_centers ORDER BY name')).rows;
  const packages=(await query('SELECT p.*,c.name AS center_name FROM service_packages p JOIN service_centers c ON c.id=p.center_id ORDER BY c.name,p.name')).rows;
  const technicians=user.role==='dealer' ? (await query(`SELECT t.*,c.name AS center_name,
    (EXISTS(SELECT 1 FROM roadside_requests r WHERE r.technician_id=t.id AND r.status NOT IN ('completed','cancelled')) OR EXISTS(SELECT 1 FROM service_bookings b WHERE b.technician_id=t.id AND b.status NOT IN ('completed','cancelled'))) AS busy
    FROM technicians t JOIN service_centers c ON c.id=t.center_id ORDER BY t.name`)).rows : [];
  const sales=user.role==='dealer' ? (await query('SELECT s.*,v.make,v.model,u.full_name AS customer_name FROM sales s JOIN vehicles v ON v.id=s.vehicle_id JOIN users u ON u.id=s.customer_id ORDER BY s.sold_at DESC')).rows : [];
  const customers=user.role==='dealer' ? (await query("SELECT id,full_name,email,phone FROM users WHERE role='customer' ORDER BY full_name")).rows : [];
  const notifications=(await query('SELECT * FROM notifications WHERE recipient_id=$1 ORDER BY created_at DESC LIMIT 80',[user.id])).rows;
  // Aggregate complete financial history, not the 100-row service-history display.
  // Each completed service is counted once; booking and roadside charge tables are not summed again.
  const revenue=user.role==='dealer'?(await query(`
    WITH ledger AS (
      SELECT to_char(sold_at,'YYYY-MM') AS month, sale_price AS sale_total, 0::numeric AS service_total, 0::numeric AS roadside_total, 1 AS sale_count, 0 AS service_count FROM sales
      UNION ALL
      SELECT to_char(completed_on,'YYYY-MM'),0::numeric,
        CASE WHEN roadside_request_id IS NULL THEN cost ELSE 0 END,
        CASE WHEN roadside_request_id IS NOT NULL THEN cost ELSE 0 END,0,1 FROM service_records
    )
    SELECT month,SUM(sale_total) AS sale_total,SUM(service_total) AS service_total,SUM(roadside_total) AS roadside_total,
      SUM(sale_count) AS sale_count,SUM(service_count) AS service_count FROM ledger GROUP BY month ORDER BY month DESC
  `)).rows:[];
  res.json({vehicles,bookings,requests,services,documents,centers,packages,technicians,sales,customers,notifications,revenue,checkins,account:{id:user.id,role:user.role}});
});

app.post('/api/customers',requireDealer,async(req,res)=>{
  const data=z.object({full_name:inputText(),email:z.string().email(),phone:inputText(5),password:z.string().min(10)}).parse(req.body);
  const hash=await bcrypt.hash(data.password,12);
  const {rows}=await query("INSERT INTO users(full_name,email,phone,password_hash,role) VALUES($1,lower($2),$3,$4,'customer') RETURNING id,full_name,email,phone",[data.full_name,data.email,data.phone,hash]);
  broadcast();res.status(201).json(rows[0]);
});
app.post('/api/vehicles',requireDealer,async(req,res)=>{
  const data=z.object({make:inputText(),model:inputText(),category,year:z.coerce.number().int().min(1950).max(2100).optional(),
    registration_number:z.string().trim().optional(),chassis_number:inputText(4),engine_number:inputText(),mileage:integer,
    service_interval_km:nullableInt,service_interval_months:nullableInt,cleaning_interval_days:nullableInt,
    last_service_date:optionalDate,last_service_mileage:integer.optional(),gps_device_id:z.string().trim().optional()}).parse(req.body);
  ensure(data.last_service_mileage===undefined || data.last_service_mileage<=data.mileage,400,'Last-service odometer cannot exceed current odometer');
  const initial=data.last_service_date ? nextService(data.last_service_date,data.last_service_mileage??data.mileage,
    data.service_interval_months??null,data.service_interval_km??null) : {nextServiceDate:null,nextServiceMileage:null};
  const {rows}=await query(`INSERT INTO vehicles(make,model,category,year,registration_number,chassis_number,engine_number,mileage,
    service_interval_km,service_interval_months,cleaning_interval_days,last_service_date,last_service_mileage,next_service_date,next_service_mileage,gps_device_id)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING *`,[
    data.make,data.model,data.category,data.year||null,data.registration_number||null,data.chassis_number,data.engine_number,data.mileage,
    data.service_interval_km??null,data.service_interval_months??null,data.cleaning_interval_days??null,
    data.last_service_date??null,data.last_service_mileage??null,initial.nextServiceDate,initial.nextServiceMileage,data.gps_device_id||null]);
  broadcast();res.status(201).json(rows[0]);
});
app.post('/api/vehicles/:id/sale',requireDealer,async(req,res)=>{
  const data=z.object({customer_id:idText,invoice_number:inputText(),sale_price:price,sold_at:dateInput,delivered_at:optionalDate}).parse(req.body);
  const result=await transaction(async db=>{
    const {rows}=await db.query('SELECT * FROM vehicles WHERE id=$1 FOR UPDATE',[req.params.id]);
    ensure(rows[0],404,'Vehicle not found');ensure(rows[0].status==='in_stock',409,'Vehicle already sold');
    const customer=(await db.query("SELECT id FROM users WHERE id=$1 AND role='customer'",[data.customer_id])).rows[0];
    ensure(customer,400,'Select an existing customer');
    await db.query("UPDATE vehicles SET status='sold',customer_id=$2,gps_consent=false WHERE id=$1",[req.params.id,data.customer_id]);
    const {rows: sales}=await db.query(`INSERT INTO sales(vehicle_id,customer_id,invoice_number,sale_price,sold_at,delivered_at,recorded_by)
      VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`,[req.params.id,data.customer_id,data.invoice_number,data.sale_price,data.sold_at,data.delivered_at??null,getId(req as AuthRequest).id]);
    await notice(data.customer_id,`sale:${req.params.id}`,'Vehicle linked to your account',`${rows[0].make} ${rows[0].model} was registered under your ownership.`,db);
    return sales[0];
  });broadcast([data.customer_id]);res.status(201).json(result);
});
app.patch('/api/vehicles/:id/registration',requireDealer,async(req,res)=>{
  const {registration_number}=z.object({registration_number:z.string().trim().min(1).max(80)}).parse(req.body);
  const {rows}=await query('UPDATE vehicles SET registration_number=$2 WHERE id=$1 RETURNING *',[req.params.id,registration_number]);
  ensure(rows[0],404,'Vehicle not found');
  broadcast(rows[0].customer_id?[rows[0].customer_id]:[]);res.json(rows[0]);
});
app.patch('/api/vehicles/:id/mileage',requireDealer,async(req,res)=>{
  const {mileage}=z.object({mileage:integer}).parse(req.body);
  const {rows}=await query('UPDATE vehicles SET mileage=$2 WHERE id=$1 AND $2>=mileage RETURNING *',[req.params.id,mileage]);
  ensure(rows[0],400,'Mileage cannot decrease or vehicle not found');
  broadcast(rows[0].customer_id?[rows[0].customer_id]:[]);res.json(rows[0]);
});
app.patch('/api/vehicles/:id/missing',async(req,res)=>{
  const user=getId(req as AuthRequest);const data=z.object({reported_missing:z.boolean()}).parse(req.body);
  const v=await vehicleAccess(req.params.id,user);
  const {rows}=await query('UPDATE vehicles SET reported_missing=$2 WHERE id=$1 RETURNING id,reported_missing',[v.id,data.reported_missing]);
  if(data.reported_missing)await notifyDealers(`missing:${v.id}:${today()}`,'Vehicle reported missing',`${v.make} ${v.model} has been reported missing. Review ownership and any authorized tracking provider.`);
  if(!data.reported_missing&&v.customer_id)await notice(v.customer_id,`missing:${v.id}:cleared:${today()}`,'Missing-vehicle report cleared',`${v.make} ${v.model}: the report is no longer active.`);
  broadcast(v.customer_id?[v.customer_id]:[]);res.json(rows[0]);
});
app.patch('/api/vehicles/:id/consent',async(req,res)=>{
  const user=getId(req as AuthRequest);const data=z.object({consent:z.boolean()}).parse(req.body);
  const id=idText.parse(req.params.id);
  const result=await transaction(async db=>{
    const v=(await db.query('SELECT * FROM vehicles WHERE id=$1 FOR UPDATE',[id])).rows[0];
    ensure(v,404,'Vehicle not found');
    ensure(user.role==='customer'&&v.customer_id===user.id,403,'Only owner can manage consent');
    const row=(await db.query('UPDATE vehicles SET gps_consent=$2 WHERE id=$1 RETURNING id,gps_consent',[id,data.consent])).rows[0];
    if(!data.consent)await db.query('DELETE FROM vehicle_checkins WHERE vehicle_id=$1',[id]);
    return row;
  });
  broadcast([user.id]);res.json(result);
});
app.post('/api/vehicles/:id/checkin',async(req,res)=>{
  const user=getId(req as AuthRequest);
  const id=idText.parse(req.params.id);
  const data=z.object({latitude:z.number().finite().min(-90).max(90),
    longitude:z.number().finite().min(-180).max(180),accuracy_m:z.number().finite().min(0).max(100000)}).parse(req.body);
  const row=await transaction(async db=>{
    const v=(await db.query('SELECT * FROM vehicles WHERE id=$1 FOR UPDATE',[id])).rows[0];
    ensure(v,404,'Vehicle not found');
    ensure(canShareCheckin(user,v),403,'Owner location sharing permission required');
    return (await db.query(`INSERT INTO vehicle_checkins(vehicle_id,owner_id,latitude,longitude,accuracy_m)
      VALUES($1,$2,$3,$4,$5) ON CONFLICT(vehicle_id) DO UPDATE SET owner_id=EXCLUDED.owner_id,
      latitude=EXCLUDED.latitude,longitude=EXCLUDED.longitude,accuracy_m=EXCLUDED.accuracy_m,shared_at=now()
      RETURNING vehicle_id,shared_at`,[id,user.id,data.latitude,data.longitude,data.accuracy_m])).rows[0];
  });
  broadcast([user.id]);res.status(201).json(row);
});
app.delete('/api/vehicles/:id/checkin',async(req,res)=>{
  const user=getId(req as AuthRequest);
  const id=idText.parse(req.params.id);
  const v=await vehicleAccess(id,user);
  ensure(user.role==='customer'&&v.customer_id===user.id,403,'Only owner can remove check-in');
  await query('DELETE FROM vehicle_checkins WHERE vehicle_id=$1 AND owner_id=$2',[id,user.id]);
  broadcast([user.id]);res.json({ok:true});
});
app.post('/api/centers',requireDealer,async(req,res)=>{
  const data=z.object({name:inputText(),address:inputText(),phone:inputText(),opening_hours:z.string().default(''),
    latitude:z.coerce.number().min(-90).max(90).optional(),longitude:z.coerce.number().min(-180).max(180).optional()}).parse(req.body);
  const {rows}=await query('INSERT INTO service_centers(name,address,phone,opening_hours,latitude,longitude) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',[
    data.name,data.address,data.phone,data.opening_hours,data.latitude??null,data.longitude??null]);io.emit('records:changed');res.status(201).json(rows[0]);
});
app.post('/api/packages',requireDealer,async(req,res)=>{
  const data=z.object({center_id:idText,name:inputText(),category,labour_cost:price,parts_estimate:price}).parse(req.body);
  const {rows}=await query('INSERT INTO service_packages(center_id,name,category,labour_cost,parts_estimate) VALUES($1,$2,$3,$4,$5) RETURNING *',
    [data.center_id,data.name,data.category,data.labour_cost,data.parts_estimate]);
  io.emit('records:changed');res.status(201).json(rows[0]);
});
app.post('/api/technicians',requireDealer,async(req,res)=>{
  const data=z.object({name:inputText(),phone:inputText(),center_id:idText,categories:z.array(category).min(1),specialty:z.string().trim().max(120).default('General maintenance'),mobile_team:z.boolean().default(false)}).parse(req.body);
  const {rows}=await query('INSERT INTO technicians(name,phone,center_id,categories,specialty,mobile_team) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',[data.name,data.phone,data.center_id,data.categories,data.specialty,data.mobile_team]);
  broadcast();res.status(201).json(rows[0]);
});
app.post('/api/bookings',async(req,res)=>{
  const user=getId(req as AuthRequest);ensure(user.role==='customer',403,'Customer booking only');
  const data=z.object({vehicle_id:idText,center_id:idText,service_type:inputText(),requested_date:dateInput,requested_mileage:z.number().int().min(0).max(2147483647),notes:z.string().default('')}).parse(req.body);
  ensure(data.requested_date>=today(),400,'Booking date must not be in the past');
  const row=await transaction(async db=>{
    const v=(await db.query('SELECT * FROM vehicles WHERE id=$1 FOR UPDATE',[data.vehicle_id])).rows[0];
    ensure(v&&v.customer_id===user.id&&v.status==='sold',403,'Choose your own purchased vehicle');
    ensure(data.requested_mileage>=v.mileage,400,'Reported mileage cannot be lower than the recorded mileage');
    const exists=(await db.query("SELECT id FROM service_bookings WHERE vehicle_id=$1 AND status NOT IN ('completed','cancelled')",[v.id])).rows[0];
    ensure(!exists,409,'An open service booking already exists for this vehicle');
    return (await db.query(`INSERT INTO service_bookings(vehicle_id,customer_id,center_id,service_type,requested_date,notes,requested_mileage)
      VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`,[v.id,user.id,data.center_id,data.service_type,data.requested_date,data.notes,data.requested_mileage])).rows[0];
  });
  await notifyDealers('booking:'+row.id+':new','New service booking','Booking '+row.id.slice(0,8)+' requires confirmation.');
  broadcast([user.id]);res.status(201).json(row);
});
app.post('/api/workshop/intake',requireDealer,async(req,res)=>{
  const data=z.object({vehicle_id:idText,center_id:idText,service_type:inputText(),notes:z.string().default(''),intake_mileage:integer}).parse(req.body);
  const result=await transaction(async db=>{
    const v=(await db.query('SELECT * FROM vehicles WHERE id=$1 FOR UPDATE',[data.vehicle_id])).rows[0];
    ensure(v&&v.customer_id,400,'Choose a sold vehicle linked to a customer');
    ensure(data.intake_mileage>=v.mileage,400,'Odometer cannot decrease');
    const exists=(await db.query("SELECT id FROM service_bookings WHERE vehicle_id=$1 AND status NOT IN ('completed','cancelled')",[v.id])).rows[0];
    ensure(!exists,409,'Vehicle already has an open service booking; use that booking');
    await db.query('UPDATE vehicles SET mileage=$2 WHERE id=$1',[v.id,data.intake_mileage]);
    const row=(await db.query(`INSERT INTO service_bookings(vehicle_id,customer_id,center_id,service_type,requested_date,confirmed_date,status,notes,checked_in_at,intake_mileage)
       VALUES($1,$2,$3,$4,$5,$5,'confirmed',$6,now(),$7) RETURNING *`,[v.id,v.customer_id,data.center_id,data.service_type,today(),data.notes,data.intake_mileage])).rows[0];
    await notice(v.customer_id,'booking:'+row.id+':intake','Vehicle checked in','Your vehicle has arrived at the workshop.',db);
    return row;
  });broadcast([result.customer_id]);res.status(201).json(result);
});
app.patch('/api/bookings/:id',requireDealer,async(req,res)=>{
  const data=z.object({status:z.enum(['pending','confirmed','in_progress','completed','cancelled']),confirmed_date:optionalDate,
    final_charge:z.union([price,z.null()]).optional(),notes:z.string().optional(),technician_id:z.union([idText,z.null()]).optional(),check_in:z.boolean().optional(),intake_mileage:integer.optional(),quality_checked:z.boolean().optional()}).parse(req.body);
  const outcome=await transaction(async db=>{
    const current=(await db.query('SELECT * FROM service_bookings WHERE id=$1 FOR UPDATE',[req.params.id])).rows[0];ensure(current,404,'Booking not found');
    ensure(validTransition(bookingTransitions,current.status,data.status),409,'Invalid booking status transition');
    ensure(!['completed','cancelled'].includes(current.status),409,'Closed workshop jobs cannot be changed');
    const technician=['completed','cancelled'].includes(data.status)?current.technician_id:data.technician_id===undefined?current.technician_id:data.technician_id;
    const checkedIn=current.checked_in_at||data.check_in===true;
    const quality=data.quality_checked??current.quality_checked;
    const v=(await db.query('SELECT * FROM vehicles WHERE id=$1 FOR UPDATE',[current.vehicle_id])).rows[0];
    if(data.status==='completed')ensure(current.status==='in_progress',409,'Start work before completing it');
    if(data.check_in&&!current.checked_in_at){
      ensure(data.intake_mileage!==undefined&&data.intake_mileage>=v.mileage,400,'Enter the actual intake odometer (not less than current)');
      ensure(['confirmed','in_progress'].includes(data.status),400,'Confirm booking before check-in');
      await db.query('UPDATE vehicles SET mileage=$2 WHERE id=$1',[v.id,data.intake_mileage]);
    }
    if(technician&&!['completed','cancelled'].includes(data.status)){
      ensure(checkedIn,400,'Check in the vehicle before assigning a mechanic');
      const t=(await db.query('SELECT * FROM technicians WHERE id=$1 FOR UPDATE',[technician])).rows[0];
      ensure(t&&t.enabled&&(!t.mobile_team||technician===current.technician_id)&&t.center_id===current.center_id&&t.categories.includes(v.category),400,'Select an available mechanic at this workshop who supports the vehicle');
      const busy=(await db.query(`SELECT id FROM service_bookings WHERE technician_id=$1 AND id<>$2 AND status NOT IN ('completed','cancelled')
        UNION ALL SELECT id FROM roadside_requests WHERE technician_id=$1 AND status NOT IN ('completed','cancelled')`,[technician,current.id])).rows[0];
      ensure(!busy,409,'Mechanic already assigned to another job');
    }
    if(data.status==='in_progress')ensure(checkedIn&&technician,400,'Check in and assign a mechanic before starting work');
    if(data.status==='completed'){ensure(quality,400,'Confirm the final quality check before completing');ensure(checkedIn&&technician,400,'Check-in and mechanic assignment are required before completion');}
    const confirmed=(data.confirmed_date ?? format(current.confirmed_date)) || null;
    const charge=data.final_charge??current.final_charge;
    if(data.status==='confirmed') ensure(confirmed,400,'Confirm a service date');
    if(data.status==='completed') ensure(charge!=null,400,'Final charge is required');
    const {rows}=await db.query(`UPDATE service_bookings SET status=$2,confirmed_date=$3,final_charge=$4,notes=$5,technician_id=$6,
      checked_in_at=CASE WHEN $7 THEN COALESCE(checked_in_at,now()) ELSE checked_in_at END,
      intake_mileage=CASE WHEN $7 AND checked_in_at IS NULL THEN $8 ELSE intake_mileage END,
      started_at=CASE WHEN $2='in_progress' THEN COALESCE(started_at,now()) ELSE started_at END,
      finished_at=CASE WHEN $2='completed' THEN now() ELSE finished_at END,quality_checked=$9,updated_at=now() WHERE id=$1 RETURNING *`,
      [req.params.id,data.status,confirmed,charge,data.notes??current.notes,technician,Boolean(data.check_in),data.intake_mileage??null,quality]);
    if(technician&&technician!==current.technician_id)await notice(current.customer_id,'booking:'+current.id+':mechanic:'+technician,'Mechanic assigned','A workshop mechanic has been assigned to your vehicle.',db);
    if(data.check_in&&!current.checked_in_at)await notice(current.customer_id,'booking:'+current.id+':intake','Vehicle checked in','Your vehicle has arrived at the workshop.',db);
    if(current.status!==data.status) {
      await notice(current.customer_id,`booking:${current.id}:${data.status}`,'Service booking updated',`Booking is now ${data.status.replace('_',' ')}.`,db);
      if(data.status==='completed') {
        const v=(await db.query('SELECT * FROM vehicles WHERE id=$1 FOR UPDATE',[current.vehicle_id])).rows[0];
        await db.query(`INSERT INTO service_records(vehicle_id,booking_id,completed_on,mileage,service_type,center_id,cost,notes)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(booking_id) DO NOTHING`,
          [v.id,current.id,today(),v.mileage,current.service_type,current.center_id,charge,data.notes??current.notes]);
        if(!/clean|wash/i.test(current.service_type)) {
          await db.query('UPDATE notifications SET is_read=true WHERE event_key LIKE $1',[`service:${v.id}:%`]);
          const next=nextService(today(),v.mileage,v.service_interval_months,v.service_interval_km);
          await db.query('UPDATE vehicles SET last_service_date=$2,last_service_mileage=$3,next_service_date=$4,next_service_mileage=$5 WHERE id=$1',
            [v.id,today(),v.mileage,next.nextServiceDate,next.nextServiceMileage]);
        } else {
          await db.query('UPDATE notifications SET is_read=true WHERE event_key LIKE $1',[`cleaning:${v.id}:%`]);
          await db.query('UPDATE vehicles SET last_cleaned_at=$2 WHERE id=$1',[v.id,today()]);
        }
      }
    }
    return rows[0];
  });broadcast([outcome.customer_id]);res.json(outcome);
});
app.post('/api/roadside',async(req,res)=>{
  const user=getId(req as AuthRequest);ensure(user.role==='customer',403,'Customer request only');
  const data=z.object({vehicle_id:idText,problem:inputText(),details:z.string().trim().default(''),address:z.string().trim().default(''),
    callback_phone:z.string().trim().max(32).default(''),
    latitude:z.number().min(-90).max(90).optional(),longitude:z.number().min(-180).max(180).optional()}).parse(req.body);
  const callback=data.callback_phone.replace(/[\s()-]/g,'');
  ensure(!data.callback_phone||/^\+?\d{7,15}$/.test(callback),400,'Enter a valid callback phone number');
  ensure((data.latitude!==undefined)===(data.longitude!==undefined),400,'Provide both latitude and longitude');
  ensure(data.address || data.latitude!==undefined,400,'Share a location or enter an address');

  const request=await transaction(async db=>{
    await vehicleAccess(data.vehicle_id,user,db);
    const existing=(await db.query("SELECT id FROM roadside_requests WHERE vehicle_id=$1 AND status NOT IN ('completed','cancelled')",[data.vehicle_id])).rows[0];
    ensure(!existing,409,'Vehicle already has an active emergency request');

    const {rows}=await db.query(`INSERT INTO roadside_requests(vehicle_id,customer_id,problem,details,address,latitude,longitude,callback_phone)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,[data.vehicle_id,user.id,data.problem,data.details,data.address,data.latitude??null,data.longitude??null,callback]);
    const created=rows[0];
    await db.query("INSERT INTO roadside_status_history(request_id,to_status,changed_by) VALUES($1,'pending',$2)",[created.id,user.id]);
    await notifyDealers(`roadside:${created.id}:new`,'New emergency roadside request',`${data.problem} — urgent customer assistance requested.`,db);
    return created;
  });
  broadcast([user.id]);res.status(201).json(request);
});
app.patch('/api/roadside/:id',requireDealer,async(req,res)=>{
  const data=z.object({status:z.enum(['pending','accepted','assigned','on_the_way','arrived','completed','cancelled']),
    technician_id:z.union([idText,z.null()]).optional(),eta_minutes:z.union([z.coerce.number().int().positive(),z.null()]).optional(),
    estimated_charge:z.union([price,z.null()]).optional(),service_performed:z.string().optional(),resolution_notes:z.string().optional(),
    labour_cost:price.optional(),parts_cost:price.optional(),travel_cost:price.optional()}).parse(req.body);
  const outcome=await transaction(async db=>{
    const current=(await db.query('SELECT * FROM roadside_requests WHERE id=$1 FOR UPDATE',[req.params.id])).rows[0];ensure(current,404,'Request not found');
    ensure(validTransition(roadsideTransitions,current.status,data.status),409,'Invalid roadside status transition');
    ensure(!['completed','cancelled'].includes(current.status),409,'Closed roadside jobs cannot be changed');
    // Accepting a request does not reserve a team. Assignment is a separate stage.
    const tech=['pending','accepted'].includes(data.status)?null:['completed','cancelled'].includes(data.status)?current.technician_id:data.technician_id===undefined?current.technician_id:data.technician_id;
    if(['assigned','on_the_way','arrived'].includes(data.status))ensure(tech,400,'Select a mobile team before proceeding');
    if(tech && !['completed','cancelled'].includes(data.status)){
      const t=(await db.query('SELECT * FROM technicians WHERE id=$1 FOR UPDATE',[tech])).rows[0];ensure(t&&t.enabled&&(t.mobile_team||tech===current.technician_id),400,'Mobile team unavailable');
      const v=(await db.query('SELECT category FROM vehicles WHERE id=$1',[current.vehicle_id])).rows[0];
      ensure(t.categories.includes(v.category),400,'Technician does not support this vehicle category');
      const busy=(await db.query("SELECT id FROM roadside_requests WHERE technician_id=$1 AND id<>$2 AND status NOT IN ('completed','cancelled')",[tech,current.id])).rows[0];
      ensure(!busy,409,'Technician already assigned to another job');
      const workshop=(await db.query("SELECT id FROM service_bookings WHERE technician_id=$1 AND status NOT IN ('completed','cancelled')",[tech])).rows[0];
      ensure(!workshop,409,'Technician is working on a workshop job');
    }
    const performed=data.service_performed??current.service_performed;
    if(data.status==='completed') {ensure(current.status==='arrived',409,'Mark team arrived first');ensure(performed.trim(),400,'Describe the completed service');}
    const {rows}=await db.query(`UPDATE roadside_requests SET status=$2,technician_id=$3,eta_minutes=$4,estimated_charge=$5,
      service_performed=$6,resolution_notes=$7,labour_cost=$8,parts_cost=$9,travel_cost=$10,
      updated_at=now(),completed_at=CASE WHEN $2='completed' THEN now() ELSE completed_at END
      WHERE id=$1 RETURNING *`,[current.id,data.status,tech,data.eta_minutes===undefined?current.eta_minutes:data.eta_minutes,
      data.estimated_charge===undefined?current.estimated_charge:data.estimated_charge,performed,
      data.resolution_notes??current.resolution_notes,data.labour_cost??current.labour_cost,
      data.parts_cost??current.parts_cost,data.travel_cost??current.travel_cost]);
    if(current.status!==data.status){
      await db.query('INSERT INTO roadside_status_history(request_id,from_status,to_status,changed_by) VALUES($1,$2,$3,$4)',
        [current.id,current.status,data.status,getId(req as AuthRequest).id]);
      await notice(current.customer_id,`roadside:${current.id}:${data.status}`,'Roadside request updated',`Help request is now ${data.status.replaceAll('_',' ')}.`,db);
    }
    if(tech && tech!==current.technician_id)await notice(current.customer_id,`roadside:${current.id}:team:${tech}`,'Technician assigned','A service team has been assigned to your roadside request.',db);
    if(data.status==='completed'&&current.status!=='completed'){
      const v=(await db.query('SELECT mileage FROM vehicles WHERE id=$1',[current.vehicle_id])).rows[0];
      const total=Number(rows[0].labour_cost)+Number(rows[0].parts_cost)+Number(rows[0].travel_cost);
      await db.query(`INSERT INTO service_records(vehicle_id,roadside_request_id,completed_on,mileage,service_type,cost,notes)
        VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(roadside_request_id) DO NOTHING`,
        [current.vehicle_id,current.id,today(),v.mileage,performed,total,data.resolution_notes??current.resolution_notes]);
    }
    return rows[0];
  });broadcast([outcome.customer_id]);res.json(outcome);
});
app.post('/api/services',requireDealer,async(req,res)=>{
  const data=z.object({vehicle_id:idText,completed_on:dateInput,mileage:integer,service_type:inputText(),
    center_id:idText.optional(),cost:price,notes:z.string().default('')}).parse(req.body);
  const result=await transaction(async db=>{
    const v=(await db.query('SELECT * FROM vehicles WHERE id=$1 FOR UPDATE',[data.vehicle_id])).rows[0];ensure(v,404,'Vehicle not found');
    ensure(data.mileage>=v.mileage,400,'Odometer cannot decrease');
    const {rows}=await db.query(`INSERT INTO service_records(vehicle_id,completed_on,mileage,service_type,center_id,cost,notes)
      VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`,[data.vehicle_id,data.completed_on,data.mileage,data.service_type,data.center_id??null,data.cost,data.notes]);
    const cleaning=/clean|wash/i.test(data.service_type);
    if(cleaning){
      await db.query('UPDATE notifications SET is_read=true WHERE event_key LIKE $1',[`cleaning:${v.id}:%`]);
      await db.query('UPDATE vehicles SET mileage=$2,last_cleaned_at=$3 WHERE id=$1',[v.id,data.mileage,data.completed_on]);
    }
    else{
      await db.query('UPDATE notifications SET is_read=true WHERE event_key LIKE $1',[`service:${v.id}:%`]);
      const next=nextService(data.completed_on,data.mileage,v.service_interval_months,v.service_interval_km);
      await db.query(`UPDATE vehicles SET mileage=$2,last_service_date=$3,last_service_mileage=$2,next_service_date=$4,next_service_mileage=$5 WHERE id=$1`,
        [v.id,data.mileage,data.completed_on,next.nextServiceDate,next.nextServiceMileage]);
    }
    if(v.customer_id) await notice(v.customer_id,`manualservice:${rows[0].id}`,'Service recorded',`${v.make} ${v.model}: ${data.service_type} completed.`,db);
    return {record:rows[0],customerId:v.customer_id};
  });broadcast(result.customerId?[result.customerId]:[]);res.status(201).json(result.record);
});
async function broadcastDocumentChange(vehicleId: string) {
  const {rows}=await query('SELECT customer_id FROM vehicles WHERE id=$1',[vehicleId]);
  const customerId=rows[0]?.customer_id;
  broadcast(customerId?[customerId]:[]);
}
app.post('/api/documents',requireDealer,async(req,res)=>{
  const data=z.object({vehicle_id:idText,document_type:inputText(),reference_number:z.string().default(''),
    expires_on:optionalDate,notes:z.string().default('')}).parse(req.body);
  const {rows}=await query(`INSERT INTO documents(vehicle_id,document_type,reference_number,expires_on,notes)
    VALUES($1,$2,$3,$4,$5) RETURNING *`,[data.vehicle_id,data.document_type,data.reference_number,data.expires_on??null,data.notes]);
  await broadcastDocumentChange(data.vehicle_id);res.status(201).json(rows[0]);
});
app.patch('/api/documents/:id',requireDealer,async(req,res)=>{
  const data=z.object({reference_number:z.string().default(''),expires_on:optionalDate,notes:z.string().default('')}).parse(req.body);
  const current=(await query('SELECT * FROM documents WHERE id=$1',[req.params.id])).rows[0];ensure(current,404,'Document not found');
  const {rows}=await query('UPDATE documents SET reference_number=$2,expires_on=$3,notes=$4 WHERE id=$1 RETURNING *',
    [req.params.id,data.reference_number,data.expires_on??null,data.notes]);
  await query('UPDATE notifications SET is_read=true WHERE event_key LIKE $1',[`document:${req.params.id}:%`]);
  await broadcastDocumentChange(current.vehicle_id);res.json(rows[0]);
});
app.patch('/api/notifications/:id/read',async(req,res)=>{
  const user=getId(req as AuthRequest);
  const {rows}=await query('UPDATE notifications SET is_read=true WHERE id=$1 AND recipient_id=$2 RETURNING id',[req.params.id,user.id]);
  ensure(rows[0],404,'Notification not found');res.json({ok:true});
});
app.get('/api/roadside/:id/history',async(req,res)=>{
  const user=getId(req as AuthRequest);const r=(await query('SELECT * FROM roadside_requests WHERE id=$1',[req.params.id])).rows[0];
  ensure(r,404,'Request not found');ensure(user.role==='dealer'||r.customer_id===user.id,403,'Not authorized');
  res.json((await query('SELECT * FROM roadside_status_history WHERE request_id=$1 ORDER BY changed_at',[r.id])).rows);
});


const partCategories=['Engine','Filters','Brakes','Electrical','Suspension','Tyres & wheels','Transmission','Lubricants','Body & lighting','Cooling','Air conditioning','Steering','Fuel system','Batteries','Accessories'] as const;
app.get('/api/chat/contacts',async(req,res)=>{
 const user=getId(req as AuthRequest);
 res.json(user.role==='dealer'?(await query("SELECT id,full_name FROM users WHERE role='customer' ORDER BY full_name")).rows:[{id:user.id,full_name:'Dealership support'}]);
});
async function chatCustomer(user:Identity,value:unknown){
 const id=user.role==='customer'?user.id:idText.parse(value);
 ensure(user.role==='dealer'||value===undefined||value===user.id,403,'Not your conversation');
 ensure((await query("SELECT id FROM users WHERE id=$1 AND role='customer'",[id])).rows[0],404,'Customer not found');
 return id;
}
app.get('/api/chat/:customerId',async(req,res)=>{
 const user=getId(req as AuthRequest),customer=await chatCustomer(user,req.params.customerId);
 const rows=(await query(`SELECT m.id,m.customer_id,m.sender_id,m.body,m.created_at,u.full_name AS sender_name,u.role AS sender_role
 FROM chat_messages m JOIN users u ON u.id=m.sender_id WHERE m.customer_id=$1 ORDER BY m.created_at DESC,m.id DESC LIMIT 200`,[customer])).rows;
 res.json(rows.reverse());
});
app.post('/api/chat/:customerId',async(req,res)=>{
 const user=getId(req as AuthRequest),customer=await chatCustomer(user,req.params.customerId);
 const body=z.object({body:z.string().trim().min(1).max(2000)}).parse(req.body).body;
 const row=(await query('INSERT INTO chat_messages(customer_id,sender_id,body) VALUES($1,$2,$3) RETURNING *',[customer,user.id,body])).rows[0];
 // Only the conversation owner and the dealership room receive this event.
 io.to('user:'+customer).to('dealers').emit('chat:changed',{customer_id:customer});
 res.status(201).json(row);
});
app.get('/api/parts',async(req,res)=>{
 const user=getId(req as AuthRequest);
 const parts=(await query("SELECT * FROM spare_parts WHERE active OR $1='dealer' ORDER BY category,name",[user.role])).rows;
 const orders=(await query(`SELECT o.*,u.full_name AS customer_name,p.sku FROM part_orders o JOIN users u ON u.id=o.customer_id JOIN spare_parts p ON p.id=o.part_id WHERE $1='dealer' OR o.customer_id=$2 ORDER BY o.created_at DESC`,[user.role,user.id])).rows;
 res.json({parts,orders});
});
const partInput=z.object({sku:z.string().trim().min(1).max(60),name:z.string().trim().min(1).max(160),category:z.enum(partCategories),vehicle_types:z.array(category).min(1),compatibility:z.string().max(400).default(''),price:price.max(100000000),stock:integer.max(1000000)});
app.post('/api/parts',requireDealer,async(req,res)=>{
 const d=partInput.parse(req.body);
 const row=(await query('INSERT INTO spare_parts(sku,name,category,vehicle_types,compatibility,price,stock) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *',[d.sku,d.name,d.category,d.vehicle_types,d.compatibility,d.price,d.stock])).rows[0];
 io.emit('parts:changed');res.status(201).json(row);
});
app.patch('/api/parts/:id',requireDealer,async(req,res)=>{
 const d=z.object({stock:integer.max(1000000),price:price.max(100000000),active:z.boolean()}).parse(req.body);
 const row=(await query('UPDATE spare_parts SET stock=$2,price=$3,active=$4 WHERE id=$1 RETURNING *',[idText.parse(req.params.id),d.stock,d.price,d.active])).rows[0];
 ensure(row,404,'Part not found');io.emit('parts:changed');res.json(row);
});
app.post('/api/part-orders',async(req,res)=>{
 const user=getId(req as AuthRequest);ensure(user.role==='customer',403,'Customer orders only');
 const d=z.object({part_id:idText,quantity:z.number().int().min(1).max(100),delivery_address:z.string().trim().min(8).max(500),contact_phone:z.string().trim().regex(/^[+]?\d[0-9 ()-]{6,23}$/),fitment_note:z.string().trim().min(3).max(400),allow_preorder:z.boolean().default(false)}).parse(req.body);
 const row=await transaction(async db=>{
  const p=(await db.query('SELECT * FROM spare_parts WHERE id=$1 FOR UPDATE',[d.part_id])).rows[0];ensure(p&&p.active,404,'Part unavailable');
  const available=p.stock>=d.quantity;ensure(available||d.allow_preorder,409,'Insufficient stock. Select preorder to continue.');
  if(available)await db.query('UPDATE spare_parts SET stock=stock-$2 WHERE id=$1',[p.id,d.quantity]);
  return (await db.query(`INSERT INTO part_orders(customer_id,part_id,quantity,unit_price,part_name,delivery_address,contact_phone,fitment_note,status,stock_reserved) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,[user.id,p.id,d.quantity,p.price,p.name,d.delivery_address,d.contact_phone,d.fitment_note,available?'requested':'preorder',available])).rows[0];
 });io.emit('parts:changed');res.status(201).json(row);
});
app.patch('/api/part-orders/:id',async(req,res)=>{
 const user=getId(req as AuthRequest),id=idText.parse(req.params.id);
 const d=z.object({status:z.enum(['confirmed','dispatched','delivered','cancelled'])}).parse(req.body);
 const row=await transaction(async db=>{
  const o=(await db.query('SELECT * FROM part_orders WHERE id=$1 FOR UPDATE',[id])).rows[0];ensure(o,404,'Order not found');ensure(user.role==='dealer'||o.customer_id===user.id,403,'Not your order');
  ensure(user.role==='dealer'||(d.status==='cancelled'&&['requested','preorder'].includes(o.status)),403,'Dealer handles fulfillment');
  const transitions:Record<string,string[]>={requested:['confirmed','cancelled'],preorder:['confirmed','cancelled'],confirmed:['dispatched','cancelled'],dispatched:['delivered'],delivered:[],cancelled:[]};
  ensure(transitions[o.status]?.includes(d.status),409,'Invalid order transition');
  let reserved=o.stock_reserved;
  if(d.status==='confirmed'&&!reserved){
   const p=(await db.query('SELECT * FROM spare_parts WHERE id=$1 FOR UPDATE',[o.part_id])).rows[0];ensure(p.stock>=o.quantity,409,'Restock this part before confirming the preorder');
   await db.query('UPDATE spare_parts SET stock=stock-$2 WHERE id=$1',[o.part_id,o.quantity]);reserved=true;
  }
  if(d.status==='cancelled'&&reserved){await db.query('UPDATE spare_parts SET stock=stock+$2 WHERE id=$1',[o.part_id,o.quantity]);reserved=false;}
  const updated=(await db.query('UPDATE part_orders SET status=$2,stock_reserved=$3,updated_at=now() WHERE id=$1 RETURNING *',[id,d.status,reserved])).rows[0];
  await notice(o.customer_id,'part:'+id+':'+d.status,'Parts order updated',o.part_name+' — '+d.status,db);
  return updated;
 });io.emit('parts:changed');broadcast([row.customer_id]);res.json(row);
});

io.use(async(socket,next)=>{
  try{
    const raw=socket.request.headers.cookie||'';
    const prefix=sessionCookie+'=';
    const token=raw.split(';').map(s=>s.trim()).find(s=>s.startsWith(prefix))?.slice(prefix.length);
    const user=await verifiedIdentity(token?decodeURIComponent(token):undefined);
    if(!user)return next(new Error('Unauthorized socket'));
    socket.data.user=user;next();
  }catch{return next(new Error('Unauthorized socket'));}
});
io.on('connection',socket=>{
  const user=socket.data.user as Identity;
  socket.join('user:'+user.id);
  if(user.role==='dealer')socket.join('dealers');
});
app.use((err:unknown,_req:Request,res:Response,_next:NextFunction)=>{
  if(err instanceof ZodError)return res.status(400).json({error:'Invalid form data',fields:err.flatten().fieldErrors});
  const e=err as Error&{status?:number;code?:string};
  if(e.code==='23505')return res.status(409).json({error:'This record already exists or conflicts with an active assignment.'});
  if(e.code==='23503')return res.status(400).json({error:'A referenced customer, vehicle or service center was not found.'});
  if(e.code==='23514')return res.status(400).json({error:'The data violates a required business rule.'});
  // PostgreSQL errors should not masquerade as an invalid email/password.
  if(['ECONNREFUSED','ETIMEDOUT','ENOTFOUND','57P03'].includes(String(e.code||''))) {
    console.error('Database connection error:',e);
    return res.status(503).json({error:'Database unavailable. Please try again shortly.'});
  }
  if(e.code==='42P01') {
    console.error('Database table missing:',e);
    return res.status(503).json({error:'Database setup is incomplete. Contact your administrator.'});
  }
  if(e.code==='28P01') {
    console.error('Database authentication error:',e);
    return res.status(503).json({error:'Database connection failed. Contact your administrator.'});
  }
  const status=e.status||500;
  if(status===500)console.error(e);
  res.status(status).json({error:status===500?'Unexpected server error':e.message});
});
// Generate deduplicated reminders even when no dashboard is open.
let reminderRunning=false;
async function runScheduledMaintenance(){
  if(reminderRunning)return;
  reminderRunning=true;
  try{
    await query("DELETE FROM vehicle_checkins WHERE shared_at<=now()-interval '24 hours'");
    const dealer=(await query("SELECT id,full_name,role FROM users WHERE role='dealer' LIMIT 1")).rows[0];
    if(dealer)await syncReminders(dealer as Identity);
  }catch(error){console.error('Scheduled maintenance failed:',error);}
  finally{reminderRunning=false;}
}
const reminderTimer=setInterval(()=>void runScheduledMaintenance(),15*60*1000);
reminderTimer.unref();
void runScheduledMaintenance();
http.listen(port,()=>console.log(`FleetTrack API running on http://localhost:${port}`));
