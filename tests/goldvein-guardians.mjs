import assert from 'node:assert/strict';
import { BIOMES } from '../.checks/goldvein-data.js';
import { createGameState, FIXED_DT, pickRoute, startNewRun } from '../.checks/goldvein-game.js';
import { guardianDamage, updateGuardian } from '../.checks/goldvein-guardians.js';

// Enter through normal room setup. Drive only the guardian clock so attacks
// can be inspected without killing the player or rolling a specific build.
function fight(index) {
  const s = createGameState(16201);
  startNewRun(s, { seed: 16201 });
  s.biomeIndex = index;
  s.biome = BIOMES[index];
  s.chamberInBiome = 4;
  s.phase = 'route';
  s.routeChoices = [{ kind: 'boss' }];
  pickRoute(s, 0);
  const { guardian: g, player: p } = s;
  const e = s.enemies[0];
  assert.equal(g.kind, index);
  assert.equal(e.bossBiomeIndex, index);
  const calls = { hurt: 0, counter: 0, spawn: [], carve: [] };
  const hooks = {
    hurt: () => calls.hurt++,
    counter: () => calls.counter++,
    spawn: (id) => calls.spawn.push(id),
    carve: (x, y, r) => calls.carve.push([x, y, r]),
  };
  const tick = () => updateGuardian(s, e, FIXED_DT, hooks);
  function until(condition) {
    let ticks = 0;
    while (!condition() && ticks++ < 60 * 24) tick();
    assert.ok(condition(), 'Timed out during ' + e.name + ' • ' + g.move);
  }
  return { s, g, p, e, tick, until, calls };
}

const moves = [
  ['charge', 'tangle'],
  ['flood', 'swim'],
  ['brood', 'song'],
  ['hunt', 'breath', 'collapse'],
  ['lure', 'snap', 'shoal'],
  ['roll', 'press', 'piston'],
  ['prism', 'pulse', 'memory'],
];

for (let index = 0; index < moves.length; index++) {
  function replay() {
    const { s, g, p, e, tick, calls } = fight(index);
    const warned = new Set();
    for (let frame = 0; frame < 60 * 53; frame++) {
      p.x = 600 + 336 * Math.cos(frame / 72);
      p.y = 449 + 116 * Math.sin(frame / 36);
      if (frame === 960) e.hp = e.maxHp * 0.5;
      if (frame === 2040) e.hp = e.maxHp * 0.17;
      tick();
      if (e.aiState === 'telegraph') {
        assert.ok(e.telegraphMax > 0.9 && g.cue, e.name + ' needs a readable warning');
        warned.add(g.move);
      }
      assert.ok(Number.isFinite(e.x + e.y) && e.x > 0 && e.x < 1280 && e.y > 0 && e.y < 760);
      assert.ok(g.parts.every((part) => Number.isFinite(part.x + part.y)));
      assert.ok(g.fields.length < 32, 'Spent attacks must expire');
    }
    for (const move of moves[index]) assert.ok(warned.has(move), e.name + ' missing ' + move);
    assert.equal(e.phase, 2);
    assert.equal(g.enraged, true);
    assert.equal(s.events.filter((ev) => ev.type === 'boss_phase2').length, 1);
    return { calls, g, terrain: s.terrain };
  }
  assert.deepEqual(replay(), replay(), 'Boss AI and terrain edits must be seed-stable');
}

{
  const { s, g, p, e, tick, until, calls } = fight(0);
  until(() => e.aiState === 'telegraph');
  const route = structuredClone(g.route);
  p.x += 200;
  tick();
  assert.deepEqual(g.route, route, 'The dash cannot retarget after the warning');
  until(() => e.aiState === 'attack');
  p.x = e.x;
  p.y = e.y;
  p.parryTimer = 0.12;
  tick();
  assert.equal(calls.counter, 1);
  assert.equal(e.aiState, 'recover');
  assert.ok(g.vulnerable > 2);
  p.breachSurgeTimer = 0.9;
  assert.ok(guardianDamage(s, e, 12, 'drill') > 12);
}

