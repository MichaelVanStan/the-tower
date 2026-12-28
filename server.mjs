// Local bridge between Orca and the office page. No dependencies: `node server.mjs`.
// It listens on this machine only. Because it can type into agents that run without permission prompts, every API call needs
// a per-launch token, a local Host header and a same-origin Origin. The page gets that token only with your key (lock.mjs).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { ROOT, PRIVATE as DATA, settings, defaults, problem, port } from './private.mjs';
import { setAside } from './saved.mjs';
import { line, orcaIn } from './line.mjs';
import { Lock } from './lock.mjs';
import { ThreadStore } from './threads.mjs';
import { Hires } from './hires.mjs';
import { Leaving } from './leaving.mjs';
import { Models } from './models.mjs';
import { Rooms, Order } from './rooms.mjs';
import { SavedLot } from './lot.mjs';
import { roomKey } from './public/one.js';
import { Ideas } from './ideas.mjs';
import { Projects } from './projects.mjs';
import { Moving } from './moving.mjs';
import { sumUp } from './triage.mjs';
import { lastAsks, trailingQuestion } from './asked.mjs';
import { Pictures } from './pictures.mjs';
import { Packs } from './packs.mjs';
import { transcribe } from './voice/voice.mjs';
import { EXPECT } from './public/spoken.js';

const PORT = port();
const TOKEN = randomBytes(24).toString('hex');
const POLL_MS = 1000, SLOW_MS = 2500; // how often to ask Orca what changed: slower while each question starts its command anew
const orca = orcaIn(20000);

const lock = new Lock(DATA), threads = new ThreadStore(DATA, () => push(), undefined, (a, r) => lot.remind(r, a)), hires = new Hires(DATA), leaving = new Leaving(DATA, orca, hires), rooms = new Rooms(DATA), ideas = new Ideas(orca), folders = new Projects(orcaIn(60000)), moving = new Moving({ orca, hires, leaving, sumUp }), pictures = new Pictures(DATA), packs = new Packs(path.join(ROOT, 'public', 'packs'), path.join(DATA, 'packs')), lot = new SavedLot(DATA), nooks = new Rooms(DATA, 'spaces.json'), order = new Order(DATA); // nooks: how workspaces and threads look when one project fills the tower
let state = { agents: [], at: 0, error: 'Waiting for Orca' }, repos = [], types = [], spaces = [], listedAt = 0, asks = 0;
const clients = new Set();
const terminalOps = new Set();
const models = new Models(orcaIn(60000), () => push()), renewing = new Set(); // renewing: fresh starts that are not at their desk yet, so nobody sees two of one person
const clearEpochs = new Map(), pendingClear = new Set();
let lastSent = '';
async function terminalAction(terminal, run) {
  if (terminalOps.has(terminal)) throw new Error('Another terminal action is already in progress for this worker');
  terminalOps.add(terminal); try { return await run(); } finally { terminalOps.delete(terminal); }
}

