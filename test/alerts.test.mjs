// When an alert goes up, what it says, and when it goes away.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Alerts, wording, levelOf } from '../public/alerts.js';

const w = (key, board = 'now', more) => ({ key, board, who: `Shop / ${key}`, kind: 'decide', text: `Question ${key}`, ...more }), keys = (r) => r && [r.about.map((x) => x.key).join(), r.loud];
test('only news makes an alert: not what was there when the page opened, and nothing twice', () => {
  const A = new Alerts(); assert.equal(A.look([w('a')], 'need'), null); assert.equal(A.look([w('a')], 'need'), null); assert.deepEqual(keys(A.look([w('a'), w('b')], 'need')), ['b', true]); assert.equal(A.look([w('a'), w('b')], 'need'), null);
});
test('one alert holds everything since you last looked, and goes away when it is handled', () => {
  const A = new Alerts(); A.look([], 'need'); A.look([w('a')], 'need'); assert.deepEqual(keys(A.look([w('a'), w('b')], 'need')), ['b,a', true]); assert.deepEqual(keys(A.look([w('b')], 'need')), ['b', false]); assert.deepEqual(keys(A.look([], 'need')), ['', false]); assert.equal(A.look([], 'need'), null);
});
test('while you look at the tower there is no alert, and what you saw there is not told later', () => {
  const A = new Alerts(); A.look([], 'need'); assert.equal(A.look([w('a')], 'need', true), null); assert.equal(A.look([w('a')], 'need'), null); A.look([w('a'), w('b')], 'need'); assert.deepEqual(keys(A.look([w('a'), w('b')], 'need', true)), ['', false]); assert.equal(A.look([w('a'), w('b')], 'need'), null);
});
test('you choose how much is told', () => {
  const all = [w('now'), w('next', 'next', { kind: 'act' }), w('read', 'read', { kind: 'report' })], told = (level) => { const A = new Alerts(); A.look([], level); return A.look(all, level)?.about.map((x) => x.key).join() ?? null; };
  assert.deepEqual(['now', 'need', 'all', 'off'].map(told), ['now', 'now,next', 'now,next,read', null]); assert.deepEqual([undefined, null, 'x', 'constructor', 'all'].map(levelOf), ['need', 'need', 'need', 'need', 'all']);
});
test('it says who, and what they want', () => {
  assert.deepEqual(wording([w('a')]), { title: 'Shop / a needs your answer', body: 'Question a' }); assert.equal(wording([w('a', 'now', { urgent: true })]).title, 'Urgent: Shop / a needs your answer'); assert.deepEqual(wording([w('a', 'now', { kind: 'remind', who: '', text: 'Call the bank' })]), { title: 'Reminder', body: 'Call the bank' });
  assert.deepEqual(wording(['a', 'b', 'c', 'd'].map((k) => w(k))), { title: '4 things need you', body: 'Shop / a: Question a\nShop / b: Question b\nShop / c: Question c\nand 1 more' }); assert.equal(wording([w('a', 'read', { kind: 'report' }), w('b', 'read', { kind: 'report' })]).title, '2 threads are waiting for your feedback'); assert.equal(wording([]), null);
});
