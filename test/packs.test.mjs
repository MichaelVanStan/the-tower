// Looks for the whole tower: what is read from a pack's folder, what is refused, and how its pictures are fitted in.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { fileURLToPath } from 'node:url'; import { Packs } from '../packs.mjs';
import { PAINT, fit, spriteFor, shelve } from '../public/pack.js';

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tower packs ')), shared = path.join(DIR, 'shared'), mine = path.join(DIR, 'mine'), PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const put = (dir, id, about, files = {}) => { const d = path.join(dir, id); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'pack.json'), typeof about === 'string' ? about : JSON.stringify(about)); for (const [n, b] of Object.entries(files)) fs.writeFileSync(path.join(d, n), b); };
after(() => fs.rmSync(DIR, { recursive: true, force: true }));

test('no folders means no packs', () => { const p = new Packs(path.join(DIR, 'none'), path.join(DIR, 'neither')); assert.deepEqual(p.list(), []); assert.equal(p.problem, null); });
test('a pack is a folder with a name, colors and pictures; anything else in it is left out', () => {
  put(shared, 'space', { name: ' Space station ', by: 'Someone', colors: { brass: '#aabbcc', shaft: 'red', nothing: '#000000', roof: '#ABCDEF' }, run: 'rm -rf' }, { 'sky.png': PNG, 'desk.png': PNG, 'p0.front.png': PNG, 'notes.txt': 'hello', 'fake.png': 'no picture', 'two words.png': PNG });
  const p = new Packs(shared, mine), [{ v, ...told }] = p.list(), all = p.about('space', false); assert.deepEqual(told, { id: 'space', name: 'Space station', by: 'Someone', mine: false }); assert.equal(all.v, v); assert.deepEqual([all.colors, all.files, all.sheet], [{ brass: '#aabbcc', roof: '#abcdef' }, ['desk', 'p0.front', 'sky'], {}]);
});
test('yours wins over a shared one with the same folder name, and one with a mistake is skipped and named', () => {
  put(mine, 'space', { name: 'My space' }); put(mine, 'broken', '{ "name": '); put(mine, 'nameless', { colors: {} }); put(mine, 'Bad name', { name: 'x' }); const p = new Packs(shared, mine), L = p.list();
  assert.deepEqual(L.map((x) => [x.id, x.name, x.mine]), [['space', 'My space', true], ['nameless', 'nameless', true]]); assert.match(p.problem, /broken/); fs.rmSync(path.join(mine, 'broken'), { recursive: true }); p.list(); assert.equal(p.problem, null); fs.rmSync(path.join(mine, 'space'), { recursive: true });
});
test('gives out only pictures from a pack, and yours only to a page with the key', () => {
  put(mine, 'home', { name: 'Home' }, { 'desk.png': PNG }); const p = new Packs(shared, mine); assert.ok(PNG.equals(p.file('space', 'desk.png', false))); assert.ok(PNG.equals(p.file('home', 'desk.png', true))); assert.equal(p.file('home', 'desk.png', false), null);
  for (const [id, f] of [['space', 'pack.json'], ['space', 'fake.png'], ['space', 'nope.png'], ['space', '../space/desk.png'], ['..', 'desk.png'], ['../mine/home', 'desk.png'], ['', 'desk.png'], ['space', '']]) assert.equal(p.file(id, f, true), null, `${id}/${f}`);
});
test('a picture is used at its own size, and one that is far too big is made to fit', () => {
  assert.deepEqual(fit([60, 40], [57, 41]), [60, 40]); assert.deepEqual(fit([10, 10], [57, 41]), [10, 10]); assert.deepEqual(fit([570, 410], [57, 41]), [57, 41]); assert.deepEqual(fit([1000, 100], [50, 40]), [50, 5]); assert.deepEqual(fit([2000, 1], [50, 40]), [50, 1]);
});
test('a file name says which picture it replaces', () => { const map = { 't.desk': 1, desk: 1, window: 1, 'p0.front': 1 }; assert.deepEqual(['desk', 'window', 'p0.front', 'roof', 'sky', 'zebra', 'constructor'].map((n) => spriteFor(n, map)), ['t.desk', 'window', 'p0.front', 't.roof', null, null, null]); });
test('new pictures get a place of their own below the old ones', () => {
  const { at, height } = shelve([['a', 60, 20], ['b', 60, 30], ['c', 10, 5]], 100, 50); assert.equal(Object.keys(at).length, 3); for (const [n, [x, y, w, h]] of Object.entries(at)) { assert.ok(x >= 0 && x + w <= 100 && y >= 50 && y + h <= height); for (const [m, [X, Y, W, H]] of Object.entries(at)) if (m !== n) assert.ok(x + w <= X || X + W <= x || y + h <= Y || Y + H <= y, `${n} over ${m}`); }
});
test('a huge picture in a small file is left out', () => { const big = Buffer.from(PNG); big.writeUInt32BE(50000, 16); put(shared, 'bomb', { name: 'Big' }, { 'desk.png': big }); assert.deepEqual(new Packs(shared, mine).about('bomb', false).files, []); });
test('many pictures can share one sheet, and places that make no sense are left out', () => {
  put(shared, 'many', { name: 'Many', sheet: { desk: [0, 0, 1, 1], lift: [0, 0, 0, 5], tree: [-1, 0, 5, 5], lamp: 'here', 'a b': [0, 0, 1, 1], exec: [0, 0, 9999, 1] }, screen: [25, 5, 6] }, { 'sheet.png': PNG }); put(shared, 'none', { sheet: { desk: [0, 0, 1, 1] }, screen: [1, 'x', 3] }); const p = new Packs(shared, mine), a = p.about('many', false);
  assert.deepEqual([a.sheet, a.files, a.screen], [{ desk: [0, 0, 1, 1] }, [], [25, 5, 6]]); const b = p.about('none', false); assert.deepEqual([b.sheet, b.screen], [{}, undefined]);
  const was = a.v; fs.utimesSync(path.join(shared, 'many', 'sheet.png'), new Date(), new Date(Date.now() + 5000)); assert.notEqual(p.about('many', false).v, was); // an open page loads the new picture
  put(mine, 'secret', { name: 'Secret' }); assert.equal(p.about('secret', false), null); assert.equal(p.about('secret', true).name, 'Secret'); for (const id of ['nope', '..', '../mine/secret']) assert.equal(p.about(id, true), null, id);
});
test('the looks that come with the tower are whole', () => {
  const dir = new URL('../public/packs/', import.meta.url), p = new Packs(fileURLToPath(dir), path.join(DIR, 'none')), map = JSON.parse(fs.readFileSync(new URL('../public/art/atlas.json', import.meta.url), 'utf8')), ids = p.list().map((x) => x.id); assert.ok(ids.includes('space') && ids.includes('castle')); assert.equal(p.problem, null);
  for (const id of ids) { const a = p.about(id, false), png = p.file(id, 'sheet.png', false), W = png.readUInt32BE(16), H = png.readUInt32BE(20), raw = JSON.parse(fs.readFileSync(new URL(`${id}/pack.json`, dir), 'utf8')); assert.deepEqual([a.colors, a.sheet, a.screen], [raw.colors, raw.sheet, raw.screen], id); assert.deepEqual(a.files, ['sky']); assert.deepEqual(Object.keys(a.colors).sort(), Object.keys(PAINT).sort(), id);
    for (const [n, [x, y, w, h]] of Object.entries(a.sheet)) { const at = spriteFor(n, map); assert.ok(at, `${id}/${n}`); assert.ok(x + w <= W && y + h <= H, `${id}/${n}`); if (map[at]) assert.deepEqual(fit([w, h], map[at].slice(2)), [w, h], `${id}/${n} is too big`); }
    for (const n of Object.keys(map).filter((k) => /^p\d/.test(k))) assert.ok(a.sheet[n], `${id}/${n}`); }
});
test('the guide names every color and has the right names and sizes', () => {
  const guide = fs.readFileSync(new URL('../docs/packs.md', import.meta.url), 'utf8'), map = JSON.parse(fs.readFileSync(new URL('../public/art/atlas.json', import.meta.url), 'utf8')), sizes = [...guide.matchAll(/(\w+) (\d+) × (\d+)(?=[,\s|])/g)].filter(([, n]) => spriteFor(n, map));
  for (const [n, c] of Object.entries(PAINT)) assert.ok(guide.includes(`${n} \`${c}\``), n); assert.ok(sizes.length > 60); for (const [, n, w, h] of sizes) assert.deepEqual(map[spriteFor(n, map)].slice(2), [+w, +h], n);
});
test('every color a pack can change is a color', () => { for (const [n, c] of Object.entries(PAINT)) assert.match(c, /^#[0-9a-f]{6}$/, n); assert.ok(Object.keys(PAINT).length > 30); });
