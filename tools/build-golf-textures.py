"""Builds the pictures the golfers in Mulligan Cup wear into golf/.

usage: python3 tools/build-golf-textures.py <ara3d-data/assets>      (needs Pillow and numpy)

Everything comes from MakeHuman's CC0 assets. Run tools/build-golf-body.js first. The men's skin, short
hair, brows, eyes and beard come from soccer/ (tools/build-soccer-textures.py)."""
import sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
SRC = os.path.join(sys.argv[1], 'textures'); OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'golf'); os.makedirs(OUT, exist_ok=True)
load = lambda n, m='RGB': Image.open(os.path.join(SRC, n)).convert(m)
def save(im, n, q=84): im.save(os.path.join(OUT, n), quality=q, **({'method': 6} if n.endswith('webp') else {'optimize': True})); print(n, im.size, os.path.getsize(os.path.join(OUT, n)))
def blur(a, r):
    fy = np.fft.fftfreq(a.shape[0])[:, None]; fx = np.fft.rfftfreq(a.shape[1])[None]
    return np.fft.irfft2(np.fft.rfft2(a.astype(np.float32)) * np.exp(-2 * (np.pi * r) ** 2 * (fx ** 2 + fy ** 2)), a.shape).astype(np.float32)
ss = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((v - a) / (b - a), 0, 1))

# shirt, trousers and belt share one layout. Mask: R = light and shade of the cloth without its dye, G = belt leather, B = metal
c = np.asarray(load('outfit_male_casualsuit01.jpg'), np.float32); L = c @ np.array([.3, .59, .11], np.float32); H, W = L.shape; yy, xx = np.mgrid[0:H, 0:W]; u, v = xx / W, yy / H
bg = np.abs(c - np.array([61, 74, 100], np.float32)).max(-1) < 9                                     # the flat colour between the pieces
low = blur(np.where(bg, 0, L), 26) / np.maximum(blur((~bg).astype(np.float32), 26), .05)
shade = np.clip(L / np.maximum(low, 8), .45, 1.5); shade = 1 + (shade - 1) * np.where((u > .36) & (u < .72), .32, .9)     # denim streaks held back so it reads as chino cloth
shade = np.where(bg, 1, shade)
def poly(points, ox, oy):                                                                               # traced over the photo at twice its size
    im = Image.new('L', (W, H), 0); ImageDraw.Draw(im).polygon([(ox + x / 2, oy + y / 2) for x, y in points], fill=255); return np.asarray(im.filter(ImageFilter.GaussianBlur(.9)), np.float32) / 255
F, B = (980, 0), (980, 980)
belt = np.maximum(poly([(108, 76), (210, 95), (238, 126), (390, 162), (490, 180), (700, 204), (925, 246), (912, 298), (865, 284), (700, 242), (490, 216), (390, 216), (235, 186), (190, 166), (130, 136), (92, 116)], *F),
                  poly([(214, 118), (300, 165), (480, 275), (555, 325), (620, 352), (780, 442), (920, 505), (905, 575), (770, 506), (700, 462), (610, 412), (530, 375), (470, 335), (290, 215), (192, 160)], *B))
loops = [poly(q, *o) for o, q in ((F, [(214, 80), (247, 92), (212, 212), (180, 206)]), (F, [(468, 148), (502, 150), (532, 266), (500, 271)]), (F, [(885, 228), (918, 236), (882, 338), (848, 330)]), (B, [(222, 78), (254, 92), (216, 194), (190, 184)]), (B, [(556, 312), (592, 322), (492, 402), (462, 386)]), (B, [(806, 452), (838, 464), (800, 560), (768, 550)]))]
for l in loops: belt = belt * (1 - l)
warm = blur(c[..., 0] - c[..., 2], .8); metal = ss(14, 40, warm) * poly([(105, 74), (216, 92), (206, 170), (104, 142)], *F)
shade = np.where(belt > .5, np.clip(.62 + L / 95, .5, 1.5), shade)
R = np.clip(shade / 1.5, 0, 1); save(Image.fromarray((np.stack([R, belt * (1 - metal), metal], -1) * 255).round().astype(np.uint8)).resize((1536, 1536), Image.LANCZOS), 'wear-m.webp', 88)
n = np.asarray(load('outfit_male_casualsuit01_normal.jpg'), np.float32) / 127.5 - 1; n[..., :2] *= 1.25; n /= np.linalg.norm(n, axis=-1, keepdims=True)
save(Image.fromarray(((n * .5 + .5) * 255).round().astype(np.uint8)).resize((1536, 1536), Image.LANCZOS), 'wear-n.webp', 88)

# shoes: R = light and shade, G = the upper (the rest is sole and welt), B = laces and the dark inside
c = np.asarray(load('outfit_shoes01.jpg'), np.float32); L = c @ np.array([.3, .59, .11], np.float32); H, W = L.shape; yy, xx = np.mgrid[0:H, 0:W]; ok = (L > 12).astype(np.float32)
low = blur(L * ok, 24) / np.maximum(blur(ok, 24), .05); shade = np.where(ok > .5, np.clip(L / np.maximum(low, 10), .35, 1.45), 1)
inside = ((xx / W - .655) / .125) ** 2 + ((yy / H - .643) / .105) ** 2 < 1
im = Image.new('L', (W, H), 0); ImageDraw.Draw(im).polygon([((x - 1050) / 900 * W, (y - 560) / 900 * H) for x, y in [(1104, 1130), (1120, 1010), (1160, 958), (1240, 908), (1340, 876), (1440, 872), (1570, 900), (1640, 910), (1780, 958), (1896, 1000), (1990, 1000), (1990, 1265), (1885, 1266), (1700, 1331), (1590, 1350), (1420, 1358), (1290, 1331), (1190, 1271), (1130, 1200)]], fill=255)
upper = np.asarray(im, np.float32) / 255 * (1 - inside); lace = ss(70, 45, blur(L, 1)) * (np.hypot(xx / W - .455, yy / H - .625) < .075)
save(Image.fromarray((np.stack([shade / 1.45, blur(upper.astype(np.float32), 2), np.maximum(lace, blur(inside.astype(np.float32), 2))], -1).clip(0, 1) * 255).round().astype(np.uint8)), 'shoe-m.webp', 86)
save(load('outfit_shoes01_normal.jpg'), 'shoe-n.webp', 84)

# Zippy's face, hair, brows and lashes
save(load('skin_young_asian_female.jpg'), 'skin-e.jpg', 84)
rng = np.random.default_rng(5)
for out, src, w in (('hairTail', 'hair_ponytail01.png', 1024), ('brows2', 'eyebrows_eyebrow003.png', 256), ('lashes2', 'eyelashes_eyelashes02.png', 256)):
    a = np.asarray(load(src, 'RGBA'), np.float32).copy(); al = a[..., 3] / 255; L = a[..., :3] @ np.array([.3, .59, .11], np.float32); m = al > .5; lo, hi = np.percentile(L[m], [2, 98]); g = np.clip((L - lo) / max(hi - lo, 1), 0, 1) * .8 + .2
    ga = blur(g * al, 6) / (blur(al, 6) + 1e-3); g = np.where(al > .1, g, ga)
    save(Image.fromarray(np.stack([g * 255] * 3 + [a[..., 3]], -1).clip(0, 255).astype(np.uint8), 'RGBA').resize((w, w), Image.LANCZOS), out + '.webp', 76)
