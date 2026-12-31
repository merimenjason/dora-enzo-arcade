# python3 pack.py <folder with rig/> <name...>     (python3 pack.py . dora): rig/<name>-c.glb -> public/art/thunder/<name>.bin and <name>.webp
# Adds small bones to the skin (brows, a jaw, the corners of the mouth) and writes the mesh in as few bytes as it will go (pack.mjs does
# the squeezing). Space: x to its own left, y up, z to the front, 1.8 across the longest side.
import io, json, os, struct, subprocess, sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '../../public/art/thunder')
# small bones: name -> parent, where, and how far it holds the skin (x, y, z), and how much of it
FACE = {
    'dora': {
        'browL': ('head', (0.2, 0.545, 0.25), (0.1, 0.045, 0.09), 1),
        'browR': ('head', (-0.2, 0.545, 0.25), (0.1, 0.045, 0.09), 1),
        'jaw': ('head', (0, 0.285, 0.36), (0.12, 0.05, 0.1), 1),
        'lipL': ('head', (0.09, 0.335, 0.36), (0.055, 0.045, 0.1), 0.95),
        'lipR': ('head', (-0.09, 0.335, 0.36), (0.055, 0.045, 0.1), 0.95),
    },
    'enzo': {
        'browL': ('head', (0.14, 0.585, 0.09), (0.09, 0.045, 0.09), 1),
        'browR': ('head', (-0.14, 0.585, 0.09), (0.09, 0.045, 0.09), 1),
        'jaw': ('head', (0, 0.295, 0.2), (0.14, 0.05, 0.1), 1),
        'lipL': ('head', (0.11, 0.345, 0.18), (0.055, 0.045, 0.1), 0.95),
        'lipR': ('head', (-0.11, 0.345, 0.18), (0.055, 0.045, 0.1), 0.95),
    },
}
# the eyes: the middle of each, half as wide, half as high, how far it is turned outwards
EYES = {
    'dora': [(0.165, 0.468, 0.28, 0.125, 0.09, 0.45), (-0.165, 0.468, 0.28, 0.125, 0.09, -0.45)],
    'enzo': [(0.148, 0.475, 0.09, 0.09, 0.072, 0.35), (-0.148, 0.475, 0.09, 0.09, 0.072, -0.35)],
}
SIZE = {'murk': 512, 'coil': 512, 'brute': 512}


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
    A['img'] = None
    if j.get('images'):
        v = j['bufferViews'][j['images'][0]['bufferView']]
        at = v.get('byteOffset', 0)
        A['img'] = Image.open(io.BytesIO(B[at : at + v['byteLength']])).convert('RGB')
    else:
        A['TEXCOORD_0'] = np.zeros((len(A['POSITION']), 2), 'float32')
    s = j['skins'][0]
    A['joints'] = s['joints']
    A['inv'] = acc(s['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
    A['nodes'] = j['nodes']
    return A


def places(A, R):
    """where on the figure every texel lies"""
    P, uv, I = A['POSITION'].astype(float), A['TEXCOORD_0'].astype(float) * R, A['I'].reshape(-1, 3)
    pos = np.zeros((R, R, 3))
    hit = np.zeros((R, R), bool)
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
        hit[yy, xx] = True
    return pos, hit


def do(folder, name):
    f = f'{folder}/rig/{name}-c.glb'
    A = load(f if os.path.exists(f) else f'{folder}/rig/{name}.glb')
    P = A['POSITION'].astype(float)
    n = len(P)
    # ---- the bones, parents first ----
    nodes = A['nodes']
    of = {q: k for k, q in enumerate(A['joints'])}
    up = {c: k for k, q in enumerate(nodes) for c in q.get('children', [])}
    order = []
    while len(order) < len(of):
        for q in of:
            if q not in order and (up.get(q) not in of or up[q] in order):
                order.append(q)
    new = {of[q]: k for k, q in enumerate(order)}
    bones, rest = [], []
    for q in order:
        rest.append(np.linalg.inv(A['inv'][of[q]]))
        bones.append([nodes[q]['name'].replace('.', ''), order.index(up[q]) if up.get(q) in order else -1])
    J = np.vectorize(new.get)(A['JOINTS_0']).astype(int)
    W = A['WEIGHTS_0'].astype(float)
    W /= W.sum(1, keepdims=True)
    for b, (parent, at, r, much) in FACE.get(name, {}).items():
        d = np.sqrt((((P - at) / (np.array(r) * 1.45)) ** 2).sum(1))
        h = np.clip(1 - d, 0, 1)
        h = np.clip(h * h * (3 - 2 * h) * 1.9, 0, 1) * much
        M = np.eye(4)
        M[:3, 3] = at
        rest.append(M)
        bones.append([b, [x[0] for x in bones].index(parent)])
        i = np.nonzero(h > 0.004)[0]
        assert len(i) > 8, f'{name} {b} holds nothing'
        low = W.argmin(1)
        W[i, low[i]] = 0
        W[i] *= ((1 - h[i]) / np.maximum(W[i].sum(1), 1e-6))[:, None]
        W[i, low[i]] = h[i]
        J[i, low[i]] = len(bones) - 1
    # ---- the picture ----
    os.makedirs(OUT, exist_ok=True)
    if A['img']:
        R = SIZE.get(name, 1024)
        A['img'].resize((R, R), Image.LANCZOS).save(f'{OUT}/{name}.webp', quality=84, method=6)
    # ---- the bytes ----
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
        eyes=EYES.get(name, []),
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
    size = lambda e: os.path.getsize(f'{OUT}/{name}.{e}') if os.path.exists(f'{OUT}/{name}.{e}') else 0
    print(name, n, 'corners', len(A['I']) // 3, 'triangles', len(bones), 'bones', size('bin'), size('webp'))


if __name__ == '__main__':
    for name in sys.argv[2:]:
        do(os.path.expanduser(sys.argv[1]), name)
