# Skyline Guardians, Marina Bay Lights: turns the Codex paintings from art/skyline_night_paint.sh into webp files.
#   python3 art/skyline_night_tex.py <src>
# Writes into public/art/skyline/night/:
#   sky-night.webp       the night sky, cropped to the band the sky cylinder shows (as sky-dusk.webp: 2048 x 683)
#   <facade>.webp        each facade tile at night (the scene swaps it in for the day tile's map)
#   <facade>-lit.webp    the same tile's lit windows only, the rest black: the emissive map, so the windows glow
#   burst-0..7.webp      the eight fireworks (atlas rows 1 and 2), black keyed to alpha
#   fw-<name>.webp       the rest of the atlas: shell, flash, lamp, reflect, spark, hoop, smoke, stars
#   barge.webp           the launch barge's deck tile
# and into public/art/skyline/suit/:
#   icon-lights.webp     the Workshop icon for the Marina lights paint job (painted on green, keyed)
#   paint-lights-<who>.webp, <skin>-lights.webp: the paint job. As art/skyline_suit_paintjobs.py picks out the suit's
#   hawker teal, but instead of turning its hue it lays the painted light-trail pattern over it, shaded by the teal's own
#   light and dark, so the folds and panel lines stay.
import os, sys
from PIL import Image
import numpy as np
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); ART = os.path.join(ROOT, 'public', 'art', 'skyline')
OUT = os.path.join(ART, 'night'); SUIT = os.path.join(ART, 'suit'); src = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
FACADES = ['glass-a', 'glass-b', 'glass-c', 'glass-d', 'hdb', 'shophouse-a', 'shophouse-b', 'shophouse-c', 'shophouse-d', 'mbs-facade', 'colonial', 'pinnacle', 'peoples-park', 'warehouse', 'mbs-glass']
ATLAS = ['burst-0', 'burst-1', 'burst-2', 'burst-3', 'burst-4', 'burst-5', 'burst-6', 'burst-7', 'fw-shell', 'fw-flash', 'fw-lamp', 'fw-reflect', 'fw-spark', 'fw-hoop', 'fw-smoke', 'fw-stars']

def save(d, name, im, q=84):
    p = os.path.join(d, name + '.webp'); im.save(p, 'WEBP', quality=q, method=6); print(name, im.size, os.path.getsize(p))

def glow(im):  # black to alpha: alpha is the brightest channel, the colour is divided back out of it
    a = np.asarray(im.convert('RGB')).astype(np.float32) / 255; al = a.max(axis=2)
    al = np.clip((al - 0.06) / 0.94, 0, 1); col = np.where(al[..., None] > 0.01, a / np.maximum(al[..., None], 1e-3), 0)
    return Image.fromarray((np.dstack([col.clip(0, 1), al]) * 255).astype(np.uint8))

def key(im):  # green to alpha with the spill taken out of the edges (as art/skyline_free_tex.py)
    a = np.asarray(im.convert('RGB')).astype(np.float32); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    spill = g - np.maximum(r, b); alpha = np.clip(1 - (spill - 30) / 90, 0, 1)
    a[..., 1] = np.minimum(g, np.maximum(r, b) + 8)
    return Image.fromarray(np.dstack([a, alpha * 255]).clip(0, 255).astype(np.uint8))

def trim(im, pad=4):
    x0, y0, x1, y1 = im.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()
    return im.crop((max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad)))

# the sky: the painting's horizon sits at about 79% of its height; keep from there up as far as a 3:1 band reaches (the
# moon above it is left out: the cylinder repeats the band eight times round, and eight moons would be wrong)
sky = Image.open(os.path.join(src, 'sky-night.png')).convert('RGB'); W, H = sky.size; hz = int(H * 0.80); top = hz - W // 3 + int(H * 0.02)
save(OUT, 'sky-night', sky.crop((0, top, W, hz + int(H * 0.02))).resize((2048, 683), Image.LANCZOS), 86)

