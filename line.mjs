// Keeps a line open to Orca. Starting Orca's command takes a second or more each time, and the tower asks it something all
// the time; the answer itself takes a few milliseconds. So a helper (line-end.mjs) keeps the code of that command loaded,
// from Orca's own folder, and runs it for each question. That code is Orca's and can change: whenever it is not there or does
// not load, and for everything that is not on the list below, the command itself is used, as before.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { ORCA, orcaIn as byCommand, result, failed } from './orca.mjs';

const END = path.join(import.meta.dirname, 'line-end.mjs'), REST = 120000, AGAIN = 600000;
// Short questions, asked often. True: harmless to ask twice, so when the helper stops halfway the command can take over.
const QUICK = new Map([['worktree ps', true], ['worktree set', true], ['repo list', true], ['agent installed', true], ['agent models', true], ['agent read', true], ['terminal read', true], ['terminal switch', true], ['terminal send', false]]);

export class Line {
  constructor(command = ORCA, { by = byCommand } = {}) { Object.assign(this, { command, by, now: null, bad: null, badUntil: 0, falls: 0, restAfter: REST, helpers: new Set() }); }
  // Is the line open? Then asking costs next to nothing.
  get quick() { return !!this.now?.ready; }
  // Where the code of the command is, and a mark that changes when Orca is updated.
  code() {
    if (!path.isAbsolute(this.command)) return null; const mark = (f) => { const { mtimeMs, size } = fs.statSync(f); return `${mtimeMs}-${size}`; };
    try { const app = path.join(path.dirname(fs.realpathSync(this.command)), '..'), file = path.join(app, 'app.asar.unpacked', 'out', 'cli', 'index.js'), whole = path.join(app, 'app.asar'); return { file, mark: `${file}|${mark(file)}|${fs.existsSync(whole) ? mark(whole) : ''}` }; } catch { return null; }
  }
  helper() {
    const c = this.code(); if (!c || (c.mark === this.bad && Date.now() < this.badUntil)) return null; if (this.now?.mark === c.mark) return this.now; if (this.now) this.retire(this.now);
    const p = spawn(process.execPath, [END, c.file], { windowsHide: true, stdio: ['ignore', 'ignore', 'ignore', 'ipc'] }), h = this.now = { p, mark: c.mark, ready: false, asked: new Map(), n: 0, over: false }; this.helpers.add(h);
    const end = () => { if (h.over) return; h.over = true; this.helpers.delete(h); if (this.now === h) this.now = null; if (!h.old && (!h.ready || h.asked.size)) this.fell(h, !h.ready); for (const q of h.asked.values()) q({ gone: true, begun: h.ready }); h.asked.clear(); };
    p.on('message', (m) => { if (m.ready) { h.ready = true; return; } h.asked.get(m.id)?.({ out: m.out }); }); p.on('error', end); p.on('exit', end); p.on('disconnect', end); return h;
  }
  // It did not load, or it keeps falling over: use the command itself for a while, or until Orca is updated.
  fell(h, now) { if (++this.falls >= 5 || now) { this.falls = 0; this.bad = h.mark; this.badUntil = Date.now() + AGAIN; console.error('Orca’s command would not stay loaded, so for now it is started for each question. The tower works, but slower.'); } }
  // No new questions for this one. It stops once it has answered what it was asked.
  retire(h) { if (this.now === h) this.now = null; h.old = true; if (!h.asked.size) h.p.kill(); }
  ask(h, args, timeout) {
    clearTimeout(this.resting); const rest = () => { clearTimeout(this.resting); this.resting = setTimeout(() => this.retire(h), this.restAfter); this.resting.unref(); }; // nobody has the tower open: no need to stay
    return new Promise((ok) => {
      const id = ++h.n, done = (r) => { clearTimeout(late); h.asked.delete(id); if (!h.asked.size) { if (h.old) h.p.kill(); else rest(); } ok(r); }, late = setTimeout(() => { h.old = true; if (this.now === h) this.now = null; this.fell(h); done({ late: true }); }, timeout); h.asked.set(id, done); // it may be stuck, so the next question gets a new one
      h.p.send({ id, args }, (e) => e && h.asked.has(id) && done({ gone: true, begun: false }));
    });
  }
  orcaIn(timeout) {
    return async (...args) => {
      const what = args.slice(0, 2).join(' '), h = QUICK.has(what) ? this.helper() : null; if (!h) return this.by(timeout)(...args);
      const r = await this.ask(h, args, timeout); if (r.late) throw failed({ killed: true }); let j = null; if (!r.gone) try { j = JSON.parse(r.out); } catch { /* it said nothing that can be read */ }
      if (j) { this.falls = 0; return result(j); } if (QUICK.get(what) || (r.gone && !r.begun)) return this.by(timeout)(...args); throw failed(); // what you typed may have arrived: never send it twice
    };
  }
  close() { clearTimeout(this.resting); for (const h of this.helpers) h.old = true; return Promise.all([...this.helpers].map((h) => new Promise((ok) => { h.p.once('exit', ok); h.p.kill(); }))); }
}
export const line = new Line(), orcaIn = (timeout) => line.orcaIn(timeout);
