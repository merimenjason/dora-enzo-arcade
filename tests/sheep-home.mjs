// Definitely Not Sheep: everything once more, by somebody who has finished: 2,431 sheep, all the wares, every beast, and everybody on key 4.
// Each place to its end card. node tests/sheep-home.mjs [--place=1] [--wares: place 1 without each ware in turn]
import assert from 'node:assert/strict';
import { BULL, FRIEND } from '../.checks/sheep-beast.js';
import { create, openGate, step } from '../.checks/sheep-game.js';
import { PLACES } from '../.checks/sheep-places.js';
import { HOME } from '../.checks/sheep-high.js';
import { WARES, beasts, everybody, gearOf, read } from '../.checks/sheep-save.js';
import { walker } from '../.checks/sheep-walker.js';
import { shown, speak, voice } from '../.checks/sheep-words.js';
import { claims } from './sheep-claims.mjs';

const ONE = Number(process.argv.find((a) => a.startsWith('--place='))?.split('=')[1] ?? 0),
  ALL = WARES.map((w) => w.id),
  saved = (got = ALL, n = 2431) => read(JSON.stringify({ far: 10, home: true, wool: 190, from: [0, ...Array(10).fill(n)], got, hat: got.includes('crown') ? 5 : 0 }));
/** the way the page opens a place from a save */
const open = (id, s, seed) => create(seed, { start: s.from[id], crowd: everybody(s, id), place: PLACES[id], gear: gearOf(s), kinds: beasts(s), paid: s.paid[id], been: s.paid });
function home(id, { all = false, got = ALL, who = 'good', seed = 1, secs = 420 } = {}) {
  const g = open(id, saved(got), seed),
    bot = walker(who, seed),
    v = voice(),
    say = claims(`finished, place ${id}`);
  let calls = 0,
    thick = 0;
  const end = () => (g.high ? g.high.stage === HOME && g.high.t > 5 : g.out > 7.4);
  while (g.time < secs && !end()) {
    g.ev = [];
    let inp = bot(g);
    // whatever the bull would do, all of them do
    if (all && g.crowd?.q && inp.pick === BULL && !(g.b.on && g.b.alt > 0 && !g.b.all) && !g.siege?.twin?.b.on && !(g.castle && g.castle.stage > 0 && g.castle.stage < 4) && !(g.slope && (g.slope.out || g.slope.told)))
      inp = { ...inp, pick: FRIEND };
    step(g, inp);
    speak(g, v, inp, 1 / 60);
    const w = shown(g, v);
    if (!g.b.all) say(g, w);
    for (const e of g.ev) {
      if (e.type === 'called') calls++;
      if (e.type === 'shy' && e.what === 'door' && e.why === 'solid' && Math.hypot(g.p.x - g.f.gate.x, g.p.z - g.f.gate.z) < 24) thick++;
    }
  }
  return { ok: end(), t: g.time, n: g.count, calls, thick, at: `${g.p.x.toFixed(0)} ${g.p.z.toFixed(0)}`, goal: g.goals.findIndex((q) => !q.done(g)), g };
}
const line = (q) => `${q.ok ? `${q.t.toFixed(0)} s` : `NEVER (at ${q.at}, goal ${q.goal}, ${q.n})`}${q.calls ? `, called ${q.calls} times` : ''}`;
for (let id = 1; id < 11; id++) {
  if (ONE && ONE !== id) continue;
  const a = home(id),
    b = id < 10 ? home(id, { all: true }) : a;
  console.log(`place ${id}: with the plain beasts ${line(a)}; with everybody ${line(b)}`);
  assert.ok(a.ok, `place ${id} has no end for somebody who has finished`);
  assert.ok(b.ok, `place ${id} has no end for everybody`);
  assert.equal(a.thick + b.thick, 0, `place ${id}: the gate calls itself a wall`);
}
if (!ONE || ONE === 1)
  for (const no of ALL) {
    const q = home(1, { got: ALL.filter((id) => id !== no) });
    assert.ok(q.ok, `place 1 has no end without ${no}`);
  }
