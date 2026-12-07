import assert from 'node:assert/strict';
import {
  AIM_MAX,
  AIM_MIN,
  DT,
  MAX_ANTE,
  MAX_RELICS,
  buyShopOffer,
  enterEndlessMode,
  fireOrb,
  newGame,
  proceedFromShop,
  rerollShop,
  selectOrbType,
  setAimAngle,
  setupAnte,
  startRun,
  step,
} from '../.checks/gourd-fever-game.js';

const QUICK = process.argv.includes('--quick');
const TARGET_ANTE = QUICK ? 4 : MAX_ANTE;

const RELIC_PRIORITY = [
  'glass-monocle',
  'fever-crown',
  'twin-launcher',
  'acorn-storm',
  'echo-prism',
  'overclock-gear',
  'combo-metronome',
  'chain-conductor',
  'portal-resonance',
  'brass-polishing',
  'lucky-clover',
  'golden-bucket',
  'fever-magnet',
  'blast-powder',
  'midas-gourd',
  'velvet-cushion',
  'wide-chute',
  'seed-pouch',
];

function cloneGame(g) {
  return structuredClone(g);
}

function chooseOrbForBoard(g) {
  const unhitMult = g.pegs.filter(
    (p) => !p.cleared && !p.hit && p.kind === 'mult',
  ).length;
  const unhitFever = g.pegs.filter(
    (p) => !p.cleared && !p.hit && p.kind === 'fever',
  ).length;

  if (unhitMult > 0 && g.orbCharges['split-seed'] > 0) return 'split-seed';
  if (
    g.orbCharges['volt-orb'] > 0 &&
    g.pegs.filter((p) => !p.cleared).length > 14
  ) {
    return 'volt-orb';
  }
  if (g.orbCharges['ghost-orb'] > 0) return 'ghost-orb';
  if (unhitFever <= 5 && g.orbCharges['gravity-plum'] > 0) {
    return 'gravity-plum';
  }
  if (g.orbCharges['meteor-orb'] > 0) return 'meteor-orb';
  return 'brass-acorn';
}

function simulateCandidateShot(g, angle, orbType) {
  const sim = cloneGame(g);
  selectOrbType(sim, orbType);
  setAimAngle(sim, angle);
  fireOrb(sim);

  const initFever = sim.feverRemaining;
  const initScore = sim.score;
  const initOrbs = sim.orbsLeft;
  let ticks = 0;

  while (
    (sim.state === 'FIRING' || sim.state === 'SHOT_RESOLVE') &&
    ticks < 60 * 14
  ) {
    step(sim, DT);
    ticks++;
  }

  const scoreDelta =
    sim.state === 'SHOP' || sim.state === 'VICTORY'
      ? 10_000_000 + sim.score
      : sim.score - initScore;
  const feverDelta = Math.max(0, initFever - sim.feverRemaining);
  const freeOrbBonus = Math.max(0, sim.orbsLeft - initOrbs) * 1800;
  return scoreDelta + feverDelta * 900 + freeOrbBonus;
}

function chooseBestShot(g) {
  const primaryOrb = chooseOrbForBoard(g);
  const candidates =
    primaryOrb === 'brass-acorn'
      ? ['brass-acorn']
      : [primaryOrb, 'brass-acorn'];
  const angleSteps = QUICK ? 11 : 13;

  let bestScore = -1;
  let bestAngle = Math.PI / 2;
  let bestOrb = primaryOrb;

  for (const orbType of candidates) {
    for (let i = 0; i < angleSteps; i++) {
      const frac = i / (angleSteps - 1);
      const ang = AIM_MIN + 0.1 + frac * (AIM_MAX - AIM_MIN - 0.2);
      const val = simulateCandidateShot(g, ang, orbType);
      if (val > bestScore) {
        bestScore = val;
        bestAngle = ang;
        bestOrb = orbType;
      }
    }
  }
  return { angle: bestAngle, orbType: bestOrb };
}

