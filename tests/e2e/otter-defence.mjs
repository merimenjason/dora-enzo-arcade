// Otter Defence in the browser, muted, at 1536×960: the menu card, the title (Settings with Sound, the first case), then
// every action with real clicks and keys. Case 1: hotspots by mouse and by number key, the found card, the bag and the
// notebook (both tabs, Tab and the arrow keys), Go to the hearing, the teaching card, Press by button and by P, statement
// cards by click and by the arrow keys, a wrong present by mouse (a leaf falls and the line says why), the right present
// by keys, and the case-closed card. Case 2: pressing adds a statement, five wrong presents adjourn the hearing (the judge
// flies off, the hearing restarts, the evidence stays), a reload resumes the case. Case 3: a second witness. Case 4:
// Compare by button and by C. Case 5: name the culprit, a wrong pick, then the right one, and the ending. Then Esc pause,
// Resume, Settings, the case board, Reset progress and the back link. Checks every painted animation changes frames,
// text contrast on every card and overlay (4.5:1), no sideways scroll, and no page errors.
// Needs `npm run dev` (or BASE_URL) and Playwright. SHOTS=<dir> saves screenshots there.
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
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/otter-defence-${n}.png` }); };
const st = () => page.evaluate(() => window.__otter());
const btn = (name) => page.locator('.od-root').getByRole('button', { name });
const key = (k) => page.keyboard.press(k);
const until = async (fn, msg, ms = 8000) => { const t = Date.now(); for (;;) { const s = await st(); if (fn(s)) return s; if (Date.now() - t > ms) throw new Error('timed out: ' + msg + ' ' + JSON.stringify({ ...s, poses: undefined, save: undefined })); await wait(80); } };
/** every line of text on the open overlays and HUD reads at 4.5:1 or better against what is behind it */
const readable = async (where) => {
  const bad = await page.evaluate(() => {
    const px = (s) => (s.match(/[\d.]+/g) || []).map(Number);
    const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const bgOf = (el) => { for (let n = el; n; n = n.parentElement) { const c = px(getComputedStyle(n).backgroundColor); if (c.length === 3 || c[3] > 0.85) return c.slice(0, 3); } return [0, 0, 0]; };
    const out = [];
    for (const el of document.querySelectorAll('.od-root *')) {
      if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
      if (el.closest('.od-overlay') === null && document.querySelector('.od-overlay') && el.closest('.od-stage')) continue; // dimmed behind a panel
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
/** records every pose the page shows from now on (sampled every 60ms), so a pose that only flashes by is still seen */
const recordPoses = () => page.evaluate(() => { const w = window; clearInterval(w.__poseT); w.__seen = JSON.parse(sessionStorage.getItem('od-seen') || '{}'); w.__poseT = setInterval(() => { const p = w.__otter?.().poses; if (!p) return; for (const k of ['doraAnim', 'enzoAnim', 'judgeAnim', 'witAnim', 'accAnim', 'dora', 'enzo', 'judge', 'witFrame']) { (w.__seen[k] ??= {})[String(p[k])] = 1; } sessionStorage.setItem('od-seen', JSON.stringify(w.__seen)); }, 60); });
const sawPoses = async (k, want, what) => { const seen = await page.evaluate((x) => Object.keys(window.__seen?.[x] ?? {}), k); for (const v of want) ok(seen.includes(String(v)), `${what}: ${k} showed ${v} (saw ${seen.join(', ')})`); };
/** the sprites really move: their frame changes over time */
const moves = async (sel, ms, what) => {
  const look = () => page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => `${e.dataset.sheet}:${e.dataset.frame}:${getComputedStyle(e).transform}:${e.closest('.od-at')?.style.left}`).join('|'), sel);
  const seen = new Set(); const t = Date.now();
  while (Date.now() - t < ms) { seen.add(await look()); await wait(60); }
  ok(seen.size > 1, `${what} moves (${[...seen].slice(0, 3).join(' / ')})`);
};
/** click through (or Enter through) every queued line */
const drain = async (byClick = false) => {
  for (let i = 0; i < 30; i++) {
    const s = await st(); if (!s.queue) return;
    if (s.head && /^Not guilty/.test(s.head.text)) await wait(2800); // the cheer, as a player reading the verdict sees it
    if (byClick) { const b = page.locator('.od-root').getByRole('button', { name: /^(Next|Got it)/ }); await b.first().click(); }
    else await key('Enter');
    await until((x) => x.queue < s.queue || x.screen !== s.screen, 'line advanced');
  }
};
const selectStatement = async (id) => {
  const s = await st(); const i = s.visible.indexOf(id); ok(i >= 0, `statement ${id} visible`);
  for (let k = 0; k < 8 && (await st()).sel !== i; k++) await key('ArrowRight');
  await until((x) => x.sel === i, 'selected ' + id);
};
const presentByKeys = async (item) => {
  const s = await st(); await key('e'); await until((x) => x.panel === 'bag', 'bag open');
  await key(String(s.bag.indexOf(item) + 1)); await until((x) => x.bagSel === item, 'picked ' + item);
  await key('Enter');
};
/** search every hotspot by number key and confirm each found card */
const searchAll = async () => {
  const d = await st(); const n = await page.locator('.od-hot').count();
  for (let i = 0; i < n; i++) {
    if ((await page.locator('.od-hot').nth(i).isDisabled())) continue;
    const before = (await st()).found.length;
    await key(String(i + 1)); await until((x) => x.found.length === before + 1 && x.card, 'found ' + (i + 1), 6000);
    await key('Enter'); await until((x) => !x.card, 'card closed');
    await wait(1700);
  }
  ok((await st()).found.length === n, `case ${d.n}: all ${n} spots searched`);
};
/** win the current hearing the way a reader of the field guide would: press everything, then present each break */
const winHearing = async () => {
  for (let guard = 0; guard < 60; guard++) {
    await drain();
    const s = await st();
    if (s.screen !== 'hearing') return;
    if (s.stage === 'culprit') { await key(String(s.options.indexOf(s.culprit) + 1)); await until((x) => x.queue > 0 || x.stage === 'won', 'accused'); continue; }
    for (let i = 0; i < s.visible.length; i++) { const x = await st(); if (x.queue) break; if (!x.save.cur || true) { while ((await st()).sel !== i) await key('ArrowRight'); await key('p'); await wait(150); await drain(); } }
    const y = await st();
    const br = y.breaks.find((b) => y.visible.includes(b.s));
    if (!br) throw new Error('no break visible ' + JSON.stringify(y.breaks));
    if (!y.bag.includes(br.item)) {
      const cp = y.compares.find((c) => c.make.id === br.item);
      await key('e'); await until((x) => x.panel === 'bag', 'bag');
      await key(String(y.bag.indexOf(cp.a) + 1)); await key('c'); await until((x) => x.cmpFirst === cp.a, 'compare armed');
      await key(String(y.bag.indexOf(cp.b) + 1)); await until((x) => x.bag.includes(br.item), 'made ' + br.item);
      await key('e'); await until((x) => x.panel === '', 'bag closed');
    }
    await selectStatement(br.s);
    await presentByKeys(br.item);
    await until((x) => x.queue > 0, 'break lines');
  }
};

try {
  // ------------------------------------------------------------ the menu card
  await page.goto(base + '/');
  const card = page.locator('a.arcade-card[href="/otter-defence"]');
  ok(await card.count() === 1, 'menu card for Otter Defence');
  ok((await card.innerText()).includes('Otter Defence'), 'menu card titled');

  // ------------------------------------------------------------ title and settings
  await page.goto(base + '/otter-defence');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.locator('main[data-ready="true"]').waitFor({ timeout: 60000 });
  await recordPoses();
  await readable('title'); await shot('01-title');
  await btn('Settings').click(); await until((s) => s.panel === 'settings', 'settings');
  await readable('settings');
  await btn(/^Sound: On/).click(); await until((s) => !s.save.sound, 'sound off');
  await btn(/^Sound: Off/).click(); await until((s) => s.save.sound, 'sound on');
  await btn(/^Back$/).click(); await until((s) => s.panel === '', 'settings closed');
  await btn('Take the first case').click();
  await until((s) => s.screen === 'news' && s.n === 1, 'case 1 news');
  await readable('news'); await shot('02-news');
  await btn(/Search the scene/).click(); await until((s) => s.screen === 'investigate', 'investigate');

  // ------------------------------------------------------------ case 1: the scene
  ok(await page.locator('.od-gohear').count() === 0, 'no hearing button before the search');
  await page.locator('.od-hot').first().click();
  await until((s) => s.poses.enzoAnim === 'walk', 'Enzo walks');
  await until((s) => s.poses.enzoAnim === 'crouch', 'Enzo crouches');
  await until((s) => s.card === 'fenceCast', 'fence cast found', 6000);
  await until((s) => s.poses.enzoAnim === 'holdup', 'Enzo holds it up');
  await readable('found card'); await shot('03-found');
  await btn(/^OK/).click(); await until((s) => !s.card, 'card closed by click');
  await wait(1700);
  ok(await page.locator('.od-hot').first().isDisabled(), 'a searched spot is spent');
  await key('n'); await until((s) => s.panel === 'notebook', 'notebook by N');
  await readable('notebook guide'); await shot('04-notebook');
  ok(await page.locator('.od-page').count() >= 1, 'a field guide page after the fence');
  await key('Tab'); await page.locator('.od-evline').first().waitFor();
  await readable('notebook evidence');
  await page.getByRole('tab', { name: 'Field guide' }).click(); await page.locator('.od-page').first().waitFor();
  await key('ArrowRight'); await key('ArrowLeft');
  await btn(/^Close/).click(); await until((s) => s.panel === '', 'notebook closed');
  await key('e'); await until((s) => s.panel === 'bag', 'bag in the scene'); await readable('bag in the scene');
  ok(await btn(/Present it/).count() === 0, 'no present at the scene');
  await key('e'); await until((s) => s.panel === '', 'bag closed');
  await searchAll();
  await readable('scene searched'); await shot('05-searched');
  await page.locator('.od-gohear').click();

  // ------------------------------------------------------------ case 1: the hearing
  await until((s) => s.screen === 'hearing' && s.stage === 'hearing', 'hearing');
  await readable('hearing open');
  await btn(/^Next/).first().click();
  await page.locator('.od-teachcard').waitFor(); await readable('teaching card'); await shot('06-teach');
  await btn(/^Got it/).click();
  await drain(true);
  await readable('testimony'); await shot('07-testimony');
  ok((await page.locator('.od-card').count()) === 4, 'four statement cards');
  await page.locator('.od-card').nth(1).click(); await until((s) => s.sel === 1, 'card by click');
  await key('ArrowRight'); await until((s) => s.sel === 2, 'card by arrow');
  await key('ArrowLeft'); await until((s) => s.sel === 1, 'card back');
  await btn(/^Press/).click(); await until((s) => s.say && s.say.who === 'wit', 'press by button');
  await until((s) => s.poses.doraAnim === 'press' || s.poses.witAnim === 'pressed', 'press poses');
  await readable('pressed'); await shot('08-pressed');
  await key('ArrowRight'); await key('p'); await until((s) => s.say && s.say.who === 'wit', 'press by P');
  // a wrong present by mouse: statement 1, the holt cast
  await page.locator('.od-card').first().click(); await until((s) => s.sel === 0, 'statement 1');
  await btn(/^Present…/).click(); await until((s) => s.panel === 'bag', 'bag by button');
  ok(await btn(/Present it/).isDisabled(), 'nothing to present until an item is picked');
  await readable('bag'); await shot('09-bag');
  await page.locator('.od-ev').nth(1).click(); await until((s) => s.bagSel === 'holtCast', 'holt cast picked');
  await btn(/Present it/).click();
  const w = await until((s) => s.leaves === 4, 'a leaf falls');
  ok(/This statement is about/.test(w.say.text), 'the wrong line says why: ' + w.say.text);
  await until((s) => s.poses.judgeAnim === 'frown' || s.poses.doraAnim === 'oops', 'wrong poses');
  await readable('wrong'); await shot('10-wrong');
  // the right present by keys
  await selectStatement('c'); await presentByKeys('fenceCast');
  await until((s) => s.queue > 0 && s.poses.doraAnim === 'delighted', 'break, Dora delighted');
  await shot('11-break');
  await drain();
  await until((s) => s.screen === 'closed', 'case closed');
  ok(!(await st()).save.gold.includes(1), 'no gold leaf after a lost leaf');
  await readable('case closed'); await shot('12-closed');
  await btn(/^Next case/).click();

  // ------------------------------------------------------------ case 2: pressing adds a statement; adjourn; reload
  await until((s) => s.screen === 'news' && s.n === 2, 'case 2');
  await key('Enter'); await until((s) => s.screen === 'investigate', 'case 2 scene');
  await searchAll();
  await key('h'); await until((s) => s.screen === 'hearing', 'hearing by H');
  await drain();
  const v0 = (await st()).visible.length;
  for (let i = 0; i < v0; i++) { while ((await st()).sel !== i) await key('ArrowRight'); await key('p'); await wait(120); await drain(); }
  ok((await st()).visible.length === v0 + 1, 'pressing added a statement');
  await readable('new statement'); await shot('13-newstatement');
  // reload: the case resumes with its evidence
  await page.reload(); await page.locator('main[data-ready="true"]').waitFor();
  await recordPoses();
  ok((await st()).screen === 'title', 'title after reload');
  ok(await btn('Continue case 2').count() === 1, 'Continue case 2 offered');
  await btn('Continue case 2').click();
  await until((s) => s.screen === 'hearing' && s.n === 2 && s.bag.length === 3, 'resumed with the evidence');
  await drain();
  // five wrong presents adjourn the hearing
  for (let i = 0; i < 5; i++) {
    const s = await st(); const it = s.bag.find((b) => !s.breaks.some((x) => x.item === b && x.s === s.visible[0]));
    await selectStatement(s.visible[0]); await presentByKeys(it); await wait(200);
    const x = await st();
    if (x.leaves === s.leaves && !x.queue) { // a nudge, not a wrong: try the next item
      await key('e'); await until((y) => y.panel === 'bag', 'bag');
      const other = x.bag.find((b) => b !== it); await key(String(x.bag.indexOf(other) + 1)); await key('Enter'); await wait(200);
    }
  }
  const adj = await until((s) => s.restarts === 1, 'adjourned');
  ok(adj.leaves === 5 && adj.t === 0 && adj.bag.length === 3, 'hearing restarts with full patience and the evidence');
  await until((s) => s.poses.judgeAnim === 'fly', 'the judge flies off');
  await shot('14-adjourn');
  await drain();
  await winHearing();
  await until((s) => s.screen === 'closed' && s.n === 2, 'case 2 closed');
  await key('Enter');

  // ------------------------------------------------------------ case 3: a second witness
  await until((s) => s.screen === 'news' && s.n === 3, 'case 3');
  await key('Enter'); await searchAll(); await key('h');
  await until((s) => s.screen === 'hearing', 'case 3 hearing');
  await winHearing();
  await until((s) => s.screen === 'closed' && s.n === 3, 'case 3 closed');
  ok((await st()).save.gold.includes(3), 'gold leaf for a clean case');
  await key('Enter');

  // ------------------------------------------------------------ case 4: compare by button
  await until((s) => s.screen === 'news' && s.n === 4, 'case 4');
  await key('Enter'); await searchAll(); await key('h');
  await until((s) => s.screen === 'hearing', 'case 4 hearing');
  await drain();
  await readable('case 4 teaching');
  const c4 = await st(); const cp = c4.compares[0];
  await btn(/^Present…/).click(); await until((s) => s.panel === 'bag', 'bag');
  await page.locator('.od-ev').nth(c4.bag.indexOf(cp.a)).click();
  await btn(/Compare with/).click(); await until((s) => s.cmpFirst === cp.a, 'compare armed by button');
  await readable('compare'); await shot('15-compare');
  await page.locator('.od-ev').nth(c4.bag.indexOf(cp.b)).click();
  await until((s) => s.bag.includes(cp.make.id) && s.say?.who === 'enzo', 'compared: a new card');
  await btn(/^Close/).click();
  await winHearing();
  await until((s) => s.screen === 'closed' && s.n === 4, 'case 4 closed');
  await key('Enter');

  // ------------------------------------------------------------ case 5: name the culprit
  await until((s) => s.screen === 'news' && s.n === 5, 'case 5');
  await key('Enter'); await searchAll(); await key('h');
  await until((s) => s.screen === 'hearing', 'case 5 hearing');
  for (let g = 0; g < 40 && (await st()).stage !== 'culprit'; g++) {
    const s = await st();
    if (s.queue) { await drain(); continue; }
    for (let i = 0; i < s.visible.length; i++) { while ((await st()).sel !== i) await key('ArrowRight'); await key('p'); await wait(120); await drain(); }
    const y = await st(); const br = y.breaks.find((b) => y.visible.includes(b.s));
    await selectStatement(br.s); await presentByKeys(br.item); await until((x) => x.queue > 0, 'break'); await drain();
  }
  await drain();
  await page.locator('.od-culprit').waitFor(); await readable('culprit pick'); await shot('16-culprit');
  const c5 = await st(); const wrongPick = c5.options.findIndex((o) => o !== c5.culprit);
  await page.locator('.od-suspect').nth(wrongPick).click();
  await until((s) => s.leaves === c5.leaves - 1, 'a wrong pick costs a leaf');
  await readable('wrong pick');
  await page.locator('.od-suspect').nth(c5.options.indexOf(c5.culprit)).click();
  await until((s) => s.queue > 0, 'culprit named');
  await shot('17-reveal');
  await drain();
  await until((s) => s.screen === 'ending', 'the ending');
  await readable('ending'); await shot('18-ending');
  await sawPoses('doraAnim', ['idle', 'read', 'press', 'present', 'delighted', 'oops', 'think', 'cheer'], 'Dora');
  await sawPoses('enzoAnim', ['idle', 'walk', 'crouch', 'holdup', 'cheer', 'shrug'], 'Enzo');
  await sawPoses('judgeAnim', ['idle', 'listen', 'gavelUp', 'gavelDown', 'frown', 'fly', 'nod'], 'Justice Kenyalang');
  await sawPoses('witAnim', ['idle', 'talk', 'pressed', 'flinch'], 'the witnesses');
  await sawPoses('accAnim', ['worried', 'freed'], 'the accused');
  await btn(/^Case board/).click();
  await until((s) => s.screen === 'board', 'case board');
  ok((await st()).save.done.length === 5, 'all five cases won');
  await readable('board'); await shot('19-board');

  // ------------------------------------------------------------ pause, settings, board, reset, back link
  await page.locator('.od-case').first().click();
  await until((s) => s.screen === 'news' && s.n === 1, 'replay case 1');
  await key('Enter'); await until((s) => s.screen === 'investigate', 'scene');
  await moves('.od-at .od-spr', 1500, 'the scene sprites');
  await key('Escape'); await until((s) => s.panel === 'pause', 'pause by Esc');
  await readable('pause'); await shot('20-pause');
  await btn(/^Resume/).click(); await until((s) => s.panel === '', 'resumed');
  await btn(/^Pause/).click(); await until((s) => s.panel === 'pause', 'pause by button');
  await btn(/^Settings/).click(); await until((s) => s.panel === 'settings', 'settings from pause');
  await key('Escape'); await until((s) => s.panel === 'pause', 'Esc back to pause');
  await btn(/^Case board/).click(); await until((s) => s.screen === 'board', 'board from pause');
  await key('Escape'); await until((s) => s.screen === 'title', 'title by Esc');
  await btn('Settings').click(); await btn('Reset progress').click();
  await until((s) => s.panel === 'reset', 'reset asked'); await readable('reset');
  await btn('Keep my cases').click(); await until((s) => s.panel === 'settings' && s.save.done.length === 5, 'kept');
  await btn('Reset progress').click(); await btn('Yes, reset').click();
  await until((s) => s.save.done.length === 0 && !s.save.cur && s.screen === 'title', 'progress reset');
  ok(await btn('Take the first case').count() === 1, 'fresh title after reset');
  await page.locator('.od-back').click(); await page.waitForURL(base + '/');
  ok(true, 'back link to the arcade');
  assert.deepEqual(errors.filter((e) => !/404/.test(e)), [], 'no page errors');
  console.log(`otter-defence e2e: ${checks} checks passed`);
} catch (e) {
  await shot('fail').catch(() => {});
  console.error(e); console.error('page errors:', errors.join('\n'));
  process.exitCode = 1;
} finally {
  await browser.close();
}
