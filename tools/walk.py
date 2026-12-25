"""An 8-frame side-on walk for each person, built from their one side pose.
The head, hair and colours are theirs; the torso, arms and legs are redrawn for every frame, so the feet
plant and lift, the knees bend and the arms swing against the legs. One full cycle covers CYCLE pixels."""
import numpy as np
FRAMES, CYCLE = 8, 32
INK = (14, 12, 18)

def limb(o, pts, r, fill, shade=None):
    """A bent limb: every pixel within r of the line through pts, with a dark outline."""
    h, w = o.shape[:2]; yy, xx = np.mgrid[0:h, 0:w]; best = np.full((h, w), 1e9)
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        dx, dy = x1-x0, y1-y0; t = np.clip(((xx-x0)*dx+(yy-y0)*dy)/max(1e-6, dx*dx+dy*dy), 0, 1)
        best = np.minimum(best, np.hypot(xx-x0-t*dx, yy-y0-t*dy))
    line, body = best <= r+1, best <= r
    o[line] = (*INK, 255); o[body] = (*fill, 255)
    if shade is not None: o[body & np.roll(~body, 1, axis=1)] = (*shade, 255)      # the back edge is darker

def knee(hip, foot, a, b):
    """Where the knee goes for a leg of two parts a and b; it always bends forwards (to the right)."""
    dx, dy = foot[0]-hip[0], foot[1]-hip[1]; d = min(a+b-.01, max(.5, np.hypot(dx, dy)))
    k = (a*a-b*b+d*d)/(2*d); s = np.sqrt(max(0, a*a-k*k)); ux, uy = dx/d, dy/d
    return hip[0]+ux*k+uy*s, hip[1]+uy*k-ux*s

def walk(side, hair=None, like=None, style=None):
    """`like`: the same person in the first clothes, to find the shoulders and waist by. `style`: legs, shoe, belt, pads (colors), skirt (rows)."""
    if like is not None: return dressed(side, hair, like, style or {})
    return steps(side, hair, *measure(side))

def measure(side):
    a = side.astype(int); R, G, B, on = a[..., 0], a[..., 1], a[..., 2], a[..., 3] > 0; h, w = on.shape
    pink = on & (R > 60) & (B > 45) & (G < np.minimum(R, B)*.3) & (R > B*.84); dark = on & (a[..., :3].max(-1) < 48)
    rows = np.nonzero(pink.sum(1) >= 4)[0]; top, waist = rows.min(), rows.max()
    navy = on & (B > R+6) & (np.arange(h)[:, None] > waist-1) & ~dark; belt = np.nonzero(navy[waist+1] | navy[waist+2])[0]; cx = (belt.min()+belt.max())/2
    return top, waist, cx, pink, navy, dark

