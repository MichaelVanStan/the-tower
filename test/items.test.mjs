// Numbered items in a message: each one gets its own line, however they were typed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { items, ownLines, listed } from '../public/items.js';

test('items on one line come apart, with what stands before them first', () => {
  assert.deepEqual(items('Three things: 1. Fix the header 2. Make it blue 3. Push it'), ['Three things:', '1. Fix the header', '2. Make it blue', '3. Push it']);
  assert.deepEqual(items('1. What broke, and since when? 2. The smallest fix'), ['', '1. What broke, and since when?', '2. The smallest fix']);
  assert.deepEqual(items('Can you (1) tidy up, then (2) add v1.5'), ['Can you', '(1) tidy up, then', '(2) add v1.5']); assert.deepEqual(items('Do 1) this 2) that'), ['Do', '1) this', '2) that']);
  assert.deepEqual(items('Two ways: **1. Reuse.** Ready. **2.** Rewrite.'), ['Two ways:', '**1. Reuse.** Ready.', '**2.** Rewrite.']);
});
test('a list starts at the last 1 before the 2', () => assert.deepEqual(items('Phase 1. is done. Two ways are left: **1. Tidy up** first 2. Add the `new` part'), ['Phase 1. is done. Two ways are left:', '**1. Tidy up** first', '2. Add the `new` part']));
test('ordinary numbers stay where they are', () => {
  for (const t of ['', 'Nothing here', 'Only 1. of them', 'It took 1.5 hours, then 2.5 more', 'Phase 1. comes first. Phase 2. comes later', 'Am 1. 2. 2026 geht es los', 'Pick 2. or 3. today', 'Run `echo 1. a 2. b` now', 'Say **1. this 2. that** twice']) assert.deepEqual(items(t), [t]);
});
test('a whole message keeps its own lines and spaces', () => {
  assert.equal(ownLines('Hi\n\n  indented\nDo: 1. a 2. b\nBye'), 'Hi\n\n  indented\nDo:\n1. a\n2. b\nBye');
  assert.ok(listed('Three:\n1. a\n2. b')); assert.ok(listed('- a\n- b')); assert.ok(!listed('1. a')); assert.ok(!listed('Just\ntwo lines'));
});
