# 166 · Tinkervale (`/tinkervale`)

Handcrafted stop-motion miniature tabletop **Action-Contraption Defense** starring Dora & Enzo. Pilot Dora & Enzo directly across four carved-wood, porcelain, felt, and brass miniature dioramas while placing and upgrading six kinetic Rube-Goldberg contraptions, overlocking towers with Dora’s Brass Spanner-Mallet, triggering Enzo’s Wind-Up Magnet-Pulse, forging six named Masterwork Synergies from 24 Tinkering Blueprints, and shattering four colossal Wind-Up Bosses.

## Play & Controls

- **Move:** `WASD` or Arrow keys (virtual joystick on touch devices)
- **Swap Equal Partners (`Dora ↔ Enzo`):** `Tab`, `C`, or click the Dora/Enzo portrait pill in the HUD (`⇄ TAG` on touch). Whichever partner you aren’t steering fights and supports autonomously on the tabletop!
  - **Dora (Spanner Striker):** Left-Click / `Space` swings her **Brass Spanner-Mallet** to knock invaders backward into traps for **Domino Bowl** damage and Overclock nearby contraptions.
  - **Enzo (Clockwork Master):** Left-Click / `Space` fires a piercing **Golden Wind-Up Key-Spark** bolt (ignores shields + slows) and **Super-Overclocks** (`+40%` longer duration + un-jams) every contraption within 155px.
- **Select Contraption:** `1`–`6` hotkeys, `Q` to cycle, or click the bottom Contraption Toolbelt
- **Build / Upgrade Contraption:** Click any glowing inlaid Brass Socket Pad on the diorama (or press `F` near a pad). Clicking an existing contraption upgrades it (`Tier I → II → III`); Shift-Click or Right-Click a placed contraption to salvage it for 72% Cogs
- **Tandem Carillon Pulse (`E` / Right-Click):** Both Dora and Enzo chime together — emitting synchronized shockwave rings from **both** partners connected by a golden **Tandem Duet Beam**, magnet-collecting every Brass Cog on the tabletop, and firing an overclocked volley
- **Pause:** `P` or `Escape`

## Contraptions & Rube-Goldberg Combos

1. **Spring-Flipper (`1`, 30 Cogs):** Launches invaders backward down the lane into trailing foes for Domino Bowl AoE damage — punt invaders straight into Spin-Saws!
2. **Acorn Mortar (`2`, 40 Cogs):** Lobs arcing explosive chestnut shells with wide splash (+40% damage vs. Honey-Tar coated foes).
3. **Spin-Saw Totem (`3`, 45 Cogs):** Whirling twin brass sawblades that deal **×2.2 Shred Bonus** (×2.8 with Pinball Shred-Frenzy) to invaders launched by Spring-Flippers or Dora’s Mallet.
4. **Tesla Bell-Spire (`4`, 50 Cogs):** Chains copper lightning across 4–6 invaders ignoring armor, electrifying nearby Honey-Tar puddles.
5. **Honey-Tar Cauldron (`5`, 35 Cogs):** Coats cobblestones in sticky amber resin slowing invaders by 52%–64% and amplifying fire/lightning damage.
6. **Clockwork Cannon (`6`, 55 Cogs):** Long-range brass rail-gun firing piercing bolts that shatter Porcelain shields and chunk Wind-Up Bosses.

## Four Dioramas & Wind-Up Bosses

1. **Sunlit Maple Workshop** — *Baron Tin-Crank* (Grand Wind-Up Nutcracker Colossus)
2. **Terracotta Tea-Garden** — *Empress Kitsune-Bell* (Porcelain Clockwork Automaton)
3. **Candlelit Attic Railway** — *Iron-Boiler Dreadnought* (Steam-Locomotive Siege Engine)
4. **Grand Orrery Toy-Theater** — *Maestro Marionette-Rex* (Six-Armed Puppetmaster Sovereign)

## Masterwork Synergies (6)

- **PINBALL FOUNDRY** (*Springcraft + Saw-Mill*)
- **STORMBREWER VAT** (*Voltaic + Resin-Lore*)
- **EMBER CATAPULT** (*Pyromancy + Springcraft*)
- **GRAND CARILLON OVERDRIVE** (*Master-Key + Voltaic*)
- **MOLTEN MILLWORKS** (*Saw-Mill + Pyromancy*)
- **GOLDEN CLOCKWORK HEART** (*Master-Key + Resin-Lore*)

## Verification Commands

- Unit & quick bot tests: `npm run test:tinkervale`
- Full 4-Diorama seeded bot campaign: `npm run bot:tinkervale`
- Playwright E2E suite: `npm run test:e2e:tinkervale`
