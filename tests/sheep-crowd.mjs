// Definitely Not Sheep: once they have all been home, everybody comes along, in every place. node tests/sheep-crowd.mjs [--place=1] [--n=1]
import assert from 'node:assert/strict';
import { FRIEND, CRANE, BULL } from '../.checks/sheep-beast.js';
import { create, step } from '../.checks/sheep-game.js';
import { PLACES } from '../.checks/sheep-places.js';
import { beasts, blank, everybody, read } from '../.checks/sheep-save.js';
import { shown, speak, voice } from '../.checks/sheep-words.js';
import { onIce } from '../.checks/sheep-lake.js';

const arg = (k, d) => Number(process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d),
  N = arg('n', 1),
  ONE = arg('place', 0),
  S = 1900,
  NO = { x: 0, z: 0, hold: false, deed: false, pick: -1, more: false };
/** a game, and one tick of it with everything looked at that must always be so */
function game(id, seed = 1, start = S) {
  const M = everybody({ home: true }, id),
    g = create(seed, { place: PLACES[id], start, kinds: 3, crowd: M }),
    v = voice(),
    all = g.a.n,
    o = { g, v, w: null, seen: {}, worst: 0, total: 0, n: 0 };
  o.go = (inp = {}, times = 1) => {
    for (let k = 0; k < times; k++) {
      g.ev = [];
      const q = { ...NO, ...inp, deed: !!inp.deed && !k, pick: k ? -1 : (inp.pick ?? -1) },
        was = g.time,
        at = `place ${id}, seed ${seed}, ${g.time.toFixed(1)} s`,
        t = performance.now();
      step(g, q);
      const ms = performance.now() - t;
      o.worst = Math.max(o.worst, ms);
      o.total += ms;
      o.n++;
      speak(g, v, q, 1 / 60);
      o.w = shown(g, v);
      for (const e of g.ev) o.seen[e.type] = (o.seen[e.type] ?? 0) + 1;
      assert.ok(g.time >= was);
      assert.equal(g.a.n, all, `${at}: sheep appear or vanish`);
      let mine = 0;
      for (let i = 0; i < g.a.n; i++) mine += g.a.mine[i];
      // the counter shows both as long as it stands, and the flock alone as soon as it does not
      assert.equal(g.count, mine, `${at}: her own number`);
      assert.equal(o.w.n, mine + (g.b.on && g.b.all ? M : 0), `${at}: the counter`);
      if (g.b.on && g.b.all) {
        assert.equal(g.b.q.kind, FRIEND);
        assert.ok(g.b.kind === BULL || g.b.kind === CRANE);
        if (g.b.kind === CRANE && !g.b.deed) assert.fail(`${at}: a crane that does nothing`);
      }
      for (const t of [o.w.tip, o.w.word?.text]) {
        if (!t) continue;
        if (q.hold) assert.ok(!/hold space/i.test(t), `${at}: "${t}", and it is held`);
        else assert.ok(!/let go of space/i.test(t), `${at}: "${t}", and it is not held`);
        assert.ok(!/undefined|NaN|mice|mouse/.test(t), t);
      }
      if (g.tick % 20 === 0) {
        const m = g.crowd.mob;
        for (let i = 0; i < m.n; i += 7) assert.ok(Number.isFinite(m.x[i] + m.y[i] + m.z[i] + m.size[i]) && m.y[i] > -1, `${at}: one of them is nowhere`);
        for (let i = 0; i < g.a.n; i++) assert.ok(Number.isFinite(g.a.x[i] + g.a.y[i] + g.a.z[i]), `${at}: a sheep is nowhere`);
      }
    }
    return o;
  };
  return o;
}
/** they are called, and it stands */
function call(o) {
  o.go({ hold: true, pick: FRIEND });
  let t = 0;
  while (!(o.g.b.on && o.g.b.all && o.g.b.t > o.g.b.T) && t++ < 400) o.go({ hold: true });
  assert.ok(o.g.b.all && o.g.b.on, 'it does not stand');
  return t / 60;
}
// nobody knows them before they have been home
assert.equal(everybody(blank()), 0);
assert.equal(everybody(read(JSON.stringify({ far: 10, home: true }))), 3000);
assert.equal(beasts(read(JSON.stringify({ far: 10, home: true }))), 3);
assert.equal(create(1, { place: PLACES[10], start: 1500, crowd: 3000 }).crowd, null, 'not in the last fight');
{
  const g = create(1, { place: PLACES[1], start: 200 });
  step(g, { ...NO, hold: true, pick: FRIEND });
  assert.ok(!g.all && !g.b.all, 'key 4 does something before the ending');
}
for (let id = 1; id < 10; id++) {
  if (ONE && ONE !== id) continue;
  const o = game(id),
    { g } = o,
    ready = (() => {
      let n = 0;
      while (!g.crowd.q && n++ < 900) o.go();
      return n / 60;
    })();
  assert.ok(ready < 3, `the seats take ${ready} s`);
  o.go({}, 30);
  const calm = o.worst;
  o.worst = 0;
  const t = call(o),
    m = g.crowd.mob;
  // everybody sits where there is a seat
  let off = 0;
  for (let i = 0; i < m.n; i++) {
    const k = g.crowd.seat[i];
    if (k >= 0 && Math.hypot(m.x[i] - g.b.now[k * 7], m.y[i] - g.b.now[k * 7 + 1], m.z[i] - g.b.now[k * 7 + 2]) > 0.01) off++;
  }
  assert.equal(off, 0, 'some do not sit');
  assert.equal(o.seen.called, 1);
  // let go: they are all gone after a while, and she has whom she had
  const n = g.count;
  o.go({}, 240);
  assert.equal(g.crowd.st, 0, 'they stand about');
  assert.ok(g.count >= n);
  // and any keys at all
  let hold = false,
    inp = { ...NO },
    left = 0;
  for (let s = 1; s <= N; s++) {
    const q = game(id, s),
      rnd = q.g.rnd;
    while (q.g.time < 60 && !q.g.out) {
      if (left-- <= 0) {
        hold = rnd() < 0.8;
        const a = Math.floor(rnd() * 9);
        inp = { ...NO, x: a < 8 ? Math.round(Math.cos(a * 0.785)) : 0, z: a < 8 ? Math.round(Math.sin(a * 0.785)) : 0, hold, more: rnd() < 0.5, pick: rnd() < 0.6 ? FRIEND : Math.floor(rnd() * 3) };
        inp.deed = inp.more || rnd() < 0.3;
        left = 10 + rnd() * 110;
      }
      q.go(inp);
      inp = { ...inp, deed: false, pick: -1 };
    }
    for (const k in q.seen) o.seen[k] = (o.seen[k] ?? 0) + q.seen[k];
  }
  console.log(`place ${id}: seats after ${ready.toFixed(1)} s, stands after ${t.toFixed(1)} s, a tick at most ${calm.toFixed(0)} / ${o.worst.toFixed(0)} ms, ${(o.total / o.n).toFixed(1)} on average; flew ${o.seen.flap ?? 0}, landed ${o.seen.touch ?? 0}, charged ${o.seen.charge ?? 0}, broke ${o.seen.break ?? 0}`);
}
// ---- and whatever asks for more than she has of her own gives way to all of them, and nobody says it was too few ----
/** they stand there, and so does the beast */
function stand(id, x, z, k) {
  const g = create(1 + k, { place: PLACES[id], start: 120, kinds: 3, crowd: everybody({ home: true }, id) }),
    { a, p } = g;
  while (!g.crowd.q) step(g, NO);
  Object.assign(p, { x, z });
  Object.assign(g.dora, { x, z });
  g.ax = x;
  g.az = z;
  for (let i = 0, m = 0; i < a.n; i++)
    if (a.mine[i]) {
      const d = 0.8 * Math.sqrt(++m);
      a.x[i] = x + Math.cos(m * 2.4) * d;
      a.z[i] = z + Math.sin(m * 2.4) * d;
    }
  for (let i = 0; i < 230; i++) {
    g.ev = [];
    step(g, { ...NO, hold: true, pick: i ? -1 : FRIEND });
  }
  return g;
}
const WEAK = /^Too |wobble|^Run at them/;
for (let id = 1; id < 10; id++) {
  if (ONE && ONE !== id) continue;
  const f0 = PLACES[id].field(),
    L = [...f0.doors.map((o, i) => ({ ...o, i })), { ...f0.gate, yaw: Math.atan2(f0.gate.uz, f0.gate.ux), w: 6, i: -1 }].filter((o) => (o.how === 'ram' || o.how === 'push') && (o.need > 120 || o.hp > 120));
  let broke = 0;
  const left = [];
  for (const o of L) {
    let did = false,
      tried = 0;
    for (const [k, far] of [26, 20, 32, 16].entries())
      for (const out of [-1, 1]) {
        if (did || (o.i < 0 && out > 0)) continue;
        const x = o.x + Math.cos(o.yaw) * far * out,
          z = o.z + Math.sin(o.yaw) * far * out;
        if (Math.abs(x) > f0.hx - 6 || Math.abs(z) > f0.hz - 6) continue;
        const g = stand(id, x, z, k);
        if (!g.b.on || !g.b.all || Math.hypot(g.p.x - x, g.p.z - z) > 6) continue;
        tried++;
        const v = voice(),
          w = Math.round(Math.atan2(o.z - z, o.x - x) / (Math.PI / 4)) * (Math.PI / 4),
          go = { ...NO, x: Math.sign(Math.round(Math.cos(w) * 2)), z: Math.sign(Math.round(Math.sin(w) * 2)), hold: true };
        for (let i = 0; i < 130; i++) {
          g.ev = [];
          const q = { ...go, deed: i === 6 };
          step(g, q);
          speak(g, v, q, 1 / 60);
          const t = shown(g, v);
          for (const s of [t.word?.text, t.tip]) assert.ok(!s || !WEAK.test(s), `place ${id}, door ${o.i}: "${s}" with ${t.n}`);
          if (o.i < 0 ? g.f.gate.open : g.f.doors[o.i].open) did = true;
        }
      }
    if (did) broke++;
    else left.push(`${o.i} (${o.how}, ${o.need}${o.bolt ? ', bolted' : ''}, tried ${tried})`);
  }
  // wolves who stand up to her own run from all of them
  let packs = 0,
    ran = 0;
  const p0 = create(1, { place: PLACES[id], start: 120 }).packs;
  for (const [j, q] of p0.entries()) {
    if (!(q.need > 120) || q.nap) continue;
    for (const [dx, dz] of [[-16, 0], [16, 0], [0, 16], [0, -16]]) {
      const g = stand(id, q.home.x + dx, q.home.z + dz, 0);
      if (!g.b.on || Math.hypot(g.p.x - q.home.x - dx, g.p.z - q.home.z - dz) > 6) continue;
      packs++;
      const v = voice();
      let fled = false;
      for (let i = 0; i < 150; i++) {
        g.ev = [];
        const inp = { ...NO, hold: true, deed: i % 60 === 5 };
        step(g, inp);
        speak(g, v, inp, 1 / 60);
        const t = shown(g, v);
        for (const s of [t.word?.text, t.tip]) assert.ok(!s || !WEAK.test(s), `place ${id}, pack ${j}: "${s}" with ${t.n}`);
        if (g.packs[j].w.every((w) => w.st === 'flee' || w.st === 'gone' || w.st === 'out') || g.ev.some((e) => e.type === 'flee' || e.type === 'yelp')) fled = true;
      }
      if (fled) ran++;
      else left.push(`pack ${j} (${q.need})`);
      break;
    }
  }
  assert.deepEqual(left.filter((q) => !q.includes('bolted')), [], `place ${id}: this does not give way to everybody`);
  console.log(`place ${id}: of ${L.length} doors too much for 120, ${broke} break; of ${packs} packs ${ran} run${left.length ? `; not: ${left.join(', ')}` : ''}`);
}
if (!ONE || ONE === 1) {
  // ---- it flies as long as one likes, and not a moment longer ----
  const o = game(2);
  o.go({}, 90);
  call(o);
  o.go({ hold: true, deed: true, more: true, x: 1 });
  let up = 0;
  for (let i = 0; i < 300; i++) {
    o.go({ hold: true, more: true, x: i % 120 < 60 ? 1 : -1 });
    if (o.g.b.alt > 3) up++;
  }
  assert.ok(up > 200, `it flies for ${up / 60} s of 5`);
  for (let i = 0; i < 150 && o.g.b.alt > 0; i++) o.go({ hold: true, x: 1 });
  assert.ok(o.g.b.on && o.g.b.all && o.g.b.alt === 0 && o.g.b.kind === BULL, 'let go of X it does not come down as what it was');
  // and a tap is a charge
  o.seen = {};
  o.go({ hold: true, x: 1 }, 30);
  o.go({ hold: true, x: 1, deed: true, more: true }, 6);
  o.go({ hold: true, x: 1 }, 90);
  assert.ok(o.seen.charge === 1 && !o.seen.flap, 'a tap on X is a charge');
}
if (!ONE || ONE === 7) {
  // ---- on the ice it is as heavy as any beast ----
  const o = game(7),
    { g } = o;
  o.go({}, 90);
  let at = null;
  for (let z = -g.f.hz; z < g.f.hz && !at; z += 6) for (let x = -g.f.hx; x < g.f.hx && !at; x += 6) if (onIce(g, x, z) && onIce(g, x + 14, z) && onIce(g, x - 14, z) && onIce(g, x, z + 14)) at = { x, z };
  assert.ok(at);
  Object.assign(g.p, at);
  o.go({ hold: true, pick: FRIEND });
  for (let i = 0; i < 400 && !o.seen.plop; i++) o.go({ hold: true });
  assert.ok(o.seen.plop, 'the ice holds it');
}
console.log('everybody comes along');
