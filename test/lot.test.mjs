// The parking lot: what you read and will act on later, with no set time.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { Lot, belongs, KEEP } from '../public/lot.js';
import { SavedLot } from '../lot.mjs';
import { classify } from '../public/where.js';

const a = { id: 'pane-1', session: 's1', repo: 'alpha', workspace: 'Checkout', title: 'Checkout flow' }, thread = { text: 'Sign in to the store' };
const texts = (lot) => lot.open.map((i) => i.text);

test('a parked thread waits in the lot, and only for the message you parked', () => {
  const lot = new Lot(), i = lot.park(a, 'sig-1', thread); assert.deepEqual([i.kind, i.repo, i.workspace, i.title], ['thread', 'alpha', 'Checkout', 'Checkout flow']);
  assert.equal(lot.since(a, 'sig-1'), i.at); assert.equal(lot.since(a, 'sig-2'), null); assert.equal(lot.since({ ...a, id: 'pane-2', session: 's2' }, 'sig-1'), null);
});
test('parking the same thing twice keeps one', () => {
  const lot = new Lot(), offer = { kind: 'offer', text: 'Write a short page?', options: ['Yes', 'No'] }; assert.equal(lot.park(a, 'x', thread).id, lot.park(a, 'x', thread).id); assert.equal(lot.park(a, 'x', offer).id, lot.park(a, 'x', offer).id); assert.equal(lot.open.length, 2);
});
test('what an agent says next does not lose what you parked, nor does clearing it or letting it go', () => {
  const lot = new Lot(); lot.park(a, 'x', thread); lot.sync([{ ...a, now: 'y' }], (v) => v.now); lot.sync([{ ...a, session: 's9' }], () => null); lot.sync([], () => null); assert.deepEqual(texts(lot), ['Sign in to the store']);
});
test('a stop you parked is over once the agent has moved on', () => {
  const lot = new Lot(); lot.park(a, 'stop:5', thread); lot.sync([], () => null); lot.sync([a], () => 'stop:5'); assert.equal(lot.open.length, 1); lot.sync([a], () => null); assert.equal(lot.open.length, 0);
});
test('answering or finishing a thread takes it out, and keeps the other things you parked from it', () => {
  const lot = new Lot(); lot.park(a, 'old', { text: 'From an earlier message' }); lot.park(a, 'x', thread); lot.park(a, 'x', { kind: 'offer', text: 'Write a short page?' }); lot.settle(a, 'x'); assert.deepEqual(texts(lot), ['From an earlier message', 'Write a short page?']);
});
test('ticked off can be put back, dropped is gone', () => {
  const lot = new Lot(), { id } = lot.park(a, 'x', thread); lot.mark(id, 'done'); assert.equal(lot.open.length, 0); lot.mark(id, 'back'); assert.equal(lot.open.length, 1); lot.mark(id, 'drop'); assert.equal(lot.items.length, 0);
  assert.throws(() => lot.mark(id, 'done'), /no longer/); assert.throws(() => lot.mark(lot.park(a, 'x', thread).id, 'nonsense'), /Unknown/);
});
test('an idea needs no thread, and can be changed later', () => {
  const lot = new Lot(), i = lot.jot({ text: '  A map of the shop  ' }); assert.deepEqual([i.kind, i.text, i.repo], ['idea', 'A map of the shop', '']); assert.ok(!belongs(i, a)); assert.ok(!belongs(i, { id: undefined, session: null }));
  lot.jot({ id: i.id, text: 'A map of every shop', repo: 'alpha' }); assert.deepEqual([lot.open.length, i.text, i.repo], [1, 'A map of every shop', 'alpha']); for (const text of ['', '  ', null, 5, 'x'.repeat(8001)]) assert.throws(() => lot.jot({ text })); assert.throws(() => lot.jot({ id: 'gone', text: 'x' }), /no longer/);
});
test('only sound things are parked', () => {
  const lot = new Lot(), i = lot.park(a, 'x', { kind: 'nonsense', text: 'Q', options: ['a', 5, 'b', 'c', 'd'] }); assert.equal(i.kind, 'thread'); assert.deepEqual(lot.park(a, 'x', { kind: 'answer', text: 'Q', options: ['a', 5, 'b', 'c', 'd'] }).options, ['a', 'b', 'c']); assert.throws(() => lot.park(a, 'x', { kind: 'answer', text: ' ' }));
});
test('someone brought back finds what you parked, also at another desk', () => {
  const lot = new Lot(), i = lot.park(a, 'x', thread); assert.ok(belongs(i, { id: 'pane-7', session: 's1' })); assert.ok(belongs(i, { id: 'pane-1', session: null })); assert.ok(!belongs(i, { id: 'pane-1', session: 's9' }));
});
test('it is all still there after a restart, and old ticked-off things are cleared away', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tower-lot-')); try {
    const lot = new SavedLot(dir); lot.park(a, 'x', thread); const old = lot.jot({ text: 'Old' }), recent = lot.jot({ text: 'Recent' }); lot.mark(old.id, 'done'); old.doneAt -= KEEP + 1; lot.mark(recent.id, 'done');
    const again = new SavedLot(dir); assert.deepEqual(texts(again), ['Sign in to the store']); assert.deepEqual(again.items.map((i) => i.text), ['Sign in to the store', 'Recent']); assert.equal(again.since(a, 'x'), lot.since(a, 'x'));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

const H = 36e5, now = 1e12, at = (hours, note, more = {}, set = {}) => classify({ id: 'a', repo: 'alpha', type: 'claude', state: 'done', message: 'Done.', title: 'Work', since: now - hours * H, note: { need: 'decide', seenAt: now, ...note }, ...more }, { rooms: {}, ...set }, new Set(), now);
test('someone parked goes back to their desk, whatever they wanted', () => {
  for (const need of ['decide', 'act', 'review', 'none']) { const v = at(3, { need, parkedAt: now - 1000 }); assert.deepEqual([v.kind, v.place, v.board, v.isOpen, v.lit], ['parked', 'desk', null, true, false], need); }
  assert.equal(at(3, { parkedAt: now }, { state: 'blocked' }).kind, 'parked'); assert.equal(at(3, { parkedAt: now }, { state: 'working' }).kind, 'working'); assert.equal(at(3, { doneAt: now - 5, parkedAt: now }).kind, 'parked');
});
test('their floor stays open for an hour, and they are packed away only if your settings say so', () => {
  assert.ok(at(30, { parkedAt: now - 0.5 * H }).fresh); assert.ok(!at(30, { parkedAt: now - 2 * H }).fresh); const days = (n, set) => at(24 * 30, { parkedAt: now - n * 24 * H }, {}, set).packed, week = { packAwayOpenAfterDays: 7 }; assert.equal(days(300), false); assert.equal(days(0, week), false); assert.equal(days(6, week), false); assert.equal(days(8, week), true);
});
test('a reminder has a time and stays until you are done with it, also when its thread is gone', () => {
  const lot = new Lot(), H = 36e5, t = Date.now(), own = lot.remind({ text: ' Call the bank ', until: t + H }), from = lot.remind({ text: 'Check the draft', until: t + H, about: 'The draft' }, a); assert.deepEqual([own.kind, own.text, own.repo, own.agent], ['remind', 'Call the bank', '', undefined]); assert.ok(belongs(from, a)); assert.deepEqual([from.about, from.title], ['The draft', 'Checkout flow']);
  lot.sync([], () => null); lot.settle(a, 'x'); assert.equal(lot.open.length, 2); assert.equal(lot.since(a, 'x'), null); lot.time(own.id, t + 2 * H); assert.equal(own.until, t + 2 * H); lot.time(own.id, null); assert.ok(!('until' in own)); lot.jot({ id: from.id, text: 'Check it' }); assert.deepEqual([from.text, from.until, from.kind], ['Check it', undefined, 'remind']);
  for (const until of [undefined, null, 'x', NaN, t - 2 * H, t + 900 * 864e5]) assert.throws(() => lot.remind({ text: 'x', until }), /time/); assert.throws(() => lot.remind({ text: ' ', until: t + H })); lot.mark(own.id, 'done'); lot.time(own.id, t + H); assert.ok(lot.open.includes(own));
});
