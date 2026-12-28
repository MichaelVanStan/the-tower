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
  await assert.rejects(l.clear(agent({ state: 'working', monitoring: true }), true), /background job is still running/); assert.equal(ran.length, 2);
});

test('Clear finds the matching session transcript first', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tower history ')), session = '4ef61b90-c7c7-4871-9f90-e88f5ddd5e5a', target = path.join(root, path.resolve('C:\\repo').replace(/[^a-zA-Z0-9]/g, '-'));
  fs.mkdirSync(target, { recursive: true });
  const line = JSON.stringify({ type: 'assistant', isSidechain: false, message: { content: [{ type: 'text', text: 'Done.' }] }, Title: 'Work' });
  fs.writeFileSync(path.join(target, `${session}.jsonl`), `${line}\n`); fs.writeFileSync(path.join(target, 'aa9f3b27-74ab-4768-a0a2-25da460854c4.jsonl'), `${line.replace('Work', 'Other')}\n`);
  const { l } = make(); l.projects = root;
  assert.equal(await l.conversation(agent({ path: 'C:\\repo', session })), session);
});

test('Clear anyway skips the transcript lookup', async () => {
  const { l } = make(); l.conversation = async () => { throw new Error('should not scan'); };
  assert.deepEqual(await l.clear(agent(), true), { cleared: true, undo: false });
});

test('Clear rechecks Orca state after looking up the transcript', async () => {
  const { l, ran } = make();
  await assert.rejects(l.clear(agent(), true, async () => agent({ state: 'working' })), /in the middle of something/);
  await assert.rejects(l.clear(agent(), true, async () => agent({ state: 'working', monitoring: true })), /background job is still running/);
  assert.equal(ran.length, 0);
});

test('two Clear requests for one worker cannot overlap', async () => {
  const { l } = make(); let finish; l.conversation = () => new Promise((ok) => { finish = () => ok(null); });
  const first = l.clear(agent(), false); await new Promise((ok) => setImmediate(ok));
  await assert.rejects(l.clear(agent(), false), /already in progress/); finish();
  assert.deepEqual(await first, { ask: 'lost' });
});
