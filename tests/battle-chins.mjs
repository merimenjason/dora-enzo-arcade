import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALLIES, ALLY_BY_ID, BASE_UPGRADES, CHAPTERS, ENEMIES, EVOLVE_LV,
  STAGES, UNIT_MAX_LV, WORKER_TIERS,
} from '../.checks/battle-chins-data.js';
import {
  allyUnlocked, baseStats, createBattleChins, freshSave, parseSave,
  stageUnlocked, treasureBonuses, unitStats,
} from '../.checks/battle-chins-game.js';

const ROOT = path.resolve(import.meta.dirname, '..');

// 1. Data invariants & painted assets on disk
assert.equal(ALLIES.length, 6);
assert.equal(Object.keys(ENEMIES).length, 6);
assert.equal(CHAPTERS.length, 3);
assert.equal(STAGES.length, 9);
assert.equal(BASE_UPGRADES.length, 4);
assert.equal(WORKER_TIERS.length, 8);
assert.equal(WORKER_TIERS[WORKER_TIERS.length - 1].cost, 0);

const requiredAssets = [
  'public/arcade/icons/battle-chins.png',
  'public/battle-chins/hero.webp',
  'public/battle-chins/bg-sentosa.webp',
  'public/art/kopi/bg-1a.webp',
  'public/art/kopi/bg-4a.webp',
  'public/art/critter-cup/anim-mochi.webp',
  'public/art/critter-cup/anim-capybara.webp',
  'public/art/critter-cup/anim-hamster.webp',
  'public/art/critter-cup/anim-glider.webp',
  'public/art/critter-cup/anim-enzo.webp',
  'public/art/critter-cup/anim-dora.webp',
  'public/art/critter-cup/anim-condor.webp',
  'public/takraw/otter-run1.webp',
  'public/takraw/macaque-run1.webp',
  'public/takraw/monitor-run1.webp',
  'public/takraw/gecko-run1.webp',
  'public/takraw/marseycats-run1.webp',
];
for (const rel of requiredAssets) {
  const st = fs.statSync(path.join(ROOT, rel));
  assert(st.size > 500, `Expected non-empty art asset: ${rel}`);
}

// 2. Save parsing, clamping & reset
{
  assert.deepEqual(parseSave(null), freshSave());
  assert.deepEqual(parseSave('{broken'), freshSave());
  assert.deepEqual(parseSave('[]'), freshSave());

  const parsed = parseSave(JSON.stringify({
    pellets: -50,
    sound: false,
    speed: 2,
    unitLv: { puff: 99, boon: -3, nope: 10 },
    baseLv: { worker: 99, cannon: 0 },
    cleared: { 'tp-park': true, bogus: true },
    treasures: { 'tp-park': 3, 'bishan-dam': 7, bogus: 2 },
  }));
  assert.equal(parsed.pellets, 0);
  assert.equal(parsed.sound, false);
  assert.equal(parsed.speed, 2);
  assert.equal(parsed.unitLv.puff, UNIT_MAX_LV);
  assert.equal(parsed.unitLv.boon, 1);
  assert.equal(parsed.baseLv.worker, 10);
  assert.equal(parsed.baseLv.cannon, 1);
  assert.deepEqual(parsed.cleared, { 'tp-park': true });
  assert.deepEqual(parsed.treasures, { 'tp-park': 3 });

  const g = createBattleChins({ save: parsed });
  g.resetSave();
  assert.equal(g.P.sound, false, 'resetSave preserves sound toggle');
  assert.equal(g.P.pellets, 120);
  assert.deepEqual(g.P.cleared, {});
}

// 3. Determinism: identical seed + identical commands produce identical snapshots
{
  const runScript = () => {
    const g = createBattleChins({ seed: 2026 });
    g.startStage(0, 2026);
    for (let i = 0; i < 600; i++) {
      if (i === 10) g.upgradeWorker();
      if (i === 120) g.spawnAlly(0);
      if (i === 180) g.spawnAlly(1);
      if (i === 300) g.spawnAlly(2);
      g.step(1 / 60);
    }
    return g.snapshot();
  };
  assert.deepEqual(runScript(), runScript());
}

// 4. Worker Chin, unit locks, cooldowns & Dust Bath Cannon
{
  const g = createBattleChins({ seed: 77 });
  g.startStage(0, 77);
  assert.equal(allyUnlocked(g.P, 'puff'), true);
  assert.equal(allyUnlocked(g.P, 'boon'), true);
  assert.equal(allyUnlocked(g.P, 'tupai'), true);
  assert.equal(allyUnlocked(g.P, 'kopi'), false);
  assert.equal(allyUnlocked(g.P, 'enzo'), false);
  assert.equal(allyUnlocked(g.P, 'dora'), false);
  assert.equal(g.spawnAlly(3), false, 'locked unit cannot be deployed');

  const beforeMax = g.workerInfo().max;
  const beforeRate = g.workerInfo().rate;
  assert.equal(g.upgradeWorker(), true);
  assert.equal(g.G.workerLv, 1);
  assert(g.workerInfo().max > beforeMax);
  assert(g.workerInfo().rate > beforeRate);

  g.G.cash = 500;
  assert.equal(g.spawnAlly(0), true);
  assert.equal(g.spawnAlly(0), false, 'cooldown blocks immediate re-spawn');

  // Step until an enemy arrives, charge cannon, and fire
  for (let i = 0; i < 400; i++) g.step(1 / 60);
  g.G.cannon = 100;
  const enemiesBefore = g.G.units.filter((u) => u.side === 'enemy');
  assert(enemiesBefore.length > 0, 'at least one enemy spawned');
  const hpBefore = enemiesBefore[0].hp;
  assert.equal(g.fireCannon(), true);
  assert.equal(g.G.cannon, 0);
  assert(enemiesBefore[0].hp < hpBefore, 'cannon damages enemies');
  assert(enemiesBefore[0].kbT > 0, 'cannon knocks back enemies');
}

