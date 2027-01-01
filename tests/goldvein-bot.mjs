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
  // Full 4-biome campaign balance verification across multiple seeds
  let wins = 0;
  for (const seed of [16201, 16207, 16219]) {
    const res = runBotFullRun({ seed, upgrades: true, maxSteps: 48000 });
    if (res.won) wins += 1;
    console.log(
      `  Seed ${seed}: won=${res.won}, biome=${res.biomeReached}, bosses=${res.bossesCleared}, relics=${res.relics}, duos=[${res.duos.join(', ')}], score=${res.score}`
    );
  }
  assert(wins >= 1, 'Upgraded active bot must be able to clear all 4 biomes and defeat the Clay Dragon');
  console.log(`Goldvein full campaign bot passed (${wins}/3 full 4-biome victories, idle strictly defeated).`);
}
