// Which model a worker is on, and the fresh start that brings a newer one without losing the conversation.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { Models, parse, newest, onScreen } from '../models.mjs';
import { Leaving } from '../leaving.mjs';
import { Hires } from '../hires.mjs';
import { canRenew } from '../public/where.js';
import { historyOf } from '../asked.mjs';

const temp = (n) => fs.mkdtempSync(path.join(os.tmpdir(), `tower ${n} `)), LIST = { models: ['claude-opus-5-6', 'claude-opus-5-5', 'claude-haiku-4-5-20251001', 'claude-haiku-5-5', 'claude-sonnet-5', 'opus'].map((id) => ({ id })) };
const banner = (v, m) => [` ▐▛███▛█   Claude Code v${v}`, `▝▜██████▀  ${m} with xhigh effort`, '  ▝▝   ▝▝  /work'];

test('reads a model from its id and from the screen', () => {
  const name = (x) => parse(x)?.name; assert.deepEqual(['claude-opus-5-6', 'claude-haiku-4-5-20251001', 'claude-sonnet-5', 'claude-opus-4-20250514', 'claude-opus-5-5[1m]', 'Opus 5.6'].map(name), ['Opus 5.6', 'Haiku 4.5', 'Sonnet 5', 'Opus 4', 'Opus 5.5', 'Opus 5.6']);
  for (const x of ['<synthetic>', 'opus', '', null, 'claude-3-5-haiku-20241022', 'gpt-6-luna']) assert.equal(x === 'gpt-6-luna' ? newest([{ id: x }]).size : parse(x), x === 'gpt-6-luna' ? 0 : null, String(x));
  assert.deepEqual([...newest(LIST.models)].map(([k, m]) => [k, m.id]), [['opus', 'claude-opus-5-6'], ['haiku', 'claude-haiku-5-5'], ['sonnet', 'claude-sonnet-5']]);
  assert.equal(onScreen([...banner('2.1.346', 'Opus 5.5'), '❯ /clear', ...banner('2.1.346', 'Opus 5.6')]).name, 'Opus 5.6'); assert.equal(onScreen(['● Opus 5.5 is older']), null); assert.equal(onScreen(undefined), null);
});

test('a thread’s model comes from its last answer, a cleared worker’s from the screen, and only a newer one of its kind counts', async () => {
  const home = temp('claude'), folder = temp('work'), put = (id, name, models, more = {}) => {
    fs.mkdirSync(path.join(home, 'sessions'), { recursive: true }); fs.writeFileSync(path.join(home, 'sessions', `${id}.json`), JSON.stringify({ pid: process.pid, sessionId: id, cwd: folder, name, entrypoint: 'cli', ...more }));
    const dir = historyOf(folder, path.join(home, 'projects')); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, `${id}.jsonl`), models.map((model) => JSON.stringify(typeof model === 'string' ? { type: 'assistant', message: { model } } : model)).join('\n')); };
  put('a', 'Checkout', ['claude-opus-5-6', 'claude-opus-5-5', { type: 'assistant', isSidechain: true, message: { model: 'claude-haiku-5-5' } }, '<synthetic>']); put('b', 'Docs', ['claude-opus-5-6']); put('c', 'Twins', ['claude-opus-5-5']); put('d', 'Twins', ['claude-opus-5-6']); put('e', 'Remote', ['claude-opus-5-5'], { entrypoint: 'sdk-cli' });
  fs.writeFileSync(path.join(home, 'sessions', 'half.json'), '{ "pid":'); let changed = 0;
  const m = new Models(async (...a) => a[1] === 'models' ? LIST : { terminal: { tail: banner('2.1.346', 'Opus 5.5') } }, () => { changed++; }, home), w = (id, title, o = {}) => ({ id, title, type: 'claude', terminal: `term_${id}`, path: folder, since: 1, ...o });
  const all = [w('1', 'Checkout'), w('2', 'Docs'), w('3', 'Twins'), w('4', null), w('5', 'Remote'), w('6', null, { type: 'codex' }), w('7', null, { terminal: 'orca_session_id:7' })]; await m.look(all);
  assert.deepEqual(all.map((a) => m.of(a)), [{ name: 'Opus 5.5', newer: 'Opus 5.6' }, { name: 'Opus 5.6', newer: null }, null, { name: 'Opus 5.5', newer: 'Opus 5.6' }, null, null, null]); assert.deepEqual([m.newer(all[0]), m.newer(all[1]), m.newer(all[2])], ['claude-opus-5-6', null, null]); assert.ok(changed); const before = changed;
  await m.look(all); assert.equal(changed, before); // nothing new, so nothing is sent to the page
});

