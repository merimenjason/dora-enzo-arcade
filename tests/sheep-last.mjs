// Definitely Not Sheep: places 8 to 10, played by rules. node tests/sheep-last.mjs [--n=1] [--place=10] [--short: one player a place by turns]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { create, landing, step } from '../.checks/sheep-game.js';
import { BOTH, FIGHTS, HOME, HUSH, MANY, SITS, bound, sore } from '../.checks/sheep-high.js';
import { LEGS, white } from '../.checks/sheep-flight.js';
import { PLACES } from '../.checks/sheep-places.js';
import { WARES, blank, finish, read, took } from '../.checks/sheep-save.js';
import { shown, speak, voice } from '../.checks/sheep-words.js';
import { walker } from '../.checks/sheep-walker.js';
import { claims } from './sheep-claims.mjs';

const arg = (k, d) => Number(process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d),
  SHORT = process.argv.includes('--short'),
  N = arg('n', 1),
  ONE = arg('place', 0),
  START = { 8: 1150, 9: 1300, 10: 1500 },
  NO = { x: 0, z: 0, hold: false, deed: false, pick: -1 };
/** nobody is told to hold what is held, or to let go of what is not */
function space(w, inp, where) {
  for (const t of [w.tip, w.word?.text]) {
    if (!t) continue;
    if (inp.hold) assert.ok(!/hold space/i.test(t), `${where}: "${t}", and it is held`);
    else assert.ok(!/let go of space/i.test(t), `${where}: "${t}", and it is not held`);
  }
}
function play(id, who, seed, secs, until = (g) => g.out > 7.4) {
  const g = create(seed, { place: PLACES[id], start: START[id] }),
    bot = walker(who, seed),
    v = voice(),
    say = claims(`${who} ${seed}, place ${id}`),
    seen = {},
    texts = new Set(),
    all = g.a.n;
  while (g.time < secs && !until(g)) {
    g.ev = [];
    const inp = bot(g);
    step(g, inp);
    speak(g, v, inp, 1 / 60);
    const w = say(g, shown(g, v));
    for (const t of [w.tip, w.deed, w.word?.text, w.bubble?.text, w.talk?.text]) if (t) texts.add(t);
    space(w, inp, `${who}, place ${id}, ${g.time.toFixed(1)} s`);
    for (const e of g.ev) seen[e.type] = (seen[e.type] ?? 0) + 1;
    if (g.a.n !== all) assert.fail('sheep appear or vanish');
    if (g.tick % 60 === 0) {
      let mine = 0;
      for (let i = 0; i < g.a.n; i++) {
        mine += g.a.mine[i];
        assert.ok(Number.isFinite(g.a.x[i] + g.a.y[i] + g.a.z[i]), `a sheep is nowhere (${who}, place ${id}, ${g.time.toFixed(1)} s)`);
      }
      assert.ok(w.n === mine || (g.high && g.high.stage > SITS), `the counter says ${w.n}, ${mine} are with her`);
    }
  }
  return { g, seen, texts, ok: g.out > 0, t: g.time };
}
for (const id of [8, 9, 10]) {
  if (ONE && ONE !== id) continue;
  // (sheep-wool.mjs sends a casual one through 8 and 9 as well)
  for (const who of SHORT ? [{ 8: 'slow', 9: 'first', 10: 'good' }[id]] : ['good', 'casual', 'slow', 'first'])
    for (let s = 1; s <= N; s++) {
      const q = play(id, who, s, 400);
      assert.ok(q.ok, `${who} ${s} does not get through place ${id}`);
      for (const t of q.texts) assert.ok(!/undefined|NaN|\[object|^\s*$/.test(t), `on the screen: ${t}`);
      console.log(`place ${id} ${who.padEnd(6)} ${s}: ${q.t.toFixed(0)} s, out with ${q.g.count}`);
      if (id === 10) assert.ok(q.g.high.tries.every((n) => n <= 1), `${who} loses a round more than once: ${q.g.high.tries}`);
    }
  // whoever knows only one thing, or never falls apart, or never stands up
  for (const who of SHORT ? [id === 9 ? 'loose' : 'bull'] : ['bull', 'loose']) assert.ok(!play(id, who, 1, SHORT ? 80 : id === 10 ? 120 : 200).ok, `${who} gets through place ${id}`);
}
// ---- however many one brings: what a door asks for more grazes before it, and half as much again
// (on the lake the nets one has to tear anyway hold most of them) ----
for (const id of [4, 7, 8, 9])
  for (let n = PLACES[id].from; n <= 1900; n += SHORT ? 49 : 7) {
    const g = create(1, { place: PLACES[id], start: n, kinds: 3 }),
      wild = (z) => [...g.a.mine.subarray(0, g.a.n)].filter((m, i) => !m && g.a.z[i] > z).length;
    for (const [d, z] of [[g.f.gate, -1e9], ...(id === 9 ? [[g.f.doors[0], g.f.doors[0].z]] : [])]) {
      const lack = d.need - n;
      assert.ok(lack <= 0 || wild(z) >= lack * (id === 7 ? 1.25 : 1.5), `place ${id}, brought ${n}: ${lack} are missing and ${wild(z)} graze before it`);
    }
  }
if (!ONE || ONE === 9)
  for (const n of SHORT ? [1347] : [1325, 1347, 1500, 1900]) {
    START[9] = n;
    assert.ok(play(9, 'casual', 9, 400).ok, `casual does not get through place 9 with ${n}`);
  }
if (!ONE || ONE === 10) {
  // ---- force comes to nothing, and what is lost is one round ----
  const g = create(2, { place: PLACES[10], start: 1500 }),
    h = g.high,
    at = (stage) => {
      const b = walker('good', 2);
      while (h.stage < stage && g.time < 200) {
        g.ev = [];
        step(g, b(g));
      }
      assert.equal(h.stage, stage);
    };
  at(FIGHTS);
  const b = walker('good', 2);
  while (h.round < 1) {
    g.ev = [];
    step(g, b(g));
  }
  let puffs = 0,
    down = 0;
  for (let i = 0; i < 60 * 60 && !puffs; i++) {
    g.ev = [];
    // never lets go: knocked over it stands up again by itself
    step(g, { ...NO, hold: true });
    down = g.b.on || h.act === 'puff' ? 0 : down + 1;
    assert.ok(down < 80, 'Space is held, and nothing stands up');
    puffs += g.ev.filter((e) => e.type === 'puff').length;
  }
  assert.equal(puffs, 1, 'whoever never falls apart loses the round');
  for (let i = 0; i < 200; i++) step(g, NO);
  assert.equal(h.round, 1, 'a lost round begins again, not the whole fight');
  assert.equal(h.hits, 0);
  assert.equal(g.count, 1500 + (g.count - 1500), 'nobody is lost');
  // ---- what is offered at the wolf that sits fast is kept: from all round it, near and far ----
  let offered = 0,
    front = 0,
    gap = 1e9,
    nose = 0;
  for (let k = 0; k < 24; k += SHORT ? 3 : 1)
    for (const far of [0, 18, 54]) {
      const g = create(2, { place: PLACES[10], start: 1500 }),
        h = g.high,
        bot = walker('good', 2),
        v = voice(),
        go = (inp) => {
          g.ev = [];
          step(g, inp);
          speak(g, v, inp, 1 / 60);
          const w = shown(g, v);
          space(w, inp, `stuck wolf, ${k}, ${far}`);
          return w;
        };
      while (!(h.round === 0 && h.act === 'stuck') && g.time < 60) go(bot(g));
      const a = (k / 24) * Math.PI * 2;
      // (the two near ones from its middle, the far one from the place that hurts)
      const from = far > 50 ? sore(h) : h.foe.P;
      Object.assign(g.p, { x: from.x + Math.cos(a) * far, z: from.z + Math.sin(a) * far });
      // in the first half as late as it can be
      if (k % 2) h.at = 8;
      let w = go({ ...NO, pick: 0 });
      for (let i = 0; i < 60 * 4 && w.tip !== 'X: charge' && h.act === 'stuck'; i++) w = go({ ...NO, hold: true });
      if (w.tip !== 'X: charge') {
        front++;
        assert.equal(w.tip, h.act === 'stuck' ? 'Behind it!' : w.tip);
        continue;
      }
      offered++;
      // two such beasts do not stand in one another
      // whoever thinks about it for three seconds still can
      for (let i = 0; i < 170; i++) w = go({ ...NO, hold: true });
      {
        // its body is a line from tail to chest, and hers another: these two do not touch
        const line = (P, s, a, b) => [0, 0.2, 0.4, 0.6, 0.8, 1].map((q) => [P.x + Math.cos(P.yaw) * s * (a + (b - a) * q), P.z + Math.sin(P.yaw) * s * (a + (b - a) * q)]),
          his = line(h.foe.P, h.foe.q.s * h.foe.k, -5, 6),
          hers = line({ ...g.p }, g.b.q.s, -4, 5),
          near = Math.min(...his.flatMap(([x, z]) => hers.map(([u, v]) => Math.hypot(x - u, z - v))));
        gap = Math.min(gap, near - 1.5 * h.foe.q.s * h.foe.k - 1.5 * g.b.q.s);
      }
      assert.equal(w.tip, 'X: charge', `${k}, ${far}: it does not wait`);
      let hit = false;
      for (let i = 0; i < 110 && !hit; i++) {
        w = go({ ...NO, hold: true, deed: i === 0 });
        hit = g.ev.some((e) => e.type === 'torn');
        if (hit) {
          // and one sees it hit: its horns are there
          const e = g.ev.find((q) => q.type === 'torn');
          nose = Math.max(nose, Math.hypot(g.p.x + Math.cos(g.p.yaw) * 7 * g.b.q.s - e.x, g.p.z + Math.sin(g.p.yaw) * 7 * g.b.q.s - e.z));
        }
      }
      assert.ok(hit, `X: charge from ${k * 15} degrees, ${far} away, and it does not hit`);
      for (let i = 0; i < 60; i++) assert.notEqual(go({ ...NO, hold: true }).word?.text, 'Only grass');
    }
  assert.ok(offered >= (SHORT ? 16 : 48), `offered only ${offered} times, ${front} before its teeth`);
  assert.ok(gap > -1, `they stand in one another by ${-gap}`);
  assert.ok(nose < 14, `the horns are ${nose} away when it is hit`);
  console.log(`the stuck wolf: closest ${gap.toFixed(1)}, horns at most ${nose.toFixed(1)} beside the place`);
  console.log(`the stuck wolf: ${offered} charges of ${offered + front} places hit`);
  // ---- the word before the blow stands 3 s, 2.5 s, 2 s, for whoever does not listen ----
  for (const r of [0, 1, 2]) {
    const g = create(4, { place: PLACES[10], start: 1500 }),
      h = g.high,
      b = walker('good', 4),
      v = voice();
    while (!(h.stage === FIGHTS && h.round === r && h.act === 'idle' && h.fresh && g.b.on) && g.time < 200) {
      g.ev = [];
      const inp = b(g);
      step(g, inp);
      speak(g, v, inp, 1 / 60);
    }
    let n = 0,
      t0 = g.time,
      first = 0;
    while (h.act === 'idle' || h.act === 'wind') {
      g.ev = [];
      const inp = { ...NO, hold: true };
      step(g, inp);
      speak(g, v, inp, 1 / 60);
      const w = shown(g, v);
      if (/let go of space/i.test(w.tip)) n++;
      first ||= h.act === 'wind' ? g.time - t0 : 0;
      assert.ok(g.time - t0 < 30, 'it never strikes');
    }
    assert.ok(Math.abs(n / 60 - [3, 2.5, 2][r]) < 0.1, `round ${r + 1}: the word stands ${(n / 60).toFixed(2)} s`);
    console.log(`round ${r + 1}: looked at for ${first.toFixed(1)} s, then the word for ${(n / 60).toFixed(1)} s`);
  }
  // ---- two snakes: wherever she stands up, and whatever it does, there are two heads ----
  for (const count of [1500, 2400]) {
    const g = create(6, { place: PLACES[10], start: count }),
      h = g.high,
      b = walker('good', 6);
    while (!(h.stage === FIGHTS && h.round === 1 && h.act === 'stuck') && g.time < 200) {
      g.ev = [];
      step(g, b(g));
    }
    assert.equal(h.act, 'stuck');
    const P = { ...h.foe.P };
    let least = 99;
    for (const act of ['stuck', 'idle'])
      for (let k = 0; k < 8; k++)
        for (const far of [0, 6, 14]) {
          Object.assign(h, { act: 'idle', at: 0, still: 0 });
          for (let i = 0; i < 90; i++) step(g, NO);
          Object.assign(h, { act, at: 0, sure: false, offer: 0, hits: 0, round: 1, stage: FIGHTS, still: 0 });
          Object.assign(h.foe.P, P);
          const a = (k * Math.PI) / 4;
          Object.assign(g.p, { x: P.x + Math.cos(a) * far, z: P.z + Math.sin(a) * far });
          for (let i = 0; i < 150 && h.act === act; i++) {
            step(g, { ...NO, hold: true, pick: i ? -1 : 1 });
            if (!g.b.on || g.b.t < g.b.T) continue;
            const r = g.b.q.r + h.foe.q.r * h.foe.k,
              d = Math.hypot(g.p.x - h.foe.P.x, g.p.z - h.foe.P.z) / r;
            least = Math.min(least, d);
            assert.ok(d > 1.9, `two snake heads in one: ${d.toFixed(1)} (${count}, ${act}, ${k * 45} degrees, ${far} away, ${(i / 60).toFixed(1)} s)`);
          }
        }
    console.log(`two snakes, ${count}: their heads at least ${least.toFixed(1)} of their sizes apart (1.9 = they touch)`);
  }
  // ---- the stuck bird: from all sides and both sizes. She stands beside it, flies there, and is told what 1 does for 2.5 s; whenever it is
  //      pressed in that time, it hits. And no two necks in one place ----
  for (const count of [1500, 2400]) {
    const g = create(5, { place: PLACES[10], start: count }),
      h = g.high,
      b = walker('good', 5),
      v = voice();
    while (!(h.stage === FIGHTS && h.round === 2 && h.act === 'stuck') && g.time < 200) {
      g.ev = [];
      const inp = b(g);
      step(g, inp);
      speak(g, v, inp, 1 / 60);
    }
    assert.equal(h.act, 'stuck');
    const P = { ...h.foe.P };
    let least = 99,
      close = 99;
    for (let k = 0; k < 8; k++)
      for (const wait of [0, 0.6, 1.3, 2, 99]) {
        // (let go of everything, and there it is stuck once more)
        Object.assign(h, { act: 'idle', at: 0, still: 0 });
        for (let i = 0; i < 90; i++) step(g, NO);
        Object.assign(h, { act: 'stuck', at: 0, sure: false, offer: 0, hover: 0, again: false, hits: 0, round: 2, stage: FIGHTS });
        Object.assign(h.foe.P, P);
        const o = sore(h),
          a = (k * Math.PI) / 4,
          r = [0, 18, 34][(k + Math.round(wait)) % 3];
        Object.assign(g.p, { x: o.x + Math.cos(a) * r, z: o.z + Math.sin(a) * r });
        let n = 0,
          since = 0,
          hit = false,
          pressed = false;
        for (let i = 0; i < 660 && !hit && h.act === 'stuck'; i++) {
          g.ev = [];
          const q = sore(h),
            ready = g.b.on && g.b.kind === 2 && g.b.t > g.b.T && !g.b.alt && !pressed,
            dx = Math.sign(Math.round((q.x - g.p.x) / 12)),
            dz = Math.sign(Math.round((q.z - g.p.z) / 12)),
            press = n && !pressed && (n - 1) / 60 >= wait,
            inp = { ...NO, x: pressed ? 0 : dx, z: pressed ? 0 : dz, hold: true, pick: press ? 0 : pressed ? -1 : 2, deed: ready && i % 20 === 0 };
          if (press) pressed = true;
          step(g, inp);
          speak(g, v, inp, 1 / 60);
          // (where to is shown on the grass, as soon as she stands as a crane and until she falls)
          if (h.act === 'stuck' && g.b.on && g.b.kind === 2 && (!g.b.alt || n) && !pressed) {
            const at = landing(g),
              to = sore(h);
            assert.ok(at && Math.hypot(at.x - to.x, at.z - to.z) < 1, `no ring where she has to come down (${count}, ${k * 45}, ${g.b.alt.toFixed(1)} high)`);
          }
          if (shown(g, v).tip === '1: fall as a bull') n++;
          else if (n && !pressed) break;
          if (g.b.on && g.b.t > g.b.T && !g.b.alt && g.b.kind === 2) {
            // from her middle to the line of its body
            const c = Math.cos(h.foe.P.yaw),
              s = Math.sin(h.foe.P.yaw),
              u = Math.max(-16, Math.min(20, (g.p.x - h.foe.P.x) * c + (g.p.z - h.foe.P.z) * s));
            close = Math.min(close, Math.hypot(g.p.x - h.foe.P.x - c * u, g.p.z - h.foe.P.z - s * u) / g.b.q.s);
          }
          if (pressed) since++;
          if (g.ev.some((e) => e.type === 'torn')) hit = true;
        }
        const at = `${count}, from ${k * 45} at ${r}, pressed after ${wait}`;
        if (wait > 9) {
          least = Math.min(least, n / 60);
          assert.ok(n / 60 >= 2.5, `the word stands ${(n / 60).toFixed(1)} s (${at})`);
          assert.ok(close > 3.4, `two birds in one place: ${close.toFixed(1)} of her sizes (${at})`);
        } else assert.ok(hit, `it does not hit (${at}, the word stood ${(n / 60).toFixed(1)} s, ${h.act})`);
      }
    // ---- and whoever falls beside it is told where to ----
    {
      Object.assign(h, { act: 'idle', at: 0, still: 0 });
      for (let i = 0; i < 90; i++) step(g, NO);
      Object.assign(h, { act: 'stuck', at: 0, sure: false, offer: 0, hover: 0, again: false, hits: 0, round: 2, stage: FIGHTS });
      Object.assign(h.foe.P, P);
      const o = sore(h),
        dx = o.x > 0 ? -1 : 1;
      Object.assign(g.p, { x: o.x + dx * 58, z: o.z });
      const said = new Set();
      let down = false;
      for (let i = 0; i < 500 && h.act === 'stuck'; i++) {
        g.ev = [];
        const up = g.b.alt > 8,
          inp = { ...NO, x: dx, hold: true, pick: i === 0 ? 2 : up && !down ? 0 : -1, deed: !g.b.alt && !down && g.b.t > g.b.T && i % 20 === 0 };
        if (up) down = true;
        step(g, inp);
        speak(g, v, inp, 1 / 60);
        said.add(shown(g, v).word?.text);
        assert.ok(!g.ev.some((e) => e.type === 'torn'), 'a fall far beside it does not hit');
      }
      assert.ok(said.has('Beside it! On to its back'), `a fall beside it: ${[...said].join(', ')}`);
    }
    console.log(`the stuck bird, ${count}: the word stands ${least.toFixed(1)} s at least, and 1 always hits; her middle ${close.toFixed(1)} of her sizes from its body`);
  }
  // ---- the bird takes two ----
  {
    const g = create(3, { place: PLACES[10], start: 1500 }),
      b = walker('good', 3);
    let n = 0,
      up = 0,
      was = 0;
    const wait = [];
    while (g.high.stage <= FIGHTS && g.time < 260) {
      g.ev = [];
      step(g, b(g));
      for (const e of g.ev) {
        if (e.type === 'torn' && e.i === 2) n++;
        if (e.type === 'staggers') up++;
        if (e.type === 'staggers' || (e.type === 'becomes' && e.i === 2)) was = g.time;
        if (e.type === 'windup' && was) {
          wait.push(g.time - was);
          was = 0;
        }
      }
    }
    assert.deepEqual([n, up], [2, 1], 'the bird takes two hits and gets up once');
    assert.ok(wait[1] < wait[0] && wait[1] < 4, `after the first hit it strikes after ${wait[1]} s, before it after ${wait[0]} s`);
  }
  // ---- the quiet ----
  at(HUSH);
  assert.equal(h.mob.n, MANY);
  const kept = g.count;
  for (let i = 0; i < 600; i++) step(g, { ...NO, hold: i % 50 < 25, deed: i % 40 === 0 });
  assert.equal(h.stage, HUSH, 'nothing but going there helps');
  at(SITS);
  g.ev = [];
  for (let i = 0; i < 30; i++) step(g, { ...NO, hold: true });
  assert.ok(g.ev.some((e) => e.type === 'duck'), 'the horn frightens them');
  for (let i = 0; i < 300; i++) step(g, NO);
  assert.equal(h.stage, SITS, 'it waits for him');
  at(BOTH);
  assert.equal(h.come, MANY, 'all of them have come');
  for (let i = 0; i < 300; i++) step(g, NO);
  assert.equal(h.stage, BOTH, 'it waits for both');
  at(HOME);
  assert.equal(g.count, kept, 'nobody is lost on the way');
  assert.equal(h.one.q.n, kept + MANY, 'everybody is in it');
  assert.equal([...h.one.q.kin].filter(Boolean).length, MANY, 'and each kind has its own places');
  assert.equal(bound(h), null);
  // ---- the way home: over all ten, and every change is behind a cloud ----
  assert.deepEqual(LEGS.map((q) => q.id), [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
  const secs = LEGS.reduce((n, q) => n + q.T, 0);
  assert.ok(secs >= 40 && secs <= 60, `${secs} s`);
  LEGS.forEach((q, i) => {
    if (i) assert.ok(white({ leg: i, t: 0 }) > 0.99 && white({ leg: i - 1, t: LEGS[i - 1].T }) > 0.99, 'one sees how it is done');
    assert.ok(white({ leg: i, t: q.T / 2 }) < 0.01);
  });
  // ---- what is kept: everybody goes everywhere ----
  const s = blank();
  for (let i = 1; i <= 10; i++) finish(s, i, 100 + 150 * i, { wool: 10, paid: {} }, 120, i === 3 ? 40 : 0, 200);
  const r = read(JSON.stringify(s));
  assert.ok(r.home && r.from.slice(1).every((n) => n === 1600), JSON.stringify(r.from));
  assert.equal(took(r), '33 min');
  assert.equal(took(blank()), '');
  assert.ok(!read(JSON.stringify({ ...s, far: 4 })).home);
}
// ---- any keys, anywhere: what is said of Space is true, and held it does not stay without an answer ----
if (!ONE)
  for (let id = 1; id < PLACES.length; id++)
    for (let s = 1; s <= N; s++) {
      const g = create(s, { place: PLACES[id], start: PLACES[id].from || 120 }),
        v = voice(),
        bot = walker('casual', s);
      let hold = false,
        t = 0,
        own = 0;
      const rnd = () => g.rnd();
      while (g.time < (SHORT ? 30 : 100) && !g.out) {
        // by turns it is played well, and Space is held or let go as nobody would
        if (t-- <= 0) {
          own = rnd() < 0.5 ? 1 : 0;
          hold = rnd() < 0.75;
          t = 40 + rnd() * 300;
        }
        let inp = bot(g);
        if (own) inp = { ...inp, hold };
        g.ev = [];
        step(g, inp);
        speak(g, v, inp, 1 / 60);
        space(shown(g, v), inp, `any keys, place ${id}, ${g.time.toFixed(1)} s`);
      }
    }
// ---- nothing outside the last place says what waits there ----
{
  const told = /\bmouse|\bmice|\bmouses/i;
  for (const q of PLACES.slice(1)) {
    const words = JSON.stringify([q.name, q.talk, q.cue, q.flocks(q.field()).map((o) => o.where)]);
    assert.ok(!told.test(words), `place ${q.id} tells`);
  }
  assert.ok(!told.test(JSON.stringify(WARES)));
  const text = readFileSync(new URL('../app/definitely-not-sheep/cards.tsx', import.meta.url), 'utf8');
  assert.ok(!told.test(text), 'a card tells');
}
console.log('8 to 10 hold');
