// In which order the floors stand, and where one lands when you drag it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { inOrder, share, landing, moved } from '../public/floors.js';
import { Order } from '../rooms.mjs';

const big = (repo, rows = 1) => ({ repo, rows }), small = (repo) => ({ repo, small: true, rows: 1 }), names = (L) => L.map((u) => u.repo).join(' ');
const all = [small('a'), big('B'), small('c'), big('D'), small('e')], floors = (units, fromTop) => share(inOrder(units, fromTop)).map((f) => f.map((u) => u.repo).join('+')).join(' ');
test('until you move one: big projects first, then the small ones, two to a floor', () => { assert.equal(floors(all), 'B D a+c e'); assert.equal(floors(all, []), 'B D a+c e'); assert.equal(floors([]), ''); });
test('your order wins, also over size, and whoever is new to it comes below', () => {
  assert.equal(floors(all, ['e', 'D', 'B', 'a', 'c']), 'e D B a+c'); assert.equal(floors(all, ['c', 'gone']), 'c B D a+e'); assert.equal(floors(all, ['a', 'c', 'B', 'e', 'D']), 'a+c B e D');
  assert.equal(floors([small('a'), small('B'), big('D')], ['B', 'D', 'a']), 'B D a', 'a big project that got smaller stays where it was');
});
test('moving one leaves the rest as it was, also what is not here today', () => {
  assert.deepEqual(moved([], ['B', 'D', 'a', 'c'], 'c', 'B', false), ['c', 'B', 'D', 'a']); assert.deepEqual(moved(['B', 'away', 'D'], ['B', 'D', 'a'], 'B', 'a', true), ['away', 'D', 'a', 'B']);
  assert.deepEqual(moved(['B', 'away', 'D'], ['B', 'D', 'a'], 'a', 'B', true), ['B', 'a', 'away', 'D']);
});
// The tower as drawn: floors of 100, 200 wide. Two that share a floor have half of it each.
const draw = (units) => { let y = 0; return share(units).flatMap((f, i, F) => { const top = y, bottom = y += 100 * f[0].rows, half = f[0].small && (f.length === 2 || i === F.length - 1); return f.map((u, k) => ({ repo: u.repo, small: !!u.small, x: half ? k * 100 : 0, w: half ? 100 : 200, top, bottom })); }); };
const drop = (units, repo, x, y) => { const to = landing(draw(units), repo, x, y); return to && names(inOrder(units, moved([], units.map((u) => u.repo), repo, to.to, to.after))); };
test('a big floor lands above or below the floor you point at', () => {
  const U = [big('A'), big('B', 2), small('c'), small('d'), small('e')]; assert.equal(drop(U, 'A', 50, 50), null); assert.equal(drop(U, 'A', 50, 120), null, 'right above the next one is where it is'); assert.equal(drop(U, 'A', 50, 250), 'B A c d e');
  assert.equal(drop(U, 'B', 50, 20), 'B A c d e'); assert.equal(drop(U, 'B', 50, 250), null, 'over its own second floor'); assert.equal(drop(U, 'A', 50, 310), 'B A c d e'); assert.equal(drop(U, 'A', 50, 380), 'B c d A e', 'never between two that share a floor'); assert.equal(drop(U, 'A', 150, 310), 'B A c d e');
});
test('past the top or the bottom counts as the first or the last place', () => { const U = [big('A'), big('B'), small('c')]; assert.equal(drop(U, 'c', 20, -80), 'c A B'); assert.equal(drop(U, 'A', 20, 900), 'B c A'); assert.equal(drop(U, 'c', 20, 900), null); assert.equal(drop(U, 'A', -50, -80), null); });
test('a small one lands above or below a big one, and on a small floor in the half you point at', () => {
  const U = [big('A'), small('b'), small('c'), small('d'), small('e'), big('F'), small('g')]; // A, b+c, d+e, F, g and an empty half
  assert.equal(drop(U, 'e', 20, 30), 'e A b c d F g'); assert.equal(drop(U, 'e', 20, 80), 'A e b c d F g');
  for (const [who, x, y, floor, side] of [['e', 20, 150, 1, 0], ['e', 150, 150, 1, 1], ['b', 20, 250, 2, 0], ['b', 150, 250, 2, 1], ['b', 150, 150, 1, 1], ['c', 20, 150, 1, 0], ['g', 150, 250, 2, 1]]) { const F = share(inOrder(U, drop(U, who, x, y).split(' '))).map((f) => f.map((u) => u.repo)); assert.equal(F[floor][side], who, `${who} to floor ${floor}, side ${side}: ${F.join(' / ')}`); }
  assert.equal(drop(U, 'b', 150, 450), 'A c d e F g b', 'the empty half beside the last one'); assert.equal(drop(U, 'b', 20, 450), 'A c d e F b g');
});
test('it says what to show: a line between two floors, or half a floor', () => {
  const D = draw([big('A'), big('B'), small('c'), small('d'), small('e')]); assert.deepEqual(landing(D, 'B', 20, 10), { to: 'A', after: false, line: 0 }); assert.deepEqual(landing(D, 'A', 20, 190), { to: 'B', after: true, line: 200 });
  assert.deepEqual(landing(D, 'e', 150, 250), { to: 'd', after: false, half: { x: 100, w: 100, top: 200, bottom: 300 } }); assert.equal(landing(D, 'nobody', 20, 10), null);
});
test('the order is kept in your private folder, without names nobody knows', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tower floors ')); try {
    const o = new Order(dir); assert.deepEqual(o.list, []); o.set(['b', 'a', 'b', 'x', 'room:1'], ['a', 'b', 'room:1']); assert.deepEqual(o.list, ['b', 'a', 'room:1']); assert.deepEqual(new Order(dir).list, ['b', 'a', 'room:1']);
    o.set(['a', 'b', 'room:1'], ['a']); assert.deepEqual(o.list, ['a', 'b'], 'a project Orca does not list right now keeps its place, a room that is gone does not'); for (const bad of [null, 'a', [1], [''], ['a'.repeat(1001)], Array(5001).fill('a')]) assert.throws(() => o.set(bad, ['a'])); assert.deepEqual(o.list, ['a', 'b']); o.set([], []); assert.deepEqual(new Order(dir).list, []);
  } finally { fs.rmSync(dir, { recursive: true }); }
});
