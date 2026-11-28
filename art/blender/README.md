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

`jong-build.py` runs the scripts below (and `chinchilla.py --outfit jong` for Dora and Enzo) with meshopt compression on, writing to `public/art/jong/`. Each figure comes out at about 1.7 MB; three.js loads them with `MeshoptDecoder`.

- `chinchilla.py --outfit jong`: red silk tunics with long sleeves (so raised paws reach the lion head), gold sash and cuffs, black trousers. The `jong-*` clips are one per action (ready, hop, leap, land, stumble, balance, bow, pluck, celebrate, blink, jaw and shake for Dora; ready, hop, lift, leap, land, stumble, balance, bow and celebrate for Enzo). Dora's arms stay raised in all of them.
- `jong-lion.py`: the lion. A head with a forehead mirror, a horn, eyelids (`lid.L/R`), a jaw (`jaw`) and ears on bones, and a fringed body cloth skinned to a chain of bones (`cloth.0` to `cloth.5`, then `tail`) that the game bends from the head to Enzo's back every frame. Clips: `idle`, `blink`, `jaw`, `shake`, `roar`.
- `jong-set.py`: one `set.glb` of named pieces the game places itself: the pole shaft, cap and foot, the mat, the shophouse facade, lanterns, the drum and cymbal, firecrackers, the lettuce gantry and the lettuce, and rope posts.
- three.js drops the dots from glTF names, so `arm.L` is `armL` in the game.
