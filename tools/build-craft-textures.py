"""Paints every block picture in ChanceCraft into craft/ (needs Pillow and numpy).

usage: python3 tools/build-craft-textures.py

Each block face is a 128 pixel tile that repeats without a seam. Every tile is painted as a height map plus a colour,
so the bumps the light catches always match the picture. Output: tiles-c.webp (colour), tiles-n.webp (red and green =
slope, blue = roughness, or the cut-out shape for leaves, plants and glass) and tiles.js (the names, in order)."""
import os
import numpy as np
from PIL import Image
S = 128; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'craft'); os.makedirs(OUT, exist_ok=True)
Y, X = np.mgrid[0:S, 0:S].astype(float); U, V = (X + .5) / S, (Y + .5) / S
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * t
col = lambda h: np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float) / 255
def noise(cx, cy, seed):                       # smooth noise that wraps, cx by cy cells
    r = np.random.RandomState(seed).rand(cy, cx); x, y = U * cx, V * cy; xi, yi = np.floor(x).astype(int), np.floor(y).astype(int); xf, yf = x - xi, y - yi; u, v = xf * xf * (3 - 2 * xf), yf * yf * (3 - 2 * yf)
    g = lambda a, b: r[(yi + b) % cy, (xi + a) % cx]; return mix(mix(g(0, 0), g(1, 0), u), mix(g(0, 1), g(1, 1), u), v)
def fbm(cx, cy, seed, o=4):
    t, a, n = 0, .5, 0
    for i in range(o): t = t + a * noise(cx << i, cy << i, seed + i * 17); n += a; a *= .5
    return t / n
def vor(n, seed, jit=.85, ny=None, warp=0):    # wrapped cells: distance to the nearest, to the border, and which cell
    ny = ny or n; r = np.random.RandomState(seed); px, py = r.rand(ny, n) * jit + (1 - jit) / 2, r.rand(ny, n) * jit + (1 - jit) / 2; idv = r.rand(ny, n)
    wx, wy = (fbm(4, 4, seed + 5) - .5) * warp, (fbm(4, 4, seed + 9) - .5) * warp; x, y = U * n + wx, V * ny + wy; xi, yi = np.floor(x).astype(int), np.floor(y).astype(int)
    d1 = np.full((S, S), 9.); d2 = d1.copy(); cid = np.zeros((S, S))
    for j in range(-2, 3):
        for i in range(-2, 3):
            a, b = (xi + i) % n, (yi + j) % ny; d = np.hypot(xi + i + px[b, a] - x, yi + j + py[b, a] - y); near = d < d1
            d2 = np.where(near, d1, np.minimum(d2, d)); cid = np.where(near, idv[b, a], cid); d1 = np.where(near, d, d1)
    return d1, d2 - d1, cid
def ramp(t, *stops):                           # paint a 0..1 value with a row of colours
    c = [col(s) for s in stops]; t = np.clip(t, 0, 1) * (len(c) - 1); i = np.minimum(t.astype(int), len(c) - 2); f = (t - i)[..., None]; c = np.array(c); return c[i] * (1 - f) + c[i + 1] * f
blur = lambda h, k: sum(np.roll(np.roll(h, i, 0), j, 1) for i in range(-k, k + 1) for j in range(-k, k + 1)) / (2 * k + 1) ** 2
TILES = {}
def tile(name, c, h, rough=.9, bump=3., mask=None, ao=.5):
    if c.ndim == 2: c = np.repeat(c[..., None], 3, 2)
    dx, dy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * bump * 8, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * bump * 8; l = np.sqrt(dx * dx + dy * dy + 1)
    cav = np.clip((h - blur(h, 4)) * ao * 4, -.35, .28); c = c * (1 + cav[..., None])            # hollows darker, edges lighter
    light = 1 + np.clip((-dx * .35 - dy * .75) / l, -1, 1) * .09; c = c * light[..., None]          # a touch of painted light from the top left
    b = rough if mask is None else mask; b = np.broadcast_to(b, (S, S)); TILES[name] = (np.clip(c, 0, 1), np.stack([-dx / l * .5 + .5, dy / l * .5 + .5, np.clip(b, 0, 1)], -1))
