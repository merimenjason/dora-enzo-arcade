// Iron Whisker Express — automated balance playthrough bot.
// Plays full 3-act runs (Act I -> Depot -> Act II -> Depot -> Iron Cougar Boss -> Victory)
// across multiple seeds to prove the train economy, crew AI, synergies, and boss are cleanly winnable.
import assert from 'node:assert/strict';
import {
  DT,
  NO_INPUT,
  buyDraftCar,
  departDepot,
  newGame,
  pickTrackFork,
  reorderCar,
  repairAllCarsAtDepot,
  startRun,
  step,
} from '../.checks/iron-whisker-game.js';

const quick = process.argv.includes('--quick');
const seeds = quick ? [11, 27, 44] : [11, 27, 44, 63, 81, 95, 108, 129];

let wins = 0;
for (const seed of seeds) {
  const g = newGame(seed);
  startRun(g);

  let ticks = 0;
  const maxTicks = 60 * 240; // 4 minutes max simulated time
  while (
    g.state !== 'VICTORY' &&
    g.state !== 'GAME_OVER' &&
    ticks++ < maxTicks
  ) {
    if (g.state === 'DEPOT') {
      // Repair if below 75% hull, buy first affordable car, reorder to maximize synergies, depart!
      if (g.cars.some((c) => c.hp < c.maxHp * 0.75)) {
        repairAllCarsAtDepot(g);
      }
      for (const card of g.draftCards) {
        if (buyDraftCar(g, card.id)) break;
      }
      // Simple greedy reorder: try adjacent swaps that increase synergy count
      let bestSyn = g.synergies.length;
      for (let i = 1; i < g.cars.length - 1; i++) {
        reorderCar(g, i, i + 1);
        if (g.synergies.length > bestSyn) {
          bestSyn = g.synergies.length;
        } else {
          reorderCar(g, i, i + 1);
        }
      }
      departDepot(g);
      continue;
    }

    // Active play: keep Dora on the Mortar turret firing while Enzo partner AI handles coal, fires & repairs
    if (g.fork && g.fork.active) {
      const avgHp =
        g.cars.reduce((s, c) => s + c.hp / c.maxHp, 0) / g.cars.length;
      pickTrackFork(g, avgHp > 0.72 ? 'left' : 'right');
    }

    const mortarIdx = Math.max(
      0,
      g.cars.findIndex((c) => c.kind === 'mortar'),
    );
    const diff = mortarIdx - g.dora.pos;
    const moveX = Math.abs(diff) > 0.18 ? (diff > 0 ? -1 : 1) : 0;
    step(
      g,
      {
        ...NO_INPUT,
        moveX,
        moveY: 1,
        act: Math.abs(diff) <= 0.25,
      },
      DT,
    );
  }

  if (g.state === 'VICTORY') wins++;
}

assert.equal(
  wins,
  seeds.length,
  `Iron Whisker bot should beat all ${seeds.length} seeds (won ${wins}/${seeds.length})`,
);
console.log(
  `iron-whisker bot: PASS (${wins}/${seeds.length} seeds cleared all 3 acts & defeated Iron Cougar Dreadnought).`,
);
