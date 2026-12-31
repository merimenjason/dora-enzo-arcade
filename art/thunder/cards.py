"""Lend Me Your Thunder: the two materials of the cards, wet slate and grey driftwood, as small tiles without a seam.
python3 art/thunder/cards.py"""
from pathlib import Path
import numpy as np
from PIL import Image
OUT = Path(__file__).resolve().parents[2] / 'public/art/thunder'
R = np.random.default_rng(7)
def noise(w, h, ax, ay, p=1.0):
    """noise from a spectrum, so it closes at the edges; ax and ay stretch it"""
    fx, fy = np.meshgrid(np.fft.fftfreq(w) * w * ax, np.fft.fftfreq(h) * h * ay)
    f = np.hypot(fx, fy); f[0, 0] = 1
    q = np.fft.ifft2(np.fft.fft2(R.standard_normal((h, w))) / f ** p).real
    return (q - q.mean()) / q.std()
def save(name, rgb):
    Image.fromarray(np.clip(rgb, 0, 255).astype('uint8')).save(OUT / f'{name}.webp', quality=82, method=6)
# slate: thin layers that break off in steps, and a wet sheen on their edges
w, h = 512, 320
a = noise(w, h, 1, 2.4, 1.35) + noise(w, h, 1, 1.6, 0.9) * 0.12
step = np.floor(a * 3.2) / 3.2
edge = np.clip(np.roll(step, 1, 0) - step, 0, 0.4) * 2.5
dark = np.clip(step - np.roll(step, 1, 0), 0, 0.4) * 2.5
v = 27 + step * 2.4 + noise(w, h, 2.5, 1, 0.6) * 1.5 + edge * 17 - dark * 9
save('slate', np.stack([v * 0.88, v * 1.04, v * 1.28], -1))
# driftwood: long grain, a few dark cracks, bleached by salt
w, h = 512, 192
g = noise(w, h, 9, 1, 1.25)
c = noise(w, h, 14, 1, 1.0)
v = 178 + g * 11 + noise(w, h, 1, 1, 0.3) * 3 - np.clip(c - 1.7, 0, 1) * 70
save('wood', np.stack([v * 1.02, v * 0.965, v * 0.885], -1))
