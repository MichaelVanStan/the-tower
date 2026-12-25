// Which face someone has. There are eleven people, and one robot for every other kind of agent. On one project they also wear
// the same shirt, so two with the same face would look like one person in two places: a face is not used twice there while
// there are others left. Kept apart from the page so it can be tested.
import { hash } from './themes.js';
const PEOPLE = 11, team = (v) => v.project ?? v.repo;
export const given = (v) => v.hired?.ch ?? v.ch ?? (v.type === 'claude' ? null : PEOPLE); // the face they already had, if any
// `others`: who is in the building, as { ch, v }.
export function faceFor(v, others) {
  const ch = given(v), mates = others.filter((o) => o.v && team(o.v) === team(v)), taken = (k) => mates.filter((o) => o.ch === k).length; if (ch !== null && (v.kind === 'temp' || ch >= PEOPLE || !taken(ch))) return ch; // free agents wear no shirt and keep their face
  const h = hash(v.workspaceId ?? v.id), used = Array(PEOPLE + 1).fill(0); for (const o of others) used[o.ch]++; let best = 0, least = Infinity;
  for (let i = 0; i < PEOPLE; i++) { const k = (h + i) % PEOPLE, score = used[k] + 1000 * taken(k); if (score < least) { least = score; best = k; } } return best;
}
