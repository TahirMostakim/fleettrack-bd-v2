import 'dotenv/config';
import bcrypt from 'bcryptjs';
import {randomUUID} from 'node:crypto';
import { pool } from './db.js';
// These deliberately weak credentials are allowed only for a local internship demo.
if (process.env.NODE_ENV === 'production') throw new Error('Demo seeding is disabled in production.');
const demoSetting=(value:string|undefined,previous:string,next:string)=>!value||value===previous?next:value;
const adminEmail=demoSetting(process.env.DEMO_ADMIN_EMAIL,'admin@fleettrack.local','admin@gmail.com');
const customerEmail=demoSetting(process.env.DEMO_CUSTOMER_EMAIL,'customer@fleettrack.local','customer@gmail.com');
const adminPassword=demoSetting(process.env.DEMO_ADMIN_PASSWORD,'Admin123!Change','1234');
const customerPassword=demoSetting(process.env.DEMO_CUSTOMER_PASSWORD,'Customer123!Change','1234');
if(adminEmail.toLowerCase()===customerEmail.toLowerCase())throw new Error('Dealer and customer demo accounts require different emails.');
const db=await pool.connect();
try {
  await db.query('BEGIN');
  // Keep existing demo user IDs and foreign-key relationships when upgrading a seeded local database.
  await db.query("UPDATE users SET email=$1 WHERE email=$2 AND role='dealer' AND NOT EXISTS (SELECT 1 FROM users WHERE email=$1)",[adminEmail,'admin@fleettrack.local']);
  await db.query("UPDATE users SET email=$1 WHERE email=$2 AND role='customer' AND NOT EXISTS (SELECT 1 FROM users WHERE email=$1)",[customerEmail,'customer@fleettrack.local']);
  // Do not overwrite passwords or silently change roles for a conflicting account.
  for(const [email,role] of [[adminEmail,'dealer'],[customerEmail,'customer']]){
    const existing=(await db.query('SELECT role FROM users WHERE email=lower($1)',[email])).rows[0];
    if(existing&&existing.role!==role)throw new Error('Demo account has an unexpected role: '+email+'. Check the configured demo emails.');
  }
  const dealer=(await db.query(`INSERT INTO users(full_name,email,phone,password_hash,role) VALUES($1,$2,$3,$4,'dealer')
    ON CONFLICT(email) DO UPDATE SET full_name=EXCLUDED.full_name,password_hash=EXCLUDED.password_hash RETURNING id`,['Demo Dealer',adminEmail,'01700000000',await bcrypt.hash(adminPassword,12)])).rows[0];
  const customer=(await db.query(`INSERT INTO users(full_name,email,phone,password_hash,role) VALUES($1,$2,$3,$4,'customer')
    ON CONFLICT(email) DO UPDATE SET full_name=EXCLUDED.full_name,password_hash=EXCLUDED.password_hash RETURNING id`,['Demo Owner',customerEmail,'01800000000',await bcrypt.hash(customerPassword,12)])).rows[0];
  const center=(await db.query(`INSERT INTO service_centers(name,address,phone,opening_hours,latitude,longitude)
    SELECT $1,$2,$3,$4,$5,$6 WHERE NOT EXISTS(SELECT 1 FROM service_centers WHERE name=$1) RETURNING id`,[
    'FleetTrack Workshop (Demo)','Tejgaon, Dhaka, Bangladesh','01700000000','Saturday–Thursday · 9 AM–6 PM',23.7639,90.4028])).rows[0] ||
    (await db.query('SELECT id FROM service_centers WHERE name=$1',['FleetTrack Workshop (Demo)'])).rows[0];
  const v=(await db.query(`INSERT INTO vehicles(make,model,category,year,registration_number,chassis_number,engine_number,mileage,status,customer_id,
    service_interval_km,service_interval_months,last_service_date,last_service_mileage,next_service_date,next_service_mileage,cleaning_interval_days,last_cleaned_at)
    VALUES('Toyota','Corolla','Car',2020,'DEMO-DHAKA-101','DEMO-CHASSIS-001','DEMO-ENG-001',24300,'sold',$1,5000,6,'2026-08-15',20000,'2027-02-15',25000,21,'2026-11-25')
    ON CONFLICT(chassis_number) DO UPDATE SET customer_id=$1 RETURNING id`,[customer.id])).rows[0];
  await db.query(`INSERT INTO sales(vehicle_id,customer_id,invoice_number,sale_price,sold_at,delivered_at,recorded_by)
    VALUES($1,$2,'DEMO-INV-001',2850000,'2026-09-10','2026-09-12',$3)
    ON CONFLICT(vehicle_id) DO NOTHING`,[v.id,customer.id,dealer.id]);
  await db.query(`INSERT INTO technicians(name,phone,center_id,categories)
    SELECT 'Demo Mobile Team A','01700000011',$1,ARRAY['Car','Motorcycle','CNG']::text[]
    WHERE NOT EXISTS (SELECT 1 FROM technicians WHERE name='Demo Mobile Team A')`,[center.id]);
  await db.query(`INSERT INTO documents(vehicle_id,document_type,reference_number,expires_on,notes)
    SELECT $1,'Insurance','DEMO-INS-001','2027-01-15','Demo data: not verified'
    WHERE NOT EXISTS (SELECT 1 FROM documents WHERE vehicle_id=$1 AND reference_number='DEMO-INS-001')`,[v.id]);
  // The original demo Corolla plus 17 new records. Re-running the seed never creates duplicates
  // or reassigns an existing additional vehicle that was sold through the normal workflow.
  await db.query('UPDATE vehicles SET demo_route=0 WHERE id=$1',[v.id]);
  const demoFleet=[
    ['Honda','CBR 150R','Motorcycle',2023,575000],
    ['Toyota','Axio','Car',2020,2200000],
    ['Honda','Vezel','Car',2021,3200000],
    ['Nissan','X-Trail','Car',2022,3950000],
    ['Yamaha','FZ-S','Motorcycle',2023,285000],
    ['Suzuki','Gixxer','Motorcycle',2024,265000],
    ['Bajaj','Pulsar 150','Motorcycle',2022,195000],
    ['Bajaj','RE','CNG',2023,550000],
    ['TVS','King','CNG',2022,510000],
    ['Bajaj','RE Compact','CNG',2024,590000],
    ['Tata','LPT 1613','Truck',2021,3200000],
    ['Isuzu','NPR','Truck',2022,4200000],
    ['Ashok Leyland','Ecomet','Truck',2023,3650000],
    ['Hino','500 Series','Truck',2020,6500000],
    ['Hino','AK1J','Bus',2021,7800000],
    ['Ashok Leyland','Viking','Bus',2022,6800000],
    ['Tata','LP 1512','Bus',2023,5900000]
  ] as const;
  for(const [i,item] of demoFleet.entries()){
    const [make,model,category,year,price]=item;
    const route=i+1, code=String(route+1).padStart(3,'0');
    const owned=route===1;
    const row=(await db.query(`INSERT INTO vehicles(make,model,category,year,registration_number,chassis_number,engine_number,mileage,status,customer_id,demo_route)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
      ON CONFLICT(chassis_number) DO NOTHING RETURNING id`,
      [make,model,category,year,owned?'DEMO-DHAKA-102':null,'DEMO-CHASSIS-'+code,'DEMO-ENG-'+code,1200+route*640,owned?'sold':'in_stock',owned?customer.id:null,route])).rows[0];
    if(owned&&row){
      await db.query(`INSERT INTO sales(vehicle_id,customer_id,invoice_number,sale_price,sold_at,delivered_at,recorded_by)
        VALUES($1,$2,'DEMO-INV-002',$3,'2026-11-15','2026-11-16',$4) ON CONFLICT(vehicle_id) DO NOTHING`,[row.id,customer.id,price,dealer.id]);
      await db.query(`INSERT INTO documents(vehicle_id,document_type,reference_number,expires_on,notes)
        VALUES($1,'Insurance','DEMO-INS-002','2027-11-15','Demo data: not verified')`,[row.id]);
    }
  }
  // Fictional Bangladeshi workshop personnel; no real contact details.
  const mechanics=[
    ['Md. Rakib Hasan','Engine & diagnostics',['Car','Truck','Bus']],
    ['Md. Mehedi Hasan','Motorcycle repair',['Motorcycle']],
    ['Arif Hossain','Electrical & battery',['Car','Motorcycle','CNG']],
    ['Md. Imran Hossain','Brakes & suspension',['Car','Truck','Bus']],
    ['Md. Shakil Ahmed','CNG maintenance',['CNG']],
    ['Tanvir Rahman','Oil & routine servicing',['Car','Motorcycle','CNG']],
    ['Md. Masud Rana','Diesel engine',['Truck','Bus']],
    ['Jahidul Islam','Tyres & wheel alignment',['Car','Truck','Bus','CNG']],
    ['Sabbir Ahmed','Motorcycle & general service',['Motorcycle','Car']],
    ['Md. Nazmul Islam','General maintenance',['Car','Motorcycle','CNG','Truck','Bus']]
  ] as const;
  for(const [name,specialty,categories] of mechanics)await db.query(
    `INSERT INTO technicians(name,phone,center_id,categories,specialty)
      SELECT $1,'Demo — no real number',$2,$3::text[],$4
      WHERE NOT EXISTS(SELECT 1 FROM technicians WHERE name=$1 AND center_id=$2)`,[name,center.id,categories,specialty]);
  // Add six more completed demo sales without overwriting existing ownership.
  const demoBuyers=['Fahim Rahman','Nusrat Jahan','Md. Saiful Islam'];
  for(const [i,name] of demoBuyers.entries()){
    const email='demo-buyer-'+(i+1)+'@fleettrack.invalid';
    await db.query(`INSERT INTO users(full_name,email,phone,password_hash,role) VALUES($1,$2,'', $3,'customer') ON CONFLICT(email) DO NOTHING`,[name,email,await bcrypt.hash(randomUUID(),12)]);
    const buyer=(await db.query("SELECT id FROM users WHERE email=$1 AND role='customer'",[email])).rows[0];
    if(!buyer)continue;
    for(const route of [2+i*2,3+i*2]){
      const row=(await db.query("SELECT * FROM vehicles WHERE demo_route=$1 AND status='in_stock' AND customer_id IS NULL AND NOT EXISTS (SELECT 1 FROM sales WHERE vehicle_id=vehicles.id) FOR UPDATE",[route])).rows[0];
      if(!row)continue;
      const code=String(route+1).padStart(3,'0'),amount=demoFleet[route-1][4];
      await db.query("UPDATE vehicles SET status='sold',customer_id=$2,registration_number=COALESCE(registration_number,$3) WHERE id=$1",[row.id,buyer.id,'DEMO-DHAKA-'+(101+route)]);
      await db.query("INSERT INTO sales(vehicle_id,customer_id,invoice_number,sale_price,sold_at,delivered_at,recorded_by) VALUES($1,$2,$3,$4,'2026-11-20','2026-11-21',$5)",[row.id,buyer.id,'DEMO-INV-'+code,amount,dealer.id]);
    }
  }
  await db.query("UPDATE technicians SET mobile_team=true WHERE name='Demo Mobile Team A' AND center_id=$1",[center.id]);
  for(const [name,specialty] of [['Demo Mobile Team B','Motorcycle & CNG rescue'],['Demo Mobile Team C','Heavy vehicle assistance'],['Demo Mobile Team D','General roadside assistance']]){
    await db.query(`INSERT INTO technicians(name,phone,center_id,categories,specialty,mobile_team)
      SELECT $1,'Demo — no real number',$2,ARRAY['Car','Motorcycle','CNG','Truck','Bus']::text[],$3,true
      WHERE NOT EXISTS(SELECT 1 FROM technicians WHERE name=$1 AND center_id=$2)`,[name,center.id,specialty]);
  }
  const parts=[
    ['ENG-01','Spark plug','Engine',['Car','Motorcycle','CNG'],450,24],
    ['ENG-02','Piston ring set','Engine',['Car','Truck','Bus'],3200,0],
    ['FIL-01','Oil filter','Filters',['Car','Truck','Bus'],650,32],
    ['FIL-02','Air filter','Filters',['Car','Motorcycle','CNG','Truck','Bus'],850,18],
    ['BRK-01','Brake pad set','Brakes',['Car','Motorcycle'],1850,16],
    ['BRK-02','Brake shoe set','Brakes',['CNG','Truck','Bus'],2400,12],
    ['ELC-01','12V starter battery','Electrical',['Car','CNG'],8500,5],
    ['ELC-02','Alternator assembly','Electrical',['Car','Truck','Bus'],12500,0],
    ['SUS-01','Shock absorber','Suspension',['Car','Motorcycle'],4800,6],
    ['SUS-02','Leaf spring assembly','Suspension',['Truck','Bus'],12500,3],
    ['TYR-01','Tubeless tyre','Tyres & wheels',['Car','Motorcycle','CNG'],4900,10],
    ['TYR-02','Commercial tyre','Tyres & wheels',['Truck','Bus'],23000,0],
    ['TRN-01','Clutch plate','Transmission',['Car','Motorcycle','CNG','Truck','Bus'],2700,9],
    ['TRN-02','Drive chain & sprocket','Transmission',['Motorcycle'],2100,12],
    ['LUB-01','Engine oil 1 L','Lubricants',['Car','Motorcycle','CNG','Truck','Bus'],950,36],
    ['LUB-02','Coolant 1 L','Lubricants',['Car','Truck','Bus'],650,20],
    ['BOD-01','Side mirror assembly','Body & lighting',['Car','Motorcycle','CNG','Truck','Bus'],1600,10],
    ['BOD-02','Headlamp assembly','Body & lighting',['Car','Motorcycle','CNG','Truck','Bus'],4200,0],
    ['CLG-01','Radiator assembly','Cooling',['Car','Truck','Bus'],11500,4],
    ['CLG-02','Radiator hose','Cooling',['Car','Truck','Bus'],750,14]
  ] as const;
  for(const [sku,name,category,types,price,stock] of parts)await db.query(`INSERT INTO spare_parts(sku,name,category,vehicle_types,compatibility,price,stock) VALUES($1,$2,$3,$4,'Confirm make, model and part number before supply',$5,$6) ON CONFLICT(sku) DO NOTHING`,[sku,name,category,types,price,stock]);
  await db.query('COMMIT');
  console.log('Demo seed complete. Dealer:',adminEmail,'Customer:',customerEmail);
} catch(e) { await db.query('ROLLBACK'); throw e; } finally {db.release(); await pool.end();}
