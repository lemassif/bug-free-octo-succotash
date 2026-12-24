"""Builds the pictures the rider in Powder Cup wears into winter/.

usage: python3 tools/build-snow-textures.py <ara3d-data/assets>      (needs Pillow and numpy)

Everything comes from MakeHuman's CC0 assets. Folds in the jacket and pants are the folds of a real sweater and
trousers with the stitching softened away; the freckles are painted here."""
import sys, os
import numpy as np
from PIL import Image, ImageFilter
SRC = os.path.join(sys.argv[1], 'textures'); OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'winter'); os.makedirs(OUT, exist_ok=True)
load = lambda n, m='RGB': Image.open(os.path.join(SRC, n)).convert(m)
def save(im, n, q=86): im.save(os.path.join(OUT, n), quality=q, **({'method': 6} if n.endswith('webp') else {'optimize': True})); print(n, im.size, os.path.getsize(os.path.join(OUT, n)))
def blur(a, r):
    fy = np.fft.fftfreq(a.shape[0])[:, None]; fx = np.fft.rfftfreq(a.shape[1])[None]
    return np.fft.irfft2(np.fft.rfft2(a.astype(np.float32)) * np.exp(-2 * (np.pi * r) ** 2 * (fx ** 2 + fy ** 2)), a.shape).astype(np.float32)

# folds: keep the big shapes, drop denim stitches and pockets
n = np.asarray(load('outfit_male_casualsuit01_normal.jpg'), np.float32) / 127.5 - 1; H, W = n.shape[:2]; yy, xx = np.mgrid[0:H, 0:W]; u, v = xx / W, yy / H
legs = ((u > .355) & (u < .725)).astype(np.float32); legs = blur(legs, 6); out = np.zeros_like(n)
for k in range(2): out[..., k] = (blur(n[..., k], 7) * 1.9) * legs + (blur(n[..., k], 2.2) * 1.25) * (1 - legs)
out[..., 2] = np.sqrt(np.clip(1 - out[..., 0] ** 2 - out[..., 1] ** 2, .1, 1)); out /= np.linalg.norm(out, axis=-1, keepdims=True)
save(Image.fromarray(((out * .5 + .5) * 255).round().astype(np.uint8)).resize((1024, 1024), Image.LANCZOS), 'folds.webp', 90)

# skin: fair and freckled
im = load('skin_young_caucasian_female_bare.jpg').resize((2048, 2048), Image.LANCZOS); a = np.asarray(im, np.float32) / 255; rng = np.random.default_rng(7); fr = np.zeros((2048, 2048), np.float32)
print('skin', im.size)
for s, count, amp in ((1.6, 5200, 1.), (2.5, 2300, 1.), (3.6, 700, .8)):
    m = np.zeros((2048, 2048), np.float32); m[rng.integers(0, 2048, count * 4), rng.integers(0, 2048, count * 4)] = rng.uniform(.3, 1, count * 4); m = blur(m, s); fr = np.maximum(fr, np.clip(m / m.max() * 2.2, 0, 1) * amp)
a = a * (1 - fr[..., None] * np.array([.2, .34, .42], np.float32)); a = np.clip(a * np.array([1.06, 1.0, .985], np.float32), 0, 1)
save(Image.fromarray((a * 255).round().astype(np.uint8)).resize((1024, 1024), Image.LANCZOS), 'skin.jpg', 86)
