"""Cut the sheets of a look (art/looks/<id>/, from looks-art.mjs) into public/packs/<id>/: python tools/looks.py space castle"""
import json, sys
import numpy as np
from PIL import Image, ImageDraw
from cut import R, cells, shrink, clean, typing, asleep
from walk import walk, HAIR

SHEETS = {'core': 'desk deskOff lift window counter fridge table salesign plant - tree lamp', 'penthouse': 'exec lounge chandelier barcart painting globe olive trophy rope fireplace bookcase aquarium', 'staffroom': 'pingpong couch coffeebar vending treadmill armchair records darts notices floorlamp festoon monstera',
          'themes-1': 'labbench cabinet atom microscope press papers map clocks vault piggy moneytree coins', 'themes-2': 'oven boxes pizzasign cafe cessna toolcart planesign windsock house - blueprint keys', 'themes-3': 'screens bull bell riser bulb corkboard beanbag telescope arcade robot servers neon'}
LOOKS = {
    'space': dict(name='Space station', screen=[29, 4, 6], walk=dict(shoe=(214, 216, 224), pads=(205, 208, 216), belt=(214, 216, 224)), colors=dict(
        outline='#0f131c', roof='#8fa0b3', ledge='#7f90a4', ledgeEdge='#d5dee8', mast='#d5dee8', slab='#3a4659', slabEdge='#8296ac',
        ground='#22252f', parking='#373b48', parkingTop='#474c5b', parkingCurb='#5a6072', parkingLines='#6fd6ee', shaft='#0f1a2c', shaftLines='#1d3350', rails='#4fc3dd',
        penthouse='#2b6590', penthouseWall='#141d2b', windowFrames='#33445b', brass='#6fd6ee', panels='#1b2738', panelsLight='#25364d', penthouseFloor='#43546a', carpet='#1f4a6e', board='#0e2233', boardLines='#2b5876', boardFrame='#080d14',
        kitchen='#3687ab', kitchenWall='#2c3a4e', kitchenTiles='#33445a', boards='#7f8ea1',
        staffroom='#cf7a30', staffroomWall='#28344a', staffroomLines='#2d3b54', staffroomPanel='#1e283a', staffroomRail='#cf7a30', staffroomFloorEdge='#a9b6c6', door='#1c2636', doorGlass='#4fb9d2', doorShine='#b5f0fb', doorHandle='#e08a3c',
        empty='#475468', emptyWall='#171e2b', emptyLines='#111722')),
    'castle': dict(name='Medieval castle', screen=[29, 8, 4], walk=dict(shoe=(120, 74, 40), belt=(112, 66, 34), skirt=2), colors=dict(
        outline='#1a1613', roof='#57514a', ledge='#6d675e', ledgeEdge='#9a9386', mast='#7a5a3a', slab='#544e47', slabEdge='#857e72',
        ground='#26251f', parking='#403c35', parkingTop='#524d44', parkingCurb='#615b50', parkingLines='#8d8470', shaft='#26221f', shaftLines='#38322d', rails='#8a6a44',
        penthouse='#8e2430', penthouseWall='#2c2420', windowFrames='#4b4038', brass='#d8a63c', panels='#3b2a20', panelsLight='#4a3527', penthouseFloor='#4a3626', carpet='#8e1f2c', board='#33251a', boardLines='#5c4430', boardFrame='#17100b',
        kitchen='#8a6a3c', kitchenWall='#6b645a', kitchenTiles='#615a51', boards='#6e4c30',
        staffroom='#5a7a38', staffroomWall='#4a3b30', staffroomLines='#43352b', staffroomPanel='#332720', staffroomRail='#7a5636', staffroomFloorEdge='#94693f', door='#2a1d14', doorGlass='#6b4526', doorShine='#85582f', doorHandle='#d8b45a',
        empty='#57514a', emptyWall='#241f1b', emptyLines='#1c1815')),
}

def roof(look):
    """64 x 12 dots that repeat along the top of the building."""
    im = Image.new('RGBA', (64, 12)); d = ImageDraw.Draw(im)
    if look == 'castle':
        for x in range(0, 64, 16): d.rectangle((x, 0, x+9, 11), '#1a1613'); d.rectangle((x+1, 1, x+8, 11), '#6d675e'); d.line((x+1, 1, x+8, 1), '#9a9386'); d.line((x+8, 2, x+8, 11), '#57514a'); d.line((x+1, 5, x+8, 5), '#57514a'); d.point([(x+4, 3), (x+4, 4), (x+6, 7)], '#57514a')
        d.rectangle((0, 8, 63, 11), '#6d675e'); d.line((0, 8, 63, 8), '#857e72')
        for x in range(0, 64, 8): d.line((x+3, 9, x+3, 11), '#57514a')
        for x in range(0, 64, 16): d.line((x+10, 8, x+15, 8), '#1a1613')
    else:
        d.rectangle((0, 9, 63, 11), '#aebccb'); d.line((0, 8, 63, 8), '#0f131c'); d.line((0, 9, 63, 9), '#e6edf4')
        for x in range(4, 64, 12): d.line((x, 10, x+3, 10), '#4fc3dd')
        d.pieslice((6, 1, 26, 17), 180, 360, '#2b6590', '#0f131c'); d.rectangle((6, 9, 26, 11), '#aebccb'); d.arc((9, 3, 20, 14), 190, 260, '#b5f0fb'); d.line((6, 8, 26, 8), '#0f131c')
        d.rectangle((44, 4, 50, 8), '#0f131c'); d.rectangle((45, 5, 49, 8), '#8fa0b3'); d.line((47, 0, 47, 4), '#d5dee8'); d.point((47, 0), '#ef5b4c')
    return np.asarray(im)

