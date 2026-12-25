// What each thread needs from you, and so where its person waits: the penthouse (they need you), their desk or kitchen
// table, or the staff room (on a project, with nothing open). Kept apart from the page so it can be tested.
const HOUR = 36e5, DAY = 24 * HOUR;
export const live = (v) => v.state === 'working' && !v.monitoring;
export const inKitchen = (repo, config) => !repo || (config.kitchen?.projects ?? []).includes(repo);
// `used`: new hires who have had something to do.
export function classify(a, config, used = new Set(), now = Date.now()) {
  const n = a.note, back = n?.laterUntil && n.laterUntil <= now, since = back ? n.laterUntil : a.since, age = now - since, rest = (config.staffRoomAfterHours ?? 1) * HOUR; let kind, place = 'desk';
  if (live(a)) kind = 'working'; else if (a.monitoring && !a.message) kind = 'watching';
  else if (a.state === 'done' && !a.message && !a.title && !a.failed) { kind = 'free'; if (!(a.hired && now - a.hired.at < 12 * HOUR && a.since - a.hired.at < 18e4 && !used.has(a.id)) && (a.off || age >= rest)) place = 'lounge'; } // a new hire waits at their own desk, and so does someone with a fresh start, for a while. `off`: you cleared them and were done with them
  else if (!n?.need) kind = a.message ? 'sorting' : 'settled';
  else if (n.parkedAt) kind = 'parked'; // read, and in the parking lot (lot.js) until you come back to it
  else if (n.doneAt || n.repliedAt) kind = 'settled'; else if (n.laterUntil > now) kind = 'later';
  else if (back && !['decide', 'act'].includes(n.need)) { kind = 'back'; place = 'queue'; }
  else if (n.need === 'decide' || n.need === 'act') { kind = a.failed ? 'failed' : a.state === 'done' || a.monitoring ? n.need : 'blocked'; place = 'queue'; } // failed: it stopped on an error and could not answer
  else kind = n.need === 'review' && !n.seenAt ? 'report' : 'settled';
  if (kind === 'settled' && a.monitoring) kind = 'watching'; // nothing for you, but its background job is still going
  const waited = kind === 'parked' ? now - n.parkedAt : age, fresh = ['settled', 'parked'].includes(kind) && waited < rest; if (kind === 'settled' && age > (config.sleepAfterHours ?? 12) * HOUR) kind = 'asleep';
  const room = config.rooms[a.repo] ?? {}, busy = kind === 'working', isOpen = place === 'queue' || ['report', 'later', 'parked'].includes(kind);
  const packed = !busy && !room.keep && place !== 'queue' && waited > DAY * (isOpen ? config.packAwayOpenAfterDays ?? 7 : config.packAwayAfterDays ?? 3); // someone who needs you never disappears
  if ((kind === 'settled' || kind === 'asleep') && !fresh && !packed) place = 'lounge';
  if (place === 'lounge' && inKitchen(a.repo, config)) place = 'desk'; // no project, so no staff room: they stay at their table
  // The board: Important means the agent cannot go on without you, it is time-sensitive, or you asked for it now. Upcoming can wait.
  const board = place === 'queue' ? n.urgent || back || ['blocked', 'failed', 'decide'].includes(kind) ? 'now' : 'next' : kind === 'later' ? 'next' : kind === 'report' ? 'read' : null;
  return { ...a, board, urgent: board === 'now' && !!n.urgent, since, kind, place, age, isOpen, back, packed, star: !!room.star, seen: !!n?.seenAt, fresh, lit: busy || (isOpen && kind !== 'parked') || kind === 'sorting' }; // parked: it can wait, so it keeps no lights on
}
// The staff room holds only so many. Whoever has been quiet longest goes home: out of the picture, but still in the lists, and
// back as soon as there is something for them. Nothing is closed.
export function sendHome(views, config) { views.filter((v) => v.place === 'lounge').sort((a, b) => b.since - a.since).slice(config.staffRoomHolds ?? 6).forEach((v) => { v.place = 'home'; }); }
