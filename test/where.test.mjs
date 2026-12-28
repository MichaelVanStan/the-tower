// Where each person waits, and who is free in the kitchen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { canClear, classify, nearest } from '../public/where.js';
import { faceFor } from '../public/faces.js';
import { Bench, MOST } from '../public/bench.js';

const H = 36e5, now = 1e12, config = { rooms: { keeper: { keep: true } }, kitchen: { projects: ['scratchpad'] } };
const agent = (hours, need, more = {}, note = {}) => ({ id: 'a', repo: 'alpha', type: 'claude', state: 'done', monitoring: false, message: 'Done.', title: 'Work', since: now - hours * H, note: need && { need, seenAt: now - hours * H, ...note }, ...more });
const see = (a, set = {}, used) => classify(a, { ...config, ...set }, used, now), at = (...x) => { const v = see(...x); return v.packed ? 'packed' : v.place; }, how = (...x) => `${see(...x).kind} at the ${at(...x)}`;

test('someone who needs you waits in the penthouse for as long as it takes', () => {
  for (const hours of [0.1, 6, 12, 71, 24 * 10]) for (const need of ['decide', 'act']) assert.equal(at(agent(hours, need)), 'queue', `${need} after ${hours} hours`);
  assert.equal(at(agent(12, 'decide', { state: 'blocked' })), 'queue'); assert.equal(at(agent(80, 'act', { state: 'working', monitoring: true })), 'queue');
});
test('a report, or something set aside, keeps them at their desk', () => {
  assert.equal(at(agent(12, 'review', {}, { seenAt: null })), 'desk'); assert.equal(at(agent(12, 'decide', {}, { laterUntil: now + H })), 'desk'); assert.equal(at(agent(12, 'decide', {}, { laterUntil: now - 1 })), 'queue');
});
test('a report stays flagged after it is opened, until you reply or mark it done', () => {
  assert.equal(see(agent(2, 'review', {}, { seenAt: null })).kind, 'report');
  assert.equal(see(agent(2, 'review', {}, { seenAt: now - H })).kind, 'report');
  assert.equal(see(agent(0.1, 'review', {}, { seenAt: now - H, repliedAt: now })).kind, 'settled');
  assert.equal(see(agent(0.1, 'review', {}, { seenAt: now - H, doneAt: now })).kind, 'settled');
});
test('whoever has nothing open falls asleep at their desk after an hour', () => {
  assert.equal(how(agent(0.5, 'none')), 'settled at the desk'); for (const a of [agent(1.1, 'none'), agent(6, 'decide', {}, { doneAt: now })]) assert.equal(how(a), 'asleep at the desk');
  assert.equal(how(agent(1.1, 'none'), { sleepAfterHours: 4 }), 'settled at the desk'); assert.equal(how(agent(5, 'none'), { sleepAfterHours: 4 }), 'asleep at the desk');
});
test('nobody sleeps while there is something for you', () => {
  for (const a of [agent(12, 'decide'), agent(12, 'review', {}, { seenAt: null }), agent(12, 'review'), agent(12, 'decide', {}, { laterUntil: now + H }), agent(12, 'decide', {}, { parkedAt: now - 5 * H }), agent(12, 'none', { state: 'working', monitoring: true })]) assert.notEqual(see(a).kind, 'asleep');
});
test('working, sorting or running a background job keeps them at their desk', () => {
  assert.equal(at(agent(5, null, { state: 'working', message: '' })), 'desk'); assert.equal(at(agent(5, null)), 'desk'); assert.equal(at(agent(5, 'none', { state: 'working', monitoring: true })), 'desk');
});
test('a conversation cannot be cleared while a background job is still running', () => {
  const v = { terminal: 'term_1', type: 'claude', state: 'working', monitoring: true, kind: 'watching', message: 'Done.', title: 'Work' };
  assert.equal(canClear(v), false); assert.equal(canClear({ ...v, monitoring: false, state: 'done', kind: 'settled' }), true);
});
test('whoever has no conversation is awake at their desk, however long it takes', () => {
  const clear = { message: '', title: null }; for (const hours of [0.1, 1.1, 20]) assert.equal(how(agent(hours, null, clear)), 'free at the desk');
});
test('someone cleared, or a new hire, keeps the floor open for a while', () => {
  const clear = { message: '', title: null }, open = (...x) => see(...x).fresh; assert.equal(open(agent(0.9, null, clear)), true); assert.equal(open(agent(1.1, null, clear)), false); assert.equal(open(agent(1.1, null, clear), { sleepAfterHours: 4 }), true);
  const hired = agent(5, null, { ...clear, hired: { at: now - 5 * H } }); assert.equal(open(hired), true); assert.equal(open(hired, {}, new Set(['a'])), false);
});
test('nobody on a project looks like someone else there', () => {
  const v = (id, o = {}) => ({ id, workspaceId: 'same', repo: 'alpha', type: 'claude', ...o }), team = []; for (let i = 0; i < 11; i++) { const p = v(`${i}`); team.push({ ch: faceFor(p, team), v: p }); } assert.equal(new Set(team.map((o) => o.ch)).size, 11);
  const mate = { ch: 6, v: v('old') }, busy = Array.from({ length: 60 }, (_, i) => ({ ch: i % 11 === 6 ? 0 : i % 11, v: v(`b${i}`, { repo: 'beta' }) })); // everyone else in the building has every face but that one
  assert.notEqual(faceFor(v('new', { hired: { ch: 6 } }), [mate, ...busy]), 6); assert.equal(faceFor(v('new', { hired: { ch: 6 } }), busy), 6); assert.equal(faceFor(v('new', { repo: 'beta', hired: { ch: 6 } }), [mate]), 6);
  assert.notEqual(faceFor(v('new', { repo: 'room:x', project: 'alpha', hired: { ch: 6 } }), [{ ch: 6, v: v('old', { repo: 'room:y', project: 'alpha' }) }]), 6);
  assert.equal(faceFor(v('c', { type: 'codex' }), [{ ch: 11, v: v('d', { type: 'codex' }) }]), 11); assert.equal(faceFor({ id: 'temp:1', kind: 'temp', repo: '', type: 'claude', ch: 4 }, [{ ch: 4, v: { kind: 'temp', repo: '', type: 'claude' } }]), 4);
});
test('an agent that could not answer comes to you, and does not look cleared', () => {
  const a = agent(0.1, 'act', { message: '', title: null, failed: { error: 'model_not_found', message: 'No such model' } }), v = classify(a, config, undefined, now); assert.deepEqual([v.kind, v.place, v.board, v.isOpen], ['failed', 'queue', 'now', true]);
  assert.equal(classify({ ...a, repo: 'scratchpad' }, config, undefined, now).place, 'queue'); assert.equal(classify({ ...a, note: { ...a.note, doneAt: now } }, config, undefined, now).kind, 'settled'); assert.equal(classify({ ...a, state: 'working' }, config, undefined, now).kind, 'working');
});
test('kitchen threads stay in the kitchen', () => {
  for (const a of [agent(5, 'none', { repo: 'scratchpad' }), agent(30, 'none', { repo: 'scratchpad' }), agent(5, null, { repo: 'scratchpad', message: '', title: null })]) assert.equal(at(a), 'desk');
  assert.equal(at(agent(5, 'decide', { repo: 'scratchpad' })), 'queue');
});
test('nobody disappears, however long they are quiet', () => {
  for (const days of [4, 30, 400]) { assert.equal(how(agent(24 * days, 'none')), 'asleep at the desk'); assert.equal(how(agent(24 * days, 'review')), 'report at the desk'); assert.equal(how(agent(24 * days, null, { message: '', title: null })), 'free at the desk'); }
});
test('desks: whoever is awake sits by the elevator, and the longest asleep at the far end', () => {
  const team = (...L) => L.map(([id, ...x]) => see({ ...agent(...x), id, hired: { at: Number(id.slice(1)) } })).sort(nearest).map((v) => v.id).join(' '), work = { state: 'working', message: '' }, clear = { message: '', title: null };
  assert.equal(team(['a1', 50, 'none'], ['a2', 5, 'none'], ['a3', 3, null, work], ['a4', 0.5, 'none'], ['a5', 9, 'decide'], ['a6', 0.1, null, work]), 'a3 a4 a5 a6 a2 a1'); // awake: in the order they came, so a reply moves nobody
  assert.equal(team(['a1', 2, null, clear], ['a2', 4, 'none'], ['a3', 30, 'review', {}, { seenAt: null }], ['a4', 6, 'none', { state: 'working', monitoring: true }], ['a5', 0.1, null, clear]), 'a3 a4 a5 a1 a2'); // cleared: awake, but with nothing to do
  assert.equal(team(['a2', 5, 'none'], ['a1', 5, 'none']), 'a1 a2'); const now = [{ id: 'new', kind: 'starting', hired: { at: 9 } }, see(agent(5, 'none'))].sort(nearest); assert.equal(now[0].id, 'new');
});
const pack = { packAwayAfterDays: 3, packAwayOpenAfterDays: 7 };
test('quiet threads are packed away if your settings say so, unless the project is kept', () => {
  assert.equal(at(agent(80, 'none'), pack), 'packed'); assert.equal(how(agent(80, 'none', { repo: 'keeper' }), pack), 'asleep at the desk'); assert.equal(at(agent(80, 'review', {}, { seenAt: null }), pack), 'desk'); assert.equal(at(agent(24 * 8, 'review', {}, { seenAt: null }), pack), 'packed');
  assert.equal(at(agent(24 * 8, 'review', {}, { seenAt: null }), { packAwayAfterDays: 3 }), 'desk'); assert.equal(see(agent(80, 'none'), pack).place, 'desk'); // shown again, they are asleep on their own floor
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
