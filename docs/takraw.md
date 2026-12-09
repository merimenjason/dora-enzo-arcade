# Takraw

Built 09-12-2026. Route `/takraw`, game 130. Action sepak takraw, three a side, at Toa Payoh CC under the floodlights, seen from behind our baseline like a tennis broadcast. Keyboard or gamepad, for desktop.

Ported from a plain-HTML prototype (one `game.js`, `data.js`, `style.css` and `img/`). The engine is that prototype's simulation moved line for line into a closure, with `Math.random` replaced by a seeded mulberry32. Every timing, number and piece of AI is unchanged. Two later additions (09-12-2026: the extra poses and the stats sheet) only pick pictures and count events, never draw from the random stream; the point logs for three seeds a club still match the port's byte for byte. A differential run is described under **Tests**: one shared random stream drove the prototype in Chromium and the port in Node, and both gave identical point logs for all seven clubs.

## Rules

- Each side has three players and up to three touches: receive, set, then spike or kick over. We control one of Dora (spiker, at the net), Enzo (setter) and the chosen teammate (back), and control passes to whoever the ball is coming to.
- When a ball is coming to us, a white ring marks where it lands and a gold ring shrinks onto it. Run into the ring and press Space as they meet.
  - The window is ±0.20 s with assist on and ±0.14 s with it off. Mueller tape adds 0.025 s a level.
  - Within ±0.05 s is perfect.
  - Reach is 0.8 m, plus extra for digs.
  - Too early, too late or out of reach is a miss, and the miss is named.
- Hold ← or → as Dora spikes or a serve goes up to aim it, ↓ for a soft drop and ↑ to go deep.
- On our set (the second touch), hold ↑ for a **high set** or ↓ for a **quick set**; nothing held is the normal set, unchanged. `SETS` holds the numbers: the time to Dora's spike (1.05 s normal, 1.45 s high, 0.75 s quick), the ball's peak, and multipliers on the blockers' read (high 1.25, quick 0.45), their stuff (quick 0.8) and their dig odds against the spike (high 0.8). The first set of each match puts the choice in the ticker. A casual bot that just plays (holding arrows only to run) picked a non-normal set 5 times in about 1,690 sets. Bots that always set high or always quick both still beat the first six clubs: quick set did best against the Macaques and Pangolins (21–6.9 and 21–4.9, against 21–9.3 and 21–9.0 with the normal set) and worst against the Otters and Mousedeer; high set did best against the Pangolins (21–7.0) and was worse elsewhere for a bot that never needs the extra time.
- **Gamepad**: any standard-mapping pad. `padCodes` in the engine turns it into keys: the left stick (past half-way) or the D-pad are the arrows, A is Space, B is Back and Start is Esc. The page polls it every frame and sends each change through the keyboard's own handlers, so aiming, soft drops and set choice work the same way. On a menu, dialogue, result or pause screen, the stick moves the focus between buttons, A presses the focused one and B presses Back, Skip or Menu.
- When the rivals set up a spike, a red lane lights up. Move Dora into it and press Space as the lane by the net turns gold to block. Some clubs fake the lane or switch it late.
- Each perfect kick fills the Sepak meter. A full meter (5) turns Dora's next spike into the Gunting scissor kick, which is far harder to return.
- A match goes to 21. The team that scores serves, you must win by two, and the cap is 25. We serve first: Enzo tosses and the back player kicks, and a serve not played is a fault.
- Coins:
  - 2 for each of our points;
  - a win adds 10 in a quick match, 25 in the story's first season or 35 in season two;
  - a loss adds 5.

## Modes

- **Night league** (story): seven clubs, one a week. Each week opens when the one before is beaten. There is dialogue before the match (the twist is on its last line) and after a win or loss, and beating the Bangkok Tokay Geckos the first time plays the finale.
  - Monitors: a wall at the net.
  - Otters: two hitters.
  - Macaques: fake lanes.
  - Hornbills: steep serves and headers.
  - Mousedeer: late lane switches.
  - Pangolins: dig everything.
  - Geckos: the final.

  **Season two** opens once the Geckos are beaten, and the league screen then shows it first. The same seven clubs come back one a week, sharper, each mixing tricks season one already taught; no new rules. `SEASON2` in `lib/takraw-data.ts` builds them from `CLUBS` with an id ending in `2`, so wins and bests are kept apart, and `chapterOpen` walks one ladder over both seasons (`ALL_CLUBS`). Old saves load unchanged.
  - Monitors: the wall, and now they dig the corners too.
  - Otters: two hitters and fake lanes.
  - Macaques: more fakes, and the lane can switch again.
  - Hornbills: steep serves, and either bird can head it.
  - Mousedeer: faster, with more soft drops.
  - Pangolins: dig everything and wall the middle.
  - Geckos: the rematch, with stickier blocks, more fakes and fewer errors.
- **Training with Cikgu Salleh**: six drills of three passes each (receive, run to it, spike, aim, block, serve). Finishing all six by playing them pays 15 coins once. Skipping gives nothing.
- **Quick match**: any club, at any time.

## Kit and teammates

- **Shoes**:
  - Bata (free);
  - Asics (30 coins), which must be bought before Mizuno;
  - Mizuno (70 coins).

  Better shoes run faster and jump higher. Shoes bought once can be worn again for free.
- **Upgrades**, three levels each:
  - McDavid knee guards (15/30/50): bigger dig window and reach;
  - Mueller ankle tape (10/25/45): wider timing window;
  - Marathon competition ball (20/40/70): faster spikes and a quicker meter.
