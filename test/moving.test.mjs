// What a new worker gets when an idea moves to a floor.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { talkIn, talkOf, ownFiles, brief, Moving } from '../moving.mjs';

const say = (type, content, more) => JSON.stringify({ type, message: { content }, ...more }), text = (t) => [{ type: 'text', text: t }], use = (input) => say('assistant', [{ type: 'tool_use', name: 'x', input }]);
const idea = { title: 'Coffee page', talk: [{ who: 'you', text: 'A page that sells coffee' }, { who: 'agent', text: 'Two ways: a shop or a list.' }], files: ['/ideas/coffee'], file: '/ideas/coffee/conversation.md' };

test('the conversation has both sides, without steps, hidden notes or repeats', () => {
  const log = [say('user', 'First'), use({ command: 'ls' }), say('assistant', text('One.')), say('user', [{ type: 'tool_result', content: 'x' }]), say('assistant', text('Two.')), say('user', 'Hidden', { isMeta: true }), say('user', '<task-notification>x</task-notification>'), say('user', 'Second'), say('assistant', text('From a helper'), { isSidechain: true }), say('assistant', text('Three.')), '{"type":"assistant","message":{"con'].join('\n');
  assert.deepEqual(talkIn(log), [{ who: 'you', text: 'First' }, { who: 'agent', text: 'One.\n\nTwo.' }, { who: 'you', text: 'Second' }, { who: 'agent', text: 'Three.' }]);
  assert.deepEqual(talkOf([{ kind: 'message', role: 'user', text: 'Hi' }, { kind: 'tool', role: 'assistant', text: 'x' }, { kind: 'message', role: 'assistant', text: ' ' }, { kind: 'message', role: 'assistant', text: 'Hello' }]), [{ who: 'you', text: 'Hi' }, { who: 'agent', text: 'Hello' }]);
});
test('an idea takes its own files along, not those of other ideas', () => {
  const names = ['app', 'coffee', 'coffee shop', 'notes.txt', 'other', 'tea'], own = (...uses) => ownFiles(uses.map(use).join('\n'), '/home/me/ideas', names);
  assert.deepEqual(own({ file_path: '/home/me/ideas/coffee/src/a.js', content: 'x' }, { file_path: '/home/me/ideas/other/b.js' }), ['coffee']); // the second was only read
  assert.deepEqual(own({ command: 'mkdir -p "coffee shop/app" && touch notes.txt' }), ['coffee shop', 'notes.txt']); assert.deepEqual(own({ command: 'ls coffee' }, { command: 'cat tea/readme.md' }), []);
  assert.deepEqual(own({ command: 'mkdir /home/me/ideas/tea' }, { command: 'cp x ./other/' }, { command: 'mkdir teapot' }), ['other', 'tea']); assert.deepEqual(own({ file_path: '/elsewhere/coffee/a.js', content: 'x' }), []);
  assert.deepEqual(ownFiles(use({ file_path: 'C:\\Me\\Ideas\\Coffee\\a.js', new_string: 'x' }), 'C:/me/ideas', ['Coffee']), ['Coffee']);
});
test('the first message starts with what you want, names the files, and always fits', () => {
  const t = brief({ ...idea, want: 'Build the shop', sum: { aim: 'Sell coffee online', decided: ['A shop, not a list'], made: [], open: ['Which payment service?'] } }); assert.ok(t.startsWith('Build the shop')); for (const x of ['/ideas/coffee/conversation.md', '- /ideas/coffee\n', 'Sell coffee online', '- A shop, not a list', '- Which payment service?', 'Two ways: a shop or a list.']) assert.ok(t.includes(x), x); assert.ok(!t.includes('Made so far'));
  const plain = brief({ ...idea, want: '', sum: null }); assert.match(plain, /^Read what is below[\s\S]*Do not build anything yet/); assert.ok(plain.includes('- A page that sells coffee'));
  const long = 'word '.repeat(3000), big = brief({ title: long, want: 'w'.repeat(4000), talk: [{ who: 'you', text: long }, { who: 'agent', text: long }], files: Array(90).fill('/ideas/a folder with a long name'), file: '/ideas/x/conversation.md', sum: { aim: long, decided: Array(8).fill(long), made: Array(8).fill(long), open: Array(8).fill(long) } }); assert.ok(big.length <= 8000, String(big.length));
});
test('when it can not start, nothing is left behind and the idea stays; when it may still start, its files stay', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'tower ideas ')), a = { id: '1', state: 'done', message: 'Hi', title: 'Tea / cups?', type: 'codex', path: folder }; let fails, left = 0, given; fs.writeFileSync(path.join(folder, 'AGENTS.md'), 'x');
  const M = new Moving({ orca: async () => ({}), sumUp: async () => { throw new Error('no Claude'); }, hires: { check() {}, async start(b) { given = b.task; if (fails) throw fails; } }, leaving: { conversation: async () => null, async leave() { left++; return { ask: 'lost' }; } } }), move = (x = a) => M.move(x, { task: '' }, { office: {}, folder, now: () => a });
  fails = new Error('no'); await assert.rejects(move(), /no/); assert.deepEqual(fs.readdirSync(folder), ['AGENTS.md']); assert.equal(left, 0);
  fails = Object.assign(new Error('late'), { timedOut: true }); await assert.rejects(move(), /late/); assert.deepEqual(fs.readdirSync(folder).sort(), ['AGENTS.md', 'Tea cups']); assert.equal(left, 0);
  fails = null; assert.deepEqual(await move(), { moved: true, left: null, stays: 'lost' }); assert.ok(given.includes(path.join(folder, 'Tea cups 2', 'conversation.md'))); await assert.rejects(move({ ...a, state: 'working' }), /in the middle/); await assert.rejects(move({ ...a, message: '', title: null }), /nothing has been said/); fs.rmSync(folder, { recursive: true });
});
