// What each thread needs from you, and so where its person waits: the penthouse (they need you), or their desk or kitchen
// table, asleep once nothing has been open for a while. Kept apart from the page so it can be tested.
const HOUR = 36e5, DAY = 24 * HOUR;
export const live = (v) => v.state === 'working' && !v.monitoring;
export const canClear = (v) => !!v.terminal && !v.terminal.startsWith('orca_session_id:') && ['claude', 'codex'].includes(v.type) && !live(v) && !v.monitoring && v.kind !== 'blocked' && !!(v.message || v.title);
// A newer model is out than the one they run on. Only a fresh start brings it, and that waits until they are done.
export const canRenew = (v) => v.type === 'claude' && !!v.model?.newer && !!v.terminal && !v.terminal.startsWith('orca_session_id:') && v.state === 'done' && !v.monitoring;
export const inKitchen = (repo, config) => !repo || (config.kitchen?.projects ?? []).includes(repo);
// `used`: new hires who have had something to do.
export function classify(a, config, used = new Set(), now = Date.now()) {
  const n = a.note, back = n?.laterUntil && n.laterUntil <= now, since = back ? n.laterUntil : a.since, age = now - since, rest = (config.sleepAfterHours ?? 1) * HOUR; let kind, place = 'desk';
  if (live(a)) kind = 'working'; else if (a.monitoring && !a.message) kind = 'watching';
  else if (a.state === 'done' && !a.message && !a.title && !a.failed) kind = 'free'; // no conversation, so nothing to sleep on: awake, and ready for new work
  else if (!n?.need) kind = a.message ? 'sorting' : 'settled';
  else if (n.parkedAt) kind = 'parked'; // read, and in the parking lot (lot.js) until you come back to it
  else if (n.doneAt || n.repliedAt) kind = 'settled'; else if (n.laterUntil > now) kind = 'later';
  else if (back && !['decide', 'act'].includes(n.need)) { kind = 'back'; place = 'queue'; }
  else if (n.need === 'decide' || n.need === 'act') { kind = a.failed ? 'failed' : a.state === 'done' || a.monitoring ? n.need : 'blocked'; place = 'queue'; } // failed: it stopped on an error and could not answer
  else kind = n.need === 'review' ? 'report' : 'settled';
  if (kind === 'settled' && a.monitoring) kind = 'watching'; // nothing for you, but its background job is still going
  const waited = kind === 'parked' ? now - n.parkedAt : age, joined = a.hired && now - a.hired.at < 12 * HOUR && a.since - a.hired.at < 18e4 && !used.has(a.id); // joined: a new hire who has had nothing to do yet
  const fresh = kind === 'free' ? joined || waited < rest : ['settled', 'parked'].includes(kind) && waited < rest; if (kind === 'settled' && !fresh) kind = 'asleep'; // fresh keeps their floor open
  const room = config.rooms[a.repo] ?? {}, busy = kind === 'working', isOpen = place === 'queue' || ['report', 'later', 'parked'].includes(kind);
  const days = isOpen ? config.packAwayOpenAfterDays : config.packAwayAfterDays, packed = days > 0 && !busy && !room.keep && place !== 'queue' && waited > DAY * days; // off unless your settings say so. Someone who needs you never disappears
  // The board: Important means the agent cannot go on without you, it is time-sensitive, or you asked for it now. Upcoming can wait.
  const board = place === 'queue' ? n.urgent || back || ['blocked', 'failed', 'decide'].includes(kind) ? 'now' : 'next' : kind === 'later' ? 'next' : kind === 'report' ? 'read' : null;
  return { ...a, board, urgent: board === 'now' && !!n.urgent, since, kind, place, age, isOpen, back, packed, star: !!room.star, seen: !!n?.seenAt, fresh, lit: busy || (isOpen && kind !== 'parked') || kind === 'sorting' }; // parked: it can wait, so it keeps no lights on
}
// Who gets the next desk along: new hires, after everyone who was there.
export const oldest = (a, b) => (a.hired?.at ?? 0) - (b.hired?.at ?? 0) || a.id.localeCompare(b.id);
// The desks on a floor, from the elevator: first whoever is awake with something going on, in the order they came, so a reply
// moves nobody. Then the rest, the longest quiet at the far end. So people change desks only when they fall asleep or wake up.
const awake = (v) => !!(v.lit || v.fresh || ['starting', 'watching'].includes(v.kind));
export const nearest = (a, b) => awake(b) - awake(a) || (awake(a) ? 0 : b.since - a.since) || oldest(a, b);
