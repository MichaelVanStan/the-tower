// Clearing a thread and letting a worker go. Both can be undone, because Claude Code keeps every
// conversation on disk: we find which file this agent was writing before we end it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { load, save } from './saved.mjs';

const CLEAR = { claude: '/clear', codex: '/new' }, TAILS = [4e5, 4e6, 4e7], KEEP = 30, UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const flat = (s) => String(s ?? '').replace(/\s+/g, ' ').trim(), sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
// The last thing the agent wrote in a transcript, and the thread's title. Reads the end of the file, and
// further back only when a big tool result sits after the last words.
async function lastSaid(file) {
  const fd = await fs.promises.open(file, 'r');
  try {
    const { size } = await fd.stat();
    for (const tail of TAILS) {
      const n = Math.min(size, tail), b = Buffer.alloc(n), { bytesRead } = await fd.read(b, 0, n, size - n), text = b.toString('utf8', 0, bytesRead);
      for (const l of text.split('\n').reverse()) { if (!l.includes('"assistant"')) continue; let j; try { j = JSON.parse(l); } catch { continue; }
        const t = j.type === 'assistant' && !j.isSidechain && Array.isArray(j.message?.content) ? j.message.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n') : ''; if (t.trim()) return { said: flat(t), text }; }
      if (n === size) break;
    }
    return { said: '', text: '' };
  } finally { await fd.close(); }
}
export class Leaving {
  constructor(dir, orca, hires, projects = path.join(os.homedir(), '.claude', 'projects')) { Object.assign(this, { orca, hires, projects, file: path.join(dir, 'left.json'), cleared: new Map(), clearing: new Set(), wait: 600, limit: 60000 }); this.left = load(this.file, []); }
  save() { this.left = this.left.slice(0, KEEP); save(this.file, this.left); }
  list() { return this.left.map(({ id, repo, workspace, title, about, at }) => ({ id, repo, workspace, title, about, at })); }
  async conversation(a) {
    if (a.type !== 'claude' || !a.path) return null; let said = a.message;
    if (!said && a.session) said = (await this.orca('agent', 'read', a.session, '--limit', '20').catch(() => ({}))).entries?.findLast((e) => e.role === 'assistant' && e.text)?.text;
    const want = flat(said).slice(0, 200), dir = path.join(this.projects, path.resolve(a.path).replace(/[^a-zA-Z0-9]/g, '-')); if (!want) return null;
    let entries; try { entries = await fs.promises.readdir(dir, { withFileTypes: true }); } catch { return null; }
    const files = await Promise.all(entries.filter((e) => e.isFile() && e.name.endsWith('.jsonl') && UUID.test(e.name.slice(0, -6))).map(async ({ name: f }) => {
      try { return { f, t: (await fs.promises.stat(path.join(dir, f))).mtimeMs }; } catch { return null; }
    }));
    const session = String(a.session ?? '').replace(/^orca_session_id:/, ''), ordered = files.filter(Boolean).sort((x, y) => (y.f === `${session}.jsonl`) - (x.f === `${session}.jsonl`) || y.t - x.t).slice(0, 60);
    const same = []; for (const { f } of ordered) { let result; try { result = await lastSaid(path.join(dir, f)); } catch { continue; } const { said, text } = result; if (want.length < 200 ? said === want : said.startsWith(want)) { if (a.title && text.includes(`Title":${JSON.stringify(a.title)}`)) return f.slice(0, -6); same.push(f.slice(0, -6)); } }
    return same.length === 1 ? same[0] : null; // two that ended with the same words and no title to tell them apart: better to say so than to bring back the wrong one
  }
  // `ask` comes back instead of acting when something would be lost; the page then asks once.
  async clear(a, force, current = async () => a) {
    const terminal = a?.terminal; if (this.clearing.has(terminal)) throw new Error('Clear is already in progress for this worker'); this.clearing.add(terminal);
    try { return await this.clearOnce(a, force, current); } finally { this.clearing.delete(terminal); }
  }
  async clearOnce(a, force, current) {
    if (!a.terminal?.startsWith('term_')) throw new Error('this one is a chat, so clear it in Orca');
    if (!CLEAR[a.type]) throw new Error('the tower can only clear Claude and Codex'); if (a.monitoring) throw new Error('a background job is still running'); if (a.state !== 'done') throw new Error('it is in the middle of something'); if (!a.message && !a.title) throw new Error('it is already clear');
    const conv = force ? null : await this.conversation(a), latest = await current();
    if (!latest || latest.terminal !== a.terminal || latest.session !== a.session) throw new Error('the conversation changed while Clear was waiting; refresh and try again');
    if (latest.monitoring) throw new Error('a background job is still running'); if (latest.state !== 'done') throw new Error('it is in the middle of something'); if (!latest.message && !latest.title) throw new Error('it is already clear');
    if (!conv && !force) return { ask: 'lost' };
    await this.orca('terminal', 'send', '--terminal', a.terminal, `--text=${CLEAR[a.type]}`, '--enter'); if (conv) this.cleared.set(a.terminal, conv); return { cleared: true, undo: !!conv };
  }
  async unclear(a) {
    const conv = this.cleared.get(a.terminal); if (!conv) throw new Error('that conversation is no longer at hand. Type /resume in its terminal.'); if (a.message || (a.state !== 'done' && !a.monitoring)) throw new Error('it has already started something new. Type /resume in its terminal.');
    await this.orca('terminal', 'send', '--terminal', a.terminal, `--text=/resume ${conv}`, '--enter'); this.cleared.delete(a.terminal); return { back: true };
  }
  async leave(a, force, ch, about) {
    if (!a.terminal?.startsWith('term_')) throw new Error('this one is a chat, so close it in Orca');
    const talked = !!(a.message || a.title || a.state !== 'done'), conv = talked ? await this.conversation(a) : null;
    if (!force) { if (a.state !== 'done' && !a.monitoring) return { ask: 'working' }; if (a.monitoring) return { ask: 'job' }; if (talked && !conv) return { ask: 'lost' }; }
    await this.orca('terminal', 'close', '--terminal', a.terminal); this.cleared.delete(a.terminal); if (!conv) return { left: null };
    this.keep(a, conv, ch, about); return { left: a.session ?? a.id };
  }
  keep(a, conv, ch, about) { this.left = [{ id: a.session ?? a.id, repo: a.repo, space: a.workspaceId, workspace: a.workspace, title: a.title, about, type: a.type, conv, ch: Number.isInteger(ch) && ch >= 0 && ch < 12 ? ch : null, at: Date.now() }, ...this.left.filter((l) => l.id !== (a.session ?? a.id))]; this.save(); }
  // The same person at the same desk, in a newly started Claude Code on another `model`, with the same conversation. The old
  // one is closed only once the new one is up, so if anything goes wrong before that, nothing has changed. `look` asks Orca who is there.
  async renew(a, { key, ch, model, about, force }, look, run, changed) {
    const busy = (v) => v.monitoring ? 'a background job is still running' : v.state !== 'done' ? 'it is in the middle of something' : '', no = (why) => { throw new Error(why); };
    if (a.type !== 'claude') no('the tower can only update Claude'); if (!a.terminal?.startsWith('term_')) no('this one is a chat, so update it in Orca'); if (busy(a)) no(busy(a));
    const talked = !!(a.message || a.title), [conv, screen] = await Promise.all([talked ? this.conversation(a) : null, force ? null : this.orca('terminal', 'read', '--terminal', a.terminal, '--screen')]); if (talked && !conv) no('its conversation was not found on this computer, so it stays as it is');
    const draft = String(screen?.terminal?.draft ?? '').trim(); if (draft) return { ask: 'draft', draft: draft.slice(0, 200) }; // yours, or a suggestion from Claude Code: Orca can't tell them apart
    const h = await this.hires.launch({ key, repo: a.repo, space: a.workspaceId, workspace: a.workspace, type: 'claude', ch, renews: a.id, joined: a.hired?.at, model }, ['agent', 'launch', '--worktree', `id:${a.workspaceId}`, '--model', model], '', run, changed);
    const until = async (good) => { for (const end = Date.now() + this.limit; Date.now() < end; await sleep(this.wait)) { const all = await look().catch(() => []), v = all.find((x) => x.terminal === h.terminal); if (v && good(v)) return { v, old: all.find((x) => x.terminal === a.terminal) }; } return null; };
    const stop = async (why) => { this.hires.pending.delete(key); if (h.terminal) await this.orca('terminal', 'close', '--terminal', h.terminal).catch(() => {}); no(`${why}, so it stays as it is`); };
    const up = h.terminal && await until((v) => v.state === 'done'); if (!up) await stop('the new one did not start');
    const { v: { id }, old: now } = up; if (!now || busy(now) || now.session !== a.session || now.message !== a.message) await stop('it started something new in the meantime');
    if (conv) this.keep(a, conv, ch, about); const kept = this.left[0]; // on the list of who left until the conversation is open again, so it can't get lost
    try { await this.orca('terminal', 'close', '--terminal', a.terminal); } catch (e) { if (conv) { this.left = this.left.filter((l) => l !== kept); this.save(); } await stop(`the old one did not close (${e.message})`); }
    this.cleared.delete(a.terminal); if (!conv) return { id };
    await this.orca('terminal', 'send', '--terminal', h.terminal, `--text=/resume ${conv}`, '--enter');
    if (!await until((v) => !!v.title)) no('they are on the newer model, but their conversation did not open. Look in their terminal, or bring it back from “Let go earlier” under Manage workers');
    this.left = this.left.filter((l) => l !== kept); this.save(); return { id };
  }
  // Orca starts a fresh agent its usual way, then that agent picks its old conversation up again.
  async rehire({ id, key }, office, run, agents, changed) {
    const l = this.left.find((x) => x.id === id); if (!l) throw new Error('they are no longer on the list'); if (!UUID.test(l.conv)) throw new Error('bad request');
    if (!office.projects.some((p) => p.spaces.some((s) => s.id === l.space))) throw new Error(`the workspace ${l.workspace} is gone from Orca`);
    const h = await this.hires.launch({ key, repo: l.repo, workspace: l.workspace, type: 'claude', ch: l.ch }, ['agent', 'launch', '--worktree', `id:${l.space}`], '', run, changed);
    for (let i = 0; i < 40 && !agents().some((a) => a.terminal === h.terminal && a.state === 'done'); i++) await sleep(500);
    await this.orca('terminal', 'send', '--terminal', h.terminal, `--text=/resume ${l.conv}`, '--enter'); this.left = this.left.filter((x) => x !== l); this.save(); return { back: true };
  }
}
