// Run against the local seeded development API: node scripts/test-roles.mjs
import assert from 'node:assert/strict';
const base='http://localhost:4000/api';
async function call(path,{method='GET',body,cookie,account}={}){
  const res=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{}),...(account?{'X-FleetTrack-Account':account}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  const data=await res.json();
  return {status:res.status,data,cookie:res.headers.getSetCookie().find(c=>c.startsWith('ft_session_v2='))?.split(';')[0]};
}
const dealerEmail=process.env.DEMO_ADMIN_EMAIL||'admin@gmail.com';
const customerEmail=process.env.DEMO_CUSTOMER_EMAIL||'customer@gmail.com';
const dealerPassword=process.env.DEMO_ADMIN_PASSWORD||'1234';
const customerPassword=process.env.DEMO_CUSTOMER_PASSWORD||'1234';
const login=(email,password,role)=>call('/auth/login',{method:'POST',body:{email,password,role}});
assert.equal((await login(customerEmail,customerPassword,'dealer')).status,403);
assert.equal((await login(dealerEmail,dealerPassword,'customer')).status,403);
const dealer=await login(dealerEmail,dealerPassword,'dealer');
const customer=await login(customerEmail,customerPassword,'customer');
assert.equal(dealer.status,200);assert.equal(customer.status,200);
assert.equal(dealer.data.user.role,'dealer');assert.equal(customer.data.user.role,'customer');
assert.ok(dealer.cookie);assert.ok(customer.cookie);
const key=u=>u.id+':'+u.role;
const d={cookie:dealer.cookie,account:key(dealer.data.user)};
const c={cookie:customer.cookie,account:key(customer.data.user)};
assert.equal((await call('/me',c)).data.user.role,'customer');
const view=await call('/overview',c);
assert.equal(view.status,200);assert.equal(view.data.account.id,customer.data.user.id);
for(const field of ['sales','customers','technicians','revenue'])assert.deepEqual(view.data[field],[],field+' must be hidden');
assert.ok(view.data.vehicles.every(v=>v.customer_id===customer.data.user.id));
for(const path of ['/customers','/vehicles','/centers','/packages','/technicians','/services','/documents']){
  assert.equal((await call(path,{...c,method:'POST',body:{}})).status,403,path);
}
assert.equal((await call('/overview',{cookie:dealer.cookie,account:c.account})).status,401);
assert.equal((await call('/overview',{cookie:customer.cookie,account:d.account})).status,401);
assert.equal((await call('/bookings',{...d,method:'POST',body:{}})).status,403);
assert.equal((await call('/roadside',{...d,method:'POST',body:{}})).status,403);
console.log('Role isolation checks passed.');
