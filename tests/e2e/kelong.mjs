import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser = await chromium.launch();
const root = process.env.BASE_URL || 'http://localhost:3000';
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  p.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  const state = (n) => p.waitForSelector('main.kk-page[data-page="' + n + '"]', { timeout: 55000 });
  const act = (key) =>
    p
      .locator('button[data-act="' + key + '"]')
      .first()
      .click();
  const shot = async (n) => {
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/kelong-' + n + '.png' });
  };
  await p.goto(root + '/kelong');
  await p.waitForSelector('main[data-ready=true]', { timeout: 60000 });
  await p.waitForLoadState('networkidle');
  await shot('title');
  await act('play');
  await state('chart');
  await shot('chart');
  await act('forge');
  await state('forge');
  await shot('workshop');
  await act('journal');
  await state('journal');
  await shot('log');
  await act('village');
  await state('village');
  await shot('village');
  await act('guide');
  await state('guide');
  await shot('guide');
  await p.keyboard.press('Escape');
  await act('chart');
  await p.keyboard.press('Digit3');
  await act('sail');
  await state('sea');
  await p.waitForSelector('canvas[data-mode=coast]');
  await shot('coast');
  await p.keyboard.press('e');
  await p.waitForSelector('canvas[data-mode=hunt]');
  await p.keyboard.down('d');
  await p.waitForFunction(() => +document.querySelector('canvas').dataset.tick > 61);
  await p.keyboard.up('d');
  await p.keyboard.down('k');
  await p.keyboard.down('j');
  await p.waitForFunction(() => +document.querySelector('canvas').dataset.tick > 135);
  await shot('battle');
  await p.keyboard.up('k');
  await p.keyboard.up('j');
  await p.keyboard.press('Escape');
  await state('pause');
  const tick = await p.locator('canvas').getAttribute('data-tick');
  await p.waitForTimeout(190);
  assert.equal(await p.locator('canvas').getAttribute('data-tick'), tick);
  await act('chart');
  await act('options');
  await act('easy');
  await act('back');
  await p.reload();
  await p.waitForSelector('main[data-ready=true]');
  assert.match(await p.locator('.kk-foot').innerText(), /Gentle water/);
  await act('play');
  await p.keyboard.press('Digit2');
  await act('sail');
  await p.waitForSelector('canvas[data-mode=coast]');
  await p.keyboard.press('e');
  await p.waitForSelector('canvas[data-mode=hunt]');
  await p.keyboard.down('d');
  await p.keyboard.down('j');
  await p.waitForFunction(() => +document.querySelector('canvas').dataset.hunter > 680);
  await p.keyboard.up('d');
  await state('victory').catch(async (e) => {
    await shot('failed');
    console.error(
      await p.evaluate(() => [
        document.querySelector('main').dataset.page,
        Object.entries(document.querySelector('canvas').dataset),
      ]),
    );
    throw e;
  });
  await p.keyboard.up('j');
  await shot('win');
  await act('claim');
  await state('return');
  await act('chart');
  assert.match(await p.locator('.kk-foot').innerText(), /Gentle water/);
  const save = await p.evaluate(() => JSON.parse(localStorage.getItem('kelong-king-v1')));
  assert.equal(save.hunts, 1);
  assert.equal(save.armour, 0);
  assert.equal(save.chart, 8);
  await act('sail');
  await p.waitForSelector('canvas[data-mode=sail]');
  await p.keyboard.press('e');
  await p.waitForTimeout(1200);
  await shot('sail');
  // A separate, completed profile exercises the optional rush menu, carries
  // health over into the next course and reaches the high-water break test.
  await p.keyboard.press('Escape');
  await state('pause');
  await act('chart');
  await p.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('kelong-king-v1'));
    data.best.forEach((slot, i) => {
      slot.stars = 2;
      slot.frames = 3600;
      slot.weapons = 3;
      data.trophies[i] = 1;
    });
    data.built.fill(true);
    data.gifts.fill(3);
    data.bottles.fill(true);
    data.failures = 0;
    data.pact = 0;
    data.hearts = 2;
    data.levels = [1, 2, 1];
    localStorage.setItem('kelong-king-v1', JSON.stringify(data));
  });
  await p.reload();
  await p.waitForSelector('main[data-ready=true]');
  await act('play');
  await act('forge');
  await shot('late-shop');
  await act('journal');
  await shot('late-log');
  await act('orders');
  await state('orders');
  await shot('orders');
  await act('reserve');
  await state('menu');
  await shot('menu');
  await act('dish');
  await state('sea');
  await p.waitForSelector('canvas[data-mode=hunt]');
  await p.keyboard.down('d');
  await p.keyboard.down('j');
  await p.waitForFunction(() => +document.querySelector('canvas').dataset.hunter > 680);
  await p.keyboard.up('d');
  await state('menu');
  await p.keyboard.up('j');
  assert.match(await p.locator('.kk-menu').innerText(), /COURSE 2 OF 3/);
  await act('dish');
  await state('sea');
  await p.waitForSelector('canvas[data-mode=hunt]');
  await p.keyboard.down('d');
  await p.keyboard.down('j');
  await p.waitForFunction(() => +document.querySelector('canvas').dataset.hunter > 680);
  await p.keyboard.up('d');
  await p.waitForSelector('canvas[data-rite="0"]', { timeout: 40000 });
  await p.keyboard.up('j');
  await shot('rite');
  await p.keyboard.press('Escape');
  await state('pause');
  await act('chart');
  await state('chart');
  assert.deepEqual(errors, []);
  console.log(
    'PASS Kelong movement, gear, voyage, pause, settings, reload wok trophy, Supper Club carryover and high-water break test',
  );
} finally {
  await browser.close();
}
