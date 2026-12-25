// Starts the real server against a stand-in for Orca, with a private folder of its own. Nothing here touches your agents.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tower test ')), PORT = 4391, URL_ = `http://localhost:${PORT}`, mine = path.join(DIR, 'settings.json'); let server, token, key, log = '';
const until = async (f, ms = 15000) => { const end = Date.now() + ms; for (;;) { const v = await f().catch(() => null); if (v) return v; if (Date.now() > end) throw new Error(`Timed out. Server said: ${log}`); await new Promise((ok) => setTimeout(ok, 100)); } };
async function state(good) { // the next state the page would get that fits
  const stop = new AbortController(), late = setTimeout(() => stop.abort(new Error('The page never got the expected state')), 20000), r = await fetch(`${URL_}/api/events?token=${token}`, { signal: stop.signal }); let text = '';
  try { for await (const part of r.body) { text += Buffer.from(part).toString(); const all = text.split('\n\n'); text = all.pop(); for (const m of all) { const d = JSON.parse(m.slice(6)); if (good(d)) return d; } } } finally { clearTimeout(late); stop.abort(); }
}
const unlock = (body) => fetch(`${URL_}/api/unlock`, { method: 'POST', body: JSON.stringify(body) });
const post = (name, body, t = token) => fetch(`${URL_}/api/${name}`, { method: 'POST', headers: { 'X-Office-Token': t }, body: JSON.stringify(body) });
const raw = (p, headers = {}) => new Promise((ok, fail) => http.get({ host: '127.0.0.1', port: PORT, path: p, headers: { host: `localhost:${PORT}`, ...headers } }, (r) => { let b = ''; r.on('data', (d) => { b += d; }).on('end', () => ok({ code: r.statusCode, body: b })); }).on('error', fail));

before(async () => {
  fs.writeFileSync(mine, JSON.stringify({ quickReplies: ['mine'], kitchen: { ideas: path.join(DIR, 'my ideas') }, rooms: { alpha: { label: 'Alpha House', color: '#123456', logo: 'mylogo' } } }));
  fs.writeFileSync(path.join(DIR, 'logos.json'), JSON.stringify({ mylogo: Array(9).fill('w'.repeat(9)) }));
  const fake = new URL('./fake-orca.mjs', import.meta.url).href, env = { ...process.env, PORT, OFFICE_DATA: DIR, ORCA_BIN: process.execPath, NODE_OPTIONS: `--import=${fake}`, CLAUDE_BIN: 'no-such-command' };
  server = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], { env }); for (const s of [server.stdout, server.stderr]) s.on('data', (d) => { log += d; });
  await until(async () => (await fetch(URL_)).ok); key = fs.readFileSync(path.join(DIR, 'key'), 'utf8'); token = (await (await unlock({ key })).json()).token;
});
after(() => { server.kill(); setTimeout(() => fs.rmSync(DIR, { recursive: true, force: true, maxRetries: 5 }), 200); });

