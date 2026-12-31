import assert from 'node:assert/strict';
import { createGameState } from '../.checks/gasing-game.js';
import { runBotArena, runBotCampaign, runBotEndless } from '../.checks/gasing-bot.js';

const quick = process.argv.includes('--quick');

// 1. Verify an idle player loses Arena 1 (standing still cannot accidentally beat a boss)
{
  const idleState = createGameState(16099);
  const idleRes = runBotArena(idleState, 0, { seed: 16099, idle: true, maxSeconds: 120 });
  assert.equal(idleRes.won, false, 'Idle player must not win Arena 1');
}

if (quick) {
  // Fast CI balance check: Arena 1 + Arena 7 (with upgraded kit) + Endless wave 1
  const s1 = createGameState(16001);
  const r1 = runBotArena(s1, 0, { seed: 16001, maxSeconds: 110 });
  assert.equal(r1.won, true, `Bot should clear Arena 1 (got ${JSON.stringify(r1)})`);

  const s7 = createGameState(16007);
  s7.save.shards = 900;
  s7.save.unlockedArenas = 7;
  s7.save.arenaStars = [3, 3, 3, 3, 3, 3, 0];
  s7.save.ownedCrowns.push('dragon');
  s7.save.ownedCores.push('ember');
  s7.save.ownedTips.push('twinedge');
  s7.save.loadout = { crown: 'dragon', core: 'ember', tip: 'twinedge' };
  let won7 = false;
  for (let a = 0; a < 3 && !won7; a++) {
    won7 = runBotArena(s7, 6, { seed: 16007 + a * 19, maxSeconds: 130 }).won;
  }
  assert.equal(won7, true, 'Forged endgame kit should defeat Grandmaster Keng on Arena 7');

  const endRes = runBotEndless(9090, 1);
  assert(endRes.cleared >= 1, 'Bot should clear at least 1 Endless wave');
  console.log(`Crown of the Gasing quick bot passed: Arena 1 (${r1.elapsed.toFixed(1)}s, ${r1.koMethod}), Arena 7 cleared, Endless wave ${endRes.cleared}.`);
} else {
  // Full 7-arena campaign progression + Endless 3-wave run!
  const camp = runBotCampaign(16001);
  for (const r of camp.results) {
    assert.equal(r.won, true, `Bot failed to clear ${r.arena} within 4 attempts`);
    console.log(`  PASS ${r.arena} — cleared in ${r.elapsed.toFixed(1)}s (${r.koMethod}, attempt ${r.attempts})`);
  }
  const endRes = runBotEndless(9090, 3);
  assert(endRes.cleared >= 3, `Expected bot to clear 3 Endless waves, got ${endRes.cleared}`);
  console.log(`Crown of the Gasing full campaign bot passed all 7 arenas + ${endRes.cleared} Endless waves (score ${endRes.score}).`);
}
