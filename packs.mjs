// Finds the looks for the whole tower: folders in public/packs, which everyone gets, and in packs in your private folder.
// A pack is only pictures and colors. Nothing in it is ever run, so one from a stranger is safe to try.
import fs from 'node:fs';
import path from 'node:path';
import { PAINT } from './public/pack.js';

const ID = /^[a-z0-9][a-z0-9-]{0,39}$/, FILE = /^[A-Za-z0-9][\w.-]{0,40}\.png$/, isPicture = (f) => { try { if (!fs.lstatSync(f).isFile() || fs.statSync(f).size > 4e6) return false; const h = fs.openSync(f), b = Buffer.alloc(24); try { fs.readSync(h, b, 0, 24, 0); } finally { fs.closeSync(h); } return b.toString('latin1', 0, 8) === '\x89PNG\r\n\x1a\n' && [16, 20].every((i) => b.readUInt32BE(i) > 0 && b.readUInt32BE(i) <= 4096); } catch { return false; } }; // a small file can hold a huge picture, so its size is checked too; a link is not followed
const text = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
export class Packs {
  problem = null; seen = new Map();
  constructor(shared, mine) { this.dirs = [[shared, false], [mine, true]]; }
  list() {
    const all = new Map(), wrong = [];
    for (const [dir, mine] of this.dirs) for (const id of fs.existsSync(dir) ? fs.readdirSync(dir) : []) { const at = path.join(dir, id), file = path.join(at, 'pack.json'); if (!ID.test(id) || !fs.existsSync(file)) continue;
      try { all.set(id, this.read(id, at, file, mine)); } catch (e) { wrong.push(`The look in ${path.join(path.basename(dir), id)} has a mistake in its pack.json: ${e.message}`.slice(0, 300)); } }
    this.problem = wrong[0] ?? null; return [...all.values()].sort((a, b) => a.name.localeCompare(b.name));
  }
  read(id, at, file, mine) { // read again only when something in the folder changed
    const key = `${fs.statSync(file).mtimeMs}|${fs.statSync(at).mtimeMs}`, was = this.seen.get(at); if (was?.key === key) return was.pack; const p = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); if (!p || typeof p !== 'object' || Array.isArray(p)) throw new Error('it should start with {');
    const colors = Object.fromEntries(Object.entries(p.colors ?? {}).filter(([n, c]) => Object.hasOwn(PAINT, n) && /^#[0-9a-f]{6}$/i.test(c)).map(([n, c]) => [n, c.toLowerCase()])), files = fs.readdirSync(at).filter((f) => FILE.test(f) && isPicture(path.join(at, f))).slice(0, 400).map((f) => f.slice(0, -4)).sort();
    const pack = { id, name: text(p.name, 40) || id, by: text(p.by, 60), colors, files, mine }; this.seen.set(at, { key, pack }); return pack;
  }
  // One picture, or null. `key`: the page has shown that it has the key.
  file(id, name, key) { if (!ID.test(id) || !FILE.test(name)) return null; for (const [dir, mine] of [...this.dirs].reverse()) { const at = path.join(dir, id); if (!fs.existsSync(path.join(at, 'pack.json'))) continue; const f = path.join(at, name); return (!mine || key) && isPicture(f) ? fs.readFileSync(f) : null; } return null; }
}
