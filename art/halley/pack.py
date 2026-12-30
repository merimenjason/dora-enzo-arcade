# python3 pack.py <folder with rig/> <name...>     (python3 pack.py . dora): rig/<name>.glb -> public/art/halley/<name>.bin and <name>.webp
# Adds small bones to the skin (brows, a jaw, the corners of the mouth), finds the eyeballs and puts their outline into the picture's alpha, and writes the
# mesh in as few bytes as it will go (pack.mjs does the squeezing). Space: x to his own left, y up, z to the front, 1.8 across.
import io, json, os, struct, subprocess, sys
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '../../public/art/halley')
# small bones: name -> parent, where, and how far it holds the skin (x, y, z), and how much of it
FACE = {
    'dora': {
        'browL': ('head', (0.17, 0.585, 0.17), (0.11, 0.05, 0.09), 1),
        'browR': ('head', (-0.17, 0.58, 0.17), (0.11, 0.05, 0.09), 1),
        'jaw': ('head', (0.012, 0.262, 0.29), (0.13, 0.06, 0.1), 1),
        'lipL': ('head', (0.115, 0.335, 0.26), (0.06, 0.055, 0.12), 0.95),
        'lipR': ('head', (-0.091, 0.335, 0.26), (0.06, 0.055, 0.12), 0.95),
    },
    'enzo': {
        'browL': ('head', (0.115, 0.54, 0.16), (0.09, 0.05, 0.09), 1),
        'browR': ('head', (-0.215, 0.54, 0.16), (0.09, 0.05, 0.09), 1),
        'jaw': ('head', (-0.03, 0.212, 0.31), (0.13, 0.06, 0.1), 1),
        'lipL': ('head', (0.068, 0.285, 0.27), (0.06, 0.055, 0.12), 0.95),
        'lipR': ('head', (-0.128, 0.285, 0.27), (0.06, 0.055, 0.12), 0.95),
    },
    'gulp': {
        'browL': ('head', (0.19, 0.785, 0.3), (0.13, 0.055, 0.14), 1),
        'browR': ('head', (-0.19, 0.785, 0.3), (0.13, 0.055, 0.14), 1),
        'jaw': ('head', (0, 0.49, 0.4), (0.42, 0.1, 0.24), 0.9),
        'lipL': ('head', (0.36, 0.66, 0.24), (0.2, 0.14, 0.24), 0.8),
        'lipR': ('head', (-0.36, 0.66, 0.24), (0.2, 0.14, 0.24), 0.8),
    },
    'stilts': {
        'browL': ('head', (0.062, 0.748, 0.12), (0.06, 0.042, 0.1), 1),
        'browR': ('head', (-0.062, 0.748, 0.12), (0.06, 0.042, 0.1), 1),
    },
    'quarry': {
        'brow': ('head', (0, 0.58, 0.62), (0.17, 0.07, 0.16), 1),
        'jaw': ('head', (0, 0.37, 0.62), (0.13, 0.05, 0.2), 1),
    },
    'twin': {
        'browL': ('head', (0.13, 0.735, 0.24), (0.08, 0.04, 0.1), 1),
        'browR': ('head', (-0.09, 0.73, 0.24), (0.08, 0.04, 0.1), 1),
        'jaw': ('head', (0.02, 0.47, 0.32), (0.12, 0.05, 0.12), 1),
        'lipL': ('head', (0.15, 0.575, 0.28), (0.06, 0.05, 0.12), 0.9),
        'lipR': ('head', (-0.11, 0.575, 0.28), (0.06, 0.05, 0.12), 0.9),
    },
    'eclipse': {
        'browL': ('head', (0.09, 0.715, 0.18), (0.07, 0.035, 0.09), 1),
        'browR': ('head', (-0.09, 0.715, 0.18), (0.07, 0.035, 0.09), 1),
        'jaw': ('head', (0, 0.565, 0.26), (0.075, 0.042, 0.09), 1),
    },
    'champion': {
        'browL': ('head', (0.12, 0.822, 0.42), (0.1, 0.032, 0.1), 1),
        'browR': ('head', (-0.1, 0.822, 0.42), (0.1, 0.032, 0.1), 1),
        'jaw': ('head', (0.03, 0.61, 0.44), (0.12, 0.05, 0.14), 1),
    },
    'lowtide': {
        'jaw': ('body', (0, -0.2, 0.42), (0.26, 0.08, 0.2), 1),
        'lipL': ('body', (0.24, -0.1, 0.36), (0.1, 0.07, 0.16), 0.9),
        'lipR': ('body', (-0.24, -0.1, 0.36), (0.1, 0.07, 0.16), 0.9),
    },
    'halley': {
        'browL': ('head', (0.08, 0.725, 0.34), (0.06, 0.035, 0.09), 1),
        'browR': ('head', (-0.08, 0.725, 0.34), (0.06, 0.035, 0.09), 1),
        'jaw': ('head', (0.005, 0.572, 0.42), (0.055, 0.03, 0.09), 1),
    },
}
# where the last bone of a leg ends: a joint that holds no skin, so that the leg can be asked to put it somewhere
TIPS = {
    'lowtide': {
        'tip1L': ('leg1L', (0.51, -0.68, 0.47)),
        'tip1R': ('leg1R', (-0.51, -0.68, 0.47)),
        'tip2L': ('leg2L', (0.77, -0.68, 0.14)),
        'tip2R': ('leg2R', (-0.77, -0.68, 0.14)),
        'tip3L': ('leg3L', (0.32, -0.7, -0.32)),
        'tip3R': ('leg3R', (-0.32, -0.7, -0.32)),
    },
}
# the eyeballs. The first three have theirs found by colour, inside an oval on each side, and cut into the picture's alpha. The others get an
# oval that the coat draws: x, y, half as wide, half as high, how far it is turned outwards, how far its outer corner goes up
red = lambda c: (c[..., 0] - c[..., 1] > 0.3) & (c[..., 0] > 0.35)
dark = lambda c: c.max(-1) < 0.4
amber = lambda c: ((c[..., 0] - c[..., 2] > 0.32) & (c[..., 0] - c[..., 1] > 0.05)) | (c.max(-1) < 0.3)
EYES = {
    'dora': (red, [(0.18, 0.445, 0.11, 0.09), (-0.168, 0.438, 0.11, 0.09)]),
    'enzo': (dark, [(0.12, 0.401, 0.09, 0.08), (-0.2, 0.403, 0.095, 0.08)]),
    'gulp': (amber, [(0.19, 0.703, 0.098, 0.036), (-0.187, 0.703, 0.098, 0.036)]),
}
OVALS = {
    'stilts': [(0.058, 0.686, 0.047, 0.0375, 0.95, 0), (-0.058, 0.686, 0.047, 0.0375, 0.95, 0)],
    'quarry': [(0.072, 0.522, 0.034, 0.02, 0.15, 0.35), (-0.078, 0.522, 0.034, 0.02, 0.15, 0.35)],
    'twin': [(0.115, 0.66, 0.06, 0.07, 0.3, 0.25), (-0.084, 0.652, 0.066, 0.065, 0.3, 0)],
    'eclipse': [(0.09, 0.662, 0.046, 0.028, 0.2, 0.12), (-0.09, 0.662, 0.046, 0.028, 0.2, 0.12)],
    'champion': [(0.105, 0.772, 0.036, 0.02, 0.1, 0), (-0.083, 0.772, 0.036, 0.02, 0.1, 0)],
    'lowtide': [(0.148, 0.472, 0.07, 0.046, 0.35, -0.1), (-0.012, 0.485, 0.062, 0.046, 0.35, 0)],
    'halley': [(0.078, 0.676, 0.036, 0.021, 0.2, 0.42), (-0.078, 0.676, 0.036, 0.021, 0.2, 0.42)],
}
SAME = {'gulp2': 'gulp', 'twin2': 'twin'}


