# Prismkeep (`/prismkeep`)

**Prismkeep** is Game #165 of Dora & Enzo's Arcade: an Alphonse Mucha Art-Nouveau stained-glass and brass astrolabe time-slice ricochet action roguelite built around hybrid slow-motion tactical aiming, geometric mirror bank-shots, domino wall-shatter collisions, and blazing star-beam webs.

## Concept & Core Loop

Dora wields a faceted crystal prism rapier in an emerald-and-gold Art-Nouveau cloak while Enzo hovers beside her with a miniature brass armillary sphere. Every encounter unfolds inside a grand leaded-glass cathedral sanctuary (`1280 × 760`) lined with five glowing **Brass Mirror Pillars**.

1. **Clockwork Time-Still Aiming:** Hold Left-Click or `Shift` to drop the cathedral into **14% gilded slow-motion** while golden astronomical rings orbit Dora. Every sentinel's telegraph vector lights up and a **live geometric Ricochet Preview Ray** shows exactly where Dora's dash will bounce off Mirror Pillars and cathedral walls.
2. **Surgical Prism-Slice & Mirror Bank-Shots:** Release Left-Click (or tap `Space`) to flash instantly along the preview path—banking off Mirror Pillars for escalating damage (`+16%` to `+28%` per bounce), slicing through enemy projectiles, applying heavy **Domino Knockback** that slams enemies into walls or each other (`WALL SHATTER!` / `DOMINO CRASH!`), and resetting your slice cooldown on every KO!
3. **Enzo's Astrolabe Mirror Web (`E` / Right-Click):** Drop a fresh living Prism Mirror at Dora's position and fire linking amethyst star-beams to nearby mirrors (or connect the entire cathedral into a giant **Zodiac Pentagram**!).
4. **Buildcraft & 6 Rose-Window Evolutions:** Draft from 24 Stained-Glass Shards across six spectrums (`Amber Force`, `Emerald Prism`, `Sapphire Chrono`, `Ruby Flare`, `Amethyst Astral`, and `Gilded Lead`). Holding at least one Shard from two paired spectrums awakens one of six **Rose-Window Evolutions**:
   - **Solar Kaleidoscope (`❖` · Amber + Emerald):** Every Mirror Pillar bank-shot bursts 4 piercing amber-emerald prism rays.
   - **Chrono-Mirage (`⌛` · Sapphire + Ruby):** Every Prism-Slice leaves a ruby-sapphire Time-Echo that replays your entire slash 0.35s later.
   - **Zodiac Pentagram (`✦` · Emerald + Amethyst):** Astrolabe Pulse links ALL mirrors and pillars into a giant star-beam web.
   - **Cathedral Supernova (`☀` · Ruby + Gilded):** Critical slices and wall-slams ring a 250px golden supernova clearing enemy shots.
   - **Astral Freeze-Frame (`❄` · Sapphire + Amethyst):** Releasing Time-Still converts nearby enemy shots into friendly homing crystals.
   - **Stained-Glass Aegis (`🛡` · Amber + Gilded):** Every 3rd mirror bank or wall-slam mends +1 Ward and blasts a golden shock-ring.
5. **Four Hand-Painted Art-Nouveau Archons:** Each Sanctum culminates in a two-phase guardian:
   - **Sanctum I — Sunlit Amber Cloister:** *Vitrarius, the Amber Seraph* (`☀`)
   - **Sanctum II — Sapphire Rose Nave:** *Horologium, Pendulum-Stag* (`⌛`)
   - **Sanctum III — Ruby Bell-Foundry:** *Ignis-Rose, the Ruby Golem* (`♦`)
   - **Sanctum IV — Celestial Astrolabe Dome:** *Sol-Astrum, Astrolabe Sovereign* (`✦`)

## Architecture

- [`lib/prismkeep-data.ts`](../lib/prismkeep-data.ts) — Zero-DOM catalogue of 4 Prism Lenses, 24 Stained-Glass Shards, 6 Rose-Window Evolutions, 4 Glassworks upgrades, 6 sentinel archetypes, 4 Sanctums/Archons, and UTC Daily Seeded Sanctum generator.
- [`lib/prismkeep-game.ts`](../lib/prismkeep-game.ts) — Pure deterministic fixed-timestep (`1/60s`, Mulberry32 PRNG) engine featuring Clockwork Time-Still slow-mo, live geometric Mirror Pillar ricochet raycasting, domino knockback collisions, Astrolabe Mirror Web links, Time-Echo replays, snapshot-iteration + deferred compaction (zero mid-loop array mutation bugs), recursion-depth guards, branching cloister routes, Daily Sanctum, Endless Observatory, and versioned `prismkeep-v1` save persistence.
- [`lib/prismkeep-scene.ts`](../lib/prismkeep-scene.ts) — 60 FPS Canvas 2D renderer weaving full-bleed 16:9 stained-glass cathedral backdrops (`public/art/prismkeep/sanctum-0..3.webp`), alpha-matted live painted sprites (`cast-0..8.webp` and `boss-0..3.webp`), rotating celestial astrolabe watermarks, live dashed ricochet preview rays, blazing laser beams, and faceted stained-glass shatter particles.
- [`lib/prismkeep-sound.ts`](../lib/prismkeep-sound.ts) — Procedural Web Audio synthesizer generating a Lydian celesta/glass-harp score, clockwork Time-Still escapement ticks, crystalline mirror chimes, and cathedral bells.
- [`lib/prismkeep-bot.ts`](../lib/prismkeep-bot.ts) — Deterministic tactical AI playtester lining up mirror bank-shots, Astrolabe pulses, and Rose-Window drafts.
- [`app/prismkeep/page.tsx`](../app/prismkeep/page.tsx) — Full-bleed client UI hosting the title cathedral, Glassworks workshop, live HUD, Glass Shard draft with Rose-Window unlock previews, Route Map, Enzo's Glazier Cart, Rose Gallery, mobile touch controls, and `window.__prismkeep()` inspection hooks.

## Verification

```sh
npm run test:prismkeep     # 14 deterministic engine test groups + quick bot balance check
npm run bot:prismkeep      # Idle-loss check + full 4-Sanctum campaign tactical bot
npm run test:e2e:prismkeep # Playwright live sprites, Time-Still aim/slice, Glassworks save & mobile E2E
```
