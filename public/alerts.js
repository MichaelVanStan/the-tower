// Tells you when someone starts to need you while you are looking at something else. At most one alert is up at a time: it is
// about everything that came up since you last looked at the tower, so ten agents never make ten alerts.
export const LEVELS = { need: 'When anyone needs me, or a reminder is due', now: 'Only what can’t wait: an agent is stuck without me, or a reminder is due', all: 'Also when a report needs your feedback', off: 'Never' };
const BOARDS = { need: ['now', 'next'], now: ['now'], all: ['now', 'next', 'read'], off: [] };
export const levelOf = (l) => Object.hasOwn(BOARDS, l ?? '') ? l : 'need';

export class Alerts {
  told = null; up = [];
  // `wants`: all that wants you right now, as { key, board, ... }. A key is one message of one thread, so nothing is told twice.
  // Gives back what the alert should be about: null to leave it as it is, [] to take it away. `loud`: something was added.
  look(wants, level, here) {
    const first = !this.told, fresh = wants.filter((w) => !this.told?.has(w.key)); this.told ??= new Set(); for (const w of wants) this.told.add(w.key); // what was there when the page opened is not news
    const was = this.up, now = new Map(wants.map((w) => [w.key, w])), still = here ? [] : was.filter((w) => now.has(w.key)).map((w) => now.get(w.key)), added = first || here ? [] : fresh.filter((w) => BOARDS[levelOf(level)].includes(w.board));
    this.up = [...added, ...still]; return added.length || still.length !== was.length ? { about: this.up, loud: added.length > 0 } : null;
  }
}
const LEAD = { blocked: 'needs input', failed: 'could not answer', decide: 'needs your answer', act: 'has something for you to do', back: 'is back, as you asked', report: 'is waiting for your feedback', remind: 'Reminder' };
// The words on it. `about` is newest first: { who, kind, text, urgent }.
export function wording(about) {
  const [a] = about, line = (w) => w.kind === 'remind' ? `Reminder: ${w.text}` : `${w.who}: ${w.text || LEAD[w.kind]}`; if (!a) return null;
  if (about.length === 1) return a.kind === 'remind' ? { title: `Reminder${a.who ? ` for ${a.who}` : ''}`, body: a.text } : { title: `${a.urgent ? 'Urgent: ' : ''}${a.who} ${LEAD[a.kind] ?? 'needs you'}`, body: a.text ?? '' };
  const read = about.every((w) => w.kind === 'report'), more = about.length - 3; return { title: `${about.length} ${read ? 'threads are waiting for your feedback' : 'things need you'}`, body: about.slice(0, 3).map(line).join('\n') + (more > 0 ? `\nand ${more} more` : '') };
}