function normalise(worktrees) {
  const agents = [];
  for (const w of worktrees) for (const a of w.agents ?? []) {
    const msg = a.lastAssistantMessage ?? '', over = a.state === 'working' && (a.workingMode === 'monitoring' || a.mainAgent?.state === 'done'); // Orca says working, but the agent has stopped and only a background job is running
    agents.push({
      id: a.paneKey, terminal: a.address ?? null, session: a.orcaSessionId ?? null, workspaceId: w.worktreeId, main: !!w.isMainWorktree, path: w.path, repo: w.repo,
      workspace: w.displayName, branch: (w.branch ?? '').replace('refs/heads/', ''), type: a.agentType,
      title: a.conversationName ?? null, state: a.state, monitoring: over,
      tool: a.toolName ?? null, toolInput: typeof a.toolInput === 'string' ? a.toolInput.slice(0, 200) : null,
      doing: a.state === 'working' && !over && a.programStatus?.state === 'working' && a.programStatus.message && a.programStatus.observedAt > a.stateStartedAt - 5000 ? String(a.programStatus.message).slice(0, 200) : null, // what it says it is doing, in this turn and not an earlier one
      since: over ? a.mainAgent?.stateStartedAt ?? a.stateStartedAt : a.stateStartedAt, unread: !!a.activity?.unread, live: !!a.hasLivePty, message: msg,
      failed: a.state === 'done' && a.mainAgent?.outcome === 'failure' ? { error: String(a.mainAgent.failure?.error ?? ''), message: String(a.mainAgent.failure?.message ?? '').slice(0, 300) } : null, // it stopped on an error, such as a model it may not use or a limit
      question: a.state === 'working' && !over ? null : trailingQuestion(msg), prompt: (a.prompt ?? '').slice(0, 400),
      helpers: (a.children ?? []).length,
      pr: w.linkedPR ? { number: w.linkedPR.number, state: w.linkedPR.state, checks: w.linkedPR.checksStatus, url: w.linkedPR.url } : null,
    });
  }
  return agents;
}
// Where a new worker can go: every project Orca knows, with the workspaces it already has.
async function list() { if (Date.now() - listedAt < 60000) return; listedAt = Date.now(); const ask = ++asks; try { const [r, a] = await Promise.all([orca('repo', 'list'), orca('agent', 'installed')]); if (ask === asks) repos = r.repos; types = a.agents; } catch { listedAt = Date.now() - 50000; } } // an answer from before a project was added is out of date
async function relist() { const ask = ++asks, [r, w] = await Promise.all([orca('repo', 'list'), orca('worktree', 'ps', '--limit', '500')]); if (ask === asks) { repos = r.repos; spaces = w.worktrees; } }
const office = () => ({ projects: repos.map((r) => ({ id: r.id, repo: r.displayName, git: r.kind === 'git', spaces: spaces.filter((w) => w.repoId === r.id && !w.isArchived).map((w) => ({ id: w.worktreeId, name: w.displayName, main: !!w.isMainWorktree, agents: w.agents?.length ?? 0 })) })), types: types.map(({ id, name, default: d }) => ({ id, name, default: d })), ideas: { repo: ideas.name(repos, settings()), folder: ideas.folder(settings()) } });
const config = () => ({ ...rooms.merge(ideas.merge(repos, settings())), spaces: nooks.merge({ rooms: {} }).rooms, fromTop: order.list, packs: packs.list() }); // the settings, plus what was designed or changed in the page
const projects = () => [...new Set([...repos.map((r) => r.displayName), ...state.agents.map((a) => a.repo)])].filter(Boolean);
const noted = (a) => { const n = threads.note(a); return n && { ...n, parkedAt: lot.since(a, n.sig) }; };
function push(force) {
  const body = JSON.stringify({ agents: state.agents.filter((a) => !renewing.has(a.hired?.key)).map((a) => ({ ...a, clearEpoch: clearEpochs.get(a.terminal) ?? 0, note: noted(a), about: threads.about(a), model: models.of(a) })), lot: lot.open, error: state.error, config: config(), problem: problem() ?? packs.problem ?? setAside(), office: office(), hires: [...hires.pending.values()].filter((h) => !h.renews), left: leaving.list() });
  if (!force && body === lastSent) return;
  lastSent = body;
  for (const c of clients) c.write(`data: ${body}\n\n`);
}
let polling = false, polledAt = 0;
async function poll() {
  if (polling) return; polling = true; polledAt = Date.now();
  try { const [w] = await Promise.all([orca('worktree', 'ps', '--limit', '500'), list()]); spaces = w.worktrees; state = { agents: normalise(spaces), at: Date.now(), error: null }; for (const terminal of pendingClear) { const a = known(terminal); if (!a || (a.state === 'done' && !a.message && !a.title)) pendingClear.delete(terminal); } hires.sync(state.agents); threads.sync(state.agents); lot.sync(state.agents, (a) => threads.note(a)?.sig); models.look(state.agents).catch((e) => console.error('Could not see which models are in use:', e.message)); }
  catch (e) { state.error = String(e.message).slice(0, 300); }
  polling = false; try { rooms.meet(projects(), ideas.merge(repos, settings())); nooks.meet(state.agents.filter((a) => (!a.main || a.title) && a.repo !== ideas.name(repos, settings())).map((a) => ({ key: roomKey(a), name: a.main ? a.title : a.workspace, of: a.repo }))); push(); } catch (e) { console.error('config error:', e.message); }
}
setInterval(() => clients.size && (line.quick || Date.now() - polledAt >= SLOW_MS) && poll(), POLL_MS);

