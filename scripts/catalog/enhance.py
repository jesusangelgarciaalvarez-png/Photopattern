# Color restoration for old artworks: neutralize yellowed varnish/paper,
# stretch levels, add contrast and vibrance. Writes <name>.jpg/-thumb.jpg.
import os, sys
import numpy as np
from PIL import Image, ImageEnhance
SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
def enhance(im):
    a = np.asarray(im).astype(np.float32)
    # per-channel levels with 0.6% clipping (removes yellow/brown cast)
    out = np.empty_like(a)
    for c in range(3):
        lo, hi = np.percentile(a[..., c], [0.6, 99.4])
        out[..., c] = (a[..., c] - lo) / max(1, hi - lo) * 255
    out = np.clip(out, 0, 255)
    # blend 75% corrected + 25% original to stay faithful
    out = out * 0.75 + a * 0.25
    im2 = Image.fromarray(out.astype(np.uint8))
    # gentle S-curve
    x = np.arange(256) / 255.0
    curve = (x - 0.5) * 1.12 + 0.5 + 0.06 * np.sin(2 * np.pi * x) * 0
    lut = np.clip(curve * 255, 0, 255).astype(np.uint8)
    im2 = im2.point(list(lut) * 3)
    # vibrance: boost saturation more for dull images
    hsv = np.asarray(im2.convert('HSV')).astype(np.float32)
    s = hsv[..., 1] / 255.0
    boost = 1.0 + 0.32 * (1 - s)          # less-saturated pixels get more
    hsv[..., 1] = np.clip(s * boost * 255, 0, 255)
    im3 = Image.fromarray(hsv.astype(np.uint8), 'HSV').convert('RGB')
    return ImageEnhance.Sharpness(im3).enhance(1.15)
for f in sorted(os.listdir(SRC)):
    if not f.endswith('.jpg') or f.endswith('-thumb.jpg'): continue
    im = enhance(Image.open(os.path.join(SRC, f)).convert('RGB'))
    im.save(os.path.join(OUT, f), quality=88, optimize=True, progressive=True)
    th = im.copy(); th.thumbnail((420, 420), Image.LANCZOS)
    th.save(os.path.join(OUT, f[:-4] + '-thumb.jpg'), quality=82, optimize=True)
print('ok')
