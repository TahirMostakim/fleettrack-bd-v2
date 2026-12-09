// This test changes data. Run ONLY against a fresh disposable seeded database.
import assert from 'node:assert/strict';
if(process.env.FLEETTRACK_DISPOSABLE_TEST_DB!=='yes')throw new Error('This test requires an isolated disposable database.');
const base='http://localhost:4000/api';
async function call(path,{method='GET',body,session}={}){
  const response=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(session?{Cookie:session.cookie,'X-FleetTrack-Account':session.account}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  return {status:response.status,data:await response.json(),cookie:response.headers.getSetCookie().find(c=>c.startsWith('ft_session_v2='))?.split(';')[0]};
}
async function login(email,role){
 const r=await call('/auth/login',{method:'POST',body:{email,password:'1234',role}});
 assert.equal(r.status,200,JSON.stringify(r.data));
 return {cookie:r.cookie,account:r.data.user.id+':'+role,id:r.data.user.id};
}
const d=await login('admin@gmail.com','dealer'),c=await login('customer@gmail.com','customer');
const overview=await call('/overview',{session:d});assert.equal(overview.status,200);
const own=await call('/overview',{session:c});assert.equal(own.status,200);
assert.ok(overview.data.technicians.length>=10);assert.equal(own.data.technicians.length,0);
const car=own.data.vehicles.find(v=>v.category==='Car');
const bike=own.data.vehicles.find(v=>v.category==='Motorcycle');
const center=overview.data.centers[0];
const mechanic=overview.data.technicians.find(t=>t.center_id===center.id&&!t.busy&&t.categories.includes('Car')&&t.categories.includes('Motorcycle'));
assert.ok(car&&bike&&center&&mechanic);
async function intake(v,session=d){return call('/workshop/intake',{method:'POST',session,body:{vehicle_id:v.id,center_id:center.id,service_type:'Regular service',intake_mileage:v.mileage,notes:'Integration test'}})}
assert.equal((await intake(car,c)).status,403);
const job=await intake(car);assert.equal(job.status,201,JSON.stringify(job.data));
assert.equal((await intake(car)).status,409);
const second=await intake(bike);assert.equal(second.status,201);
const update=(id,body,session=d)=>call('/bookings/'+id,{method:'PATCH',body,session});
assert.equal((await update(job.data.id,{status:'in_progress'})).status,400);
assert.equal((await update(job.data.id,{status:'in_progress',technician_id:mechanic.id},c)).status,403);
let result=await update(job.data.id,{status:'in_progress',technician_id:mechanic.id});
assert.equal(result.status,200,JSON.stringify(result.data));assert.ok(result.data.started_at);
assert.equal((await update(second.data.id,{status:'in_progress',technician_id:mechanic.id})).status,409);
assert.equal((await update(job.data.id,{status:'completed',final_charge:1500})).status,400);
result=await update(job.data.id,{status:'completed',quality_checked:true,final_charge:1500});
assert.equal(result.status,200,JSON.stringify(result.data));assert.ok(result.data.finished_at);
assert.equal((await update(job.data.id,{status:'completed',quality_checked:true,final_charge:1500})).status,409);
result=await update(second.data.id,{status:'in_progress',technician_id:mechanic.id});
assert.equal(result.status,200,JSON.stringify(result.data));
assert.equal((await update(second.data.id,{status:'cancelled'})).status,200);
const after=await call('/overview',{session:c});
assert.ok(after.data.bookings.find(b=>b.id===job.data.id&&b.status==='completed'&&b.technician_name));
assert.equal(after.data.services.filter(s=>s.booking_id===job.data.id).length,1);
console.log('Workshop workflow, mechanic conflict, customer visibility and completion checks passed.');
