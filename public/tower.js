// The tower: your penthouse on top, where agents who need you line up beside the priority board; one
// floor per project (small projects share one), where whoever has nothing open sleeps at their desk; and on the ground floor the
// kitchen, for whoever has no project: loose threads at its tables, and free agents (bench.js) ready to be hired. A floor
// where nothing is going on folds to a strip with its name and whoever is asleep there. People who change floor share one elevator (lift.js).
// You can drag a floor up or down (floors.js).
// Below the street is the parking lot (lot.js), once you park something: a van for each thing you will act on later.
import { Office, still, hash, toolIcon } from './office.js';
import { Lift } from './lift.js';
import { inKitchen, oldest, nearest } from './where.js';
import { Bench } from './bench.js';
import { faceFor, given } from './faces.js';
import { emblem } from './logos.js';
import { inOrder, share, landing, moved } from './floors.js';
const SLAB = 12, SIGN = 12, FH = 88, SHAFT = 64, CAR = 58, PITCH = 74, TOP = 22, GROUND = 16, MAXDESKS = 6, WALK = 62, STEP = 4, BOARD = 142, STRIP = 38, RAIL = 6, STAND = 30, LOT = 30, VAN = 34, BAY = 42, DOOR = 34; // STEP: pixels walked per frame, so feet do not slide
const EXTRA = { plus: ['.......', '...#...', '...#...', '.#####.', '...#...', '...#...', '.......'] };
// What people hold up when they want something from you. Words, because icons had to be guessed.
const SIGNS = { blocked: ['Input', '#ef5b4c', '#fff'], failed: ['Failed', '#ef5b4c', '#fff'], decide: ['Answer', '#f2b63c', '#241f2b'], act: ['To do', '#f2b63c', '#241f2b'], back: ['Back', '#f2b63c', '#241f2b'], report: ['CHECK', '#f2b63c', '#241f2b'], later: ['Later', '#e9e2d3', '#5d5668'], parked: ['Parked', '#2f6fd0', '#fff'], leaving: ['Bye', '#e9e2d3', '#5d5668'], ready: ['READY', '#bfe6c4', '#15331e'], quiet: ['QUIET', '#cfc8da', '#211b2b'] };
export const COLUMNS = [['now', 'Important'], ['next', 'Upcoming'], ['read', 'Needs feedback']];

