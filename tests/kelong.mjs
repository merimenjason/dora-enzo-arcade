import assert from 'node:assert/strict';
import {
  fresh,
  begin,
  create,
  tick,
  land,
  distance,
  improve,
  equip,
  open,
  stamps,
  readSave,
  cleared,
  prompt,
  recommended,
  target,
  clock,
  spot,
  menus,
  reserve,
  plate,
  specials,
  serve,
  sail,
  advancePassage,
  build,
} from '../.checks/kelong-game.js';
const deterministic = (level, weapon) => {
  const s = fresh();
  s.weapon = weapon;
  for (let i = 0; i < 16; i++) s.best[i].stars = 1;
  const h = create(s, level);
  begin(h);
  return h;
};
// A player with no privileged changes to positions or gauges. Reads the telegraph, holds in the gold,
// engages in the appropriate weapon range and spends the technique bar when the enemy is vulnerable.
function move(p, at) {
  return { x: at.x - p.x, y: at.y - p.y };
}
function objective(h) {
  const { p, rite: a } = h;
  const meal = p.health < p.max * 0.45 && h.t % 3 === 0;
  if (a.t < 89) return {};
  switch (a.kind) {
    case 0:
      return { meal, line: h.line.tension < 61 };
    case 1:
      return { ...move(p, spot(h, a.marks.indexOf(false))), meal, strike: true };
    case 2:
      return { meal, vault: a.wait === 8 };
    case 3:
      return { ...move(p, spot(h)), meal, vault: a.wait === 9 };
    case 4:
      return { ...move(p, spot(h)), meal };
    case 5:
      return { ...move(p, spot(h, a.index)), meal, strike: true };
    case 6:
      return { ...move(p, spot(h)), meal };
    case 7:
      return { ...move(p, spot(h)), meal };
  }
}
function play(h) {
  if (h.rite) return objective(h);
  const { p, b, line } = h,
    d = distance(p, b);
  const danger = b.phase === 'tell' && b.timer < 10;
  const min = p.weapon === 2 ? 220 : 70;
  const x = d > min ? b.x - p.x : 0,
    y = d > min ? b.y - p.y : 0;
  return {
    x,
    y,
    strike: true,
    meal: p.health < p.max * 0.52 && h.t % 3 === 0,
    line: line.wait === 0 && (line.post < 0 || line.tension < 61),
    vault: danger && line.tension < target(h) && h.t % 2 === 0,
    skill: p.tech >= 50 && d < 130 && h.t % 3 === 0,
  };
}
function run(h, max = 18000) {
  for (let n = 0; h.mode === 'hunt' && n < max; n++) {
    tick(h, play(h));
    h.sound.length = 0;
    assert.ok(Number.isFinite(h.b.x + h.p.x + h.b.y + h.p.y));
  }
  assert.equal(
    h.mode,
    'won',
    'unreachable hunt ' + h.id + ' with weapon ' + h.p.weapon + ' in ' + clock(h.frames),
  );
}
for (let w = 0; w < 3; w++) {
  const s = fresh();
  s.weapon = w;
  let frames = 0,
    tests = 0,
    clear = 0;
  for (let order = 0; order < 24; order++) {
    const id = recommended(s);
    assert.ok(open(s, id));
    assert.equal(cleared(s, id), false);
    const h = create(s, id);
    tick(h, { use: true });
    assert.equal(h.mode, 'hunt');
    run(h);
    frames += h.frames;
    tests += h.stage;
    clear += h.clears;
    assert.equal(h.clears, h.stage, 'Missed trial at ' + h.id);
    const previous = s.hunts;
    assert.ok(land(h, id < 8 ? 1 : 2));
    assert.equal(land(h, 1), false);
    assert.equal(s.hunts, previous + 1);
    assert.ok(h.breaks >= 1);
    while (improve(s, w)) {}
    while (improve(s, 3)) {}
    assert.deepEqual(readSave(JSON.stringify(s)), s);
  }
  assert.equal(stamps(s), 16);
  for (let o = 0; o < menus.length; o++) {
    const runState = reserve(s, o);
    for (const id of menus[o].ids) {
      const q = create(s, id);
      const options = specials(runState);
      assert.equal(options.length, 3);
      assert.equal(plate(q, runState, -1), false);
      assert.equal(plate(q, runState, options[w]), true);
      begin(q);
      run(q);
      assert.equal(serve(runState, q), true);
      assert.equal(serve(runState, q), false);
    }
    assert.equal(runState.done, true);
    assert.equal(s.orders[o], runState.frames);
    assert.deepEqual(readSave(JSON.stringify(s)), s);
  }
  console.log('Supper Club • four orders complete');
  assert.equal(s.hunts, 24);
  assert.ok(s.gifts.every((x) => x === 3));
  console.log('Break tests', clear, tests);
  console.log('PASS weapon', w, '24 catches with a plate tear in each. Bot clock', clock(frames));
}
const a = deterministic(15, 0),
  b = deterministic(15, 0);
