import { campaign } from './cabinet-checks.mjs';
import assert from 'node:assert/strict';
import * as game from '../.checks/copper-canyon-game.js';
function bot(s) {
  const r = s.rows[0],
    lane = r.lanes.indexOf('gem');
  return {
    point: lane < 0 ? undefined : { x: 200 + lane * 400, y: 500 },
    tap: { a: r.lanes.every((k) => k === 'rock') && r.at - s.t === 16 },
    held: { down: r.lanes.every((k) => k === 'beam') },
  };
}
campaign(game, bot);

const cart = game.create(1);
game.step(cart, { held: {}, tap: { a: true } });
assert.ok(cart.jump > 0);
game.step(cart, { held: { down: true }, tap: {} });
assert.equal(cart.jump, 0);
assert.ok(cart.duck);
while (cart.status === 'play') game.step(cart, { held: {}, tap: {} });
assert.equal(cart.status, 'lost');