test('shows the agents, your settings and a floor for a new project', async () => {
  const d = await state((x) => x.agents.length === 2 && x.config.rooms['podcast-tools']); assert.equal(d.error, null);
  assert.equal(d.config.rooms.alpha.label, 'Alpha House'); assert.deepEqual(d.config.quickReplies, ['mine']); assert.equal(d.config.foldQuietFloors, true); assert.ok(d.config.logos.mylogo);
  assert.deepEqual([d.config.rooms['podcast-tools'].label, d.config.rooms['podcast-tools'].theme], ['Podcast Tools', 'studio']); assert.ok(fs.existsSync(path.join(DIR, 'rooms.json')));
});
test('keeps a floor changed in the page, your own logo included', async () => {
  assert.equal((await post('room', { repo: 'podcast-tools', look: { label: 'Radio', logo: 'mylogo' } })).status, 200); assert.equal((await post('room', { repo: 'podcast-tools', look: { logo: 'nope' } })).status, 500);
  assert.ok(await state((x) => x.config.rooms['podcast-tools'].label === 'Radio'));
});
test('a mistake in your settings keeps the last good ones and says so', async () => {
  const was = fs.readFileSync(mine); fs.writeFileSync(mine, '{ "rooms": '); const d = await state((x) => x.problem); assert.match(d.problem, /settings\.json/); assert.equal(d.config.rooms.alpha.label, 'Alpha House');
  fs.writeFileSync(mine, was); assert.ok(await state((x) => !x.problem));
});
test('an idea needs no project: the folder is made once, and its threads sit in the kitchen', async () => {
  const idea = (n, more) => post('idea', { key: `hire:idea-${n}-test`, type: 'claude', task: `Idea ${n}`, ch: 1, ...more }); assert.ok(!fs.existsSync(path.join(DIR, 'my ideas')));
  assert.equal((await idea(1)).status, 200); assert.equal((await idea(2)).status, 200); assert.ok(fs.existsSync(path.join(DIR, 'my ideas', 'AGENTS.md')));
  const { ran } = JSON.parse(fs.readFileSync(path.join(DIR, 'fake-orca.json'), 'utf8')); assert.deepEqual(ran.map((r) => r.slice(0, 2).join(' ')), ['repo add', 'agent launch', 'agent launch']); assert.ok(ran[2].includes('--prompt=Idea 2'));
  const d = await state((x) => x.agents.filter((a) => a.repo === 'my ideas').length === 2); assert.ok(d.config.kitchen.projects.includes('my ideas')); assert.equal(d.office.ideas.repo, 'my ideas');
  assert.equal((await idea(3, { type: 'nobody' })).status, 500);
});
test('says what you last asked in a thread', async () => {
  assert.deepEqual((await (await post('asked', { terminal: 'term_1' })).json()).asks, [{ text: 'Test', at: null, to: null }]); assert.equal((await post('asked', { terminal: 'term_99' })).status, 404);
});
test('a thread you park leaves the line until you come back to it, and one offer can be parked by itself', async () => {
  const one = path.join(DIR, 'fake-one.json'), says = (state, lastAssistantMessage) => fs.writeFileSync(one, JSON.stringify({ state, lastAssistantMessage, conversationName: 'Checkout flow' })), who = (d) => d.agents.find((a) => a.terminal === 'term_1'), park = async (more) => (await (await post('park', { terminal: 'term_1', ...more })).json()).id;
  assert.equal((await post('park', { terminal: 'term_1' })).status, 500); says('done', 'All built. Which one should I put live?'); await state((x) => who(x).note?.need);
  const id = await park(); let d = await state((x) => x.lot.length === 1); assert.ok(who(d).note.parkedAt); assert.ok(who(d).note.seenAt); assert.deepEqual([d.lot[0].id, d.lot[0].repo, d.lot[0].title], [id, 'alpha', 'Checkout flow']); assert.equal(await park(), id);
  await park({ want: { kind: 'offer', text: 'Write a short page?', options: ['Yes'] } }); await post('mark', { terminal: 'term_1', what: 'done' }); d = await state((x) => x.lot.length === 1); assert.equal(d.lot[0].kind, 'offer'); assert.equal(who(d).note.parkedAt, null);
  assert.equal((await post('lot', { id, what: 'back' })).status, 200); assert.ok(who(await state((x) => x.lot.length === 2)).note.parkedAt); says('working', ''); await state((x) => who(x).state === 'working'); says('done', 'Something new.'); d = await state((x) => who(x).message === 'Something new.' && who(x).note); assert.equal(who(d).note.parkedAt, null); assert.equal(d.lot.length, 2);
  for (const i of d.lot) await post('lot', { id: i.id, what: 'drop' }); assert.ok(await state((x) => !x.lot.length)); fs.rmSync(one); await state((x) => who(x).state === 'working');
});
test('an idea can be parked without a thread', async () => {
  const { id } = await (await post('jot', { text: 'A map of the shop', repo: 'alpha' })).json(), d = await state((x) => x.lot.length === 1); assert.deepEqual([d.lot[0].id, d.lot[0].kind, d.lot[0].repo], [id, 'idea', 'alpha']); assert.match(fs.readFileSync(path.join(DIR, 'parked.json'), 'utf8'), /A map of the shop/);
  assert.equal((await post('jot', { text: ' ' })).status, 500); assert.equal((await post('jot', { text: 'x', repo: 'nobody' })).status, 500); assert.equal((await post('lot', { id: 'nope', what: 'done' })).status, 500); assert.equal((await post('jot', { text: 'x' }, 'wrong')).status, 401); assert.equal((await post('lot', { id, what: 'done' })).status, 200); assert.ok(await state((x) => !x.lot.length));
});
test('refuses other hosts, other sites and calls without the token', async () => {
  assert.equal((await raw('/', { host: 'evil.example' })).code, 403); assert.equal((await raw('/', { origin: 'http://evil.example' })).code, 403); assert.equal((await post('screen', { terminal: 'term_1' }, 'wrong')).status, 401);
});
test('opens only for a browser that has the key', async () => {
  assert.ok(!(await (await fetch(URL_)).text()).includes(token)); assert.equal((await unlock({ key: 'wrong' })).status, 401); assert.equal((await unlock({})).status, 401); assert.equal((await fetch(`${URL_}/api/events?token=`)).status, 401);
  assert.ok(log.includes(`/#key=${key}`)); if (process.platform !== 'win32') assert.equal(fs.statSync(path.join(DIR, 'key')).mode & 0o77, 0); else assert.equal(execFileSync('icacls', [path.join(DIR, 'key')], { encoding: 'utf8' }).match(/:\(/g).length, 3);
  const plain = await (await fetch(`${URL_}/office.config.json`)).json(); assert.deepEqual(plain.rooms, {}); assert.equal(plain.logos, undefined); assert.equal(plain.spaces, undefined);
});
test('a code from the launcher opens one browser, once', async () => {
  const { code } = await (await post('code', {})).json(); assert.equal((await post('code', {}, 'wrong')).status, 401); assert.equal((await (await unlock({ code })).json()).token, token); assert.equal((await unlock({ code })).status, 401);
});
test('a workspace has its own look, for when one project fills the tower', async () => {
  const d = await state((x) => Object.keys(x.config.spaces).length === 2), room = Object.keys(d.config.spaces).find((k) => d.config.spaces[k].of === 'alpha'); assert.ok(room); assert.equal(d.config.spaces[room].label, undefined);
  assert.equal((await post('room', { repo: room, look: { label: 'My idea', theme: 'studio' } })).status, 200); assert.equal((await post('room', { repo: 'room:made up', look: { label: 'x' } })).status, 500);
  assert.equal((await state((x) => x.config.spaces[room].label)).config.spaces[room].theme, 'studio'); assert.equal((await post('room', { repo: room, look: null })).status, 200); assert.ok(await state((x) => !x.config.spaces[room].label));
});
test('never serves private files', async () => {
  for (const p of ['/private/settings.json', '/../private/settings.json', '/%2e%2e/private/settings.json', '/..%5cprivate%5csettings.json', '/concepts/../../private/settings.json', '/server.mjs', '/private/key', '/../private/key']) assert.equal((await raw(p)).code, 404, p);
});