first = json.loads((R/'public/art/atlas.json').read_text()); size = lambda n: first.get('t.'+n, first.get(n))[2:]
def dims(m): ys, xs = np.nonzero(m); return np.ptp(xs)+1, np.ptp(ys)+1
def people(look, i, sprites):
    (im, c), (im0, c0) = cells(f'{look}/people-{i+1}', 4, 6, 'looks'), cells(f'people-{i+1}', 4, 6)
    for r in range(4):
        k = f'p{i*4+r}'; pose = {n: clean(shrink(im, c[r, j], 4)) for j, n in enumerate(['front', 'frontStep', 'back', 'backStep', 'side', 'sit'])}
        for o in pose.values():                                   # purple hair is not a shirt: keep it out of the game's reach
            p = o.astype(int); lo = np.minimum(p[..., 0], p[..., 2]); hair = (p[..., 3] > 0) & (p[..., 1] > lo*.12) & (p[..., 1] < lo*.3) & (p[..., 2] > p[..., 0]*.98) & (p[..., :3].max(-1) < 190); o[hair, 0] = (p[..., 2]*.8)[hair]
        for n, o in pose.items():
            if n != 'side': sprites[f'{k}.{n}'] = o
        sprites[f'{k}.sitType'] = typing(pose['sit']); sprites[f'{k}.sleep'] = asleep(pose['sit']); a = pose['side'].astype(int); h = len(a); legs = (a[..., 3] > 0) & (a[..., :3].max(-1) >= 48) & (a[..., :3].max(-1) < 130) & (np.arange(h)[:, None] > h-11) & (np.arange(h)[:, None] < h-5)
        style = {**LOOKS[look]['walk'], 'legs': tuple(int(v) for v in np.median(a[legs][:, :3], axis=0))}
        for f, o in enumerate(walk(pose['side'], HAIR.get(i*4+r), shrink(im0, c0[r, 4], 4), style)): sprites[f'{k}.walk{f}'] = o

for look in sys.argv[1:] or LOOKS:
    sprites = {'roof': roof(look)}
    for s, names in SHEETS.items():
        im, c = cells(f'{look}/{s}', 3, 4, 'looks')
        for i, n in enumerate(names.split()):
            if n == '-': continue
            m = c[divmod(i, 4)]; (w, h), (bw, bh) = dims(m), size(n); sprites[n] = clean(shrink(im, m, max(h/bh, w/(bw*1.2)) if n != 'festoon' else max(w/bw, h/(bh*1.2))))
    for i in range(3): people(look, i, sprites)
    W, x, y, row, at = 512, 0, 0, 0, {}
    for n, o in sorted(sprites.items(), key=lambda kv: -len(kv[1])):
        h, w = o.shape[:2]
        if x+w > W: x, y, row = 0, y+row+1, 0
        at[n] = [x, y, w, h]; x += w+1; row = max(row, h)
    sheet = np.zeros((y+row, W, 4), np.uint8)
    for n, o in sprites.items(): x, y, w, h = at[n]; sheet[y:y+h, x:x+w] = o
    out = R/'public/packs'/look; out.mkdir(parents=True, exist_ok=True); Image.fromarray(sheet).save(out/'sheet.png', optimize=True)
    Image.open(R/f'art/looks/{look}/sky.png').convert('RGB').resize((768, 512), Image.BOX).quantize(96).save(out/'sky.png', optimize=True)
    head = json.dumps({'name': LOOKS[look]['name'], 'screen': LOOKS[look]['screen'], 'colors': LOOKS[look]['colors']}, indent=2)[:-2]
    (out/'pack.json').write_text(head+',\n  "sheet": {\n'+',\n'.join(f'    "{n}": {json.dumps(at[n])}' for n in sorted(at))+'\n  }\n}\n', newline='\n')
    print(look, len(at), 'pictures', sheet.shape[:2], [f.name+' '+str(f.stat().st_size//1024)+' KB' for f in sorted(out.iterdir())])
