// The Road Has Teeth: does the car answer like Kumori Pass's own, on a road that is itself moving?
// First the method is checked on lib/pass-car.ts alone (docs: 67 ms to 0.1 degrees, 3.2 / 13 / 39 degrees at 0.25 / 0.5 / 1 s at 20 m/s),
// then the same key is held through the game's own step() on road that lies still, humps, rolls, waves and loops.
import assert from 'node:assert/strict';
import * as P from '../.checks/pass-car.js';
import * as C from '../.checks/teeth-car.js';
import { create, step, SPEC } from '../.checks/teeth-game.js';
import { RACES } from '../.checks/teeth-world.js';
import { rng, kAt } from '../.checks/teeth-road.js';
const bad = [],
  ok = (v, m) => {
    if (!v) bad.push(m);
  },
  DEG = 180 / Math.PI,
  show = process.argv.includes('--show'),
  OUT = [];

// ---- 1. with no slide held, the copied car is the original, bit for bit
{
  const r = rng(5),
    a = P.makeCar(P.BASE, 0, 0, 0),
    b = C.makeCar(C.BASE, 0, 0, 0);
  a.u = b.u = 15;
  let inp = { steer: 0, throttle: 1, brake: 0, hand: false, up: false, down: false };
  for (let i = 0; i < 20000; i++) {
    if (i % 37 === 0)
      inp = {
        steer: Math.sign(r() - 0.5) * (r() < 0.7),
        throttle: r() < 0.8 ? 1 : 0,
        brake: r() < 0.1 ? 1 : 0,
        hand: r() < 0.08,
        up: false,
        down: false,
      };
    const env = { grade: 0.05 * Math.sin(i / 300), gripMul: 1, boostMul: 1.22 };
    P.stepCar(a, inp, env);
    C.stepCar(b, inp, env);
  }
  for (const k of ['x', 'y', 'h', 'u', 'v', 'r', 'delta', 'rpm'])
    assert.equal(a[k], b[k], `teeth-car has wandered off from pass-car: ${k}`);
}

// ---- 2. the measure. drive(held, u) returns the heading in radians every 1/60 s: key held for `held` seconds, watched for 2.2
const marks = (h, held) => {
  const at = (s) => h[Math.round(s * 60)] * DEG,
    first = (x) => {
      const i = h.findIndex((q) => Math.abs(q) * DEG > x);
      return i < 0 ? Infinity : (i * 1000) / 60;
    },
    rate = h.map((q, i) => (i ? (q - h[i - 1]) * 60 : 0)),
    end = Math.round(held * 60),
    pk = Math.max(...rate.slice(0, end + 8));
  let dead = rate.findIndex((q, i) => i > end && q < pk * 0.1);
  return {
    t1: first(0.1),
    t5: first(0.5),
    a: at(0.25),
    b: at(0.5),
    c: at(1),
    dead: ((dead - end) * 1000) / 60,
    more: (h[Math.min(h.length - 1, end + 90)] - h[end]) * DEG,
  };
};
const pass = (u, held) => {
  const c = P.makeCar(P.BASE, 0, 0, 0);
  c.u = u;
  c.gear = u > 24 ? 4 : u > 16 ? 3 : 2;
  c.rpm = 5000;
  const h = [0];
  for (let i = 1; i <= 150; i++) {
    for (let k = 0; k < 2; k++)
      P.stepCar(
        c,
        { steer: i <= held * 60 ? 1 : 0, throttle: c.u < u ? 1 : 0, brake: 0, hand: false, up: false, down: false },
        { grade: 0, gripMul: 1, boostMul: 1 },
      );
    h.push(c.h);
  }
  return h;
};

/** the test road: 600 m of what is to be measured, after 300 m of plain straight */
const LAB = {
  still: [600, 0, {}],
  waves: [600, 0, { w: 2 }],
  humps: [600, 0, { shiver: 4 }],
  roll: [600, 0, { roll: 2 }],
  upside: [600, 0, { roll: 0.5 }],
  loop: [400, 0, { loop: 1, tag: 'loop' }],
  dive: [600, 0, { p: -40 }],
  wet: [600, 0, { wet: 1 }],
};
const lab = {};
for (const [k, s] of Object.entries(LAB)) {
  lab[k] = RACES.length;
  RACES.push({ serpent: 0, name: k, learn: '', foes: [], pace: 1, road: [[300, 0, {}], s, [900, 0, {}], [60, 0, { tag: 'head' }]] });
}
function game(kind, u, heat = 0, where = 380) {
  const g = create(1, lab[kind]);
  step(g, { x: 0, press: true, held: false });
  g.h = 0;
  g.vh = 0;
  g.S = where;
  g.heat = heat;
  g.b.amp = 1;
  g.rearing = true;
  g.hold = u;
  for (let i = 0; i < 20; i++) {
    g.d = 0;
    g.psi = 0;
    g.c.u = u;
    g.c.v = g.c.r = 0;
    g.c.gear = u > 24 ? 4 : u > 16 ? 3 : 2;
    step(g, { x: 0, press: false, held: false });
  }
  g.d = 0;
  g.psi = 0;
  g.c.v = g.c.r = g.c.steerIn = g.c.delta = 0;
  return g;
}
const mine = (kind, u, held, o = {}) => {
  const g = game(kind, u, o.heat, o.where),
    h = [0];
  g.d = -3;
  let turn = 0;
  for (let i = 1; i <= 150; i++) {
    const S0 = g.S;
    step(g, { x: i <= held * 60 ? 1 : 0, press: false, held: false });
    g.d = Math.max(-4.5, Math.min(4.5, g.d));
    /* the width of the road is not what is being measured */ if (g.d > 4) g.d = -4;
    turn += (kAt(g.t, (S0 + g.S) / 2) * 1.62 * (g.S - S0)) / g.lam;
    /* the bend of the road itself */ h.push(g.psi + turn);
  }
  return { h, g };
};

