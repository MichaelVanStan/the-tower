// Web addresses in messages, made into links that open in a new tab: plain ones, <address> and [words](address). Only web
// addresses, so nothing else in a message can become something to press.
const WEB = /(?<![\w@/.-])(?:https?:\/\/|www\.(?=[\w-]+\.\w)|(?:localhost|127\.0\.0\.1):(?=\d))(?:(?!\*\*)[^\s<>"'`{}|\\^\u2010-\u2027\u3000-\u303f\uff00-\uff65\uE000\uE001])+/gi, HOST = /^https?:\/\/[^/?#]*\w/i;
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// The full stop or bracket after an address belongs to the sentence, unless the bracket was opened inside the address.
const more = (s, a, b) => s.split(a).length > s.split(b).length;
function tidy(s) { while (/[.,;:!?*~]$/.test(s) || (s.endsWith(')') && more(s, ')', '(')) || (s.endsWith(']') && more(s, ']', '['))) s = s.slice(0, -1); return s; }
export function addresses(text) {
  return [...text.matchAll(WEB)].map((m) => { const t = tidy(m[0]); return { at: m.index, text: t, cut: text[m.index + m[0].length] === '…', href: /^http/i.test(t) ? t : `${/^www/i.test(t) ? 'https' : 'http'}://${t}` }; })
    .filter((a) => !a.cut && HOST.test(a.href)).map(({ at, text, href }) => ({ at, text, href })); // cut short, it would lead to the wrong page
}
export const link = (href, html) => `<a href="${esc(href)}" target="_blank" rel="noreferrer noopener">${html}</a>`;
const over = (text, rest, one) => { let out = '', at = 0; for (const a of addresses(text)) { out += rest(text.slice(at, a.at)) + one(link(a.href, esc(a.text))); at = a.at + a.text.length; } return out + rest(text.slice(at)); };
// Plain text, such as your own messages.
export const linked = (text) => over(String(text ?? ''), esc, (h) => h);
// One line of an answer, with its bold, code and links. Finished pieces wait outside the text (as \uE000number\uE001), so that nothing
// inside an address is read as bold.
const LEAN = /(?<=^|[\s(—>]|&quot;)\*(?=[^\s*./])([^*]*[^\s*])\*(?=$|[\s.,;:!?)—<]|&quot;)/g; // *like this*, but not 2 * 3 or *.js
const style = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*((?:[^*]|\*(?!\*))+)\*\*/g, '<b>$1</b>').replace(LEAN, '<i>$1</i>');
const PIECE = /`([^`]+)`|\[([^\]]+)\]\((https?:\/\/(?:[^\s()]|\([^\s()]*\))+)\)|<(https?:\/\/[^\s<>]+)>/gi;
export function inline(s) {
  const done = [], keep = (h) => `\uE000${done.push(h) - 1}\uE001`;
  const t = s.replace(/[\uE000\uE001]/g, '').replace(PIECE, (_, code, words, to, plain) => keep(code ? `<code>${linked(code)}</code>` : words ? link(to, style(words)) : link(plain, esc(plain))));
  return style(over(t, (x) => x, keep)).replace(/\uE000(\d+)\uE001/g, (_, i) => done[i]);
}
