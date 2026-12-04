# Skyline Guardians, Free Flight: cuts the Codex sheets painted by art/skyline_free_art.sh into keyed webp sprites.
#   python3 art/skyline_free_tex.py <src>
# Each sheet is a grid of square cells on flat green: every cell is keyed (green to alpha, with the green spill taken out
# of the edges), trimmed to its subject and saved to public/art/skyline/. Sprites go to 384 px, HUD icons to 192 px.
import os, sys
from PIL import Image
import numpy as np
src = sys.argv[1]; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'art', 'skyline')
SHEETS = {
    'cat': (2, 2, ['cat-stuck-a', 'cat-stuck-b', 'cat-held', 'cat-safe']),
    'kite': (2, 2, ['kite-stuck-a', 'kite-stuck-b', 'kite-held', 'parcel']),
    'tourist': (2, 2, ['tourist-fall-a', 'tourist-fall-b', 'tourist-held', 'tourist-wave']),
    'icons': (3, 2, ['hud-star', 'token', 'hud-watch', 'hud-roof', 'hud-log', 'hud-alert']),
}
HUD = {'hud-star', 'hud-watch', 'hud-roof', 'hud-log', 'hud-alert'}

def key(im):
    a = np.asarray(im.convert('RGB')).astype(np.float32); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    # how green a pixel is beyond its other channels: pure key is fully clear, a soft ramp keeps edges smooth
    spill = g - np.maximum(r, b); alpha = np.clip(1 - (spill - 30) / 90, 0, 1)
    # take the green cast out of what is kept: green never above the brighter of red and blue
    a[..., 1] = np.minimum(g, np.maximum(r, b) + 8)
    rgba = np.dstack([a, alpha * 255]).clip(0, 255).astype(np.uint8)
    return Image.fromarray(rgba)

for sheet, (cols, rows, names) in SHEETS.items():
    im = Image.open(os.path.join(src, sheet + '.png')); W, H = im.size; cw, ch = W / cols, H / rows
    for i, n in enumerate(names):
        c, r = i % cols, i // cols
        cell = key(im.crop((round(c * cw), round(r * ch), round((c + 1) * cw), round((r + 1) * ch))))
        box = cell.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox(); cell = cell.crop(box)
        cell.thumbnail((192, 192) if n in HUD else (384, 384), Image.LANCZOS)
        cell.save(os.path.join(out, n + '.webp'), 'WEBP', quality=88, method=6); print(n, cell.size)
    if sheet == 'icons':  # the token is also the HUD's token icon
        t = Image.open(os.path.join(out, 'token.webp')); t.thumbnail((192, 192), Image.LANCZOS); t.save(os.path.join(out, 'hud-token.webp'), 'WEBP', quality=88, method=6)
