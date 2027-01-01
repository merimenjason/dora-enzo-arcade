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

  await page.goto(`${BASE}/silkspine`, { waitUntil: 'networkidle' });
  await page.waitForSelector('main[data-ready="true"]', { timeout: 15000 });

  // 1. Title screen painted Ukiyo-e key art & full-bleed canvas
  await page.waitForFunction(
    () => {
      const img = document.querySelector('img[src="/art/silkspine/title.webp"]');
      return Boolean(img && img.complete && img.naturalWidth > 400);
    },
    { timeout: 10000 }
  );

  // Wait for all 17 live painted Ukiyo-e sprites & Act backdrops to decode
  await page.waitForFunction(() => window.__silkspine?.().spritesLoaded() === true, { timeout: 15000 });

  const canvasBox = await page.locator('canvas.ss-canvas').boundingBox();
  assert(canvasBox && canvasBox.width >= 1000 && canvasBox.height >= 600, 'Full-bleed canvas must fill viewport');

  // 2. Unroll Scroll, fire Enzo's Silk Tether, swing, and release Kintsugi Slingshot-Cleave!
  await page.getByRole('button', { name: /Unroll Scroll/i }).click();
  await page.waitForTimeout(200);

  const playMetrics = await page.evaluate(() => {
    const g = window.__silkspine();
    const anc = g.state.anchors[0];
    g.step(20, { moveX: 1, moveY: -0.2, tether: true, focus: false, aimX: anc.x, aimY: anc.y });
    g.step(18, { moveX: 1, moveY: 0, tether: false, focus: false });
    return {
      phase: g.state.phase,
      cleaves: g.state.cleavesRun,
      hp: g.state.player.hp,
      enemiesCount: g.state.enemies.length,
    };
  });
  assert.equal(playMetrics.phase, 'playing');
  assert(playMetrics.cleaves >= 1, 'Tether + release must trigger Kintsugi Slingshot-Cleave');

  // 3. Pause with P key and resume
  await page.keyboard.press('p');
  await page.waitForSelector('text=Scroll Paused');
  await page.getByRole('button', { name: /Resume Scroll/i }).click();

  // 4. Open Paper Atelier, unlock Gale Crane Stance, verify persistence across reload!
  await page.evaluate(() => {
    const g = window.__silkspine();
    g.state.save.bankGold = 500;
    g.openAtelier();
  });
  await page.waitForSelector('text=The Paper Atelier');
  await page.getByRole('button', { name: /Gale Crane/i }).click();
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('main[data-ready="true"]', { timeout: 15000 });
  const reloadedStance = await page.evaluate(() => window.__silkspine().state.save.selectedStance);
  assert.equal(reloadedStance, 'crane', 'Unlocked Silk-Stance must persist across reload');

  // 5. Open Scroll Codex and confirm all 4 painted Colossi load cleanly
  await page.getByRole('button', { name: /Scroll Codex/i }).click();
  await page.waitForSelector('text=Kurokumo');
  await page.waitForFunction(
    () => {
      const imgs = [...document.querySelectorAll('img[src^="/art/silkspine/boss-"]')];
      return imgs.length === 4 && imgs.every((im) => im.complete && im.naturalWidth > 128);
    },
    { timeout: 10000 }
  );

  // 6. Test Daily Seeded Scroll entry
  await page.getByRole('button', { name: /^Title$/i }).click();
  await page.getByRole('button', { name: /Daily Seeded Scroll/i }).click();
  const dailyState = await page.evaluate(() => ({
    mode: window.__silkspine().state.mode,
    phase: window.__silkspine().state.phase,
    sealCount: window.__silkspine().state.seals.length,
  }));
  assert.equal(dailyState.mode, 'daily');
  assert.equal(dailyState.phase, 'playing');
  assert(dailyState.sealCount >= 2, 'Daily Scroll must grant starting stance seal + daily bonus seal');

  // 7. Mobile viewport check (390x844)
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  const mobileOk = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2);
  assert.equal(mobileOk, true, 'Mobile layout must not horizontally overflow');

  assert.equal(errors.length, 0, `Unexpected browser errors: ${errors.join(' | ')}`);
  console.log('Silkspine E2E suite passed (Ukiyo-e sprites, tether/cleave, Pause, Atelier save, Scroll Codex, Daily Scroll, mobile).');
} finally {
  await browser.close();
}
