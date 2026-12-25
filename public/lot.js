// The parking lot: things you have read and will act on later, with no set time. A thread, one question or offer from it, or
// an idea of your own. They are kept apart from the threads, so nothing is lost when an agent moves on, is cleared or is let go.
// With a time (`until`), it is a reminder instead: it is not in the lot, and comes to you by itself.
// Shared by the server (lot.mjs keeps it on disk) and the demo.
export const KEEP = 30 * 864e5, MAX = 8000; // how long something ticked off can still be put back
const soon = (t, past) => { if (!Number.isFinite(t) || (!past && t < Date.now() - 6e4) || t > Date.now() + 800 * 864e5) throw new Error('that is not a time to come back at'); return t; };
const KINDS = ['thread', 'answer', 'do', 'offer'], clean = (t) => { const s = typeof t === 'string' ? t.trim() : ''; if (!s) throw new Error('there is nothing to park'); if (s.length > MAX) throw new Error('that is too long to park'); return s; };
// Did this come from that agent? The conversation decides, because someone who was let go comes back at another desk.
export const belongs = (i, a) => i.agent && i.agent === a.id ? !i.session || !a.session || i.session === a.session : !!i.session && i.session === a.session;

export class Lot {
  items = [];
  save() {}
  get open() { return this.items.filter((i) => !i.doneAt); }
  find(id) { const i = this.items.find((x) => x.id === id); if (!i) throw new Error('that is no longer in the parking lot'); return i; }
  add(i) { const item = { id: crypto.randomUUID(), at: Date.now(), ...i }; this.items.push(item); this.save(); return item; }
  // `sig` stands for the agent's latest message. A whole thread is parked only until the agent says something new.
  thread(a, sig) { return this.open.find((i) => i.kind === 'thread' && i.sig === sig && belongs(i, a)); }
  since(a, sig) { return this.thread(a, sig)?.at ?? null; }
  park(a, sig, { kind, text, options, about }) {
    const what = KINDS.includes(kind) ? kind : 'thread', said = clean(text), same = what === 'thread' ? this.thread(a, sig) : this.open.find((i) => i.kind === what && i.text === said && belongs(i, a)); if (same) return same;
    return this.add({ kind: what, text: said, options: (Array.isArray(options) ? options : []).filter((o) => typeof o === 'string' && o.trim()).slice(0, 3), sig, agent: a.id, session: a.session ?? null, repo: a.repo, workspace: a.workspace, title: a.title ?? null, about: about || null });
  }
  // An idea of your own. With an `id`, it changes the words of something already here.
  jot({ id, text, repo }) { const said = clean(text), i = id ? this.find(id) : null; if (!i) return this.add({ kind: 'idea', text: said, options: [], repo: repo || '' }); i.text = said; delete i.until; if (i.kind === 'remind' && !i.agent) i.kind = 'idea'; if (i.kind === 'idea') i.repo = repo || ''; this.save(); return i; }
  // "Remind me Monday to check the draft", with or without a thread it is about.
  remind({ text, until, repo, about }, a) { const from = a ? { agent: a.id, session: a.session ?? null, repo: a.repo, workspace: a.workspace, title: a.title ?? null, about: about || null } : { repo: repo || '' }; return this.add({ kind: 'remind', text: clean(text), options: [], until: soon(until), ...from }); }
  // Another time, or none: then it waits in the parking lot.
  time(id, until, text) { const i = this.find(id), said = text === undefined ? i.text : clean(text); if (until === null) delete i.until; else i.until = soon(until, true); i.text = said; i.doneAt = null; this.save(); return i; }
  mark(id, what) { const i = this.find(id); if (what === 'done') i.doneAt = Date.now(); else if (what === 'back') i.doneAt = null; else if (what === 'drop') this.items.splice(this.items.indexOf(i), 1); else throw new Error('Unknown action'); this.save(); }
  // You answered or finished the thread itself. What you parked from it by the piece stays.
  settle(a, sig) { const i = this.thread(a, sig); if (i) this.mark(i.id, 'done'); }
  // An agent that was stopped mid-task and now is not has had its answer. `now` gives what an agent says at this moment.
  sync(agents, now) { for (const i of this.open) if (i.kind === 'thread' && String(i.sig).startsWith('stop:')) { const a = agents.find((x) => belongs(i, x)); if (a && now(a) !== i.sig) this.mark(i.id, 'done'); } }
}