def load(f):
    b = open(f, 'rb').read()
    n = struct.unpack('<I', b[12:16])[0]
    j = json.loads(b[20 : 20 + n])
    B = b[28 + n :]
    T = {5126: np.float32, 5121: np.uint8, 5123: np.uint16, 5125: np.uint32}
    K = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

    def acc(i):
        a = j['accessors'][i]
        v = j['bufferViews'][a['bufferView']]
        k = K[a['type']]
        at = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        return np.frombuffer(B, T[a['componentType']], a['count'] * k, at).reshape(-1, k)

    p = next(p for m in j['meshes'] for p in m['primitives'] if 'JOINTS_0' in p['attributes'])
    A = {k: acc(v) for k, v in p['attributes'].items()}
    A['I'] = acc(p['indices']).ravel()
    t = j['textures'][j['materials'][p['material']]['pbrMetallicRoughness']['baseColorTexture']['index']]
    v = j['bufferViews'][j['images'][t['extensions']['EXT_texture_webp']['source']]['bufferView']]
    at = v.get('byteOffset', 0)
    A['img'] = Image.open(io.BytesIO(B[at : at + v['byteLength']])).convert('RGB')
    s = j['skins'][0]
    A['joints'] = s['joints']
    A['inv'] = acc(s['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
    A['nodes'] = j['nodes']
    return A


def places(A, R, more):
    """where on the figure every texel lies, and one more number that the corners carry"""
    P, uv, I = A['POSITION'].astype(float), A['TEXCOORD_0'].astype(float) * R, A['I'].reshape(-1, 3)
    pos = np.zeros((R, R, 3))
    nz = np.zeros((R, R))
    hit = np.zeros((R, R), bool)
    ex = np.zeros((R, R))
    for t in I:
        q = uv[t]
        x0, y0 = np.maximum(np.floor(q.min(0) - 1), 0).astype(int)
        x1, y1 = np.minimum(np.ceil(q.max(0) + 1), R - 1).astype(int)
        X, Y = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        d = (q[1, 1] - q[2, 1]) * (q[0, 0] - q[2, 0]) + (q[2, 0] - q[1, 0]) * (q[0, 1] - q[2, 1])
        if abs(d) < 1e-9:
            continue
        u = ((q[1, 1] - q[2, 1]) * (X - q[2, 0]) + (q[2, 0] - q[1, 0]) * (Y - q[2, 1])) / d
        v = ((q[2, 1] - q[0, 1]) * (X - q[2, 0]) + (q[0, 0] - q[2, 0]) * (Y - q[2, 1])) / d
        w = 1 - u - v
        k = (u > -0.05) & (v > -0.05) & (w > -0.05)
        yy, xx = Y[k].astype(int), X[k].astype(int)
        pos[yy, xx] = u[k][:, None] * P[t[0]] + v[k][:, None] * P[t[1]] + w[k][:, None] * P[t[2]]
        nz[yy, xx] = (A['NORMAL'][t].mean(0))[2]
        ex[yy, xx] = u[k] * more[t[0]] + v[k] * more[t[1]] + w[k] * more[t[2]]
        hit[yy, xx] = True
    return pos, nz, hit, ex


ease = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
ARM = ('upper', 'fore', 'hand')


def mend(name, A, D, names):
    """the two chinchillas: ears that bend softly from the root, legs that stay under the skirt, cloth that lets go of the arm"""
    if name not in ('dora', 'enzo'):
        return D
    P, I = A['POSITION'].astype(float), A['I'].reshape(-1, 3)
    at = {b: k for k, b in enumerate(names)}
    mid = 0 if name == 'dora' else -0.04
    for side, b in ((1, 'earL'), (-1, 'earR')):
        x = (P[:, 0] - mid) * side
        d = np.hypot(x / 0.36, (P[:, 1] - 0.44) / 0.36) - 1
        w = ease(-0.02, 0.55, d) * ease(0.27, 0.4, P[:, 1]) * ease(0.1, 0.2, x)
        D[:, at['head']] += D[:, at[b]]
        D[:, at[b]] = 0
        D *= (1 - w)[:, None]
        D[:, at[b]] = w
    uv = np.clip((A['TEXCOORD_0'] * A['img'].width).astype(int), 0, A['img'].width - 1)
    c = np.asarray(A['img'])[uv[:, 1], uv[:, 0]] / 255.0
    cloth = c[:, 0] - c[:, 2] > 0.33
    for b in names:
        if b.startswith(ARM):
            k = cloth & (np.abs(P[:, 0] - mid) < 0.36)
            D[k, at['spine']] += D[k, at[b]] * 0.65
            D[k, at[b]] *= 0.35
        if name == 'dora' and b.startswith('thigh'):
            k = ease(-0.5, -0.67, P[:, 1])
            D[:, at['hips']] += D[:, at[b]] * (1 - k)
            D[:, at[b]] *= k
    # corners at one place are one corner; then every share is spread over its neighbours a few times
    _, one = np.unique(np.round(P, 5), axis=0, return_inverse=True)
    one = one.ravel()
    m = one.max() + 1
    S = np.zeros((m, D.shape[1]))
    n = np.zeros(m)
    np.add.at(S, one, D)
    np.add.at(n, one, 1)
    S /= n[:, None]
    e = one[np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]])]
    e = np.concatenate([e, e[:, ::-1]])
    n = np.bincount(e[:, 0], minlength=m)[:, None]
    for _ in range(7):
        N = np.zeros_like(S)
        np.add.at(N, e[:, 0], S[e[:, 1]])
        S = S * 0.4 + N / np.maximum(n, 1) * 0.6
    return S[one]


