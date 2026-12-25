// One project at a time. The tower's floors are then its workspaces: each is a room, and so is each thread in the project's
// main folder. Everything else (who waits where, folding, looks) works the same, because a room simply takes a project's place.
import { inKitchen } from './where.js';
import { themeFor, colorFor } from './themes.js';

export const isRoom = (k) => String(k ?? '').startsWith('room:');
export const roomKey = (a) => `room:${a.main || !a.workspaceId ? a.session ?? a.id : a.workspaceId}`;
// `focus` is the project chosen in the page. Otherwise `floors` decides: "projects", "threads", or "auto", which gives threads
// the floors when Orca has only one project.
export function mode(config, projects, focus) {
  if (focus && projects.includes(focus)) return { repo: focus, rooms: true };
  const named = projects.filter((r) => !inKitchen(r, config)), f = config.floors ?? 'auto';
  return { repo: null, rooms: f === 'threads' || (f === 'auto' && named.length === 1) };
}
// Ideas belong to no project, so they keep the kitchen in every view.
// What the tower should show: the agents with their room in place of their project, and settings that know those rooms.
export function split(agents, config, m) {
  const list = m.repo ? agents.filter((a) => a.repo === m.repo || a.repo === m.ideas) : agents; if (!m.rooms) return { list, config, homes: new Map() };
  const loose = (a) => a.repo !== m.repo && inKitchen(a.repo, config), saved = config.spaces ?? {}, homes = new Map(), looks = {};
  for (const a of list) { if (loose(a)) continue; const key = roomKey(a), h = homes.get(key); if (!h) homes.set(key, { project: a.repo, space: a.workspaceId, main: !!a.main, name: (a.main && a.title) || a.workspace }); }
  // In the order they were first seen, so rooms keep their place.
  const seen = (k) => saved[k]?.at ?? Infinity, order = [...homes.keys()].map((k, i) => [k, i]).sort((x, y) => (seen(x[0]) === seen(y[0]) ? x[1] - y[1] : seen(x[0]) - seen(y[0])));
  for (const [key] of order) {
    const h = homes.get(key), s = saved[key] ?? {}, taken = [...homes].filter(([k, o]) => k !== key && o.project === h.project).map(([k]) => (looks[k] ?? saved[k])?.color).filter(Boolean);
    looks[key] = { ...s, label: s.label ?? h.name, theme: s.theme || themeFor(h.name), color: s.color ?? colorFor(h.name, taken) };
  }
  const rooms = { ...config.rooms, ...looks }, kitchen = { ...config.kitchen, projects: (config.kitchen?.projects ?? []).filter((r) => r !== m.repo) };
  return { list: list.map((a) => (loose(a) ? a : { ...a, repo: roomKey(a), project: a.repo })), config: { ...config, rooms, kitchen }, homes };
}
