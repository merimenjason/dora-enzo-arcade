import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';

const platform = process.env.BROWSER === 'webkit' ? webkit : chromium;
const browser = await platform.launch({ headless: true });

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

  // Wait for local sprites and backgrounds to decode.
  await page.waitForFunction(() => window.__goldvein?.().spritesLoaded() === true, { timeout: 15000 });

  const click = (name) => page.getByRole('button', { name }).first().click();
  const state = () => page.evaluate(() => window.__goldvein().state);
  await click(/Embark expedition/i);
  await page.waitForSelector('.gv-hud');
  const canvasBox = await page.locator('canvas.gv-canvas').boundingBox();
  assert(canvasBox && canvasBox.width >= 1000 && canvasBox.height >= 600, 'Full-bleed canvas must fill viewport');

  // 2. Start standard expedition, carve soil, breach upward, and execute Meteor Slam!
  const controls = await page.locator('.gv-foot button').first().boundingBox();
  assert(controls && controls.y + controls.height <= 800);
  await page.evaluate(() => window.__goldvein().startRun({ seed: 16204 }));
  await page.waitForTimeout(200);

  const playMetrics = await page.evaluate(() => {
    const g = window.__goldvein();
    // Drive underground right, then arc upward to breach, then Meteor Slam
    const x = g.state.player.x;
    g.step(20, { steerX: 1, steerY: 0.15, boost: true, slam: false });
    if (g.state.player.x <= x) throw Error('drill did not move');
    g.step(1, { skill: true });
    const veinsAfterDig = g.state.player.veinsCarved;
    g.step(28, { steerX: 0.25, steerY: -1, boost: true, slam: false });
    g.step(1, { steerX: 0, steerY: 1, boost: true, slam: true });
    g.step(20, { steerX: 0, steerY: 1, boost: true, slam: false });
    return {
      phase: g.state.phase,
      veinsAfterDig,
      breaches: g.state.breachesRun,
      slams: g.state.slams,
      skill: g.state.skillCd,
      hp: g.state.player.hp,
      enemiesCount: g.state.enemies.length,
    };
  });
  assert.equal(playMetrics.phase, 'playing');
  assert(playMetrics.breaches > 0 && playMetrics.slams > 0 && playMetrics.skill > 0, JSON.stringify(playMetrics));

  // 3. Pause with P key and resume
  await page.keyboard.press('p');
  await page.waitForSelector('text=Expedition paused');
  const saved = await state();
  await click(/save & exit/i);
  await page.reload({ waitUntil: 'networkidle' });
  await click(/continue dig/i);
  const restored = await state();
  assert.equal(restored.seed, saved.seed);
  assert.equal(restored.slams, saved.slams);
  assert(restored.elapsed >= saved.elapsed);
  await page.keyboard.press('b');
  await page.waitForSelector('text=Rig & relics');
  await page.keyboard.press('Escape');
  await page.keyboard.press('p');
  await click(/auto-steer/i);
  await click(/motion/i);
  await page.getByRole('button', { name: /Resume Digging/i }).click();

  // Clear the pack and prove the free dig waits for departure before a real draft and route.
  await page.evaluate(() => {
    const g = window.__goldvein();
    g.state.wave = 2;
    g.state.enemies = [];
    g.step(15);
  });
  await page.waitForSelector('button.gv-depart');
  await page.keyboard.press('f');
  await page.waitForSelector('text=Claim a relic');
  await page.locator('.gv-card').first().click();
  await page.waitForSelector('text=Choose your descent');
  await page.keyboard.press('1');
  await page.waitForSelector('.gv-hud');
  assert.equal((await state()).chamberInBiome, 2);
  await page.evaluate(() => {
    const g = window.__goldvein();
    g.state.wave = 2;
    g.state.enemies = [];
    g.step(15);
  });
  await page.keyboard.press('f');
  await page.keyboard.press('1');
  await page.keyboard.press('1');
  await page.waitForSelector('text=Lantern bazaar');
  await page.keyboard.press('Enter');
  await page.keyboard.press('1');
  await page.waitForSelector('text=Banyan blessing');
  assert.equal((await state()).phase, 'shrine', 'Choosing the shrine must not also spend its blessing');
  await page.keyboard.press('h');
  await page.keyboard.press('1');
  await page.waitForSelector('.gv-boss');
  assert.equal((await state()).chamberKind, 'boss');
  await page.keyboard.press('p');
  await click(/save & exit/i);
  // Award test jade and buy an actual building, assign Enzo and equip a second rig.

  await page.evaluate(() => {
    const g = window.__goldvein();
    g.state.save.bankJade = 500;
  });
  await click(/Root camp/i);
  await click(/Build · 65 jade/i);
  await click(/Enzo’s roles/i);
  await click(/Engineer/i);
  await click(/^Rigs$/);
  await page.getByRole('button', { name: /Dragon-Fang Drill/i }).click();
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('main[data-ready="true"]', { timeout: 15000 });
  const reloadedChassis = await page.evaluate(() => window.__goldvein().state.save.selectedChassis);
  assert.equal(reloadedChassis, 'dragonfang', 'Unlocked Auger Chassis must persist across reload');

  assert.equal((await state()).save.camp.role, 'engineer');
  // 5. All seven animated portraits draw.

  await page.getByRole('button', { name: /Field Journal/i }).click();
  await page.waitForSelector('.gv-portrait');
  assert.equal(await page.locator('.gv-stack button').count(), 7);
  for (let i = 0; i < 7; i++) {
    await page.locator('.gv-stack button').nth(i).click();
    await page.waitForTimeout(90);
    assert(
      await page.locator('.gv-portrait canvas').evaluate((canvas) =>
        canvas
          .getContext('2d')
          .getImageData(0, 0, 440, 440)
          .data.some((c) => c > 0)
      )
    );
  }
  // 6. Test Daily Seeded Dig entry
  await page.getByRole('button', { name: /^Title$/i }).click();
  await page.getByRole('button', { name: /Daily Seeded Dig/i }).click();
  await click(/Start fresh/i);
  const dailyState = await page.evaluate(() => ({
    mode: window.__goldvein().state.mode,
    phase: window.__goldvein().state.phase,
    relicCount: window.__goldvein().state.relics.length,
  }));
  assert.equal(dailyState.mode, 'daily');
  assert.equal(dailyState.phase, 'playing');
  assert(dailyState.relicCount >= 2, 'Daily Dig should grant starting chassis relic + daily bonus relic');

  // The old run must survive cancelling a replacement.
  await page.keyboard.press('p');
  await click(/save & exit/i);
  await click(/treasure hunt/i);
  await click(/cancel/i);
  await click(/continue dig/i);
  assert.equal((await state()).mode, 'daily');
  // 7. Mobile viewport check (390x844)
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  const mobileOk = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2);
  assert.equal(mobileOk, true, 'Mobile layout must not horizontally overflow');

  assert.equal(errors.length, 0, `Unexpected browser errors: ${errors.join(' | ')}`);
  console.log('Goldvein browser checks passed including combat, draft, resume, camp, portraits and daily.');
} finally {
  await browser.close();
}
