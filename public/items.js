// Numbered items ("1. this 2. that", "(1) this (2) that") each on a line of their own, also when they were typed on one line.
const MARK = /(^|\s)(?:\*\*)?(\(?)(\d{1,2})([.)])(?:\*\*)?(?=\s+\S)/g;
const before = (t, i) => t.slice(0, i).match(/(\S+)\s*$/)?.[1].toLowerCase(), whole = (p) => /\p{L}/u.test(p) && !['**', '`'].some((m) => p.split(m).length % 2 === 0); // a piece has words, and no bold or code cut in half
// One line of text as [what stands before the items, item, item, ...], or [the line] if it holds no run of 1, 2 and so on.
export function items(line) {
  const marks = [...line.matchAll(MARK)].map((m) => ({ at: m.index + m[1].length, n: +m[3], style: m[2] + m[4] }));
  for (const style of ['.', ')', '()']) { let run = []; for (const m of marks) if (m.style === style) { if (m.n === 1 && run.length < 2) run = [m.at]; else if (m.n === run.length + 1) run.push(m.at); } // from the last 1 before the 2
    if (run.length < 2 || before(line, run[0]) === before(line, run[1])) continue; // "Phase 1. ... Phase 2. ..." is a name, not a list
    const cut = run.map((at, i) => line.slice(at, run[i + 1]).trim()), pre = line.slice(0, run[0]).trimEnd(); if (cut.every(whole) && (!pre || whole(pre))) return [pre, ...cut]; }
  return [line];
}
export const ownLines = (text) => text.split('\n').map((l) => { const [pre, ...run] = items(l); return run.length ? [pre, ...run].filter(Boolean).join('\n') : l; }).join('\n');
export const listed = (text) => text.split('\n').filter((l) => /^\s*(?:\(?\d{1,2}[.)]|[-*•])\s/.test(l)).length > 1;
