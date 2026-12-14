import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base = process.env.BASE_URL ?? 'http://localhost:3000';
const browser = await chromium.launch({ args: ['--mute-audio'] });
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 850 },
    hasTouch: true,
  });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.setDefaultTimeout(12000);
  await page.goto(base);
  const card = page.locator('.arcade-grid a[href="/shadow-parade"]');
  await card.click();
  await page.locator('canvas[data-act="1"]').waitFor();
  await page.clock.install();
  await page.reload();
  await page.locator('canvas[data-act="1"]').waitFor();
  await page.clock.pauseAt(
    new Date(await page.evaluate(() => Date.now() + 1200)),
  );
  const canvas = page.locator('canvas[data-act]');
  async function run(ms, ...keys) {
    for (const key of keys) await page.keyboard.down(key);
    await page.clock.runFor(ms);
    for (const key of keys) await page.keyboard.up(key);
  }
  const count = async (n) =>
    assert.equal(await canvas.getAttribute('data-count'), String(n));
  await page.keyboard.press('p');
  assert(await page.locator('#resume').isVisible());
  await page.keyboard.press('p');
  await run(540, 'ArrowLeft', 'ArrowDown');
  await count(1);
  await run(1050, 'ArrowRight', 'ArrowUp');
  await run(780, 'Space');
  await count(2);
  await run(1100, 'ArrowRight');
  async function next(act) {
    await run(1800);
    await count(3);
    assert(await page.locator('#again').isVisible());
    await page.keyboard.press('Enter');
    await run(90);
    assert.equal(await canvas.getAttribute('data-act'), String(act));
    await count(0);
  }
  await next(2);
  await run(530, 'ArrowRight', 'ArrowDown');
  await run(260, 'ArrowDown');
  await run(950, 'ArrowLeft', 'ArrowUp');
  await run(400, 'ArrowUp');
  await run(900, 'Space');
  await run(1060, 'ArrowRight');
  await run(720, 'Space', 'ArrowRight');
  await next(3);
  await run(200, 'ArrowRight');
  await run(900, 'Space');
  await run(810, 'ArrowDown');
  await run(950, 'ArrowRight', 'Space');
  await run(100);
  await run(920, 'ArrowUp');
  await run(680, 'ArrowRight', 'Space');
  await next(1);
  await page.clock.resume();
  await page.setViewportSize({ width: 844, height: 390 });
  await page.locator('#pause').tap();
  await page.locator('#resume').tap();
  await page.getByRole('link', { name: '← ARCADE' }).click();
  await page.locator('.arcade-grid').waitFor();
  assert.deepEqual(errors, []);
  console.log(
    'Shadow Parade passed menu, pause, three acts, replay and touch navigation.',
  );
} finally {
  await browser.close();
}
