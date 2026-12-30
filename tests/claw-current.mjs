import { campaign } from './cabinet-checks.mjs';
import assert from 'node:assert/strict';
import * as game from '../.checks/claw-current-game.js';
function bot(s) {
  if (s.dir) return {};
  // Look ahead along each candidate cable, including the return trip.
  let best = 0,
    point;
  for (const p of s.loot) {
    const sim = structuredClone(s);
    game.step(sim, { point: p, held: {}, tap: {} });
    while (sim.dir) game.step(sim, { held: {}, tap: {} });
    if (sim.score - s.score > best) {
      best = sim.score - s.score;
      point = p;
    }
  }
  return { point };
}
campaign(game, bot);

const s = game.create(0);
while (s.status === 'play') {
  game.step(s, { held: {}, tap: { a: s.dir >= 0 } });
}
assert.equal(s.drops, 0);
assert.equal(s.score, 0);
assert.equal(s.status, 'lost');
