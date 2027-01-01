// Definitely Not Sheep: what only shows in the picture. What is bought sits where it belongs, roofs fall into the sea, the card has the
// beast whole beside it, and nobody stands before the glass when the mouse speaks.
// BASE_URL=http://localhost:3115 [SHOTS=folder] node tests/e2e/sheep-look.mjs
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const URL = `${process.env.BASE_URL ?? 'http://localhost:3115'}/definitely-not-sheep`,
  b = await chromium.launch({ channel: 'chromium', headless: true, args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu'] }),
  p = await b.newPage({ viewport: { width: 1280, height: 800 } }),
  bad = [],
  G = (f, a) => p.evaluate(f, a),
  ok = (t) => console.log('ok', t),
  shot = async (n) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/${n}.jpg`, type: 'jpeg', quality: 88 }),
  open = async (q) => {
    await p.goto(URL + q);
    await p.waitForSelector('main[data-ready="true"]', { timeout: 90000 });
    await G(() => {
      const S = __sheep,
        g = S.g;
      S.manual = true;
      Object.assign(g.gear, { collar: true, rattle: true, bells: true });
      /** the whole flock stands here */
      window.put = (x, z) => {
        Object.assign(g.p, { x, z });
        Object.assign(g.dora, { x, z });
        g.ax = x;
        g.az = z;
        g.safe = { x, z };
        for (let i = 0, m = 0; i < g.a.n; i++)
          if (g.a.mine[i]) {
            const d = 0.8 * Math.sqrt(++m);
            g.a.x[i] = x + Math.cos(m * 2.4) * d;
            g.a.z[i] = z + Math.sin(m * 2.4) * d;
          }
      };
      /** played and drawn, a tick at a time */
      window.run = (n, o = {}) => {
        for (let i = 0; i < n; i++) {
          S.step({ x: 0, z: 0, hold: true, ...o, deed: !!o.deed && !i, pick: i ? -1 : (o.pick ?? -1) });
          S.draw(1 / 60);
        }
      };
      /** how far a thing that is worn is from the nearest sheep, in sizes of the beast */
      window.worn = (what) => {
        const L = S.scene.dress.L.filter((q) => q.buy === what && q.m.visible),
          q = g.b.q,
          r = g.b.kind === 1 ? q.r : q.s;
        return L.map((o) => {
          const c = o.m.children[0],
            at = c.getWorldPosition(c.position.clone());
          let d = 1e9;
          // (the rattle: from the very last ones of the tail, not from just anybody)
          const last = what === 'rattle' ? [...Array(g.b.n).keys()].map((k) => q.p[k * 3]).sort((a, b) => a - b)[Math.min(12, g.b.n - 1)] : 1e9;
          for (let i = 0; i < g.a.n; i++) if (g.a.mine[i] && g.a.seat[i] >= 0 && q.p[g.a.seat[i] * 3] <= last) d = Math.min(d, Math.hypot(g.a.x[i] - at.x, g.a.y[i] - at.y, g.a.z[i] - at.z));
          return d / r;
        });
      };
    });
  };
p.on('pageerror', (e) => bad.push(e.message));
p.on('console', (m) => m.type() === 'error' && bad.push(m.text()));

// ---- the rattle is the end of the tail, the collar is round the neck: standing, running, striking, flying, small and large ----
for (const n of [300, 2000]) {
  await open(`?place=5&play&n=${n}`);
  const L = await G(() => {
    const L = [],
      see = (t, what) => {
        const d = worn(what);
        L.push([t, what, d.length, Math.max(...d)]);
      };
    run(130, { pick: 1 });
    see('stands', 'rattle');
    for (const [x, z] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      run(25, { x, z });
      see(`runs ${x},${z}`, 'rattle');
    }
    run(8, { deed: true });
    see('strikes', 'rattle');
    run(150, { pick: 2 });
    see('stands', 'collar');
    run(30, { x: 1 });
    see('runs', 'collar');
    run(40, { x: 1, deed: true });
    L.push(['flies', 'alt', 1, __sheep.g.b.alt > 3 ? 0 : 9]);
    see('flies', 'collar');
    run(20, { z: 1 });
    see('turns', 'collar');
    return L;
  });
  for (const [t, what, k, d] of L) assert.ok(k > 0 && d < 1.6, `${n}, ${what}, ${t}: ${k} pieces, ${d.toFixed(2)} from the nearest sheep`);
  ok(`${n}: rattle and collar at most ${Math.max(...L.map((q) => q[3])).toFixed(2)} from the wool, in ${L.length} poses`);
}
// ---- what flies off a roof over the sea falls into it ----
await open('?place=5&play&n=900');
{
  const r = await G(() => {
    const S = __sheep,
      g = S.g,
      o = [];
    for (const i of g.f.doors.keys()) if (g.f.doors[i].how === 'roof') g.f.doors[i].open = true;
    const d = g.f.doors.find((q) => q.how === 'roof');
    put(d.x - 26, d.z + 10);
    run(60);
    run(240);
    for (const l of S.scene.place.doors)
      for (const q of l.roof) {
        const v = q.m.getWorldPosition(q.m.position.clone());
        o.push([v.x, v.y, v.z, q.m.visible, Math.min(...g.f.isles.map((e) => Math.hypot(v.x - e.x, v.z - e.z) - e.r))]);
      }
    return o;
  });
  const hang = r.filter(([, y, , on, sea]) => on && sea > 0 && y > -34),
    wet = r.filter(([, , , on]) => !on).length;
  assert.deepEqual(hang, [], 'a piece of a roof hangs over the sea');
  assert.ok(wet > 0 && wet < r.length, `${wet} of ${r.length} fell into the sea`);
  await shot('roofs');
  ok(`${r.length} pieces of roofs: ${wet} in the sea, the others on the grass, none in the air`);
}
// ---- the card: whoever leaves as a snake stands there as a bull, all of it in what the card leaves free ----
await p.addInitScript(() => localStorage.setItem('definitely-not-sheep-1', JSON.stringify({ far: 9, from: [0, 120, 215, 400, 570, 720, 850, 1000, 1150, 1300, 1500], wool: 40, got: ['top', 'collar', 'rattle'], hat: 2 })));
for (const [id, n] of [[1, 250], [4, 937], [5, 1131], [9, 2431]]) {
  await open(`?place=${id}&play&n=${n}`);
  await G(async () => {
    const S = __sheep,
      g = S.g,
      e = g.f.gate;
    put(e.x - 14 * e.ux, e.z - 14 * e.uz);
    S.step({ hold: true, pick: 1 }, 100);
    g.out = 0.01;
    g.done = e.open = true;
    for (let k = 0; S.screen !== 'done' && k < 120; k++) {
      S.step({}, 30);
      S.draw(1 / 60);
      await new Promise((f) => requestAnimationFrame(f));
    }
    S.manual = false;
  });
  await p.waitForSelector('main[data-screen="done"]', { timeout: 20000 });
  await p.waitForTimeout(4500);
  const r = await G(() => {
    const { g, scene } = __sheep,
      w = document.querySelector('.dns-end').getBoundingClientRect().left / innerWidth;
    let out = 0,
      all = 0;
    for (let i = 0; i < g.a.n; i++)
      if (g.a.mine[i]) {
        const [x, y] = scene.spot(g.a.x[i], g.a.y[i], g.a.z[i]);
        all++;
        if (x < -0.005 || x > w || y < 0 || y > 1) out++;
      }
    return { kind: g.b.kind, on: g.b.on, out, all, w };
  });
  await shot(`card-${id}`);
  assert.ok(r.on && r.kind === (id === 5 ? 2 : 0), `place ${id}: beside the card stands ${JSON.stringify(r)}`);
  assert.ok(r.out < r.all * 0.02, `place ${id}: ${r.out} of ${r.all} are behind the card or out of the picture`);
  ok(`place ${id}: beside the card stands the ${['bull', , 'crane'][r.kind]}, ${r.all - r.out} of ${r.all} in the picture`);
}
// ---- "Woof?": the mouse alone, and then both, whole ----
await open('?place=10&n=1800&play&bot=good');
{
  const L = await G(() => {
    const S = __sheep,
      h = S.g.high,
      L = [];
    let k = 0;
    while (!(h.stage === 4 && h.woof > 0) && k++ < 30000) S.auto('', 1);
    for (let i = 0; i < 300; i++) {
      S.auto('', 1);
      S.draw(1 / 60);
      const d = h.d,
        c = S.scene.cam,
        P = [0.2, 4.2].map((y) => S.scene.spot(d.x, y, d.z)),
        // (before the glass at all?)
        v = c.getWorldDirection(c.position.clone()),
        front = (d.x - c.position.x) * v.x + (d.y + 2 - c.position.y) * v.y + (d.z - c.position.z) * v.z;
      L.push([h.woof, front, P[0][0], Math.min(P[0][1], P[1][1]), Math.max(P[0][1], P[1][1])]);
    }
    return L;
  });
  for (const [t, front, x, y0, y1] of L) assert.ok(front < 0.2 || x < -0.15 || x > 1.15 || (x > 0.06 && x < 0.94 && y0 > -0.02 && y1 < 1.02), `${t.toFixed(2)} s after it: she is cut by the edge (${[front, x, y0, y1].map((q) => q.toFixed(2))})`);
  ok(`"Woof?": in ${L.length} pictures she is whole, or not in them`);
}
// ---- and the last card: everybody in one, and its face is not behind it ----
{
  await G(() => {
    const S = __sheep;
    for (let k = 0; S.screen !== 'done' && k < 9000; k++) {
      S.auto('', 6);
      if (k % 10 === 0) S.draw(1 / 10);
    }
    S.manual = false;
  });
  await p.waitForSelector('main[data-screen="done"]', { timeout: 20000 });
  await p.waitForTimeout(4500);
  const [x, y, w] = await G(() => {
    const { g, scene } = __sheep,
      o = g.high.one,
      L = [...o.q.p.keys()].filter((i) => i % 3 === 0),
      // (its foremost one, where it stands now)
      c = Math.cos(o.P.yaw),
      s = Math.sin(o.P.yaw),
      far = Math.max(...L.map((i) => o.q.p[i]));
    return [...scene.spot(o.P.x + c * far, o.q.tall * 0.7, o.P.z + s * far), document.querySelector('.dns-end').getBoundingClientRect().left / innerWidth];
  });
  await shot('card-10');
  assert.ok(x > 0 && x < w && y > 0 && y < 1, `place 10: its nose is at ${x.toFixed(2)}, ${y.toFixed(2)}, and the card begins at ${w.toFixed(2)}`);
  ok('place 10: beside the card stands everybody, and its face is free');
}
// ---- after the ending: how everybody flies is said until it has been done ----
await p.addInitScript(() => localStorage.setItem('definitely-not-sheep-1', JSON.stringify({ far: 10, home: true, from: [0, ...Array(10).fill(2400)], wool: 40, got: [], hat: 0 })));
await open('?place=1&play');
{
  const r = await G(() => {
    const S = __sheep,
      L = [],
      ALL = 4,
      say = () => S.claims.tip;
    run(260, { pick: ALL });
    L.push(say());
    run(900);
    L.push(say());
    run(60, { x: 1 });
    L.push(say());
    run(80, { more: true, x: 1, deed: true });
    return [...L, S.g.b.alt > 1, say()];
  });
  assert.deepEqual(r, [...Array(3).fill('Run, and hold X: fly'), true, ''], 'everybody: how it flies');
  await G(() => __sheep.hud());
  await p.waitForTimeout(200);
  await shot('everybody');
  await G(() => (__sheep.manual = false));
  await p.keyboard.press('Escape');
  await p.waitForSelector('main[data-screen="pause"]', { timeout: 9000 });
  await p.waitForTimeout(500);
  await shot('pause');
  await p.getByRole('button', { name: 'Any other place' }).click();
  await p.waitForSelector('main[data-screen="title"]', { timeout: 9000 });
  ok('everybody: how to fly, and from the pause to any other place');
}
assert.deepEqual(bad, []);
await b.close();
console.log('it looks right');
