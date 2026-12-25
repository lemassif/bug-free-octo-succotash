"""Pictures for the people in the Snow Globe (globe/).

usage: python3 tools/build-globe-textures.py <ara3d-data/assets/textures>

All from MakeHuman's CC0 assets. The skins are cut down to the head (u from .64 to 1), because the
rest of everyone is under a coat. Hair and brows are grey, so each person can be given a colour."""
import sys, os
import numpy as np
from PIL import Image, ImageFilter
SRC, OUT = sys.argv[1], os.path.join(os.path.dirname(__file__), '../globe')
def load(n, mode='RGB'): return Image.open(os.path.join(SRC, n)).convert(mode)
for out, src in [('skin-woman', 'skin_young_caucasian_female.jpg'), ('skin-man', 'skin_young_caucasian_male.jpg'), ('skin-old', 'skin_old_caucasian_male.jpg'), ('skin-asian', 'skin_young_asian_female.jpg'), ('skin-african', 'skin_young_african_female.jpg')]:
    m = load(src); w, h = m.size; m.crop((round(w * .64), 0, w, h)).resize((560, 1536), Image.LANCZOS).save(os.path.join(OUT, out + '.jpg'), quality=86, optimize=True)
def grey(src, size, out, floor):
    a = np.asarray(load(src, 'RGBA')).astype(float) / 255; l = a[..., :3] @ [.3, .59, .11]; c = a[..., 3] > .5
    lo, hi = np.percentile(l[c], [2, 98]); l = np.clip((l - lo) / (hi - lo + 1e-6), 0, 1) * (1 - floor) + floor
    Image.fromarray((np.dstack([l, l, l, a[..., 3]]) * 255).astype('uint8'), 'RGBA').resize((size, size), Image.LANCZOS).save(os.path.join(OUT, out), quality=86, method=6)
for n, s in [('short02', 512), ('long01', 768), ('braid01', 768), ('bob01', 768)]: grey(f'hair_{n}.png', s, f'hair-{n}.webp', .3)
for n in ('eyebrow001', 'eyebrow003'): grey(f'eyebrows_{n}.png', 256, f'{n}.webp', .4)
for c in ('brown', 'blue', 'green', 'darkbrown'): load(f'eyes_{c}.png', 'RGBA').resize((256, 256), Image.LANCZOS).save(os.path.join(OUT, f'eye-{c}.webp'), quality=88)