# the facades: the night tile, and its lit windows. A pixel is a lit window when it is bright and warm (or bright and
# cool, for the office glass), so the dark walls and the frames stay unlit
for f in FACADES:
    im = Image.open(os.path.join(src, f'night-{f}.png')).convert('RGB'); size = 1024 if f == 'mbs-glass' else 512
    im = im.resize((size, size), Image.LANCZOS); save(OUT, f, im, 82)
    a = np.asarray(im).astype(np.float32) / 255; lum = a @ np.array([0.3, 0.55, 0.15], np.float32)
    m = np.clip((lum - 0.36) / 0.22, 0, 1) ** 1.4
    save(OUT, f + '-lit', Image.fromarray((a * m[..., None] * 255).clip(0, 255).astype(np.uint8)), 80)

# the fireworks atlas: 4 x 4 cells on black
at = Image.open(os.path.join(src, 'fireworks.png')).convert('RGB'); cw, ch = at.width // 4, at.height // 4
for k, n in enumerate(ATLAS):
    c = glow(at.crop(((k % 4) * cw, (k // 4) * ch, (k % 4 + 1) * cw, (k // 4 + 1) * ch)))
    c.thumbnail((256, 256), Image.LANCZOS); save(OUT, n, c, 86)
save(OUT, 'barge', Image.open(os.path.join(src, 'barge.png')).convert('RGB').resize((512, 512), Image.LANCZOS), 82)

# the Workshop icon, as big as the other paint icons
ic = trim(key(Image.open(os.path.join(src, 'icon-lights.png')))); ic.thumbnail((192, 192), Image.LANCZOS); save(SUIT, 'icon-lights', ic, 88)

# the paint job
import io, json, struct  # noqa: E402
def glb_image(path):  # the first embedded image of a glb (as art/skyline_suit_paintjobs.py, which runs its jobs on import)
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; js = json.loads(b[20:20 + n]); off = 20 + n
    binlen = struct.unpack('<I', b[off:off + 4])[0]; bin_ = b[off + 8:off + 8 + binlen]
    bv = js['bufferViews'][js['images'][0]['bufferView']]; s = bv.get('byteOffset', 0)
    return Image.open(io.BytesIO(bin_[s:s + bv['byteLength']])).convert('RGB')
pat = Image.open(os.path.join(src, 'lights-pattern.png')).convert('RGB')

def lights(im, tiles):
    a = np.asarray(im).astype(np.float32) / 255; mx = a.max(2); mn = a.min(2); d = mx - mn + 1e-6
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6; s = np.where(mx > 0, d / (mx + 1e-6), 0)
    w = np.clip(1 - np.abs(h - 0.49) / 0.09, 0, 1) * np.clip((s - 0.18) / 0.15, 0, 1) * np.clip((mx - 0.12) / 0.1, 0, 1)
    tw = max(8, im.width // tiles); p = np.asarray(pat.resize((tw, tw), Image.LANCZOS)).astype(np.float32) / 255
    p = np.tile(p, (im.height // tw + 1, im.width // tw + 1, 1))[: im.height, : im.width]
    ref = np.median(mx[w > 0.5]) if (w > 0.5).any() else 0.6; shade = np.clip(mx / max(ref, 1e-3), 0.45, 1.35)[..., None]
    out = a * (1 - w[..., None]) + np.clip(p * shade, 0, 1) * w[..., None]
    return Image.fromarray((out * 255).clip(0, 255).astype(np.uint8))

for who in ('dora', 'enzo'):
    base = glb_image(os.path.join(ART, f'{who}-v2.glb')).resize((1024, 1024), Image.LANCZOS); save(SUIT, f'paint-lights-{who}', lights(base, 4), 82)
for skin, d in [('suit-panel', SUIT), ('suit-fin', SUIT), ('suit-dish', SUIT), ('suit-cell', SUIT), ('panel-dora', ART), ('panel-enzo', ART)]:
    save(SUIT, f'{skin}-lights', lights(Image.open(os.path.join(d, skin + '.webp')).convert('RGB'), 2), 82)
