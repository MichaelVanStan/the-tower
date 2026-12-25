// Where each person waits, and who is free in the kitchen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { classify } from '../public/where.js';
import { Bench, MOST } from '../public/bench.js';

const H = 36e5, now = 1e12, config = { rooms: { keeper: { keep: true } }, kitchen: { projects: ['scratchpad'] } };
const agent = (hours, need, more = {}, note = {}) => ({ id: 'a', repo: 'alpha', type: 'claude', state: 'done', monitoring: false, message: 'Done.', title: 'Work', since: now - hours * H, note: need && { need, seenAt: now - hours * H, ...note }, ...more });
const at = (a, set = {}, used) => { const v = classify(a, { ...config, ...set }, used, now); return v.packed ? 'packed' : v.place; };

test('someone who needs you waits in the penthouse for as long as it takes', () => {
  for (const hours of [0.1, 6, 12, 71, 24 * 10]) for (const need of ['decide', 'act']) assert.equal(at(agent(hours, need)), 'queue', `${need} after ${hours} hours`);
  assert.equal(at(agent(12, 'decide', { state: 'blocked' })), 'queue'); assert.equal(at(agent(80, 'act', { state: 'working', monitoring: true })), 'queue');
});
test('something to read, or set aside, keeps them at their desk', () => {
  assert.equal(at(agent(12, 'review', {}, { seenAt: null })), 'desk'); assert.equal(at(agent(12, 'decide', {}, { laterUntil: now + H })), 'desk'); assert.equal(at(agent(12, 'decide', {}, { laterUntil: now - 1 })), 'queue');
});
test('project staff with nothing open go to the staff room after an hour', () => {
  assert.equal(at(agent(0.5, 'none')), 'desk'); assert.equal(at(agent(1.1, 'none')), 'lounge'); assert.equal(at(agent(20, 'review')), 'lounge'); assert.equal(at(agent(6, 'decide', {}, { doneAt: now })), 'lounge');
  assert.equal(at(agent(1.1, 'none'), { staffRoomAfterHours: 4 }), 'desk'); assert.equal(at(agent(5, 'none'), { staffRoomAfterHours: 4 }), 'lounge');
});
test('working, sorting or running a background job keeps them at their desk', () => {
  assert.equal(at(agent(5, null, { state: 'working', message: '' })), 'desk'); assert.equal(at(agent(5, null)), 'desk'); assert.equal(at(agent(5, 'none', { state: 'working', monitoring: true })), 'desk');
});
test('cleared staff keep their project and wait in the staff room; a new hire waits at a desk', () => {
  const clear = { message: '', title: null }; assert.equal(at(agent(0.1, null, clear)), 'lounge');
  const hired = agent(0.1, null, { ...clear, hired: { at: now - 0.1 * H } }); assert.equal(at(hired), 'desk'); assert.equal(at(hired, {}, new Set(['a'])), 'lounge');
});
test('kitchen threads stay in the kitchen', () => {
  for (const a of [agent(5, 'none', { repo: 'scratchpad' }), agent(30, 'none', { repo: 'scratchpad' }), agent(5, null, { repo: 'scratchpad', message: '', title: null })]) assert.equal(at(a), 'desk');
  assert.equal(at(agent(5, 'decide', { repo: 'scratchpad' })), 'queue');
});
test('quiet threads are packed away, unless the project is kept', () => {
  assert.equal(at(agent(80, 'none')), 'packed'); assert.equal(at(agent(80, 'none', { repo: 'keeper' })), 'lounge'); assert.equal(at(agent(80, 'review', {}, { seenAt: null })), 'desk'); assert.equal(at(agent(24 * 8, 'review', {}, { seenAt: null })), 'packed');
  assert.equal(classify(agent(80, 'none'), config, undefined, now).place, 'desk'); // shown again, they are asleep on their own floor
});

const types = (b) => b.people.map((p) => p.type).join(), LEAST = ['claude', 'claude', 'codex'];
test('the kitchen always has the free agents your settings ask for', () => {
  const b = new Bench(); b.need(LEAST); assert.equal(types(b), 'claude,claude,codex'); assert.ok(b.people.every((p) => !p.enters));
  const [first] = b.people; assert.equal(b.take(first.id), first); assert.equal(types(b), 'claude,claude,codex'); assert.ok(b.people[0].enters); assert.notEqual(b.people[0].id, first.id); assert.equal(b.take('nobody'), null);
});
test('someone who leaves a project adds one, and nobody new comes until there are too few', () => {
  const b = new Bench(); b.need(LEAST); const p = b.add('claude', 4); assert.equal(b.people.length, 4); assert.equal(p.ch, 4);
  b.take(b.people[2].id); assert.equal(types(b), 'claude,claude,claude'); b.take(b.people[0].id); assert.equal(types(b), 'codex,claude,claude');
});
test('the kitchen holds only so many, and the one who waited longest makes room', () => {
  const b = new Bench(); b.need(LEAST); const first = b.people[0]; let out = null; while (!out) { b.add('claude', 1); out = b.crowded(); } assert.equal(out, first); assert.equal(b.people.length, MOST); assert.equal(b.crowded(), null);
});
test('free agents are the same people after a reload, unless the settings changed', () => {
  const b = new Bench(); b.need(LEAST); b.add('claude', 7); const kept = JSON.parse(JSON.stringify(b.save()));
  const same = new Bench(kept); same.need(LEAST); assert.deepEqual(same.people.map((p) => [p.type, p.ch]), b.people.map((p) => [p.type, p.ch]));
  const other = new Bench(kept); other.need(['codex']); assert.equal(types(other), 'codex'); other.need([]); assert.equal(types(other), '');
  for (const bad of [null, 5, {}, { types: 'claude,claude,codex', people: [{ type: 3 }] }]) { const x = new Bench(bad); x.need(LEAST); assert.equal(types(x), 'claude,claude,codex'); }
});
