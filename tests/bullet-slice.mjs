import assert from 'node:assert/strict';
import {
  DEFLECT_FOCUS_REFUND,
  DEFLECT_HIT_STOP,
  DT,
  FOCUS_MAX,
  HERO_STATS,
  SAVE_KEY,
  SLOW_MO_SCALE,
  STAGES,
  advanceFromReplay,
  computeDashPreview,
  computeRank,
  emptyInput,
  freshSave,
  loadStage,
  newGame,
  parseSave,
  recordStageClear,
  restartStage,
  step,
  swapHero,
} from '../.checks/bullet-slice-game.js';

// 1. All 15 hand-crafted stages across 3 Acts + Stage 15 Samurai Iron-Beak Boss
{
  assert.equal(STAGES.length, 15, 'must have exactly 15 stages');
  assert.equal(SAVE_KEY, 'bullet-slice-v1');
  for (let i = 0; i < STAGES.length; i++) {
    const st = STAGES[i];
    assert.equal(st.number, i + 1);
    assert.equal(st.act, Math.floor(i / 5) + 1);
    assert.ok(st.enemies.length >= 1, `Stage ${st.number} must have enemies`);
    assert.ok(st.parS > 0 && st.parA > st.parS);
  }
  const bossStage = STAGES[14];
  assert.equal(bossStage.enemies.length, 1);
  assert.equal(bossStage.enemies[0].kind, 'boss');
}

// 2. Time-bend 12% Slow-Mo drains Focus & recharges faster for Enzo than Dora
{
  const g = newGame(1, 'dora', 101);
  loadStage(g, 1, 'dora', 'PLAYING');
  const startFocus = g.player.focus;
  assert.equal(startFocus, FOCUS_MAX);

  const aimInp = {
    ...emptyInput(),
    aimHold: true,
    aimX: g.player.x + 200,
    aimY: g.player.y,
  };
  for (let i = 0; i < 30; i++) {
    step(g, aimInp, DT);
  }
  assert.equal(g.timeScale, SLOW_MO_SCALE, 'must bend time to 12%');
  assert.ok(g.player.focus < startFocus - 20, 'slow-mo must drain focus');
  assert.ok(
    g.simTime < 0.1,
    `simTime (${g.simTime}) should advance slowly during slow-mo`,
  );

  // Measure Dora regen over 15 frames vs Enzo regen over 15 frames
  const doraAfterDrain = g.player.focus;
  // Release on frame 1 (executes dash), wait 15 idle frames
  step(g, emptyInput(), DT);
  const doraStartRegen = g.player.focus;
  for (let i = 0; i < 15; i++) step(g, emptyInput(), DT);
  const doraGain = g.player.focus - doraStartRegen;

  loadStage(g, 1, 'enzo', 'PLAYING');
  g.player.focus = doraAfterDrain;
  const enzoStartRegen = g.player.focus;
  for (let i = 0; i < 15; i++) step(g, emptyInput(), DT);
  const enzoGain = g.player.focus - enzoStartRegen;

  assert.ok(
    enzoGain > doraGain,
    `Enzo regen (${enzoGain}) must exceed Dora (${doraGain})`,
  );
}

// 3. Dash-slash wall clipping keeps player cleanly outside solid walls
{
  const g = newGame(1, 'dora', 102);
  loadStage(g, 1, 'dora', 'PLAYING');
  // Stage 1 has wall at x: 380, y: 120, w: 36, h: 110
  g.player.x = 300;
  g.player.y = 175;
  const prev = computeDashPreview(g, 500, 175);
  assert.equal(prev.blockedByWall, true, 'preview must clip against wall');
  assert.ok(
    prev.x1 <= 380 - 11,
    `clipped x1 (${prev.x1}) must stop before wall left edge 380`,
  );

  step(g, { ...emptyInput(), aimX: 500, aimY: 175, slashTap: true }, DT);
  assert.ok(
    g.player.x <= 380 - 11,
    `player x (${g.player.x}) must not clip into wall`,
  );
}

// 4. Dash-slash shatters glass panes cleanly and passes straight through
{
  const g = newGame(2, 'dora', 103);
  loadStage(g, 2, 'dora', 'PLAYING');
  // Stage 2 has central vertical glass pane at x=353, y=174..366
  g.player.x = 260;
  g.player.y = 270;
  assert.equal(g.glass[0].shattered, false);

  const events = step(
    g,
    { ...emptyInput(), aimX: 460, aimY: 270, slashTap: true },
    DT,
  );
  assert.equal(g.glass[0].shattered, true, 'glass pane must shatter');
  assert.ok(
    g.player.x > 400,
    `player (${g.player.x}) must dash right through shattered glass`,
  );
  assert.ok(
    events.some((e) => e.k === 'glass_shatter'),
    'must emit glass_shatter event',
  );
}