def blades(seed, n, l0, l1, w, cols, y0=0, y1=S, up=-1, wrapy=True):   # painted grass strokes, overlapping
    r = np.random.RandomState(seed); c = np.zeros((S, S, 3)); h = np.zeros((S, S)); a = np.zeros((S, S)); pts = sorted([(r.uniform(y0, y1), r.uniform(0, S)) for _ in range(n)], key=lambda p: p[0] * -up)
    for (y, x) in pts:
        L, bend, k, ww = r.uniform(l0, l1), r.uniform(-.45, .45), r.rand(), w * r.uniform(.7, 1.3); cc = ramp(np.array([[k]]), *cols)[0, 0]
        for s in np.linspace(0, 1, int(L * 1.6)):
            yy, xx = y + up * s * L, x + bend * L * s * s; hw = ww * (1 - s) ** .6 + .35
            for q in range(int(np.floor(xx - hw)), int(np.ceil(xx + hw)) + 1):
                if abs(q - xx) > hw: continue
                yi = int(yy); yi = yi % S if wrapy else yi
                if yi < 0 or yi >= S: continue
                e = 1 - abs(q - xx) / (hw + .01); c[yi, q % S] = cc * (.62 + .5 * s + .1 * e); h[yi, q % S] = .35 + .5 * s + .15 * e; a[yi, q % S] = 1
    return c, h, a

# ---- ground
G = ['2f7d2a', '45993a', '62b845', '86d056']
c, h, a = blades(3, 900, 12, 24, 2.3, G); base = ramp(fbm(6, 6, 4), '2c7327', '4c9f3a'); tile('grass_top', np.where(a[..., None] > 0, c, base) * (0.94 + .14 * fbm(3, 3, 8)[..., None]), h, .95, .5, ao=.3)
def dirt(seed, cols, stones=True):
    n = fbm(5, 5, seed, 5); d1, e, cid = vor(6, seed + 1, .9, warp=.8); st = (cid > .72) & stones; peb = sm(.42, .2, d1) * st; clod = fbm(9, 9, seed + 7, 3)
    h = n * .5 + clod * .25 + peb * .5; c = ramp(n * .6 + clod * .4, *cols); c = mix(c, ramp(cid * 3 - 2, cols[2], 'c9b18a'), (peb > .25)[..., None] * .75); return c, h
DC = ['5a3a24', '7d5233', '9a6a43', 'b98658']; dc, dh = dirt(11, DC); tile('dirt', dc, dh, .97, 1.4)
def cap(name, topc, toph, edge, c0, h0, depth, ragged):    # something hanging over the top edge of a side
    line = depth + (fbm(7, 1, 21, 3)[0] - .5) * ragged; m = sm(-1.5, 1.5, line[None, :] - Y); sh = np.clip(1 - (Y - line[None, :]) / 12, 0, 1) * (1 - m); c = c0 * (1 - .5 * sh[..., None]); tile(name, mix(c, topc * (1 + .18 * sm(line[None, :] - 9, line[None, :], Y))[..., None], m[..., None]), mix(h0 * .5, .55 + toph * .4, m), .95, 1.2)
gc, gh, ga = blades(5, 420, 13, 27, 2.4, G, 0, 20, 1, False); m = np.where(ga > 0, 1, (Y < 14) * 1.); sh = np.clip(blur(np.roll(m, 5, 0), 3) - m, 0, 1); body = dc * (1 - .55 * sh[..., None]); tile('grass_side', np.where(m[..., None] > 0, np.where(ga[..., None] > 0, gc, base), body), np.where(m > 0, .6 + gh * .4, dh * .5), .95, .9, ao=.35)
def rock(seed, cols, n=4, warp=.9, crack=.5, rough=.9):
    d1, e, cid = vor(n, seed, .9, warp=warp); f = fbm(4, 6, seed + 3, 5); face = cid * .35 + f * .65; h = sm(0, .16, e) * crack + f * .5 + cid * .16; c = ramp(face, *cols) * (.62 + .38 * sm(0, .1, e))[..., None]; return c, h, rough
tile('stone', *rock(31, ['5d6272', '7a8090', '979daa', 'b4b9c2'])[:2], .86, 1.3)
w = np.sin((V * 5 + (fbm(3, 3, 41) - .5) * 1.3) * 2 * np.pi); n = fbm(24, 24, 43, 2); tile('sand', ramp(.5 + w * .13 + (n - .5) * .55, 'd9b36c', 'ecca86', 'f7e0a6', 'fff0c4'), w * .12 + n * .1, .95, 1.1)
lay = np.sin((V * 4 + (fbm(2, 6, 45) - .5) * .5) * 2 * np.pi); tile('sandstone', ramp(.45 + lay * .22 + (fbm(16, 16, 46, 2) - .5) * .4, 'c08a4a', 'dcab67', 'eecb8c', 'f6dfae'), lay * .22 + fbm(8, 12, 47) * .2, .92, 1.6)
# ---- wood
def bark(seed, cols):
    x = U * 7 + (fbm(3, 5, seed) - .5) * 1.1; r = np.abs((x % 1) - .5) * 2; k = np.random.RandomState(seed).rand(9)[np.floor(x).astype(int) % 7]; cut = sm(.42, .5, np.abs(((V * 3 + k * 3) % 1) - .5) ); h = sm(1, .35, r) * (.8 - .5 * cut) + fbm(20, 4, seed + 3, 3) * .3; return ramp(h * .8 + k * .15, *cols), h
