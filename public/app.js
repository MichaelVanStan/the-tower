import { Tower } from './tower.js';
import { still } from './office.js';
import { demo, demoOffice, demoConfig } from './demo.js';
import { THEMES, COLORS, design } from './themes.js';
import { LOGOS } from './logos.js';
import { canClear as canClearThread, canRenew, classify, live, inKitchen } from './where.js';
import { Bench } from './bench.js';
import { locate, pick, picked } from './pick.js';
import { split as withPics, glimpse, sources, words } from './pictures.js';
import { mode, split, isRoom } from './one.js';
import { opens, stacked, usual, keep, drag } from './split.js';
import { ownLines, listed } from './items.js';
import { md } from './md.js';
import { esc, inline, linked, link, addresses } from './links.js';
import { belongs } from './lot.js';
import { whenIn, reminder, say } from './when.js';
import { command, called, seek, HINTS } from './spoken.js';
import { Alerts, LEVELS, levelOf, wording } from './alerts.js';
import { clip, step, menu } from './glance.js';
const $ = (s, r = document) => r.querySelector(s), PASTE = $('meta[name=office-system]').content === 'win32' ? '\x1bv' : '\x16', /* how agents take a picture from the clipboard: Alt+V on Windows, Ctrl+V elsewhere */ isDemo = new URLSearchParams(location.search).has('demo');
const span = (ms) => { const m = Math.max(0, ms / 6e4); return m < 1 ? 'a moment' : m < 60 ? `${m | 0} min` : m < 2880 ? `${Math.round(m / 60)} hr` : `${Math.round(m / 1440)} days`; };
const DAY = 864e5, LABEL = { blocked: 'Stopped until you give it input', failed: 'Could not answer', decide: 'Needs your answer', act: 'Something for you to do', report: 'Waiting for your feedback', sorting: 'Just finished, sorting', settled: 'Quiet; this thread can be resumed', asleep: 'Quiet; this thread can be resumed', later: 'Set aside', parked: 'Parked until you come back to it', back: 'Back, as you asked', working: 'Working', watching: 'Finished, with a background job still running', free: 'Cleared and ready for new work', starting: 'Setting up' };
const TAG = { blocked: ['Needs input', 'red'], failed: ['Failed', 'red'], decide: ['Needs an answer', 'amber'], act: ['To do', 'amber'], back: ['Back', 'amber'], report: ['CHECK', 'amber'], later: ['Later', ''], parked: ['Parked', 'park'] };
let token = null, worn = '', focus = null, homes = new Map(), signs = new Map(), plan = null, elsewhere = 0, raw = [], all = [], views = [], config = { rooms: {}, quickReplies: [] }, sel = null, tab = 'talk', seenTimer = null, sig = '', showPacked = false, office = { projects: [], types: [], ideas: { repo: '', folder: '' } }, hires = [], left = [], lot = [], dues = [], managing = null, clearing = new Set(), clearGeneration = new Map(); // dues: what you asked for, soonest first
const used = new Set(); // new hires who have had something to do
const gone = new Set(); // let go on this page, but still in Orca's list for a moment
const leaving = new Set(); // being let go right now: they stay in view until it is done, even if Orca drops them first
const renewing = new Set(), swapped = new Map(); // getting a fresh start on a newer model right now, and who they are in Orca from then on
const mine = new Map(); // people hired on this page that the server has not listed yet
const drafts = new Map(), open = new Set(['lot']), line = () => views.filter((v) => v.place === 'queue').sort((a, b) => a.queue - b.queue), find = (id) => all.find((v) => v.id === id);
let call = async (name, body) => { const r = await fetch(`/api/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Office-Token': token }, body: JSON.stringify(body) }); const j = await r.json(); if (!r.ok) throw Object.assign(new Error(j.error), { code: j.code }); return j; };

// ---- what each thread needs, and in what order ----
const sort = (a, cfg) => { if (a.hired && (a.message || a.title || live(a))) used.add(a.id); return classify(a, cfg, used); };
const rank = (v) => [v.board === 'now' ? 0 : 1, v.note?.urgent ? 0 : 1, v.age > DAY ? 1 : 0, { blocked: 0, failed: 0, decide: 1, act: 2, back: 2 }[v.kind], v.star ? 0 : 1, v.since];
const byRank = (a, b) => { const x = rank(a), y = rank(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
const recap = (v) => v.about || (v.title !== tower.roomOf(v.repo).label && v.title) || (v.kind === 'free' ? 'Cleared and ready for new work' : v.workspace);
const shortTip = (s, limit = 140) => { const text = String(s ?? '').trim(); return text.length > limit ? `${text.slice(0, limit - 1).trimEnd()}…` : text; };
// Nobody here yet: say what to do, instead of that all is well.
let away = null; const welcome = () => away ? ['Can’t reach Orca', 'Open Orca, and this page fills by itself. Until then, <a href="/?demo=1">the demo</a> shows what it does.'] : ['No agents yet', `${office.projects.length ? 'Press W to start one on a project' : 'Press A to add your first project'}, or click a free agent in the kitchen to try an idea. Agents you start in Orca show up here too.`];
const readState = (v) => v.kind === 'working' || v.kind === 'free' || !v.note ? '' : v.note?.seenBefore ? 'Opened earlier' : v.seen ? `Opened ${span(Date.now() - v.note.seenAt)} ago` : 'Not opened yet';
const joining = (h) => ({ id: h.key, repo: h.repo, workspaceId: h.space ?? h.key, main: !!projectOf(h.repo)?.spaces.find((s) => s.id === h.space)?.main, workspace: h.workspace, title: h.workspace, type: h.type, kind: 'starting', place: 'desk', state: 'working', hired: { ch: h.ch, at: h.at }, since: h.at, age: Date.now() - h.at, lit: true, helpers: 0, note: null, pr: null });
function onState(agents, cfg, more) {
  let follow = null; for (const [from, to] of swapped) if ((agents ?? raw).some((a) => a.id === to)) { swapped.delete(from); leaving.delete(from); renewing.delete(from); gone.add(from); raw = raw.filter((a) => a.id !== from); tower.adopt(from, to); if (sel === from) { drafts.set(from, $('#msg').value); sel = null; follow = to; } if (drafts.has(from)) drafts.set(to, drafts.get(from)); drafts.delete(from); }
  if (cfg) { if (before) before = cfg; config = trying ? look(cfg, trying) : cfg; dressUp(); } if (more) { office = { ideas: office.ideas, ...more.office }; hires = more.hires ?? hires; left = more.left ?? left; if (more.lot) { lot = more.lot.filter((i) => !i.until); dues = more.lot.filter((i) => i.until).sort((a, b) => a.until - b.until); } } if (agents) { for (const id of gone) if (!agents.some((a) => a.id === id)) gone.delete(id); for (const id of clearing) { const a = agents.find((v) => v.id === id); if (!a || (a.state === 'done' && !a.message && !a.title)) clearing.delete(id); } raw = [...agents.filter((a) => !gone.has(a.id)), ...raw.filter((a) => leaving.has(a.id) && !agents.some((b) => b.id === a.id))]; for (const a of raw) if (a.repo === office.ideas.repo) a.workspace = a.title ?? 'New idea'; } // ideas share one workspace, so they go by their own names
  for (const a of raw) if (a.hired) { mine.delete(a.hired.key); if (tower.actors.has(a.hired.key)) tower.adopt(a.hired.key, a.id); }
  const m = view(), starting = [...new Map([...mine.values(), ...hires].filter((h) => !raw.some((a) => a.hired?.key === h.key)).map((h) => [h.key, joining(h)])).values()], cut = split([...raw, ...starting], config, { ...m, ideas: office.ideas.repo }); homes = cut.homes; for (const k of homes.keys()) signs.set(k, cut.config.rooms[k]); plan = homes.size || signs.size ? { ...cut.config, rooms: { ...cut.config.rooms, ...Object.fromEntries([...signs].filter(([k]) => !homes.has(k))) } } : cut.config; // a room that has just closed keeps its name, for the messages about it
  all = cut.list.map((a) => (a.kind === 'starting' ? a : sort(a, plan))); views = all.filter((v) => showPacked || !v.packed); elsewhere = m.repo ? raw.filter((a) => a.repo !== m.repo && a.repo !== office.ideas.repo && classify(a, config, used).place === 'queue').length : 0;
  for (const v of all) v.tag = homes.has(v.repo) && (v.title ?? v.workspace) === plan.rooms[v.repo].label ? '' : v.title ?? v.workspace; // the thread's own name, which changes with the work; a workspace keeps the name you gave it
  tower.dues = here(dues).map((i) => ({ id: `lot:${i.id}`, repo: homeOf(i)?.repo ?? i.repo, board: isDue(i) ? 'now' : 'next' }));
  for (const v of all) { v.lot = lot.filter((i) => belongs(i, v)); v.dues = dues.filter((i) => belongs(i, v)); } tower.lot = parkedHere().map((i) => { const v = homeOf(i); return { id: i.id, room: v?.repo ?? i.repo, who: v?.id }; });
  views.filter((v) => v.place === 'queue').sort(byRank).forEach((v, i) => { v.queue = i; });
  views.filter((v) => v.board).sort((a, b) => (a.queue ?? 1e6) - (b.queue ?? 1e6) || (a.note.laterUntil ?? 0) - (b.note.laterUntil ?? 0) || b.since - a.since).forEach((v, i) => { v.order = i; });
  const n = line().length + here(dues).filter(isDue).length; document.title = n ? `(${n}) ${config.title}` : config.title ?? 'The Tower';
  tower.update(views, plan); keepBench(); if (sel && !find(sel)) select(null); if (follow) select(follow); home(); refresh(); showTip(); if (agents) knows = !more?.error || (knows && agents.length > 0); tell();
}
const view = () => mode(config, [...new Set([...office.projects.map((p) => p.repo), ...raw.map((a) => a.repo)])].filter(Boolean), focus);
function show(repo) { focus = repo || null; pref('project', focus ?? ''); if (sel) select(null); closeHire(); closeRoom(); tower.opened = null; onState(); }
let benchSig = ''; const keepBench = () => { const now = JSON.stringify(tower.pool.save()); if (!isDemo && now !== benchSig) pref('bench', benchSig = now); }; // the same free agents after a reload
setInterval(() => raw.length && onState(), 30000);
const redraw = () => { raw = raw.filter((a) => !gone.has(a.id)); onState(); };

const tower = new Tower($('#office'), { pinned: $('#pent'),
  onPick: (id) => id?.startsWith('sign:') ? null : id === 'lot' ? showLot() : id?.startsWith('lot:') ? openParked(id.slice(4)) : id?.startsWith('row:') ? tower.toggle(id.slice(4)) : id?.startsWith('set:') ? openRoom(id.slice(4)) : id === 'boss' ? next() : id === 'board' ? $('.scroll')?.scrollTo({ top: 0, behavior: 'smooth' }) : id?.startsWith('temp:') ? openHire({ temp: id }) : id?.startsWith('add:') ? openHire({ repo: id.slice(4) }) : id && select(id),
  onDrop: (id, spot) => spot.fromTop ? restack(spot.fromTop, tower.roomOf(id.slice(6)).label) : spot.out ? parachute(id) : spot.door ? id.startsWith('temp:') ? tower.dismiss(id) : leave([id]) : id.startsWith('temp:') ? openHire({ temp: id, repo: spot.repo, spot }) : moveIdea(id, spot),
  onHover: (id, e) => { over = id ? { id, x: e.clientX, y: e.clientY } : null; $('#tip').hidden = !id; showTip(); },
});
// What the pointer says about whatever it is on.
let over = null, tipHtml = '';
function showTip() {
  const t = $('#tip'); if (!over || t.hidden) return; const { id, x, y } = over, v = find(id);
  const html = id === 'lot' ? '<b>Parking lot</b>What you read and will act on later, with no set time. Click to see the list' : id.startsWith('lot:') ? parkedTip(id.slice(4)) : id.startsWith('row:') ? folded(id.slice(4)) : id.startsWith('sign:') ? `<b>${esc(tower.roomOf(id.slice(5)).label)}</b>Drag it up or down to move this floor` : id.startsWith('set:') ? `Change how ${esc(tower.roomOf(id.slice(4)).label)} looks` : v ? card(v) : id.startsWith('temp:') ? `<b>Free agent</b>${office.types.find((x) => x.id === tower.bench.find((b) => b.id === id)?.type)?.name ?? 'Agent'}, on no project. Costs nothing until hired. Click to start an idea, or drag them to a floor.` : id.startsWith('add:') ? `Add a worker to ${esc(id === 'add:' ? 'any project' : id === 'add:~kitchen' ? 'the kitchen, for an idea with no project' : tower.roomOf(id.slice(4)).label)}` : id === 'boss' ? 'Your desk. Click to open the next thread in line' : id === 'board' ? 'Priority board. Each note is a thread, in its project\'s color. Click a note to open it' : '';
  if (!html) { t.hidden = true; return; } // they have just left
  if (html !== tipHtml) { tipHtml = html; t.innerHTML = html; } t.classList.toggle('who', !!v);
  const f = $('#floor'), r = f.getBoundingClientRect(), at = (p, size, room) => Math.max(8, p + 14 + size + 8 <= room ? p + 14 : p - 14 - size >= 8 ? p - 14 - size : room - size - 8); // beside the pointer, on the side where there is room
  t.style.left = `${at(x - r.left, t.offsetWidth, f.clientWidth)}px`; t.style.top = `${f.scrollTop + at(y - r.top, t.offsetHeight, f.clientHeight)}px`;
}
function workerTip(v) {
  const project = tower.roomOf(v.repo).label, headline = v.board && v.note?.headline ? `: ${shortTip(v.note.headline)}` : '', state = v.kind === 'free' ? `Ready for new work on ${project}` : LABEL[v.kind];
  const badge = tag(v) || workerBadge(v), extra = readState(v);
  return `<div class="top"><b>${esc(place(v))}</b>${isNew(v) ? '<span class="new">New</span>' : ''}${badge}</div>${v.kind !== 'free' && recap(v) ? `<p class="about">${esc(shortTip(recap(v)))}</p>` : ''}<p class="m">${esc(`${state}${headline}${extra ? `. ${extra}` : ''}${v.model?.newer ? `. On ${v.model.name}, and ${v.model.newer} is out` : ''}`)}</p>`;
}
// Someone in the tower, without opening them: what the thread is about, then what they are busy with, or what they need from you.
function card(v) {
  if (['free', 'settled', 'asleep', 'report', 'starting', 'watching', 'sorting'].includes(v.kind)) return workerTip(v);
  const n = v.note, W = wantsOf(v), must = ['decide', 'act'].includes(v.kind) ? W.filter((w) => w.kind !== 'offer') : [], offers = W.filter((w) => w.kind === 'offer'), i = line().findIndex((x) => x.id === v.id), M = v.kind === 'blocked' ? askedBy(v) : null, P = ['report', 'back'].includes(v.kind) || (v.kind === 'act' && !must.length) ? n?.points ?? [] : [];
  const p = (html, c = '') => html ? `<p${c ? ` class="${c}"` : ''}>${html}</p>` : '', picks = (L) => p(L.map((o) => esc(clip(o, 70))).join('<i>or</i>'), 'picks'), doing = v.doing || step(v.tool, v.toolInput), said = v.prompt ? clip(glimpse(v.prompt).text, 170) : '';
  const body = v.kind === 'working' ? `${p(`<b>Now</b> ${esc(clip(doing, 160))}`, 'now')}${said ? p(`<b>You asked</b> ${esc(said)}`) : ''}`
    : v.kind === 'blocked' ? M ? `${M.about.length ? `<pre>${esc(M.about.map((l) => clip(l, 160)).join('\n'))}</pre>` : ''}${p(esc(clip(M.ask, 240)), 'ask')}<ol class="picks">${M.options.slice(0, 5).map((o) => `<li>${esc(clip(o, 90))}</li>`).join('')}</ol>` : `${p(M === undefined ? 'Reading what it asks…' : 'Paused mid-task. Open it to answer.', 'ask')}${v.tool ? p(`<b>Stopped at</b> ${esc(step(v.tool, v.toolInput))}`) : ''}`
    : must.length ? `<ol class="${must.length > 1 ? '' : 'one'}">${must.slice(0, 3).map((w) => `<li>${p(esc(w.text), 'ask')}${picks(w.options)}</li>`).join('')}</ol>${must.length > 3 ? p(`and ${must.length - 3} more`, 'm') : ''}`
    : ['free', 'starting'].includes(v.kind) ? '' : `${p(esc((['later', 'back'].includes(v.kind) && n?.laterFor) || (n?.headline ?? '')), v.board ? 'ask' : '')}${P.length ? `<ul>${P.slice(0, 3).map((x) => `<li>${inline(x)}</li>`).join('')}</ul>` : ''}`;
  const foot = [v.kind === 'working' ? `${v.doing && v.tool ? `${step(v.tool, v.toolInput)}, ` : ''}${span(v.age)} so far` : status(v) || LABEL[v.kind], v.helpers && live(v) && some(v.helpers, 'helper'), v.model?.newer && `On ${v.model.name}, and ${v.model.newer} is out`, v.pr && `PR ${v.pr.number} ${v.pr.state}, checks: ${v.pr.checks ?? 'none'}`, i >= 0 && `${i + 1} of ${line().length} in line`, canMove(v) && !stuck(v) && 'Drag them to a floor to start the idea there'].filter(Boolean).join('. ');
  return `<div class="top"><b>${esc(place(v))}</b>${isNew(v) ? '<span class="new">New</span>' : ''}${tag(v) || (v.kind === 'working' ? '<span class="tag green">Working</span>' : '')}</div>${v.kind === 'free' || recap(v) === v.workspace ? '' : p(esc(recap(v)), 'about')}${body}${offers.length && v.board ? p(`<b>Optional</b> ${esc(offers[0].text)}${offers.length > 1 ? ` And ${offers.length - 1} more.` : ''}`) : ''}${v.id !== sel && drafts.get(v.id)?.trim() ? p('<b>You have a reply here that is not sent yet</b>') : ''}${p(esc(foot), 'm')}`;
}
// What the screen of someone who stopped is asking. Orca does not pass that on, so it is read once you point at them, and
// again after a while if you stay. Undefined while reading, null when there is no question on it.
const screens = new Map();
function askedBy(v) {
  const had = screens.get(v.id), same = had?.since === v.since; if (same && (had.busy || Date.now() - had.at < 4000)) return had.menu;
  const now = { since: v.since, busy: true, menu: same ? had.menu : undefined }; screens.set(v.id, now);
  setTimeout(async () => { if (over?.id !== v.id) return screens.delete(v.id); now.menu = await call('screen', { terminal: v.terminal }).then((r) => menu(r.lines), () => null); now.busy = false; now.at = Date.now(); if (over?.id === v.id) showTip(); }, 120); // not for everyone the pointer passes on its way
  return now.menu;
}
// What the pointer says about a folded floor, or one you opened yourself.
function folded(repo) { const u = tower.suites.find((x) => x.repo === repo), part = views.filter((v) => v.repo === repo), n = part.length, z = part.filter((v) => v.kind === 'asleep').length; return `<b>${esc(u.label)}</b>${n ? `${n} ${n === 1 ? 'thread' : 'threads'}, ${z === n ? (n === 1 ? 'asleep' : 'all asleep') : z ? `${z} asleep` : 'nothing going on'}` : 'Nobody here'}. Click to ${u.strip ? 'open' : 'fold'} the floor${tower.floorAt(`row:${repo}`, u.x, tower.bases[u.fi]) ? ', or drag it up or down' : ''}.`; }
const place = (v) => { const sign = tower.roomOf(v.repo).label; return sign === v.workspace ? sign : `${sign} / ${v.workspace}`; };
function packedToggle() { showPacked = !showPacked; onState(); }
function next(skip) { const q = line().filter((v) => v.id !== skip); if (!q.length) return select(null); const i = q.findIndex((v) => v.id === sel); select(q[(i + 1) % q.length].id); }
function face(cv, v) { const a = tower.actors.get(v.id); if (!tower.map) return; const [x, y, w, h] = tower.map[`p${a?.ch ?? 11}.front`], g = cv.getContext('2d'); cv.width = 28; cv.height = 33; g.imageSmoothingEnabled = false; g.drawImage(tower.tint(tower.roomOf(v.repo).color), x, y, w, Math.min(h, 33), (28 - w) / 2 | 0, 0, w, Math.min(h, 33)); }

// ---- the panel: every thread looks the same (project, what it is about, what it wants), grouped by how soon it needs you ----
const tag = (v) => TAG[v.kind] ? `<span class="tag ${v.urgent ? 'red' : TAG[v.kind][1]}"${v.kind === 'report' ? ' title="Waiting for your feedback"' : ''}>${v.urgent ? 'Urgent' : TAG[v.kind][0]}</span>` : '';
const workerBadge = (v) => { if (v.kind === 'free') { const project = tower.roomOf(v.repo).label; return `<span class="availability ready" title="Ready for new work on ${esc(project)}"><b>READY</b><span>${esc(project)}</span></span>`; } return ['settled', 'asleep'].includes(v.kind) ? '<span class="availability quiet" title="Quiet; this thread can be resumed"><b>QUIET</b></span>' : ''; };
const isNew = (v) => v.board && !v.seen, logo = (repo) => `<img class="logo" alt="" src="${tower.logoURL(repo)}">`, head = (v) => { const l = tower.roomOf(v.repo).label; return `<span class="p">${logo(v.repo)}<b>${esc(l)}</b><span class="w">${(v.workspace ?? '').toLowerCase() === l.toLowerCase() ? '' : esc(v.workspace)}</span>${isNew(v) ? '<span class="new">New</span>' : ''}${tag(v)}</span>`; };
// What can be done with someone. Orca keeps chats to itself, so those can only be closed there.
const isChat = (v) => !v.terminal || v.terminal.startsWith('orca_session_id:'), canClear = canClearThread, canLeave = (v) => !isChat(v) && v.kind !== 'starting';
const older = () => all.filter((v) => v.model?.newer && !isChat(v)), renewWhy = (v) => renewing.has(v.id) ? 'They are being updated' : canRenew(v) ? `They run on ${v.model.name}. This starts them again on ${v.model.newer}, at the same desk and with the same conversation` : `They run on ${v.model.name}. You can update them when they are done`;
const canShowClear = (v) => canClear(v) || (v.monitoring && !isChat(v) && ['claude', 'codex'].includes(v.type) && !!(v.message || v.title));
// An idea can move to a project's floor, once it has said something and has stopped.
const isIdea = (v) => !!v.repo && v.repo === office.ideas.repo, canMove = (v) => isIdea(v) && canLeave(v) && v.kind !== 'free' && !!(v.message || v.title), stuck = (v) => live(v) || v.kind === 'blocked' || !!v.monitoring;
const acts = (v) => { const pending = clearing.has(v.id); return `<span class="acts">${v.board && v.terminal ? `<button data-do="done" data-for="${esc(v.id)}" title="Tick this off. The thread stays as it is">Done</button><button data-do="park" data-for="${esc(v.id)}" title="Act on it later, with no set time. They go back to their desk">Park</button>` : ''}${canMove(v) && !stuck(v) ? `<button data-do="move" data-for="${esc(v.id)}" title="Start this idea on a project. A new worker there takes it over">Move</button>` : ''}${canShowClear(v) ? `<button data-do="clear" data-for="${esc(v.id)}" ${pending || v.monitoring ? 'disabled' : ''} title="${pending ? 'Clear is being sent to Orca' : v.monitoring ? 'Wait for the background job to finish before clearing' : 'End this conversation and start fresh. They stay at their desk'}">${pending ? 'Clearing…' : 'Clear'}</button>` : ''}${canLeave(v) ? `<button data-do="leave" data-for="${esc(v.id)}" title="Close this worker. The workspace and its files stay">Let go</button>` : ''}</span>`; };
const cap = (t) => t[0].toUpperCase() + t.slice(1);
function status(v) { const seen = readState(v), ago = `${span(v.age)} ago`;
  if (v.kind === 'starting') return 'Setting up'; if (v.kind === 'working') return step(v.tool, v.toolInput); if (v.kind === 'free') return ''; if (v.kind === 'later') return `Comes back ${say(v.note.laterUntil)}`; if (v.kind === 'parked') return `Parked ${span(Date.now() - v.note.parkedAt)} ago`;
  return `${v.back ? 'You asked for this now' : `${['blocked', 'failed'].includes(v.kind) ? 'Stopped' : 'Finished'} ${ago}`}${v.board && seen ? `. ${seen}` : ''}${v.monitoring ? '. Background job still running' : ''}`; }
function row(v, first) { const ask = !v.board ? '' : v.kind === 'blocked' ? 'Paused mid-task. Open it to answer.' : (['later', 'back'].includes(v.kind) && v.note?.laterFor) || (v.note?.headline ?? ''), more = ask && ['decide', 'act'].includes(v.kind) ? wantsOf(v).filter((w) => w.kind !== 'offer').length - 1 : 0; return `<div class="item"><button ${v.id === sel ? 'aria-current="true"' : ''} class="row ${v.board ? 'wants' : ''} ${isNew(v) ? 'unread' : ''}" data-id="${esc(v.id)}"><canvas></canvas><span class="body">${head(v)}${v.kind === 'free' ? '' : `<span class="t">${esc(recap(v))}</span>`}${workerBadge(v)}${ask ? `<span class="ask">${esc(ask)}${more > 0 ? ` <span class="m">and ${more} more</span>` : ''}</span>` : ''}<span class="m">${esc(status(v))}${v.id !== sel && drafts.get(v.id)?.trim() ? '. <b>Unsent reply</b>' : ''}${first ? '<kbd>N</kbd>' : ''}</span></span></button>${acts(v)}</div>`; }
// ---- the parking lot: what you read and will act on later. A whole thread, one question or offer from it, or an idea of your own ----
const homeOf = (i) => i.agent ? all.find((v) => belongs(i, v)) : null, here = (L) => { const r = view().repo; return L.filter((i) => !r || !i.repo || i.repo === r || homeOf(i)); }, parkedHere = () => here(lot), itemOf = (id) => lot.find((x) => x.id === id) ?? dues.find((x) => x.id === id); // oldest first, as in the picture
const wholeOf = (v) => v?.note?.parkedAt ? v.lot.find((i) => i.kind === 'thread' && i.at === v.note.parkedAt) : null; // the thread itself is parked, not just something from it
const parkedName = (i) => { const v = homeOf(i), repo = v?.repo ?? i.repo, name = repo ? tower.roomOf(repo).label : i.kind === 'remind' ? 'Reminder' : 'Idea', where = v?.workspace ?? i.workspace ?? ''; return [name, where.toLowerCase() === name.toLowerCase() ? '' : where]; };
const parkedNow = (i) => { const v = homeOf(i); return `Parked ${span(Date.now() - i.at)} ago${i.kind === 'idea' ? '' : !v ? '. That thread is no longer open' : i.kind === 'thread' && v.kind !== 'parked' ? live(v) ? '. Working again' : '. It has said something new since' : ''}`; };
function parkedTip(id) { const i = itemOf(id); if (!i) return ''; const [name, where] = parkedName(i); return `<b>${esc([name, where].filter(Boolean).join(' / '))}</b>${esc(i.text)}<br>${esc(i.until ? remindNow(i) : parkedNow(i))}. Click to ${homeOf(i) ? 'open the thread' : 'give it to a worker'}`; }
function parkedRow(i) { const [name, where] = parkedName(i), about = i.about || i.title; return `<div class="item"><button class="row wants ${homeOf(i)?.id === sel && sel ? 'here' : ''}" data-lot="${esc(i.id)}"><img class="van" alt="" src="${tower.vanURL(homeOf(i)?.repo ?? i.repo)}"><span class="body"><span class="p"><b>${esc(name)}</b><span class="w">${esc(where)}</span>${{ offer: '<span class="tag">Offer</span>', answer: '<span class="tag">Question</span>', do: '<span class="tag">To do</span>' }[i.kind] ?? ''}</span>${about ? `<span class="t">${esc(about)}</span>` : ''}<span class="ask">${esc(i.text.length > 220 ? `${i.text.slice(0, 220)}…` : i.text)}</span><span class="m">${esc(parkedNow(i))}</span></span></button><span class="acts"><button data-out="${esc(i.id)}" title="Tick this off">Done</button></span></div>`; }
// ---- reminders: like the parking lot, but with a time. When it comes, they go on top of Important ----
const isDue = (i) => i.until <= Date.now(), remindNow = (i) => isDue(i) ? `You asked for this ${say(i.until)}` : `Comes back ${say(i.until)}`, CLOCK = '<svg class="clock" viewBox="0 0 11 11" shape-rendering="crispEdges" aria-hidden="true"><path fill="#f2b63c" d="M2 0h7v1h1v1h1v7h-1v1H9v1H2v-1H1V9H0V2h1V1h1z"/><path fill="#fffaf0" d="M2 1h7v1h1v7H9v1H2V9H1V2h1z"/><path fill="#17141d" d="M5 2h1v3h2v1H5z"/></svg>';
function remindRow(i) { const [name, where] = parkedName(i), v = homeOf(i), about = v ? recap(v) : i.about || i.title; return `<div class="item"><button class="row wants ${v && v.id === sel ? 'here' : ''}" data-lot="${esc(i.id)}">${CLOCK}<span class="body"><span class="p">${v || i.repo ? logo(v?.repo ?? i.repo) : ''}<b>${esc(name)}</b><span class="w">${esc(where)}</span>${v || i.repo ? `<span class="tag ${isDue(i) ? 'amber' : ''}">Reminder</span>` : ''}</span>${about ? `<span class="t">${esc(about)}</span>` : ''}<span class="ask">${esc(i.text.length > 220 ? `${i.text.slice(0, 220)}…` : i.text)}</span><span class="m">${esc(remindNow(i))}</span></span></button><span class="acts"><button data-out="${esc(i.id)}" title="Tick this off">Done</button><button data-snooze="${esc(i.id)}" title="Remind me again tomorrow at 9">Tomorrow</button></span></div>`; }
async function snooze(id) { const i = itemOf(id), until = whenIn('tomorrow').at; if (!i) return; const was = i.until, set = (until) => call('remind', { id, until }); try { await set(until); toast(`Comes back ${say(until)}`, () => set(was).catch((e) => toast(`Failed: ${e.message}`))); } catch (e) { toast(`Failed: ${e.message}`); } }
const parkedView = () => { const L = parkedHere(); return `<details data-fold="lot" ${open.has('lot') ? 'open' : ''}><summary>Parking lot (${L.length})</summary>${L.length ? L.map(parkedRow).join('') : '<p class="m">Nothing parked. Press P in a thread to act on it later, with no set time.</p>'}<div class="bar"><button id="jotbtn">Write down an idea</button></div></details>`; };
function showLot() { if (managing) manage(false); open.add('lot'); sig = ''; home(); $('[data-fold=lot]')?.scrollIntoView({ block: 'start', behavior: still.matches ? 'auto' : 'smooth' }); }
function openParked(id) { const i = itemOf(id), v = i && homeOf(i); if (!i) return; if (v) return select(v.id); openHire({ repo: projectOf(i.repo) && !inKitchen(i.repo, config) ? i.repo : '~kitchen', item: i }); } // no thread to go back to: someone new can take it on
const unpark = (id, what) => call('lot', { id, what }).then(() => true, (e) => toast(`Failed: ${e.message}`));
// `want`: one thing it asks or offers. Without it the whole thread is parked, and they go back to their desk.
async function park(v, want) {
  if (!v?.note?.need || (!want && v.kind === 'parked')) return; const here = sel === v.id; try { const { id } = await call('park', { terminal: v.terminal, want: want && { kind: want.kind, text: want.text, options: want.options } });
    toast(want ? 'Parked. The thread itself stays where it is' : `Parked: ${place(v)}`, () => unpark(id, 'drop').then((ok) => ok && !want && here && select(v.id))); if (!want && here && sel === v.id) moveOn(v.id); } catch (e) { toast(`Not parked: ${e.message}`); }
}
function outOfLot(id) { const i = itemOf(id), v = i && homeOf(i); if (!i) return; if (v && wholeOf(v) === i) return tick(v); unpark(id, 'done').then((ok) => ok && toast(`Done: ${i.text.length > 60 ? `${i.text.slice(0, 60)}…` : i.text}`, () => unpark(id, 'back'))); }
// Which project fills the tower: all of them, a floor each, or one, a room for each workspace.
function chooser() {
  const names = floorsFirst().filter((p) => p.repo === focus || !inKitchen(p.repo, config)); if (names.length < 2) return ''; const name = (r) => (config.rooms[r]?.label ?? design(r).label);
  return `<label class="show">Show <select id="focus"><option value="">All projects, a floor each</option>${names.map((p) => `<option value="${esc(p.repo)}" ${p.repo === focus ? 'selected' : ''}>Only ${esc(name(p.repo))}</option>`).join('')}</select></label>${elsewhere ? `<button class="link" id="elsewhere">${elsewhere} ${elsewhere === 1 ? 'thread needs' : 'threads need'} you in other projects</button>` : ''}`;
}
// Another look for the whole tower. Yours and everyone's come with the settings; without any there is nothing to choose.
const lookId = () => (isDemo ? trial.look : pref('look')) ?? config.look ?? '';
const looks = () => config.packs?.length ? `<label class="show">Look <select id="look"><option value="">The original</option>${config.packs.map((p) => `<option value="${esc(p.id)}" ${p.id === lookId() ? 'selected' : ''}>${esc(p.name)}${p.by ? `, by ${esc(p.by)}` : ''}</option>`).join('')}</select></label>` : '';
function dressUp() { const p = config.packs?.find((x) => x.id === lookId()) ?? null, k = p ? JSON.stringify(p) : ''; if (k === worn) return; worn = k; tower.wear(p, token).then((on) => { if (on) { sig = ''; onState(); } }).catch((e) => { worn = null; toast(`That look did not load: ${e.message}`); }); }
// Workers on an older model than you could have. Whoever is busy keeps going, and can follow later.
function outdated() {
  const L = older(), ready = L.filter((v) => canRenew(v) && !renewing.has(v.id)), now = L.filter((v) => renewing.has(v.id)).length, busy = L.length - ready.length - now, names = (k) => [...new Set(L.map((v) => v.model[k]))].join(', '); if (!L.length) return '';
  return `<div class="older"><span>${some(L.length, 'worker')} on an older model (${esc(names('name'))}).${now ? ` Updating ${now}…` : ''}${busy ? ` ${busy} still busy.` : ''}</span>${ready.length ? `<button id="renewall" title="Starts them again on ${esc(names('newer'))}, at the same desk and with the same conversation">Update ${ready.length === 1 ? 'them' : ready.length}</button>` : ''}</div>`;
}
function home() {
  const q = line(), on = (b) => views.filter((v) => v.board === b).sort((a, b) => a.order - b.order), k = (...x) => views.filter((v) => x.includes(v.kind)).sort((a, b) => b.since - a.since), packed = all.filter((v) => v.packed), read = on('read'), busy = k('starting', 'working'), jobs = k('watching'), sorting = k('sorting'), free = k('free'), quiet = k('settled', 'asleep');
  const mine_ = here(dues), due = mine_.filter(isDue), ahead = mine_.filter((i) => !isDue(i));
  const group = (name, note, items, extra = '', first = [], then = []) => items.length + first.length + then.length ? `<div class="group"><h2>${name} (${items.length + first.length + then.length})</h2>${extra || `<span>${note}</span>`}</div>${first.map(remindRow).join('')}${items.map((v) => row(v, v === q[0])).join('')}${then.map(remindRow).join('')}` : '';
  const fold = (id, name, items, before = '') => items.length ? `<details data-fold="${id}" ${open.has(id) ? 'open' : ''}><summary>${name} (${items.length})</summary>${before}${items.map((v) => row(v)).join('')}</details>` : '';
  const [hello, how] = all.length || due.length ? [] : welcome(), html = managing ? manageView() : `<div class="head"><h1>${due.length ? q.length ? `${q.length + due.length} things need you` : some(due.length, 'reminder') + ' for you' : hello ? hello : q.length ? `${q.length} ${q.length === 1 ? 'thread needs' : 'threads need'} you` : sorting.length ? `Sorting ${sorting.length} finished ${sorting.length === 1 ? 'thread' : 'threads'}…` : 'Nothing needs you'}</h1><div class="sub">${how ? how : `${read.length} waiting for feedback, ${busy.length} working now, ${quiet.length} quiet${jobs.length ? `, ${some(jobs.length, 'background job')}` : ''}${parkedHere().length ? `, ${parkedHere().length} parked` : ''}${isDemo ? '. Demo: nothing here is real' : ''}`}</div><div class="bar"><button id="hirebtn">New worker (W)</button><button id="addbtn" title="Choose a folder, or make a new one">Add project (A)</button><button id="managebtn">Manage workers (M)</button><button id="floorsbtn" title="Names, colors, furniture and logos">${homes.size || view().rooms ? 'Rooms' : 'Floors'}</button><button id="alertsbtn" class="${level() === 'off' ? 'mute' : 'bell'}" title="What your computer tells you while you look at something else">Alerts ${level() === 'off' ? 'off' : 'on'}</button><button id="orderbtn" class="mic" title="Say or type what the tower should do: next, done, open a thread by its name">Tell the tower (\`)</button><button id="keysbtn" title="Every key and what it does (?)">Keys</button></div>${outdated()}${chooser()}${looks()}</div><div class="scroll">
    ${group('Important', 'can’t go on without you', on('now'), '', due)}${group('Upcoming', 'yours to do, but no rush', on('next'), '', [], ahead)}${group('Needs feedback', 'reports waiting for your reply', read, '<button class="link" id="readall" title="Clear new indicators. Reports remain until you reply or press Done">Mark all read</button>')}${parkedView()}
    ${group('Just finished', 'being sorted', sorting)}${group('Working now', 'nothing for you to do', busy)}
    ${fold('jobs', 'Only a background job running', jobs)}${fold('free', 'Cleared, ready for new work', free)}${fold('quiet', 'Quiet workers', quiet)}
    ${fold('packed', 'Packed away', packed, `<p class="m">Quiet for longer than your settings allow. ${packed.filter((v) => v.isOpen).length} still have something open.</p><div class="bar"><button id="packed">${showPacked ? 'Hide' : 'Show'} their floors</button></div>`)}</div>`;
  if (html === sig) return; sig = html; const p = $('#panel'), top = $('.scroll', p)?.scrollTop, focus = document.activeElement?.dataset?.id; p.innerHTML = html; if (top) $('.scroll', p).scrollTop = top;
  p.querySelectorAll('[data-id]').forEach((b) => { const cv = $('canvas', b); if (cv) face(cv, find(b.dataset.id)); b.onclick = () => select(b.dataset.id); if (b.dataset.id === focus) b.focus(); });
  p.querySelectorAll('details').forEach((d) => { d.ontoggle = () => d.open ? open.add(d.dataset.fold) : open.delete(d.dataset.fold); });
  p.querySelectorAll('[data-do]').forEach((b) => { b.onclick = () => { const v = find(b.dataset.for); if (v) ({ done: () => tick(v), park: () => park(v), move: () => moveIdea(v.id), clear: () => clear([v.id]), leave: () => leave([v.id]) })[b.dataset.do](); }; });
  p.querySelectorAll('[data-lot]').forEach((b) => { b.onclick = () => openParked(b.dataset.lot); }); p.querySelectorAll('[data-out]').forEach((b) => { b.onclick = () => outOfLot(b.dataset.out); }); p.querySelectorAll('[data-snooze]').forEach((b) => { b.onclick = () => snooze(b.dataset.snooze); });
  if (managing) return manageWire(p); $('#jotbtn').onclick = () => openHire({ repo: '~kitchen' }); $('#hirebtn').onclick = () => openHire({}); $('#addbtn').onclick = () => openAdd(); $('#managebtn').onclick = () => manage(true); if ($('#renewall')) $('#renewall').onclick = () => renew(older().map((v) => v.id)); $('#floorsbtn').onclick = () => openRoom(); $('#alertsbtn').onclick = openAlerts; $('#orderbtn').onclick = () => openOrder(); $('#keysbtn').onclick = () => $('#keys').showModal(); if ($('#focus')) $('#focus').onchange = (e) => show(e.target.value); if ($('#look')) $('#look').onchange = (e) => { if (isDemo) trial.look = e.target.value; else pref('look', e.target.value); dressUp(); }; if ($('#elsewhere')) $('#elsewhere').onclick = () => show(null); if ($('#readall')) $('#readall').onclick = () => read.forEach((v) => call('mark', { terminal: v.terminal, what: 'seen' }).catch((e) => toast(`Failed: ${e.message}`))); if ($('#packed')) $('#packed').onclick = packedToggle;
}

// ---- one thread: a large window over the tower that snaps back into the agent when you are done ----
const pref = (k, v) => { try { if (v === undefined) return localStorage.getItem(`tower.${k}`); localStorage.setItem(`tower.${k}`, v); } catch { return null; } };
const desk = $('#desk'), divider = $('#divider'), scrim = $('#scrim'), pane = { talk: $('#talk'), term: $('#term') }, afterMode = () => pref('after') ?? config.afterReply ?? 'close';
let last = null, full = pref('full') === '1', alone = 'talk', convo = null, convoKey = '', scrolled = false, termTimer = null, typeOn = false, keys = [], keysBusy = false, needSig = '', chipSig = '';
const shows = (p) => tab === 'both' || tab === p, tabKey = () => full ? 'tabfull' : 'tab', opening = (v) => opens({ full, saved: pref(tabKey()), blocked: v?.kind === 'blocked' });

function select(id) {
  const was = sel, v = find(id); if (v?.kind === 'starting') return toast(`${v.workspace} is still being set up`); if (holding && id !== was) talk(false); if (was) drafts.set(was, $('#msg').value); clearTimeout(seenTimer); typeInto(false); if (id !== was) { shown = want = null; moved = lost = false; asks = []; askKey = ''; askSig = askOf = null; listShut = false; } $('#laters').hidden = true;
  if (!v) { sel = tower.sel = null; document.body.classList.remove('deskfull'); if (was) { last = was; shrink(was); } return home(); }
  sel = tower.sel = id; if (id === was) return desk.focus({ preventScroll: true });
  tab = opening(v); convo = null; convoKey = ''; needSig = chipSig = null; scrolled = false; pinned = true; pane.term.textContent = 'Reading the terminal…'; delete pane.term.dataset.on; pane.talk.innerHTML = '';
  put($('#msg'), drafts.get(id) ?? ''); $('#after').value = afterMode(); scrim.hidden = false; scrim.classList.remove('leaving'); face($('#face'), v); layout(); refresh(); home();
  if (!was) fly(id, false); desk.focus({ preventScroll: true });
  if (v.note && !v.seen) seenTimer = setTimeout(() => call('mark', { terminal: v.terminal, what: 'seen' }).catch(() => {}), 1500);
}
// The window grows out of the agent and shrinks back into it, so you can see where the thread went.
function fly(id, out) {
  const a = tower.actors.get(id), c = $('#office').getBoundingClientRect(), d = desk.getBoundingClientRect(); if (still.matches || !desk.animate) return null;
  const x = a ? c.left + a.x * tower.s : d.left + d.width / 2, y = a ? Math.min(innerHeight, c.top + (a.y - 30) * tower.s) : d.bottom, small = { transform: `translate(${x - d.left - d.width / 2}px,${y - d.top - d.height / 2}px) scale(.04)`, opacity: .2 }, big = { transform: 'none', opacity: 1 };
  return desk.animate(out ? [big, small] : [small, big], { duration: out ? 260 : 200, easing: out ? 'ease-in' : 'ease-out' });
}
function shrink(id) { const done = () => { if (!sel) { scrim.hidden = true; scrim.classList.remove('leaving'); } }, a = fly(id, true); scrim.classList.add('leaving'); if (a) a.onfinish = a.oncancel = done; else done(); document.activeElement?.blur?.(); }
function layout() {
  const both = tab === 'both'; if (!both) alone = tab; scrim.classList.toggle('full', full); document.body.classList.toggle('deskfull', full && !!sel); desk.classList.toggle('both', both); desk.classList.toggle('stack', both && stacked(desk.clientWidth)); $('#full').textContent = full ? 'Smaller (F)' : 'Full screen (F)';
  pane.talk.hidden = !shows('talk'); $('#termbox').hidden = !shows('term'); divider.hidden = !both; desk.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tab === tab)); if (!shows('term')) typeInto(false); share(); watchTerm();
}
const setFull = (on) => { full = on; pref('full', on ? '1' : '0'); tab = opening(find(sel)); layout(); place2(); }, setTab = (t) => { tab = t; pref(tabKey(), t); layout(); place2(); };
// The divider between them. Side by side and above each other each keep their own split, and a hidden side comes back at the size it had.
const stack = () => desk.classList.contains('stack'), splitKey = () => stack() ? 'splitstack' : 'split', space = () => stack() ? $('#views').clientHeight : $('#views').clientWidth;
function share(hide, part = keep(pref(splitKey()), space(), stack())) {
  const views = $('#views'), p = hide === 'talk' ? 0 : hide === 'term' ? 1 : part; views.style.setProperty('--talk', `${p}fr`); views.style.setProperty('--term', `${1 - p}fr`); pane.talk.style.visibility = hide === 'talk' ? 'hidden' : ''; $('#termbox').style.visibility = hide === 'term' ? 'hidden' : '';
  divider.setAttribute('aria-orientation', stack() ? 'horizontal' : 'vertical'); divider.setAttribute('aria-valuenow', Math.round(p * 100)); fit(); place2();
}
const resplit = (part) => { pref(splitKey(), part); share(); };
let held = null; // while you drag: where it would land
divider.addEventListener('mousedown', (e) => e.preventDefault()); // the keys stay where they were, also when you are typing in the terminal
divider.addEventListener('pointerdown', (e) => { if (e.button) return; divider.setPointerCapture(e.pointerId); divider.classList.add('held'); held = {}; });
divider.addEventListener('pointermove', (e) => { if (!held) return; const r = $('#views').getBoundingClientRect(); held = drag(stack() ? e.clientY - r.top : e.clientX - r.left, space(), stack()); share(held.hide, held.part); });
divider.addEventListener('pointerup', () => { const h = held; held = null; if (!h?.part || !sel) return; /* Esc closed the thread halfway */ if (h.hide) { share(); setTab(h.hide === 'talk' ? 'term' : 'talk'); } else resplit(h.part); });
divider.addEventListener('lostpointercapture', () => { divider.classList.remove('held'); if (held) { held = null; share(); } });
divider.addEventListener('dblclick', () => resplit(usual(stack())));
divider.addEventListener('keydown', (e) => { const by = { ArrowLeft: -.05, ArrowUp: -.05, ArrowRight: .05, ArrowDown: .05 }[e.key]; if (!by) return; e.preventDefault(); resplit(keep(keep(pref(splitKey()), space(), stack()) + by, space(), stack())); });

