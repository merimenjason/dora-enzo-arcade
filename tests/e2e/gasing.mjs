import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  await page.goto(`${BASE}/crown-of-the-gasing`, { waitUntil: 'networkidle' });
  await page.waitForSelector('main[data-ready="true"]', { timeout: 15000 });

  // 1. Title screen renders painted artwork and live canvas
  const titleImgOk = await page.evaluate(() => {
    const img = document.querySelector('img[src="/art/gasing/title.webp"]');
    return Boolean(img && img.complete && img.naturalWidth > 200);
  });
  assert.equal(titleImgOk, true, 'Painted title artwork must load cleanly');

  const canvasBox = await page.locator('canvas.gasing-canvas').boundingBox();
  assert(canvasBox && canvasBox.width >= 1000 && canvasBox.height >= 600, 'Full-bleed 3D canvas must fill viewport');

  // 2. Enter Grand Tournament map, inspect portraits, start Arena 1
  await page.getByRole('button', { name: /Grand Tournament/i }).click();
  await page.waitForSelector('.gasing-arena-card');
  await page.waitForFunction(
    () => {
      const imgs = [...document.querySelectorAll('.gasing-arena-card img')];
      return imgs.length === 7 && imgs.every((im) => im.complete && im.naturalWidth > 64);
    },
    { timeout: 10000 }
  );

  await page.locator('.gasing-arena-card').first().click();
  await page.getByRole('button', { name: /Wind the Silk Cord/i }).click();

  // 3. Launch into live duel and drive real movement, dash & whip!
  await page.evaluate(() => window.__gasing().launchNow());
  await page.waitForTimeout(250);
  const duelState = await page.evaluate(() => {
    const g = window.__gasing();
    g.step(25, { steerX: 1, steerZ: 0, dash: true });
    g.step(25, { steerX: -0.5, steerZ: 0.8, whip: true });
    return {
      phase: g.state.phase,
      rpm: g.state.player.rpm,
      whipCd: g.state.player.whipCd,
      dashCd: g.state.player.dashCd,
    };
  });
  assert.equal(duelState.phase, 'duel');
  assert(duelState.rpm > 400, 'Player top must be spinning in duel');
  assert(duelState.whipCd > 0, 'Enzo Silk Whip must activate and enter cooldown');

  // 4. Pause with P key and resume
  await page.keyboard.press('p');
  await page.waitForSelector('text=Duel Paused');
  await page.getByRole('button', { name: /Resume Duel/i }).click();

  // 5. Open 3D Top Forge, unlock & buy a part, verify persistence across reload!
  await page.evaluate(() => {
    const g = window.__gasing();
    g.state.save.shards = 250;
    g.state.save.arenaStars[0] = 3;
    g.state.save.unlockedArenas = 2;
    g.openForge();
  });
  await page.waitForSelector('text=The Gasing Forge');
  await page.getByRole('button', { name: /Ironwood Mortar/i }).click();
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('main[data-ready="true"]', { timeout: 15000 });
  const reloadedCrown = await page.evaluate(() => window.__gasing().state.save.loadout.crown);
  assert.equal(reloadedCrown, 'ironwood', 'Forged Crown loadout must persist across reload');

  // 6. Test Endless Dish and Daily Gong entry
  await page.getByRole('button', { name: /Endless Dish/i }).click();
  const endlessPhase = await page.evaluate(() => ({ mode: window.__gasing().state.mode, phase: window.__gasing().state.phase }));
  assert.equal(endlessPhase.mode, 'endless');
  assert.equal(endlessPhase.phase, 'launch');

  await page.getByRole('button', { name: /^Title$/i }).click();
  await page.getByRole('button', { name: /Daily Seeded Gong/i }).click();
  const dailyMode = await page.evaluate(() => window.__gasing().state.mode);
  assert.equal(dailyMode, 'daily');

  // 7. Test 2P Versus Duel & Master Codex gallery
  await page.getByRole('button', { name: /^Title$/i }).click();
  await page.getByRole('button', { name: /2P Versus Duel/i }).click();
  await page.locator('.gasing-arena-card').first().click();
  const versusCheck = await page.evaluate(() => {
    const g = window.__gasing();
    g.step(12, { steerX: 1, dash: true, p2SteerX: -1, p2Dash: true });
    return { mode: g.state.mode, phase: g.state.phase, p2Id: g.state.rivals[0]?.id };
  });
  assert.equal(versusCheck.mode, 'versus');
  assert.equal(versusCheck.phase, 'duel');
  assert.equal(versusCheck.p2Id, 'enzo-p2');

  await page.getByRole('button', { name: /^Title$/i }).click();
  await page.getByRole('button', { name: /Master Codex/i }).click();
  const codexCount = await page.locator('.gasing-codex-card').count();
  assert.equal(codexCount, 9, 'Master Codex must display all 9 painted portraits');

  // 8. Mobile viewport check
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  const mobileOk = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2);
  assert.equal(mobileOk, true, 'Mobile layout must not horizontally overflow');

  assert.equal(errors.length, 0, `Unexpected browser errors: ${errors.join(' | ')}`);
  console.log('Crown of the Gasing E2E suite passed (WebGL, portraits, duel, Forge save persistence, Endless, Daily, 2P Versus, Codex, mobile).');
} finally {
  await browser.close();
}
