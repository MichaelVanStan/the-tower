// What the tower keeps on disk: written whole, and a damaged file never stops it from starting.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { load, save, setAside } from '../saved.mjs';

const folder = (name) => fs.mkdtempSync(path.join(os.tmpdir(), name)), KEPT = ['threads.json', 'hires.json', 'left.json', 'rooms.json', 'spaces.json', 'floors.json', 'parked.json'];
test('a file comes back as it was saved, and a missing one starts empty', () => {
  const dir = folder('tower saved '), f = path.join(dir, 'new', 'a.json'); try {
    assert.deepEqual(load(f, {}), {}); save(f, { a: 'é😀' }); assert.deepEqual(load(f, {}), { a: 'é😀' }); assert.deepEqual(fs.readdirSync(path.dirname(f)), ['a.json']); assert.equal(setAside(), null);
  } finally { fs.rmSync(dir, { recursive: true }); }
});
test('a damaged file is set aside, not lost, and you are told', () => {
  const dir = folder('tower saved '), f = path.join(dir, 'a.json'); try {
    for (const [text, empty] of [['{"half": ', {}], ['', []], ['null', {}], ['{}', []], ['[]', {}]]) { fs.writeFileSync(f, text); assert.deepEqual(load(f, empty), empty); assert.ok(!fs.existsSync(f)); const [kept] = fs.readdirSync(dir); assert.match(kept, /^a\.json\.damaged-/); assert.equal(fs.readFileSync(path.join(dir, kept), 'utf8'), text); assert.ok(setAside().includes(kept)); fs.rmSync(path.join(dir, kept)); }
  } finally { fs.rmSync(dir, { recursive: true }); }
});
test('the tower starts with every kept file damaged', async () => {
  const dir = folder('tower damaged '), PORT = await new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); }), fake = new URL('./fake-orca.mjs', import.meta.url).href; let log = ''; for (const f of KEPT) fs.writeFileSync(path.join(dir, f), '{"half": ');
  const p = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], { env: { ...process.env, PORT, OFFICE_DATA: dir, HOME: dir, USERPROFILE: dir, ORCA_BIN: process.execPath, NODE_OPTIONS: `--import=${fake}`, CLAUDE_BIN: 'no-such-command' } }); for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { log += d; });
  try {
    for (let i = 0; i < 100 && p.exitCode === null && !log.includes('is running'); i++) await new Promise((ok) => setTimeout(ok, 100)); assert.equal(p.exitCode, null, log); assert.equal((await fetch(`http://localhost:${PORT}/`)).status, 200);
    for (const f of KEPT) assert.ok(fs.readdirSync(dir).some((x) => x.startsWith(`${f}.damaged-`)), f);
  } finally { const gone = new Promise((ok) => p.on('exit', ok)); p.kill(); await gone; fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); }
});