function refresh() {
  const v = find(sel); if (!v) return; const n = v.note, q = line(), i = q.findIndex((x) => x.id === sel), idle = !['working', 'starting', 'free'].includes(v.kind);
  $('#h').textContent = tower.roomOf(v.repo).label; $('#about').textContent = recap(v);
  $('#s').textContent = `${v.workspace}${v.title && v.title !== recap(v) && v.title !== v.workspace ? ` / ${v.title}` : ''}. ${idle && v.message ? `${['blocked', 'failed'].includes(v.kind) ? 'Stopped' : 'Finished'} ${span(Date.now() - (v.back ? raw.find((a) => a.id === v.id).since : v.since))} ago.${v.monitoring ? ' A background job is still running.' : ''}${readState(v) ? ` ${readState(v)}.` : ''}` : v.kind === 'free' ? `${LABEL.free}.` : v.kind === 'working' ? `${step(v.tool, v.toolInput)}, ${span(v.age)} so far.` : `${LABEL[v.kind]}.`}${v.model ? ` ${v.model.name}.` : ''}${v.pr ? ` PR ${v.pr.number} ${v.pr.state}, checks: ${v.pr.checks ?? 'none'}.` : ''}${i >= 0 ? ` ${i + 1} of ${q.length} in line.` : ''}`;
  $('#done').hidden = !v.isOpen; $('#later').hidden = $('#unread').hidden = !idle || !n?.need; $('#park').hidden = $('#later').hidden || v.kind === 'parked'; $('#clear').hidden = !canShowClear(v); $('#clear').disabled = clearing.has(v.id) || v.monitoring; $('#clear').textContent = clearing.has(v.id) ? 'Clearing…' : 'Clear'; $('#clear').title = v.monitoring ? 'Wait for the background job to finish before clearing' : 'End this conversation and start fresh. They stay at their desk'; $('#older').hidden = !v.model?.newer || isChat(v); if (v.model?.newer) { $('#older span').textContent = `Runs on ${v.model.name}. ${renewing.has(v.id) ? 'Starting again with the same conversation' : canRenew(v) ? `${v.model.newer} is out` : `${v.model.newer} is out. You can update when they are done`}`; $('#renew').disabled = renewing.has(v.id) || !canRenew(v); $('#renew').textContent = renewing.has(v.id) ? 'Updating…' : `Update to ${v.model.newer}`; $('#renew').title = renewWhy(v); } $('#leave').hidden = !canLeave(v); $('#move').hidden = !canMove(v); $('#move').disabled = stuck(v);
  const W = wantsOf(v), must = W.filter((w) => w.kind !== 'offer'), need = n?.need && idle ? `<div class="need k-${v.kind} ${W.length ? 'list' : ''}"><b>${esc(['decide', 'act'].includes(v.kind) && must.length ? tally(must) : v.kind === 'later' ? `Set aside. Comes back ${say(n.laterUntil)}` : LABEL[v.kind])}</b>${v.kind === 'blocked' || (must.length && ['decide', 'act'].includes(v.kind)) ? '' : `<span>${linked((['later', 'back'].includes(v.kind) && n.laterFor) || (n.headline ?? ''))}</span>`}${W.length ? `<button class="link" id="listbtn" aria-expanded="${!listShut}">${listShut ? 'Show the list' : 'Hide the list'}</button>` : ''}${sorter(v)}${W.length && !listShut ? `<ol class="wants">${W.map((w, k) => `<li class="w-${w.kind}"><i>${k + 1}</i><div><button class="what" data-want="${k}" title="Show it in the message">${esc(w.text)}</button>${addresses(w.text).map((a) => link(a.href, `Open ${esc(new URL(a.href).host)}`)).join('')}${w.kind === 'answer' ? '' : `<span class="m">${w.kind === 'do' ? 'You do this' : 'Optional'}</span>`}${w.options.length ? `<span class="opts">${w.options.map((o, j) => `<button data-of="${k}" data-opt="${j}" aria-pressed="false">${esc(o)}</button>`).join('')}</span>` : ''}<button class="link" data-park="${k}" title="${parkedWant(v, w) ? 'Take it out of the parking lot' : 'Keep only this one in the parking lot, to act on later'}">${parkedWant(v, w) ? 'Parked. Take out' : 'Park'}</button></div></li>`).join('')}</ol>` : ''}${comes(v) ? `<div class="comes"><span>It says “${esc(n.when.quote)}”.</span><button id="comeback" title="${esc(n.when.why)}">Come back ${esc(say(n.when.until))}</button></div>` : ''}</div>` : '';
  const bells = v.dues.length ? `<div class="need k-back list"><b>${v.dues.some(isDue) ? 'You asked to be reminded' : 'Reminders'}</b><ol class="wants">${v.dues.map((i) => `<li class="w-remind">${CLOCK}<div><span class="what">${linked(i.text)}</span><span class="m">${esc(say(i.until))}</span><button class="link" data-out="${esc(i.id)}">Done</button><button class="link" data-snooze="${esc(i.id)}">Tomorrow</button></div></li>`).join('')}</ol></div>` : '';
  const old = v.lot.filter((i) => i !== wholeOf(v) && !W.some((w) => parkedWant(v, w) === i)), kept = old.length ? `<div class="need k-parked list"><b>In the parking lot, from this thread</b><ol class="wants">${old.map((i) => `<li class="w-park"><i>P</i><div><span class="what">${linked(i.text)}</span>${i.options.length ? `<span class="opts">${i.options.map((o, j) => `<button data-from="${esc(i.id)}" data-pick="${j}" aria-pressed="false">${esc(o)}</button>`).join('')}</span>` : ''}<button class="link" data-out="${esc(i.id)}">Done</button></div></li>`).join('')}</ol></div>` : '';
  const boxes = bells + need + kept; if (boxes !== needSig) { needSig = boxes; $('#need').innerHTML = boxes; if ($('#comeback')) $('#comeback').onclick = () => { const w = find(sel)?.note?.when; if (w) finish('later', { until: w.until, why: w.why }); }; $('#need').querySelectorAll('[data-snooze]').forEach((b) => { b.onclick = () => snooze(b.dataset.snooze); }); $('#need').querySelectorAll('[data-need]').forEach((b) => { b.onclick = () => act('mark', { what: 'sort', need: b.dataset.need }).then((ok) => ok && toast('Moved. Saved as a correction.')); });
    if ($('#listbtn')) $('#listbtn').onclick = () => { listShut = !listShut; refresh(); };
    $('#need').querySelectorAll('[data-want]').forEach((b) => { b.onclick = () => showWant(+b.dataset.want); }); $('#need').querySelectorAll('[data-opt]').forEach((b) => { b.onclick = () => { const L = wantsOf(find(sel)), w = L[b.dataset.of], m = $('#msg'); if (!w) return; m.value = pick(m.value, w, w.options[b.dataset.opt], many(L)); pressed(); m.focus(); }; });
    $('#need').querySelectorAll('[data-park]').forEach((b) => { b.onclick = () => { const v = find(sel), w = wantsOf(v)[b.dataset.park], i = w && parkedWant(v, w); if (i) unpark(i.id, 'drop'); else if (w) park(v, w); }; }); $('#need').querySelectorAll('[data-out]').forEach((b) => { b.onclick = () => outOfLot(b.dataset.out); });
    $('#need').querySelectorAll('[data-from]').forEach((b) => { b.onclick = () => { const i = lot.find((x) => x.id === b.dataset.from), m = $('#msg'); if (!i) return; m.value = pick(m.value, i, i.options[b.dataset.pick], true); pressed(); m.focus(); }; }); pressed(); place2(); }
  const chips = v.kind === 'blocked' ? ['1', '2', '3', '4', 'up', 'down', 'enter', 'esc'] : [...new Set([...(idle && !W.some((w) => w.options.length) ? n?.replies ?? [] : []), ...(config.quickReplies ?? [])])].slice(0, 6), cs = v.kind + JSON.stringify(chips);
  if (cs !== chipSig) { chipSig = cs; $('#chips').innerHTML = (v.kind === 'blocked' ? '<span class="m">Press a key in the terminal:</span>' : '') + chips.map((c) => `<button${v.kind === 'blocked' ? '' : ' title="Sends it. If you have written something, it is added to that instead"'}>${esc(c)}</button>`).join(''); $('#chips').querySelectorAll('button').forEach((b, k) => { b.onclick = (e) => { if (e.detail > 1 && !['up', 'down'].includes(chips[k])) return; if (v.kind === 'blocked') act('key', { key: chips[k] }).then(screen); else suggested(chips[k]); }; }); }
  if (v.prompt !== askOf) { askOf = v.prompt; asks = v.prompt ? [glimpse(v.prompt)] : []; renderAsked(); } const ak = `${v.state}|${v.kind === 'free'}|${v.prompt}`; if (ak !== askKey) { askKey = ak; loadAsked(); }
  const ck = `${v.state}|${v.monitoring}|${v.tool}|${v.message}|${v.failed ? v.since : ''}`; if (ck !== convoKey) { convoKey = ck; renderTalk(); loadTalk(); } else renderTalk(); // the questions and key points come a little after the message
}
// What the latest message wants from you: questions, things to do and offers, each with answers to pick. If they could not be
// picked out, the question at its end has to do.
const wantsOf = (v) => { const n = v?.note; if (!n?.need || live(v) || n.doneAt || n.repliedAt || ['blocked', 'failed'].includes(v.kind) || (n.by === 'you' && n.need === 'none')) return []; return n.wants ?? (n.need === 'decide' && v.question ? [{ kind: 'answer', text: v.question, options: [], quote: v.question }] : []); };
// A time its message names, at which there will be something for you: "the import runs tonight at 9".
const comes = (v) => { const n = v?.note; return !!n?.when && n.when.until > Date.now() && !live(v) && !n.doneAt && !(n.laterUntil > Date.now()); };
const parkedWant = (v, w) => v.lot.find((i) => i.kind === w.kind && i.text === w.text);
let listShut = false; const some = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`, tally = (W) => { const q = W.filter((w) => w.kind === 'answer').length, d = W.length - q; return `${[q && some(q, 'question'), d && some(d, 'thing')].filter(Boolean).join(' and ')} ${d ? 'for you to do' : 'for you'}`.replace(/^(\d+ questions?) and (.*)$/, '$1 for you, and $2'); };
const many = (W) => W.filter((w) => w.options.length).length > 1, pressed = () => { const W = wantsOf(find(sel)); $('#need').querySelectorAll('[data-opt]').forEach((b) => { const w = W[b.dataset.of]; if (w) b.setAttribute('aria-pressed', picked($('#msg').value, w, w.options[b.dataset.opt], many(W))); }); $('#need').querySelectorAll('[data-from]').forEach((b) => { const i = lot.find((x) => x.id === b.dataset.from); if (i) b.setAttribute('aria-pressed', picked($('#msg').value, i, i.options[b.dataset.pick], true)); }); };
function showWant(k) { if (!shows('talk')) setTab('talk'); scrolled = true; const m = pane.talk.querySelector(`mark[data-want="${k}"]`); if (!m) return toast('It is spread over the message, so there is no one place to show'); const r = m.getBoundingClientRect(), t = pane.talk.getBoundingClientRect(); pane.talk.scrollTo({ top: pane.talk.scrollTop + r.top - t.top - t.height / 3, behavior: still.matches ? 'auto' : 'smooth' }); pane.talk.querySelectorAll('mark.at').forEach((x) => x.classList.remove('at')); pane.talk.querySelectorAll(`mark[data-want="${k}"]`).forEach((x) => x.classList.add('at')); }
// Each numbered place starts a line of its own, so 1, 2 and 3 stand below each other. The break goes in front of any bold or code around it.
function ownLine(m) { for (let n = m; ; n = n.parentElement) { for (let p = n.previousSibling; p; p = p.previousSibling) { if (p.nodeName === 'BR') return; if (p.textContent.trim()) return n.before(document.createElement('br')); } if (n.parentElement.matches('p,li,h3,h4,th,td,div')) return; } }
// Marks each question in the message itself, with the same number as in the list.
function markWants(el, W) {
  W.forEach((w, k) => { if (!w.quote) return; const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => n.parentElement.closest('mark,pre') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT }), T = []; while (walk.nextNode()) T.push(walk.currentNode);
    locate(T.map((n) => n.data), w.quote).forEach((p, j) => { const r = document.createRange(), m = document.createElement('mark'); r.setStart(T[p.i], p.from); r.setEnd(T[p.i], p.to); m.className = `w-${w.kind}`; m.dataset.want = k; if (!j) m.dataset.n = k + 1; r.surroundContents(m); if (!j) ownLine(m); }); });
}
const sorter = (v) => ['blocked', 'failed'].includes(v.kind) ? '' : `<span class="sort">Wrong? It is: ${[['decide', 'a decision'], ['act', 'a task for me'], ['review', 'just to read'], ['none', 'nothing']].filter(([k]) => k !== v.note.need).map(([k, t]) => `<button class="link" data-need="${k}">${t}</button>`).join(' ')}</span>`;
const fill = (t) => { const b = hiring ? $('#task') : $('#msg'); b.value = b.value.trim() ? `${b.value.trimEnd()} ${t}` : t; b.focus(); remindBar(b); };
// A suggested reply is sent as you press it. If you have written something, or are talking, it joins your words and you send them.
// The second press of a double click does nothing (see the chips above): by then the window may show someone else.
function suggested(t) { if ($('#send').disabled) return; const mine = hiring || writing || $('#msg').value.trim(); fill(t); if (!mine) send(); }

// Your last message, always in view above the conversation and the terminal, so you know what the answer is about. A short one
// ("yes") also shows what it was an answer to. Opened up, it shows the whole message and what you said before it.
let asks = [], askOf = null, askKey = '', askSig = null, askOpen = pref('asked') === '1';
async function loadAsked() { const id = sel, v = find(id), key = askKey; if (!v?.terminal) return; if (v.kind === 'free') { asks = []; return renderAsked(); } try { const r = await call('asked', { terminal: v.terminal }); if (id === sel && key === askKey && r.asks?.length) { asks = r.asks; renderAsked(); } } catch { /* what Orca knows is already there */ } }
function renderAsked() {
  const v = find(sel), el = $('#asked'), a = asks.at(-1), text = a ? ownLines(words(a.text, a.pics)) : '', list = listed(text), html = !a || !v || v.kind === 'free' ? '' : `<div class="bar"><b>Your last message</b><span class="m">${a.at ? `${span(Date.now() - a.at)} ago` : ''}</span><button class="link" id="askmore" aria-expanded="${askOpen}">${askOpen ? 'Show less (Q)' : 'Show all (Q)'}</button></div><div class="q ${list ? 'items' : ''}">${linked(list && !askOpen ? text.replace(/\n\s*\n/g, '\n') : text)}</div>${thumbs(a.pics)}${a.to && (askOpen || a.text.length <= 60) ? `<p class="re">In reply to: ${linked(ownLines(a.to))}</p>` : ''}${asks.length > 1 ? `<div class="old"><b class="m">Before that</b>${asks.slice(0, -1).reverse().map((o) => `<div class="q">${linked(o.text.length > 500 ? `${o.text.slice(0, 500)}…` : ownLines(words(o.text, o.pics)))} <span class="m">${o.at ? `${span(Date.now() - o.at)} ago` : ''}</span></div>${thumbs(o.pics)}`).join('')}</div>` : ''}`;
  el.classList.toggle('shut', !askOpen); if (html === askSig && el.firstChild) return; askSig = html; el.hidden = !html; el.innerHTML = html; if (!html) return; paintPics(el); const more = $('#askmore'); more.onclick = () => showAsked(!askOpen);
  more.hidden = !askOpen && asks.length < 2 && ![...el.querySelectorAll('.q,.re')].some((x) => x.scrollHeight > x.clientHeight + 1); fit(); place2(); // nothing more to show: no button
}
function showAsked(on) { if ($('#asked').hidden || $('#askmore').hidden) return; askOpen = on; pref('asked', on ? '1' : '0'); renderAsked(); if (on) $('#asked').scrollTop = 0; }

// Conversation: what you asked, what it did (counted, not listed) and what it said.
async function loadTalk() { const id = sel, v = find(id); if (!v) return; try { const r = await call('talk', { terminal: v.terminal }); if (id !== sel) return; convo = r; } catch (e) { if (id !== sel) return; convo ??= { entries: [], error: e.message }; } renderTalk(); }
function blocks(v) {
  const out = []; let used = new Map(), results = new Map(); const add = (m, k) => m.set(k, (m.get(k) ?? 0) + 1);
  const flush = () => { const m = used.size ? used : results; if (m.size) { const n = [...m.values()].reduce((a, b) => a + b, 0); out.push({ k: 'steps', html: `${n} ${n === 1 ? 'step' : 'steps'}: ${[...m].map(([t, c]) => `${esc(t.replace(/^mcp__/, ''))}${c > 1 ? ` ×${c}` : ''}`).join(', ')}` }); } used = new Map(); results = new Map(); };
  for (const e of convo?.entries ?? []) { let t = (e.text ?? '').trim();
    if (e.kind === 'tool') { add(results, e.name ?? 'tool'); continue; }
    if (e.role === 'assistant') { if (t) { flush(); out.push({ k: 'agent', text: t, short: e.shortened }); } for (const x of e.tools ?? []) add(used, x.name ?? 'tool'); continue; }
    if (e.role === 'user') { const c = t.match(/<command-name>([^<]+)<\/command-name>(?:[\s\S]*?<command-args>([^<]*)<)?/); if (c) t = `${c[1]} ${c[2] ?? ''}`.trim(); else if (/^\[Image: source/.test(t)) { let mine = out.at(-1); if (mine?.k !== 'you') { flush(); out.push(mine = { k: 'you', text: '', pics: [] }); } mine.pics = [...new Set([...mine.pics, ...sources(t)])]; continue; } else if (/^<(task-notification|system-reminder|local-command)/.test(t)) continue; if (t) { flush(); out.push({ k: 'you', ...withPics(t) }); } continue; }
    if (t) { flush(); out.push({ k: 'steps', html: esc(t.slice(0, 200)) }); } }
  flush(); const end = out.findLast((b) => b.k === 'agent');
  if (!live(v) && v.message) { if (end && (end.short || end.text.slice(0, 60) === v.message.trim().slice(0, 60))) end.text = v.message; else if (!convo || !end) { if (v.prompt && !out.some((b) => b.k === 'you')) out.push({ k: 'you', ...glimpse(v.prompt) }); out.push({ k: 'agent', text: v.message }); } }
  return out;
}
function renderTalk() {
  const v = find(sel); if (!v) return; const el = pane.talk, W = wantsOf(v), P = live(v) ? [] : v.note?.points ?? [], B = v.kind === 'free' ? [] : blocks(v), end = B.findLastIndex((b) => b.k === 'agent'), stick = el.scrollTop + el.clientHeight > el.scrollHeight - 40;
  const html = `<div class="talk">${convo?.limited && v.kind !== 'free' ? '<p class="steps">Earlier messages are in Orca.</p>' : ''}${B.map((b, i) => b.k === 'steps' ? `<p class="steps">${b.html}</p>` : b.k === 'you' ? `<div class="you"><b>You</b>${b.text.length > 900 ? `<details><summary>${esc(b.text.slice(0, 160))}…</summary>${linked(ownLines(words(b.text, b.pics)))}</details>` : linked(ownLines(words(b.text, b.pics)))}${thumbs(b.pics)}</div>` : `<div class="md ${i === end ? 'end' : ''}">${md(b.text)}</div>`).join('')}${live(v) ? `<p class="steps now">${esc(step(v.tool, v.toolInput))}…</p>` : v.monitoring ? '<p class="steps">It has stopped here. Only a background job is still running.</p>' : ''}${v.failed ? `<p class="steps">It could not answer. ${linked(v.failed.message)}</p>` : ''}${!B.length && !live(v) && !v.failed ? `<p class="steps">${v.kind === 'free' ? 'This session is clear. Send a message to give it work.' : convo ? 'No messages yet.' : 'Loading the conversation…'}</p>` : ''}${convo?.error && v.kind !== 'free' ? `<p class="steps">Could not load earlier messages: ${esc(convo.error)}</p>` : ''}${end >= 0 && P.length ? `<div class="short"><b>In short</b><ul>${P.map((p) => `<li>${inline(p)}</li>`).join('')}</ul></div>` : ''}</div>`; // last, so it is right above what you can answer
  const key = html + JSON.stringify(W.map((w) => w.quote)); if (el._html === key && el.firstChild) return; el._html = key; const top = el.scrollTop; el.innerHTML = html; if ($('.end', el)) markWants($('.end', el), W); paintPics(el); if (scrolled) el.scrollTop = stick ? el.scrollHeight : top; else place2();
}
// Until you scroll yourself: start at "In short", at the end, with the whole answer above it. An answer without one starts at its top.
// The key points come a little after the answer, so for the first minute it stays at the end, where they will be.
function place2() {
  const el = pane.talk, v = find(sel), end = $('.end', el), short = $('.short', el), soon = !v?.note?.wants && Date.now() - v?.since < 6e4 && config.askClaude !== false; if (el.hidden || scrolled || !v) return;
  if (short) el.scrollTop = Math.min(el.scrollHeight - el.clientHeight, short.offsetTop - el.offsetTop - 14); else if (live(v) || !end || soon) el.scrollTop = el.scrollHeight; else { const y = end.previousElementSibling?.classList.contains('steps') ? end.previousElementSibling : end; el.scrollTop = y.offsetTop - el.offsetTop - 14; }
}
new ResizeObserver(() => place2()).observe(pane.talk); // the list below it can grow or shrink
for (const ev of ['wheel', 'pointerdown', 'keydown']) pane.talk.addEventListener(ev, () => { scrolled = true; }, { passive: true });

// Terminal: the real screen, with the type sized so the whole width fits.
const glyph = (() => { const g = document.createElement('canvas').getContext('2d'); g.font = '100px "Cascadia Mono",Consolas,Menlo,"DejaVu Sans Mono",monospace'; return g.measureText('M'.repeat(50)).width / 5000; })();
let cols = 100, rows = 40, pinned = true; // pinned: stay on the last line until you scroll up
pane.term.addEventListener('scroll', () => { const b = pane.term; if (b.clientHeight) pinned = b.scrollTop + b.clientHeight > b.scrollHeight - 40; });
function fit() { const b = pane.term; if ($('#termbox').hidden || !b.clientWidth) return; const w = (b.clientWidth - 26) / cols / glyph, h = (b.clientHeight - 22) / rows / 1.28; b.style.fontSize = `${Math.floor(Math.max(11, Math.min(17, w, Math.max(13, h))) * 4) / 4}px`; if (pinned) b.scrollTop = b.scrollHeight; }
const paint = (l) => { const c = /^\s*[─━═╌]{6,}/.test(l) ? 'r' : /^\s*⎿/.test(l) ? 'd' : /^\s*[❯>]\s?\S/.test(l) ? 'u' : /^\s*[●⏺]\s/.test(l) ? 'a' : /^\s*\d+\s+\+/.test(l) ? 'p' : /^\s*\d+\s+-\s/.test(l) ? 'x' : ''; return c ? `<span class="${c}">${esc(l)}</span>` : esc(l); };
async function screen() {
  const id = sel, v = find(id), t0 = Date.now(); if (!v) return; let L, draft; try { const r = await call('screen', { terminal: v.terminal }); draft = r.draft; L = r.lines.map((l) => l.trimEnd()); } catch (e) { L = [`Could not read this terminal: ${e.message}`]; }
  while (L.length && !L.at(-1)) L.pop(); const pic = (l) => l?.includes('\u{10EEEE}'); L = L.flatMap((l, i) => pic(l) ? pic(L[i - 1]) ? [] : ['  (picture, visible in Orca)'] : [l]); // inline images arrive as placeholder characters
  if (id !== sel) return; shown = { L, draft, claude: v.type === 'claude' }; if (!keys.length && !keysBusy && t0 > typedAt) { want = null; lost = false; if (!draft) moved = false; } drawTerm();
}
// What you type takes a moment to come back from the terminal, so it is shown at once (`want`) until a later read confirms it.
let shown = null, want = null, typedAt = 0, moved = false, lost = false; // moved: the cursor is not at the end; lost: a key like Tab or Up changed the text
function drawTerm() {
  const el = pane.term; if (!shown || (getSelection().toString() && el.contains(getSelection().anchorNode))) return; // leave it still while you copy
  const { L, draft, claude } = shown, text = want ?? draft; let at = L.length - 1; while (at > 0 && !(/^\s*[❯>›!]/.test(L[at]) && /^\s*[─━╌]{6,}/.test(L[at - 1]))) at--; if (at <= 0) at = -1;
  const unsent = (l) => `<span class="u">${esc(`${l.match(/^\s*[❯>›!]/)?.[0] ?? '❯'} ${text.split('\n').join('\n  ')}`)}</span>`, out = L.map((l, i) => i !== at || !claude ? paint(l) : text ? unsent(l) : want === '' ? esc(l.match(/^\s*\S/)[0]) : `<span class="d">${esc(l)}</span>`); // with nothing typed, that row is only Claude's suggestion
  if (draft && at < 0) out.push(unsent(''));
  const html = out.join('\n') || 'The terminal is empty.'; if (el._html === html && el.dataset.on) return; el._html = html; el.innerHTML = html; el.dataset.on = 1; cols = Math.max(80, ...L.map((l) => l.length)); rows = Math.max(20, L.length); fit();
}
function watchTerm() { clearTimeout(termTimer); const go = async () => { if (!sel || !shows('term')) return; if (!document.hidden) await screen(); clearTimeout(termTimer); termTimer = setTimeout(go, typeOn ? 100 : 400); }; if (sel && shows('term')) go(); }
new ResizeObserver(fit).observe($('#termbox'));
// Typing straight into the terminal. Keys are sent in order; letters typed together travel together.
const KEYS = { Enter: '\r', Escape: '\x1b', Backspace: '\x7f', Tab: '\t', ArrowUp: '\x1b[A', ArrowDown: '\x1b[B', ArrowRight: '\x1b[C', ArrowLeft: '\x1b[D', Home: '\x1b[H', End: '\x1b[F', Delete: '\x1b[3~', PageUp: '\x1b[5~', PageDown: '\x1b[6~' };
function typeInto(on) { typeOn = on; $('#termbox').classList.toggle('typing', on); $('#type').textContent = on ? 'Stop typing' : 'Type in terminal'; $('#type').setAttribute('aria-pressed', on); $('#typehint').textContent = on ? 'Your keys go to this terminal. Esc snaps back.' : 'Click the terminal to type in it.'; if (on) pane.term.focus({ preventScroll: true }); }
function termKey(e) {
  if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyV') { e.preventDefault(); return press(PASTE); } // the agent takes the picture from this computer's clipboard itself
  if (e.ctrlKey || e.metaKey || e.altKey) return; const s = e.key === 'Tab' && e.shiftKey ? '\x1b[Z' : e.key === 'Enter' && e.shiftKey ? '\x1b\r' : KEYS[e.key] ?? (e.key.length === 1 ? e.key : null); if (!s) return; e.preventDefault(); press(s, KEYS[e.key] ? null : s, e.key);
}
// `adds` is the text a key adds to the line, if it adds any. Keys belong to the terminal they were typed in, even if you move on before they are sent.
function press(s, adds, key) {
  const t = find(sel)?.terminal, k = keys.at(-1); if (!t) return; if (adds === s && k?.plain && k.t === t) k.s += s; else keys.push({ t, s, plain: adds === s });
  if (/^(ArrowLeft|ArrowRight|Home|Delete)$/.test(key)) moved = true; else if (adds == null && key !== 'Backspace' && key !== 'Enter') lost = true; if (s === '\r') { want = ''; moved = lost = false; }
  else if (moved || lost || !shown?.claude) want = null; else if (adds != null) want = (want ?? shown.draft ?? '') + adds; else if (key === 'Backspace') want = [...(want ?? shown.draft ?? '')].slice(0, -1).join(''); else if (s === '\x1b\r') want = `${want ?? shown.draft ?? ''}\n`;
  if (shown) drawTerm(); if (pinned) pane.term.scrollTop = pane.term.scrollHeight; sendKeys();
}
async function sendKeys() { if (keysBusy) return; keysBusy = true; while (keys.length) { const { t, s } = keys.shift(); try { await call('type', { terminal: t, text: s }); } catch (e) { keys = []; want = null; toast(`Failed: ${e.message}`); } typedAt = Date.now(); } keysBusy = false; }
$('#sendesc').onclick = () => { press('\x1b', null, 'Escape'); pane.term.focus({ preventScroll: true }); }; // Esc itself always closes the window, so the agent's Esc has its own button
pane.term.addEventListener('click', () => { if (!typeOn && getSelection().isCollapsed) typeInto(true); });

// ---- pictures: paste one, or press Alt+V, and it goes to the agent as a file. The box shows a short name; the path goes in when you send. ----
const pics = new Map(), PIC = /\[picture ([0-9a-f]{6})\]/g, withPaths = (t) => t.replace(PIC, (m, k) => pics.get(k)?.path ?? m);
function strip(box) { const el = $(box.id === 'task' ? '#taskpics' : '#pics'), ks = [...box.value.matchAll(PIC)].map((m) => m[1]).filter((k) => pics.has(k)); el.hidden = !ks.length; el.innerHTML = ks.map((k) => `<span><button type="button" class="shot" data-large="${k}" title="See it large"><img src="${pics.get(k).url}" alt="Picture ${k}"></button><button type="button" data-pic="${k}">Remove</button></span>`).join('');
  el.querySelectorAll('[data-large]').forEach((b) => { b.onclick = () => enlarge(pics.get(b.dataset.large).url); });
  el.querySelectorAll('[data-pic]').forEach((b) => { b.onclick = () => { box.value = box.value.replace(`[picture ${b.dataset.pic}]`, '').replace(/ {2,}/g, ' ').trim(); strip(box); box.focus(); }; }); }
const put = (box, text) => { box.value = text; strip(box); remindBar(box); };
// "Remind me Monday to check the draft", typed or said in a reply or a new worker's task: that is for the tower, not for an agent.
const asIs = {}; // words you chose to send as they are
const asReminder = (box) => { const t = box.value; return t === asIs[box.id] || t.includes('[picture ') || (box.id === 'task' && hiring?.move) ? null : reminder(t); };
function remindBar(box) {
  const r = asReminder(box), bar = $(`#${box.id}remind`), reply = box.id === 'msg', was = bar.hidden; bar.hidden = !r; (reply ? $('#send') : $('#hire .go')).textContent = r ? 'Remind me' : reply ? 'Send' : hiring?.move ? 'Move the idea' : 'Start work'; if (reply && was !== bar.hidden) { fit(); place2(); } if (!r) return;
  bar.innerHTML = `<span>A reminder for <b>${esc(say(r.at))}</b>${r.text ? `: ${esc(r.text)}` : ''}. ${reply ? 'The agent gets nothing.' : 'Nobody starts.'}</span><button type="button" class="link">${reply ? 'It is for the agent' : 'It is for a worker'}</button>`; $('button', bar).onclick = () => { asIs[box.id] = box.value; remindBar(box); box.focus(); };
}
for (const box of [$('#msg'), $('#task')]) box.addEventListener('input', () => strip(box)); $('#msg').addEventListener('input', () => pressed()); for (const box of [$('#msg'), $('#task')]) box.addEventListener('input', () => remindBar(box));
// Pictures you sent stay in view as thumbnails. Press one to see it large, or to open it in a tab of its own.
const shots = new Map(), thumbs = (list) => list?.length ? `<div class="shots">${list.map((p) => `<button type="button" class="shot" data-shot="${esc(p)}" title="See it large"><img alt="Picture you sent"></button>`).join('')}</div>` : '';
const fetchShot = async (p) => { const mine = [...pics.values()].find((x) => x.path === p); if (mine) return mine.url; if (isDemo) return null; const r = await fetch(`/api/picture?path=${encodeURIComponent(p)}`, { headers: { 'X-Office-Token': token } }); return r.ok ? URL.createObjectURL(await r.blob()) : r.status === 404 ? null : Promise.reject(new Error(r.status)); };
function paintPics(root) { root.querySelectorAll('[data-shot]').forEach(async (b) => { const p = b.dataset.shot; if (!shots.has(p)) shots.set(p, fetchShot(p).catch(() => { shots.delete(p); return null; })); const url = await shots.get(p); if (url) { b.firstChild.src = url; b.onclick = () => enlarge(url); } else b.replaceWith(Object.assign(document.createElement('span'), { className: 'm', textContent: '(picture, no longer on this computer)' })); }); }
function enlarge(url) { const d = $('#shot'); $('img', d).src = $('#shottab').href = url; d.showModal(); }
$('#keys').onclick = (e) => { if (e.target === $('#keys') || e.target.closest('button')) $('#keys').close(); }; $('#keys [data-alt]').textContent = $('meta[name=office-system]').content === 'darwin' ? 'Option' : 'Alt';
$('#shot').onclick = (e) => { if (!e.target.closest('a')) $('#shot').close(); }; $('#shot').onclose = () => { if (sel && !hiring) desk.focus({ preventScroll: true }); };
const upload = async (blob) => { if (isDemo) { const name = [...crypto.getRandomValues(new Uint8Array(3))].map((n) => n.toString(16).padStart(2, '0')).join(''); return { name, path: `demo-${name}.png` }; } const r = await fetch('/api/picture', { method: 'POST', headers: { 'X-Office-Token': token }, body: blob }), j = await r.json(); if (!r.ok) throw new Error(j.error); return j; };
async function addPicture(blob, id = talkingTo()) {
  try { const p = await upload(blob), t = `[picture ${p.name}]`; pics.set(p.name, { path: p.path, url: URL.createObjectURL(blob) }); if (id !== talkingTo()) { if (id !== 'hire') drafts.set(id, `${drafts.get(id) ?? ''} ${t}`.trim()); return; }
    const box = hiring ? $('#task') : $('#msg'), { selectionStart: a, selectionEnd: b, value: v } = box; box.setRangeText(`${a && !/\s/.test(v[a - 1]) ? ' ' : ''}${t}${/\s/.test(v[b] ?? '') ? '' : ' '}`, a, b, 'end'); box.focus(); box.dispatchEvent(new Event('input'));
  } catch (e) { toast(`Picture not added: ${e.message}`); }
}
async function clipPicture() { const id = talkingTo(); try { for (const it of await navigator.clipboard.read()) { const t = it.types.find((x) => x.startsWith('image/')); if (t) return addPicture(await it.getType(t), id); } toast('There is no picture on the clipboard'); } catch (e) { toast(e.name === 'NotAllowedError' ? 'The browser blocked the clipboard. Allow it for this page, or press Ctrl+V instead.' : `Could not read the clipboard: ${e.message}`); } }
addEventListener('paste', (e) => {
  if (!sel && !hiring) return; const text = e.clipboardData.getData('text/plain'), img = !text && [...e.clipboardData.files].find((f) => f.type.startsWith('image/')); // copied cells and documents bring a picture of themselves along: the text is what you meant
  if (typeOn) { e.preventDefault(); const t = text.replace(/\r\n?/g, '\n').replace(/[\x00-\x08\x0b-\x1f\x7f]/g, ''); if (img) press(PASTE); else if (t.length > 19000) toast('That is too long to paste here. Put it in a file and give its path.'); else if (t) press(`\x1b[200~${t}\x1b[201~`, t); return; }
  if (img) { e.preventDefault(); addPicture(img); }
});

