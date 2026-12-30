import assert from 'node:assert/strict';
import * as G from '../.checks/last-jam-game.js';

// The coach can only press the six match controls. At most ten decisions per second.
function coach(g) {
  const w = g.walls[0],
    guard = g.kind === 'guard',
    d = w?.x - g.distance;
  const aim = guard ? g.rush.lane : w.behaviour === 2 ? 3 : w.plan > 3 ? 0.5 : 5.5;
  return {
    up: g.lane > aim + 0.32,
    down: g.lane < aim - 0.32,
    push: !guard && g.energy[g.carrier] > 35,
    link: guard && g.rush.remaining <= 10,
    check: !guard && d < 5 && G.occupied(g, w) >= 0 && !g.hitCd,
    pass: !guard && d < 5 && G.occupied(g, w) >= 0 && g.hitCd > 0,
  };
}
function run(g, bot) {
  let input = {};
  while (g.phase !== 'done') {
    if (g.phase === 'break') G.resume(g);
    if (g.t % 6 === 0) input = bot(g);
    G.step(g, input);
    assert.ok(g.t < 12500, 'Fixture timed out');
    assert.ok(g.lane >= 0.5 && g.lane <= 5.5, 'Skater travelled outside the rink');
  }
  return g;
}

assert.deepEqual(G.load('garbage'), G.fresh());
assert.deepEqual(G.load(JSON.stringify({ ...G.fresh(), pair: [3, 3] })), G.fresh());
const office = G.fresh();
assert.equal(G.sign(office, 12), false);
office.money = 800;
assert.ok(G.sign(office, 12));
assert.equal(G.sign(office, 12), false);
G.lineupChange(office, 12, 1);
assert.deepEqual(office.pair, [2, 12]);
assert.equal(G.train(office, 12, 0), false);
office.xp[12] = 1;
assert.equal(G.train(office, 12, 1), true);
assert.equal(G.rating(office, 12, 'guard'), 6.38);
office.strain[12] = 2;
assert.ok(G.rating(office, 12, 'guard') < 5);
assert.ok(G.treat(office, 12));
assert.equal(G.treat(office, 12), false);
assert.deepEqual(G.load(JSON.stringify(office)), office);
assert.equal(G.scout(office), -1);
office.habits = [9, 0, 2, 4];
assert.equal(G.create({ ...office, week: 1 }).counter, 0);
console.log('PASS Kallang • transfers, injuries, training, persistence and scouting');

const club = G.fresh();
for (const [j, lesson] of G.drills.entries()) {
  const trial = () =>
    run(G.create(club, 'drill', 0, j), (g) => {
      const wall = g.walls[0],
        d = wall?.x - g.distance;
      if (j === 4) return coach(g);
      return {
        up: j === 0 || (j === 5 && d < 14),
        down: j === 5 && d > 17,
        check: j === 2 && d < 6,
        pass: j === 3 && d < 5,
        link: j === 1 && d < 13 && d > 4,
      };
    });
  const g = trial();
  assert.equal(g.win, true, lesson.name);
  assert.equal(G.settle(club, g).cash, 12);
  assert.equal(G.settle(club, g), null);
  assert.equal(G.settle(club, trial()).cash, 0);
}
assert.equal(club.course, 63);
assert.equal(club.money, 70 + 6 * 12);
console.log('PASS Kallang • the six on-track drills teach real moves and reward once');

const challenge = G.fresh();
const expert = () => run(G.create(challenge, 'friendly', 4, 0, 17), coach);
assert.deepEqual(expert(), expert());
const before = structuredClone(challenge);
G.settle(challenge, expert());
assert.deepEqual(challenge, before);
for (let i = 0; i < 7; i++) {
  const c = G.fresh();
  c.week = i;
  const idle = run(G.create(c), () => ({}));
  const play = run(G.create(c), coach);
  assert.equal(idle.win, false, 'idle wins ' + i);
  assert.equal(play.win, true, 'coach loses ' + i);
  assert.ok(play.stats.perfect > 0);
  console.log(
    'PASS',
    G.teams[i].name,
    '• idle',
    idle.score + '–' + idle.them,
    'coach',
    play.score + '–' + play.them,
  );
}

