# Skyline Guardians, chapters round (packet A-rochor): turns the Codex paintings from art/skyline_rochor_paint.sh into
# Little India and Kampong Glam's webp files, and asks the Hunyuan3D-2.1 Space for the Sultan Mosque's mesh.
#   python3 art/skyline_rochor_tex.py <src>            the tiles
#   python3 art/skyline_rochor_tex.py <src> --mosque   the mosque's mesh: <src>/painted-sultan-mosque.png -> <src>/mosque-hf.glb
# Writes into public/art/skyline/rochor/, 512 square:
#   mural-a .. mural-f, tan-teng-niah   whole frontages, fitted once to a face (a shophouse unit's front, the villa's front)
#   tekka, ihc-lattice, raffles, heritage   repeating facade tiles
# and into public/art/skyline/night/rochor/, as art/skyline_night_tex.py does for the city's facades:
#   <tile>.webp       each tile at night (the scene swaps it in for the day tile's map)
#   <tile>-lit.webp   the same tile's lit windows and lamps only, the rest black: the emissive map
# The mosque's mesh (--mosque) comes from the public Space tencent/Hunyuan3D-2.1, /generation_all, with the settings the
# Merlion used (steps 30, guidance 5.0, seed 1234, octree resolution 256, background removal on, 8,000 chunks). On 06-12-2026
# the Space refused it (the free ZeroGPU quota was used up), so the shipped mosque is hand-built in art/blender/skyline_rochor.py.
# A mesh made later can go in with `blender ... -- --mosque <src>/mosque-hf.glb` (docs/skyline-chapters-notes/A-rochor.md).
import hashlib, os, shutil, sys
import numpy as np
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); ART = os.path.join(ROOT, 'public', 'art', 'skyline')
OUT = os.path.join(ART, 'rochor'); NIGHT = os.path.join(ART, 'night', 'rochor'); src = sys.argv[1]
TILES = ['mural-a', 'mural-b', 'mural-c', 'mural-d', 'mural-e', 'mural-f', 'tekka', 'ihc-lattice', 'tan-teng-niah', 'raffles', 'heritage']

def save(d, name, im, q=82):
    p = os.path.join(d, name + '.webp'); im.save(p, 'WEBP', quality=q, method=6); print(os.path.relpath(p, ART), im.size, os.path.getsize(p))

def lit(im, lo=0.36, span=0.22):
    """the lit parts of a night painting: bright pixels kept, the dark walls and frames black (as art/skyline_night_tex.py)"""
    a = np.asarray(im).astype(np.float32) / 255; lum = a @ np.array([0.3, 0.55, 0.15], np.float32)
    m = np.clip((lum - lo) / span, 0, 1) ** 1.4
    return Image.fromarray((a * m[..., None] * 255).clip(0, 255).astype(np.uint8))

def mosque():
    from gradio_client import Client, handle_file
    png = os.path.join(src, 'painted-sultan-mosque.png'); out = os.path.join(src, 'mosque-hf.glb')
    c = Client('tencent/Hunyuan3D-2.1', verbose=False)
    r = c.predict(image=handle_file(png), mv_image_front=None, mv_image_back=None, mv_image_left=None, mv_image_right=None, steps=30, guidance_scale=5.0,
                  seed=1234, octree_resolution=256, check_box_rembg=True, num_chunks=8000, randomize_seed=False, api_name='/generation_all')
    print('SPACE', r[3], 'seed', r[4])
    files = [f if isinstance(f, str) else (f or {}).get('value') or (f or {}).get('path') for f in r[:2]]
    for f in files: print('FILE', f)
    glb = next((f for f in files[::-1] if f and f.endswith('.glb')), files[1] or files[0])
    shutil.copy(glb, out); print('MESH', out, os.path.getsize(out), hashlib.sha256(open(out, 'rb').read()).hexdigest())
    if files[0] and files[0] != glb: shutil.copy(files[0], os.path.join(src, 'mosque-hf-white' + os.path.splitext(files[0])[1]))

if '--mosque' in sys.argv: mosque(); sys.exit()
os.makedirs(OUT, exist_ok=True); os.makedirs(NIGHT, exist_ok=True)
for n in TILES:
    save(OUT, n, Image.open(os.path.join(src, n + '.png')).convert('RGB').resize((512, 512), Image.LANCZOS))
    im = Image.open(os.path.join(src, f'night-{n}.png')).convert('RGB').resize((512, 512), Image.LANCZOS); save(NIGHT, n, im)
    save(NIGHT, n + '-lit', lit(im), 80)