export class Tower extends Office {
  kitchenHas(repo) { return inKitchen(repo, this.config); }
  // Is anything going on with this person? `stirring` is about where they are: a floor stays open until everyone has sat down.
  up(v) { return v.lit || v.fresh || v.kind === 'starting' || (v.kind === 'watching' && v.age < 36e5); }
  stirring(v) { const a = this.actors.get(v.id); return !!a && (!a.rest || !!a.carried || !!a.hold || !!a.air || (v.place === 'desk' && a.goal?.zone !== 'desk')); }
  visited() { const on = new Set(); for (const a of this.actors.values()) if (a.hold || (!a.rest && !a.carried && !a.air && a.stage !== 'in')) for (const k of this.rows?.[a.hold?.f ?? a.f] ?? []) on.add(k.slice(0, k.lastIndexOf('#'))); return on; }
  toggle(repo) { const row = this.rows?.findIndex((r) => r.some((k) => k.startsWith(`${repo}#`))) ?? -1; if (row < 0) return; this.opened = this.folded(row) ? repo : null; this.layout(); }
  folded(i) { return this.tall?.[i] === STRIP; } slab(i) { return this.folded(i) ? RAIL : SLAB; } ceil(i) { return this.bases[i] + this.slab(i) - this.tall[i]; }
  opened = null; outside = () => ({ ok: false, hint: '' }); moves = () => false; lift = new Lift(); leavers = new Map(); pool = new Bench(); turn = 0; rows = null; over = null;
  dues = []; // reminders, for the board: { id, repo, board }
  lot = []; vans = new Map(); // what you parked, oldest first, and where each van is now
  get bench() { return this.pool.people; }
  update(views, config) { this.config = config; this.pool.need(config.bench ?? ['claude', 'claude', 'codex']); super.update(views.filter((v) => !this.leavers.has(v.id)), config); }
  canDrag(id, x, y) { const a = this.actors.get(id); if (a?.air) return false; if (id?.startsWith?.('temp:')) return true; return !!a && a.v.kind !== 'starting' && !this.leavers.has(id) && Math.abs(x - a.x) < 14 && y < a.y + 3 && y > a.y - 54; }
  // Let go: they ride down and walk out of the street door. `stay` calls them back.
  leave(id) { const a = this.actors.get(id); if (!a) return; a.hold = null; this.leavers.set(id, { ...a.v, kind: 'leaving', place: 'door', board: null }); this.views = this.views.filter((v) => v.id !== id); this.layout(); }
  stay(id) { this.leavers.delete(id); this.release(id); }
  // A free agent is hired (or a placeholder becomes a real agent): same person, new name.
  adopt(from, to, ch) { const a = this.actors.get(from); if (a) { this.actors.delete(from); a.hold = null; a.bound = 0; a.ch = ch ?? a.ch; this.actors.set(to, a); } this.pool.take(from); }
  // Off their project: the same person without its shirt, carrying on from where they are (often still in the air). Returns their new name.
  free(v) { const a = this.actors.get(v.id), p = this.pool.add(v.type, a?.ch); this.adopt(v.id, p.id); const out = this.pool.crowded(); if (out) this.leavers.set(out.id, { ...out, place: 'door' }); return p.id; }
  dismiss(id) { const p = this.pool.take(id), a = this.actors.get(id); if (!p) return; if (a) a.hold = null; this.leavers.set(id, { ...p, place: 'door' }); this.layout(); }
  // The face of whoever is about to join a project: their own, unless someone there has it already.
  faceOn(repo, type, from) { const a = this.actors.get(from), ch = a && (type === 'claude') === a.ch < 11 ? a.ch : null; return faceFor({ id: from ?? repo, repo, type, ch }, [...this.actors.values()].filter((o) => o !== a)); }
  release(id) { const a = this.actors.get(id); if (a) { a.hold = null; a.bound = 0; this.assign(); } }
  layout() {
    this.noteCache = null;
    const box = this.c.parentElement, cw = box.clientWidth, ch = box.clientHeight; if (!cw || !ch || !this.config.rooms) return;
    const by = new Map(); for (const v of [...this.views].sort(oldest)) { if (!by.has(v.repo)) by.set(v.repo, []); by.get(v.repo).push(v); }
    const own = this.config.ownFloorFromThreads ?? 3, teams = [], loose = [], seen = this.visited(), wait = []; this.pend = [];
    const unit = (repo, part) => { const up = part.some((v) => this.up(v)), move = seen.has(repo) || part.some((v) => this.stirring(v)), held = this.opened === repo; if (up && held) this.opened = null; if (move && !up && !held) wait.push({ repo, part }); return { repo, k: 0, part, open: up || move || held || this.config.foldQuietFloors === false, held: held && !up }; };
    for (const [repo, vs] of by) if (this.kitchenHas(repo)) loose.push(...vs);
    for (const repo of new Set([...Object.keys(this.config.rooms), ...by.keys()])) { const vs = by.get(repo); if (!vs || this.kitchenHas(repo)) continue; vs.sort(nearest); teams.push({ ...unit(repo, vs), small: vs.length < own }); }
    const floors = share(inOrder(teams, this.config.fromTop)).flatMap((f, i, F) => { const [u] = f; if (u.small) return [Object.assign(f, { wide: f.length === 1 && i < F.length - 1 })]; // a small project between two big ones has the floor to itself
      const max = u.open ? MAXDESKS : 14; return Array.from({ length: Math.ceil(u.part.length / max) }, (_, k) => Object.assign([{ ...u, k: k * max, part: u.part.slice(k * max, (k + 1) * max) }], { wide: true })); });
    floors.push(Object.assign([{ repo: '~kitchen', k: 0, part: loose, open: true }], { wide: true })); // the kitchen is always open, and always the ground floor
    this.pend = wait; const strip = (f) => f.every((u) => !u.open), tall = this.tall = [FH, ...floors.map((f) => (strip(f) ? STRIP : FH))];
    const n = floors.length + 1, units = TOP + tall.reduce((a, b) => a + b, 0) + (this.ground = GROUND + LOT), spare = floors.some(strip) && !this.opened ? FH - STRIP : 0; // room to open one floor without everything changing size
    const s = Math.max(1.2, Math.min(2.4, ch / (units + spare), cw / (SHAFT + 500 + 40))), H = Math.ceil(Math.max(units, ch / s)), W = Math.floor(cw / s), looks = floors.map((f) => f.map((u) => { const r = this.roomOf(u.repo); return u.repo === '~kitchen' ? u.repo : [u.repo, u.part.length, r.color, r.label, r.star, r.logo, r.floor, r.wall]; }));
    const geo = JSON.stringify([W, H, s, this.ground, tall, looks, loose.length, this.bench.length]), changed = geo !== this.geo; if (changed && this.geo && this.bg && !still.matches && this.c.width) { const o = document.createElement('canvas'); o.width = this.c.width; o.height = this.c.height; o.getContext('2d').drawImage(this.c, 0, 0); this.ghost = { c: o, t: performance.now() }; } // the old view fades into the new one
    Object.assign(this, { s, H, W }); const px = `${Math.round(H * s)}px`; if (this.c.style.height !== px) this.c.style.height = px;
    const dpr = devicePixelRatio || 1; for (const [c, w, h] of [[this.w, W, H], [this.c, Math.round(W * s * dpr), Math.round(H * s * dpr)]]) if (c.width !== w || c.height !== h) { c.width = w; c.height = h; this.due = true; } // setting a size wipes the picture, so only when it changes, and then draw at once
    const IW = this.IW = Math.min(620, W - SHAFT - 44), x0 = this.x0 = Math.round((W - SHAFT - IW) / 2), was = this.in0, in0 = this.in0 = x0 + SHAFT; this.liftX = x0 + SHAFT / 2 - 1;
    this.G = H - this.ground; this.bases = []; let y = this.G; for (let i = n - 1; i >= 0; i--) { this.bases[i] = y - this.slab(i); y -= tall[i]; } this.top0 = y; const base = (i) => this.bases[i];
    const before = this.spots ?? new Map(); this.spots = new Map(); this.suites = []; this.vacant = null;
    const bunks = (x, w, fi, part, row) => { const p = Math.min(26, (w - Math.min(150, w * .42) - 44) / Math.max(1, part.length)); part.forEach((v, i) => this.spots.set(v.id, { x: x + w - 42 - (part.length - i - .5) * p - 15, y: base(fi), fi, w: p, row, strip: true })); };
    floors.forEach((f, k0) => { const fi = k0 + 1, wide = !!f.wide, flat = strip(f), w = wide ? IW : Math.floor(IW / 2); f.forEach((u, k) => { const x = in0 + k * w, own = k ? IW - w : w; if (u.repo === '~kitchen') { this.kitchen = { x, w: own, fi }; return; }
      const room = this.roomOf(u.repo), pitch = wide ? Math.max(PITCH, Math.min(104, Math.floor((w - 170) / u.part.length))) : PITCH, left = Math.max(6, Math.min(58, w - u.part.length * pitch - 58)); this.suites.push({ ...room, ...u, x, w: own, fi, pitch, strip: flat, desksAt: x + left });
      if (flat) bunks(x, own, fi, u.part, u.repo); else u.part.forEach((v, i) => this.spots.set(v.id, { x: x + left + i * pitch, y: base(fi), fi, w: pitch, row: u.repo })); });
      if (!wide && f.length === 1) this.vacant = { x: in0 + w, w: IW - w, fi, strip: flat }; });
    this.pf = 0; this.gf = n - 1; this.kf = this.kitchen.fi; this.boardAt = IW > 400 ? in0 + IW - BOARD - 8 : null; this.bossX = (this.boardAt ?? in0 + IW) - 52;
    { const k = this.kitchen, side = 102 + DOOR, wide = side + this.bench.length * STAND + (Math.ceil(loose.length / 2) - 1) * 90; this.stand = k.x + (156 + wide <= k.w ? 156 : 58); const room = k.w - side - this.standAt(this.bench.length) + k.x; this.tables = Math.max(1, Math.min(1 + Math.floor(room / 90), Math.ceil(loose.length / 2))); this.tableGap = Math.min(104, room / Math.max(1, this.tables - 1)); this.tableX = (i) => Math.round(k.x + k.w - DOOR - 54 - i * this.tableGap); } // free agents stand past the counter, or in front of it when tables need the room; tables fill up from the street door
    loose.forEach((v, i) => { const t = (i >> 1) % this.tables, side = i % 2, more = Math.floor(i / 2 / this.tables) * 12; this.spots.set(v.id, { x: this.tableX(t) + (side ? 34 - more : -34 - more) - 15, t, more, y: base(this.kf), fi: this.kf, table: true, flip: !!side }); });
    for (const [id, p] of this.spots) { const o = before.get(id); p.sx = o && o.fi === p.fi && o.row === p.row && was === in0 && !o.strip === !p.strip ? o.sx : p.x; } // desks slide over to make room
    const rows = [['penthouse'], ...floors.map((f) => f.map((u) => `${u.repo}#${u.k}`))];
    if (changed) { const old = this.rows, now = (f) => { const i = rows.findIndex((r) => r.some((k) => old?.[f]?.includes(k))); return i >= 0 ? i : Math.max(0, Math.min(n - 1, f + n - (old?.length ?? n))); }, x = (v) => Math.max(in0 + 8, Math.min(in0 + IW - 8, v + in0 - (was ?? in0)));
      for (const a of this.actors.values()) { a.f = now(a.f); if (a.air) this.beside(a); else if (a.stage !== 'in') a.x = x(a.x); if (a.rest) a.key = undefined; if (a.hold) a.hold = { f: now(a.hold.f), x: x(a.hold.x) }; } // people on the move keep going; the rest move with their floor
      if (this.lift.pos !== null) this.lift.pos = Math.max(0, Math.min(n - 1, this.lift.pos + n - (old?.length ?? n))); this.geo = geo; this.bg = null; }
    this.rows = rows; this.assign();
  }
  standAt(i) { return this.stand + i * STAND; } // where free agents wait in the kitchen
  target(v) {
    const seat = this.spots.get(v.id), hold = this.actors.get(v.id)?.hold; if (hold) return { ...hold, zone: 'placed', face: 'front' };
    if (v.place === 'door') return { x: this.in0 + this.IW - 13, f: this.gf, zone: 'door', face: 'front' };
    if (this.actors.get(v.id)?.bound > Date.now()) return { x: this.standAt(this.bench.length), f: this.kf, zone: 'bench', face: 'front' }; // on the way to the kitchen while their session is being closed
    if (v.place === 'bench') return { x: this.standAt(this.bench.indexOf(v)), f: this.kf, zone: 'bench', face: 'front', act: hash(v.id) % 3 ? undefined : 'coffee' };
    if (v.place === 'queue') { const from = this.bossX - 66, gap = this.gap, room = Math.max(1, Math.floor((from - this.in0 - 14) / gap)); return { x: from - (v.queue % room) * gap - Math.floor(v.queue / room) * 12, f: this.pf, zone: 'penthouse', face: 'front' }; }
    return { x: seat.x + 15, f: seat.fi, zone: 'desk', face: 'seat' };
  }
  assign() {
    this.gap = Math.max(29, Math.min(60, (this.bossX - 66 - this.in0 - 14) / Math.max(1, this.views.filter((v) => v.place === 'queue').length))); // people in line spread out while there is room
    const all = [...this.views, ...this.bench, ...this.leavers.values()], live = new Set(all.map((v) => v.id)); for (const id of this.actors.keys()) if (!live.has(id)) this.actors.delete(id);
    for (const v of all.sort((a, b) => (given(a) === null) - (given(b) === null) || oldest(a, b))) { let a = this.actors.get(v.id); const t = this.target(v), fresh = !a;
      if (!a) { const ch = faceFor(v, [...this.actors.values()]); if (v.kind === 'temp') v.ch = ch; // whoever has a face already goes first, so nobody is given the same one
        a = { ch, x: t.x, f: t.f, stage: null, rest: false }; this.actors.set(v.id, a); }
      const key = `${t.f},${t.x}`, enters = fresh && v.enters; if (enters) Object.assign(a, { f: this.gf, x: this.in0 + this.IW - 14 }); // the next free agent comes in from the street
      if (a.key !== key && !a.carried && !a.air) { if (still.matches || (fresh && !enters) || (a.key === undefined && a.rest && a.goal.zone === t.zone) || (a.rest && a.goal.zone === 'desk' && t.zone === 'desk' && a.f === t.f)) Object.assign(a, { f: t.f, x: t.x, stage: null, rest: true, face: t.face }); else a.rest = false; a.key = key; }
      a.goal = t; a.v = v; a.repo = v.repo; a.y ??= this.bases[a.f]; }
  }
  move(dt) {
    if (!this.bases) return; const loose = [...this.actors.values()].filter((a) => !a.carried), A = loose.filter((a) => !a.air), slide = Math.min(1, dt * 9), lines = [], riders = [];
    const walk = (a, x) => { const d = x - a.x, s = WALK * dt; if (Math.abs(d) <= s) { a.x = x; return a.walk = false; } a.x += Math.sign(d) * s; a.gone = (a.gone ?? 0) + s; a.face = d > 0 ? 'right' : 'left'; return a.walk = true; };
    for (const p of this.spots.values()) p.sx = Math.abs(p.x - p.sx) < .5 ? p.x : p.sx + (p.x - p.sx) * slide;
    { const bays = this.bays(), was = this.vans; this.vans = new Map(bays.map(({ i, x }) => { const at = still.matches || !this.lotSeen ? x : was.get(i.id) ?? this.in0 + this.IW + 8; return [i.id, Math.abs(x - at) < .5 ? x : at + (x - at) * Math.min(1, dt * 4)]; })); this.lotSeen = true; } // a new one drives in from the right
    this.lift.stretch = (p, d) => { const i = Math.max(0, Math.min(this.bases.length - 2, d < 0 ? Math.ceil(p) - 1 : Math.floor(p))); return FH / (this.bases[i + 1] - this.bases[i]); }; this.lift.step(dt, A, this.gf); { const p = this.lift.pos, i = Math.min(this.bases.length - 2, Math.floor(p)); this.carY = this.bases[i] + (this.bases[i + 1] - this.bases[i]) * (p - i); }
    if (this.pend.length && (this.sinceSat = (this.sinceSat ?? 0) + dt) > 1.2) { this.sinceSat = 0; const on = this.visited(); if (this.pend.some((u) => !on.has(u.repo) && !u.part.some((v) => this.stirring(v)))) this.layout(); } // everyone has sat down: fold it
    for (const a of A.sort((a, b) => (a.turn ?? 0) - (b.turn ?? 0))) {
      if (a.stage === 'in') { riders.push(a); continue; }
      const floor = this.bases[a.f]; a.y = a.falls && a.y < floor ? Math.min(floor, a.y + 380 * dt) : floor; if (a.y === floor) a.falls = false;
      if (a.f === a.goal.f) { a.stage = null; if (a.rest) { a.walk = false; if (a.goal.zone === 'desk') a.x = this.spots.get(a.v.id)?.sx + 15; a.face = a.goal.face; } else if (!walk(a, a.goal.x)) { a.rest = true; a.face = a.goal.face; } continue; }
      if (!a.stage) { a.stage = 'hail'; a.turn = ++this.turn; a.rest = false; } // needs the elevator: walk to the door and line up
      const i = lines[a.f] = (lines[a.f] ?? -1) + 1; if (!walk(a, this.in0 + 14 + i * 16)) { a.stage = 'wait'; a.face = 'front'; } a.near = a.x < this.in0 + 90; }
    for (const [id, v] of this.leavers) { const a = this.actors.get(id); if (!a || (a.rest && a.goal.zone === 'door')) { this.leavers.delete(id); this.actors.delete(id); } }
    for (const a of loose) if (a.air) this.float(a, dt, walk);
    riders.forEach((a, i) => { a.set = !walk(a, this.liftX + (i - (riders.length - 1) / 2) * 12); if (a.set) a.face = 'front'; a.y = this.carY; });
  }
  // ---- dropped outside: they parachute to the street and walk in at the nearest end of the ground floor ----
  outAt(x) { const L = this.x0 - 9, R = this.in0 + this.IW + 9; return x >= 0 && x <= this.W && (x < L || x > R) ? { out: true, side: x < L ? -1 : 1 } : null; }
  beside(a) { const { side } = a.air, edge = side < 0 ? this.x0 - 30 : this.in0 + this.IW + 30; a.air.to = Math.max(16, Math.min(this.W - 16, side < 0 ? Math.min(a.x, edge) : Math.max(a.x, edge))); a.air.x = Math.max(6, Math.min(this.W - 6, a.air.x)); a.f = this.gf; }
  float(a, dt, walk) {
    const q = a.air, street = this.G + 3, door = q.side < 0 ? this.in0 + 14 : this.in0 + this.IW - 13; q.t += dt; a.walk = false; a.face = 'front';
    if (q.p === 'fall') { if (!q.open && q.t > .3 && street - a.y > 90) q.open = q.t; q.v = q.open ? q.v + (125 - q.v) * Math.min(1, dt * 7) : q.v + 520 * dt; a.y += q.v * dt; q.x += (q.to - q.x) * Math.min(1, dt * 1.5); a.x = q.x + (q.open ? Math.sin((q.t - q.open) * 1.9) * 7 : 0); if (a.y >= street) { a.y = street; q.p = 'land'; q.t = 0; } }
    else if (q.p === 'land') { if (q.t > (q.open ? .7 : .25)) q.p = 'walk'; }
    else if (q.p === 'walk') { if (!walk(a, door)) q.p = 'step'; }
    else { a.y = Math.max(this.bases[this.gf], a.y - 70 * dt); if (a.y === this.bases[this.gf]) { a.air = null; a.key = undefined; a.rest = false; a.f = this.gf; this.assign(); } }
  }
  // A canopy in the project's colours, with its emblem.
  canopy(v) {
    const color = v.kind === 'temp' ? '#b9bdc9' : this.roomOf(v.repo).color, k = v.kind === 'temp' ? 'temp' : `${v.repo}|${color}`; this.chutes ??= new Map(); if (this.chutes.has(k)) return this.chutes.get(k);
    const c = document.createElement('canvas'), w = 61, h = 25; c.width = w; c.height = h; const g = c.getContext('2d'), at = (x, y) => { const X = (x - 30) / 29.5, Y = (h - 1 - y) / (h - 1); if (X * X + Y * Y > 1) return null; const n = Math.min(4, Math.floor(x / 12.2)), low = h - 1 - Math.round(3 * Math.sin(Math.PI * ((x - n * 12.2) / 12.2))); return y > low ? null : n; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = at(x, y); if (n === null) continue; const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => at(x + i, y + j) === null); g.fillStyle = edge ? '#17141d' : n % 2 ? (y < 8 ? '#fffaf0' : '#ded6c8') : this.shade(color, y < 8 ? 1.12 : .95); g.fillRect(x, y, 1, 1); }
    if (v.kind !== 'temp') g.drawImage(this.logo(v.repo), 25, 7); this.chutes.set(k, c); return c;
  }
  chute(v, a) {
    const q = a.air; if (!q?.open || (q.p !== 'fall' && q.p !== 'land')) return; const { g } = this, c = this.canopy(v), up = q.p === 'fall' ? Math.min(1, (q.t - q.open) / .3) : Math.max(0, 1 - q.t / .7), w = Math.round(61 * (q.p === 'fall' ? .3 + .7 * up : 1)), h = Math.max(2, Math.round(25 * up)), x = Math.round(a.x), y = Math.round(a.y) - (q.p === 'fall' ? 68 : Math.round(68 * up)), hand = Math.round(a.y) - 30;
    if (y < hand) { g.fillStyle = '#d9d3e5'; for (const k of [-.46, -.2, .2, .46]) { const X = x + k * w, to = x + Math.sign(k) * 7, n = Math.max(1, hand - y); for (let i = 0; i <= n; i++) g.fillRect(Math.round(X + (to - X) * i / n), y - 2 + i, 1, 1); } } g.drawImage(c, x - (w >> 1), y - h, w, h);
  }
  // ---- the parking lot: a van for each thing you parked, in the colours of its project ----
  bays() { if (!this.lot.length || !this.bases) return []; const from = this.x0 + 74, most = Math.floor((this.in0 + this.IW - from) / BAY), n = this.lot.length > most ? most - 1 : most; return this.lot.slice(0, Math.max(0, n)).map((i, k) => ({ i, x: from + k * BAY })); }
  van(repo) {
    const r = repo ? this.roomOf(repo) : { color: '#b9bdc9', logo: 'bulb', label: 'Idea' }, k = `${r.color}|${r.logo ?? r.label}`; this.fleet ??= new Map(); if (this.fleet.has(k)) return this.fleet.get(k);
    const c = document.createElement('canvas'); c.width = VAN; c.height = 20; const g = c.getContext('2d'), put = (color, ...at) => { g.fillStyle = color; g.fillRect(...at); }, dark = '#17141d';
    put(dark, 1, 0, 25, 17); put(dark, 0, 1, 31, 16); put(dark, 31, 8, 2, 9); put(dark, 33, 10, 1, 6); put(r.color, 1, 1, 24, 14); put(r.color, 25, 2, 5, 13); put(r.color, 30, 9, 3, 6); put(this.shade(r.color, 1.25), 1, 1, 24, 1); put(this.shade(r.color, .68), 1, 13, 32, 2); put(dark, 23, 2, 1, 11);
    put('#bfe3f2', 25, 3, 5, 5); put('#e9f7fd', 26, 3, 2, 2); put('#ffe9a8', 31, 10, 2, 2); put('#ef3b2c', 1, 9, 1, 3); for (const x of [4, 23]) { put(dark, x, 13, 7, 7); put('#8f889c', x + 2, 15, 3, 3); } g.drawImage(repo ? this.logo(repo) : emblem(r, this.shade(r.color, .42)), 7, 1); this.fleet.set(k, c); return c;
  }
  vanURL(repo) { return this.van(repo).toDataURL(); }
  // The parking sign, over someone who has something parked while they are busy with something else.
  badge(x, y) { x = Math.round(x); y = Math.round(y); this.rect('#17141d', x - 1, y - 1, 11, 11); this.rect('#2f6fd0', x, y, 9, 9); this.g.fillStyle = '#fff'; ['###.', '#..#', '###.', '#...', '#...'].forEach((r, j) => [...r].forEach((c, i) => c === '#' && this.g.fillRect(x + 3 + i, y + 2 + j, 1, 1))); }
  // ---- picking someone up and putting them down on a floor ----
  spotAt(x, y) {
    const f = this.bases.findIndex((b, i) => y > this.ceil(i) && y <= b + this.slab(i)); if (f < 0 || x < this.in0 || x > this.in0 + this.IW) return null; const top = this.ceil(f), h = this.bases[f] - top, flat = this.folded(f), inside = (r) => r && r.fi === f && x >= r.x && x < r.x + r.w;
    const u = this.suites.find(inside); if (u) return { f, x, at: u.x, w: u.w, top, h, repo: u.repo, label: u.label, desk: !flat && Math.min(u.desksAt + u.part.length * u.pitch, u.x + u.w - PITCH - 4) };
    if (inside(this.vacant)) return { f, x, at: this.vacant.x, w: this.vacant.w, top, h, repo: null, label: 'any project', desk: !flat && this.vacant.x + 58 };
    return inside(this.kitchen) ? { f, x, at: this.kitchen.x, w: this.kitchen.w, top, h, repo: '~kitchen', label: 'the kitchen' } : null;
  }
  doorAt(x, y) { const b = this.bases[this.gf], at = this.in0 + this.IW - 46; return y > b - FH + SLAB && x > at && x < this.in0 + this.IW + 20 ? { f: this.gf, x, at, w: 46, top: b - FH + SLAB, h: FH - SLAB, door: true } : null; }
  // ---- picking up a floor: by its sign, or by anything on it that is not a person or a button ----
  hoist = null; // the floor in your hand: its project, and where the pointer is
  floorAt(id, x, y) { if (id && !/^(row|sign):/.test(id) && !this.spots.has(id)) return null; const u = this.suites?.find((r) => x >= r.x && x < r.x + r.w && y > this.ceil(r.fi) && y <= this.bases[r.fi] + this.slab(r.fi)); return u && this.suites.some((r) => r.repo !== u.repo) ? u.repo : null; }
  boxes() { const by = new Map(); for (const u of this.suites) { const b = by.get(u.repo), bottom = this.bases[u.fi] + this.slab(u.fi); if (b) b.bottom = bottom; else by.set(u.repo, { repo: u.repo, small: u.small, x: u.x, w: u.w, top: this.ceil(u.fi), bottom }); } return [...by.values()]; }
  heldAt() { return (this.hoist.clientY - this.c.getBoundingClientRect().top) / this.s; } // measured again each time, because the tower may scroll under your hand
  nudgeAt(clientY) { const r = this.c.parentElement.getBoundingClientRect(); this.nudge = clientY < r.top + 50 ? -14 : clientY > r.bottom - 50 ? 14 : 0; }
  drag(id, x, y, clientY) { if (id.startsWith('floor:')) { this.hoist = { repo: id.slice(6), x, clientY }; return this.nudgeAt(clientY); } const a = this.actors.get(id); if (!a) return; Object.assign(a, { carried: true, rest: false, stage: null, hold: null, x, y: y + 26, face: 'front' }); this.held = a.v.kind === 'temp' ? null : id; const on = this.held && !this.moves(a.v) ? null : this.spotAt(x, y); this.over = this.outAt(x) ?? this.doorAt(x, y) ?? (this.held && on?.repo === '~kitchen' ? null : on); this.nudgeAt(clientY); }
  drop(id, cancel) {
    if (id.startsWith('floor:')) { const B = this.boxes(), h = this.hoist, to = cancel || !h ? null : landing(B, h.repo, h.x, this.heldAt()); this.hoist = null; this.nudge = 0; return to && { fromTop: moved(this.config.fromTop ?? [], B.map((b) => b.repo), h.repo, to.to, to.after) }; }
    const a = this.actors.get(id), o = cancel ? null : this.over; this.over = this.held = null; this.nudge = 0; if (!a) return null; a.carried = false; a.falls = true; a.key = undefined;
    if (o?.out) { a.bound = this.outside(a.v).ok ? Date.now() + 30000 : 0; a.falls = false; a.f = this.gf; if (!still.matches) { a.air = { p: 'fall', t: 0, v: 0, open: 0, side: o.side, x: a.x }; this.beside(a); } this.assign(); return o; }
    a.f = this.bases.reduce((b, y, i) => Math.abs(y - a.y) < Math.abs(this.bases[b] - a.y) ? i : b, 0); a.x = Math.max(this.in0 + 12, Math.min(this.in0 + this.IW - 12, a.x)); if (o) a.hold = { f: o.f, x: Math.max(o.at + 14, Math.min(o.at + o.w - 14, a.x)) }; if (o && this.folded(o.f)) this.layout(); else this.assign(); return o;
  }
  static() { // everything that does not move, drawn once per layout
    const g0 = this.g, c = document.createElement('canvas'); c.width = this.W; c.height = this.H; this.g = c.getContext('2d'); this.g.imageSmoothingEnabled = false; const { g, W, H, G, x0, in0, IW, top0, paint: P } = this;
    const k = Math.max(W / 768, G / 447), hr = new Date().getHours(), view = (y = G - 447 * k) => { g.drawImage(this.sky, (W - 768 * k) / 2, y, 768 * k, 512 * k); if (hr >= 20 || hr < 6) this.rect('rgba(8,8,40,.42)', 0, 0, W, H); };
    view(); this.rect(P.ground, 0, G + 6, W, H);
    { const x = x0 - 3, w = SHAFT + IW + 6, y = G + 8, h = LOT - 2; this.rect(P.outline, x - 2, y - 2, w + 4, h + 4); this.rect(P.parking, x, y, w, h); this.rect(P.parkingTop, x, y, w, 2); this.rect(P.parkingCurb, x, y + h - 5, w, 5); for (let i = this.x0 + 71; i < in0 + IW - 2; i += BAY) this.rect(P.parkingLines, i, y + h - 9, 1, 9); }
    if (x0 > 60) { this.spr('t.tree', x0 / 2 - 4, G + 3); this.spr('t.lamp', x0 - 20, G + 3); this.spr('t.tree', W - x0 / 2 + 8, G + 3); this.spr('t.lamp', W - x0 + 22, G + 3); }
    this.rect(P.outline, x0 - 5, top0 - 6, SHAFT + IW + 10, G - top0 + 8); this.rect(P.ledge, x0 - 9, top0 - 10, SHAFT + IW + 18, 6); this.rect(P.ledgeEdge, x0 - 9, top0 - 10, SHAFT + IW + 18, 1);
    const roof = this.map['t.roof']; if (roof) { const l = x0 - 9, w = SHAFT + IW + 18; g.save(); g.beginPath(); g.rect(l, 0, w, H); g.clip(); for (let x = l; x < l + w; x += roof[2]) this.spr('t.roof', x + roof[2] / 2, top0 - 10); g.restore(); }
    else { this.rect(P.roof, x0 + 18, top0 - 18, 46, 8); this.rect(P.roof, in0 + IW - 60, top0 - 16, 30, 6); this.rect(P.mast, in0 + IW - 100, top0 - 22, 1, 12); }
    this.rect(P.shaft, x0, top0, SHAFT - 3, G - top0); for (let y = top0; y < G; y += 22) this.rect(P.shaftLines, x0 + 2, y, SHAFT - 7, 2); for (const x of [-9, 8]) this.rect(P.rails, this.liftX + x, top0, 1, G - top0);
    const shell = (x, w, base, color, wall, floor) => { const y = base - FH + SLAB; this.rect(this.shade(color, .95), x, y, w, SIGN); this.rect(this.shade(color, .6), x, y + SIGN - 1, w, 1); this.rect(wall, x, y + SIGN, w, FH - SLAB - SIGN); return y + SIGN; };
    const flat = (r, color, logo) => { const y = this.ceil(r.fi), h = this.bases[r.fi] - y; this.rect(this.shade(color, .3), r.x, y, r.w, h); for (let x = r.x + 14; x < r.x + r.w - 4; x += 28) this.rect(this.shade(color, .26), x, y, 2, h); this.rect(this.shade(color, .62), r.x, y, r.w, 1); this.rect(this.shade(color, .85), r.x, y, 4, h); if (logo) g.drawImage(logo, r.x + 8, y + Math.round(h / 2) - 5); if (r.x > in0) this.rect(P.outline, r.x - 2, y, 4, h); };
    for (const u of this.suites) { if (u.strip) { flat(u, u.color, this.logo(u.repo)); continue; } const b = this.bases[u.fi], y = shell(u.x, u.w, b, u.color, this.shade(u.color, .5)); for (let x = u.x + 14; x < u.x + u.w - 4; x += 28) this.rect(this.shade(u.color, .45), x, y, 2, FH - SLAB - SIGN); this.rect(this.shade(u.color, .34), u.x, b - 5, u.w, 5); g.drawImage(this.logo(u.repo), u.x + 3, y - SIGN); this.decorate(u, b, y); if (u.x > in0) this.rect(P.outline, u.x - 2, y - SIGN, 4, FH - SLAB); }
    if (this.vacant?.strip) flat(this.vacant, P.empty); else if (this.vacant) { const v = this.vacant, b = this.bases[v.fi], y = shell(v.x, v.w, b, P.empty, P.emptyWall); for (let x = v.x + 14; x < v.x + v.w - 4; x += 28) this.rect(P.emptyLines, x, y, 2, FH - SLAB - SIGN); this.rect(P.outline, v.x - 2, y - SIGN, 4, FH - SLAB); this.spr('t.salesign', v.x + v.w / 2, b); this.rect('rgba(9,7,26,.45)', v.x + 2, y, v.w - 2, FH - SLAB - SIGN); }
    { const { x: kx, w: kw } = this.kitchen, b = this.bases[this.kf], y = shell(kx, kw, b, P.kitchen, P.kitchenWall); for (let j = 0; j < 5; j++) for (let x = kx + (j % 2) * 8; x < kx + kw - 7; x += 16) this.rect(P.kitchenTiles, x, y + j * 8, 8, 8); this.rect(P.boards, kx, b - 5, kw, 5);
      const end = this.tableX(this.tables - 1) - 56; for (let x = kx + 130; x < kx + kw - 36 - DOOR; x += 124) this.spr('window', x, b - 25); if (kx + 36 < end) this.spr('t.fridge', kx + 22, b); if (kx + 108 < end) this.spr('t.counter', kx + 72, b); if (kx + 124 < end) this.spr('t.plant', Math.min(end - 14, kx + 126), b); if (kx > in0) this.rect(P.outline, kx - 2, y - SIGN, 4, FH - SLAB); }
    this.rect(P.door, in0 + IW - 22, this.bases[this.gf] - 48, 20, 43); this.rect(P.doorGlass, in0 + IW - 20, this.bases[this.gf] - 46, 16, 41); this.rect(P.doorShine, in0 + IW - 18, this.bases[this.gf] - 44, 4, 37); this.rect(P.doorHandle, in0 + IW - 8, this.bases[this.gf] - 26, 2, 6); // street door
    this.penthouse(shell, (y) => view(y - 345 * k)); // the city as seen from up here
    this.bases.forEach((b, i) => { this.rect(P.slab, in0 - 3, b, IW + 3, this.slab(i)); this.rect(P.slabEdge, in0 - 3, b, IW + 3, 1); });
    this.g = g0; this.bg = c;
  }
  // Your floor: glass to the skyline, a walnut wall behind the desk and the priority board.
  penthouse(shell, view) {
    const { g, in0, IW, paint: P } = this, b = this.bases[this.pf], y = shell(in0, IW, b, P.penthouse, P.penthouseWall), h = FH - SLAB - SIGN, wood = this.bossX - 48;
    g.save(); g.beginPath(); g.rect(in0, y, wood - in0, h - 5); g.clip(); view(y + h); this.rect('rgba(255,214,150,.07)', in0, y, wood - in0, h); g.restore();
    for (let x = in0; x < wood; x += 46) this.rect(P.windowFrames, x, y, 2, h); this.rect(P.windowFrames, in0, y + 17, wood - in0, 1); this.rect(P.brass, in0, y, IW, 1);
    for (let x = wood; x < in0 + IW; x += 22) { const w = Math.min(21, in0 + IW - x); this.rect(P.panels, x, y, w, h); if (w > 6) this.rect(P.panelsLight, x + 2, y + 3, w - 4, h - 11); } this.rect(P.brass, wood, y, 2, h);
    this.rect(P.penthouseFloor, in0, b - 5, IW, 5); this.rect(P.brass, in0, b - 5, IW, 1); this.rect(P.carpet, this.bossX - 200 > in0 ? this.bossX - 200 : in0 + 30, b - 4, Math.min(250, this.bossX + 50 - in0 - 30), 4);
    const L = [['olive', 52], ['lounge', 116], ['globe', 178], ['fireplace', 232], ['aquarium', 284]], end = this.bossX - 58; for (const [n, x] of L) if (in0 + x + this.map[`t.${n}`][2] / 2 < end) this.spr(`t.${n}`, in0 + x, b);
    g.save(); g.beginPath(); g.rect(in0, y + 1, IW, h); g.clip(); for (let x = in0 + 84; x < end - 10; x += 128) this.spr('t.chandelier', x, y + this.map['t.chandelier'][3] - 9); g.restore();
    if (this.boardAt) { const x = this.boardAt, w = BOARD; this.rect(P.boardFrame, x - 3, y + 2, w + 6, 50); this.rect(P.brass, x - 2, y + 3, w + 4, 48); this.rect(P.board, x, y + 5, w, 44); for (const i of [1, 2]) this.rect(P.boardLines, x + Math.round(w * i / 3), y + 7, 1, 38); this.rect(P.boardLines, x + 2, y + 16, w - 4, 1); }
  }
  // The board's notes: one per thread, in its project's colour, in the same order as the panel. A reminder is a small clock.
  pinnedTo(key) { const due = this.dues.filter((d) => d.board === key).map((d) => ({ id: d.id, v: { ...d, clock: true, seen: key !== 'now' } })), them = this.views.filter((v) => v.board === key).sort((a, b) => a.order - b.order).map((v) => ({ id: v.id, v })); return key === 'now' ? [...due, ...them] : [...them, ...due]; }
  notes() {
    if (!this.boardAt || !this.bases) return []; if (this.noteCache) return this.noteCache; const y = this.bases[this.pf] - FH + SLAB + SIGN + 19, w = BOARD / 3;
    return this.noteCache = COLUMNS.flatMap(([key], c) => this.pinnedTo(key).slice(0, 6).map((n, i) => ({ ...n, x: Math.round(this.boardAt + c * w + 4 + (i % 3) * 14), y: y + Math.floor(i / 3) * 14 })));
  }
  clock(x, y, color) { this.rect(color, x, y, 11, 11); this.rect('#fffaf0', x + 2, y + 1, 7, 9); this.rect('#fffaf0', x + 1, y + 2, 9, 7); this.rect('#17141d', x + 5, y + 2, 1, 4); this.rect('#17141d', x + 5, y + 5, 3, 1); }
  decorate(u, b, y) {
    const w = (n) => this.map[`t.${n}`]?.[2] ?? 0, floor = (u.floor ?? []).filter(w), wall = (u.wall ?? []).filter(w); let L = u.x + 4, R = u.desksAt + u.part.length * u.pitch + 2; const end = u.x + u.w - 4; let i = 0;
    if (floor[0] && u.desksAt - L >= w(floor[0]) - 8) this.spr(`t.${floor[i++]}`, L + w(floor[0]) / 2, b);
    for (; i < floor.length && R + w(floor[i]) <= end; i++) { this.spr(`t.${floor[i]}`, R + w(floor[i]) / 2, b); R += w(floor[i]) + 5; }
    if (R + w('plant') <= end) this.spr('t.plant', end - w('plant') / 2, b);
    u.part.forEach((_, k) => { const n = wall[k % (wall.length || 1)]; if (n && (k < wall.length || k % 3 === 0)) { const [, , ww, hh] = this.map[`t.${n}`]; if (hh < 34) this.spr(`t.${n}`, u.desksAt + k * u.pitch + PITCH - 12 - Math.max(0, ww / 2 - 14), y + 3 + hh); } });
  }
  // Snoring: three Z's that grow and fade as they drift up. With an edge, so they show on a light wall too.
  zs(x, y, t, ph, rise = 20, drift = 9) {
    const { g } = this; for (let i = 0; i < 3; i++) { const q = still.matches ? i * .4 : (t * .22 + ph + i / 3) % 1, z = 3 + Math.round(q * 3), X = Math.round(x + q * drift + (still.matches ? 0 : Math.sin(q * 6) * 1.5)), Y = Math.round(y - q * rise); g.globalAlpha = q > .8 ? (1 - q) * 5 : 1;
      for (const [color, o] of [['#17141d', 1], ['#f3efff', 0]]) { g.fillStyle = color; for (const e of o ? [[-1, 0], [1, 0], [0, -1], [0, 1]] : [[0, 0]]) { const l = X + e[0], u = Y + e[1]; g.fillRect(l, u, z, 1); g.fillRect(l, u + z - 1, z, 1); for (let k = 1; k < z - 1; k++) g.fillRect(l + z - 1 - k, u + k, 1, 1); } } }
    g.globalAlpha = 1;
  }
  // A free agent with a cup of coffee, waiting to be hired.
  sip(v, a, img, n, ph, t) {
    const go = still.matches ? 0 : t, x = Math.round(a.x), y = Math.round(a.y), k = this.chest[a.ch], [, , w, h] = this.map[`${n}front`], top = y - h - ((go * 1.3 + ph) % 5 < .18 && go ? 1 : 0), up = go && (go + ph) % 6 < 1 ? 7 : 0, X = Math.round(x - w / 2) + k.x + 7, Y = top + k.y + 8 - up; this.ring(v.id, a); this.spr(`${n}front`, x, y, { img });
    this.rect('#17141d', X - 1, Y - 1, 8, 7); this.rect('#f7f1e4', X, Y, 5, 5); this.rect('#6b4028', X, Y, 5, 1); this.rect('#f7f1e4', X + 5, Y + 1, 1, 3); if (!up) for (let i = 0; i < 2; i++) this.rect('rgba(255,255,255,.55)', X + 1 + i * 2, Y - 3 - ((go * 4 + i * 2 | 0) % 3), 1, 2);
  }
  // Asleep, or just quiet, on a folded floor: head on the pillow, blanket in the project's colour.
  bunk(v, a, img, n, ph, t, over) {
    const { g } = this, [sx, sy, w] = this.map[`${n}front`], k = this.chest[a.ch], x = Math.round(a.x), y = Math.round(a.y), keep = Math.min(k.y + 1, 29), L = x - (w >> 1), top = y - 5 - keep, c = this.roomOf(v.repo).color, asleep = v.kind === 'asleep', hot = this.hover === v.id || this.sel === v.id;
    g.drawImage(img, sx, sy, w, keep, L, top, w, keep); this.rect('#17141d', x - 13, y - 7, 26, 7); this.rect(this.shade(c, .72), x - 12, y - 6, 24, 6); this.rect(hot ? '#ffe08a' : this.shade(c, 1.05), x - 12, y - 6, 24, 1); if (!asleep) return;
    const X = L + k.x, Y = top + k.y - 11; this.rect('#17141d', X - 9, Y - 1, 18, 7); this.rect('#6a5bc9', X - 8, Y, 16, 5); this.rect('#8d80e0', X - 8, Y, 16, 1); this.rect('#17141d', X - 6, Y + 3, 4, 1); this.rect('#17141d', X + 2, Y + 3, 4, 1); over.push(() => this.zs(x + 9, y - 17, t, ph, 16, 2)); // straight up, clear of whoever is in the next bed
  }
  // When the tower is taller than the window, your penthouse stays at the top while the rest scrolls.
  stick() {
    const o = this.pin, box = this.c.parentElement, { s } = this; if (!o) return; const x = this.x0 - 9, y = this.top0 - 10, w = SHAFT + this.IW + 18, h = FH + 9, on = box.scrollTop > y * s + 2 && box.clientHeight > h * s * 1.6; if (o.hidden === on && !(this.dragging() && !on)) o.hidden = !on; if (o.hidden) return;
    const dpr = devicePixelRatio || 1, pw = Math.round(w * s * dpr), ph = Math.round(h * s * dpr); if (o.width !== pw || o.height !== ph) { o.width = pw; o.height = ph; o.style.width = `${pw / dpr}px`; o.style.height = `${ph / dpr}px`; o.style.marginBottom = `${-ph / dpr}px`; } o.style.marginLeft = `${x * s}px`; o.style.opacity = this.dragging() ? 0 : 1; this.pinAt = [x, y];
    const c = o.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(this.c, Math.round(x * s * dpr), Math.round(y * s * dpr), pw, ph, 0, 0, pw, ph);
  }
  icon(rows, x, y, bg, ink) { this.bubble('think', x, y, bg, bg); this.g.fillStyle = ink; rows.forEach((r, j) => [...r].forEach((c, i) => c === '#' && this.g.fillRect(Math.round(x) + 4 + i, Math.round(y) + 3 + j, 1, 1))); }
  // Is anything on its way somewhere: people, the elevator, desks that make room, a van, or an old view that fades out?
  lively() {
    if (this.ghost || this.nudge || this.dragging() || this.carY !== this.carAt) { this.carAt = this.carY; return true; }
    for (const a of this.actors.values()) if (!a.rest || a.carried || a.air || a.falls) return true; for (const p of this.spots?.values() ?? []) if (p.x !== p.sx) return true;
    return this.bays().some(({ i, x }) => this.vans.get(i.id) !== x);
  }
  draw(t) {
    const { g, W, H } = this; if (!W || !this.map || !this.bases) return; if (!this.bg) this.static(); g.imageSmoothingEnabled = false; g.drawImage(this.bg, 0, 0);
    const views = new Map(this.views.map((v) => [v.id, v])), walkers = [], over = [], signs = [], busy = new Set(); if (this.nudge) this.c.parentElement.scrollTop += this.nudge; for (const v of [...this.bench, ...this.leavers.values()]) views.set(v.id, v);
    for (const v of this.views) if (v.lit) busy.add(v.repo);
    const loose = [...this.spots.values()].filter((p) => p.table).length; for (let i = 0; i < this.tables; i++) if (i === 0 || loose) this.spr('t.table', this.tableX(i), this.bases[this.kf]);
    for (const [id, a] of this.actors) { const v = views.get(id), temp = v?.kind === 'temp', p = this.spots.get(id) ?? { table: true }; if (!v) continue; const seated = a.rest && a.face === 'seat', img = this.tint(temp ? '#b9bdc9' : this.roomOf(v.repo).color), n = `p${a.ch}.`, ph = hash(id) % 100 / 10, lit = seated && (v.kind === 'working' || v.kind === 'watching');
      if (v.lot?.length && a.rest && !a.carried && !a.air && v.place !== 'queue' && (p.strip || v.kind !== 'parked')) over.push(() => p.strip ? this.badge(a.x - 17, a.y - 31) : this.badge(a.x - 17, a.y - 58));
      if (p.strip) { if (seated) this.bunk(v, a, img, n, ph, t, over); else walkers.push([v, a, img, n, ph]); continue; }
      if (seated) { const f = v.kind === 'working' ? ((t * 6 + ph | 0) % 3 ? 'sit' : 'sitType') : v.kind === 'asleep' ? 'sleep' : 'sit'; this.ring(id, a); this.spr(n + f, a.x + (f === 'sleep' ? 2 : 0), a.y, { img, flip: p.flip }); }
      if (!p.table) { this.spr(lit ? 't.desk' : 't.deskOff', p.sx + 50, p.y); if (lit) { const k = (t * 5 + ph | 0) % 4; const [, , dw, dh] = this.map['t.desk'], [ex, ey, ew] = this.screen; for (let i = 0; i < 3; i++) this.rect('#3f79ab', p.sx + 50 - dw / 2 + ex, p.y - dh + ey + i * 3, Math.min(ew, 3 + ((k + i) * 3 % 6)), 1); }
        for (let i = 0; i < Math.min(4, v.helpers); i++) this.rect('#f2b63c', p.sx + 32 + i * 4, p.y - 27, 3, 3); if (v.pr?.state === 'open') { this.rect('#17141d', p.sx + 67, p.y - 36, 1, 14); this.rect({ success: '#5fbf77', failure: '#ef5b4c' }[v.pr.checks] ?? '#f2b63c', p.sx + 68, p.y - 36, 6, 5); } }
      else if (seated) this.spr('t.table', this.tableX(p.t), p.y);
      if (!seated) walkers.push([v, a, img, n, ph]);
      over.push(() => { const sign = () => { const badge = v.kind === 'free' ? SIGNS.ready : ['settled', 'asleep'].includes(v.kind) ? SIGNS.quiet : null, w = badge ?? (v.urgent ? [SIGNS[v.kind][0], ...SIGNS.blocked.slice(1)] : SIGNS[v.kind]); signs.push([w[0], w[1], w[2], v.board && !v.seen, a.x + (p.flip && seated ? -6 : 3), a.y - 53 + bob]); }, bx = a.x + (p.flip && seated ? -19 : 6), bob = v.place === 'queue' && !still.matches ? Math.round(Math.sin(t * 4 + ph)) : 0, by = a.y - 65 + bob;
        if (a.air) return; if (temp) return a.rest && this.icon(EXTRA.plus, bx, a.y - 65, '#d7dbe6', '#4b4660'); if (v.place === 'queue' || v.kind === 'leaving') return sign(); if (!seated) return;
        if (v.kind === 'working') this.bubble(toolIcon(v.tool), bx, by); else if (v.kind === 'watching' || v.kind === 'starting') this.bubble('wait', bx, by); else if (v.kind === 'sorting') this.bubble('think', bx, by); else if (['report', 'later', 'parked', 'free', 'settled'].includes(v.kind)) sign();
        else if (v.kind === 'asleep') { sign(); this.zs(a.x + 8, a.y - 46, t, ph); } }); }
    for (const u of this.suites) { if (u.strip) continue; const y = this.bases[u.fi] - FH + SLAB + SIGN; if (busy.has(u.repo)) { for (let x = u.x + 30; x < u.x + u.w - 16; x += 72) { this.rect('#fff6d8', x, y, 18, 2); this.rect('rgba(255,240,190,.07)', x - 12, y + 2, Math.min(42, u.x + u.w - x + 12), FH - SLAB - SIGN - 2); } } else this.rect('rgba(9,7,26,.6)', u.x, y, u.w - (u.x + u.w < this.in0 + this.IW ? 2 : 0), FH - SLAB - SIGN); }
    const q = this.views.filter((v) => v.place === 'queue').length; this.spr('t.exec', this.bossX, this.bases[this.pf]);
    for (const n of this.notes()) { const on = this.hover === n.id || this.sel === n.id; this.rect(on ? '#fff' : '#0f1512', n.x - 1, n.y - 1, 13, 13); if (n.v.clock) this.clock(n.x, n.y, n.v.repo ? this.roomOf(n.v.repo).color : '#b9bdc9'); else { this.rect(this.roomOf(n.v.repo).color, n.x, n.y, 11, 11); g.drawImage(this.logo(n.v.repo), n.x, n.y); } if (!n.v.seen) { this.rect('#fff', n.x + 8, n.y - 2, 5, 5); this.rect('#ef3b2c', n.x + 9, n.y - 1, 3, 3); } }
    for (const [i, b] of this.bases.entries()) this.rect(walkers.some(([, a]) => a.stage === 'wait' && a.f === i) ? '#ffc94d' : '#40566e', this.in0 - 8, this.folded(i) ? b - 18 : b - 40, 3, 5); // call light by each door
    const cy = Math.round(this.carY + 1), [lx, ly, sw, sh] = this.map['t.lift'], cx = Math.round(this.liftX - CAR / 2), e = 12; for (const [from, w, to, tw] of [[0, e, 0, e], [e, sw - 2 * e, e, CAR - 2 * e], [sw - e, e, CAR - e, e]]) g.drawImage(this.img, lx + from, ly, w, sh, cx + to, cy - sh, tw, sh);
    if (this.lot.length) { const y = this.G + LOT - 15, all = this.bays(); g.save(); g.beginPath(); g.rect(this.x0 - 3, this.G + 8, SHAFT + this.IW + 6, LOT - 2); g.clip(); for (const { i, x } of all) { const X = Math.round(this.vans.get(i.id) ?? x), on = this.hover === `lot:${i.id}` || (this.sel && this.sel === i.who); if (on) this.rect('#ffe08a', X - 1, y + 19, VAN + 2, 2); g.drawImage(this.van(i.room), X, y); } g.restore(); }
    if (this.held && !this.over) { const b = this.bases[this.gf], x = this.in0 + this.IW - 24; g.fillStyle = '#f2b63c'; for (const r of [[x, b - 50, 24, 2], [x, b - 50, 2, 46], [x + 22, b - 50, 2, 46]]) g.fillRect(...r); }
    if (this.over && !this.over.out) { const o = this.over; g.fillStyle = 'rgba(255,214,110,.16)'; g.fillRect(o.at, o.top, o.w, o.h); g.fillStyle = '#f2b63c'; for (const r of [[o.at, o.top, o.w, 2], [o.at, o.top + o.h - 2, o.w, 2], [o.at, o.top, 2, o.h], [o.at + o.w - 2, o.top, 2, o.h]]) g.fillRect(...r); if (o.desk) { g.globalAlpha = .6; this.spr('t.deskOff', o.desk + 50, this.bases[o.f]); g.globalAlpha = 1; } }
    walkers.sort((a, b) => (a[1].carried ? 2 : a[1].air ? 1 : 0) - (b[1].carried ? 2 : b[1].air ? 1 : 0) || a[1].x - b[1].x).forEach(([v, a, img, n, ph]) => { if (a.rest && a.goal.act && !a.carried && !a.air) return this.sip(v, a, img, n, ph, t); const step = (t * 7 + ph | 0) % 4; let f = 'front', flip = false; if (a.carried) { f = step % 2 ? 'frontStep' : 'front'; flip = step === 3; } else if (a.walk) { f = `walk${Math.floor((a.gone ?? 0) / STEP) % 8}`; flip = a.face === 'left'; } else if (a.air?.p === 'fall') { f = (a.air.t * 2.2 | 0) % 2 ? 'frontStep' : 'front'; } this.chute(v, a); if (!a.carried) this.ring(v.id, a); const Y = a.y - (!still.matches && a.rest && (t * 1.3 + ph) % 5 < .18 ? 1 : 0); this.spr(n + f, a.x, Y, { img, flip }); if (f === 'front' && v.kind !== 'temp') { const [, , w, h] = this.map[n + f], k = this.chest[a.ch]; g.drawImage(this.logo(v.repo), Math.round(a.x - w / 2) + k.x - 5, Math.round(Y - h) + k.y + 1); } });
    over.forEach((f) => f());
    const { ctx: c, s } = this, dpr = devicePixelRatio || 1; c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false; c.drawImage(this.w, 0, 0, W * s * dpr, H * s * dpr); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.textBaseline = 'middle';
    const text = (str, x, y, max, size, color = '#fff', font = 'VT323', align = 'left') => { c.font = `${font === 'VT323' ? '' : '600 '}${size}px ${font}`; c.textAlign = align; let o = str; while (o.length > 1 && c.measureText(o).width > max) o = o.slice(0, -2).trimEnd() + '…'; c.fillStyle = '#000a'; c.fillText(o, x * s + 1, y * s + 1); c.fillStyle = color; c.fillText(o, x * s, y * s); };
    const big = Math.max(15, Math.min(24, 13 * s)), small = Math.max(10.5, Math.min(14, 8.4 * s)), ui = '"Segoe UI",system-ui,sans-serif', sy = (i) => (this.folded(i) ? (this.ceil(i) + this.bases[i]) / 2 : this.bases[i] - FH + SLAB + SIGN / 2) + .5;
    const beds = (u) => u.part.length * (this.spots.get(u.part[0]?.id)?.w ?? 0);
    for (const u of this.suites) { if (u.strip) { const on = this.over?.at === u.x && this.over.f === u.fi; text(on ? 'Drop here to open this floor' : `${u.star ? '★ ' : ''}${u.label}`, u.x + 23, sy(u.fi), (u.w - 70 - (on ? 0 : beds(u))) * s, big, on ? '#ffe08a' : '#cfc7dc'); continue; } text(`${u.star ? '★ ' : ''}${u.label}${this.over?.at === u.x && this.over.f === u.fi ? ': drop here to add a desk' : ''}`, u.x + 16, sy(u.fi), (u.w - 54) * s, big, busy.has(u.repo) ? '#fff' : '#d8d0e2'); for (const v of u.part) { const p = this.spots.get(v.id); text(views.get(v.id)?.tag ?? '', p.sx + 1, p.y + 6.5, (p.w - 3) * s, small, busy.has(u.repo) ? '#f1ece2' : '#9d95aa', ui); } }
    if (this.vacant) text(this.over?.repo === null ? 'Vacant: drop here, then choose a project' : 'Vacant', this.vacant.x + 6, sy(this.vacant.fi), (this.vacant.w - 30) * s, big, this.over?.repo === null ? '#ffe08a' : '#8f889c');
    for (const p of this.pluses()) { const c0 = this.hover === p.id ? '#ffe08a' : '#ffffffc0'; if (!p.id.startsWith('set:')) { text('+', p.x + 7, sy(p.f), 40, big + 3, c0, 'VT323', 'center'); continue; } const d = Math.max(2, Math.round(1.6 * s)), Y = Math.round(sy(p.f) * s + s) ; for (const k of [-1, 0, 1]) { c.fillStyle = '#000a'; c.fillRect(Math.round((p.x + 7) * s + k * d * 2 - d / 2) + 1, Y + 1, d, d); c.fillStyle = c0; c.fillRect(Math.round((p.x + 7) * s + k * d * 2 - d / 2), Y, d, d); } }
    if (this.over?.door || (this.held && !this.over?.out)) text(this.over?.door ? 'Let go: they leave by this door' : this.moves(this.actors.get(this.held)?.v ?? {}) ? 'Door: let them go. A floor: start the idea there' : this.outside(this.actors.get(this.held)?.v ?? {}).ok ? 'Door: let them go. Outside: off their project' : 'Drop them at the street door to let them go', this.in0 + this.IW - 24, sy(this.gf), (this.IW - 90) * s, big, '#ffe08a', 'VT323', 'right');
    text(this.over?.repo === '~kitchen' ? 'Kitchen: drop here to start an idea' : 'Kitchen', this.kitchen.x + 6, sy(this.kf), (this.kitchen.w - 46) * s, big, this.over?.repo === '~kitchen' ? '#ffe08a' : '#fff');
    { const b = this.bench.length; if (b) { const room = (loose ? this.tableX(this.tables - 1) - 46 - this.stand : 400) * s, say = [`${b} free: click one to start an idea, or drag to a floor`, `${b} free: click or drag one`]; c.font = `600 ${small}px ${ui}`; text(say.find((t) => c.measureText(t).width <= room) ?? `${b} free`, this.stand - 14, this.bases[this.kf] + 6.5, room, small, '#f1ece2', ui); } }
    for (const [id, p] of this.spots) if (p.table && !p.more) text(views.get(id)?.tag ?? '', p.x + 15, p.y + 6.5, 48 * s, small, '#f1ece2', ui, 'center');
    { const y = this.G + 8 + (LOT - 2) / 2, n = this.lot.length - this.bays().length; text('Parking lot', this.x0 + 2, y, 68 * s, big, this.hover === 'lot' ? '#ffe08a' : '#fff'); if (!this.lot.length) text('Empty. Press P in a thread to come back to it later', this.x0 + 78, y - 2, (this.in0 + this.IW - this.x0 - 84) * s, small, '#cfc8d8', ui); if (n) text(`+${n} more`, this.x0 + 74 + this.bays().length * BAY + 3, y, (BAY - 4) * s, small, '#f1ece2', ui); }
    text(q ? `Penthouse: ${q} ${q === 1 ? 'needs' : 'need'} you` : 'Penthouse: nobody is waiting', this.in0 + 6, sy(this.pf), 400, big, q ? '#ffe08a' : '#fff');
    for (const v of this.views) { const a = this.actors.get(v.id); if (v.place !== 'queue' || !a?.rest || a.f !== this.pf) continue; const r = this.roomOf(v.repo), max = (this.gap - 3) * s; c.font = `600 ${small}px ${ui}`; text(c.measureText(r.label).width > max ? r.short ?? r.label : r.label, a.x, this.bases[this.pf] + 6.5, max, small, '#f1ece2', ui, 'center'); }
    if (this.boardAt) COLUMNS.forEach(([key, name], i) => { const n = this.pinnedTo(key).length, w = BOARD / 3; text(`${name}${n > 6 ? ` ${n}` : ''}`, this.boardAt + i * w + 4, this.bases[this.pf] - FH + SLAB + SIGN + 11, (w - 6) * s, Math.max(11, Math.min(18, 9 * s)), n ? '#f3ecd9' : '#7d9184'); });
    { const z = Math.max(12, Math.min(18, 9.5 * s)); c.font = `${z}px VT323`; c.textAlign = 'center'; for (const [word, bg, ink, fresh, x, y] of signs) { const w = Math.ceil(c.measureText(word).width) + 8, h = Math.round(z * .95), X = Math.round(x * s - w / 2), Y = Math.round(y * s - h - 3); c.fillStyle = '#17141d'; c.fillRect(X - 1, Y, w + 2, h); c.fillRect(X, Y - 1, w, h + 2); c.fillRect(X + w / 2 - 4, Y + h, 7, 3); c.fillStyle = bg; c.fillRect(X, Y, w, h); c.fillRect(X + w / 2 - 3, Y + h, 5, 2); c.fillStyle = ink; c.fillText(word, X + w / 2, Y + h / 2 + .5); if (fresh) { c.fillStyle = '#fff'; c.beginPath(); c.arc(X + w, Y, 5, 0, 7); c.fill(); c.fillStyle = '#ef3b2c'; c.beginPath(); c.arc(X + w, Y, 3.5, 0, 7); c.fill(); } } }
    if (this.hoist) this.carry(c, text, big);
    const up = this.over?.out && [...this.actors.values()].find((a) => a.carried); if (up) { // what letting go out here would do, beside the person
      c.font = `600 13px ${ui}`; const L = []; for (const w of this.outside(up.v).hint.split(' ')) { const l = L.at(-1); if (l && c.measureText(`${l} ${w}`).width < 150) L[L.length - 1] = `${l} ${w}`; else L.push(w); }
      const w = Math.ceil(Math.max(...L.map((l) => c.measureText(l).width))) + 18, h = L.length * 17 + 12, X = Math.round(Math.max(4, Math.min(W * s - w - 4, up.x * s - w / 2))), Y = Math.round(up.y * s - 72 * s - h > 4 ? up.y * s - 72 * s - h : up.y * s + 8); c.fillStyle = '#17141df2'; c.fillRect(X, Y, w, h); c.strokeStyle = '#f2b63c'; c.lineWidth = 2; c.strokeRect(X + 1, Y + 1, w - 2, h - 2); c.fillStyle = '#ffe9b8'; c.textAlign = 'center'; L.forEach((l, i) => c.fillText(l, X + w / 2, Y + 15 + i * 17)); }
    this.bases.forEach((b, i) => text(i === this.gf ? 'G' : i ? String(this.gf - i) : 'P', this.x0 - 12, this.folded(i) ? sy(i) : b - 30, 40, big, '#cfc7dc', 'VT323', 'right'));
    if (this.ghost) { const k = (performance.now() - this.ghost.t) / 240, o = this.ghost.c; if (k >= 1) this.ghost = null; else { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1 - k; c.drawImage(o, Math.round((this.c.width - o.width) / 2), this.c.height - o.height); c.globalAlpha = 1; } }
    this.stick();
  }
  // The floor in your hand: its place goes dark, its sign follows the pointer, and yellow shows where it would land.
  carry(c, text, big) {
    const { s, in0, IW, hoist: h } = this, B = this.boxes(), me = B.find((b) => b.repo === h.repo); if (!me) return; const y = this.heldAt(), to = landing(B, h.repo, h.x, y), box = (color, x, t, w, hh) => { c.fillStyle = color; c.fillRect(Math.round(x * s), Math.round(t * s), Math.round(w * s), Math.round(hh * s)); }, frame = (color, x, t, w, hh, k = 2) => { for (const r of [[x, t, w, k], [x, t + hh - k, w, k], [x, t, k, hh], [x + w - k, t, k, hh]]) box(color, ...r); };
    box('rgba(9,7,26,.62)', me.x, me.top, me.w, me.bottom - me.top); if (to?.half) { const { x, w, top, bottom } = to.half; box('rgba(255,214,110,.2)', x, top, w, bottom - top); frame('#f2b63c', x, top, w, bottom - top); } else if (to) { box('#17141d', in0 - 5, to.line - 3, IW + 10, 6); box('#f2b63c', in0 - 4, to.line - 2, IW + 8, 4); }
    const r = this.roomOf(h.repo), H = 22, w = Math.floor(IW / 2), x = Math.max(in0, Math.min(in0 + IW - w, h.x - w / 2)), t = y - H / 2, l = this.logo(h.repo); box('rgba(0,0,0,.35)', x + 3, t + 3, w, H); box(this.shade(r.color, .8), x, t, w, H); frame(to ? '#f2b63c' : '#17141d', x, t, w, H); c.imageSmoothingEnabled = false; c.drawImage(l, Math.round((x + 7) * s), Math.round((y - l.height / 2) * s), l.width * s, l.height * s); text(r.label, x + 23, y + .5, (w - 32) * s, big);
  }
  pluses() { const end = this.in0 + this.IW, first = this.suites.filter((u) => !u.k); return [...first.map((u) => ({ id: `set:${u.repo}`, f: u.fi, x: u.x + u.w - (this.suites.some((o) => o.repo === u.repo && o.k) ? 18 : 34) })), ...this.suites.filter((u) => !this.suites.some((o) => o.repo === u.repo && o.k > u.k)).map((u) => ({ id: `add:${u.repo}`, f: u.fi, x: u.x + u.w - 18 })), ...(this.vacant ? [{ id: 'add:', f: this.vacant.fi, x: end - 18 }] : []), { id: 'add:~kitchen', f: this.kf, x: this.kitchen.x + this.kitchen.w - 18 }]; }
  ring(id, a) { const g = this.g; if (this.sel !== id && this.hover !== id) return; g.fillStyle = this.sel === id ? '#f2b63c' : '#ffffffa0'; g.fillRect(Math.round(a.x) - 15, Math.round(a.y) - 1, 30, 3); }
  hit(x, y) {
    if (!this.bases) return null; if (y > this.G + 6 && y < this.G + LOT + 8 && x > this.x0 - 5 && x < this.in0 + this.IW + 5) { const b = this.bays().find((b) => x >= b.x - 3 && x < b.x + BAY - 3); return b ? `lot:${b.i.id}` : 'lot'; } for (const p of this.pluses()) { const y0 = this.folded(p.f) ? (this.ceil(p.f) + this.bases[p.f] - SIGN) / 2 : this.ceil(p.f); if (x > p.x - 1 && x < p.x + 15 && y > y0 - 3 && y < y0 + SIGN + 3) return p.id; }
    for (const n of this.notes()) if (x >= n.x - 1 && x < n.x + 12 && y >= n.y - 1 && y < n.y + 12) return n.id;
    let best = null; for (const [id, a] of this.actors) if (!this.leavers.has(id) && Math.abs(x - a.x) < 14 && y < a.y + 3 && y > a.y - (this.folded(a.f) && a.rest ? 30 : 66) && (!best || Math.abs(x - a.x) < best.d)) best = { id, d: Math.abs(x - a.x) }; if (best) return best.id;
    for (const [id, p] of this.spots) if (!p.table && !p.strip && x > p.x && x < p.x + p.w && y > p.y - 50 && y < p.y + SLAB) return id;
    const row = (r, repo) => r && (r.strip || r.held) && x >= r.x && x < r.x + r.w && y > this.ceil(r.fi) && y < (r.strip ? this.bases[r.fi] : this.ceil(r.fi) + SIGN); for (const u of this.suites) if (row(u)) return `row:${u.repo}`;
    if (this.suites.some((u) => u.repo !== this.suites[0].repo)) for (const u of this.suites) if (!u.strip && x >= u.x && x < u.x + u.w && y > this.ceil(u.fi) && y < this.ceil(u.fi) + SIGN) return `sign:${u.repo}`;
    const v = this.vacant; if (v && x > v.x && x < v.x + v.w && y > this.ceil(v.fi) && y < this.bases[v.fi]) return 'add:';
    if (y > this.bases[this.pf] - 62 && y < this.bases[this.pf]) { if (Math.abs(x - this.bossX) < 44) return 'boss'; if (this.boardAt && x >= this.boardAt) return 'board'; } return null;
  }
}