bc, bh = bark(51, ['3f2817', '65432a', '8a603c', 'ab7f54']); tile('log_side', bc, bh, .95, 1.6)
def rings(seed, inner, rim):
    d = np.hypot(U - .5, V - .5) * 2 + (fbm(4, 4, seed) - .5) * .12; q = np.maximum(np.abs(U - .5), np.abs(V - .5)) * 2; d = mix(d, q, .35); r = np.sin(d * 34) * .5 + .5; ang = np.arctan2(V - .5, U - .5); spl = sm(.985, 1, np.cos(ang * 5 + 1)) * sm(.15, .5, d); m = sm(.84, .9, q); c = mix(ramp(r * .6 + fbm(6, 6, seed + 1) * .4, *inner), ramp(fbm(12, 12, seed + 2), *rim), m[..., None]); return c * (1 - .3 * spl * (1 - m))[..., None], r * .15 * (1 - m) + m * .5 - spl * .2
tile('log_top', *rings(55, ['b98549', 'd9ab6c', 'efcf97'], ['4b301c', '7a5434']), .9, 1.2)
def planks(seed, cols, rows=4):
    row = np.floor(V * rows).astype(int); r = np.random.RandomState(seed); off, tone = r.rand(rows), r.rand(rows * 2); x = (U + off[row] * .7) % 1; half = (x > .5).astype(int); t = tone[row * 2 + half]; ey = np.abs((V * rows) % 1 - .5) * 2; ex = np.minimum(np.abs(x - .5), np.minimum(x, 1 - x)) * 2; gap = sm(1, .9, ey) * sm(0, .03, ex)
    g = fbm(3, 26, seed + 3, 3); wav = np.sin((g * 7 + V * 9) * 6.28) * .5 + .5; nail = sm(.03, .018, np.hypot((ex - .075) * .5, ((V * rows) % 1 - .5) / rows * 1.)); h = gap * .6 + g * .25 - nail * .2; c = ramp(t * .5 + wav * .18 + g * .32, *cols) * (.45 + .55 * gap)[..., None]; return mix(c, col('4a3a30'), nail[..., None] * .8), h
tile('planks', *planks(61, ['a06a35', 'c08748', 'd8a463', 'ecc384']), .8, 1.3)
tile('dark_planks', *planks(66, ['4a2c1c', '6a422a', '85573a', 'a0714d']), .8, 1.3)
def leaves(seed, cols, n, L, W, hole):
    r = np.random.RandomState(seed); c = np.zeros((S, S, 3)); h = np.zeros((S, S)); a = np.zeros((S, S)); dk = col(cols[0]) * .55
    for i in range(n):
        x, y, t, k = r.uniform(0, S), r.uniform(0, S), r.uniform(0, 6.28), i / n; ll, ww = L * r.uniform(.75, 1.2), W * r.uniform(.8, 1.2); dx, dy = (X - x + S / 2) % S - S / 2, (Y - y + S / 2) % S - S / 2; u, v = (dx * np.cos(t) + dy * np.sin(t)) / ll, (-dx * np.sin(t) + dy * np.cos(t)) / ww; wd = np.clip(1 - u * u, 0, 1) ** .8 * (1 - .25 * u); ins = np.abs(v) < wd * .98; ins &= np.abs(u) < 1
        cc = ramp(np.full((1, 1), np.clip(k * .8 + r.uniform(-.1, .3), 0, 1)), *cols)[0, 0]; sh = (.8 + .3 * k) * (1 + .16 * np.sign(v)) * (1 - .35 * sm(.06, 0, np.abs(v)) * (np.abs(u) < .8)); c[ins] = (cc * sh[..., None])[ins]; h[ins] = (k * .8 + .2 * (1 - np.abs(v)))[ins]; a[ins] = 1
    under = np.random.RandomState(seed + 1); fill = fbm(6, 6, seed + 2) > hole; c = np.where(a[..., None] > 0, c, dk); a = np.where(fill, 1, a); return c, h, a
