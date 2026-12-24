"""Builds the player textures for Super Strikers into soccer/.

usage: python3 tools/build-soccer-textures.py <ara3d-data/assets> [fans-folder]      (needs Pillow and numpy)

Skins, hair, eyes, brows, lashes and the cloth folds come from MakeHuman's CC0 assets. The boots are
painted here (the photo textures of the shoes carry real brands, so they are not used), and the
fine skin and boot relief are worked out from the pictures.

Run tools/build-soccer-body.js first: only the skin that shows outside the kit is kept in the sheets.
"""
import sys, os, json
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
SRC = os.path.join(sys.argv[1], 'textures'); OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'soccer')
os.makedirs(OUT, exist_ok=True)
load = lambda n, m='RGB': Image.open(os.path.join(SRC, n)).convert(m)
def save(im, n, q=84):
    im.save(os.path.join(OUT, n), quality=q, **({'method': 6, 'alpha_quality': 60} if n.endswith('webp') else {'optimize': True})); print(n, im.size, os.path.getsize(os.path.join(OUT, n)))
def blur(a, r):
    fy = np.fft.fftfreq(a.shape[0])[:, None]; fx = np.fft.rfftfreq(a.shape[1])[None]
    return np.fft.irfft2(np.fft.rfft2(a.astype(np.float32)) * np.exp(-2 * (np.pi * r) ** 2 * (fx ** 2 + fy ** 2)), a.shape).astype(np.float32)