{
  const { g, p, tick, until } = fight(1);
  until(() => g.fields.some((h) => h.kind === 'pool' && h.age >= 0));
  const pool = g.fields.find((h) => h.kind === 'pool');
  p.x = pool.x;
  p.y = pool.y + pool.r + 14;
  p.lungeTimer = 0.15;
  tick();
  assert.ok(!g.fields.includes(pool) && g.vulnerable > 2);
  assert.equal(g.parts.filter((part) => !part.hp).length, 1);
}

{
  const { g, p, e, tick, until, calls } = fight(2);
  until(() => g.fields.some((h) => h.kind === 'cocoon' && h.age >= 0));
  const cocoon = g.fields.find((h) => h.kind === 'cocoon');
  p.x = cocoon.x;
  p.y = cocoon.y;
  p.boosting = true;
  tick();
  assert.ok(!g.fields.includes(cocoon));
  p.boosting = false;
  until(() => calls.spawn.length > 0);
  assert.equal(calls.spawn[0], 'wasp');
  until(() => e.aiState === 'telegraph');
  p.shield = 0;
  p.lungeTimer = 0.2;
  for (const part of g.parts) {
    for (let strikes = 0; part.hp && strikes < 3; strikes++) {
      until(() => !g.partCd);
      p.x = part.x;
      p.y = part.y;
      tick();
    }
  }
  tick();
  assert.ok(g.grounded && e.phase === 2 && p.shield === 2);
}

{
  const { g, p, e, tick, until } = fight(3);
  until(() => e.aiState === 'telegraph');
  assert.equal(g.parts.length, 7);
  const tail = g.parts[g.parts.length - 1];
  p.x = tail.x;
  p.y = tail.y;
  p.slamming = true;
  tick();
  assert.ok(!tail.hp && p.vy < 0 && p.breachSurgeTimer > 0, 'A slam vaults off the spine');
}

{
  const { g, p, e, tick, until } = fight(4);
  until(() => e.aiState === 'attack' && g.move === 'lure');
  const lamp = g.parts[0];
  p.lungeTimer = 0.15;
  for (let strike = 0; strike < 2; strike++) {
    until(() => !g.partCd);
    p.x = lamp.x;
    p.y = lamp.y;
    tick();
  }
  assert.equal(lamp.hp, 0);
  assert.ok(g.vulnerable && e.aiState === 'recover', 'Cutting the lantern ends the pull');
}

{
  const { g, e, tick, until } = fight(5);
  until(() => e.aiState === 'telegraph');
  const banked = g.route.length;
  g.parts[0].hp = g.parts[1].hp = 0;
  tick();
  until(() => g.turn > 1 && e.aiState === 'telegraph' && g.move === 'roll');
  assert.ok(g.route.length < banked, 'Stripping gears removes bank shots');
}

{
  const { s, g, p, e, tick, until } = fight(6);
  g.parts[0].hp = 0;
  until(() => e.aiState === 'telegraph');
  assert.equal(g.fields.filter((h) => h.kind === 'ray').length, 2);
  const prism = g.parts[1];
  p.x = prism.x;
  p.y = prism.y;
  p.lungeTimer = 0.2;
  tick();
  until(() => !g.partCd);
  tick();
  assert.equal(
    g.fields.filter((h) => h.kind === 'ray').length,
    1,
    'Break a prism to cancel its beam during warning'
  );
  p.lungeTimer = 0;
  p.x = 36;
  p.y = 540;
  g.vulnerable = 0;
  const first = guardianDamage(s, e, 200, 'drill');
  const repeat = guardianDamage(s, e, 200, 'drill');
  assert.ok(repeat < first && repeat > 0);
  for (let i = 0; i < 240; i++) tick();
  assert.ok(guardianDamage(s, e, 200, 'drill') > repeat, 'Resistance decays between bursts');
}
console.log('Goldvein guardians passed • seven deterministic encounters, 18 moves and break-point counters.');
