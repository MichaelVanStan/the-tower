// Clearing: who is sent to the staff room, and who gets a fresh start at their own desk.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { Leaving } from '../leaving.mjs';

const make = () => { const ran = [], l = new Leaving(fs.mkdtempSync(path.join(os.tmpdir(), 'tower leaving ')), async (...a) => { ran.push(a); return {}; }); return { l, ran }; };
const agent = (o = {}) => ({ id: 'a', terminal: 'term_1', type: 'claude', state: 'done', monitoring: false, message: 'Done.', title: 'Work', since: Date.now() - 6e4, ...o }), empty = (o) => agent({ message: '', title: null, since: Date.now(), ...o });

test('Clear sends them off, a fresh start does not, and both end the conversation', async () => {
  const { l, ran } = make(); assert.deepEqual(await l.clear(agent(), false), { ask: 'lost' }); assert.equal(ran.length, 0); assert.equal(l.isOff(agent()), false);
  await l.clear(agent(), true); assert.equal(l.isOff(empty()), true); await l.clear(agent(), true, true); assert.equal(l.isOff(empty()), false);
  assert.deepEqual(ran.map((r) => r[4]), ['--text=/clear', '--text=/clear']); await l.clear(agent({ type: 'codex' }), true, true); assert.equal(ran[2][4], '--text=/new');
});
test('someone sent off stays so until they have work again', async () => {
  const { l } = make(); await l.clear(agent(), true); const at = l.off.get('term_1');
  l.settle([agent()], at + 5e3); assert.equal(l.isOff(agent()), true); // Orca still shows the old conversation for a moment
  l.settle([empty()], at + 6e5); assert.equal(l.isOff(agent()), true); l.settle([empty({ state: 'working', since: at + 6e5 })], at + 6e5 + 1); assert.equal(l.isOff(agent()), false);
  await l.clear(agent(), true); l.settle([], Date.now()); assert.equal(l.off.size, 0); // closed
});
