// Looks through what is about to be committed for anything private: files from the private folder, keys, and the words in
// private/words.txt (one per line: project names, your name, your email). Runs before each commit once `npm run guard` is on.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, PRIVATE } from '../private.mjs';

const git = (...a) => execFileSync('git', a, { cwd: ROOT, maxBuffer: 256e6 }), list = path.join(PRIVATE, 'words.txt');
const words = fs.existsSync(list) ? fs.readFileSync(list, 'utf8').split(/\r?\n/).map((w) => w.trim().toLowerCase()).filter((w) => w && !w.startsWith('#')) : [];
// The project's own address on GitHub is public, even when your name is part of it. So is the copyright line in LICENSE. Your name anywhere else still counts.
let home = ''; try { home = git('remote', 'get-url', 'origin').toString().trim().toLowerCase().match(/github\.com[/:]([^/\s]+\/[^/\s]+?)(\.git)?$/)?.[1] ?? ''; } catch { /* no address yet */ }
const open = (t) => (home ? ['github.com/', 'raw.githubusercontent.com/'].reduce((x, site) => x.split(`${site}${home}`).join(''), t) : t);
const all = process.argv.includes('--all'), files = git(...(all ? ['ls-files', '-z'] : ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'])).toString().split('\0').filter(Boolean), found = [];
for (const f of files) {
  if (/^(private|data)\//.test(f) || /(^|\/)\.env$/.test(f)) { found.push(`${f}: this file is private`); continue; }
  const body = git('show', `:${f}`), text = body.toString('utf8'), low = open((f === 'LICENSE' ? text.replace(/^Copyright .*$/m, '') : text).toLowerCase()), hit = (w) => low.includes(w) || f.toLowerCase().includes(w);
  for (const w of words) if (body.includes(0) ? w.length > 5 && hit(w) : hit(w)) found.push(`${f}: "${w}"`); // short words turn up by chance inside pictures
  if (/\bsk-[A-Za-z0-9_-]{20,}|\bgh[pousr]_[A-Za-z0-9]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY/.test(text)) found.push(`${f}: looks like a key`);
}
if (found.length) { console.error(`Not committed, because this looks private:\n  ${found.join('\n  ')}\nMove it to the private folder, or change private/words.txt.`); process.exit(1); }
if (all) console.log(`${files.length} files checked, ${words.length} private words, nothing found.`);
