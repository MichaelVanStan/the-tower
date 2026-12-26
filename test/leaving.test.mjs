// Clearing ends the conversation, and asks first when it could not come back.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { Leaving } from '../leaving.mjs';

const make = () => { const ran = [], l = new Leaving(fs.mkdtempSync(path.join(os.tmpdir(), 'tower leaving ')), async (...a) => { ran.push(a); return {}; }); return { l, ran }; };
const agent = (o = {}) => ({ id: 'a', terminal: 'term_1', type: 'claude', state: 'done', monitoring: false, message: 'Done.', title: 'Work', since: Date.now() - 6e4, ...o });

test('Clear ends the conversation, and asks first when it would be lost', async () => {
  const { l, ran } = make(); assert.deepEqual(await l.clear(agent(), false), { ask: 'lost' }); assert.equal(ran.length, 0);
  assert.deepEqual(await l.clear(agent(), true), { cleared: true, undo: false }); await l.clear(agent({ type: 'codex' }), true); assert.deepEqual(ran.map((r) => r[4]), ['--text=/clear', '--text=/new']);
  await assert.rejects(l.clear(agent({ message: '', title: null }), true), /already clear/); await assert.rejects(l.clear(agent({ state: 'working' }), true), /in the middle/); assert.equal(ran.length, 2);
});