c, h, a = leaves(71, ['256b27', '3b8f33', '5bb544', '8fd85f'], 150, 13, 6.5, .52); tile('leaves', c, h, 0, 1.0, a, .3)
c, h, a = leaves(75, ['155c3a', '1f8048', '37a659', '74cf6e'], 95, 21, 6, .5); tile('jleaves', c, h, 0, 1.0, a, .3)
c, h, a = leaves(78, ['d1568f', 'ea7fb0', 'f7a8cb', 'ffd6e8'], 170, 9, 6.5, .5); tile('blossom', c, h, 0, .9, a, .25)
c, h, a = leaves(79, ['24584d', '34776a', '52998a', 'e9f6fb'], 240, 13, 2.6, .45); tile('needles', c, h, 0, 1.0, a, .3)
# ---- stone work
d1, e, cid = vor(4, 81, .75, warp=.35); st = sm(.03, .2, e); h = st * .7 + fbm(8, 8, 82) * .22; tile('cobble', ramp(cid * .55 + fbm(6, 6, 83) * .45, '6b7180', '8a90a0', 'a6abb8', 'c2c5cc') * (.4 + .6 * st)[..., None], h, .88, 1.7)
def bricks(seed, cols, mortar, rows=4, per=2):
    row = np.floor(V * rows).astype(int); x = (U * per + (row % 2) * .5) % per; bx = np.floor(x).astype(int) % per; t = np.random.RandomState(seed).rand(rows * per)[row * per + bx]; ey, ex = .5 - np.abs((V * rows) % 1 - .5), (.5 - np.abs(x % 1 - .5)) * rows / per; e = np.minimum(ey, ex) + (fbm(12, 12, seed + 1) - .5) * .06; st = sm(.05, .14, e); f = fbm(10, 10, seed + 2, 4); return mix(ramp(f, *mortar), ramp(t * .55 + f * .45, *cols), st[..., None]), st * .6 + f * .2
tile('brick', *bricks(85, ['963d2e', 'b8503a', 'd06a4c', 'e08a68'], ['b7aa98', 'ddd2c0']), .88, 1.7)
tile('stone_brick', *bricks(88, ['717888', '8a91a1', 'a2a8b5', 'babec8'], ['4b505e', '5f6473'], 2, 1), .86, 1.7)
# ---- snow and ice
n = fbm(4, 4, 91, 4); sp = (np.random.RandomState(92).rand(S, S) > .994) * 1.; tile('snow', ramp(n * .8 + sp * .5, 'c5dcf2', 'e2eefa', 'f6fbff', 'ffffff'), n * .5, .75, 1.4)
snow = ramp(n, 'dceaf8', 'f4f9ff', 'ffffff'); cap('snow_side', snow, n, 0, dc, dh, 34, 34)
d1, e, cid = vor(3, 95, .95, warp=1.3); f = fbm(3, 5, 96); cr = sm(.05, 0, e); tile('ice', ramp(f * .7 + cid * .3, '6fb6ea', '94d0f6', 'bce6ff', 'e2f7ff') * 1. + cr[..., None] * .22, f * .15 - cr * .12, .12, 1.2, ao=.2)
# ---- desert and danger
x = (U * 6) % 1; rb = np.sin(x * np.pi); sp = sm(.09, .03, np.hypot((x - .5) * .55, ((V * 5 + np.floor(U * 6) * .5) % 1 - .5) * .6)); cc = ramp(rb * .8 + fbm(6, 6, 98) * .2, '1f6a3c', '3b9450', '6cc06a', '9ade86'); tile('cactus_side', mix(cc, col('fff3c8'), sp[..., None]), rb * .8 + sp * .3, .8, 1.5)
d = np.hypot(U - .5, V - .5) * 2; an = np.arctan2(V - .5, U - .5); rb = np.cos(an * 12) * .5 + .5; tile('cactus_top', ramp(rb * .5 * sm(0, .4, d) + .3 + .2 * d, '2f7f45', '5cb062', '9ade86'), rb * .4 * d, .8, 1.2)
d1, e, cid = vor(4, 101, .9, warp=1.1); f = fbm(4, 4, 102); hot = sm(.34, .02, e) ; tile('lava', ramp(hot * .85 + f * .25, '7a1608', 'd8380c', 'ff8a14', 'ffe47a'), (1 - hot) * .5, .5, 1.2, ao=.1)
f = fbm(4, 4, 103, 5); d1, e, cid = vor(5, 104, .9, warp=.7); tile('bedrock', ramp(f * .6 + cid * .4, '24262f', '363944', '4d515e', '656a78') * (.55 + .45 * sm(0, .14, e))[..., None], sm(0, .2, e) * .7 + f * .4, .85, 1.7)
# ---- ore: gems set in stone
sc, shh, _ = rock(31, ['5d6272', '7a8090', '979daa', 'b4b9c2'])
def ore(name, seed, cols, facet=True, rough=.3):
    r = np.random.RandomState(seed); c, h = sc.copy(), shh.copy() * .5; ro = np.full((S, S), .88)
    for i, (gx, gy, gr) in enumerate([(.3, .28, 17), (.72, .4, 14), (.44, .72, 16), (.84, .82, 11), (.12, .62, 9), (.62, .12, 8)]):
        gx, gy = gx * S + r.uniform(-5, 5), gy * S + r.uniform(-5, 5); dx, dy = (X - gx + S / 2) % S - S / 2, (Y - gy + S / 2) % S - S / 2; an = np.arctan2(dy, dx) + r.uniform(0, 6); k = 6 if facet else 9; seg = np.floor(an / (2 * np.pi) * k); loc = (an / (2 * np.pi) * k - seg - .5) * 2 * np.pi / k; rr = np.hypot(dx, dy) * np.cos(loc) / np.cos(np.pi / k) / gr / (1 if facet else 1 + .12 * np.sin(an * 3)); ins = rr < 1; rim = (rr < 1.18) & ~ins
        tone = r.permutation(k)[seg.astype(int) % k] / (k - 1); top = rr < .5; cc = ramp(np.where(top, .78 + .2 * (dy < 0), .15 + tone * .6), *cols); c[rim] *= .45; c[ins] = cc[ins]; h[ins] = (.75 + .35 * np.minimum(1 - rr, .5))[ins]; h[rim] = .12; ro[ins] = rough
    tile(name, c, h, ro, 1.3, ao=.3)
