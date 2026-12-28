// Shared drawing: sprites, shirt colours, speech bubbles and the pointer. World units are art pixels.
import { emblem } from './logos.js';
import { THEMES, design, hash } from './themes.js';
import { dress } from './pack.js';
export { hash };
// Movement follows the computer's own setting, unless `animations` in the settings says always or never.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const still = { mode: 'system', get matches() { return this.mode === 'never' || (this.mode !== 'always' && calm.matches); } };
const ICON = {
  term: ['.......', '#......', '.#.....', '..#....', '.#.....', '#..###.', '.......'], edit: ['.....#.', '....###', '...###.', '..###..', '.###...', '.##....', '#......'],
  look: ['..###..', '.#...#.', '.#...#.', '.#...#.', '..###..', '....##.', '.....##'], web: ['..###..', '.#.#.#.', '#######', '#..#..#', '#######', '.#.#.#.', '..###..'],
  team: ['.##.##.', '.##.##.', '.......', '###.###', '###.###', '###.###', '.......'], think: ['.......', '.......', '.......', '#..#..#', '.......', '.......', '.......'],
  bang: ['..##...', '..##...', '..##...', '..##...', '.......', '..##...', '..##...'], ask: ['.####..', '##..##.', '....##.', '...##..', '.......', '...##..', '...##..'],
  done: ['.......', '......#', '.....##', '#...##.', '##.##..', '.###...', '..#....'], wait: ['#######', '.#...#.', '..#.#..', '...#...', '..#.#..', '.#####.', '#######'],
};
export const toolIcon = (t) => !t ? 'think' : /bash|shell|terminal/i.test(t) ? 'term' : /edit|write/i.test(t) ? 'edit' : /read|grep|glob/i.test(t) ? 'look' : /web|chrome|fetch|browser/i.test(t) ? 'web' : /agent|task|workflow/i.test(t) ? 'team' : 'think';

const REST = 78; // ms between pictures while everyone sits still: typing and snoring change a few times a second. Drawing all of it each time is work for the computer, and for a remote desktop

