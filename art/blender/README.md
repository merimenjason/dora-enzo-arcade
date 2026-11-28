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

Builds Squall's HDB block kit (`public/art/squall/block.glb`): one facade module per kind of bay, the corridor, void deck, roof, end walls, water tanks, bamboo poles, pegs, the grounds, trees and lamp posts, crows and the basket. The louvre windows, vent blocks, bamboo and grounds are painted textures mapped onto their own UVs; the block pieces carry ambient occlusion baked in Cycles into a vertex colour attribute (`AO_SAMPLES`, default 96).

```sh
blender -b -P art/blender/squall_block.py -- --out public/art/squall/block.glb
```
