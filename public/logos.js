// Shirt emblems, 9 by 9 pixels. w white, k dark, r red, g green, o orange. A project without one gets the first letter
// of its name. Your own go in private/logos.json as { "name": [nine rows] }, and win over one of these with the same name.
export const LOGOS = {
  flask: ['..wwwww..', '...w.w...', '...w.w...', '...w.w...', '..w...w..', '.wgggggw.', '.wgggggw.', 'wgggggggw', 'wwwwwwwww'],
  coin: ['..ooooo..', '.oookooo.', 'ookkkkkoo', 'ookokoooo', 'ookkkkkoo', 'ooookokoo', 'ookkkkkoo', '.oookooo.', '..ooooo..'],
  paper: ['wwwwwwww.', 'wkkkkkkw.', 'wwwwwwwww', 'wkkwkkkww', 'wkkwwwwww', 'wkkwkkkww', 'wwwwwwwww', 'wkkkkkkww', 'wwwwwwwww'],
  plane: ['....w....', '....w....', '...www...', '.wwwwwww.', 'wwwwwwwww', '....w....', '....w....', '...www...', '..wwwww..'],
  pizza: ['wwwwwwwww', 'ooooooooo', '.orroooo.', '.orroooo.', '..ooorr..', '..ooorr..', '...ooo...', '...ooo...', '....o....'],
  gamepad: ['.........', '.........', '.wwwwwww.', 'wwkwwwwrw', 'wkkkwwrww', 'wwkwwwwww', 'wwwwwwwww', 'www...www', '.w.....w.'],
  house: ['....w....', '...www...', '..wwwww..', '.wwwwwww.', 'wwwwwwwww', '.wwwwwww.', '.wkwwkkw.', '.wwwwkkw.', '.wwwwkkw.'],
  chart: ['......ww.', '......ww.', '...ww.ww.', '...ww.ww.', '...ww.ww.', 'ww.ww.ww.', 'ww.ww.ww.', 'ww.ww.ww.', '.........'],
  bulb: ['..wwwww..', '.wwwwwww.', '.wwwwwww.', '.wwwwwww.', '..wwwww..', '...www...', '...kkk...', '...www...', '....w....'],
  folder: ['.........', 'wwww.....', 'wwwwwwwww', 'wkkkkkkkw', 'wwwwwwwww', 'wwwwwwwww', 'wwwwwwwww', 'wwwwwwwww', '.........'],
  robot: ['....w....', '....w....', 'wwwwwwwww', 'wkkwwwkkw', 'wkkwwwkkw', 'wwwwwwwww', 'wwkwkwkww', 'wwwwwwwww', '..w...w..'],
  tower: ['...www...', '...wkw...', '.wwwwwww.', '.wkwkwkw.', '.wwwwwww.', '.wkwkwkw.', '.wwwwwww.', '.wwwkwww.', '.wwwkwww.'],
};
const INK = { w: '#ffffff', k: '#1d1a24', r: '#ee3a2c', g: '#3fae4b', o: '#ff9a3d' }, make = (n) => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
function letter(ch) { // from the page's pixel font, so it matches the signs
  const g = make(16).getContext('2d', { willReadFrequently: true }); g.font = '16px VT323'; g.textBaseline = 'alphabetic'; g.fillText(ch.toUpperCase(), 3, 12); const d = g.getImageData(0, 0, 16, 16).data, on = (x, y) => d[(y * 16 + x) * 4 + 3] > 110;
  let x0 = 16, x1 = 0, y0 = 16, y1 = 0; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (on(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const rows = []; for (let y = y0; y <= y1; y++) rows.push(Array.from({ length: x1 - x0 + 1 }, (_, x) => (on(x0 + x, y) ? 'w' : '.')).join(''));
  while (rows.length > 9) { const same = rows.findIndex((r, i) => i && r === rows[i - 1]); rows.splice(same > 0 ? same : 5, 1); } // capitals are 10 tall: drop a repeated row
  const left = '.'.repeat(Math.floor((9 - rows[0].length) / 2)), blank = '.........'; return [...Array(Math.floor((9 - rows.length) / 2)).fill(blank), ...rows.map((r) => (left + r).padEnd(9, '.')), ...Array(9).fill(blank)].slice(0, 9);
}
// 11 by 11: the emblem with a darker edge, so white still reads on a light shirt.
export function emblem(room, edge, mine) {
  const rows = Array.isArray(room.logo) ? room.logo : mine?.[room.logo] ?? LOGOS[room.logo] ?? letter((room.label.match(/[\p{L}\p{N}]/u) ?? ['?'])[0]), c = make(11), g = c.getContext('2d'), at = (x, y) => (INK[rows[y]?.[x]] ? 1 : 0);
  for (let y = -1; y < 10; y++) for (let x = -1; x < 10; x++) { const near = at(x, y) || at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1); if (near) { g.fillStyle = INK[rows[y]?.[x]] ?? edge; g.fillRect(x + 1, y + 1, 1, 1); } }
  return c;
}
