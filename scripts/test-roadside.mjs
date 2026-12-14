// Run against an isolated development database. This test creates and closes two cases.
import assert from 'node:assert/strict';

if (process.env.FLEETTRACK_DISPOSABLE_TEST_DB !== 'yes') {
  throw new Error('This test requires an isolated disposable database.');
}

const base = 'http://127.0.0.1:4000/api';
async function call(path, {method = 'GET', session, body, status = 200} = {}) {
  const response = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(session && {Cookie: session.cookie, 'X-FleetTrack-Account': session.account})
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const data = await response.json();
  assert.equal(response.status, status, `${method} ${path}: ${JSON.stringify(data)}`);
  return {data, cookie: response.headers.getSetCookie().find(value => value.startsWith('ft_session_v2='))?.split(';')[0]};
}

async function login(email, role) {
  const {data, cookie} = await call('/auth/login', {method: 'POST', body: {email, password: '1234', role}});
  assert.ok(cookie);
  return {cookie, account: `${data.user.id}:${role}`};
}

const dealer = await login('admin@gmail.com', 'dealer');
const customer = await login('customer@gmail.com', 'customer');
const {data: initialProfile} = await call('/me', {session: dealer});
await call('/me/profile', {method: 'PATCH', session: customer, body: {full_name: 'Customer rename'}, status: 403});
await call('/me/profile', {method: 'PATCH', session: dealer, body: {full_name: ' '}, status: 400});
const {data: profile} = await call('/me/profile', {
  method: 'PATCH', session: dealer, body: {full_name: ' Dhaka Motor House '}
});
assert.equal(profile.user.id, initialProfile.user.id);
assert.equal(profile.user.full_name, 'Dhaka Motor House');
assert.equal((await call('/me', {session: dealer})).data.user.full_name, 'Dhaka Motor House');
await call('/me/profile', {method: 'PATCH', session: dealer, body: {full_name: initialProfile.user.full_name}});
const {data: ownerView} = await call('/overview', {session: customer});
const car = ownerView.vehicles.find(vehicle => vehicle.category === 'Car');
const bike = ownerView.vehicles.find(vehicle => vehicle.category === 'Motorcycle');
assert.ok(car && bike);

const request = (body, status) => call('/roadside', {method: 'POST', session: customer, body, status});
const dispatch = (id, body, status = 200) => call('/roadside/' + id, {method: 'PATCH', session: dealer, body, status});
const first = {vehicle_id: car.id, problem: 'Flat tyre', details: 'Meet at the main gate'};
await request(first, 400);
await request({...first, latitude: 23.77}, 400);
await request({...first, address: 'Tejgaon, Dhaka', callback_phone: 'placeholder-01X'}, 400);
const {data: roadside} = await request({...first, address: 'Tejgaon, Dhaka', callback_phone: '+1 (202) 555-0123'}, 201);
await request({...first, address: 'Same vehicle'}, 409);
assert.equal(roadside.status, 'pending');

const {data: dealerView} = await call('/overview', {session: dealer});
const dealerCase = dealerView.requests.find(entry => entry.id === roadside.id);
assert.equal(dealerCase.details, first.details);
assert.equal(dealerCase.callback_phone, '+12025550123');
assert.ok(dealerCase.customer_name);
assert.equal(dealerCase.customer_phone, '01X-0000-0002');
const {data: customerView} = await call('/overview', {session: customer});
const customerCase = customerView.requests.find(entry => entry.id === roadside.id);
assert.equal(customerCase.callback_phone, '+12025550123');
assert.ok(!('customer_phone' in customerCase));
assert.ok(dealerView.notifications.some(entry => entry.event_key === `roadside:${roadside.id}:new`));
const roster = dealerView.technicians.filter(team => team.mobile_team && team.enabled);
for (const category of ['Motorcycle', 'CNG', 'Car', 'Truck', 'Bus']) {
  assert.ok(roster.filter(team => team.categories.includes(category)).length >= 4, category);
}
const {data: team} = await call('/technicians', {
  method: 'POST', session: dealer, status: 201,
  body: {
    name: 'Dispatch test response team', phone: '01X-0000-0999', center_id: dealerView.centers[0].id,
    categories: ['Car', 'Motorcycle'], specialty: 'Roadside assistance', mobile_team: true
  }
});
const truckTeam = roster.find(t => t.categories.length === 1 && t.categories.includes('Truck'));
assert.ok(truckTeam);

await dispatch(roadside.id, {status: 'assigned', technician_id: team.id}, 409);
await dispatch(roadside.id, {status: 'accepted'});
await dispatch(roadside.id, {status: 'assigned', technician_id: truckTeam.id}, 400);
await dispatch(roadside.id, {status: 'assigned', technician_id: team.id, eta_minutes: 25});
const {data: pin} = await request({vehicle_id: bike.id, problem: 'Battery issue', latitude: 23.77, longitude: 90.38}, 201);
assert.equal(pin.address, '');
assert.equal(Number(pin.latitude), 23.77);
assert.equal(Number(pin.longitude), 90.38);
await dispatch(pin.id, {status: 'accepted'});
await dispatch(pin.id, {status: 'assigned', technician_id: team.id}, 409);
await dispatch(roadside.id, {status: 'on_the_way'});
await dispatch(roadside.id, {status: 'arrived'});
await dispatch(roadside.id, {status: 'completed'}, 400);
await dispatch(roadside.id, {status: 'completed', service_performed: 'Tyre repair', labour_cost: 199.75, parts_cost: 300.50});
await dispatch(roadside.id, {status: 'completed', service_performed: 'Tyre repair'}, 409);

const {data: history} = await call(`/roadside/${roadside.id}/history`, {session: customer});
assert.deepEqual(history.map(entry => entry.to_status), ['pending', 'accepted', 'assigned', 'on_the_way', 'arrived', 'completed']);
const {data: after} = await call('/overview', {session: customer});
assert.ok(after.requests.some(entry => entry.id === roadside.id && entry.status === 'completed'));
const services = after.services.filter(entry => entry.roadside_request_id === roadside.id);
assert.equal(services.length, 1);
assert.equal(Number(services[0].cost), 500.25);
assert.match(services[0].completed_on, /^\d{4}-\d{2}-\d{2}$/);

await dispatch(pin.id, {status: 'assigned', technician_id: team.id});
await dispatch(pin.id, {status: 'cancelled'});
console.log('Dealer profile, roadside roster, manual assignment, availability, GPS pin and completion checks passed.');