- **Teammates**:
  - Tupai: sharp serves;
  - Kopi: wider block;
  - Mochi: bigger dig window;
  - Lulu: sets land on Dora's spot;
  - Ah Boon the capybara: wider block, but a slightly slower team.

  A swap during a match waits for the next rally.
- **Settings**: assist, sound, replays, and Reset. Reset needs a second click, and it erases progress and kit but not settings.

## Poses

Each of the 14 sprite sets (Dora, Enzo, five teammates, seven clubs) has 15 poses, listed in `POSES`: `ready`, a four-frame run (`run1` to `run4`, a frame every 0.3 m), `kick` (receive), `serve`, `set` (the second touch), `land` (0.16 s after any jump), `spike`, `block`, `dig`, `cheer`, `sad` and `head` (the header clubs use it for sets and steep serves). Enzo also has `toss`, for the ball he tosses to our server (`EXTRA_POSES`). They were painted by Codex as strips with the ready pose first, which sets the scale (420 px tall) and is then dropped. `tests/takraw.mjs` checks every file exists and that a bot match shows every new pose on both sides.

## Match stats

`G.st` counts our touches, perfect touches, digs and missed kicks, our winning shots by kind (kills, soft drops, aces, stuff blocks, Gunting) and the longest rally, in touches by both sides, blocks included. The result screen shows them beside the club's bests from the save (`bests`, per club: winning margin, longest rally, perfect touches), and the `result` event names the bests a match improved. The first match against a club sets the bests without calling them new. `bests` was added to `takraw-save-1` without bumping the key: `parseSave` validates it field by field (unknown clubs dropped, numbers clamped), older saves load with no bests, and Reset clears them.

Points earn a slow-motion replay, unless replays are off or the system asks for reduced motion. `replayOf` in the engine picks it, first match wins: a perfect dig of their spike in the last 8 s (from 0.6 s before the dig, labelled *Great dig*, or *Great dig, then the point* when it led to our winner); the Gunting; a kill off three perfect touches in a row (*Perfect chain*, from 2.6 s back); a kill, ace or stuff block (the last 110 frames, as before); otherwise any rally of 8 touches or more (*Long rally*, the last 2.6 s). The `replay` event carries the start time and the label, and the page plays the recorded views from there: at most 300 frames (the history is 600, 10 s deep), at 0.35× for short clips and up to 0.8× for long ones, so none runs much past 6 s. Space or a click skips the replay. Over 21 casual-bot matches (623 points) about 73% of points earned a replay, against about 60% before; the new ones are perfect digs on lost points and long rallies.

## Code

- `lib/takraw-game.ts`: the engine, a closure around one match world. It has no DOM, a fixed 1/120 s step and a seeded RNG, and it emits events (`sfx`, `save`, `hud`, `replay`, `result`, `drill*`) that the page drains. `parseSave` validates `takraw-save-1` field by field: wrong types fall back to the defaults, numbers are clamped, and you can't wear shoes you haven't bought.
- `lib/takraw-data.ts`: teammates, shoes, upgrades, clubs, the story, drills and Uncle Lim's commentary.
- `lib/takraw-scene.ts`: Canvas 2D drawing of the court, net, painted sprites, ball trail, rings, lanes and effects.
- `app/takraw/page.tsx`: input, the loop, overlays, the HUD, saving, replays and the side panel. `app/takraw/sound.ts` is the WebAudio synth. `app/takraw/takraw.css` is scoped under `.tk-root`, so the arcade's global `p` and `button` styles don't reach in.
- Painted art (Codex) is in `public/takraw/`.
- Test hooks:
  - `window.__tk()` reads the game;
  - `window.__tkBot` runs at the start of every sim step;
  - `?speed=N` (0.25–8) runs the clock faster.

## Tests

- `npm run test:takraw` runs `tests/takraw.mjs`, the rules suite: scoring, the serve, win by two, the cap, coins, story progress, the save loader, the kit shop, drills passing and failing, and determinism. It then runs a quick bot sweep.
- `npm run bot:takraw` runs `tests/takraw-bot.mjs`, with eight seeds a club by default. It uses the prototype's human-like bot: reaction delay, timing noise and position noise, plus a late block against fakes.
  - The casual bot beats the first six clubs.
  - The Geckos are close.
  - An idle player loses about 0–21.

  The thresholds are enforced. With `--season2` it plays season two instead, with the same thresholds: the Geckos rematch must stay close.
- `node tests/e2e/takraw.mjs`, with `npm run dev` running, clicks every button and mode in muted Chromium. It also checks that text is readable and that fonts and images load.

Casual-bot means over 30 seeds at the port:

| Club | Score | Wins |
|---|---|---|
| Monitors | 21–4.7 | 30/30 |
| Otters | 21–6.8 | 30/30 |
| Macaques | 21–8.8 | 30/30 |
| Hornbills | 21–7.8 | 30/30 |
| Mousedeer | 21–7.7 | 30/30 |
| Pangolins | 21–8.7 | 30/30 |
| Geckos | 20.6–14.7 | 27/30 |

The prototype's baseline was the same.

Season two, casual bot, eight seeds a club (09-12-2026): every club from the Monitors to the Pangolins won 8/8, conceding a mean of 5.6 to 10.6 points against 5.9 to 8.3 in season one. The Geckos rematch went 5/8 at 18.5–19.6, against 7/8 at 20.9–14.1 in season one. The good bot won all 56.
