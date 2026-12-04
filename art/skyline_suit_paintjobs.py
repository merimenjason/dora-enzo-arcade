# Skyline Guardians, suit upgrades: the paint jobs. Each one recolours the hawker-teal of the suit, and only the teal: the
# fur, the face, the hero's trim (Dora orange, Enzo lime), the white panels and the metal stay as painted.
#   python3 art/skyline_suit_paintjobs.py
# It reads the baked suit painting out of dora-v2.glb and enzo-v2.glb and the Codex-painted part skins, swings every
# teal pixel's hue to the paint job's colour (keeping its shading), and writes into public/art/skyline/suit/:
#   paint-<job>-<who>.webp   the hero's whole texture at 1024 (the scene swaps it in for the painted material's map)
#   <skin>-<job>.webp        suit-panel, suit-fin, suit-dish, suit-cell and the pack skins panel-dora / panel-enzo
import os, io, json, struct, colorsys
from PIL import Image
import numpy as np
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); ART = os.path.join(ROOT, 'public', 'art', 'skyline'); OUT = os.path.join(ART, 'suit')
JOBS = {'chilli': 0.015, 'peranakan': 0.93, 'safari': 0.68}  # target hue (0..1): chilli-crab red, Peranakan rose pink, Night Safari indigo
SAT = {'chilli': 1.0, 'peranakan': 0.85, 'safari': 0.9}; VAL = {'chilli': 1.15, 'peranakan': 1.05, 'safari': 0.8}

def glb_image(path):  # the first embedded image of a glb
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; js = json.loads(b[20:20 + n]); off = 20 + n
    binlen = struct.unpack('<I', b[off:off + 4])[0]; bin_ = b[off + 8:off + 8 + binlen]
    bv = js['bufferViews'][js['images'][0]['bufferView']]; s = bv.get('byteOffset', 0)
    return Image.open(io.BytesIO(bin_[s:s + bv['byteLength']])).convert('RGB')

def recolour(im, job):
    a = np.asarray(im).astype(np.float32) / 255; mx = a.max(2); mn = a.min(2); d = mx - mn + 1e-6
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6; s = np.where(mx > 0, d / (mx + 1e-6), 0)
    # teal is hue 0.42..0.56 with real saturation; a soft edge so painted edges don't band
    w = np.clip(1 - np.abs(h - 0.49) / 0.09, 0, 1) * np.clip((s - 0.18) / 0.15, 0, 1) * np.clip((mx - 0.12) / 0.1, 0, 1)
    nh = np.full_like(h, JOBS[job]); ns = np.clip(s * SAT[job], 0, 1); nv = np.clip(mx * VAL[job], 0, 1)
    i = np.floor(nh * 6) % 6; f = nh * 6 - np.floor(nh * 6); p = nv * (1 - ns); q = nv * (1 - f * ns); t = nv * (1 - (1 - f) * ns)
    sel = [i == k for k in range(6)]
    nr = np.select(sel, [nv, q, p, p, t, nv]); ng = np.select(sel, [t, nv, nv, q, p, p]); nb = np.select(sel, [p, p, t, nv, nv, q])
    out = a * (1 - w[..., None]) + np.dstack([nr, ng, nb]) * w[..., None]
    return Image.fromarray((out * 255).clip(0, 255).astype(np.uint8))

def save(im, name, q=82): p = os.path.join(OUT, name + '.webp'); im.save(p, 'WEBP', quality=q, method=6); print(name, im.size, os.path.getsize(p))
for who in ('dora', 'enzo'):
    base = glb_image(os.path.join(ART, f'{who}-v2.glb')).resize((1024, 1024), Image.LANCZOS)
    for job in JOBS: save(recolour(base, job), f'paint-{job}-{who}')
for skin, src in [('suit-panel', OUT), ('suit-fin', OUT), ('suit-dish', OUT), ('suit-cell', OUT), ('panel-dora', ART), ('panel-enzo', ART)]:
    im = Image.open(os.path.join(src, skin + '.webp')).convert('RGB')
    for job in JOBS: save(recolour(im, job), f'{skin}-{job}')