ore('coal', 111, ['14161d', '262a35', '414756', '6c7488'], False, .55); ore('iron', 112, ['8c5236', 'c07f58', 'e6ae86', 'ffdcc0'], False, .4); ore('gold', 113, ['a8620c', 'e6a01c', 'ffd23f', 'fff3a6']); ore('diamond', 114, ['0f8fa8', '2ed0dc', '86f3ee', 'eafffd'], True, .1); ore('ruby', 115, ['8a0f35', 'd62350', 'ff6a86', 'ffd0da'], True, .1); ore('emerald', 116, ['0c6b3a', '1fb35f', '69e892', 'd8ffe2'], True, .1)
# ---- glass: see-through middle, a bright frame
q = np.maximum(np.abs(U - .5), np.abs(V - .5)) * 2; fr = sm(.88, .92, q); st = np.maximum(sm(.05, .03, np.abs(U + V - .62)), sm(.025, .012, np.abs(U + V - .76))) * (q < .8); tile('glass', mix(np.broadcast_to(col('c8ecff'), (S, S, 3)), col('f4fcff'), np.maximum(fr, st)[..., None]), fr * .5, 0, 1.2, np.maximum(fr, st * .8), 0)
# ---- space
f = fbm(5, 5, 121, 5); d1, e, cid = vor(5, 122, .9); cra = sm(.36, .28, d1) * (cid > .6); rim = sm(.12, 0, np.abs(d1 - .34)) * (cid > .6); tile('moonrock', ramp(f * .8 + .1, '6f7386', '8f93a4', 'aeb1bf', 'cdced6') * (1 - .25 * cra + .15 * rim)[..., None], f * .5 - cra * .4 + rim * .3, .95, 1.5)
tile('moondust', ramp(f * .6 + .35 - cra * .12, 'a3a6b6', 'c3c5d0', 'dfe0e7', 'f3f3f7'), f * .3 - cra * .2 + rim * .12, .97, 1.2)
tile('marsrock', *rock(125, ['6e2a1c', '95402a', 'b85a3a', 'd67d55'], 4, 1.1)[:2], .92, 1.4)
w = np.sin((V * 4 + (fbm(3, 3, 127) - .5) * 1.4) * 2 * np.pi); n2 = fbm(20, 20, 128, 2); tile('marssand', ramp(.5 + w * .13 + (n2 - .5) * .5, 'b7522e', 'd06f42', 'e48e5c', 'f5b184'), w * .12 + n2 * .1, .95, 1.1)
d1, e, cid = vor(3, 131, .95); sh = noise(3, 3, 132); tile('crystal', ramp(cid * .7 + sh * .3, '6a2bd0', '9a55f2', 'c48cff', 'f3dcff') + sm(.08, 0, e)[..., None] * .22, cid * .5 + sh * .25, .1, 1.6, ao=.2)
def panel(seed, cols, inset=True):
    q = np.maximum(np.abs(U - .5), np.abs(V - .5)) * 2; f = fbm(2, 40, seed, 3); e1 = sm(.98, .93, q); g = sm(.03, .012, np.abs(q - .72)) if inset else 0; riv = sm(.034, .024, np.hypot(np.abs(U - .5) - .42, np.abs(V - .5) - .42)); h = e1 * .4 - g * .35 + riv * .4; return ramp(.42 + f * .3 + riv * .3, *cols) * (.6 + .4 * e1)[..., None] * (1 - .4 * g)[..., None] if inset else ramp(.42 + f * .3, *cols), h
