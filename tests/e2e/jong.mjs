// Jong in the browser, muted, with real keys: the start card (T for the timing window, 1 and 2 for players, M for
// sound, its buttons), the count-in (a jump there only waits), every direction key picking a pole (and one with no
// pole that way), each flourish (Q blink, E jaw, S shake), a late jump stumbling on the same pole, an on-beat hop
// landing on the next pole, pause on Esc and P with the dance frozen and keys locked, T locked while dancing, M in the
// dance, R to restart; then a whole solo dance by the obvious route with a head shake at the firecrackers and the
// lettuce plucked, its results card (a readable new best, the next stage opened), the save under jong-v2, Space on to
// the next stage and Esc back to the start card; then the stage picker and two players on the strict window on the
// first stage: a big leap with only Dora's key stumbling on Enzo, Space with Enter leaping together, and the crowd's
// call answered on the beat; then the opening of each later stage. Fails on any page error, a missing clip, figures
// under 30 px, sideways scroll, card or HUD text under 4.5:1 or under 12 px, or words that pop up on top of each
// other or over the lion.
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
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/jong-${n}.png` }); };
const st = () => page.evaluate(() => { const s = window.__jong(); return { ...s, probe: undefined }; });
const game = async () => (await st()).game;
const until = (fn, arg, timeout = 120000) => page.waitForFunction(fn, arg, { timeout, polling: 'raf' });
const logHas = (s, what) => s.log.some((l) => l.startsWith(what));
const DIRKEY = { left: 'KeyA', ahead: 'KeyW', right: 'KeyD' };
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
/** the popups (Perfect!, Got the lettuce!, Bow!, Jaw snap +3 ...): each a dark pill, at least 16px, high contrast, and fully
 *  opaque for most of its life. Waits for one with `want` in it first when given; shoots it as jong-11-popup-<name>. */
const popups = async (where, want, name) => {
  if (want) await until((w) => [...document.querySelectorAll('.jg-toast')].some((e) => new RegExp(w).test(e.textContent)), want, 8000);
  const bad = await page.evaluate(() => {
    const px = (s) => (s.match(/[\d.]+/g) || []).map(Number);
    const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const out = [];
    for (const el of document.querySelectorAll('.jg-toast')) {
      const cs = getComputedStyle(el), age = el.getAnimations()[0]?.currentTime ?? 0, t = el.textContent;
      const bg = px(cs.backgroundColor), fs = parseFloat(cs.fontSize);
      if (fs < 16) out.push(`${t}: ${fs}px`);
      if (bg.length < 4 && bg.length !== 3 || (bg[3] ?? 1) < 0.75) out.push(`${t}: no dark backing (${cs.backgroundColor})`);
      const a = lum(px(cs.color).slice(0, 3)), b = lum(bg.slice(0, 3)), cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (cr < 4.5) out.push(`${t}: contrast ${cr.toFixed(2)}:1`);
      // 150ms in to 1500ms in, it is all there: not faded
      if (age > 150 && age < 1500 && parseFloat(cs.opacity) < 0.95) out.push(`${t}: faded to ${cs.opacity} at ${Math.round(age)}ms`);
    }
    return out;
  });
  ok(bad.length === 0, `the popups ${where} are readable pills: ${bad.join('; ')}`);
  if (name) { await wait(200); await shot(`11-popup-${name}`); }
};
/** the banners and toasts: none on top of another, and none cut off by the edge of the screen */
const overlaps = () => page.evaluate(() => {
    const PILL_GAP = 6; // popups must keep a clear gap between them, not just not overlap: touching pills read as one smear
    const els = [...document.querySelectorAll('.jg-toast, .jg-call p, .jg-prompt p.jg-p1')].map((e) => ({ t: e.textContent, b: e.getBoundingClientRect(), pill: e.classList.contains('jg-toast') })).filter((e) => e.b.width > 0);
    const bad = [];
    for (let i = 0; i < els.length; i++) {
      const a = els[i].b;
      if (a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > innerHeight) bad.push(`clipped: ${els[i].t}`);
      for (let j = i + 1; j < els.length; j++) { const b = els[j].b, m = els[i].pill && els[j].pill ? PILL_GAP : 0; if (a.left < b.right && b.left < a.right && a.top < b.bottom + m && b.top < a.bottom + m) bad.push(`${els[i].t} / ${els[j].t}`); }
    }
    return { n: els.length, bad };
  });
const bannersClear = async (where) => {
  const r = await overlaps();
  ok(r.bad.length === 0, `${where}: ${r.n} banners and toasts, none overlapping or cut off ${r.bad.join('; ')}`);
};
/** a burst of popups: sampled every 100ms through their whole life, fading ones included, none overlaps another */
const stackClear = async (where, keys) => {
  const bad = new Set(), twice = new Set(); let most = 0;
  const look = async () => {
    const r = await overlaps(); r.bad.forEach((b) => bad.add(b)); most = Math.max(most, r.n);
    const texts = await page.$$eval('.jg-toast', (es) => es.map((e) => e.textContent));
    texts.filter((t, i) => texts.indexOf(t) !== i).forEach((t) => twice.add(t));
  };
  for (const k of keys) { await page.keyboard.press(k); for (let t = 0; t < 3; t++) { await look(); await wait(100); } }
  for (let t = 0; t < 22; t++) { await look(); await wait(100); }
  ok(bad.size === 0 && most >= 3, `${where}: up to ${most} popups at once, fading ones too, none overlapping ${[...bad].join('; ')}`);
  ok(twice.size === 0, `${where}: the same popup never shows twice at once ${[...twice].join('; ')}`);
};
/** a key badge's point lies inside the inset of the poles you can pick */
const inInset = (k, r) => !!r && r.on && k.x * r.W >= r.x - 2 && k.x * r.W <= r.x + r.w + 2 && k.y * r.H >= r.y - 2 && k.y * r.H <= r.y + r.h + 2;
/** standing, the lion fills roughly a third of the screen's height (30 to 40 per cent, with a little slack for the bob) */
const lionSize = async (where) => {
  const b = (await page.evaluate(() => window.__jong().lionBox)), h = b.y1 - b.y0;
  ok(h > 0.27 && h < 0.45, `${where}: the lion is ${(h * 100).toFixed(0)}% of the screen's height`);
};
/** the key badges over the poles: never on each other or on the lion's face */
const keysClear = async (where) => {
  const r = await page.evaluate(() => {
    const ks = [...document.querySelectorAll('.jg-key b')].map((t) => t.getBoundingClientRect()), lion = window.__jong().lionBox, W = innerWidth, H = innerHeight;
    let overlap = 0, onLion = 0;
    for (let i = 0; i < ks.length; i++) {
      const a = ks[i];
      for (let j = i + 1; j < ks.length; j++) { const b = ks[j]; if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) overlap++; }
      if (lion && a.left < lion.x1 * W && lion.x0 * W < a.right && a.top < lion.y1 * H && lion.y0 * H < a.bottom) onLion++;
    }
    return { n: ks.length, overlap, onLion };
  });
  ok(r.overlap === 0 && r.onLion === 0, `${where}: ${r.n} key badges, none on another (${r.overlap}) or on the lion (${r.onLion})`);
};
/** the words that pop up: never on top of each other, and on the side of the screen away from the lion */
const toastsClear = async (where) => {
  const r = await page.evaluate(() => {
    const ts = [...document.querySelectorAll('.jg-toast')].map((t) => t.getBoundingClientRect()).filter((b) => b.width > 2);
    const s = window.__jong(), W = innerWidth, lion = s.lionBox;
    let overlap = 0, onLion = 0;
    for (let i = 0; i < ts.length; i++) {
      for (let j = i + 1; j < ts.length; j++) { const a = ts[i], b = ts[j]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) overlap++; }
      const a = ts[i]; if (lion && a.left < lion.x1 * W && lion.x0 * W < a.right && a.top < lion.y1 * innerHeight && lion.y0 * innerHeight < a.bottom) onLion++;
    }
    return { n: ts.length, overlap, onLion };
  });
  ok(r.overlap === 0 && r.onLion === 0, `${where}: ${r.n} words up, none on another (${r.overlap}) or on the lion (${r.onLion})`);
};
const noScroll = async (where) => ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `no sideways scroll on ${where}`);
/** wait until the dancers stand and the next beat is a few ticks away (frames here can be slow, so leave room) */
const beforeBeat = (any = false) => until((a) => { const g = window.__jong().game; return g && (a || g.phase === 'stand') && g.off >= -6 && g.off <= -2; }, any);
/** jump to a pole on the beat (with Enzo's Enter as well for a leap in two players), retrying after a stumble */
const jumpTo = async (to, { enter = '' } = {}) => {
  for (let tries = 0; tries < 4; tries++) {
    await until(() => ['stand'].includes(window.__jong().game?.phase));
    const g = await game(); const c = g.choices.find((x) => x.to === to); ok(c, `pole ${g.at} has a way to ${to}`);
    if (g.choice?.to !== to) { await page.keyboard.press(DIRKEY[c.dir]); await until((t) => window.__jong().game.choice?.to === t, to); }
    await beforeBeat();
    if (enter) { await page.keyboard.down('Space'); await page.keyboard.down(enter); await page.keyboard.up('Space'); await page.keyboard.up(enter); }
    else await page.keyboard.press('Space');
    await until(() => window.__jong().game.phase !== 'stand');
    const p = (await game()).phase;
    if (p === 'air' || p === 'pluck') return p;
  }
  throw new Error(`could not jump to ${to}`);
};
const landed = async (to) => {
  await until((t) => { const g = window.__jong().game; return g.at === t && g.phase !== 'air'; }, to);
  if (to === 12) return;
  // once the camera has swung round, every pole you can jump to is on screen
  await wait(900); const s = await st(), m = s.markers;
  ok(m.length > 0 && m.every((k) => k.on && inInset(k, s.inset)), `on pole ${to} the choices show in the inset (${m.map((k) => `${k.dir} ${k.x.toFixed(2)},${k.y.toFixed(2)}`).join('; ')})`);
  await lionSize(`on pole ${to}`); await bannersClear(`on pole ${to}`); await popups(`on pole ${to}`);
  await keysClear(`on pole ${to}`);
};

