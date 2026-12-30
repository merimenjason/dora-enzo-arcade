# python3 folk.py     rig/crowd.glb (made by crowd.py) -> public/art/halley/crowd.bin: the one creature that every seat is filled with
# One bone that holds all of it. Where a picture would have its place, each corner says how much of an arm it is; eyes and mouth are drawn by the game.
import heapq, json, os, struct, subprocess
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '../../public/art/halley')
b = open(f'{HERE}/rig/crowd.glb', 'rb').read()
n = struct.unpack('<I', b[12:16])[0]
j, B = json.loads(b[20 : 20 + n]), b[28 + n :]


def read(i):
    a = j['accessors'][i]
    v = j['bufferViews'][a['bufferView']]
    k = {'SCALAR': 1, 'VEC3': 3}[a['type']]
    return np.frombuffer(B, {5126: 'f4', 5123: 'u2', 5125: 'u4'}[a['componentType']], a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k)


p = j['meshes'][0]['primitives'][0]
P, N, I = read(p['attributes']['POSITION']).astype(float), read(p['attributes']['NORMAL']).astype(float), read(p['indices'])
n = len(P)
ease = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
# how much of an arm: by the way along the skin from the tip of the paw, so that a cheek right beside it stays where it is
near = [{} for _ in range(n)]
for t in I.reshape(-1, 3):
    for u, v in ((0, 1), (1, 2), (2, 0)):
        near[t[u]][t[v]] = near[t[v]][t[u]] = float(np.linalg.norm(P[t[u]] - P[t[v]]))
far = np.full(n, 9.0)
line = []
for s in (-1, 1):
    k = int(np.argmin(np.linalg.norm(P - [0.64 * s, 0.1, 0.33], axis=1)))
    far[k] = 0
    line.append((0.0, k))
while line:
    d, k = heapq.heappop(line)
    for q, w in near[k].items():
        if d + w < far[q]:
            far[q] = d + w
            heapq.heappush(line, (d + w, int(q)))
arm = 1 - ease(0.14, 0.4, far)
lo, hi = P.min(0), P.max(0)
at = np.zeros((n, 4), 'uint16')
at[:, :3] = np.round((P - lo) / (hi - lo) * 65535)
nn = np.zeros((n, 4), 'int8')
nn[:, :3] = np.round(N / np.linalg.norm(N, axis=1, keepdims=True) * 127)
uv = np.zeros((n, 2), 'uint16')
uv[:, 0] = np.round(arm * 65535)
W = np.zeros((n, 4), 'uint8')
W[:, 0] = 255
tmp = f'{OUT}/.crowd'
os.makedirs(tmp, exist_ok=True)
for k, v in dict(at=at, normal=nn, uv=uv, joint=np.zeros((n, 4), 'uint8'), weight=W).items():
    v.tofile(f'{tmp}/{k}')
I.astype('uint32').tofile(f'{tmp}/index')
json.dump(dict(name='crowd', n=n, lo=lo.tolist(), hi=hi.tolist(), bones=[['body', -1, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]], eyes=[]), open(f'{tmp}/head.json', 'w'))
subprocess.run(['node', f'{HERE}/pack.mjs', tmp, f'{OUT}/crowd.bin'], check=True)
for k in os.listdir(tmp):
    os.remove(f'{tmp}/{k}')
os.rmdir(tmp)
print('crowd', n, 'corners', len(I) // 3, 'triangles', os.path.getsize(f'{OUT}/crowd.bin'))