def normal(h, k):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    n = np.stack([-gx, gy, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return Image.fromarray(((n * .5 + .5) * 255).round().astype(np.uint8))

# skin: four tones, full size (the face is a quarter of the sheet). Everything the kit covers is painted flat.
B = json.load(open(os.path.join(OUT, 'body.json'))); raw = open(os.path.join(OUT, 'body.bin'), 'rb').read(); lay = B['layout']
arr = lambda n: np.frombuffer(raw, dtype=np.dtype(lay[n]['type'].replace('Array', '').lower()), count=lay[n]['len'], offset=lay[n]['off'])
uvp = arr('uv').reshape(-1, 2) * [1, -1] + [0, 1]; shown = Image.new('L', (2048, 2048), 0); mouth = Image.new('L', (2048, 2048), 0); ds, dm = ImageDraw.Draw(shown), ImageDraw.Draw(mouth)
for t in arr('t_skin').reshape(-1, 3):
    q = uvp[t]; pts = [tuple(x) for x in q * 2048]; ds.polygon(pts, fill=255)
    if q[:, 0].min() > .745 and q[:, 1].min() > .855: dm.polygon(pts, fill=255)                       # the lining of the mouth sits in shadow
shown = np.asarray(shown.filter(ImageFilter.MaxFilter(17)).filter(ImageFilter.GaussianBlur(3)), dtype=np.float32)[..., None] / 255; mouth = np.asarray(mouth.filter(ImageFilter.MaxFilter(9)), dtype=np.float32)[..., None] / 255
def skin(src):
    a = np.asarray(load(src), dtype=np.float32); flat = np.median(a[shown[..., 0] > .9], 0)
    return Image.fromarray((a * shown * (1 - np.array([.45, .66, .62], np.float32) * mouth) + flat * (1 - shown)).clip(0, 255).astype(np.uint8))
for out, src in [('skin-a', 'skin_young_caucasian_male.jpg'), ('skin-b', 'skin_middleage_caucasian_male.jpg'), ('skin-c', 'skin_young_asian_male.jpg'), ('skin-d', 'skin_young_african_male.jpg')]:
    save(skin(src), out + '.jpg', 84)
# where a beard grows: worked out from where each bit of the face sheet sits on the head
bone = {b['name']: b['head'] for b in B['bones']}; my, pp = (bone['oris05'][1] + bone['oris01'][1]) / 2, arr('pos').reshape(-1, 3); PM = np.zeros((1024, 1024, 3), np.float32)
for t in arr('t_skin').reshape(-1, 3):
    q = uvp[t] * 1024; P3 = pp[t]
    if P3[:, 1].min() < my - .14 or q[:, 0].min() < 640: continue
    x0, y0 = np.floor(q.min(0)).astype(int) - 1; x1, y1 = np.ceil(q.max(0)).astype(int) + 1
    if x1 - x0 > 200 or y1 - y0 > 200: continue
    xx, yy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); d = (q[1, 0] - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (q[1, 1] - q[0, 1])
    if abs(d) < 1e-6: continue
    b1 = ((xx - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (yy - q[0, 1])) / d; b2 = ((q[1, 0] - q[0, 0]) * (yy - q[0, 1]) - (xx - q[0, 0]) * (q[1, 1] - q[0, 1])) / d
    ok = (b1 > -.1) & (b2 > -.1) & (b1 + b2 < 1.1) & (xx >= 0) & (yy >= 0) & (xx < 1024) & (yy < 1024)
    PM[yy[ok], xx[ok]] = P3[0] + b1[ok][:, None] * (P3[1] - P3[0]) + b2[ok][:, None] * (P3[2] - P3[0])
hx = bone['head'][0]; X, Yh, Zs = PM[..., 0] - hx, PM[..., 1] - my, np.abs(PM[..., 2]); az = np.arctan2(Zs, X); ss = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((v - a) / (b - a), 0, 1))
top = np.interp(az, [0, .22, .34, .6, .95, 1.25, 1.5], [.026, .022, .004, -.004, .012, .06, .075]); beard = ss(.006, -.006, Yh - top) * ss(-.085, -.055, Yh) * ss(1.62, 1.42, az) * (PM[..., 1] > 0)
beard *= ss(.75, 1.25, (Zs / .027) ** 2 + ((Yh + .003) / .0125) ** 2)
grain = np.clip(blur(np.random.default_rng(3).standard_normal(beard.shape), .5) * .55 + .72, .25, 1); beard = blur(beard, 3)
save(Image.fromarray((beard * grain * 255).astype(np.uint8)), 'beard.webp', 70)
# skin relief: pores and creases, from the fine detail in the photo
l = np.asarray(load('skin_middleage_caucasian_male.jpg', 'L'), dtype=np.float32) / 255
rng = np.random.default_rng(7); pores = blur(rng.standard_normal(l.shape) * 1.0, .9)
save(normal(np.clip(l - blur(l, 5), -.12, .12) * 3.0 + pores * .11, 3.2).resize((1024, 1024), Image.LANCZOS), 'skin-n.webp', 86)

# cloth: the jersey and shorts folds. The jeans relief is softened until the seams and pockets go and only folds stay.
n = np.asarray(load('outfit_male_casualsuit06_normal.jpg'), dtype=np.float32) / 127.5 - 1; H = n.shape[0]
def cloth(v0, v1, size, soft, gain, name):
    a = n[int((1 - v1) * H):int((1 - v0) * H)]; nx, ny = [blur(a[..., k], soft) if soft else a[..., k] for k in (0, 1)]
    # rebuild the height from the slopes (Poisson, by FFT) to shade the valleys between folds
    fy = np.fft.fftfreq(nx.shape[0])[:, None]; fx = np.fft.fftfreq(nx.shape[1])[None]; d = (fx ** 2 + fy ** 2); d[0, 0] = 1
    h = np.real(np.fft.ifft2((1j * fx * np.fft.fft2(-nx) + 1j * fy * np.fft.fft2(ny)) / (-(2 * np.pi) * d) * -1)).astype(np.float32)
    cav = h - blur(h, H * .018); cav /= np.abs(cav).max() + 1e-6; shade = np.clip(1 + cav * 1.1, .55, 1.12) / 1.12
    # a fine knit on top
    yy, xx = np.mgrid[0:nx.shape[0], 0:nx.shape[1]]; k = .06
    nx = nx * gain + k * np.sin(xx * np.pi * .5) * np.cos(yy * np.pi * .25); ny = ny * gain + k * np.cos(xx * np.pi * .25) * np.sin(yy * np.pi * .5)
    v = np.stack([nx, ny, np.ones_like(nx)], -1); v /= np.linalg.norm(v, axis=-1, keepdims=True)
    save(Image.fromarray(((v * .5 + .5) * 255).round().astype(np.uint8)).resize(size, Image.LANCZOS), name + '-n.webp', 88)
    save(Image.fromarray((shade * 255).astype(np.uint8)).resize((size[0] // 2, size[1] // 2), Image.LANCZOS), name + '-s.webp', 80)
cloth(.565, 1, (1024, 512), 0, 1.35, 'shirt'); cloth(.06, .565, (1024, 512), H * .006, 2.2, 'shorts')

# hair: grey, so each player can be given a colour; brows and lashes the same
for out, src, w in [('hairCrop', 'hair_short01.png', 768), ('hairMessy', 'hair_short02.png', 768), ('hairSwept', 'hair_short04.png', 768), ('hairSlick', 'hair_culturalibre_hair_02.png', 768), ('brows', 'eyebrows_eyebrow001.png', 256), ('lashes', 'eyelashes_eyelashes01.png', 256)] + ([(sys.argv[2] + '/hair' + n, 'hair_%s.png' % f, 512) for n, f in (('Long', 'long01'), ('Tail', 'ponytail01'), ('Bob', 'bob01'), ('Braid', 'braid01'))] if len(sys.argv) > 2 else []):   # (long hair is only for the crowd picture)
    im = load(src, 'RGBA'); a = np.asarray(im, dtype=np.float32); al = a[..., 3] / 255; L = a[..., :3] @ np.array([.3, .59, .11], np.float32)
    m = al > .5; lo, hi = np.percentile(L[m], [2, 98]); g = np.clip((L - lo) / max(hi - lo, 1), 0, 1) * .8 + .2
    # carry the strand colour past the edge of the cut-out so no pale rim shows
    ga = blur(g * al, 6) / (blur(al, 6) + 1e-3); g = np.where(al > .1, g, ga)
    if out.startswith('hair'):   # the cut edge breaks up into strands instead of a hard line
        k = al.shape[0] / 1024; e = np.clip((blur(al, 11 * k) - .5) * 2, 0, 1); st = blur(rng.standard_normal(al.shape), .8 * k) ; st = st / st.std() * .5 + (g - blur(g, 4 * k)) * 5
        al = al * np.clip(e * 2.6 + st * .55 * (1 - e) - .12, 0, 1); a[..., 3] = al * 255
    o = np.stack([g * 255] * 3 + [a[..., 3]], -1).clip(0, 255).astype(np.uint8); save(Image.fromarray(o, 'RGBA').resize((w, w), Image.LANCZOS), out + '.webp', 72)
for c in ('brown', 'blue', 'green', 'darkbrown'): save(load('eyes_%s.png' % c, 'RGBA').resize((512, 512), Image.LANCZOS), 'eye-%s.webp' % c, 88)

# boots, painted on the shoe's own layout: R = where the kit colour goes, G = light and shade, B = dark parts
S = 1024; col = Image.new('L', (S, S), 255); dark = Image.new('L', (S, S), 0); hgt = Image.new('L', (S, S), 128); dc, dd, dh = map(ImageDraw.Draw, (col, dark, hgt))
P = lambda pts: [(x * S, y * S) for x, y in pts]
sole = [(.24, .13), (.27, .22), (.33, .27), (.43, .28), (.55, .27), (.7, .2), (.93, .22), (.985, .15), (.97, .06), (.8, .035), (.52, .015), (.37, .04), (.28, .07)]
dd.polygon(P(sole), fill=150)
for i in range(11): x = .3 + i * .06; dh.line(P([(x, .05), (x + .02, .25)]), fill=165, width=8)
dd.polygon(P([(.05, .08), (.94, .08), (.94, .5), (.62, .5), (.38, .5), (.05, .3)]), fill=0)
dd.polygon(P(sole), fill=150)
# collar lining and tongue
dd.polygon(P([(.21, .29), (.79, .27), (.74, .4), (.66, .49), (.35, .49), (.27, .41)]), fill=215)
# side flashes, one each side, sweeping from the laces to the heel
for s in (0, 1):
    m = lambda pts: [((1 - x if s else x), y) for x, y in pts]
    dc.polygon(P(m([(.35, .72), (.31, .66), (.13, .42), (.06, .33), (.1, .34), (.2, .43), (.34, .6)])), fill=0)
    for o in (0, .02): dh.line(P(m([(.2 + o, .33), (.24 + o, .47), (.34 + o, .56), (.35 + o, .74), (.42, .8)])), fill=104, width=5)
    for i in range(9): dh.line(P(m([(.17 + i * .017, .74 + i * .022), (.44, .8 + i * .012)])), fill=150, width=5)   # ridges for grip on the ball
# rand where the upper meets the sole plate
rand = [(.03, .34), (.09, .56), (.2, .78), (.33, .92), (.5, .985), (.67, .92), (.8, .78), (.91, .56), (.975, .32)]
dd.line(P(rand), fill=170, width=34, joint='curve')
# laces
for i in range(6):
    y = .53 + i * .035
    for s in (0, 1): m = lambda pts: [((1 - x if s else x), y) for x, y in pts]; dh.line(P(m([(.405, y), (.6, y + .03)])), fill=235, width=15); dc.line(P(m([(.405, y), (.6, y + .03)])), fill=90, width=13)
h = blur(np.asarray(hgt, dtype=np.float32) / 255, 1.6) + blur(rng.standard_normal((S, S)), 1.2) * .012
shade = np.clip(1 + (h - blur(h, 10)) * 2.2, .6, 1.15) / 1.15
save(Image.merge('RGB', [col.filter(ImageFilter.GaussianBlur(.8)), Image.fromarray((shade * 255).astype(np.uint8)), dark.filter(ImageFilter.GaussianBlur(1.2))]).resize((512, 512), Image.LANCZOS), 'boot-m.webp', 90)
save(normal(h, 5).resize((512, 512), Image.LANCZOS), 'boot-n.webp', 88)

# grass: a square metre and a bit of mown blades, drawn one by one so it repeats without a seam; R = light and shade, G = yellow or green
S = 1024; rg = np.random.default_rng(11); im = Image.new('RGB', (S, S), (62, 110, 0)); d = ImageDraw.Draw(im)
for k in range(26000):
    x, y = rg.random(2) * S; L = 16 + rg.random() * 26; a = rg.normal(0, .75) + (np.pi if rg.random() < .5 else 0); dep = k / 26000; v = int(60 + 135 * dep + rg.normal(0, 18)); w = 2 + int(rg.random() * 2.4); g = int(np.clip(rg.normal(118, 34), 0, 255))
    x2, y2 = x + np.sin(a) * L, y + np.cos(a) * L
    for ox in (-S, 0, S):
        for oy in (-S, 0, S):
            if -50 < x + ox < S + 50 and -50 < y + oy < S + 50: d.line([(x + ox, y + oy), ((x + x2) / 2 + ox, (y + y2) / 2 + oy)], fill=(max(0, v - 22), g, 0), width=w); d.line([((x + x2) / 2 + ox, (y + y2) / 2 + oy), (x2 + ox, y2 + oy)], fill=(min(255, v + 14), g, 0), width=max(1, w - 1))
save(im.resize((512, 512), Image.LANCZOS), 'grass.webp', 74)

# scalp: how close each bit of skin is to hair you can see, for each haircut, so the hairline fades into the skin
sp = B['parts']['skin']; sk = pp[sp['v0']:sp['v0'] + sp['vn']]; rows = []
for h in ('hairCrop', 'hairMessy', 'hairSwept', 'hairSlick'):
    al = np.asarray(Image.open(os.path.join(OUT, h + '.webp')).convert('RGBA'), np.float32)[..., 3] / 255; W = al.shape[0]; t = arr('t_' + h).reshape(-1, 3); pts = []
    for a, b in ((1 / 3, 1 / 3), (.7, .15), (.15, .7), (.15, .15), (.5, .45), (.05, .5), (.5, .05)):
        w = np.array([1 - a - b, a, b])[None, :, None]; P = (pp[t] * w).sum(1); q = (uvp[t] * w).sum(1); y = q[:, 1]; k = al[np.clip((y * W).astype(int), 0, W - 1), np.clip((q[:, 0] * W).astype(int), 0, W - 1)] > .5; pts.append(P[k])
    pts = np.concatenate(pts); d = np.full(len(sk), 9., np.float32); head = np.where(sk[:, 1] > bone['neck03'][1] - .03)[0]
    for i in range(0, len(head), 400): d[head[i:i + 400]] = np.sqrt(((sk[head[i:i + 400], None] - pts[None]) ** 2).sum(-1).min(1))
    rows.append((255 * (1 - ss(.006, .021, d))).astype(np.uint8))
open(os.path.join(OUT, 'scalp.bin'), 'wb').write(np.stack(rows).tobytes()); print('scalp.bin', len(sk) * 4, [int((r > 128).sum()) for r in rows])
