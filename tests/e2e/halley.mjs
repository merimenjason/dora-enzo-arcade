// Halley's Backhand in a real browser with real keys: the title, all eight movement keys, a serve, a smash, a dive, a brace, the
// pause menu and its settings, a match won and its replay, the shelf, a match lost, the last match and the ending, the save after
// a reload and a broken one, the WebGL 2 picture, readable text, no errors. BASE_URL (default http://localhost:3000), OUT for pictures.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const BASE = process.env.BASE_URL ?? 'http://localhost:3000',
  OUT = process.env.OUT;
if (OUT) mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({
    args: [
      '--mute-audio',
      '--use-angle=metal',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--enable-unsafe-webgpu',
    ],
  }),
  ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }),
  p = await ctx.newPage(),
  errs = [];
p.on('pageerror', (e) => errs.push(e.message));
p.on('console', (m) => {
  if (m.type() === 'error') errs.push(m.text().slice(0, 300));
});
let n = 0;
const ok = (v, m) => {
    assert.ok(v, m);
    n++;
  },
  shot = async (k) => {
    if (OUT)
      await p.screenshot({
        path: `${OUT}/${k}.jpg`,
        type: 'jpeg',
        quality: 85,
      });
  };
const H = (f, a) =>
    p.evaluate(`(${f})(window.__halley, ${JSON.stringify(a ?? null)})`),
  screen = () => H((h) => h.screen),
  until = (f, ms = 20000) =>
    p.waitForFunction(`(${f})(window.__halley)`, null, {
      timeout: ms,
      polling: 'raf',
    });
const open = async (q = '') => {
    await p.goto(`${BASE}/halleys-backhand${q}`);
    await p.waitForSelector('main[data-ready="true"]', { timeout: 90000 });
    await p.waitForTimeout(400);
  },
  key = async (k, ms = 500) => {
    await p.waitForTimeout(ms);
    await p.keyboard.press(k);
    await p.waitForTimeout(80);
  },
  focus = () => p.evaluate(() => document.activeElement?.textContent ?? ''),
  keep = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem('halleys-backhand-1')));