const f = (x) => (Number.isFinite(x) ? x.toFixed(x > 60 || x < -60 ? 0 : 1) : 'never').padStart(6);
for (const u of [12, 20, 28]) {
  const ref = marks(pass(u, 1), 1),
    let5 = marks(pass(u, 0.5), 0.5);
  OUT.push([`${u} m/s  Kumori Pass`, ref, let5]);
  if (u === 20) {
    ok(
      Math.abs(ref.a - 3.2) < 0.5 && Math.abs(ref.b - 13) < 1.5 && Math.abs(ref.c - 39) < 3,
      `the measure does not reproduce the known numbers: ${JSON.stringify(ref)}`,
    );
  }
  for (const kind of Object.keys(LAB))
    for (const heat of kind === 'still' || kind === 'humps' ? [0, 1] : [0.5]) {
      const m = marks(mine(kind, u, 1, { heat }).h, 1),
        l = marks(mine(kind, u, 0.5, { heat }).h, 0.5);
      OUT.push([`${u} m/s  ${kind}, heat ${heat}`, m, l]);
      const tag = `${kind} at ${u} m/s, heat ${heat}`;
      ok(m.t1 <= ref.t1 + 17 && m.t5 <= ref.t5 + 17, `${tag}: the first answer is late (${m.t1.toFixed(0)} ms, ${m.t5.toFixed(0)} ms)`);
      for (const k of ['a', 'b', 'c'])
        ok(
          Math.abs(m[k] - ref[k]) < Math.max(0.6, ref[k] * 0.15),
          `${tag}: turns ${m[k].toFixed(1)} degrees, Kumori Pass ${ref[k].toFixed(1)}`,
        );
      if (kind !== 'loop')
        ok(l.more > 0, `${tag}: after the key is let go the road turns the nose back by ${(-l.more).toFixed(1)} degrees`);
      if (kind !== 'loop')
        ok(
          l.dead <= let5.dead + 34,
          `${tag}: goes on turning for ${l.dead.toFixed(0)} ms after the key is let go, Kumori Pass ${let5.dead.toFixed(0)}`,
        );
    }
}
// ---- 3. hands off, nothing moves the car: over humps, waves, rolls and loops it stays on its line
for (const kind of Object.keys(LAB)) {
  if (kind === 'loop') continue;
  /* its two halves bend past each other: a bend, not a push */ const g = game(kind, 27, 0.5);
  let off = 0;
  for (let i = 0; i < 300; i++) {
    step(g, { x: 0, press: false, held: false });
    off = Math.max(off, Math.abs(g.d));
  }
  OUT.push([`hands off, ${kind}: moved ${off.toFixed(3)} m across`]);
  ok(off < 0.05, `the road pushes the car: ${kind} moved it ${off.toFixed(2)} m`);
}
// ---- 4. it goes where its nose points, slow or fast: the way over the screen against the drawn nose
for (const heat of [0, 1]) {
  const g = game('still', 27, heat);
  for (let i = 0; i < 24; i++) step(g, { x: 1, press: false, held: false });
  for (let i = 0; i < 30; i++) step(g, { x: 0, press: false, held: false });
  g.psi = 0.2;
  g.c.v = g.c.r = 0;
  const s = g.S,
    d = g.d;
  step(g, { x: 0, press: false, held: false });
  const way = Math.atan2((g.d - d) * 2, g.S - s) * DEG;
  OUT.push([`nose 11.5 degrees, heat ${heat}: goes over the screen at ${way.toFixed(1)}`]);
  ok(Math.abs(way - 11.5) < 1.5, `heat ${heat}: the car goes ${way.toFixed(1)} degrees while it points 11.5`);
}
if (show)
  for (const [n, m, l] of OUT)
    console.log(
      m
        ? `${n.padEnd(26)} >0.1 deg ${f(m.t1)} ms  >0.5 ${f(m.t5)} ms  | ${f(m.a)} ${f(m.b)} ${f(m.c)} deg at .25 .5 1 s | let go after .5 s: dies in ${f(l.dead)} ms, adds ${f(l.more)} deg`
        : n,
    );
assert.deepEqual(bad, [], 'the moving road changes the steering');
console.log('teeth-steer: the car answers like Kumori Pass on still, humped, wavy, rolling, looping, falling and wet road');
void SPEC;