function shopWisely(g) {
  if (g.state !== 'SHOP') return;
  for (let pass = 0; pass < 2; pass++) {
    const ranked = g.shopOffers
      .map((o, idx) => ({
        idx,
        offer: o,
        rank: RELIC_PRIORITY.indexOf(o.relicId),
      }))
      .filter((x) => !x.offer.sold && x.offer.cost <= g.coins)
      .sort((a, b) => a.rank - b.rank);

    for (const item of ranked) {
      if (g.relics.length >= MAX_RELICS) break;
      if (item.offer.cost <= g.coins) {
        buyShopOffer(g, item.idx);
      }
    }

    if (g.relics.length < MAX_RELICS && g.coins >= g.rerollCost + 6) {
      rerollShop(g);
    } else {
      break;
    }
  }
}

// Part 1: Play full pegboard roguelike run (Antes 1..4 in --quick, or full 1..10 Victory!)
{
  const g = newGame(12777);
  startRun(g, 12777);

  let shotsTotal = 0;
  let feverClears = 0;

  while (g.state !== 'VICTORY' && g.state !== 'RUN_OVER') {
    if (g.state === 'AIMING') {
      const { angle, orbType } = chooseBestShot(g);
      selectOrbType(g, orbType);
      setAimAngle(g, angle);
      assert.equal(fireOrb(g), true);
      shotsTotal++;
    } else if (g.state === 'SHOP') {
      console.log(
        `[bot:ante-${g.ante}] CLEARED ${g.boardName} | score=${g.score}/${g.targetScore} | coins=$${g.coins} | relics=${g.relics.length}`,
      );
      if (g.ante >= TARGET_ANTE && QUICK) {
        break;
      }
      shopWisely(g);
      proceedFromShop(g);
    } else {
      step(g, DT);
      if (g.events.some((e) => e.k === 'fever-time')) {
        feverClears++;
      }
    }

    assert.ok(shotsTotal < 200, 'bot must not exceed shot safety ceiling');
  }

  if (QUICK) {
    assert.ok(
      g.ante >= TARGET_ANTE && g.state !== 'RUN_OVER',
      `Quick bot should clear through Ante ${TARGET_ANTE} (got state=${g.state}, ante=${g.ante})`,
    );
    console.log(
      `[gourd-fever-bot --quick] PASSED Antes 1-${TARGET_ANTE} | totalScore=${g.totalRunScore} | relics=[${g.relics.join(', ')}] | feverClears=${feverClears}`,
    );
  } else {
    assert.equal(
      g.state,
      'VICTORY',
      `Full bot must conquer Ante 10 Victory (got state=${g.state}, ante=${g.ante}, score=${g.score}/${g.targetScore})`,
    );
    console.log(
      `[gourd-fever-bot] VICTORY! Ante 1-10 conquered | totalScore=${g.totalRunScore} | bestShot=${g.bestShotTotal} | relics=[${g.relics.join(', ')}] | feverClears=${feverClears}`,
    );

    // Verify Endless Fever Mode transition works cleanly after Ante 10 Victory
    assert.equal(enterEndlessMode(g), true);
    shopWisely(g);
    proceedFromShop(g);
    assert.equal(g.ante, 11);
    assert.equal(g.endless, true);
  }
}

// Part 2: Verify failed-Ante RUN_OVER transition cleanly
{
  const g = newGame(99901);
  startRun(g, 99901);
  setupAnte(g, 10);
  g.state = 'AIMING';
  g.orbsLeft = 1;
  g.pegs = [
    {
      id: 9991,
      x: 70,
      y: 160,
      r: 13,
      kind: 'fever',
      hit: false,
      cleared: false,
      hitTime: -1,
      pulse: 0,
    },
  ];
  g.feverTotal = 1;
  g.feverRemaining = 1;
  g.gears = [];
  g.portals = [];
  g.bucketX = 95;
  g.bucketVx = 0;

  setAimAngle(g, 0.35);
  assert.equal(fireOrb(g), true);

  let sawRunOver = false;
  for (let i = 0; i < 60 * 10 && g.state !== 'RUN_OVER'; i++) {
    step(g, DT);
    if (g.events.some((e) => e.k === 'run-over')) sawRunOver = true;
  }

  assert.equal(
    g.state,
    'RUN_OVER',
    'exhausting orbs below target must enter RUN_OVER',
  );
  assert.equal(sawRunOver, true, 'must emit run-over event');
  console.log('[gourd-fever-bot] Failed-Ante RUN_OVER verification PASSED!');
}
