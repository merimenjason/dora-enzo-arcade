# Blender models

Scripts that build 3D models in Blender, headless, and export them as `.glb` for the three.js games.

## `chinchilla.py`

Builds a chibi Dora (cream-white fur) or Enzo (grey fur) in a game's outfit, rigged and with one animation clip per action.

```sh
blender -b -P art/blender/chinchilla.py -- --who dora --outfit squall --out public/art/squall/dora.glb --preview /tmp/dora.png
```

- Each body part is a smooth mesh weighted fully to one bone, so the figure moves like a jointed toy and needs no weight painting. All parts are joined into one skinned mesh.
- Bones: `root`, `body`, `head`, `ear.L/R`, `arm.L/R`, `leg.L/R`, `tail`. Character faces -Y in Blender (+Z in three.js after the Y-up export), about 1 unit tall.
- Clips: `idle`, `run`, `jump`, `land`. A game adds its own clips (one per action, never a reused pose) with `clip()`.
- Outfits are named per game in the `--outfit` branch at the end of the build section. Dora has nothing on her head unless the game names her headwear.
- Materials carry base colours only; the game shades them (toon ramp, outlines). Leave whiskers out of any outline pass.
- Keep every exported `.glb` well under Cloudflare's 25 MiB per-file limit; a figure is about 3.5 MB at the current subdivision.

## `chinchilla_look.py`

Finer detail for the figures, in stand-alone functions run in `chinchilla.py`'s namespace after the parts are made and before they are joined (Squall calls them from `squall_clips.py`): `look_eyes()` (bigger eyes with a pupil and two highlights), `look_limbs()` (arms that stand clear of the body, so a reach or a pull reads), `look_fluff()` (cheek tufts, a chin ruff, crown tufts and a fuller tail), `look_raincoat()` (hood folds, collar, toggles, pockets), `look_singlet()` (straps and neckline) and `look_towel()` (striped ends hanging down the chest). A figure with all of them is about 4.5 to 4.9 MB.

## `squall_block.py`

Builds Squall's HDB block kit (`public/art/squall/block.glb`): one facade module per kind of bay for the flats side and for the corridor side (`corr-window`, `corr-planter`, `corr-meter`, `corr-pipe`: the evening block's open corridors, washing on poles out over the railing), the corridor, void deck, roof, end walls, water tanks, bamboo poles, pegs, the grounds and the basket, and the estate below: rain trees and angsanas (trunks, plus canopies of painted leaf cards that the game sways in gusts), lamp posts, the void deck's running drain, puddles, a covered linkway, two cars, a bicycle and an 80s dragon playground in mosaic tiles. The louvre windows, vent blocks, bamboo and grounds are painted textures mapped onto their own UVs; the block pieces carry ambient occlusion baked in Cycles into a vertex colour attribute (`AO_SAMPLES`, default 96).

```sh
blender -b -P art/blender/squall_block.py -- --out public/art/squall/block.glb
```

## `squall_clips.py`

Squall's own clips for Dora and Enzo, run by `chinchilla.py` when it builds the `squall` outfit, one clip per state in `lib/squall-clips.ts`. Dora's hang, grab, catch and caught each have their own silhouette at gameplay size (arms straight up with the legs dangling; one arm reaching out with the cloth; a hug to the chest with a hop; a startled flail with the raincoat flaring), and Enzo has his own shove, haul, hand-in and cheer. Arms raised past the big head are stretched along the bone so they still read.

## `squall_crow.py`

Squall's house crow: a glossy black body with a grey hood and a heavy beak, rigged like the chinchillas (one skinned mesh), with fly, hop, peck, carry-peg (a peg held in the beak), flap-off and idle clips.

```sh
blender -b -P art/blender/squall_crow.py -- --out public/art/squall/crow.glb --preview /tmp/crow.png
```

## `painted_rig.py` and `painted_prep.py`: heroes made from paintings

Squall's Dora and Enzo are no longer built from spheres. Codex paints each four times (straight-on front, back, left and right, plain grey background); Hunyuan3D-2mv turns the four paintings into one mesh; `painted_rig.py` then:

- rescales the mesh to the old figure's height (0.99, feet on the ground, head centred) and voxel-remeshes it to a clean ~50k-face surface;
- moves the old rig's bones (taken from the previous `dora.glb`, so the clips come with it) onto the new mesh's shoulders, paws, ears, legs and tail, keeping each bone's direction and roll so every clip still means the same pose;
- skins it with automatic weights, then keeps the arms out of the jacket (arm weight fades in only past the shoulder), the head out of the chest, and the ear bones on the part of each ear that sticks out of the head, so a flopping ear never drags the scalp;
- bakes the four paintings into one 2048 texture (each surface takes the painting it faces most, aligned on the head; above the brow only the front and back paintings count, since the side views hide the far ear), with the tail filled in fur, and names the material `painted`.

```sh
python3 art/blender/painted_prep.py front.png v-front.png   # prints the bounding box and head band for views.json
blender -b -P art/blender/painted_rig.py -- shape.glb old-dora.glb views.json public/art/squall/dora.glb
```

`views.json` maps `front`, `back`, `left`, `right` to `[prepared image, prep output, weight]`, plus `_fur: {"rgb": [r, g, b]}` for the tail (Dora cream `[0.93, 0.86, 0.76]`, Enzo grey `[0.72, 0.73, 0.78]`). `_fur.mirror` (`POSITIVE_X` or `NEGATIVE_X`, with `mirror_above` as a share of the height) copies one half onto the other when the mesh comes back lopsided. `painted_prep.py` cuts the figure out of a background within 10 levels of the corners' grey, so pale grey fur next to it is kept. The scene uses the texture as is for a `painted` material.
