# Jong

## For the owner

This branch (`claude/jong`) has no pull request. Jong is not on the arcade menu and not in the README count.

- **Play:** run `npm run dev` and open http://localhost:3032/jong (or `/jong` on whatever port the dev server uses).
- **Stage picker:** the start card lists the three stages. A stage opens once you clear the one before it. Pick one with A/D or the arrow keys, or click it. To open all three straight away, run this in the browser console, then reload:
  `localStorage.setItem('jong-v3', JSON.stringify({ v: 3, assist: true, twoP: false, muted: false, plays: 1, stage: 0, unlocked: 3, stages: [] }))`
- **Known rough edges:**
  - The lion is small at the start of a line, when the lettuce is farthest away, and grows as it gets there.
  - Under evening tone mapping, the gold reads slightly pale.

## How to play

Dora is the lion's head and Enzo is the tail. Dance along one line of poles on the drum beat, left to right, and grab the lettuce at the end. A ring closes on the next pole on each beat, with the key to press inside it; the line beside it says what to do, and the verdict under it says early or late.

| Key | What it does |
| --- | --- |
| Space | jump on the drum beat; on the last pole, grab the lettuce |
| E (stages 2 and 3) | answer the crowd's call or the firecrackers, on the beat |
| Enter (two players) | Enzo's lift, together with Space on a big leap |
| Esc or P | pause |
| R | restart |
| M | sound on or off |
| T (start card) | timing wide (assist) or strict |
| 1 / 2 (start card) | one player or two |

A call or a string of firecrackers is the only instruction while it is up. It stays until E answers it, and Space does nothing until then. A press off the beat is a stumble on the same pole, never a fall.

## Stages

1. **The shop opening**: Joo Chiat Road, afternoon. Space only, 8 poles.
2. **The lunchtime show**: a void deck in Tampines, at noon. Adds the crowd's calls; 9 poles and a slightly faster drum.
3. **The evening finale**: Joo Chiat Road after dark. Adds firecrackers; 10 poles and the fastest drum.

## Scoring

Points only go up.

| What you do | Points |
| --- | --- |
| A press on the beat (jump, answer or lettuce) | 3 (perfect), 2 (good) |
| From the third good press in a row | +1 each |
| A press right after a stumble | 1 |
| A stumble | 0, and the row starts again |

The three lanterns at the top fill at 35%, 60% and 85% of the stage's best possible score, and the results card shows the same three. The best score for each stage is saved in the browser under `jong-v3`; opened stages and settings from a `jong-v2` save are carried over, but its scores are not, as they were counted differently.

## Rebuilding the models

The figures, the lion and the set are built headless in Blender, and the game loads them from `public/art/jong/`:

```sh
blender -b -P art/blender/jong-build.py -- dora enzo lion set
```

See `art/blender/README.md` for what each script builds and the bone and clip names. The painted art (backdrops, results cards, void deck textures and firework sheets) was made with Codex. Its prompts are in the art jobs list kept outside this repo.

## Tests

- `npm run test:jong`: the game rules.
- `npm run bot:jong`: bot dances.
- `BASE_URL=http://localhost:3032 node tests/e2e/jong.mjs`: the browser e2e. It plays every stage through with real keys and checks the fixed camera, that nothing covers the lion, and that the cue and verdict are readable and never on the lion.
