import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base = (process.env.BASE_URL ?? 'http://localhost:3000').replace(
  /\/$/,
  '',
);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400 && r.url().includes('platform-pals'))
      errors.push(r.url());
  });
  const state = () =>
    page.evaluate(() =>
      JSON.parse(localStorage.getItem('arcade-platform-pals-v1')),
    );
  const tap = (a) =>
    page
      .locator('[data-act="' + a + '"]:visible')
      .first()
      .tap();
  const ready = () => page.locator('#main[data-act]').waitFor();
  const fit = () =>
    page.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        document.querySelector('#nav').getBoundingClientRect().bottom <=
          innerHeight + 1,
    );
  await page.goto(base);
  await page.locator('.arcade-card[href="/platform-pals"]').click();
  await ready();
  assert.ok(await fit());
  const canvas = page.locator('.pp canvas');
  await canvas.tap({ position: { x: 114, y: 130 } });
  assert.match(await page.textContent('#main'), /Build Kopi/);
  await tap('build');
  assert.equal((await state()).cash, 250);
  assert.equal((await state()).found[0], 0);
  await tap('staff');
  await tap('train:1');
  await tap('close');
  assert.equal((await state()).levels[1], 2);
  await tap('speed');
  await tap('speed');
  await tap('start');
  await tap('rush');
  await page.waitForTimeout(2400);
  await tap('pause');
  const checkpoint = await state();
  assert.ok(checkpoint.sim.t > 0 && checkpoint.sim.passengers.length);
  await page.reload();
  await ready();
  assert.equal(await page.textContent('#main'), 'Resume');
  await tap('pause');
  assert.equal((await state()).sim.t, checkpoint.sim.t);
  await page
    .locator('dialog[open] [data-act=next]')
    .waitFor({ timeout: 22000 });
  await page.reload();
  await tap('next');
  assert.equal((await state()).day, 2);
  await tap('more');
  await tap('scenarios');
  await tap('pick:7');
  await tap('close');
  assert.equal((await state()).day, 2);
  await tap('more');
  await tap('scenarios');
  await tap('pick:7');
  await tap('reset');
  await tap('shops');
  await tap('wing');
  assert.equal((await state()).plots.length, 12);
  await canvas.tap({ position: { x: 49, y: 134 } });
  await tap('plan:14');
  await tap('build');
  assert.equal((await state()).plots[6], 14);
  await tap('switch');
  await tap('shops');
  await tap('lot:0');
  await tap('move');
  await tap('switch');
  await canvas.tap({ position: { x: 49, y: 134 } });
  assert.equal((await state()).plots[0], 14);
  await tap('lines');
  await tap('venue:2');
  assert.equal((await state()).venue, 'park');
  for (const [width, height] of [
    [320, 568],
    [1280, 800],
  ]) {
    await page.setViewportSize({ width, height });
    assert.ok(await fit(), String(width));
    for (const panel of ['staff', 'shops', 'more', 'lines', 'forecast']) {
      await tap(panel);
      assert.ok(
        await page
          .locator('dialog')
          .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        panel + ' at ' + width,
      );
      await page.keyboard.press('Escape');
    }
  }
  await page.locator('canvas').click({ position: { x: 5, y: 6 } });
  await page.keyboard.press('Escape');
  await page.locator('#main').focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('p');
  assert.equal(await page.textContent('#main'), 'Resume');
  assert.deepEqual(errors, []);
  await page.locator('.pp .goal a').click();
  await page.waitForSelector('.arcade-grid');
  console.log(
    'PASS Platform Pals navigation, layout, touch, placement, live autosave, report, scenarios, wings and keyboard',
  );
} finally {
  await browser.close();
}
