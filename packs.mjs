// Finds the looks for the whole tower: folders in public/packs, which everyone gets, and in packs in your private folder.
// A pack is only pictures and colors. Nothing in it is ever run, so one from a stranger is safe to try.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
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
    this.problem = wrong[0] ?? null; return [...all.values()].map(({ id, name, by, mine, v }) => ({ id, name, by, mine, v })).sort((a, b) => a.name.localeCompare(b.name));
  }
  read(id, at, file, mine) { // read again only when something in the folder changed
    const key = [file, at, path.join(at, 'sheet.png'), path.join(at, 'sky.png')].map((f) => fs.statSync(f, { throwIfNoEntry: false })?.mtimeMs ?? 0).join('|'), was = this.seen.get(at); if (was?.key === key) return was.pack; const p = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); if (!p || typeof p !== 'object' || Array.isArray(p)) throw new Error('it should start with {');
    const colors = Object.fromEntries(Object.entries(p.colors ?? {}).filter(([n, c]) => Object.hasOwn(PAINT, n) && /^#[0-9a-f]{6}$/i.test(c)).map(([n, c]) => [n, c.toLowerCase()])), files = fs.readdirSync(at).filter((f) => FILE.test(f) && isPicture(path.join(at, f))).slice(0, 400).map((f) => f.slice(0, -4)).sort();
    const spot = (r) => Array.isArray(r) && r.length === 4 && r.every((n) => Number.isInteger(n) && n >= 0 && n <= 4096) && r[2] > 0 && r[3] > 0, sheet = files.includes('sheet') ? Object.fromEntries(Object.entries(p.sheet ?? {}).filter(([n, r]) => /^[A-Za-z0-9][\w.-]{0,40}$/.test(n) && spot(r)).slice(0, 400)) : {};
    const pack = { id, name: text(p.name, 40) || id, by: text(p.by, 60), colors, files: files.filter((f) => f !== 'sheet'), sheet, ...(Array.isArray(p.screen) && p.screen.length === 3 && p.screen.every((n) => Number.isInteger(n) && n >= 0 && n <= 60) ? { screen: p.screen } : {}), mine, v: createHash('sha1').update(key).digest('hex').slice(0, 10) }; this.seen.set(at, { key, pack }); return pack;
  }
  // Yours before everyone's. `key`: the page has shown that it has the key.
  at(id, key) { if (!ID.test(id)) return null; for (const [dir, mine] of [...this.dirs].reverse()) { const at = path.join(dir, id); if (fs.existsSync(path.join(at, 'pack.json'))) return !mine || key ? { at, mine } : null; } return null; }
  // The whole look, checked, and one of its pictures. Null if there is none.
  about(id, key) { const p = this.at(id, key); if (!p) return null; try { return this.read(id, p.at, path.join(p.at, 'pack.json'), p.mine); } catch { return null; } }
  file(id, name, key) { const p = FILE.test(name) && this.at(id, key), f = p && path.join(p.at, name); return p && isPicture(f) ? fs.readFileSync(f) : null; }
}
