// Clearing a thread and letting a worker go. Both can be undone, because Claude Code keeps every
// conversation on disk: we find which file this agent was writing before we end it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CLEAR = { claude: '/clear', codex: '/new' }, TAILS = [4e5, 4e6, 4e7], KEEP = 30, UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const flat = (s) => String(s ?? '').replace(/\s+/g, ' ').trim(), sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
// The last thing the agent wrote in a transcript, and the thread's title. Reads the end of the file, and
// further back only when a big tool result sits after the last words.
function lastSaid(file) {
  const fd = fs.openSync(file, 'r');
  try {
    const { size } = fs.fstatSync(fd);
    for (const tail of TAILS) {
      const n = Math.min(size, tail), b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, size - n); const text = b.toString('utf8');
      for (const l of text.split('\n').reverse()) { if (!l.includes('"assistant"')) continue; let j; try { j = JSON.parse(l); } catch { continue; }
        const t = j.type === 'assistant' && !j.isSidechain && Array.isArray(j.message?.content) ? j.message.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n') : ''; if (t.trim()) return { said: flat(t), text }; }
      if (n === size) break;
    }
    return { said: '', text: '' };
  } finally { fs.closeSync(fd); }
}
export class Leaving {
  constructor(dir, orca, hires) { Object.assign(this, { orca, hires, file: path.join(dir, 'left.json'), cleared: new Map(), off: new Map() }); this.left = fs.existsSync(this.file) ? JSON.parse(fs.readFileSync(this.file, 'utf8')) : []; }
  save() { this.left = this.left.slice(0, KEEP); fs.writeFileSync(this.file, JSON.stringify(this.left, null, 1)); }
  list() { return this.left.map(({ id, repo, workspace, title, about, at }) => ({ id, repo, workspace, title, about, at })); }
  async conversation(a) {
    if (a.type !== 'claude' || !a.path) return null; let said = a.message;
    if (!said && a.session) said = (await this.orca('agent', 'read', a.session, '--limit', '20').catch(() => ({}))).entries?.findLast((e) => e.role === 'assistant' && e.text)?.text;
    const want = flat(said).slice(0, 200), dir = path.join(os.homedir(), '.claude', 'projects', path.resolve(a.path).replace(/[^a-zA-Z0-9]/g, '-')); if (!want || !fs.existsSync(dir)) return null;
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.jsonl') && UUID.test(f.slice(0, -6))).map((f) => ({ f, t: fs.statSync(path.join(dir, f)).mtimeMs })).sort((x, y) => y.t - x.t).slice(0, 60);
    const same = []; for (const { f } of files) { const { said, text } = lastSaid(path.join(dir, f)); if (want.length < 200 ? said === want : said.startsWith(want)) { if (a.title && text.includes(`Title":${JSON.stringify(a.title)}`)) return f.slice(0, -6); same.push(f.slice(0, -6)); } }
    return same.length === 1 ? same[0] : null; // two that ended with the same words and no title to tell them apart: better to say so than to bring back the wrong one
  }
  // Someone you cleared because you were done with them waits in the staff room, until they have work again. `off`: since when.
  isOff(a) { return this.off.has(a.terminal); }
  settle(agents, now = Date.now()) { for (const [t, at] of this.off) { const a = agents.find((x) => x.terminal === t); if (!a || (now - at > 1e4 && a.since > at && (a.message || a.title || a.state !== 'done'))) this.off.delete(t); } } // Orca can show the old conversation for a moment longer
  // `ask` comes back instead of acting when something would be lost; the page then asks once. `stay`: a fresh start at their own desk.
  async clear(a, force, stay) {
    if (!a.terminal?.startsWith('term_')) throw new Error('this one is a chat, so clear it in Orca');
    if (!CLEAR[a.type]) throw new Error('the tower can only clear Claude and Codex'); if (a.state !== 'done' && !a.monitoring) throw new Error('it is in the middle of something'); if (!a.message && !a.title) throw new Error('it is already clear');
    const conv = await this.conversation(a); if (!conv && !force) return { ask: 'lost' };
    await this.orca('terminal', 'send', '--terminal', a.terminal, `--text=${CLEAR[a.type]}`, '--enter'); if (conv) this.cleared.set(a.terminal, conv); if (stay) this.off.delete(a.terminal); else this.off.set(a.terminal, Date.now()); return { cleared: true, undo: !!conv };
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
    this.left = [{ id: a.session ?? a.id, repo: a.repo, space: a.workspaceId, workspace: a.workspace, title: a.title, about, type: a.type, conv, ch: Number.isInteger(ch) && ch >= 0 && ch < 12 ? ch : null, at: Date.now() }, ...this.left.filter((l) => l.id !== a.session)]; this.save(); return { left: a.session ?? a.id };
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
