# Merlion on Leave

Compile the engine for its tests (from the repository root):

```
npx tsc lib/merlion-game.ts lib/merlion-boards.ts lib/merlion-lines.ts --target es2022 --module es2022 --moduleResolution bundler --outDir .checks --skipLibCheck --strict
```

Then:

```
node tests/merlion.mjs                 # the rules and the casual bot, about a minute
node tests/merlion-bot.mjs 4           # how long each line of the form takes a casual player
npm run dev                            # in another terminal, for the next one
node tests/e2e/merlion.mjs             # every key and button, muted, about a minute (SHOTS=<dir>, SIZE=1920x1080, WEBGL=1)
```

`.checks/` is compiled output and is not committed.

Status on 29-12-2026: a slice of three stops and twenty-five jobs, painted, with twenty-one spoken lines. In the arcade menu since 29-12-2026.

## The game

The Merlion has spouted since 15 September 1972 without a day off. Its leave is approved. It hops off its plinth with Dora
and Enzo on its head and does what it has been looking at for fifty-four years.

- **Hop**: WASD or the arrow keys. The hop starts on the tick the key goes down, goes exactly that way and never slides. It
  weighs seventy tonnes when it lands: a ring runs out through the ground and throws up everything it passes.
- **Spout**: hold the mouse to hose where you point, or hold Space to hose whatever is in front. A short breath comes first
  (the cheeks fill). Water sent at something that wants washing finds it. Water on a loose toy lifts it; it then hangs over
  the spot you point at and comes down there when you let go.
- Esc or P pauses, M mutes. A gamepad works (left stick, right stick to aim, trigger).

Nothing breaks and nobody can lose. Toys land, right themselves and walk home; everybody is an animal, and everybody has an
umbrella.

Every job uses the jet or the tail in its own way (`use` in `STOPS`), and no two in a row may share one: a test checks it.

| Stop | Jobs on the leave form, in order |
| --- | --- |
| Marina Bay | hop off the plinth; sweep the tourists until eight umbrellas open; carry the broken-down bus to the tai chi lawn; hop the steps Auntie Mei calls; lift a wedding couple onto the Fullerton's roof; flick tissue packets off the tables at Lau Pa Sat (and thump a sleeping cat awake); rinse the Esplanade; lead the Merlion Cub, which copies each hop one beat later, through four puddles and home; push over the first of a long row of shared bikes and watch the rest go; bounce durians into a lorry; stand still for one photo; fill the pool on Marina Bay Sands from the ground; hose a football into a goal three times; block a zebra crossing for six otters; push the Flyer until it rolls away |
| East Coast Park | drink the sea; put out four barbecue pits and shoot down the sparks; drop the lid on the satay uncle's oil fire; shake coconuts out of palms; paint a wet slide for the otters (and Enzo); fill three tubs exactly to the line; get past Officer Lim to the jetty: freeze when he turns round, spout when he asks for a fountain, ignore his false goodbye, then be the tap he is testing; being seen means a ride back on his trolley; push the giant duck ashore with waves |
| The Haze | hose holes in it, find it behind three landmarks, then spray it in the mouth when it breathes in, or be blown back while it grows; it sneezes, cries and rains itself out; a rainbow lands |

At East Coast Park and in the Haze there is a tank: it drinks when it stands in water.

"Just hop about", and "Stay on leave" at the end, are both places with no jobs. A signed stop on each map leads to the other.
Twenty silly things are counted in every mode and kept in the save, and the form shows the one you are nearest to.

## Files

| File | What it holds |
| --- | --- |
| `lib/merlion-game.ts` | the rules: seeded, no DOM, 60 ticks a second. `step(input)` returns what happened |
| `lib/merlion-boards.ts` | the two boards as data: paths, solids, trees, water, toys, and where each job happens |
| `lib/merlion-lines.ts` | every spoken line and the silly things |
| `lib/merlion-scene.ts`, `merlion-toys.ts`, `merlion-water.ts` | the drawing (three.js WebGPU and TSL) |
| `lib/merlion-figures.ts` | the Merlion, Dora and Enzo: shapes, stone and fur, and the shader that bends, puffs and squashes them |
| `lib/merlion-town.ts` | trees, palms, building fronts, the eight towers, Lau Pa Sat, the shoreline, the painted backdrop, the plants at the picture's edge, the small rainbow in the spray |
| `lib/merlion-haze.ts` | the Haze: its painted puffs, and its face, which is one soft picture drawn by a shader |
| `app/merlion/` | the page, the stationery, and the sound (synthesised, except the spoken lines) |
| `public/merlion/` | `statue.bin`, `cub.bin`, `chinchilla.bin` (sculpted in Blender, own small format, read in `merlion-figures.ts`), painted textures, faces, cards and stamps, `voices.mp3`, and landmark models |