for (let j = 0; j < 520; j++) {
  tick(a, play(a));
  tick(b, play(b));
}
assert.deepEqual(a, b);
const s = fresh(),
  h = create(s, 0);
assert.equal(open(s, 8), false);
assert.equal(reserve(s, 0), null);
assert.equal(open(s, 1), false);
assert.equal(improve(s, 0), false);
equip(s, 3, 1);
assert.equal(s.armour, -1);
assert.equal(prompt(h), 'Ring the bell');
Object.assign(h.p, h.chest);
tick(h, { use: true });
assert.ok(s.bottles[0]);
assert.equal(s.coins, 3);
h.notice = '';
tick(h, {});
assert.ok(!prompt(h).includes('log'));
assert.deepEqual(readSave('{"gifts":"-","armour":900,"chart":77}'), fresh());
assert.deepEqual(readSave('{oops'), fresh());
const dry = deterministic(16, 2);
for (let j = 0; j < 4000 && dry.mode === 'hunt'; j++) tick(dry, {});
assert.equal(dry.mode, 'lost');
assert.equal(dry.s.failures, 1);
const snap = deterministic(0, 0);
for (let j = 0; j < 149; j++) tick(snap, { line: true });
assert.ok(snap.line.wait > 0);
assert.equal(snap.line.post, -1);
console.log(
  'PASS deterministic replay, campaign gates, salvage, equipment safety, save recovery, defeat, snapped cable',
);

const village = fresh();
for (let id = 0; id < 24; id++) {
  const course = sail(id);
  assert.deepEqual(course, sail(id));
  for (let t = 0; t < 6000 && !course.finished; t++) {
    const next = course.markers.find(
      (m) => !m.taken && m.x - course.scroll > course.x && (m.kind === 'gold' || m.kind === 'catch'),
    );
    const danger = course.markers.some(
      (m) =>
        !m.taken &&
        ['mine', 'snag', 'eddy'].includes(m.kind) &&
        Math.abs(m.x - course.scroll - course.x) < 101 &&
        Math.abs(m.y - course.y) < 66,
    );
    const stillPassing = course.markers.some((m) => m.taken && Math.abs(m.x - course.scroll - course.x) < 110);
    advancePassage(
      course,
      { line: true, vault: danger, y: next && !stillPassing ? Math.sign(next.y - course.y) : 0 },
      village,
      [],
    );
  }
  assert.ok(course.finished && village.seen[id]);
  assert.ok(course.fish > 0, 'route ' + id + ' should yield fish');
  const before = village.catch;
  advancePassage(course, { line: true }, village, []);
  assert.equal(before, village.catch);
}
assert.equal(build(village, 3), false);
village.best[15].stars = 2;
for (let n = 0; n < 4; n++) {
  assert.ok(build(village, n));
  assert.equal(build(village, n), false);
}
assert.deepEqual(readSave(JSON.stringify(village)), village);
console.log('PASS 24 supply routes, village repairs and one-off delivery');
