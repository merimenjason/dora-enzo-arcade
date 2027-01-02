import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

const browser = await chromium.launch({ headless: true });
const errors = [];

const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
});

await page.goto(`${BASE_URL}/tinkervale`, { waitUntil: 'networkidle' });
await page.waitForSelector('main[data-ready="true"]', { timeout: 15000 });
await page.waitForFunction(() => window.__tinkervale?.()?.spritesLoaded?.() === true, { timeout: 15000 });

// 1. Title screen + Tinker Bench + Toy-Theater Codex
await page.getByRole('button', { name: /tinker bench/i }).click();
await page.waitForSelector('text=Tinker Bench', { timeout: 5000 });
await page.getByRole('button', { name: 'Back', exact: true }).click();

await page.getByRole('button', { name: /toy-theater/i }).click();
await page.waitForSelector('text=Baron Tin-Crank', { timeout: 5000 });
await page.getByRole('button', { name: 'Back', exact: true }).click();

// 2. Start Standard Run, place Contraptions, trigger Mallet Overclock & Wind-Up Pulse, Pause/Resume
await page.getByRole('button', { name: /enter workshop/i }).click();
await page.waitForSelector('[aria-label="Contraption Toolbelt"]', { timeout: 5000 });

const built = await page.evaluate(() => {
  const api = window.__tinkervale();
  api.place(1, 'spring');
  api.place(2, 'saw');
  api.step(12, { bashTap: true, pulseTap: true });
  const afterSwap = api.switchPartner();
  api.step(6, { bashTap: true });
  return {
    contraptions: api.state.contraptions.length,
    phase: api.state.phase,
    pulseCd: api.state.player.pulseCd,
    afterSwap,
  };
});
assert.equal(built.phase, 'playing');
assert.equal(built.contraptions, 2, 'placed Spring-Flipper and Spin-Saw cleanly');
assert.ok(built.pulseCd > 0, 'Tandem Carillon Pulse fired cleanly');
assert.equal(built.afterSwap, 'enzo', 'switches equal lead cleanly to Enzo');
await page.keyboard.press('Tab');
const backToDora = await page.evaluate(() => window.__tinkervale().state.activePartner);
assert.equal(backToDora, 'dora', 'Tab hotkey swaps lead back to Dora');

// Pause & Resume via keyboard
await page.keyboard.press('p');
await page.waitForSelector('text=Workshop Intermission', { timeout: 5000 });
await page.getByRole('button', { name: /resume defense/i }).click();

// 3. Daily Seeded Diorama run
await page.getByRole('button', { name: /^title$/i }).click();
await page.getByRole('button', { name: /daily seeded diorama/i }).click();
const dailyMode = await page.evaluate(() => window.__tinkervale().state.mode);
assert.equal(dailyMode, 'daily', 'Daily Seeded Diorama starts in daily mode');

// 4. Mobile Touch Viewport Check (390x844, zero horizontal overflow)
const mobilePage = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
mobilePage.on('pageerror', (e) => errors.push(`mobile pageerror: ${e.message}`));
await mobilePage.goto(`${BASE_URL}/tinkervale`, { waitUntil: 'networkidle' });
await mobilePage.waitForSelector('main[data-ready="true"]', { timeout: 15000 });
const overflow = await mobilePage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
assert.ok(overflow <= 2, `Expected no mobile horizontal overflow, got ${overflow}px`);

await browser.close();
assert.equal(errors.length, 0, `Unexpected browser errors:\n${errors.join('\n')}`);
console.log(
  'Tinkervale E2E suite passed (stop-motion sprites, contraption placement, Mallet/Pulse, Pause, Tinker Bench, Toy-Theater Codex, Daily Diorama, mobile).'
);
