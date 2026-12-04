# Skyline Guardians, the polish round: turns the Codex paintings from art/skyline_polish_paint.sh into webp files in
# public/art/skyline/.
#   python3 art/skyline_polish_tex.py <src>
# All four were painted on black: alpha comes from the brightness and the colour is un-premultiplied, so the soft edges
# survive (as art/skyline_suit_tex.py does for the suit's effects). The speed lines keep their wide frame (1024 x 683),
# since they are stretched over the whole screen.
import os, sys
from PIL import Image
import numpy as np
src = sys.argv[1]; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'art', 'skyline')
FX = {'fx-dust': 512, 'fx-landring': 512, 'fx-shock': 512, 'fx-speedlines': 1024}

def glow(im):  # black to alpha: alpha is the brightest channel, the colour is divided back out of it
    a = np.asarray(im.convert('RGB')).astype(np.float32) / 255; al = a.max(axis=2)
    al = np.clip((al - 0.04) / 0.96, 0, 1); col = np.where(al[..., None] > 0.01, a / np.maximum(al[..., None], 1e-3), 0)
    return Image.fromarray((np.dstack([col.clip(0, 1), al]) * 255).astype(np.uint8))

for n, w in FX.items():
    im = glow(Image.open(os.path.join(src, n + '.png'))); im.thumbnail((w, w), Image.LANCZOS)
    p = os.path.join(out, n + '.webp'); im.save(p, 'WEBP', quality=88, method=6); print(n, im.size, os.path.getsize(p))
