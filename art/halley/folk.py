# python3 folk.py     rig/crowd.glb (made by crowd.py) -> public/art/halley/crowd.bin: the one creature that every seat is filled with
# One bone that holds all of it. Where a picture would have its place, each corner says how much of an arm it is; eyes and mouth are drawn by the game.
import json, os, struct, subprocess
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
arm = ease(-0.3, 0.02, P[:, 1]) * ease(0.4, 0.5, np.abs(P[:, 0])) * (P[:, 1] < 0.15)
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
