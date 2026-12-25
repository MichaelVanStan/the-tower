// The one elevator. It works like a real one: it keeps going the way it is headed, stopping for
// anyone inside who wants off and anyone waiting who is going the same way, and only then turns round.
// No drawing in here, so it can be tested on its own. Floors count down from 0 at the top.
export const CAPACITY = 4;
const SPEED = 2.2, DWELL = .5, HOLD = 2.5; // floors per second, seconds open, longest wait for someone hurrying over
export class Lift {
  stretch = null; // how much faster to count floors here, where they are folded and so closer together
  pos = null; dir = 0; open = false; t = 0; pause = 0;
  // Each person has: f (their floor), goal.f (where to), turn (who came first) and
  // stage: null, 'hail' (walking to the door), 'wait' (at the door) or 'in' (in the car; `set` once standing still).
  step(dt, people, home) {
    this.pos ??= home;
    const inside = people.filter((a) => a.stage === 'in'), calls = inside.length < CAPACITY ? people.filter((a) => a.stage === 'wait') : [];
    if (this.open) this.serve(dt, people, inside); else this.travel(dt, inside, calls);
  }
  travel(dt, inside, calls) {
    const P = this.pos, near = (L) => L.reduce((b, k) => b === null || Math.abs(k - P) < Math.abs(b - P) ? k : b, null);
    const stop = (d) => { const ahead = (k) => (k - P) * d > -1e-6, same = [...inside.map((a) => a.goal.f), ...calls.filter((a) => Math.sign(a.goal.f - a.f) === d).map((a) => a.f)].filter(ahead);
      return same.length ? near(same) : calls.map((a) => a.f).filter(ahead).reduce((b, k) => b === null || (k - b) * d > 0 ? k : b, null); }; // else the furthest caller, where it turns round
    let to = null;
    if (!inside.length && !calls.length) { this.dir = 0; to = Math.round(P); if (to === P) return; }
    else { if (!this.dir) { const k = near([...inside.map((a) => a.goal.f), ...calls.map((a) => a.f)]); this.dir = Math.sign(k - P) || Math.sign((calls.find((a) => a.f === k)?.goal.f ?? k) - k) || 1; }
      to = stop(this.dir); if (to === null) { this.dir = -this.dir; to = stop(this.dir); } if (to === null) return; }
    const d = to - P, s = SPEED * dt * (this.stretch?.(P, Math.sign(d)) ?? 1) * Math.min(1, .3 + Math.abs(d) * 1.6);
    if (Math.abs(d) > s) this.pos += Math.sign(d) * s; else { this.pos = to; if (this.dir) { this.open = true; this.t = this.pause = 0; } }
  }
  serve(dt, people, inside) {
    const F = Math.round(this.pos), way = (a) => Math.sign(a.goal.f - F); this.t += dt; this.pause -= dt;
    for (const a of inside) if (a.goal.f === F) { a.stage = null; a.f = F; this.pause = .35; } // off first, then on
    const riders = inside.filter((a) => a.stage === 'in'), waiting = people.filter((a) => a.stage === 'wait'), here = waiting.filter((a) => a.f === F).sort((a, b) => a.turn - b.turn);
    const wanted = (d) => riders.some((a) => way(a) === d) || here.some((a) => way(a) === d) || waiting.some((a) => Math.sign(a.f - F) === d);
    if (!this.dir) this.dir = here.length ? way(here[0]) : wanted(-1) ? -1 : 1; if (!wanted(this.dir)) this.dir = wanted(-this.dir) ? -this.dir : 0;
    const on = here.filter((a) => way(a) === this.dir).slice(0, CAPACITY - riders.length); if (this.pause > 0) return;
    for (const a of on) { a.stage = 'in'; a.set = false; } if (on.length) { this.t = Math.min(this.t, DWELL - .2); return; }
    const hurrying = this.t < HOLD && riders.length < CAPACITY && people.some((a) => a.stage === 'hail' && a.near && a.f === F && (!this.dir || way(a) === this.dir));
    if (this.t >= DWELL && !hurrying && riders.every((a) => a.set)) this.open = false;
  }
}
