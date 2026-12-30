import { campaign } from './cabinet-checks.mjs';
import assert from 'node:assert/strict';
import * as game from '../.checks/bao-belt-game.js';
function bot(s) {
  if (s.t % 20 !== 0 || (s.t + 1) % s.period === 0) return {};
  const slot = [0, 1, 2, 3, 4, 5].find((j) => game.bun(s, j) === s.orders[s.index][s.filled]);
  return { point: { x: 150 + 180 * slot, y: 477 } };
}
campaign(game, bot);

const s = game.create(1);
while (s.index < 3) game.step(s, { held: {}, tap: {}, ...bot(s) });
assert.equal(s.charge, 3);
const pos = s.belt;
game.step(s, { tap: { b: true }, held: {} });
assert.equal(s.charge, 0);
for (let j = 0; j < 239; j++) game.step(s, { tap: {}, held: {} });
assert.equal(s.belt, pos);
const bad = [0, 1, 2].find((k) => game.bun(s, k) !== s.orders[s.index][0]);
s.belt = 0;
game.step(s, { held: {}, tap: {}, point: { x: 150 + bad * 180, y: 477 } });
assert.equal(s.mistakes, 1);
assert.equal(s.streak, 0);
while (s.status === 'play') game.step(s, { held: {}, tap: {} });
assert.equal(s.status, 'lost');
