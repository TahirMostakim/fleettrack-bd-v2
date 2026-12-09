import 'dotenv/config';
import bcrypt from 'bcryptjs';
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
  await db.query('COMMIT');
  console.log('Demo seed complete. Dealer:',adminEmail,'Customer:',customerEmail);
} catch(e) { await db.query('ROLLBACK'); throw e; } finally {db.release(); await pool.end();}
