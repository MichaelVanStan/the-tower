// The line that keeps Orca's command loaded, against a small stand-in for the app: a command, and the code beside it that it runs.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { Line } from '../line.mjs';

const TOP = fs.mkdtempSync(path.join(os.tmpdir(), 'tower line ')), lines = []; let apps = 0;
after(async () => { await Promise.all(lines.map((l) => l.close())); fs.rmSync(TOP, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });
const CODE = `let n = 0; exports.main = async (args) => { const me = ++n, at = (k) => args[args.indexOf(k) + 1];
  if (args.includes('--die')) process.exit(3); if (args.includes('--hang')) await new Promise(() => {}); if (args.includes('--wait')) await new Promise((ok) => setTimeout(ok, Number(at('--wait'))));
  if (args.includes('--mute')) return; if (args.includes('--refuse')) { process.exitCode = 1; return console.log(JSON.stringify({ ok: false, error: { code: 'nope', message: 'Not that one' } }, null, 2)); }
  console.log(JSON.stringify({ ok: true, result: { pid: process.pid, n: me, args } }, null, 2)); };`;
// `plain` stands for starting the command itself, and keeps what it was asked.
function app(code = CODE) {
  const dir = path.join(TOP, `app ${++apps}`), cli = path.join(dir, 'app.asar.unpacked', 'out', 'cli'), bin = path.join(dir, 'bin', 'orca'), plain = []; fs.mkdirSync(cli, { recursive: true }); fs.mkdirSync(path.dirname(bin)); fs.writeFileSync(bin, '');
  const write = (c) => { fs.writeFileSync(path.join(cli, 'index.js'), c); }; if (code) write(code); const line = new Line(bin, { by: (timeout) => async (...args) => { plain.push(args.join(' ')); return { plain: true, timeout }; } }); lines.push(line); return { line, plain, write, ask: line.orcaIn(10000) };
}

test('one helper answers everything, with the words Orca itself would get', async () => {
  const { ask, plain } = app(), a = await ask('worktree', 'ps', '--limit', '500'), b = await ask('terminal', 'read', '--terminal', 't', '--screen');
  assert.deepEqual(a.args, ['worktree', 'ps', '--limit', '500', '--json']); assert.equal(a.pid, b.pid); assert.notEqual(a.pid, process.pid); assert.deepEqual([a.n, b.n], [1, 2]); assert.deepEqual(plain, []);
});
test('questions at the same time each get their own answer', async () => {
  const { ask } = app(), t = Date.now(), all = await Promise.all([300, 200, 100, 0].map((ms) => ask('terminal', 'read', '--wait', String(ms)))); assert.deepEqual(all.map((r) => r.args[3]), ['300', '200', '100', '0']); assert.ok(Date.now() - t < 5000);
});
test('what Orca refuses is refused here in its own words', async () => {
  const { ask, plain } = app(); await assert.rejects(ask('terminal', 'read', '--refuse'), { message: 'Not that one', code: 'nope' }); assert.deepEqual(plain, []);
});
test('starting and closing agents still goes through the command itself', async () => {
  const { ask, plain, line } = app(); for (const c of [['worktree', 'create'], ['agent', 'launch'], ['terminal', 'close'], ['repo', 'add']]) assert.equal((await ask(...c)).plain, true); assert.equal(plain.length, 4); assert.equal(line.quick, false);
});
test('without that code beside the command, or when it does not load, the command itself is used', async () => {
  const none = app(null); assert.deepEqual(await none.ask('worktree', 'ps'), { plain: true, timeout: 10000 }); assert.equal(none.line.quick, false);
  const bad = app('throw new Error("made for another Node")'); assert.equal((await bad.ask('worktree', 'ps')).plain, true); assert.equal((await bad.ask('terminal', 'send', '--text=hi')).plain, true); assert.equal(bad.line.quick, false); // nothing was sent yet, so this can't send twice
  const other = app('exports.somethingElse = 1'); assert.equal((await other.ask('worktree', 'ps')).plain, true);
});
test('a helper that stops halfway: what only reads is asked again, what types is not', async () => {
  const { ask, plain } = app(); await ask('worktree', 'ps'); assert.equal((await ask('worktree', 'ps', '--die')).plain, true);
  await assert.rejects(ask('terminal', 'send', '--die'), /gave no answer/); await assert.rejects(ask('terminal', 'send', '--mute'), /gave no answer/); assert.deepEqual(plain, ['worktree ps --die']); assert.ok((await ask('worktree', 'ps')).pid); // and a new helper takes over
});
test('no answer in time says so, and the next question gets a new helper', async () => {
  const { line } = app(), was = await line.orcaIn(10000)('worktree', 'ps'); await assert.rejects(line.orcaIn(200)('terminal', 'read', '--hang'), { timedOut: true, message: 'Orca did not answer in time' }); assert.notEqual((await line.orcaIn(10000)('worktree', 'ps')).pid, was.pid);
});
test('after an update of Orca its new code is used', async () => {
  const { ask, write } = app(), was = await ask('worktree', 'ps'); write(`${CODE.replace('pid: process.pid', "pid: process.pid, version: 'new'")}\n`); const now = await ask('worktree', 'ps'); assert.equal(now.version, 'new'); assert.notEqual(now.pid, was.pid);
});
test('the helper stops when nobody asks anything, and when the tower stops', async () => {
  const { line, ask } = app(); line.restAfter = 1500; const { pid } = await ask('worktree', 'ps'), runs = () => { try { process.kill(pid, 0); return true; } catch { return false; } }; assert.ok(runs()); for (let i = 0; i < 100 && runs(); i++) await new Promise((ok) => setTimeout(ok, 50)); assert.equal(runs(), false); assert.ok((await ask('worktree', 'ps')).pid);
});
