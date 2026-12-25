// Reads and writes what the tower keeps in your private folder. A file is written whole or not at all. One that can't be
// understood is set aside under another name, so it never stops the tower from starting, and nothing is thrown away.
import fs from 'node:fs';
import path from 'node:path';

const aside = []; // told in the page until the tower starts again
export const setAside = () => aside.at(-1) ?? null;
// `empty` is what to start with, and says whether the file holds a list or named entries.
export function load(file, empty) {
  let text; try { text = fs.readFileSync(file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return empty; throw e; } // there, but not to be read now: stop here, or it would be written over
  try { const v = JSON.parse(text.replace(/^\uFEFF/, '')); if (v && typeof v === 'object' && Array.isArray(v) === Array.isArray(empty)) return v; } catch { /* damaged */ }
  const kept = `${file}.damaged-${new Date().toISOString().replace(/[:.]/g, '-')}`; fs.renameSync(file, kept);
  aside.push(`${path.basename(file)} was damaged, so the tower began a new one. The old one is in your private folder, as ${path.basename(kept)}`); console.error(aside.at(-1)); return empty;
}
export function save(file, value) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(`${file}.tmp`, JSON.stringify(value, null, 1)); fs.renameSync(`${file}.tmp`, file); }
