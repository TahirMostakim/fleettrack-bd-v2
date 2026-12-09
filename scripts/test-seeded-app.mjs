import assert from 'node:assert/strict';
const base='http://127.0.0.1:4000/api';
async function call(path,{method='GET',body,cookie,account}={}){
 const res=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{}),...(account?{'X-FleetTrack-Account':account}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await res.json();return {status:res.status,data,cookie:res.headers.getSetCookie().find(c=>c.startsWith('ft_session_v2='))?.split(';')[0]};
}
async function login(email,role){const result=await call('/auth/login',{method:'POST',body:{email,password:'1234',role}});assert.equal(result.status,200,JSON.stringify(result.data));assert.ok(result.cookie);return {cookie:result.cookie,account:result.data.user.id+':'+role,id:result.data.user.id};}
const d=await login('admin@gmail.com','dealer'),c=await login('customer@gmail.com','customer');
const overview=await call('/overview',d);assert.equal(overview.status,200,JSON.stringify(overview.data));
const data=overview.data;
for(const category of ['Car','Motorcycle','CNG','Truck','Bus'])for(const status of ['sold','in_stock'])assert.ok(data.vehicles.filter(v=>v.category===category&&v.status===status).length>=5,category+' '+status);
assert.ok(data.customers.every(u=>u.phone));assert.ok(data.technicians.every(t=>t.phone));
assert.ok(data.technicians.filter(t=>t.mobile_team).length>=4);
assert.ok(data.technicians.filter(t=>!t.mobile_team).length>=10);
const mine=await call('/overview',c);assert.equal(mine.status,200);assert.equal(mine.data.vehicles.length,2);assert.ok(mine.data.vehicles.every(v=>v.customer_id===c.id));assert.equal(mine.data.technicians.length,0);
const catalog=await call('/parts',c);assert.equal(catalog.status,200);assert.ok(catalog.data.parts.length>=65);assert.equal(new Set(catalog.data.parts.map(p=>p.category)).size,15);
assert.ok(catalog.data.parts.some(p=>p.stock===0));assert.ok(catalog.data.parts.some(p=>p.name.includes('15W-40')));
const v=mine.data.vehicles[0],center=data.centers[0];
const requested_date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Dhaka',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(Date.now()+86400000));
const body={vehicle_id:v.id,center_id:center.id,service_type:'Regular service',requested_date,notes:'Integration test'};
const book=body=>call('/bookings',{...c,method:'POST',body});
assert.equal((await book(body)).status,400);
assert.equal((await book({...body,requested_mileage:Math.max(0,v.mileage-1)})).status,400);
const valid=await book({...body,requested_mileage:v.mileage+100});assert.equal(valid.status,201,JSON.stringify(valid.data));assert.equal(valid.data.requested_mileage,v.mileage+100);
const after=await call('/overview',c);assert.equal(after.data.vehicles.find(x=>x.id===v.id).mileage,v.mileage);
assert.equal((await book({...body,requested_mileage:v.mileage+100})).status,409);
console.log('Seed, roles, category counts, parts and booking mileage checks passed.');
