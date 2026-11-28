# Builds every Jong model and exports it meshopt-compressed into public/art/jong/ (the game loads them with three's
# GLTFLoader and MeshoptDecoder). Runs the shared rig script for Dora and Enzo in the `jong` outfit, then the lion and
# the set. Run: blender -b -P art/blender/jong-build.py -- [dora enzo lion set]
# Compression is switched on here, round the scripts' own export calls (they see a `bpy` whose glTF export adds the
# meshopt options), so chinchilla.py stays as it is.
import bpy as _bpy, sys, os, runpy, types
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'public', 'art', 'jong'))
want = (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []) or ['dora', 'enzo', 'lion', 'set']
PACK = dict(export_meshopt_compression_enable=True)
class Fwd(types.ModuleType):
    def __init__(self, real, over): super().__init__(getattr(real, '__name__', 'fwd')); self._real = real; self._over = over
    def __getattr__(self, k): return self._over[k] if k in self._over else getattr(self._real, k)
def gltf(**kw): return _bpy.ops.export_scene.gltf(**kw, **PACK)
sys.modules['bpy'] = Fwd(_bpy, {'ops': Fwd(_bpy.ops, {'export_scene': Fwd(_bpy.ops.export_scene, {'gltf': gltf})})})
jobs = {
    'dora': ('chinchilla.py', ['--who', 'dora', '--outfit', 'jong', '--fluff', '--out', os.path.join(OUT, 'dora.glb')]),
    'enzo': ('chinchilla.py', ['--who', 'enzo', '--outfit', 'jong', '--fluff', '--out', os.path.join(OUT, 'enzo.glb')]),
    'lion': ('jong-lion.py', ['--out', os.path.join(OUT, 'lion.glb')]),
    'set': ('jong-set.py', ['--out', os.path.join(OUT, 'set.glb')]),
}
for k in want:
    script, a = jobs[k]
    sys.argv = ['blender', '--', *a]
    runpy.run_path(os.path.join(HERE, script), run_name='__main__')