async function act(name, body) { try { await call(name, { terminal: find(sel).terminal, ...body }); return true; } catch (e) { if (e.code === 'agent_prompt_blocked' && sel && !shows('term')) { tab = 'term'; layout(); } toast(`Failed: ${e.message}`); return false; } }
let toastTimer; function toast(text, undo, name = 'Undo') { const t = $('#toast'); clearTimeout(toastTimer); t.hidden = false; t.innerHTML = `<span>${esc(text)}</span>${undo ? `<button class="link">${name}</button>` : ''}`; if (undo) $('button', t).onclick = () => { undo(); t.hidden = true; }; toastTimer = setTimeout(() => { t.hidden = true; }, undo ? 25000 : 7000); }
const moveOn = (id) => afterMode() === 'next' ? next(id) : select(null);
const reopen = async (v, was) => { if (was) await call('lot', { id: was.id, what: 'back' }); await call('mark', { terminal: v.terminal, what: 'reopen' }); }; // `was`: it goes back to the parking lot, where it came from
async function tick(v) { const was = wholeOf(v); try { await call('mark', { terminal: v.terminal, what: 'done' }); toast(`Done: ${place(v)}`, () => reopen(v, was).catch((e) => toast(`Failed: ${e.message}`))); if (sel === v.id) moveOn(v.id); } catch (e) { toast(`Failed: ${e.message}`); } }
async function finish(what, body = {}) { const v = find(sel); if (!v?.note?.need || (what === 'done' && !v.isOpen)) return; const was = wholeOf(v); if (!await act('mark', { what, ...body })) return false; toast(what === 'done' ? `Done: ${v.workspace}` : `${v.workspace} comes back ${say(body.until)}${body.why ? `: ${body.why}` : ''}`, () => reopen(v, was).then(() => select(v.id), (e) => toast(`Failed: ${e.message}`))); moveOn(v.id); return true; }
function laterMenu() { if (!find(sel)?.note?.need || $('#later').hidden) return; const box = $('#laters'); box.hidden = !box.hidden; const at = (t) => { if (t.startsWith('+')) return Date.now() + +t.slice(1) * 6e4; const [h, m] = t.split(':').map(Number), d = new Date(); d.setHours(h, m, 0, 0); if (d <= Date.now()) d.setDate(d.getDate() + 1); return +d; };
  const times = config.later ?? [['In an hour', '+60']], v = find(sel), w = comes(v) ? v.note.when : null, ask = (t) => reminder(`remind me ${t.replace(/^\s*remind me\b/i, '')}`);
  box.innerHTML = `${w ? `<button data-w title="${esc(w.why)}">${esc(cap(say(w.until)))}, as it says</button>` : ''}${times.map(([n], i) => `<button data-at="${i}">${esc(n)}</button>`).join('')}<form id="lateform"><input id="latewhen" aria-label="Another time" placeholder="Or: Monday 3 pm, to check the draft" maxlength="200" autocomplete="off"><button disabled>Set</button></form>`;
  if (w) $('[data-w]', box).onclick = () => finish('later', { until: w.until, why: w.why }); box.querySelectorAll('[data-at]').forEach((b) => { b.onclick = () => finish('later', { until: at(times[b.dataset.at][1]) }); });
  const own = $('#latewhen'), set = $('#lateform button'); own.oninput = () => { const r = ask(own.value); set.disabled = !r; set.textContent = r ? cap(say(r.at)) : 'Set'; }; $('#lateform').onsubmit = (e) => { e.preventDefault(); const r = ask(own.value); if (r) finish('later', { until: r.at, why: r.text }); }; if (!box.hidden) box.firstChild?.focus(); }
