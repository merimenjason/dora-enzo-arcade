// Jong in the browser, muted, with real keys at 1440x900: the start card (T, 1, 2, M, its buttons), an old jong-v2 save
// carried over, the count-in (a jump there only waits), E doing nothing on stage 1, a late and an early stumble with
// the verdict and its meter, pause on Esc and P, T locked, M and R; then all three stages danced to the results card,
// with the stumble, the calls and the firecrackers waiting for E; then two players on the strict window, where Space
// alone stumbles on a big leap and Space with Enter leaps. On every pole: the camera's heading has not moved, the
// lion is left of the next pole and the lettuce, nothing covers the lion, the cue and its words are whole, readable,
// off the lion and off each other, with one instruction and one key. Fails on any page error, a missing clip or sideways scroll.
// Needs `npm run dev` (or BASE_URL) and Playwright. SHOTS=<dir> saves the screenshots.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch {
  try { ({ chromium } = createRequire(process.cwd() + '/')('playwright')); } catch { ({ chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? '/Users/jasonchua/repos/dora-enzo-arcade-ci/')('playwright')); }
}

const base = process.env.BASE_URL ?? 'http://localhost:3000';
const SHOTS = process.env.SHOTS;
// on a Mac, run WebGL on the GPU through Metal: the software fallback draws at a couple of frames a second, which
// slows the dance to a crawl and makes the beat timing meaningless
const gpu = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : [];
const browser = await chromium.launch({ args: ['--mute-audio', ...gpu] });
const errors = [];
let checks = 0;
const ok = (v, msg) => { assert.ok(v, msg); checks++; };
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/jong-${n}.png` }); };
const st = () => page.evaluate(() => { const s = window.__jong(); return { ...s, probe: undefined }; });
const game = async () => (await st()).game;
const until = (fn, arg, timeout = 120000) => page.waitForFunction(fn, arg, { timeout, polling: 'raf' });
const logHas = (s, what) => s.log.some((l) => l.startsWith(what));
const readable = async (where) => {
  const bad = await page.evaluate(() => {
    const px = (s) => (s.match(/[\d.]+/g) || []).map(Number);
    const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const bgOf = (el) => { for (let n = el; n; n = n.parentElement) { const c = px(getComputedStyle(n).backgroundColor); if (c.length === 3 || c[3] > 0.6) return c.slice(0, 3); } return [74, 10, 10]; };
    const out = [];
    for (const el of document.querySelectorAll('.jg-panel *, .jg-hud *, .jg-home, .jg-mute')) {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
      const a = lum(px(getComputedStyle(el).color).slice(0, 3)), b = lum(bgOf(el));
      const cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (cr < 4.5) out.push(`${el.textContent.trim().slice(0, 30)} (${cr.toFixed(2)}:1)`);
      const fs = parseFloat(getComputedStyle(el).fontSize); if (fs < 12) out.push(`${el.textContent.trim().slice(0, 30)} (${fs}px)`);
    }
    return out;
  });
  ok(bad.length === 0, `the ${where} text is readable: ${bad.join('; ')}`);
};
const near = (a, b, e) => Math.abs(a - b) <= e;
/** every word of the cue: in the window, off the lion and each other, on its own dark or gold backing, 16px or more */
const cueClear = async (where) => {
  const r = await page.evaluate(() => {
    const s = window.__jong(), W = innerWidth, H = innerHeight, l = s.lionBox, bad = [];
    const px = (c) => (c.match(/[\d.]+/g) || []).map(Number);
    const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const shown = (e) => parseFloat(getComputedStyle(e).opacity) > 0.02 && getComputedStyle(e).visibility !== 'hidden';
    const els = [...document.querySelectorAll('.jg-target, .jg-prompt, .jg-verdict')].filter((e) => shown(e) && shown(e.parentElement) && e.textContent.trim()).map((e) => ({ e, t: e.textContent.trim(), b: e.getBoundingClientRect() }));
    for (const p of document.querySelectorAll('.jg-lanterns, .jg-route')) { const b = p.getBoundingClientRect(); if (b.left < l.x1 * W && l.x0 * W < b.right && b.top < l.y1 * H && l.y0 * H < b.bottom) bad.push(`${p.className} on the lion`); }
    for (const [i, { e, t, b }] of els.entries()) {
      if (b.left < 0 || b.top < 0 || b.right > W || b.bottom > H) bad.push(`cut off: ${t}`);
      if (b.left < l.x1 * W && l.x0 * W < b.right && b.top < l.y1 * H && l.y0 * H < b.bottom) bad.push(`on the lion: ${t}`);
      if (e.className === 'jg-target') continue;
      for (const o of els.slice(i + 1)) if (b.left < o.b.right && o.b.left < b.right && b.top < o.b.bottom && o.b.top < b.bottom) bad.push(`${t} on ${o.t}`);
      const cs = getComputedStyle(e), bg = px(cs.backgroundColor), x = lum(px(cs.color).slice(0, 3)), y = lum(bg.slice(0, 3));
      if ((bg[3] ?? 1) < 0.75) bad.push(`${t}: no backing`);
      if ((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) < 4.5) bad.push(`${t}: faint`);
      if (parseFloat(cs.fontSize) < 16) bad.push(`${t}: ${cs.fontSize}`);
      const at = e.getAnimations()[0]?.currentTime ?? 0; if (e.className.includes('verdict') && at > 200 && at < 1200 && parseFloat(cs.opacity) < 0.95) bad.push(`${t}: faded`);
    }
    return { bad, prompts: document.querySelectorAll('.jg-prompt').length, verdicts: document.querySelectorAll('.jg-verdict').length, n: els.length };
  });
  ok(r.bad.length === 0, `${where}: ${r.n} cue words, whole, readable and off the lion ${r.bad.join('; ')}`);
  ok(r.prompts <= 1 && r.verdicts <= 1, `${where}: one instruction and one verdict (${r.prompts}, ${r.verdicts})`);
};
/** the picture on this pole: the same heading all stage, left to right, lettuce and next pole in sight, nothing over the lion */
let heading = null;
const viewClear = async (where) => {
  const { view: v, lionBox: l, game: g } = await st();
  heading ??= v.heading; ok(near(v.heading, heading, 0.01) && near(v.pitch, 0, 0.5), `${where}: the camera holds its heading (${v.heading.toFixed(2)})`);
  ok(v.covered.length === 0, `${where}: nothing covers the lion (${v.covered})`);
  ok(v.lion.x > 0 && v.lettuce.x > v.lion.x && v.lettuce.x < 1 && v.lettuce.y > 0 && v.lettuce.y < 1, `${where}: the lettuce is ahead and in sight (${v.lettuce.x.toFixed(2)}, ${v.lettuce.y.toFixed(2)})`);
  ok(g.next.kind === 'pluck' || v.next.x > v.lion.x && v.next.x < 1, `${where}: the next pole is to the right and in sight`);
  const h = l.y1 - l.y0; ok(h > 0.15 && l.x0 >= 0 && l.y0 >= 0 && l.x1 <= 1 && l.y1 <= 1, `${where}: the lion is whole and ${(h * 100).toFixed(0)}% of the screen's height`);
};
const noScroll = async (where) => ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `no sideways scroll on ${where}`);
/** press on the beat; `keys` all go down together */
const onBeat = async (...keys) => {
  await until(() => { const g = window.__jong().game; return g.off >= -5 && g.off <= 0 && g.phase === 'stand'; });
  for (const k of keys) await page.keyboard.down(k); for (const k of keys) await page.keyboard.up(k);
};
const prompt = () => page.locator('.jg-prompt').textContent();
const keysShown = () => page.$$eval('.jg-target b', (es) => es.map((e) => e.textContent).join('+'));
/** dance one stage from the first pole to the results card, checking every pole */
const dance = async (stage, { strict = false, two = false } = {}) => {
  heading = null; let leapt = false, fires = 0, calls = 0, shotAir = false;
  for (let steps = 0; steps < 80; steps++) {
    await until(() => window.__jong().game.phase === 'stand' && document.querySelector('.jg-target b')); await wait(120);
    const s = await st(), g = s.game, where = `stage ${stage + 1}${two ? ' (2P)' : ''} pole ${g.at + 1}`;
    if (g.phase !== 'stand') continue;
    await viewClear(where); await cueClear(where);
    ok(await page.locator('.jg-route i.here').count() === 1 && await page.locator('.jg-route i.done').count() === g.at, `${where}: the row of poles shows where you are`);
    if (g.order) {
      ok(stage > 0 && (g.order.kind !== 'fire' || stage > 1), `${where}: a ${g.order.kind} only where its stage has it`);
      ok(await keysShown() === 'E' && /crowd|Firecrackers/.test(await prompt()), `${where}: E is the only key shown`);
      await page.keyboard.press('Space'); await until(() => window.__jong().log.at(-1) === 'held' || window.__jong().log.includes('held')); await wait(80);
      let q = (await game()); ok(q.at === g.at && q.order && q.score === g.score, `${where}: Space waits while the order is up`); await cueClear(`${where}, held`);
      if (g.order.kind === 'fire') { await until(() => window.__jong().log.includes('bang')); await viewClear(`${where}, firecrackers`); await shot(`s${stage + 1}-fire`); } else await shot(`s${stage + 1}-call`);
      await wait(1500); ok((await game()).order, `${where}: the order does not time out`);
      for (let k = 0; k < 5; k++) { await onBeat('KeyE'); await wait(120); if (!(await game()).order) break; await until(() => window.__jong().game.phase === 'stand'); }
      q = await st(); ok(!q.game.order && q.game.score > g.score, `${where}: E on the beat answers it for points`);
      ok(q.playing.dora === `jong-${g.order.move}`, `${where}: Dora plays the ${g.order.move} (${q.playing.dora})`); await cueClear(`${where}, answered`);
      if (g.order.kind === 'fire') fires++; else calls++;
      continue;
    }
    const leap2 = two && g.next.kind === 'leap';
    ok(await keysShown() === (leap2 ? 'Space+Enter' : 'Space'), `${where}: the cue shows ${leap2 ? 'both keys' : 'Space'}`);
    if (leap2 && !leapt) {
      await onBeat('Space'); await until(() => window.__jong().log.includes('stumble:enzo') || window.__jong().game.phase === 'air');
      ok((await game()).at === g.at && (await game()).phase !== 'air', `${where}: Space alone stumbles on a two-player leap`); leapt = true; await wait(100); await cueClear(`${where}, Enzo missed`); continue;
    }
    await onBeat(...(leap2 ? ['Space', 'Enter'] : ['Space'])); await wait(100);
    const p = (await game()).phase;
    if (p === 'stumble') { ok(strict || steps < 60, 'a stumble can be danced again'); continue; }
    if (p === 'pluck') break;
    await until(() => window.__jong().game.phase !== 'stand');
    const a = await st();
    if (a.game.phase === 'air') {
      await until(() => { const g = window.__jong().game; return !g.air || g.t - g.air.t0 > (g.air.t1 - g.air.t0) * 0.45; }); await cueClear(`${where}, in the air`);
      if (two) ok(!leap2 || a.log.some((x) => x.startsWith('jump:leap')), `${where}: Space with Enter leaps`);
      if (!shotAir) { shotAir = true; await shot(`s${stage + 1}${two ? '-2p' : ''}-air`); }
      await until((n) => window.__jong().game.at === n, g.next.to);
    }
  }
  await wait(150); let s = await st();
  ok(s.game.phase === 'pluck' && s.playing.dora === 'jong-pluck' && s.playing.lion === 'roar', 'Dora plucks and the lion roars');
  ok((await page.locator('.jg-verdict').textContent()).startsWith('Got the lettuce'), 'the verdict says Got the lettuce'); await cueClear('the pluck'); await shot(`s${stage + 1}-pluck`);
  await until(() => window.__jong().game.phase === 'chew'); await until(() => window.__jong().log.filter((x) => x === 'flourish:jaw').length >= 1 && window.__jong().playing.lion === 'jaw'); checks++;
  ok(!two || leapt, 'the two-player dance met a big leap');
  ok((stage < 1) === (calls === 0) && (stage < 2) === (fires === 0), `stage ${stage + 1}: ${calls} calls, ${fires} firecrackers`);
  await until(() => window.__jong().game.phase === 'bow'); await until(() => window.__jong().playing.dora === 'jong-bow'); await shot(`s${stage + 1}-bow`);
  const lit = await page.locator('.jg-lantern.on').count();
  await until(() => window.__jong().screen === 'results'); s = await st();
  ok(await page.locator('.jg-stars img.on').count() === lit && lit === s.game.lanterns, `the HUD and the results card light the same lanterns (${lit})`);
  ok((await page.locator('.jg-big').textContent()) === `${s.game.score} of ${s.game.max} points`, 'the results card shows the score');
  ok(s.save.stages[stage].best >= s.game.score, 'the best score is saved');
  await readable('results card'); await noScroll('the results card'); await wait(300); await shot(`s${stage + 1}-results`);
};

