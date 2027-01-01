// Definitely Not Sheep: what the words promise, and how much room the hands get. node tests/sheep-words.mjs [--secs=60]
import assert from 'node:assert/strict';
import { NONE, TICK, create, does, step } from '../.checks/sheep-game.js';
import { PLACES } from '../.checks/sheep-places.js';
import { takes } from '../.checks/sheep-road.js';
import { nextDoor } from '../.checks/sheep-save.js';
import { belly, holdAt } from '../.checks/sheep-slope.js';
import { walker } from '../.checks/sheep-walker.js';
import { shown, speak, voice } from '../.checks/sheep-words.js';
import { claims } from './sheep-claims.mjs';

const SECS = Number(process.argv.find((a) => a.startsWith('--secs='))?.slice(7) ?? 60),
  ALL = { shoes: 1, horns: 1 };
/** a game at a place, she and hers standing there */
function at(id, n, x, z, o = {}) {
  const g = create(o.seed ?? 2, { place: PLACES[id], start: n, kinds: 3, gear: o.gear }),
    v = Object.assign(voice(), { stood: 1, deeds: 1, ran: 9 }),
    { a, p } = g,
    say = claims(`place ${id}`);
  const put = (X, Z) => {
    Object.assign(p, { x: X, z: Z, vx: 0, vz: 0 });
    Object.assign(g.dora, { x: X, z: Z });
    g.ax = X;
    g.az = Z;
    g.safe = { x: X, z: Z };
    for (let i = 0, m = 0; i < a.n; i++)
      if (a.mine[i]) {
        const d = 0.8 * Math.sqrt(++m);
        a.x[i] = X + Math.cos(m * 2.4) * d;
        a.z[i] = Z + Math.sin(m * 2.4) * d;
      }
  };
  put(x, z);
  const seen = [],
    go = (inp) => {
      g.ev = [];
      const q = { ...NONE, ...inp };
      step(g, q);
      speak(g, v, q, TICK);
      for (const e of g.ev) seen.push(e);
      return say(g, shown(g, v));
    },
    run = (inp, s) => {
      let w;
      for (let i = 0; i < s * 60; i++) w = go({ ...inp, deed: !!inp.deed && !i, pick: i ? -1 : (inp.pick ?? -1) });
      return w;
    };
  return { g, v, seen, go, run, put, has: (t) => seen.some((e) => e.type === t) };
}
const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice(7);
const part = (name, f) => (!ONLY || ONLY === name) && f();
// ---- every claim, in every tick: with the iron shoes, in all nine (the long runs of the road ask the same) ----
for (let id = 1; id < (ONLY ? 0 : 10); id++)
  for (const who of ['casual']) {
    const g = create(5, { place: PLACES[id], start: Math.max(120, PLACES[id].from ?? 120), gear: ALL }),
      v = voice(),
      bot = walker(who, 5),
      say = claims(`${who}, place ${id}`);
    while (g.time < SECS && !(g.out > 3)) {
      g.ev = [];
      const inp = bot(g);
      step(g, inp);
      speak(g, v, inp, TICK);
      say(g, shown(g, v));
    }
  }
