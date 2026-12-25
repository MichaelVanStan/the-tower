// Dresses the tower in another look: a folder with pictures and colors, see docs/packs.md. Whatever a pack leaves out stays
// as it was, so one with a single picture works too. Used by the page, and by packs.mjs for the names of the colors.
// The colors of the building itself. A project's floor keeps the color of the project.
export const PAINT = {
  outline: '#17141c', roof: '#2b2733', ledge: '#3b3644', ledgeEdge: '#575063', mast: '#6d6679', slab: '#322d3a', slabEdge: '#4b4456',
  ground: '#1c1922', parking: '#35313e', parkingTop: '#443f50', parkingCurb: '#514c5c', parkingLines: '#d9d3c4', shaft: '#1d2c3d', shaftLines: '#263a50', rails: '#4b6d8c',
  penthouse: '#8c6a2f', penthouseWall: '#2a1f1c', windowFrames: '#3b2d24', brass: '#c79a45', panels: '#3a2a22', panelsLight: '#46342a', penthouseFloor: '#4a2f22', carpet: '#6d2430', board: '#1d3029', boardLines: '#33503f', boardFrame: '#0f1512',
  kitchen: '#4fa39a', kitchenWall: '#c9dcd2', kitchenTiles: '#b4cbc0', boards: '#8a5f3c',
  staffroom: '#b9643a', staffroomWall: '#57404d', staffroomLines: '#523b48', staffroomPanel: '#3d2c37', staffroomRail: '#6e5260', staffroomFloorEdge: '#a3744b', door: '#2b2030', doorGlass: '#7fb0c9', doorShine: '#a9d0e2', doorHandle: '#d8b45a',
  empty: '#4a4553', emptyWall: '#231f2b', emptyLines: '#1e1a25',
};
export const SCREEN = [25, 5, 6]; // where the lines move on the screen of the desk: from its left, from its top, and how wide
// One dot in the picture is one dot in the tower. A picture far larger than the one it replaces is made to fit in its place.
export function fit([w, h], [bw, bh]) { if (w <= bw * 1.25 && h <= bh * 1.25) return [w, h]; const k = Math.min(bw / w, bh / h); return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))]; }
// What a look may add: `roof` is repeated along the top of the building, in place of the boxes there.
const MORE = { 't.roof': [0, 0, 64, 12] }, box = (n, map) => (map[n] ?? MORE[n]).slice(2);
export const spriteFor = (file, map) => [`t.${file}`, file].find((n) => Object.hasOwn(map, n) || Object.hasOwn(MORE, n)) ?? null;
// Rows of pictures in a sheet this wide, from this height down.
export function shelve(list, width, top) { const at = {}; let x = 0, y = top + 1, row = 0; for (const [n, w, h] of [...list].sort((a, b) => b[2] - a[2])) { if (x && x + w > width) { x = 0; y += row + 1; row = 0; } at[n] = [x, y, w, h]; x += w + 1; row = Math.max(row, h); } return { at, height: y + row }; }

const picture = async (src) => { const i = new Image(); i.src = src; await i.decode(); return i; };
const ask = async (pack, file, token) => { const r = await fetch(`/packs/${pack.id}/${file}`, { headers: { 'X-Office-Token': token ?? '' } }); if (!r.ok) throw new Error(r.status === 404 ? 'it is gone' : r.status); return r; }; // yours need the key
async function theirs(pack, file, token) { const url = URL.createObjectURL(await (await ask(pack, `${file}.png`, token)).blob()); try { return await picture(url); } finally { URL.revokeObjectURL(url); } }
let plain = null; // the look it comes with
export async function dress(of, token) {
  plain ??= await Promise.all([fetch('art/atlas.json').then((r) => r.json()), picture('art/atlas.png'), picture('art/skyline.png')]); const [map, img, sky] = plain; if (!of) return { map, img, sky, paint: PAINT, screen: SCREEN };
  const pack = await (await ask(of, 'pack.json', token)).json(), many = Object.entries(pack.sheet), all = many.length ? await theirs(pack, 'sheet', token) : null, single = await Promise.all(pack.files.map(async (f) => { const n = f === 'sky' ? 'sky' : spriteFor(f, map); try { return n && [n, await theirs(pack, f, token)]; } catch { return null; } }));
  const found = new Map(many.map(([f, [x, y, w, h]]) => [spriteFor(f, map), { p: all, x, y, w, h }]).filter(([n, o]) => n && o.x + o.w <= all.width && o.y + o.h <= all.height)); let city = sky; for (const [n, p] of single.filter(Boolean)) if (n === 'sky') city = p; else found.set(n, { p, x: 0, y: 0, w: p.width, h: p.height }); // a picture of its own goes before the one on the sheet
  const parts = [...found].map(([n, o]) => [n, o, fit([o.w, o.h], box(n, map))]), width = Math.max(img.width, ...parts.map(([, , [w]]) => w)), { at, height } = shelve(parts.map(([n, , [w, h]]) => [n, w, h]), width, img.height), sheet = document.createElement('canvas'); sheet.width = width; sheet.height = height; const g = sheet.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  for (const [n, o, [w, h]] of parts) { const [x, y] = at[n]; g.imageSmoothingEnabled = o.w !== w; g.imageSmoothingQuality = 'high'; g.drawImage(o.p, o.x, o.y, o.w, o.h, x, y, w, h); if (o.w === w) continue; const d = g.getImageData(x, y, w, h); for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 127 ? 255 : 0; g.putImageData(d, x, y); } // made smaller: keep the edges hard, as in the rest
  return { map: { ...map, ...at }, img: sheet, sky: city, paint: { ...PAINT, ...pack.colors }, screen: pack.screen ?? SCREEN };
}
