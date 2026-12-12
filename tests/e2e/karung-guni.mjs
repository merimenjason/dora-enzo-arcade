// Karung Guni in the browser, muted (Chromium with --mute-audio), at 1400×900, seed fixed by ?seed=. Drives every action
// with real keys, mouse moves and clicks, and checks each one changed the game through window.__guni(): the stage
// select, the intro card and its legend, the item starting centred, move (one tap is one slot, a held arrow repeats
// steadily, A/D and the mouse), drop (Space, ↓ and a click at the slot under the cursor; a click off the cart doesn't
// drop), a slide-off and its card, pause and resume, restart, the stage 1 result card (P doesn't pause over it) and
// Next stage; at the gates Cheeky (key), Fair (button), Full
// price (key), No thanks (button), a frown with its counter-offer, and the gate shutting after two frowns with its
// reason; the yard price on the gate panel; the scrap-yard sale before the stage 2 result (P doesn't pause it); then
// the ride: the ride card, a telegraph, lean left and right (arrows and A/D, direct: released is straight at once),
// an item falling onto the road with a card that says why, the ride's result card with each star rule lit or not; mute (M and the button), the
// assist toggle, and the save. Every card and the HUD pass a 4.5:1 text contrast check. No sideways scroll, no page
// errors. Needs `npm run dev` (BASE_URL, default http://localhost:3000) and Playwright. SHOTS=<dir> saves screenshots.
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
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
page.on('pageerror', (e) => errors.push(String(e)));
const bad = [];
page.on('response', (r) => { if (r.url().includes('/karung-guni/') && r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
page.on('console', (m) => { if (m.type() === 'error' && !/favicon|fonts\.g/.test(m.text())) errors.push(m.text()); });
page.setDefaultTimeout(15000);
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/karung-guni-${n}.png` }); };
const st = () => page.evaluate(() => { const s = window.__guni(); return { ...s, g: undefined }; });
const key = (k) => page.keyboard.press(k);
const btn = (name) => page.locator('.kg-root').getByRole('button', { name });
const until = async (fn, msg, ms = 8000) => { const t = Date.now(); for (;;) { const s = await st(); if (fn(s)) return s; if (Date.now() - t > ms) throw new Error('timed out: ' + msg + ' ' + JSON.stringify(s).slice(0, 600)); await wait(40); } };
/** every line of text on the open card (or, with none open, the HUD) reads at 4.5:1 or better against what is behind it */
const readable = async (where) => {
  const bad = await page.evaluate(() => {
    const px = (s) => (s.match(/[\d.]+/g) || []).map(Number);
    const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const bgOf = (el) => { for (let n = el; n; n = n.parentElement) { const c = px(getComputedStyle(n).backgroundColor); if (c.length === 3 || c[3] > 0.85) return c.slice(0, 3); } return [0, 0, 0]; };
    const out = [], overlay = document.querySelector('.kg-overlay');
    for (const el of document.querySelectorAll('.kg-root *')) {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
      if (overlay && !el.closest('.kg-overlay') && el.closest('.kg-stage')) continue;   // dimmed behind a card
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      if (el.closest('button:disabled')) continue;
      const a = lum(px(cs.color).slice(0, 3)), b = lum(bgOf(el)), cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (cr < 4.5) out.push(`${el.className || el.tagName}: "${el.textContent.trim().slice(0, 40)}" ${cr.toFixed(2)}:1`);
    }
    return out;
  });
  assert.deepEqual(bad, [], `${where}: unreadable text`); checks++;
  ok(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), `${where}: no sideways scroll`);
};
/** walk the hanging item across the tray with the arrow keys, reading the assist preview, and leave it at the most level spot */
const level = async () => {
  for (let i = 0; i < 5; i++) await key('ArrowLeft');
  let best = null, bx = 0;
  for (let i = 0; i < 5; i++) {
    const s = await st(); const v = s.canDrop ? Math.abs(s.preview) : 99;
    if (best === null || v < best) { best = v; bx = s.hand.x; }
    await key('ArrowRight');
  }
  for (let i = 0; i < 5; i++) await key('ArrowLeft');
  for (let i = 0; i < bx; i++) await key('ArrowRight');
  await until((s) => s.hand.x === bx, 'at the level spot');
};
const dismissCard = async (kind) => { await until((s) => s.card?.kind === kind, `${kind} card`); await key('Space'); await until((s) => !s.card || s.card.kind !== kind, `${kind} card dismissed`); };

// ── the stage select
await page.goto(`${base}/karung-guni?seed=7`, { waitUntil: 'load', timeout: 180000 });
await page.waitForSelector('main[data-ready="true"]', { timeout: 180000 });
await page.evaluate(() => localStorage.removeItem('karung-guni-v1'));
await page.reload({ waitUntil: 'load' }); await page.waitForSelector('main[data-ready="true"]');
// every painted sprite the scene uses loads (no 404s), before any screenshot
let s = await until((x) => x.art && x.art.loaded + x.art.failed.length === x.art.total, 'the art loads', 60000);
ok(s.art.total >= 90 && s.art.loaded === s.art.total && s.art.failed.length === 0, `all ${s.art.total} sprites loaded (${s.art.failed.join(', ')})`);
ok(bad.length === 0, `no failed art requests: ${bad.join(', ')}`);
ok(s.screen === 'menu' && s.assist === true && s.sound === true, 'opens on the stage select, assist on by default');
await readable('stage select');
await btn(/Stage 1: Stack it/).click();
s = await until((x) => x.screen === 'play' && x.stage === 1, 'stage 1 starts');
ok(s.card?.kind === 'intro' && /Stack it/.test(s.card.title), 'the intro card names the stage');
await readable('stage 1 intro card');
ok(await page.locator('.kg-legend').isVisible() && /five slots/.test(await page.locator('.kg-legend').innerText()) && /dashed box/.test(await page.locator('.kg-legend').innerText()) && /hangs off/.test(await page.locator('.kg-legend').innerText()), 'the intro explains the slot numbers, the dashed box and the ⚠');
await btn(/^Start/).click(); s = await until((x) => !x.card, 'Start dismisses the intro');
ok(s.hand.id === 'papers' && s.hand.x === 1, `the first item starts centred over the cart (x ${s.hand.x})`);
ok(/^Stack all 6 on the cart — keep the needle out of the red/.test(s.goal), `the goal line: ${s.goal}`);
ok(await page.locator('.kg-goal').isVisible(), 'the goal line is on screen');
await readable('stage 1 HUD');

// ── move: one tap is one slot, a held arrow repeats steadily, A/D, the mouse
await key('ArrowLeft'); await wait(450); s = await st(); ok(s.hand.x === 0, `one tap of ← moves exactly one slot (x ${s.hand.x})`);
await key('ArrowRight'); await wait(450); s = await st(); ok(s.hand.x === 1, `one tap of → moves exactly one slot (x ${s.hand.x})`);
await key('ArrowLeft'); await until((x) => x.hand.x === 0, 'back to the left edge');
await page.keyboard.down('ArrowRight'); await wait(150); const early = (await st()).hand.x;
await wait(400); const later = (await st()).hand.x; await page.keyboard.up('ArrowRight');
ok(early === 1 && later === 3, `holding → moves one slot, then repeats after a short delay (${early} at 0.15 s, ${later} at 0.55 s)`);
for (let i = 0; i < 5; i++) await key('ArrowLeft');
s = await st(); ok(s.hand.x === 0, 'left arrow moves to the left edge');
await key('ArrowRight'); s = await until((x) => x.hand.x === 1, 'right arrow moves one slot');
await key('d'); s = await until((x) => x.hand.x === 2, 'D moves right');
await key('a'); s = await until((x) => x.hand.x === 1, 'A moves left');
const box = await page.locator('canvas').boundingBox();
const toX = (sx) => box.x + (sx / 1280) * box.width, toY = (sy) => box.y + (sy / 800) * box.height;
await page.mouse.move(toX(1020 + 2 * 64 - 2), toY(400)); s = await until((x) => x.hand.x === 3, 'the mouse moves the item');
// ── drop: Space, ↓, a click
await level(); await key('Space'); s = await until((x) => x.pile.length === 1, 'Space drops');
ok(s.log.at(-1).kind === 'drop', 'the drop is logged'); await shot('1-stack');
await level(); await key('ArrowDown'); s = await until((x) => x.pile.length === 2, '↓ drops');
// a click away from the cart doesn't drop; a click drops at the slot under the cursor
await page.mouse.click(toX(300), toY(420)); await wait(200); s = await st(); ok(s.pile.length === 2, 'a click on the block does not drop');
s = await st(); const w3 = s.hand.id === 'chair' ? 2 : 1, aim = s.hand.x === 0 ? 4 : 0;   // the far slot from where it hangs
const want = aim === 4 ? 5 - w3 : 0;
await page.mouse.click(toX(1020 + (aim + 0.5 - 2.5) * 64), toY(420)); s = await until((x) => x.pile.length === 3 || x.card, 'a click drops');
ok(s.pile.length === 3 ? s.pile.at(-1).x === want : s.card?.kind === 'slide', `the click dropped it at the slot under the cursor (slot ${aim + 1}: x ${s.pile.at(-1).x}, wanted ${want})`);
if (s.card) { await key('Space'); await until((x) => !x.card, 'closed'); await level(); await key('Space'); await until((x) => x.pile.length === 3, 'dropped'); }

// ── a slide-off: everything heavy on one side
await page.evaluate(() => { const g = window.__guni().g; g.pile = [{ uid: 900, id: 'tv', x: 3, y: 0, paid: 0 }, { uid: 901, id: 'tv', x: 3, y: 2, paid: 0 }]; g.hand = { id: 'tv', x: 3, paid: 0 }; });
await key('Space');
s = await until((x) => x.card?.kind === 'slide', 'the slide-off card');
ok(s.pile.length === 2 && s.sliding && s.slips === 1, 'only the top item slid off, shown sliding');
ok(/slid off/.test(s.card.title) && /red/.test(s.card.text), `the card says why: ${s.card.text}`);
await readable('slide-off card');
await btn(/^OK/).click(); await until((x) => !x.card, 'OK closes the slide-off card');

// ── pause, restart
await key('p'); s = await until((x) => x.paused, 'P pauses'); await readable('pause card');
const tick0 = await page.evaluate(() => window.__guni().g.tick); await wait(300);
ok((await page.evaluate(() => window.__guni().g.tick)) === tick0, 'nothing ticks while paused');
await key('p'); await until((x) => !x.paused, 'P resumes');
await btn(/^Pause/).click(); await until((x) => x.paused, 'the Pause button pauses');
await btn(/^Resume/).click(); await until((x) => !x.paused, 'Resume');
await key('r'); s = await until((x) => x.pile.length === 0 && x.card?.kind === 'intro', 'R restarts the stage');
await key('Space'); await until((x) => !x.card, 'intro dismissed');
await level(); await key('Space'); await until((x) => x.pile.length === 1, 'dropped one');
await btn(/^Restart/).click(); s = await until((x) => x.pile.length === 0 && x.card?.kind === 'intro', 'the Restart button restarts');
await key('Space'); await until((x) => !x.card, 'intro dismissed');
await btn(/^Stages/).click(); await until((x) => x.screen === 'menu', 'the Stages button opens the stage select');
await btn(/^Back to stage 1/).click(); await until((x) => x.screen === 'play' && x.stage === 1, 'back to the stage');
// a held Space repeats, but only one item drops
await level(); await page.keyboard.down('Space'); await page.keyboard.down('Space'); await page.keyboard.down('Space'); await page.keyboard.up('Space');
await wait(150); s = await st(); ok(s.pile.length === 1, `a held Space drops once (pile ${s.pile.length})`);

// ── stage 1 to its result, the level way
for (let i = 0; i < 12 && !(await st()).result; i++) {
  s = await st(); if (s.card) { await key('Space'); continue; }
  await level(); const n0 = s.pile.length; await key('Space'); await until((x) => x.pile.length !== n0 || x.card || x.result, 'dropped');
}
s = await until((x) => x.card?.kind === 'result', 'stage 1 result card');
ok(s.result.cleared && s.result.stars >= 1, `stage 1 cleared (${s.result.stars} stars)`);
ok(/^Stage 1 done$/.test(s.card.title) && !/cleared/i.test(s.card.title), `the result says "done": ${s.card.title}`);
ok((await page.locator('.kg-goals li').count()) === 3 && (await page.locator('.kg-stars').innerText()).length === 3, 'three star rules, each lit or not');
await key('p'); await wait(200); s = await st(); ok(!s.paused && s.card?.kind === 'result' && !(await page.locator('[aria-label="Paused"]').count()), 'P does not open Pause over the result card');
await readable('stage 1 result card');
ok((await page.evaluate(() => JSON.parse(localStorage.getItem('karung-guni-v1')).stars[0])) === s.result.stars, 'the stars are saved');
await key('Enter'); s = await until((x) => x.stage === 2 && x.card?.kind === 'intro', 'Enter goes on to stage 2');
await readable('stage 2 intro card'); await key('Space');

// ── stage 2: every haggle button
s = await until((x) => x.phase === 'gate' && x.house?.who === 'siew', 'Auntie Siew at the gate');
await readable('the gate panel');
ok(/the yard pays \$19/.test(await page.locator('.kg-gate-item').innerText()), 'the gate panel shows what the scrap yard pays');
ok(/profit = yard pays − what you paid/.test(s.goal), `the goal line explains profit: ${s.goal}`);
let wallet = s.wallet;
await wait(900); await shot('2a-cheerful');
await btn(/^Fair \$/).click(); s = await until((x) => x.phase === 'stack', 'Fair (button) buys');
ok(s.wallet < wallet && s.hand.id === 'radio', 'paid from the wallet, the radio hangs over the cart');
await level(); await key('Space'); s = await until((x) => x.phase === 'gate' && x.house?.who === 'ahhock', 'next gate');
await wait(900); await shot('2b-neutral');
await btn(/^No thanks/).click(); s = await until((x) => x.house?.who === 'rosnah', 'No thanks moves on');
ok(s.log.at(-1).kind === 'noThanks' && s.pile.length === 1, 'No thanks buys nothing');
ok(s.house.mood === 0, 'Mdm Rosnah looks grumpy');
await key('1'); s = await until((x) => x.house?.frowns === 1, 'Cheeky (key 1) to a grumpy face gets a frown');
ok(s.house.mood === 0 && s.house.counter > 0 && /can\./.test(s.log.at(-1).text), `a counter-offer: ${s.log.at(-1).text}`);
await page.locator('.kg-say').waitFor(); await readable('the frown'); await shot('2-haggle');
await btn(/^Cheeky \$/).click();
s = await until((x) => x.card?.kind === 'gate', 'two frowns shut the gate');
ok(/Mdm Rosnah shut the gate: two cheeky offers in a row/.test(s.card.text), `the reason: ${s.card.text}`);
await readable('gate-shut card'); await shot('2c-gate-shut');
await key('Space'); s = await until((x) => !x.card && x.house?.who === 'pillai', 'on to Mr Pillai');
wallet = s.wallet; await btn(/^Full price \$/).click(); s = await until((x) => x.phase === 'stack', 'Full price (button) buys');
ok(wallet - s.wallet === 20, 'Full price paid the asking price');
await level(); await key('Space');
s = await until((x) => x.result, 'the stage ends'); ok(!s.card && s.sale > 0 && /buying/.test(s.goal), 'the scrap-yard uncle buys the pile before the result card');
await key('p'); await wait(100); s = await st(); ok(!s.paused, 'P does not pause the sale');
s = await until((x) => x.card?.kind === 'result', 'the lorry comes: stage 2 result');
ok(s.result.arrived.length === 2 && s.result.sold > 0 && s.result.profit === s.result.sold - s.result.bought, 'bought, sold and profit');
await readable('stage 2 result card');

// ── stage 3 from the stage select: the ride
await key('l'); await until((x) => x.screen === 'menu', 'L opens the stage select');
await key('3'); s = await until((x) => x.stage === 3 && x.screen === 'play', 'key 3 starts stage 3');
await key('Space');
for (let i = 0; i < 20; i++) {
  s = await st(); if (s.phase === 'ready' || s.phase === 'ride') break;
  if (s.card) { await key('Space'); continue; }
  if (s.phase === 'gate' && s.house.who === 'rosnah') {   // the last gate: two cheeky offers shut it, and its card comes before the ride card
    await key('1'); await until((x) => x.house?.frowns === 1 || x.phase !== 'gate', 'Cheeky (key 1)');
    if ((await st()).phase === 'gate') { await key('1'); await until((x) => x.card?.kind === 'gate', 'the last gate shuts'); s = await st(); ok(/shut the gate/.test(s.card.text) && s.phase === 'ready', 'the gate-shut card shows before the ride'); await key('Space'); }
  } else if (s.phase === 'gate') { const h = s.hi; await key('2'); await until((x) => x.phase !== 'gate' || x.hi !== h, 'Fair (key 2)'); }
  else if (s.phase === 'stack') { await level(); const n0 = s.pile.length; await key('Space'); await until((x) => x.pile.length !== n0 || x.card, 'dropped'); }
}
s = await until((x) => x.card?.kind === 'ride', 'the ride card'); await readable('ride card');
await btn(/^Ride!/).click(); s = await until((x) => x.phase === 'ride' && !x.card, 'Ride! starts the ride');
const t0 = s.ride.t; await wait(400); s = await st(); ok(s.ride.t > t0 + 10, 'the road rolls');
// lean both ways: direct, no inertia
await page.keyboard.down('ArrowLeft'); s = await until((x) => x.ride.lean === -1, 'hold ← leans left'); await shot('3a-lean-left');
ok(s.needle < s.base, 'the left lean moves the needle left');
await page.keyboard.up('ArrowLeft'); s = await until((x) => x.ride.lean === 0, 'let go: straight at once');
await page.keyboard.down('d'); s = await until((x) => x.ride.lean === 1, 'hold D leans right'); await shot('3b-lean-right');
await page.keyboard.up('d'); await until((x) => x.ride.lean === 0, 'let go of D');
await page.keyboard.down('ArrowRight'); await until((x) => x.ride.lean === 1, 'hold → leans right'); await page.keyboard.up('ArrowRight');
await page.keyboard.down('a'); await until((x) => x.ride.lean === -1, 'hold A leans left'); await page.keyboard.up('a');
// the telegraph
s = await until((x) => x.telegraph && !x.telegraph.active && x.telegraph.inT < 110, 'a telegraphed push', 15000);
ok([-1, 1].includes(s.telegraph.dir) && s.telegraph.level >= 1, 'it shows direction and strength');
await page.locator('.kg-warn').waitFor(); ok(/pushes (left|right)/.test(await page.locator('.kg-warn').innerText()), 'the warning line names the push');
await readable('ride HUD with a warning'); await shot('3-ride');
// an item falling: make the next push too strong and don't lean
const n0 = s.pile.length;
await page.evaluate(() => { const g = window.__guni().g, r = g.ride; const e = r.evs.find((x) => x.at + x.dur > r.t); e.str = 2.2; });
await until((x) => x.sliding, 'the top item tips off', 8000); await wait(120); await shot('3c-falling');
s = await until((x) => x.lost.length > 0, 'the top item falls off onto the road', 8000);
ok(s.pile.length === n0 - 1 && s.log.some((l) => l.kind === 'fall'), `one item fell: ${s.log.find((l) => l.kind === 'fall')?.text}`);
s = await until((x) => x.card?.kind === 'fall', 'the fall card');
ok(/fell off/.test(s.card.title) && /^(You weren't leaning|Leaned the wrong way|Let go too early|The pile was too lopsided even with the lean)\./.test(s.card.text), `the fall card says why: ${s.card.text}`);
ok(['notLeaning', 'letGo'].includes(s.lastFall?.why) && /hold(ing)? [←→]/.test(s.card.text), `no lean was held during the push, and the card names the key to hold: ${JSON.stringify(s.lastFall)}`);
const tf = s.ride.t; await wait(300); ok((await st()).ride.t === tf, 'the ride waits while the fall card is up');
await readable('the fall card'); await shot('3d-fall-card');
await key('Space'); await until((x) => !x.card, 'Space closes the fall card');
// to the scrap yard
await page.evaluate(() => { const r = window.__guni().g.ride; r.evs = r.evs.filter((e) => e.at + e.dur < r.t); r.t = r.len - 30; });
s = await until((x) => x.card?.kind === 'result', 'arrived: the result card');
ok(s.result.lost.length === 1 && s.result.arrived.length === n0 - 1, 'the result lists what arrived and what fell');
ok((await page.locator('.kg-goals .kg-goal-miss').allInnerTexts()).join(' | ').includes('Nothing fell off: 1 item fell off') && (await page.locator('.kg-stars').innerText()).endsWith('☆'), 'the missed star rule is unlit, with its reason');
ok((await page.locator('.kg-sheet').innerText()).includes('Fell off'), 'the sheet shows Fell off');
await readable('stage 3 result card'); await shot('4-result');
await key('Space'); await wait(200); s = await st(); ok(s.card?.kind === 'result' && s.result, 'Space does not wipe the result card');

// ── mute and assist
await btn(/^Play again/).click(); s = await until((x) => x.stage === 3 && x.card?.kind === 'intro', 'Play again restarts stage 3');
await key('Space'); await until((x) => !x.card, 'intro dismissed');
s = await st(); ok(s.sound === true, 'sound starts on');
await key('m'); s = await until((x) => x.sound === false, 'M mutes');
await btn(/^Muted/).first().click(); s = await until((x) => x.sound === true, 'the button unmutes');
await key('M'); await until((x) => x.sound === false, 'M mutes again');
await btn(/^Assist on/).click(); s = await until((x) => x.assist === false, 'assist off');
ok(s.red < 1, 'assist off narrows the safe zone');
await btn(/^Assist off/).click(); await until((x) => x.assist === true, 'assist back on');
const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('karung-guni-v1')));
ok(saved.v === 1 && saved.sound === false && saved.assist === true && saved.stars[1] >= 1 && saved.stars[2] >= 1, 'the save keeps stars, assist and sound');
ok(saved.best[2] !== null, 'and the best profit');

assert.deepEqual(errors, [], 'no page errors');
await browser.close();
console.log(`karung-guni e2e: ${checks} checks passed`);
