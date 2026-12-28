// Pictures in your messages. The tower sends a picture as the path of a file in your private folder. Claude Code turns that
// into "[Image #1]", and names the file in a line of its own. The page and the server both read them with this.
const KEPT = /(?:(?<![A-Za-z])[A-Za-z]:[\\/]|(?<!\S)\/)[^\n"]*?[\\/]pictures[\\/]\d{4}-\d\d-\d\d-[0-9a-f]{6}\.(?:png|jpg|gif|webp)|(?<!\S)demo-[0-9a-f]{6}\.png/g, SOURCE = /\[Image: source: ([^\]\n]+)\]/g, MARK = '(picture)';
export const sources = (text) => [...text.matchAll(SOURCE)].map((m) => m[1].trim());
const PASTED = /<\/?pasted_content id="[^"\n>]*">[^\S\n]*\n?/g; // Claude Code puts these around what you paste
// Your words with each picture marked, and the files that are already named in them.
export function split(text) { const pics = []; return { text: text.replace(PASTED, '').replace(KEPT, (p) => { pics.push(p); return MARK; }).replace(/\[Image #\d+\]/g, MARK).trim(), pics }; }
// The same for what Orca passes on: the first 200 letters, which can end halfway a picture's name or a tag, and now and then
// only the last part of a picture's name.
const FRONT = /^[^\s:"]*?\d-[0-9a-f]{6}\.(?:png|jpg|gif|webp)(?!\S)/, BACK = /(?:(?<![A-Za-z])[A-Za-z]:[\\/]|(?<!\S)\/)[^\n":]*?[\\/]pictures(?:[\\/][\w.-]*)?$|\[Image(?: #?\d*)?$|\s*<\/?pasted_[^>\n]*$/;
export function glimpse(text) { const s = split(text), t = s.text.replace(FRONT, MARK); return { ...s, text: text.length < 180 ? t : t.replace(BACK, (m) => /^\s*</.test(m) ? '' : MARK) }; }
// The marks go once every picture can be shown.
export const words = (text, pics = []) => pics.length && pics.length >= text.split(MARK).length - 1 ? text.replaceAll(MARK, ' ').replace(/[ \t]{2,}/g, ' ').trim() : text;