test('an answer from before Claude Code was started again says nothing about the model it is on now', async () => {
  const home = temp('claude'), folder = temp('work'), t = Date.now(), dir = historyOf(folder, path.join(home, 'projects')); fs.mkdirSync(path.join(home, 'sessions'), { recursive: true }); fs.mkdirSync(dir, { recursive: true });
  const answers = (...L) => fs.writeFileSync(path.join(dir, 'a.jsonl'), L.map(([ago, model]) => JSON.stringify({ type: 'assistant', timestamp: new Date(t - ago).toISOString(), message: { model } })).join('\n')); let tail = [];
  fs.writeFileSync(path.join(home, 'sessions', 'a.json'), JSON.stringify({ pid: process.pid, sessionId: 'a', cwd: folder, name: 'Checkout', entrypoint: 'cli', startedAt: t - 6e4 })); answers([9e5, 'claude-opus-5-5']);
  const see = async (hired) => { const m = new Models(async (...a) => a[1] === 'models' ? LIST : { terminal: { tail } }, () => {}, home), a = { id: '1', title: 'Checkout', type: 'claude', terminal: 'term_1', path: folder, since: 1, hired }; await m.look([a]); return m.of(a)?.name ?? null; };
  assert.equal(await see({ model: 'claude-opus-5-6', renewed: t - 62e3 }), 'Opus 5.6'); assert.equal(await see({ model: 'claude-opus-5-6', renewed: t - 9e6 }), null); assert.equal(await see(null), null);
  const other = path.join(home, 'sessions', 'b.json'), runs = (version) => JSON.stringify({ pid: process.pid, sessionId: 'b', cwd: folder, name: 'Other', entrypoint: 'cli', version }); fs.writeFileSync(other, runs('2.1.358')); assert.equal(await see(null), 'Opus 5.5'); fs.rmSync(other); // an old Claude Code beside a newer one
  // updated here just now; updated long ago and started again since; started again elsewhere
  tail = banner('2.1.358', 'Opus 5.6'); assert.equal(await see(null), 'Opus 5.6'); answers([9e5, 'claude-opus-5-5'], [1e3, 'claude-fable-5-2']); assert.equal(await see({ model: 'claude-opus-5-6', renewed: t - 62e3 }), 'Fable 5.2'); // the next answer decides
});

test('without a list of models nobody is out of date', async () => {
  const m = new Models(async (...a) => { if (a[1] === 'models') throw new Error('Unknown command'); return { terminal: { tail: banner('2.1.346', 'Opus 5.5') } }; }, () => {}, temp('claude')), a = { id: '1', title: null, type: 'claude', terminal: 'term_1', path: '/work', since: 1 };
  await m.look([a]); assert.deepEqual(m.of(a), { name: 'Opus 5.5', newer: null }); assert.equal(m.newer(a), null);
});

test('only someone who is done can be updated', () => {
  const v = { type: 'claude', terminal: 'term_1', state: 'done', model: { name: 'Opus 5.5', newer: 'Opus 5.6' } }; assert.equal(canRenew(v), true);
  for (const o of [{ state: 'working' }, { state: 'blocked' }, { monitoring: true }, { type: 'codex' }, { terminal: 'orca_session_id:1' }, { terminal: null }, { model: null }, { model: { name: 'Opus 5.6', newer: null } }]) assert.equal(canRenew({ ...v, ...o }), false, JSON.stringify(o));
});

