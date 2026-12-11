// Court Clerk in the browser, muted, at 1536×960: the menu card, the title (Start, Stamp book, Settings with Sound and
// Reset), then every day's new thing with real clicks and keys: day 1 a gate by mouse and by number key and the Stamp
// button; day 2 a witness click and W; day 3 Send Enzo by button and E (Enzo runs off, comes back, holds up the scroll);
// day 4 two witnesses; day 5 The Wheel; day 6 a heard-not-seen bubble; day 7 two deeds; day 8 an excuse and the Court of
// Fibs; a wrong send and its message naming the clue; three wrong sends adjourning the court and the day restarting;
// Enter/Space stamping; Esc pause, Resume, Restart the day, Settings, the stamp book, the ending after day 10, Reset
// progress, and the back link. Checks every painted animation really changes frames, text contrast on every overlay
// (4.5:1), no sideways scroll, and no page errors. Also: the sentence picture shows the sentenced soul (two souls sent to
// the same court get different pictures), the painted stamp book shows an imprint in the box of every day done and a star
// where earned, and no witness bubble overlaps a guard (asked on every case, checked again while the gate opens). Needs `npm run dev` (or BASE_URL) and Playwright.
// SHOTS=<dir> saves screenshots there.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire(process.cwd() + '/')('playwright')); }

