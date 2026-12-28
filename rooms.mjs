// Floors. A project Orca knows but nobody has set up gets a name, a colour and furniture, once, so it looks the same
// from then on. Changes made in the page are kept here too, in rooms.json in your private folder, and win over your settings.
import path from 'node:path';
import { load, save } from './saved.mjs';
import { THEMES, design } from './public/themes.js';
import { LOGOS } from './public/logos.js';

const own = (o, k) => (Object.hasOwn(o, k) ? o[k] : undefined);
export class Rooms {
  constructor(dir, file = 'rooms.json') { this.file = path.join(dir, file); this.saved = Object.assign(Object.create(null), load(this.file, {})); }
  write() { save(this.file, this.saved); }
  // saved[repo] = { auto: the look it was given, set: what the person changed }. In spaces.json the key is a workspace or a
  // thread, `of` its project, and the name on its sign is left out, because that follows the work.
  meet(list, config = { rooms: {} }) {
    const all = new Map(list.map((r) => (typeof r === 'string' ? [r, { key: r, name: r }] : [r.key, r]))), news = [...all.values()].filter(({ key }) => key && !own(config.rooms, key) && !this.saved[key]?.auto); if (!news.length) return;
    for (const { key, name, of } of news) { const taken = Object.values(this.merge(config).rooms).filter((x) => x.of === of).map((x) => x.color), { label, ...look } = design(name, taken); this.saved[key] = { ...this.saved[key], auto: { ...(of ? { of } : { label }), ...look, at: Date.now() } }; }
    for (const [key, s] of Object.entries(this.saved)) if (s.auto?.of && !s.set && !all.has(key) && Date.now() - s.auto.at > 120 * 864e5) delete this.saved[key]; this.write();
  }
  merge(config) {
    const rooms = {}, put = (r, look) => Object.defineProperty(rooms, r, { value: look, enumerable: true, configurable: true, writable: true }), shared = new Set(config.kitchen?.projects ?? []);
    for (const [r, look] of Object.entries(config.rooms)) put(r, { ...look, ...this.saved[r]?.set });
    for (const [r, s] of Object.entries(this.saved).filter(([r]) => !own(config.rooms, r)).sort((a, b) => (a[1].auto?.at ?? 0) - (b[1].auto?.at ?? 0))) put(r, { ...s.auto, ...s.set });
    for (const [r, s] of Object.entries(this.saved)) if (typeof s.set?.kitchen === 'boolean') s.set.kitchen ? shared.add(r) : shared.delete(r);
    return { ...config, rooms, kitchen: { ...config.kitchen, projects: [...shared] } };
  }
  // Nothing from the page is trusted: the project must exist, and every value is checked.
  set({ repo, look }, known, logos = {}) {
    if (typeof repo !== 'string' || !known.includes(repo)) throw new Error('Orca does not know that one');
    if (look === null) { if (this.saved[repo]) { delete this.saved[repo].set; if (!this.saved[repo].auto) delete this.saved[repo]; this.write(); } return { reset: true }; }
    if (!look || typeof look !== 'object') throw new Error('Bad request'); const s = {}, has = (k) => Object.hasOwn(look, k);
    if (has('label')) { s.label = String(look.label).trim(); if (!s.label || s.label.length > 40) throw new Error('Use a name of 1 to 40 characters'); }
    if (has('color')) { if (!/^#[0-9a-f]{6}$/i.test(look.color)) throw new Error('That is not a color'); s.color = look.color.toLowerCase(); }
    if (has('theme')) { if (look.theme !== '' && !own(THEMES, look.theme)) throw new Error('No such furniture'); s.theme = look.theme; }
    if (has('logo')) { if (look.logo !== '' && !own(LOGOS, look.logo) && !own(logos, look.logo)) throw new Error('No such emblem'); s.logo = look.logo; }
    for (const k of ['star', 'keep', 'kitchen']) if (has(k)) { if (typeof look[k] !== 'boolean') throw new Error('Bad request'); s[k] = look[k]; }
    this.saved[repo] = { ...this.saved[repo], set: { ...this.saved[repo]?.set, ...s } }; this.write(); return { saved: true };
  }
}
// The order of the floors from the top, once you have moved one. Projects and rooms share one list; their names never clash.
export class Order {
  constructor(dir) { this.file = path.join(dir, 'floors.json'); this.list = load(this.file, []).filter((k) => typeof k === 'string'); }
  set(list, known) {
    if (!Array.isArray(list) || list.length > 5000 || !list.every((k) => typeof k === 'string' && k && k.length <= 1000)) throw new Error('Bad request');
    const ok = new Set([...known, ...this.list.filter((k) => !k.startsWith('room:'))]); this.list = [...new Set(list)].filter((k) => ok.has(k)); save(this.file, this.list); return { saved: true }; // a project Orca does not list right now keeps its place; a room that is gone does not come back
  }
}
