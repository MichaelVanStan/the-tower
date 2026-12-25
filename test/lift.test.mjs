// 400 random crowds of 12, some changing their mind: everyone arrives, and the car never holds too many.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Lift, CAPACITY } from '../public/lift.js';

const floor = () => Math.random() * 9 | 0;
test('the elevator gets everyone where they are going', () => {
  for (let k = 0; k < 400; k++) {
    const L = new Lift(), P = Array.from({ length: 12 }, (_, i) => ({ f: floor(), goal: { f: floor() }, at: Math.random() * 15, turn: i, stage: null })), there = (p) => p.f === p.goal.f; let t = 0;
    for (; t < 200; t += .04) {
      for (const p of P) {
        if (p.at <= t && !p.stage && !there(p)) { p.stage = Math.random() < .1 ? 'wait' : 'hail'; p.near = true; } else if (p.stage === 'hail') p.stage = 'wait';
        if (p.stage === 'in') p.set = true; if (Math.random() < .0005) p.goal = { f: floor() }; if (p.stage && p.stage !== 'in' && there(p)) p.stage = null;
      }
      L.step(.04, P, 8); assert.ok(P.filter((p) => p.stage === 'in').length <= CAPACITY, 'too many in the car'); if (t > 16 && P.every((p) => there(p) && !p.stage)) break;
    }
    assert.ok(t < 200, 'someone never arrived');
  }
});
