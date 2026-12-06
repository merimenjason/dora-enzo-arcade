import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
// The menu's own checks read the arcade's size from GAMES in app/page.tsx (the same way tests/readme.mjs does).
const GAME_COUNT = [...readFileSync(new URL('../../app/page.tsx', import.meta.url), 'utf8').matchAll(/href:'(\/[\w-]+)'/g)].length;
const ICON_COUNT = (readFileSync(new URL('../../app/arcade-icons.ts', import.meta.url), 'utf8').match(/ICONS = new Set\(\[([^\]]*)\]/)[1].match(/'[\w-]+'/g) ?? []).length;
const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const words = (n) => n >= 100 ? ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' and ' + words(n % 100) : '') : n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
const browser = await chromium.launch();
try {
 for (const route of ['chin-x-pit','fighter','escape','kart','hop','soccer','survival','adventure','checkpoint','checkpoint-remake','dust-bath','mountain-retreat','paw-buster','fluff-forge','fluffstevania','express','moonlight','pinball','detectives','hunt','putt','roll','pawhaven']) {
  const page = await browser.newPage();
  page.setDefaultTimeout(20000);
  await page.goto(`http://localhost:3000/${route}`);
  const link = page.getByRole('link', { name: /MAIN ARCADE|← ARCADE/ });
  assert.equal(await link.count(), 1, route);
  assert.equal(await link.getAttribute('href'), '/');
  await link.click();
  await page.waitForSelector('.arcade-grid');
  assert.equal(await page.locator('.arcade-card').count(),122);
  console.log(`PASS ${route} → main arcade (120 game cards)`);
  await page.close();
 }
 {
  // The genre buttons filter the cards, the choice goes in the address, and it survives a reload.
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(20000);
  await page.goto('http://localhost:3000/');
  await page.waitForLoadState('networkidle');
  const puzzle = page.locator('.arcade-filter button[data-genre="puzzle"]');
  const want = Number(await puzzle.locator('span').textContent());
  assert.ok(want > 5 && want < 86);
  await puzzle.click();
  assert.equal(await page.locator('.arcade-card').count(), want);
  assert.equal(await puzzle.getAttribute('aria-pressed'), 'true');
  assert.ok(page.url().endsWith('/?genre=puzzle'));
  assert.equal(await page.locator('.arcade-card[href="/fold"] .arcade-number').textContent(), '62', 'cards keep their arcade number');
  await page.reload(); await page.waitForLoadState('networkidle');
  await page.waitForFunction(() => document.querySelectorAll('.arcade-card').length < 86);
  assert.equal(await page.locator('.arcade-card').count(), want);
  await page.locator('.arcade-filter button', { hasText: 'All' }).click();
  assert.equal(await page.locator('.arcade-card').count(), 122);
  assert.ok(!page.url().includes('genre'));
  console.log(`PASS the genre filter (${want} puzzle games), kept in the address`);
  await page.close();
 }
 {
  // Search narrows the cards by title, genre or description, goes in the address, and can be cleared.
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(20000);
  await page.goto('http://localhost:3000/');
  await page.waitForLoadState('networkidle');
  const hero = await page.locator('.arcade-hero').textContent();
  const spelled = words(GAME_COUNT);
  assert.ok(hero.includes(`${spelled[0].toUpperCase()}${spelled.slice(1)} ways to play.`), `the subtitle counts the ${GAME_COUNT} games in words`);
  await page.locator('#arcade-search').fill('pinball');
  await page.waitForFunction((all) => document.querySelectorAll('.arcade-card').length < all, GAME_COUNT);
  assert.ok(await page.locator('.arcade-card[href="/pinball"]').count() === 1);
  assert.ok(page.url().includes('q=pinball'));
  assert.match(await page.locator('.arcade-status').innerText(), new RegExp(`Showing \\d+ of ${GAME_COUNT} games`));
  await page.locator('#arcade-search').fill('zzzz no such game');
  await page.locator('.arcade-empty').waitFor();
  assert.equal(await page.locator('.arcade-card').count(), 0);
  await page.locator('.arcade-empty .arcade-reset').click();
  assert.equal(await page.locator('.arcade-card').count(), GAME_COUNT);
  assert.ok(!page.url().includes('q='));
  await page.goto('http://localhost:3000/?genre=cozy&q=snow');
  await page.waitForLoadState('networkidle');
  await page.waitForFunction(() => document.querySelectorAll('.arcade-card').length < 20);
  assert.equal(await page.locator('#arcade-search').inputValue(), 'snow', 'a shared search link fills the box');
  assert.equal(await page.locator('.arcade-filter button[data-genre="cozy"]').getAttribute('aria-pressed'), 'true');
  console.log('PASS search filters by title, genre and description, kept in the address, with an empty state');
  // "/" jumps to the search box.
  await page.goto('http://localhost:3000/'); await page.waitForLoadState('networkidle');
  await page.keyboard.press('/');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'arcade-search');
  console.log('PASS "/" focuses the search box');
  await page.close();
 }
 {
  // Pixel-art icons stay 64x64; the two detailed illustrations retain 512x512 source detail.
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(20000);
  await page.goto('http://localhost:3000/');
  await page.waitForLoadState('networkidle');
  const icons = page.locator('.arcade-grid .arcade-icon');
  assert.equal(await icons.count(), ICON_COUNT);
  for (const img of await icons.all()) await img.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => [...document.querySelectorAll('.arcade-grid .arcade-icon')].every((i) => {
    const detailed = /\/(iron-whisker|whiskerwatch)\.png$/.test(i.getAttribute('src'));
    const size = detailed ? 512 : 64;
    return i.complete && i.naturalWidth === size && i.naturalHeight === size;
  }));
  for (const slug of ['iron-whisker', 'whiskerwatch']) {
    const icon = page.locator(`.arcade-grid .arcade-card[href="/${slug}"] .arcade-icon`);
    assert.equal(await icon.evaluate((i) => getComputedStyle(i).imageRendering), 'auto', `${slug} scales smoothly`);
  }
  assert.equal(await page.locator('.arcade-grid .arcade-cabinet').count(), GAME_COUNT - ICON_COUNT);
  assert.equal(await page.locator('.arcade-card[href="/dusty-hollow"] img').getAttribute('src'), '/arcade/icons/dusty-hollow.png');
  const wide = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  assert.ok(wide, 'no sideways scroll on a desktop screen');
  console.log(`PASS ${ICON_COUNT} icons load at their intended resolution and the other ${GAME_COUNT - ICON_COUNT} games show the cabinet fallback`);
  // A game whose icon fails to load falls back to the cabinet with its emoji on the screen.
  // Fighter's icon fails before the page hydrates, Durian Runtuh's only when it is scrolled into view.
  for (const [slug, emoji] of [['fighter', null], ['durian-runtuh', /🌰/]]) {
    const blocked = await browser.newPage();
    await blocked.route(`**/arcade/icons/${slug}.png`, (route) => route.abort());
    await blocked.goto(page.url());
    await blocked.waitForLoadState('networkidle');
    const card = blocked.locator(`.arcade-grid .arcade-card[href="/${slug}"]`);
    await card.scrollIntoViewIfNeeded();
    await card.locator('.arcade-cabinet-screen').waitFor();
    if (emoji) assert.match(await card.locator('.arcade-cabinet-screen').textContent(), emoji);
    await blocked.close();
  }
  console.log('PASS a game whose icon fails to load shows the cabinet fallback');
  // The About button tells a game's story without leaving the menu.
  await page.locator('button[aria-label="About Fluff Forge"]').click();
  const about = page.locator('dialog.arcade-about');
  await about.waitFor();
  assert.match(await about.innerText(), /Fluff Forge[\s\S]*platformer course/);
  assert.equal(await about.locator('a.arcade-about-play').getAttribute('href'), '/fluff-forge');
  await page.keyboard.press('Escape');
  assert.equal(await about.evaluate((d) => d.open), false);
  console.log('PASS the About dialog shows the description and a Play link, and Escape closes it');
  await page.close();
 }
 {
  // On a phone the genre shelf is a row of chips, cards fit the screen and nothing scrolls sideways.
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(20000);
  await page.goto('http://localhost:3000/');
  await page.waitForLoadState('networkidle');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll on a phone');
  const first = await page.locator('.arcade-card').first().boundingBox();
  assert.ok(first.x >= 0 && first.x + first.width <= 390 && first.y < 844, 'the first card is on screen');
  const chip = await page.locator('.arcade-filter button[data-genre="action"]').boundingBox();
  assert.ok(chip.height >= 40, 'genre chips are comfortable to tap');
  console.log('PASS the phone layout: chips, on-screen cards, no sideways scroll');
  await page.close();
 }
 {
  // Picking a cabinet puts it at the top of the menu next time.
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(20000);
  await page.goto('http://localhost:3000/');
  await page.waitForLoadState('networkidle');
  assert.equal(await page.locator('.arcade-continue').count(), 0);
  await page.locator('.arcade-card[href="/hayloft"]').click();
  await page.waitForURL('**/hayloft');
  await page.goto('http://localhost:3000/');
  const go = page.locator('.arcade-continue');
  await go.waitFor();
  assert.equal(await go.getAttribute('href'), '/hayloft');
  assert.match(await go.innerText(), /CONTINUE PLAYING[\s\S]*Hayloft Tycoon/);
  const box = await go.boundingBox();
  assert.ok(box.y < 844 && box.x >= 0 && box.x + box.width <= 390, 'shortcut sits on the phone screen');
  await page.screenshot({ path: process.env.SHOT ?? '/dev/null' }).catch(() => {});
  console.log('PASS the last game picked shows as Continue playing at the top');
  // Heading home through a game's own arcade link remembers that game too.
  await page.goto('http://localhost:3000/parade');
  await page.locator('main[data-ready="true"]').waitFor();
  await page.locator('a[href="/"]').first().click();
  await page.waitForURL('http://localhost:3000/');
  await page.waitForFunction(() => document.querySelector('.arcade-continue')?.getAttribute('href') === '/parade');
  console.log('PASS heading home from a game makes it the Continue playing game');
  await page.waitForFunction(() => document.querySelectorAll('.arcade-earlier a').length === 1);
  assert.equal(await page.locator('.arcade-earlier a').getAttribute('href'), '/hayloft');
  assert.equal(await page.locator('.arcade-card[href="/hayloft"] .arcade-badge-played').count(), 1);
  console.log('PASS the game before it shows under Recently played, and its card is marked as played');
  await page.close();
 }
} finally { await browser.close(); }
