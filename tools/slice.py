"""Cut the generated sheets into one small, clean sprite atlas (public/art/atlas.png + atlas.json)."""
import json, sys
import numpy as np
from PIL import Image
from cut import R, cells, shrink, clean, typing, asleep
from walk import walk, HAIR

sprites = {}
POSE = ['front', 'frontStep', 'back', 'backStep', 'side', 'sit']
def people(name, base):
    im, c = cells(name, 4, 6)
    for (r, col), m in c.items(): sprites[f'p{base+r}.{POSE[col]}'] = shrink(im, m, 4)
def objects(name, names, f):
    im, c = cells(name, 3, 4)
    for (r, col), m in c.items(): sprites[names[r*4+col]] = shrink(im, m, f)
for i in range(3): people(f'people-{i+1}', i*4)
for i in range(12):
    s = sprites[f'p{i}.sit']; sprites[f'p{i}.sitType'] = typing(s); sprites[f'p{i}.sleep'] = asleep(s)
    for k, frame in enumerate(walk(sprites.pop(f'p{i}.side'), HAIR.get(i))): sprites[f'p{i}.walk{k}'] = frame
objects('furniture', ['desk', 'deskOff', 'sofa', 'bossDesk', 'plant', 'shelf', 'coffee', 'cooler', 'window', 'whiteboard', 'printer', 'boss'], 4)
objects('props', ['pizza', 'plane', 'news', 'piggy', 'house', 'flask', 'chart', 'bulb', 'robot', 'folders', 'arcade', 'tools'], 6.4)

# Tower sheets: each object has its own shrink factor so furniture matches the 50 px tall people.
def mixed(name, spec):
    im, c = cells(name, 3, 4)
    for (r, col), m in c.items(): n, f = spec[r*4+col]; sprites['t.'+n] = shrink(im, m, f)
mixed('tower-core', [('desk', 4.9), ('deskOff', 4.9), ('lift', 4.3), ('boss', 4.3), ('counter', 5), ('fridge', 4.4), ('table', 5), ('sofa', 4.8), ('plant', 5), ('board', 4.8), ('tree', 3.2), ('lamp', 3.4)])
mixed('themes-1', [('labbench', 5.6), ('cabinet', 4.8), ('atom', 7), ('microscope', 5.6), ('press', 4.4), ('papers', 5.2), ('map', 6.4), ('clocks', 7.5), ('vault', 4.6), ('piggy', 5), ('moneytree', 7.5), ('coins', 5.2)])
mixed('themes-2', [('oven', 5), ('boxes', 5), ('pizzasign', 7.5), ('cafe', 5.6), ('cessna', 4.4), ('toolcart', 4.8), ('planesign', 7.5), ('windsock', 4.6), ('house', 5.4), ('salesign', 5), ('blueprint', 7.5), ('keys', 8)])
mixed('themes-3', [('screens', 7), ('bull', 5), ('bell', 5), ('riser', 5.4), ('bulb', 5), ('corkboard', 7), ('beanbag', 5.6), ('telescope', 5), ('arcade', 5), ('robot', 5.2), ('servers', 5), ('neon', 7.5)])
mixed('penthouse', [('exec', 4.3), ('lounge', 4.7), ('chandelier', 7.6), ('barcart', 5.6), ('painting', 7.2), ('globe', 5.6), ('olive', 5.1), ('trophy', 5.6), ('rope', 5.8), ('fireplace', 5), ('bookcase', 5.1), ('aquarium', 5.2)])
mixed('staffroom', [('pingpong', 5.2), ('couch', 4), ('coffeebar', 4.9), ('vending', 4.1), ('treadmill', 5.2), ('armchair', 4.6), ('records', 5.4), ('darts', 7.5), ('notices', 7), ('floorlamp', 4.7), ('festoon', 4.4), ('monstera', 5.2)])
# The rooms that came later: here the height is given, in dots, with people about 50 tall.
def rooms(name, spec):
    im, c = cells(name, 3, 4, 'looks')
    for (r, col), m in c.items(): n, h = spec[r*4+col]; sprites['t.'+n] = clean(shrink(im, m, (np.ptp(np.nonzero(m)[0])+1)/h))
rooms('rooms-1', [('exambed', 30), ('medcart', 38), ('skeleton', 50), ('heartbeat', 24), ('schooldesk', 33), ('lockers', 48), ('easel', 44), ('chalkboard', 26), ('seedlings', 36), ('tomatoes', 46), ('sunflower', 44), ('potshelf', 26)])
rooms('rooms-2', [('car', 38), ('workbench', 40), ('tires', 33), ('pegboard', 29), ('register', 42), ('goods', 44), ('clothesrack', 38), ('shopsign', 29), ('dumbbells', 31), ('punchbag', 52), ('bike', 38), ('stopwatch', 27)])
rooms('rooms-3', [('moviecamera', 50), ('directorchair', 36), ('spotlight', 52), ('clapper', 29), ('scales', 46), ('gavel', 36), ('filing', 50), ('diploma', 28), ('forklift', 43), ('pallet', 40), ('conveyor', 28), ('trucksign', 26)])
rooms('rooms-4', [('rocket', 54), ('spacesuit', 52), ('hologram', 42), ('porthole', 30), ('throne', 50), ('armor', 52), ('chest', 33), ('shield', 30), ('beachchair', 48), ('palm', 52), ('surfboards', 48), ('lifebuoy', 30)])
sky = Image.open(R/'art/raw/skyline.png').convert('RGB').resize((768, 512), Image.BOX); (R/'public/art').mkdir(parents=True, exist_ok=True); sky.quantize(96).save(R/'public/art/skyline.png', optimize=True)

W, x, y, rowh, at = 1024, 0, 0, 0, {}
items = sorted(sprites.items(), key=lambda kv: -kv[1].shape[0])
for k, o in items:
    h, w = o.shape[:2]
    if x+w > W: x, y, rowh = 0, y+rowh+1, 0
    at[k] = [x, y, w, h]; x += w+1; rowh = max(rowh, h)
atlas = np.zeros((y+rowh, W, 4), np.uint8)
for k, o in items: X, Y, w, h = at[k]; atlas[Y:Y+h, X:X+w] = o
out = R/'public/art'; out.mkdir(parents=True, exist_ok=True)
Image.fromarray(atlas).save(out/'atlas.png', optimize=True); (out/'atlas.json').write_text(json.dumps(at))
bg = Image.new('RGBA', (W, atlas.shape[0]), (70, 74, 92, 255)); bg.alpha_composite(Image.fromarray(atlas))
bg.resize((W*2, atlas.shape[0]*2), 0).save(sys.argv[1] if len(sys.argv) > 1 else R/'art/atlas-preview.png')
print(len(at), atlas.shape, {k: at[k][2:] for k in ['p0.front', 'p0.sit', 'desk', 'bossDesk', 'sofa', 'window', 'pizza', 'plane', 'plant']})
