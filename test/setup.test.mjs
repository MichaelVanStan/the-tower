// What an agent leans on when it sets the tower up for someone: the guide, `launch.mjs check`, and the settings it writes.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = path.join(import.meta.dirname, '..'), DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tower setup ')), mine = path.join(DIR, 'settings.json'), put = (s) => fs.writeFileSync(mine, typeof s === 'string' ? s : JSON.stringify(s)), page = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
process.env.OFFICE_DATA = DIR; process.env.CLAUDE_BIN = 'no-such-command'; delete process.env.PORT;
after(() => fs.rmSync(DIR, { recursive: true, force: true, maxRetries: 5 }));
const check = () => { const r = spawnSync(process.execPath, [path.join(ROOT, 'launch.mjs'), 'check'], { env: { ...process.env, HOME: DIR, USERPROFILE: DIR, APPDATA: DIR, XDG_CONFIG_HOME: DIR, ORCA_BIN: process.execPath, NODE_OPTIONS: `--import=${new URL('./fake-orca.mjs', import.meta.url).href}` }, encoding: 'utf8', timeout: 40000 }); return { code: r.status, text: r.stdout + r.stderr }; };

test('check shows each floor as it will look, and what is wrong with the settings', () => {
  put({ port: 1, rooms: { alpha: { label: 'Pixel Office', color: '#8b2e2a', theme: 'arcade', star: true }, nope: { label: 'Lost' }, 'podcast-tools': { theme: 'no-such-room', color: 'red' } } });
  const { code, text } = check(); assert.equal(code, 1, text); assert.match(text, /alpha: "Pixel Office", #8b2e2a, arcade, goes first/); assert.match(text, /localhost:1\b/); assert.match(text, /Orca can start Claude/); assert.match(text, /does not start when you sign in/);
  assert.match(text, /LOOK .*"nope"/); assert.match(text, /LOOK .*no-such-room/); assert.match(text, /LOOK .*"red"/); assert.ok(!text.includes(fs.readFileSync(path.join(DIR, 'key'), 'utf8').trim()), 'the key is shown');
  put('{ "rooms": '); assert.match(check().text, /LOOK .*settings\.json has a mistake/);
});
test('the port can be a setting, and PORT still wins', async () => {
  const { port } = await import('../private.mjs'); put({}); assert.equal(port(), 4317); put({ port: 4318 }); assert.equal(port(), 4318); put({ port: 'x' }); assert.equal(port(), 4317);
  process.env.PORT = '4400'; put({ port: 4318 }); assert.equal(port(), 4400); delete process.env.PORT;
});
test('nothing goes to Claude when that is turned off', async () => {
  const { triage, pickOut, sumUp } = await import('../triage.mjs'), a = { id: 'a', title: 't', prompt: 'p', message: 'Done. Shall I go on?' };
  put({ askClaude: false }); for (const go of [() => triage([a]), () => pickOut([a]), () => sumUp({ title: 't', talk: [] })]) await assert.rejects(go, (e) => e.off === true);
  put({}); await assert.rejects(() => triage([a], { timeout: 500 }), (e) => !e.off && e.code === 'ENOENT'); // it does try when it is on
});
test('the guide agrees with the README and with the tower', async () => {
  const prompt = (s) => s.match(/```\n(Set up The Tower[\s\S]+?)```/)[1], guide = page('SETUP.md'); assert.equal(prompt(guide), prompt(page('README.md')));
  const { THEMES } = await import('../public/themes.js'), { LOGOS } = await import('../public/logos.js'), [room] = Object.values(JSON.parse(guide.match(/^ {4}\{[\s\S]+?^ {4}\}/m)[0]).rooms); assert.ok(THEMES[room.theme] && LOGOS[room.logo]);
  for (const [, f] of guide.matchAll(/`((?:public|voice|docs|tools)\/[\w./-]+|[\w-]+\.(?:md|mjs))`/g)) assert.ok(fs.existsSync(path.join(ROOT, f)) || f.startsWith('private/'), f);
});
