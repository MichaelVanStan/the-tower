// What is yours, and never part of the shared code, lives in one folder that git ignores: your settings and logos, what each
// thread needs, who you hired, pasted pictures. Move it with OFFICE_DATA.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.dirname(fileURLToPath(import.meta.url));
export const PRIVATE = path.resolve(process.env.OFFICE_DATA || path.join(ROOT, 'private'));
const good = new Map(), wrong = new Map(), plain = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
// Read again each time, so an edit shows within seconds. A file with a typing mistake keeps its last good version.
function read(file) {
  try { const v = fs.existsSync(file) ? plain(JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))) : {}; good.set(file, v); wrong.delete(file); return v; }
  catch (e) { wrong.set(file, `${path.basename(file)} has a mistake in it, so the last good version is in use: ${e.message}`.slice(0, 300)); return good.get(file) ?? {}; }
}
// The shared defaults, with yours on top. `rooms` and `kitchen` are merged one entry at a time.
export const defaults = () => read(path.join(ROOT, 'office.config.json'));
export function settings() {
  const base = defaults(), mine = read(path.join(PRIVATE, 'settings.json'));
  return { ...base, ...mine, rooms: { ...plain(base.rooms), ...plain(mine.rooms) }, kitchen: { ...plain(base.kitchen), ...plain(mine.kitchen) }, logos: read(path.join(PRIVATE, 'logos.json')) };
}
// PORT wins, so a second tower can be tried beside the first.
export const port = () => { const n = Number(process.env.PORT || settings().port); return Number.isInteger(n) && n > 0 && n < 65536 ? n : 4317; };
export const problem = () => [...wrong.values()][0] ?? null;