// 5. 1-hit enemy slice kill, Focus refund, hit-stop freeze, and stage clear -> REPLAY
{
  const g = newGame(1, 'dora', 104);
  loadStage(g, 1, 'dora', 'PLAYING');
  g.player.focus = 50;
  const [e0, e1] = g.enemies;
  // Position near first enemy and dash through
  g.player.x = e0.x - 100;
  g.player.y = e0.y;
  const ev1 = step(
    g,
    { ...emptyInput(), aimX: e0.x + 60, aimY: e0.y, slashTap: true },
    DT,
  );
  assert.equal(e0.alive, false, 'first enemy dies in 1 slice');
  assert.ok(g.hitStopTimer > 0, 'slice kill triggers hit-stop');
  assert.ok(g.player.focus > 50, 'slice kill refunds Focus');
  assert.ok(ev1.some((e) => e.k === 'enemy_kill'));

  // Wait out hit-stop + dash cooldown
  for (let i = 0; i < 20; i++) step(g, emptyInput(), DT);
  g.player.x = e1.x - 100;
  g.player.y = e1.y;
  const ev2 = step(
    g,
    { ...emptyInput(), aimX: e1.x + 60, aimY: e1.y, slashTap: true },
    DT,
  );
  assert.equal(e1.alive, false);
  assert.equal(g.phase, 'REPLAY', 'clearing last enemy enters REPLAY');
  assert.ok(ev2.some((e) => e.k === 'stage_clear'));
}

// 6. Bullet deflection parries enemy bullet straight back, grants +40 Focus & 85ms hit-stop, and kills shooter!
{
  const g = newGame(1, 'dora', 105);
  loadStage(g, 1, 'dora', 'PLAYING');
  g.player.x = 460;
  g.player.y = 165;
  g.player.focus = 40;
  const targetEnemy = g.enemies[0];
  // Inject an incoming enemy bullet approaching player from targetEnemy
  g.bullets.push({
    id: g.nextId++,
    x: 505,
    y: 165,
    vx: -440,
    vy: 0,
    radius: 4.5,
    team: 'enemy',
    kind: 'pistol',
    deflected: false,
    shooterId: targetEnemy.id,
    life: 3,
    trail: [{ x: 505, y: 165 }],
  });

  const ev = step(
    g,
    { ...emptyInput(), aimX: 540, aimY: 165, slashTap: true },
    DT,
  );
  assert.ok(
    ev.some((e) => e.k === 'deflect'),
    'dash through bullet must deflect it',
  );
  assert.equal(g.deflectsThisStage, 1);
  assert.ok(
    g.hitStopTimer >= DEFLECT_HIT_STOP - 0.002,
    'deflect triggers 85ms hit-stop',
  );
  assert.ok(
    g.player.focus >= 40 + DEFLECT_FOCUS_REFUND - 2,
    'deflect refunds +40 Focus',
  );
  assert.equal(g.bullets[0].team, 'player');
  assert.equal(g.bullets[0].deflected, true);
  assert.ok(
    g.bullets[0].vx > 400,
    'deflected bullet must fly back toward shooter',
  );

  // Step forward and confirm the deflected bullet kills the enemy!
  for (let i = 0; i < 60; i++) {
    step(g, emptyInput(), DT);
    if (!targetEnemy.alive) break;
  }
  assert.equal(
    targetEnemy.alive,
    false,
    'deflected bullet must kill enemy shooter',
  );
}

