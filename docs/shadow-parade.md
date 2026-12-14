# Shadow Parade

At [the cabinet](/shadow-parade), Dora can walk on a shadow wherever its edge shines gold. Hold left or right to walk and up or down to move the puppet. Jump with Space. The screen buttons also accept simultaneous touches. P pauses, R restarts the current act, M mutes and Enter continues after each act. Closing the game starts the next visit at act one.

1. **The Koi Theatre.** Lower the fish to reach the butterfly by its tail. Raise it and jump for the high one, then cross to the cage.
2. **Moonlit Rooftops.** Drop the wing tip and walk out to it. Raise it again, jump near the hinge and run up the wing to jump to the right roof.
3. **The Eclipse Lion.** Jump above the coil. Lower the head, leap across and ride the head back up for the final jump.

Falls return Dora to the puppet with her butterflies intact. The first two catches in each act unlock the last one in either order.

The simulation lives in `lib/shadow-parade-game.ts`. Run `npm run test:shadow-parade` for the deterministic playthrough. Run `npm run dev` and then `npm run test:e2e:shadow-parade` for Chromium. The four WebP images came from the approved offline version. Canvas draws the moving shadows using the same heights as the physics.
