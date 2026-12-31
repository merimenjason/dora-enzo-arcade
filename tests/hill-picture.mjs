// A Nice Quiet Hill, PART=picture of tests/e2e/hill.mjs: all ten days in three sizes with a hand that does everything. No box lies
// over another, the picture lies still while the clock runs, and nobody rings an evening in by accident.
import { readFileSync } from 'node:fs';
const days = readFileSync('lib/hill-days.ts', 'utf8'),
  LEN = [...days.matchAll(/ len: (\d+)/g)].map((m) => +m[1]),
  FOLK = [...days.matchAll(/ len: \d+[^\n]*? folk: (\d+)/g)].map((m) => +m[1]);
export async function picture({ p, H, ok, until, tap, open, errs }) {
  for (const [w, h] of [[1280, 800], [1440, 900], [1920, 1080]]) {
    await p.setViewportSize({ width: w, height: h });
    for (let d = 1; d <= 10; d++) {
      if (process.env.DAYS && !process.env.DAYS.split(',').includes(String(d))) continue;
      await open(`day=${d}&seed=7`);
      await p.click('[data-first]');
      await H((h) => {
        Object.assign(h, { over: new Map(), looks: 0, moved: [], ran: 0, waited: 0 });
        let was = h.g.dayT, since = 0, t0 = performance.now();
        const look = (t) => {
          requestAnimationFrame(look);
          const B = h.G.boxes, g = h.g, K = h.S.K;
          h.looks++;
          for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
            const [a, b] = [B[i], B[j]];
            if (Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]) > 1) h.over.set([a, b].map((q) => q.map(Math.round)).join(' / '), h.G.words.join(' | '));
          }
          // as long as the day goes on the picture lies where one plays
          const quiet = g.awake && g.state === 'day' && !g.nose.phase && !h.S.her.on;
          if (quiet && g.dayT > was) {
            h.ran++;
            if (since < 1000 && (K.rest > 0 || K.fly > 0.05 || K.hi > 0.05)) h.moved.push([+g.dayT.toFixed(2), K.rest, K.fly, K.hi]);
          }
          since = quiet && g.dayT === was ? since + t - t0 : 0;
          if (since > h.waited) Object.assign(h, { waited: since, where: [g.dayT, K.rest, K.fly, K.hi, K.pal, K.held, g.heads, h.screen, t - t0].map((v) => (typeof v === 'number' ? +v.toFixed(2) : v)) });
          t0 = t;
          was = g.dayT;
        };
        requestAnimationFrame(look);
      });
      // a hand that does everything: points, takes cards, builds, rings, and tickles the nose
      const play = async (ms, sneeze = true) => {
        const end = Date.now() + ms;
        for (let k = 0; Date.now() < end; k++) {
          const q = await H((h, [k, sneeze]) => {
            const g = h.g, i = 1 + (k * 7) % 18, c = [...document.querySelectorAll('[data-card]')];
            if (k % 9 === 4 && c.length) { h.H.armed = false; h.H.take(g, +c[k % c.length].dataset.card); }
            if (sneeze && k % 23 > 13 && g.awake) g.nose.v = 99;
            const n = h.S.nosePx(), a = g.houses[i] ? h.S.topPx(i, -0.5) : h.S.plotPx(i);
            return sneeze && k % 23 > 14 && k % 23 < 19 && g.awake ? [n[0], n[1], 1] : [a[0], a[1], k % 5 === 2 && g.nose.phase !== 'hang' ? 1 : 0];
          }, [k, sneeze]);
          await p.mouse.move(q[0], q[1], { steps: 2 });
          if (q[2]) await p.mouse.click(q[0], q[1]);
          await p.waitForTimeout(150);
        }
      };
      await play(w === 1280 ? 14000 : 8000);
      // and what comes late in a day: tomorrow's card, a stone, the strip that rings the evening in, the evening that waits
      const late = [];
      if (d > 1 && d < 10) {
        const calm = () => H((h) => void Object.assign(h.g, { itch: null, stone: null, thump: 0, drops: [], surge: 9 }));
        await until((h) => !h.g.nose.phase && !h.S.her.on);
        await calm();
        await H((h, t) => void Object.assign(h.g, { dayT: t, folk: h.g.folk0 }), LEN[d] * 0.62 + 0.1);
        await p.mouse.move(w * 0.6, h * 0.9);
        if (d < 9) late.push(['.soon', !!(await p.waitForSelector('.soon', { timeout: 1500 }).catch(() => null))]);
        await play(2500, false);
        if (d === 7) {
          await calm();
          await H((h) => void (h.g.stone = { i: 13, t: 0, lim: 2.6, hit: false }));
          await play(2000, false);
        }
        await until((h) => !h.g.nose.phase && !h.S.her.on);
        await calm();
        await H((h) => void (h.g.folk = h.g.folk0 + 3000));
        late.push(['.ringin', !!(await p.waitForSelector('.ringin', { timeout: 1500 }).catch(() => null))]);
        await play(2000, false);
        await until((h) => !h.g.nose.phase && !h.S.her.on);
        await calm();
        await H((h, n) => {
          const g = h.g;
          for (const o of g.houses) if (o) Object.assign(o, { shut: 0, down: 0 });
          Object.assign(g, { state: 'meet', stateT: 1, won: null, enzoT: 99, folk: g.folk0 + n - 2 });
          for (const b of Object.values(g.beds)) b.in = Math.max(0, b.n - 9);
        }, FOLK[d]);
        late.push(['.line.big', !!(await p.waitForSelector('.line.big', { timeout: 1500 }).catch(() => null))]);
        await play(1500, false);
        ok(late.every((q) => q[1]), `day ${d} at ${w}x${h}: all of it was there: ${JSON.stringify(late)}`);
      }
      const r = await H((h) => ({ looks: h.looks, over: [...h.over].slice(0, 3), moved: h.moved.slice(0, 3), ran: h.ran, waited: Math.round(h.waited), where: h.where }));
      ok(r.looks > 60 && !r.over.length, `day ${d} at ${w}x${h}: a box over another: ${JSON.stringify(r)}`);
      ok(!r.moved.length, `day ${d} at ${w}x${h}: the picture moves while the clock runs: ${JSON.stringify(r)}`);
      ok(r.waited < 1300, `day ${d} at ${w}x${h}: the clock waits a second at most: ${r.waited} ms ${JSON.stringify(r.where)}`);
      if (process.env.TELL) console.log(d, w, r.looks, r.ran, r.waited);
    }
  }
  await p.setViewportSize({ width: 1280, height: 800 });
  // the evening with folk still on their way: in the view of the day, and a press on the bell or a house before it ends nothing
  await open('day=7&seed=7');
  await p.click('[data-first]');
  await until((h) => h.g.dayT > 1 && !h.S.K.rest);
  const view = () => H((h) => { h.S.cam.updateMatrixWorld(); const v = h.S.cam.position; return [v.x, v.y - h.S.P.position.y * 0.8, v.z]; });
  const by = await view();
  await H((h) => {
    const g = h.g;
    Object.assign(g, { state: 'meet', stateT: 0, won: null, itch: null, stone: null, enzoT: 99, drops: [] });
    for (const o of g.houses) if (o) Object.assign(o, { shut: 0, down: 0 });
    g.folk = g.folk0 + 350 + 21;
    h.keep = setInterval(() => void (g.enzoT = 99), 100);
  });
  await p.waitForTimeout(1500);
  ok(await H(() => !!document.querySelector('.line.big')), 'the page says how many are missing');
  await tap(await H((h) => h.S.plotPx(0, 3).slice(0, 2)));
  await p.keyboard.press(' ');
  for (let k = 0; k < 6; k++) {
    const v = await view();
    ok(Math.hypot(v[0] - by[0], v[1] - by[1], v[2] - by[2]) < 1.2, `the evening is played in the view of the day: ${v} for ${by}`);
    await p.waitForTimeout(500);
  }
  ok(await H((h) => h.g.won === null), 'nobody ends it by accident');
  await H((h) => { clearInterval(h.keep); h.g.stateT = 16; });
  await until((h) => h.g.won !== null);
  ok(!errs.length, errs.join('\n'));
}
