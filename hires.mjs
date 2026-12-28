// New workers. A hire is a placeholder until Orca reports the agent it started; after that we only
// remember who it was (so the person at the desk keeps the same face) and when they joined.
import path from 'node:path';
import { load, save } from './saved.mjs';

export class Hires {
  constructor(dir) { this.file = path.join(dir, 'hires.json'); this.pending = new Map(); this.staff = load(this.file, {}); }
  // Every value is checked against what Orca itself lists; nothing from the page is trusted.
  check(b, { projects, types }) {
    const p = projects.find((x) => x.id === b.project), space = p?.spaces.find((x) => x.id === b.space), name = String(b.name ?? '').trim(), task = String(b.task ?? '').trim();
    if (!p) throw new Error('Orca does not know that project'); if (b.space && !space) throw new Error('That workspace is gone. Choose another one.');
    if (!types.some((t) => t.id === b.type)) throw new Error('That kind of agent is not installed');
    if (!space && !/^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,59}$/u.test(name)) throw new Error('Use letters, numbers, spaces, dots or dashes for the name'); if (task.length > 8000) throw new Error('That task is too long to start with. Shorten it, or send it after they sit down.');
    return { p, space, name, task };
  }
  async start(b, office, run, changed) {
    const { p, space, name, task } = this.check(b, office);
    await this.launch({ key: b.key, repo: p.repo, space: space?.id ?? null, workspace: space?.name ?? name, type: b.type, ch: b.ch }, space ? ['agent', 'launch', '--worktree', `id:${space.id}`] : ['worktree', 'create', '--repo', `id:${p.id}`, '--name', name, '--no-parent'], task, run, changed); return { started: true };
  }
  async launch({ key, repo, space = null, workspace, type, ch, renews, joined, model }, how, task, run, changed) { // renews: someone who is here already and gets a fresh start on `model`. joined: since when
    if (!/^hire:[\w-]{8,60}$/.test(key) || this.pending.has(key)) throw new Error('Bad request');
    const h = { key, repo, space, workspace, type, ch: Number.isInteger(ch) && ch >= 0 && ch < 12 ? ch : null, at: Date.now(), ...(renews ? { renews, model, joined: joined ?? 0 } : {}) }; this.pending.set(key, h); changed();
    try { const r = await run(...how, '--agent', type, '--surface', 'terminal', ...(task ? [`--prompt=${task}`] : [])); h.terminal = (r.launch ?? r).outcome?.handle ?? r.agentTerminalHandle ?? null; h.started = Date.now(); return h; }
    catch (e) { this.pending.delete(key); changed(); if (e.timedOut) e.message = 'Orca did not answer in time. The worker may still turn up, so check before hiring again.'; throw e; }
  }
  // Swap each placeholder for the real agent once Orca lists it.
  sync(agents) {
    let changed = false;
    for (const [key, h] of this.pending) { const a = h.terminal && agents.find((x) => x.terminal === h.terminal); if (a) { this.staff[a.id] = { key, ch: h.ch, at: h.joined ?? h.at, ...(h.renews ? { model: h.model, renewed: h.at } : {}) }; this.pending.delete(key); changed = true; } else if (h.started && Date.now() - h.started > 180000) this.pending.delete(key); }
    for (const [id, s] of Object.entries(this.staff)) if (Date.now() - s.at > 60 * 864e5 && !agents.some((a) => a.id === id)) { delete this.staff[id]; changed = true; }
    if (changed) save(this.file, this.staff); for (const a of agents) a.hired = this.staff[a.id] ?? null;
  }
}
