// Court Clerk in the browser, muted, at 1536×960: the menu card, the title (Start, Stamp book, Settings with Sound and
// Reset), then every day's new thing with real clicks and keys: day 1 a gate by mouse and by number key and the Stamp
// button; day 2 a witness click and W; day 3 Send Enzo by button and E (Enzo runs off, comes back, holds up the scroll);
// day 4 two witnesses; day 5 The Wheel; day 6 a heard-not-seen bubble; day 7 two deeds; day 8 an excuse and the Court of
// Fibs; a wrong send and its message naming the clue; three wrong sends adjourning the court and the day restarting;
// Enter/Space stamping; Esc pause, Resume, Restart the day, Settings, the stamp book, the ending after day 10, Reset
// progress, and the back link. Checks every painted animation really changes frames, text contrast on every overlay
// (4.5:1), no sideways scroll, and no page errors. Needs `npm run dev` (or BASE_URL) and Playwright.
// SHOTS=<dir> saves screenshots (default /Users/jasonchua/arcade-protos/court-clerk/shots when it exists).
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire(process.cwd() + '/')('playwright')); }

const base = process.env.BASE_URL ?? 'http://localhost:3000';
const SHOTS = process.env.SHOTS ?? (existsSync('/Users/jasonchua/arcade-protos/court-clerk/shots') ? '/Users/jasonchua/arcade-protos/court-clerk/shots' : '');
const browser = await chromium.launch({ args: ['--mute-audio'] });
const errors = [];
let checks = 0;
const ok = (v, msg) => { assert.ok(v, msg); checks++; };
const page = await browser.newPage({ viewport: { width: 1536, height: 960 } });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' && !/favicon|fonts\.g/.test(m.text())) errors.push(m.text()); });
page.setDefaultTimeout(15000);
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/court-clerk-${n}.png` }); };
const st = () => page.evaluate(() => window.__clerk());
const btn = (name) => page.getByRole('button', { name });
const until = async (fn, msg, ms = 8000) => { const t = Date.now(); for (;;) { const s = await st(); if (fn(s)) return s; if (Date.now() - t > ms) throw new Error('timed out: ' + msg + ' ' + JSON.stringify({ ...s, poses: undefined })); await wait(80); } };
/** every line of text on the open overlays and HUD reads at 4.5:1 or better against what is behind it */
const readable = async (where) => {
  const bad = await page.evaluate(() => {
    const px = (s) => (s.match(/[\d.]+/g) || []).map(Number);
    const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const bgOf = (el) => { for (let n = el; n; n = n.parentElement) { const c = px(getComputedStyle(n).backgroundColor); if (c.length === 3 || c[3] > 0.85) return c.slice(0, 3); } return [0, 0, 0]; };
    const out = [];
    for (const el of document.querySelectorAll('.cc-root *')) {
      if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      const fg = px(cs.color).slice(0, 3), bg = bgOf(el), a = lum(fg), b = lum(bg), ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
      if (ratio < 4.5) out.push(`${el.className || el.tagName}: "${el.textContent.trim().slice(0, 40)}" ${ratio.toFixed(2)}`);
    }
    return out;
  });
  assert.deepEqual(bad, [], `${where}: unreadable text`); checks++;
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  ok(!sideways, `${where}: no sideways scroll`);
};
/** a pose really moves: its frame or transform changes over time */
const moves = async (sel, ms, what) => {
  const look = () => page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => `${e.dataset.sheet}:${e.dataset.frame}:${getComputedStyle(e).transform}:${getComputedStyle(e.parentElement).transform}:${e.closest('.cc-at')?.style.left}`).join('|'), sel);
  const seen = new Set(); const t = Date.now();
  while (Date.now() - t < ms) { seen.add(await look()); await wait(60); }
  ok(seen.size > 1, `${what} moves (${[...seen].slice(0, 3).join(' / ')})`);
};
/** records every pose the page shows from now on (sampled every 60ms), so a pose that only flashes by is still seen */
const recordPoses = () => page.evaluate(() => { const w = window; clearInterval(w.__poseT); w.__seen = {}; w.__poseT = setInterval(() => { const p = w.__clerk?.().poses; if (!p) return; for (const k of ['doraAnim', 'enzoAnim', 'magAnim', 'guard', 'gateOpen', 'soulAnim']) { (w.__seen[k] ??= {})[String(p[k])] = 1; } }, 60); });
const sawPoses = async (key, want, what) => { const seen = await page.evaluate((k) => Object.keys(window.__seen?.[k] ?? {}), key); for (const v of want) ok(seen.includes(String(v)), `${what}: ${key} showed ${v} (saw ${seen.join(', ')})`); };
const answer = async () => (await st()).answer;
const pickByKey = async (g) => { await page.keyboard.press(g === 10 ? '0' : String(g)); await until((s) => s.pick === g, 'picked ' + g); };
const stampRight = async () => {
  const g = await answer(); await pickByKey(g); await page.keyboard.press('Enter');
  await until((s) => s.phase === 'right', 'right verdict');
  await page.locator('.cc-verdict').waitFor();
  await page.keyboard.press('Enter');
  await until((s) => s.phase !== 'right', 'after verdict');
};
const clearDay = async () => { for (let i = 0; i < 20; i++) { const s = await st(); if (s.screen !== 'court' || s.phase === 'dayDone') break; if (s.phase !== 'case') { if (await page.locator('.cc-verdict').count()) await page.keyboard.press('Enter'); await wait(250); continue; } await stampRight(); } };
const openCourt = async () => { await until((s) => s.screen === 'intro', 'intro card'); await readable('intro card'); await page.keyboard.press('Enter'); await until((s) => s.screen === 'court', 'court open'); await wait(700); };

// ---- menu card and the title
await page.goto(base);
await page.getByRole('link', { name: /Court Clerk/ }).first().click();
await page.waitForSelector('main[data-ready="true"]');
await page.evaluate(() => localStorage.removeItem('court-clerk-v1'));
await page.reload(); await page.waitForSelector('main[data-ready="true"]');
ok((await st()).screen === 'title', 'title first'); await shot('01-title'); await readable('title');
await btn('Settings').click(); await page.locator('[aria-label="Settings"]').waitFor(); await readable('settings'); await shot('02-settings');
await btn(/Sound: On/).click(); ok((await st()).save.sound === false, 'sound toggles off'); await btn(/Sound: Off/).click(); ok((await st()).save.sound === true, 'and on');
await btn('Back').click();
await btn('Stamp book').click(); await until((s) => s.screen === 'book', 'stamp book'); await readable('stamp book'); await shot('03-book');
ok(await page.getByRole('button', { name: /Day 2/ }).isDisabled(), 'day 2 locked at first');
await page.keyboard.press('Escape'); await until((s) => s.screen === 'title', 'Esc leaves the book');
await btn('Start the night shift').click();

// ---- day 1: the ledger
await openCourt(); await shot('04-day1');
await readable('court day 1');
let s = await st();
ok(s.open.join() === '1,2', 'day 1 opens Trays and Queues');
ok(await page.getByRole('button', { name: /Court of Durians: locked/ }).isDisabled(), 'locked gates are dimmed and cannot be picked');
await moves('.cc-at:has(.cc-dora-read) .cc-spr, .cc-at .cc-spr[data-sheet^="dora"]', 3600, 'Dora reading');
await recordPoses();
await moves('.cc-at .cc-spr[data-sheet^="enzo"]', 1400, 'Enzo idle');
await moves('.cc-at .cc-spr[data-sheet="ox"]', 3000, 'Ox-Head standing');
await moves('.cc-at .cc-spr[data-sheet^="mag"]', 4000, 'the magistrate, calm');
await moves('.cc-soul .cc-spr', 800, 'the nervous soul');
ok(await page.locator('.cc-stamp').isDisabled(), 'Stamp waits for a gate');
// a wrong send by mouse: names the clue
const wrong1 = s.open.find((g) => g !== s.answer);
await page.locator('.cc-gate').nth(wrong1 - 1).click(); await until((x) => x.pick === wrong1, 'mouse pick');
await moves('.cc-at .cc-spr[data-sheet^="dora"]', 700, 'Dora writing');
await page.locator('.cc-stamp').click();
await moves('.cc-at .cc-spr[data-sheet^="dora"]', 500, 'Dora stamping');
await until((x) => x.phase === 'wrong', 'wrong verdict');
await page.locator('.cc-verdict').waitFor();
const why = await page.locator('.cc-why').textContent();
ok(/sends (him|her) back\. The ledger says/.test(why), 'the wrong send names the clue that pointed elsewhere: ' + why);
ok((await st()).frown === 1, 'the frown grows one notch');
await moves('.cc-soul .cc-spr, .cc-at .cc-spr[data-sheet^="mag"]', 1500, 'the dismayed soul and the frowning magistrate');
await moves('.cc-at .cc-spr[data-sheet^="enzo"]', 1200, 'Enzo shrugging');
await shot('05-wrong'); await readable('wrong card');
await btn(/Back to the desk/).click(); await until((x) => x.phase === 'case', 'back to the desk');
// right send: mouse pick and the Space key
s = await st(); await page.locator('.cc-gate').nth(s.answer - 1).click(); await page.keyboard.press(' ');
await until((x) => x.phase === 'right', 'right by Space'); await page.locator('.cc-verdict').waitFor();
await moves('.cc-at .cc-spr[data-sheet^="dora"]', 900, 'Dora cheering');
await moves('.cc-at .cc-spr[data-sheet^="mag"]', 1200, 'the magistrate nodding');
await moves('.cc-soul .cc-spr', 900, 'the relieved soul');
await shot('06-right'); await readable('right card');
await btn(/Next soul/).click();
await clearDay();
await until((x) => x.screen === 'done', 'day 1 stamped'); await readable('day done'); await shot('07-day-done');
ok((await st()).save.done.includes(1) && !(await st()).save.stars.includes(1), 'day 1 saved with no star (one wrong send)');
await btn('Day 2').click();

await sawPoses('doraAnim', ['read', 'write', 'stamp', 'worried', 'cheer'], 'Dora on day 1');
await sawPoses('enzoAnim', ['idle', 'shrug', 'cheer'], 'Enzo on day 1');
await sawPoses('guard', [0, 1, 2, 3], 'the guards stand and open the gate');
await sawPoses('magAnim', ['calm', 'nod'], 'the King on day 1');
await sawPoses('soulAnim', ['nervous', 'relieved', 'dismayed'], 'the souls on day 1');
ok((await page.evaluate(() => Object.keys(window.__seen.gateOpen))).some((g) => g !== '0'), 'a gate swings open');

// ---- day 2: the ink blot and the witness
await openCourt(); s = await st();
ok(await page.locator('.cc-blotted').count() === 1, 'an ink blot hides the deed');
ok(/ink blot/i.test(s.hint), 'the hint says to click a witness');
await moves('.cc-wit .cc-spr', 3000, 'the witness idle');
await page.locator('.cc-wit').first().click(); await until((x) => x.asked[0], 'witness asked by click');
await moves('.cc-wit .cc-spr[data-sheet^="wit"]', 900, 'the witness talking');
await moves('.cc-at .cc-spr[data-sheet^="dora"]', 900, 'Dora looking at the witness');
ok(await page.locator('.cc-bubble .cc-pic').count() >= 1, 'the witness bubble shows what it saw'); await shot('08-witness'); await readable('witness');
await stampRight(); s = await st();
await page.keyboard.press('w'); await until((x) => x.asked[0], 'W asks the witness');
await clearDay(); await until((x) => x.screen === 'done', 'day 2 stamped');
ok((await st()).save.stars.includes(2), 'a clean day earns a star');
await btn('Day 3').click();

// ---- day 3: Enzo's scroll
await openCourt(); s = await st();
await page.getByRole('button', { name: /Send Enzo/ }).click();
await until((x) => x.poses?.enzoAnim === 'runOff', 'Enzo runs off');
await moves('.cc-enzo .cc-spr', 500, 'Enzo running off');
await until((x) => x.poses?.enzoAnim === 'runBack', 'Enzo runs back', 4000);
await moves('.cc-enzo .cc-spr', 500, 'Enzo running back');
await until((x) => x.poses?.enzoAnim === 'holdScroll', 'Enzo holds up the scroll', 4000);
ok(await page.locator('.cc-scroll-pics .cc-pic').count() >= 1, 'the scroll shows the scene'); await shot('09-scroll'); await readable('scroll');
await moves('.cc-enzo .cc-spr', 3000, 'Enzo holding up the scroll');
await stampRight();
await page.keyboard.press('e'); await until((x) => x.scroll, 'E sends Enzo');
await clearDay(); await until((x) => x.screen === 'done', 'day 3 stamped'); await btn('Day 4').click();

// ---- day 4: two witnesses disagree
await openCourt(); s = await st();
ok(await page.locator('.cc-wit').count() === 2, 'two witnesses');
await page.keyboard.press('w'); await page.keyboard.press('w'); await until((x) => x.asked.every(Boolean), 'both asked');
await page.keyboard.press('e'); await until((x) => x.poses?.enzoAnim === 'holdScroll', 'scroll', 5000);
await shot('10-disagree'); await stampRight();
await clearDay(); await until((x) => x.screen === 'done', 'day 4 stamped'); await btn('Day 5').click();

// ---- day 5: the mistaken soul goes to The Wheel
await openCourt(); s = await st(); ok(s.answer === 6, 'day 5 opens with an innocent soul');
await page.keyboard.press('e'); await until((x) => x.poses?.enzoAnim === 'holdScroll', 'scroll', 5000);
ok(await page.locator('.cc-scroll-pics .cc-pic').count() === 2, 'the scroll shows the culprit too'); await shot('11-wheel');
await pickByKey(6); await page.keyboard.press('Enter'); await until((x) => x.phase === 'right', 'The Wheel'); await page.locator('.cc-verdict').waitFor(); await page.keyboard.press('Enter');
await clearDay(); await until((x) => x.screen === 'done', 'day 5 stamped'); await btn('Day 6').click();

// ---- day 6: heard, not seen
await openCourt(); await page.keyboard.press('w'); await until((x) => x.asked[0], 'asked');
ok(await page.locator('.cc-bubble [aria-label="heard it"]').count() === 1, 'the bubble shows a sound'); await shot('12-heard');
await clearDay(); await until((x) => x.screen === 'done', 'day 6 stamped'); await btn('Day 7').click();

// ---- day 7: two deeds on one page
await openCourt(); ok(await page.locator('.cc-ledger .cc-pic').count() === 3, 'two deeds and a place on the page'); await shot('13-two-deeds');
await clearDay(); await until((x) => x.screen === 'done', 'day 7 stamped'); await btn('Day 8').click();

// ---- day 8: the excuse, the Court of Fibs, and an adjournment
await openCourt(); s = await st();
ok(await page.locator('.cc-excuse').isVisible(), 'the soul speaks an excuse'); await shot('14-excuse'); await readable('excuse');
ok(s.answer === 9, 'the first excuse is a fib');
for (let i = 1; i <= 3; i++) {
  const w = s.open.find((g) => g !== s.answer && g !== 1 + i);
  await pickByKey(w); await page.keyboard.press('Enter');
  await until((x) => x.phase === (i < 3 ? 'wrong' : 'adjourned'), 'wrong ' + i);
  await page.locator('.cc-verdict').waitFor();
  if (i < 3) await page.keyboard.press('Enter');
}
ok((await st()).frown === 3, 'three wrong sends fill the frown');
await moves('.cc-at .cc-spr[data-sheet^="mag"]', 900, 'the angry magistrate');
await shot('15-adjourned'); await readable('adjourned');
await btn(/Start the day again/).click();
s = await until((x) => x.phase === 'case' && x.frown === 0 && x.ci === 0, 'the day restarts');
await stampRight();
// pause, resume, restart the day
await page.keyboard.press('Escape'); await until((x) => x.panel === 'pause', 'pause'); await readable('pause'); await shot('16-pause');
await btn(/Resume/).click(); await until((x) => x.panel === '', 'resume');
await page.keyboard.press('Escape'); await btn('Restart the day').click(); await until((x) => x.screen === 'intro' && x.ci === 0, 'restart day');
await openCourt(); await clearDay(); await until((x) => x.screen === 'done', 'day 8 stamped'); await btn('Day 9').click();
await openCourt(); await clearDay(); await until((x) => x.screen === 'done', 'day 9 stamped'); await btn('Day 10').click();
await openCourt(); await recordPoses(); await clearDay();
await sawPoses('magAnim', ['laugh'], 'the King owns up');
await until((x) => x.screen === 'ending', 'the ending'); await shot('17-ending'); await readable('ending');
ok((await st()).save.done.length === 10, 'all ten days stamped');
await btn('Stamp book').click(); await until((x) => x.screen === 'book', 'book'); await shot('18-book-full');
ok(await page.locator('.cc-day.cc-done').count() === 10, 'ten stamps in the book');
// reset
await page.keyboard.press('Escape'); await btn('Settings').click(); await btn('Reset progress').click(); await readable('reset');
await btn('Yes, reset').click(); ok((await st()).save.done.length === 0, 'progress reset');
ok(JSON.parse(await page.evaluate(() => localStorage.getItem('court-clerk-v1'))).done.length === 0, 'saved under court-clerk-v1');
// the back link
await page.getByRole('link', { name: '← Arcade' }).click(); await page.waitForURL(base + '/');
ok(await page.locator('.arcade-card').count() > 100, 'back at the arcade');

await browser.close();
assert.deepEqual(errors, [], 'no page errors');
console.log(`court-clerk e2e: ${checks} checks passed${SHOTS ? ', shots in ' + SHOTS : ''}`);
