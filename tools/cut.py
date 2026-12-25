"""Cuts a generated sheet into its objects and people, and makes them small. Used by slice.py and looks.py."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
R = Path(__file__).resolve().parent.parent

def cells(name, rows, cols, folder='raw'):
    im = np.asarray(Image.open(R/f'art/{folder}/{name}.png').convert('RGB')).astype(int)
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

def clean(o):
    """Dark dots on the outline that still have some of the green behind them."""
    p = o.astype(int); on = p[..., 3] > 0; q = np.pad(on, 1); edge = on & ~(q[:-2, 1:-1] & q[2:, 1:-1] & q[1:-1, :-2] & q[1:-1, 2:]); top = np.maximum(p[..., 0], p[..., 2])
    s = edge & (p[..., 1] > top*1.2) & (p[..., 1] < 120); o[s, 1] = top[s]; return o

def bbox(o):
    ys, xs = np.nonzero(o[..., 3]); return o[ys.min():ys.max()+1, xs.min():xs.max()+1]

def typing(o):    # hands up one pixel
    h, w = o.shape[:2]; n = o.copy(); x0 = int(w*.70); a, b = int(h*.50), int(h*.66)
    n[a-1:b-1, x0:] = o[a:b, x0:]; return n
def asleep(o):    # head nods forward
    h, w = o.shape[:2]; y1 = int(h*.46); n = np.zeros((h, w+4, 4), np.uint8); n[:, :w] = o; n[:y1] = 0
    head = np.zeros((y1, w+4, 4), np.uint8); head[:, 3:3+w] = o[:y1]
    t = np.zeros_like(n); t[3:3+y1] = head; m = t[..., 3] > 0; n[m] = t[m]; return n
