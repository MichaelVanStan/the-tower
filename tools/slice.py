"""Cut the generated sheets into one small, clean sprite atlas (public/art/atlas.png + atlas.json)."""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from walk import walk, HAIR
R = Path(__file__).resolve().parent.parent

def cells(name, rows, cols):
    im = np.asarray(Image.open(R/f'art/raw/{name}.png').convert('RGB')).astype(int)
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    fg = ~((g > 150) & (g - r > 70) & (g - b > 70))      # everything that is not key green
    fg &= nd.binary_opening(fg, iterations=1)
    lab, n = nd.label(nd.binary_dilation(fg, iterations=9))
    H, W = fg.shape; out = {}
    for i, sl in enumerate(nd.find_objects(lab), 1):
        m = fg & (lab == i)
        if m.sum() < 400: continue
        ys, xs = np.nonzero(m)
        k = (int(((ys.min()+ys.max())/2) // (H/rows)), int(((xs.min()+xs.max())/2) // (W/cols)))
        out[k] = out.get(k, np.zeros_like(fg)) | m
    assert len(out) == rows*cols, (name, len(out))
    return im, out

def shrink(im, m, f):
    """Area-average each f x f block over its foreground pixels only, so no green bleeds in."""
    ys, xs = np.nonzero(m); y0, y1, x0, x1 = ys.min(), ys.max()+1, xs.min(), xs.max()+1
    w, h = max(1, round((x1-x0)/f)), max(1, round((y1-y0)/f))
    o = np.zeros((h, w, 4), np.uint8)
    for y in range(h):
        for x in range(w):
            a, b = int(y0+y*f), int(y0+(y+1)*f); c, d = int(x0+x*f), int(x0+(x+1)*f)
            mm = m[a:b, c:d]
            if mm.size and mm.mean() > .5:
                px = im[a:b, c:d][mm]
                o[y, x, :3] = np.median(px, axis=0); o[y, x, 3] = 255
    # despill leftover green on the outline
    p = o.astype(int); s = (p[..., 3] > 0) & (p[..., 1] > 1.6*np.maximum(p[..., 0], p[..., 2])+25) & (p[..., 1] > 140)
    o[s, 1] = np.maximum(p[..., 0], p[..., 2])[s]
    return o

def bbox(o):
    ys, xs = np.nonzero(o[..., 3]); return o[ys.min():ys.max()+1, xs.min():xs.max()+1]

def typing(o):    # hands up one pixel
    h, w = o.shape[:2]; n = o.copy(); x0 = int(w*.70); a, b = int(h*.50), int(h*.66)
    n[a-1:b-1, x0:] = o[a:b, x0:]; return n
def asleep(o):    # head nods forward
    h, w = o.shape[:2]; y1 = int(h*.46); n = np.zeros((h, w+4, 4), np.uint8); n[:, :w] = o; n[:y1] = 0
    head = np.zeros((y1, w+4, 4), np.uint8); head[:, 3:3+w] = o[:y1]
    t = np.zeros_like(n); t[3:3+y1] = head; m = t[..., 3] > 0; n[m] = t[m]; return n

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
