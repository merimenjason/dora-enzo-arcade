import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base = process.env.BASE_URL ?? 'http://localhost:3000';
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  const st = () => p.evaluate(() => { const { S, speed, sheet } = window.__hawker(); return { S, speed, sheet }; });
  const ready = () => p.waitForSelector('main[data-ready="true"]');
  const press = (name) => p.locator('#hh-body').getByRole('button', { name }).first().click();
  const settle = async () => { while ((await st()).sheet) await ((await p.locator('#hh-body .btn').count()) ? p.locator('#hh-body .btn').first() : p.locator('#hh-x')).click(); };

  // from the menu, a new game, and the first set
  await p.goto(base); await p.locator('.arcade-card[href="/hawker-heights"]').click(); await ready();
  await p.goto(`${base}/hawker-heights?seed=4`); await ready(); await press('Open the shutters');
  await p.click('#hh-m-stalls'); await press('Empty stall'); await press('Kaya toast'); await settle();
  assert.equal((await st()).S.sets['kopi+toast'] ?? null, null, 'the far end of the row has no neighbour yet');
  await p.click('#hh-m-stalls'); await press('Kopi'); await press('Move'); await press('Empty stall'); await settle();

  // Enzo trains, and the heart count drops
  const hearts = (await st()).S.pts; await p.click('#hh-pts'); await press('Enzo'); await press('Legs'); await p.click('#hh-x');
  assert.equal((await st()).S.helper.legs, 2); assert.ok((await st()).S.pts < hearts);

  // tap a stall in the picture
  const spot = await p.locator('#hh-c').evaluate((c) => { const r = c.getBoundingClientRect(); return [r.left + r.width / 2, r.top, r.width, r.height]; });
  let opened = null; for (let y = .2; y < .6 && !opened; y += .03) { await p.mouse.click(spot[0] - 12, spot[1] + spot[3] * y); opened = (await st()).sheet; }
  assert.ok(['stall', 'rent'].includes(opened), 'tapping a stall opens its panel'); await p.click('#hh-x');

  // a whole day at top speed, a panel pausing the clock on the way
  await p.getByRole('button', { name: 'Open for breakfast' }).click(); await p.getByRole('button', { name: 'Faster' }).click();
  await p.waitForFunction(() => window.__hawker().S.today.served > 3, null, { timeout: 30000 });
  await p.click('#hh-m-book'); const t = (await st()).S.t; await p.waitForTimeout(600); assert.equal((await st()).S.t, t); await p.click('#hh-x');
  await p.waitForFunction(() => window.__hawker().sheet === 'sum', null, { timeout: 60000 }); await press('Plan day 2'); await settle();

  // app/globals.css styles bare elements for the arcade's dark pages: no text in the game may end up too pale to read
  const pale = () => p.evaluate(() => {
    const px = (s) => s.match(/[\d.]+/g).map(Number), lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
    return [...document.querySelectorAll('.hh #hh-sheet *, .hh .chip, .hh #hh-goal *, .hh #hh-bar button, .hh #hh-menu button')].filter((e) => e.offsetParent && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())).map((e) => {
      let o = 1, bg = null; for (let n = e; n; n = n.parentElement) { const s = getComputedStyle(n), c = px(s.backgroundColor); o *= +s.opacity; if (!bg && (c[3] ?? 1) === 1) bg = c.slice(0, 3); }
      const f = px(getComputedStyle(e).color).slice(0, 3).map((v, i) => v * o + bg[i] * (1 - o)), [a, b] = [lum(f), lum(bg)].sort((x, y) => x - y); return [(b + .05) / (a + .05), e.textContent.slice(0, 40)];
    }).filter((r) => r[0] < 4.5);
  });
  for (const m of ['stalls', 'centre', 'book', 'more']) { await p.click('#hh-m-' + m); assert.deepEqual(await pale(), [], m); await p.click('#hh-x'); }
  await p.click('#hh-pts'); assert.deepEqual(await pale(), [], 'train'); await press('Enzo'); assert.deepEqual(await pale(), [], 'enzo'); await p.click('#hh-x'); await p.click('#hh-goal'); assert.deepEqual(await pale(), [], 'goal'); await p.click('#hh-x');

  // nothing hangs over the side, and the day survives a reload
  for (const [width, height] of [[360, 640], [390, 844], [1280, 800]]) {
    await p.setViewportSize({ width, height }); await p.waitForTimeout(100);
    for (const m of ['stalls', 'centre', 'book', 'more']) {
      await p.click('#hh-m-' + m);
      assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.hh button, .hh .chip, .hh #hh-body *')].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.className + ' ' + e.textContent.slice(0, 40))), [], `${m} at ${width}`);
      await p.click('#hh-x');
    }
  }
  // a save copied out and brought back in: it asks before it replaces the game here
  await p.click('#hh-m-more'); await press('Copy my save'); const code = await p.locator('#hh-code').inputValue(); assert.match(code, /^HH2\./); await press('Copy my save'); await p.waitForFunction(() => document.querySelector('#hh-codeok').textContent); await p.click('#hh-x');
  await p.click('#hh-m-more'); await press('Bring in a save'); await p.fill('#hh-code', code); await press('Bring it in'); assert.equal(await p.locator('#hh-sh').textContent(), 'Erase your day 2 game?'); await press('Erase it and use day 2'); assert.equal((await st()).S.day, 2);
  const cash = (await st()).S.cash; await p.reload(); await ready(); await press('Carry on from day 2'); assert.equal((await st()).S.cash, cash);
  await p.click('#hh-back'); await p.waitForSelector('.arcade-grid');
  assert.deepEqual(errors, []);
  console.log('Hawker Heights passed menu, sets, training, taps, a full day, three sizes and saving');
} finally { await browser.close(); }
