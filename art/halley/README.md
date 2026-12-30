# Halley's Backhand: how the bodies are made

Made on 30-12-2026. Everything runs from this folder. Blender 5 runs without a window (`-b`); Python needs numpy, scipy and Pillow.

| Step | Script | In | Out |
| --- | --- | --- | --- |
| Painting | the Codex image tool | `paint/<name>.txt` (the words) | `paint/<name>.jpg` |
| Shape | `mesh.py <name>` | the painting | `mesh/`: a grey body from the public Hunyuan3D-2.1 Space. Not kept here: each run gives a slightly different one |
| Tidy | `clean.py`, `squash.py` | `mesh/` | stray pieces dropped; what sticks out too far behind drawn in |
| Bones | `sheet.sh <name>` (`rigfit.py`) | `rig/<name>.json`: where the bones go, what each may hold, a few poses to look at | `rig/<name>.glb` and a sheet of poses |
| Colour | `colour.sh <name>` (`views.py`, `wrap.py`) | four grey sides, painted over | `rig/<name>-c.glb`: skin, bones and picture. **These are kept**, so that everything below can be made again |
| Into the game | `python3 pack.py . <name...>` | `rig/<name>-c.glb` | `public/art/halley/<name>.bin` and `.webp`: small bones for brows, jaw and lips, eyes found or drawn, paint that ran over cleaned up |
| Tail of the two chinchillas | `blender -b -P plume.py` | nothing: it is built | `public/art/halley/plume.bin` |
| The crowd | `mesh.py crowd`, `blender -b -P crowd.py` (needs `mesh/crowd.glb`), `python3 folk.py` | `rig/crowd.glb`, kept: 1300 triangles | `public/art/halley/crowd.bin`; its eyes and mouth are drawn by the game |
| Tiles on the cards | `node tiles.mjs <page> <folder>`, then `python3 tiles.py <folder>` | the running game | `public/halley/rivals.webp` and Enzo's tile in `shelf.webp` |

`joints.py` prints where a body's joints are. Names in the game that differ: `lowtide` is Low Tide, `twin` is both Twins (the second is recoloured: `pack.py . twin` and `twin2`), and Gulp a year older is Gulp in other colours (`gulp2`).

How they move is code, not clips: `lib/halley-body.ts` and one file for each rival.
