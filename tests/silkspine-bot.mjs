import assert from 'node:assert/strict';
import { runBotFullRun } from '../.checks/silkspine-bot.js';

const quick = process.argv.includes('--quick');

// 1. Verify an idle player loses (standing still must not clear the game)
{
  const idleRes = runBotFullRun({ seed: 16499, idle: true, maxSteps: 14000 });
  assert.equal(idleRes.won, false, 'Idle player must not win Silkspine');
  assert.equal(idleRes.phase, 'defeat', `Idle player should be defeated (got ${JSON.stringify(idleRes)})`);
}

if (quick) {
  const res = runBotFullRun({ seed: 16401, upgrades: true, maxSteps: 40000 });
  assert(
    res.bossesCleared >= 2 || res.won,
    `Quick bot should clear at least 2 Act Colossi (got ${JSON.stringify(res)})`
  );
  console.log(
    `Silkspine quick bot passed: idle=defeat, active reached Act ${res.actReached}, bossesCleared=${res.bossesCleared}, won=${res.won}, seals=${res.seals}, duals=${res.duals.length}, sealsShattered=${res.sealsShattered}.`
  );
} else {
  let wins = 0;
  for (const seed of [16401, 16407, 16419]) {
    const res = runBotFullRun({ seed, upgrades: true, maxSteps: 48000 });
    if (res.won) wins += 1;
    console.log(
      `  Seed ${seed}: won=${res.won}, act=${res.actReached}, bosses=${res.bossesCleared}, seals=${res.seals}, duals=[${res.duals.join(', ')}], score=${res.score}`
    );
  }
  assert(wins >= 1, 'Upgraded active bot must be able to clear all 4 Acts and defeat the Kintsugi Shogun');
  console.log(`Silkspine full campaign bot passed (${wins}/3 full 4-Act victories, idle strictly defeated).`);
}
