// What you tell the tower: "next", "later, tomorrow at 9", "open Pizza Corner". English only. It has to be the whole
// sentence: "next week we ship" is no command. Letting people go is not in here on purpose: that takes a click.
import { reminder } from './when.js';

// What the listener is told to expect, and the examples each screen shows.
export const EXPECT = ['Tower', 'next', 'done', 'later', 'park it', 'send it', 'read it to me', 'go back', 'undo', 'open', 'new worker for', 'remind me'];
export const HINTS = { thread: ['next', 'done', 'later, tomorrow at 9', 'park it', 'send it', 'read it to me', 'go back'], tower: ['next', 'read it to me', 'new idea: …', 'remind me Monday to …'], hire: ['start work', 'cancel'] };
const IT = '(?: (?:it|this|that|them|this one|that one|this thread|the thread))?', SAY = [
  ['next', `(?:(?:go to|open|show me|show|take me to) )?(?:the )?next(?: one| thread)?|skip${IT}|who(?:'s| is) next`], ['last', `(?:(?:go back to|go to|open|show me|show) )?(?:the )?(?:last|previous)(?: one| thread)|previous`],
  ['done', `done(?: with (?:it|this|that|this one))?|(?:mark|tick)${IT} (?:as )?(?:done|off)|(?:that's|that is|this is|it's|it is|i'm|i am|all) done(?: with (?:it|this|that|this one))?`], ['park', `park${IT}|put${IT} in the (?:parking )?lot`],
  ['close', `close${IT}|(?:go |snap )?back(?: to the tower)?|go to the tower`], ['undo', `undo${IT}|take (?:that|it) back`], ['send', `send${IT}(?: off)?|send (?:my|the) (?:reply|message|answer)`], ['start', `start work|start (?:it|them)`], ['project', `(?:(?:start|add|make|create|set up) (?:a |another )?(?:new )?|new )project`], ['clear', `(?:clear|reset)(?:${IT}| (?:the |this )?conversation)|(?:start )?(?:a )?new thread|start over`],
  ['read', `read${IT}(?: out)?(?: loud| aloud)?(?: to me)?|read (?:out|aloud)|what (?:does|do|did) (?:it|they) (?:say|want|need)|what needs me|who needs me`], ['stop', `stop(?: reading| talking)?|quiet|be quiet`], ['help', `help|what can i say|commands`], ['nothing', `never ?mind|cancel|forget it`]].map(([what, re]) => [what, new RegExp(`^(?:${re})$`, 'i')]);
const VIEWS = [['talk', /^(?:(?:show|open)(?: me)? )?(?:the |only the )?conversation$/i], ['term', /^(?:(?:show|open)(?: me)? )?(?:the |only the )?terminal$/i], ['both', /^(?:show(?: me)? )?both$/i]];
const cap = (t) => t && t[0].toUpperCase() + t.slice(1), first = (t, re) => t.match(re)?.slice(1).map((x) => x?.trim() ?? '');

