// In which order the floors stand, and where one lands when you drag it. No drawing in here, so it can be tested on its own.
// `fromTop` is the order you made: names of projects, and of rooms when one project fills the tower. It is empty until you move one.
// A `small` project has too few threads for a floor of its own.

// Big projects first, then small ones, unless you moved them. Whoever is new to your order comes below it.
export function inOrder(units, fromTop = []) { const at = new Map(fromTop.map((r, i) => [r, i])), key = (u) => at.get(u.repo) ?? (u.small ? 1e7 : 1e6); return [...units].sort((a, b) => key(a) - key(b)); }
// Two small ones next to each other share a floor.
export function share(units) { const out = []; let half = null; for (const u of units) { if (half && u.small) { half.push(u); half = null; } else { out.push([u]); half = u.small ? out.at(-1) : null; } } return out; }
// The whole order after putting `repo` right above `to`, or right below it (`after`). `now` is who stands in the tower, from the top.
// Names in your order that are not here today keep their place in it.
export function moved(fromTop, now, repo, to, after) { const L = [...new Set([...fromTop, ...now])].filter((r) => r !== repo); L.splice(L.indexOf(to) + (after ? 1 : 0), 0, repo); return L; }
// Where the floor of `repo` would land with the pointer at x, y, or null when that changes nothing. `boxes` are the projects as
// drawn, from the top: { repo, small, x, w, top, bottom }. The answer also says what to show: a `line` between floors, or `half` a floor.
export function landing(boxes, repo, x, y) {
  const i = boxes.findIndex((b) => b.repo === repo), me = boxes[i]; if (!me || boxes.length < 2) return null;
  const y1 = Math.max(boxes[0].top, Math.min(boxes.at(-1).bottom - 1, y)), row = boxes.filter((b) => y1 >= b.top && y1 < b.bottom), over = row.findLast((b) => x >= b.x) ?? row[0], out = y !== y1; if (over === me && !out) return null;
  const say = (to, after, show) => { const now = boxes.map((b) => b.repo); return to === repo || moved([], now, repo, to, after).join('\n') === now.join('\n') ? null : { to, after, ...show }; };
  if (me.small && over.small && !out) { // onto a small floor: in the half you point at, and whoever had that half moves along
    const j = boxes.indexOf(over), left = Math.min(...boxes.map((b) => b.x)), w = Math.max(...boxes.map((b) => b.x + b.w)) - left; if (row.length > 1) return say(over.repo, i < j && boxes.slice(i, j).every((b) => b.small), { half: { x: over.x, w: over.w, top: over.top, bottom: over.bottom } });
    const after = x >= left + w / 2; return say(over.repo, after, { half: { x: left + (after ? w / 2 : 0), w: w / 2, top: over.top, bottom: over.bottom } });
  }
  const after = y >= (over.top + over.bottom) / 2, to = after ? row.at(-1) : row[0]; return say(to.repo, after, { line: after ? over.bottom : over.top });
}
