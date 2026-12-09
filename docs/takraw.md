# Takraw

Built 09-12-2026. Route `/takraw`, game 130. Action sepak takraw, three a side, at Toa Payoh CC under the floodlights, seen from behind our baseline like a tennis broadcast. Keyboard only, for desktop.

Ported from a plain-HTML prototype (one `game.js`, `data.js`, `style.css` and `img/`). The engine is that prototype's simulation moved line for line into a closure, with `Math.random` replaced by a seeded mulberry32. Every timing, number and piece of AI is unchanged. A differential run is described under **Tests**: one shared random stream drove the prototype in Chromium and the port in Node, and both gave identical point logs for all seven clubs.

## Rules

- Each side has three players and up to three touches: receive, set, then spike or kick over. We control one of Dora (spiker, at the net), Enzo (setter) and the chosen teammate (back), and control passes to whoever the ball is coming to.
- When a ball is coming to us, a white ring marks where it lands and a gold ring shrinks onto it. Run into the ring and press Space as they meet.
  - The window is ±0.20 s with assist on and ±0.14 s with it off. Mueller tape adds 0.025 s a level.
  - Within ±0.05 s is perfect.
  - Reach is 0.8 m, plus extra for digs.
  - Too early, too late or out of reach is a miss, and the miss is named.
- Hold ← or → as Dora spikes or a serve goes up to aim it, ↓ for a soft drop and ↑ to go deep.
- When the rivals set up a spike, a red lane lights up. Move Dora into it and press Space as the lane by the net turns gold to block. Some clubs fake the lane or switch it late.
- Each perfect kick fills the Sepak meter. A full meter (5) turns Dora's next spike into the Gunting scissor kick, which is far harder to return.
- A match goes to 21. The team that scores serves, you must win by two, and the cap is 25. We serve first: Enzo tosses and the back player kicks, and a serve not played is a fault.
- Coins:
  - 2 for each of our points;
  - a win adds 10 in a quick match or 25 in the story;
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

Kills, aces, blocks and Gunting get a slow-motion replay of the last 110 frames, unless replays are off or the system asks for reduced motion. Space or a click skips the replay.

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

  The thresholds are enforced.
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
