import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 650 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(90000);
  const errors = [];
  // Avoid live-reload interruptions when testing against a working dev server.
  await page.routeWebSocket(/.*/, () => {});
  const action = (name) => page.getByRole('button', { name }).dispatchEvent('click');
  const state = () => page.evaluate(() => window.__gasing().state);
  page.on('response', (res) => {
    if (res.status() >= 400) errors.push(res.status() + ' ' + res.url());
  });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  await page.goto(`${BASE}/crown-of-the-gasing`, { waitUntil: 'networkidle' });
  await page.waitForSelector('main[data-ready="true"]', { timeout: 90000 });

  // 1. Title screen renders painted artwork and live canvas
  const titleImgOk = await page.evaluate(() => {
    const img = document.querySelector('img[src="/art/gasing/title.webp"]');
    return Boolean(img && img.complete && img.naturalWidth > 200);
  });
  assert.equal(titleImgOk, true, 'Painted title artwork must load cleanly');

  const canvasBox = await page.locator('canvas.gasing-canvas').boundingBox();
  assert(
    canvasBox && canvasBox.width >= 1000 && canvasBox.height >= 600,
    'Full-bleed 3D canvas must fill viewport',
  );

  // 2. Enter Grand Tournament map, inspect portraits, start Arena 1
  await page.getByRole('button', { name: /Grand Tournament/i }).click();
  await page.waitForSelector('.gasing-arena-card');
  await page.waitForFunction(
    () => {
      const imgs = [...document.querySelectorAll('.gasing-arena-card img')];
      return imgs.length === 7 && imgs.every((im) => im.complete && im.naturalWidth > 64);
    },
    { timeout: 10000 },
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
  await action('Settings');
  assert.equal((await state()).autoSteer, false);
  await action(/Auto-steering/);
  assert.equal((await state()).autoSteer, true);
  assert.equal((await state()).dashAim, 'off');
  const aiming = page.getByRole('group', { name: 'Dash auto-aim' });
  assert.equal(await aiming.getByRole('button', { pressed: true }).innerText(), 'Off');
  await aiming.getByRole('button', { name: 'Nearby' }).click();
  assert.equal((await state()).dashAim, 'nearby');
  await aiming.getByRole('button', { name: 'Classic' }).click();
  assert.equal((await state()).dashAim, 'classic');
  await action('Done');
  assert.equal((await state()).paused, true);
  await page.getByRole('button', { name: /Resume Duel/i }).click();

  const autoIndicator = page.locator('.cg-controls kbd[data-pursuing=true]');
  await autoIndicator.waitFor();
  await page.keyboard.down('a');
  await page.locator('.cg-controls kbd[data-pursuing=false]').waitFor();
  assert.equal((await state()).autoSteer, true);
  await page.keyboard.up('a');
  await autoIndicator.waitFor();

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
  assert.equal((await state()).save.shards, 250, 'Inspection is free');
  await action(/Forge & equip/);
  await action('Save slot 1');
  await action('Builds');
  await action(/Sleeping Lotus/);
  await action('Test in practice');
  assert.equal((await state()).player.build, 'lotus');
  assert.equal((await state()).mode, 'practice');
  await page.keyboard.down('Space');
  await page.waitForFunction(() => window.__gasing().state.launchCharge > 0);
  await page.keyboard.up('Space');
  await page.waitForFunction(() => window.__gasing().state.phase === 'duel');
  await page.keyboard.down('q');
  await page.keyboard.down('w');
  await page.waitForFunction(() => window.__gasing().state.player.lean > 0);
  await page.keyboard.up('q');
  await page.keyboard.up('w');
  await page.evaluate(() => window.__gasing().step(9300));
  assert.equal((await state()).save.shards, 190);
  await action(/Back to Forge/i);
  assert.equal((await state()).activeLoadout.tip, 'diamond');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('main[data-ready="true"]', { timeout: 90000 });
  assert.equal((await state()).dashAim, 'classic', 'Whole-bowl auto-aim must persist across reload');
  assert.equal((await state()).autoSteer, true, 'Steering choice must persist independently');
  const reloadedCrown = await page.evaluate(() => window.__gasing().state.save.loadout.crown);
  assert.equal(reloadedCrown, 'ironwood', 'Forged Crown loadout must persist across reload');

  await action(/3D Top Forge/);
  await page.getByRole('button', { name: /1 · ironwood/i }).waitFor();
  await action(/^Title$/i);

  // Enable the winner camera after exercising reduced-motion practice.
  await action('Settings');
  await action(/Auto-steering/);
  assert.equal((await state()).autoSteer, false);
  assert.equal((await state()).dashAim, 'classic');
  await action(/Reduced motion/);
  await action('Done');
  await page.locator('main[data-still="false"]').waitFor();
  // Win a real career round at the timeout boundary and scrub without settling it twice.
  await action(/Midnight Run/);
  await action(/Start duel/);
  assert.equal((await state()).mode, 'career');
  await page.evaluate(() => {
    const g = window.__gasing();
    g.launchNow();
    g.step(150);
    // Hold the real gold wind-up for a render, even on slow software WebGL.
    const pip = g.state.rivals[0];
    for (let i = 0; i < 300 && !(pip.aiState === 'windup' && pip.aiTimer <= pip.counterLead); i++) g.step();
    g.state.hitStop = 30;
  });
  const cue = page.locator('.cg-dash-cue b');
  await cue.waitFor({ state: 'visible', timeout: 10000 });
  assert.equal(await cue.innerText(), 'DASH NOW');
  const rect = await cue.boundingBox();
  assert.ok(rect.x > 0 && rect.x + rect.width < 1080 && rect.y > 85 && rect.y + rect.height < 600);
  await page.evaluate(() => {
    window.__gasing().state.player.dashCd = 1;
  });
  await cue.waitFor({ state: 'hidden' });
  await page.evaluate(() => {
    const g = window.__gasing();
    g.state.hitStop = 0;
    g.state.elapsed = g.state.clockLimit - 0.005;
    g.state.rivals[0].rpm = 50;
    g.step(1);
  });
  await page.locator('.cg-finish').waitFor({ state: 'attached' });
  await page.keyboard.press('Space');
  await page.getByText('Series won', { exact: true }).waitFor();
  const saved = () =>
    page.evaluate(() =>
      Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.startsWith('crown-of-the-gasing'))),
    );
  const rewards = await saved();
  assert.equal(JSON.parse(rewards['crown-of-the-gasing-career-v1']).wins[0], 1);
  await action('Finish replay');
  await page.getByLabel('Replay position').fill('1');
  await action('Close');
  assert.deepEqual(await saved(), rewards);
  await action(/Return to career/);
  await action(/^Back$/);
  // 6. Test Endless Dish and Daily Gong entry
  await page.getByRole('button', { name: /Endless Dish/i }).click();
  const endlessPhase = await page.evaluate(() => ({
    mode: window.__gasing().state.mode,
    phase: window.__gasing().state.phase,
  }));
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
  await page.keyboard.press('r');
  assert.equal((await state()).rivals[0].id, 'enzo-p2');
  await page.evaluate(() => {
    const g = window.__gasing();
    g.state.player.rpm = 0;
    g.step(2);
  });
  await page.getByText('Enzo wins', { exact: true }).waitFor();
  await action('Next round');
  assert.equal((await state()).versusP2Wins, 1);
  assert.equal((await state()).versusRound, 2);

  await page.getByRole('button', { name: /^Title$/i }).click();
  await page.getByRole('button', { name: /Master Codex/i }).click();
  const codexCount = await page.locator('.gasing-codex-card').count();
  assert.equal(codexCount, 9, 'Master Codex must display all 9 painted portraits');

  await action(/^Title$/);
  await action(/How to play/);
  await action(/Practice duel/);
  await page.getByRole('button', { name: /½×/ }).waitFor();
  await page.keyboard.press('t');
  await page.getByRole('button', { name: /1×/ }).waitFor();
  await page.evaluate(() => window.__gasing().launchNow());
  await page.getByText(/✓ Perfect launch/).waitFor();
  await action(/^Title$/);
  await action(/Master Codex/);
  // 8. Mobile viewport check
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  const mobileOk = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2);
  assert.equal(mobileOk, true, 'Mobile layout must not horizontally overflow');

  assert.equal(errors.length, 0, `Unexpected browser errors: ${errors.join(' | ')}`);
  console.log(
    'Crown of the Gasing E2E suite passed (WebGL, portraits, duel, Forge, practice, career, replay persistence, Endless, Daily, 2P Versus, Codex, mobile).',
  );
} finally {
  await browser.close();
}