const base = process.env.BASE_URL ?? 'http://localhost:3000';
const SHOTS = process.env.SHOTS ?? '';
const browser = await chromium.launch({ args: ['--mute-audio'] });
const errors = [];
let checks = 0;
const ok = (v, msg) => { assert.ok(v, msg); checks++; };
const page = await browser.newPage({ viewport: { width: 1536, height: 960 } });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' && !/favicon|fonts\.g/.test(m.text())) errors.push(m.text()); });
page.setDefaultTimeout(15000);
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (n) => { if (!SHOTS) return; await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {})))); await page.screenshot({ path: `${SHOTS}/court-clerk-${n}.png` }); };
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
const overlap = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
/** no witness bubble's box intersects a guard's box (Ox-Head, Horse-Face), the soul, or another bubble */
const bubblesClear = async (where) => {
  const r = await page.evaluate(() => {
    const box = (e) => { const b = e.getBoundingClientRect(); return { left: b.left, top: b.top, right: b.right, bottom: b.bottom }; };
    return { bubbles: [...document.querySelectorAll('.cc-bubble')].map(box), guards: [...document.querySelectorAll('.cc-spr[data-sheet="ox"], .cc-spr[data-sheet="horse"]')].map(box), soul: [...document.querySelectorAll('.cc-soul .cc-spr')].map(box) };
  });
  ok(r.guards.length === 2, `${where}: both guards on stage`);
  r.bubbles.forEach((b, i) => {
    for (const g of r.guards) ok(!overlap(b, g), `${where}: bubble ${i} ${JSON.stringify(b)} clears the guard ${JSON.stringify(g)}`);
    for (const so of r.soul) ok(!overlap(b, so), `${where}: bubble ${i} clears the soul`);
    r.bubbles.forEach((c, j) => { if (j > i) ok(!overlap(b, c), `${where}: bubbles ${i} and ${j} apart`); });
  });
  return r.bubbles.length;
};
/** ask every witness of the case, check the bubbles, and return how many there were */
const askAll = async (where) => {
  const n = await page.locator('.cc-wit').count();
  for (let i = 0; i < n; i++) if (!(await st()).asked[i]) { await page.locator('.cc-wit').nth(i).click(); await until((x) => x.asked[i], 'asked witness ' + i); }
  if (n) { await wait(700); ok(await bubblesClear(where) === n, `${where}: ${n} bubble(s) shown`); } // 700ms: the soul has walked in
  return n;
};
/** the painted stamp book shows one imprint in each done day's box and a star in each starred day's box, nothing else */
const bookShows = async (where) => {
  const r = await page.evaluate(() => [...document.querySelectorAll('.cc-bookbox')].map((b) => {
    const in_ = (e) => { if (!e) return null; const a = e.getBoundingClientRect(), o = b.getBoundingClientRect(), cx = (a.left + a.right) / 2, cy = (a.top + a.bottom) / 2; return cx > o.left && cx < o.right && cy > o.top && cy < o.bottom; };
    const im = b.querySelector('.cc-book-imprint'), stx = b.querySelector('.cc-book-star');
    return { day: +b.dataset.day, imprint: !!im, imIn: in_(im), imOk: im ? im.dataset.sheet === 'ui' && im.dataset.frame === '2' : true, star: !!stx, starIn: in_(stx) };
  }));
  const sv = (await st()).save;
  ok(r.length === 10, `${where}: ten boxes in the painted book`);
  for (const b of r) {
    ok(b.imprint === sv.done.includes(b.day), `${where}: day ${b.day} box ${sv.done.includes(b.day) ? 'has' : 'has no'} imprint`);
    ok(b.star === sv.stars.includes(b.day), `${where}: day ${b.day} box ${sv.stars.includes(b.day) ? 'has' : 'has no'} star`);
    if (b.imprint) ok(b.imIn && b.imOk, `${where}: day ${b.day} imprint sits in its box`);
    if (b.star) ok(b.starIn !== false, `${where}: day ${b.day} star sits on its box`);
  }
  ok(r.filter((b) => b.imprint).length === sv.done.length, `${where}: imprints match days done (${sv.done.length})`);
};
/** the sentence picture on the verdict card: the court's scene and the soul standing in it */
const sentencePic = async () => {
  const el = page.locator('.cc-verdict .cc-vigbox');
  const d = await el.evaluate((e) => { const k = (s) => { const x = e.querySelector(s); return x ? `${x.dataset.sheet}:${x.dataset.frame}` : ''; }; return { scene: k('.cc-vig'), soul: k('.cc-vig-soul') }; });
  return { ...d, png: await el.screenshot() };
};
const pickByKey = async (g) => { await page.keyboard.press(g === 10 ? '0' : String(g)); await until((s) => s.pick === g, 'picked ' + g); };
const stampRight = async () => {
  const pre = await st(); const asked = await askAll('case ' + pre.caseId);
  const g = await answer(); await pickByKey(g); await page.keyboard.press('Enter');
  if (asked) { await until((s) => s.poses?.gateOpen, 'the gate opens'); await bubblesClear('case ' + pre.caseId + ', gate opening'); }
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
const pic1 = await sentencePic(); s = await st(); ok(s.caseId === '1-1' && s.answer === 1, 'case 1-1 goes to the Court of Trays');
await btn(/Next soul/).click();
await stampRight(); // 1-2
s = await st(); ok(s.caseId === '1-3' && s.answer === 1, 'case 1-3 also goes to the Court of Trays');
await pickByKey(1); await page.keyboard.press('Enter'); await until((x) => x.phase === 'right', 'right 1-3'); await page.locator('.cc-verdict').waitFor(); await wait(400);
const pic3 = await sentencePic(); await shot('06b-right-other-soul');
ok(pic1.scene === pic3.scene && pic1.scene !== '', `one court, one scene (${pic1.scene})`);
ok(pic1.soul !== pic3.soul && pic1.soul && pic3.soul, `the sentence picture shows the sentenced soul (${pic1.soul} vs ${pic3.soul})`);
ok(!pic1.png.equals(pic3.png), 'two souls in the same court get different sentence pictures');
await page.keyboard.press('Enter');
await until((x) => x.screen === 'done', 'day 1 stamped'); await readable('day done'); await shot('07-day-done'); await bookShows('day 1 done');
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
ok((await st()).save.stars.includes(2), 'a clean day earns a star'); await bookShows('day 2 done'); await shot('07b-day2-done');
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
await wait(300); ok(await bubblesClear('day 4, two witnesses') === 2, 'two bubbles up'); await shot('10a-two-bubbles');
await page.keyboard.press('e'); await until((x) => x.poses?.enzoAnim === 'holdScroll', 'scroll', 5000);
await shot('10-disagree'); await stampRight();
await clearDay(); await until((x) => x.screen === 'done', 'day 4 stamped'); await bookShows('day 4 done'); await btn('Day 5').click();

// ---- day 5: the mistaken soul goes to The Wheel
await openCourt(); s = await st(); ok(s.answer === 6, 'day 5 opens with an innocent soul');
await page.keyboard.press('e'); await until((x) => x.poses?.enzoAnim === 'holdScroll', 'scroll', 5000);
ok(await page.locator('.cc-scroll-pics .cc-pic').count() === 2, 'the scroll shows the culprit too'); await shot('11-wheel');
await pickByKey(6); await page.keyboard.press('Enter'); await until((x) => x.phase === 'right', 'The Wheel'); await page.locator('.cc-verdict').waitFor(); await page.keyboard.press('Enter');
await clearDay(); await until((x) => x.screen === 'done', 'day 5 stamped'); await btn('Day 6').click();

// ---- day 6: heard, not seen
await openCourt(); await page.keyboard.press('w'); await until((x) => x.asked[0], 'asked');
ok(await page.locator('.cc-bubble [aria-label="heard it"]').count() === 1, 'the bubble shows a sound'); await wait(300); await bubblesClear('day 6, a two-picture bubble'); await shot('12-heard');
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