tile('metal', *panel(135, ['7d8799', 'a0aabb', 'c2cad6', 'e6ebf2']), .32, 1.6)
d1, e, cid = vor(4, 137, .7, warp=.5); gl = sm(.1, .02, e); tile('alien', mix(ramp(cid * .5 + fbm(5, 5, 138) * .5, '3a2160', '54328a', '7349b0', '9a6fd4'), col('7dffd0'), gl[..., None] * .55), sm(0, .3, e) * .7, .5, 1.6)
d1, e, cid = vor(3, 141, .95, warp=.6); sh = noise(3, 3, 142); tile('obsidian', ramp(cid * .55 + sh * .35, '120c20', '251a42', '3f2f6c', '8a74c8'), cid * .5 + sh * .3, .12, 1.8, ao=.3)
d = np.hypot(U - .5, V - .5) * 2; ray = np.cos(np.arctan2(V - .5, U - .5) * 8) * .5 + .5; tile('bosscrystal', ramp(sm(1.1, 0, d) * .8 + ray * .2, 'b80f35', 'ff3558', 'ff9a7a', 'fff6d0'), sm(1, .2, d) * .5 + ray * .2, .15, 1.2, ao=.2)
g = np.cos(np.arctan2(V - .5, U - .5) * 8); gear = sm(.02, -.02, d - (.56 + .1 * sm(-.3, .3, g))) * sm(.17, .21, d); q = np.maximum(np.abs(U - .5), np.abs(V - .5)) * 2; fr = sm(.84, .88, q); h = gear * .6 + fr * .6; tile('part', ramp(.35 + gear * .5 + fr * .25 + fbm(3, 3, 145) * .12, 'b8700a', 'f0a81c', 'ffd84a', 'fff4b8'), h, .25, 1.6)
# ---- builder's blocks
for nm, cs in dict(white='c9d2de eef3f8 ffffff', red='a81e2c e03a40 ff7a70', orange='c4560e f58220 ffb35c', yellow='d29a08 ffcb2e ffe98a', green='1f7a35 3fb14f 86df80', blue='1b4fb0 3a83ea 86b9ff', purple='5b2aa8 8a50de ba90ff', pink='c23a80 f373ae ffb0d2', black='17191f 2c303a 4d5361').items():
    f = fbm(6, 6, sum(map(ord, nm)), 4); s = fbm(40, 3, 7, 2); tile('paint_' + nm, ramp(.3 + f * .3 + s * .2, *cs.split()), f * .12 + s * .08, .55, 1.)
row = np.floor(V * 2).astype(int); r = np.random.RandomState(151); wds = r.randint(8, 15, 40); shelf = np.zeros((S, S, 3)); hh = np.zeros((S, S)); wood = planks(61, ['7a4c26', '9a6636', 'b8834c', 'd0a068'])[0]
shelf[:] = wood; pal = ['c23b3b', '2f6fc0', '3b9a55', 'e0a12c', '8a4fc0', 'e07a3a', 'e8dcc0', '2a8f9a']
for rw in range(2):
    y0, y1, x, k = rw * 64 + 9, rw * 64 + 60, 6, 0; shelf[y0:y1, 5:123] = col('2a1a10'); hh[y0:y1, 5:123] = -.5
    while x < 118:
        w_, tall = r.randint(8, 15), r.randint(0, 11); w_ = min(w_, 122 - x); cc = col(pal[r.randint(len(pal))]); pr = np.sin(np.linspace(.35, 2.8, w_)); shelf[y0 + 2 + tall:y1, x:x + w_] = cc * (.55 + .6 * pr)[None, :, None]; hh[y0 + 2 + tall:y1, x:x + w_] = pr * .4; shelf[y0 + 9 + tall:y0 + 12 + tall, x:x + w_] = col('ffe9a8') * (.6 + .5 * pr)[None, :, None]; x += w_ + 1; k += 1
