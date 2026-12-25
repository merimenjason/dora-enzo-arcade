import assert from 'node:assert/strict';
import {
  Railway,
  fresh,
  scenarios,
  DAYS,
  restore,
} from '../.checks/platform-pals-game.js';
for (const [mode, [name]] of scenarios.entries()) {
  const game = new Railway(fresh(mode, 141 + mode)),
    g = game.g;
  let wins = 0;
  for (let day = 1; day <= DAYS; day++) {
    assert.equal(g.day, day);
    game.plan('build', 1, 1);
    game.plan('build', 7, 3);
    game.plan('gate');
    game.plan('car');
    game.plan('service', 2);
    game.plan('line', g.line);
    if (day > 12) game.plan('wing');
    for (const i of [1, 0, 3, 7, 4, 2, 5, 6]) {
      game.plan('hire', i);
      game.plan('train', i);
    }
    if (game.wing && !game.has(5)) game.plan('build', 5, g.plots.length - 1);
    assert.ok(game.start());
    let steps = 0;
    while (game.live) {
      if (steps % 12 === 0) game.assist();
      game.tick();
      assert.ok(++steps <= 1200);
    }
    assert.equal(game.s.sent, game.s.count);
    assert.equal(game.s.boarded + game.s.lost, game.s.sent);
    assert.ok(Number.isFinite(g.cash) && g.cash >= 0);
    wins += Number(game.s.won);
    assert.ok(game.next());
  }
  assert.equal(game.stars, 5);
  assert.equal(g.line, 6);
  assert.ok(wins >= 42, name + ' only won ' + wins);
  assert.deepEqual(restore(JSON.stringify(g)), g);
  if (game.free) assert.equal(g.day, DAYS + 1);
  else {
    assert.equal(g.phase, 'final');
    assert.ok(g.grade > 8000);
    const plus = game.newPlus(0);
    assert.equal(plus.day, 1);
    assert.equal(plus.legacy, g.grade);
    assert.deepEqual(plus.found, g.found);
    assert.ok(game.next());
    assert.equal(g.day, DAYS + 1);
    assert.equal(game.year, 16);
  }
  console.log(
    'PASS',
    name,
    wins + '/60 targets,',
    g.riders,
    'riders,',
    g.awards,
    'awards',
  );
}
