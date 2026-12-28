// What you last said in a thread. Orca keeps only the start of it, and its conversation list often begins after it, so this
// reads Claude Code's own history on this computer. For other agents, Orca's version has to do.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { split, glimpse, sources } from './public/pictures.js';

const TAILS = [4e5, 4e6, 4e7], WANT = 6, HOME = path.join(os.homedir(), '.claude', 'projects'), UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.jsonl$/i;
const flat = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
export const historyOf = (folder, home = HOME) => path.join(home, path.resolve(folder).replace(/[^a-zA-Z0-9]/g, '-'));

// The last question an agent left at the end of its message, if there is one.
export function trailingQuestion(text) {
  // Bullets are skipped: a question inside a list is usually something the agent reports, not asks.
  const lines = (text ?? '').trim().split('\n').map((l) => l.trim()).filter(Boolean).slice(-2).filter((l) => !/^([-*]|\d+\.)\s/.test(l)).reverse();
  for (const l of lines) {
    const plain = l.replace(/[*_`]/g, '').trim();
    if (!plain.endsWith('?')) continue;
    return plain.split(/(?<=[.!?])\s+/).filter((s) => s.endsWith('?')).slice(-2).join(' ');
  }
  return null;
}
const point = (said) => { if (!said) return null; const L = said.trim().split('\n').filter((l) => l.trim()), last = L.findLast((l) => !/^\s*([-*|]|\d+\.)\s/.test(l)) ?? L.at(-1); return (trailingQuestion(said) ?? flat(last.replace(/[*_`#]/g, ''))).slice(0, 400); };
const MACHINE = /^(<(local-command|task-notification|system-reminder|cross-session|bash-|command-)|\[Request interrupted|\[Cross-session|You have \d+ orchestration message)/;
export function typed(j) { // your words in one line of history, or null
  if (j.isMeta || j.isSidechain || j.isCompactSummary || (j.origin && j.origin.kind !== 'human')) return null;
  const c = j.type === 'attachment' ? j.attachment?.type === 'queued_command' && !j.attachment.isMeta ? j.attachment.prompt : null : j.message?.content;
  const t = (typeof c === 'string' ? c : Array.isArray(c) && !c.some((x) => x.type === 'tool_result') ? c.filter((x) => x.type === 'text').map((x) => x.text).join('\n') : '').trim();
  const cmd = t.match(/^<command-(?:name|message)>[\s\S]*?<command-name>([^<]+)<|^<command-name>([^<]+)</), args = t.match(/<command-args>([\s\S]*?)<\/command-args>/)?.[1].trim();
  if (cmd) return args ? `${cmd[1] ?? cmd[2]} ${args}` : null; return !t || MACHINE.test(t) ? null : t;
}
// Everything you said in a piece of history, oldest first. `to`: what the agent had just asked, or its last line.
export function asksIn(text) {
  const out = []; let said = null, mine = null; // mine: your message, until the agent answers. Its pictures are named right after it.
  for (const l of text.split('\n')) {
    if (!/"type":"(user|assistant)"|"queued_command"/.test(l) || l.includes('"type":"tool_result"')) continue; let j; try { j = JSON.parse(l); } catch { continue; }
    if (j.type === 'assistant') { const t = !j.isSidechain && Array.isArray(j.message?.content) ? j.message.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n').trim() : ''; if (t) said = t; mine = null; continue; }
    if (j.isMeta) { const c = j.message?.content, s = sources(typeof c === 'string' ? c : Array.isArray(c) ? c.map((x) => x.text ?? '').join('\n') : ''); if (mine && s.length) mine.pics = [...new Set([...mine.pics ?? [], ...s])]; continue; }
    const t = j.type === 'user' || j.type === 'attachment' ? typed(j) : null; if (!t) continue; const w = split(t); if (w.text === out.at(-1)?.text) continue; mine = { text: w.text.slice(0, 8000), at: Date.parse(j.timestamp) || null, to: point(said), ...(w.pics.length ? { pics: w.pics } : {}) }; out.push(mine);
  }
  return out;
}
const tail = async (file, size, n) => { const h = await fs.promises.open(file), b = Buffer.alloc(Math.min(size, n)); try { await h.read(b, 0, b.length, size - b.length); } finally { await h.close(); } return b.toString('utf8'); };
export async function lastAsks(a, home = HOME) {
  const known = { asks: a.prompt?.trim() && !MACHINE.test(a.prompt.trim()) ? [{ text: glimpse(a.prompt).text, at: null, to: null }] : [] }; if (a.type !== 'claude' || !a.path || !a.title) return known;
  const dir = historyOf(a.path, home); if (!fs.existsSync(dir)) return known;
  const files = fs.readdirSync(dir).filter((f) => UUID.test(f)).map((f) => { const file = path.join(dir, f), { size, mtimeMs } = fs.statSync(file); return { file, size, mtimeMs }; }).sort((x, y) => y.mtimeMs - x.mtimeMs).slice(0, 60);
  for (const { file, size } of files) { // newest first: a thread that was brought back may have an older copy of itself
    let text = await tail(file, size, TAILS[0]); if (!text.includes(`Title":${JSON.stringify(a.title)}`)) continue; let asks = asksIn(text);
    for (const [i, n] of TAILS.entries()) { if (!i) continue; if (size <= TAILS[i - 1] || asks.length >= (n > 4e6 ? 3 : WANT)) break; text = await tail(file, size, n); asks = asksIn(text); }
    return asks.length ? { asks: asks.slice(-WANT) } : known;
  }
  return known;
}
