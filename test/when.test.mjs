// Finding the time in what you type or say.
import test from 'node:test';
import assert from 'node:assert/strict';
import { whenIn, reminder, say } from '../public/when.js';

const now = +new Date(2026, 11, 30, 14, 20), at = (mo, d, h, m = 0, y = 2026) => +new Date(y, mo - 1, d, h, m), show = (t) => t && new Date(t).toString().slice(0, 21); // Wednesday, 2:20 PM
const is = (text, want, from = now) => assert.equal(show(whenIn(text, from)?.at ?? null), show(want), text);

test('how far away', () => { is('in an hour', now + 36e5); is('in 20 minutes', now + 12e5); is('in half an hour', now + 18e5); is('in a couple of hours', now + 72e5); is('in 2h', now + 72e5); is('in 1.5 hours', now + 54e5); is('in 3 days', at(1, 2, 9, 0, 2027)); is('in two weeks at 3pm', at(1, 13, 15, 0, 2027)); is('in a month', at(1, 30, 9, 0, 2027)); });
test('which day', () => {
  is('tomorrow', at(12, 31, 9)); is('tonight', at(12, 30, 20)); is('Monday', at(1, 4, 9, 0, 2027)); is('on Fri', at(1, 1, 9, 0, 2027)); is('mon 3pm', at(1, 4, 15, 0, 2027)); is('next Friday', at(1, 8, 9, 0, 2027)); is('next Monday', at(1, 4, 9, 0, 2027)); is('next week', at(1, 4, 9, 0, 2027)); is('this weekend', at(1, 2, 9, 0, 2027)); is('next month', at(1, 1, 9, 0, 2027));
  is('Jan 5', at(1, 5, 9, 0, 2027)); is('January 5th at noon', at(1, 5, 12, 0, 2027)); is('the 5th of January', at(1, 5, 9, 0, 2027)); is('on the 15th', at(1, 15, 9, 0, 2027)); is('on the 31st', at(12, 31, 9)); is('2027-02-01', at(2, 1, 9, 0, 2027)); is('Feb 30', null);
});
test('what time of day', () => {
  is('at 3', at(12, 30, 15)); is('at 9', at(12, 30, 21)); is('at 2', at(12, 31, 14)); is('at 9:30 pm', at(12, 30, 21, 30)); is('15:45', at(12, 30, 15, 45)); is('08:00', at(12, 31, 8)); is('tomorrow at 3', at(12, 31, 15)); is('9 am tomorrow', at(12, 31, 9)); is('tomorrow at 8', at(12, 31, 8)); is('tomorrow afternoon', at(12, 31, 14)); is('Monday morning at 8:30', at(1, 4, 8, 30, 2027)); is('tonight at 9', at(12, 30, 21)); is('tonight at 1', at(12, 31, 1));
  is('this evening', at(12, 30, 19)); is('this morning', at(12, 31, 9)); is('end of day', at(12, 30, 17)); is('at noon', at(12, 31, 12)); is('three o’clock', at(12, 30, 15)); is('half past four', at(12, 30, 16, 30)); is('quarter to 5', at(12, 30, 16, 45)); is('today at 6', at(12, 30, 18)); is('5 p.m.', at(12, 30, 17)); is('at 12', at(12, 31, 12)); is('12:30', at(12, 31, 12, 30)); is('12 am', at(12, 31, 0));
});
test('a day that is today, or a time that has passed', () => { is('Wednesday', at(1, 6, 9, 0, 2027)); is('Wednesday at 4', at(12, 30, 16)); is('today at 1 pm', null); is('tonight', at(12, 30, 21, 30), at(12, 30, 20, 30)); is('tonight', null, at(12, 30, 23)); is('today', null); });
test('no time in it', () => { for (const t of ['', 'check the draft', 'look at 3 files', 'version 2.5', 'at 25', 'the Monday report', 'you may go', '4 threads', 'the sun is out', 'May I?', 'in the kitchen', 'a 50% cut']) assert.equal(whenIn(t, now), null, t); });
test('a reminder is a time and what it is about', () => {
  const R = (t) => { const r = reminder(t, now); return r && [show(r.at), r.text]; }, monday = show(at(1, 4, 9, 0, 2027));
  assert.deepEqual(R('Remind me Monday to check the draft'), [monday, 'Check the draft']); assert.deepEqual(R('remind me to check the draft on Monday.'), [monday, 'Check the draft']); assert.deepEqual(R('Please remind me in 2 hours about the import'), [show(now + 72e5), 'The import']); assert.deepEqual(R('remind me tomorrow'), [show(at(12, 31, 9)), '']);
  assert.deepEqual(R('Remind me at 5 p.m. to call the bank'), [show(at(12, 30, 17)), 'Call the bank']); assert.deepEqual(R('remind me to look at the Monday report tomorrow at 10'), [show(at(12, 31, 10)), 'Look at the Monday report']); assert.deepEqual(R('remind me on Friday, to pay the 3 invoices'), [show(at(1, 1, 9, 0, 2027)), 'Pay the 3 invoices']);
  for (const t of ['remind me why we did this on Monday', 'remind me to check the draft', 'Remind me Monday to check it. Also make it blue', 'remind me every Monday to check', 'Send the report on Monday', 'Did you remind me Monday?', '', null, 'remind me Monday to check it\nand build the page']) assert.equal(reminder(t, now), null, String(t));
});
test('says the time the way you would', () => { const s = (t) => say(t, now, 'en-US').replace(/ /g, ' '); assert.deepEqual([at(12, 30, 21, 15), at(12, 31, 9), at(1, 4, 9, 0, 2027), at(1, 12, 9, 0, 2027), at(12, 20, 9)].map(s), ['today 9:15 PM', 'tomorrow 9:00 AM', 'Mon 9:00 AM', 'Tue, Jan 12, 2027, 9:00 AM', 'Sun, Dec 20, 9:00 AM']); });