def bleed(new, c, hit):
    """the gutters between the pieces of the picture take a new colour from beside them"""
    was = hit & (np.abs(new - c).max(-1) > 0.02)
    for _ in range(4):
        for ax, by in ((0, 1), (0, -1), (1, 1), (1, -1)):
            k = ~hit & ~was & np.roll(was, by, ax)
            new[k] = np.roll(new, by, ax)[k]
            was |= k
    return new


def clean(name, c, pos, hit, arm, nz, share):
    """paint that ran over: cloth colour on the paws, a dark shadow under the arms, pale scratches on the skirt"""
    if name == 'eclipse':
        # the back of the wings was painted well, the front was not: the front takes the colour that lies behind it
        old, c = c, c.copy()
        wing = share('wing')
        w = hit & (wing > 0.5)
        G = 420
        cell = lambda m: ((pos[m][:, 0] + 1) / 2 * G).astype(int) * G + ((pos[m][:, 1] + 1) / 2 * G).astype(int)
        grid = np.zeros((G * G, 3))
        n = np.zeros(G * G)
        b, f = w & (nz < -0.3), w & (nz >= -0.3)
        np.add.at(grid, cell(b), c[b])
        np.add.at(n, cell(b), 1)
        grid, n = grid.reshape(G, G, 3), n.reshape(G, G)
        # holes in that map are filled from beside
        for _ in range(14):
            s = sum(np.roll(grid, d, a) for d, a in ((1, 0), (-1, 0), (1, 1), (-1, 1)))
            m = sum(np.roll(n, d, a) for d, a in ((1, 0), (-1, 0), (1, 1), (-1, 1)))
            grid[n == 0], n[n == 0] = s[n == 0], m[n == 0]
        g = grid.reshape(-1, 3) / np.maximum(n.reshape(-1, 1), 1)
        k = n.reshape(-1)[cell(f)] > 0
        c[f] = np.where(k[:, None], g[cell(f)], c[f])
        # the gloves are white to the fingertips, the gown has no white on it
        lum = (c * (0.3, 0.59, 0.11)).sum(-1)
        x, y = np.abs(pos[..., 0]), pos[..., 1]
        skin = hit & (y > 0.6) & (x < 0.1) & (nz > 0.5) & (lum > 0.7)
        k = hit & (arm > 0.35) & (lum < 0.62) & (wing < 0.4) & (x > 0.145) & (x <= 0.2)
        c[k] = np.median(c[skin], 0)
        k = hit & (arm > 0.35) & (lum < 0.62) & (wing < 0.4) & (x > 0.2)
        c[k] = np.median(c[hit & (arm > 0.8) & (lum > 0.6)], 0) * np.clip(0.8 + lum[k], 0.8, 1)[:, None]
        k = hit & (arm < 0.3) & (wing < 0.3) & (y < -0.02) & (c.min(-1) > 0.4)
        c[grow(k, 3) & hit & (arm < 0.3) & (y < 0)] = (0.13, 0.12, 0.33)
        return bleed(c, old, hit)
    if name == 'halley':
        # the black of the nose ran out to one side
        old, c = c, c.copy()
        x, y = pos[..., 0], pos[..., 1]
        k = hit & (np.abs(x) > 0.026) & (np.abs(x) < 0.075) & (y > 0.592) & (y < 0.64) & (pos[..., 2] > 0.3)
        c[k] = np.maximum(c[k], (0.93, 0.93, 0.95))
        return bleed(c, old, hit)
    if name == 'quarry':
        # his own red ran over the shell behind the ears
        old, c = c, c.copy()
        k = hit & (share('head') < 0.55) & (pos[..., 1] > 0.5) & (pos[..., 2] < 0.5) & (c[..., 0] - c[..., 2] > 0.2)
        shell = hit & (nz < -0.3) & (pos[..., 1] > 0.3) & (c[..., 0] - c[..., 2] < 0.2)
        c[grow(k, 3) & hit & (share('head') < 0.6)] = np.median(c[shell], 0)
        return bleed(c, old, hit)
    if name == 'lowtide':
        # white was left between the stalks of the eyes
        k = hit & (c.min(-1) > 0.7) & (np.abs(pos[..., 0] - 0.06) < 0.16) & (pos[..., 1] > 0.33) & (pos[..., 1] < 0.6)
        c = c.copy()
        c[grow(k, 5) & (c.min(-1) > 0.4)] = (0.13, 0.33, 0.31)
        return c
    if name not in ('dora', 'enzo'):
        return c
    lum = (c * (0.3, 0.59, 0.11)).sum(-1)
    vivid = c[..., 0] - c[..., 2] > (0.42 if name == 'dora' else 0.3)
    out = np.abs(pos[..., 0]) > (0.3 if name == 'dora' else 0.34)
    limb = hit & (arm > 0.4)
    fur = np.median(c[limb & ~vivid & (lum > np.median(lum[limb]))], 0)
    fl = (fur * (0.3, 0.59, 0.11)).sum()
    new = c.copy()
    k = limb & vivid & (out | (arm > 0.7))
    k = np.asarray(Image.fromarray((k * 255).astype('uint8')).filter(ImageFilter.MaxFilter(7))) > 0
    k &= hit & (arm > 0.3)
    new[k] = fur
    # under the arms: up to the light it has elsewhere
    d = hit & (arm > 0.2) & ~vivid & ~k
    up = np.clip(fl / np.maximum(lum, 0.05), 1, 2.6) ** 0.8
    lit = c * up[..., None] * 0.35 + fur * (np.minimum(1, lum * up / fl) ** 1)[..., None] * 0.65
    s = (ease(0.2, 0.5, arm) * ease(1.06, 1.3, up))[..., None]
    new[d] = (c * (1 - s) + lit * s)[d]
    if name == 'dora':
        y = pos[..., 1]
        q = hit & (y < -0.15) & (y > -0.425) & (arm < 0.4)
        red = np.median(c[q & vivid], 0)
        pale = q & ~vivid
        pale = np.asarray(Image.fromarray((pale * 255).astype('uint8')).filter(ImageFilter.MaxFilter(5))) > 0
        new[pale & q] = red
        # under the arm the dress ends in one clean line
        x = np.abs(pos[..., 0])
        k = hit & (x > 0.255) & (y < 0.02) & (y > -0.2) & (arm > 0.03)
        low = k & (y < -0.085) & (arm < 0.5)
        new[low] = red
        new[k & ~low & vivid] = fur
        # and where the arm goes up, dress and fur part where the arm's own bone takes hold: that line is smooth
        k = hit & (x > 0.2) & (y < 0.05) & (y > -0.2) & (arm > 0.06) & (arm < 0.94)
        u = ease(0.44, 0.52, blur(arm, hit))[..., None]
        shade = np.clip(lum / fl, 0.8, 1.04)[..., None]
        new[k] = (red * (1 - u) + np.where(vivid[..., None], fur, fur * shade) * u)[k]
    return bleed(new, c, hit)