for (let id = 0; id <= 10; id++) {
  // (after the castle there is none ahead, and the card says what the horns do)
  const q = nextDoor(id);
  assert.ok(id === 10 ? q === null : q && q.need > 0 && q.id >= id && q.id < 10, `the horns are for a door that asks for ${JSON.stringify(q)}`);
}
// ---- iron shoes go through the gate of the castle, and the wall behind it is no failure ----
{
  const q = at(9, 1500, 8, 186, { gear: ALL });
  q.run({ hold: true }, 1.6);
  q.run({ hold: true, z: -1, deed: true }, 3);
  assert.ok(q.has('break'), 'the first wall holds');
  assert.ok(!q.seen.some((e) => e.type === 'shy' && e.why === 'solid'), 'and she is told off for it');
  // (the next charge is a new one: a wall answers it)
  q.run({}, 1.5);
  q.put(-40, 184);
  q.seen.length = 0;
  q.run({ hold: true }, 1.6);
  q.run({ hold: true, z: -1, deed: true }, 2);
  assert.ok(q.has('clang') && q.seen.some((e) => e.type === 'shy'), 'after that no wall answers any more');
}
// ---- the kitchen: he waits for X, and for X only ----
{
  const q = at(9, 1500, -38, 30),
    c = q.g.castle;
  q.run({}, 0.5);
  assert.equal(c.stage, 1);
  // (an old baa is no answer to what he asks for now)
  q.run({ hold: true }, 1.5);
  q.run({ hold: true, deed: true }, 1);
  q.run({ hold: true, pick: 1 }, 6);
  assert.equal(c.stage, 2, 'he is not behind the cook');
  let w = q.run({ hold: true, pick: 0 }, 25);
  assert.equal(c.stage, 2, 'the cheese falls without her');
  assert.equal(w.tip, 'X: Enzo too');
  q.run({ hold: true, deed: true }, 3);
  assert.equal(c.stage, 3, 'X, and he does nothing');
}
// ---- falling as a bull: the word stands as long as it would hit, and whoever believes it hits ----
for (const [id, n, x, z, dx, dz, door] of ONLY && ONLY !== 'fall' ? [] : [
  [9, 1500, -12, 123, 0, -1, 1],
  [9, 1500, -20, 123, 0, -1, 1],
  [9, 1500, -4, 125, 0, -1, 1],
  [5, 760, -88, 20, 1, 0, 0],
]) {
  const start = () => {
      const q = at(id, n, x, z);
      q.run({ hold: true, pick: 2 }, 1.8);
      return q;
    },
    inp = { hold: true, x: dx, z: dz };
  let q = start(),
    first = -1,
    last = -1,
    gone = 0;
  for (let i = 0; i < 360; i++) {
    const w = q.go({ ...inp, deed: !i });
    if (w.tip === '1: fall as a bull') {
      if (first < 0) first = i;
      if (last >= 0 && i - last > 1) gone++;
      last = i;
    }
  }
  const secs = (last - first + 1) / 60;
  console.log(`place ${id}, roof ${door}, from ${x},${z}: the word stands ${secs.toFixed(1)} s`);
  assert.ok(first >= 0 && secs >= 2.5 && !gone, `the word stands ${secs.toFixed(2)} s, and goes ${gone} times`);
  for (let k = first; k <= last; k += 14) {
    q = start();
    for (let i = 0; i < 420 && !q.g.f.doors[door].open; i++) q.go({ ...inp, x: i > k + 1 ? 0 : dx, z: i > k + 1 ? 0 : dz, deed: !i, pick: i === k + 1 ? 0 : -1 });
    assert.ok(q.g.f.doors[door].open, `place ${id}: 1 pressed ${((k - first) / 60).toFixed(1)} s after the word came, and it misses`);
  }
}
// ---- let go of an arrow and X at once is still the charge; a moment later it is baa ----
for (const [wait, act] of [
  [0.1, 'charge'],
  [0.4, 'charge'],
  [0.7, 'baa'],
]) {
  const q = at(2, 200, PLACES[2].start.x, PLACES[2].start.z);
  q.run({ hold: true }, 1.6);
  q.run({ hold: true, x: 1 }, 0.5);
  q.run({ hold: true }, wait);
  assert.equal(does(q.g, false), act, `${wait} s after the last step the tile says`);
  q.run({ hold: true, deed: true }, 0.3);
  assert.ok(q.has(act), `${wait} s after the last step X is no ${act}`);
}
// ---- the slope ----
{
  const S = PLACES[8].slope,
    [h] = S.holds,
    say = (q) => q.seen.map((e) => e.type);
  // near the hoofprints is on them
  for (const [dx, dz] of [[12, 0], [-9, 9], [0, 12], [8, -6]]) {
    const q = at(8, 1300, h.x + dx, h.z + dz);
    q.run({ hold: true }, 2.6);
    assert.ok(q.has('solo'), `${dx},${dz} beside the hoofprints is not on them: ${[...new Set(say(q))]}`);
  }
  // whoever is out in the open when it comes is rolled down, wherever that is; under the belly and below the line nothing happens
  let caught = 0;
  for (let k = 0; k < 24; k++) {
    const q = at(8, 1300, h.x, h.z),
      s = q.g.slope;
    q.run({ hold: true }, 2.4);
    assert.ok(s.out > 0);
    s.pulled[0] = 1;
    const a = (k / 24) * 6.283,
      r = k % 3 ? 20 + (k % 5) * 9 : 2;
    let n = 0,
      w = null,
      was = '';
    while (!q.has('over') && n++ < 60 * 40) {
      // she stays where she is put, until it has gone by
      if (!s.roll) Object.assign(s.d, { x: q.g.p.x + Math.cos(a) * r, z: q.g.p.z + Math.sin(a) * r, vx: 0, vz: 0 });
      w = q.go({ hold: true });
      if (process.env.LOG > 1 && n % 20 === 0) console.log(n, s.told, s.z.toFixed(0), s.out.toFixed(1), w.tip, w.word?.text, q.v.now?.text);
      if (s.told === 3 && !s.roll) was = w.tip;
      if (s.z > S.base && s.z < 1e4) break;
    }
    if (process.env.LOG) console.log(k, r, a.toFixed(1), was, q.has('rolled'), s.z, q.g.p.z.toFixed(0), belly(q.g).toFixed(1));
    for (let i = 0; i < 40 && s.z < 1e4; i++) q.go({ hold: true });
    const open = r > belly(q.g) && q.g.p.z + Math.sin(a) * r <= S.base + 2;
    assert.equal(q.has('rolled'), open, `Dora ${r} away towards ${Math.round(a * 57)}: "${was}"`);
    if (open) assert.match(was, /Back under/);
    else assert.match(was, /Safe/, `${r} away towards ${Math.round(a * 57)}, and nothing happens to her: "${was}"`);
    caught += open;
  }
  assert.ok(caught > 9, `only ${caught} caught`);
  // the lever, the sledge: as soon as she is beside it, and a word before
  for (const [what, t] of [
    [S.levers[0], 'pull'],
    [S.sledges[0], 'sledge'],
  ]) {
    const near = [...S.holds].sort((q, w) => Math.hypot(q.x - what.x, q.z - what.z) - Math.hypot(w.x - what.x, w.z - what.z))[0],
      q = at(8, 1300, near.x, near.z),
      s = q.g.slope;
    q.g.f.rifts.forEach((r) => (r.on = true));
    q.run({ hold: true }, 2.4);
    assert.ok(s.out > 0);
    s.T = 30;
    Object.assign(s.d, { x: what.x - 15, z: what.z });
    assert.match(q.go({ hold: true }).tip, t === 'pull' ? /lever/ : /sledge/);
    s.d.x = what.x - (t === 'pull' ? 7 : 10.5);
    q.go({ hold: true });
    assert.ok(q.has(t), `${t}: she stands beside it`);
  }
  // every burst is announced as long as the first: from the birds until it is there
  const secs = [];
  for (const how of ['stand', 'flat', 'tear']) {
    const q = at(8, 1300, h.x, h.z),
      { g } = q;
    if (how === 'flat') {
      const r = g.f.rocks.find((o) => o.way?.length);
      q.put(r.x, r.z);
      q.run({ hold: true, pick: 1 }, 0.2);
    } else if (how === 'tear') {
      const r = g.f.rifts[0];
      q.put(20, r.z + S.tear[0] + 3);
      q.run({ z: -1 }, 0.6);
      assert.ok(q.has('tear'), 'no crack tears open');
    } else q.run({ hold: true }, 0.2);
    let t = 0,
      over = 0;
    for (let i = 0; i < 60 * 40 && !over; i++) {
      q.go({ hold: how !== 'tear' });
      if (q.has('birds')) t += TICK;
      if (g.ev.some((e) => e.type === 'over' || e.type === 'rolled')) over = t;
    }
    secs.push(over);
  }
  console.log(`from the birds until it is there: ${secs.map((t) => t.toFixed(1)).join(', ')} s`);
  for (const t of secs) assert.ok(t >= secs[0] - 0.6, `one burst comes after ${t.toFixed(1)} s, the first after ${secs[0].toFixed(1)}`);
  // "1, and hold Space" only for as long as there is something for her
  const q = at(8, 1300, h.x, h.z);
  q.g.slope.pulled.fill(1);
  q.g.slope.slid.fill(9);
  q.g.slope.T = 30;
  assert.equal(q.run({}, 1).tip, '', 'everything is done, and she is told to stand up');
  assert.ok(holdAt(q.g) >= 0);
}
// ---- the plate is where one sees it: nothing high stands close to the south of it ----
{
  const { f } = create(1, { place: PLACES[9], start: 1300 }),
    { plate } = PLACES[9].castle,
    r = f.rifts[PLACES[9].castle.rift];
  assert.ok(Math.abs(plate.x - r.bridge.x) > r.bridge.w + 12, 'the plate is behind the bridge');
  assert.ok(f.walls.every((w) => !w.stone || Math.min(w.az, w.bz) < plate.z || Math.min(w.az, w.bz) > plate.z + 20 || Math.max(w.ax, w.bx) < plate.x - 9 || Math.min(w.ax, w.bx) > plate.x + 9), 'the plate is behind a wall');
  assert.ok(f.barns.every((b) => Math.hypot(b.x - plate.x, b.z - plate.z) > 30), 'the plate is behind a tower');
  assert.ok(takes(at(9, 1500, 0, 250).g, f.doors[0]) > 0);
}
console.log('the words are true, and the hands have room');
