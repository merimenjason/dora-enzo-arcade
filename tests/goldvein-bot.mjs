import assert from 'node:assert/strict';
import { runBotFullRun } from '../.checks/goldvein-bot.js';

const quick = process.argv.includes('--quick');

// 1. Verify an idle player loses (standing still must not clear the game)
{
  const idleRes = runBotFullRun({ seed: 16299, idle: true, maxSteps: 14000 });
  assert.equal(idleRes.won, false, 'Idle player must not win Goldvein');
  assert.equal(idleRes.phase, 'defeat', `Idle player should be defeated (got ${JSON.stringify(idleRes)})`);
}

if (quick) {
  // Fast CI balance check: active bot clears at least Biome 2 boss & scores well
  const res = runBotFullRun({ seed: 16201, upgrades: true, maxSteps: 36000 });
  assert(
    res.bossesCleared >= 2 || res.won,
    `Quick bot should clear at least 2 biome bosses (got ${JSON.stringify(res)})`
  );
  console.log(
    `Goldvein quick bot passed: idle=defeat, active reached Biome ${res.biomeReached}, bossesCleared=${res.bossesCleared}, won=${res.won}, relics=${res.relics}, duos=${res.duos.length}.`
  );
} else {
  // Full six-biome campaign balance verification across multiple seeds
  let wins = 0;
  for (const seed of [16201, 16207, 16219]) {
    const res = runBotFullRun({ seed, upgrades: true, maxSteps: 48000 });
    if (res.won) {
      assert(res.bossesCleared >= 6);
      wins += 1;
    }
    assert(res.duos.length <= 3);
    for (const b of res.splits) {
      assert(b.attacks > 0, 'A completed guardian fight must reach an actual attack');
      assert(b.seconds >= 12, 'A guardian should survive the opening salvo');
    }
    console.log(
      `  Seed ${seed}: won=${res.won}, biome=${res.biomeReached}, bosses=${res.bossesCleared}, relics=${res.relics}, duos=[${res.duos.join(', ')}], score=${res.score}`
    );
  }
  assert(wins >= 1, 'Upgraded active bot must be able to clear all six main biomes');
  // A seven-boss route can still fail. Check reachability across distinct builds.
  const hidden = [16208, 16201, 16207, 16219].map((seed) => runBotFullRun({ seed, upgrades: true, heart: true }));
  const clears = hidden.filter((r) => r.trueEnding && r.bossesCleared === 7);
  assert(clears.length > 0, 'An upgraded pilot should recover three seals and be able to finish the Heart');
  console.log(
    'Heart of the Vein cleared on ' + clears.length + '/4 seal routes. Final fights in seconds',
    clears.map((a) => a.splits.at(-1).seconds)
  );
  console.log(`Goldvein full campaign bot passed (${wins}/3 full six-biome victories, idle strictly defeated).`);
}

if (process.argv.includes('--sweep')) {
  // Keep a fixed matched sample. One upgrade can change hit order, loot and all subsequent RNG.
  for (const upgrades of [false, true]) {
    const runs = Array.from({ length: 150 }, (_, i) => runBotFullRun({ seed: 16201 + i, upgrades }));
    const fights = runs.flatMap((r) => r.splits);
    const times = Array.from({ length: 6 }, (_, i) => {
      const samples = fights.filter((f) => f.boss === i);
      return Math.round(samples.reduce((total, f) => total + f.seconds, 0) / samples.length);
    });
    assert(
      runs.every((r) => r.phase === 'victory' || r.phase === 'defeat'),
      'A campaign failed to finish'
    );
    assert(
      fights.every((f) => f.attacks > 0),
      'A guardian fell before its first attack'
    );
    console.log(
      upgrades ? 'Upgraded' : 'Fresh',
      runs.filter((r) => r.won).length + '/150 wins',
      fights.length,
      'cleared guardians, mean seconds per boss',
      times
    );
  }
}
