import assert from 'node:assert/strict';
import { ARENAS } from '../.checks/gasing-data.js';
import { createGameState } from '../.checks/gasing-game.js';
import { runBotArena, runBotCampaign, runBotEndless } from '../.checks/gasing-bot.js';

const quick = process.argv.includes('--quick');

// --sweep runs 50 attempts per arena and policy. The quick and default
// checks use shorter prefixes of exactly the same reproducible seed list.
const sweep = process.argv.includes('--sweep');
const count = sweep ? 50 : quick ? 1 : 6;
const policies = quick
  ? ['idle', 'mash']
  : ['idle', 'perfect-idle', 'mash', 'assist', 'rush', 'keyboard', 'expert'];
for (const policy of policies) {
  let wins = 0,
    masteries = 0,
    elapsed = 0,
    shortestFinal = Infinity;
  const attempts = ARENAS.length * count;
  for (const arena of ARENAS) {
    let cleared = 0;
    for (let i = 0; i < count; i++) {
      const seed = 1234 + i * 71;
      const s = createGameState(seed);
      const r = runBotArena(s, arena.index, { seed, policy });
      const id = policy + ' / ' + arena.name + ' / ' + seed;
      assert(s.summary && ['defeat', 'victory'].includes(s.phase), 'Unfinished simulation ' + id);
      assert(Number.isFinite(s.elapsed) && s.elapsed > 0, 'Invalid clock ' + id);
      for (const t of [s.player, ...s.rivals]) {
        assert(
          [t.x, t.z, t.vx, t.vz, t.rpm, t.precession, t.momentum].every(Number.isFinite),
          'Invalid physics ' + id
        );
      }
      if (r.won) {
        wins++;
        cleared++;
        if (s.summary.starsEarned === 3) masteries++;
        if (arena.bossPattern === 'imperial') {
          assert.equal(s.rivals[0].aiPhase, 3, 'Incomplete final ' + id);
          shortestFinal = Math.min(shortestFinal, s.elapsed);
        }
      }
      elapsed += s.elapsed;
    }
    if (policy === 'expert') assert(cleared > 0, 'Unwinnable arena ' + arena.name);
  }
  console.log(
    policy +
      ' · ' +
      wins +
      '/' +
      attempts +
      ' won · ' +
      masteries +
      ' mastered · ' +
      (elapsed / attempts).toFixed(1) +
      's mean'
  );
  if (['idle', 'perfect-idle', 'mash'].includes(policy)) assert.equal(wins, 0, policy + ' should never win');
  if (['assist', 'rush'].includes(policy)) assert(wins / attempts < 0.06, 'Indiscriminate dash spam should fail');
  if (policy === 'keyboard') assert(wins / attempts > 0.4, 'Eight-direction steering should support skilled wins');
  if (policy === 'expert') {
    assert(wins / attempts >= 0.72, 'Tactical play should consistently beat the campaign');
    assert(elapsed / attempts >= 18 && shortestFinal >= 10, 'Boss pacing regressed');
    assert(masteries > 0 && masteries < wins * 0.9, 'A win should not guarantee mastery');
  }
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
  console.log(
    `Crown of the Gasing quick bot passed: Arena 1 (${r1.elapsed.toFixed(1)}s, ${r1.koMethod}), Arena 7 cleared, Endless wave ${endRes.cleared}.`
  );
} else {
  // Full 7-arena campaign progression + Endless 3-wave run!
  const camp = runBotCampaign(16001);
  for (const r of camp.results) {
    assert.equal(r.won, true, `Bot failed to clear ${r.arena} within 4 attempts`);
    console.log(`  PASS ${r.arena} — cleared in ${r.elapsed.toFixed(1)}s (${r.koMethod}, attempt ${r.attempts})`);
  }
  const endRes = runBotEndless(9090, 3);
  assert(endRes.cleared >= 3, `Expected bot to clear 3 Endless waves, got ${endRes.cleared}`);
  console.log(
    `Crown of the Gasing full campaign bot passed all 7 arenas + ${endRes.cleared} Endless waves (score ${endRes.score}).`
  );
}
