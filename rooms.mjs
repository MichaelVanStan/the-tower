// Floors. A project Orca knows but nobody has set up gets a name, a colour and furniture, once, so it looks the same
// from then on. Changes made in the page are kept here too, in rooms.json in your private folder, and win over your settings.
import fs from 'node:fs';
import path from 'node:path';
import { THEMES, design } from './public/themes.js';
import { LOGOS } from './public/logos.js';

const own = (o, k) => (Object.hasOwn(o, k) ? o[k] : undefined);
export class Rooms {
  constructor(dir) { this.file = path.join(dir, 'rooms.json'); this.saved = Object.assign(Object.create(null), fs.existsSync(this.file) ? JSON.parse(fs.readFileSync(this.file, 'utf8')) : {}); }
  write() { fs.mkdirSync(path.dirname(this.file), { recursive: true }); fs.writeFileSync(`${this.file}.new`, JSON.stringify(this.saved, null, 1)); fs.renameSync(`${this.file}.new`, this.file); }
  // saved[repo] = { auto: the look it was given, set: what the person changed }
  meet(repos, config) {
    const news = [...new Set(repos)].filter((r) => r && !own(config.rooms, r) && !this.saved[r]?.auto); if (!news.length) return;
    for (const r of news) { const taken = Object.values(this.merge(config).rooms).map((x) => x.color); this.saved[r] = { ...this.saved[r], auto: { ...design(r, taken), at: Date.now() } }; } this.write();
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
    if (typeof repo !== 'string' || !known.includes(repo)) throw new Error('Orca does not know that project');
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
