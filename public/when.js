// Finds the time in what you type or say: "tomorrow at 3", "Monday morning", "in 2 hours", "Jan 5". English only. The page
// always shows the time it understood before you set it.
const HOUR = 36e5, DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'], MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, 'forty-five': 45, 'a couple of': 2, 'a few': 3, 'half an': .5, 'half a': .5 };
const words = Object.keys(NUM).sort((a, b) => b.length - a.length).join('|'), num = (s) => NUM[s.toLowerCase()] ?? Number(s), hours = 'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve';
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?', LONG = '(sunday|monday|tuesday|wednesday|thursday|friday|saturday)', SHORT = '(sun|mon|tues?|wed|thurs?|thu|fri|sat)\\.?';
const PART = [['morning', 9], ['noon|midday|lunch(?:time)?', 12], ['afternoon', 14], ['end of (?:the )?day|eod', 17], ['evening', 19], ['night', 20]];
const day = (now, add = 0, h = 0, m = 0) => { const d = new Date(now); return +new Date(d.getFullYear(), d.getMonth(), d.getDate() + add, h, m); };

// { at, rest }: the moment, and your words without it. Null when there is no time in them, or only one that has passed.
export function whenIn(text, now = Date.now()) {
  let rest = ` ${text} `, date = null, soon = null, part = null, clock = null, named = ''; const today = new Date(now).getDay();
  const take = (re, use) => { const m = rest.match(new RegExp(re, 'i')); if (!m || use(m) === false) return false; rest = `${rest.slice(0, m.index)} ${rest.slice(m.index + m[0].length)}`; return true; };
  // How far away
  take(`\\b(?:in|after) (?:about )?(${words}|\\d+(?:\\.\\d+)?) ?(m|mins?|minutes?|h|hrs?|hours?|days?|weeks?|months?)\\b(?: from now)?`, ([, n, u]) => { const k = num(n), one = u[0].toLowerCase();
    if (/^mo/i.test(u)) { const d = new Date(now); date = +new Date(d.getFullYear(), d.getMonth() + k, d.getDate()); } else if (one === 'm') soon = now + k * 6e4; else if (one === 'h') soon = now + k * HOUR; else date = day(now, Math.round(k * (one === 'w' ? 7 : 1))); });
  // Which day
  const next = (wd, how) => { const ahead = (wd - today + 7) % 7; if (/next/i.test(how)) { const toMonday = (8 - today) % 7 || 7; date = day(now, toMonday + (wd + 6) % 7); } else { date = day(now, ahead); named = ahead ? 'day' : 'same'; } };
  if (date === null && soon === null) take('\\b(?:(?:by|until) )?(today|tonight|tomorrow|tmrw|tomorow)\\b', ([, d]) => { date = day(now, /^t(omor|m)/i.test(d) ? 1 : 0); named = 'day'; if (/tonight/i.test(d)) part = 20; })
    || take('\\b(?:on |by )?(\\d{4})-(\\d\\d)-(\\d\\d)\\b', ([, y, m, d]) => { date = +new Date(y, m - 1, d); })
    || take(`\\b(?:on |by )?${MONTH} (?:the )?(\\d{1,2})(?:st|nd|rd|th)?\\b`, ([, m, d]) => inYear(m, d)) || take(`\\b(?:on |by )?(?:the )?(\\d{1,2})(?:st|nd|rd|th)? (?:of )?${MONTH}(?= )`, ([, d, m]) => inYear(m, d))
    || take('\\b(?:on|by) the (\\d{1,2})(?:st|nd|rd|th)\\b', ([, d]) => { const n = new Date(now), at = (k) => new Date(n.getFullYear(), n.getMonth() + k, d); let k = +d > n.getDate() ? 0 : 1; while (k < 4 && at(k).getDate() !== +d) k++; date = +at(k); })
    || take(`(?<!\\b(?:the|last|a|this past) )\\b(?:(on|by|this|next) )?${LONG}(?!['’]s)\\b`, ([, how, d]) => next(DAYS.indexOf(d.slice(0, 3).toLowerCase()), how ?? '')) || take(`(?:^ *|\\b(on|by|this|next) )${SHORT}(?=[ ,])`, ([, how, d]) => next(DAYS.indexOf(d.slice(0, 3).toLowerCase()), how ?? ''))
    || take('\\b(?:(?:some ?time|early) )?next week\\b', () => { date = day(now, (8 - today) % 7 || 7); }) || take('\\bnext month\\b', () => { const d = new Date(now); date = +new Date(d.getFullYear(), d.getMonth() + 1, 1); }) || take('\\b(?:on |over )?(?:this|the) weekend\\b', () => { date = day(now, (6 - today + 7) % 7 || 7); });
  function inYear(m, d) { const n = new Date(now), mo = MONTHS.indexOf(m.slice(0, 3).toLowerCase()), at = (y) => new Date(y, mo, d); if (at(n.getFullYear()).getMonth() !== mo) return false; date = +at(n.getFullYear()) < day(now) ? +at(n.getFullYear() + 1) : +at(n.getFullYear()); }
  // What time of day
  for (const [w, h] of PART) if (take(`\\b(?:(?:in the|this|at|by|before) )?(?:${w})\\b`, () => { part = h; })) break;
  const set = (h, m, half) => { if (h > 23 || m > 59) return false; clock = { h, m, half: half?.[0].toLowerCase() }; }, pre = '(?:\\b(?:at|by|around|about|after) |@ ?)?';
  take(`${pre}\\b(\\d{1,2})(?:[:.](\\d\\d))? ?(a\\.?m\\b\\.?|p\\.?m\\b\\.?)`, ([, h, m, x]) => +h > 0 && +h < 13 ? set(+h, +(m ?? 0), x) : false) || take(`${pre}\\b(\\d{1,2}):(\\d\\d)\\b`, ([, h, m]) => set(+h, +m, h.length === 2 && +h < 10 ? 'a' : null))
    || take(`\\b(half past|quarter past|quarter to) (${hours}|\\d{1,2})\\b`, ([, how, n]) => /to/i.test(how) ? set(num(n) === 1 ? 12 : num(n) - 1, 45) : set(num(n), /half/i.test(how) ? 30 : 15)) || take(`${pre}\\b(${hours}|\\d{1,2}) o['’]?clock\\b`, ([, h]) => set(num(h), 0))
    || take(`(?:\\b(?:at|by|around) |@ ?)(${hours}|\\d{1,2})(?=[ ,.!?]*(?:$|to |about |that |and |for |on |[,.!?]))`, ([, h]) => set(num(h), 0));
  if (soon === null && date === null && part === null && !clock) return null;
  let at = soon; if (at === null) {
    const on = (d, h, m = 0) => { const x = new Date(d); return +new Date(x.getFullYear(), x.getMonth(), x.getDate(), h, m); }, base = date ?? day(now), first = (L) => L.find((t) => t > now);
    if (clock) { const { h, m, half } = clock, am = h % 12, pm = am + 12; // "at 3" alone is the next 3 o'clock you would be up for; "Monday at 9" is the morning, "Monday at 3" the afternoon
      const hs = half ? [half === 'a' ? am : pm] : h > 12 || h === 0 ? [h] : part !== null ? [part < 12 ? am : part === 20 && am < 5 ? am + 24 : pm] : date === null || day(now) === date ? [am > 5 ? am : null, pm].filter((x) => x !== null) : [am && am < 7 ? pm : am || 12];
      at = first(hs.map((x) => on(base, x, m))) ?? (date === null ? first(hs.map((x) => day(base, 1, x, m))) : named === 'same' ? on(day(now, 7), hs[0], m) : null); }
    else { at = on(base, part ?? 9); if (at <= now) at = date === null ? day(now, 1, part) : named === 'same' ? on(day(now, 7), part ?? 9) : part === 20 && day(now, 1) - now > 2 * HOUR ? now + HOUR : null; } }
  if (!(at > now) || at - now > 800 * 24 * HOUR) return null;
  return { at, rest: rest.replace(/\s+/g, ' ').replace(/ ([,.!?])/g, '$1').trim() };
}
// "Remind me Monday to check the draft": when, and of what. Null for anything else, such as "remind me why we did this", a
// message that goes on to say more, or something that repeats.
export function reminder(text, now = Date.now()) {
  const m = String(text ?? '').trim().match(/^(?:(?:hey|ok|okay|please|pls|can you|could you)[, ]+)*(?:remind me|set a reminder)\b[,:]? *(.+)$/i); if (!m || m[1].length > 300) return null;
  const said = m[1].replace(/\b([ap])\. ?m\.?/gi, '$1m').replace(/[.!?]+$/, ''); if (/[.!?;]\s+\S/.test(said) || /^(what|why|how|who|where|when|which|again)\b/i.test(said) || /\b(every|each|daily|weekly|monthly)\b/i.test(said)) return null;
  const w = whenIn(said, now); if (!w) return null; const what = w.rest.replace(/^[\s,.:-]*(?:(?:to|about|that|for|of)\b\s*)?/i, '').replace(/[\s,.:-]+(?:(?:at|on|by|in)\s*)?$/i, '').trim();
  return { at: w.at, text: what && what[0].toUpperCase() + what.slice(1) };
}
// "today 9:15 PM", "tomorrow 9:00 AM", "Mon 9:00 AM", "Mon, Jan 4, 9:00 AM"
export function say(at, now = Date.now(), place) {
  const d = new Date(at), n = Math.round((day(at) - day(now)) / (24 * HOUR)), t = d.toLocaleTimeString(place, { hour: 'numeric', minute: '2-digit' });
  return n === 0 ? `today ${t}` : n === 1 ? `tomorrow ${t}` : n > 1 && n < 7 ? `${d.toLocaleDateString(place, { weekday: 'short' })} ${t}` : `${d.toLocaleDateString(place, { weekday: 'short', month: 'short', day: 'numeric', ...(d.getFullYear() === new Date(now).getFullYear() ? {} : { year: 'numeric' }) })}, ${t}`;
}
