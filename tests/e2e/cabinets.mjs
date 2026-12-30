import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base = process.env.BASE_URL ?? 'http://localhost:3000';
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 }, hasTouch: true });
  await p.addInitScript(() => {
    // Check the actual frames painted on the canvas, including transient action poses.
    window.painted = new Set();
    const drawImage = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
      if (image instanceof HTMLImageElement) window.painted.add(new URL(image.src).pathname);
      return drawImage.call(this, image, ...args);
    };
    window.pad = { buttons: Array.from({ length: 16 }, () => ({ pressed: false })), axes: [0, 0] };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [window.pad] });
  });
  const errors = [];
  p.on('pageerror', (err) => errors.push(err.message));
  const mode = async (name) =>
    p.waitForSelector('main[data-ready=true][data-mode=' + name + ']', { timeout: 15000 });
  const shot = async (name) => {
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + name + '.png' });
  };
  for (const slug of ['sunspoke', 'lotus-leap', 'claw-current', 'bao-belt', 'copper-canyon']) {
    await p.goto(base + '/' + slug);
    await mode('title');
    await p.waitForLoadState('networkidle');
    const portraits = await p
      .locator('.cab-cast img')
      .evaluateAll((images) => images.map((i) => new URL(i.src).pathname));
    assert.deepEqual(
      portraits,
      ['dora', 'enzo'].map((who) => '/cabinets/' + slug + '/' + who + '.webp'),
    );
    await shot(slug + '-title');
    await p.getByRole('button', { name: /Play/ }).tap();
    await mode('play');
    await p.waitForFunction(() => +document.querySelector('canvas').dataset.tick > 38);
    await shot(slug);
    const painted = await p.evaluate(() => Array.from(window.painted));
    for (const image of portraits) assert.ok(painted.includes(image), image + ' should appear during play');
    if (slug !== 'lotus-leap') {
      if (slug === 'sunspoke') await p.keyboard.press('Space');
      if (slug === 'copper-canyon') await p.keyboard.down('ArrowDown');
      if (slug === 'claw-current') await p.locator('canvas').tap({ position: { x: 580, y: 265 } });
      if (slug === 'bao-belt') {
        const box = await p.locator('canvas').boundingBox();
        // The opening ticket is two pandan buns from the second basket.
        for (let j = 0; j < 2; j++) {
          await p.touchscreen.tap(box.x + (box.width * 330) / 1200, box.y + (box.height * 470) / 675);
          await p.waitForTimeout(65);
        }
      }
      await p.waitForFunction(() => window.painted.size >= 4, null, { timeout: 4000 });
      await shot(slug + '-action');
      if (slug === 'copper-canyon') await p.keyboard.up('ArrowDown');
    }
    await p.keyboard.press('Escape');
    await mode('pause');
    await p.keyboard.press('Space');
    await mode('play');
    await p.keyboard.press('r');
    if (slug === 'lotus-leap') {
      for (const k of 'RRDRRU')
        await p.keyboard.press('Arrow' + { R: 'Right', D: 'Down', U: 'Up' }[k], { delay: 70 });
      await mode('won');
      assert.equal(await p.evaluate(() => window.painted.size), 4);
      await p.reload();
      await mode('title');
      assert.match(await p.locator('.cab-level').innerText(), /Snail trail/);
    } else {
      await p.locator('.cab-buttons button').last().tap();
      await p.keyboard.press('Escape');
      await mode('pause');
      await p.getByRole('button', { name: 'Stages' }).click();
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await shot(slug + '-phone');
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.evaluate(() => (window.pad.buttons[1].pressed = true));
    await mode('play');
    await p.evaluate(() => (window.pad.buttons[1].pressed = false));
    assert.equal(await p.locator('.cab-bar strong').innerText(), 'Daily');
    await p.setViewportSize({ width: 844, height: 390 });
    await p.waitForFunction(() => +document.querySelector('canvas').dataset.tick > 60);
    await shot(slug + '-daily');
    for (const width of [844, 667]) {
      await p.setViewportSize({ width, height: 375 });
      assert.equal(
        await p.evaluate(() => {
          const r = document.querySelector('canvas').getBoundingClientRect();
          return [...document.querySelectorAll('.cab-buttons button')].some((b) => {
            const q = b.getBoundingClientRect();
            return q.left < r.right && q.right > r.left && q.bottom > r.top && q.top < r.bottom;
          });
        }),
        false,
        'controls outside play area',
      );
    }
    await p.keyboard.press('Escape');
    await mode('pause');
    await p.getByRole('button', { name: 'Stages' }).click();
    await mode('title');
    await p.setViewportSize({ width: 1280, height: 800 });
    console.log('PASS', slug);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
