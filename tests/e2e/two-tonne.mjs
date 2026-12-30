import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  p.setDefaultTimeout(100000);
  const errors = [];
  p.on('console', (msg) => {
    if (msg.type() === 'error') console.log(msg.text().slice(0, 240));
  });
  p.on('pageerror', (e) => errors.push(e.message));
  const at = (m) => p.waitForSelector('main[data-ready=true][data-mode=' + m + ']');
  const click = (name) => p.getByRole('button', { name }).first().click();
  const snap = (name) =>
    process.env.SHOTS ? p.screenshot({ path: process.env.SHOTS + '/tt-' + name + '.jpg' }) : null;
  await p.goto((process.env.BASE_URL || 'http://localhost:3000') + '/two-tonne');
  await at('title');
  await snap('title');
  await click(/Start a shift/);
  await at('harbour');
  await snap('port');
  await click(/Pot Luck/);
  await at('brief');
  await snap('brief');
  await click(/Cast off/);
  await p.waitForSelector('main[data-mode=playing],main[data-mode=error]');
  assert.equal(
    await p.locator('main.tt').getAttribute('data-mode'),
    'playing',
    errors.join('\n') || 'Unable to create WebGL renderer',
  );
  await p.keyboard.press('Space');
  await p.waitForSelector('.tt-tension');
  await p.keyboard.down('j');
  await p.waitForTimeout(400);
  await p.keyboard.up('j');
  await snap('play');
  await p.keyboard.press('Escape');
  await at('paused');
  await click('Manual');
  await at('guide');
  await click(/Back/);
  await at('paused');
  await click('Resume');
  await at('playing');
  assert.equal(await p.locator('.tt-live canvas').count(), 2);
  await p.keyboard.press('Escape');
  await click('Recovery board');
  await at('harbour');
  await p.evaluate(() => {
    const records = Array.from({ length: 18 }, (_, i) => ({ time: i < 12 ? 4500 : 0, stars: i < 12 ? 2 : 0 }));
    localStorage.setItem(
      'two-tonne-salvage-v1',
      JSON.stringify({ parts: [1, 2, 3, 1], records, contracts: 12, rig: 1, scrap: 10 }),
    );
  });
  await p.reload();
  await at('title');
  await click('Back to port');
  await click('Rush');
  await click('The Landlord');
  await at('brief');
  await click(/Cast off/);
  await at('playing');
  await p.keyboard.press('Space');
  await p.waitForSelector('.tt-tension');
  await snap('rush');
  assert.match(await p.locator('.tt-live').innerText(), /Gates 0\/13/);
  assert.deepEqual(errors, []);
  console.log('PASS Two Tonne Tango • harbour, contract, 3D, rope, pause, guide');
} finally {
  await browser.close();
}
