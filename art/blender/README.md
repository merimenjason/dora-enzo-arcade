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

## Jong (`/jong`)

```sh
blender -b -P art/blender/jong-build.py -- dora enzo lion set
```

`jong-build.py` runs the scripts below (and `chinchilla.py --outfit jong --fluff` for Dora and Enzo) with meshopt compression on, writing to `public/art/jong/`. Each figure comes out at about 1.85 MB and the set at about 0.36 MB; three.js loads them with `MeshoptDecoder`.

- `chinchilla.py --outfit jong --fluff`: red silk tunics with long sleeves (so raised paws reach the lion head), gold sash and cuffs, black trousers. The `jong-*` clips are one per action (ready, hop, leap, land, stumble, balance, bow, pluck, celebrate, blink, jaw and shake for Dora; ready, hop, lift, leap, land, stumble, balance, bow and celebrate for Enzo). Dora's arms stay raised in all of them. `--fluff` adds bigger glossy eyes with two highlights, puffier cheeks and a fuller tail; it is off by default so the other games keep their look.
- `jong-lion.py`: the lion, a big round head held above Dora. A forehead mirror, a horn, eyelids (`lid.L/R`), a jaw (`jaw`, with the `beard` under it), a fur crest (`crest`) and ears (`ear.L/R`) on bones, and a long scaled body cloth skinned to a chain of bones (`cloth.0` to `cloth.5`, then `tail` with its tuft) that the game bends from the head over Enzo's back every frame. Each cloth bone has hem bones (`hem.L.N`, `hem.R.N`) under the fringe, which the game swings on springs with the crest, beard and ears. Clips: `idle`, `blink`, `jaw`, `shake`, `roar`.
- `jong-set.py`: one `set.glb` of named pieces the game places itself: the slim pole shaft, cap and foot, a `brace` bar (no longer placed: the game dropped the braces), the `stage` platform with its pleated skirt, a shophouse `pillar`, a `lantern-string` of three lanterns, the mat, the shophouse facade, lanterns, the drum and cymbal, firecrackers, the lettuce gantry and the lettuce, and rope posts.
- three.js drops the dots from glTF names, so `arm.L` is `armL` in the game.

### Painted Dora, Enzo and lion face

The shipped `dora.glb`, `enzo.glb` and `lion.glb` are now made from Codex paintings, not from the scripts above (running `jong-build.py -- dora enzo lion` puts the ball-built ones back; build them first, since the painted ones take their bones and clips from them).

- Dora and Enzo: four paintings each in the Jong outfit, made into one mesh with Hunyuan3D-2mv and rigged onto the ball-built model's bones and `jong-*` clips with `painted_rig.py` (prep each painting with `painted_prep.py`; the steps and `views.json` are written up in the Squall branch's README, `_fur.rgb` is `[0.93, 0.86, 0.76]` for Dora and `[0.72, 0.73, 0.78]` for Enzo; run `painted_cleanback.py views.json` first so the back painting's own tail is taken out, from a Codex repaint `notail-<back>.png` when there is one (prompt in the Squall README), since `painted_rig.py` swaps the flat image-to-3D tail for a plump, smooth one, and cleans the pale rim off the ears and crown). The material is `painted`, and the scene keeps its texture.
- The lion: `painted_lion.py` takes a single front-on painting of the head, turned into a relief by Hunyuan3D, and sets it on the ball-built lion as the face (material `painted`, mapped flat from the painting). It folds the old front flat into a red silk wall just behind the relief and inside its outline (so no gap shows round the face from the side), drops the old ears, keeps the back of the head, cloth, tail and every clip, cuts the face open along the painted mouth so the jaw opens a gap onto a dark red `mouth`, and moves the eyes and lid bones out onto the painting's eye domes. It prints `EYE_X`, which must match `EYE_X` in `lib/jong-scene.ts` (the lash line on the lids).

```sh
blender -b -P art/blender/painted_rig.py -- dora-mv.glb old-dora.glb views-dora.json public/art/jong/dora.glb
blender -b -P art/blender/painted_lion.py -- old-lion.glb lion-shape.glb lion-front-prepped.png public/art/jong/lion.glb
```

## Durian Runtuh

The four Jong paintings of each chinchilla were repainted by Codex into orchard clothes, edge for edge, so the same image-to-3D shape is reused: `painted_rig.py` bakes the new paintings onto it and takes its clips from `chinchilla.py --outfit ubin`. One clip per action; `tests/durian-models.mjs` fails if a bone carries no skin.