try {
  await page.goto(`${base}/jong`, { waitUntil: 'load' });
  await page.waitForSelector('main[data-ready="true"]', { timeout: 120000 });
  await page.evaluate(() => { try { localStorage.removeItem('jong-v2'); localStorage.removeItem('jong-v3'); } catch {} }); await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('main[data-ready="true"]', { timeout: 120000 });
  let s = await st();
  ok(s.screen === 'start' && s.backend, `start card with a 3D backend (${s.backend})`);
  for (const [who, list] of Object.entries(s.clips)) ok(list.length >= 5, `${who} has its clips (${list.join(', ')})`);
  ok((await page.locator('.jg-startcard img.jg-cardart').evaluate((i) => i.complete && i.naturalWidth > 0)), 'the painted start card loaded');
  await readable('start card'); await noScroll('the start card'); await shot('1-start');

  // start card keys
  ok(s.save.assist === true && s.save.twoP === false && s.save.muted === false, 'fresh save: wide timing, one player, sound on');
  await page.keyboard.press('KeyT'); ok((await st()).save.assist === false, 'T sets the strict window');
  ok(await page.locator('.jg-assist').textContent().then((t) => t.includes('strict')), 'the timing button says strict');
  await page.keyboard.press('KeyT'); ok((await st()).save.assist === true, 'T sets the wide window again');
  await page.keyboard.press('Digit2'); ok((await st()).save.twoP === true, '2 picks two players');
  await page.keyboard.press('Digit1'); ok((await st()).save.twoP === false, '1 picks one player');
  await page.getByRole('button', { name: /2 players/ }).click(); ok((await st()).save.twoP === true, 'the 2 players button');
  await page.getByRole('button', { name: /1 player/ }).click(); ok((await st()).save.twoP === false, 'the 1 player button');
  await page.keyboard.press('KeyM'); ok((await st()).save.muted === true, 'M mutes'); ok((await page.locator('.jg-mute').textContent()).includes('off'), 'the sound button says off');
  await page.keyboard.press('KeyM'); ok((await st()).save.muted === false, 'M unmutes');
  ok(JSON.parse(await page.evaluate(() => localStorage.getItem('jong-v3'))).v === 3, 'the save is under jong-v3');
  ok(await page.locator('.jg-stages button').count() === 3 && await page.locator('.jg-stages button:disabled').count() === 2, 'three stages on the start card, the later two shut');
  await page.keyboard.press('KeyD'); ok((await st()).save.stage === 0, 'D cannot pick a stage that is shut');

  ok(!(await page.locator('.jg-keys').textContent()).match(/show off|Enter/), 'stage 1, one player: the card asks for Space only');
  await page.keyboard.press('Digit2'); ok((await page.locator('.jg-keys').textContent()).includes('Enter'), 'two players: the card names Enter'); await page.keyboard.press('Digit1');

  // the count-in
  await page.keyboard.press('Space');
  await until(() => window.__jong().screen === 'play');
  s = await st(); ok(s.game.phase === 'intro', 'the dance opens on the count-in');
  await page.keyboard.press('Space'); await until(() => window.__jong().log.includes('wait'));
  ok((await game()).phase === 'intro', 'a jump in the count-in just waits');
  await until(() => window.__jong().game.phase === 'stand');
  s = await st();
  ok(s.px.dora >= 30 && s.px.enzo >= 30 && s.px.lion >= 30, `figures are at least 30 px (${Object.values(s.px).map((v) => v.toFixed(0)).join(', ')})`);
  ok(s.playing.dora === 'jong-ready' && s.playing.enzo === 'jong-ready', `the dancers stand ready (${s.playing.dora})`);


  // stage 1 is Space only
  await until(() => document.querySelector('.jg-target b')?.textContent === 'Space');
  ok(await keysShown() === 'Space' && (await prompt()) === 'Jump when the ring closes', 'the cue asks for Space'); await readable('dance HUD'); await viewClear('the first pole'); await cueClear('the first pole'); await shot('2-stand');
  for (const k of ['KeyE', 'KeyA', 'KeyW', 'KeyD', 'KeyQ', 'KeyS', 'Enter']) await page.keyboard.press(k);
  await wait(200); ok((await game()).phase === 'stand' && (await game()).score === 0 && (await st()).log.every((l) => !l.startsWith('stumble')), 'every other dance key does nothing on stage 1');
  await page.keyboard.press('KeyT'); ok((await st()).save.assist === true && (await game()).win === 12, 'T does nothing mid-dance');

  // late, then early: the same pole, no points, and the verdict and its meter say which
  for (const [why, lo, hi, text] of [['late', 13, 16, 'Too late!'], ['early', -17, -14, 'Too early!']]) {
    await until(() => window.__jong().game.phase === 'stand');
    await until(([a, b]) => { const g = window.__jong().game; return g.phase === 'stand' && g.off >= a && g.off <= b; }, [lo, hi]);
    await page.keyboard.press('Space'); await until((w) => window.__jong().log.at(-1) === `stumble:${w}`, why); await wait(120);
    const q = await st(); ok(q.game.at === 0 && q.game.score === 0 && q.game.streak === 0, `a ${why} jump stays on the pole and earns nothing`);
    ok(q.playing.dora === 'jong-stumble', 'Dora plays her stumble');
    ok((await page.locator('.jg-verdict').textContent()) === text, `the verdict says ${text}`);
    const left = await page.locator('.jg-lean b').evaluate((e) => parseFloat(e.style.left)); ok(why === 'late' ? left > 50 : left < 50, `the meter leans ${why} (${left}%)`);
    await cueClear(`${why} stumble`); await shot(`3-${why}`);
  }
  // no drain: standing still costs nothing
  await until(() => window.__jong().game.phase === 'stand'); await onBeat('Space'); await until(() => window.__jong().game.at === 1); const sc = (await game()).score; ok(sc === 1, 'a try after a stumble earns one point');
  await wait(3000); ok((await game()).score === sc && (await game()).at === 1, 'standing still costs nothing');

  // pause on Esc and P, M, R
  await page.keyboard.press('Escape'); await until(() => window.__jong().paused);
  const tp = (await game()).t; await page.keyboard.press('Space'); await page.keyboard.press('KeyE'); await wait(600);
  ok((await game()).t === tp && (await game()).phase === 'stand', 'paused: the dance is frozen and keys do nothing');
  // paused in a blink, the lion's head and jaw hold still (they once wound round a little every frame)
  await page.keyboard.press('Escape'); await until(() => { const g = window.__jong().game; return g.lion === 'blink' && g.t - g.lionT > 8 && g.t - g.lionT < 22; }); await page.keyboard.press('Escape'); await until(() => window.__jong().paused); await wait(100);
  const still = () => page.evaluate(() => window.__jong().lionHead), h0 = await still(); await wait(900); const h1 = await still();
  ok(h0.length === 8 && h0.every((v, i) => Math.abs(v - h1[i]) < 1e-3), `paused in a blink, the lion's head holds still (${h0.map((v) => v.toFixed(2))} / ${h1.map((v) => v.toFixed(2))})`);
  await readable('pause card'); await shot('4-pause');
  await page.keyboard.press('Escape'); await until(() => !window.__jong().paused); checks++;
  await page.keyboard.press('KeyP'); await until(() => window.__jong().paused); checks++;
  await page.keyboard.press('KeyP'); await until(() => !window.__jong().paused); checks++;
  await page.keyboard.press('KeyM'); ok((await st()).save.muted === true, 'M mutes mid-dance'); await page.keyboard.press('KeyM');
  await page.keyboard.press('KeyR'); await until(() => { const g = window.__jong().game; return g.at === 0 && g.t < 200; });
  ok((await game()).phase === 'intro' && (await game()).score === 0, 'R starts the dance again');
  // the cue never turns green while the count-in runs (it once did, and a press then was refused)
  const count = await page.evaluate(() => new Promise((done) => { let n = 0, green = 0; const f = () => { if (window.__jong().game.phase !== 'intro') { done({ n, green }); return; } n++; if (document.querySelector('.jg-cue.hit, .jg-cue.now')) green++; requestAnimationFrame(f); }; f(); }));
  ok(count.n > 30 && count.green === 0, `no green cue in the count-in (${count.green} of ${count.n} frames)`);

  // all three stages, one after the other, by real keys
  for (const [k, key] of [[0, 'shop'], [1, 'voiddeck'], [2, 'evening']]) {
    await until((kk) => window.__jong().stageKey === kk && window.__jong().game?.phase === 'stand', key); await wait(300);
    s = await st(); ok(s.game.stage === k && (k === 0 || s.game.beatLen < 40), `stage ${k + 1} is up (${s.game.beatLen} ticks a beat)`);
    ok(s.px.dora >= 30 && s.px.enzo >= 30 && s.px.lion >= 30, `stage ${k + 1}: figures are at least 30 px`);
    await readable(`stage ${k + 1} HUD`); await noScroll('the dance'); await dance(k);
    if (k < 2) {
      ok((await st()).save.unlocked === k + 2 && await page.locator('.jg-opened').isVisible() && await page.locator('.jg-best').isVisible(), 'the results card says new best and names the stage that opened');
      const bestPx = await page.locator('.jg-best').evaluate((e) => parseFloat(getComputedStyle(e).fontSize)); ok(bestPx >= 16, `"new best" is big enough to read (${bestPx}px)`);
      ok(await page.getByRole('button', { name: /Next stage/ }).isVisible(), 'the results card offers the next stage');
      await page.keyboard.press('Space'); await until((n) => window.__jong().screen === 'play' && window.__jong().game.stage === n, k + 1);
    }
  }
  await page.keyboard.press('Escape'); await until(() => window.__jong().screen === 'start'); checks++;

  // two players, strict, first stage, picked with the keys
  await page.keyboard.press('KeyA'); await page.keyboard.press('KeyA'); ok((await st()).save.stage === 0, 'A picks the first stage again');
  await page.keyboard.press('KeyD'); ok((await st()).save.stage === 1, 'D picks the second'); await page.keyboard.press('KeyA');
  await page.keyboard.press('Digit2'); await page.keyboard.press('KeyT'); await page.keyboard.press('Enter'); await until(() => window.__jong().game?.phase === 'stand');
  ok((await game()).twoP && (await game()).win === 6 && (await game()).stage === 0, 'the dance is two players on the strict window, first stage');
  await dance(0, { strict: true, two: true });

  // a jong-v2 save: its stages and settings are kept, its scores are not
  await page.evaluate(() => { localStorage.removeItem('jong-v3'); localStorage.setItem('jong-v2', JSON.stringify({ v: 2, assist: false, twoP: true, muted: true, plays: 4, stage: 1, unlocked: 2, stages: [{ best: 90, stars: 3, cleared: 2 }] })); });
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('main[data-ready="true"]', { timeout: 120000 }); s = await st();
  ok(s.save.unlocked === 2 && s.save.twoP && !s.save.assist && s.save.muted && s.save.stages[0].best === 0, 'an old save keeps its stages and settings, not its scores');
  await readable('start card of a second player'); await page.keyboard.press('Space'); await until(() => window.__jong().game?.phase === 'stand');
  await page.keyboard.press('Escape'); await until(() => window.__jong().paused); await page.getByRole('button', { name: 'Start card' }).click(); await until(() => window.__jong().screen === 'start'); checks++;

  ok(errors.length === 0, `no page errors: ${errors.join(' | ')}`);
  console.log(`jong e2e: ${checks} checks passed`);
} catch (e) {
  console.log('FAIL', e.message); if (errors.length) console.log('page errors:', errors.join(' | '));
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/jong-fail.png` }).catch(() => {});
  try { console.log(JSON.stringify(await st()).slice(0, 1500)); } catch {}
  await browser.close(); process.exit(1);
}
await browser.close();
