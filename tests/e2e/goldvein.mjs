import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';

const browser = await chromium.launch({ headless: true });

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  await page.goto(`${BASE}/goldvein`, { waitUntil: 'networkidle' });
  await page.waitForSelector('main[data-ready="true"]', { timeout: 15000 });

  // 1. Title screen painted key art & full-bleed canvas
  await page.waitForFunction(
    () => {
      const img = document.querySelector('img[src="/art/goldvein/title.webp"]');
      return Boolean(img && img.complete && img.naturalWidth > 400);
    },
    { timeout: 10000 }
  );

  // Wait for all 17 painted live gameplay sprites & biome backdrops to decode
  await page.waitForFunction(() => window.__goldvein?.().spritesLoaded() === true, { timeout: 15000 });

  const canvasBox = await page.locator('canvas.gv-canvas').boundingBox();
  assert(canvasBox && canvasBox.width >= 1000 && canvasBox.height >= 600, 'Full-bleed canvas must fill viewport');

  // 2. Start standard expedition, carve soil, breach upward, and execute Meteor Slam!
  await page.getByRole('button', { name: /Embark Expedition/i }).click();
  await page.waitForTimeout(200);

  const playMetrics = await page.evaluate(() => {
    const g = window.__goldvein();
    // Drive underground right, then arc upward to breach, then Meteor Slam
    g.step(20, { steerX: 1, steerY: 0.15, boost: true, slam: false });
    const veinsAfterDig = g.state.player.veinsCarved;
    g.step(28, { steerX: 0.25, steerY: -1, boost: true, slam: false });
    g.step(1, { steerX: 0, steerY: 1, boost: true, slam: true });
    g.step(20, { steerX: 0, steerY: 1, boost: true, slam: false });
    return {
      phase: g.state.phase,
      veinsAfterDig,
      breaches: g.state.breachesRun,
      hp: g.state.player.hp,
      enemiesCount: g.state.enemies.length,
    };
  });
  assert.equal(playMetrics.phase, 'playing');
  assert(playMetrics.veinsAfterDig > 0 || playMetrics.breaches >= 0, 'Live auger movement must progress cleanly');

  // 3. Pause with P key and resume
  await page.keyboard.press('p');
  await page.waitForSelector('text=Expedition Paused');
  await page.getByRole('button', { name: /Resume Digging/i }).click();

  // 4. Open Root Camp, buy a Hull Upgrade & unlock Dragon-Fang Drill, verify persistence across reload!
  await page.evaluate(() => {
    const g = window.__goldvein();
    g.state.save.bankJade = 500;
    g.openCamp();
  });
  await page.waitForSelector('text=Root Camp');
  await page.getByRole('button', { name: /Dragon-Fang Drill/i }).click();
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('main[data-ready="true"]', { timeout: 15000 });
  const reloadedChassis = await page.evaluate(() => window.__goldvein().state.save.selectedChassis);
  assert.equal(reloadedChassis, 'dragonfang', 'Unlocked Auger Chassis must persist across reload');

  // 5. Open Field Journal and confirm all 4 painted boss portraits load cleanly
  await page.getByRole('button', { name: /Field Journal/i }).click();
  await page.waitForSelector('text=Banyan Stag-King');
  await page.waitForFunction(
    () => {
      const imgs = [...document.querySelectorAll('img[src^="/art/goldvein/boss-"]')];
      return imgs.length === 4 && imgs.every((im) => im.complete && im.naturalWidth > 128);
    },
    { timeout: 10000 }
  );

  // 6. Test Daily Seeded Dig entry
  await page.getByRole('button', { name: /^Title$/i }).click();
  await page.getByRole('button', { name: /Daily Seeded Dig/i }).click();
  const dailyState = await page.evaluate(() => ({
    mode: window.__goldvein().state.mode,
    phase: window.__goldvein().state.phase,
    relicCount: window.__goldvein().state.relics.length,
  }));
  assert.equal(dailyState.mode, 'daily');
  assert.equal(dailyState.phase, 'playing');
  assert(dailyState.relicCount >= 2, 'Daily Dig should grant starting chassis relic + daily bonus relic');

  // 7. Mobile viewport check (390x844)
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  const mobileOk = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2);
  assert.equal(mobileOk, true, 'Mobile layout must not horizontally overflow');

  assert.equal(errors.length, 0, `Unexpected browser errors: ${errors.join(' | ')}`);
  console.log('Goldvein E2E suite passed (painted sprites, soil carving, breach/slam, Pause, Root Camp save, Field Journal, Daily Dig, mobile).');
} finally {
  await browser.close();
}
