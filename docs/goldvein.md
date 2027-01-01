# Goldvein (`/goldvein`)

**Goldvein** is Game #162 of Dora & Enzo's Arcade: a hand-painted subterranean burrow-and-breach action roguelite built around real-time destructible earth, kinetic momentum combat, and explosive Relic Synergy builds.

## Concept & Core Loop

Dora pilots a brass-and-mahogany auger-pod while Enzo reads the jade resonance compass from the co-pilot dome. Every chamber is a living cross-section of sky and destructible soil (`128 × 76` cell grid at 10px resolution) painted with layered strata, embedded emerald Jade Veins, and volatile Amber Sap Pockets.

1. **Burrow & Carve:** Dive beneath the rolling surface to swim fluidly in 360°, carving permanent tunnels through the painted soil layer. Holding **Auger Overdrive** (`Space` / Left-Click) boosts speed, widens your drill tunnel, and builds Overdrive Heat for bonus damage.
2. **Surface Breach:** Rocket upward out of the earth to erupt into the sky with a **Breach Surge**—granting temporary speed, armor-piercing damage, and triggering Breach-based Relics.
3. **Meteor Slam & Drill Lunge:** Tap **Slam** (`Shift` / `E` / Right-Click) while airborne to plummet into the earth as a **Meteor Slam**, carving a massive crater and unleashing an armor-shattering shockwave. Underground, the same input fires a high-velocity **Drill Lunge**.
4. **Buildcraft & Duo Synergy Evolutions:** After every chamber, draft from 24 Relics across six elemental tags (`Molten Heat`, `Jade Shatter`, `Storm Arc`, `Amber Echo`, `Root Bloom`, and `Enzo's Bell`). Collecting at least one relic from paired tags automatically awakens one of six **Duo Synergy Evolutions**:
   - **Kiln Geiser** (`Molten + Amber`): Breaching detonates nearby ember wakes in a blazing chain-geyser.
   - **Jade Thunderhead** (`Jade + Storm`): Every homing jade needle chains lightning onto a nearby enemy on impact.
   - **Crimson Carillon** (`Molten + Bell`): Meteor Slams trigger a double molten-bell shockwave that scorches bosses.
   - **Crystal Canopy** (`Jade + Bloom`): Pollen bursts and thorn lashes fire bonus piercing jade shards.
   - **Monsoon Resonance** (`Storm + Bell`): Chain lightning builds +2 Combo stacks and cuts Meteor Slam cooldown by 40%.
   - **Eternal Sap-Bloom** (`Amber + Bloom`): Amber explosions spawn healing golden dew and homing petal bursts.
5. **Buried Secrets & Enzo's Compass:** Each combat and vault chamber hides buried Relic Chests and Golden Acorns deep in the strata. Enzo's compass emits rising audio chimes and a distance indicator as you tunnel closer.
6. **Branching Route & Four Painted Bosses:** Between chambers, choose between Jade Vein Tunnels, Enzo's Tinker Outpost (Shop), Ancient Banyan Shrines, and high-risk Cursed Geode Vaults before facing each biome's two-phase guardian:
   - **Biome 1 — Sunlit Banyan Grove:** *Banyan Stag-King*
   - **Biome 2 — Peranakan Sunken Cistern:** *Sunken Porcelain Koi*
   - **Biome 3 — Amber Resin Caverns:** *Amber Cicada Queen*
   - **Biome 4 — Heart of the Clay Dragon:** *Clay Dragon of Bukit Timah*

## Architecture

- [`lib/goldvein-data.ts`](../lib/goldvein-data.ts) — Zero-DOM catalogue of 4 Auger Chassis, 24 Relics, 6 Duo Synergy Evolutions, 4 Root Camp upgrades, 6 enemy archetypes, 4 Biomes/Bosses, and UTC date-hashed Daily Dig generator.
- [`lib/goldvein-game.ts`](../lib/goldvein-game.ts) — Pure deterministic fixed-timestep (`1/60s`, Mulberry32 PRNG) simulation engine handling destructible terrain carving, burrow/breach/slam physics, Relic & Duo combat procs, two-phase Boss AI, buried secrets, route/shop/shrine progression, Endless Deep-Vein loops, and versioned save persistence (`goldvein-v1`).
- [`lib/goldvein-scene.ts`](../lib/goldvein-scene.ts) — 60 FPS Canvas 2D renderer with an offscreen painted terrain canvas carved in real time via `destination-out`, parallax painted biome backdrops (`public/art/goldvein/biome-0..3.webp`), alpha-matted live painted sprites (`cast-0..8.webp` and `boss-0..3.webp`), squash-and-stretch hit flashes, lightning arcs, shockwaves, and debris particles.
- [`lib/goldvein-sound.ts`](../lib/goldvein-sound.ts) — Procedural Web Audio synthesizer generating continuous velocity-reactive earth-drilling rumble, breach whooshes, Meteor Slam sub-booms, jade crystal chimes, Enzo proximity sonar pings, lightning crackles, and an adaptive kalimba/marimba score.
- [`lib/goldvein-bot.ts`](../lib/goldvein-bot.ts) — Deterministic AI playtester driving steering, breaching, Meteor Slams, Relic drafting, and route selection for balance and CI verification.
- [`app/goldvein/page.tsx`](../app/goldvein/page.tsx) — Client UI hosting the full-bleed canvas, painted title screen, Root Camp hanger, live HUD, Relic Draft with Duo Evolution previews, Route Map, Enzo's Shop, Banyan Shrine, Field Journal, mobile touch controls, and `window.__goldvein()` inspection hooks.

## Verification

```sh
npm run test:goldvein     # 12 deterministic engine test groups + quick bot balance check
npm run bot:goldvein      # Idle-loss assertion + full 4-biome campaign playtester
npm run test:e2e:goldvein # Playwright live canvas, sprite, carving, save & mobile E2E
```
