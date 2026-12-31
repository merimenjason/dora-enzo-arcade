# Crown of the Gasing (`/crown-of-the-gasing`)

Game 160 in Dora & Enzo’s Arcade — a handcrafted 3D Three.js spinning-top (*gasing*) arena dueler and modular Top Forge set across seven miniature Singapore craft dioramas.

## Core loop

1. **Whip-Launch:** Aim into the concave bowl, hold `Space` or Left-Click to wind Enzo’s silk whip-cord, and release inside the **Golden Sweet-Spot** for a **Perfect Whip** (`100%` starting RPM + Spin Surge).
2. **Carve & Clash:** Tilt Dora’s top (`WASD` / Arrow keys / virtual joystick) across the curved bowl. Carving downhill converts gravitational drop into RPM acceleration.
3. **Burst Dash & Clang Counter (`Space` / Left-Click):** Spend a burst of spin to surge into rivals, steal RPM, and shove them toward the open rim chutes for an instant **Ring-Out KO**. Dashing directly into a boss’s red telegraph wind-up or lunge triggers a **Clang Counter** — dramatic slow-mo, stagger, massive RPM steal, and explosive knockback.
4. **Enzo’s Silk Whip-Tether (`Shift` / `E` / Right-Click):** Enzo steps around the wooden rim following Dora. Triggering the whip near the outer lip yanks Dora back from a ring-out (**Whip Save**); triggering it inside the dish whips Dora’s spindle for **+225 RPM** and an orbital slingshot boost.

## Seven handcrafted 3D diorama arenas

1. **Uncle Teo’s Kopitiam Table** — *Kopi-O Mortar*: concave Burmese teak bowl with two warm brass coasters that restore `+150 RPM`.
2. **Nyonya Lim’s Porcelain Saucer** — *Blue Willow Twin*: cobalt Peranakan glaze with a swirling whirlpool current and shimmering porcelain mirror decoys.
3. **Monsoon Verandah Basin** — *Tin-Roof Cyclone*: rain-slicked slate with drag puddles and three wide rainwater gutters for thrilling ring-outs.
4. **Master Rahman’s Brass Astrolabe** — *Star-Needle Compass*: counter-rotating engraved inner brass ring and periodic magnetic pull wells.
5. **Dragon Kiln Hearth** — *Ember Glaze*: crackling terracotta floor with cycling ember vents that grant **Blaze Clashes (`+40%` power)** for 3.2s.
6. **Void Deck 88 Midnight Court** — *Jade & Coral Duo*: four mosaic stone stool bumpers and a simultaneous twin-top duel with a Cross-Whip tether.
7. **Grandmaster Keng’s Floating Gong** — *Crown of the Gasing*: hammered imperial bronze temple gong where every hard clash rings physical golden shockwaves across the arena.

## Modular 3D Top Forge & modes

- **15 visibly distinct 3D parts** (`5 Crowns`, `5 Cores`, `5 Tips`) unlocked as you beat arenas and bought with Brass Shards. Every swap transforms Dora’s sculpted 3D gasing live on the Forge turntable and changes mass, knockback, agility, dash/whip cooldowns, hazard resistance, and ricochet bonuses.
- **Endless Dish:** Escalating waves across rotating arenas with 3-choice **Workshop Blessings** between waves.
- **Daily Seeded Gong:** Calendar-seeded (`YYYY-MM-DD`) daily arena, loadout and physics modifier with local high scores.
- **2P Versus (Dora vs Enzo):** Local two-player Best-of-3 couch duel on one keyboard across any of the 7 bowls — P1 Dora (`WASD`, `Space` Dash, `E`/`Left Shift` Whip) vs P2 Enzo riding his own sculpted 3D top (`Arrows`, `Enter` Dash, `/`/`Right Shift` Whip).
- **Master Codex & Trophy Shelf:** Illustrated almanac of all 9 hand-painted portraits plus lifetime spin records (Victories, Clashes, Clang Counters, Ring-Outs, Best Clash Streak, Perfect Whips).

## Architecture & tests

- `lib/gasing-data.ts`: Arenas, bosses, 15 modular parts, blessings and daily challenge generator.
- `lib/gasing-game.ts`: Pure deterministic simulation engine (seeded Mulberry32 PRNG, zero DOM, fixed `1/60s` step, `crown-of-the-gasing-v1` save format).
- `lib/gasing-bot.ts`: Deterministic AI playtester for campaign progression, idle-loss and Endless checks.
- `lib/gasing-textures.ts`, `lib/gasing-shaders.ts`, `lib/gasing-models.ts`, `lib/gasing-scene.ts`: Procedural PBR textures, custom GLSL acoustic-ripple bowl & sky shaders, sculpted 3D Dora/Enzo/tops/dioramas and WebGL2 renderer.
- `lib/gasing-sound.ts`: Procedural Web Audio engine (live RPM hum, whip cracks, pentatonic bronze chimes, temple gong, adaptive gamelan-marimba score).
- `app/crown-of-the-gasing/page.tsx`: Client page, Forge turntable UI, HUD, touch controls and `window.__gasing()` browser-test hook.

Run:

```sh
npm run test:gasing
npm run bot:gasing
npm run test:e2e:gasing   # requires `npm run dev` running and Playwright installed
```
