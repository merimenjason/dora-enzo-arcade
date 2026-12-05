// Iron Whisker Express — deterministic engine test suite.
import assert from 'node:assert/strict';
import {
  DT,
  NO_INPUT,
  buyDraftCar,
  departDepot,
  freshSave,
  newGame,
  parseSave,
  pickTrackFork,
  recordRunSave,
  reorderCar,
  repairAllCarsAtDepot,
  resolveSynergies,
  startRun,
  step,
  uncoupleRearCar,
} from '../.checks/iron-whisker-game.js';

let passed = 0;
const fails = [];

function test(name, fn) {
  try {
    fn();
    passed++;
  } catch (err) {
    fails.push(name);
    console.error(
      `FAIL ${name}\n  ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

function advance(g, input = {}, secs = 1) {
  const frames = Math.round(secs / DT);
  for (let i = 0; i < frames; i++) {
    step(g, { ...NO_INPUT, ...input }, DT);
  }
}

test('initial state starts at TITLE with 4 iconic cars and initial Superheated synergy', () => {
  const g = newGame(42);
  assert.equal(g.state, 'TITLE');
  assert.equal(g.cars.length, 4);
  assert.deepEqual(
    g.cars.map((c) => c.kind),
    ['locomotive', 'mortar', 'kettle', 'caboose'],
  );
  assert.ok(
    g.synergies.some((s) => s.id === 'superheated'),
    'Mortar + Tea-Kettle starts with 2x Superheated synergy',
  );
});

test('resolveSynergies detects all 6 Balatro-style train-car adjacency combos', () => {
  const mk = (kind, id) => ({
    id,
    kind,
    hp: 100,
    maxHp: 100,
    fire: 0,
    heat: 0,
    cd: 0,
    flash: 0,
    synergies: [],
  });

  const s1 = resolveSynergies([
    mk('locomotive', 1),
    mk('dustbath', 2),
    mk('roaster', 3),
    mk('mortar', 4),
    mk('kettle', 5),
  ]);
  assert.ok(s1.some((s) => s.id === 'self-quench'));
  assert.ok(s1.some((s) => s.id === 'chili-mortar'));
  assert.ok(s1.some((s) => s.id === 'superheated'));

  const s2 = resolveSynergies([
    mk('locomotive', 1),
    mk('tesla', 2),
    mk('magnet', 3),
    mk('grinder', 4),
    mk('springboard', 5),
    mk('caboose', 6),
  ]);
  assert.ok(s2.some((s) => s.id === 'lightning-spine'));
  assert.ok(s2.some((s) => s.id === 'auto-salvage'));
  assert.ok(s2.some((s) => s.id === 'orbital-yeet'));
});

test('crew movement, hero swapping, 2P drop-in, shoveling, and fire quenching work', () => {
  const g = newGame(7);
  startRun(g);
  assert.equal(g.state, 'RIDING');
  assert.equal(g.activeHero, 'dora');

  // Swap to Enzo and shovel coal in the locomotive
  step(g, { ...NO_INPUT, swapHero: true }, DT);
  assert.equal(g.activeHero, 'enzo');
  g.steam = 45;
  g.enzo.pos = 0;
  advance(g, { act: true }, 0.5);
  assert.ok(g.steam > 52, 'Enzo shoveling raises steam pressure');

  // Start a fire on car 1 and quench it
  g.cars[1].fire = 40;
  g.enzo.pos = 1;
  advance(g, { act: true }, 0.7);
  assert.equal(g.cars[1].fire, 0);
  assert.ok(g.stats.firesExtinguished >= 1);

  // Drop-in Player 2 takes control of Enzo
  assert.equal(g.coopActive, false);
  step(g, { ...NO_INPUT, p2MoveX: 1 }, DT);
  assert.equal(g.coopActive, true);
});

test('Track Fork spawns mid-act and applies chosen route reward', () => {
  const g = newGame(15);
  startRun(g);
  g.distance = g.targetDistance * 0.43;
  step(g, NO_INPUT, DT);
  assert.ok(g.fork && g.fork.active, 'track fork activates near midpoint');

  const scrapBefore = g.scrap;
  assert.equal(pickTrackFork(g, 'left'), true);
  g.fork.distanceLeft = 1;
  advance(g, {}, 0.2);
  assert.equal(g.fork.resolved, true);
  assert.ok(g.scrap >= scrapBefore + 55, 'Spark Tunnel awards +55 Hay-Scrap');
});

test('Clutch [X] Uncouple Rear Car jettisons caboose and obliterates pursuing skiffs', () => {
  const g = newGame(21);
  startRun(g);
  g.enemies.push({
    id: 999,
    kind: 'fox-skiff',
    x: -240,
    y: 0,
    vx: 0,
    vy: 0,
    hp: 60,
    maxHp: 60,
    burn: 0,
    stun: 0,
    attackCd: 2,
    boardCar: null,
    hitFlash: 0,
    alive: true,
  });

  const beforeCars = g.cars.length;
  assert.equal(uncoupleRearCar(g), true);
  assert.equal(g.cars.length, beforeCars - 1);
  assert.equal(g.uncoupled.length, 1);

  advance(g, {}, 0.8);
  assert.ok(
    g.stats.raidersDefeated >= 1,
    'flaming uncoupled car knocks out pursuing skiff',
  );
});

test('Depot allows buying cars, reordering for synergies, repairing, and departing to Act II & Boss', () => {
  const g = newGame(33);
  startRun(g);
  g.distance = g.targetDistance - 1;
  advance(g, {}, 0.2);
  assert.equal(g.state, 'DEPOT');
  assert.equal(g.draftCards.length, 3);

  g.scrap = 300;
  g.cars[1].hp = 40;
  assert.equal(repairAllCarsAtDepot(g), true);
  assert.equal(g.cars[1].hp, g.cars[1].maxHp);

  const bought = buyDraftCar(g, g.draftCards[0].id);
  assert.equal(bought, true);
  assert.equal(g.cars.length, 5);

  const kindBefore = g.cars[1].kind;
  assert.equal(reorderCar(g, 1, 2), true);
  assert.equal(g.cars[2].kind, kindBefore);
  assert.equal(reorderCar(g, 0, 1), false, 'Locomotive stays at index 0');

  departDepot(g);
  assert.equal(g.state, 'RIDING');
  assert.equal(g.act, 2);

  // Reach Act II depot -> depart to Act III Boss
  g.distance = g.targetDistance - 1;
  advance(g, {}, 0.2);
  assert.equal(g.state, 'DEPOT');
  departDepot(g);
  assert.equal(g.state, 'BOSS');
  assert.equal(g.act, 3);
  assert.ok(g.boss !== null);
});

test('Act III Iron Cougar Dreadnought boss vents, Phase 2 transition, and VICTORY work', () => {
  const g = newGame(99);
  startRun(g);
  g.act = 2;
  g.state = 'DEPOT';
  departDepot(g);
  assert.equal(g.state, 'BOSS');
  assert.ok(g.boss);

  // Keep train healthy while Dora fires manned Seed-Mortar at boss vents
  g.dora.pos = 1;
  g.dora.onRoof = true;
  let safety = 0;
  let sawPhase2 = false;
  while (g.state === 'BOSS' && safety++ < 4500) {
    for (const c of g.cars) {
      c.hp = c.maxHp;
      c.fire = 0;
    }
    g.steam = 80;
    step(g, { ...NO_INPUT, act: true }, DT);
    if (g.boss && g.boss.phase === 2) sawPhase2 = true;
  }
  assert.equal(sawPhase2, true, 'boss reaches Phase 2');
  assert.equal(g.state, 'VICTORY', 'defeating Dreadnought triggers VICTORY');
  assert.ok(g.stats.score >= 2500);
});

test('save serialization round-trips victories and discovered synergies', () => {
  const g = newGame(55);
  g.stats.score = 4200;
  g.stats.timeSeconds = 185.4;
  g.stats.synergiesTriggered = ['superheated', 'chili-mortar'];
  const saved = recordRunSave(freshSave(), g, true);
  assert.equal(saved.victories, 1);
  assert.equal(saved.bestScore, 4200);
  const parsed = parseSave(JSON.stringify(saved));
  assert.deepEqual(parsed, saved);
  assert.equal(parseSave('invalid{'), null);
});

test('same seed replays deterministically', () => {
  const a = newGame(515);
  const b = newGame(515);
  startRun(a);
  startRun(b);
  advance(a, { moveX: 0.4, act: true }, 2.0);
  advance(b, { moveX: 0.4, act: true }, 2.0);
  assert.equal(a.distance, b.distance);
  assert.equal(a.steam, b.steam);
  assert.equal(a.enemies.length, b.enemies.length);
  assert.equal(a.stats.score, b.stats.score);
});

if (fails.length > 0) {
  console.error(
    `\niron-whisker: ${passed} passed, ${fails.length} failed (${fails.join(', ')})`,
  );
  process.exit(1);
}
console.log(`iron-whisker: all ${passed} checks passed.`);
