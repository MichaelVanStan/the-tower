// Starts the real server against a stand-in for Orca, with a private folder of its own. Nothing here touches your agents.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';

import net from 'node:net'; const free = () => new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); }); // a port of its own, so two runs at once don't meet
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tower test ')), PORT = await free(), URL_ = `http://localhost:${PORT}`, mine = path.join(DIR, 'settings.json'); let server, token, key, log = '';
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
  const fake = new URL('./fake-orca.mjs', import.meta.url).href, env = { ...process.env, PORT, OFFICE_DATA: DIR, HOME: DIR, USERPROFILE: DIR, ORCA_BIN: process.execPath, NODE_OPTIONS: `--import=${fake}`, CLAUDE_BIN: 'no-such-command' };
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
test('the floors stay in the order you drag them to, also after a restart', async () => {
  assert.deepEqual((await state((x) => x.agents.length === 2)).config.fromTop, []); assert.equal((await post('floors', { fromTop: ['podcast-tools', 'alpha', 'nobody'] })).status, 200); assert.ok(await state((x) => x.config.fromTop.join() === 'podcast-tools,alpha'));
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(DIR, 'floors.json'), 'utf8')), ['podcast-tools', 'alpha']); assert.equal((await post('floors', { fromTop: 'alpha' })).status, 500); assert.equal((await post('floors', { fromTop: [] }, 'wrong')).status, 401);
  assert.equal((await (await fetch(`${URL_}/office.config.json`)).json()).fromTop, undefined); await post('floors', { fromTop: [] }); assert.ok(await state((x) => !x.config.fromTop.length));
});
test('a bad address gets an answer, and the tower keeps running', async () => {
  for (const p of ['/%', '//', '/%E0%A4%A', '/api/%', '/art', '/office.config.json%00', '/..%2f..%2fserver.mjs']) assert.ok([400, 404].includes((await raw(p)).code), p); assert.equal((await fetch(URL_)).status, 200);
});
test('the page may only load from the tower itself', async () => {
  const says = (await fetch(URL_)).headers.get('content-security-policy'); assert.match(says, /default-src 'self'/); assert.doesNotMatch(says, /script-src|unsafe-eval|https?:/);
});
test('a letter cut in two on the way arrives whole', async () => {
  const body = Buffer.from(JSON.stringify({ text: 'Café 😀', repo: 'alpha' })), at = body.indexOf(0xf0) + 2; // in the middle of the smiley
  const r = await new Promise((ok, fail) => { const q = http.request({ host: '127.0.0.1', port: PORT, path: '/api/jot', method: 'POST', headers: { host: `localhost:${PORT}`, 'x-office-token': token, 'content-length': body.length } }, (s) => { let b = ''; s.on('data', (d) => { b += d; }).on('end', () => ok({ code: s.statusCode, body: b })); }).on('error', fail); q.setNoDelay(true); q.write(body.subarray(0, at)); setTimeout(() => q.end(body.subarray(at)), 150); });
  assert.equal(r.code, 200); const d = await state((x) => x.lot.length === 1); assert.equal(d.lot[0].text, 'Café 😀'); await post('lot', { id: d.lot[0].id, what: 'drop' }); assert.ok(await state((x) => !x.lot.length));
});
test('a mistake in your settings keeps the last good ones and says so', async () => {
  const was = fs.readFileSync(mine); fs.writeFileSync(mine, '{ "rooms": '); const d = await state((x) => x.problem); assert.match(d.problem, /settings\.json/); assert.equal(d.config.rooms.alpha.label, 'Alpha House');
  fs.writeFileSync(mine, was); assert.ok(await state((x) => !x.problem));
});
// Before the ideas: there is no Claude here to sort with, and after a failed try the tower waits a minute.
test('a thread you park leaves the line until you come back to it, and one offer can be parked by itself', async () => {
  const one = path.join(DIR, 'fake-one.json'), says = (state, lastAssistantMessage) => fs.writeFileSync(one, JSON.stringify({ state, lastAssistantMessage, conversationName: 'Checkout flow' })), who = (d) => d.agents.find((a) => a.terminal === 'term_1'), park = async (more) => (await (await post('park', { terminal: 'term_1', ...more })).json()).id;
  await state((x) => who(x)); assert.equal((await post('park', { terminal: 'term_1' })).status, 500); says('done', 'All built. Which one should I put live?'); await state((x) => who(x).note?.need);
  const id = await park(); let d = await state((x) => x.lot.length === 1); assert.ok(who(d).note.parkedAt); assert.ok(who(d).note.seenAt); assert.deepEqual([d.lot[0].id, d.lot[0].repo, d.lot[0].title], [id, 'alpha', 'Checkout flow']); assert.equal(await park(), id);
  await park({ want: { kind: 'offer', text: 'Write a short page?', options: ['Yes'] } }); await post('mark', { terminal: 'term_1', what: 'done' }); d = await state((x) => x.lot.length === 1); assert.equal(d.lot[0].kind, 'offer'); assert.equal(who(d).note.parkedAt, null);
  assert.equal((await post('lot', { id, what: 'back' })).status, 200); assert.ok(who(await state((x) => x.lot.length === 2)).note.parkedAt); says('working', ''); await state((x) => who(x).state === 'working'); says('done', 'Something new.'); d = await state((x) => who(x).message === 'Something new.' && who(x).note); assert.equal(who(d).note.parkedAt, null); assert.equal(d.lot.length, 2);
  for (const i of d.lot) await post('lot', { id: i.id, what: 'drop' }); assert.ok(await state((x) => !x.lot.length)); fs.rmSync(one); await state((x) => who(x).state === 'working');
});
test('a reminder is kept with its time, and the reason you set a thread aside outlives what the agent says next', async () => {
  const remind = async (b) => { const r = await post('remind', b); return r.status === 200 ? (await r.json()).id : r.status; }, H = 36e5, t = Date.now(), one = path.join(DIR, 'fake-one.json'), says = (state, lastAssistantMessage) => fs.writeFileSync(one, JSON.stringify({ state, lastAssistantMessage, conversationName: 'Checkout flow' })), who = (d) => d.agents.find((a) => a.terminal === 'term_1');
  const own = await remind({ text: 'Call the bank', until: t + H }), from = await remind({ terminal: 'term_1', text: 'Check the draft', until: t + H }); let d = await state((x) => x.lot.length === 2); const of = (id) => d.lot.find((i) => i.id === id); assert.deepEqual([of(own).kind, of(own).until, of(own).repo, of(from).repo], ['remind', t + H, '', 'alpha']); assert.ok(who(d));
  assert.equal(await remind({ id: own, until: t + 2 * H }), own); d = await state((x) => x.lot.find((i) => i.id === own).until === t + 2 * H); for (const bad of [{ text: 'x' }, { text: ' ', until: t + H }, { text: 'x', until: 5 }, { text: 'x', until: t + H, repo: 'nobody' }, { text: 'x', until: t + H, terminal: 'nobody' }, { id: 'nope', until: t + H }]) assert.equal(await remind(bad), 500, JSON.stringify(bad)); assert.equal((await post('remind', { text: 'x', until: t + H }, 'wrong')).status, 401);
  for (const id of [own, from]) await post('lot', { id, what: 'drop' }); says('done', 'The import is set up.'); await state((x) => who(x).message === 'The import is set up.' && who(x).note); assert.equal((await post('mark', { terminal: 'term_1', what: 'later', until: t + H, why: 'See if it ran' })).status, 200); assert.equal(who(await state((x) => who(x).note?.laterUntil)).note.laterFor, 'See if it ran');
  says('done', 'One more thing.'); d = await state((x) => x.lot.length === 1); assert.deepEqual([d.lot[0].kind, d.lot[0].text, d.lot[0].until, d.lot[0].title], ['remind', 'See if it ran', t + H, 'Checkout flow']); await post('lot', { id: d.lot[0].id, what: 'drop' }); fs.rmSync(one); await state((x) => who(x).state === 'working' && !x.lot.length);
});
test('an idea can be parked without a thread', async () => {
  const { id } = await (await post('jot', { text: 'A map of the shop', repo: 'alpha' })).json(), d = await state((x) => x.lot.length === 1); assert.deepEqual([d.lot[0].id, d.lot[0].kind, d.lot[0].repo], [id, 'idea', 'alpha']); assert.match(fs.readFileSync(path.join(DIR, 'parked.json'), 'utf8'), /A map of the shop/);
  assert.equal((await post('jot', { text: ' ' })).status, 500); assert.equal((await post('jot', { text: 'x', repo: 'nobody' })).status, 500); assert.equal((await post('lot', { id: 'nope', what: 'done' })).status, 500); assert.equal((await post('jot', { text: 'x' }, 'wrong')).status, 401); assert.equal((await post('lot', { id, what: 'done' })).status, 200); assert.ok(await state((x) => !x.lot.length));
});
test('a cleared worker keeps their desk, with an empty conversation', async () => {
  const one = path.join(DIR, 'fake-one.json'), says = (lastAssistantMessage, conversationName) => fs.writeFileSync(one, JSON.stringify({ state: 'done', lastAssistantMessage, conversationName })), who = (d) => d.agents.find((a) => a.terminal === 'term_1');
  says('Finished.', 'Work'); await state((x) => who(x).message === 'Finished.'); assert.deepEqual(await (await post('clear', { terminal: 'term_1', force: true })).json(), { cleared: true, undo: false }); says('', null); assert.ok(who(await state((x) => !who(x).message && who(x).state === 'done')));
  fs.rmSync(one); assert.equal((await state((x) => who(x).state === 'working')).agents.length, 2);
});
test('a reply and Clear cannot type into the same terminal at once', async () => {
  const one = path.join(DIR, 'fake-one.json'), fake = path.join(DIR, 'fake-orca.json'), says = (lastAssistantMessage, conversationName) => fs.writeFileSync(one, JSON.stringify({ state: 'done', lastAssistantMessage, conversationName })), who = (d) => d.agents.find((a) => a.terminal === 'term_1');
  says('Finished.', 'Work'); const initial = await state((x) => who(x).message === 'Finished.'), session = who(initial).session, clearEpoch = who(initial).clearEpoch, saved = fs.existsSync(fake) ? JSON.parse(fs.readFileSync(fake, 'utf8')) : { added: [], ran: [] }, before = saved.sendCount ?? 0; saved.delaySend = 800; fs.writeFileSync(fake, JSON.stringify(saved));
  const sending = post('send', { terminal: 'term_1', text: 'Follow-up', session, clearEpoch }); await until(async () => { const s = JSON.parse(fs.readFileSync(fake, 'utf8')); return s.sendCount > before ? s : null; });
  const clearing = await post('clear', { terminal: 'term_1', force: true }), rejected = await clearing.json(); assert.equal(clearing.status, 500); assert.match(rejected.error, /another terminal action is already in progress/i); assert.equal((await sending).status, 200);
  delete saved.delaySend; fs.writeFileSync(fake, JSON.stringify(saved)); fs.rmSync(one);
});
test('a reply from a tab that missed Clear is rejected after Orca confirms the reset', async () => {
  const one = path.join(DIR, 'fake-one.json'), fake = path.join(DIR, 'fake-orca.json'), says = (lastAssistantMessage, conversationName) => fs.writeFileSync(one, JSON.stringify({ state: 'done', lastAssistantMessage, conversationName })), who = (d) => d.agents.find((a) => a.terminal === 'term_1');
  says('Finished.', 'Work'); const initial = await state((x) => who(x).message === 'Finished.'), session = who(initial).session, clearEpoch = who(initial).clearEpoch, before = JSON.parse(fs.readFileSync(fake, 'utf8')).sendCount ?? 0;
  const clear = await post('clear', { terminal: 'term_1', force: true }); assert.equal(clear.status, 200); says('', null); await state((x) => who(x).state === 'done' && !who(x).message && !who(x).title);
  const stale = await post('send', { terminal: 'term_1', text: 'Old tab reply', session, clearEpoch }), rejected = await stale.json(); assert.equal(stale.status, 500); assert.match(rejected.error, /conversation changed/i); assert.equal(JSON.parse(fs.readFileSync(fake, 'utf8')).sendCount, before + 1);
  fs.rmSync(one); await state((x) => who(x).state === 'working');
});
test('says so when an agent could not answer, and why', async () => {
  const one = path.join(DIR, 'fake-one.json'), who = (d) => d.agents.find((a) => a.terminal === 'term_1'), fail = (stateStartedAt, lastAssistantMessage, error, message) => fs.writeFileSync(one, JSON.stringify({ state: 'done', stateStartedAt, lastAssistantMessage, mainAgent: { state: 'done', outcome: 'failure', failure: { error, message }, stateStartedAt } }));
  fail(5, '', 'model_not_found', 'That model is not supported.'); let a = who(await state((x) => who(x).failed)); assert.equal(a.note.need, 'act'); assert.match(a.note.headline, /^That model is not supported\. .*\/model/);
  fail(6, 'An older answer. Shall I go on?', 'rate_limit', 'Limit reached'); a = who(await state((x) => who(x).message && who(x).failed)); assert.deepEqual([a.note.need, a.note.headline], ['act', 'Limit reached']); // the answer before it is not what needs you
  fs.writeFileSync(one, JSON.stringify({ state: 'done', lastAssistantMessage: 'It works now.', mainAgent: { state: 'done', outcome: 'success' } })); a = who(await state((x) => who(x).message === 'It works now.')); assert.equal(a.failed, null); assert.notEqual(a.note.headline, 'Limit reached');
  fs.rmSync(one); await state((x) => who(x).state === 'working');
});
test('an idea needs no project: the folder is made once, and its threads sit in the kitchen', async () => {
  const idea = (n, more) => post('idea', { key: `hire:idea-${n}-test`, type: 'claude', task: `Idea ${n}`, ch: 1, ...more }); assert.ok(!fs.existsSync(path.join(DIR, 'my ideas')));
  assert.equal((await idea(1)).status, 200); assert.equal((await idea(2)).status, 200); assert.ok(fs.existsSync(path.join(DIR, 'my ideas', 'AGENTS.md')));
  const { ran } = JSON.parse(fs.readFileSync(path.join(DIR, 'fake-orca.json'), 'utf8')); assert.deepEqual(ran.map((r) => r.slice(0, 2).join(' ')), ['repo add', 'agent launch', 'agent launch']); assert.ok(ran[2].includes('--prompt=Idea 2'));
  const d = await state((x) => x.agents.filter((a) => a.repo === 'my ideas').length === 2); assert.ok(d.config.kitchen.projects.includes('my ideas')); assert.equal(d.office.ideas.repo, 'my ideas');
  assert.equal((await idea(3, { type: 'nobody' })).status, 500);
});
test('a folder you choose becomes a project, with a look of its own, and a worker can start there', async () => {
  const ask = async (name, b) => { const r = await post(name, b); return { code: r.status, ...(await r.json()) }; }, at = path.join(DIR, 'work'); fs.mkdirSync(path.join(at, 'bird_songs'), { recursive: true }); fs.writeFileSync(path.join(at, 'bird_songs', 'list.txt'), 'owl');
  assert.deepEqual((await ask('folders', { at })).list.map((d) => [d.name, d.known]), [['bird_songs', false]]); const one = await ask('folder', { at: path.join(at, 'bird_songs') }); assert.deepEqual([one.kind, one.known], ['files', false]);
  const { project: p } = await ask('project', { at: path.join(at, 'bird_songs') }); assert.deepEqual([p.repo, p.git, p.spaces.length], ['bird_songs', false, 1]); const d = await state((x) => x.office.projects.some((q) => q.id === p.id)); assert.equal(d.config.rooms.bird_songs.label, 'Bird Songs'); assert.equal((await ask('folder', { at: path.join(at, 'bird_songs') })).known, true);
  assert.equal((await ask('project', { at: path.join(at, 'bird_songs') })).project.id, p.id); const made = (await ask('project', { at, name: 'moon base', git: true })).project; assert.ok(made.git); assert.ok(fs.existsSync(path.join(at, 'moon base', '.git')));
  assert.equal((await post('hire', { key: 'hire:bird-songs-test', project: p.id, space: p.spaces[0].id, type: 'claude', task: 'Sort the owls', ch: 1 })).status, 200); const terminal = (await state((x) => x.agents.some((a) => a.repo === 'bird_songs'))).agents.find((a) => a.repo === 'bird_songs').terminal; await post('leave', { terminal, force: true, ch: 1 }); await state((x) => !x.agents.some((a) => a.repo === 'bird_songs'));
  assert.equal((await ask('project', { at: '~' })).code, 500); assert.match((await ask('folders', { at: path.join(at, 'nope') })).error, /There is no folder/); for (const n of ['folders', 'folder', 'project']) assert.equal((await post(n, { at }, 'wrong')).status, 401);
});
test('an idea moves to a floor: a new worker takes it over, and the old thread closes but can come back', async () => {
  const folder = path.join(DIR, 'my ideas'), past = path.join(DIR, '.claude', 'projects', folder.replace(/[^a-zA-Z0-9]/g, '-')), conv = '11111111-2222-4333-8444-555555555555', orca = () => JSON.parse(fs.readFileSync(path.join(DIR, 'fake-orca.json'), 'utf8')).ran, before = orca().length; fs.mkdirSync(past, { recursive: true }); fs.mkdirSync(path.join(folder, 'coffee')); fs.mkdirSync(path.join(folder, 'other idea'));
  const line = (type, content) => JSON.stringify({ type, message: { content }, timestamp: '2026-01-01T10:00:00Z' }); fs.writeFileSync(path.join(past, `${conv}.jsonl`), [JSON.stringify({ type: 'ai-title', aiTitle: 'Idea 1' }), line('user', 'A page that sells coffee'), line('assistant', [{ type: 'tool_use', name: 'Write', input: { file_path: path.join(folder, 'coffee', 'plan.md'), content: 'x' } }]), line('assistant', [{ type: 'text', text: 'Answer to Idea 1' }])].join('\n'));
  const move = (more) => post('move', { terminal: 'term_10', key: 'hire:move-1-test', project: 'r-alpha', space: null, name: 'Coffee page', type: 'claude', task: 'Build it', ch: 3, ...more });
  await state((x) => x.agents.some((a) => a.terminal === 'term_10' && a.message)); for (const bad of [{ terminal: 'term_1' }, { project: 'r-new' }, { project: 'nope' }, { name: '-x' }, { task: 'x'.repeat(4001) }]) assert.equal((await move(bad)).status, 500, JSON.stringify(bad).slice(0, 60)); assert.equal(orca().length, before); assert.deepEqual(fs.readdirSync(path.join(folder, 'coffee')), []);
  const r = await (await move()).json(); assert.deepEqual([r.moved, r.stays, r.left], [true, null, 's10']); const [create, close] = orca().slice(before); assert.deepEqual(create.slice(0, 6), ['worktree', 'create', '--repo', 'id:r-alpha', '--name', 'Coffee page']); assert.deepEqual(close.slice(0, 4), ['terminal', 'close', '--terminal', 'term_10']);
  assert.match(fs.readFileSync(path.join(folder, 'coffee', 'conversation.md'), 'utf8'), /# Idea 1[\s\S]*A page that sells coffee[\s\S]*Answer to Idea 1/);
  const d = await state((x) => x.left.length && x.agents.some((a) => a.workspace === 'Coffee page') && !x.agents.some((a) => a.terminal === 'term_10')); assert.equal(d.left[0].title, 'Idea 1'); assert.equal(d.agents.find((a) => a.workspace === 'Coffee page').repo, 'alpha');
});
test('says what you last asked in a thread', async () => {
  assert.deepEqual((await (await post('asked', { terminal: 'term_1' })).json()).asks, [{ text: 'Test', at: null, to: null }]); assert.equal((await post('asked', { terminal: 'term_99' })).status, 404);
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
  const d = await state((x) => x.config.spaces['room:one']), room = 'room:one'; assert.ok(room); assert.equal(d.config.spaces[room].label, undefined);
  assert.equal((await post('room', { repo: room, look: { label: 'My idea', theme: 'studio' } })).status, 200); assert.equal((await post('room', { repo: 'room:made up', look: { label: 'x' } })).status, 500);
  assert.equal((await state((x) => x.config.spaces[room].label)).config.spaces[room].theme, 'studio'); assert.equal((await post('room', { repo: room, look: null })).status, 200); assert.ok(await state((x) => !x.config.spaces[room].label));
});
test('a look dropped in your folder can be chosen, and only with the key', async () => {
  const at = path.join(DIR, 'packs', 'mine'), png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'), get = (p, t) => fetch(`${URL_}/packs/${p}`, { headers: { 'X-Office-Token': t } });
  fs.mkdirSync(at, { recursive: true }); fs.writeFileSync(path.join(at, 'desk.png'), png); fs.writeFileSync(path.join(at, 'pack.json'), '{"name":"Mine","colors":{"brass":"#aabbcc"}}');
  const { v, ...told } = (await state((x) => x.config.packs.some((p) => p.id === 'mine'))).config.packs.find((p) => p.id === 'mine'); assert.deepEqual(told, { id: 'mine', name: 'Mine', by: '', mine: true }); assert.equal((await (await get('mine/pack.json', token)).json()).colors.brass, '#aabbcc');
  const r = await get('mine/desk.png', token); assert.deepEqual([r.status, r.headers.get('content-type')], [200, 'image/png']); assert.ok(png.equals(Buffer.from(await r.arrayBuffer()))); assert.equal((await get('mine/desk.png', '')).status, 404); assert.equal((await get('mine/pack.json', '')).status, 404); assert.equal((await get('space/pack.json', '')).status, 200); assert.equal((await get('mine/desk.png/x', token)).status, 404);
  assert.deepEqual((await (await fetch(`${URL_}/office.config.json`)).json()).packs.filter((p) => p.mine), []); fs.writeFileSync(path.join(at, 'pack.json'), '{ oops'); assert.match((await state((x) => x.problem)).problem, /mine.*mistake/); fs.rmSync(path.join(DIR, 'packs'), { recursive: true }); await state((x) => !x.problem && !x.config.packs.some((p) => p.mine));
});
test('never serves private files', async () => {
  for (const p of ['/private/settings.json', '/../private/settings.json', '/%2e%2e/private/settings.json', '/..%5cprivate%5csettings.json', '/concepts/../../private/settings.json', '/server.mjs', '/private/key', '/../private/key']) assert.equal((await raw(p)).code, 404, p);
});
test('what an agent says it is doing comes along, but not from an earlier turn', async () => {
  const one = path.join(DIR, 'fake-one.json'), who = (d) => d.agents.find((a) => a.terminal === 'term_1'), says = (observedAt, message, stateStartedAt = Date.now() - 60000) => fs.writeFileSync(one, JSON.stringify({ stateStartedAt, programStatus: { state: 'working', message, observedAt } }));
  says(Date.now(), 'Measuring the new page'); assert.equal(who(await state((x) => who(x).doing)).doing, 'Measuring the new page');
  says(Date.now() - 3e5, 'Something from before'); assert.equal(who(await state((x) => who(x).doing !== 'Measuring the new page')).doing, null); fs.rmSync(one);
});
