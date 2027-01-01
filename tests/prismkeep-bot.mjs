import assert from 'node:assert/strict';
import { runBotFullRun } from '../.checks/prismkeep-bot.js';

const quick = process.argv.includes('--quick');

// 1. Verify an idle player loses (standing still must not clear the game)
{
  const idleRes = runBotFullRun({ seed: 16599, idle: true, maxSteps: 14000 });
  assert.equal(idleRes.won, false, 'Idle player must not win Prismkeep');
  assert.equal(idleRes.phase, 'defeat', `Idle player should be defeated (got ${JSON.stringify(idleRes)})`);
}

if (quick) {
  const res = runBotFullRun({ seed: 16501, upgrades: true, maxSteps: 40000 });
  assert(
    res.bossesCleared >= 2 || res.won,
    `Quick bot should clear at least 2 Sanctum Archons (got ${JSON.stringify(res)})`
  );
  console.log(
    `Prismkeep quick bot passed: idle=defeat, active reached Sanctum ${res.sanctumReached}, bossesCleared=${res.bossesCleared}, won=${res.won}, shards=${res.shards}, roses=${res.roses.length}, banks=${res.mirrorBanks}.`
  );
} else {
  let wins = 0;
  for (const seed of [16501, 16507, 16519]) {
    const res = runBotFullRun({ seed, upgrades: true, maxSteps: 48000 });
    if (res.won) wins += 1;
    console.log(
      `  Seed ${seed}: won=${res.won}, sanctum=${res.sanctumReached}, bosses=${res.bossesCleared}, shards=${res.shards}, roses=[${res.roses.join(', ')}], banks=${res.mirrorBanks}, score=${res.score}`
    );
  }
  assert(wins >= 1, 'Upgraded active bot must be able to clear all 4 Sanctums and defeat Sol-Astrum');
  console.log(`Prismkeep full campaign bot passed (${wins}/3 full 4-Sanctum victories, idle strictly defeated).`);
}
