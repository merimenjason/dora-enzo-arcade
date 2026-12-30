import { campaign } from './cabinet-checks.mjs';
import assert from 'node:assert/strict';
import * as game from '../.checks/lotus-leap-game.js';
function bot(s) {
  const n = s.route[s.trail.length];
  return { point: game.spot(s, n) };
}
campaign(game, bot);

for (const [l] of game.levels.entries()) {
  const s = game.create(l),
    pads = s.pads.slice();
  game.step(s, { held: {}, tap: {}, ...bot(s) });
  game.step(s, { held: {}, tap: { b: true } });
  assert.deepEqual(s.pads, pads);
  while (s.status === 'play') {
    game.step(s, { held: {}, tap: { a: true } });
    assert.ok(game.options(s).includes(s.hint));
    game.step(s, { held: {}, tap: {}, point: game.spot(s, s.hint) });
  }
  assert.equal(s.pos, s.route.at(-1));
  assert.equal(s.stars, 1);
}
