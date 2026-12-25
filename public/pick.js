// Finding words from a message in the page, and putting the answers you pick into the reply. Kept apart from the page so it
// can be tested. Only letters and digits are compared, so bold, code, curly quotes and line breaks make no difference.
const LINK = /\[([^\]]*)\]\([^)\s]*\)/g;
export const bare = (s) => String(s ?? '').replace(LINK, '$1').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
// Where a quote stands in a row of texts (the text nodes of a message): [{ i, from, to }], one for each text it touches.
export function locate(texts, quote) {
  const want = bare(quote); if (want.length < 6) return []; let all = ''; const at = [];
  texts.forEach((t, i) => { let k = 0; for (const c of t) { for (const l of bare(c)) { all += l; at.push([i, k, k + c.length]); } k += c.length; } });
  const s = all.indexOf(want); if (s < 0) return []; const [i, from] = at[s]; let [j, , to] = at[s + want.length - 1]; while (/[?.!)\]"'”’]/.test(texts[j][to] ?? '')) to++;
  return texts.map((t, k) => ({ i: k, from: k === i ? from : 0, to: k === j ? to : t.length })).filter((p) => p.i >= i && p.i <= j && p.to > p.from);
}
// The reply after you press an answer. With several questions each answer gets its own line, with its question, so the agent
// can tell them apart. Pressing another answer to the same question replaces the first; pressing the same one takes it out.
export const lineFor = (want, option, many) => many ? `${want.text} ${option}` : option;
export function pick(reply, want, option, many) {
  const lines = reply.trimEnd() ? reply.trimEnd().split('\n') : [], mine = want.options.map((o) => lineFor(want, o, many)), line = lineFor(want, option, many), k = lines.findIndex((l) => mine.includes(l.trim()));
  if (k < 0) lines.push(line); else if (lines[k].trim() === line) lines.splice(k, 1); else lines[k] = line; return lines.join('\n');
}
export const picked = (reply, want, option, many) => reply.split('\n').some((l) => l.trim() === lineFor(want, option, many));