def blur(v, hit, n=26):
    """evened out over the neighbours that lie on the skin"""
    v, w = v * hit, hit.astype(float)
    for _ in range(n):
        for ax in (0, 1):
            v = v + np.roll(v, 1, ax) + np.roll(v, -1, ax)
            w = w + np.roll(w, 1, ax) + np.roll(w, -1, ax)
        v, w = v / 9, w / 9
    return v / np.maximum(w, 1e-6)


def grow(k, n):
    return np.asarray(Image.fromarray((k * 255).astype('uint8')).filter(ImageFilter.MaxFilter(n))) > 0


def ball(pos, k, far):
    """the sphere that the middle of an eye lies on, and which corners of the picture lie on it too"""
    q = pos[k & (far < 0.45)]
    for _ in range(5):
        M = np.c_[2 * q, np.ones(len(q))]
        x = np.linalg.lstsq(M, (q**2).sum(1), rcond=None)[0]
        R = np.sqrt(max(1e-9, x[3] + (x[:3] ** 2).sum()))
        e = np.abs(np.linalg.norm(q - x[:3], axis=1) - R)
        q = q[e <= max(np.percentile(e, 85), 1e-4)]
    off = np.linalg.norm(pos - x[:3], axis=2) - R
    return x[:3], R, off


def other(name, c):
    """the same body in other colours"""
    lum = (c * (0.3, 0.59, 0.11)).sum(-1)
    if name == 'twin2':
        # what is blue is white, what is white is blue
        blue = ease(0.1, 0.3, c[..., 2] - c[..., 0])[..., None]
        pale = (ease(0.5, 0.68, c.min(-1)) * (1 - ease(0.08, 0.16, c.max(-1) - c.min(-1))))[..., None]
        shade = np.clip(lum / 0.36, 0.45, 1.12)[..., None]
        deep = np.clip(lum / 0.88, 0.4, 1.05)[..., None]
        c = c * (1 - blue) + np.array([0.94, 0.95, 0.97]) * np.minimum(1, shade) * blue
        return c * (1 - pale) + np.array([0.16, 0.31, 0.76]) * deep * pale
    if name == 'gulp2':
        # a year later: plum and gold
        green = ease(-0.02, 0.09, c[..., 1] - c[..., 0])[..., None]
        gold = (1 - green) * ease(0.1, 0.25, c[..., 0] - c[..., 2])[..., None] * ease(0.35, 0.5, lum)[..., None]
        c = c * (1 - green) + np.array([0.66, 0.17, 0.4]) * (lum[..., None] * 2.1) * green
        return np.clip(c * (1 + gold * (0.1, 0.0, -0.18)), 0, 1)
    return c


