import assert from 'node:assert/strict';
import * as g from '../.checks/borrowed-trouble-game.js';
assert.deepEqual(g.read('{"training":null}'), g.blank());
assert.deepEqual(g.print([0, 6, 2]), [0, 0, 2]);
assert.deepEqual(g.print([6, 1, 8]), [1, 1, 8]);
function duel(script, perk = []) {
  const s = g.create();
  s.receipt = script;
  s.perks = perk;
  for (let i = 0; i < 80; i++) g.step(s, { x: 0, y: 0, aim: { x: 1010, y: 350 } });
  return s;
}
assert.deepEqual(duel([0, 1, 2]), duel([0, 1, 2]));
assert.notDeepEqual(duel([0, 1, 2]).shots, duel([2, 0, 1]).shots);
for (let a = 0; a < 9; a++)
  for (let b = 0; b < 9; b++) {
    const s = duel([a, b, 6], [0, 2, 7]);
    assert.ok(s.shots.length < 140 && s.shots.every((b) => Number.isFinite(b.x + b.y)));
  }
const grab = g.create();
grab.bills.push({ ...grab.player, time: 500, stamp: 7, id: -5 });
g.step(grab, { x: 0, y: 0, catch: true });
assert.equal(grab.receipt[2], 7);
g.swap(grab, 2, 0);
assert.equal(grab.receipt[0], 7);
assert.equal(g.checkpoint('{'), undefined);
assert.equal(g.checkpoint('{"mode":"shop"}'), undefined);
for (let i = 0; i < g.kits.length; i++) {
  const f = g.blank();
  f.cleared = i;
  const s = g.create(0, f, 42, false, i);
  assert.equal(s.max, 9 - g.kits[i].fee);
  assert.deepEqual(s.receipt, g.kits[i].slots);
}
function play(d, seed, smart, hard = false, duel = false) {
  const f = g.blank();
  if (hard) f.training.fill(4);
  const s = g.create(d, f, seed, hard);
  let swaps = 0,
    turn = 1;
  while (s.mode === 'play' && s.elapsed < 72000) {
    const p = s.player;
    if (p.x > 960) turn = -1;
    if (p.x < 240) turn = 1;
    const enemy = g.closest(s, p);
    const risk = s.bills.find((b) => g.distance(p, b) < g.radius(s) - 12);
    let x = turn,
      y = Math.sin(s.t / 61);
    if (enemy && g.distance(enemy, p) < 160) {
      x = (p.x - enemy.x) / 50;
      y = (p.y - enemy.y) / 50;
    }
    if (p.y < 127) y += 2;
    if (p.y > 553) y -= 2;
    const dash = (enemy && g.distance(enemy, p) < 98) || s.hazards.some((h) => h.t < 10 && g.distance(h, p) < h.r);
    g.step(s, smart ? { x, y, catch: !!risk, dash } : { x: 0, y: 0 });
    if (smart && s.bag.length && s.t % 30 === 0) {
      const want = [0, 1, 5];
      for (let j = 0; j < 3; j++)
        if (s.receipt[j] !== want[j] && s.bag.includes(want[j])) {
          g.swap(s, j, 3 + s.bag.indexOf(want[j]));
          swaps++;
        }
    }
    if (s.mode === 'shop') {
      s.accept = duel;
      const restored = g.checkpoint(JSON.stringify(s));
      assert.equal(restored.stage, s.stage);
      assert.deepEqual(restored.receipt, s.receipt);
      const perk = [2, 6, 8, 9, 5, 7, 3].find((n) => s.choices.includes(n)) ?? s.choices[0];
      g.shop(s, s.hp < 4 ? -1 : perk);
    }
  }
  g.settle(s, f);
  return [s.mode, s.stage, Math.round(s.elapsed / 60), s.catches, s.hp, swaps, s.medals];
}
for (let d = 0; d < 5; d++) {
  const run = play(d, 232 + d, true);
  const idle = play(d, 232 + d, false),
    night = play(d, 232 + d, true, true, true);
  console.log(g.districts[d][0], run, idle, night);
  assert.equal(run[0], 'won');
  assert.equal(idle[0], 'lost');
  assert.equal(night[0], 'won');
  assert.equal(night[6], 7);
}
