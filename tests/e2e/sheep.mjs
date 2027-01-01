// Definitely Not Sheep in a real browser, with the real keys. BASE_URL=http://localhost:3115 node tests/e2e/sheep.mjs
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const URL = `${process.env.BASE_URL ?? 'http://localhost:3115'}/definitely-not-sheep`,
  b = await chromium.launch({ channel: 'chromium', headless: true, args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu'] }),
  p = await b.newPage({ viewport: { width: 1280, height: 800 } }),
  bad = [];
p.on('pageerror', (e) => bad.push(e.message));
p.on('console', (m) => m.type() === 'error' && bad.push(m.text()));
const G = (f, a) => p.evaluate(f, a),
  ok = (t) => console.log('ok', t),
  sleep = (ms) => p.waitForTimeout(ms),
  open = async (q = '') => {
    // the test meadow; the road has tests of its own (sheep-road.mjs)
    await p.goto(URL + '?meadow' + q.replace('?', '&'));
    await p.waitForSelector('main[data-ready="true"]', { timeout: 90000 });
  },
  state = () => G(() => ({ on: __sheep.g.b.on, kind: __sheep.g.b.on ? __sheep.g.b.kind : -1, pick: __sheep.g.kind, deed: __sheep.g.b.deed, x: __sheep.g.p.x, z: __sheep.g.p.z, screen: __sheep.screen, st: { ...__sheep.g.stats }, log: [...__sheep.snd.log] }));
try {
  await open();
  await p.getByRole('button', { name: 'Start' }).click();
  await p.waitForSelector('main[data-screen="play"]');
  ok('the title starts the game');
  // the first tip, done: the first bull stands within ten seconds, and is made of everybody
  assert.equal(await p.locator('.dns-tip').textContent(), 'Hold Space');
  await p.keyboard.down('Space');
  await p.waitForFunction(() => __sheep.snd.log.includes('stand') || (__sheep.g.b.on && __sheep.g.b.t >= __sheep.g.b.T), null, { timeout: 5000 });
  assert.ok((await G(() => __sheep.g.time)) < 10);
  assert.equal(await G(() => __sheep.g.b.kind), 0);
  assert.equal(await G(() => __sheep.g.b.n), Number(await p.locator('.dns-num').textContent()));
  await p.keyboard.up('Space');
  await sleep(1500);
  ok('Space at the first tip: a bull, at once, of as many as the counter says');
  for (const [k, ax, s] of [
    ['ArrowRight', 'x', 1],
    ['ArrowDown', 'z', 1],
    ['ArrowLeft', 'x', -1],
    ['ArrowUp', 'z', -1],
  ]) {
    const a = await state();
    await p.keyboard.down(k);
    await sleep(350);
    await p.keyboard.up(k);
    const c = await state();
    assert.ok((c[ax] - a[ax]) * s > 2, `${k}: ${c[ax] - a[ax]}`);
  }
  ok('all four arrows run');
  await open('?play&empty&n=150');
  for (const [k, kind, deed] of [
    ['1', 0, 'charge'],
    ['2', 1, 'strike'],
    ['3', 2, 'flap'],
  ]) {
    await p.keyboard.press(k);
    await p.keyboard.down('ArrowRight');
    await p.keyboard.down('Space');
    await sleep(900);
    let s = await state();
    assert.equal(s.kind, kind, `key ${k}`);
    await p.keyboard.press('x');
    await sleep(700);
    s = await state();
    assert.ok(s.st.deeds > kind, `X as ${kind}: ${JSON.stringify(s.st)}`);
    assert.ok(s.log.includes(deed) && s.log.includes('stand') && s.log.includes('form'), `sound: ${s.log}`);
    await sleep(kind === 2 ? 1600 : 300);
    await p.keyboard.up('ArrowRight');
    await p.keyboard.up('Space');
    await sleep(300);
    s = await state();
    assert.equal(s.on, false);
    assert.ok(s.log.includes('pour'));
    await p.keyboard.down('ArrowLeft');
    await sleep(900);
    await p.keyboard.up('ArrowLeft');
  }
  ok('every number, Space and X: each beast, its deed, and each of them sounds');
  await p.keyboard.down('Space');
  await sleep(1200);
  await p.keyboard.press('1');
  await sleep(900);
  assert.equal((await state()).kind, 0, 'another beast while standing');
  const tile = () => p.locator('.deed').getAttribute('data-act');
  await sleep(150);
  assert.equal(await tile(), 'baa', 'a bull that stands says baa, anywhere');
  await p.keyboard.press('x');
  await sleep(200);
  assert.ok((await state()).log.slice(-6).includes('echo'), 'nobody about: the mountains answer');
  await p.keyboard.up('Space');
  ok('another beast without letting go; X standing with nobody near is a baa, and the mountains answer');
  for (const [n, face, big] of [
    [120, 'laugh', false],
    [190, 'unsure', false],
    [270, 'terror', true],
  ]) {
    await open(`?play&n=${n}`);
    await G(() => {
      const { g } = __sheep;
      g.packs[0].w.forEach((w, i) => Object.assign(w, { x: g.p.x + 18 + i * 3, z: g.p.z - 6 + i * 4, st: 'here' }));
      g.packs[0].home = { x: g.p.x + 20, z: g.p.z };
    });
    await p.keyboard.down('Space');
    await sleep(850);
    assert.equal(await p.locator('.dns-mind').first().getAttribute('data-t'), face, `with ${n}`);
    assert.equal(await tile(), 'baa');
    await p.keyboard.press('x');
    await sleep(150);
    assert.ok((await state()).log.includes('baa'), 'X does what the tile says');
    assert.match(await p.locator('.dns-word').textContent(), /BAA/, 'the baa first, whatever comes of it');
    await sleep(1300);
    const w = await p.locator('.dns-word').textContent();
    assert.ok(big ? !/Too small/.test(w) : w === `Too small: ${n} of 240`, w);
    await p.keyboard.up('Space');
  }
  ok('the wolves laugh, are unsure, are terrified; X before them is the baa, and after it how many are missing');
  await open('?play&empty&n=150');
  await p.keyboard.press('p');
  assert.equal((await state()).screen, 'pause');
  const x = (await state()).x;
  await sleep(300);
  assert.equal((await state()).x, x);
  assert.equal(await p.locator('a[href="/"]').count(), 1, 'the way back is a plain link');
  /** after the button: is it that screen, and does an arrow still move her? */
  const lives = async (what) => {
    await sleep(1000);
    assert.equal((await state()).screen, 'play', what);
    const a = (await state()).x;
    await p.keyboard.down('ArrowLeft');
    await sleep(500);
    await p.keyboard.up('ArrowLeft');
    assert.ok((await state()).x < a - 2, `${what}: the arrow is dead`);
  };
  /** every button of the card that is open now, each on a card opened afresh; none may be left out */
  const card = async (openIt, what) => {
    await openIt();
    const all = await p.locator('[data-menu] button, [data-menu] a').allTextContents(),
      left = new Set(all);
    for (const [name, f] of Object.entries(what)) {
      const b = p.locator('[data-menu] button, [data-menu] a').filter({ hasText: name });
      assert.equal(await b.count(), 1, `${name} in ${all}`);
      left.delete((await b.textContent()) ?? '');
      await f(b, name);
      await openIt();
    }
    assert.deepEqual([...left], [], 'a button nobody tried');
  };
  const turn = async (b) => {
    const was = await b.textContent();
    await b.click();
    await sleep(100);
    assert.notEqual(await b.textContent(), was);
    await b.click();
    await sleep(100);
    assert.equal(await b.textContent(), was);
  };
  let field = '?play&empty&n=150';
  const home = async (b) => {
    assert.equal(await b.getAttribute('href'), '/');
    await b.click();
    await p.waitForURL((u) => u.pathname === '/');
    await open(field);
  };
  await card(
    async () => {
      if ((await state()).screen !== 'pause') await p.keyboard.press('Escape');
      assert.equal((await state()).screen, 'pause');
    },
    {
      Resume: async (b, n) => {
        await b.click();
        await lives(n);
      },
      Restart: async (b, n) => {
        await b.click();
        assert.ok((await G(() => __sheep.g.time)) < 0.5);
        await lives(n);
      },
      Sound: turn,
      'Shaking picture': turn,
      'Back to the arcade': home,
    },
  );
  ok('pause: every button does what it says');
  // ---- the end: at the gate, and nowhere else ----
  const toGate = async () => {
    if ((await state()).screen === 'done') return;
    await G(() => {
      const { g } = __sheep;
      g.packs = [];
      if (!g.done) {
        g.bells[0].rung = g.bells[1].rung = true;
        Object.assign(g.bells[2], { x: g.p.x, z: g.p.z });
      }
    });
    await sleep(2200);
    assert.equal((await state()).screen, 'play', 'no card in the middle of play');
    await G(() => {
      const { g } = __sheep;
      Object.assign(g.p, { x: 92, z: g.f.gate.z });
    });
    await p.keyboard.down('ArrowRight');
    await p.waitForSelector('main[data-screen="done"]', { timeout: 14000 });
    await p.keyboard.up('ArrowRight');
  };
  // the whole meadow, with the wolves gone home
  field = '?play&n=150';
  await open(field);
  await card(toGate, {
    'Stay in the meadow': async (b, n) => {
      await b.click();
      await lives(n);
      await sleep(3000);
      assert.equal((await state()).screen, 'play', 'and she stays');
    },
    'Once more from the start': async (b, n) => {
      await b.click();
      assert.ok((await G(() => __sheep.g.time)) < 0.5);
      await sleep(200);
      assert.equal(await p.locator('.dns-bells .dns-bell.on').count(), 0);
      await lives(n);
    },
    'Back to the arcade': home,
  });
  // the same by keys: Space on the first button
  await p.keyboard.press('Space');
  await lives('Space on Stay');
  ok('the gate: every button does what it says, and the card comes again when she comes back');
  await open();
  await p.locator('[data-menu] a').click();
  await p.waitForURL((u) => u.pathname === '/');
  ok('the title leads back to the arcade');
  await open('?bot=good');
  // in every picture of a whole round: nothing lies over the counter, the bells or the tiles, and the counter says who is with her
  await G(() => {
    const seen = (window.__seen = { frames: 0, over: {}, wrong: 0, marks: {} }),
      hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    let was = [];
    const look = () => {
      const fixed = ['.dns-n', '.dns-bells', '.dns-bar'].map((q) => [q, document.querySelector(q)?.getBoundingClientRect()]);
      for (const q of ['.dns-mind', '.dns-word', '.dns-boast', '.dns-need', '.dns-mark', '.dns-stray', '.dns-tip'])
        for (const e of document.querySelectorAll(q)) {
          if (+getComputedStyle(e).opacity < 0.05 || !e.offsetWidth) continue;
          seen.marks[q] = (seen.marks[q] ?? 0) + 1;
          const r = e.getBoundingClientRect();
          for (const [n, f] of fixed) if (f && hit(r, f)) seen.over[`${q} over ${n}`] = (seen.over[`${q} over ${n}`] ?? 0) + 1;
        }
      // the counter is written every 60 ms: it must be a number that was true a moment ago
      was = [...was, __sheep.g.count].slice(-20);
      if (!was.includes(Number(document.querySelector('.dns-num')?.textContent))) seen.wrong++;
      seen.frames++;
      if (!__sheep.g.at) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await p.waitForFunction(() => __sheep.g.at, null, { timeout: 120000 });
  const seen = await G(() => window.__seen);
  assert.ok(seen.frames > 300 && seen.marks['.dns-mind'] && seen.marks['.dns-word'], JSON.stringify(seen));
  assert.deepEqual([seen.over, seen.wrong], [{}, 0], JSON.stringify(seen));
  ok(`nothing over the counter, the bells and the tiles in ${seen.frames} pictures`);
  await sleep(300);
  assert.equal(await p.locator('.dns-bells .dns-bell.on').count(), 3);
  ok('a whole round to the third bell and the gate');
  await open('?webgl&play&empty&n=300');
  assert.equal(await G(() => __sheep.scene.backend), 'webgl2');
  await p.keyboard.down('Space');
  await sleep(900);
  assert.ok((await state()).on);
  await p.keyboard.up('Space');
  ok('WebGL 2');
  assert.deepEqual(bad, [], 'errors on the page');
  console.log('all fine');
} catch (e) {
  await p.screenshot({ path: '.checks/sheep-fail.jpg', type: 'jpeg' }).catch(() => 0);
  console.error(e, bad);
  process.exitCode = 1;
} finally {
  await b.close();
}