def do(folder, name):
    who, name = name, SAME.get(name, name)
    f = f'{folder}/rig/{name}-c.glb'
    A = load(f if os.path.exists(f) else f'{folder}/rig/{name}.glb')
    P = A['POSITION'].astype(float)
    # ---- the bones, parents first ----
    nodes = A['nodes']
    of = {n: k for k, n in enumerate(A['joints'])}
    up = {c: k for k, q in enumerate(nodes) for c in q.get('children', [])}
    order = []
    while len(order) < len(of):
        for n in of:
            if n not in order and (up.get(n) not in of or up[n] in order):
                order.append(n)
    new = {of[n]: k for k, n in enumerate(order)}
    bones = []
    rest = []
    for n in order:
        M = np.linalg.inv(A['inv'][of[n]])
        rest.append(M)
        bones.append([nodes[n]['name'].replace('.', ''), order.index(up[n]) if up.get(n) in order else -1])
    J = np.vectorize(new.get)(A['JOINTS_0']).astype(int)
    W = A['WEIGHTS_0'].astype(float)
    W /= W.sum(1, keepdims=True)
    D = np.zeros((len(P), len(bones)))
    for k in range(4):
        np.add.at(D, (np.arange(len(P)), J[:, k]), W[:, k])
    names = [b[0] for b in bones]
    D = mend(name, A, D, names)
    arm = sum(D[:, k] for k, b in enumerate(names) if b.startswith(ARM)) + np.zeros(len(P))
    J = np.argsort(-D, 1)[:, :4]
    W = np.take_along_axis(D, J, 1)
    W /= W.sum(1, keepdims=True)
    for b, (parent, at, r, much) in FACE.get(name, {}).items():
        d = np.sqrt((((P - at) / (np.array(r) * 1.45)) ** 2).sum(1))
        h = np.clip(1 - d, 0, 1)
        h = np.clip(h * h * (3 - 2 * h) * 1.9, 0, 1) * much
        M = np.eye(4)
        M[:3, 3] = at
        rest.append(M)
        bones.append([b, [x[0] for x in bones].index(parent)])
        k = len(bones) - 1
        q = h > 0.004
        low = W.argmin(1)
        i = np.nonzero(q)[0]
        W[i, low[i]] = 0
        W[i] *= ((1 - h[i]) / np.maximum(W[i].sum(1), 1e-6))[:, None]
        W[i, low[i]] = h[i]
        J[i, low[i]] = k
    for b, (parent, at) in TIPS.get(name, {}).items():
        M = np.eye(4)
        M[:3, 3] = at
        rest.append(M)
        bones.append([b, [x[0] for x in bones].index(parent)])
    # ---- the picture, and where its eyeballs are ----
    R = 1024
    im = A['img'].resize((R, R), Image.LANCZOS)
    c = np.asarray(im).astype(float) / 255
    eyes = []
    a = np.ones((R, R))
    pos, nz, hit, held = places(A, R, arm)
    if name in EYES:
        test, boxes = EYES[name]
        for x, y, w, h in boxes:
            far = ((pos[..., 0] - x) / w) ** 2 + ((pos[..., 1] - y) / h) ** 2
            # a painted glint does not make a hole
            k = hit & (nz > 0) & (pos[..., 2] > 0.03) & (far < 1.4) & (test(c) | (far < 0.42))
            k &= (np.abs(pos[..., 0] - x) < w) & (np.abs(pos[..., 1] - y) < h)
            k &= pos[..., 2] > np.median(pos[k][:, 2]) - 0.12
            if name == 'dora':
                m, rad, off = ball(pos, k, far)
                on = k & (np.abs(off) < rad * 0.09)
                # what ran over on to the lids takes the colour of the skin there
                spill = hit & (far < 2.6) & test(c) & ~on & (pos[..., 2] > 0.03)
                ring = hit & (far > 1.2) & (far < 3) & ~test(c) & (c.min(-1) > 0.6) & (pos[..., 2] > 0.1)
                c[grow(spill, 3) & ~on] = np.median(c[ring], 0)
                k = on
            q = pos[k]
            # the gutters between the pieces of the picture belong to whatever lies beside them
            k = k | (grow(k, 5) & ~hit)
            m = Image.fromarray((k * 255).astype('uint8')).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))
            m = np.asarray(m.filter(ImageFilter.GaussianBlur(0.8))).astype(float) / 255
            a = np.minimum(a, 1 - m)
            lo, hi = np.percentile(q, 1, 0), np.percentile(q, 99, 0)
            eyes.append([round(float(v), 4) for v in (*((lo + hi) / 2)[:2], *((hi - lo) / 2)[:2], 0, 0, 0, 0)])
    for i, (x, y, w, h, out, up) in enumerate(OVALS.get(name, [])):
        q = P[(np.abs(P[:, 0] - x) < w * 0.7) & (np.abs(P[:, 1] - y) < h) & (A['NORMAL'][:, 2] > 0.2)]
        q = q[q[:, 2] > q[:, 2].max() - 0.08]
        eyes.append([x, y, w, h, round(float(np.median(q[:, 2])), 4), out * (1 - 2 * i), up, 1])
    c = clean(name, c, pos, hit, held, nz, lambda *l: places(A, R, sum(D[:, k] for k, b in enumerate(names) if b.startswith(l)))[3])
    c = other(who, c)
    rgba = np.dstack([(np.clip(c, 0, 1) * 255).round().astype('uint8'), (a * 255).round().astype('uint8')])
    Image.fromarray(rgba).save(f'{OUT}/{who}.webp', quality=84, method=6, exact=True, alpha_quality=90)
    if who != name:
        return
    # ---- the bytes ----
    n = len(P)
    lo, hi = P.min(0), P.max(0)
    at = np.zeros((n, 4), 'uint16')
    at[:, :3] = np.round((P - lo) / (hi - lo) * 65535)
    N = A['NORMAL'].astype(float)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    nn = np.zeros((n, 4), 'int8')
    nn[:, :3] = np.round(N * 127)
    w8 = np.floor(W * 255).astype(int)
    w8[np.arange(n), W.argmax(1)] += 255 - w8.sum(1)
    head = dict(
        name=name,
        n=n,
        lo=lo.tolist(),
        hi=hi.tolist(),
        bones=[[b, p, *[round(float(v), 5) for v in np.array(M)[:3, :4].ravel()]] for (b, p), M in zip(bones, rest)],
        eyes=eyes,
    )
    raw = dict(at=at, normal=nn, uv=np.round(np.clip(A['TEXCOORD_0'], 0, 1) * 65535).astype('uint16'), joint=J.astype('uint8'), weight=w8.astype('uint8'))
    tmp = f'{OUT}/.{name}'
    os.makedirs(tmp, exist_ok=True)
    for k, v in raw.items():
        v.tofile(f'{tmp}/{k}')
    A['I'].astype('uint32').tofile(f'{tmp}/index')
    json.dump(head, open(f'{tmp}/head.json', 'w'))
    subprocess.run(['node', f'{HERE}/pack.mjs', tmp, f'{OUT}/{name}.bin'], check=True)
    for k in os.listdir(tmp):
        os.remove(f'{tmp}/{k}')
    os.rmdir(tmp)
    print(name, n, 'corners', len(bones), 'bones', 'eyes', eyes, os.path.getsize(f'{OUT}/{name}.bin'), os.path.getsize(f'{OUT}/{name}.webp'))


for name in sys.argv[2:]:
    do(os.path.expanduser(sys.argv[1]), name)
