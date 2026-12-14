import assert from 'node:assert/strict';
import { newGame, tick } from '../.checks/shadow-parade-game.js';

function run(g, ms, ...keys) {
  if (keys.includes('jump')) g.jump = 0.17;
  for (let i = 0; i < Math.round(ms * 0.12); i++)
    tick(g, (k) => keys.includes(k), 1 / 120);
}
const routes = [
  [
    [540, 'left', 'down'],
    [1050, 'right', 'up'],
    [780, 'jump'],
    [1100, 'right'],
  ],
  [
    [530, 'right', 'down'],
    [260, 'down'],
    [950, 'left', 'up'],
    [400, 'up'],
    [900, 'jump'],
    [1060, 'right'],
    [720, 'jump', 'right'],
  ],
  [
    [200, 'right'],
    [900, 'jump'],
    [810, 'down'],
    [950, 'right', 'jump'],
    [100],
    [920, 'up'],
    [680, 'right', 'jump'],
  ],
];
function play(act) {
  const g = newGame(act);
  for (const move of routes[act]) run(g, ...move);
  run(g, 1800);
  assert(g.won);
  assert.equal(g.count, 3);
  assert.equal(g.surface, act === 2 ? 'mouth' : 'right');
  return g;
}
for (let act = 0; act < 3; act++) {
  assert.deepEqual(play(act), play(act));
  const g = newGame(act);
  g.x = g.bugs[2].x;
  g.y = g.bugs[2].y + 91;
  g.surface = null;
  run(g, 10);
  assert(!g.bugs[2].got);
  run(g, 3000, 'down');
  assert.equal(g.h, act ? 680 : 595);
  run(g, 3000, 'up');
  assert.equal(g.h, act === 1 ? 232 : 300);
}
const g = newGame(0);
run(g, 540, 'left', 'down');
assert.equal(g.count, 1);
g.surface = null;
g.y = 1101;
run(g, 10);
assert.equal(g.surface, 'koi');
assert.equal(g.count, 1);
console.log(
  'Shadow Parade passed all three routes, lock, limits, recovery and replay.',
);
