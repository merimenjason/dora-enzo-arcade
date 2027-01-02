import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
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

  await page.goto(`${BASE}/prismkeep`, { waitUntil: 'networkidle' });
  await page.waitForSelector('main[data-ready="true"]', { timeout: 15000 });

  // 1. Title screen painted Art-Nouveau key art & full-bleed canvas
  await page.waitForFunction(
    () => {
      const img = document.querySelector('img[src="/art/prismkeep/title.webp"]');
      return Boolean(img && img.complete && img.naturalWidth > 400);
    },
    { timeout: 10000 },
  );

  // Wait for all 17 live painted stained-glass sprites & Sanctum backdrops to decode
  await page.waitForFunction(() => window.__prismkeep?.().spritesLoaded() === true, { timeout: 15000 });

  const canvasBox = await page.locator('canvas.pk-canvas').boundingBox();
  assert(canvasBox && canvasBox.width >= 1000 && canvasBox.height >= 600, 'Full-bleed canvas must fill viewport');

  const click = (name) => page.getByRole('button', { name }).click({ timeout: 6000 });
  await click(/How to play/);
  await click(/^precision$/i);
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => window.__prismkeep().state.save.aim), 'precision');

  // 2. Enter Sanctum, aim in Clockwork Time-Still, execute Mirror-Bank Prism-Slice & Astrolabe Pulse!
  await page.getByRole('button', { name: /Enter Sanctum/i }).click();
  await page.waitForTimeout(200);

  const playMetrics = await page.evaluate(() => {
    const g = window.__prismkeep();
    const m = g.state.mirrors[0];
    g.step(8, { aimHold: true, aimX: m.x, aimY: m.y });
    const hadPreview = g.state.player.previewRay.length >= 1;
    g.step(1, { aimHold: false, sliceRelease: true, pulseTap: true, aimX: m.x, aimY: m.y });
    g.step(12, {});
    return {
      phase: g.state.phase,
      hadPreview,
      slices: g.state.slicesRun,
      mirrorsCount: g.state.mirrors.length,
    };
  });
  assert.equal(playMetrics.phase, 'playing');
  assert.equal(playMetrics.hadPreview, true, 'Time-Still aiming must show geometric Ricochet preview ray');
  assert(playMetrics.slices >= 1, 'Releasing aim must execute Prism-Slice');
  assert(playMetrics.mirrorsCount >= 6, 'Astrolabe Pulse must drop a living Prism Mirror');

  // 3. Pause with P key and resume
  await page.keyboard.press('p');
  await page.waitForSelector('text=Sanctum Paused');
  await page.getByRole('button', { name: /Resume Sanctum/i }).click();

  // 4. Open The Glassworks, unlock Star-Refractor Lens, verify persistence across reload!
  await page.evaluate(() => {
    const g = window.__prismkeep();
    g.state.save.bankLumina = 500;
    g.openWorkshop();
  });
  await page.waitForSelector('text=The Glassworks');
  await page.getByRole('button', { name: /Star-Refractor/i }).click();
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('main[data-ready="true"]', { timeout: 15000 });
  const reloadedLens = await page.evaluate(() => window.__prismkeep().state.save.selectedLens);
  assert.equal(reloadedLens, 'starrefract', 'Unlocked Lens must persist across reload');

  // 5. Open Rose Gallery and confirm all 4 painted Archons load cleanly
  await page.getByRole('button', { name: /Rose Gallery/i }).click();
  await page.waitForSelector('text=Vitrarius');
  await page.waitForFunction(
    () => {
      const imgs = [...document.querySelectorAll('img[src^="/art/prismkeep/boss-"]')];
      return imgs.length === 4 && imgs.every((im) => im.complete && im.naturalWidth > 128);
    },
    { timeout: 10000 },
  );

  // 6. Test Daily Seeded Sanctum entry
  await page.getByRole('button', { name: /^Title$/i }).click();
  await page.getByRole('button', { name: /Daily Seeded Sanctum/i }).click();
  const dailyState = await page.evaluate(() => ({
    mode: window.__prismkeep().state.mode,
    phase: window.__prismkeep().state.phase,
    shardCount: window.__prismkeep().state.shards.length,
  }));
  assert.equal(dailyState.mode, 'daily');
  assert.equal(dailyState.phase, 'playing');
  assert(dailyState.shardCount >= 2, 'Daily Sanctum must grant starting lens shard + daily bonus shard');

  // Shoot a generated puzzle with an actual integer pointer, save its
  // wallpaper, then revisit the framed artwork on a fresh page.
  await page.keyboard.press('p');
  await click(/Abandon run/);
  await click(/Hunts & Trials/);
  await click(/^Knight$/);
  await click(/Vitrarius/);
  assert.equal(await page.evaluate(() => window.__prismkeep().state.rank), 1);
  await page.keyboard.press('Escape');
  await click(/Abandon run/);
  await click(/Hunts & Trials/);
  await click(/Daily geometry/);
  const angle = await page.evaluate(() => window.__prismkeep().state.puzzleHint);
  const x = Math.round(((190 + 300 * Math.cos(angle)) * canvasBox.width) / 1280);
  const y = Math.round(((380 + 300 * Math.sin(angle)) * canvasBox.height) / 760);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForFunction(() => window.__prismkeep().state.player.forecast.hits === 3, null, { timeout: 3000 });
  await page.mouse.up();
  await click(/Frame in gallery/);
  await click(/Replay best shot/);
  await page.waitForSelector('canvas[aria-label="Best shot replay"][width="1280"]');
  await click(/Show rose window/);
  await page.getByRole('combobox', { name: /Frame/ }).selectOption('line');
  const [download] = await Promise.all([page.waitForEvent('download'), click(/Save wallpaper/)]);
  const png = await readFile(await download.path());
  assert.equal(png.toString('ascii', 1, 4), 'PNG');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [2560, 1440]);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('main[data-ready="true"]');
  await click(/Rose Gallery/);
  await click(/^Windows$/);
  await page.waitForSelector('canvas[aria-label="Stained glass from your slices"][width="2560"]');
  const saved = await page.evaluate(() => window.__prismkeep().state.save);
  assert.equal(saved.windows.length, 1);
  assert.equal(saved.windows[0].paths[0].hits, 3);
  assert.equal(saved.aim, 'precision');
  await click(/^Title$/);
  await click(/Enter Sanctum/);

  // 7. Mobile viewport check (390x844)
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  const mobileOk = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2);
  assert.equal(mobileOk, true, 'Mobile layout must not horizontally overflow');

  assert.equal(errors.length, 0, `Unexpected browser errors: ${errors.join(' | ')}`);
  console.log(
    'Prismkeep E2E suite passed (Art-Nouveau sprites, Time-Still/Slice/Mirror Web, Pause, Glassworks save, Rose Gallery, Daily Sanctum, hunt ranks, geometry, replay, PNG, reload, mobile).',
  );
} finally {
  await browser.close();
}
