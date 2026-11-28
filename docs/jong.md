# Jong

## For the owner

This branch (`claude/jong`) has no pull request. Jong is not on the arcade menu and not in the README count.

- **Play:** run `npm run dev` and open http://localhost:3032/jong (or `/jong` on whatever port the dev server uses).
- **Stage picker:** the start card lists the three stages. A stage opens once you clear the one before it. Pick one with A/D or the arrow keys, or click it. To open all three straight away, run this in the browser console, then reload:
  `localStorage.setItem('jong-v2', JSON.stringify({ v: 2, assist: true, twoP: false, muted: false, plays: 1, stage: 0, unlocked: 3, stages: [] }))`
- **Known rough edges:**
  - The lettuce can sit near the top edge of the frame as the lion reaches for it.
  - When the lion chews, the leaves spray mostly upward.
  - Under evening tone mapping, the gold reads slightly pale.
  - The first-timer replay bot scores about 52 to 55 on the shop. Its timing depends on how busy the machine is.

## How to play

Dora is the lion's head and Enzo is the tail. Dance from pole to pole on the drum beat, keep the crowd cheering, then pluck the lettuce from its string.

| Key | What it does |
| --- | --- |
| A / W / D (or arrows) | pick the next pole: left, ahead, right |
| Space | jump on the drum beat (Dora) |
| Enter | lift for a big leap (Enzo, in two-player mode) |
| Q / E / S | show off: blink, snap the jaw, shake the head |
| Esc or P | pause |
| R | restart |
| M | sound on or off |
| T (start card) | timing wide (assist) or strict |

The small inset at the bottom right shows the poles you can jump to next, each labelled with its key and height. Tall poles and long gaps are big leaps; with two players, Enzo has to press Enter on the same beat.

## Stages

1. **The shop opening**: Joo Chiat Road, afternoon.
2. **The lunchtime show**: a void deck in Tampines, at noon. The drum is a little faster.
3. **The evening finale**: Joo Chiat Road after dark, under lanterns and fireworks. This is the fastest drum.

## Scoring (cheer)

You start each dance on 30 cheer.

| What you do | Cheer |
| --- | --- |
| Hop on the beat | +5 (perfect), +2 (good) |
| Big leap on the beat | +8 (perfect), +4 (good) |
| Show-off on the beat | +3; nothing if you repeat the same move again and again |
| Answer the crowd's call (the yellow banner) | +7 |
| Shake the head at firecrackers (S) | +8 |
| Pluck the lettuce | +10, plus the jump grade |
| Snap the jaw on the beat while chewing | +4 |
| Stumble (too early, too late, or out of sync with Enzo) | -12 |
| Startled by firecrackers you didn't shake off | -6 |
| A wobbly pole | -5 |
| Standing still too long | -2 |

Stars: 80 cheer or more earns three lanterns, 55 or more earns two, and anything lower earns one. Your best score for each stage is saved in the browser.

## Rebuilding the models

The figures, the lion and the set are built headless in Blender, and the game loads them from `public/art/jong/`:

```sh
blender -b -P art/blender/jong-build.py -- dora enzo lion set
```

See `art/blender/README.md` for what each script builds and the bone and clip names. The painted art (backdrops, results cards, void deck textures and firework sheets) was made with Codex. Its prompts are in the art jobs list kept outside this repo.

## Tests

- `npm run test:jong`: the game rules.
- `npm run bot:jong`: bot dances.
- `BASE_URL=http://localhost:3032 node tests/e2e/jong.mjs`: the browser e2e. It covers every key, readable text and popups, banners that never overlap, and the camera keeping the choices in view.