tile('books', shelf, hh, .7, 1.1)
q = np.maximum(np.abs(U - .5), np.abs(V - .5)) * 2; fr = sm(.72, .76, q); bars = np.maximum(sm(.05, .03, np.abs(U - .5)), sm(.05, .03, np.abs(V - .5))); mm = np.maximum(fr, bars * .9); tile('lantern', mix(ramp(1 - d * .6, 'ffb22e', 'ffe27a', 'fffbe0'), ramp(fbm(4, 4, 153), '3a2a20', '6a4c34'), mm[..., None]), mm * .6, .5, 1.5, ao=.1)
rad = sm(.03, .015, np.abs(d - .62)) + sm(.03, .015, np.abs(d - .3)); tile('bounce', ramp(.4 + rad * .4 + fbm(3, 3, 155) * .15, '0f9a8a', '2cd4b4', '9affe2'), np.cos(d * 9) * .3, .35, 1.4)
band = (np.abs(V - .5) < .17); tile('boom', np.where(band[..., None], ramp(.7 + .2 * fbm(4, 4, 157), 'e8d9b0', 'fff6dc'), ramp(.35 + .5 * np.abs(np.sin(U * np.pi * 4)), '8e1420', 'dd2c34', 'ff6a5a')), np.abs(np.sin(U * np.pi * 4)) * .5 * ~band + band * .6, .6, 1.4)
star = lambda x, y, r0: (lambda a, rr: rr < r0 * (.42 + .58 * np.abs(((a / (2 * np.pi) * 5) % 1) - .5) * 2) )(np.arctan2(x, -y), np.hypot(x, y))
t = TILES['boom'][0]; s_ = star(U - .5, V - .5, .15); t[s_] = col('e8323c')
q2 = np.abs(((U * 2) % 1) - .5) + np.abs(((V * 2) % 1) - .5); chk = ((np.floor(U * 2) + np.floor(V * 2)) % 2) > 0; tile('marble', np.where(chk[..., None], ramp(fbm(3, 5, 161, 5), 'd8d4cf', 'f3f1ee', 'ffffff'), ramp(fbm(3, 5, 162, 5), '4a5266', '66708a', '8791a8')), sm(0, .04, np.minimum(np.abs((U * 2) % 1 - .5) * -1 + .5, np.abs((V * 2) % 1 - .5) * -1 + .5)) * .3, .15, 1.2)
d1, e, cid = vor(3, 165, .85); tile('glow', ramp(cid * .4 + sm(0, .5, e) * .5, '19c7a8', '6bf5cf', 'e4fff6'), sm(0, .3, e) * .5, .4, 1.2, ao=.1)
lid = (V < .42); lock = (np.abs(U - .5) < .09) & (np.abs(V - .46) < .12); band = (np.abs(U - .16) < .05) | (np.abs(U - .84) < .05) | (np.abs(V - .42) < .025) | (V < .05) | (V > .95) | (U < .03) | (U > .97); pc, ph = planks(168, ['8a4f22', 'ab6a30', 'c68744', 'dba765']); c = np.where((band | lock)[..., None], ramp(.4 + fbm(4, 4, 169) * .5, 'c98512', 'ffc83a', 'fff0a0'), pc); tile('chest', c, np.where(lock, 1, np.where(band, .7, ph * .4)), .4, 1.4)
tile('chest_top', np.where(((np.abs(U - .16) < .05) | (np.abs(U - .84) < .05) | (q > .93))[..., None], ramp(.4 + fbm(4, 4, 169) * .5, 'c98512', 'ffc83a', 'fff0a0'), pc), ph * .4, .4, 1.4)
# ---- plants (cut out, standing on the bottom edge)
def plant(name, seed, n, l0, l1, w, cols, x0=.12, x1=.88, extra=None):
    r = np.random.RandomState(seed); c = np.broadcast_to(col(cols[1]), (S, S, 3)).copy(); a = np.zeros((S, S)); h = np.zeros((S, S))
    for i in range(n):
        x, L, b, k = r.uniform(x0, x1) * S, r.uniform(l0, l1), r.uniform(-.4, .4), r.rand(); cc = ramp(np.array([[k]]), *cols)[0, 0]
        for s in np.linspace(0, 1, int(L * 2)):
            yy, xx = S - 1 - s * L, x + b * L * s * s; hw = w * (1 - s) ** .55 + .4; ii = (np.abs(X - xx) < hw) & (np.abs(Y - yy) < 1); c[ii] = cc * (.6 + .55 * s); a[ii] = 1; h[ii] = .5
    if extra: extra(c, a, h, r)
    tile(name, c, h * .2, 0, .4, a, 0)
plant('tallgrass', 171, 30, 45, 108, 4.2, ['2f7d2a', '4fa83c', '8ed25a'])
def flower(pet, mid, np_, size, heads):
    def f(c, a, h, r):
        for (fx, fy) in heads:
            x, y = fx * S, fy * S; dx, dy = X - x, Y - y; an, rr = np.arctan2(dy, dx), np.hypot(dx, dy); ed = size * (.62 + .38 * np.abs(np.cos(an * np_ / 2))); i = rr < ed; c[i] = (ramp(rr / size, *pet) * (.88 + .12 * np.cos(an * np_))[..., None])[i]; a[i] = 1; i = rr < size * .3; c[i] = col(mid); a[i] = 1
    return f