if (!ONE || ONE === 1) {
  // ---- a hole in the fence: beside the gate it is the way out, anywhere else she turns round ----
  const N0 = { x: 0, z: 0, hold: false, deed: false, pick: -1 },
    at = (x, z, n) => {
      const g = create(2, { place: PLACES[1], start: n, kinds: 3 });
      for (const k of g.packs) for (const w of k.w) w.st = 'gone';
      Object.assign(g.p, { x, z });
      Object.assign(g.dora, { x, z });
      g.ax = x;
      g.az = z;
      for (let i = 0, m = 0; i < g.a.n; i++)
        if (g.a.mine[i]) {
          const d = 0.8 * Math.sqrt(++m);
          g.a.x[i] = x + Math.cos(m * 2.4) * d;
          g.a.z[i] = z + Math.sin(m * 2.4) * d;
        }
      return g;
    },
    f = PLACES[1].field(),
    e = f.gate,
    side = { x: -e.uz, z: e.ux };
  for (const [n, far, out] of [[2431, 27, true], [130, 27, false]])
    for (const s of [-1, 1]) {
      const g = at(e.x + side.x * far * s - e.ux * 4, e.z + side.z * far * s - e.uz * 4, n);
      g.f.holes.push({ x: e.ux ? e.x : g.p.x, z: e.uz ? e.z : g.p.z });
      let far1 = 0;
      for (let i = 0; i < 900 && !(g.out > 7.4); i++) {
        g.ev = [];
        step(g, { ...N0, x: e.ux, z: e.uz });
        if (!g.out) far1 = Math.max(far1, (g.p.x - e.x) * e.ux + (g.p.z - e.z) * e.uz);
      }
      assert.equal(g.out > 7.4, out, `${n} through a hole beside the gate (${s})`);
      assert.ok(far1 < 2.5, `she walks about ${far1} outside`);
    }
  // and a beast that has run down the fence beside the gate: 2,431 as the bull are out at once, 130 stay in, and nobody treads on the spot unheard
  for (const [n, out] of [[2431, true], [400, true], [130, false]])
    for (const s of [-1, 1]) {
      const g = at(e.x + side.x * 27 * s - e.ux * 34, e.z + side.z * 27 * s - e.uz * 34, n);
      for (let i = 0; i < 1100 && !(g.out > 7.4); i++) {
        g.ev = [];
        step(g, { ...N0, hold: i < 700, deed: i % 120 === 100 && i < 700 && !g.out, x: i > 70 ? e.ux : 0, z: i > 70 ? e.uz : 0 });
      }
      assert.ok(g.f.holes.length || !out, `the bull of ${n} runs the fence down`);
      assert.equal(g.out > 7.4, out, `${n} as the bull through the fence beside the gate (${s})`);
    }
}
// ---- a hole beside a gate that has just opened by itself is no shorter way: what happens there is seen first ----
for (let id = 1; id < 11; id++) {
  if (ONE && ONE !== id) continue;
  for (const all of [false, true]) {
    const g = open(id, saved(), 2),
      { gate: e, hx, hz } = g.f,
      x = e.ux ? e.ux * hx : e.x + 27,
      z = e.uz ? e.uz * hz : e.z + 27,
      first = id === 1 ? 0 : g.f.tents.length ? 3.4 : g.castle ? 6.4 : 1.5;
    for (const k of g.packs) for (const w of k.w) w.st = 'gone';
    Object.assign(g.p, { x: x - e.ux * 26, z: z - e.uz * 26 });
    Object.assign(g.dora, { x: g.p.x, z: g.p.z });
    g.ax = g.p.x;
    g.az = g.p.z;
    for (let i = 0, m = 0; i < g.a.n; i++)
      if (g.a.mine[i]) {
        const d = 0.8 * Math.sqrt(++m);
        g.a.x[i] = g.p.x + Math.cos(m * 2.4) * d;
        g.a.z[i] = g.p.z + Math.sin(m * 2.4) * d;
      }
    g.f.holes.push({ x, z });
    for (let i = 0, left = false; i < 1000 && !left; i++) {
      g.ev = [];
      if (i === 420 && id > 1) openGate(g, true);
      step(g, { x: i > 90 ? e.ux : 0, z: i > 90 ? e.uz : 0, hold: i > 6, deed: false, pick: i === 2 && all ? FRIEND : -1 });
      left = g.ev.some((v) => v.type === 'leave');
      if (left) assert.ok(id === 1 || (i - 420) / 60 > first - 0.05, `place ${id}: out ${((i - 420) / 60).toFixed(2)} s after the gate has opened`);
      assert.ok(!left || id < 10, 'the last place has an end of its own');
    }
  }
}
console.log('everything once more: every place has its end');
