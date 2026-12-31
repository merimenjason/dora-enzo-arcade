import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base = process.env.BASE_URL ?? 'http://localhost:3000';
const browser = await chromium.launch({ args: ['--mute-audio'] });
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  p.setDefaultTimeout(60000);
  const errors = [];
  // Supply the standard pad layout without requiring a controller on CI.
  await p.addInitScript(() => {
    const buttons = Array.from({ length: 16 }, () => ({ pressed: false }));
    window.pressPad = (i, down) => {
      buttons[i].pressed = down;
    };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [{ buttons, axes: [0, 0] }] });
  });
  const pad = async (i) =>
    p.evaluate(
      (i) =>
        new Promise((resolve) => {
          window.pressPad(i, true);
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              window.pressPad(i, false);
              requestAnimationFrame(() => resolve());
            }),
          );
        }),
      i,
    );
  p.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  const shot = async (name) => {
    await p.waitForTimeout(540);
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/last-jam-' + name + '.png' });
  };
  const panel = async (name) => p.waitForSelector('main[data-scene=' + name + '][data-ready=true]');
  const click = async (name) =>
    p
      .getByRole('button', { name, exact: typeof name === 'string' })
      .first()
      .click();
  await p.goto(base + '/last-jam');
  await panel('title');
  await shot('title');
  await click('Settings');
  await click(/assist on next match/i);
  await click('Done');
  await p.reload();
  await panel('title');
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('kallang-voltage-v1')).assisted), true);
  await click(/Start career/i);
  await panel('club');
  await shot('club');
  await click('Squad');
  await panel('squad');
  await shot('squad');
  await click('Transfers');
  await panel('market');
  await shot('market');
  await click('Standings');
  await panel('table');
  await shot('table');
  await click('Fixture');
  await click(/match night/i);
  await panel('story');
  await shot('story');
  await click('Skip');
  await panel('brief');
  await shot('brief');
  await click(/roll out/i);
  await panel('skate');
  await p.waitForTimeout(1950);
  await shot('rink');
  await p.keyboard.press('Escape');
  await panel('pause');
  await shot('pause');
  await click('Guide');
  await panel('guide');
  await shot('guide');
  await p.keyboard.press('Escape');
  await panel('pause');
  await pad(0);
  await panel('skate');
  await pad(9);
  await panel('pause');
  await click('Quit match');
  await click('Leave this match?');
  await panel('club');
  await click('Training rink');
  await panel('warm');
  await shot('warm');
  await click(/fresh wheels/i);
  await panel('brief');
  await click(/roll out/i);
  await p.keyboard.down('ArrowUp');
  await p.keyboard.down('ArrowRight');
  await panel('news');
  await shot('news');
  await p.keyboard.up('ArrowRight');
  await p.keyboard.up('ArrowUp');
  assert.match(await p.locator('.lj-paper h2').innerText(), /drill passed/i);
  await click('Replay');
  await panel('replay');
  await p.keyboard.press('Escape');
  await panel('news');
  await click(/training rink/i);
  await panel('warm');
  await click(/the last line/i);
  await click(/roll out/i);
  await p.waitForTimeout(3550);
  await shot('guard');
  await pad(9);
  await panel('pause');
  await pad(1);
  await panel('skate');
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('kallang-voltage-v1')).course), 1);
  assert.deepEqual(errors, []);
  console.log('Last Jam at Kallang smoke passed');
} finally {
  await browser.close();
}
