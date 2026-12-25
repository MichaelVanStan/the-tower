// The launcher: starts the tower out of sight, brings it back when it falls over, and stops it. No browser and no real Orca.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http';
import { spawnSync } from 'node:child_process';

import net from 'node:net'; const free = () => new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); }); // a port of its own, so two runs at once don't meet
const ROOT = path.join(import.meta.dirname, '..'), DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tower launch ')), HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'tower home ')), PORT = await free(), URL_ = `http://localhost:${PORT}`;
const env = { ...process.env, PORT, OFFICE_DATA: DIR, HOME, APPDATA: HOME, XDG_CONFIG_HOME: path.join(HOME, '.config'), ORCA_BIN: process.execPath, NODE_OPTIONS: `--import=${new URL('./fake-orca.mjs', import.meta.url).href}`, CLAUDE_BIN: 'no-such-command' };
const run = (...a) => { const r = spawnSync(process.execPath, [path.join(ROOT, 'launch.mjs'), ...a], { env, encoding: 'utf8', timeout: 40000 }); return { code: r.status, text: r.stdout + r.stderr }; }, up = () => fetch(URL_).then((r) => r.ok, () => false);
const until = async (f, ms = 15000) => { for (const end = Date.now() + ms; Date.now() < end; await new Promise((ok) => setTimeout(ok, 100))) if (await f()) return true; return false; };
after(() => { run('stop'); for (const d of [DIR, HOME]) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 }); });

test('starts once, comes back after a crash, and stops', async () => {
  const first = run('restart'); assert.equal(first.code, 0, first.text); assert.ok(await up()); const key = fs.readFileSync(path.join(DIR, 'key'), 'utf8');
  const token = async () => (await (await fetch(`${URL_}/api/unlock`, { method: 'POST', body: JSON.stringify({ key }) })).json()).token, was = await token();
  const pid = (await (await fetch(`${URL_}/api/code`, { method: 'POST', headers: { 'X-Office-Token': was }, body: '{}' })).json()).pid; process.kill(pid, 'SIGKILL');
  assert.ok(await until(async () => { try { const t = await token(); return t && t !== was; } catch { return false; } }), 'it did not come back'); assert.ok(!fs.readFileSync(path.join(DIR, 'tower.log'), 'utf8').includes(key), 'the key is in the log');
  assert.match(run('stop').text, /has stopped/); assert.equal(await up(), false); await new Promise((ok) => setTimeout(ok, 1500)); assert.equal(await up(), false, 'it came back after a stop'); assert.match(run('stop').text, /was not running/);
});
test('leaves another program on its port alone', async () => {
  const other = http.createServer((q, r) => r.end('{}')); await new Promise((ok) => other.listen(PORT, '127.0.0.1', ok));
  const r = await new Promise((ok) => { import('node:child_process').then(({ execFile }) => execFile(process.execPath, [path.join(ROOT, 'launch.mjs'), 'restart'], { env }, (e, out, err) => ok({ code: e?.code, text: out + err }))); }); other.close(); assert.equal(r.code, 1); assert.match(r.text, /Something else is using port/);
});
test('starts at sign-in only after you ask, and can be turned off', () => {
  const made = () => fs.readdirSync(HOME, { recursive: true }).filter((f) => /the.tower\.(lnk|plist|desktop)$/i.test(f)); assert.deepEqual(made(), []); const on = run('startup'); assert.equal(on.code, 0, on.text); assert.equal(made().length, 1);
  assert.equal(JSON.parse(fs.readFileSync(path.join(DIR, 'startup.json'), 'utf8')).env.PORT, String(PORT)); assert.equal(run('startup', 'off').code, 0); assert.deepEqual(made(), []);
});