const known = (terminal) => state.agents.find((a) => a.terminal && a.terminal === terminal);
const look = async () => normalise((await orca('worktree', 'ps', '--limit', '500')).worktrees); // who is there now, not at the last poll
const actions = {
  async screen({ terminal }) { const t = (await orca('terminal', 'read', '--terminal', terminal, '--screen')).terminal; return { lines: t.tail ?? [], draft: t.draft, status: t.status }; }, // text typed but not sent comes apart from the screen lines
  async send({ terminal, text, session, clearEpoch }) {
    if (typeof text !== 'string' || !text.trim() || text.length > 20000) throw new Error('Nothing to send');
    return terminalAction(terminal, async () => { const a = known(terminal); if (pendingClear.has(terminal)) throw new Error('Clear is still finishing. Check again after the worker is ready.'); if (session === undefined || clearEpoch !== (clearEpochs.get(terminal) ?? 0) || session !== a?.session) throw new Error('This conversation changed. Refresh the tower and check it before sending.'); await orca('terminal', 'send', '--terminal', terminal, `--text=${text}`, '--enter'); const current = known(terminal), n = threads.note(current); threads.mark(current, 'replied'); if (n) lot.settle(current, n.sig); return { sent: true }; });
  },
  async key({ terminal, key }) {
    return terminalAction(terminal, async () => { const seq = { 1: '1', 2: '2', 3: '3', 4: '4', enter: '\r', esc: '\x1b', up: '\x1b[A', down: '\x1b[B' }[key]; if (!seq) throw new Error('Unknown key'); await orca('terminal', 'send', '--terminal', terminal, `--text=${seq}`); return { sent: true }; });
  },
  // The conversation from the agent's own transcript: readable, unlike a terminal's scrollback.
  async talk({ terminal }) { const a = known(terminal); if (!a.session) throw new Error('Orca has no transcript for this agent'); const r = await orca('agent', 'read', a.session, '--limit', '100'); return { entries: r.entries ?? [], limited: !!r.limited }; },
  // What you last said in a thread, in full, with a few things you said before it.
  asked: ({ terminal }) => lastAsks(known(terminal)),
  // Raw keys, for menus and prompts. Nothing is added, so Enter is only pressed when you press it.
  async type({ terminal, text }) { if (typeof text !== 'string' || !text || text.length > 20000) throw new Error('Nothing to type'); return terminalAction(terminal, async () => { await orca('terminal', 'send', '--terminal', terminal, `--text=${text}`); return { sent: true }; }); },
  // Starts a real agent, in a new workspace or an existing one, without switching Orca's view.
  hire: (b) => hires.start(b, office(), orcaIn(180000), () => push()),
  // A thread with no project. All of them share one folder and its one workspace.
  async idea(b) {
    await ideas.make(repos, settings()); if (!ideas.find(repos, settings())) await relist();
    const p = office().projects.find((x) => x.id === ideas.find(repos, settings())?.id); if (!p) throw new Error('Orca did not take the folder for ideas'); return hires.start({ ...b, project: p.id, space: p.spaces[0]?.id ?? null, name: 'Ideas' }, office(), orcaIn(180000), () => push());
  },
  // A new project: look through your folders, see what one of them is, and give it to Orca. A new worker can start there at once.
  folders: ({ at }) => folders.list(at, repos),
  async folder({ at }) { const { known, ...a } = await folders.about(at, repos); return { ...a, known: !!known }; },
  async project(b) { const r = await folders.add(b, () => repos, relist); rooms.meet(projects(), ideas.merge(repos, settings())); push(); return { project: office().projects.find((p) => p.id === r.id) }; },
  // An idea turned into real work: a new worker on a project's floor takes it over, and the idea leaves the kitchen.
  async move(b) {
    const a = known(b.terminal), n = threads.note(a), at = ideas.find(repos, settings()); if (!at || a.repo !== at.displayName) throw new Error('only an idea can move to a floor'); if (b.project === at.id) throw new Error('choose a project');
    const r = await moving.move(a, b, { office: office(), folder: ideas.folder(settings()), about: threads.about(a), now: () => known(b.terminal) }, orcaIn(180000), () => push()); if (n && !r.stays) lot.settle(a, n.sig); return r; // parked or not, it has been taken up
  },
  // Clear ends the conversation and keeps the worker, who stays at their desk; leave closes the worker's terminal and keeps the workspace.
  async clear({ terminal, force }) { return terminalAction(terminal, async () => { const a = known(terminal), r = await leaving.clear(a, force === true, async () => (await look()).find((v) => v.terminal === terminal)); if (!r.ask) { threads.lost(a); clearEpochs.set(terminal, (clearEpochs.get(terminal) ?? 0) + 1); pendingClear.add(terminal); push(); } return r; }); },
  unclear: ({ terminal }) => terminalAction(terminal, () => leaving.unclear(known(terminal))),
  async leave({ terminal, force, ch }) { const a = known(terminal), r = await leaving.leave(a, force === true, ch, threads.about(a)); if (!r.ask) threads.lost(a); return r; },
  // A fresh start on the newest model of its kind, at the same desk and with the same conversation.
  renew: ({ terminal, key, ch, force }) => terminalAction(terminal, async () => {
    const a = known(terminal), model = models.newer(a); if (!model) throw new Error('there is no newer model for it'); if (pendingClear.has(terminal)) throw new Error('Clear is still finishing'); renewing.add(key);
    try { return await leaving.renew(a, { key, ch, model, about: threads.about(a), force: force === true }, look, orcaIn(180000), () => push()); } finally { renewing.delete(key); }
  }),
  rehire: (b) => leaving.rehire(b, office(), orcaIn(180000), () => state.agents, () => push()),
  room: (b) => String(b.repo).startsWith('room:') ? nooks.set(b, state.agents.map(roomKey), settings().logos) : rooms.set(b, projects(), settings().logos),
  // You dragged a floor up or down: all of them, from the top.
  floors: async ({ fromTop }) => order.set(fromTop, [...projects(), ...Object.keys(nooks.saved), ...state.agents.map(roomKey)]),
  // For the launcher: a code that opens the page once, how many pages are open, and a way to stop.
  code: async () => ({ code: lock.code(), pages: clients.size, pid: process.pid }),
  quit: async () => { setTimeout(() => process.exit(0), 150); return { bye: true }; },
  async open({ terminal }) { await orca('terminal', 'switch', '--terminal', terminal); return { opened: true }; },
  // Read, and to act on later with no set time: the whole thread, or one thing it wants (`want`). `jot` parks an idea of your own.
  async park({ terminal, want }) {
    const a = known(terminal), n = threads.note(a); if (!n?.need) throw new Error('there is nothing to park in this thread yet'); const about = threads.about(a);
    const i = lot.park(a, n.sig, want ? { kind: want.kind, text: want.text, options: want.options, about } : { text: n.headline || about || a.title || a.workspace, about }); threads.mark(a, 'seen'); return { id: i.id };
  },
  jot: async ({ id, text, repo }) => { if (repo && !projects().includes(repo)) throw new Error('Orca does not know that project'); return { id: lot.jot({ id, text, repo }).id }; },
  // "Remind me Monday to check the draft": about a thread (`terminal`), about something here already (`id`: another time, or none), or about neither.
  async remind({ id, terminal, text, until, repo }) {
    if (id) return { id: lot.time(id, until, text).id }; const a = terminal ? known(terminal) : null; if (terminal && !a) throw new Error('that agent is no longer open'); if (repo && !projects().includes(repo)) throw new Error('Orca does not know that project');
    return { id: lot.remind({ text, until, repo, about: a && threads.about(a) }, a).id };
  },
  lot: async ({ id, what }) => { lot.mark(id, what); return { ok: true }; },
  // Opened, done, later or re-sorted. Opening a thread here also clears its unread dot in Orca.
  async mark({ terminal, what, until, need, why }) {
    const a = known(terminal), n = threads.note(a); threads.mark(a, what, { until, need, why }); if (n && ['done', 'later', 'unseen'].includes(what)) lot.settle(a, n.sig);
    // Orca's dot covers a whole workspace, so leave it while a neighbour is still unread.
    if (what === 'seen' && a.unread && !state.agents.some((b) => b.id !== a.id && b.workspaceId === a.workspaceId && b.unread)) { await orca('worktree', 'set', '--worktree', `id:${a.workspaceId}`, '--read'); a.unread = false; }
    return { ok: true };
  },
};

