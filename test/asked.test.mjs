// What you last said in a thread, read from Claude Code's own history, and the folder for quick ideas.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { asksIn, lastAsks } from '../asked.mjs';
import { Ideas } from '../ideas.mjs';

const at = '2026-01-02T03:04:05.000Z', line = (o) => JSON.stringify({ timestamp: at, isSidechain: false, ...o });
const you = (content, more = {}) => line({ type: 'user', message: { role: 'user', content }, ...more }), agent = (text, more = {}) => line({ type: 'assistant', message: { content: [{ type: 'text', text }] }, ...more });

test('finds what you typed, and what it was an answer to', () => {
  const asks = asksIn([you('Fix the menu'), agent('Two ways to do it.\n\n**Shall I use the quick one?**'), you([{ type: 'text', text: 'yes' }])].join('\n'));
  assert.deepEqual(asks, [{ text: 'Fix the menu', at: Date.parse(at), to: null }, { text: 'yes', at: Date.parse(at), to: 'Shall I use the quick one?' }]);
  assert.equal(asksIn([agent('All done.\n\nI am waiting for your choice of folder.'), you('the first')].join('\n'))[0].to, 'I am waiting for your choice of folder.');
});
test('leaves out everything you did not type', () => {
  const none = [you('hidden', { isMeta: true }), you('a summary', { isCompactSummary: true }), you('for a helper', { isSidechain: true }), you('from a machine', { origin: { kind: 'task' } }), you([{ type: 'tool_result', content: 'output' }]), you('<command-name>/clear</command-name><command-args></command-args>'), you('<local-command-stdout>ok</local-command-stdout>'), you('<task-notification>x</task-notification>'), you('[Request interrupted by user]'),
    you(' You have 1 orchestration message. Run `orca orchestration check`.'), agent('hello'), '{"type":"user", cut off'];
  assert.deepEqual(asksIn(none.join('\n')), []);
});
test('keeps commands with words, messages sent while it worked, and pictures', () => {
  const sent = (prompt, more = {}) => line({ type: 'attachment', attachment: { type: 'queued_command', prompt, ...more } });
  const asks = asksIn([you('<command-name>/loop</command-name>\n<command-args>check the site</command-args>'), sent('also the footer'), sent('<task-notification>done</task-notification>'), you('also the footer'), you([{ type: 'text', text: '[Image #1] is this right? C:\\tower\\private\\pictures\\2026-01-02-a1b2c3.png' }, { type: 'image' }])].join('\n'));
  assert.deepEqual(asks.map((a) => a.text), ['/loop check the site', 'also the footer', '(picture) is this right? (picture)']);
});
test('finds the right history by the thread’s title, also when your words are far back', async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'tower asks ')), work = path.join(home, 'my work'), dir = path.join(home, work.replace(/[^a-zA-Z0-9]/g, '-')); fs.mkdirSync(dir);
  const file = (n, title, ...lines) => fs.writeFileSync(path.join(dir, `${n.repeat(8)}-0000-4000-8000-000000000000.jsonl`), [...lines, JSON.stringify({ type: 'ai-title', aiTitle: title })].join('\n'));
  file('a', 'Menu', you('Fix the menu'), agent('x'.repeat(9e5)), agent('Done.')); file('b', 'Other', you('Something else'));
  const a = { type: 'claude', path: work, title: 'Menu', prompt: 'Fix the me' };
  assert.deepEqual((await lastAsks(a, home)).asks.map((x) => x.text), ['Fix the menu']);
  assert.deepEqual((await lastAsks({ ...a, title: 'Nobody' }, home)).asks, [{ text: 'Fix the me', at: null, to: null }]); // no history found: what Orca knows, which may be cut short
  assert.deepEqual((await lastAsks({ ...a, type: 'codex', prompt: '' }, home)).asks, []); fs.rmSync(home, { recursive: true, force: true });
});
test('quick ideas get one scratch folder, made and added to Orca the first time', async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'tower ideas ')), ran = [], ideas = new Ideas(async (...a) => { ran.push(a); }, home), set = { rooms: {}, kitchen: { projects: ['loose'], ideas: '~/quick thoughts' } }, folder = path.join(home, 'quick thoughts');
  assert.equal(ideas.folder(set), folder); assert.equal(ideas.name([], set), 'quick thoughts'); assert.ok(!fs.existsSync(folder));
  const c = ideas.merge([], set); assert.deepEqual(c.kitchen.projects, ['loose', 'quick thoughts']); assert.ok(c.rooms['quick thoughts'].label);
  await ideas.make([], set); assert.deepEqual(ran, [['repo', 'add', '--path', folder, '--kind', 'folder']]); assert.ok(fs.existsSync(path.join(folder, 'AGENTS.md')));
  fs.writeFileSync(path.join(folder, 'AGENTS.md'), 'mine'); const there = [{ path: folder.replaceAll('\\', '/'), displayName: 'Renamed', id: 'r1' }]; await ideas.make(there, set); assert.equal(ran.length, 1); assert.equal(ideas.name(there, set), 'Renamed');
  await ideas.make([], set); assert.equal(fs.readFileSync(path.join(folder, 'AGENTS.md'), 'utf8'), 'mine');
  assert.equal(ideas.merge([], { ...set, rooms: { 'quick thoughts': { label: 'Mine' } } }).rooms['quick thoughts'].label, 'Mine'); fs.rmSync(home, { recursive: true, force: true });
});
