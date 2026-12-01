# Squall

Preview game at `/squall`; not in the arcade menu or the README count. `npm run dev`, then open http://localhost:3031/squall (or whatever port the dev server uses).

## How to play

Rain is sweeping along an HDB block from the left. Dora climbs the outside; pulling level with washing takes it (four at most), and reaching Enzo's lit window hands it to him. Only washing handed in counts. The green marker shows the hold the next key reaches.

| Key | What it does |
| --- | --- |
| Arrow keys or WASD | to the next hold that way: step, climb or hop |
| Space (stages 2 and 4) | the long jump between two blocks, when the marker says Space |
| P or Esc | pause (R again, Q stages) |
| M | sound |
| T (start card) | assist: slower rain, and handing in from any hold next to Enzo |

## Stages

Each opens with a star on the one before: 1 climb, grab, hand in; 2 the long jump; 3 gusts shake washing loose (be under it; on the ground it can still be picked up); 4 crows steal washing (a mark shows where one will land; go near, full arms or not, to shoo it).

## Where things are

- `lib/squall-game.ts`: the rules. `plan` alone decides where a key leads; the keys, the marker and the bots all ask it.
- `lib/squall-scene.ts`: the drawing. `lib/squall-ai.ts`: the bots. `lib/squall-save.ts`: the save, `squall-v3`.
- `npm run test:squall`, `npm run bot:squall`, `npm run test:e2e:squall`.