// Said in a thread: it is set aside until then, with your words. While they are working, it is a reminder beside the thread.
async function remindIn(v, r, spoken) { // spoken: the words were a command, and the reply box may hold something else
  const b = $('#msg'), said = b.value; if (v.note?.need && !live(v)) { if (spoken) return finish('later', { until: r.at, why: r.text }); put(b, ''); if (!await finish('later', { until: r.at, why: r.text }) && sel === v.id) put(b, said); return; }
  try { const { id } = await call('remind', { terminal: v.terminal, text: r.text || 'Come back to this thread', until: r.at }); if (!spoken) drafts.delete(v.id); if (sel === v.id) { if (!spoken) put(b, ''); moveOn(v.id); } toast(`Reminder set for ${say(r.at)}`, () => unpark(id, 'drop')); } catch (e) { toast(`Not set: ${e.message}`); }
}
async function send() { const b = $('#msg'), id = sel, v = find(id), generation = clearGeneration.get(id) ?? 0; if (renewing.has(id)) return toast('They are being updated. Send it in a moment; your words stay here.'); if (clearing.has(id)) return toast('Clear is still in progress for this worker'); if (!await settled() || id !== sel) return; if ((clearGeneration.get(id) ?? 0) !== generation) return toast('Clear started while this reply was being prepared. Check it before sending.'); if (clearing.has(id)) return toast('Clear is still in progress for this worker'); const text = b.value, r = asReminder(b); if (!text.trim() || $('#send').disabled) return; if (r) return remindIn(v, r); if (/^\/(clear|new|reset)$/i.test(text.trim()) && canClear(v)) { put(b, ''); return clear([id]); } $('#send').disabled = true; const W = wantsOf(v), answered = v.lot.filter((i) => i.options.some((o) => picked(text, i, o, W.some((w) => parkedWant(v, w) === i) ? many(W) : true))), ok = await act('send', { text: withPaths(text), session: v.session, clearEpoch: v.clearEpoch }); $('#send').disabled = false; if (!ok) return; for (const i of answered) unpark(i.id, 'done'); drafts.delete(id); if (id !== sel) return; put(b, ''); toast(`Sent to ${v.workspace}`); if (afterMode() === 'stay') { scrolled = false; setTimeout(loadTalk, 1500); } else moveOn(id); }

