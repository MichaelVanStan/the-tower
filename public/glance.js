// What the pointer says about someone: the step they are on, in plain words, and the question on their screen when they have
// stopped for one. Kept apart from the page so it can be tested.
export const clip = (text, n) => { const t = String(text ?? '').replace(/\s+/g, ' ').trim(); if (t.length <= n) return t; const at = t.lastIndexOf(' ', n); return `${t.slice(0, at > n * .6 ? at : n).replace(/[\s,.;:]+$/, '')}…`; };
const CUT = 155; // Orca cuts what a tool was given at about 160 letters, so the end of a longer path is not the name of the file
const file = (p) => p.length < CUT && !/["\n<>|*?]/.test(p) && /[^\\/]+\.\w+$/.exec(p)?.[0];
// A command without the folder it goes to and the settings in front of it: `cd /work && CI=1 npm test` is npm test.
const command = (c) => c.replace(/^(?:\s*(?:cd\s+(?:"[^"]*"|\S+?)\s*(?:&&|;)|\w+=(?:"[^"]*"|'[^']*'|[^\s;]*)(?:\s*(?:&&|;)|\s))\s*)+(?=\S)/, '').replace(/(?<![\w:/])(?:[A-Za-z]:)?[\\/](?:[^\s"'\\/]+[\\/]){2,}(?=[^\s"'\\/])/g, ''); // and a file by its name, without the folders it is in
export function step(tool, input) {
  const t = String(tool ?? ''), on = String(input ?? '').trim(), with_ = (words, more) => more ? `${words}: ${clip(more, 80)}` : words, one = (verb) => `${verb} ${file(on) || 'a file'}`; if (!t) return 'Thinking';
  if (/chrome|browser|playwright/i.test(t)) return 'Using the browser';
  if (/^mcp__/.test(t)) return `Using ${t.slice(5).split('__').map((x) => x.replaceAll('_', ' ')).join(': ')}`;
  if (/bash|shell|terminal|exec/i.test(t)) return with_('Running a command', command(on)); if (/edit|write|patch/i.test(t)) return one('Changing'); if (/^read/i.test(t)) return one('Reading');
  if (/^(grep|glob)/i.test(t)) return 'Searching the files'; if (/web_?search/i.test(t)) return with_('Searching the web', on); if (/web_?fetch/i.test(t)) return with_('Reading a web page', on); if (/^(agent|task|workflow)$/i.test(t)) return 'Working with helpers';
  return `Using ${t}`;
}
// The menu an agent shows when it has stopped: { about, ask, options }, or null when there is none on the screen. A menu has a
// pointer in front of one of its numbered lines, which a list in an answer has not.
const RULE = /^\s*[─━═╌┄╭╰┌└▔]{6,}/, OPTION = /^\s*([❯›▶]\s*)?(\d{1,2})[.)]\s+(\S.*)$/, GAP = 6;
export function menu(lines) {
  const L = (lines ?? []).map((l) => l.replace(/^\s*[│┃]/, ' ').replace(/[│┃]\s*$/, '').trimEnd()), of = L.map((l) => l.match(OPTION));
  for (let from = L.length - 1; from >= 0; from--) { if (of[from]?.[2] !== '1') continue; const run = [of[from]]; let last = from; for (let i = from + 1; i < L.length && i - last <= GAP; i++) if (+(of[i]?.[2] ?? 0) === run.length + 1) { run.push(of[i]); last = i; }
    if (run.length < 2 || !run.some((m) => m[1])) continue;
    let top = from; while (top > 0 && from - top < 40 && !RULE.test(L[top - 1])) top--; const boxed = top > 0 && RULE.test(L[top - 1]); // what belongs to the menu stands below a line across the screen
    const parts = [[]]; for (const l of L.slice(top, from)) { const t = l.trim().replace(/^[☐☒☑✔□■◻◼]\s*/, ''); if (!t) parts.push([]); else if (!/^←/.test(t)) parts.at(-1).push(t); } const P = parts.filter((p) => p.length), k = P.findLastIndex((p) => p.join(' ').includes('?')), at = k < 0 ? P.length - 1 : k;
    return { about: P.slice(boxed ? 0 : at).filter((p) => p !== P[at]).flat().slice(0, 4), ask: P[at]?.join(' ') ?? '', options: run.map((m) => m[3].replace(/^\[.?\]\s*/, '').replace(/\s*\((?:esc|\w|shift\+tab)\)$/i, '').trim()) }; }
  return null;
}
