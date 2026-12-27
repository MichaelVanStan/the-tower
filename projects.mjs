// New projects, from a folder you choose in the page. The page only ever gets the names of folders, never what is in them.
// A folder with files in it is added as it is. Only an empty one can get Git, and then only if you leave that on.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { same } from './ideas.mjs';

const DRIVES = '*'; // above C:\ are the other drives. No folder can have this name on Windows
const HIDDEN = /^[.$]|^(node_modules|System Volume Information)$/i, DULL = /^(\.ds_store|thumbs\.db|desktop\.ini)$/i, DAY = 864e5;
const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i;
const there = (p) => fs.access(p).then(() => true, () => false), soon = (p, ms) => Promise.race([p, new Promise((ok) => setTimeout(ok, ms, false))]);
const why = (e, dir) => new Error(['ENOENT', 'ENOTDIR'].includes(e.code) ? `There is no folder at ${dir}` : ['EACCES', 'EPERM'].includes(e.code) ? `This computer does not let the tower look in ${dir}` : `Could not open ${dir}: ${e.message}`);

export class Projects {
  constructor(orca, { home = os.homedir(), system = process.platform, git = 'git' } = {}) { Object.assign(this, { orca, home, system, bin: git }); }
  git(dir, ...args) { return new Promise((ok, fail) => execFile(this.bin, args, { cwd: dir, timeout: 20000, windowsHide: true, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } }, (e, out, err) => (e ? fail(new Error(String(err || e.message).trim().split('\n').pop())) : ok(out.trim())))); }
  async hasGit() { return (this.found ||= await this.git(this.home, '--version').then(() => true, () => false)); }
  // What was typed or pasted: ~, quotes around it (Windows copies a path that way), or a bare drive.
  where(at) { const t = String(at ?? '').trim().replace(/^"(.*)"$/, '$1'); return path.resolve(this.home, t.replace(/^~(?=$|[\\/])[\\/]?/, '').replace(/^[a-z]:$/i, '$&\\')); }
  // The folder that holds most of your projects, because the next one is probably there too.
  async usual(repos) {
    const n = new Map(); for (const r of repos) if (path.isAbsolute(r.path ?? '')) { const p = path.dirname(path.resolve(r.path)), k = [...n.keys()].find((x) => same(x, p)) ?? p; n.set(k, (n.get(k) ?? 0) + 1); }
    for (const [p] of [...n].sort((a, b) => b[1] - a[1])) if (await soon(there(p), 1500)) return p; return this.home;
  }
  async list(at, repos, now = Date.now()) {
    if (at === DRIVES && this.system === 'win32') { const all = await Promise.all([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(async (c) => (await soon(there(`${c}:\\`), 1500)) && { name: `${c}:`, path: `${c}:\\`, known: false, fresh: false })); return { at: '', up: null, list: all.filter(Boolean), git: await this.hasGit() }; }
    const dir = at ? this.where(at) : await this.usual(repos), top = path.dirname(dir); let all; try { all = await fs.readdir(dir, { withFileTypes: true }); } catch (e) { throw why(e, dir); }
    const atHome = same(dir, this.home), list = (await Promise.all(all.filter((d) => (d.isDirectory() || d.isSymbolicLink()) && !HIDDEN.test(d.name) && !(atHome && /^(AppData|Library)$/.test(d.name))).map(async (d) => {
      const p = path.join(dir, d.name); try { const s = await fs.stat(p); if (!s.isDirectory()) return null; if (d.isSymbolicLink()) await fs.readdir(p); // Windows keeps old names, such as "My Documents", as links nobody may open
        const known = repos.some((r) => r.path && same(r.path, p)); return { name: d.name, path: p, known, made: s.birthtimeMs, fresh: !known && now - s.birthtimeMs < DAY }; } catch { return null; }
    }))).filter(Boolean).sort((a, b) => (b.fresh - a.fresh) || (a.fresh ? b.made - a.made : 0) || a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })); // what you made today goes first
    return { at: dir, up: top !== dir ? top : this.system === 'win32' ? DRIVES : null, list: list.map(({ made, ...x }) => x), git: await this.hasGit() };
  }
  // kind: `git` (each worker can have a copy), `files` (they share the folder), or `empty` (it can still become either).
  async about(at, repos) {
    const dir = this.where(at), known = repos.find((r) => r.path && same(r.path, dir)) ?? null; let all; try { all = await fs.readdir(dir); } catch (e) { throw why(e, dir); }
    const git = all.includes('.git'), empty = !all.some((n) => n !== '.git' && !DULL.test(n)), below = path.relative(dir, this.home), whole = path.dirname(dir) === dir || !(below.startsWith('..') || path.isAbsolute(below));
    return { path: dir, name: path.basename(dir) || dir, known, whole, empty, kind: empty && (!git || !await this.begun(dir)) ? 'empty' : git ? 'git' : 'files' };
  }
  begun(dir) { return this.git(dir, 'rev-parse', '--verify', 'HEAD').then(() => true, () => false); } // has a first commit
  async make(at, name) {
    const n = String(name ?? '').trim(); if (!/^[^<>:"/\\|?*\x00-\x1f]{1,80}$/.test(n) || /^\.|\.$/.test(n) || RESERVED.test(n)) throw new Error('Use letters, numbers, spaces or dashes for the name of the folder');
    const dir = path.join(this.where(at), n); if (await there(dir)) { if (!(await this.about(dir, [])).empty) throw new Error(`There is already a folder called ${n} here, with files in it. Choose it in the list.`); return dir; } // with nothing in it but Git it is fine: a second try, after Orca said no to the first
    try { await fs.mkdir(dir); } catch (e) { throw why(e, dir); } return dir;
  }
  // An empty first commit, because without one there is nothing to make a copy of.
  async begin(dir) {
    if (!await there(path.join(dir, '.git'))) await this.git(dir, 'init'); if (await this.begun(dir)) return;
    const named = await this.git(dir, 'config', 'user.email').catch(() => ''), who = named ? [] : ['-c', 'user.name=The Tower', '-c', 'user.email=tower@localhost']; await this.git(dir, ...who, 'commit', '--allow-empty', '--no-gpg-sign', '-m', 'First commit'); // nobody is there to type a passphrase
  }
  // `at` is the folder itself, or with `name` the place for a new one. `list` asks Orca for its projects again.
  async add({ at, name, git }, repos, list) {
    if (typeof at !== 'string' || !at) throw new Error('Choose a folder first'); const dir = name === undefined ? this.where(at) : await this.make(at, name), a = await this.about(dir, repos()); if (a.known) return a.known;
    if (a.whole) throw new Error('That is too much for one project. Choose a folder inside it.'); const mine = a.kind === 'git' || (a.kind === 'empty' && git === true); if (mine && a.kind === 'empty') try { await this.begin(dir); } catch (e) { throw new Error(`Git could not start there: ${e.message}`); }
    let bad = null; await this.orca('repo', 'add', '--path', dir, ...(mine ? [] : ['--kind', 'folder'])).catch((e) => { bad = e; }); await list();
    const p = repos().find((r) => r.path && same(r.path, dir)); if (!p) throw bad ?? new Error('Orca did not take that folder'); return p;
  }
}
