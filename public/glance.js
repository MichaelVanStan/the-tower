// What the pointer says about someone: what they are busy with, in a word or two, and the question on their screen when they have
// stopped for one. Kept apart from the page so it can be tested.
export const clip = (text, n) => { const t = String(text ?? '').replace(/\s+/g, ' ').trim(); if (t.length <= n) return t; const at = t.lastIndexOf(' ', n); return `${t.slice(0, at > n * .6 ? at : n).replace(/[\s,.;:]+$/, '')}…`; };
// What a command is for. It is never shown itself: it says little to most people. A longer one counts for the most telling
// thing in it, but it only counts as reading or searching if it starts with that: `node make.js | tail` is not reading.
const RUN = '(?:npm|pnpm|yarn|bun|deno|node|tsx|python3?|py|php|ruby|bash|sh|make|go|cargo|dotnet|mvn|gradle|swift)', PACK = '(?:npm|pnpm|yarn|bun|pip3?|uv|brew|apt|apt-get|winget|composer|cargo|gem|poetry)', at = (s) => new RegExp(`^(?:${s})(?![\\w-])`, 'i');
const JOBS = [['Testing', at(`${RUN}\\s(?!(?:i|ci|install|add)\\s)(?:.*[^a-z])?(?:tests?|specs?|pytest|unittest)(?![a-z]).*|pytest|vitest|jest|mocha|playwright|cypress|phpunit|rspec`)], ['Installing', at(`${PACK}\\s+(?:i|ci|install|add|sync)`)], ['Building', at(`${RUN}\\s+(?:run\\s+)?build|(?:docker|vite|next)\\s+build|tsc|make`)],
  ['Coding', /^(?:(?:sed|perl)\s+(?:-\w+\s+)*-\w*i|(?:cat|echo|printf|tee)\b.*(?<![\d&])>>?\s*(?!&|\/dev\/|\$null)\S|(?:node|python3?|py|php|ruby)\s+(?:-\s|-$|-[a-z]*[ce]\s|<<|--input-type))/i], ['Using Git', at('git|gh')]], // a script written on the spot is code too
  LOOKS = [['Searching', at('grep|rg|find|fd|ag|select-string|findstr')], ['Reading', at('cat|head|tail|less|more|sed|awk|ls|dir|tree|wc|jq|type|diff|stat|get-content|get-childitem|gc|gci')], ['Running a script', at(RUN)]];
const SETUP = /^(?:[\s({!]|(?:cd|set-location|mkdir(?:\s+-p)?|sleep|timeout(?:\s+-\S+)*)\s+\S+(?=\s|$)|\$?\w+=\S*(?=\s|$)|\$[\w:]+\s+=\s+q(?=\s|$)|(?:time|npx|sudo|env|export)(?=\s|$)|echo\s+q$)+/i; // Orca puts a command of several lines on one line
function job(c) {
  const parts = c.replace(/<<-?\s*(['"]?)\w+\1(\s*>>?\s*\S+)?[\s\S]*/, '$2').replace(/"(?:[^"\\]|\\.)*(?:"|$)|'[^']*(?:'|$)/g, 'q').split(/&&|\|\||[;|\n]/) // what stands between quotes, or is written to a file, is not a command
    .map((p) => p.replace(SETUP, '').replace(/^(?:\S*[\\/])?(\w+)(?:\.exe)?(?=\s|$)/i, '$1').trim()).filter(Boolean);
  return (JOBS.find(([, is]) => parts.some((p) => is.test(p))) ?? LOOKS.find(([, is]) => is.test(parts[0] ?? '')))?.[0] ?? 'Running a command';
}
export function step(tool, input) {
  const t = String(tool ?? ''), on = String(input ?? '').trim(); if (!t) return 'Thinking';
  if (/chrome|browser|playwright/i.test(t)) return 'Using the browser';
  if (/^mcp__/.test(t)) return `Using ${t.slice(5).split('__').map((x) => x.replaceAll('_', ' ')).join(': ')}`;
  if (/bash|shell|terminal|exec/i.test(t)) return job(on); if (/todo/i.test(t)) return 'Planning'; if (/edit|write|patch/i.test(t)) return /\.(?:mdx?|txt|rst|docx?)$/i.test(on) ? 'Writing' : 'Coding'; if (/^read/i.test(t)) return 'Reading';
  if (/^(grep|glob)/i.test(t)) return 'Searching'; if (/web_?search/i.test(t)) return 'Searching the web'; if (/web_?fetch/i.test(t)) return 'Reading a web page'; if (/^(agent|task|workflow)$|^collaboration|spawn_agent/i.test(t)) return 'Working with helpers';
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