export class Office {
  constructor(canvas, { onPick, onHover, onDrop, pinned }) {
    this.c = canvas; this.ctx = canvas.getContext('2d'); this.w = document.createElement('canvas'); this.g = this.w.getContext('2d');
    this.pin = pinned; this.actors = new Map(); this.tints = new Map(); this.roomCache = new Map(); this.views = []; this.config = { rooms: {} }; let press = null;
    const xy = (e) => { if (e.currentTarget === pinned && !press?.on) { const r = pinned.getBoundingClientRect(); return [this.pinAt[0] + (e.clientX - r.left) / this.s, this.pinAt[1] + (e.clientY - r.top) / this.s]; } const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / this.s, (e.clientY - r.top) / this.s]; }, cursor = (c) => { for (const o of [canvas, pinned]) if (o) o.style.cursor = c; }, hover = (e) => { const id = this.hit(...xy(e)); cursor(!id ? '' : /^(temp|sign):/.test(id) ? 'grab' : 'pointer'); this.hover = id; onHover(id, e); };
    this.dragging = () => !!press?.on; for (const o of [canvas, pinned]) if (o) {
    o.onpointerdown = (e) => { if (e.button) return; const [x, y] = xy(e), id = this.hit(x, y), can = this.canDrag(id, x, y), floor = !can && e.pointerType !== 'touch' ? this.floorAt(id, x, y) : null; press = { id: floor ? `floor:${floor}` : id, x, y, on: false, can: can || !!floor }; if (press.can) o.setPointerCapture(e.pointerId); };
    o.onpointermove = (e) => { let [x, y] = xy(e); if (!press?.can) return hover(e); if (!press.on && Math.hypot(x - press.x, y - press.y) < 4) return; if (!press.on) { press.on = true; this.hover = null; onHover(null); cursor('grabbing'); [x, y] = xy(e); } this.drag(press.id, x, y, e.clientY); };
    o.onpointerup = (e) => { const p = press; press = null; if (!p) return; if (!p.on) return onPick(this.hit(...xy(e))); const spot = this.drop(p.id); cursor(''); if (spot) onDrop(p.id, spot); };
    o.onpointercancel = () => this.cancelDrag(); o.onpointerleave = () => { if (press?.on) return; press = null; this.hover = null; onHover(null); }; }
    this.cancelDrag = () => { if (!press?.on) return false; this.drop(press.id, true); press = null; cursor(''); return true; };
    new ResizeObserver(() => this.layout()).observe(canvas.parentElement); canvas.parentElement.addEventListener('scroll', () => { this.due = true; }, { passive: true }); // what stays in view is part of the drawing
  }
  async load() {
    await this.wear(null); await document.fonts.load('16px VT323');
    let last = performance.now(), drawn = 0, at = '';
    const tick = (now) => { requestAnimationFrame(tick); if (now - last < 30 && !this.due) return; const dt = Math.min(.1, (now - last) / 1000), on = `${this.hover}|${this.sel}`; last = now; this.move(dt); if (this.covered() || !(this.due || on !== at || now - drawn >= REST || this.lively())) return; this.due = false; drawn = now; at = on; this.draw(now / 1000); };
    requestAnimationFrame(tick);
  }
  // Puts on another look, or with null the one it comes with. Says false if another was chosen meanwhile.
  async wear(pack, token) {
    const turn = this.wears = (this.wears ?? 0) + 1, d = await dress(pack, token); if (turn !== this.wears) return false; Object.assign(this, d); this.tints.clear();
    // Where the chest is on each person, for the emblem on their shirt.
    const cv = document.createElement('canvas'); cv.width = this.img.width; cv.height = this.img.height; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(this.img, 0, 0);
    this.chest = Array.from({ length: 12 }, (_, i) => { const [x, y, w, h] = this.map[`p${i}.front`], d = g.getImageData(x, y, w, h).data; let top = h, l = w, r = 0; for (let j = 0; j < h; j++) { const on = []; for (let k = 0; k < w; k++) { const o = (j * w + k) * 4; if (d[o + 3] && d[o] > 60 && d[o + 2] > 45 && d[o + 1] < Math.min(d[o], d[o + 2]) * .3) on.push(k); } if (on.length > 3) { top = Math.min(top, j); l = Math.min(l, on[0]); r = Math.max(r, on.at(-1)); } } return top === h ? { x: w >> 1, y: Math.round(h * .56) } : { x: Math.round((l + r) / 2), y: top }; }); // no such shirt in this look: about the middle
    this.geo &&= 'another look'; this.layout?.(); return true;
  }
  tint(hex) { // recolour the key-magenta shirts
    if (this.tints.has(hex)) return this.tints.get(hex);
    const c = document.createElement('canvas'); c.width = this.img.width; c.height = this.img.height; const g = c.getContext('2d'); g.drawImage(this.img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data, rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    for (let i = 0; i < p.length; i += 4) if (p[i] > 60 && p[i + 2] > 45 && p[i + 1] < Math.min(p[i], p[i + 2]) * .3 && p[i] > p[i + 2] * .84) { const k = Math.max(p[i], p[i + 2]) / 235; for (let j = 0; j < 3; j++) p[i + j] = Math.min(255, rgb[j] * k); }
    g.putImageData(d, 0, 0); this.tints.set(hex, c); return c;
  }
  lively() { return true; } // is anyone on the move? If not, a few pictures a second are enough
  looks = new Map(); covered = () => false; // is something over the whole picture? Then people still walk, but nothing is drawn
  roomOf(repo) { if (this.roomCache.has(repo)) return this.roomCache.get(repo); const set = Object.hasOwn(this.config.rooms, repo) ? this.config.rooms[repo] : {}; if (!this.looks.has(repo)) this.looks.set(repo, design(repo ?? '')); const r = { ...this.looks.get(repo), ...(set.floor ? { theme: null } : {}), ...set }, t = THEMES[r.theme], room = t ? { ...r, floor: t.floor, wall: t.wall } : r; this.roomCache.set(repo, room); return room; }
  logo(repo) { const r = this.roomOf(repo), k = `${r.color}|${r.logo ?? r.label}`; this.logos ??= new Map(); if (!this.logos.has(k)) this.logos.set(k, emblem(r, this.shade(r.color, .42), this.config?.logos)); return this.logos.get(k); }
  // The same emblem as a picture for the side panel, on the project's colour.
  logoURL(repo) { const r = this.roomOf(repo), k = `url|${r.color}|${r.logo ?? r.label}`; this.logos ??= new Map(); if (!this.logos.has(k)) { const c = document.createElement('canvas'); c.width = c.height = 11; const g = c.getContext('2d'); g.fillStyle = r.color; g.fillRect(0, 0, 11, 11); g.drawImage(this.logo(repo), 0, 0); this.logos.set(k, c.toDataURL()); } return this.logos.get(k); }
  update(views, config) { this.views = views; this.config = config; this.roomCache.clear(); still.mode = config.animations ?? 'system'; this.due = true; this.layout(); }

  spr(name, x, y, { img = this.img, flip } = {}) { // x centre, y bottom
    const [sx, sy, w, h] = this.map[name], g = this.g, X = Math.round(x - w / 2), Y = Math.round(y - h);
    if (flip) { g.save(); g.translate(X + w, Y); g.scale(-1, 1); g.drawImage(img, sx, sy, w, h, 0, 0, w, h); g.restore(); } else g.drawImage(img, sx, sy, w, h, X, Y, w, h);
  }
  // A room as a small picture, to choose from: its furniture on the floor, and what hangs on the wall.
  sample(cv, { floor = [], wall = [] }, color) {
    const g = cv.getContext('2d'), { width: W, height: H } = cv, put = (n, x, y) => { const [sx, sy, w, h] = this.map[`t.${n}`]; g.drawImage(this.img, sx, sy, w, h, Math.round(x), Math.round(y - h), w, h); }, has = (n) => Object.hasOwn(this.map, `t.${n}`), w = (n) => this.map[`t.${n}`][2];
    g.imageSmoothingEnabled = false; g.fillStyle = this.shade(color, .5); g.fillRect(0, 0, W, H); g.fillStyle = this.shade(color, .34); g.fillRect(0, H - 5, W, 5); const [first] = wall.filter(has), stand = []; let used = 3; for (const n of floor.filter(has)) if (used + w(n) <= W - 1 && stand.length < 3) { stand.push(n); used += w(n) + 3; }
    if (first) { const low = stand.length > 1 && Math.max(...stand.slice(1).map((n) => this.map[`t.${n}`][3])); if (!low || used + w(first) <= W) put(first, W - w(first) - 3, 5 + this.map[`t.${first}`][3]); else if (low < 38) put(first, W - w(first) - 3, 3 + this.map[`t.${first}`][3]); }
    let x = 3; for (const n of stand) { put(n, x, H); x += w(n) + 3; }
  }
  rect(c, x, y, w, h) { this.g.fillStyle = c; this.g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  shade(hex, k) { const v = [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k)))); return `rgb(${v})`; }
  bubble(icon, x, y, bg = '#f5efe2', ink = '#2a2530') {
    x = Math.round(x); y = Math.round(y); this.rect('#17141d', x, y + 1, 15, 11); this.rect('#17141d', x + 1, y, 13, 13); this.rect(bg, x + 1, y + 1, 13, 11); this.rect('#17141d', x + 3, y + 13, 4, 1); this.rect(bg, x + 3, y + 12, 3, 1);
    this.g.fillStyle = ink; ICON[icon].forEach((r, j) => [...r].forEach((c, i) => c === '#' && this.g.fillRect(x + 4 + i, y + 3 + j, 1, 1)));
  }
}