const bytes = async (req, max, why) => { const parts = []; let size = 0; for await (const c of req) { size += c.length; if (size > max) throw new Error(why); parts.push(c); } return Buffer.concat(parts); };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ttf': 'font/ttf' };
const same = (t) => typeof t === 'string' && t.length === TOKEN.length && timingSafeEqual(Buffer.from(t), Buffer.from(TOKEN));
// The page loads nothing from elsewhere, so text from an agent can't make it either. Pasted pictures are blobs; the page sets some styles itself.
const ONLY_US = "default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'";
const server = http.createServer((req, res) => answer(req, res).catch((e) => { console.error(`Could not answer ${req.method} ${String(req.url).split('?')[0].slice(0, 100)}:`, e.message); if (res.headersSent) return res.destroy(); res.writeHead(500, { Connection: 'close' }); res.end(); })); // one bad request must not stop the tower
async function answer(req, res) {
  const reply = (code, body, type = 'application/json') => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', ...(type.startsWith('text/html') ? { 'Content-Security-Policy': ONLY_US } : {}), ...(req.method === 'POST' && !req.complete ? { Connection: 'close' } : {}) }); // refused before it was all read: that connection can't be used again
    res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)); };
  const hosts = [`localhost:${PORT}`, `127.0.0.1:${PORT}`];
  if (!hosts.includes(req.headers.host)) return reply(403, { error: 'Local use only' });
  if (req.headers.origin && !hosts.some((h) => req.headers.origin === `http://${h}`)) return reply(403, { error: 'Wrong origin' });
  let url, at; try { url = new URL(req.url, 'http://localhost'); at = decodeURIComponent(url.pathname); } catch { return reply(400, { error: 'Bad address' }); }

  if (url.pathname === '/api/hello') return reply(200, { proof: lock.prove(String(url.searchParams.get('nonce')).slice(0, 100)) });
  if (url.pathname === '/api/unlock') {
    if (req.method !== 'POST') return reply(404, { error: 'Not found' });
    try { const b = JSON.parse((await bytes(req, 1000, 'Too large')).toString()); return lock.fits(b.key) || lock.redeem(b.code) ? reply(200, { token: TOKEN, key: lock.key }) : reply(401, { error: 'That key does not fit' }); } catch { return reply(400, { error: 'Bad request' }); }
  }
  if (url.pathname === '/api/events') {
    if (!same(url.searchParams.get('token'))) return reply(401, { error: 'Reload the page' });
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
    clients.add(res); req.on('close', () => clients.delete(res));
    push(true); poll(); return;
  }
  if (url.pathname === '/api/voice') {
    if (req.method !== 'POST' || !same(req.headers['x-office-token'])) return reply(401, { error: 'Reload the page' });
    try {
      const sound = await bytes(req, 25e6, 'Recording is too long');
      const names = [...(url.searchParams.has('order') ? EXPECT : []), ...new Set(state.agents.flatMap((a) => [a.workspace, config().rooms[a.repo]?.label ?? a.repo]))];
      return reply(200, await transcribe(sound, names, { live: url.searchParams.has('live'), from: Number(url.searchParams.get('from')) || 0 }));
    } catch (e) { return reply(500, { error: String(e.message).slice(0, 300) }); }
  }
  if (url.pathname === '/api/picture') {
    if (!['GET', 'POST'].includes(req.method) || !same(req.headers['x-office-token'])) return reply(401, { error: 'Reload the page' });
    if (req.method === 'GET') { const p = pictures.open(url.searchParams.get('path')); return p ? reply(200, p.bytes, p.type) : reply(404, { error: 'That picture is no longer here' }); } // one you sent before
    try { return reply(200, pictures.keep(await bytes(req, 20e6, 'it is over 20 MB'))); } catch (e) { return reply(500, { error: String(e.message).slice(0, 300) }); }
  }
  if (url.pathname.startsWith('/api/')) {
    const act = Object.hasOwn(actions, url.pathname.slice(5)) && actions[url.pathname.slice(5)];
    if (req.method !== 'POST' || !act) return reply(404, { error: 'Not found' });
    if (!same(req.headers['x-office-token'])) return reply(401, { error: 'Reload the page' });
    try {
      const input = JSON.parse((await bytes(req, 1e5, 'Too large')).toString());
      if (![actions.folders, actions.folder, actions.project, actions.hire, actions.idea, actions.rehire, actions.room, actions.floors, actions.jot, actions.remind, actions.lot, actions.code, actions.quit].includes(act) && !known(input.terminal)) return reply(404, { error: 'That agent is no longer open' });
      const out = await act(input); if ([actions.mark, actions.room, actions.floors, actions.park, actions.jot, actions.remind, actions.lot].includes(act)) push(); else if (![actions.folders, actions.folder, actions.screen, actions.talk, actions.asked].includes(act)) setTimeout(poll, 400);
      return reply(200, out);
    } catch (e) { return reply(500, { error: String(e.message).slice(0, 300), code: e.code }); }
  }
  if (url.pathname === '/office.config.json') return reply(200, same(req.headers['x-office-token']) ? config() : { ...defaults(), packs: packs.list().filter((p) => !p.mine) }); // without the key, only what everyone has
  if (at.startsWith('/packs/')) { const [, , id, name, more] = at.split('/'), key = same(req.headers['x-office-token']), b = more === undefined && (name === 'pack.json' ? packs.about(id, key) : packs.file(id, name ?? '', key)); return b ? reply(200, b, name === 'pack.json' ? undefined : 'image/png') : reply(404, 'Not found', 'text/plain'); }
  const base = path.join(ROOT, 'public'), file = path.normalize(path.join(base, at === '/' ? 'index.html' : at));
  if (!file.startsWith(base + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return reply(404, 'Not found', 'text/plain');
  let body = fs.readFileSync(file);
  if (file.endsWith('index.html')) body = body.toString().replace('__SYSTEM__', process.platform);
  reply(200, body, TYPES[path.extname(file)] ?? 'application/octet-stream');
}
server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is in use. If the tower is already running, open http://localhost:${PORT}. Otherwise choose another with "port" in private/settings.json.` : e.message); process.exit(e.code === 'EADDRINUSE' ? 98 : 1); });
server.listen(PORT, '127.0.0.1', () => console.log(`The tower is running. Open it with your private link, which each browser needs only once:\n\n  http://localhost:${PORT}/#key=${lock.key}\n\nDemo, no key needed: http://localhost:${PORT}/?demo=1`));
