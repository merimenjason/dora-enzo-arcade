# Skyline Guardians, suit upgrades: turns the Codex paintings from art/skyline_suit_paint.sh into webp files in
# public/art/skyline/suit/.
#   python3 art/skyline_suit_tex.py <src>
# - Part skins (the materials named suit-* in the suit glbs): square tiles at 512, the rice-cooker and battery wraps at
#   1024 x 512 (they wrap once round a cylinder).
# - Effects were painted on black for additive blending: alpha comes from the brightness and the colour is un-premultiplied,
#   so the glow keeps its soft edge (green keying would eat Enzo's lime and every soft glow).
# - The mini-rocket and the upgrade icons were painted on flat green and are keyed like the Free Flight sprites.
# - The Workshop backdrop stays wide (1536 x 1024).
import os, sys
from PIL import Image
import numpy as np
src = sys.argv[1]; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'art', 'skyline', 'suit'); os.makedirs(out, exist_ok=True)
TILES = {'suit-panel': (512, 512), 'suit-metal': (512, 512), 'suit-fin': (512, 512), 'suit-dish': (512, 512), 'suit-pot': (1024, 512), 'suit-cell': (1024, 512)}
FX = {'fx-shield': 512, 'fx-burner': 512, 'fx-tractor': 1024, 'fx-rocket': 1024, 'fx-dash': 1024}
ICONS = ['thrusters', 'armour', 'cells', 'shield', 'tractor', 'pods', 'dash', 'paint', 'workshop']

def save(name, im, q=84):
    p = os.path.join(out, name + '.webp'); im.save(p, 'WEBP', quality=q, method=6); print(name, im.size, os.path.getsize(p))

def key(im):  # green to alpha with the spill taken out of the edges (as art/skyline_free_tex.py)
    a = np.asarray(im.convert('RGB')).astype(np.float32); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    spill = g - np.maximum(r, b); alpha = np.clip(1 - (spill - 30) / 90, 0, 1)
    a[..., 1] = np.minimum(g, np.maximum(r, b) + 8)
    return Image.fromarray(np.dstack([a, alpha * 255]).clip(0, 255).astype(np.uint8))

def glow(im):  # black to alpha: alpha is the brightest channel, the colour is divided back out of it
    a = np.asarray(im.convert('RGB')).astype(np.float32) / 255; al = a.max(axis=2)
    al = np.clip((al - 0.04) / 0.96, 0, 1); col = np.where(al[..., None] > 0.01, a / np.maximum(al[..., None], 1e-3), 0)
    return Image.fromarray((np.dstack([col.clip(0, 1), al]) * 255).astype(np.uint8))

def trim(im, pad=4):
    box = im.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox(); x0, y0, x1, y1 = box
    return im.crop((max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad)))

for n, size in TILES.items(): save(n, Image.open(os.path.join(src, n + '.png')).convert('RGB').resize(size, Image.LANCZOS), 82)
for n, w in FX.items():
    im = glow(Image.open(os.path.join(src, n + '.png'))); im = trim(im) if w > 512 else im; im.thumbnail((w, w), Image.LANCZOS); save(n, im, 88)
im = trim(key(Image.open(os.path.join(src, 'rocket.png')))); im.thumbnail((384, 384), Image.LANCZOS); save('rocket', im, 88)
im = Image.open(os.path.join(src, 'icons.png')); W, H = im.size
for i, n in enumerate(ICONS):
    c, r = i % 3, i // 3; cell = trim(key(im.crop((round(c * W / 3), round(r * H / 3), round((c + 1) * W / 3), round((r + 1) * H / 3)))))
    cell.thumbnail((192, 192), Image.LANCZOS); save('icon-' + n, cell, 88)
im = Image.open(os.path.join(src, 'workshop.png')).convert('RGB'); im.thumbnail((1536, 1536), Image.LANCZOS); save('workshop', im, 80)