$('#close').onclick = () => select(null); $('#full').onclick = () => setFull(!full); $('#send').onclick = send; $('#done').onclick = () => finish('done'); $('#later').onclick = laterMenu; $('#park').onclick = () => park(find(sel)); $('#renew').onclick = () => renew([sel]); $('#clear').onclick = () => clear([sel]); $('#leave').onclick = () => leave([sel]); $('#move').onclick = () => moveIdea(sel); $('#type').onclick = () => typeInto(!typeOn);
$('#open').onclick = () => act('open', {}).then((ok) => ok && toast('Shown in Orca')); $('#unread').onclick = () => { clearTimeout(seenTimer); act('mark', { what: 'unseen' }).then((ok) => ok && select(null)); };
$('#after').onchange = (e) => { pref('after', e.target.value); desk.focus({ preventScroll: true }); };
desk.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => setTab(b.dataset.tab); });
$('#msg').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } };
for (const mic of [$('#mic'), $('#hiremic')]) mic.onclick = () => talk(!holding);
scrim.addEventListener('pointerdown', (e) => { if (e.target === scrim) select(null); else if (typeOn && !e.target.closest('#termbox,#divider')) typeInto(false); });
desk.addEventListener('click', (e) => { if (e.detail && !typeOn && document.activeElement?.tagName === 'BUTTON') desk.focus({ preventScroll: true }); }); // so the letter keys work again
addEventListener('resize', () => sel && layout());

