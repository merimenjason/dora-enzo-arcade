// Lost and Found, Changi in the browser, muted, at 1536×960: the menu card, the title (Open the counter, Logbook,
// Settings with Sound and Reset), then all five cases with real clicks and keys. Case 1: pockets by click and by number
// key, Start the hearing, a statement by click and by arrow keys, Tab and the claimant tabs, Press by button and Q, an item
// by click and by number key, Inspect (button and I), a wrong present that says why and costs one orchid, four wrong
// presents calling a recess that keeps the pockets, then the right present by E breaking the claim. Case 2 presses a
// vague statement to reveal a new one; case 3 presents two torn halves together; case 4 cracks a white fib; case 5 gets a
// new story. Then Esc pause, Resume, Restart the case, the logbook, the ending, Reset progress, save/resume across a
// reload mid-case, and the back link. Checks every painted pose really changes frames, text contrast on every card and
// overlay (4.5:1), no sideways scroll, and no page errors. Needs `npm run dev` (or BASE_URL) and Playwright.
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
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/lost-and-found-${n}.png` }); };
const st = () => page.evaluate(() => window.__lostfound());
const btn = (name) => page.getByRole('button', { name });
const until = async (fn, msg, ms = 8000) => { const t = Date.now(); for (;;) { const s = await st(); if (fn(s)) return s; if (Date.now() - t > ms) throw new Error('timed out: ' + msg + ' ' + JSON.stringify({ ...s, poses: undefined, statements: undefined })); await wait(80); } };
/** every line of text on the stage reads at 4.5:1 or better against what is behind it */
const readable = async (where) => {
  const bad = await page.evaluate(() => {
    const px = (s) => (s.match(/[\d.]+/g) || []).map(Number);
    const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const bgOf = (el) => { for (let n = el; n; n = n.parentElement) { const c = px(getComputedStyle(n).backgroundColor); if (c.length === 3 || c[3] > 0.85) return c.slice(0, 3); } return [255, 255, 255]; };
    const out = [];
    for (const el of document.querySelectorAll('.lf-root *')) {
      if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      if (el.closest('button:disabled')) continue;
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
  const look = () => page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => `${e.dataset.sheet}:${e.dataset.frame}:${getComputedStyle(e).transform}`).join('|'), sel);
  const seen = new Set(); const t = Date.now();
  while (Date.now() - t < ms) { seen.add(await look()); await wait(50); }
  ok(seen.size > 1, `${what} moves (${[...seen].slice(0, 3).join(' / ')})`);
};
/** records every pose the page shows from now on, so a pose that only flashes by is still seen */
const recordPoses = () => page.evaluate(() => { const w = window; clearInterval(w.__poseT); w.__seen = {}; w.__poseT = setInterval(() => { const p = w.__lostfound?.().poses; if (!p) return; for (const k of ['doraAnim', 'enzoAnim', 'judgeAnim']) (w.__seen[k] ??= {})[String(p[k])] = 1; for (const i of [0, 1]) (w.__seen['cl' + i] ??= {})[p.cl[i].anim] = 1; }, 50); });
const sawPoses = async (key, want, what) => { const seen = await page.evaluate((k) => Object.keys(window.__seen?.[k] ?? {}), key); for (const v of want) ok(seen.includes(String(v)), `${what}: ${key} showed ${v} (saw ${seen.join(', ')})`); };

const openPockets = async (ps, byKey = true) => {
  for (const p of ps) {
    if (byKey) await page.keyboard.press(String(p + 1)); else await page.locator('.lf-pocket').nth(p).click();
    await until((s) => s.opened.includes(p), 'opened pocket ' + p); await wait(250);
  }
};
const startHearing = async () => { await page.keyboard.press('Enter'); await until((s) => s.screen === 'hearing', 'hearing'); };
const toSpeaker = async (who) => { if ((await st()).speaker !== who) { await page.keyboard.press('Tab'); await until((s) => s.speaker === who, 'speaker ' + who); } };
const toStmt = async (i) => { await page.locator('.lf-stmt').nth(i).click(); await until((s) => s.sel === i, 'statement ' + i); };
const pickOnly = async (pockets) => {
  let s = await st();
  for (const p of s.picked) if (!pockets.includes(p)) { await page.keyboard.press(String(s.opened.indexOf(p) + 1)); s = await until((x) => !x.picked.includes(p), 'unpick'); }
  for (const p of pockets) if (!s.picked.includes(p)) { await page.keyboard.press(String(s.opened.indexOf(p) + 1)); s = await until((x) => x.picked.includes(p), 'pick ' + p); }
};
/** play the careful solver's moves with real keys until the claim breaks */
const solve = async (until2 = () => false) => {
  for (let n = 0; n < 60; n++) {
    const s = await st();
    if (s.card) { if (until2(s)) return s; await page.keyboard.press('Enter'); await until((x) => !x.card, 'card closed'); await wait(200); continue; }
    if (s.screen !== 'hearing') return s;
    const m = s.next; if (!m) throw new Error('solver stuck ' + JSON.stringify(s.statements));
    await toSpeaker(m.who); await toStmt(m.i);
    if (m.kind === 'press') { await page.keyboard.press('q'); await until((x) => x.last?.kind === 'press' || x.last?.kind === 'reveal', 'pressed'); continue; }
    await pickOnly(m.pockets); await page.keyboard.press('e');
    await until((x) => x.card, 'event card', 4000);
  }
  throw new Error('case never ended');
};
const closeWin = async (shotName) => {
  await until((s) => s.card?.kind === 'break', 'the claim breaks'); await readable('break card'); if (shotName) await shot(shotName);
  await page.keyboard.press('Enter'); await until((s) => s.screen === 'won', 'case stamped'); await wait(1000); await readable('stamped card');
};

// ---- menu card and the title
await page.goto(base);
await page.getByRole('link', { name: /Lost and Found, Changi/ }).first().click();
await page.waitForSelector('main[data-ready="true"]', { timeout: 60000 });
await page.evaluate(() => localStorage.removeItem('lost-and-found-v1'));
await page.reload(); await page.waitForSelector('main[data-ready="true"]');
ok((await st()).screen === 'title', 'title first'); await shot('01-title'); await readable('title');
await moves('.lf-at .lf-spr[data-sheet="doraA"], .lf-at .lf-spr[data-sheet="enzoA"], .lf-at .lf-spr[data-sheet="judge"]', 4200, 'the title idles');
await btn('Settings').click(); await page.locator('[aria-label="Settings"]').waitFor(); await readable('settings'); await shot('02-settings');
await btn(/^Sound: On/).click(); ok((await st()).save.sound === false, 'sound off'); await btn(/^Sound: Off/).click(); ok((await st()).save.sound === true, 'sound on');
await btn('Back').click(); await btn('Logbook').click(); await until((s) => s.screen === 'log', 'logbook'); await readable('logbook'); await shot('03-logbook');
ok(await page.locator('.lf-case.lf-locked').count() === 4, 'four cases locked at first');
await page.keyboard.press('Escape'); await until((s) => s.screen === 'title', 'back to title');

// ---- case 1: open, press, present
await btn('Open the counter').click(); await until((s) => s.screen === 'intro' && s.n === 1, 'case 1 intro'); await readable('intro'); await shot('04-intro');
await page.keyboard.press('Enter'); await until((s) => s.screen === 'pockets', 'pockets'); await readable('pockets'); await shot('05-pockets');
await recordPoses(); await wait(400);
await openPockets([0], false); await openPockets([1, 2, 3], true);
ok(await page.locator('.lf-begin').isDisabled(), 'the hearing waits for five pockets');
await openPockets([6], false);
await sawPoses('enzoAnim', ['unzip', 'rummage'], 'Enzo opens pockets');
ok(await page.locator('.lf-pocket:not(.lf-open)').first().isDisabled(), 'no sixth pocket'); await shot('06-pockets-done');
// save/resume: the five opened pockets survive a reload
await page.reload(); await page.waitForSelector('main[data-ready="true"]');
ok((await st()).save.open.t1?.length === 5, 'the opened pockets are saved');
await page.keyboard.press('Enter'); await until((s) => s.screen === 'intro', 'resume intro');
ok((await st()).phase === 'hearing', 'a saved choice of five goes straight to the hearing');
await page.keyboard.press('Enter'); await until((s) => s.screen === 'hearing', 'hearing'); await wait(300);
ok(JSON.stringify((await st()).opened) === '[0,1,2,3,6]', 'the same five pockets are open');
await readable('hearing'); await shot('07-hearing');
await recordPoses(); await wait(400);
await page.locator('.lf-tab').nth(1).click(); await until((s) => s.speaker === 1, 'tab click'); await wait(400);
await page.keyboard.press('Tab'); await until((s) => s.speaker === 0, 'Tab key');
await page.keyboard.press('ArrowDown'); await until((s) => s.sel === 1, 'arrow down');
await page.keyboard.press('ArrowUp'); await until((s) => s.sel === 0, 'arrow up');
await btn(/^Press/).click(); await until((s) => s.last?.kind === 'press', 'press button');
ok(await page.locator('.lf-reply').count() === 1, 'the press reply shows'); await readable('press reply'); await shot('08-press');
await toStmt(2); await page.keyboard.press('q'); await until((s) => s.last?.stmt === 'f3', 'press Q');
await moves('.lf-cl .lf-spr', 1200, 'the pressed flamingo');
// an item by click, Inspect by button and I
await page.locator('.lf-slot').nth(0).click(); await until((s) => s.picked[0] === 0, 'item click');
ok((await page.locator('.lf-caption').textContent()).length > 10, 'the caption reads out what the item shows');
await btn(/^Inspect/).click(); await until((s) => s.panel === 'inspect', 'inspect'); await readable('inspect'); await shot('09-inspect');
await page.keyboard.press('i'); await until((s) => s.panel === '', 'inspect closed');
await page.keyboard.press('i'); await until((s) => s.panel === 'inspect', 'inspect by I'); await page.keyboard.press('Escape'); await until((s) => s.panel === '', 'inspect closed by Esc');
// a wrong present: the snow globe against "I flew in from the Alps"
await toStmt(0); await pickOnly([1]);
await btn(/^Present/).click(); let s = await until((x) => x.card?.kind === 'wrong', 'wrong present', 4000);
ok(s.patience === 3, 'a wrong present costs one orchid'); ok(/snow globe/.test(s.card.line), 'it says why the item does not fit');
await readable('wrong card'); await shot('10-wrong');
await btn(/Back to the hearing/).click(); await until((x) => !x.card, 'wrong card closed');
// three more wrong presents call a recess that keeps the pockets
for (let k = 0; k < 3; k++) { await pickOnly([1]); await page.keyboard.press('e'); await until((x) => x.card, 'card'); if ((await st()).card.kind === 'recess') break; await page.keyboard.press('Enter'); await until((x) => !x.card, 'closed'); await wait(200); }
s = await until((x) => x.card?.kind === 'recess', 'recess');
await readable('recess'); await shot('11-recess');
await sawPoses('judgeAnim', ['listen', 'frown', 'recess'], 'the mousedeer');
await sawPoses('doraAnim', ['press', 'present', 'oops', 'inspect'], 'Dora');
await sawPoses('enzoAnim', ['hand', 'shrug', 'holdup'], 'Enzo');
await sawPoses('cl0', ['talk', 'pressed', 'wait'], 'Flora');
await page.keyboard.press('Enter'); s = await until((x) => !x.card && x.patience === 4, 'the hearing restarts');
ok(JSON.stringify(s.opened) === '[0,1,2,3,6]', 'a recess keeps the pockets');
// the right present by keys: the boarding pass breaks "I flew in from the Alps"
await toSpeaker(0); await toStmt(0); await pickOnly([3]); await page.keyboard.press('e');
await closeWin('12-break');
await sawPoses('cl0', ['shock', 'sheepish'], 'Flora is caught'); await sawPoses('cl1', ['joy'], 'Ping gets his bag');
await sawPoses('judgeAnim', ['gavel', 'smile'], 'the gavel');
await moves('.lf-dora .lf-spr, .lf-enzo .lf-spr', 900, 'the cheer'); await shot('13-stamped');
ok((await st()).save.done.includes(1), 'case 1 saved');

// ---- case 2: press reveals
await btn('Case 2').click(); await until((x) => x.screen === 'intro' && x.n === 2, 'case 2'); await page.keyboard.press('Enter');
await openPockets([0, 1, 2, 3, 4]); await startHearing();
const before = (await st()).statements[1].length;
await recordPoses(); await wait(400);
await solve((x) => x.card?.kind === 'break');
ok((await st()).revealed.length > 0 && (await st()).statements[1].length > before, 'pressing revealed a new statement');
await closeWin(); await shot('14-case2');

// ---- case 3: two torn halves together
await page.keyboard.press('Enter'); await until((x) => x.screen === 'intro' && x.n === 3, 'case 3'); await page.keyboard.press('Enter');
await openPockets([0, 1, 2, 3, 6]); await startHearing();
await toSpeaker(1); await toStmt(0);
await pickOnly([0]); await wait(250); ok((await st()).hint.includes('other half'), 'a half asks for its other half');
await pickOnly([0, 1]); ok((await st()).picked.length === 2, 'two items picked'); await shot('15-pair');
await solve((x) => x.card?.kind === 'break'); await closeWin('16-case3-break');

// ---- case 4: a white fib cracks the owner's bar
await page.keyboard.press('Enter'); await until((x) => x.screen === 'intro' && x.n === 4, 'case 4'); await page.keyboard.press('Enter');
await openPockets([0, 1, 2, 3, 4]); await startHearing();
s = await st(); const a3 = s.statements[1].findIndex((x) => x.id === 'a3');
await toSpeaker(1); await toStmt(a3);
const crackWith = s.items.find((it) => it.shows.eaten && it.shows.eaten !== 'none');
ok(!!crackWith, 'an opened item catches the white fib');
await pickOnly([crackWith.p]); await page.keyboard.press('e');
s = await until((x) => x.card?.kind === 'crack', 'the white fib cracks'); ok(s.crack[1] && s.broken === null, 'cracked, not broken');
await readable('crack card'); await shot('17-crack');
await page.keyboard.press('Enter'); await until((x) => !x.card, 'crack closed');
ok(await page.locator('.lf-bar1 .lf-bar-crack').count() === 1, 'the claim bar shows the crack');
// pause, resume, restart the case keeps the pockets
await page.keyboard.press('Escape'); await until((x) => x.panel === 'pause', 'pause'); await readable('pause'); await shot('18-pause');
await btn(/^Resume/).click(); await until((x) => x.panel === '', 'resume');
await page.keyboard.press('Escape'); await btn(/Restart the case/).click(); await until((x) => x.screen === 'intro' && x.n === 4, 'restart');
await page.keyboard.press('Enter'); s = await until((x) => x.screen === 'hearing', 'restarted hearing');
ok(s.opened.length === 5 && !s.crack[1], 'a restart keeps the pockets and mends the bars');
await solve((x) => x.card?.kind === 'break'); await closeWin();

// ---- case 5: the Canopy Bridge and a new story
await page.keyboard.press('Enter'); await until((x) => x.screen === 'intro' && x.n === 5, 'case 5'); await page.keyboard.press('Enter');
await openPockets([0, 1, 2, 3, 4]); await startHearing(); await shot('19-bridge');
await solve((x) => x.card?.kind === 'story');
s = await until((x) => x.card?.kind === 'story', 'a new story'); await readable('story card'); await shot('20-story');
await page.keyboard.press('Enter'); s = await until((x) => !x.card && x.round[1] === 1, 'round two');
await solve((x) => x.card?.kind === 'break'); await closeWin('21-bridge-break');
await page.keyboard.press('Enter'); await until((x) => x.screen === 'ending', 'the ending'); await wait(400); await readable('ending'); await shot('22-ending');
await moves('.lf-hop', 900, 'the owners hop');
ok((await st()).save.done.length === 5, 'all five cases stamped');
await btn('Logbook').click(); await until((x) => x.screen === 'log', 'logbook'); await shot('23-logbook-full');
ok(await page.locator('.lf-case.lf-done').count() === 5, 'five stamps in the logbook');
// reset
await page.keyboard.press('Escape'); await btn('Settings').click(); await btn('Reset progress').click(); await readable('reset');
await btn('Yes, reset').click(); ok((await st()).save.done.length === 0, 'progress reset');
ok(JSON.parse(await page.evaluate(() => localStorage.getItem('lost-and-found-v1'))).done.length === 0, 'saved under lost-and-found-v1');
// the back link
await page.getByRole('link', { name: '← Arcade' }).click(); await page.waitForURL(base + '/');
ok(await page.locator('.arcade-card').count() > 100, 'back at the arcade');

await browser.close();
assert.deepEqual(errors, [], 'no page errors');
console.log(`lost-and-found e2e: ${checks} checks passed${SHOTS ? ', shots in ' + SHOTS : ''}`);
