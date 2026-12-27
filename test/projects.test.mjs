// Adding a project from a folder. Real folders and a real Git, in a temporary place; Orca is a list that remembers what it got.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { Projects } from '../projects.mjs';

const HOME = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tower home '))), at = (...p) => path.join(HOME, ...p), make = (...p) => { fs.mkdirSync(at(...p), { recursive: true }); return at(...p); }, git = (dir, ...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8', stdio: 'pipe' }).trim();
after(() => fs.rmSync(HOME, { recursive: true, force: true, maxRetries: 5 }));
const office = (refuse) => { const got = [], repos = []; let asked = 0; const p = new Projects(async (...a) => { got.push(a); if (refuse) throw new Error(refuse); repos.push({ id: `r${repos.length}`, path: a[3].replaceAll('\\', '/'), kind: a.includes('folder') ? 'folder' : 'git' }); }, { home: HOME }); return { p, got, repos, add: (b) => p.add(b, () => repos, async () => { asked++; }), asked: () => asked }; };
for (const d of ['work/alpha', 'work/beta', 'work/node_modules', 'work/.hidden', 'other/gamma', 'AppData', 'Library']) make(d); fs.writeFileSync(at('work', 'a file.txt'), 'x');

test('starts where most of your projects are, and marks the ones the tower has', async () => {
  const { p } = office(), repos = [{ path: at('work', 'alpha') }, { path: at('work', 'gone') }, { path: at('other', 'gamma') }, { path: undefined }], l = await p.list('', repos);
  assert.equal(l.at, at('work')); assert.equal(l.up, HOME); assert.deepEqual(l.list.map((d) => [d.name, d.known]).sort(), [['alpha', true], ['beta', false]]); assert.ok(!l.list.find((d) => d.known).fresh);
  assert.equal((await p.list('', [])).at, HOME); assert.equal((await p.list('', [{ path: at('nowhere', 'x') }])).at, HOME);
});
test('what you made today goes first, the rest by name', async () => {
  const l = await office().p.list(at('work'), [], Date.now() + 9 * 864e5); assert.deepEqual(l.list.map((d) => [d.name, d.fresh]), [['alpha', false], ['beta', false]]);
  const now = await office().p.list(at('work'), [{ path: at('work', 'alpha') }]); assert.deepEqual(now.list.map((d) => [d.name, d.fresh]), [['beta', true], ['alpha', false]]);
});
test('a place can be typed or pasted, and a wrong one says so', async () => {
  const { p } = office(); for (const t of ['~/work', 'work', `"${at('work')}"`, ` ${at('work')} `]) assert.equal((await p.list(t, [])).at, at('work'), t);
  assert.deepEqual((await p.list('~', [])).list.map((d) => d.name).sort(), ['other', 'work']); await assert.rejects(p.list('~/nope', []), /There is no folder at/); await assert.rejects(p.list(at('work', 'a file.txt'), []), /There is no folder at/);
});
test('Windows shows its drives above the top folder', { skip: process.platform !== 'win32' }, async () => {
  const { p } = office(), top = path.parse(HOME).root, l = await p.list(top, []); assert.equal(l.up, '*'); const all = await p.list(l.up, []); assert.ok(all.list.some((d) => d.path.toLowerCase() === top.toLowerCase())); assert.deepEqual([all.at, all.up], ['', null]);
  assert.equal(p.where(top.slice(0, 2)), top);
});
test('an empty folder gets Git and a first commit, so a worker can have a copy', async () => {
  const o = office(), dir = make('work', 'fresh'); fs.writeFileSync(path.join(dir, '.DS_Store'), ''); assert.equal((await o.p.about(dir, [])).kind, 'empty'); const r = await o.add({ at: dir, git: true });
  assert.deepEqual([r.kind, o.got, o.asked()], ['git', [['repo', 'add', '--path', dir]], 1]); assert.equal(git(dir, 'rev-list', '--count', 'HEAD'), '1'); git(dir, 'worktree', 'add', at('copy'), '-b', 'copy'); assert.equal((await o.p.about(dir, [])).kind, 'git');
});
test('a folder where Git was started but nothing was saved gets its first commit too', async () => { const o = office(), dir = make('work', 'started'); git(dir, 'init'); assert.equal((await o.p.about(dir, [])).kind, 'empty'); await o.add({ at: dir, git: true }); assert.equal(git(dir, 'rev-list', '--count', 'HEAD'), '1'); });
test('without Git, and with files in it, a folder is left as it is', async () => {
  const o = office(), plain = make('work', 'plain'), full = make('work', 'full'); fs.writeFileSync(path.join(full, 'notes.txt'), 'mine'); assert.equal((await o.p.about(full, [])).kind, 'files');
  assert.equal((await o.add({ at: plain, git: false })).kind, 'folder'); assert.equal((await o.add({ at: full, git: true })).kind, 'folder'); assert.deepEqual([fs.readdirSync(plain), fs.readdirSync(full)], [[], ['notes.txt']]);
});
test('a folder that has Git goes to Orca with it, untouched', async () => { const o = office(), dir = make('work', 'mine'); git(dir, 'init'); fs.writeFileSync(path.join(dir, 'a.txt'), 'a'); assert.equal((await o.add({ at: dir })).kind, 'git'); assert.match(git(dir, 'status', '--porcelain'), /\?\? a\.txt/); });
test('makes the folder when you only have a name, and a second try carries on', async () => {
  const sad = office('Orca is busy'); await assert.rejects(sad.add({ at: at('work'), name: 'Moon base', git: true }), /Orca is busy/); const o = office(), r = await o.add({ at: at('work'), name: ' Moon base ', git: true }); assert.equal(path.resolve(r.path), at('work', 'Moon base')); assert.equal(git(at('work', 'Moon base'), 'rev-list', '--count', 'HEAD'), '1');
  await assert.rejects(o.add({ at: at('work'), name: 'full' }), /already a folder called full/); for (const bad of ['', ' ', '..', '.x', 'a/b', 'a\\b', 'x:y', 'end.', 'con', 'NUL.txt', 'x'.repeat(81)]) await assert.rejects(o.add({ at: at('work'), name: bad }), /for the name of the folder/, bad); assert.equal(o.got.length, 1);
});
test('one the tower has already is not added twice', async () => { const o = office(), dir = make('work', 'twice'), a = await o.add({ at: dir }), b = await o.add({ at: dir }); assert.equal(a, b); assert.equal(o.got.length, 1); });
test('never your whole home folder or disk', async () => { const o = office(); for (const big of ['~', path.dirname(HOME), path.parse(HOME).root]) { assert.ok((await o.p.about(big, [])).whole, big); await assert.rejects(o.add({ at: big }), /too much for one project/); } await assert.rejects(o.add({}), /Choose a folder first/); assert.equal(o.got.length, 0); });
test('without Git on the computer, a new folder is a plain one', async () => { const p = new Projects(async () => {}, { home: HOME, git: 'no-such-git' }); assert.equal((await p.list('', [])).git, false); });
