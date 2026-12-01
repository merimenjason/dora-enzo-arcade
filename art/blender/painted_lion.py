# blender -b -P lion_face.py -- old_lion.glb shape.glb painting_bled.png out.glb
# The lion's head front, rebuilt from a Codex painting: an image-to-3D relief of the painted face is set on the old lion's
# head where the old front was, mapped flat from the painting, and skinned to the old head, jaw, ear and crest bones.
# The old eyes and lids (they blink on their own bones) move out to sit on the painting's eye domes; the cloth, tail,
# back of the head and every clip stay as they were. Prints EYE_X for the lid shader in lib/jong-scene.ts.
import bpy, sys, math
from mathutils import Vector
A = sys.argv[sys.argv.index('--') + 1:]; OLD, SHAPE, PAINT, OUT = A
# the painting's figure box (prep.py) and its eye domes, in 0..1 image units (x right, y down)
PB = (0.090, 0.030, 0.910, 0.981)
EYE_P = (0.300, 0.480)
WIDTH = 0.84            # the face's width across, in lion units (the old head is 0.86)
EYE_Z, SOCKET_Y = 0.44, -0.30   # the eye's centre height; the dome's front sits just behind the eye's front (-0.339)

def ss(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def sel(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=OLD)
sc = bpy.context.scene
arm = [o for o in sc.objects if o.type == 'ARMATURE'][0]
lion = bpy.data.objects['lion']; me = lion.data
mats = [m.name for m in me.materials]; G = {g.index: g.name for g in lion.vertex_groups}

# ---- the relief: scale, place so its eye domes land at eye height ----
before = set(sc.objects)
bpy.ops.import_scene.gltf(filepath=SHAPE)
face = [o for o in sc.objects if o not in before and o.type == 'MESH'][0]
for o in [o for o in sc.objects if o not in before and o is not face]: bpy.data.objects.remove(o)
face.parent = None; sel(face); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
vs = [v.co for v in face.data.vertices]
mn = Vector([min(v[i] for v in vs) for i in range(3)]); mx = Vector([max(v[i] for v in vs) for i in range(3)])
s = WIDTH / (mx.x - mn.x); Hm = (mx.z - mn.z) * s
eye_x = (EYE_P[0] - (PB[0] + PB[2]) / 2) / (PB[2] - PB[0]) * WIDTH   # negative: the image-left dome
top = EYE_Z + (EYE_P[1] - PB[1]) / (PB[3] - PB[1]) * Hm
cx = (mn.x + mx.x) / 2
for v in face.data.vertices: v.co = Vector(((v.co.x - cx) * s, (v.co.y - mn.y) * s, top - (mx.z - v.co.z) * s))
face.data.update()
# depth: the dome front (most forward point near each dome centre) goes to SOCKET_Y
near = [v.co.y for v in face.data.vertices if (Vector((abs(v.co.x), v.co.z)) - Vector((abs(eye_x), EYE_Z))).length < 0.03]
dy = SOCKET_Y - min(near)
for v in face.data.vertices: v.co.y += dy
face.data.update()
face.data.remesh_voxel_size = 0.004; sel(face); bpy.ops.object.voxel_remesh()
dec = face.modifiers.new('d', 'DECIMATE'); dec.ratio = min(1.0, 32000 / max(1, len(face.data.polygons))); bpy.ops.object.modifier_apply(modifier='d')
bpy.ops.object.shade_smooth()
fv = [v.co for v in face.data.vertices]
fmn = Vector([min(v[i] for v in fv) for i in range(3)]); fmx = Vector([max(v[i] for v in fv) for i in range(3)])
EYE_X = abs(eye_x); print('FACE box', fmn, fmx, 'EYE_X', round(EYE_X, 4))

# ---- the old head: keep the eyes and lids (moved out onto the domes), drop the old front that the relief replaces ----
HEADS = {'head', 'jaw', 'crest', 'beard', 'ear.L', 'ear.R'}
vmat = {}
for p in me.polygons:
    for i in p.vertices: vmat.setdefault(i, mats[p.material_index])
def dom(v):
    return G[max(v.groups, key=lambda g: g.weight).group] if v.groups else None
yback = fmx.y - 0.03
drop = []; moved = []; flat = []
for v in me.vertices:
    b, m = dom(v), vmat.get(v.index)
    if b not in HEADS and not (b or '').startswith('lid'): continue
    keep = m == 'eye' or (m == 'pupil' and v.co.z > 0.375) or (m == 'lid' and (b or '').startswith('lid')) or m == 'tongue'
    if keep:
        if m != 'tongue': moved.append(v)
        continue
    if b in ('ear.L', 'ear.R'): drop.append(v.index)
    elif v.co.y < yback: flat.append(v)
# the old front behind the relief folds flat into a red wall, so the head stays closed and no gap shows round the face's edge
# ...and stays inside the face's outline (seen from the front), so none of it pokes out past the relief's edge
CZ = (fmn.z + fmx.z) / 2; NB = 72; R = [0.0] * NB
for c in fv:
    a = math.atan2(c.z - CZ, c.x); k = int((a + math.pi) / (2 * math.pi) * NB) % NB
    R[k] = max(R[k], math.hypot(c.x, c.z - CZ))
for v in flat:
    v.co.y = yback
    a = math.atan2(v.co.z - CZ, v.co.x); k = int((a + math.pi) / (2 * math.pi) * NB) % NB
    r = math.hypot(v.co.x, v.co.z - CZ); lim = 0.95 * min(R[k], R[(k - 1) % NB], R[(k + 1) % NB])
    if r > lim: f = lim / r; v.co.x *= f; v.co.z = CZ + (v.co.z - CZ) * f
    for g in list(v.groups): lion.vertex_groups[g.group].remove([v.index])
    lion.vertex_groups['head'].add([v.index], 1.0, 'REPLACE')
fs = {v.index for v in flat}; silk = mats.index('silk')
for p in me.polygons:
    if all(i in fs for i in p.vertices): p.material_index = silk
print('FLATTENED', len(flat))
dx = EYE_X - 0.15
for v in moved: v.co.x += math.copysign(dx, v.co.x)
sel(lion); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT')
for i in drop: me.vertices[i].select = True
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.delete(type='VERT'); bpy.ops.object.mode_set(mode='OBJECT')
print('DROPPED', len(drop), 'MOVED', len(moved), 'dx', round(dx, 4))
# the lid bones hinge on the eyes' centres: move them out with the eyes
sel(arm); bpy.ops.object.mode_set(mode='EDIT')
for n in ('lid.L', 'lid.R'):
    b = arm.data.edit_bones.get(n)
    if b:
        sg = 1 if b.head.x > 0 else -1; roll = b.roll
        b.head.x += sg * dx; b.tail.x += sg * dx; b.roll = roll
bpy.ops.object.mode_set(mode='OBJECT')

# ---- map the painting flat from the front ----
u0, v0, u1, v1 = PB
uvl = face.data.uv_layers.new(name='UVMap')
for lp in face.data.loops:
    c = face.data.vertices[lp.vertex_index].co
    u = u0 + (c.x - fmn.x) / (fmx.x - fmn.x) * (u1 - u0)
    t = (top - c.z) / Hm
    uvl.data[lp.index].uv = (u, 1 - (v0 + t * (v1 - v0)))
mat = bpy.data.materials.new('painted'); mat.use_nodes = True; nt = mat.node_tree
bs = nt.nodes['Principled BSDF']; tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = bpy.data.images.load(PAINT)
nt.links.new(tx.outputs['Color'], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = 0.7
face.data.materials.clear(); face.data.materials.append(mat)

# ---- skin: head by default; the lower jaw below the mouth, the top pompom on the crest ----
def img_to_world(px, py):
    return (px - (PB[0] + PB[2]) / 2) / (PB[2] - PB[0]) * WIDTH, top - (py - PB[1]) / (PB[3] - PB[1]) * Hm
_, zjaw = img_to_world(0.5, 0.69)       # the middle of the open mouth, between the gold lip and the lower teeth
ex, ez = img_to_world(0.21, 0.20)       # the right-hand ear pompom (image left)
ear_r = 0.11 / (PB[2] - PB[0]) * WIDTH
MOUTH_X = 0.20 / (PB[2] - PB[0]) * WIDTH   # half the painted mouth's width
_, zcrest = img_to_world(0.5, 0.17)
groups = {n: face.vertex_groups.new(name=n) for n in ('head', 'jaw', 'ear.L', 'ear.R', 'crest')}
for v in face.data.vertices:
    c = v.co; w = {}
    # a hard edge through the middle of the painted mouth: as the jaw drops, the faces across it stretch into the dark
    # mouth colour, which reads as the open mouth. (The ear bones pivot behind the face, so the corner pompoms stay on the head.)
    w['jaw'] = (1 - ss(zjaw - 0.003, zjaw + 0.003, c.z)) * (1 - ss(MOUTH_X, MOUTH_X + 0.12, abs(c.x)))
    w['crest'] = ss(zcrest - 0.01, zcrest + 0.02, c.z) * (1 - ss(0.05, 0.08, abs(c.x)))
    w['head'] = max(0.0, 1 - sum(w.values()))
    tot = sum(w.values()) or 1
    for n, x in w.items():
        if x / tot > 0.002: groups[n].add([v.index], x / tot, 'REPLACE')
# cut the face open along the mouth line, so a dropped jaw opens a real gap, with a dark red mouth behind it
import bmesh
bm = bmesh.new(); bm.from_mesh(face.data); dl = bm.verts.layers.deform.verify(); ji = groups['jaw'].index
cut = [f for f in bm.faces if abs(f.calc_center_median().x) < MOUTH_X and len({v[dl].get(ji, 0.0) > 0.5 for v in f.verts}) == 2]
bmesh.ops.delete(bm, geom=cut, context='FACES'); bm.to_mesh(face.data); bm.free()
mouth_y = min(v.co.y for v in face.data.vertices if abs(v.co.x) < 0.05 and abs(v.co.z - zjaw) < 0.03) + 0.06
bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=1, location=(0, mouth_y, zjaw))
mo = bpy.context.object; mo.scale = (MOUTH_X * 1.05, 0.07, 0.075); bpy.ops.object.transform_apply(scale=True)
mm = bpy.data.materials.new('mouth'); mm.use_nodes = True; mm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.32, 0.02, 0.03, 1)
mo.data.materials.append(mm); mo.name = 'lionmouth'
mo.vertex_groups.new(name='head').add([v.index for v in mo.data.vertices], 1.0, 'REPLACE')
mo.parent = arm; mo.modifiers.new('rig', 'ARMATURE').object = arm
print('CUT', len(cut), 'mouth_y', round(mouth_y, 3), 'zjaw', round(zjaw, 3))
face.name = 'lionface'; face.parent = arm
md = face.modifiers.new('rig', 'ARMATURE'); md.object = arm

print('EYE_X', round(EYE_X, 4))
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=False, export_skins=True, export_animations=True,
                          export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_yup=True, export_image_format='WEBP',
                          export_meshopt_compression_enable=True)  # Jong loads its models with MeshoptDecoder
print('DONE')