/** every piece of text in a panel: at least 16 px, and at least 4.5 to 1 against what is behind it */
const readable = async (where) => {
  const bad = await p.evaluate(() => {
    const lum = (c) => {
        const [r, g, k] = c.map((v) => {
          v /= 255;
          return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * k;
      },
      rgb = (s) => (s.match(/[\d.]+/g) ?? []).map(Number),
      out = [];
    for (const el of document.querySelectorAll('main.hb *')) {
      const own = [...el.childNodes].some(
        (c) => c.nodeType === 3 && c.textContent.trim(),
      );
      if (!own || !el.getClientRects().length || el.closest('.hb-pop,.hb-name'))
        continue;
      const s = getComputedStyle(el);
      let bg = [13, 17, 24];
      for (let q = el; q; q = q.parentElement) {
        const c = rgb(getComputedStyle(q).backgroundColor);
        if (c.length === 3 || c[3] > 0.6) {
          bg = c.slice(0, 3);
          break;
        }
      }
      const a = lum(rgb(s.color).slice(0, 3)),
        z = lum(bg),
        r = (Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05);
      if (parseFloat(s.fontSize) < 16 || r < 4.5)
        out.push(
          `${el.textContent.trim().slice(0, 24)} ${s.fontSize} ${r.toFixed(1)}`,
        );
    }
    return out;
  });
  ok(!bad.length, `${where}: hard to read: ${bad.join(' | ')}`);
};
try {
  // ---- Start works long before the picture is ready: a card says who, and how far it is ----
  await p.goto(`${BASE}/halleys-backhand`);
  await p.waitForFunction(() => window.__halley);
  await p.keyboard.press('Enter');
  await p.waitForSelector('main[data-screen="wait"]', { timeout: 5000 });
  ok(
    (await p.isVisible('.hb-load >> text=GULP')) &&
      (await p.isVisible('.hb-load .hb-bar')),
    'Start pressed at once shows who is next and how far it is',
  );
  await until((h) => h.screen === 'play', 30000);
  ok(
    (await H((h) => h.g.who)) === 0 && (await H((h) => h.g.state)) === 'serve',
    'and the match begins by itself',
  );
  // ---- Start is seen before the scripts have come: a press then, by key or by mouse, still counts ----
  for (const how of ['key', 'click']) {
    await p.route('**/*.{js,ts,tsx}*', async (r) => {
      await new Promise((k) => setTimeout(k, 1500));
      await r.continue().catch(() => {});
    });
    await p.goto(`${BASE}/halleys-backhand`, { waitUntil: 'commit' });
    await p.waitForSelector('[data-first]');
    const before = await p.evaluate(() => !window.__halley);
    if (how === 'key') await p.keyboard.press('Enter');
    else await p.click('[data-first]', { noWaitAfter: true });
    await p.unrouteAll({ behavior: 'ignoreErrors' });
    await p.waitForFunction(() => window.__halley, null, { timeout: 60000 });
    await until((h) => h.screen === 'play', 40000);
    ok(before, `a ${how} before the scripts are there starts the match`);
  }
  // ---- the title: Start is lit, one key begins ----
  await open();
  ok((await screen()) === 'title', 'opens on the title');
  await readable('title');
  await shot('title');
  ok((await focus()) === 'Start', 'Start is lit');
  ok(
    (await p.getAttribute('a.hb-btn', 'href')) === '/',
    'the way back is a plain link',
  );
  await key('Space');
  await until((h) => h.screen === 'play', 30000);
  ok(true, 'one key starts a match');
  await until((h) => h.g.state === 'serve');
  await p.waitForTimeout(700);
  ok(await p.isVisible('.hb-key'), 'the serve says SPACE');
  await key('Space', 0);
  await until((h) => h.g.state === 'rally');
  ok(true, 'Space serves');
  // ---- all eight movement keys ----
  for (const [k, x, z] of [
    ['ArrowRight', 1, 0],
    ['ArrowDown', 0, 1],
    ['ArrowLeft', -1, 0],
    ['ArrowUp', 0, -1],
    ['d', 1, 0],
    ['s', 0, 1],
    ['a', -1, 0],
    ['w', 0, -1],
  ]) {
    await H((h) => {
      h.manual = true;
      h.step(1);
      // before her own serve: with a comet on its way and the ring near, arrows aim
      Object.assign(h.g.p, { x: 0, z: 5, st: 'run', kz: 0, set: false });
      Object.assign(h.g.b, { f: null, hold: null });
      Object.assign(h.g, { state: 'serve', side: 0, st: 0 });
      h.manual = false;
    });
    await p.keyboard.down(k);
    await p.waitForTimeout(140);
    const q = await H((h) => ({ x: h.g.p.x, z: h.g.p.z }));
    await p.keyboard.up(k);
    ok(
      x
        ? Math.sign(q.x) === x && Math.abs(q.x) > 0.2
        : Math.sign(q.z - 5) === z && Math.abs(q.z - 5) > 0.2,
      `${k} moves her (${q.x.toFixed(2)}, ${q.z.toFixed(2)})`,
    );
  }
  // ---- smash, low smash, dive, brace: each with the real key ----
  const feed = async (o) => {
    await H((h, w) => h.fetch(w), o.who ?? 0);
    return H((h, q) => {
      h.manual = true;
      h.begin(q.who ?? 0);
      const g = h.g;
      g.state = 'rally';
      g.hits = 6;
      g.heat = 6;
      g.stats.high = 1;
      Object.assign(g.p, { x: q.px ?? 0, z: 5.4, st: 'run' });
      Object.assign(g.b, {
        x: 0,
        y: 3,
        z: -5,
        hold: null,
        vis: true,
        f: {
          by: 1,
          kind: q.kind ?? 'plain',
          x0: 0,
          y0: 1,
          z0: -5,
          x1: q.x ?? 0,
          y1: 0.8,
          z1: 5.4,
          T: q.T ?? 1.3,
          t: 0,
          h: 3,
          at: g.time,
          high: !!q.high,
          gold: false,
          dark: false,
          out: false,
          mate: false,
          bend: 0,
          sink: false,
          burst: false,
          doom: false,
          spoilt: false,
          far: !!q.far,
          ax: 0,
          az: 0,
        },
      });
      h.manual = false;
    }, o);
  };
  await feed({ high: true, kind: 'lob' });
  await key('Space', 300);
  ok(await H((h) => h.g.p.smash), 'Space under a high ball calls the smash');
  await until((h) => h.g.b.f?.by === 0);
  ok((await H((h) => h.g.b.f.kind)) === 'smash', 'and it is one');
  await shot('smash');
  // in the very first match a wrong Space costs nothing
  await feed({});
  await H((h) => {
    h.g.stats.smash = 0;
  });
  await key('Space', 300);
  ok(
    !(await H((h) => h.g.p.smash)),
    'a newcomer cannot smash a low one by mistake',
  );
  await feed({ who: 1 });
  await key('Space', 300);
  await until((h) => h.g.b.f?.by === 0);
  ok(
    (await H((h) => h.g.b.f.kind)) === 'flub',
    'smashing a low one goes wrong',
  );
  ok(await p.isVisible('text=TOO LOW TO SMASH'), 'and says so');
  await feed({ px: -1.2, x: 3.4, T: 1.1 });
  await p.keyboard.down('ArrowRight');
  await p.waitForTimeout(100);
  await p.keyboard.press('Space');
  await until((h) => h.g.stats.dive > 0 || h.g.state !== 'rally');
  ok(
    (await H((h) => h.g.stats.dive)) === 1,
    'Space away from the ring is a dive',
  );
  await shot('dive');
  await p.keyboard.up('ArrowRight');
  await until((h) => h.g.b.f?.by === 0 || h.g.state !== 'rally');
  ok((await H((h) => h.g.state)) === 'rally', 'and it gets there');
  await feed({ kind: 'heavy', who: 6 });
  await until((h) => h.g.b.f && h.g.b.f.T - h.g.b.f.t < 0.3);
  await p.keyboard.press('Space');
  await until((h) => h.g.p.brace || h.g.b.hold);
  await until((h) => h.g.b.hold?.who === 0);
  ok(await H((h) => h.g.b.hold.brace), 'Space late holds a heavy one');
  await shot('brace');
  // ---- within reach the arrows only aim: she stays, and the mark goes with the arrow ----
  const mark = () =>
      H((h) => ({
        x: h.scene.aimAt.x,
        z: h.scene.aimAt.z,
        o: h.scene.aimAt.o,
      })),
    home = { x: 0, T: 3.4 };
  await feed(home);
  await until((h) => h.g.p.set);
  await p.waitForTimeout(200);
  const m0 = await mark();
  ok(m0.o > 0.8 && Math.abs(m0.x) < 0.5, 'the mark lies in the middle');
  await p.keyboard.down('ArrowRight');
  await p.waitForTimeout(600);
  const m1 = await mark(),
    a1 = await H((h) => h.g.p.x);
  await p.keyboard.up('ArrowRight');
  await p.waitForTimeout(600);
  const m2 = await mark();
  ok(
    m1.x > m0.x + 1 && Math.abs(a1) < 0.6,
    `Right moves the mark, not her (${m1.x.toFixed(1)}, ${a1.toFixed(1)})`,
  );
  ok(Math.abs(m2.x - m1.x) < 0.3, 'and let go it stays where she put it');
  await key('ArrowUp', 600);
  const m3 = await mark();
  ok(
    Math.abs(m3.x) < 0.5 && m3.z < m0.z + 0.2,
    `Up brings it back to the middle, deep (${JSON.stringify([m0, m2, m3])})`,
  );
  // ---- one that only a dive reaches says so at once ----
  await feed({ who: 1, x: 3.6, px: -2, T: 1.4, far: true });
  await p.waitForTimeout(120);
  ok(
    /space\s*dive/i.test((await p.textContent('.hb-at')) ?? ''),
    'too far for legs: SPACE DIVE is there from his hit on',
  );
  await p.keyboard.press('Space');
  await p.keyboard.down('ArrowLeft');
  await until((h) => h.g.b.f?.by === 0 || h.g.state !== 'rally');
  await p.keyboard.up('ArrowLeft');
  ok(
    (await H((h) => h.g.state)) === 'rally',
    'and an arrow after Space does not spoil it',
  );
  await feed(home);
  await until((h) => h.g.p.set);
  await p.keyboard.down('ArrowDown');
  await until((h) => h.g.b.f?.by === 0 || h.g.state !== 'rally');
  const short = await H((h) => [h.g.state, h.g.b.f?.z1]);
  await p.keyboard.up('ArrowDown');
  ok(
    short[0] === 'rally' && short[1] > -4,
    `Down held all the way is a short one (${short[1]?.toFixed(1)})`,
  );
  // ---- his last saves are there to see, and one goes out with each ----
  await H((h) => h.fetch(1));
  await H((h) => {
    h.manual = true;
    h.begin(1);
    h.g.guts = h.g.guts0 = 2;
    h.g.score[1] = 3;
    h.bot('good');
    h.manual = false;
  });
  await p.waitForTimeout(250);
  ok(
    (await p.locator('.hb-saves i.on').count()) === 2,
    'two saves stand beside his name',
  );
  await p.waitForSelector('.hb-call >> text=LAST-DITCH SAVE', {
    timeout: 40000,
  });
  ok(
    (await p.locator('.hb-saves i.on').count()) ===
      (await H((h) => h.g.guts)) &&
      (await p.locator('.hb-saves i.gone').count()) > 0,
    'a save is called one, and its shield goes out',
  );
  await shot('save');
  // ---- match point is said at the top, away from his face ----
  await H((h) => h.fetch(1));
  await H((h) => {
    h.manual = true;
    h.begin(1);
    h.g.score[0] = h.g.need - 1;
    const n = h.g.points.length;
    for (let i = 0; i < 60 * 90 && h.g.points.length === n; i++)
      h.step(1, { hit: h.g.state === 'serve' });
    for (let i = 0; i < 600 && h.g.state !== 'serve'; i++) h.step(1);
    h.manual = false;
  });
  const call = p.locator('.hb-call >> text=MATCH POINT');
  await call.waitFor({ timeout: 3000 }).catch(() => {});
  const box = await call.boundingBox().catch(() => null);
  ok(box && box.y + box.height < 180, 'MATCH POINT stands under the score');
  // ---- pause and everything on it ----
  await p.waitForTimeout(500);
  const before = await H((h) => h.save.coins + h.g.won);
  await key('Escape', 0);
  ok((await screen()) === 'pause', 'Esc pauses');
  ok(
    (await p.isVisible('.hb-keys >> text=Arrows')) &&
      (await p.isVisible('.hb-keys >> text=Space')),
    'the keys are written there',
  );
  ok(
    (await p.locator('.hb-purse b').first().textContent()) === `${before}`,
    'and the coins are the same as in play',
  );
  await readable('pause');
  await shot('pause');
  const t0 = await H((h) => h.g.tick);
  await p.waitForTimeout(250);
  ok((await H((h) => h.g.tick)) === t0, 'and time stops');
  ok((await focus()) === 'Resume', 'Resume is lit');
  await p.click('text=Sound: on');
  ok(
    (await p.isVisible('text=Sound: off')) && !(await keep()).sound,
    'sound goes off and is kept',
  );
  await p.click('text=Settings');
  await readable('settings');
  ok(await p.isVisible('.hb-keys >> text=Arrows'), 'the keys again');
  for (const [a, z] of [
    ['Sound: off', 'Sound: on'],
    ['Music: on', 'Music: off'],
    ['Shake and flashes: full', 'Shake and flashes: less'],
    ['Hints: on', 'Hints: off'],
  ]) {
    await p.click(`text=${a}`);
    ok(await p.isVisible(`text=${z}`), z);
  }
  await p.click('text=Done');
  ok((await screen()) === 'pause', 'Done goes back to the pause');
  await key('Escape', 100);
  ok((await screen()) === 'play', 'Esc goes on');
  await key('p', 100);
  ok((await screen()) === 'pause', 'P pauses');
  await key('ArrowDown', 100);
  ok((await focus()) === 'Restart', 'arrows walk the menu');
  await key('Enter', 350);
  ok(
    (await screen()) === 'play' && (await H((h) => h.g.tick < 30)),
    'Restart starts over',
  );
  await key('m', 50);
  ok((await keep()).sound === false, 'M is the sound key');
  await key('m', 50);
  await p.evaluate(() => window.dispatchEvent(new Event('blur')));
  ok((await screen()) === 'pause', 'leaving the window pauses');
  // ---- his name stands there for the first two seconds: a pause then must not make it start again ----
  await H((h) => {
    h.begin(0);
  });
  await p.waitForTimeout(500);
  ok(
    await p.evaluate(() => {
      window.__name = document.querySelector('.hb-name');
      return !!window.__name;
    }),
    'his name is up at the start',
  );
  await key('Escape', 0);
  await p.waitForTimeout(300);
  await key('Escape', 0);
  ok(
    (await screen()) === 'play' &&
      (await p.evaluate(() => {
        const n = document.querySelector('.hb-name');
        return !n || n === window.__name;
      })),
    'and Resume does not start it again',
  );
  // ---- a match won, seen again, paid, spent ----
  await p.evaluate(() => localStorage.clear());
  await open('?seed=3');
  await key('Enter');
  await until((h) => h.screen === 'play', 30000);
  await H((h) => {
    h.manual = true;
    h.run('good');
    h.manual = false;
  });
  await until((h) => h.screen === 'replay', 8000);
  ok(true, 'the last point is shown again');
  await p.waitForTimeout(600);
  await shot('replay');
  await key('Space', 100);
  ok((await screen()) === 'card', 'one key goes on');
  await p.waitForTimeout(500);
  await readable('shelf');
  await shot('card');
  ok(
    (await p.locator('.hb-goods button').count()) === 8 &&
      (await p.locator('.hb-goods s').count()) === 8,
    'the whole shelf is there, with prices',
  );
  ok((await p.locator('.hb-line li').count()) === 9, 'and all nine rivals');
  const s1 = await keep();
  ok(s1.beaten === 1 && s1.coins > 100, 'the win and the coins are kept');
  ok(
    (await focus()).includes('BIG PAN') ||
      (await focus()).includes('SPRING BOOTS'),
    'something he can pay for is lit: ' + (await focus()),
  );
  ok(
    (await p.isVisible('text=beat STILTS')) ||
      (await p.isVisible('text=beat QUARRY')),
    'something locked is on show',
  );
  await key('Enter', 400);
  const s2 = await keep();
  ok(
    Object.keys(s2.kit).length === 1 && s2.coins < s1.coins,
    'bought with one key',
  );
  for (let i = 0; i < 8 && !(await focus()).startsWith('NEXT'); i++)
    await key('ArrowRight', 40);
  await key('Enter', 100);
  await until((h) => h.screen === 'play', 30000);
  ok(
    (await screen()) === 'play' && (await H((h) => h.g.who)) === 1,
    'NEXT is Stilts',
  );
  // ---- a match lost still pays, and says how he can be beaten ----
  await H((h) => {
    h.manual = true;
    for (let i = 0; i < 60 * 300 && h.g.state !== 'over'; i++)
      h.step(1, { hit: h.g.state === 'serve' });
    h.step(60);
    h.manual = false;
  });
  await until((h) => h.screen === 'card', 8000);
  ok(
    await p.isVisible('text=Watch where he runs'),
    'a loss says what to look for',
  );
  await readable('lost card');
  await shot('lost');
  const s3 = await keep();
  ok(
    s3.coins > s2.coins && s3.lost[1] === 1 && s3.beaten === 1,
    'and still pays',
  );
  // ---- reload: all of it is there ----
  await open();
  ok(
    JSON.stringify(await keep()) === JSON.stringify(s3),
    'the save is the same after a reload',
  );
  ok(await p.isVisible('text=Play STILTS'), 'the title knows where he was');
  await shot('title2');
  await p.click('.hb-road button >> nth=0');
  await until((h) => h.screen === 'play', 30000);
  ok(
    (await H((h) => h.g.who)) === 0 && (await screen()) === 'play',
    'a beaten rival can be played again',
  );
  await p.evaluate(() =>
    localStorage.setItem('halleys-backhand-1', '{"v":1,"coins":"lots","kit":7'),
  );
  await open();
  ok(
    (await p.isVisible('text=Start')) && (await screen()) === 'title',
    'a broken save starts fresh',
  );
  // ---- the last match and what comes after it ----
  await open('?beaten=8&kit=boots,pan,furnace,eye,hammer,enzo,tea,wind&seed=2');
  ok(await p.isVisible('text=Play HALLEY'), 'HALLEY is next');
  await key('Enter');
  await until((h) => h.screen === 'play', 30000);
  await H((h) => {
    h.manual = true;
    h.run('good');
    h.manual = false;
  });
  ok(
    (await H((h) => h.g.how)) === 'home',
    'it ends with the backhand returned',
  );
  await until((h) => h.g.state === 'over' && h.g.st > 3, 12000);
  ok(
    (await screen()) === 'play' &&
      (await p.evaluate(
        () => getComputedStyle(document.querySelector('.hb-score')).opacity,
      )) < 0.5,
    'the coloured moon is there by itself, with nothing before it',
  );
  await shot('moon');
  await key('Space', 100);
  await until((h) => h.screen === 'ending', 3000);
  await p.waitForTimeout(1200);
  await readable('ending');
  await shot('ending');
  ok((await keep()).done, 'and is kept');
  // ---- the second year ----
  ok((await focus()).includes('THE SECOND YEAR'), 'and what comes after her');
  await key('ArrowRight');
  await key('Enter', 400);
  ok(
    (await screen()) === 'title' &&
      (await p.isVisible('text=they have all learnt something')),
    'back to the title, changed',
  );
  await readable('title after her');
  await shot('title2');
  // (a press in the first third of a second of a screen does not count)
  await p.waitForTimeout(400);
  const from = Date.now();
  await key('Enter', 0);
  await until((h) => h.screen === 'play' && h.g.year === 2, 8000);
  ok(
    Date.now() - from < 4000,
    `the second year is there soon (${Date.now() - from} ms)`,
  );
  ok(
    await H((h) => h.g.year === 2 && h.g.who === 0 && h.g.pool.length === 2),
    'the second year begins with GULP, who has learnt something',
  );
  const y2 = await keep();
  ok(y2.year === 2 && y2.beaten === 0 && y2.kit.wind, 'the shelf is kept');
  await H((h) => {
    h.manual = true;
    h.run('good');
    h.manual = false;
  });
  await until((h) => h.screen === 'replay' || h.screen === 'card', 9000);
  if ((await screen()) === 'replay') await key('Space', 900);
  await until((h) => h.screen === 'card', 9000);
  await p.waitForTimeout(500);
  await readable('second year card');
  await shot('card2');
  ok(
    (await keep()).streak === 1 && (await p.isVisible('text=1 in a row')),
    'one in a row, on the card and in the save',
  );
  await open();
  ok(
    (await p.isVisible('text=1 in a row')) &&
      (await p.isVisible('text=Play STILTS')),
    'the streak is there after a reload',
  );
  await key('Enter', 400);
  await until((h) => h.g.state === 'rally' || h.g.state === 'serve', 9000);
  await shot('year2');
  await H((h) => {
    h.manual = true;
    for (let i = 0; i < 90000 && h.g.state !== 'over'; i++)
      h.step(1, { l: 0, r: 0, u: 0, d: 0, hit: h.g.state === 'serve' });
    h.manual = false;
  });
  await until((h) => h.screen === 'card', 9000);
  ok((await keep()).streak === 0, 'a match lost and the streak begins again');
  // ---- what the first two things on the shelf add to the hands ----
  await open('?kit=boots,pan&who=5');
  await feed({ who: 4 });
  await until((h) => h.g.b.f && h.g.b.f.T - h.g.b.f.t < 0.28);
  await p.keyboard.press('Space');
  await until((h) => h.g.b.f?.by === 0);
  ok(
    await H((h) => h.g.b.f.drive && h.g.b.f.kind === 'plain'),
    'with the pan, Space in the gold is a hard drive',
  );
  await shot('drive');
  await feed({ who: 4, x: 3.4, T: 1 });
  await until((h) => h.g.b.f && h.g.b.f.T - h.g.b.f.t < 0.42);
  await p.keyboard.down('ArrowRight');
  await p.keyboard.press('Space');
  await until((h) => h.g.b.f?.by === 0 || h.g.state !== 'rally');
  ok(
    (await H((h) => h.g.b.f.ax === 1)) && (await p.isVisible('text=SPRING!')),
    'with the boots, a dive goes where the arrows say',
  );
  await p.keyboard.up('ArrowRight');
  await shot('spring');
  await open('?kit=eye&who=6');
  await until((h) => h.g.state === 'serve' && h.g.side === 0, 30000);
  await p.waitForTimeout(400);
  await key('Space');
  // straight after her hit it is a late press for that hit, and says so
  await until((h) => h.g.b.f?.by === 0 && h.g.b.f.t > 0.05);
  await key('Space', 60);
  ok(
    (await H((h) => !h.g.call && !h.g.stats.calls)) &&
      (await p.isVisible('text=TOO LATE')),
    'a late press is no call, and has an answer',
  );
  await until((h) => h.g.b.f?.by === 0 && h.g.b.f.t > 0.4);
  await key('Space', 60);
  ok(
    (await H((h) => h.g.call && h.g.sign && h.g.stats.calls === 1)) &&
      (await p.isVisible('text=SHOW ME!')),
    'the heron call, once the comet flies off',
  );
  await shot('heron');
  // ---- a later start, with what a player has by then; and whose ball is whose ----
  await p.evaluate(() => localStorage.clear());
  await open('?match=4');
  ok(
    (await p.isVisible('text=Play THE TWINS')) &&
      (await H((h) => h.save.beaten === 3 && h.save.kit.boots === true)),
    'a later start has the road and the shelf of that match',
  );
  await key('Enter', 0);
  await until((h) => h.g?.who === 3 && h.g.state === 'serve', 30000);
  await until(() => /YOUR BALLS/.test(document.body.innerText));
  await until(() => /ENZO’S BALLS/.test(document.body.innerText));
  await shot('enzo');
  await key('Space', 40);
  ok(await H((h) => h.g.state === 'serve'), 'nothing flies before that');
  // and a press that came too early is kept
  await until((h) => h.g.state === 'rally');
  // ---- his habit used: he is out of it, and the words say what to do ----
  await H((h) => {
    h.begin(3);
    h.bot('good');
  });
  await until(
    (h) =>
      h.g.r.out &&
      h.g.b.f?.kind === 'lob' &&
      /THE LADDER IS BROKEN! SMASH!/.test(document.body.innerText),
    60000,
  );
  ok(await H((h) => h.g.r.st === 'down'), 'his habit used: down, until then');
  await shot('now');
  // ---- the later rivals show their habit before it can be used ----
  for (const [w, what, f] of [
    [3, 'a loose slab', (h) => h.g.dents.length > 0],
    [4, 'a gap between them', (h) => h.g.r.split >= 1],
    [5, 'a light where she is not', (h) => !!h.g.r.ghost],
    [6, 'a lean', (h) => !!h.g.r.lean],
    [9, 'which way she runs', (h) => !!h.g.r.sweep],
  ]) {
    await H((h, w) => h.fetch(w - 1), w);
    await H((h, w) => {
      h.begin(w - 1);
      h.bot('good');
    }, w);
    await until(f, 30000);
    ok(true, `match ${w} shows ${what}`);
    if (w === 3) {
      await p.waitForTimeout(80);
      ok(
        /loose slab/.test((await p.textContent('.hb-top')) ?? ''),
        'and the keys for it are named',
      );
    }
    await p.waitForTimeout(250);
    await shot('tell' + w);
  }
  // ---- the other picture ----
  await open('?gl&who=5&bot=good&seed=3');
  await p.waitForTimeout(6000);
  ok(
    (await H((h) => h.scene.backend)) === 'webgl2',
    'WebGL 2 draws it too: ' + (await H((h) => h.scene.backend)),
  );
  await shot('webgl2');
  ok(!errs.length, 'no errors: ' + errs.slice(0, 4).join(' | '));
  // ---- the replay: nothing of the place before the ball, wherever a point ends ----
  for (let m = 1; m <= 9; m++) {
    await open(`?who=${m}&match=${m}`);
    await until((h) => h.screen === 'play', 90000);
    const bad = await H((h) => {
      const S = h.scene,
        [X, Y, Z] = S.eye0,
        no = [];
      for (const s of [-1, 1])
        // his half, the net, and hers: a smash into the sky ends there, and one of his that lands beside the court
        for (const x of [-6, -4.5, -2, 0, 2, 4.5, 6])
          for (const z of [-10, -7, -4, -1, 0, 2, 4, 6])
            for (const y of [0.6, 2.5, 4.5])
              if (S.covered([X * s, Y, Z], [x, y, z])) no.push([s, x, y, z]);
      return no;
    });
    ok(!bad.length, `place ${m}: the replay sees everything (${bad[0]})`);
  }
  console.log(`halley e2e: ${n} checks passed`);
} catch (e) {
  await shot('failed');
  console.error(e.stack, errs.slice(0, 4));
  process.exitCode = 1;
} finally {
  await b.close();
}
