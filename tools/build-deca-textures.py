"""Builds the pictures the athletes in Decathlon wear into deca/.

usage: python3 tools/build-deca-textures.py <ara3d-data/assets>      (needs Pillow and numpy)

Everything comes from MakeHuman's CC0 assets. Run tools/build-deca-body.js first: only the skin that shows
outside the kit is kept in the sheets. Eyes, brows, lashes, beard, the short haircuts, the cloth folds and the
fine skin relief are shared with Super Strikers and Mulligan Cup (soccer/ and golf/)."""
import sys, os, json
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.join(sys.argv[1], 'textures'); OUT = os.path.join(HERE, '..', 'deca'); SOC = os.path.join(HERE, '..', 'soccer'); GOLF = os.path.join(HERE, '..', 'golf')
load = lambda n, m='RGB': Image.open(os.path.join(SRC, n)).convert(m)
def save(im, n, q=84):
    im.save(os.path.join(OUT, n), quality=q, **({'method': 6, 'alpha_quality': 60} if n.endswith('webp') else {'optimize': True})); print(n, im.size, os.path.getsize(os.path.join(OUT, n)))
def blur(a, r):
    fy = np.fft.fftfreq(a.shape[0])[:, None]; fx = np.fft.rfftfreq(a.shape[1])[None]
    return np.fft.irfft2(np.fft.rfft2(a.astype(np.float32)) * np.exp(-2 * (np.pi * r) ** 2 * (fx ** 2 + fy ** 2)), a.shape).astype(np.float32)
ss = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((v - a) / (b - a), 0, 1))
B = json.load(open(os.path.join(OUT, 'body.json'))); raw = open(os.path.join(OUT, 'body.bin'), 'rb').read(); lay = B['layout']
arr = lambda n: np.frombuffer(raw, dtype=np.dtype(lay[n]['type'].replace('Array', '').lower()), count=lay[n]['len'], offset=lay[n]['off'])
uvp = arr('uv').reshape(-1, 2) * [1, -1] + [0, 1]; pp = arr('pos').reshape(-1, 3); bone = {b['name']: b['head'] for b in B['bones']}; rng = np.random.default_rng(7)

# skin
shown = Image.new('L', (2048, 2048), 0); mouth = Image.new('L', (2048, 2048), 0); ds, dm = ImageDraw.Draw(shown), ImageDraw.Draw(mouth)
for t in arr('t_skin').reshape(-1, 3):
    q = uvp[t]; pts = [tuple(x) for x in q * 2048]; ds.polygon(pts, fill=255)
    if q[:, 0].min() > .745 and q[:, 1].min() > .855: dm.polygon(pts, fill=255)                       # the lining of the mouth sits in shadow
shown = np.asarray(shown.filter(ImageFilter.MaxFilter(17)).filter(ImageFilter.GaussianBlur(3)), dtype=np.float32)[..., None] / 255; mouth = np.asarray(mouth.filter(ImageFilter.MaxFilter(9)), dtype=np.float32)[..., None] / 255
for out, src in [('skin-a', 'skin_young_caucasian_male.jpg'), ('skin-b', 'skin_middleage_caucasian_male.jpg'), ('skin-c', 'skin_young_asian_male.jpg'), ('skin-d', 'skin_young_african_male.jpg'), ('skin-e', 'skin_young_african_female.jpg'), ('skin-f', 'skin_young_caucasian_female.jpg')]:
    a = np.asarray(load(src), dtype=np.float32); flat = np.median(a[shown[..., 0] > .9], 0)
    save(Image.fromarray((a * shown * (1 - np.array([.45, .66, .62], np.float32) * mouth) + flat * (1 - shown)).clip(0, 255).astype(np.uint8)), out + '.jpg', 82)

# hair the other games do not have: grey, so each athlete can be given a colour
for out, src, w in [('hairAfro', 'hair_afro01.png', 512), ('hairBun', 'hair_rehmanpolanski_hair_bun_brown.png', 768)]:
    a = np.asarray(load(src, 'RGBA'), np.float32).copy(); al = a[..., 3] / 255; L = a[..., :3] @ np.array([.3, .59, .11], np.float32)
    m = al > .5; lo, hi = np.percentile(L[m], [2, 98]); g = np.clip((L - lo) / max(hi - lo, 1), 0, 1) * .8 + .2
    ga = blur(g * al, 6) / (blur(al, 6) + 1e-3); g = np.where(al > .1, g, ga)
    save(Image.fromarray(np.stack([g * 255] * 3 + [a[..., 3]], -1).clip(0, 255).astype(np.uint8), 'RGBA').resize((w, w), Image.LANCZOS), out + '.webp', 74)

# scalp: how close each bit of skin is to hair you can see, for each haircut, so the hairline fades into the skin
sp = B['parts']['skin']; sk = pp[sp['v0']:sp['v0'] + sp['vn']]; rows = []
for h, d0 in (('hairCrop', SOC), ('hairMessy', SOC), ('hairSwept', SOC), ('hairSlick', SOC), ('hairAfro', OUT), ('hairTail', GOLF), ('hairBun', OUT)):
    al = np.asarray(Image.open(os.path.join(d0, h + '.webp')).convert('RGBA'), np.float32)[..., 3] / 255; W = al.shape[0]; t = arr('t_' + h).reshape(-1, 3); pts = []
    for a, b in ((1 / 3, 1 / 3), (.7, .15), (.15, .7), (.15, .15), (.5, .45), (.05, .5), (.5, .05)):
        w = np.array([1 - a - b, a, b])[None, :, None]; P = (pp[t] * w).sum(1); q = (uvp[t] * w).sum(1); k = al[np.clip((q[:, 1] * W).astype(int), 0, W - 1), np.clip((q[:, 0] * W).astype(int), 0, W - 1)] > .5; pts.append(P[k])
    pts = np.concatenate(pts); d = np.full(len(sk), 9., np.float32); head = np.where(sk[:, 1] > bone['neck03'][1] - .03)[0]
    for i in range(0, len(head), 400): d[head[i:i + 400]] = np.sqrt(((sk[head[i:i + 400], None] - pts[None]) ** 2).sum(-1).min(1))
    rows.append((255 * (1 - ss(.006, .021, d))).astype(np.uint8))
open(os.path.join(OUT, 'scalp.bin'), 'wb').write(np.stack(rows).tobytes()); print('scalp.bin', len(sk) * len(rows), [int((r > 128).sum()) for r in rows])