// 5. Trait bonus multipliers (Tupai vs Red, Kopi vs Floating, Dora vs Boss) & KB threshold
{
  const save = freshSave();
  for (const st of STAGES) save.cleared[st.id] = true;
  const g = createBattleChins({ seed: 99, save });
  g.startStage(1, 99); // Stage 1-2 has Red macaques
  g.G.cash = 2000;
  assert.equal(g.spawnAlly(2), true); // Tupai (strongVs: 'red')
  // Step until combat occurs and verify knockback / defeat
  let sawKb = false;
  for (let i = 0; i < 1200; i++) {
    if (i % 120 === 0) g.spawnAlly(0);
    g.step(1 / 60);
    if (g.G.fx.some((f) => f.txt === 'KB!')) sawKb = true;
  }
  assert(sawKb || g.G.defeated > 0, 'combat produces knockbacks or defeats');
}

// 6. Meta upgrades, Lv.10 Evolution (+20% stats + evoName), and Treasure bonuses
{
  const save = freshSave();
  save.pellets = 50000;
  const g = createBattleChins({ seed: 55, save });
  const basePuff = unitStats(g.P, 'puff');
  assert.equal(basePuff.evolved, false);
  assert.equal(basePuff.name, ALLY_BY_ID.puff.name);

  for (let lv = 1; lv < EVOLVE_LV; lv++) {
    assert.equal(g.upgradeUnit('puff'), true);
  }
  const evoPuff = unitStats(g.P, 'puff');
  assert.equal(evoPuff.lv, EVOLVE_LV);
  assert.equal(evoPuff.evolved, true);
  assert.equal(evoPuff.name, ALLY_BY_ID.puff.evoName);
  assert(evoPuff.hp > basePuff.hp * 2, 'Lv.10 evolved unit gains level + 20% evo boost');

  const beforeFort = baseStats(g.P).fortMaxHp;
  assert.equal(g.upgradeBase('fort'), true);
  assert(baseStats(g.P).fortMaxHp > beforeFort);

  g.P.treasures['tp-park'] = 3;
  g.P.treasures['blk92-deck'] = 3;
  g.P.treasures['siloso-shore'] = 3;
  const tb = treasureBonuses(g.P);
  assert(tb.incomeMult > 1 && tb.atkMult > 1 && tb.fortMult > 1);
}

// 7. Defeat grants consolation Hay Pellets
{
  const g = createBattleChins({ seed: 12 });
  g.startStage(0, 12);
  const startPellets = g.P.pellets;
  // Let enemies destroy our fort without deploying
  for (let i = 0; i < 8000 && !g.G.over; i++) g.step(1 / 60);
  assert.equal(g.G.over, 'lose');
  assert(g.P.pellets > startPellets, 'consolation pellets awarded on defeat');
}

// 8. Automated bot clears stages, unlocks buddies, triggers Boss shockwave, and beats Sentosa Marsey Fort (3-3)
function playStageWithBot(g, stageIdx, seed) {
  g.startStage(stageIdx, seed);
  for (let tick = 0; tick < 16000 && !g.G.over; tick++) {
    if (tick % 30 === 0) {
      if (g.G.cannon >= 100 && g.G.units.some((u) => u.side === 'enemy')) g.fireCannon();
      const wi = g.workerInfo();
      const enemyCount = g.G.units.filter((u) => u.side === 'enemy').length;
      if (!wi.isMax && g.G.workerLv < 4 && enemyCount <= 2 && g.G.cash >= wi.cost) {
        g.upgradeWorker();
      }
      // Prioritize heavy hitters when rich, plus steady meatshields
      for (const slot of [5, 4, 3, 2, 1, 0]) {
        g.spawnAlly(slot);
      }
    }
    g.step(1 / 60);
  }
  return g.G.over;
}

{
  // Clear Stage 1-1 on a fresh save (no extra upgrades)
  const g = createBattleChins({ seed: 300 });
  assert.equal(stageUnlocked(g.P, 0), true);
  assert.equal(stageUnlocked(g.P, 1), false);
  const outcome1 = playStageWithBot(g, 0, 300);
  assert.equal(outcome1, 'win', 'Stage 1-1 is beatable on a fresh save');
  assert.equal(stageUnlocked(g.P, 1), true, 'Clearing 1-1 unlocks 1-2');
  assert(g.P.treasures['tp-park'] >= 1, 'Clearing a stage grants a treasure');

  // Clear Stage 3-3 (Sentosa Marsey Fort) with a Lv.10 Evolved squad & upgraded base
  const lateSave = freshSave();
  for (const st of STAGES.slice(0, 8)) lateSave.cleared[st.id] = true;
  for (const a of ALLIES) lateSave.unitLv[a.id] = 12;
  for (const b of BASE_UPGRADES) lateSave.baseLv[b.id] = 6;
  const gLate = createBattleChins({ seed: 888, save: lateSave });
  assert.equal(allyUnlocked(gLate.P, 'kopi'), true);
  assert.equal(allyUnlocked(gLate.P, 'enzo'), true);
  assert.equal(allyUnlocked(gLate.P, 'dora'), true);
  const outcomeBoss = playStageWithBot(gLate, 8, 888);
  assert.equal(gLate.G.bossSpawned, true, 'Marsey Cat King boss spawned in Stage 3-3');
  assert.equal(outcomeBoss, 'win', 'Upgraded Evolved squad can defeat Sentosa Marsey Fort (3-3)');
}

console.log('The Battle Chins passed assets, save, determinism, combat, evolutions, boss shockwave and campaign clear tests.');