def steps(side, hair, top, waist, cx, pink, navy, dark, style={}):
    a = side.astype(int); R, B, on = a[..., 0], a[..., 2], a[..., 3] > 0; h, w = on.shape
    med = lambda m, d: tuple(int(v) for v in np.median(a[m][:, :3], axis=0)) if m.sum() > 2 else d
    bright = pink & (R > 200); shirt = med(bright, (255, 0, 255)); shirt2 = tuple(int(c*.72) for c in shirt); shirt3 = tuple(int(c*.55) for c in shirt)
    legs = med(navy & (B > 60), (33, 45, 84)); legs2 = tuple(int(c*.66) for c in legs)
    low = on & ~dark & ~navy & (np.arange(h)[:, None] >= h-4); shoe = med(low, (52, 40, 36)); shoe2 = tuple(int(c*.7) for c in shoe)
    if 'legs' in style: legs = style['legs']; legs2 = tuple(int(c*.66) for c in legs)
    if 'shoe' in style: shoe = style['shoe']; shoe2 = tuple(int(c*.7) for c in shoe)
    hands = on & ~dark & ~pink & ~navy & (np.arange(h)[:, None] > top+5) & (np.arange(h)[:, None] <= waist+2) & (np.arange(w) < cx-2) & (R > 90); hand = med(hands, (236, 170, 118)); hand2 = tuple(int(c*.78) for c in hand)
    pad = 5; W, H = w+2*pad, h+1; ground = H-1; cx += pad
    head = np.zeros((H, W, 4), np.uint8); keep = on & ~pink & (np.arange(h)[:, None] <= top+1); near = keep & ~dark; n4 = near.copy()
    for ax, st in ((0, 1), (0, -1), (1, 1), (1, -1)): n4 |= np.roll(near, st, ax)
    keep &= n4 | (np.arange(h)[:, None] < top-1)                 # no loose outline where the shoulder was
    if hair is not None: keep |= on & ~pink & hair(a, top, waist, cx-pad, np.mgrid[0:h, 0:w])
    head[:h, pad:pad+w][keep] = side[keep]
    out = []
    for f in range(FRAMES):
        o = np.zeros((H, W, 4), np.uint8); p = f/FRAMES; lift = 1 if f % 4 in (2, 3) else 0      # highest as one leg passes the other
        up = 1-lift; hip = (cx, waist+1+up); reach = ground-2.2-hip[1]; A = B2 = max(5.2, reach*.56); half = CYCLE/4
        def leg(q, col, col2, sc):
            q %= 1
            if q < .5: x, y, tilt = half-4*half*q, 0, (1 if q < .07 else 0)                          # on the ground, sliding back under the body
            else: s = (q-.5)*2; x, y, tilt = -half+2*half*(s*s*(3-2*s)), 4.2*np.sin(np.pi*min(1, s*1.08)), (-1 if s < .45 else 1 if s > .8 else 0)
            foot = (hip[0]+x*.92, ground-3.0-y); kn = knee(hip, foot, A, B2)
            sx, sy = foot[0], foot[1]+1.2; toe = (sx+3.1, sy-(1.6 if tilt > 0 else -.9 if tilt < 0 else 0)); heel = (sx-.6, sy-(1.2 if tilt < 0 else 0))
            limb(o, [hip, kn, foot], 1.9, col, col2); limb(o, [heel, toe], 1.3, sc)
        def arm(q, col, col2, skin, back):
            s = np.cos(2*np.pi*q); th = (.95 if s > 0 else 1.0)*s; sh = (cx+(.8 if back else -.4), top+3.0+up); el = (sh[0]+np.sin(th)*4.0, sh[1]+np.cos(th)*4.0); bend = th+(.42*s if s > 0 else .3)
            wr = (el[0]+np.sin(bend)*2.3, el[1]+np.cos(bend)*2.3); hd = (wr[0]+np.sin(bend)*2.6, wr[1]+np.cos(bend)*2.6)
            limb(o, [hd, hd], 1.45, skin); limb(o, [sh, el, wr], 1.45, col, col2)
        arm(p, shirt3, shirt3, hand2, True)                       # far arm goes with the near leg
        leg(p+.5, legs2, tuple(int(c*.8) for c in legs2), shoe2); leg(p, legs, legs2, shoe)
        for y in range(top, waist+2+style.get('skirt', 0)):       # torso: narrow at the neck, straight below
            k = min(1, .62+.16*(y-top)); x0, x1 = round(cx-4.3*k), round(cx+4.1*k); yy = y+up
            o[yy, x0-1:x1+2] = (*INK, 255); o[yy, x0:x1+1] = (*(shirt if y < waist+1+style.get('skirt', 0) else legs), 255); o[yy, x0:x0+2] = (*(shirt2 if y < waist+1+style.get('skirt', 0) else legs2), 255)
            if 'belt' in style and y == waist-1: o[yy, x0:x1+1] = (*style['belt'], 255)
        m = head[..., 3] > 0; moved = np.zeros_like(o); moved[up:] = head[:H-up]; m = moved[..., 3] > 0; o[m] = moved[m]
        arm(p+.5, shirt, shirt2, hand, False)
        if 'pads' in style: limb(o, [(cx-.4, top+2.6+up)]*2, 1.6, style['pads'])
        out.append(o)
    return out

def dressed(side, hair, like, style):
    """The same walk in other clothes. Shirts differ too much to find the waist in, so it is taken from the first picture."""
    top, waist, cx, *_ = measure(like); a = side.astype(int); on = a[..., 3] > 0; old = like[..., 3] > 0; h, w = on.shape
    def overlap(dx, dy):
        m = np.zeros_like(on); ys, xs = np.nonzero(old[:top]); ys, xs = ys+dy, xs+dx; ok = (ys >= 0) & (ys < h) & (xs >= 0) & (xs < w); m[ys[ok], xs[ok]] = True; return (m & on)[:top].sum() - (m ^ on)[:top].sum()
    collar = (np.arange(h)[:, None] >= top-3) & (a[..., :3].min(-1) > 165) & on
    if 'pads' in style: side = side.copy(); side[collar] = 0            # the collar and shoulder pads are drawn again
    dx, dy = max(((x, y) for x in range(-3, 4) for y in range(-2, 3)), key=lambda d: overlap(*d)); top, waist, cx = top+dy, waist+dy, cx+dx
    R, G, B = a[..., 0], a[..., 1], a[..., 2]; dark = on & (a[..., :3].max(-1) < 48); pink = on & (R > 60) & (B > 45) & (G < np.minimum(R, B)*.3) & (R > B*.84) & (np.arange(h)[:, None] >= top-1)
    body = on & ~dark & ~pink & (np.arange(h)[:, None] > waist+1+style.get('skirt', 0)); return steps(side, hair, top, waist, cx, pink, body, dark, style)

# Hair that falls past the collar has to be told apart from the arm behind it.
HAIR = {1: lambda a, top, waist, cx, g: (a[..., 2] > a[..., 1]*1.25) & (a[..., 0] < 150) & (g[1] < cx-1) & (g[0] < top+9) | ((a[..., :3].max(-1) < 48) & (g[1] < cx-3) & (g[0] < top+5)),
        9: lambda a, top, waist, cx, g: (g[1] < cx-5) & (g[0] < top+10)}
