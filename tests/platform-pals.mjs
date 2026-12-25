import assert from 'node:assert/strict';
import {
  Railway,
  fresh,
  pairs,
  findSet,
  active,
  restore,
  shops,
  LENGTH,
} from '../.checks/platform-pals-game.js';
const saved = (g) => restore(JSON.stringify(g));
const run = (game) => {
  assert.ok(game.start());
  while (game.live) {
    game.assist();
    game.tick();
  }
};
assert.equal(restore('{bad'), null);
assert.equal(saved({ ...fresh(), levels: [22] }), null);
assert.equal(saved({ ...fresh(), plots: null }), null);
assert.equal(saved({ ...fresh(), speed: 100 }), null);
assert.deepEqual(saved(fresh()), fresh());
assert.equal(pairs.length, 60);
assert.equal(
  new Set(pairs.map(([a, b]) => [a, b].sort((a, b) => a - b).join())).size,
  60,
);
for (const [i, [a, b]] of pairs.entries()) {
  const plots = [b, a, -1, -1];
  assert.equal(findSet(plots, 0), i);
  assert.ok(active(i, plots));
  assert.ok(!active(i, [b, -1, a, -1]));
  assert.ok(!active(i, [-1, b, a, -1]));
}
const game = new Railway(),
  g = game.g;
assert.ok(!game.plan('build', 1, 2));
assert.ok(!game.plan('build', 0, 1));
assert.ok(!game.plan('build', 14, 1));
assert.ok(!game.plan('line', 2));
assert.ok(!game.plan('sell', 1));
assert.equal(g.cash, 370);
assert.ok(game.plan('build', 1, 1));
assert.equal(g.cash, 250);
assert.equal(g.found[0], 0);
assert.equal(g.hearts, 22);
game.plan('swap', 0, 1);
assert.equal(g.hearts, 22);
assert.ok(game.plan('train', 1));
assert.equal(g.hearts, 22);
assert.ok(game.plan('train', 1));
assert.ok(!game.plan('train', 1));
assert.equal(g.hearts, 2);
assert.ok(game.start());
assert.ok(!game.start());
assert.ok(!game.plan('sell', 0));
assert.ok(!game.next());
assert.ok(game.assist());
assert.ok(!game.assist());
for (let i = 0; i < 430; i++) game.tick();
const resume = new Railway(saved(g));
for (const r of [game, resume]) {
  while (r.live) {
    r.assist();
    r.tick();
  }
  assert.equal(r.s.t, LENGTH);
  assert.equal(r.s.lost + r.s.boarded, r.s.count);
  assert.equal(
    r.s.sales,
    r.s.till.reduce((a, b) => a + b),
  );
  assert.ok(r.s.won && r.s.stamp);
  assert.equal(r.g.found[0], 1);
  assert.equal(r.g.cash, r.g.net + 250);
  assert.ok(!r.plan('upgrade', 1));
  assert.ok(r.next());
  assert.equal(r.g.day, 2);
}
assert.deepEqual(g, resume.g);
const sandbox = new Railway(fresh(7));
assert.ok(sandbox.plan('wing'));
assert.ok(!sandbox.plan('wing'));
assert.ok(sandbox.plan('build', 7, 6));
const patience = sandbox.patience;
assert.ok(sandbox.plan('build', 9, 7));
assert.equal(sandbox.patience, patience - 5);
assert.ok(sandbox.plan('sell', 7));
assert.equal(sandbox.g.cash, 999999);
assert.ok(sandbox.plan('swap', 4, 7));
assert.equal(sandbox.patience, patience + 4);
for (const day of [6, 10]) {
  const fault = new Railway({ ...fresh(), day });
  fault.start();
  while (fault.s.t < 17) fault.tick();
  assert.ok(fault.s.fault > fault.s.t);
  assert.ok(fault.assist());
  assert.equal(fault.s.fault, 0);
}
for (const item of shops.keys()) {
  const r = new Railway(fresh(7));
  if (!r.has(item)) r.plan('build', item, 1);
  run(r);
  assert.ok(Number.isFinite(r.g.net));
}
console.log(
  'PASS 60 sets, all shops, costs, bonuses, requests, queue, faults and deterministic mid-shift resume',
);
