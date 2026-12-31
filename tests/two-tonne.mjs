import * as g from '../.checks/two-tonne-game.js';
import assert from 'node:assert/strict';
const f = g.profile();
assert.equal(g.open(f, 7), false);
assert.deepEqual(g.loadProfile('{bad'), f);
assert.equal(g.buy(f, 0), false);
const s = g.launch(0);
g.step(s, { x: 0, z: 0, tow: true });
assert.equal(s.cables.length, 1);
g.step(s, { x: 0, z: 0, second: true });
assert.equal(s.cables.length, 2);
g.step(s, { x: 0, z: 0, tow: true });
assert.equal(s.cables.length, 0);
const missed = g.launch(12);
for (let i = 0; i <= g.cutoff(missed) * 60; i++) g.step(missed, { x: 0, z: 0 });
assert.equal(missed.mode, 'lost');
assert.equal(missed.gate, 0);
const stranded = g.launch(4);
for (let i = 0; i < 9000 && stranded.mode === 'hunt'; i++) g.step(stranded, { x: 0, z: 0 });
assert.equal(stranded.mode, 'lost');
const bait = g.launch(0);
for (let i = 0; i < 40; i++) g.step(bait, { x: 0, z: 0, tow: i === 0, slack: true });
assert.ok(bait.timer < 30);
function drive(s) {
  const b = s.boat,
    c = s.crab,
    d = g.dist(c, b);
  if (s.mode === 'tow') {
    const mark = s.gates[s.gate] ?? g.dock;
    const target = s.cables.length ? g.polar(mark, g.angle(s.cargo, mark), 4) : s.cargo;
    const a = g.angle(b, target);
    return {
      x: Math.cos(a),
      z: Math.sin(a),
      tow: s.cables.length === 0 && g.dist(b, s.cargo) < 25,
      brake: !!s.cables.length && g.dist(b, target) < 4,
    };
  }
  const a = g.angle(c, b) + Math.PI / 2 + (d - 16) * 0.065;
  const line = s.cables[0],
    heat = Math.max(0, ...s.cables.map((l) => l.heat));
  const near = g.dist(b, g.target(s, s.focus));
  const spray = s.wave.some((w) => Math.abs(g.dist(w, b) - w.r) < 3) || s.shots.some((o) => g.dist(o, b) < 4);
  const open = line && g.pivot(s, line) >= 0 && line.around < 0 && !s.latch && g.rule(s) === 2;
  const brake = g.rule(s) === 4 && s.phase === 'recover' && !s.latch;
  return {
    x: Math.cos(a),
    z: Math.sin(a),
    tow: !line && near < 28,
    second: s.cables.length === 1 && d < 20,
    reel: !!line && heat < 0.4,
    slack: heat > 0.46,
    boost:
      g.rule(s) === 1
        ? s.wave.some((w) => Math.abs(g.dist(w, b) - w.r) < 3)
        : spray || (d < 10 && s.phase === 'rush'),
    brake,
    wrap: open || (s.latch && line?.around >= 0),
  };
}
for (let i = 0; i < 18; i++) {
  const t = g.launch(i, f);
  for (let j = 0; j < 26000 && t.mode !== 'lost' && t.mode !== 'won'; j++) {
    g.step(t, drive(t));
    assert.ok(Number.isFinite(t.grip + t.boat.x + t.crab.z));
  }
  console.log(i, t.mode, t.removed, Math.floor(t.t / 60), t.hull, t.rush ? t.strikes : t.snaps, t.grade, t.loot);
  assert.equal(t.mode, 'won', g.names[i % 6][0]);
  assert.equal(t.gate, t.gates.length);
  assert.equal(t.plates, t.removed);
  g.cash(t, f);
  assert.ok(f.records[i].stars);
  for (let j = 0; j < 4; j++) g.buy(f, [3, 1, 0, 2][j]);
}
