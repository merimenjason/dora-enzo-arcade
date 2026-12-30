import { campaign } from './cabinet-checks.mjs';
import assert from 'node:assert/strict';
import * as game from '../.checks/sunspoke-game.js';
function bot(s) {
  const b = s.rocks[0];
  if (!b) return {};
  const a = b.a + ((b.r - 151) * b.w) / b.v;
  return { point: { x: 600 + 200 * Math.cos(a), y: 351 + 200 * Math.sin(a) }, tap: { a: b.r < 165 } };
}
campaign(game, bot);

const s = game.create(5);
game.step(s, { held: {}, tap: { a: true } });
assert.ok(s.flash > 0);
const cooldown = s.cool;
game.step(s, { held: {}, tap: { a: true } });
assert.equal(s.cool, cooldown - 1);
while (s.status === 'play') game.step(s, { held: {}, tap: {} });
assert.equal(s.status, 'lost');
assert.equal(s.stars, 0);