// Orca, as far as a fresh start needs it. `old` can change while the new one starts.
const CONV = '4ef61b90-c7c7-4871-9f90-e88f5ddd5e5a';
function office({ starts = true, opens = true, draft, during = {}, closes = true } = {}) {
  const dir = temp('renew'), ran = [], old = { id: 'p1', terminal: 'term_1', session: 's1', type: 'claude', repo: 'alpha', workspaceId: 'w1', workspace: 'one', state: 'done', monitoring: false, message: 'Done.', title: 'Work', hired: { key: 'hire:before-that', ch: 3, at: 42 } }; let next = null, oldOpen = true;
  const orca = async (...a) => { ran.push(a.filter((x) => x !== '--terminal' && x !== '--enter').join(' ')); const t = a[a.indexOf('--terminal') + 1];
    if (a[1] === 'read') return { terminal: { tail: [], draft } }; if (a[1] === 'launch') { if (starts) next = { id: 'p2', terminal: 'term_2', session: null, state: 'done', message: '', title: null }; return { outcome: { handle: 'term_2' } }; }
    if (a[1] === 'close') { if (t === 'term_1') { if (!closes) throw new Error('busy'); oldOpen = false; } else next = null; } if (a[1] === 'send' && opens) next = { ...next, title: 'Work', session: 's1' }; return {}; };
  const hires = new Hires(dir), l = new Leaving(dir, orca, hires); Object.assign(l, { limit: 40, wait: 1, conversation: async () => CONV });
  const look = async () => [...(next ? [next] : []), ...(oldOpen ? [{ ...old, ...(next ? during : {}) }] : [])], go = (a = {}, b = {}) => l.renew({ ...old, ...a }, { key: 'hire:12345678', ch: 3, model: 'claude-opus-5-6', about: 'Checkout', ...b }, look, orca, () => {});
  return { l, hires, ran, go, isOpen: () => ({ old: oldOpen, new: !!next }) };
}
test('a fresh start: the new one is up before the old one closes, and the conversation comes along', async () => {
  const o = office(); assert.deepEqual(await o.go(), { id: 'p2' });
  assert.deepEqual(o.ran, ['terminal read term_1 --screen', 'agent launch --worktree id:w1 --model claude-opus-5-6 --agent claude --surface terminal', 'terminal close term_1', `terminal send term_2 --text=/resume ${CONV}`]);
  assert.deepEqual(o.l.list(), []); const now = [{ id: 'p2', terminal: 'term_2' }]; o.hires.sync(now); const { renewed, ...who } = now[0].hired; assert.deepEqual(who, { key: 'hire:12345678', ch: 3, at: 42, model: 'claude-opus-5-6' }); assert.ok(Date.now() - renewed < 5000); // same face, same time they joined
});
test('someone with no conversation just starts again', async () => {
  const o = office(); assert.deepEqual(await o.go({ message: '', title: null }).catch((e) => e.message), 'it started something new in the meantime, so it stays as it is'); // Orca says otherwise by then
  const p = office({ during: { message: '', title: null } }); assert.deepEqual(await p.go({ message: '', title: null }), { id: 'p2' }); assert.ok(!p.ran.some((r) => r.includes('/resume'))); assert.deepEqual(p.isOpen(), { old: false, new: true });
});
test('when something is in the way, the old one stays and nothing else is left open', async () => {
  for (const [how, why] of [[{ starts: false }, /did not start/], [{ during: { state: 'working' } }, /something new/], [{ during: { message: 'More.' } }, /something new/], [{ during: { session: 's2' } }, /something new/], [{ closes: false }, /did not close/]]) { const o = office(how); await assert.rejects(o.go(), why); assert.deepEqual(o.isOpen(), { old: true, new: false }, String(why)); assert.deepEqual(o.l.list(), []); assert.equal(o.hires.pending.size, 0); }
  for (const [a, why] of [[{ state: 'working' }, /in the middle/], [{ state: 'working', monitoring: true }, /background job/], [{ type: 'codex' }, /only update Claude/], [{ terminal: 'orca_session_id:1' }, /a chat/]]) { const o = office(); await assert.rejects(o.go(a), why); assert.deepEqual(o.ran, []); }
  const o = office(); o.l.conversation = async () => null; await assert.rejects(o.go(), /not found on this computer/); assert.deepEqual(o.ran, ['terminal read term_1 --screen']); // looked, and touched nothing
});
test('words in the terminal that are not sent are asked about first', async () => {
  const o = office({ draft: 'half a thought' }); assert.deepEqual(await o.go(), { ask: 'draft', draft: 'half a thought' }); assert.equal(o.ran.length, 1); assert.deepEqual(await o.go({}, { force: true }), { id: 'p2' });
});
test('a conversation that does not open again can still be brought back', async () => {
  const o = office({ opens: false }); await assert.rejects(o.go(), /Let go earlier/); assert.equal(o.l.list().length, 1); assert.equal(o.l.left[0].conv, CONV);
});