`window.__merlion()` gives `{ game, scene, manual, step(n, input), frame() }`. The save is `merlion-v1` in local storage.

## Numbers worth knowing before changing them

- One hop is 26 ticks (22 in the air, 5 on the ground, the first tick of a hop counted in both). The music is written at one beat per 26 ticks, so
  holding a key down makes the statue the bass drum. Change one and change the other (`BEAT` in `sound.ts`).
- Each jet slug aimed at a wanted target is marked `sure` and passes through solids and toys. Without that the Esplanade's
  own flank stops the water and a player gets stuck on the last splat.
- With no pointer, aim prefers what is in front, but after 24 ticks of standing or spouting it takes the nearest target in any
  direction. Without that, Space alone can stall.
- `where()` is the marker, `ring()` the circle on the floor, `dials()` the gauges over fires, tubs and the Haze's mouth. The
  page only draws what these say, so a new job needs no new page code.
- A bubble counts Dora's and Enzo's faces among the things it may not cover, the speaker's own included.
- Something carried hangs over the point on the ground under the pointer, not at the pointer's depth, and its speed is capped.
  Without the cap a bus or a bride leaves the city.
- A job's own toy that lands out of reach bounces back once (`toss`). Before that, about one game in fifteen could not be
  finished.
- While the water is on, the camera holds its zoom, tilt and offset and moves only when the statue hops (`latch`).
- Turning to face the player when idle is only drawing (`yaw` in the scene); aiming uses `m.dir`.
- Only toys the camera can see are put in the crowd buffers (`seen`), which cut the
  frame from about 17 to 11 ms on the graphics chip at 1920x1080. A pixel ratio of 1.5 costs
  about 8 ms more, so `pace()` steps it down when frames are missed. `warm()` draws everything once behind the loading
  card, on camera or not; without that the first seconds of play stall by 50 to 130 ms at a time.
- A first-ever visit builds about 170 shaders, and a machine only does that once, so a stall there never shows on a second
  load. `warm()` asks for them all at once (through three's private `_pipelines`: check it when three is upgraded; without it
  the load is only slower), then waits for the graphics card and for four frames on time before the page says ready. Before
  that the first scene could freeze for 16 seconds or more. To test it, change a constant in every shader as it is made.
- In the Haze and in wide shots the shadows and the mirror are redrawn on alternate frames (`half`, `tick`).
- Compare frame rates only with the Mac out of Low Power Mode (`pmset -g | grep lowpower`): in it a build that
  otherwise holds 60 dropped to between 43 and 57 on WebGL.
- The spot under the pointer when the button goes down is fixed to the world and is what gets wet; the picture may not slide
  while the water is on. Check both with a real pointer after touching the camera, the aim or the Merlion's mouth (`MOUTH`).
- Between jobs, when nobody has touched a key, a button or the pointer for five seconds, the camera drifts up to 0.4 radians
  round the statue (`swing`), to a side where the statue does not cover the next target, or not at all. Movement stays on the world's axes, so it swings back on the first input; a press freezes it
  where it is (it is part of what `latch` holds). Check it with `HOW=swing` style presses: the picture may not slide.
- The bay's paving and road are wet all the time (`film` in the ground material); that is only drawing. `g.wet` is still
  what the player has sprayed, and at East Coast Park it must stay the only shiny thing on the sand, because the slide needs it.
- `sky()` sets the sun, sky, fog and grade every frame and `camera()` moves the sun with the view: change the light there,
  not in `build()`. Only what is far behind the statue is blurred (`uFocus` is a distance).
- The plants at the picture's edge hang from the camera, not from the city. `edges()` takes them away while a target, a speaker
  or the pointer is near.
- `board()` must keep drawing the same number of random numbers (`r()`), or the puddles move and with them the rules.
- The cleared patches of the Haze are a small map in screen space (`clear()`), used after the scene is drawn.
- The end card waits for `over`, which is set only when the last line of the ending has gone.
- `VOICED` says where each spoken line sits in `voices.mp3`. Its keys must match the line on screen exactly. A bubble stays up
  as long as its voice, one voice plays at a time, the music drops under it, and it stops when its bubble does. Without the
  file everybody babbles.
- Toy crowds in the scene are interleaved buffers of 20 floats. Switch boards only through `draw`, never between frames.
