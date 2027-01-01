# Silkspine (`/silkspine`)

**Silkspine** is Game #164 of Dora & Enzo's Arcade: an Ukiyo-e ink-wash and Kintsugi gold-leaf grapple-slingshot action roguelite built around tactile pendulum swinging, Ink-Focus bullet-time parrying, and colossal boss weak-point shattering.

## Concept & Core Loop

Dora wields a golden calligraphy brush-blade in a crimson haori while Enzo rides a hovering brass lantern casting a vermilion silk grapple cord. Every battle takes place across a living Ukiyo-e scroll (`1280 × 760`) suspended with glowing temple lantern anchors.

1. **Vermilion Silk Tether & Pendulum Swing:** Hold `Space` or Left-Click to latch Enzo's silk tether onto the best lantern anchor, yokai, hidden Origami Reliquary, or orbiting Colossus weak-point seal along your aim vector. Steer with `WASD`/Arrows or pointer to pump tangential pendulum speed and charge the **Gold-Leaf Cleave Gauge**.
2. **Kintsugi Slingshot-Cleave:** Release the tether (or tap `Shift`/`E`/Right-Click for an instant Dash-Cleave) to launch into an invulnerable golden-ink slash that pierces armor, slices enemy projectiles, stamps vermilion Hanko bursts (`斬`, `破`, `極`), and grants an instant aerial rebound reset for nonstop sky combos.
3. **Ink-Focus Bullet-Time & Parrying:** Hold `Shift` or Right-Click to slow world time to 35%, aim precision weak-point strikes, and reflect incoming enemy orbs back as blazing counter-missiles.
4. **Buildcraft & 6 Dual-Scroll Evolutions:** Draft from 24 Ink-Seals across six Ukiyo-e elements (`Vermilion Silk`, `Kintsugi Gold`, `Sumi-e Ink`, `Great Wave`, `Paper Origami`, and `Temple Thunder`). Pairing at least one Ink-Seal from two linked elements awakens one of six **Dual-Scroll Evolutions**:
   - **Gilded Thread (`金糸` · Silk + Gold):** Your taut grapple rope burns with molten gold, slicing enemies and projectiles touching the line.
   - **Ink Tsunami (`墨浪` · Ink + Wave):** Every Slingshot Cleave unleashes a giant curling Hokusai ink-wave across the scroll.
   - **Thousand Gold Cranes (`千鶴` · Gold + Origami):** Critical Cleaves and Seal Shatters burst into 5 gilded armor-piercing origami cranes.
   - **Storm-Strung Lantern (`雷灯` · Silk + Thunder):** Latching onto any lantern or boss arcs Raijin lightning down the silk cord.
   - **Calligraphy Tempest (`嵐筆` · Ink + Thunder):** Hovering ink-blades crackle with storm arcs and cut Ink-Focus recharge in half.
   - **Paper Monsoon (`紙嵐` · Wave + Origami):** Wave attacks spawn tracking origami cranes and mend +1 Ward every 12 combo.
5. **Four Hand-Painted Colossal Guardians:** Each Act culminates in a two-phase boss with an orbiting glowing **Kintsugi Weak-Point Seal (`破`)** that shatters for 2.1×–2.5× crit damage and staggers the guardian:
   - **Act I — Moonlit Bamboo Terrace:** *Kurokumo, Lacquer Bell-Spider* (`黒蜘蛛`)
   - **Act II — Great Wave Coral Torii:** *Namikiri, Porcelain Wave-Carp* (`波斬鯉`)
   - **Act III — Lantern-Kiln Skybridge:** *Hi-Daruma, Golden Kiln-Owl* (`火達磨`)
   - **Act IV — Eclipse Pagoda Summit:** *Kintsugi Shogun, Jade Tengu* (`金継天狗`)

## Architecture

- [`lib/silkspine-data.ts`](../lib/silkspine-data.ts) — Zero-DOM catalogue of 4 Silk-Stances, 24 Ink-Seals, 6 Dual-Scroll Evolutions, 4 Paper Atelier upgrades, 6 yokai archetypes, 4 Acts/Colossi, and UTC Daily Seeded Scroll generator.
- [`lib/silkspine-game.ts`](../lib/silkspine-game.ts) — Pure deterministic fixed-timestep (`1/60s`, Mulberry32 PRNG) simulation engine featuring pendulum silk-tether physics, Slingshot-Cleave & Ink-Focus combat, snapshot-iteration + deferred compaction (zero mid-loop array mutation bugs), recursion-depth guards, two-phase Colossi, branching scroll maps, Daily Scroll, Endless Eclipse, and versioned `silkspine-v1` save persistence.
- [`lib/silkspine-scene.ts`](../lib/silkspine-scene.ts) — 60 FPS Canvas 2D Ukiyo-e renderer with seamless mirrored panoramic backdrops (`public/art/silkspine/act-0..3.webp`), alpha-matted live painted sprites (`cast-0..8.webp` and `boss-0..3.webp`), taut glowing silk rope physics, tapering sumi-e & gold-leaf motion ribbons, vermilion Hanko seal stamps, Raijin lightning arcs, and drifting petals/embers.
- [`lib/silkspine-sound.ts`](../lib/silkspine-sound.ts) — Procedural Web Audio synthesizer generating an adaptive Japanese pentatonic koto & taiko score, silk-tether zips, Kintsugi bronze cleave chimes, and thunder crackles.
- [`lib/silkspine-bot.ts`](../lib/silkspine-bot.ts) — Deterministic AI playtester driving lantern swings, Slingshot-Cleaves, Weak-Point Seal targeting, Ink-Seal drafts, and route choices.
- [`app/silkspine/page.tsx`](../app/silkspine/page.tsx) — Full-bleed client UI hosting the title scroll, Paper Atelier, live HUD, Ink-Seal Draft with live Dual-Scroll unlock previews, Route Map, Enzo's Ink-Peddler Cart, Scroll Codex, mobile touch controls, and `window.__silkspine()` hooks.

## Verification

```sh
npm run test:silkspine     # 14 deterministic engine test groups + quick bot balance check
npm run bot:silkspine      # Idle-loss check + full 4-Act campaign playtester
npm run test:e2e:silkspine # Playwright live sprites, grapple-cleave, Atelier save & mobile E2E
```
