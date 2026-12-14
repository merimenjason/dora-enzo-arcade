# The Battle Chins

Built 15-12-2026. Route `/battle-chins`, game 138. A Battle Cats-style 2D horizontal lane tower defence starring Dora, Enzo and their Toa Payoh buddies marching from Block 92 across Singapore.

## Rules & Progression

- **Lane tug-of-war:** Your Block 92 Chin Fort stands on the right; the Rival Base stands on the left. Spend continuously-generated cash (`¢`) to deploy buddies who march left automatically, clash with rivals, trigger knockback (`KB!`) thresholds, and knock down the Rival Base.
- **Worker Chin (`W`):** Upgrade up to 8 tiers mid-battle to raise cash income per second and wallet capacity.
- **Dust Bath Cannon (`Space`):** Charges to 100%, then fires a sparkling shockwave beam across the lane that damages and knocks back every enemy in front of the Rival Base.
- **6 Playable Buddies & Lv.10 Evolutions:**
  1. **Puff Chin → Macho Chin** (`¢75`, meatshield)
  2. **Ah Boon → Kopi-Stall Capy** (`¢150`, heavy 1-KB tank)
  3. **Tupai → Acorn Sniper** (`¢250`, ranged DPS, 1.5× vs Red)
  4. **Kopi Glider → Turbo Glider** (`¢400`, fast area rusher, 1.5× vs Floating — unlocks after 1-2)
  5. **Enzo → Dragon-Tail Enzo** (`¢650`, area bruiser — unlocks after 1-3)
  6. **Dora → Gunting Dora** (`¢1200`, Uber area nuker, 1.35× vs Bosses — unlocks after 2-2)
- **9 Stages in 3 Chapters:**
  - *Chapter 1 · Heartland Estates* (`1-1` Toa Payoh Park, `1-2` Bishan Otter Dam, `1-3` Dragon Playground — Boss: Pak Biawak)
  - *Chapter 2 · Rainy Void Decks* (`2-1` Block 92 Void Deck, `2-2` Lorong 1 Kopi Alley, `2-3` Wet Court Showdown — Boss: Cikgu Gecko)
  - *Chapter 3 · Sentosa Legends* (`3-1` Siloso Boardwalk, `3-2` Palawan Suspension, `3-3` Sentosa Marsey Fort — Boss: Marsey Cat King)
- **Treasures & Upgrades:** Clearing stages earns Hay Pellets and rolls Inferior / Normal / Superior treasures that permanently boost wallet income (Ch.1), squad attack (Ch.2), and fort HP & cannon blast (Ch.3). Spend Hay Pellets in the Upgrade Shop to level units (Lv.1–15, evolving at Lv.10) and base facilities (`Worker Chin Wallet`, `Dust Bath Cannon`, `Block 92 Fort HP`, `Cikgu’s Study Notes`).

## Code & Tests

- `lib/battle-chins-data.ts`: buddies, enemies, stages, upgrades and costs.
- `lib/battle-chins-game.ts`: deterministic fixed-step (60 Hz) simulation engine, mulberry32 RNG, save validation (`battle-chins-save-v1`) and `window.__bc()` snapshot hook.
- `lib/battle-chins-scene.ts`: Canvas 2D painted sprite & backdrop renderer using 4-frame side-on animations, painted Singapore backdrops (including bespoke `public/battle-chins/bg-sentosa.webp` and `hero.webp`), Block 92 / Rival fort towers, knockback arcs and FX.
- `app/battle-chins/page.tsx`, `battle-chins.css`, `sound.ts`: UI, Campaign Map, Upgrade Shop, Enemy Almanac, HUD, keyboard controls and WebAudio synth cues.
- `npm run test:battle-chins` runs `tests/battle-chins.mjs`.