// 7. Dora vs Enzo hero swap: Dora reach > Enzo; Dora clangs frontal shield, flanks it; Enzo shatters frontal shield!
{
  assert.ok(HERO_STATS.dora.dashRange === 340);
  assert.ok(HERO_STATS.dora.dashRange > HERO_STATS.enzo.dashRange);
  assert.ok(HERO_STATS.dora.deflectRadius > HERO_STATS.enzo.deflectRadius);
  assert.equal(HERO_STATS.enzo.breaksShield, true);

  const g = newGame(8, 'dora', 106);
  loadStage(g, 8, 'dora', 'PLAYING');
  const shieldEnemy = g.enemies.find((e) => e.kind === 'shield');
  assert.ok(shieldEnemy, 'Stage 8 must have Shielded Armadillo');
  shieldEnemy.facing = Math.PI; // facing left

  // Dora attacks head-on from left -> clangs off shield!
  g.player.x = shieldEnemy.x - 95;
  g.player.y = shieldEnemy.y;
  const evClang = step(
    g,
    {
      ...emptyInput(),
      aimX: shieldEnemy.x + 40,
      aimY: shieldEnemy.y,
      slashTap: true,
    },
    DT,
  );
  assert.equal(
    shieldEnemy.alive,
    true,
    'Dora frontal dash must clang off shield',
  );
  assert.ok(evClang.some((e) => e.k === 'shield_clang'));

  // Swap to Enzo -> frontal dash shatters shield and kills Armadillo!
  for (let i = 0; i < 20; i++) step(g, emptyInput(), DT);
  swapHero(g);
  assert.equal(g.player.hero, 'enzo');
  g.player.x = shieldEnemy.x - 95;
  g.player.y = shieldEnemy.y;
  const evBreak = step(
    g,
    {
      ...emptyInput(),
      aimX: shieldEnemy.x + 40,
      aimY: shieldEnemy.y,
      slashTap: true,
    },
    DT,
  );
  assert.equal(
    shieldEnemy.alive,
    false,
    'Enzo Twin-Blade must cleave frontal shield',
  );
  assert.ok(evBreak.some((e) => e.k === 'shield_break'));

  // Second Armadillo: Dora flanks from behind (right side) -> kills cleanly!
  const shield2 = g.enemies.find((e) => e.kind === 'shield' && e.alive);
  assert.ok(shield2);
  shield2.facing = Math.PI;
  for (let i = 0; i < 20; i++) step(g, emptyInput(), DT);
  swapHero(g);
  assert.equal(g.player.hero, 'dora');
  g.player.x = shield2.x + 90;
  g.player.y = shield2.y;
  step(
    g,
    { ...emptyInput(), aimX: shield2.x - 40, aimY: shield2.y, slashTap: true },
    DT,
  );
  assert.equal(shield2.alive, false, 'Dora flanking behind shield must kill');
}

// 8. Pulsing Laser Gate kills when ON and is safe when OFF
{
  const g = newGame(7, 'dora', 107);
  loadStage(g, 7, 'dora', 'PLAYING');
  const laser = g.lasers[0];
  assert.ok(laser, 'Stage 7 must have laser gates');
  // Stage 7 laser 0 starts ON (phase 0)
  assert.equal(laser.isOn, true);
  g.player.x = laser.x1 - 50;
  g.player.y = (laser.y1 + laser.y2) * 0.5;
  const evZap = step(
    g,
    { ...emptyInput(), aimX: laser.x1 + 60, aimY: g.player.y, slashTap: true },
    DT,
  );
  assert.equal(
    g.phase,
    'DEAD',
    'dashing through active laser must kill player',
  );
  assert.equal(g.deathCause, 'laser');
  assert.ok(evZap.some((e) => e.k === 'laser_zap'));

  // Restart and wait until laser turns OFF, then dash cleanly across!
  restartStage(g);
  assert.equal(g.phase, 'PLAYING');
  g.player.x = laser.x1 - 60;
  g.player.y = (laser.y1 + laser.y2) * 0.5;
  // Disable enemies briefly so we only test laser timing
  for (const e of g.enemies) e.alertDelay = 10;
  for (let i = 0; i < 90; i++) {
    step(g, emptyInput(), DT);
    if (!g.lasers[0].isOn) break;
  }
  assert.equal(g.lasers[0].isOn, false, 'laser must cycle OFF');
  step(
    g,
    { ...emptyInput(), aimX: laser.x1 + 70, aimY: g.player.y, slashTap: true },
    DT,
  );
  assert.equal(g.phase, 'PLAYING', 'dashing through OFF laser must be safe');
  assert.ok(g.player.x > laser.x1 + 20);
}

// 9. 1-Hit Death from enemy bullet & 0ms Instant Restart restores full room state
{
  const g = newGame(2, 'dora', 108);
  loadStage(g, 2, 'dora', 'PLAYING');
  // Shatter glass first
  g.glass[0].shattered = true;
  // Spawn lethal bullet right onto player
  g.bullets.push({
    id: g.nextId++,
    x: g.player.x + 8,
    y: g.player.y,
    vx: -400,
    vy: 0,
    radius: 5,
    team: 'enemy',
    kind: 'pistol',
    deflected: false,
    shooterId: g.enemies[0].id,
    life: 2,
    trail: [],
  });
  step(g, emptyInput(), DT);
  assert.equal(g.phase, 'DEAD', '1 bullet hit must kill player instantly');
  assert.equal(g.deathCause, 'bullet');

  // Instant restart via restart input edge
  step(g, { ...emptyInput(), restart: true }, DT);
  assert.equal(g.phase, 'PLAYING');
  assert.equal(g.player.alive, true);
  assert.equal(g.glass[0].shattered, false, 'glass must reset on restart');
  assert.equal(g.bullets.length, 0);
  assert.equal(g.player.focus, FOCUS_MAX);
}