let ledger = G.fresh();
for (let j = 0; j < 28 && !ledger.ending; j++) {
  const match = run(G.create(ledger), coach);
  const paper = G.settle(ledger, match);
  assert.ok(paper.cash >= 35);
  assert.equal(G.settle(ledger, match), null);
  assert.equal(
    ledger.table.reduce((a, b) => a + b, 0),
    Math.min(ledger.week, 14) * 4,
  );
  const restored = G.load(JSON.stringify(ledger));
  assert.deepEqual(restored, ledger);
  ledger = restored;
}
assert.equal(ledger.ending, 'champion');
assert.equal(ledger.crowns, 1);
G.nextSeason(ledger);
assert.equal(ledger.season, 2);
assert.equal(ledger.week, 0);
assert.equal(ledger.crowns, 1);
const unlucky = G.fresh();
for (let j = 0; j < 14; j++) G.advance(unlucky, false);
assert.equal(unlucky.ending, 'cut');
console.log('PASS Kallang • 14 dates, standings, playoff series and new season');

// Match scoring is atomic at the final horn. Replays cannot double-pay or promote.
const tied = G.create(G.fresh(), 'friendly');
tied.clock = 1;
G.step(tied);
G.resume(tied);
tied.clock = 1;
G.step(tied);
assert.equal(tied.tie, true);
G.resume(tied);
assert.equal(G.rushSize(tied), 3);
while (tied.phase === 'skating') G.step(tied);
G.resume(tied);
assert.equal(tied.duration, 11 * 60);
tied.clock = 1;
tied.score = tied.them;
G.step(tied);
assert.equal(tied.phase, 'done');
assert.equal(tied.decider, true);
assert.equal(tied.score + 1, tied.them);
console.log('PASS Kallang • extra rushes, final reply and decision');

const derby = G.fresh();
derby.rivals[1] = 2;
derby.week = 8;
derby.habits = [0, 0, 0, 0, 13];
const race = G.create(derby);
assert.ok(race.rivalry);
assert.equal(race.counter, 4);
assert.ok(G.brakeRange(race) < G.brakeRange({ ...race, counter: -1 }));
race.clock = 1;
G.step(race);
G.resume(race);
assert.notEqual(race.rush.duration, G.rushTime(race));
while (race.phase === 'skating') G.step(race);
assert.equal(race.stats.jams, G.rushSize(race));
const derbyMatch = run(G.create(derby), coach);
assert.ok(G.settle(derby, derbyMatch).cash >= 90);
assert.match(derby.history[0], /★/);
console.log('PASS Kallang • counter-tactics, varied rivalry pace and grudge bonus');

const collector = G.fresh();
collector.week = 7;
collector.money = 9000;
while (G.market(collector).length) assert.ok(G.sign(collector, G.market(collector)[0]));
assert.equal(collector.owned.length, 14);
for (let i = 2; i < 14; i++) {
  G.lineupChange(collector, i, 0);
  const game = G.create(collector, 'friendly', i % 7);
  assert.ok(!game.people.includes(game.captain));
  assert.ok(game.walls.every((w) => w.riders.every((j) => !game.people.includes(j))));
}
G.lineupChange(collector, 6, 0);
G.lineupChange(collector, 8, 1);
const recruits = G.create(collector);
const reference = G.create(G.fresh());
assert.ok(G.handRange(recruits) > G.handRange(reference));
assert.ok(G.brakeRange(recruits) > G.brakeRange(reference));
assert.equal(G.traits.length, G.skaters.length);
const assisted = G.create({ ...G.fresh(), assisted: true });
assert.ok(G.braceWindow(assisted) > G.braceWindow(reference));
assert.ok(G.throwLength(assisted) < G.throwLength(reference));
console.log('PASS Kallang • full market, understudies, traits and assist');