// ---- voice: tap ` to start, tap it again to stop. Words appear in the box while you talk, and a careful pass over
// the whole recording replaces them when you stop. Never sends by itself. ----
let rec = null, holding = false, talkTimer = null, writing = null, settling = false; const micText = (t, on) => { for (const m of [$('#mic'), $('#hiremic')]) { m.textContent = t; m.classList.toggle('live', !!on); } }, talkingTo = () => hiring ? 'hire' : sel;
const voice = async (blob, from = 0, live = false, order = false) => { if (!token) throw new Error('Voice needs your key, and this demo runs without it'); const r = await fetch(`/api/voice?from=${from}${live ? '&live=1' : ''}${order ? '&order=1' : ''}`, { method: 'POST', headers: { 'X-Office-Token': token }, body: blob }), j = await r.json(); if (!r.ok) throw new Error(j.error); return j; };
// Swaps the words heard so far for a better version, and leaves whatever you typed around them alone. False: you changed those words yourself.
function hear(id, old, text) {
  const here = id === talkingTo(), b = hiring ? $('#task') : $('#msg'); if (!here && id === 'hire') return true;
  const v = here ? b.value : drafts.get(id) ?? '', i = old ? v.lastIndexOf(old) : v.trimEnd().length; if (i < 0) return false;
  const to = old ? i + old.length : v.length, put = old || !i ? text : ` ${text}`, next = v.slice(0, i) + put + v.slice(to); if (!here) { drafts.set(id, next); return true; }
  const way = b.selectionDirection, [s, e] = [b.selectionStart, b.selectionEnd].map((p) => p >= to ? p + next.length - v.length : Math.min(p, i + put.length)); b.value = next; b.setSelectionRange(s, e, way); if (e === next.length) b.scrollTop = b.scrollHeight; b.dispatchEvent(new Event('input')); return true;
}
// Sending while you talk stops the recording and waits for the finished words. False: do not send.
async function settled() { if (!writing) return true; if (settling) return false; settling = true; if (holding) talk(false); try { return await writing; } finally { settling = false; } }
async function talk(on) {
  if (on === holding) return; clearInterval(talkTimer); holding = on; if (!on) { if (rec?.state === 'recording') rec.stop(); else micText('Talk (`)'); return; }
  const id = talkingTo(); let finish; const mine = writing = new Promise((ok) => { finish = (good) => { if (writing === mine) writing = null; ok(good); }; });
  try { voice(new Blob([])).catch(() => {}); const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }), parts = []; if (!holding || writing !== mine) { stream.getTracks().forEach((t) => t.stop()); return finish(true); }
    const r = rec = new MediaRecorder(stream), sound = () => new Blob(parts, { type: r.mimeType }), join = (...t) => t.filter(Boolean).join(' '); let base = 0, at = 0, heard = 0, kept = '', said = '', aim = '', frame = 0, turn = 0, asked = null, calls = '', calm = 0; const words = (t) => { asked = called(t); return asked ? asked.before : t; }; // base: where the words in the box begin. at: up to here they are settled. aim: what is being typed out
    const theirs = () => { base = at = heard; kept = said = aim = ''; turn++; }; // you edited the words: they are yours now, and listening carries on after them
    const put = (text) => { if (text === said || hear(id, said, text)) { said = text; return true; } // false: you edited these words, so finish typing after them and leave them to you
      const rest = aim.slice(said.length); if (rest && ![24, 10, 4].some((n) => hear(id, said.slice(-n), said.slice(-n) + rest)) && (id === talkingTo() ? (hiring ? $('#task') : $('#msg')).value : drafts.get(id) ?? '').trim()) hear(id, '', rest.trim()); theirs(); return false; };
    // New letters are typed out before the next words arrive. Corrections swap in place at once: nothing is ever backspaced. Not tied to the reduced-motion setting: Remote Desktop turns that on by itself, and this is text arriving, not movement.
    const show = (text) => { cancelAnimationFrame(frame); const n = document.hidden ? text.length : Math.min(said.length, text.length); if (!put(text.slice(0, n))) return false; aim = text; const more = text.length - n, t0 = performance.now(), ms = Math.min(400, more * 25);
      const step = (t) => { const k = Math.max(0, Math.min(1, (t - t0) / ms)); if (put(text.slice(0, n + Math.round(more * k))) && k < 1) frame = requestAnimationFrame(step); }; if (more) frame = requestAnimationFrame(step); return true; };
    const listen = async () => { for (let n = 0; r.state === 'recording';) { const t = Date.now(); if (parts.length > n) { n = parts.length; const mark = turn; try { const h = await voice(sound(), at, true); if (r.state !== 'recording') return; if (mark !== turn) continue; const text = join(kept, h.kept, h.text).replace(/[.…]+$/, ''); /* a full stop is only a guess until the next sentence */ if (!called(text)) calls = ''; else if (calls !== text) { calls = text; calm = Date.now(); } else if (Date.now() - calm > 800) return talk(false); if (!text || show(text)) { kept = join(kept, h.kept); at = h.at ?? at; heard = h.seconds ?? heard; } } catch { /* the full pass at the end still runs */ } } await new Promise((ok) => setTimeout(ok, Math.max(250, Date.now() - t))); } };
    r.ondataavailable = (e) => e.data.size && parts.push(e.data); const from = Date.now(), tell = () => { const s = (Date.now() - from) / 1000 | 0; if (s >= 600) return talk(false); micText(`Listening ${s / 60 | 0}:${String(s % 60).padStart(2, '0')}. Stop (\`)`, true); }; tell(); talkTimer = setInterval(tell, 500);
    r.onstop = async () => { stream.getTracks().forEach((t) => t.stop()); micText('Writing it down…'); cancelAnimationFrame(frame); if (aim) put(aim); let good = true; try { let h = await voice(sound(), base); if (h.text && !hear(id, said, words(h.text))) { theirs(); h = await voice(sound(), base); if (h.text) hear(id, '', words(h.text)); } if (id === talkingTo()) { (hiring ? $('#task') : $('#msg')).focus(); if (!h.text && !said && !base) toast('Did not catch any words'); } } catch (e) { good = false; toast(`Voice failed: ${e.message}`); } finish(good); if (!holding) micText('Talk (`)'); if (asked && id === talkingTo()) { const no = await run(asked.order); if (no) toast(no); } };
    r.start(250); listen();
  } catch (e) { holding = false; finish(false); micText('Talk (`)'); toast(e.name === 'NotAllowedError' ? 'The browser blocked the microphone. Allow it for this page.' : `No microphone: ${e.message}`); }
}
// Dropped outside the building: they leave their project and walk to the kitchen as a free agent. An agent's session belongs
// to its project's workspace, so that session is closed, as when letting someone go. Their desk goes and the others close up.
tower.outside = (v) => v.kind === 'temp' ? { ok: false, hint: 'Drop: they parachute back to the kitchen' } : !canLeave(v) ? { ok: false, hint: 'This one is a chat. Close it in Orca' } : { ok: true, hint: live(v) || v.kind === 'blocked' || v.monitoring ? 'They are in the middle of something. Drop, and you will be asked first' : isIdea(v) ? 'Drop to end this idea. They parachute back to the kitchen as a free agent' : `Drop to take them off ${tower.roomOf(v.repo).label}. They parachute to the kitchen as a free agent` };
const parachute = (id) => find(id) && leave([id], false, true), freed = new Map(); // freed: who someone became in the kitchen, so that Undo sends that same person back
// ---- clearing threads and letting workers go. Both can be undone, so they act at once and only ask when something would be lost ----
const names = (vs) => vs.length === 1 ? place(vs[0]) : `${vs.length} workers`;
async function clear(ids, force) {
  const vs = ids.map(find).filter((v) => v && canClear(v) && !clearing.has(v.id)), done = [], lost = [], bad = []; if (!vs.length) return toast('Nothing to clear there');
  vs.forEach((v) => { clearing.add(v.id); clearGeneration.set(v.id, (clearGeneration.get(v.id) ?? 0) + 1); }); home(); refresh(); toast(`Clearing ${names(vs)}…`);
  let next = 0; await Promise.all(Array.from({ length: Math.min(3, vs.length) }, async () => {
    while (next < vs.length) {
      const v = vs[next++];
      try { const r = await call('clear', { terminal: v.terminal, force: !!force }); if (r.ask) { clearing.delete(v.id); lost.push(v); } else done.push(v); }
      catch (e) { clearing.delete(v.id); bad.push(`${place(v)}: ${e.message}`); }
    }
  }));
  if (done.some((v) => v.id === sel)) { convo = null; $('#msg').focus(); } // still open, ready for your first message; what you had typed is still there
  home(); refresh();
  const ok = done.map((v) => v.id); if (lost.length) { const caution = lost.length === 1 && lost[0].type === 'codex' ? 'This is a Codex thread. Clear will start a new conversation; Undo will not restore this one.' : lost.length === 1 ? `Could not find ${names(lost)}’s earlier conversation. Clear will work, but Undo will not restore it.` : `Could not find the earlier conversations for ${names(lost)}. Clear will work, but Undo will not restore them.`; toast(`${done.length ? `Cleared ${names(done)}. ` : ''}${caution}`, () => clear(lost.map((v) => v.id), true), 'Clear anyway'); return ok; }
  if (bad.length) { toast(`${done.length ? `Cleared ${names(done)}. ` : ''}Not cleared. ${bad.join('. ')}`); return ok; }
  toast(`Cleared: ${names(done)}`, force ? null : async () => { for (const v of done) try { await call('unclear', { terminal: v.terminal }); tower.release(v.id); } catch (e) { toast(`Could not bring back ${place(v)}: ${e.message}`); } }); return ok;
}
// A fresh start on the newest model, for one or for everyone who can. The page keeps showing them at their desk meanwhile.
async function renew(ids, force) {
  const vs = ids.map(find).filter((v) => v && canRenew(v) && !renewing.has(v.id)), done = [], ask = [], bad = []; if (!vs.length) return toast('Nobody to update there right now');
  const to = [...new Set(vs.map((v) => v.model.newer))].join(', '); for (const v of vs) { renewing.add(v.id); leaving.add(v.id); } home(); refresh(); toast(`Updating ${names(vs)} to ${to}…`);
  const stay = (v) => { renewing.delete(v.id); leaving.delete(v.id); }; let next = 0; await Promise.all(Array.from({ length: Math.min(3, vs.length) }, async () => {
    while (next < vs.length) { const v = vs[next++]; try { const r = await call('renew', { terminal: v.terminal, key: `hire:${crypto.randomUUID()}`, ch: tower.actors.get(v.id)?.ch, force: !!force }); if (r.ask) { stay(v); ask.push([v, r.draft]); } else { done.push(v); if (r.id && r.id !== v.id) { swapped.set(v.id, r.id); onState(); setTimeout(() => { if (swapped.delete(v.id)) { stay(v); redraw(); } }, 20000); } else stay(v); } } catch (e) { stay(v); bad.push(`${place(v)}: ${e.message}`); } home(); refresh(); }
  }));
  const good = done.length ? `${names(done)} now on ${to}. ` : '', not = bad.length ? `Not updated: ${bad.join('. ')}. ` : '';
  if (ask.length) return toast(`${good}${not}${ask.length === 1 ? `${place(ask[0][0])} has “${ask[0][1]}” in the terminal, not sent. An update drops that.` : `${ask.length} have words in their terminal that are not sent (yours, or a suggestion from Claude). An update drops those.`}`, () => renew(ask.map(([v]) => v.id), true), 'Update anyway');
  toast(`${good}${not}`.trim());
}
const WHY = { working: 'in the middle of something', job: 'running a background job, which would stop', lost: 'not able to come back afterwards' };
async function leave(ids, force, off) { // off: off their project, but they stay in the building as a free agent
  const vs = ids.map(find).filter((v) => v && canLeave(v)), done = [], ask = [], bad = []; if (!vs.length) { ids.forEach((id) => tower.release(id)); return toast('This one is a chat. Close it in Orca.'); } if (vs.length > 1) toast(`Letting ${vs.length} workers go…`);
  for (const v of vs) try { leaving.add(v.id); const r = await call('leave', { terminal: v.terminal, force: !!force, ch: tower.actors.get(v.id)?.ch }); leaving.delete(v.id); if (r.ask) { ask.push([v, r.ask]); tower.release(v.id); } else { done.push([v, r.left]); managing?.delete(v.id); gone.add(v.id); if (sel === v.id) { drafts.delete(sel); put($('#msg'), ''); select(null); last = null; } if (off) { const who = tower.free(v); if (r.left) freed.set(r.left, who); } else tower.leave(v.id); redraw(); } } catch (e) { leaving.delete(v.id); bad.push(`${place(v)}: ${e.message}`); tower.release(v.id); }
  if (ask.length) return toast(`${done.length ? `${names(done.map(([v]) => v))} ${off ? 'taken off' : 'let go'}. ` : ''}${ask.length === 1 ? `${place(ask[0][0])} is ${WHY[ask[0][1]]}.` : `${ask.length} are ${[...new Set(ask.map(([, w]) => WHY[w]))].join(', or ')}.`}`, () => leave(ask.map(([v]) => v.id), true, off), off ? 'Take them off anyway' : 'Let go anyway');
  if (bad.length) return toast(`Not ${off ? 'taken off' : 'let go'}. ${bad.join('. ')}`); const back = done.filter(([, id]) => id);
  if (off) return toast(isIdea(done[0][0]) ? 'The idea is closed, and they are free in the kitchen' : `${names(done.map(([v]) => v))} is off the project, and free in the kitchen`, back.length ? () => rehire(back[0][1]) : null);
  toast(`${names(done.map(([v]) => v))} let go`, back.length ? () => back.length === 1 ? rehire(back[0][1]) : manage(true) : null, back.length === 1 ? 'Bring back' : 'See the list');
}
async function rehire(id) {
  const l = left.find((x) => x.id === id), key = `hire:${crypto.randomUUID()}`; if (!l) return toast('They are no longer on the list'); mine.set(key, { key, repo: l.repo, workspace: l.workspace, type: 'claude', ch: null, at: Date.now() }); if (freed.has(id)) tower.adopt(freed.get(id), key); freed.delete(id); onState(); toast(`${l.workspace} is coming back`);
  try { await call('rehire', { id, key }); setTimeout(() => { mine.delete(key); onState(); }, 5000); } catch (e) { mine.delete(key); hires = hires.filter((x) => x.key !== key); onState(); toast(`Could not bring back ${l.workspace}: ${e.message}`); }
}
const gones = () => left.filter((l) => !view().repo || l.repo === focus);
function manage(on) { managing = on ? new Set() : null; if (sel) select(null); home(); }
const LONG = () => config.packAwayAfterDays || 3; // days
const quietFor = (v) => v.kind !== 'working' && v.kind !== 'starting' && v.kind !== 'free' && !v.isOpen && v.age > DAY * LONG();
function manageView() {
  for (const id of managing) if (!find(id)) managing.delete(id); const list = all.filter((v) => v.kind !== 'starting').sort((a, b) => (live(a) ? 1 : 0) - (live(b) ? 1 : 0) || (a.isOpen ? 1 : 0) - (b.isOpen ? 1 : 0) || a.since - b.since), free = list.filter((v) => v.kind === 'free' && canLeave(v)), quiet = list.filter((v) => quietFor(v) && canLeave(v)), n = managing.size, c = [...managing].filter((id) => canClear(find(id))).length;
  const line = (v) => `<label class="item row pick"><input type="checkbox" data-pick="${esc(v.id)}" ${managing.has(v.id) ? 'checked' : ''} ${canLeave(v) ? '' : 'disabled'}><span class="body">${head(v)}<span class="t">${esc(recap(v))}</span><span class="m">${clearing.has(v.id) ? 'Clearing conversation' : canLeave(v) ? live(v) ? 'Working now' : `Quiet for ${span(v.age)}${v.monitoring ? '. Background job still running' : ''}` : 'A chat. Close it in Orca'}</span></span></label>`;
  return `<div class="head"><h1>Manage workers</h1><div class="sub">Letting someone go closes their session. The workspace and its files stay in Orca.</div><div class="bar"><button data-all="free" ${free.length ? '' : 'disabled'}>Tick cleared (${free.length})</button><button data-all="quiet" ${quiet.length ? '' : 'disabled'} title="Nothing open, and no activity for ${LONG()} days">Tick long quiet (${quiet.length})</button><button data-all="none" ${n ? '' : 'disabled'}>Untick all</button><button id="manageback">Back (Esc)</button></div></div>
    <div class="scroll">${gones().length ? `<details data-fold="left" ${open.has('left') ? 'open' : ''}><summary>Let go earlier (${gones().length})</summary>${gones().map((l) => `<div class="row pick was"><span class="body">${head(l)}<span class="t">${esc(l.about || l.title || '')}</span><span class="m">Left ${span(Date.now() - l.at)} ago</span></span><button data-back="${esc(l.id)}">Bring back</button></div>`).join('')}</details>` : ''}${list.map(line).join('')}</div>
    <div class="tray"><button class="go" id="letgo" ${n ? '' : 'disabled'}>Let go${n ? ` ${n} ${n === 1 ? 'worker' : 'workers'}` : ''}</button><button id="clearsome" ${c ? '' : 'disabled'} title="End their conversations. They stay at their desks, ready for new work">Clear${c ? ` ${c} ${c === 1 ? 'thread' : 'threads'}` : ''}</button></div>`;
}
function manageWire(p) {
  const list = all.filter(canLeave); p.querySelectorAll('[data-pick]').forEach((b) => { b.onchange = () => { b.checked ? managing.add(b.dataset.pick) : managing.delete(b.dataset.pick); home(); $(`[data-pick="${CSS.escape(b.dataset.pick)}"]`, p)?.focus(); }; });
  p.querySelectorAll('[data-all]').forEach((b) => { b.onclick = () => { if (b.dataset.all === 'none') managing.clear(); else for (const v of list) if (b.dataset.all === 'free' ? v.kind === 'free' : quietFor(v)) managing.add(v.id); home(); }; }); p.querySelectorAll('[data-back]').forEach((b) => { b.onclick = () => rehire(b.dataset.back); });
  $('#manageback').onclick = () => manage(false); $('#letgo').onclick = () => leave([...managing]); $('#clearsome').onclick = () => { const ids = [...managing].filter((id) => canClear(find(id))); managing.clear(); clear(ids); };
}
// ---- hiring: drop someone on a floor, or press W, then say what they should work on ----
let hiring = null; const NEW = '~new', IDEA = '~idea'; // no project: the thread sits in the kitchen, and the server keeps its files in one scratch folder
const projectOf = (repo) => office.projects.find((p) => p.repo === repo), floorsFirst = () => [...new Set([...Object.keys(config.rooms).map(projectOf).filter(Boolean), ...office.projects])], chosen = () => $('#project').value === IDEA ? { id: IDEA, repo: office.ideas.repo, git: false, spaces: [] } : office.projects.find((p) => p.id === $('#project').value);
tower.moves = canMove;
// An agent can't change project, so moving an idea starts a new worker on that floor, who takes it over. Same form, same person.
function moveIdea(id, spot) {
  const v = find(id), no = !v || !canMove(v) ? 'Only an idea that has said something can move to a floor' : stuck(v) ? `${place(v)} has not stopped yet. Move the idea when it has.` : ''; if (no) { tower.release(id); return toast(no); }
  openHire({ temp: id, repo: spot ? spot.repo : undefined, spot, move: true });
}
function openHire({ temp, repo, spot, item, move }) { // item: something from the parking lot, for someone to take on
  if (!office.types.length) { tower.release(temp); return toast('Still reading the project list from Orca. Try again in a moment.'); }
  if (hiring && hiring.temp !== temp) tower.release(hiring.temp); if (sel) select(null);
  const m = view(), at = homes.get(repo); if (at) repo = at.project; // dropped on a room: they join that workspace
  closeRoom(); const idea = !move && (repo === '~kitchen' || repo === office.ideas.repo || (repo === undefined && !!temp)), { rooms, kitchen } = places();
  hiring = { temp: temp ?? tower.bench.find((b) => tower.actors.get(b.id)?.rest && b.type === 'claude')?.id ?? tower.bench[0]?.id, name: '', item: item?.id, move };
  const ask = move && !projectOf(repo) && repo !== null && rooms.length !== 1; // which project is up to you: a wrong guess would start work in the wrong place
  fillProjects(ask); $('#project').value = ask ? '' : idea ? IDEA : (projectOf(repo) ?? (repo === undefined || m.rooms ? null : rooms.find((p) => !tower.suites.some((u) => u.repo === p.repo))) ?? rooms[0] ?? kitchen[0] ?? { id: IDEA }).id; // empty office: offer a project that has no floor
  $('#kind').innerHTML = office.types.map((t) => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join(''); const type = (move ? find(temp) : tower.bench.find((b) => b.id === hiring.temp))?.type; $('#kind').value = office.types.some((t) => t.id === type) ? type : office.types.find((t) => t.default)?.id ?? office.types[0].id;
  $('#newname').value = ''; put($('#task'), !item ? '' : item.kind === 'idea' || !(item.title || item.about) ? item.text : `${item.text}\n\nThis came up in: ${[item.title, item.about].filter(Boolean).join('. ')}`); $('#hireerr').hidden = $('#tip').hidden = true; $('#hire').hidden = false; seats(); if (at && chosen().spaces.some((w) => w.id === at.space)) { $('#space').value = at.space; nameRow(); }
  // Sit just above or below the floor they were dropped on, so you can still see it.
  const h = $('#hire'), f = $('#floor').getBoundingClientRect(), top = spot ? f.top + (tower.bases[spot.f] + 14) * tower.s - $('#floor').scrollTop : (f.height - h.offsetHeight) / 2; h.style.top = `${Math.max(12, Math.min(innerHeight - h.offsetHeight - 12, top + h.offsetHeight > innerHeight - 12 && spot ? top - 100 * tower.s - h.offsetHeight : top))}px`; h.style.left = `${Math.max(12, f.left + (f.width - h.offsetWidth) / 2)}px`; $('#task').focus();
}
const places = () => { const m = view(), kitchen = m.repo ? [] : office.projects.filter((p) => inKitchen(p.repo, config) && p.repo !== office.ideas.repo); return { kitchen, rooms: floorsFirst().filter((p) => (m.repo ? p.repo === m.repo : !kitchen.includes(p) && p.repo !== office.ideas.repo)) }; };
function fillProjects(ask) {
  const { rooms, kitchen } = places(), group = (name, list) => list.length ? `<optgroup label="${name}">${list.map((p) => option(p.id, tower.roomOf(p.repo).label)).join('')}</optgroup>` : '';
  $('#project').innerHTML = `${hiring.move ? ask ? option('', 'Choose a project') : '' : option(IDEA, 'None, just an idea')}${group(view().rooms ? 'Projects' : 'Floors', rooms)}${group('Kitchen', kitchen)}${option(NEW, 'Add a project…')}`;
}
function seats() { // a new workspace for Git projects; plain folders usually hold one, so share it
  const p = chosen() ?? { id: '', spaces: [] }, s = p.spaces, idea = p.id === IDEA, { move } = hiring; hiring.project = p.id; $('#hireh').textContent = move ? `Move this idea to ${p.id ? tower.roomOf(p.repo).label : 'a floor'}` : idea ? 'New idea in the kitchen' : `New worker for ${tower.roomOf(p.repo).label}`; $('#taskq').textContent = move ? 'What should they do there?' : idea ? 'What is the idea?' : 'What should they work on?'; $('#task').placeholder = move ? 'Leave this empty and they read up first, then tell you their plan' : 'Leave this empty to sit them down first and tell them later'; $('#hire .go').textContent = move ? 'Move the idea' : 'Start work';
  $('#hireerr').hidden = true; $('#hirepark').hidden = !!move; $('#spacerow').hidden = idea || !p.id; $('#ideanote').hidden = !idea && !move; $('#ideanote').textContent = move ? `An agent can't change project, so a new worker takes over, with a summary, the whole conversation and the idea's files. The files stay in ${office.ideas.folder}. This thread then closes. You can bring it back.` : `Belongs to no project. Any files go in ${office.ideas.folder}. Start with “remind me Monday to…” and nobody starts: it comes back to you then.`; $('#space').innerHTML = `<option value="">${p.git ? 'A new workspace with its own branch' : 'A new workspace in the same folder'}</option>${s.length ? `<optgroup label="Share a workspace">${s.map((w) => `<option value="${esc(w.id)}">${esc(w.name)}${w.agents ? ` (${w.agents} there now)` : ''}</option>`).join('')}</optgroup>` : ''}`;
  $('#space').value = p.git || !s.length ? '' : s[0].id; nameRow(); remindBar($('#task'));
}
// ---- a new project: its folder, chosen here or made here. Then the card for a new worker, so work can start. ----
// Opened from that card, it lies on top, and what you wrote there stays.
let adding = null; const HERE = '~make'; // HERE: a new folder in the one you are looking at
function openAdd() { if (holding) talk(false); if (sel) select(null); closeRoom(); adding = { at: '', list: [], about: null, git: false }; $('#addat').value = ''; $('#addlist').innerHTML = ''; $('#addgit').checked = true; $('#add .go').disabled = false; pickFolder(null); $('#add').showModal(); lookIn(''); }
const addSays = (t) => { $('#adderr').hidden = !t; $('#adderr').textContent = t ?? ''; };
async function lookIn(at) {
  const mine_ = adding, turn = mine_.turn = (mine_.turn ?? 0) + 1, stale = () => adding !== mine_ || mine_.turn !== turn; let r; try { r = await call('folders', { at }); } catch (e) { if (!stale()) addSays(e.message); return; } if (stale()) return; Object.assign(mine_, r); addSays('');
  $('#addat').value = r.at; $('#addat').placeholder = r.at ? '' : 'This computer'; $('#addup').disabled = !r.up; const box = $('#addlist');
  box.innerHTML = `${r.at ? `<div class="dir"><label><input type="radio" name="dir" value="${HERE}"><span>New folder</span></label><input id="addname" maxlength="80" autocomplete="off" spellcheck="false" placeholder="Its name" aria-label="Name of the new folder"></div>` : ''}${r.list.map((d, i) => `<div class="dir ${d.known ? 'known' : ''}"><label><input type="radio" name="dir" value="${i}"><span>${esc(d.name)}</span>${d.known ? '<i>in the tower</i>' : d.fresh ? '<i class="tag amber">Made today</i>' : ''}</label><button type="button" data-in="${i}" aria-label="Look in ${esc(d.name)}">Open</button></div>`).join('')}${r.list.length ? '' : '<p class="m">No folders in here.</p>'}`;
  box.scrollTop = 0; pickFolder(null); const top = $(r.list.length ? 'input[value="0"]' : 'input', box); if (r.list[0]?.fresh) top.click(); top?.focus({ preventScroll: true }); // made today: most likely the one you came for
}
// What the chosen folder is, and what that means for the workers.
async function pickFolder(v) {
  const mine_ = adding, d = mine_.list[v]; Object.assign(mine_, { pick: v, about: null }); addSays(''); const show_ = (note, git) => { $('#addnote').textContent = note; $('#addgitrow').hidden = !git; $('#add .go').textContent = mine_.about?.known ? 'New worker there' : v === HERE ? 'Make it and add' : 'Add project'; }; if (v === null) return show_('', false);
  if (v !== HERE) { let a; try { a = await call('folder', { at: d.path }); } catch (e) { a = { bad: e.message }; } if (adding !== mine_ || mine_.pick !== v || mine_.list[v] !== d) return; mine_.about = a; if (a.bad) { show_('', false); return addSays(a.bad); } }
  const a = mine_.about ?? { kind: 'empty' }, one = 'Workers share this one folder'; show_(a.known ? 'This one is in the tower already.' : a.whole ? 'That is too much for one project. Open it and choose a folder inside.' : a.kind === 'git' ? 'It uses Git, so each worker can have a copy of their own.' : a.kind === 'files' ? `${one}, because it has no Git. What is in it stays as it is.` : mine_.git ? 'Best for code. Without it, workers share this one folder.' : `${one}. With Git on this computer, each could have a copy of their own.`, a.kind === 'empty' && !a.known && !a.whole && mine_.git);
}
async function addProject() {
  const mine_ = adding, { pick: v } = mine_, go = $('#add .go'); if (!mine_ || mine_.busy) return; if (v === null || v === undefined) return addSays('Choose a folder first.'); const name = v === HERE ? $('#addname').value.trim() : undefined; if (name === '') { addSays('Give the new folder a name.'); return $('#addname').focus(); }
  mine_.busy = go.disabled = true; const was = go.textContent; go.textContent = 'Adding…'; let p; try { ({ project: p } = await call('project', { at: v === HERE ? mine_.at : mine_.list[v].path, name, git: !$('#addgitrow').hidden && $('#addgit').checked })); } catch (e) { if (adding === mine_) addSays(`Not added: ${e.message}`); else toast(`Not added: ${e.message}`); return; } finally { mine_.busy = go.disabled = false; go.textContent = was; }
  if (!office.projects.some((x) => x.id === p.id)) office = { ...office, projects: [...office.projects, p] }; if (focus && p.repo !== office.ideas.repo) { focus = p.repo; pref('project', focus); } onState(); if (adding !== mine_) return toast(`${tower.roomOf(p.repo).label} is added. Press W to start a worker there.`); // closed while it was busy
  $('#add').close(); if (!hiring) return openHire({ repo: p.repo }); fillProjects(); $('#project').value = p.repo === office.ideas.repo ? IDEA : p.id; seats(); $('#task').focus();
}
$('#add').onclose = () => { adding = null; }; $('#addcancel').onclick = () => $('#add').close(); $('#add form').onsubmit = (e) => { e.preventDefault(); addProject(); }; $('#addup').onclick = () => lookIn(adding.up);
$('#addat').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); lookIn(e.target.value); } };
$('#addlist').onchange = (e) => { if (e.target.name === 'dir') { pickFolder(e.target.value); if (e.target.value === HERE) $('#addname').focus(); } }; for (const t of ['focusin', 'input']) $('#addlist').addEventListener(t, (e) => { const r = $(`input[value="${HERE}"]`, $('#addlist')); if (e.target.id === 'addname' && !r.checked) { r.checked = true; pickFolder(HERE); } });
$('#addlist').onclick = (e) => { const i = e.target.dataset.in; if (i) lookIn(adding.list[i].path); }; $('#addlist').ondblclick = (e) => { const v = $('input[name=dir]', e.target.closest('label') ?? document.createElement('p'))?.value; if (v && v !== HERE) lookIn(adding.list[v].path); };
const SMALL = /(\s+(a|an|and|at|by|for|from|in|into|is|of|on|or|that|the|this|to|why|with))+$/i;
const suggest = () => ((hiring?.move && find(hiring.temp)?.title) || $('#task').value).replace(PIC, ' ').replace(/[^\p{L}\p{N} ._-]/gu, ' ').trim().split(/\s+/).slice(0, 5).join(' ').slice(0, 40).replace(SMALL, '').replace(/^[ ._-]+|[ ._-]+$/g, '') || 'New thread';
function nameRow() { $('#namerow').hidden = !!$('#space').value || !chosen() || chosen().id === IDEA; $('#newname').placeholder = suggest(); }
function closeHire(keep) { if (!hiring) return; if (holding) talk(false); if (!keep) tower.release(hiring.temp); hiring = null; $('#hire').hidden = true; document.activeElement?.blur?.(); }
// Not now: what you wrote goes to the parking lot, and nobody starts.
async function parkIdea() {
  if (!await settled() || !hiring) return; const { item } = hiring, text = $('#task').value.trim(), p = chosen(), say = (t) => { $('#hireerr').hidden = false; $('#hireerr').textContent = t; $('#task').focus(); }; if (!text) return say('Write the idea down first.');
  try { const { id } = await call('jot', { id: item, text: withPaths(text), repo: p.id === IDEA ? '' : p.repo }); closeHire(); toast(item ? 'Saved in the parking lot' : 'Your idea is in the parking lot', item ? null : () => unpark(id, 'drop')); } catch (e) { say(`Not parked: ${e.message}`); }
}
async function remindOnly(r) {
  const { item } = hiring, p = chosen(); try { const { id } = await call('remind', { id: item, text: r.text || 'You asked to be reminded', until: r.at, repo: !p || p.id === IDEA ? '' : p.repo }); closeHire(); toast(`Reminder set for ${say(r.at)}`, item ? null : () => unpark(id, 'drop')); } catch (e) { $('#hireerr').hidden = false; $('#hireerr').textContent = `Not set: ${e.message}`; }
}
async function hireNow() {
  if (!await settled() || !hiring) return; const { item } = hiring, r = asReminder($('#task')); if (r) return remindOnly(r);
  const from = hiring.move && find(hiring.temp), wrong = (why, el) => { $('#hireerr').hidden = false; $('#hireerr').textContent = why; el.focus(); }; if (hiring.move && (!from || stuck(from))) { closeHire(); return toast(from ? `${place(from)} is working again. Move the idea when it has stopped.` : 'That idea is no longer open'); }
  const p = chosen(); if (!p) return wrong('Choose a project first.', $('#project')); const space = p.spaces.find((w) => w.id === $('#space').value), type = $('#kind').value, task = $('#task').value.trim(), name = space?.name ?? ($('#newname').value.trim() || suggest()), look = tower.faceOn(p.repo, type, hiring.temp);
  if (!space && !/^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,59}$/u.test(name)) return wrong('Use letters, numbers, spaces, dots or dashes for the name.', $('#newname'));
  const key = `hire:${crypto.randomUUID()}`, h = { key, repo: p.repo, space: space?.id ?? null, workspace: name, type, ch: look, at: Date.now() }, label = tower.roomOf(p.repo).label, back = { p: p.id, space: space?.id ?? '', task, name: $('#newname').value, type }, idea = p.id === IDEA;
  const was = from && raw.find((a) => a.id === from.id), returns = () => { gone.delete(from.id); if (!raw.some((a) => a.id === from.id)) raw.push(was); }; if (from) { gone.add(from.id); raw = raw.filter((a) => a !== was); } // the idea is out of view while it moves
  mine.set(key, h); tower.adopt(hiring.temp, key, look); closeHire(true); onState(); toast(from ? `The idea is moving to ${label}` : idea ? 'Your idea is cooking in the kitchen' : `${name} is joining ${label}`);
  try { const r = await (from ? call('move', { terminal: from.terminal, key, project: p.id, space: space?.id ?? null, name, type, task: withPaths(task), ch: look }) : idea ? call('idea', { key, type, task: withPaths(task), ch: look }) : call('hire', { key, project: p.id, space: space?.id ?? null, name, type, task: withPaths(task), ch: look })); if (item) unpark(item, 'done'); setTimeout(() => { mine.delete(key); onState(); }, 5000); if (!from) return; drafts.delete(from.id);
    if (r.stays) { returns(); onState(); } toast(r.stays ? `${name} has started at ${label}. The idea stays in the kitchen: ${{ lost: 'it could not be brought back afterwards', working: 'it is working again', job: 'it has a background job running' }[r.stays] ?? 'it could not be closed'}.` : `${name} has started at ${label}, and the idea has left the kitchen`, r.left ? () => rehire(r.left) : null, 'Bring the idea back'); }
  catch (e) { if (from) { tower.adopt(key, from.id); returns(); } mine.delete(key); hires = hires.filter((x) => x.key !== key); onState(); toast(`Could not ${from ? 'move the idea' : `start ${name}`}: ${e.message}`, () => { if (from && !find(from.id)) return; if (from) { moveIdea(from.id, { repo: p.repo }); if (!hiring) return; } else openHire({ repo: idea ? '~kitchen' : p.repo, item: itemOf(item) }); put($('#task'), back.task); $('#newname').value = back.name; $('#kind').value = back.type; $('#space').value = back.space; nameRow(); }, 'Try again'); }
}
// You put a floor at another height. It shows at once, and goes back if it could not be saved. An empty list is the order it had by itself.
async function restack(fromTop, name) {
  const was = config.fromTop ?? [], show = (L) => { config = { ...config, fromTop: L }; if (before) before = { ...before, fromTop: L }; onState(); }; show(fromTop);
  try { await call('floors', { fromTop }); toast(name ? `${name} moved` : 'The floors are back as they were', name ? () => restack(was) : null); } catch (e) { show(was); toast(`The floor could not be moved: ${e.message}`); }
}
// ---- how a floor looks: name, colour, furniture and logo. Changes show in the tower while you choose, and are kept when you save ----
let trying = null, before = null;
const look = (cfg, { repo, look: l }) => { if (isRoom(repo)) return { ...cfg, spaces: { ...cfg.spaces, [repo]: { ...cfg.spaces?.[repo], ...l } } }; const shared = (cfg.kitchen?.projects ?? []).filter((r) => r !== repo); return { ...cfg, rooms: { ...cfg.rooms, [repo]: { ...cfg.rooms[repo], ...l } }, kitchen: { ...cfg.kitchen, projects: l.kitchen ? [...shared, repo] : shared } }; };
const option = (value, text) => `<option value="${esc(value)}">${esc(text)}</option>`;
function openRoom(repo) {
  const rooms = view().rooms, list = rooms ? [...homes.keys()].map((repo) => ({ repo })) : floorsFirst(); if (!list.length) return toast(rooms ? 'No rooms yet. Each workspace gets one when its first thread starts.' : 'Still reading the project list from Orca. Try again in a moment.'); closeHire(); closeRoom(); if (sel) select(null);
  $('#roomrepo').innerHTML = list.map((p) => option(p.repo, tower.roomOf(p.repo).label)).join(''); $('#roomkitchen').parentElement.hidden = rooms; $('#roomwhich').textContent = rooms ? 'Room' : 'Project'; $('#roomrepo').value = repo && list.some((p) => p.repo === repo) ? repo : (list.find((p) => tower.kitchenHas(p.repo)) ?? list[0]).repo;
  $('#roomlogo').innerHTML = option('', 'First letter') + Object.keys({ ...LOGOS, ...config.logos }).map((id) => option(id, cap(id))).join('');
  $('#room').hidden = false; $('#tip').hidden = true; fillRoom(); const h = $('#room'), f = $('#floor').getBoundingClientRect(); h.style.top = `${Math.max(12, (innerHeight - h.offsetHeight) / 2)}px`; h.style.left = `${Math.max(12, f.right - h.offsetWidth - 24)}px`; $('#roomname').focus();
}
function fillRoom() {
  if (before) config = before; before = config; trying = null; onState(); const repo = $('#roomrepo').value, r = tower.roomOf(repo), own = !!config.rooms[repo]?.floor && !config.rooms[repo]?.theme;
  $('#roomh').textContent = `${r.label}: the ${isRoom(repo) ? 'room' : 'floor'}`; $('#roomname').value = r.label; $('#roomkitchen').checked = tower.kitchenHas(repo); $('#roomstar').checked = !!r.star; $('#roomkeep').checked = !!r.keep; $('#roomkeep').parentElement.hidden = !(config.packAwayAfterDays > 0 || config.packAwayOpenAfterDays > 0); $('#roomerr').hidden = true;
  furnish(own ? '' : r.theme, config.rooms[repo]?.floor && config.rooms[repo]); $('#roomlogo option[value="~"]')?.remove(); if (Array.isArray(r.logo)) $('#roomlogo').insertAdjacentHTML('afterbegin', option('~', 'Its own logo')); $('#roomlogo').value = Array.isArray(r.logo) ? '~' : r.logo ?? '';
  $('#roomcolors').querySelectorAll('input').forEach((i) => i.remove()); for (const c of [...new Set([r.color, ...COLORS])]) $('#roomcolors').insertAdjacentHTML('beforeend', `<input type="radio" name="color" value="${c}" aria-label="Color ${c}" style="background:${c}" ${c === r.color ? 'checked' : ''}>`); paintRooms();
}
// Every room there is, with its furniture on the chosen color. `own`: the project has a list of its own in the settings.
function furnish(theme, own) {
  const list = Object.entries(THEMES).sort((a, b) => a[1].name.localeCompare(b[1].name)); if (own) list.unshift(['', { name: 'Its own set', floor: own.floor ?? [], wall: own.wall ?? [] }]); const box = $('#roomthemes .grid');
  box.innerHTML = list.map(([id, t]) => `<label><input type="radio" name="theme" value="${esc(id)}" ${id === theme ? 'checked' : ''}><canvas width="124" height="62"></canvas>${esc(t.name)}</label>`).join(''); box.furniture = list.map(([, t]) => t); paintRooms(); const on = $('label:has(:checked)', box); box.scrollTop = on ? on.offsetTop - box.offsetTop - 70 : 0;
}
function paintRooms() { const c = $('#roomcolors input:checked')?.value ?? '#64748b', box = $('#roomthemes .grid'); box.querySelectorAll('canvas').forEach((cv, i) => tower.sample(cv, box.furniture[i], c)); }
function chosenLook() { const l = { label: $('#roomname').value.trim(), color: $('#roomcolors input:checked').value, theme: $('#roomthemes input:checked')?.value ?? '', logo: $('#roomlogo').value, kitchen: $('#roomkitchen').checked, star: $('#roomstar').checked, keep: $('#roomkeep').checked }; if (l.logo === '~') delete l.logo; if (isRoom($('#roomrepo').value)) { delete l.kitchen; if (!before?.spaces?.[$('#roomrepo').value]?.label && l.label === homes.get($('#roomrepo').value)?.name) delete l.label; } return l; } // a room you did not rename keeps following its work
function tryRoom() { const l = chosenLook(); if (l.color !== trying?.look.color) paintRooms(); if (!l.label) delete l.label; trying = { repo: $('#roomrepo').value, look: l }; config = look(before, trying); onState(); }
function closeRoom(saved) { if ($('#room').hidden) return false; $('#room').hidden = true; if (!saved && before) config = before; trying = before = null; document.activeElement?.blur?.(); onState(); return true; }
async function saveRoom(l) {
  const repo = $('#roomrepo').value, name = l?.label ?? tower.roomOf(repo).label; if (l && !$('#roomname').value.trim()) { $('#roomerr').hidden = false; $('#roomerr').textContent = 'Give it a name.'; return $('#roomname').focus(); }
  try { await call('room', { repo, look: l }); if (l) config = look(before, { repo, look: l }); else if (isDemo) config = isRoom(repo) ? { ...before, spaces: { ...before.spaces, [repo]: undefined } } : { ...before, rooms: { ...before.rooms, [repo]: original.rooms[repo] ?? design(repo) }, kitchen: original.kitchen }; closeRoom(true); toast(l ? `${name} saved` : `${name} has its original look back`); }
  catch (e) { $('#roomerr').hidden = false; $('#roomerr').textContent = `Not saved: ${e.message}`; }
}
let original = null;
$('#roomrepo').onchange = fillRoom; $('#roomcancel').onclick = () => closeRoom(); $('#roomreset').onclick = () => saveRoom(null); $('#room').onsubmit = (e) => { e.preventDefault(); saveRoom(chosenLook()); }; for (const id of ['roomname', 'roomcolors', 'roomthemes', 'roomlogo', 'roomkitchen', 'roomstar', 'roomkeep']) $(`#${id}`).oninput = tryRoom;