// 10. Automatic 1x Real-Time Replay strips slow-mo dilation & advances to next room
{
  const g = newGame(1, 'dora', 109);
  loadStage(g, 1, 'dora', 'PLAYING');
  // Spend 20 frames in slow-mo, then clear both enemies
  for (let i = 0; i < 20; i++) {
    step(g, { ...emptyInput(), aimHold: true, aimX: 500, aimY: 270 }, DT);
  }
  for (const e of g.enemies) {
    for (let i = 0; i < 16; i++) step(g, emptyInput(), DT);
    g.player.x = e.x - 80;
    g.player.y = e.y;
    step(g, { ...emptyInput(), aimX: e.x + 40, aimY: e.y, slashTap: true }, DT);
  }
  assert.equal(g.phase, 'REPLAY');
  assert.ok(g.replayFrames.length >= 2, 'replay must capture keyframes');
  const startIdx = g.replayIndex;
  for (let i = 0; i < 20; i++) step(g, emptyInput(), DT);
  assert.ok(
    g.replayIndex >= startIdx && g.replayTime > 0,
    'replay must advance in 1x real time',
  );

  advanceFromReplay(g);
  assert.equal(g.phase, 'PLAYING');
  assert.equal(
    g.stage.number,
    2,
    'advancing from Stage 1 replay loads Stage 2',
  );
}

// 11. Stage 15 Samurai Iron-Beak Boss requires 3 phase strikes -> REPLAY -> VICTORY
{
  const g = newGame(15, 'enzo', 110);
  loadStage(g, 15, 'enzo', 'PLAYING');
  const boss = g.enemies[0];
  assert.equal(boss.kind, 'boss');
  assert.equal(boss.hp, 3);
  assert.equal(boss.bossPhase, 1);

  for (let hit = 1; hit <= 3; hit++) {
    // Wait out invuln, hit-stop, and dash cooldown
    for (let i = 0; i < 65; i++) {
      // Keep player safely away from boss attacks while waiting
      g.bullets = [];
      boss.bossAttackState = 'idle';
      boss.bossStateTimer = 5;
      step(g, emptyInput(), DT);
    }
    g.player.x = boss.x - 90;
    g.player.y = boss.y;
    step(
      g,
      { ...emptyInput(), aimX: boss.x + 50, aimY: boss.y, slashTap: true },
      DT,
    );
    if (hit < 3) {
      assert.equal(boss.alive, true, `boss must survive hit ${hit}`);
      assert.equal(boss.hp, 3 - hit);
      assert.equal(boss.bossPhase, hit + 1);
      assert.equal(g.phase, 'PLAYING');
    } else {
      assert.equal(boss.alive, false, '3rd strike defeats Samurai Iron-Beak');
      assert.equal(g.phase, 'REPLAY');
    }
  }

  advanceFromReplay(g);
  assert.equal(g.phase, 'VICTORY', 'clearing Stage 15 enters VICTORY');
}

// 12. Save persistence (`bullet-slice-v1`): rank calc, round-trip, malformed JSON safety
{
  assert.equal(computeRank(STAGES[0], 2.1), 'S');
  assert.equal(computeRank(STAGES[0], 5.0), 'A');
  assert.equal(computeRank(STAGES[0], 9.9), 'B');

  let sv = freshSave();
  assert.equal(sv.unlockedStage, 1);
  sv = recordStageClear(sv, 1, 2.8, 'S', 2, 2, 'dora');
  assert.equal(sv.unlockedStage, 2);
  assert.equal(sv.stages[1].bestRank, 'S');
  assert.equal(sv.totalDeflects, 2);
  assert.equal(sv.totalKills, 2);

  // Slower B-rank clear must keep better S-rank and better time
  sv = recordStageClear(sv, 1, 8.4, 'B', 1, 2, 'enzo');
  assert.equal(sv.stages[1].bestRank, 'S');
  assert.equal(sv.stages[1].bestTime, 2.8);
  assert.equal(sv.totalDeflects, 3);
  assert.equal(sv.preferredHero, 'enzo');

  const roundTrip = parseSave(JSON.stringify(sv));
  assert.deepEqual(roundTrip, sv);

  const bad = parseSave('{not valid json');
  assert.deepEqual(bad, freshSave());
}

console.log('bullet-slice: all 12 unit tests passed!');
