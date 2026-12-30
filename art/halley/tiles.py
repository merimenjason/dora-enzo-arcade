# python3 tiles.py <folder from tiles.mjs>     -> public/halley/rivals.webp (fired above, raw below) and Enzo's tile in public/halley/shelf.webp
# Each figure is cut out of its two pictures and set into a square of clay as if pressed there: a rounded rim, glaze that pools along the
# rim and round the figure and breaks thin and pale on every edge, and crackle.
import os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as blur
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
PUB = os.path.join(HERE, '../../public/halley')
SRC = sys.argv[1]
N, OUT = 720, 240
np.seterr(all='ignore')
# the glaze behind each of them: never his own colour, so that he stands out of it
BACK = ['#7d3a2b', '#1e4d49', '#c39a63', '#e3a9b4', '#d08a3c', '#2f5d78', '#e6d3a4', '#3b2a63', '#1c2a4d']
rgb = lambda h: np.array([int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)])
Y, X = np.mgrid[0:N, 0:N] / (N - 1)


def cut(name):
    a, b = (np.asarray(Image.open(f'{SRC}/{name}-{k}.png').convert('RGB').resize((N, N), Image.LANCZOS)).astype(float) / 255 for k in 'ab')
    al = np.clip(1 - (b[..., 2] - a[..., 2]) / max(0.2, (b[:9, :9, 2] - a[:9, :9, 2]).max()), 0, 1)
    al = np.where(al > 0.97, 1, np.where(al < 0.03, 0, al))
    return np.clip(a / np.maximum(al, 0.04)[..., None], 0, 1) * (al > 0)[..., None], al


def noise(seed, *sizes):
    r = np.random.default_rng(seed)
    f = sum(blur(r.standard_normal((N, N)), s, mode='wrap') * s * w for s, w in sizes)
    return f / f.std()


def crackle(seed, n=70):
    r = np.random.default_rng(seed)
    P = r.random((n, 2)) * 1.2 - 0.1
    w = np.stack([X + noise(seed + 1, (26, 1)) * 0.006, Y + noise(seed + 2, (26, 1)) * 0.006], -1)
    d, _ = cKDTree(P).query(w.reshape(-1, 2), k=2)
    return np.exp(-(((d[:, 1] - d[:, 0]) / 0.0045) ** 2)).reshape(N, N)


def tile(name, back, seed, raw=False):
    c, al = cut(name)
    # how far in from the edge of a square with round corners
    q = np.maximum(np.abs(np.stack([X, Y]) - 0.5) - 0.42, 0)
    edge = 0.08 - np.hypot(*q) - 0.004 + noise(seed + 5, (40, 1)) * 0.0012
    inn = np.where(edge < 0.08, edge, 0.08 + 0.42 - np.max(np.abs(np.stack([X, Y]) - 0.5), 0) - 0.08)
    rim = np.clip(inn / 0.02, 0, 1) * np.clip((0.062 - inn) / 0.02, 0, 1)
    rim = rim * rim * (3 - 2 * rim)
    # the figure stops short of the rim, except below, where he stands on it
    keep = np.clip((inn - 0.03) / 0.006, 0, 1)
    al = al * keep
    high = rim * 0.75 + blur(noise(seed, (30, 1), (9, 0.4)), 2) * 0.035
    gy, gx = np.gradient(blur(high, 2.2) * 26)
    n = np.stack([-gx, -gy, np.ones_like(gx)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    lit = n @ (np.array([-0.45, -0.62, 0.64]))
    near = blur(al, 13)
    pool = np.clip(1 - np.abs(inn - 0.075) / 0.03, 0, 1) * 0.35 + near * 0.55
    col = rgb(back)[None, None] * (0.9 + 0.09 * noise(seed + 9, (60, 1), (14, 0.5)))[..., None]
    col = col * (1 - 0.6 * np.clip(pool, 0, 1))[..., None]
    pale = np.clip(rim * 1.2 - 0.25, 0, 1)[..., None] * 0.4
    col = col * (1 - pale) + (rgb(back) * 0.45 + np.array([0.52, 0.46, 0.38])) * pale
    col = col * (1 - 0.34 * crackle(seed + 20) * (1 - near))[..., None]
    col = col * (0.45 + 0.86 * lit)[..., None]
    if not raw:
        shine = np.clip(n @ np.array([-0.36, -0.5, 0.785]), 0, 1) ** 60 * np.clip(rim * 2, 0, 1)
        col = col + shine[..., None] * 0.55
    # his shadow, and the glaze that stands along his outline
    sh = blur(np.roll(al, (12, 9), (0, 1)), 9) * (1 - al)
    line = np.clip(blur(al, 2.5) * 2.2, 0, 1) * (1 - al)
    col = col * (1 - 0.55 * sh)[..., None] * (1 - 0.45 * line)[..., None]
    col = col * (1 - al[..., None]) + c * al[..., None]
    out = np.clip(inn / 0.004, 0, 1)[..., None]
    if raw:
        g = (col * (0.3, 0.59, 0.11)).sum(-1, keepdims=True)
        # not met yet: grey clay, but his shape can be told
        col = (0.2 + 0.34 * g) * np.array([1.02, 1.0, 0.95])
    col = col * out + rgb('#17130f') * (1 - out)
    return Image.fromarray((np.clip(col, 0, 1) * 255).astype('uint8')).resize((OUT, OUT), Image.LANCZOS)


sheet = Image.new('RGB', (OUT * 9, OUT * 2))
for i in range(9):
    sheet.paste(tile(f'{i + 1}-1', BACK[i], i * 31 + 7), (i * OUT, 0))
    sheet.paste(tile(f'{i + 1}-0', BACK[i], i * 31 + 7, True), (i * OUT, OUT))
sheet.save(f'{PUB}/rivals.webp', quality=88, method=6)
shelf = Image.open(f'{PUB}/shelf.webp').convert('RGB')
shelf.paste(tile('enzo-1', '#8fb0b8', 400), (5 * OUT, 0))
shelf.save(f'{PUB}/shelf.webp', quality=90, method=6)
