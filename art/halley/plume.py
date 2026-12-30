# blender -b -P plume.py     a chinchilla's tail: one plump brush with heavy locks lying over one another -> public/art/halley/plume.bin
# Built out of balls along curved locks, joined into one skin, smoothed, and given seven bones in a row. It stands up along y.
import json, math, os, random, subprocess, sys
import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '../../public/art/halley')
LONG, JOINTS = 0.98, 7
random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
mb = []


def fat(s):
    """how thick the brush is under its locks"""
    close = max(0, 1 - max(0, (s - 0.62) / 0.46) ** 2.2)
    return (0.052 + 0.14 * math.sin(math.pi / 2 * min(1, s / 0.55)) * (0.6 + 0.4 * min(1, s / 0.6))) * close ** 0.7


def ball(x, y, z, r):
    mb.append((x, y, z, r))


for i in range(70):
    s = i / 69
    ball(0, s * LONG * 0.98, 0, max(0.012, fat(s) * 0.97))
# rows of locks from the root upwards: where a row starts, how long a lock is, how many, how thick, how far its end stands off
for row, (s0, long, n, w, off) in enumerate(
    [(0.06, 0.34, 5, 0.052, 0.03), (0.22, 0.38, 6, 0.064, 0.05), (0.4, 0.4, 6, 0.07, 0.066), (0.56, 0.4, 6, 0.068, 0.07), (0.68, 0.34, 5, 0.06, 0.03), (0.8, 0.27, 3, 0.046, 0.0)]
):
    for k in range(n):
        a0 = (k + (row % 2) * 0.5) / n * 2 * math.pi + random.uniform(-0.12, 0.12)
        turn = random.uniform(0.18, 0.42)
        for i in range(26):
            u = i / 25
            s = s0 + long * u * random.uniform(0.999, 1.001)
            a = a0 + turn * u
            r = w * (math.sin(math.pi * min(1, 0.16 + 0.62 * u)) ** 0.8) * (1 if u < 0.6 else max(0.1, 1 - ((u - 0.6) / 0.4) ** 1.5 * 0.94))
            out = max(0, fat(s) - w * 0.42) + off * u * u * 1.15
            ball(math.sin(a) * out, s * LONG, math.cos(a) * out, r)
V, F = [], []
import bmesh

bm = bmesh.new()
bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1)
sv = np.array([v.co[:] for v in bm.verts])
sf = [[v.index for v in f.verts] for f in bm.faces]
for x, y, z, r in mb:
    o = len(V)
    V += [tuple(p) for p in sv * r + (x, y, z)]
    F += [[i + o for i in f] for f in sf]
me = bpy.data.meshes.new('p')
me.from_pydata(V, [], F)
ob = bpy.data.objects.new('p', me)
bpy.context.scene.collection.objects.link(ob)
bpy.context.view_layer.objects.active = ob
ob.select_set(True)
for t, kw in (
    ('REMESH', dict(mode='VOXEL', voxel_size=0.0062)),
    ('SMOOTH', dict(factor=0.5, iterations=7)),
    ('DECIMATE', dict(ratio=0.5)),
):
    m = ob.modifiers.new(t, t)
    for k, v in kw.items():
        setattr(m, k, v)
    if t == 'DECIMATE':
        dg = bpy.context.evaluated_depsgraph_get()
        m.ratio = min(1, 7000 / max(1, len(ob.data.polygons) * 2))
    bpy.ops.object.modifier_apply(modifier=t)
bpy.ops.object.shade_smooth()
me = ob.data
me.calc_loop_triangles()
P = np.array([v.co[:] for v in me.vertices])
N = np.array([v.normal[:] for v in me.vertices])
I = np.array([t.vertices[:] for t in me.loop_triangles])
n = len(P)
s = np.clip(P[:, 1] / LONG, 0, 0.999) * JOINTS
j = np.floor(s).astype(int)
f = np.clip((s - j - 0.15) / 0.7, 0, 1)
f = f * f * (3 - 2 * f)
J = np.zeros((n, 4), 'uint8')
W = np.zeros((n, 4), 'uint8')
J[:, 0], J[:, 1] = j, np.minimum(JOINTS - 1, j + 1)
W[:, 1] = np.round(f * 255)
W[:, 0] = 255 - W[:, 1]
lo, hi = P.min(0), P.max(0)
at = np.zeros((n, 4), 'uint16')
at[:, :3] = np.round((P - lo) / (hi - lo) * 65535)
nn = np.zeros((n, 4), 'int8')
nn[:, :3] = np.round(N * 127)
uv = np.zeros((n, 2), 'uint16')
uv[:, 1] = np.round(np.clip(P[:, 1] / LONG, 0, 1) * 65535)
# how far down between the locks: they are a little darker there
r = np.hypot(P[:, 0], P[:, 2])
uv[:, 0] = np.round(np.clip(np.array([a / (fat(min(0.97, max(0, b / LONG))) + 0.05) for a, b in zip(r, P[:, 1])]), 0, 1) * 65535)
tmp = f'{OUT}/.plume'
os.makedirs(tmp, exist_ok=True)
for k, v in dict(at=at, normal=nn, uv=uv, joint=J, weight=W).items():
    v.tofile(f'{tmp}/{k}')
I.astype('uint32').tofile(f'{tmp}/index')
bones = [[f'plume{i}', i - 1, 1, 0, 0, 0, 0, 1, 0, round(i * LONG / JOINTS, 5), 0, 0, 1, 0] for i in range(JOINTS)]
json.dump(dict(name='plume', n=n, lo=lo.tolist(), hi=hi.tolist(), bones=bones, eyes=[]), open(f'{tmp}/head.json', 'w'))
subprocess.run(['node', f'{HERE}/pack.mjs', tmp, f'{OUT}/plume.bin'], check=True)
for k in os.listdir(tmp):
    os.remove(f'{tmp}/{k}')
os.rmdir(tmp)
print('PLUME', n, 'corners', len(I), 'triangles', os.path.getsize(f'{OUT}/plume.bin'))
if '--' in sys.argv:
    bpy.ops.export_scene.gltf(filepath=sys.argv[-1], export_format='GLB')
