// A Nice Quiet Hill in a real browser with a real mouse: the title, the first street, the bell, the reveal, a card dragged onto a
// plot, a sneeze with a house moved to another plot, the itch, the pause, an evening won and one lost, readable text, no errors.
// BASE_URL (default http://localhost:3000), OUT for pictures, GL=1 for the WebGL 2 picture,
// PART=road for days 4 to 10 instead of 1 to 3, PART=picture for all ten days in three sizes: no box over another, a picture that
// lies still while the clock runs, and an evening that nobody rings in by accident.
// PART=ties: the card in the hand, and the last two days by a hand that knows only the signs (SEEDS=7,11).
// PART=ride, which PART=ties ends with: the arrivals of the last day and its ending, with the eye never near anybody's skin.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { picture } from '../hill-picture.mjs';
import { ride } from '../hill-ride.mjs';
import { cards, ties } from '../hill-ties.mjs';
const BASE = process.env.BASE_URL ?? 'http://localhost:3000',
  OUT = process.env.OUT,
  GL = process.env.GL ? '&webgl' : '';
if (OUT) mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({
    channel: 'chromium',
    headless: true,
    args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu'],
  }),
  p = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage(),
  errs = [];
p.on('pageerror', (e) => errs.push((e.stack ?? e.message).slice(0, 600)));
p.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 300)));
let n = 0;
const ok = (v, m) => {
    assert.ok(v, m);
    n++;
  },
  shot = async (k) => OUT && p.screenshot({ path: `${OUT}/${k}.jpg`, type: 'jpeg', quality: 85 }),
  H = (f, a) => p.evaluate(`(${f})(window.__hill, ${JSON.stringify(a ?? null)})`),
  until = (f, ms = 30000) => p.waitForFunction(`(${f})(window.__hill)`, null, { timeout: ms, polling: 'raf' }),
  open = async (q) => {
    await p.goto(`${BASE}/nice-quiet-hill?${q}${GL}`);
    await p.waitForSelector('main.hill[data-screen="title"]', { timeout: 90000 });
  },
  at = (i) => H((h, i) => (i && h.g.houses[i] ? h.S.topPx(i, -0.6) : h.S.plotPx(i, i ? 0 : 1.6)).slice(0, 2), i),
  tap = async (q) => {
    await p.mouse.move(...q, { steps: 3 });
    await p.mouse.down();
    await p.waitForTimeout(40);
    await p.mouse.up();
    await p.waitForTimeout(60);
  },
  /** every piece of text on the page: at least 16 px, and at least 4.5 to 1 on its nearest solid ground */
  readable = async (where) => {
    const bad = await p.evaluate(() => {
      const nums = (s) => (s.match(/[\d.]+/g) ?? []).map(Number),
        lum = (c) => {
          const [r, g, k] = c.map((v) => ((v /= 255), v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
          return 0.2126 * r + 0.7152 * g + 0.0722 * k;
        },
        out = [];
      for (const e of document.querySelectorAll('main.hill *')) {
        if (![...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()) || !e.getClientRects().length) continue;
        const s = getComputedStyle(e),
          size = parseFloat(s.fontSize);
        let g = e,
          bg = null;
        while (g && !bg) {
          const c = nums(getComputedStyle(g).backgroundColor);
          if (c.length === 3 || c[3] > 0.8) bg = c;
          g = g.parentElement?.closest('main.hill *') ?? null;
        }
        const a = lum(nums(s.color).slice(0, 3)),
          k = lum((bg ?? [22, 26, 34]).slice(0, 3)),
          r = (Math.max(a, k) + 0.05) / (Math.min(a, k) + 0.05);
        if (size < 16 || r < 4.5) out.push(`${e.textContent.trim().slice(0, 30)} ${size}px ${r.toFixed(1)}`);
      }
      return out;
    });
    ok(!bad.length, `${where}: ${bad.join(' | ')}`);
  };
/** one answer: every number belongs to the tile that is pressed under it, and what the hand announces anywhere is what the press does.
 *  held: the same for a house in the hand while they fly */
const truth = (held) => H((h, held) => {
  const g = h.g, C = h.H, bad = [], was = [g.coins, g.sel, C.armed, C.x, C.y];
  let numbers = 0, places = 0;
  const pressed = (k) => {
    // the tag of every plot, one after the other under the hand: its middle picks that plot, it lies over no other tag and on no other house's middle
    for (let i = 1; i < 19; i++) {
      if (!C.nums[i]) continue;
      const all = h.S.number(g, C.nums, g.day > 8, i), l = all.find((o) => o.i === i);
      numbers++;
      if (!l) { bad.push(['no tag', k, i]); continue; }
      const u = h.S.under(g, l.x, l.y, false, !held);
      if (u.plot !== i) bad.push(['tag', k, i, u]);
      for (const m of all) if (m !== l && Math.abs(m.x - l.x) < (m.w + l.w) / 2 && Math.abs(m.y - l.y) < (m.h + l.h) / 2) bad.push(['over a tag', k, i, m.i]);
      for (let j = 1; j < 19; j++) {
        if (j === i || !(g.houses[j] || C.nums[j] !== null)) continue;
        const m = h.S.middle(g, j);
        if (Math.abs(m[0] - l.x) < l.w / 2 && Math.abs(m[1] - l.y) < l.h / 2) bad.push(['over a house', k, i, j]);
      }
    }
    C.look(g);
    for (const l of C.labels) {
      numbers++;
      const u = h.S.under(g, l.x, l.y, false, !held);
      if (u.plot !== l.i || C.nums[l.i] !== l.n || (!held && !['build', 'ask'].includes(C.what(g, l.x, l.y).do))) bad.push(['number', k, l, u]);
    }
  };
  if (held) {
    for (let i = 1; i < 19; i++) {
      if (!g.houses[i]) continue;
      Object.assign(C, { x: 640, y: 700, lift: { i, x: 0, y: 0, far: true } });
      C.look(g);
      pressed(i);
    }
    C.drop(g);
  } else {
    g.coins = 9999;
    for (const k of [...document.querySelectorAll('[data-card]')].map((e) => +e.dataset.card)) {
      Object.assign(C, { armed: true, x: 640, y: 700 });
      g.sel = k;
      C.look(g);
      pressed(k);
      for (const arm of [true, false]) for (let y = 120; y < 780; y += 37) for (let x = 210; x < 1260; x += 41) {
        if (document.elementFromPoint(x, y)?.className !== 'glass') continue;
        Object.assign(C, { armed: arm });
        g.sel = k;
        const a = C.what(g, x, y), c = JSON.parse(JSON.stringify({ ...g, ev: [] }));
        C.press(c, x, y);
        C.release(c);
        places++;
        const spent = Math.round(g.coins - c.coins), rung = c.pops.length - g.pops.length;
        if (!(a.do === 'build' ? spent === a.cost && c.houses[a.i].kind === a.k : a.do === 'ring' ? rung === a.at.length && !spent : !spent && !rung)) bad.push([a, x, y, spent, rung]);
      }
    }
  }
  [g.coins, g.sel, C.armed, C.x, C.y] = was;
  return { numbers, places, bad: JSON.stringify(bad.slice(0, 3)), n: bad.length };
}, held);
try {
  // ---- PART=road: days 4 to 10, each by what is new for the hand
  if (process.env.PART === 'ties') {
    await cards({ p, H, ok, open, errs });
    await ties({ p, H, ok, open, errs, shot });
    await ride({ p, H, ok, until, open, errs, shot });
    console.log(`A Nice Quiet Hill: ${n} checks of the last day passed`);
    await b.close();
    process.exit(0);
  }
  if (process.env.PART === 'ride') {
    await ride({ p, H, ok, until, open, errs, shot });
    console.log(`A Nice Quiet Hill: ${n} checks of the ride passed`);
    await b.close();
    process.exit(0);
  }
  if (process.env.PART === 'picture') {
    await picture({ p, H, ok, until, tap, open, errs });
    console.log(`A Nice Quiet Hill: ${n} checks of the picture passed`);
    await b.close();
    process.exit(0);
  }
  if (process.env.PART === 'road') {
    const day = async (d) => {
        await open(`day=${d}&seed=7`);
        await p.click('[data-first]');
        await until((h) => h.g.state === 'day' && h.g.awake);
        await p.waitForTimeout(500);
        // everything else keeps still while one thing is tried
        await H((h) => void (h.calm = setInterval(() => Object.assign(h.g, { itch: h.keepItch ? h.g.itch : null }), 30)));
      },
      px = (i) => H((h, i) => (h.g.houses[i] ? h.S.topPx(i, -0.5) : h.S.plotPx(i)).slice(0, 2), i),
      drag = async (a, z) => {
        await p.mouse.move(...(await H((h, i) => h.S.topPx(i, -0.4).slice(0, 2), a)), { steps: 4 });
        await p.mouse.down();
        await p.mouse.move(...(await H((h, i) => h.S.plotPx(i).slice(0, 2), z)), { steps: 10 });
        await p.waitForTimeout(140);
        await p.mouse.up();
        await p.waitForTimeout(120);
      },
      gold = async () => {
        await H((h) => void (h.g.nose.v = 99));
        for (let k = 0; k < 3; k++) await tap(await H((h) => h.S.nosePx().slice(0, 2)));
        await until((h) => h.g.nose.phase === 'hang');
      };
    // on every day, near and far, with a card and with a house in the hand
    for (const d of [2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      await day(d);
      if (d > 8) await until((h) => h.S.K.pal > 0.9, 20000);
      await H((h) => void Object.assign(h.g, { stone: null, thump: 0, drops: [] }));
      const t = await truth(false);
      ok(!t.n && (d === 10 || t.places > 500), `day ${d}: what is shown is what a press does: ${JSON.stringify(t)}`);
      await until((h) => !h.g.nose.phase && !h.g.thump && !h.S.her.on);
      await gold();
      const u = await truth(true);
      ok(!u.n && u.numbers > 3, `day ${d}, in the air: ${JSON.stringify(u)}`);
      if (process.env.TELL) console.log(d, t.numbers, t.places, u.numbers);
    }
    // a full town of nineteen on days 4 and 5: lanterns that stand and words over the roofs, counted. They were 36 and 44, and are to be half
    for (const [d, most] of [[4, 18], [5, 22]]) {
      await day(d);
      await H((h) => {
        for (let i = 1; i < 19; i++) h.g.houses[i] = { id: 500 + i, kind: (i * 5 + ((i / 4) | 0)) % 9, floor: i % 5 ? 1 : 2, fill: 1, hot: false, shut: 0, down: 0, last: 0 };
        Object.assign(h.g, { itch: null, itches: 99, coins: 300 });
      });
      await p.mouse.move(1240, 700);
      await p.waitForTimeout(4000);
      let sum = 0;
      for (let k = 0; k < 20; k++) {
        if (k === 10) await p.mouse.move(...(await H((h) => h.S.topPx(9, -0.6).slice(0, 2))));
        await p.waitForTimeout(300);
        const c = await H((h) => ({ ...h.S.lamps.over, words: [...h.G.words] }));
        sum += c.up + c.words.length;
        ok(c.words.length < 2, `day ${d}: one label at a time: ${c.words.join(' | ')}`);
      }
      ok(sum / 20 <= most, `day ${d}: ${(sum / 20).toFixed(1)} things over the roofs, ${most} at the most`);
      if (process.env.TELL) console.log(`day ${d}: ${(sum / 20).toFixed(1)} things over the roofs`);
    }
    // 4: scratch where it itches, and his nose is ready at once
    await day(4);
    await H((h) => { h.keepItch = 1; const i = [14, 13, 15, 9, 8].find((j) => h.g.houses[j]); h.g.nose.v = 0; h.g.itch = { i, n: 0, need: 6, t: 0, lim: 5.5 }; });
    await p.waitForTimeout(1500);
    await shot('20-itch');
    const itch = await H((h) => h.g.itch.i);
    for (let k = 0; k < 6; k++) await tap(await px(itch));
    ok(await H((h) => !h.g.itch && h.log.slice(-20).some((e) => e[0] === 'bliss')), 'six clicks on the house he itches at');
    for (let k = 0; k < 3; k++) await tap(await H((h) => h.S.nosePx().slice(0, 2)));
    ok(await H((h) => h.g.nose.phase === 'in' || h.g.nose.phase === 'up'), 'and his nose is ready');
    // 5: a sweep of the mouse catches every dream on its way, without a button
    await day(5);
    const n5 = await H((h) => { const g = h.g; g.drops = [-6, -3, 0, 3, 6].map((x, k) => ({ id: 700 + k, kind: 'dream', x, z: 4, x1: x, z1: 4, y1: 1, t: 1, life: 9, val: 0 })); return g.dreams; });
    const ways = await H((h) => h.g.drops.map((d) => h.S.dropPx(d).slice(0, 2)));
    await shot('21-dreams');
    await p.mouse.move(ways[0][0] - 60, ways[0][1]);
    await p.mouse.move(ways[4][0] + 60, ways[4][1], { steps: 6 });
    ok((await H((h) => h.g.dreams)) >= n5 + 5, 'one sweep, five dreams');
    // 6: he can sneeze from the first second, and a frozen house says so
    await day(6);
    ok(await H((h) => { const g = h.g; return g.nose.v >= 1 && g.dayT < 5; }), 'day 6 begins with a full nose');
    for (let k = 0; k < 3; k++) await tap(await H((h) => h.S.nosePx().slice(0, 2)));
    ok(await H((h) => ['in', 'up'].includes(h.g.nose.phase)), 'he sneezes at once');
    // 7: while the word stands there the bell heads the stone, wherever the mouse is near it, with a card in the hand, by Space
    await day(7);
    const stone = async () => {
      await H((h) => void Object.assign(h.g, { stone: { i: 13, t: 0, lim: 2.6, hit: false }, stoneT: 99, hits: 0, dayT: 10 }));
      await until((h) => h.g.stone && h.g.stone.t > h.g.stone.lim - 0.8);
    };
    const bellAt = await H((h) => h.S.plotPx(0, 2).slice(0, 2));
    for (const [dx, dy] of [[0, 0], [-34, 0], [34, 0], [0, -34], [0, 30], [-24, -24], [24, 24]]) {
      await stone();
      await tap([bellAt[0] + dx, bellAt[1] + dy]);
      ok(await H((h) => h.g.hits === 1), `the bell takes a press ${dx} ${dy} beside it`);
    }
    // the word points at the gold ring: a press in there heads the stone too
    for (const [dx, dy] of [[0, 0], [-34, 10], [30, -26]]) {
      await stone();
      const at0 = await H((h) => h.S.plotPx(13, 0.9).slice(0, 2));
      await tap([at0[0] + dx, at0[1] + dy]);
      ok(await H((h) => h.g.hits === 1), `a press in the gold ring ${dx} ${dy}`);
    }
    await stone();
    await shot('22-stone');
    await p.keyboard.press(' ');
    ok(await H((h) => h.g.hits === 1), 'Space rings it too');
    // an itch on the house right before the bell takes nothing from it
    await H((h) => { h.keepItch = 1; const g = h.g, b = h.S.plotPx(0, 2), i = g.houses.map((o, i) => [i, o && i && i < 19 ? Math.hypot(h.S.topPx(i, 1.4)[0] - b[0], h.S.topPx(i, 1.4)[1] - b[1]) : 1e9]).sort((p, q) => p[1] - q[1])[0][0]; g.itch = { i, n: 0, need: 6, t: 0, lim: 60 }; });
    await stone();
    await tap(bellAt);
    ok(await H((h) => h.g.hits === 1 && h.g.itch?.n === 0), 'and with an itch beside it');
    await H((h) => { h.keepItch = 0; h.g.itch = null; });
    const c7 = await (await p.$('[data-card]')).boundingBox();
    await tap([c7.x + 30, c7.y + 30]);
    await stone();
    await tap(bellAt);
    ok(await H((h) => h.g.hits === 1), 'also with a card in the hand');
    await H((h) => void Object.assign(h.g, { stone: { i: 13, t: 0, lim: 2.6, hit: false }, bellT: 0 }));
    await p.waitForTimeout(600);
    await tap(bellAt);
    ok(await H((h) => h.g.stone && h.log.slice(-6).some((e) => e[0] === 'early')), 'too early is answered, and the stone still flies');
    // 8: she looks, the day stands still, a click goes on
    await day(8);
    await H((h) => void (h.g.dayT = 29.8));
    await until((h) => h.S.her.on);
    const t8 = await H((h) => h.g.dayT);
    await until((h) => h.S.her.peek > 0.8, 4000);
    ok(await H((h) => { const f = h.S.visit.foes.she, q = f.hat.getWorldPosition(h.S.cam.position.clone()).project(h.S.cam); return f.g.visible && q.x > 0.2 && q.x < 0.95 && Math.abs(q.y) < 0.6; }), 'first one sees who is looking');
    await shot('22-who');
    await p.waitForTimeout(2300);
    await shot('23-look');
    await tap([640, 300]);
    await until((h) => !h.S.her.on, 2500);
    ok((await H((h) => h.g.dayT)) - t8 < 0.5, 'the day stood still while she looked');
    // 9: a house on a friend's head rings by a click
    await day(9);
    await until((h) => h.S.visit.far.slice(0, 2).every((f) => f.off === 0));
    for (const i of [19, 20, 21, 22, 23, 24]) {
      await H((h, i) => void Object.assign(h.g.houses[i], { fill: 1, shut: 0 }), i);
      await H((h) => void Object.assign(h.g, { pops: [], calls: [] }));
      const s = await H((h) => h.g.stats.clicks);
      await tap(await px(i));
      ok(await H((h, i) => h.g.pops.some((q) => q.i === i) || h.log.slice(-9).some((e) => ['pop', 'dark', 'thunk', 'ring'].includes(e[0])), i), `the friend's house ${i} answers (${s})`);
    }
    await shot('24-friends');
    // 10: a street over each of the four bridges; nothing says which house; then one ring, and she comes
    await day(10);
    for (let f = 0; f < 4; f++) {
      await H((h) => void (h.g.headT > 0 && (h.g.headT = 0.05)));
      await until((h) => h.g.heads > h.g.joinedUp, 4000);
      ok(!(await p.$('.shelf')), 'no shop over the houses of the friends');
      for (let t = 0; t < 4 && (await H((h, f) => h.g.joinedUp === f, f)); t++) {
        // when she comes, the day stands still for three seconds and one sees her face
        await until((h) => !h.g.nose.phase && !h.g.thump && !h.S.her.on);
        await gold();
        for (let k = 0; k < 4; k++) {
          ok(!(await H((h) => h.H.hand.show)), 'no house is pointed at');
          const w = await H((h) => h.way());
          if (!w) break;
          await drag(w.i, w.j);
        }
        if (!f && !t) await shot('25-bridge');
        await H((h) => void (h.g.nose.t = 99));
        await until((h) => !h.g.nose.phase);
        await p.waitForTimeout(2600);
      }
      ok(await H((h, f) => h.g.joinedUp > f, f), `friend ${f + 1} is tied`);
    }
    await until((h) => h.S.gran.ready, 60000);
    await p.waitForTimeout(1500);
    await tap(await H((h) => h.S.plotPx(0, 2).slice(0, 2)));
    ok(await H((h) => h.g.state === 'end' && h.g.free), 'the last ring');
    await until((h) => h.S.gran.X.t > 21, 30000);
    await shot('26-eyes');
    await tap([640, 400]);
    ok(!(await p.$('.skip')), 'the first time it is seen as a whole');
    // whoever has seen it may go on to the evening
    await H((h) => void (h.g.best[10] = 1));
    await p.click('.skip');
    await p.waitForTimeout(300);
    ok(await H((h) => h.S.gran.X.t >= 62), 'to the evening');
    await p.waitForSelector('.lastbar', { timeout: 25000 });
    await readable('the last evening');
    const town = await H((h) => JSON.stringify({ ...h.g, stateT: 76, pops: [], calls: [], ev: [] })); // as the page keeps it at the last ring
    await shot('27-evening');
    await p.click('.lastbar button');
    await readable('all the roads');
    await shot('28-roads');
    await p.click('.old button:nth-child(3)');
    await p.waitForTimeout(900);
    ok(await H((h) => h.g.day === 4 && h.g.state === 'day' && !h.S.gran.X.on && h.g.houses.slice(19).every((o) => !o)), 'and on along day 4, the town as it was');
    await shot('29-again');
    await H((h) => Object.assign(h.g, { state: 'night', stateT: 0, won: true, tally: 300 }));
    await p.waitForTimeout(1200);
    await readable('an evening after the end');
    for (let k = 0; k < 3 && !(await p.$('text=Where to next?')); k++) await p.click('.offer.can');
    // the card takes no press in its first moments
    await p.waitForTimeout(900);
    await p.click('text=Where to next?');
    const board = await p.waitForSelector('.book', { timeout: 2000 }).catch(() => null);
    if (!board) await shot('fault-board');
    ok(board, `the board with all roads: ${board ? '' : await p.innerText('main.hill')}`);
    // the page closed that evening and opened another day: the town is there, and so are all the roads
    await H((h, t) => localStorage.setItem('nice-quiet-hill', t), town);
    await open('x=1');
    ok(/Go on walking/.test(await p.innerText('.title')), 'the title knows that the road is done');
    await p.click('[data-first]');
    await p.waitForTimeout(1500);
    if (await p.$('.lastbar button')) await p.click('.lastbar button');
    await p.waitForSelector('.book', { timeout: 9000 });
    await shot('30-kept');
    await p.click('.old button:nth-child(6)');
    await p.waitForTimeout(900);
    ok(await H((h) => h.g.day === 7 && h.g.state === 'day' && h.g.houses.filter(Boolean).length > 8), 'and one walks on from there');
    assert.deepEqual(errs, []);
    console.log(`hill, days 4 to 10: ${n} checks passed on ${await H((h) => h.S.backend)}`);
    await b.close();
    process.exit(0);
  }
  await open('day=1');
  const backend = await H((h) => h.S.backend);
  if (GL) assert.equal(backend, 'webgl2');
  const words = await p.evaluate(() => document.title + document.querySelector('main.hill').innerText + (document.querySelector('meta[name=description]')?.content ?? ''));
  ok(!/giant|alive|walk|wake|sleep|sneeze|nose/i.test(words), 'the title keeps the secret');
  ok(await p.$('main.hill a[href="/"]'), 'a plain way back');
  await readable('title');
  await shot('1-title');
  await p.click('[data-first]');
  await p.waitForTimeout(600);
  await tap(await at(14));
  ok(await H((h) => h.g.houses[14]?.kind === 0), 'a click puts a mill down');
  await p.waitForTimeout(400);
  await tap(await at(13));
  ok(await H((h) => h.g.houses[13]?.kind === 1), 'and a bakery beside it');
  const reveal = Date.now();
  let street = false;
  while (await H((h) => !h.g.awake)) {
    street ||= await H((h) => h.G.words.includes('All lanterns lit: click the street'));
    const i = await H((h) => {
      const g = h.g;
      if (!g.houses[15] && g.coins >= 16) return 15;
      if ((g.houses[15] && g.coins >= 60) || g.bell) return 0;
      return [15, 14, 13].find((j) => g.houses[j]?.fill >= 1) ?? -1;
    });
    if (i >= 0) await tap(await at(i));
    await p.waitForTimeout(150);
    ok(Date.now() - reveal < 80000, 'the bell within 80 seconds');
  }
  ok(await H((h) => h.g.book[0] >= 1), 'Breakfast Street has rung');
  ok(street, 'the first street is asked for, also when many single houses have been rung for its coins');
  ok(!/bed/i.test(await p.innerText('main.hill')), 'not a word of beds on the first day');
  await until((h) => h.g.stateT > 1.2);
  await shot('2-eyes');
  await until((h) => h.g.stateT > 5.4 || h.g.state !== 'wake');
  await shot('3-stands');
  await until((h) => h.g.state === 'day' && h.g.day === 2);
  await p.waitForTimeout(3200);
  await readable('day 2');
  // a dark lantern: nothing is spent, and it is said which house
  await H((h) => Object.assign(h.g, { itch: null, drops: [] }) && (h.g.houses[13].fill = 0.2, h.g.houses[14].fill = 1, h.g.houses[15].fill = 1));
  await tap(await at(14));
  const dark = await H((h) => [h.g.houses[14].fill >= 1 && h.log.some((e) => e[0] === 'dark'), h.g.houses.map((o) => (o ? [o.kind, +o.fill.toFixed(2), o.shut] : 0)), h.H.hand.plot, h.H.act, h.g.nose, h.g.lanes.map((l) => l.at), h.log.slice(-8)]);
  if (!dark[0]) await shot('fault-dark');
  ok(dark[0], `a street with a dark lantern does not ring: ${JSON.stringify(dark)}`);
  await H((h) => h.g.houses.forEach((o) => o && (o.fill = 1)));
  const came = await H((h) => h.g.folk);
  await tap(await at(15));
  await p.waitForTimeout(600);
  ok(await H((h, n) => h.g.folk === n + 3 && h.g.houses[13].fill < 0.5 && h.g.houses[14].fill < 0.5, came), 'a lit street rings as one, and three folk move in');
  await H((h) => Object.values(h.g.beds).forEach((b) => (b.in = b.n)));
  await p.mouse.move(...(await at(14)), { steps: 2 });
  await p.waitForTimeout(120);
  ok(await H((h) => h.H.tag?.lines.some((l) => /full/.test(l.s))), 'a full street says so under the mouse');
  await p.waitForTimeout(200);
  ok(/\d+ new\s+\d+ free/.test(await p.innerText('.goal')), 'from the first full street on the bar counts free beds too');
  // a card dragged onto a plot
  await H((h) => void (h.g.coins = 400));
  await p.waitForTimeout(250);
  const c = await (await p.$('[data-card="3"]')).boundingBox(),
    q9 = await at(9);
  await p.mouse.move(c.x + 40, c.y + 40, { steps: 3 });
  await p.mouse.down();
  await p.mouse.move(...q9, { steps: 9 });
  await p.waitForTimeout(120);
  ok(await H((h) => h.H.hand.plot === 9 && h.H.hand.card === 3 && h.H.tag?.lines.length > 0), 'it says what the plot gives before the card is let go');
  await shot('4-card');
  await p.mouse.up();
  await p.waitForTimeout(200);
  ok(await H((h) => h.g.houses[9]?.kind === 3), 'the card has become a theatre');
  // the sneeze, and one house over to another plot
  await H((h) => void (h.g.nose.v = 99));
  for (let k = 0; k < 3; k++) await tap(await H((h) => h.S.nosePx().slice(0, 2)));
  await until((h) => h.g.nose.phase === 'hang');
  await p.waitForTimeout(700);
  // the first time: what the gold words say, word for word
  const show = await H((h) => h.H.hand.show);
  ok(show && (await H((h) => h.S.R && h.g.nose.phase === 'hang')), 'it shows one house and one plot');
  const lanes = await H((h) => h.g.lanes.length);
  await p.mouse.move(...(await H((h, i) => h.S.topPx(i, -0.4).slice(0, 2), show.i)), { steps: 4 });
  await p.mouse.down();
  await p.mouse.move(...(await H((h, j) => h.S.plotPx(j).slice(0, 2), show.j)), { steps: 10 });
  await p.waitForTimeout(150);
  await shot('5-air');
  await p.mouse.up();
  await p.waitForTimeout(100);
  ok(await H((h, [s, n]) => h.g.moves === 1 && h.g.lanes.length + 1 > n && h.g.lanes.some((l) => l.at.includes(s.j) && !h.g.beds[l.s + ':' + [...l.at].sort((a, b) => a - b).join('-')]), [show, lanes]), 'taken and let go as told: a new street');
  // they hang as long as this part needs; and that house goes back where it was
  await H((h) => void (h.keep = setInterval(() => { if (h.g.nose.phase === 'hang') h.g.nose.t = Math.min(h.g.nose.t, 2); }, 200)));
  const grip = (i) => H((h, i) => {
    // well inside the house as it is drawn: they sway up there, and its edge is somewhere else a moment later
    const [x, y] = h.S.topPx(i, -0.4),
      is = (a, b, m) => [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]].every(([c, d]) => h.S.under(h.g, a + c, b + d).plot === i);
    for (const m of [6, 3, 0]) for (let r = 0; r < 60; r += 6) for (let a = 0; a < 6.28; a += 0.5) if (is(x + r * Math.cos(a), y + r * Math.sin(a), m)) return [x + r * Math.cos(a), y + r * Math.sin(a)];
    return [x, y];
  }, i);
  await p.waitForTimeout(600);
  /** a house from one plot to another. Where the number there is red the first time only asks, and nothing has moved */
  const carry = async (i, j) => {
    for (let k = 0; k < 2; k++) {
      await p.mouse.move(...(await grip(i)), { steps: 4 });
      await p.mouse.down();
      await p.mouse.move(...(await at(j)), { steps: 10 });
      await p.waitForTimeout(100);
      const [red, was] = await H((h, j) => [h.g.held?.to === j && h.H.nums[j] < 0, h.g.moves], j);
      await p.mouse.up();
      await p.waitForTimeout(100);
      const [now, words] = await H((h) => [h.g.moves, h.G.words]);
      if (!red || k) return;
      ok(now === was && words.includes('Worse than now: once more to do it'), `a red number asks once more: ${JSON.stringify([was, now, words])}`);
    }
  };
  await carry(show.j, show.i);
  // the lower body is a handle too: the house nearest to the eye, taken by its foot
  await p.waitForTimeout(700);
  const low = await H((h) => {
    const v = [...h.S.town.views.values()].sort((a, b) => b.g.position.z - a.g.position.z)[0];
    return [v.i, ...h.S.local(v.g.position.x, v.g.position.y + 0.2, v.g.position.z).slice(0, 2)];
  });
  await p.mouse.move(low[1], low[2], { steps: 4 });
  await p.mouse.down();
  await p.mouse.move(1200, 420, { steps: 8 });
  await p.waitForTimeout(100);
  const got = await H((h) => [h.H.hand.held, h.g.nose.phase, h.g.nose.t, JSON.stringify(h.g.held)]);
  ok(got[0] === low[0], 'the lower body of the house is a handle too: ' + low + ' / ' + got);
  await p.mouse.up();
  await p.waitForTimeout(500);
  if (await H((h) => h.g.houses[17]?.kind !== 3)) {
    await carry(await H((h) => h.g.houses.findIndex((o) => o?.kind === 3)), 17);
  }
  ok(await H((h) => h.g.houses[17]?.kind === 3), 'the theatre stands on the other plot');
  // let go over nothing: it flies home
  await p.waitForTimeout(500);
  // two houses may hang one before the other: take hold where the theatre is the nearer one
  const f17 = await grip(17);
  await p.mouse.move(...f17, { steps: 4 });
  await p.mouse.down();
  await p.mouse.move(1200, 420, { steps: 8 });
  await p.waitForTimeout(100);
  ok(await H((h) => h.H.hand.held === 17 && h.H.hand.plot < 0), 'it hangs from the hand: ' + (await H((h) => JSON.stringify([h.H.hand.held, h.H.hand.plot, h.g.nose.phase]))));
  await p.mouse.up();
  await p.waitForTimeout(500);
  ok(await H((h) => {
    const v = h.S.town.at(17);
    return h.g.houses[17]?.kind === 3 && Math.hypot(v.x - v.g.position.x, v.z - v.g.position.z) < 0.5 && h.S.local(v.g.position.x, v.g.position.y, v.g.position.z)[0] < 1000;
  }), 'and flies home');
  await tap(await grip(14));
  ok(await H((h) => h.g.houses[14].hot), 'a click in the air makes it hot');
  ok(await H((h) => h.g.nose.phase === 'hang'), 'still up there');
  await H((h) => clearInterval(h.keep));
  const tip = await H((h) => h.S.nosePx().slice(0, 2));
  ok(tip[1] < 780 && tip[1] > 0, 'his nose is in sight meanwhile');
  await tap(tip);
  ok(await H((h) => h.g.nose.phase !== 'hang'), 'a click on it lets them down');
  await until((h) => !h.g.nose.phase);
  // a fish in front of a house takes no click from it
  await H((h) => {
    const g = h.g, q = h.S.topPx(14, -0.6);
    g.itch = null;
    g.drops.length = 0;
    for (let x = -13; x < 14; x += 0.5) for (let z = -10; z < 10; z += 0.5) {
      const d = { id: 900, kind: 'fish', x, z, x1: x, z1: z, y1: 0, t: 1, life: 4 }, a = h.S.dropPx(d);
      if (!g.drops.length && Math.hypot(a[0] - q[0], a[1] - q[1]) < 14) g.drops.push(d);
    }
    h.fishAt = g.drops.length;
  });
  ok(await H((h) => h.fishAt === 1 && h.S.under(h.g, ...h.S.topPx(14, -0.6).slice(0, 2)).plot === 14), 'the house comes before the fish');
  await H((h) => void (h.g.drops.length = 0));
  // the itch
  // (a bakery: those who love the waves would not be hit in front)
  await H((h) => void (h.g.houses[14].kind = 1, h.g.itch = { i: 14, n: 0, need: 6, t: 0, lim: 9 }));
  ok(await H((h) => {
    // bubble, sparks, roof and foot of the house: all one target
    const t = h.S.topPx(14, 1.4), a = h.S.plotPx(14);
    return [[t[0], t[1] - 40], [t[0] + 60, t[1] - 30], [t[0], t[1] + 20], [a[0], a[1]]].every((q) => h.S.under(h.g, ...q).plot === 14);
  }), 'the itch lies over everything else');
  for (let k = 0; k < 6; k++) await tap(await at(14));
  ok(await H((h) => h.log.some((e) => e[0] === 'bliss')), 'scratched');
  await p.waitForTimeout(350);
  await shot('6-foot');
  await until((h) => !h.g.thump);
  // the pause
  await p.keyboard.press('Escape');
  await p.waitForTimeout(200);
  const t = await H((h) => h.g.time);
  await readable('pause');
  await p.waitForTimeout(400);
  ok((await H((h) => h.g.time)) === t, 'the rest stops the day');
  // from the start asks first, and says what goes
  await p.click('text=From the start');
  ok(/houses/.test(await p.innerText('.card-big')) && (await H((h) => h.g.time)) === t, 'it asks before the town goes');
  await readable('the question');
  await p.click('text=Keep the town');
  await p.click('text=This day again');
  await p.waitForTimeout(300);
  ok(await H((h) => h.g.day === 2 && h.g.dayT < 2 && h.g.houses.filter(Boolean).length === 3), 'this day again: the town as it was in the morning');
  // an evening won
  await H((h) => Object.assign(h.g, { folk: h.g.folk0 + 50, dayT: 74, itches: 1, coins: 500 }));
  await until((h) => h.g.state === 'meet');
  await p.waitForTimeout(1500);
  await tap(await at(0));
  await p.waitForTimeout(1200);
  await shot('7-visit');
  const bar = await p.innerText('.goal');
  await until((h) => h.g.state === 'night');
  await p.waitForTimeout(1200);
  await readable('evening won');
  await shot('8-won');
  const shown = await H((h) => Math.floor(h.g.tally)),
    purse = await H((h) => h.g.coins);
  ok(+(await p.innerText('.evening .num b')) === shown && bar.trim().startsWith(`${shown} `), `bar and card show one number: ${shown}, ${bar}`);
  ok((await p.$$('.offer.can')).length === 3 && (await p.innerText('.evening')).includes('A present'), 'three to pick from');
  await p.click('.evening [data-first]', { force: true });
  ok(await H((h) => h.g.state === 'night'), 'the present comes first');
  await p.click('.offer.can');
  await p.waitForTimeout(150);
  ok(await H((h, c) => Object.values(h.g.ups).some((v) => v > 0) && h.g.coins === c, purse), 'one of them for nothing');
  ok(await p.$('.offer.has .tick'), 'with a tick');
  await readable('a present picked');
  await shot('8b-present');
  await p.click('.evening [data-first]');
  await until((h) => h.g.day === 3 && h.g.state === 'day');
  // and one lost
  await H((h) => Object.assign(h.g, { dayT: 84, itches: 1 }));
  await until((h) => h.g.state === 'night');
  await p.waitForTimeout(1200);
  ok(await H((h) => h.g.won === false), 'nobody came, so the day is lost');
  await readable('evening lost');
  await shot('9-lost');
  const lost = await p.innerText('.evening');
  // with three houses there may be no move to show: then a sentence says what was missing
  ok((/new beds/.test(lost) && (await p.$('.evening .move'))) || /the same streets stood all day|every street was full|was shut by the day|beds were still free|knocked flat|new streets? all day/.test(lost), 'the card says what was missed: ' + lost);
  ok(/only \d+ of us/.test(lost), 'and that it takes fewer tomorrow');
  ok((await p.$$('.offer.can')).length > 0 && /A present/.test(lost), 'one present, also after a lost day');
  await p.click('.offer.can');
  await p.waitForTimeout(150);
  await p.click('.evening [data-first]');
  await until((h) => h.g.day === 3 && h.g.tries === 2);
  await p.waitForTimeout(3500);
  await shot('10-again');
  // on a full head every plot keeps a free spot of 40 px
  await H((h) => {
    const g = h.g;
    h.was = g.houses.slice();
    g.houses = g.houses.map((o, i) => (i && i < 19 ? (o ?? { ...g.houses[14], id: 9000 + i, kind: i % 4 }) : o));
  });
  await p.waitForTimeout(1800);
  // with a card in the hand what stands in front of the house under the mouse goes glassy; with an empty hand every house stays as it is
  await p.mouse.move(...(await H((h) => h.S.topPx(5, -0.6).slice(0, 2))), { steps: 2 });
  await p.waitForTimeout(150);
  ok(await H((h) => h.H.hand.plot === 5 && ![...h.S.town.views.values()].some((v) => v.look === 2)), 'nothing vanishes under an empty hand');
  await H((h) => { h.g.coins = Math.max(h.g.coins, 9999); h.H.armed = true; });
  await p.waitForTimeout(150);
  ok(await H((h) => h.H.hand.plot === 5 && [...h.S.town.views.values()].some((v) => v.i === 9 && v.look === 2) && ![...h.S.town.views.values()].some((v) => v.i === 5 && v.look === 2)), 'one looks through the house in front');
  await shot('10c-glass');
  await H((h) => void (h.H.armed = false));
  ok(await H((h) => {
    const edge = document.querySelector('.shelf').getBoundingClientRect().right + 30;
    for (const k of [0, 0.5, 1]) for (let t = 0; t < 4; t += 0.2) {
      const x = 13.4 + k * 1.2, z = 6 - k * 4, q = h.S.dropPx({ id: 1, kind: 'fish', x, z, x1: x + 4, z1: z - 11, y1: -6, t, life: 4 });
      if (q[0] < edge || q[0] > innerWidth - 20 || q[1] < 10 || q[1] > innerHeight - 20) return false;
    }
    return true;
  }), 'a fish is never behind the cards nor out of the picture');
  const small = await H((h) => {
    const at = {}, sh = document.querySelector('.shelf').getBoundingClientRect(), out = [];
    for (let y = 0; y < innerHeight; y += 5) for (let x = Math.ceil(sh.right / 5) * 5; x < innerWidth; x += 5) {
      const q = h.S.under(h.g, x, y).plot;
      if (q > 0) (at[q] ??= new Set()).add(x + ',' + y);
    }
    for (let i = 1; i < 19; i++) {
      const fits = [...(at[i] ?? [])].some((c) => {
        const [x, y] = c.split(',').map(Number);
        for (let a = -20; a <= 20; a += 5) for (let b = -20; b <= 20; b += 5) if (a * a + b * b <= 400 && !at[i].has(x + a + ',' + (y + b))) return false;
        return true;
      });
      if (!fits) out.push(i);
    }
    return out;
  });
  await shot('10b-full');
  ok(!small.length, `a free spot of 40 px on every plot, not on ${small}`);
  // on this full town every plot in its turn is the free one: a card clicked or dragged there gets there the first time
  const still = () => H((h) => void Object.assign(h.g, { dayT: 10, itch: null, drops: [], dropT: 9, coins: 9999, surge: 9, itches: 1 }) || void Object.assign(h.g.nose, { v: 0, taps: 0 }));
  // a card goes to what one sees: the widest spot of the free tile between the houses before it, and how wide that is
  const seen = (i) => H((h, i) => {
    const m = h.S.plotPx(i), is = (x, y) => h.S.under(h.g, x, y, false, true).plot === i, P = [];
    for (let y = m[1] - 60; y <= m[1] + 60; y += 4) for (let x = m[0] - 90; x <= m[0] + 90; x += 4) P.push([x, y, is(x, y)]);
    const no = P.filter((q) => !q[2]);
    let best = [m[0], m[1], 0];
    for (const q of P) if (q[2]) { const r = Math.min(60, ...no.map((o) => Math.hypot(o[0] - q[0], o[1] - q[1]))); if (r > best[2]) best = [q[0], q[1], r]; }
    return best;
  }, i);
  for (let i = 1; i < 19; i++) {
    const k = i % 4;
    await still();
    await H((h, i) => { h.g.houses[i] = null; h.g.lanes = h.g.lanes.filter((l) => !l.at.includes(i)); }, i);
    const c = await (await p.$(`[data-card="${k}"]`)).boundingBox();
    if (i % 2) {
      await tap([c.x + 30, c.y + 30]);
      // the picture is never quite still, and the gap between the two teapots before plot 3 is 9 to 11 px round: within a second and a
      // half there has to be a moment of 10
      let s = await seen(i);
      for (let n = 0; n < 8 && s[2] < 10; n++) {
        console.log(`plot ${i}: a gap of ${s[2].toFixed(1)}, looked at again`);
        await p.waitForTimeout(170);
        s = await seen(i);
      }
      ok(s[2] >= 10, `plot ${i} can be hit with a card between the houses before it: ${s}`);
      if (process.env.TELL) console.log('plot', i, s.map(Math.round));
      await tap(s.slice(0, 2));
    } else {
      await p.mouse.move(c.x + 30, c.y + 30);
      await p.mouse.down();
      await p.mouse.move(...(await seen(i)).slice(0, 2), { steps: 8 });
      await p.waitForTimeout(40);
      if (i === 6) await shot('10d-hidden');
      await p.mouse.up();
      await p.waitForTimeout(60);
    }
    const got = await H((h, i) => JSON.stringify([h.g.houses[i]?.kind ?? -1, h.g.sel, h.g.state, h.g.nose.phase, h.g.coins, h.H.hand.plot, h.S.under(h.g, h.H.x, h.H.y, false, true), h.S.onPlot(i, h.H.x, h.H.y), h.log.slice(-6)]), i);
    if (JSON.parse(got)[0] !== k) await shot('failed');
    ok(JSON.parse(got)[0] === k, `a card ${i % 2 ? 'clicked' : 'dragged'} to plot ${i} gets there: ${got}`);
  }
  // and whatever shines takes a click with the card in the hand, with every house in front of it lit and beds free; the hand says so before
  let shone = 0;
  for (let i = 1; i < 19; i++) {
    await still();
    const k = await H((h, i) => { const g = h.g; g.houses[i] = null; g.lanes = g.lanes.filter((l) => !l.at.includes(i)); for (const o of g.houses) if (o) o.fill = 1; for (const b of Object.values(g.beds)) b.in = 0; return [0, 1, 2, 3, 4].find((k) => { g.sel = k; h.H.armed = true; h.H.hand.arm = k; h.S.draw(g, 0, performance.now() / 1000, h.H.hand, [-0.9, 0.9]); return h.S.town.plots[i].gold; }) ?? -1; }, i);
    if (k >= 0) {
      shone++;
      await p.waitForTimeout(50);
      await p.mouse.move(...(await seen(i)).slice(0, 2), { steps: 2 });
      await p.waitForTimeout(80);
      ok(await H((h, i) => h.H.hand.plot === i && h.H.hand.card >= 0, i), `the hand points at the gold plot ${i}`);
      if (i === 6 || i === 9) await shot('10e-gold' + i);
      await tap((await seen(i)).slice(0, 2));
      ok(await H((h, [i, k]) => h.g.houses[i]?.kind === k, [i, k]), `the gold plot ${i} takes a click`);
    }
    await H((h, i) => void (h.g.houses[i] ??= { ...h.g.houses[14], id: 9500 + i, kind: i % 4 }), i);
  }
  ok(shone > 5, `enough of them shone: ${shone}`);
  // the gold nose, whatever else he is doing
  for (const what of ['nothing', ...[16, 17, 18, 14, 5, 12].map((i) => 'itch ' + i), 'itch half', 'thump', 'fish', 'card', 'flat', 'over']) {
    await still();
    await until((h) => !h.g.nose.phase && !h.g.thump);
    if (what === 'card') { const c = await (await p.$('[data-card="1"]')).boundingBox(); await tap([c.x + 30, c.y + 30]); }
    await H((h, w) => {
      const g = h.g, [a, i] = w.split(' ');
      g.itch = a === 'itch' ? { i: +i || 17, n: i === 'half' ? 3 : 0, need: 6, t: 0, lim: 5.5 } : null;
      if (a === 'thump') Object.assign(g, { thump: 3, thumpT: 0.35 });
      if (a === 'flat') g.houses[17].down = 3;
      if (a === 'over') g.dayT = 70;
      if (a === 'fish') { const n = h.S.nosePx(); for (let x = -13; x < 14 && !g.drops.length; x += 0.5) for (let z = 8; z < 14; z += 0.5) { const d = { id: 901, kind: 'fish', x, z, x1: x, z1: z, y1: -5, t: 1, life: 4 }, q = h.S.dropPx(d); if (Math.hypot(q[0] - n[0], q[1] - n[1]) < 30) { g.drops.push(d); break; } } }
      g.nose.v = 99;
    }, what);
    for (let k = 0; k < 3; k++) await tap(await H((h) => h.S.nosePx().slice(0, 2)));
    ok(await H((h) => ['in', 'up'].includes(h.g.nose.phase)), `the gold nose takes a tickle: ${what}`);
    await until((h) => h.g.nose.phase === 'hang');
    await tap(await H((h) => h.S.nosePx().slice(0, 2)));
  }
  await until((h) => !h.g.nose.phase);
  await H((h) => void Object.assign(h.g.nose, { v: 2 }));
  await tap(await H((h) => h.S.nosePx().slice(0, 2)));
  ok(await H((h) => h.log.slice(-6).some((e) => e[0] === 'sniff')), 'and before that it answers in words');
  await H((h) => void (h.g.houses = h.was, h.g.lanes = h.g.lanes.filter((l) => l.at.every((i) => h.was[i])), h.g.pops = [], h.g.calls = [], h.g.dayT = 10));
  // an itch nobody scratches: a swat, a flat house, and three clicks put it up again
  // (a bakery: those who love the waves would not be hit in front)
  await H((h) => void (h.g.houses[14].kind = 1, h.g.itch = { i: 14, n: 0, need: 6, t: 0, lim: 0.6 }));
  await until((h) => h.g.houses[14].down === 3);
  await p.waitForTimeout(500);
  await shot('11-flat');
  for (let k = 0; k < 3; k++) await tap(await H((h) => h.S.plotPx(14, 0.4).slice(0, 2)));
  const flat = await H((h) => JSON.stringify([h.g.houses[14].down, h.S.under(h.g, h.H.x, h.H.y), h.H.x, h.H.y, h.g.state, h.g.nose, h.log.slice(-8), document.elementFromPoint(...h.S.plotPx(14, 0.4).slice(0, 2))?.outerHTML.slice(0, 200)]));
  ok(JSON.parse(flat)[0] === 0, 'three clicks and it stands again: ' + flat);
  // the town is kept: without a day in the address one goes on where one was, asks before it is given up, walks an old day again
  await H((h) => { const g = JSON.parse(JSON.stringify(h.g)); Object.assign(g, { day: 4, far: 4, tries: 2, state: 'day', dayT: 0, best: { 2: 44, 3: 91 }, itch: null, drops: [] }); localStorage.setItem('nice-quiet-hill', JSON.stringify({ ...g, ev: [] })); });
  await open('x=1');
  ok(/Go on: day 4/.test(await p.innerText('.title')), 'the title offers the kept town');
  await p.click('text=From the start');
  ok(await p.$('text=Give it up'), 'and asks before it goes');
  await readable('title with a kept town');
  await p.click('text=Keep the town');
  await p.click('[data-first]');
  await p.waitForTimeout(500);
  ok(await H((h) => h.g.day === 4 && h.g.tries === 2 && h.g.houses.filter(Boolean).length >= 3), 'on it goes');
  await shot('12-kept');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(150);
  await readable('pause with old days');
  await shot('13-pause');
  await p.click('.old button');
  await p.waitForTimeout(400);
  ok(await H((h) => h.g.day === 2 && h.g.home === 4 && h.screen === 'play'), 'an old day once more');
  await H((h) => Object.assign(h.g, { state: 'night', stateT: 0, won: true, tally: 60 }));
  await p.waitForTimeout(1200);
  await readable('evening of an old day');
  await shot('14-old');
  // the card takes no press in its first moments
  await p.waitForTimeout(900);
  await p.click('.evening [data-first]');
  await p.waitForTimeout(300);
  ok(await H((h) => h.g.day === 4 && h.g.home === 0 && h.g.tries === 2), 'and back to the road');
  await p.keyboard.press('Escape');
  await p.click('text=From the start');
  await p.click('text=Start anew');
  await p.waitForSelector('main.hill[data-screen="title"]', { timeout: 90000 });
  ok(/^Start$/m.test(await p.innerText('.title')), 'given up, it starts anew');
  assert.deepEqual(errs, []);
  console.log(`hill: ${n} checks passed on ${backend}`);
} catch (e) {
  // an error on the page is mostly the reason
  if (errs.length) console.log('errors on the page:', errs);
  throw e;
} finally {
  await b.close();
}
