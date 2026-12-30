import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base = process.env.BASE_URL ?? 'http://localhost:3000';
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 780 } });
  const errors = [];
  p.on('pageerror', (err) => {
    errors.push(err);
    console.log('ERROR', err.message);
  });
  p.on('response', (r) => {
    if (r.status() >= 400 && r.url().includes('estate-sale')) console.log('request error', r.url(), r.status());
  });
  const shot = async (name) => {
    if (process.env.ES_SHOTS) {
      await p.evaluate(async () => {
        await Promise.all(Array.from(document.images, (im) => im.decode()));
        const bg = getComputedStyle(document.querySelector('main')).backgroundImage;
        const img = new Image();
        img.src = bg.slice(5, -2);
        await img.decode();
      });
      await p.waitForTimeout(600);
      await p.screenshot({ path: process.env.ES_SHOTS + '/estate-' + name + '.png' });
    }
  };
  const wait = (phase) => p.locator('main[data-ready=true][data-phase=' + phase + ']').waitFor({ timeout: 80000 });
  const click = (name) => p.getByRole('button', { name }).first().click({ timeout: 15000 });
  await p.goto(base + '/estate-sale', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await wait('title');
  await p.waitForLoadState('load', { timeout: 90000 });
  await shot('title');
  await click('New game');
  await shot('new');
  await p.locator('input').fill('154');
  await click('Start bidding');
  await wait('auction');
  await shot('auction');
  await click(/Peek inside/);
  await click(/Inspect/);
  await shot('open');
  await click(/^Bid /);
  await wait('duel');
  await shot('duel');
  await click(/Bluff/);
  await wait('shop');
  await shot('shop');
  await click('Move');
  await p.locator('[data-cell="2"]').click();
  await shot('placement');
  assert.match(await p.locator('.es-left').innerText(), /Baron von Quack/);
  await p.keyboard.press('r');
  assert.match(await p.locator('.es-sub').innerText(), /Mint/);
  await click(/Sell ·/);
  await shot('sold');
  assert.match(await p.locator('.es-strip').innerText(), /11 \/ 11 shelves/);
  await click('Close shop');
  await shot('night');
  await click('Close for the night');
  await wait('close');
  await shot('results');
  await click('Open day 2');
  await wait('auction');
  await click(/Catalogue/);
  await shot('collection');
  await p.keyboard.press('Escape');
  await p.reload();
  await wait('title');
  await click(/Continue/);
  await wait('auction');
  assert.match(await p.locator('.es-bar').innerText(), /Day 02/);
  assert.deepEqual(errors, []);
  console.log('PASS auction, offer, machine placement, midnight, catalogue & save');
} finally {
  await browser.close();
}
