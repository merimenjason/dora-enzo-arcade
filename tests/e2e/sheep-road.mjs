// Definitely Not Sheep, the road: title, places, end cards, shop, pause, save, in a real browser. The bot plays, the keys and clicks
// are real. BASE_URL=http://localhost:3115 node tests/e2e/sheep-road.mjs
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const URL = `${process.env.BASE_URL ?? 'http://localhost:3115'}/definitely-not-sheep`,
  /** FROM=6: only from there on */ FROM = Number(process.env.FROM ?? 1),
  b = await chromium.launch({ channel: 'chromium', headless: true, args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu'] }),
  p = await b.newPage({ viewport: { width: 1280, height: 800 } }),
  bad = [];
p.on('pageerror', (e) => bad.push(e.message));
p.on('console', (m) => m.type() === 'error' && bad.push(m.text()));
const G = (f, a) => p.evaluate(f, a),
  ok = (t) => console.log('ok', t),
  open = async (q = '') => {
    await p.goto(URL + q);
    await p.waitForSelector('main[data-ready="true"]', { timeout: 90000 });
  },
  kept = () => G(() => JSON.parse(localStorage.getItem('definitely-not-sheep-1') ?? '{}')),
  put = (s) => G((t) => localStorage.setItem('definitely-not-sheep-1', t), s),
  main = (s) => p.waitForSelector(`main[data-screen="${s}"]`, { timeout: 150000 }),
  /** no word on the screen is one nobody has written */
  clean = async (where) => {
    const t = await p.locator('main').innerText();
    assert.ok(!/undefined|NaN|\[object|\bnull\b|Infinity/.test(t), `${where}: ${t}`);
    const out = await G(() => [...document.querySelectorAll('[data-menu] button, [data-menu] a, [data-menu] li, [data-menu] h2')].filter((e) => e.getBoundingClientRect().height && (e.getBoundingClientRect().bottom > innerHeight || e.getBoundingClientRect().top < 0 || e.getBoundingClientRect().right > innerWidth)).map((e) => e.textContent));
    assert.deepEqual(out, [], `${where}: does not fit on the screen`);
    for (const e of await p.locator('button:visible, h2:visible, .dns-road span:visible').allInnerTexts()) assert.ok(e.trim() && !/:\s*$|^\s*:/.test(e.trim()), `${where}: an empty name (${e})`);
  },
  /** is this thing really in the picture? With it and without it: the two must differ. (what the rules know and nobody has drawn is
   *  the fault this looks for) */
  drawn = async (what, get) => {
    const shot = async (on) => {
      await G(
        ([get, on]) => {
          const o = new Function('S', `return ${get}`)(__sheep.scene);
          o.traverse((m) => (on ? m.layers.set(0) : m.layers.set(7)));
          for (let i = 0; i < 3; i++) __sheep.draw(1e-4);
        },
        [get, on],
      );
      await p.waitForTimeout(80);
      return (await p.screenshot({ type: 'png' })).toString('base64');
    };
    const A = await shot(true),
      B = await shot(false);
    await shot(true);
    const n = await G(
      async ([A, B]) => {
        const read = async (s) => {
            const i = await createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob()),
              c = new OffscreenCanvas(i.width, i.height).getContext('2d');
            c.drawImage(i, 0, 0);
            return c.getImageData(0, 0, i.width, i.height).data;
          },
          a = await read(A),
          b = await read(B);
        let n = 0;
        for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 40) n++;
        return n;
      },
      [A, B],
    );
    assert.ok(n > 700, `${what} is not in the picture (${n} pixels)`);
    ok(`${what} is really there: ${n} pixels`);
  },
  /** whatever has a number or a voice in this place, seen on the way the player comes: by the card before it */
  there = async (id) => {
    const run = (until, n = 0, most = 9000) => G(([u, n, m]) => __sheep.auto(u, n, m), [until, n, most]);
    await G(() => {
      __sheep.manual = true;
      __sheep.bot('casual');
    });
    // (all of them once stood on ground so low that they were taken for those who are not here yet)
    await run('', 30);
    await drawn(`the flock of place ${id}`, '({ traverse: (f) => [S.near.mesh, S.far.mesh].forEach(f) })');
    if (id === 6) {
      const got = new Set();
      for (let i = 0; i < 900 && got.size < 4; i++) {
        await run('', 20);
        const L = await G(() => {
          __sheep.draw();
          return __sheep.g.siege.E.map((e, i) => ({ i, kind: e.kind, on: e.st === 'come' || e.st === 'work', p: __sheep.scene.spot(e.x, 5, e.z) }));
        });
        for (const e of L)
          if (e.on && !got.has(e.kind) && e.p.every((v) => v > 0.15 && v < 0.8)) {
            got.add(e.kind);
            await drawn(['the ram', 'the shields', 'the sling', 'the present'][e.kind] ?? `engine ${e.kind}`, `S.set.war.toys.find((q) => q.i === ${e.i}).o`);
          }
      }
      assert.equal(got.size, 4, `only ${[...got]} came by`);
    }
    if (id === 7) {
      await run('rise', 100);
      await drawn('the one below', 'S.set.ice.beast');
    }
    if (id === 10) {
      await run('howl', 40);
      await drawn('what lay on the hill', 'S.high.many.mesh');
      await run('woof', 40);
      await drawn('the first of them', 'S.high.first.root');
      await run('away', 90);
      await drawn('everybody in one', 'S.high.many.mesh');
      for (const i of [9, 7, 6, 1]) {
        await run(`cloud${i}`, 120);
        await drawn(`place ${i} from above`, 'S.place.root');
      }
    }
    await G(() => {
      __sheep.manual = false;
    });
  },
  /** the bot to the end card, faster than life */
  through = async () => {
    await G(() => {
      __sheep.manual = true;
      __sheep.bot('good');
      __sheep.auto('gate', 0, 60 * 420);
      __sheep.manual = false;
    });
    await main('done');
  };
try {
  await open();
  assert.equal(await p.locator('.dns-road').count(), 0, 'a first visit sees Start and nothing else');
  await p.getByRole('button', { name: 'Start' }).click();
  await main('play');
  assert.equal(await G(() => __sheep.g.place.id), 1);
  assert.equal(await G(() => __sheep.g.count), 120);
  ok('Start leads straight into place 1 with 120 sheep');
  assert.equal(await p.locator('.dns-tip').textContent(), 'Hold Space');
  await p.keyboard.down('Space');
  await p.waitForFunction(() => __sheep.g.b.on && __sheep.g.b.t >= __sheep.g.b.T, null, { timeout: 5000 });
  assert.ok(await G(() => __sheep.g.time < 20));
  await p.keyboard.press('2');
  assert.equal(await G(() => __sheep.g.kind), 0, 'the snake is not here yet');
  await p.keyboard.down('ArrowRight');
  await p.keyboard.press('x');
  await p.waitForFunction(() => __sheep.g.f.doors[0].open, null, { timeout: 8000 });
  await p.keyboard.up('ArrowRight');
  await p.keyboard.up('Space');
  ok('Space, X: the first door is open');
  await p.keyboard.press('Escape');
  await main('pause');
  await clean('pause');
  await p.getByRole('button', { name: 'Shaking picture: on' }).click();
  await p.getByRole('button', { name: 'Sound: on' }).click();
  assert.deepEqual([(await kept()).shake, (await kept()).sound], [false, false]);
  await p.getByRole('button', { name: 'Restart this place' }).click();
  await main('play');
  assert.equal(await G(() => __sheep.g.f.doors[0].open), false);
  ok('pause: shaking, sound, restart');
  const built = await G(() => __sheep.built);
  for (let i = FROM; i <= built; i++) {
    await put(JSON.stringify({ far: i, from: [0, 120], wool: 0 }));
    await open(`?bot=good${i > 1 ? `&n=${[0, 0, 215, 400, 570, 720, 850, 1000, 1150, 1300, 1500][i]}` : ''}`);
    // a bot needs no title
    await main('play');
    await clean(`place ${i}`);
    await through();
    await clean(`the card of ${i}`);
    const n = await G(() => __sheep.g.count);
    assert.match(await p.locator('.dns-big').textContent(), new RegExp(i === 10 ? `^ *${n} sheep` : `^ *${n} came with you`));
    const s = await kept();
    assert.equal(s.far, Math.min(10, i + 1));
    assert.ok((s.from[i + 1] ?? s.from[1]) >= n && s.wool === Object.values(s.paid[i]).reduce((x, y) => x + y, 0) && s.wool > 0, JSON.stringify(s));
    ok(`place ${i}: to its end, with ${n}, kept`);
    if (i === 1) {
      // what one buys is seen on the beast behind the card at once, and Enter goes on all the same
      await p.locator('.dns-ware', { hasText: 'Straw hat' }).click();
      await p.waitForFunction(() => __sheep.g.b.on && __sheep.g.gear.hat === 1, null, { timeout: 4000 });
      assert.equal(await p.locator('.dns-ware', { hasText: 'Straw hat' }).locator('em').textContent(), 'Take off');
      await p.waitForTimeout(900);
      await p.screenshot({ path: '.checks/sheep-hat.jpg', type: 'jpeg', quality: 88 });
      assert.match(await p.locator('[data-first]').textContent(), /^Next: 2 /);
      await p.keyboard.press('Enter');
    } else if (i < built) await p.locator('[data-first]').click();
    if (i < built) {
      await main('wait');
      await main('play');
      assert.equal(await G(() => __sheep.g.place.id), i + 1);
      assert.equal(await G(() => __sheep.g.count), s.from[i + 1]);
      await clean(`place ${i + 1}`);
      ok(`straight on to place ${i + 1}`);
      await there(i + 1);
    }
  }
  // the title over every place one can have come to
  for (let i = 2; i <= built; i++) {
    await put(JSON.stringify({ far: i, from: [0, 120], wool: 40, hid: Array.from({ length: i }, (_, k) => (k ? 20 : 0)) }));
    await open();
    await p.waitForTimeout(250);
    await clean(`the title over ${i}`);
    assert.deepEqual(bad, [], `errors behind the title over ${i}`);
  }
  ok('the title over every place');
  // the shop
  await put(JSON.stringify({ far: 3, from: [0, 120, 231, 420], wool: 30, hid: [0, 24] }));
  await open();
  await clean('the title');
  assert.match(await p.locator('[data-first]').textContent(), /Go on: 3/);
  await p.locator('.dns-ware', { hasText: 'Brass horns' }).click();
  assert.deepEqual([(await kept()).got, (await kept()).wool], [['horns'], 5]);
  // before and after, in the number on the next door
  assert.match(await p.locator('.dns-change').textContent(), /470 *376/);
  assert.match(await p.locator('.dns-road button').first().textContent(), /24 in the thorns: bring the snake/);
  await p.screenshot({ path: '.checks/sheep-title.jpg', type: 'jpeg', quality: 88 });
  await p.locator('.dns-ware', { hasText: 'Bell collar' }).click({ force: true });
  assert.equal((await kept()).wool, 5);
  assert.match(await p.locator('.dns-ware', { hasText: 'Bell collar' }).locator('em').textContent(), /^ *40$/, 'the price, not what is missing');
  await p.locator('.dns-road button').first().click();
  await main('play');
  assert.equal(await G(() => __sheep.g.gear.horns), true);
  assert.equal(await p.locator('.dns-wool').textContent(), '5', 'the whole purse, never 0');
  await p.keyboard.press('2');
  await p.waitForTimeout(60);
  assert.equal(await G(() => __sheep.g.kind), 1, 'she brings the snake to where she had none');
  ok('the shop: bought, worn, and what is too dear stays');
  // Up and Space is still the way on: on a first title, and on one with places and wares
  for (const save of ['', JSON.stringify({ far: 3, from: [0, 120, 231, 420], wool: 30, hid: [0, 24] })]) {
    await put(save);
    await open();
    for (const k of ['ArrowUp', 'ArrowUp', 'w']) await p.keyboard.press(k);
    assert.ok(await G(() => document.activeElement.hasAttribute('data-first')), 'Up leads away from the main button');
    await p.keyboard.press('Space');
    await main('play');
    assert.match(p.url(), /definitely-not-sheep/);
  }
  ok('Up, then Space: on with the game, never out of it');
  for (const t of ['{', '[]', 'null', '{"far":"x","from":{},"wool":-5,"got":[1,"nope"],"paid":7,"hid":"no","hat":9}']) {
    await put(t);
    await open();
    assert.ok(await p.getByRole('button', { name: 'Start' }).isEnabled());
  }
  ok('a damaged save starts fresh');
  assert.deepEqual(bad, [], 'errors on the page');
  console.log('all fine');
} catch (e) {
  await p.screenshot({ path: '.checks/sheep-road-fail.jpg', type: 'jpeg' }).catch(() => 0);
  console.error(e, bad);
  process.exitCode = 1;
} finally {
  await b.close();
}
