import test from 'node:test';
import assert from 'node:assert/strict';
import { opens, stacked, usual, keep, drag } from '../public/split.js';

test('the window opens on the conversation, and full screen on both', () => {
  assert.equal(opens({ full: false, saved: null }), 'talk'); assert.equal(opens({ full: true, saved: null }), 'both');
});
test('each size opens on what you last chose for it', () => {
  assert.equal(opens({ full: false, saved: 'both' }), 'both'); assert.equal(opens({ full: true, saved: 'term' }), 'term');
});
test('a stopped agent always shows its terminal, and never costs you the view of both', () => {
  assert.equal(opens({ full: false, saved: 'talk', blocked: true }), 'term'); assert.equal(opens({ full: false, saved: null, blocked: true }), 'term'); assert.equal(opens({ full: true, saved: 'both', blocked: true }), 'both');
});
test('a narrow window puts them above each other, a small laptop does not', () => assert.deepEqual([stacked(1400), stacked(884), stacked(694)], [false, false, true]));
test('the divider follows the pointer', () => assert.deepEqual(drag(700, 1400, false), { hide: null, part: .5 }));
test('neither side gets too small to read', () => {
  assert.deepEqual(drag(200, 1400, false), { hide: null, part: 300 / 1400 }); assert.deepEqual(drag(1150, 1400, false), { hide: null, part: 1040 / 1400 });
});
test('dragging it to an edge hides that side', () => {
  assert.equal(drag(100, 1400, false).hide, 'talk'); assert.equal(drag(1300, 1400, false).hide, 'term'); assert.equal(drag(-50, 1400, false).hide, 'talk'); assert.equal(drag(9999, 1400, false).hide, 'term');
});
test('a saved split still fits after the window got smaller', () => {
  assert.equal(keep(.5, 1400, false), .5); assert.equal(keep(.1, 1000, false), .3); assert.equal(keep(.9, 1000, false), .64);
  const tiny = keep(.9, 100, true); assert.ok(tiny > 0 && tiny < 1);
});
test('nonsense in the browser storage falls back to the usual split', () => { for (const bad of [null, '', 'x', 0, 1, -3, NaN]) assert.equal(keep(bad, 1400, false), usual(false)); assert.equal(keep('.5', 1400, false), .5); });
