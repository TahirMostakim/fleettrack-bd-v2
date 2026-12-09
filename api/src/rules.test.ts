import test from 'node:test';
import assert from 'node:assert/strict';
import { addMonthsSafe, nextService, serviceFlag, validTransition, roadsideTransitions, bookingTransitions, bangladeshDate, canShareCheckin } from './rules.js';
test('calendar month clips correctly in leap year', () => assert.equal(addMonthsSafe('2028-01-31',1),'2028-02-29'));
test('calendar month clips correctly in normal year', () => assert.equal(addMonthsSafe('2027-01-31',1),'2027-02-28'));
test('missing maintenance interval stays unconfigured', () => assert.deepEqual(nextService('2026-12-09',1000,null,null),{nextServiceDate:null,nextServiceMileage:null}));
test('mileage takes precedence if due before date', () => assert.equal(serviceFlag({next_service_date:'2027-07-01',next_service_mileage:5000,mileage:5000},'2026-12-09'),'overdue'));
test('roadside must be accepted before assignment', () => { assert.equal(validTransition(roadsideTransitions,'pending','assigned'),false); assert.equal(validTransition(roadsideTransitions,'accepted','assigned'),true); });
test('completed bookings cannot be reopened', () => assert.equal(validTransition(bookingTransitions,'completed','confirmed'),false));

test('Bangladesh midnight is used for reminders',()=>assert.equal(bangladeshDate(new Date('2026-12-09T18:01:00Z')),'2026-12-10'));
test('check-in requires the actual consenting owner',()=>{
  const v={customer_id:'a',gps_consent:true};
  assert.equal(canShareCheckin({id:'a',role:'customer'},v),true);
  assert.equal(canShareCheckin({id:'b',role:'customer'},v),false);
  assert.equal(canShareCheckin({id:'a',role:'dealer'},v),false);
  assert.equal(canShareCheckin({id:'a',role:'customer'},{...v,gps_consent:false}),false);
});