STEM = ['2f7d2a', '4fa83c', '7cc458']
plant('flower_red', 172, 7, 30, 76, 2.8, STEM, .3, .7, flower(['b0122c', 'f0384a', 'ff8a80'], 'ffe27a', 5, 19, [(.36, .4), (.66, .3), (.55, .6)]))
plant('flower_blue', 173, 7, 30, 76, 2.8, STEM, .3, .7, flower(['2b4fd0', '5a8cff', 'b6d2ff'], 'fff2a0', 6, 17, [(.33, .33), (.64, .42), (.45, .62)]))
plant('flower_gold', 174, 7, 30, 76, 2.8, STEM, .3, .7, flower(['f08a10', 'ffc526', 'fff0a0'], '7a4418', 12, 21, [(.38, .34), (.68, .52)]))
def shroom(c, a, h, r):
    for (fx, fy, s) in [(.42, .5, 34), (.72, .72, 21)]:
        x, y = fx * S, fy * S; i = (np.abs(X - x) < s * .24) & (Y > y) ; c[i] = ramp((X - x + s * .24) / (s * .5), 'd8c8b0', 'fff6e6')[i]; a[i] = 1; i = (((X - x) / s) ** 2 + ((Y - y) / (s * .8)) ** 2 < 1) & (Y < y + 3); c[i] = ramp(1 - (Y - y + s * .8) / s, 'b01a2a', 'f0404a')[i]; a[i] = 1
        for (px, py, pr) in [(-.4, -.25, .16), (.15, -.5, .18), (.5, -.15, .13), (0, -.1, .12)]: i = np.hypot(X - x - px * s, Y - y - py * s) < pr * s; c[i] = col('fff6ea')
plant('mushroom', 175, 0, 1, 2, 1, STEM, extra=shroom)
def torch(c, a, h, r):
    i = (np.abs(X - S / 2) < 7) & (Y > 48); c[i] = ramp((X - 57) / 14, '5a3a20', 'a8743c', '7a5228')[i]; a[i] = 1; i = (np.abs(X - S / 2) < 9) & (Y > 42) & (Y < 54); c[i] = col('ffb030'); a[i] = 1; f_ = ((X - S / 2) / 14) ** 2 + ((Y - 30) / np.where(Y < 30, 28, 15)) ** 2; i = f_ < 1; c[i] = ramp(1 - f_, 'ff7a14', 'ffc83a', 'fffbe0')[i]; a[i] = 1
plant('torch', 176, 0, 1, 2, 1, STEM, extra=torch)
def shard(c, a, h, r):
    for (bx, L, lean, w_, k) in [(.5, 104, .05, 13, .7), (.3, 66, -.32, 10, .4), (.7, 74, .3, 10, .5), (.18, 36, -.5, 7, .3), (.84, 40, .45, 7, .6)]:
        s = (S - Y) / L; xx = bx * S + lean * (S - Y); ww = w_ * np.where(s < .72, 1, (1 - s) / .28); i = (np.abs(X - xx) < ww) & (s < 1); c[i] = ramp(k + .35 * (X < xx) - .1, '6a2bd0', '9a55f2', 'c48cff', 'fbeaff')[i]; a[i] = 1
plant('shard', 177, 0, 1, 2, 1, STEM, extra=shard)
plant('fern', 178, 16, 40, 84, 5, ['155c3a', '1f8048', '52b862'])
plant('drybush', 179, 20, 40, 88, 1.6, ['7a5a30', 'a47c44', 'c9a468'], .4, .6)

names = list(TILES); cols_ = 8; rows = (len(names) + cols_ - 1) // cols_; A, N = np.zeros((rows * S, cols_ * S, 3)), np.zeros((rows * S, cols_ * S, 3))
for i, n in enumerate(names):
    y, x = i // cols_ * S, i % cols_ * S; A[y:y + S, x:x + S], N[y:y + S, x:x + S] = TILES[n]
im = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('uint8'))
im(A).save(os.path.join(OUT, 'tiles-c.webp'), quality=90, method=6); im(N).save(os.path.join(OUT, 'tiles-n.webp'), quality=92, method=6)
open(os.path.join(OUT, 'tiles.js'), 'w').write('// made by tools/build-craft-textures.py\nexport const TILE_PX = %d, TILE_COLS = %d, TILES = %s;\n' % (S, cols_, names).__str__().replace("'", '"') if False else '// made by tools/build-craft-textures.py\nexport const TILE_PX = %d, TILE_COLS = %d;\nexport const TILES = %s;\n' % (S, cols_, names))
print(len(names), 'tiles', rows, 'rows')