// { do, ... }, or null when it is not a command.
export function command(text, now = Date.now()) {
  const t = String(text ?? '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim().replace(/^(?:(?:hey|okay|ok|please|tower|can you|could you|now)\b[,.:!]* )+/i, '').replace(/(?:[,.!?… ]|\b(?:please|thanks|thank you)$)+$/i, '').trim(); if (!t || t.length > 300) return null;
  for (const [what, re] of SAY) if (re.test(t)) return { do: what };
  for (const [to, re] of VIEWS) if (re.test(t)) return { do: 'view', to }; if (/^(?:go )?full ?screen$/i.test(t)) return { do: 'full', to: true }; if (/^(?:smaller|exit full ?screen|leave full ?screen)$/i.test(t)) return { do: 'full', to: false };
  const r = reminder(t, now); if (r) return { do: 'remind', ...r }; let m = first(t, /^(?:later|not now|snooze|set (?:it|this) aside|bring (?:it|this) back|come back(?: to (?:it|this))?)\b[,. ]*(.*)$/i);
  if (m) { if (!m[0]) return /^(?:bring|come)/i.test(t) ? null : { do: 'later', at: null, text: '' }; const w = reminder(`remind me ${m[0].replace(/^(?:until|till) /i, '').replace(/^for /i, 'in ')}`, now); return w && { do: 'later', at: w.at, text: w.text }; }
  if ((m = first(t, /^(?:park|write down|note down|save) (?:an|the|this|my) idea\b[:,. ]*(?:about |for |of |to )?(.+)$/i))) return { do: 'jot', text: cap(m[0]) }; if ((m = first(t, /^(?:(?:start |i have )?(?:a )?new|start an|i have an) idea\b(?:[:,. ]+(?:about |for )?(.+))?$/i))) return { do: 'idea', task: cap(m[0]) };
  if ((m = first(t, /^(?:(?:start|hire|add|get me|i need) )?(?:a )?(?:new )?(?:worker|agent)(?: (?:for|on|in|at) (.+?))?(?:(?: to |[:,.] ?)(.+))?$/i)) && /^(?:start|hire|add|get|i need|a new|new)\b/i.test(t)) return { do: 'new', name: m[0].replace(/^the /i, ''), task: cap(m[1]) };
  if ((m = first(t, /^(?:open|show me|show|go to|take me to|switch to|bring up|find) (?:the |my )?(.+?)(?: (?:thread|floor|project|worker|agent|room))?$/i))) return { do: 'open', name: m[0] };
  return null;
}
// "Use the quick one. Tower, send it." The command at the end of a dictation, and the words before it. Null without the word
// Tower at the start of its own sentence, because "Done." or "Next." can just as well be your answer to an agent.
export function called(text, now = Date.now()) {
  for (const m of [...String(text ?? '').matchAll(/(?:^|(?<=[.!?…]["”']?\s+))(?:(?:hey|okay|ok)[, ]+)?tower[,.:!]* +/gi)].reverse()) { const order = command(text.slice(m.index + m[0].length), now); if (order) return { before: text.slice(0, m.index).trim(), order }; }
  return null;
}
// ---- who you mean ----
const SMALL = new Set(['the', 'a', 'an', 'my', 'that', 'one', 'thread', 'floor', 'about', 'on', 'of', 'for', 'and', 'to', 'in', 'with']), split = (t) => String(t ?? '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w && !SMALL.has(w));
function near(a, b) { // the same word, as far as a listener can tell
  if (a === b) return true; const [s, l] = a.length < b.length ? [a, b] : [b, a]; if (s.length > 3 && l.startsWith(s) && l.length - s.length < 4) return true; if (s.length < 5 || l.length - s.length > 1) return false;
  let i = 0; while (i < s.length && s[i] === l[i]) i++; return s.slice(i + (s.length === l.length ? 1 : 0)) === l.slice(i + 1); // one letter other, or one too many
}
// The threads a name fits best. `list`: { id, floor: [names of the project], own: [workspace, title, what it is about] }.
export function seek(name, list) {
  const q = split(name), all = q.join(''); if (!q.length) return []; const has = (words) => q.every((w) => words.some((x) => near(w, x)));
  const fit = (field, whole, part) => { const w = split(field); if (!w.length) return 0; const j = w.join(''); return j === all ? whole : has(w) || (all.length > 4 && near(all, j)) ? part : 0; };
  const L = list.map((x) => [x, Math.max(...x.floor.map((f) => fit(f, 5, 4)), ...x.own.map((f, i) => i < 2 ? fit(f, 5, 3) : fit(f, 2, 2)), has([...x.floor, ...x.own].flatMap(split)) ? 1 : 0)]), top = Math.max(0, ...L.map(([, n]) => n)); return top ? L.filter(([, n]) => n === top).map(([x]) => x) : [];
}
