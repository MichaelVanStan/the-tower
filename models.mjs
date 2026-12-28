// Which model each Claude worker is on, and whether a newer one of its kind is out. A Claude Code that is already running
// keeps to the models it came with: neither /clear nor /model brings a newer one. Only a fresh start does (Leaving.renew).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { historyOf } from './asked.mjs';

const MIN = 6e4, TAILS = [4e5, 4e6], AT_ONCE = 4;
// "claude-opus-5-6", "claude-haiku-4-5-20251001", or "Opus 5.6" as Claude Code writes it on its screen.
export function parse(name) {
  const m = String(name ?? '').match(/^(?:claude-)?([a-z]+)[- ](\d{1,2})(?:[-.](\d{1,2}))?(?!\d)/i), kind = m?.[1].toLowerCase(); if (!m || kind === 'claude') return null;
  return { kind, n: m[2] * 100 + Number(m[3] ?? 0), name: `${kind[0].toUpperCase()}${kind.slice(1)} ${m[2]}${m[3] ? `.${m[3]}` : ''}` };
}
// The newest of each kind, from what the installed Claude Code offers. That is what a fresh start can get.
export function newest(list) {
  const top = new Map(); for (const { id } of list ?? []) { const m = /^claude-/.test(id) ? parse(id) : null; if (m && !(top.get(m.kind)?.n >= m.n)) top.set(m.kind, { ...m, id }); } return top;
}
// Claude Code opens with its version and model, and shows that again after a clear.
export const onScreen = (lines) => parse([...(lines ?? []).join('\n').matchAll(/Claude Code v[\d.]+[^A-Za-z]*([A-Z][a-z]+ \d{1,2}(?:\.\d{1,2})?)\b/g)].at(-1)?.[1]);
// The model that gave the last answer in a conversation, and when.
export async function lastModel(file) {
  const h = await fs.promises.open(file); try { const { size } = await h.stat();
    for (const tail of TAILS) { const n = Math.min(size, tail), b = Buffer.alloc(n); await h.read(b, 0, n, size - n);
      for (const l of b.toString('utf8').split('\n').reverse()) { if (!l.includes('"assistant"')) continue; let j; try { j = JSON.parse(l); } catch { continue; } const m = j.type === 'assistant' && !j.isSidechain && parse(j.message?.model); if (m) return { ...m, at: Date.parse(j.timestamp) || null }; }
      if (n === size) break; }
    return null; } finally { await h.close(); }
}
const version = (r) => String(r.version ?? '').split('.').reduce((n, x) => n * 1e4 + (Number(x) || 0), 0);
const here = (p) => { const r = path.resolve(p); return process.platform === 'win32' ? r.toLowerCase() : r; };

export class Models {
  constructor(orca, onChange, home = path.join(os.homedir(), '.claude')) { Object.assign(this, { orca, onChange, home, top: new Map(), seen: new Map(), next: 0, busy: false }); }
  of(a) { const m = this.seen.get(a.id)?.model, top = m && this.top.get(m.kind); return m ? { name: m.name, newer: top?.n > m.n ? top.name : null } : null; }
  // What to start again with, or null when there is nothing newer.
  newer(a) { const m = this.seen.get(a.id)?.model, top = m && this.top.get(m.kind); return top?.n > m?.n ? top.id : null; }
  async list() {
    if (Date.now() < this.next) return false; this.next = Date.now() + 60 * MIN;
    try { this.top = newest((await this.orca('agent', 'models', '--agent', 'claude')).models); return true; } catch { this.next = Date.now() + 10 * MIN; return false; } // an older Orca has no such list: then nobody is out of date
  }
  // Claude Code notes for each one that runs where it works, what its thread is called and which conversation that is.
  running() {
    const dir = path.join(this.home, 'sessions'); let files; try { files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')); } catch { return []; }
    return files.flatMap((f) => { try { const r = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); process.kill(r.pid, 0); return r.entrypoint === 'cli' && r.cwd && r.sessionId ? [r] : []; } catch { return []; } }); // gone, or half written
  }
  // Undefined: not found, so what we knew still holds. Null: nobody can tell until the next answer.
  async find(a, running) {
    const screen = async () => onScreen((await this.orca('terminal', 'read', '--terminal', a.terminal, '--screen')).terminal?.tail); if (!a.title) return await screen() ?? undefined;
    const all = await Promise.all(running.filter((r) => r.name === a.title && here(r.cwd) === here(a.path)).map(async (r) => {
      const m = await lastModel(path.join(historyOf(r.cwd, path.join(this.home, 'projects')), `${r.sessionId}.jsonl`)).catch(() => undefined); if (!m?.at || !(m.at < r.startedAt)) return m;
      if (a.hired?.model && Math.abs(r.startedAt - a.hired.renewed) < 3 * MIN) return parse(a.hired.model); // started since that answer, by us
      return running.some((o) => version(o) > version(r)) ? m : screen(); // or by you: an older Claude Code has nothing newer either, and for the newest one its screen may still say
    }));
    return all.length && all.every((m) => m?.name === all[0]?.name) ? all[0] : undefined; // two threads with one name: only when they agree
  }
  // Looked up again when a thread starts, stops or gets another name. What could not be found is tried again after a minute.
  // Threads go first: their files are read at once, while each screen is a question to Orca, a few at a time.
  async look(agents) {
    if (this.busy) return; this.busy = true;
    try {
      for (const id of this.seen.keys()) if (!agents.some((a) => a.id === id)) this.seen.delete(id);
      const now = Date.now(), key = (a) => `${a.title}|${a.since}`, todo = agents.filter((a) => a.type === 'claude' && a.terminal?.startsWith('term_') && a.path).filter((a) => { const s = this.seen.get(a.id); return !s || s.key !== key(a) || (s.missing && now - s.at > MIN); });
      let changed = await this.list(); const running = todo.length ? this.running() : [], cleared = todo.filter((a) => !a.title), parts = [todo.filter((a) => a.title)]; for (let i = 0; i < cleared.length; i += AT_ONCE) parts.push(cleared.slice(i, i + AT_ONCE));
      for (const part of parts) { await Promise.all(part.map(async (a) => {
        const was = this.seen.get(a.id)?.model ?? null, found = await this.find(a, running).catch(() => undefined), model = found === undefined ? was : found; this.seen.set(a.id, { key: key(a), at: now, model, missing: !found }); if (model?.name !== was?.name) changed = true;
      })); if (changed) this.onChange(); changed = false; }
    } finally { this.busy = false; }
  }
}
