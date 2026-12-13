import { upgradeFixtures } from './upgradeFixtures.js';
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
  await upgradeFixtures(db);
  // Keep existing demo user IDs and foreign-key relationships when upgrading a seeded local database.
  await db.query("UPDATE users SET email=$1 WHERE email=$2 AND role='dealer' AND NOT EXISTS (SELECT 1 FROM users WHERE email=$1)",[adminEmail,'admin@fleettrack.local']);
  await db.query("UPDATE users SET email=$1 WHERE email=$2 AND role='customer' AND NOT EXISTS (SELECT 1 FROM users WHERE email=$1)",[customerEmail,'customer@fleettrack.local']);
  // Do not overwrite passwords or silently change roles for a conflicting account.
  for(const [email,role] of [[adminEmail,'dealer'],[customerEmail,'customer']]){
    const existing=(await db.query('SELECT role FROM users WHERE email=lower($1)',[email])).rows[0];
    if(existing&&existing.role!==role)throw new Error('Demo account has an unexpected role: '+email+'. Check the configured demo emails.');
  }
  const dealer=(await db.query(`INSERT INTO users(full_name,email,phone,password_hash,role) VALUES($1,$2,$3,$4,'dealer')
    ON CONFLICT(email) DO UPDATE SET full_name=CASE WHEN users.full_name IN ('FleetTrack Motors','Demo Dealer','Demo Customer','Demo Admin','') THEN EXCLUDED.full_name ELSE users.full_name END,password_hash=EXCLUDED.password_hash RETURNING id`,['Nafis Ahmed',adminEmail,'01X-0000-0001',await bcrypt.hash(adminPassword,12)])).rows[0];
  const customer=(await db.query(`INSERT INTO users(full_name,email,phone,password_hash,role) VALUES($1,$2,$3,$4,'customer')
    ON CONFLICT(email) DO UPDATE SET full_name=CASE WHEN users.full_name IN ('FleetTrack Motors','Demo Dealer','Demo Customer','Demo Admin','') THEN EXCLUDED.full_name ELSE users.full_name END,password_hash=EXCLUDED.password_hash RETURNING id`,['Sajid Rahman',customerEmail,'01X-0000-0002',await bcrypt.hash(customerPassword,12)])).rows[0];
  await db.query("UPDATE service_centers SET name='FleetTrack Tejgaon Service Hub' WHERE name='FleetTrack Workshop (Demo)' AND NOT EXISTS(SELECT 1 FROM service_centers WHERE name='FleetTrack Tejgaon Service Hub')");
  const center=(await db.query(`INSERT INTO service_centers(name,address,phone,opening_hours,latitude,longitude)
    SELECT $1,$2,$3,$4,$5,$6 WHERE NOT EXISTS(SELECT 1 FROM service_centers WHERE name=$1) RETURNING id`,[
    'FleetTrack Tejgaon Service Hub','Tejgaon, Dhaka, Bangladesh','01X-0000-0010','Saturday–Thursday · 9 AM–6 PM',23.7639,90.4028])).rows[0] ||
    (await db.query('SELECT id FROM service_centers WHERE name=$1',['FleetTrack Tejgaon Service Hub'])).rows[0];
  const v=(await db.query(`INSERT INTO vehicles(make,model,category,year,registration_number,chassis_number,engine_number,mileage,status,customer_id,
    service_interval_km,service_interval_months,last_service_date,last_service_mileage,next_service_date,next_service_mileage,cleaning_interval_days,last_cleaned_at)
    VALUES('Toyota','Corolla','Car',2020,'DHAKA-101','FT26CH001','FT26EN001',24300,'sold',$1,5000,6,'2026-08-15',20000,'2027-02-15',25000,21,'2026-11-25')
    ON CONFLICT(chassis_number) DO UPDATE SET chassis_number=EXCLUDED.chassis_number RETURNING id`,[customer.id])).rows[0];
  await db.query(`INSERT INTO sales(vehicle_id,customer_id,invoice_number,sale_price,sold_at,delivered_at,recorded_by)
    VALUES($1,$2,'INV-26-001',2850000,'2026-09-10','2026-09-12',$3)
    ON CONFLICT(vehicle_id) DO NOTHING`,[v.id,customer.id,dealer.id]);
  for(const [oldName,newName] of [["Demo Mobile Team A","Tejgaon Rapid Response"],["Demo Mobile Team B","Dhaka North Rescue"],["Demo Mobile Team C","Heavy Vehicle Rescue"],["Demo Mobile Team D","Dhaka South Response"]])await db.query("UPDATE technicians SET name=$2 WHERE name=$1 AND center_id=$3 AND NOT EXISTS(SELECT 1 FROM technicians WHERE name=$2 AND center_id=$3)",[oldName,newName,center.id]);
  await db.query(`INSERT INTO technicians(name,phone,center_id,categories)
    SELECT 'Tejgaon Rapid Response','01700000011',$1,ARRAY['Car','Motorcycle','CNG']::text[]
    WHERE NOT EXISTS (SELECT 1 FROM technicians WHERE name='Tejgaon Rapid Response')`,[center.id]);
  await db.query(`INSERT INTO documents(vehicle_id,document_type,reference_number,expires_on,notes)
    SELECT $1,'Insurance','INS-26-001','2027-01-15',''
    WHERE NOT EXISTS (SELECT 1 FROM documents WHERE vehicle_id=$1 AND reference_number='INS-26-001')`,[v.id]);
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
      [make,model,category,year,owned?'DHAKA-102':null,'FT26CH'+code,'FT26EN'+code,1200+route*640,owned?'sold':'in_stock',owned?customer.id:null,route])).rows[0];
    if(owned&&row){
      await db.query(`INSERT INTO sales(vehicle_id,customer_id,invoice_number,sale_price,sold_at,delivered_at,recorded_by)
        VALUES($1,$2,'INV-26-002',$3,'2026-11-15','2026-11-16',$4) ON CONFLICT(vehicle_id) DO NOTHING`,[row.id,customer.id,price,dealer.id]);
      await db.query(`INSERT INTO documents(vehicle_id,document_type,reference_number,expires_on,notes)
        VALUES($1,'Insurance','INS-26-002','2027-11-15','')`,[row.id]);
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
      SELECT $1,'',$2,$3::text[],$4
      WHERE NOT EXISTS(SELECT 1 FROM technicians WHERE name=$1 AND center_id=$2)`,[name,center.id,categories,specialty]);
  // Add six more completed demo sales without overwriting existing ownership.
  const demoBuyers=['Fahim Rahman','Nusrat Jahan','Md. Saiful Islam'];
  for(const [i,name] of demoBuyers.entries()){
    const email='buyer-'+(i+1)+'@fleettrack.invalid';
    await db.query(`INSERT INTO users(full_name,email,phone,password_hash,role) VALUES($1,$2,'', $3,'customer') ON CONFLICT(email) DO NOTHING`,[name,email,await bcrypt.hash(randomUUID(),12)]);
    const buyer=(await db.query("SELECT id FROM users WHERE email=$1 AND role='customer'",[email])).rows[0];
    if(!buyer)continue;
    for(const route of [2+i*2,3+i*2]){
      const row=(await db.query("SELECT * FROM vehicles WHERE demo_route=$1 AND status='in_stock' AND customer_id IS NULL AND NOT EXISTS (SELECT 1 FROM sales WHERE vehicle_id=vehicles.id) FOR UPDATE",[route])).rows[0];
      if(!row)continue;
      const code=String(route+1).padStart(3,'0'),amount=demoFleet[route-1][4];
      await db.query("UPDATE vehicles SET status='sold',customer_id=$2,registration_number=COALESCE(registration_number,$3) WHERE id=$1",[row.id,buyer.id,'DHAKA-'+(101+route)]);
      await db.query("INSERT INTO sales(vehicle_id,customer_id,invoice_number,sale_price,sold_at,delivered_at,recorded_by) VALUES($1,$2,$3,$4,'2026-11-20','2026-11-21',$5)",[row.id,buyer.id,'INV-26-'+code,amount,dealer.id]);
    }
  }
  await db.query("UPDATE technicians SET mobile_team=true WHERE name='Tejgaon Rapid Response' AND center_id=$1",[center.id]);
  for(const [name,specialty] of [['Dhaka North Rescue','Motorcycle & CNG rescue'],['Heavy Vehicle Rescue','Heavy vehicle assistance'],['Dhaka South Response','General roadside assistance']]){
    await db.query(`INSERT INTO technicians(name,phone,center_id,categories,specialty,mobile_team)
      SELECT $1,'',$2,ARRAY['Car','Motorcycle','CNG','Truck','Bus']::text[],$3,true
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
  // Top up each category to at least five owned and five available vehicles.
  // Keep existing real inventory, ownership and invoices untouched.
  const variants:Record<string,readonly (readonly [string,string,number,number])[]>={
    Car:[['Toyota','Premio',2021,2850000],['Honda','City',2022,2450000],['Nissan','Note',2021,1950000],['Toyota','RAV4',2022,4800000],['Mitsubishi','Outlander',2020,3950000]],
    Motorcycle:[['Honda','Hornet 160R',2024,240000],['Yamaha','R15 V4',2024,620000],['Suzuki','GSX-R150',2023,465000],['Bajaj','Discover 125',2023,165000],['TVS','Apache RTR 160',2024,225000]],
    CNG:[['Bajaj','RE 4S',2023,545000],['TVS','King Deluxe',2024,575000],['Bajaj','RE Maxima',2022,590000],['TVS','King Duramax',2023,565000],['Bajaj','RE Compact',2024,610000]],
    Truck:[['Tata','LPT 1109',2021,2950000],['Isuzu','NQR',2022,3950000],['Hino','300 Series',2023,5200000],['Ashok Leyland','Boss 1415',2022,4500000],['Eicher','Pro 3015',2023,4100000]],
    Bus:[['Hino','RK8J',2020,8500000],['Tata','LP 1618',2022,6800000],['Ashok Leyland','Lynx',2021,6200000],['Isuzu','Journey',2023,5300000],['Eicher','Skyline',2022,5800000]]
  };
  const ownerNames=['Farhan Ahmed','Samira Akter','Rafiul Islam','Maliha Chowdhury','Tanvir Hossain','Nabila Sultana','Mahmud Hasan','Afsana Rahman','Shamim Ahmed','Ishrat Jahan','Kamal Uddin','Sadia Islam','Rashed Karim','Tahmina Akter','Faisal Hossain'];
  for(const [catIndex,[category,models]] of Object.entries(variants).entries()){
    for(const status of ['sold','in_stock']){
      const count=Number((await db.query('SELECT count(*) AS n FROM vehicles WHERE category=$1 AND status=$2',[category,status])).rows[0].n);
      let remaining=Math.max(0,5-count);
      for(let i=0;i<20&&remaining>0;i++){
        const [make,model,year,amount]=models[i%models.length];
        const tag='FT-26-'+category.toUpperCase()+'-'+status.toUpperCase()+'-'+String(i+1).padStart(2,'0');
        if((await db.query('SELECT 1 FROM vehicles WHERE chassis_number=$1',[tag])).rowCount)continue;
        let ownerId:string|null=null;
        if(status==='sold'){
          const buyerIndex=catIndex*3+Math.floor(i/2);
          const email='fleet-owner-'+category.toLowerCase()+'-'+Math.floor(i/2)+'@fleettrack.invalid';
          const name=ownerNames[buyerIndex%ownerNames.length];
          await db.query("INSERT INTO users(full_name,email,phone,password_hash,role) VALUES($1,$2,$3,$4,'customer') ON CONFLICT(email) DO NOTHING",[name,email,'01X-0000-'+String(100+catIndex*20+Math.floor(i/2)).padStart(4,'0'),await bcrypt.hash(randomUUID(),12)]);
          ownerId=(await db.query("SELECT id FROM users WHERE email=$1 AND role='customer'",[email])).rows[0]?.id??null;
          if(!ownerId)continue;
        }
        const row=(await db.query(`INSERT INTO vehicles(make,model,category,year,registration_number,chassis_number,engine_number,mileage,status,customer_id,service_interval_km,service_interval_months)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,5000,6) ON CONFLICT(chassis_number) DO NOTHING RETURNING id`,
          [make,model,category,year,status==='sold'?'FT-REG-'+tag.slice(6):null,tag,tag+'-ENG',status==='sold'?7500+i*1300:100+i*35,status,ownerId])).rows[0];
        if(!row)continue;
        if(ownerId)await db.query("INSERT INTO sales(vehicle_id,customer_id,invoice_number,sale_price,sold_at,delivered_at,recorded_by) VALUES($1,$2,$3,$4,'2026-11-24','2026-11-25',$5)",[row.id,ownerId,'INV-'+tag,amount,dealer.id]);
        remaining--;
      }
      if(remaining)throw Error('Unable to populate '+category+' '+status+' records');
    }
  }
  // Clearly non-dialable sample contacts, not real Bangladeshi phone numbers.
  const knownUsers=[{id:dealer.id,number:'01X-0000-0001'},{id:customer.id,number:'01X-0000-0002'}];
  for(const entry of knownUsers)await db.query("UPDATE users SET phone=$2 WHERE id=$1 AND (phone='' OR phone IN ('01700000000','01800000000'))",[entry.id,entry.number]);
  for(let i=0;i<demoBuyers.length;i++)await db.query("UPDATE users SET phone=$2 WHERE email=$1 AND phone=''",['buyer-'+(i+1)+'@fleettrack.invalid','01X-0000-'+String(20+i).padStart(4,'0')]);
  for(const [i,[name]] of mechanics.entries())await db.query("UPDATE technicians SET phone=$3 WHERE name=$1 AND center_id=$2 AND (phone='' OR phone='Demo — no real number')",[name,center.id,'01X-0000-'+String(40+i).padStart(4,'0')]);
  for(const [i,name] of ['Tejgaon Rapid Response','Dhaka North Rescue','Heavy Vehicle Rescue','Dhaka South Response'].entries())await db.query("UPDATE technicians SET phone=$3 WHERE name=$1 AND center_id=$2 AND (phone='' OR phone IN ('Demo — no real number','01700000011'))",[name,center.id,'01X-0000-'+String(60+i).padStart(4,'0')]);
  await db.query("UPDATE service_centers SET phone='01X-0000-0010' WHERE id=$1 AND phone='01700000000'",[center.id]);
  const moreParts=[
    ['LUB-03','5W-30 synthetic engine oil 4 L','Lubricants',['Car'],4200,18],
    ['LUB-04','0W-20 synthetic engine oil 4 L','Lubricants',['Car'],4900,12],
    ['LUB-05','10W-40 motorcycle engine oil 1 L','Lubricants',['Motorcycle'],950,32],
    ['LUB-06','20W-50 motorcycle engine oil 1 L','Lubricants',['Motorcycle','CNG'],750,24],
    ['LUB-07','15W-40 heavy-duty diesel oil 5 L','Lubricants',['Truck','Bus'],4200,15],
    ['LUB-08','15W-40 diesel engine oil 20 L','Lubricants',['Truck','Bus'],15800,0],
    ['LUB-09','75W-90 gear oil 1 L','Lubricants',['Car','Truck','Bus'],1450,20],
    ['LUB-10','Automatic transmission fluid 1 L','Lubricants',['Car'],1750,14],
    ['LUB-11','DOT 4 brake fluid 500 ml','Lubricants',['Car','Motorcycle','CNG','Truck','Bus'],850,25],
    ['LUB-12','Power steering fluid 1 L','Lubricants',['Car','Truck','Bus'],1100,9],
    ['LUB-13','Multipurpose lithium grease 500 g','Lubricants',['Car','Truck','Bus'],650,20],
    ['FIL-03','Cabin air filter','Filters',['Car','Bus'],950,18],
    ['FIL-04','Diesel fuel filter','Filters',['Truck','Bus'],1800,11],
    ['FIL-05','Motorcycle oil strainer','Filters',['Motorcycle'],450,20],
    ['ENG-03','Timing belt kit','Engine',['Car','Truck'],8500,0],
    ['ENG-04','Engine gasket set','Engine',['Car','Motorcycle','CNG'],2400,12],
    ['ENG-05','Engine mounting','Engine',['Car','Truck','Bus'],4800,8],
    ['BRK-03','Brake disc rotor','Brakes',['Car','Motorcycle'],3600,12],
    ['BRK-04','Brake master cylinder','Brakes',['Car','Truck','Bus'],5700,5],
    ['ELC-03','Starter motor','Electrical',['Car','CNG','Truck','Bus'],9500,5],
    ['ELC-04','Fuse and relay set','Electrical',['Car','Motorcycle','CNG','Truck','Bus'],750,30],
    ['SUS-03','Control arm','Suspension',['Car'],4300,6],
    ['SUS-04','Stabilizer link','Suspension',['Car','Truck','Bus'],1500,12],
    ['TYR-03','Motorcycle inner tube','Tyres & wheels',['Motorcycle','CNG'],650,30],
    ['TYR-04','Wheel bearing kit','Tyres & wheels',['Car','Motorcycle','Truck','Bus'],2200,12],
    ['TRN-03','CV joint kit','Transmission',['Car'],5500,6],
    ['TRN-04','Clutch release bearing','Transmission',['Car','Truck','Bus'],2600,8],
    ['BOD-03','Wiper blade set','Body & lighting',['Car','Truck','Bus'],1300,25],
    ['BOD-04','Tail lamp assembly','Body & lighting',['Car','Motorcycle','CNG','Truck','Bus'],2400,8],
    ['CLG-03','Thermostat valve','Cooling',['Car','Truck','Bus'],1800,10],
    ['CLG-04','Water pump','Cooling',['Car','Truck','Bus'],4800,7],
    ['AC-01','AC compressor','Air conditioning',['Car','Bus'],23000,0],
    ['AC-02','AC condenser','Air conditioning',['Car','Bus'],9800,5],
    ['AC-03','AC blower motor','Air conditioning',['Car','Bus'],4500,6],
    ['STR-01','Tie rod end','Steering',['Car','Truck','Bus'],1900,12],
    ['STR-02','Steering rack assembly','Steering',['Car'],17500,0],
    ['FUEL-01','Fuel pump assembly','Fuel system',['Car','Motorcycle','CNG'],6200,7],
    ['FUEL-02','Diesel injector','Fuel system',['Truck','Bus'],12000,0],
    ['BAT-01','12V motorcycle battery','Batteries',['Motorcycle'],2700,14],
    ['BAT-02','12V 60 Ah car battery','Batteries',['Car'],11500,8],
    ['BAT-03','12V 150 Ah commercial battery','Batteries',['Truck','Bus'],24500,4],
    ['ACC-01','Tyre pressure gauge','Accessories',['Car','Motorcycle','CNG','Truck','Bus'],750,24],
    ['ACC-02','Floor mat set','Accessories',['Car','CNG'],1500,15],
    ['ACC-03','Vehicle first aid kit','Accessories',['Car','Truck','Bus'],1250,18],
    ['ACC-04','Microfiber cleaning kit','Accessories',['Car','Motorcycle','CNG','Truck','Bus'],850,25]
  ] as const;
  for(const [sku,name,category,types,price,stock] of moreParts)await db.query(`INSERT INTO spare_parts(sku,name,category,vehicle_types,compatibility,price,stock) VALUES($1,$2,$3,$4,'Confirm manufacturer specification, dimensions and exact fitment before purchase',$5,$6) ON CONFLICT(sku) DO NOTHING`,[sku,name,category,types,price,stock]);
  await db.query('COMMIT');
  console.log('Local accounts ready. Dealer:',adminEmail,'Customer:',customerEmail);
} catch(e) { await db.query('ROLLBACK'); throw e; } finally {db.release(); await pool.end();}
