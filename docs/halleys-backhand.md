# Halley's Backhand

Route `/halleys-backhand`. Grey stage: final motion and rules, grey shapes, no painting yet, not in the arcade menu. Built from 30-12-2026.

A sport played on the moon with a comet that somebody caught. Every hit makes it hotter, faster and worth more. Nine rivals, each with a habit that leaves one shot open; Halley, whose backhand nobody has returned, is the last.

## Files

- `lib/halley-rivals.ts`: the nine rivals and the shelf, data only.
- `lib/halley-game.ts`: the rules. 60 ticks a second, seeded, plain-data state (a copy plays on by itself, which is how the replay works).
- `lib/halley-bot.ts`: players made of code. They act on what is drawn, late; they never read where the comet will really land.
- `lib/halley-save.ts`: the save (`halleys-backhand-1`).
- `lib/halley-scene.ts` (comet, light, camera), `halley-court.ts` (floor, crowd, chair, sky), `halley-actors.ts` (how everybody moves, and every ending), `halley-figures.ts` (the bodies), `halley-fx.ts` (sparks, dust, blast).
- `lib/halley-sound.ts`, `app/halleys-backhand/`.
