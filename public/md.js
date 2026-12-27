// An answer's Markdown as HTML: headings, lists inside lists, tables, quotes and code. It goes line by line, because agents
// often leave out the empty line before a table or a list. Kept apart from the page so it can be tested.
import { items } from './items.js';
import { inline, linked } from './links.js';

const ITEM = /^(\s*)(?:[-*]|(\d+)\.)\s+(.*)/, HEAD = /^\s{0,3}(#+)\s+(.*)/, RULE = /^\s*([-*_])(?:\s*\1){2,}\s*$/, FENCE = /^(\s*)```[^`]*$/, QUOTE = /^\s{0,3}>/, DIVIDER = /^(?=.*\|)(?=.*-)[\s:|-]+$/;
const DRAWN = /^\s*[|│┃║┌┍┏╔╭├┝┣╠└┕┗╚╰]/; // a table or a box drawn with characters: only lines up in type of one width
const depth = (l) => l.match(/^\s*/)[0].length, cut = (l, n) => l.slice(Math.min(n, depth(l))), pre = (L) => `<pre>${linked(L.join('\n'))}</pre>`;
const lined = (s) => items(s).filter(Boolean).map(inline).join('<br>');
const cells = (l) => l.trim().replace(/^\||(?<!\\)\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replaceAll('\\|', '|'));
const headed = (L, i) => L[i].includes('|') && DIVIDER.test(L[i + 1] ?? '') && cells(L[i]).length === cells(L[i + 1]).length;
const fenceEnd = (L, i) => { const k = L.findIndex((l, j) => j > i && /^\s*```\s*$/.test(l)); return k < 0 ? L.length : k; }; // never closed: all that follows is code

function table(L) {
  const [head, line, ...body] = L.map(cells), side = line.map((c) => /^:.*:$/.test(c) ? ' class="mid"' : /:$/.test(c) ? ' class="right"' : ''), row = (tag, r) => `<tr>${head.map((_, k) => `<${tag}${side[k]}>${inline(r[k] ?? '')}</${tag}>`).join('')}</tr>`;
  return `<div class="wide"><table>${row('th', head)}${body.map((r) => row('td', r)).join('')}</table></div>`;
}
// The list that starts at line i, and the line after it. What is indented under an item belongs to it, also after an empty line.
function list(L, i) {
  const [, , first] = L[i].match(ITEM), at = depth(L[i]), full = (k) => { while (k < L.length && !L[k].trim()) k++; return k; };
  const mine = (k) => { const m = L[k]?.match(ITEM); return m && !RULE.test(L[k]) && !m[2] === !first && Math.abs(depth(L[k]) - at) < 2 ? m : null; }; let out = '';
  for (let m; (m = mine(full(i)));) {
    const under = []; i = full(i) + 1;
    for (let k; (k = full(i)) < L.length && depth(L[k]) > at + 1; i = k + 1) { if (k > i) under.push(''); if (FENCE.test(L[k])) { const e = fenceEnd(L, k); under.push(...L.slice(k, e)); k = e; } if (k < L.length) under.push(L[k]); }
    out += `<li>${lined(m[3])}${under.length ? blocks(under.map((l) => cut(l, depth(under.find((x) => x.trim()))))) : ''}</li>`;
  }
  return [first ? `<ol start="${first}">${out}</ol>` : `<ul>${out}</ul>`, i];
}
function blocks(L) {
  let out = ''; const run = (i, fits) => { let k = i; while (k < L.length && fits(L[k])) k++; return k; };
  for (let i = 0; i < L.length;) { const l = L[i], h = l.match(HEAD), f = l.match(FENCE), one = l.match(/^\s*```(.+)```\s*$/); let k = i + 1;
    if (!l.trim()) { /* only space */ } else if (one) out += pre([one[1]]);
    else if (f) { k = fenceEnd(L, i); out += pre(L.slice(i + 1, k++).map((x) => cut(x, f[1].length))); }
    else if (QUOTE.test(l)) { k = run(i, (x) => QUOTE.test(x)); out += `<blockquote>${md(L.slice(i, k).map((x) => x.replace(/^\s*> ?/, '')).join('\n'))}</blockquote>`; }
    else if (headed(L, i)) { k = run(i + 2, (x) => /^\s*\|/.test(l) ? /^\s*\|/.test(x) : x.includes('|')); out += table(L.slice(i, k)); }
    else if (DRAWN.test(l)) { k = run(i, (x) => DRAWN.test(x)); out += pre(L.slice(i, k)); }
    else if (RULE.test(l)) out += '<hr>'; else if (h) out += h[1].length > 2 ? `<h4>${inline(h[2])}</h4>` : `<h3>${inline(h[2])}</h3>`;
    else if (ITEM.test(l)) { const [html, next] = list(L, i); out += html; k = next; } else out += `<p>${lined(l)}</p>`;
    i = k; }
  return out;
}
export function md(src) {
  const L = src.replace(/\r/g, '').split('\n'), out = []; // "1. this 2. that" on one line is a list too, but not inside code
  for (let i = 0; i < L.length; i++) { if (FENCE.test(L[i])) { const e = fenceEnd(L, i); out.push(...L.slice(i, e + 1)); i = e; } else if (/^\s*1\.\s/.test(L[i]) && !items(L[i])[0]) out.push(...items(L[i]).slice(1).map((x) => ' '.repeat(depth(L[i])) + x)); else out.push(L[i]); }
  return blocks(out);
}
