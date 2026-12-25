// Moving an idea to a floor. A session belongs to its folder, so it can't change project. Instead a new worker starts on that
// floor and gets what the idea's own agent knew: a summary, the whole conversation in a file, and where the idea's files are.
// The old session closes only after the new worker has started, and only when it can be brought back.
import fs from 'node:fs';
import path from 'node:path';
import { typed, historyOf } from './asked.mjs';

const MOST = 8000, OURS = new Set(['agents.md', 'claude.md']), clip = (s, n) => s.length <= n ? s : `${s.slice(0, n - 1).trimEnd()}…`;
const START = 'Read what is below. Then tell me in a few lines how you would do this in this project, and ask what is unclear. Do not build anything yet.';
const lines = function* (text) { for (const l of text.split('\n')) { if (!/"type":"(user|assistant)"|"queued_command"/.test(l)) continue; try { yield JSON.parse(l); } catch { /* cut off, or still being written */ } } };
const parts = (j, type) => j.type === 'assistant' && !j.isSidechain && Array.isArray(j.message?.content) ? j.message.content.filter((c) => c.type === type) : [];

// Both sides of a conversation, from Claude Code's own history: what was said, without the steps in between.
export function talkIn(text) {
  const out = [], add = (who, t) => { const last = out.at(-1); if (!t || (last?.who === who && last.text === t)) return; if (last?.who === who && who === 'agent') last.text += `\n\n${t}`; else out.push({ who, text: t }); };
  for (const j of lines(text)) { if (j.type === 'assistant') add('agent', parts(j, 'text').map((c) => c.text).join('\n').trim()); else if (j.type === 'user' || j.type === 'attachment') add('you', typed(j)); }
  return out;
}
// The same from Orca's list, for other agents. It holds the newest hundred entries.
export const talkOf = (entries) => entries.filter((e) => e.kind !== 'tool' && ['user', 'assistant'].includes(e.role) && e.text?.trim() && !/^<(task-notification|system-reminder|local-command)|^\[Image: source/.test(e.text.trim())).map((e) => ({ who: e.role === 'user' ? 'you' : 'agent', text: e.text.trim() }));

// Which files and folders in the shared folder are this idea's: the ones its agent wrote, or named in a command. A folder it
// only looked at belongs to another idea.
export function ownFiles(text, folder, names) {
  const found = new Set(), bySize = [...names].sort((a, b) => b.length - a.length), low = (s) => s.replace(/\\/g, '/').toLowerCase(), base = `${low(folder)}/`, free = (c) => !c || /[\s/"'`=;:,&|<>()]/.test(c), first = (before) => before.endsWith('/') ? before.endsWith(`/${base.split('/').at(-2)}/`) || /(^|[\s"'`=])\.\/$/.test(before) : free(before.at(-1)); // not the "app" in "another/app"
  for (const j of lines(text)) for (const { input = {} } of parts(j, 'tool_use')) {
    const file = (typeof input.content === 'string' || typeof input.new_string === 'string' || Array.isArray(input.edits) || typeof input.new_source === 'string') && (input.file_path ?? input.notebook_path);
    if (typeof file === 'string') { const f = low(file), at = f.startsWith(base) ? f.slice(base.length) : null, n = at && names.find((x) => low(x) === at.split('/')[0]); if (n) found.add(n); }
    if (typeof input.command === 'string' && /(^|[\s;&|(])(mkdir|md|New-Item|touch|git (init|clone)|npx|npm|cp|mv|cd|python3?|node)\s|>/i.test(input.command)) { let c = low(input.command); for (const n of bySize) for (let i = c.indexOf(low(n)); i >= 0; i = c.indexOf(low(n), i + 1)) if (first(c.slice(0, i)) && free(c[i + n.length])) { found.add(n); c = c.slice(0, i) + ' '.repeat(n.length) + c.slice(i + n.length); } }
  }
  return names.filter((n) => found.has(n));
}

// What the new worker reads first. Everything that has to fit is there; the rest is in the conversation file.
export function brief({ title, want, sum, talk, files, file }) {
  const list = (h, L) => L?.length ? `${h}\n${L.map((x) => `- ${clip(x, 300)}`).join('\n')}` : '', said = talk.filter((t) => t.who === 'you').slice(-6), last = talk.findLast((t) => t.who === 'agent')?.text ?? '';
  const top = [want || START, '---', `This began as an idea in another conversation, "${clip(title, 120)}". That agent can't move into this project, so you are taking the idea over from here.`,
    `The whole conversation: ${file}`, files.length ? `The idea's files, which are outside this project. Copy what belongs here and leave the originals where they are:\n${clip(files.map((f) => `- ${f}`).join('\n'), 1200)}` : 'It has no files of its own yet.'].join('\n\n');
  const middle = clip(sum ? [`The goal: ${clip(sum.aim, 600)}`, list('Already decided:', sum.decided), list('Made so far:', sum.made), list('Still open:', sum.open)].filter(Boolean).join('\n\n') : list('What I said, the newest last:', said.map((t) => t.text.replace(/\s+/g, ' '))), Math.min(2800, MOST - top.length - 10));
  const room = MOST - top.length - middle.length - 60; return [top, middle, last && room > 200 ? `The last answer in that conversation:\n\n${clip(last, room)}` : ''].filter(Boolean).join('\n\n');
}
export const page = (title, talk) => `# ${title}\n\nThe conversation this idea came from.\n\n${talk.map((t) => `## ${t.who === 'you' ? 'Me' : 'Agent'}\n\n${t.text}`).join('\n\n')}\n`;
const plain = (s) => s.replace(/[^\p{L}\p{N} ._-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 50).replace(/^[ ._-]+|[ ._-]+$/g, '') || 'idea';

export class Moving {
  constructor({ orca, hires, leaving, sumUp }) { Object.assign(this, { orca, hires, leaving, sumUp, busy: new Set() }); }
  // `now` finds the idea's agent again after the new worker has started, because you may have said something to it meanwhile.
  async move(a, b, { office, folder, home, about, now }, run, changed) {
    if (a.state !== 'done' || a.monitoring) throw new Error('it is in the middle of something. Move it when it has stopped'); if (!a.message && !a.title) throw new Error('nothing has been said there yet, so start the work on the floor instead');
    this.hires.check(b, office); const want = String(b.task ?? '').trim(); if (want.length > 4000) throw new Error('That is too long to start with. Shorten it, or send it after they sit down.');
    if (this.busy.has(a.id)) throw new Error('it is already on its way'); this.busy.add(a.id); const made = []; let started = false;
    try {
      const conv = await this.leaving.conversation(a), log = conv && path.join(historyOf(a.path, home), `${conv}.jsonl`), text = log ? await fs.promises.readFile(log, 'utf8') : '';
      let talk = talkIn(text); if (!talk.length && a.session) talk = talkOf((await this.orca('agent', 'read', a.session, '--limit', '100').catch(() => ({}))).entries ?? []); if (!talk.length) talk = [a.prompt && { who: 'you', text: a.prompt }, a.message && { who: 'agent', text: a.message }].filter(Boolean);
      const title = a.title || clip(talk[0]?.text.replace(/\s+/g, ' ') ?? 'New idea', 60), names = fs.readdirSync(folder).filter((n) => !n.startsWith('.') && !OURS.has(n.toLowerCase())), own = ownFiles(text, folder, names), dirs = own.filter((n) => fs.statSync(path.join(folder, n)).isDirectory());
      const free = (dir, name, ext) => { for (let i = 1; ; i++) { const p = path.join(dir, `${name}${i > 1 ? ` ${i}` : ''}${ext}`); if (!fs.existsSync(p)) return p; } }; let dir = dirs[0] && path.join(folder, dirs[0]); if (!dir) { dir = free(folder, plain(title), ''); fs.mkdirSync(dir); made.push(dir); }
      const file = free(dir, 'conversation', '.md'); fs.writeFileSync(file, page(title, talk)); made.unshift(file);
      const sum = await this.sumUp({ title, talk }).catch(() => null); // no summary: my own words and the last answer have to do
      await this.hires.start({ ...b, task: brief({ title, want, sum, talk, files: own.map((n) => path.join(folder, n)), file }) }, office, run, changed); started = true;
    } catch (e) { if (!started && !e.timedOut) for (const p of made) try { p.endsWith('.md') ? fs.unlinkSync(p) : fs.rmdirSync(p); } catch { /* something else is in there now */ } throw e; }
    finally { this.busy.delete(a.id); }
    const old = now(); if (!old) return { moved: true, left: null, stays: null };
    try { const r = await this.leaving.leave(old, false, b.ch, about); return { moved: true, left: r.left ?? null, stays: r.ask ?? null }; } catch { return { moved: true, left: null, stays: 'open' }; }
  }
}
