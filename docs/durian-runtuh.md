# Durian Runtuh

A windfall on Pulau Ubin. Route `/durian-runtuh`; a preview, not in the arcade menu. Rules in `lib/durian-game.ts`, drawing in `lib/durian-scene.ts`.

- **Keys:** WASD or arrows run (no momentum), Space throws the top durian, Esc or P pauses, R restarts, M mutes, T (start card) turns help on or off.
- **Catch:** a ring shows where a durian lands, and a dark disc fills it as it comes. Stand on it. The pile holds 12 and slows her only slightly.
- **Pay:** in the blue ring by the lorry the pile is handed up one at a time. A pile of n pays 5 x n x (n + 1): 10, 30, 60, 100 ... 780. A golden one counts as three. She stands still until the last one is up (a second at most), so a pile is always paid whole; a knock midway pays for what went up. A hand-over under way at the bell still pays. A pile still on her head then does not.
- **Throw:** goes to the nearest macaque or charging boar within 9 m and always lands. A hit pays 30 plus what that durian was worth on the pile, so it never costs points.
- **Losses:** a macaque takes one, a coconut knocks off three, a boar scatters them all (its path never crosses the lorry's ring). She is dizzy for a second, then safe for a second and a half.
- **Nights:** each adds one thing: durians, macaques, boars, coconuts, the Musang King. One star opens the next. Help (on by default) widens the catch and gives more warning.
- **Checks:** `npm run test:durian`, `npm run bot:durian` (`-- --report` prints the table), `BASE_URL=... npm run test:e2e:durian`. The bots act 30, 18 and 10 ticks late: the casual one earns a star on every night, the steady one two, the sharp one usually three.
- **Save:** `localStorage` under `durian-v1`.
