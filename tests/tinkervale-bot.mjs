import assert from 'node:assert/strict';
import { runBotFullRun } from '../.checks/tinkervale-bot.js';

const quick = process.argv.includes('--quick');

// Idle bot MUST strictly lose (no free wins!)
const idle = runBotFullRun(16601, true, 60 * 140);
assert.equal(idle.phase, 'defeat', `Idle bot must lose, got ${idle.phase}`);

if (quick) {
  const res = runBotFullRun(16601, false);
  assert.equal(res.won, true, `Active bot must win 4-Diorama campaign, got phase=${res.phase} diorama=${res.dioramaReached} wave=${res.waveReached}`);
  assert.equal(res.bossesDefeated, 4, `Expected 4 bosses defeated, got ${res.bossesDefeated}`);
  assert.ok(res.masterworks.length >= 2, `Expected >=2 Masterwork Synergies, got ${res.masterworks.join(', ')}`);
  console.log(
    `Tinkervale quick bot passed: idle=defeat, active won=true, dioramas=4, bosses=${res.bossesDefeated}, blueprints=${res.blueprints}, masterworks=${res.masterworks.length}, dominos=${res.dominoBowls}, overclocks=${res.overclocks}, score=${res.score}.`
  );
} else {
  const seeds = [16601, 16607, 16619];
  for (const seed of seeds) {
    const res = runBotFullRun(seed, false);
    console.log(
      `  Seed ${seed}: won=${res.won}, diorama=${res.dioramaReached}, bosses=${res.bossesDefeated}, blueprints=${res.blueprints}, masterworks=[${res.masterworks.join(', ')}], dominos=${res.dominoBowls}, overclocks=${res.overclocks}, hearth=${res.hearthHp}, score=${res.score}`
    );
    assert.equal(res.won, true, `Seed ${seed} must win all 4 Dioramas`);
    assert.equal(res.bossesDefeated, 4, `Seed ${seed} must defeat all 4 Wind-Up Bosses`);
  }
  console.log('Tinkervale full campaign bot passed (3/3 full 4-Diorama victories, idle strictly defeated).');
}