try {
  await page.goto(`${base}/jong`, { waitUntil: 'load' });
  await page.waitForSelector('main[data-ready="true"]', { timeout: 120000 });
  await page.evaluate(() => { try { localStorage.removeItem('jong-v2'); } catch {} }); await page.reload({ waitUntil: 'load' });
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
  ok(JSON.parse(await page.evaluate(() => localStorage.getItem('jong-v2'))).v === 2, 'the save is under jong-v2');
  ok(await page.locator('.jg-stages button').count() === 3 && await page.locator('.jg-stages button:disabled').count() === 2, 'three stages on the start card, the later two shut');
  await page.keyboard.press('KeyD'); ok((await st()).save.stage === 0, 'D cannot pick a stage that is shut');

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

  // direction keys
  await page.keyboard.press('KeyD'); await until(() => window.__jong().game.choice?.dir === 'right'); checks++;
  await page.keyboard.press('KeyA'); await until(() => window.__jong().game.choice?.dir === 'left'); checks++;
  await page.keyboard.press('ArrowRight'); await until(() => window.__jong().game.choice?.dir === 'right'); checks++;
  await page.keyboard.press('ArrowLeft'); await until(() => window.__jong().game.choice?.dir === 'left'); checks++;
  await page.keyboard.press('KeyW'); await until(() => window.__jong().log.includes('nochoice')); checks++;
  ok((await game()).choice.dir === 'left', 'W with no pole ahead keeps the pick');
  // W twice: the second 'No pole that way' is still up from the first, so it must not stack a copy; Q and E add different popups
  await stackClear('a burst of popups', ['KeyW', 'KeyQ', 'KeyW', 'KeyE', 'KeyW']);
  ok((await game()).choice.dir === 'left', 'the burst kept the pick');
  s = await st(); ok(s.markers.length === 2 && s.markers.filter((m) => m.sel).length === 1, 'two pole markers, one picked');
  ok(await page.locator('.jg-key').count() === 2, 'two key labels over the poles');
  await wait(400); await shot('2-pole-choice'); await readable('dance HUD'); await keysClear('the first pole');

  // flourishes on the beat
  for (const [key, move] of [['KeyQ', 'blink'], ['KeyE', 'jaw'], ['KeyS', 'shake']]) {
    await beforeBeat(); await page.keyboard.press(key);
    await until((m) => window.__jong().log.some((l) => l.startsWith(`flourish:${m}`)), move);
    await popups(`after the ${move}`, '\\+3', move);
    s = await st(); ok(s.log.some((l) => l.startsWith(`flourish:${move}:3`)), `${key} plays the ${move} on the beat for cheer`);
    await until(() => window.__jong().game.lion === 'idle');
  }

  // T is locked while dancing
  await page.keyboard.press('KeyT'); ok((await st()).save.assist === true && (await game()).win === 12, 'T does nothing mid-dance');

  // a late jump
  const at0 = (await game()).at, c0 = (await game()).cheer;
  await until(() => { const g = window.__jong().game; return g.phase === 'stand' && g.off >= 15 && g.off <= 19; });
  await page.keyboard.press('Space');
  await until(() => window.__jong().log.some((l) => l.startsWith('stumble:')));
  await wait(60); s = await st(); await shot('3-stumble');
  ok(s.game.at === at0 && s.game.cheer < c0, 'a late jump stumbles on the same pole and costs cheer');
  ok(s.game.phase === 'stumble' && s.game.dora === 'stumble' && s.playing.dora === 'jong-stumble', 'Dora plays her stumble');
  ok(await page.locator('.jg-toast.bad').count() > 0, 'a stumble word pops up');
  await toastsClear('a stumble');

  // an on-beat hop
  await until(() => window.__jong().game.phase === 'stand');
  const to1 = (await game()).choice.to;
  ok(await jumpTo(to1) === 'air', 'Space on the beat hops');
  ok((await st()).log.some((l) => l.startsWith('jump:hop')), 'the hop is graded');
  await landed(to1); checks++;

  // pause on Esc and P
  await page.keyboard.press('Escape'); await until(() => window.__jong().paused);
  const tp = (await game()).t; await page.keyboard.press('Space'); await page.keyboard.press('KeyD'); await wait(600);
  ok((await game()).t === tp && (await game()).phase === 'stand', 'paused: the dance is frozen and keys do nothing');
  await readable('pause card'); await shot('4-pause');
  await page.keyboard.press('Escape'); await until(() => !window.__jong().paused); checks++;
  await page.keyboard.press('KeyP'); await until(() => window.__jong().paused); checks++;
  await page.keyboard.press('KeyP'); await until(() => !window.__jong().paused); checks++;
  // M while dancing
  await page.keyboard.press('KeyM'); ok((await st()).save.muted === true, 'M mutes mid-dance'); await page.keyboard.press('KeyM');
  // R restarts
  await page.keyboard.press('KeyR'); await until(() => { const g = window.__jong().game; return g.at === 0 && g.t < 200; });
  ok((await game()).phase === 'intro', 'R starts the dance again');

  // a whole solo dance by the obvious route: 0 2 4 7 (firecrackers) 10 (a big leap) 11 12, then the lettuce
  await until(() => window.__jong().game.phase === 'stand');
  await jumpTo(2); await popups('after a jump', 'Perfect|Good', 'jump'); await landed(2);
  await jumpTo(4); await landed(4);
  await jumpTo(7); await landed(7);
  ok((await st()).log.includes('fire'), 'landing on pole 7 lights the firecrackers');
  await until(() => window.__jong().log.includes('bang')); await shot('6-firecrackers');
  await beforeBeat(); await page.keyboard.press('KeyS');
  await until(() => window.__jong().log.includes('scare') || window.__jong().log.includes('stumble:startle'));
  ok((await st()).log.includes('scare'), 'S shakes the head and scares the firecrackers off');
  await until(() => !window.__jong().game.fire);
  await jumpTo(10); await until(() => { const g = window.__jong().game; return g.air && g.t - g.air.t0 > (g.air.t1 - g.air.t0) * 0.4; }); await shot('5-mid-leap'); await landed(10);
  ok((await st()).log.some((l) => l.startsWith('jump:leap')), 'pole 7 to 10 is a big leap');
  await jumpTo(11); await landed(11);
  await page.keyboard.press('KeyD'); await until(() => window.__jong().log.at(-1) === 'nochoice'); checks++;
  await page.keyboard.press('ArrowUp'); await until(() => window.__jong().log.at(-1) === 'select:ahead'); checks++;
  await page.keyboard.press('KeyW'); await until(() => window.__jong().log.filter((l) => l === 'select:ahead').length >= 2);
  ok((await game()).choice.dir === 'ahead', 'W and the up arrow pick the pole ahead');
  await jumpTo(12); await landed(12);
  ok((await game()).choice.kind === 'pluck', 'the last pole offers the lettuce');
  ok(await jumpTo(-1) === 'pluck', 'Space on the beat plucks the lettuce');
  await popups('after the pluck', 'Got the lettuce!', 'lettuce');
  await wait(150); await shot('7-lettuce');
  ok((await st()).playing.dora === 'jong-pluck' && (await st()).playing.lion === 'roar', 'Dora plucks and the lion roars');
  await until(() => window.__jong().game.phase === 'chew');
  await beforeBeat(true); await page.keyboard.press('KeyE');
  await until(() => window.__jong().log.some((l) => l.startsWith('flourish:jaw')));
  ok((await st()).log.includes('flourish:jaw:4'), 'E on the beat snaps the jaw on the lettuce for cheer');
  await popups('after the chew', 'Jaw snap \\+4', 'chew');
  await popups('at the bow', 'Bow!', 'bow');
  await until(() => window.__jong().screen === 'results');
  s = await st();
  ok(s.save.plays === 1 && s.save.stages[0].cleared === 1 && s.save.stages[0].best === s.game.cheer && s.save.unlocked === 2, `the dance is saved and the next stage opened (cheer ${s.game.cheer})`);
  ok(await page.locator('.jg-grades').textContent().then((t) => t.includes('Perfect')), 'the results card shows the timing grades');
  ok(await page.locator('.jg-best').isVisible() && await page.locator('.jg-opened').isVisible(), 'the results card says new best and names the stage that opened');
  const bestPx = await page.locator('.jg-best').evaluate((e) => parseFloat(getComputedStyle(e).fontSize)); ok(bestPx >= 16, `"new best" is big enough to read (${bestPx}px)`);
  await readable('results card'); await noScroll('the results card'); await wait(300); await shot('8-results');
  ok(await page.getByRole('button', { name: /Next stage/ }).isVisible(), 'the results card offers the next stage');
  await page.keyboard.press('Space'); await until(() => window.__jong().screen === 'play' && window.__jong().game.t < 200);
  ok((await st()).game.stage === 1, 'Space goes on to the next stage');
  await until(() => window.__jong().stageKey === 'voiddeck'); checks++;
  await page.keyboard.press('Escape'); await until(() => window.__jong().paused);
  await page.getByRole('button', { name: 'Start card' }).click(); await until(() => window.__jong().screen === 'start'); checks++;

  // the stage picker, then two players on the strict window on the first stage
  ok((await st()).save.stage === 1 && await page.locator('.jg-stages button:disabled').count() === 1, 'two stages open, the second picked');
  await page.keyboard.press('KeyA'); ok((await st()).save.stage === 0, 'A picks the first stage again');
  await page.keyboard.press('Digit2'); await page.keyboard.press('KeyT');
  s = await st(); ok(s.save.twoP && !s.save.assist, 'two players, strict');
  await page.keyboard.press('Enter'); await until(() => window.__jong().game?.phase === 'stand');
  ok((await game()).twoP && (await game()).win === 6 && (await game()).stage === 0, 'the dance is two players on the strict window, first stage');
  await jumpTo(2); await landed(2); await jumpTo(4); await landed(4);
  await page.keyboard.press('KeyW'); await until(() => window.__jong().game.choice?.to === 6);
  ok((await game()).choice.kind === 'leap', 'pole 6 is a big leap');
  ok(await page.locator('.jg-both').count() > 0, 'the beat bar shows both paws on the coming beats for a two-player leap');
  ok(await page.locator('.jg-sync span').textContent().then((t) => t.includes('Enter')), 'the sync panel asks for Space + Enter');
  await beforeBeat(); await page.keyboard.press('Space');
  await until(() => window.__jong().log.some((l) => l.startsWith('stumble:')) || window.__jong().game.phase === 'air');
  ok((await st()).log.includes('stumble:enzo') && (await game()).at === 4, `a leap with only Dora stumbles on Enzo, on the same pole (${(await st()).log.slice(-3)})`);
  ok(await jumpTo(6, { enter: 'Enter' }) === 'air', 'Space with Enter leaps together');
  ok((await st()).log.some((l) => l.startsWith('jump:leap')), 'the leap is graded');
  await wait(200); await shot('9-two-player-leap');
  await landed(6);
  // the crowd calls for a blink on pole 6: answer it on the beat
  ok((await st()).log.includes('call') && (await game()).call?.move === 'blink', 'the crowd calls for a blink on pole 6');
  await wait(300); await bannersClear('the crowd call');
  ok(await page.locator('.jg-call').isVisible(), 'the call shows as a banner');
  await readable('the call banner');
  await beforeBeat(); await page.keyboard.press('KeyQ'); await until(() => window.__jong().log.includes('answer') || window.__jong().game.call === null);
  ok((await st()).log.includes('answer'), 'Q on the beat answers the crowd'); await wait(150); await shot('9b-crowd-call');
  await toastsClear('the crowd cheering');
  ok((await game()).choices.some((c) => c.to === 10 && c.kind === 'leap'), 'pole 6 has a big leap to 10');
  ok(await jumpTo(10, { enter: 'ArrowDown' }) === 'air', 'Space with the down arrow (Enzo) leaps together too');
  await landed(10);
  await noScroll('the dance');

  // the later stages' openings (the third opened here by the save, as clearing the second is a long dance)
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('jong-v2')); s.unlocked = 3; s.twoP = false; s.assist = true; localStorage.setItem('jong-v2', JSON.stringify(s)); });
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('main[data-ready="true"]', { timeout: 120000 });
  for (const [k, key] of [[1, 'voiddeck'], [2, 'evening']]) {
    await page.locator('.jg-stages button').nth(k).click(); ok((await st()).save.stage === k, `stage ${k + 1} picked`);
    await page.keyboard.press('Space'); await until((kk) => window.__jong().stageKey === kk && window.__jong().game?.phase === 'stand', key);
    const g = await game(); ok(g.stage === k && g.beatLen < 40, `stage ${k + 1} dances faster (${g.beatLen} ticks a beat)`);
    await wait(1200); s = await st();
    ok(s.px.dora >= 30 && s.px.lion >= 30, `stage ${k + 1}: figures are at least 30 px`);
    ok(s.markers.length > 0 && s.markers.every((m) => m.on && inInset(m, s.inset)), `stage ${k + 1}: the first choices show in the inset`);
    await shot(`10-stage${k + 1}`); await readable(`stage ${k + 1} HUD`); await keysClear(`stage ${k + 1} opening`);
    await page.keyboard.press('Escape'); await until(() => window.__jong().paused);
    await page.getByRole('button', { name: 'Start card' }).click(); await until(() => window.__jong().screen === 'start');
  }

  ok(errors.length === 0, `no page errors: ${errors.join(' | ')}`);
  console.log(`jong e2e: ${checks} checks passed`);
} catch (e) {
  console.log('FAIL', e.message); if (errors.length) console.log('page errors:', errors.join(' | '));
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/jong-fail.png` }).catch(() => {});
  try { console.log(JSON.stringify(await st()).slice(0, 1500)); } catch {}
  await browser.close(); process.exit(1);
}
await browser.close();
