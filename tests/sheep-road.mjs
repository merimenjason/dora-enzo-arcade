// Definitely Not Sheep: the places of the road, played by rules. node tests/sheep-road.mjs [--place=1] [--n=6] [--checks: only the scenes] [--runs: all but the scenes]
// [--short: two players a place by turns, and one who is not to get through; one of everything else]
import assert from 'node:assert/strict';
import { create, step } from '../.checks/sheep-game.js';
import { inGap, level } from '../.checks/sheep-field.js';
import { PLACES, ROW } from '../.checks/sheep-places.js';
import { behind } from '../.checks/sheep-road.js';
import { shown, speak, voice } from '../.checks/sheep-words.js';
import { walker } from '../.checks/sheep-walker.js';
import { claims } from './sheep-claims.mjs';

const arg = (k, d) => Number(process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d),
  SHORT = process.argv.includes('--short'),
  N = SHORT ? 1 : arg('n', 6),
  ONE = arg('place', 0),
  SECS = 420,
  /** so many she has at least when she comes here: what the way out of the place before takes */
  START = [0, 120, ...ROW.slice(1)],
  med = (L) => [...L].sort((x, y) => x - y)[L.length >> 1];
export function play(id, who, seed, n = START[id], secs = SECS) {
  const place = PLACES[id],
    g = create(seed, { place, start: n }),
    bot = walker(who, seed);
  const v = voice(),
    say = claims(`${who} ${seed}, place ${id}`),
    all = g.a.n;
  let marks = [],
    fell = 0;
  while (g.time < secs && !(g.out > 7.4)) {
    g.ev = [];
    const inp = bot(g);
    step(g, inp);
    speak(g, v, inp, 1 / 60);
    // ---- what is claimed is so, in every tick ----
    const w = say(g, shown(g, v)),
      bad = (what) => assert.fail(`${what} (${who} ${seed}, place ${id}, ${g.time.toFixed(1)} s, ${w.word?.text})`);
    let mine = 0;
    for (let i = 0; i < g.a.n; i++) mine += g.a.mine[i];
    if (g.road.fell) fell = g.time;
    if (w.n !== mine) bad(`the counter says ${w.n}, ${mine} are with her`);
    if (g.a.n !== all) bad('sheep appear or vanish');
    if (mine < 119 && g.time - fell > 0.2) bad(`only ${mine} left`);
    const few = /^Too small: (\d+) of (\d+)$/.exec(w.word?.text ?? '');
    if (few && (Number(few[1]) !== w.n || w.n >= Number(few[2]))) bad('too small, but it is not');
    const to = w.aim && g.goals.find((q) => q.x === w.aim.x && q.z === w.aim.z && !(g.siege && q.done(g)));
    if (w.aim && !(to ? !to.done(g) : g.siege?.E.some((e) => e.x === w.aim.x && e.z === w.aim.z && (e.st === 'come' || e.st === 'work')))) bad('sent to what is done');
    if (w.wild && w.aim.need && w.n >= w.aim.need) bad('sent to graze with enough');
    for (const e of g.ev) if (e.type === 'break') marks.push(`${e.i}@${g.time.toFixed(0)}`);
    else if (e.type === 'wave') marks.push(`w${e.i}@${g.time.toFixed(0)}`);
  }
  return { ok: g.out > 0, t: g.time, n: g.count, wool: g.road.wool, falls: g.road.falls, left: behind(g).map((q) => `${q.n} ${q.where}`), marks, g };
}
// (8 to 10 have their own rules: sheep-last.mjs)
for (let id = 1; id < 8; id++) {
  if ((ONE && ONE !== id) || process.argv.includes('--checks')) continue;
  const T = {},
    // (sheep-wool.mjs sends a casual one through all of them as well)
    GO = !SHORT ? ['good', 'casual', 'slow', 'first'] : id % 2 ? ['good', 'first'] : ['casual', 'slow'],
    NOT = !SHORT ? ['loose', 'bull', 'random'] : [['random', 'loose', 'bull'][id % 3]];
  console.log(`---- ${id} ${PLACES[id].name}, from ${START[id]}`);
  for (const who of [...GO, ...NOT]) {
    // (those who are not to get through need all the time there is: in the short run one of each, and half as long)
    const idle = ['loose', 'bull', 'random'].includes(who),
      L = Array.from({ length: idle ? (N < 6 ? 1 : 2) : N }, (_, i) => play(id, who, i + 1, START[id], idle && SHORT ? 90 : idle && N < 6 ? SECS / 2 : SECS)),
      won = L.filter((q) => q.ok);
    T[who] = { won: won.length, of: L.length, t: won.length ? med(won.map((q) => q.t)) : Infinity, falls: Math.max(...L.map((q) => q.falls)) };
    console.log(`${who.padEnd(7)} ${won.length}/${L.length}  ${won.length ? `${T[who].t.toFixed(0)} s (${Math.min(...won.map((q) => q.t)).toFixed(0)} to ${Math.max(...won.map((q) => q.t)).toFixed(0)})` : 'never'}  out with ${med(L.map((q) => q.n))}, wool ${med(L.map((q) => q.wool))}, scattered ${T[who].falls}, ${L[0].marks.join(' ')}${who === 'casual' ? `; left ${L[0].left.join(', ')}` : ''}`);
  }
  for (const who of GO) assert.equal(T[who].won, T[who].of, `${who} does not get through place ${id}`);
  if (T.loose) assert.equal(T.loose.won, 0, 'never becoming a beast gets through');
  if (id >= 3 && T.bull) assert.equal(T.bull.won, 0, 'one beast all through gets through');
  if (T.random) assert.ok(T.random.t > (T.casual ?? T.first).t * 1.5, 'any keys at random are nearly as quick');
  if (T.slow) assert.ok(T.slow.falls <= 1, 'the slow one loses its flock more than once');
}
if (process.argv.includes('--runs')) process.exit(0);
// ---- scattered: half of them stand at the bell again, and nobody is gone ----
for (let id = 2; id < 10; id++) {
  const g = create(3, { place: PLACES[id], start: START[id], kinds: 3 }),
    wait = () => step(g, { x: 0, z: 0, hold: false, deed: false, pick: -1 });
  for (let i = 0; i < 60; i++) wait();
  const hers = [...g.a.mine].filter(Boolean).length;
  for (let i = 0, k = 0; k < hers - 100; i++)
    if (g.a.mine[i]) {
      g.a.mine[i] = 0;
      g.a.tag[i] = 1;
      g.a.st[i] = 5;
      k++;
    }
  wait();
  wait();
  assert.ok(g.road.fell, 'too few, and nothing happens');
  for (let i = 0; i < 120; i++) wait();
  assert.equal(g.road.fell, 0);
  const least = Math.max(120, Math.floor(START[id] / 2));
  assert.ok(g.count >= least && Math.hypot(g.p.x - g.road.bell.x, g.p.z - g.road.bell.z) < 1, `${g.count} of ${least}`);
  let near = g.count;
  for (let i = 0; i < hers; i++) if (!g.a.mine[i] && g.a.st[i] === 0 && Math.hypot(g.a.x[i] - g.p.x, g.a.z[i] - g.p.z) < 45) near++;
  assert.ok(near >= hers - 3, `${near} of ${hers} are where she can fetch them`);
}
// ---- a ledge: down it goes with everybody, up nobody gets, and a beast refuses ----
if (!ONE || ONE === 3) {
  const N0 = { x: 0, z: 0, hold: false, deed: false, pick: -1 },
    at = (x, z) => {
      const g = create(2, { place: PLACES[3], start: 400 });
      for (const k of g.packs) for (const w of k.w) w.st = 'gone';
      Object.assign(g.p, { x, z });
      for (let i = 0; i < g.a.n; i++) if (g.a.mine[i]) Object.assign(g.a, (g.a.x[i] += x + 70, g.a.z[i] += z + 100, {}));
      return g;
    },
    run = (g, inp, s) => {
      for (let i = 0; i < s * 60; i++) step(g, { ...N0, ...inp });
    };
  let g = at(40, -84);
  run(g, { z: 1 }, 2.4);
  const low = (q) => [...q.a.mine].filter((m, i) => m && level(q.f, q.a.x[i], q.a.z[i]) === 2).length;
  assert.equal(level(g.f, g.p.x, g.p.z), 2);
  run(g, {}, 1.5);
  assert.ok(low(g) >= g.count - 2, `${low(g)} of ${g.count} came down`);
  run(g, { z: -1 }, 3);
  assert.equal(level(g.f, g.p.x, g.p.z), 2, 'she got up a ledge');
  g = at(40, -92);
  run(g, { hold: true, pick: 0 }, 1.5);
  run(g, { hold: true, z: 1 }, 3);
  assert.equal(level(g.f, g.p.x, g.p.z), 3, 'a bull went over the edge');
}
// ---- the mill: a bull out of the sky opens what has no door, one that is too light bounces, and nobody falls into the sea ----
if (!ONE || ONE === 5) {
  const N0 = { x: 0, z: 0, hold: false, deed: false, pick: -1 },
    fly = (n, x, z) => {
      const g = create(2, { place: PLACES[5], start: n }),
        seen = [],
        run = (inp, s) => {
          for (let i = 0; i < s * 60; i++) {
            g.ev = [];
            step(g, { ...N0, ...inp, deed: !!inp.deed && !i, pick: i ? -1 : (inp.pick ?? -1) });
            for (const e of g.ev) seen.push(e.type);
          }
        };
      run({ hold: true, pick: 2 }, 2);
      run({ hold: true, deed: true, x: 1 }, 0.7);
      Object.assign(g.p, { x, z });
      return { g, seen, run };
    };
  // over the first granary
  let o = fly(745, -46, 20);
  o.run({ hold: true, pick: 0 }, 2);
  assert.ok(o.seen.includes('plunge') && o.seen.includes('slam') && o.g.f.doors[0].open, `a bull of 745 does not get through the roof: ${[...new Set(o.seen)]}`);
  assert.ok(o.g.b.on && o.g.b.kind === 0 && o.g.b.alt === 0 && o.g.count >= 745, 'it does not stand there afterwards');
  o = fly(700, -46, 20);
  o.run({ hold: true, pick: 0 }, 3);
  assert.ok(o.seen.includes('clang') && o.seen.includes('slam') && !o.g.f.doors[0].open, 'a bull of 700 breaks a roof for 740');
  assert.ok(!inGap(o.g.f, o.g.p.x, o.g.p.z) && o.g.count === 700, 'it bounced into the sea');
  // over the water it flies on until there is ground
  o = fly(720, -78, 30);
  o.run({ hold: true, pick: 0 }, 0.05);
  assert.ok(!o.seen.includes('plunge'), 'it falls into the sea');
  o.run({ hold: true, x: 1 }, 1.6);
  assert.ok(o.seen.includes('slam') && !inGap(o.g.f, o.g.p.x, o.g.p.z), 'asked for over the water, it never falls');
  // towards the mill: too light, and the wind takes it back; heavy enough, and it does not
  for (const [n, back] of [
    [800, true],
    [855, false],
  ]) {
    o = fly(n, 74, 0);
    o.run({ hold: true, x: 1 }, 1);
    assert.equal(o.seen.includes('gale'), back, back ? 'the wind lets 800 through' : 'the wind blows 855 back');
  }
  // on foot nobody leaves an island
  const g = create(2, { place: PLACES[5], start: 720 });
  for (let i = 0; i < 400; i++) step(g, { ...N0, x: 1, z: i % 100 < 50 ? 1 : -1 });
  assert.ok(!inGap(g.f, g.p.x, g.p.z) && g.count >= 720, 'she walks out over the sea');
  console.log('out of the sky: through the roof, off the roof, never into the sea');
}
// ---- the siege: whatever she does he does, a shield is hard in front and nowhere else, and the present is too heavy for fewer ----
if (!ONE || ONE === 6) {
  const N0 = { x: 0, z: 0, hold: false, deed: false, pick: -1 },
    seen = [],
    run = (g, inp, s) => {
      for (let i = 0; i < s * 60; i++) {
        g.ev = [];
        step(g, { ...N0, ...inp, deed: !!inp.deed && !i });
        for (const e of g.ev) seen.push(e.type === 'shy' ? `shy ${e.why}` : e.type);
      }
    },
    /** she stands there with her flock, and that wave has come so far */
    at = (wave, x, z, n = 850) => {
      const g = create(2, { place: PLACES[6], start: n });
      run(g, { x: 1 }, 5);
      for (const e of g.siege.E) if (e.wave < wave) Object.assign(e, { st: 'gone', t: 9 });
      Object.assign(g.siege, { wave: wave - 1, t: 9, sent: g.siege.def.thanks.slice(0, wave).reduce((a, b) => a + b, 0) });
      run(g, {}, 0.1);
      assert.equal(g.siege.wave, wave, 'the next ones do not come');
      for (let i = 0; i < g.a.n; i++)
        if (g.a.mine[i]) {
          g.a.x[i] += x - g.p.x;
          g.a.z[i] += z - g.p.z;
        }
      Object.assign(g.p, { x, z });
      seen.length = 0;
      return g;
    };
  // she charges at nothing, far away; his log is in pieces
  let g = at(0, 60, 60);
  assert.ok(g.siege.on && g.count >= 850 && g.a.n > g.count + 130, 'his flock counts as hers');
  run(g, {}, 7);
  run(g, { hold: true, pick: 0 }, 1.4);
  assert.ok(g.siege.twin.b.on && g.siege.twin.b.kind === 0, 'he does not become what she is');
  run(g, { hold: true, x: 1, deed: true }, 2.2);
  assert.ok(g.siege.E.find((e) => e.his && e.wave === 0).st === 'gone', 'she charges, and Enzo looks on');
  assert.equal(g.siege.E.filter((e) => e.wave === 0 && e.st === 'gone').length, 1);
  // a row of shields: from the front it clangs, from behind it falls, and the snake pulls it over
  for (const [dx, pick, ok] of [
    [22, 0, false],
    [-24, 0, true],
    [16, 1, true],
  ]) {
    g = at(1, 0, 30);
    run(g, {}, 11);
    const e = g.siege.E.find((q) => q.wave === 1 && !q.his),
      c = Math.cos(e.yaw),
      s = Math.sin(e.yaw);
    for (let i = 0; i < g.a.n; i++)
      if (g.a.mine[i]) {
        g.a.x[i] += e.x + c * dx - g.p.x;
        g.a.z[i] += e.z + s * dx - g.p.z;
      }
    Object.assign(g.p, { x: e.x + c * dx, z: e.z + s * dx, yaw: e.yaw + (dx > 0 ? Math.PI : 0) });
    seen.length = 0;
    const to = { hold: true, x: -Math.sign(dx) * c, z: -Math.sign(dx) * s };
    run(g, { hold: true, pick }, 1.4);
    run(g, { ...to, deed: true }, 1.6);
    assert.equal(e.st === 'gone', ok, `${pick ? 'the snake' : 'a bull'} from ${dx > 0 ? 'the front' : 'behind'}: ${[...new Set(seen)]}`);
    if (!ok) assert.ok(seen.includes('shy shield'), 'and nobody says why');
  }
  // the present
  for (const [n, ok] of [
    [900, false],
    [1040, true],
  ]) {
    g = at(3, 20, 4, n);
    run(g, {}, 9);
    run(g, { hold: true, pick: 0 }, 1.6);
    run(g, { hold: true, x: 1, deed: true }, 2);
    assert.equal(g.f.gate.open, ok, `${g.count} before the present: ${[...new Set(seen)]}`);
  }
  console.log('the siege: he copies her, shields are hard in front, the present takes 1000');
}
// ---- closed in by thorns: no way in, but the bird goes over them, and they jump after it ----
for (const id of [3, 4, 6, 7]) {
  if (ONE && ONE !== id) continue;
  const g = create(3, { place: PLACES[id], start: START[id], kinds: 3 }),
    q = g.groups.find((o) => o.later),
    h = PLACES[id].flocks(g.f).find((o) => o.later),
    run = (inp, n) => {
      for (let i = 0; i < n; i++) step(g, { x: 0, z: 0, hold: false, deed: false, pick: -1, ...inp, deed: !!inp.deed && !i });
    },
    // (from the middle of the place, far enough off that nobody is put down inside)
    s = h.x < 0 ? -1 : 1,
    x = h.x - 38 * s - g.p.x,
    z = h.z - g.p.z;
  for (let i = 0; i < g.a.n; i++)
    if (g.a.mine[i]) {
      g.a.x[i] += x;
      g.a.z[i] += z;
    }
  g.p.x += x;
  g.p.z += z;
  const got = () => {
    let n = 0;
    for (let i = q.from; i < q.from + q.n; i++) n += g.a.mine[i];
    return n;
  };
  run({}, 120);
  assert.equal(got(), 0, `place ${id}: they come out by themselves`);
  run({ hold: true, pick: 2 }, 75);
  for (let i = 0; i < 500 && (g.p.x - h.x) * s < 6; i++) run({ hold: true, x: s, deed: !g.b.alt && g.b.t > g.b.T }, 1);
  run({}, 420);
  assert.ok(got() > q.n * 0.8, `place ${id}: the bird was over the thorns, and ${got()} of ${q.n} have come`);
}
// ---- the lake: loose it carries them, as a beast it does not; nobody is lost in it; and who waits below wants three nets torn and a long snake ----
if (!ONE || ONE === 7) {
  const N0 = { x: 0, z: 0, hold: false, deed: false, pick: -1 },
    seen = [],
    run = (g, inp, s) => {
      for (let i = 0; i < s * 60; i++) {
        g.ev = [];
        step(g, { ...N0, ...inp, deed: !!inp.deed && !i });
        for (const e of g.ev) seen.push(e.type === 'shy' ? `shy ${e.why}` : e.type);
      }
    },
    at = (x, z, n = 1000) => {
      const g = create(3, { place: PLACES[7], start: n });
      // (whoever brings more is asked for more; here it is about 1,000 who came and `n` who stand there now)
      g.lake.def = { ...g.lake.def, need: 1150 };
      for (let i = 0; i < g.a.n; i++)
        if (g.a.mine[i]) {
          g.a.x[i] += x - g.p.x;
          g.a.z[i] += z - g.p.z;
        }
      Object.assign(g.p, { x, z });
      seen.length = 0;
      return g;
    };
  // to and fro over the ice for 12 s, loose
  let g = at(-60, 20);
  for (const x of [1, -1, 1, -1]) run(g, { x }, 3);
  assert.ok(!seen.includes('plop'), 'it breaks under a loose flock that runs');
  assert.ok(g.wide > 1.3, 'on ice they do not spread out');
  // whoever stands still is knocked at first, and only then falls in
  g = at(-40, 10);
  run(g, {}, 3);
  assert.ok(seen.includes('knock') && !seen.includes('plop'), `standing still: ${[...new Set(seen)]}`);
  run(g, {}, 8);
  assert.ok(seen.includes('plop'), 'it carries them for ever');
  // each beast breaks in, all of them come out again, and it takes a new press to be one again
  for (const pick of [0, 1, 2]) {
    g = at(-46, 18);
    const all = g.count;
    run(g, { hold: true, pick }, 4.2);
    assert.equal(seen.filter((e) => e === 'plop').length, 1, `beast ${pick}: ${seen.filter((e) => e === 'plop').length} times`);
    run(g, { hold: true }, 3);
    assert.ok(!g.b.on, 'Space is still down and it is a beast again');
    run(g, {}, 3);
    assert.ok(g.count >= all, `beast ${pick}: ${all - g.count} have stayed in the water`);
    run(g, { hold: true }, 1);
    assert.ok(g.b.on, 'a new press does nothing');
  }
  // on firm ground it stands
  g = at(-20, -30);
  run(g, { hold: true, pick: 0 }, 5);
  assert.ok(!seen.includes('plop') && g.b.on, 'the island breaks');
  // at the pier: a net is still whole, too few, and then a friend
  for (const [n, nets, ok, why] of [
    [1160, 2, false, 'net'],
    [1100, 3, false, 'few'],
    [1160, 3, true, ''],
  ]) {
    g = at(50, -8, n);
    for (let i = 0; i < nets; i++) g.lake.cut[i] = 1;
    run(g, { hold: true, pick: 1 }, 7);
    assert.equal(g.f.gate.open, ok, `${n} with ${nets} nets torn: ${[...new Set(seen)]}`);
    if (!ok) assert.ok(seen.includes(`shy ${why}`), `it does not say ${why}`);
    if (ok) assert.ok(!inGap(g.f, 88, -8), 'its back is no bridge');
  }
  // each prompt, done as it says
  const says = (g, w) => assert.equal(shown(g, Object.assign(voice(), { stood: 1, deeds: 1, ran: 9, now: null })).tip, w);
  g = at(-30, 53);
  says(g, 'Hold Space: break the ice');
  run(g, { hold: true, pick: 0 }, 0.9);
  says(g, 'Hold it: it breaks');
  run(g, { hold: true }, 3);
  assert.ok(seen.includes('net'), 'held as it says, and the net is whole');
  g = at(-60, 5);
  run(g, { hold: true, pick: 0 }, 1);
  says(g, 'Thin ice! Let go');
  run(g, {}, 1.5);
  assert.ok(!seen.includes('plop'), 'let go as it says, and it breaks');
  run(g, {}, 3);
  says(g, 'Thin ice! Run');
  run(g, { x: 1 }, 3);
  assert.ok(!seen.includes('plop'), 'ran as it says, and it breaks');
  g = at(50, -8, 1160);
  g.lake.cut = [1, 1, 1];
  run(g, {}, 0.1);
  says(g, '2, and hold Space');
  run(g, { hold: true, pick: 1 }, 1);
  says(g, 'Hold it');
  run(g, { hold: true }, 3);
  assert.ok(seen.includes('rise'), '2 and Space as it says, and nobody comes up');
  // flown over the open water before there is a bridge: back again the same way
  g = at(120, -40);
  run(g, { hold: true, pick: 2 }, 1.2);
  for (let i = 0; i < 400 && g.p.x > 50; i++) run(g, { hold: true, x: -1, deed: !g.b.alt && g.b.t > g.b.T }, 1 / 60);
  run(g, {}, 4);
  assert.ok(g.p.x < 66 && g.count >= 1000, `stuck on the far bank at ${g.p.x.toFixed(0)} with ${g.count}`);
  // however badly it went: whoever knows how gets out from there
  for (const q of SHORT ? [2] : [1, 2, 3]) {
    const h = create(q, { place: PLACES[7], start: 1000 }),
      any = walker('random', q),
      b = walker('casual', q);
    while (h.time < 120 && !h.out) step(h, any(h));
    const n = h.count;
    while (h.time < 420 && !h.out) step(h, b(h));
    assert.ok(h.out, `stuck with ${h.count} after a random start that left ${n}`);
  }
  console.log('the lake: it carries whoever is loose, throws every beast up again, and makes a friend of 1150');
}
// ---- the camp: what is quiet, what is loud, who opens, and what 720 do ----
if (!ONE || ONE === 4) {
  const N0 = { x: 0, z: 0, hold: false, deed: false, pick: -1 },
    seen = [],
    run = (g, inp, s) => {
      for (let i = 0; i < s * 60; i++) {
        g.ev = [];
        step(g, { ...N0, ...inp });
        for (const e of g.ev) seen.push(e.type);
      }
    },
    at = (x, z, n = 570) => {
      const g = create(2, { place: PLACES[4], start: n });
      for (let i = 0; i < g.a.n; i++)
        if (g.a.mine[i]) {
          g.a.x[i] += x - g.p.x;
          g.a.z[i] += z - g.p.z;
        }
      Object.assign(g.p, { x, z });
      seen.length = 0;
      return g;
    };
  let g = at(-30, 74);
  run(g, { x: -1 }, 0.4);
  assert.ok(!seen.includes('sneak'), 'Enzo goes while they run');
  run(g, {}, 1);
  assert.ok(seen.includes('sneak'), 'they stand still and Enzo does not go');
  run(g, { x: 1 }, 0.1);
  assert.ok(!g.sneak && !g.f.doors[0].open, 'she runs, and he goes on');
  run(g, {}, 5);
  assert.ok(g.f.doors[0].open && g.count === 620, `Enzo opens it, and ${g.count} are with her`);
  // past the one at the opening, 12 m off: the snake is quiet, the bull is not
  for (const [pick, loud] of [
    [1, false],
    [0, true],
  ]) {
    g = at(-14, 74);
    run(g, { hold: true, pick }, 1.5);
    run(g, { hold: true, pick, z: -1 }, 2.4);
    assert.equal(seen.includes('wake'), loud, pick ? 'the snake wakes them' : 'a bull walks by and they sleep on');
  }
  // he takes the bull for a dream and carries sheep off by the armful; nobody is gone, and keeping still ends it
  run(g, { hold: true }, 12);
  assert.ok(seen.includes('penned') && g.count < 570 && g.packs.every((k) => k.w.every((w) => w.st === 'here')), 'awake, and nothing comes of it');
  assert.ok(seen.filter((e) => e === 'wake').length > 1, 'he wakes nobody else');
  const left = g.count;
  run(g, {}, 7);
  assert.ok(seen.includes('doze') && g.packs.every((k) => k.w.every((w) => w.sleep >= 1)), 'they keep still, and he does not nod off');
  console.log(`a bull stands among them for 12 s: ${570 - left} carried off, ${seen.filter((e) => e === 'wake').length} awake`);
  // somebody is up: do what the prompt says, key by key, and he lies down again
  for (const [name, on, pick] of [
    ['loose, the bull chosen', false, 0],
    ['loose, the snake chosen', false, 1],
    ['as the snake', true, 1],
  ]) {
    g = at(-14, 58);
    run(g, { hold: on, pick }, 1.5);
    const w = g.packs.flatMap((k) => k.w).sort((a, b) => Math.hypot(a.x - g.p.x, a.z - g.p.z) - Math.hypot(b.x - g.p.x, b.z - g.p.z))[0],
      v = Object.assign(voice(), { stood: 1, deeds: 1, ran: 9, now: null });
    w.wake = 1.2;
    // (it only says what is still missing: loose, that she runs)
    run(g, { hold: on, x: on ? 0 : 1 }, 0.1);
    const word = shown(g, v).tip;
    assert.ok(word.startsWith('Awake!'), `${name}: "${word}"`);
    seen.length = 0;
    run(g, { hold: on && !/let go/i.test(word) }, 6);
    assert.ok(seen.includes('doze'), `${name}: did what "${word}" says, and nothing came of it`);
  }
  // the key on his nose: the strike takes it, he sleeps on, and only then does Enzo get into the last pen
  const lock = PLACES[4].hooks()[0].of;
  g = at(80 - 14, -74);
  run(g, {}, 2.5);
  assert.ok(!g.f.doors[lock].open && !g.sneak, 'the lock keeps nobody out');
  g = at(g.hooks[0].x + 12, g.hooks[0].z + 1);
  run(g, { hold: true, pick: 1 }, 1.5);
  // (dropped there out of the sky they trod on somebody)
  for (const k of g.packs) for (const w of k.w) Object.assign(w, { sleep: 1, wake: 0, cool: 3, x: w.hx, z: w.hz });
  run(g, { hold: true, pick: 1 }, 0.1);
  assert.match(shown(g, Object.assign(voice(), { stood: 1, deeds: 1, ran: 9 })).tip, /X/, 'nothing says that the strike reaches the key');
  seen.length = 0;
  run(g, { hold: true, pick: 1, deed: true }, 0.05);
  run(g, { hold: true, pick: 1 }, 1.2);
  assert.ok(seen.includes('hook') && seen.includes('unbolt') && !g.f.doors[lock].bolt, 'the strike does not get the key');
  assert.ok(!seen.includes('wake'), 'he wakes when the key is taken');
  console.log('the key: off his nose, and he sleeps on');
  // however badly it went: whoever knows how gets out from there
  for (const q of SHORT ? [2] : [1, 2, 3]) {
    const h = create(q, { place: PLACES[4], start: 570 }),
      any = walker('random', q),
      b = walker('casual', q);
    while (h.time < 180 && !h.out) step(h, any(h));
    const n = h.count;
    while (h.time < 480 && !h.out) step(h, b(h));
    assert.ok(h.out, `stuck with ${h.count} after a random start that left ${n}`);
    console.log(`random keys for 180 s left ${n}; from there out with ${h.count} after ${(h.time - 180).toFixed(0)} s`);
  }
  g = at(6, 82, 720);
  g.f.gate.need = 720;
  run(g, { hold: true, pick: 0 }, 1.5);
  run(g, { hold: true, deed: true }, 0.5);
  assert.ok(g.packs.every((k) => k.w.every((w) => w.st !== 'here')), 'somebody sleeps through 720');
  assert.ok(seen.includes('camp') && !g.f.walls.some((w) => w.tent && w.on));
  const L3 = SHORT ? [1] : [1, 2, 3],
    T = L3.map((q) => play(4, 'wide', q)),
    C = L3.map((q) => play(4, 'casual', q));
  console.log(`through the sleepers with all of them: ${T.map((q) => q.t.toFixed(0)).join(', ')} s; between them: ${C.map((q) => q.t.toFixed(0)).join(', ')} s`);
  assert.ok(med(T.map((q) => q.t)) > med(C.map((q) => q.t)) * 1.1, 'treading on them costs nothing');
}
if (!ONE || ONE === 3) {
  // the three holes: only the strike gets anything out of them
  const N0 = { x: 0, z: 0, hold: false, deed: false, pick: -1 },
    seen = [];
  const to = (x, z) => {
      const g = create(4, { place: PLACES[3], start: 440 });
      for (let i = 0; i < g.a.n; i++)
        if (g.a.mine[i]) {
          g.a.x[i] += x - g.p.x;
          g.a.z[i] += z - g.p.z;
        }
      Object.assign(g.p, { x, z });
      seen.length = 0;
      return g;
    },
    run = (g, inp, s) => {
      for (let i = 0; i < s * 60; i++) {
        g.ev = [];
        step(g, { ...N0, ...inp, deed: !!inp.deed && !i });
        seen.push(...g.ev);
      }
    };
  let g = to(-34, -22);
  const chain = g.hooks[0].n;
  for (const pick of [0, 1]) {
    g = to(-34, -24);
    run(g, { hold: true, pick, z: -1 }, 1.6);
    run(g, { hold: true, pick, deed: true }, 3);
    assert.equal(g.hooks[0].done, pick === 1, pick ? 'the strike does not reach the sheep on the needle' : 'a bull gets them out');
  }
  run(g, {}, 4);
  assert.equal(seen.filter((e) => e.type === 'pluck').length, chain);
  assert.ok(g.count >= 440 + chain, `they hang on to each other, and ${g.count - 440} of ${chain} are with her`);
  // the bell on the second one calls whoever is lost
  g = to(-58, -17);
  run(g, {}, 0.5);
  for (let i = 0, k = 0; i < g.a.n && k < 30; i++)
    if (g.a.mine[i]) {
      Object.assign(g, { count: g.count - 1 });
      g.a.mine[i] = 0;
      g.a.tag[i] = 1;
      g.a.st[i] = 8;
      g.a.x[i] = 60;
      g.a.z[i] = -40;
      k++;
    }
  run(g, { hold: true, pick: 1, z: -1 }, 1.6);
  run(g, { hold: true, pick: 1, deed: true }, 2);
  assert.ok(g.hooks[1].done && seen.some((e) => e.type === 'bell' && e.home >= 25), 'the bell on the needle calls nobody');
  run(g, {}, 5);
  assert.ok(g.count >= 435, `after the bell ${g.count} of 440 are home`);
  // the lever: before it the small dam stays shut whoever pushes
  g = to(-50, -14);
  run(g, { z: 1 }, 4);
  assert.ok(!g.f.doors[0].open && seen.some((e) => e.type === 'shy' && e.why === 'bolt'), 'bolted, and it says so');
  g.hooks[2].done = true;
  run(g, { z: 1 }, 4);
  assert.ok(g.f.doors[0].open, 'unbolted, and it does not give');
  console.log(`three needles: a chain of ${chain}, a bell that calls them home, a lever`);
}
if (!ONE || ONE === 8) {
  // between the two gates of the slope: with more than one needs to get in and fewer than one needs to get out there are enough up there
  for (const n of [1200, 1331]) {
    const q = play(8, 'good', 1, n);
    assert.ok(q.ok, `stuck on the slope with ${q.n} who came with ${n}`);
  }
}
console.log('the road holds');
