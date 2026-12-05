# Packet A-orchard: Orchard Road's models

06-12-2026. `public/art/skyline/orchard.glb` holds every Orchard model, built by `art/blender/skyline_orchard.py`. The tiles were painted by Codex (`art/skyline_orchard_paint.sh`) and cut to webp by `art/skyline_orchard_tex.py`. `tests/skyline-models-orchard.mjs` checks the result.

## What is in the glb

The names match `lib/skyline-district-orchard.ts` exactly (nodes, `lods` and `tex`), so the district file needs no change. Triangles are counted from the exported glb.

| Node | Tris | Far (`-lod1`) | Cap | How it was made |
| --- | ---: | ---: | ---: | --- |
| fort-canning | 696 | | 1500 | Hand-built: the hill (the dome solid), the Fort Gate on the road side (+z), brick walls, a path and a flagstaff |
| istana | 11682 | 3850 | 12000 / 4000 | Generated mesh (Hunyuan3D-2.1) on a hand-built lawn and drive, coloured from the Codex painting |
| istana-gate | 360 | | 400 | Hand-built: white piers, iron gates, gilt crest, sentry lodges in `istana-wall` |
| plaza-sing | 156 | | 600 | Hand-built, `plaza-sing` tile; the roof plant keeps off the pad |
| mandarin | 668 | | 900 | Hand-built, `mandarin` tile; red arcaded crown, gold spires round the rim, the middle open for the pad |
| tangs | 9812 | 3212 | 10000 / 3300 | Generated mesh (Hunyuan3D-2.1), coloured from the Codex painting |
| ngee-ann | 240 | | 1400 | Hand-built, `ngee-ann` tile; podium and two towers, roofs clear for the pads |
| xmas-tree | 2124 | 722 | 3000 / 1000 | Hand-built: three ragged tiers in `xmas-bulbs`, baubles, a light string, a star, presents |
| wisma | 108 | | 500 | Hand-built, `wisma-blue`, front bowed |
| paragon | 112 | | 500 | Hand-built, `paragon` tile, glass crown |
| ion | 768 | 288 | 4500 / 1500 | Hand-built: curved `ion-led` podium, wavy canopy, `glass-d` tower r 9 to 70 m |
| newton | 556 | | 600 | Hand-built: hip roof in `hawker-roof` with a flat top for the pad, stalls, tables |
| light-arch | 760 | | 800 | Hand-built: garland legs at z ±9 (`xmas-bulbs`), a garland arch to 14 m, gold frame, bulbs, star |

The whole glb is 36,114 triangles (28,042 at LOD0), well under the 70k budget, and 1.55 MB. The tiles take 0.4 MB by day and 0.6 MB by night. Each of the 8 tiles has a day webp and a night webp plus a `-lit` webp. `ion-led` is 1024 px; the others are 512 px.

## The generated meshes

- **Space:** `tencent/Hunyuan3D-2.1`, called with gradio_client.
- **Inputs:** the Codex paintings `painted-istana.png` and `painted-tangs.png`.
- **`/generation_all` failed** with "exceeded your free ZeroGPU quota (270s requested vs. 191s left)". `/shape_generation` was used instead, with these settings: steps 30, guidance 5.0, seed 1234, octree 256, remove background on, chunks 8000.
  - It returns an untextured mesh, so the colour comes from projecting the same painting back onto the mesh, as `skyline_landmarks.py` does: the camera is found by silhouette match, then the painting is projected with a depth test and mirror twins and baked to an albedo that is embedded in the glb.
  - Istana painting camera: yaw 20, pitch 7, IoU 0.94.
  - Tangs painting camera: yaw 80, pitch 6, IoU 0.64. The painting shows Tangs from the side, so the tower's back is filled from the nearest seen colour; it reads fine in game.
- **Shape files:** they are not committed (about 0.5M triangles each). Rebuilding needs them, passed with `--from-mesh`; the script stops with a message without them.
  - Istana: SHA-256 `e6876b48d3c09f59f73e3a9e97715dd57b1ce67abd9ba8c8dd1015ba85907cbc`
  - Tangs: SHA-256 `07531b5ada41dd4f8df9dbd074c098a2cbf948d3965678999b63fc20f08527d9`

## For packet I: solids that fit the generated two

The district file's solids for these two are guesses from before the meshes existed. Measured from the glb, in local three.js metres (node at the origin, yaw 0, front +z toward the road):

- **tangs:** the tower is not centred over the podium. It stands at the back left, as in the painting and as the real Marriott does to the store.
  - Its shaft spans x -12.5..-2.1, z -10.4..-0.8 from the podium roof to 34 m.
  - The pagoda roof spans x -10.7..-3.9, z -8.9..-2.3 from 34 to 40 m.
  - Suggested solids:
    - tower box centred at (-7.3, -5.6), 10.4 by 9.6, from 0 to 34;
    - roof cylinder r 4 at the same centre, from 34 to 40;
    - podium unchanged: 28 by 22 to 12 (its roofs reach 13 to 14 at the ridges).
  - The current 18 by 18 centred tower and centred cylinder leave a big invisible wall in front of the tower, over the store's front roof.
- **istana:** the cupola tower spans x -3.8..2.7, z -0.4..5.6 above 16 m, to 22.5 m.
  - The district's tower box (x -4..4, z -4..4, h 22) is about 2.5 m too far back.
  - Suggested: x -4..3, z -1..6 (world x -429..-422, z -406..-399), height 22.5.
  - The main box (34 by 20, h 14) fits.

## For packet S or I: night

The night tiles work as they are. The `ion-led` front, the arches' and tree's `xmas-bulbs` garlands and the Mandarin's windows all glow from their `-lit` maps, and the `c-light` bulbs and stars glow by day and night. Glow cards for the arches and the tree's star (the bloom the old districts' landmarks get) would add to it, but they belong to NightScene, which is not mine.

## Checked in game

`ready: true` was set locally only; that flip is not committed. Free Flight was run on the dev server on Metal, muted, at 1280 by 720, while other agents were loading the machine.

- **Views:** front, quarter, down the road and far, by day and by night.
- **Frame rate:** 30 to 59 fps. The lowest views look back over the whole core city from Orchard's east edge (570 draw calls). Views over Orchard alone run 45 to 59 fps.
- **Page errors:** none.
- **What the views showed:** the road's eight arches stand over the road with their legs at its edges.
- **Checked against the data, not just by eye:** every token and cat spot in the district file sits on or just off its model.
  - ION: the top of the tower (70 to 71 m); its cat 1.5 m in front of the LED front.
  - The tree: inside the star (18 to 22 m).
  - The Istana: 2 m over the cupola.
  - The Mandarin: inside the open crown; its cat at the crown's rim.
  - Fort Canning: in the gate's passage.
  - Newton: over the roof.
