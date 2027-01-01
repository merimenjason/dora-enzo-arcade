import assert from 'node:assert/strict';
import * as game from '../.checks/silkspine-game.js';

const idle = { moveX: 0, moveY: 0, tether: false, focus: false, dashTap: false };
function run(mode = 'standard', options = {}) {
  const s = game.createGameState(16401);
  game.startNewRun(s, { mode, ...options });
  return s;
}
function tick(s, n = 1, keys = {}) {
  const input = { ...idle, ...keys };
  for (let i = 0; i < n; i++) game.stepGame(s, input);
}

assert.deepEqual([0.2, 0.49, 0.74, 0.999, 1].map(game.cutGrade), [0, 1, 2, 2, 1]);
{
  const s = run(),
    p = s.player;
  tick(s, 12, { tether: true });
  const before = p.cleaveCharge,
    id = p.tetherTargetId;
  tick(s, 1, { focus: true, tether: true, transfer: true });
  assert.equal(s.transfers, 1);
  assert.notEqual(p.tetherTargetId, id);
  assert(p.cleaveCharge > before && p.focusActive && !p.dashCd);
  tick(s, 1, { dashTap: true });
  assert(!p.tetherActive && p.dashCd > 0);
  const x = p.x;
  s.paused = true;
  tick(s, 100, { moveX: 1 });
  assert.equal(p.x, x);
  s.paused = false;
  p.x = 20;
  p.vx = -100;
  p.vy = 0;
  tick(s, 1, { moveY: -1, moveX: 1 });
  assert(p.vx > 400 && p.vy < 0);
}
{
  const s = run();
  const enemy = s.enemies[0];
  enemy.hp = enemy.maxHp = 1000;
  const wave = {
    id: 999,
    x: enemy.x,
    y: enemy.y,
    vx: 0,
    vy: 0,
    kind: 'wave',
    friendly: true,
    damage: 20,
    age: 0,
    radius: 40,
    maxAge: 5,
    pierce: 4,
  };
  s.projectiles.push(wave);
  tick(s);
  const hp = enemy.hp;
  assert(hp < 1000);
  tick(s, 5);
  assert.equal(enemy.hp, hp, 'a piercing wave must only hit each target once');
}
for (let act = 0; act < 4; act++) {
  for (let rank = 0; rank < 4; rank++) {
    const s = run('hunt', { act, rank });
    const base = s.enemies[0].maxHp;
    assert.equal(s.rank, rank);
    let warned = false;
    while (!s.attacks && s.runTime < 3) {
      tick(s);
      if (s.events.some((e) => e.type === 'warning')) {
        assert(s.hazards.some((h) => h.kind === ['web', 'tide', 'kiln', 'cut'][act] && h.age < h.warn));
        warned = true;
      }
    }
    assert(warned && s.attacks >= 1, 'each guardian must telegraph before its first attack');
    if (rank === 3) assert(base > run('hunt', { act }).enemies[0].maxHp);
  }
  for (let lower = 0; lower <= 1; lower++) {
    const s = run('hunt', { act }),
      boss = s.enemies[0],
      index = 2 * act + lower;
    boss.sealAngle = lower ? Math.PI / 2 : -Math.PI / 2;
    Object.assign(s.player, game.bossSealWorldPos(boss), { cleaveTimer: 0.25, grade: 2 });
    tick(s);
    assert.equal(s.save.parts[index], 1);
    game.equipRelic(s.save, index);
    const recovered = game.parseSave(game.serializeSave(s.save));
    assert.equal(recovered.equipped, index);
    assert.equal(recovered.parts[index], 0);
    assert(recovered.crafted.includes(index));
  }
}
{
  const s = run('trial', { act: 2 });
  const layout = s.anchors.map((a) => a.x);
  for (let i = 0; i < 12; i++) {
    const { x, y } = game.trialTarget(s);
    Object.assign(s.player, { x, y });
    tick(s);
  }
  assert.equal(s.phase, 'victory');
  assert.equal(s.save.records['trial-2-0'], 20);
  assert.equal(s.save.bankGold, 0);
  game.startNewRun(s, { mode: 'trial', act: 2 });
  assert.deepEqual(
    layout,
    s.anchors.map((a) => a.x),
  );
  const timed = run('lanterns');
  const { x, y } = game.trialTarget(timed);
  Object.assign(timed.player, { x, y });
  tick(timed);
  assert(game.lightsRemaining(timed) > 15);
  tick(timed, 960);
  assert.equal(timed.phase, 'defeat');
  assert.equal(timed.save.records['lanterns-0-0'], 1);
}
{
  // The time spent reading cards and permanent upgrades must not change a daily challenge.
  const options = { mode: 'daily', dateKey: '2027-01-02' };
  const a = run('daily', options),
    b = run();
  Object.assign(b.save.upgrades, { coin: 2, brush: 2, silk: 2, vitality: 2 });
  b.save.crafted = [7];
  b.save.equipped = 7;
  game.startNewRun(b, options);
  tick(a, 20, { tether: true, focus: true });
  tick(b, 20, { tether: true, focus: true });
  assert.equal(a.runGold, b.runGold);
  assert.deepEqual(a.player, b.player);
  assert.deepEqual(a.seals, b.seals);
  b.phase = 'draft';
  const t = b.elapsed;
  tick(b, 120);
  assert.equal(t, b.elapsed);
}
{
  const s = run('rush', { rank: 1 });
  for (let i = 0; i < 4; i++) {
    assert.equal(s.actIndex, i);
    assert.equal(s.chamberKind, 'boss');
    s.enemies[0].alive = false;
    tick(s);
    if (i < 3) game.skipDraft(s);
  }
  assert.equal(s.phase, 'victory');
  assert(s.save.records['rush-0-1'] > 0);
  game.continueEndlessFromVictory(s);
  assert.equal(s.phase, 'victory');
}
// Same seeds and draft choices for both fixed rhythms. Occasional lucky clears
// are fine. A held key or a metronome should be a poor substitute for aiming.
for (const period of [30, 60]) {
  let wins = 0;
  for (let seed = 16401; seed <= 16450; seed++) {
    const s = run('standard', { seed });
    let t = 0;
    while (t < 18000 && s.phase !== 'victory' && s.phase !== 'defeat') {
      if (s.phase === 'route') game.pickRoute(s, 0);
      else if (s.phase === 'shop') game.leaveShop(s);
      else if (s.phase === 'draft' || s.phase === 'shrine') game.selectDraftSeal(s, s.draftChoices[0].id);
      else {
        assert.equal(s.phase, 'playing');
        tick(s, 1, { tether: t++ % period < period / 2 });
      }
    }
    wins += Number(s.phase === 'victory');
  }
  assert(wins <= 5, 'fixed rhythm clears too many campaigns');
  console.log('Space only at ' + 60 / period + ' Hz won ' + wins + '/50 campaigns.');
}
console.log('Silkspine combat, guardian ranks, parts, clocks, daily parity and rush passed.');
