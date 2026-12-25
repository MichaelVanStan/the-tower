// Remembers, per thread, what its latest message needs from you and what you did about it.
// "Opened" and "done" are separate on purpose: reading something does not finish it.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { triage, pickOut, brief, NEEDS } from './triage.mjs';
import { load, save } from './saved.mjs';

const sigOf = (a) => a.failed ? `fail:${a.since}` : a.state === 'blocked' || a.state === 'waiting' ? `stop:${a.since}` : createHash('sha1').update(a.message).digest('hex').slice(0, 16);
// Why it could not answer, in its own words, and what helps if that is plain.
const failure = ({ error, message }) => `${message || 'It stopped on an error. Its terminal says more.'}${error === 'model_not_found' ? ' Type /model in its terminal to choose another one.' : ''}`;
export class ThreadStore {
  constructor(dir, onChange, look = pickOut, onLost = () => {}) {
    this.file = path.join(dir, 'threads.json'); this.log = path.join(dir, 'corrections.jsonl'); this.onChange = onChange; this.busy = false; this.retryAt = 0; this.look = look; this.onLost = onLost; this.looking = false; this.lookAt = 0;
    fs.mkdirSync(dir, { recursive: true }); this.map = load(this.file, {});
    this.fresh = !fs.existsSync(this.file); // first ever run: threads were read before we kept track
  }
  save() { save(this.file, this.map); }
  // An agent whose own turn is over counts as finished, even while a background job of its keeps running.
  has(a) { return (a.state !== 'working' || a.monitoring) && (!!a.message || !!a.failed || !['done', 'working'].includes(a.state)); }
  // Kept while the agent works on its next answer, dropped once the thread is cleared (a cleared agent gets a new session).
  about(a) { const n = this.map[a.id]; return n?.about && (a.message || a.title || a.state !== 'done') && (!n.session || !a.session || n.session === a.session) ? n.about : null; }
  // A conversation that was brought back has its title but reports no message until it speaks again: what we knew still holds.
  resumed(a) { const n = this.map[a.id]; return a.state === 'done' && !a.failed && !a.message && !!a.title && !!n?.session && n.session === a.session; }
  note(a) { const n = this.map[a.id]; if (this.resumed(a)) return n; return this.has(a) && n?.sig === sigOf(a) ? n : null; }
  sync(agents) {
    let changed = false; const now = Date.now();
    for (const a of agents) { const twin = !this.map[a.id] && a.session && Object.values(this.map).find((n) => n.session === a.session); if (twin) { this.map[a.id] = { ...twin }; changed = true; }
      if (!this.has(a)) continue; let n = this.note(a);
      if (!n) { const stopped = a.state !== 'done' && !a.monitoring, rule = stopped || a.failed; this.lost(a);
        n = this.map[a.id] = { sig: sigOf(a), need: a.failed ? 'act' : stopped ? 'decide' : null, headline: a.failed ? failure(a.failed) : stopped ? 'Stopped mid-task and waiting for your answer' : null, replies: a.failed ? ['Try again'] : [], urgent: false, by: rule ? 'rule' : null, at: now, about: this.about(a), session: a.session, seenAt: a.unread || rule || a.monitoring ? null : this.fresh ? a.since : now, seenBefore: this.fresh && !a.unread && !stopped }; changed = true; }
      else if (!n.seenAt && !n.hold && !a.unread && a.state === 'done') { n.seenAt = now; changed = true; } // read in Orca
      if (!n.session && a.session) { n.session = a.session; changed = true; } }
    for (const [id, n] of Object.entries(this.map)) if (now - n.at > 60 * 864e5 && !agents.some((a) => a.id === id)) { delete this.map[id]; changed = true; }
    this.fresh = false; if (changed) this.save(); Promise.all([this.sort(agents), this.pick(agents)]).catch((e) => console.error('Could not keep what a thread needs:', e.message)); // a full disk must not stop the tower
  }
  // Set aside for a reason ("see if the import finished"), and then the agent said something new, or was let go: the reason
  // still counts, so it goes on as a reminder of its own.
  lost(a) { const n = this.map[a.id]; if (n?.laterUntil > Date.now() && n.laterFor && !n.doneAt) { this.onLost(a, { text: n.laterFor, until: n.laterUntil, about: n.about }); n.laterUntil = n.laterFor = null; this.save(); } }
  async sort(agents) {
    if (this.busy || Date.now() < this.retryAt) return; const todo = agents.filter((a) => { const n = this.note(a); return n && (!n.need || n.by === 'fallback' || (n.about == null && a.message)); }).slice(0, 18); if (!todo.length) return;
    this.busy = true; const sigs = todo.map(sigOf);
    const sortPart = async (from) => { const part = todo.slice(from, from + 6), { items } = await triage(part);
      for (const i of items) { i.id += from; const n = this.map[todo[i.id].id]; if (n?.sig !== sigs[i.id]) continue; n.about = i.about; if (!n.need || n.by === 'fallback') Object.assign(n, { need: i.need, headline: i.headline, replies: i.replies.slice(0, 3), urgent: i.urgent, by: 'model' }); } };
    try { await Promise.all([0, 6, 12].filter((from) => from < todo.length).map(sortPart)); }
    catch (e) { if (!e.off) console.error('Sorting failed, using the simple rule for now:', e.message); this.retryAt = Date.now() + 60000; }
    for (const [k, a] of todo.entries()) { const n = this.map[a.id]; if (n?.sig === sigs[k] && !n.need) Object.assign(n, { need: a.question ? 'decide' : 'review', headline: a.question ?? null, by: 'fallback' }); if (n?.sig === sigs[k]) n.about ??= this.retryAt > Date.now() ? null : ''; }
    this.busy = false; this.save(); this.onChange();
  }
  // Its questions and key points, for the thread's window. Those that need you go first.
  async pick(agents) {
    if (this.looking || Date.now() < this.lookAt) return; const rank = (a) => Math.max(0, NEEDS.indexOf(this.note(a).need)), todo = agents.filter((a) => a.message && !a.failed && this.note(a) && !this.note(a).wants).sort((a, b) => rank(a) - rank(b)).slice(0, 6); if (!todo.length) return;
    this.looking = true; const put = (a, sig, got) => { const n = this.map[a.id]; if (n?.sig === sig) Object.assign(n, got); }, long = todo.filter((a) => { if (brief(a.message)) put(a, sigOf(a), { wants: [], points: [] }); return !brief(a.message); }), sigs = long.map(sigOf);
    const part = async (from) => { const some = long.slice(from, from + 2), { items } = await this.look(some); some.forEach((a, k) => { const i = items.find((x) => x.id === k); put(a, sigs[from + k], { wants: i?.wants ?? [], points: i?.points ?? [], when: i?.when ?? null }); }); this.save(); this.onChange(); };
    const all = await Promise.allSettled([0, 2, 4].filter((from) => from < long.length).map(part)), bad = all.find((r) => r.status === 'rejected'); if (bad) { if (!bad.reason.off) console.error('Could not pick out the questions:', bad.reason.message); this.lookAt = Date.now() + 60000; }
    this.looking = false; if (!long.length) { this.save(); this.onChange(); }
  }
  mark(a, what, { until, need, why } = {}) {
    const n = this.note(a); if (!n) return; const now = Date.now();
    if (what === 'seen') { n.seenAt ??= now; n.hold = false; } else if (what === 'unseen') { n.seenAt = n.doneAt = n.repliedAt = null; n.seenBefore = false; n.hold = true; } // hold: you marked it, so Orca's dot does not count
    else if (what === 'done') { n.doneAt = now; n.seenAt ??= now; n.laterUntil = null; } else if (what === 'replied') { n.repliedAt = now; n.seenAt ??= now; }
    else if (what === 'reopen') { n.doneAt = n.laterUntil = n.laterFor = n.repliedAt = null; }
    else if (what === 'later' && Number.isFinite(until)) { n.laterUntil = until; n.laterFor = typeof why === 'string' && why.trim() ? why.trim().slice(0, 300) : null; n.doneAt = null; n.repliedAt = null; n.seenAt ??= now; }
    else if (what === 'sort' && NEEDS.includes(need)) { fs.appendFileSync(this.log, JSON.stringify({ at: now, was: n.need, now: need, headline: n.headline, message: a.message }) + '\n'); n.need = need; n.by = 'you'; }
    else throw new Error('Unknown action'); this.save();
  }
}