$('#project').onchange = (e) => { if (e.target.value !== NEW) return seats(); e.target.value = hiring.project; openAdd(); }; $('#space').onchange = nameRow; $('#task').oninput = () => { nameRow(); $('#hireerr').hidden = true; }; $('#hirecancel').onclick = () => closeHire(); $('#hirepark').onclick = parkIdea; $('#hire').onsubmit = (e) => { e.preventDefault(); hireNow(); };
$('#task').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); hireNow(); } };

const typing = (e) => /TEXTAREA|INPUT|SELECT/.test(e.target.tagName);
// ---- telling the tower what to do: Ctrl+` anywhere, or ` with nothing open. Say it or type it ----
// It listens until you pause, and acts only when the whole sentence is a command. What it does can be undone, except sending.
let ear = null, spokenAt = 0; const ordering = () => !$('#order').hidden, tick_ = (e) => (e.code === 'Backquote' || e.key === '`') && !e.shiftKey && !e.metaKey && !e.altKey, hush = () => globalThis.speechSynthesis?.cancel();
const known = () => all.filter((v) => v.terminal && v.kind !== 'starting'), namesOf = (repo) => [tower.roomOf(repo).label, config.rooms[repo]?.short, repo.startsWith('room:') ? '' : repo], hints = () => { const near_ = known().find((v) => v.place === 'queue') ?? known()[0], sign = near_ && tower.roomOf(near_.repo).label; return hiring ? HINTS.hire : sel ? HINTS.thread : [...HINTS.tower.slice(0, 1), ...(sign ? [`open ${sign}`] : []), ...HINTS.tower.slice(1)]; };
const quoted = (L) => L.map((t) => `“${t}”`).join('  ');
function openOrder() { hush(); typeInto(false); if (holding) talk(false); const b = $('#ordertext'); $('#order').hidden = false; b.value = ''; says(''); $('#orderhint').textContent = `For example: ${quoted(hints())}`; b.focus(); listenOrder(); }
function closeOrder() { ear?.drop(); $('#order').hidden = true; const back = hiring ? $('#task') : sel ? desk : null; back ? back.focus({ preventScroll: true }) : document.activeElement?.blur?.(); }
function says(t, picks = []) { $('#ordersays').hidden = !t; $('#ordersays').textContent = t; $('#orderpicks').innerHTML = picks.map((v) => `<button type="button">${esc(place(v))}</button>`).join(''); $('#orderpicks').querySelectorAll('button').forEach((b, i) => { b.onclick = () => { closeOrder(); goTo(picks[i].id); }; }); }
const orderState = (t, on) => { $('#orderstate').textContent = t; $('#ordermic').textContent = on ? 'Stop (`)' : 'Talk (`)'; $('#ordermic').classList.toggle('live', !!on); };
const pauseFor = (t) => { const c = command(t); return !c ? 1600 : ['open', 'new', 'idea', 'jot', 'remind', 'later'].includes(c.do) ? 1300 : 600; }; // how long a silence ends it: more when you may still go on
async function listenOrder() {
  if (ear) return; const b = $('#ordertext'); let on = true, r = null, stream = null; const mine = ear = { stop: () => { on = false; r?.state === 'recording' ? r.stop() : off(); }, drop: () => { mine.gone = true; mine.stop(); off(); } }, off = () => { stream?.getTracks().forEach((t) => t.stop()); if (ear === mine) { ear = null; orderState('Tell the tower what to do'); } };
  says(''); b.value = ''; orderState('Getting ready…', true); try {
    if (!token) throw new Error('Type it here. Talking needs your key, and this demo runs without it.'); voice(new Blob([])).catch(() => {}); stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); if (!on) return off(); const parts = [], sound = () => new Blob(parts, { type: r.mimeType }); r = new MediaRecorder(stream);
    r.ondataavailable = (e) => e.data.size && parts.push(e.data); r.onstop = async () => { stream.getTracks().forEach((t) => t.stop()); if (mine.gone) return; orderState('One moment…', true); try { const { text } = await voice(sound(), 0, false, true); if (mine.gone) return; off(); if (!text) return says('Did not catch any words. Tap ` and try again.'); b.value = text; await give(text); } catch (e) { if (!mine.gone) { off(); says(e.message); } } };
    r.start(250); orderState('Listening…', true); let was = '', calm = Date.now(), n = 0; const from = calm;
    while (on && r.state === 'recording') { const t = Date.now(); if (parts.length > n) { n = parts.length; try { const h = await voice(sound(), 0, true, true); if (!on || mine.gone) return; if (h.text !== was) { was = h.text; calm = Date.now(); b.value = was; } } catch { /* the pass at the end says what is wrong */ } } if (was ? Date.now() - calm > pauseFor(was) : Date.now() - from > 9000) return mine.stop(); if (Date.now() - from > 30000) return mine.stop(); await new Promise((ok) => setTimeout(ok, Math.max(200, 250 - (Date.now() - t)))); }
  } catch (e) { if (mine.gone) return; off(); says(e.name === 'NotAllowedError' ? 'The browser blocked the microphone. Allow it for this page, or type it here.' : e.name === 'NotFoundError' ? 'No microphone found. You can type it here.' : e.message); }
}
async function give(text) { const c = command(text); if (!c) return says('That is not a command I know, so nothing happened.'); const no = await run(c, true); if (no === true || !ordering()) return; no ? says(no) : closeOrder(); }
// Does it. Gives back why not, in words for you, or nothing when it worked. True: the box has a question for you.
async function run(c, box) {
  const v = find(sel), need = () => 'Open a thread first. “Next” opens the first one that needs you.', shut = () => { if (box) closeOrder(); }; hush(); if (!$('#toast button')) $('#toast').hidden = true; if (hiring && $('#task').value.trim() && ['next', 'last', 'open', 'new', 'idea'].includes(c.do)) return 'The card for a new worker is still open. Say “start work” or “cancel” first.';
  switch (c.do) {
    case 'nothing': shut(); if (hiring) closeHire(); return; case 'stop': return;
    case 'help': return `You can also say: ${quoted(['undo', 'open …', 'new worker for …', 'add a project', 'park an idea about …', 'open the last one', 'full screen', 'show the terminal', 'clear'])}`;
    case 'next': { const q = line().filter((x) => x.id !== sel); if (!q.length) return v?.place === 'queue' ? 'No one else needs you.' : 'Nobody needs you right now.'; shut(); closeHire(); return next(); }
    case 'last': if (!find(last) || last === sel) return 'There is no thread to go back to.'; shut(); closeHire(); return select(last);
    case 'close': shut(); if (hiring) return closeHire(); return sel ? select(null) : undefined;
    case 'done': if (!v) return need(); if (!v.isOpen || !v.note?.need) return 'There is nothing to tick off in this thread.'; shut(); await finish('done'); return;
    case 'park': if (!v) return need(); if ($('#park').hidden) return v.kind === 'parked' ? 'It is parked already.' : 'They are still working, so there is nothing to park yet.'; shut(); await park(v); return;
    case 'later': if (!v) return need(); if (c.at) { shut(); await remindIn(v, c, true); return; } if ($('#later').hidden) return 'They are still working. Say when, like “later, tomorrow at 9”.'; shut(); if ($('#laters').hidden) laterMenu(); return;
    case 'remind': if (v) { shut(); await remindIn(v, c, true); return; } try { const { id } = await call('remind', { text: c.text || 'You asked to be reminded', until: c.at, repo: '' }); shut(); toast(`Reminder set for ${say(c.at)}${c.text ? `: ${c.text}` : ''}`, () => unpark(id, 'drop')); } catch (e) { return `Not set: ${e.message}`; } return;
    case 'jot': try { const { id } = await call('jot', { text: c.text, repo: '' }); shut(); toast(`Parked: ${c.text}`, () => unpark(id, 'drop')); } catch (e) { return `Not parked: ${e.message}`; } return;
    case 'send': case 'start': if (hiring) { shut(); return hireNow(); } if (!v) return need(); if (c.do === 'start') return 'There is nothing to start here.'; if (!$('#msg').value.trim()) return 'There is nothing in the reply box to send.'; shut(); return send();
    case 'clear': if (!v) return need(); if (!canClear(v)) return 'This thread can’t be cleared now.'; shut(); await clear([v.id]); return;
    case 'undo': { const b = $('#toast button'); if ($('#toast').hidden || !b || !['Undo', 'Bring back'].includes(b.textContent)) return 'There is nothing to undo any more.'; shut(); return b.click(); }
    case 'view': if (!v) return need(); shut(); return setTab(c.to); case 'full': if (!v) return need(); shut(); return setFull(c.to);
    case 'read': return readOut(v, shut);
    case 'project': shut(); openAdd(); return;
    case 'idea': shut(); openHire({ repo: '~kitchen' }); if (hiring && c.task) { put($('#task'), c.task); nameRow(); } return;
    case 'new': { const list = [...office.projects.map((p) => ({ id: p.repo, floor: namesOf(p.repo), own: [] })), ...[...homes.keys()].map((r) => ({ id: r, floor: namesOf(r), own: [] }))], hit = c.name ? seek(c.name, list) : []; if (c.name && hit.length !== 1) return hit.length ? `More than one project fits “${c.name}”. Say more of its name.` : `No project is called “${c.name}”.`; shut(); openHire(hit.length ? { repo: hit[0].id } : {}); if (hiring && c.task) { put($('#task'), c.task); nameRow(); } return; }
    case 'open': { const hit = seek(c.name, known().map((x) => ({ id: x.id, v: x, floor: namesOf(x.repo), own: [x.workspace, x.title, x.about] }))).map((x) => x.v), q = line(); if (!hit.length) return `No thread fits “${c.name}”.`;
      const one = hit.length === 1 || new Set(hit.map((x) => x.repo)).size === 1 ? [...hit].sort((a, b) => (q.includes(b) - q.includes(a)) || q.indexOf(a) - q.indexOf(b) || (a.age ?? 0) - (b.age ?? 0))[0] : null; if (!one) { if (!box) return `More than one thread fits “${c.name}”.`; says('Which one?', hit.slice(0, 6)); return true; } shut(); goTo(one.id); if (hit.length > 1) toast(`${tower.roomOf(one.repo).label} has ${hit.length} threads. ${q.includes(one) ? 'This one needs you' : 'This is the latest one'}.`); return; }
  }
}
// Read aloud by the computer's own voice. A voice that would send the words to a server is never used.
function readOut(v, shut) {
  const S = globalThis.speechSynthesis, mine = S?.getVoices().filter((x) => x.localService) ?? [], voice_ = mine.find((x) => x.default && x.lang.startsWith('en')) ?? mine.find((x) => x.lang.startsWith('en')); if (!voice_) return 'This browser has no voice of the computer’s own to read with.'; const dot = (t) => /[.!?]$/.test(t) ? t : `${t}.`;
  const due = here(dues).filter(isDue), q = line(), L = v ? [`${tower.roomOf(v.repo).label}, ${v.workspace}.`, live(v) ? 'Still working.' : v.kind === 'blocked' ? 'Paused mid-task.' : v.note?.headline ?? 'Nothing new.', ...(live(v) ? [] : v.note?.points ?? []), ...wantsOf(v).map((w, i, W) => `${W.length > 1 ? `${i + 1}. ` : ''}${w.text}`)] : [q.length + due.length ? `${some(q.length + due.length, 'thing')} ${q.length + due.length === 1 ? 'needs' : 'need'} you.` : 'Nobody needs you right now.', ...due.map((i) => `Reminder: ${i.text}`), ...q.slice(0, 5).map((x) => `${tower.roomOf(x.repo).label}: ${x.kind === 'blocked' ? 'paused mid-task' : x.note?.headline ?? recap(x)}`), ...(q.length > 5 ? [`And ${q.length - 5} more.`] : [])];
  shut(); for (const t of L) { const u = new SpeechSynthesisUtterance(dot(t.replace(/[`*_#]/g, ''))); u.voice = voice_; u.lang = voice_.lang; u.onend = L.at(-1) === t ? () => { if ($('#toast span')?.textContent === 'Reading aloud') $('#toast').hidden = true; } : null; S.speak(u); } toast('Reading aloud', hush, 'Stop');
}
globalThis.speechSynthesis?.getVoices(); // some browsers only fill the list after the first look
$('#order').onsubmit = (e) => { e.preventDefault(); const t = $('#ordertext').value; ear?.drop(); if (t.trim()) give(t); }; $('#ordertext').oninput = () => { ear?.drop(); says(''); }; $('#orderclose').onclick = closeOrder; $('#ordermic').onclick = () => ear ? ear.stop() : listenOrder();

addEventListener('keydown', (e) => { if ($('#shot').open || $('#alerts').open || $('#keys').open || $('#add').open) return; if (tick_(e) && e.ctrlKey && !ordering()) { e.preventDefault(); if (!e.repeat) openOrder(); return; } if (typeOn && e.key !== 'Escape' && !(holding && e.key === '`')) return termKey(e); if (ordering()) { if (e.key === 'Escape') { e.preventDefault(); closeOrder(); } else if (tick_(e) && (e.ctrlKey || ear || !$('#ordertext').value)) { e.preventDefault(); if (!e.repeat) ear ? ear.stop() : listenOrder(); } return; } if (tick_(e) && !(sel || hiring) && (!typing(e) || !e.target.value)) { e.preventDefault(); if (!e.repeat) openOrder(); return; }
  if (e.key === 'Escape' && (tower.cancelDrag() || hiring)) return closeHire(); if (e.key === 'Escape' && closeRoom()) return; if (e.key === 'Escape' && !$('#laters').hidden) { $('#laters').hidden = true; return; } if (e.key === 'Escape' && sel) return select(null); if (e.key === 'Escape' && managing) return manage(false); if (e.code === 'KeyV' && e.altKey && !e.ctrlKey && !e.metaKey && (sel || hiring)) { e.preventDefault(); if (!e.repeat) clipPicture(); return; } if ((e.code === 'Backquote' || e.key === '`') && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && (sel || hiring) && (holding || !typing(e) || !e.target.value)) { e.preventDefault(); if (!e.repeat) talk(!holding); return; } // in a box with words in it, ` is just a character
  if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase();
  if (e.repeat) return; if (k === '?') return $('#keys').showModal(); if (k === 'w' && !sel) { e.preventDefault(); return openHire({}); } if (hiring || !$('#room').hidden) return; if (k === 'a' && !sel) { e.preventDefault(); return openAdd(); } if (k === 'm' && !sel) return manage(!managing); if (k === 'n') next(); if (k === 'o' && !sel && find(last)) select(last); if (!sel) return; if (k === 'f') setFull(!full); if (k === 'q') showAsked(!askOpen); if (k === 't') setTab(tab === 'term' ? 'talk' : 'term'); if (k === 'b') setTab(tab === 'both' ? alone : 'both'); if (k === 'd') finish('done'); if (k === 'l') laterMenu(); if (k === 'p') park(find(sel)); if (k === 'r') { e.preventDefault(); $('#msg').focus(); } });

// ---- alerts: a message from your computer when someone starts to need you while you look at something else ----
const alerts = new Alerts(), trial = { level: 'off', sound: true }, Note = globalThis.Notification; let knows = isDemo, popup = null, chief = !navigator.locks; // knows: Orca has answered, so an empty tower is really empty. trial: the demo forgets your choice
navigator.locks?.request(isDemo ? `tower-demo-${crypto.randomUUID()}` : 'tower-alerts', () => { chief = true; return new Promise(() => {}); }); // with the tower open in two tabs, one of them speaks
function level() { return Note?.permission !== 'granted' ? 'off' : isDemo ? trial.level : levelOf(pref('alerts') ?? config.alerts); }
const loudly = () => isDemo ? trial.sound : (pref('alertsound') ?? '1') === '1';
const looking = () => { const now = !document.hidden && document.hasFocus(); if (isDemo) return now; if (now) pref('front', Date.now()); return now || Date.now() - (pref('front') ?? 0) < 35000; }; // here, or in another tab of the tower
const nameOf = (v) => `${config.rooms[v.repo]?.label ?? design(v.repo).label} / ${v.title ?? v.workspace}`;
function wanting() { // in every project, also when you show only one
  return [...dues.filter(isDue).map((i) => { const v = raw.find((a) => belongs(i, a)); return { key: `${i.id}|${i.until}`, id: `lot:${i.id}`, board: 'now', kind: 'remind', who: v ? nameOf(v) : i.repo ? config.rooms[i.repo]?.label ?? design(i.repo).label : '', text: i.text }; }),
    ...raw.map((a) => classify(a, config, used)).filter((v) => v.note && (v.place === 'queue' || v.kind === 'report')).map((v) => ({ key: `${v.session ?? v.id}|${v.note.sig ?? v.note.at}|${v.back ? v.note.laterUntil : ''}`, id: v.id, board: v.board, kind: v.kind, who: nameOf(v), text: v.kind === 'blocked' ? 'Paused mid-task' : (v.back && v.note.laterFor) || v.note.headline, urgent: v.urgent }))];
}
function tell() { if (!knows) return; const news = alerts.look(wanting(), level(), looking()); if (news && chief) announce(news.about, news.loud); }
function announce(about, loud) {
  const w = wording(about); if (!w) { popup?.close(); popup = null; return; }
  try { popup = new Note(w.title, { body: w.body, icon: portrait(about[0]), tag: isDemo ? 'tower-demo' : 'tower', renotify: loud, silent: !loud || !loudly(), requireInteraction: about.some((x) => x.urgent) }); const n = popup; n.onclick = () => { focus_(); n.close(); about.length === 1 ? goTo(about[0].id) : (closeHire(), next()); }; } catch (e) { console.error('No alert:', e.message); }
}
const focus_ = () => globalThis.focus();
function goTo(id) { closeHire(); closeRoom(); if (id.startsWith('lot:')) return openParked(id.slice(4)); if (!find(id) && focus) show(null); if (find(id)) select(id); }
function portrait({ id }) { const v = find(id), a = document.createElement('canvas'), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 96; g.imageSmoothingEnabled = false; g.fillStyle = '#2b2733'; g.fillRect(0, 0, 96, 96); if (v) { face(a, v); if (a.height === 33) g.drawImage(a, 6, 0, 84, 99); } else { tower.g && g.drawImage(clockFace(), 0, 0, 96, 96); } return c.toDataURL(); }
function clockFace() { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 12; const put = (f, x, y, w, h) => { g.fillStyle = f; g.fillRect(x, y, w, h); }; put('#f2b63c', 0, 0, 12, 12); put('#fffaf0', 2, 1, 8, 10); put('#fffaf0', 1, 2, 10, 8); put('#17141d', 5, 3, 1, 4); put('#17141d', 5, 6, 4, 1); return c; }
function openAlerts() {
  const now = level(), err = $('#alertserr'), say_ = (t, ask) => { err.hidden = !t; err.textContent = t ?? ''; $('#alertsask').hidden = !ask; }; $('#alertlevels').querySelectorAll('label').forEach((l) => l.remove()); $('#alertlevels').insertAdjacentHTML('beforeend', Object.entries(LEVELS).map(([k, t]) => `<label class="tick"><input type="radio" name="level" value="${k}" ${k === now ? 'checked' : ''}>${t}</label>`).join(''));
  const blocked = () => say_(!Note ? 'This browser has no alerts.' : Note.permission === 'denied' ? 'This browser blocks alerts from the tower. Press the icon to the left of the address, allow notifications, and reload the page.' : '', Note?.permission === 'default'), able = () => { $('#alertsound').disabled = $('#alerttry').disabled = Note?.permission !== 'granted'; $('#alertsound').checked = loudly(); };
  const allowed = async () => { if (Note && Note.permission === 'default') await Note.requestPermission(); blocked(); able(); return Note?.permission === 'granted'; };
  $('#alertlevels').onchange = async (e) => { const l = e.target.value; if (l !== 'off' && !await allowed()) { $('#alertlevels [value=off]').checked = true; return; } if (isDemo) trial.level = l; else if (l !== 'off' || Note?.permission === 'granted') pref('alerts', l); onState(); };
  $('#alertsound').onchange = (e) => { if (isDemo) trial.sound = e.target.checked; else pref('alertsound', e.target.checked ? '1' : '0'); }; $('#alerttry').onclick = () => announce([wanting()[0] ?? { id: '', who: 'The Tower', kind: 'decide', text: 'This is how an alert looks' }], true); blocked(); able(); $('#alerts').showModal();
}
for (const e of ['focus', 'blur']) addEventListener(e, () => { if (e === 'blur' && !isDemo) pref('front', 0); if (raw.length) tell(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && !isDemo) pref('front', 0); if (raw.length) tell(); });

const notice = (t) => { $('#notice').hidden = !t; $('#notice').textContent = t ?? ''; };
tower.covered = () => full && !!sel; await tower.load(); try { if (!isDemo) tower.pool = new Bench(JSON.parse(pref('bench'))); } catch { /* start with new faces */ }
// ---- getting in: your private link, or a one-time code, is swapped for the server's token. This browser then remembers the key. ----
// The key only goes to a server that proves it already knows it: while the tower is down, another program could answer on its port.
async function proven(key) {
  const hex = (b) => [...b].map((n) => n.toString(16).padStart(2, '0')).join(''), nonce = hex(crypto.getRandomValues(new Uint8Array(12))), bytes = (t) => new TextEncoder().encode(t), k = await crypto.subtle.importKey('raw', bytes(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mine = hex(new Uint8Array(await crypto.subtle.sign('HMAC', k, bytes(`tower:${nonce}`)))); return (await (await fetch(`/api/hello?nonce=${nonce}`)).json()).proof === mine;
}
async function unlock() {
  const h = new URLSearchParams(location.hash.slice(1)), ask = async (b) => { if (b.key && !await proven(b.key)) return false; const r = await fetch('/api/unlock', { method: 'POST', body: JSON.stringify(b) }); if (!r.ok) return false; const j = await r.json(); token = j.token; pref('key', j.key); return true; };
  if (h.has('key') || h.has('code')) { history.replaceState(null, '', location.pathname + location.search); if (await ask(h.get('code') ? { code: h.get('code') } : { key: h.get('key') })) return true; } return !!pref('key') && ask({ key: pref('key') });
}
function listen() {
  const es = new EventSource(`/api/events?token=${token}`); es.onmessage = (e) => { const d = JSON.parse(e.data); notice(d.error ? `Orca: ${d.error}` : d.problem); away = d.error; onState(d.agents, d.config, d); };
  es.onerror = () => { es.close(); notice('Lost the tower server. This page carries on by itself once it is back. To start it, run: npm run open'); const again = setInterval(async () => { try { const ok = await unlock(); clearInterval(again); if (ok) listen(); else lockedOut(); } catch { /* still away */ } }, 2000); };
}
function lockedOut() { notice(null); $('#locked').hidden = false; $('#lockkey').focus(); }
$('#locked').onsubmit = async (e) => { e.preventDefault(); const t = $('#lockkey').value.trim(); location.hash = `key=${t.split('key=').pop()}`; if (await unlock().catch(() => false)) { $('#locked').hidden = true; $('#lockkey').value = ''; listen(); } else $('#lockerr').hidden = false; };
const params = new URLSearchParams(location.search), inside = await unlock().catch(() => false); focus = params.get('project') || (isDemo ? null : pref('project')) || null;
if (isDemo) { const one = params.get('demo') === 'one'; config = original = demoConfig(await (await fetch('/office.config.json', { headers: { 'X-Office-Token': token ?? '' } })).json(), one); call = demo((a, left, lot) => onState(structuredClone(a), before ?? config, { office: demoOffice(config, one), left: structuredClone(left), lot: structuredClone(lot) }), one).call; }
else if (inside) listen(); else lockedOut();
globalThis.__tower = { tower, select, line, get views() { return views; }, get all() { return all; }, get sel() { return sel; } };
