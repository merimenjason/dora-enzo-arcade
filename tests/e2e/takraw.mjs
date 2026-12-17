// Takraw in the browser, muted: every button and mode. All seven drills played by a human-like bot, Skip and Menu on
// a drill card, a story week with its dialogue, an idle loss, Try again, pause, Resume and Leave, every kit buy,
// teammate and setting, Reset, a quick match won with replays and Rematch, and the final with the finale and back to
// the league. Fails on any page error, a failed request, an image or font that did not load, or text left in the
// arcade's global grey. Needs `npm run dev` (or BASE_URL) and Playwright; SHOTS=<dir> saves screenshots.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); const { chromium } = (process.env.PLAYWRIGHT_FROM ? createRequire(process.env.PLAYWRIGHT_FROM) : require)('playwright');
const base = process.env.BASE_URL ?? 'http://localhost:3000', SHOTS = process.env.SHOTS;
const b = await chromium.launch({ args: ['--mute-audio'] });
const errs = [];
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const shot = (p, f) => (SHOTS ? p.screenshot({ path: `${SHOTS}/takraw-${f}.png` }) : null);
// a close-up of the canvas: the crowd's stand at the top, or the whole court
const zoom = async (p, f, stand = false) => { if (!SHOTS) return; const r = await p.locator('canvas').first().boundingBox(); if (r) await p.screenshot({ path: `${SHOTS}/takraw-${f}.png`, clip: stand ? { x: r.x + r.width * .1, y: r.y, width: r.width * .8, height: r.height * .42 } : r, scale: 'device' }); };
const canvasPng = async (p, f) => { if (!SHOTS) return; const { writeFileSync } = await import('node:fs'); const d = await p.evaluate(() => document.querySelector('canvas').toDataURL('image/png')); writeFileSync(`${SHOTS}/takraw-${f}.png`, Buffer.from(d.split(',')[1], 'base64')); };
async function page(save, speed = 4, init = null) {
  const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
  if (init) await p.addInitScript(init);
  p.on('pageerror', e => errs.push(e.message));
  p.on('response', r => r.status() >= 400 && !/favicon/.test(r.url()) && errs.push(r.status() + ' ' + r.url()));
  if (save) await p.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('takraw-save-1', s); sessionStorage.setItem('seeded', 1); } }, JSON.stringify(save));
  await p.goto(`${base}/takraw?speed=${speed}`); await p.waitForSelector('main[data-ready="true"]', { timeout: 60000 }); await p.waitForTimeout(400);
  return p;
}
const tk = p => p.evaluate(() => window.__tk());
const saveOf = p => p.evaluate(() => JSON.parse(localStorage.getItem('takraw-save-1') || '{}'));
async function until(p, f, ms = 120000) { const t = Date.now(); for (;;) { const s = await tk(p); if (f(s)) return s; if (Date.now() - t > ms) return null; await p.waitForTimeout(150); } }
// every visible bit of text: not in the arcade's global `p` grey unless its parent is that colour too, in Barlow, at
// least 11px, and on screen; every image loaded
async function readable(p, where) {
  const bad = await p.evaluate(async () => {
    await document.fonts.ready; const out = [], imgs = [...document.querySelectorAll('.tk-root img')];
    await Promise.all(imgs.map((im) => (im.complete ? 0 : new Promise((r) => { im.addEventListener('load', r); im.addEventListener('error', r); setTimeout(r, 8000); }))));
    if (!document.fonts.check('16px "Barlow"') || !document.fonts.check('16px "Barlow Condensed"')) out.push('Barlow fonts not loaded');
    for (const el of document.querySelectorAll('.tk-root *')) {
      if (![...el.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim())) continue;
      const r = el.getBoundingClientRect(); if (!r.width || getComputedStyle(el).visibility === 'hidden') continue;
      const s = getComputedStyle(el), name = `"${el.textContent.trim().slice(0, 30)}"`;
      if (el.tagName === 'P' && s.color === 'rgb(210, 213, 212)' && getComputedStyle(el.parentElement).color !== s.color) out.push(`${name} took the global grey`);
      if (!/Barlow/.test(s.fontFamily)) out.push(`${name} is not in Barlow`);
      if (parseFloat(s.fontSize) < 11) out.push(`${name} is ${s.fontSize}`);
      if (r.right < 0 || r.left > innerWidth || r.bottom < 0 || r.top > innerHeight) continue;
      if (r.left < -1 || r.right > innerWidth + 1) out.push(`${name} off screen`);
    }
    for (const im of imgs) if (!im.naturalWidth) out.push('image did not load: ' + im.src);
    return [...new Set(out)];
  });
  ok(!bad.length, `${where}: text readable, fonts and images loaded ${bad.join('; ')}`);
}

/* 0. the menu: back link, readable */
{
  const p = await page(null);
  ok((await tk(p)).overlay === 'menu', 'opens on the menu');
  ok((await p.locator('a.tk-home').getAttribute('href')) === '/', 'the header links back to the arcade');
  await readable(p, 'menu'); await shot(p, 'menu');
  await p.click('#mStory'); await readable(p, 'league'); await p.click('#bk');
  await p.click('#tKit'); await readable(p, 'kit panel'); await p.click('#tSet'); await readable(p, 'settings panel'); await p.click('#tTeam'); await readable(p, 'team panel');
  // the side panel ends with the court's help line and scrolls inside, so the last teammate is never cut off by the page
  { const [pb, hb] = await p.evaluate(() => [document.querySelector('.tk-panel').getBoundingClientRect().bottom, document.querySelector('#help').getBoundingClientRect().bottom]);
    ok(pb <= hb + 2, `the side panel ends with the help line (${pb | 0} ≤ ${hb | 0})`);
    await p.locator('#lock-tukae').scrollIntoViewIfNeeded(); const r = await p.locator('#lock-tukae').boundingBox(); ok(!!r && r.y + r.height <= pb + 1, 'and scrolls to the last teammate, Tukae'); }
  ok(/Setting: tap ↑ as the ball reaches your setter for a high set, ↓ for a quick set/.test(await p.locator('#helpSet').innerText()), 'the help line says the set rule the engine plays');
  ok(/hold ← or → as you press Space for a corner, ↓ for a soft drop/.test(await p.locator('#helpAim').innerText()) && !/X for X/.test(await p.locator('#help').innerText()), 'and the spike aim, with no unexplained X');
  await p.close();
}

const BOT = (P) => {
  const st = { key: null }; let held = {};
  const down = c => { if (!held[c]) { held[c] = 1; dispatchEvent(new KeyboardEvent('keydown', { code: c })); } };
  const up = c => { if (held[c]) { held[c] = 0; dispatchEvent(new KeyboardEvent('keyup', { code: c })); } };
  const g = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2;
  window.__replays = 0; let wasRp = false;
  window.__tkBot = () => {
    const s = window.__tk(); if (s.replay && !wasRp) window.__replays++; wasRp = s.replay;
    if (!s.run || s.overlay || s.replay) return;
    let key = null, tx = null, tz = null, T = null;
    if (s.toss) { key = 'toss'; T = s.clock; }
    else if (s.need && s.clock >= s.need.showAt && !s.need.swung) { key = 'n' + s.need.Tc; tx = s.need.x; tz = s.need.z; T = s.need.Tc; }
    else if (s.threat && !s.threat.done && !s.threat.jumped) { key = 't' + s.threat.Ts + s.threat.switched; tx = s.threat.x; T = s.threat.Ts; }
    // touches play themselves: Space only tosses, calls the spike and blocks
    if (key !== st.key) { st.key = key; st.seen = s.clock; st.at = T == null ? null : key === 'toss' ? s.clock + P.react + Math.random() * .5 : key[0] === 't' ? T + g() * P.sd : s.need.kind === 'spike' ? Math.min(T - (P.sun ? .6 : .12), s.clock + P.react + Math.random() * .3) : null; st.off = [g() * P.pos, g() * P.pos]; st.wait = !!(s.threat && s.threat.fake && !s.threat.switched); }
    let ax = 0, az = 0;
    // the server stands still to serve (the game ignores his run), so the arrows only aim then
    if (key && s.me && s.clock - st.seen > P.react && !st.wait && !s.toss && s.need?.kind !== 'serve') { const dx = tx + st.off[0] - s.me.x; if (Math.abs(dx) > .12) ax = Math.sign(dx);
      if (tz != null) { const dz = tz + st.off[1] - s.me.z; if (Math.abs(dz) > .12) az = Math.sign(dz); } }
    const aimL = s.drill && s.drill.target != null && s.drill.target < 3, aimR = s.drill && s.drill.target != null && s.drill.target > 3;
    const aiming = s.toss || (s.need && (s.need.kind === 'serve' || (s.need.kind === 'spike' && st.at != null && s.clock >= st.at - .05)));   // the drill corners: hold the arrow as Space goes
    // the set drill: tap the set the coach asks for as the ball reaches Enzo, then hold ↓ for the soft drop as Space goes
    const want = s.need && s.need.want && s.need.Tc - s.clock < .6 ? s.need.want : null, tap = want && s.need.Tc - s.clock < .25;
    const drop = s.drill && s.drill.id === 'set' && aiming;
    if (want || drop) { ax = 0; az = 0; }
    (ax > 0 || (aimR && aiming)) ? down('ArrowRight') : up('ArrowRight');
    (ax < 0 || (aimL && aiming)) ? down('ArrowLeft') : up('ArrowLeft');
    (az > 0 || (tap && want === 'high')) ? down('ArrowUp') : up('ArrowUp'); (az < 0 || drop || (tap && want === 'quick')) ? down('ArrowDown') : up('ArrowDown');
    if (key && st.at != null && s.clock >= st.at && !st.wait) { st.at = null; const c = P.sun && s.need && s.need.kind === 'spike' && s.need.who === 'dora' && Math.random() < P.sun ? 'KeyX' : 'Space'; dispatchEvent(new KeyboardEvent('keydown', { code: c })); dispatchEvent(new KeyboardEvent('keyup', { code: c })); }
  };
};
const casual = { react: .35, sd: .07, pos: .25 }, good = { react: .2, sd: .035, pos: .1 };

/* 1. training: all seven drills with the bot */
{
  const p = await page(null);
  ok(await p.locator('#mDrill').isVisible(), 'menu shows Training');
  ok(await p.evaluate(() => document.activeElement?.id) === 'mDrill' && await p.locator('#mDrill.tk-go').count() === 1 && !(await p.locator('#mStory.tk-go').count()), 'a new save starts on Training, the gold button');
  await p.click('#mDrill'); await p.waitForTimeout(300);
  await shot(p, 'drill-intro'); await readable(p, 'drill-intro');
  ok(!(await p.locator('#tick').isVisible()) && !(await p.locator('#call').isVisible()), 'no ticker or call behind the drill card');
  // the first drill: the marker is on Enzo at once, and Space works without clicking the court
  await p.click('#dS'); await p.waitForTimeout(250);
  { const s = await tk(p); ok(s.ctrl === 'enzo' && s.drawn.marker.k === 'enzo', 'drill 1: the YOU tag is on Enzo from the start');
    ok(await p.evaluate(() => document.activeElement?.id) === 'stage', 'the court has the focus, so the keys work without a click'); }
  // Esc pauses a drill; the arrows move between Resume and Leave; Resume goes back
  await p.keyboard.press('Escape'); ok((await tk(p)).overlay === 'pause' && (await tk(p)).paused, 'Esc pauses a drill');
  await p.keyboard.press('ArrowRight'); ok(await p.evaluate(() => document.activeElement?.id) === 'pQ', 'the arrow keys move the focus on the pause card');
  await p.keyboard.press('ArrowLeft'); ok(await p.evaluate(() => document.activeElement?.id) === 'pR', 'and back');
  await p.waitForTimeout(650); await p.keyboard.press('Enter'); ok(!(await tk(p)).paused && (await tk(p)).overlay === '', 'Enter on Resume resumes the drill');
  // standing still does not pass drill 1
  ok(!!(await p.waitForFunction(() => /ring/.test(document.querySelector('#call')?.textContent || ''), null, { timeout: 15000 }).catch(() => null)) && (await tk(p)).drill.got === 0, 'drill 1: standing still lets the ball drop');
  await p.evaluate(BOT, casual);
  const seen = ['recv'];
  for (let i = 0; i < 7; i++) {
    if (i > 0) {
      const s0 = await until(p, s => s.overlay === 'drill', 20000); if (!s0) { ok(false, 'drill intro ' + i); break; }
      // a Space mashed as the card comes up does not start the drill
      await p.keyboard.press('Space'); await p.waitForTimeout(80);
      ok((await tk(p)).overlay === 'drill', `drill ${i + 1}'s card is not skipped by a Space mashed from the last drill`);
      ok(!(await p.locator('#call').isVisible()) && !(await p.locator('#tick').isVisible()), `no old banner behind drill ${i + 1}'s card`);
      seen.push(s0.drill.id); await p.click('#dS');
    }
    if (i === 2) { const m = await until(p, (s) => s.need?.kind === 'spike' && s.drawn.marker.k === 'dora' && s.drawn.at, 15000);
      ok(!!m, 'drill 3: the YOU tag is on Dora as the coach says'); await zoom(p, 'drill-spike-marker');
      const x = await until(p, (s) => s.need?.kind === 'spike' && s.need.Tc - s.clock < .35 && s.drawn.at, 15000);
      if (x) { const { at, marker: mk } = x.drawn; ok(!(at.x + at.r > mk.x && at.x - at.r < mk.x + mk.w && at.y + at.r > mk.y && at.y - at.r < mk.y + mk.h), 'the YOU tag never covers the ball at the spike'); } }
    if (i === 3) { await p.waitForTimeout(1800); await zoom(p, 'drill-aim'); }
    if (i === 4) { const w = await p.waitForFunction(() => /^Enzo sets: tap/.test(document.querySelector('#call')?.textContent || ''), null, { polling: 'raf', timeout: 20000 }).then(() => true, () => false); await zoom(p, 'drill-set'); ok(w, 'the set drill: the call names the setter as he sets'); }
    if (i === 5) { const g = await until(p, (s) => s.threat && !s.threat.jumped && s.clock >= s.threat.Ts - .45, 20000); await zoom(p, 'drill-block'); ok(!!g, 'the block drill lane turns gold'); }
    const s1 = await until(p, s => s.overlay === 'drill' || s.overlay === 'drilldone', 150000);
    ok(!!s1, `drill ${seen[i]} completed`);
  }
  ok(seen.join() === 'recv,move,spike,aim,set,block,serve', 'drill order ' + seen.join());
  ok(/Sepak meter/.test(await p.locator('#dMeter').innerText()), 'the end of training explains the Sepak meter');
  const sv = await saveOf(p); ok(sv.drills === true && sv.coins === 15, `drills saved, 15 coins (${sv.coins})`);
  await shot(p, 'drill-done'); await readable(p, 'drill-done');
  await p.click('#dL'); ok((await tk(p)).overlay === 'league', 'drills → league');
  await p.click('#bk'); ok((await tk(p)).overlay === 'menu', 'league back → menu');
  // skip + menu buttons on a drill intro
  await p.click('#mDrill'); await until(p, s => s.overlay === 'drill', 10000); await p.click('#dK');
  ok((await tk(p)).drill.id === 'move', 'Skip drill moves on'); await p.click('#dM'); ok((await tk(p)).overlay === 'menu', 'drill Menu button');
  await p.close();
}

/* 2. story week 1: dialogue, idle loss, lose lines, Try again, pause/leave */
{
  const p = await page(null, 8);
  await p.click('#mStory'); ok((await tk(p)).overlay === 'league', 'Night league opens');
  ok(await p.locator('[data-c="1"]').isDisabled(), 'week 2 locked');
  ok(await p.locator('#s2lock').isVisible() && !(await p.locator('#s2h').count()), 'season two waits for the Geckos');
  await p.click('[data-c="0"]'); await readable(p, 'talk'); await shot(p, 'talk');
  await p.click('#tN'); await p.click('#tN'); ok(await p.locator('.tk-twist').first().isVisible(), 'twist shown on last line');
  ok(/^Coach's challenge.*soft drops.*15 bonus coins and a star/.test(await p.locator('#chal').innerText()), 'and the coach\'s challenge'); await shot(p, 'talk-challenge');
  await p.click('#tN');
  await until(p, s => s.run, 15000);
  ok(/^Your serve: press Space to toss/.test(await p.locator('#call').innerText()), 'the serve call says what to press, and stays up');
  await p.waitForTimeout(800); await shot(p, 'story-match');
  { const [t, st] = await p.evaluate(() => [document.querySelector('#tick').getBoundingClientRect(), document.querySelector('#stage').getBoundingClientRect()]); ok(!t.height || t.bottom < st.top + st.height * .35, 'Uncle Lim sits at the top, over the stand, not the back court'); }
  ok(/Coach\s*Soft drops 0\/3/i.test(await p.locator('#bugChal').innerText()), 'the scorebug tracks the challenge');
  await p.keyboard.press('Escape'); ok((await tk(p)).paused && (await tk(p)).overlay === 'pause', 'Esc pauses');
  const c0 = (await tk(p)).clock; await p.waitForTimeout(600); ok((await tk(p)).clock === c0, 'clock stops while paused');
  await p.click('#pR'); ok(!(await tk(p)).paused, 'Resume');
  const r = await until(p, s => s.overlay === 'result', 200000);
  ok(r && r.them === 21 && r.us < 21, `idle loses (${r && r.us}-${r && r.them})`);
  await shot(p, 'result'); await readable(p, 'result');
  ok(!(await p.locator('#tick').isVisible()) && !(await p.locator('#call').isVisible()), 'no commentary over the result');
  ok(/Kills.*Gunting.*Sunbacks/.test(await p.locator('#rLegend').innerText()), 'the result explains Kills, Gunting and Sunbacks');
  { const rows = await p.$$eval('#rStats dt', (d) => d.map((x) => x.textContent)); ok(rows.includes('Perfect touches') && rows.includes('Longest rally') && rows.includes('Kills'), 'the result shows the match stats and club bests'); }
  ok(/Win the week first \(0 of 3/.test(await p.locator('#rChal').innerText()), 'the result reports the challenge');
  await p.click('#rC'); ok((await tk(p)).overlay === 'talk', 'lose dialogue'); ok(!(await p.locator('#bug').isVisible()), 'no old scorebug behind the story card'); await p.click('#tN');
  ok((await tk(p)).overlay === 'league', 'back to league after loss');
  await p.click('[data-c="0"]'); await p.click('#tS'); await until(p, s => s.run, 15000);
  await p.keyboard.press('Escape'); await p.click('#pQ'); ok((await tk(p)).overlay === 'menu' && !(await tk(p)).run, 'Leave match → menu');
  const sv = await saveOf(p); ok(sv.coins >= 5, 'loss bonus coins saved ' + sv.coins);
  await p.close();
}

/* 3b. end-game kit: a champion's save opens pro levels, the three new items and teammate training */
{
  const beaten = Object.fromEntries(['monitor', 'otter', 'macaque', 'hornbill', 'mousedeer', 'pangolin', 'gecko'].map((c) => [c, true]));
  const p = await page({ coins: 3000, knees: 3, tape: 3, ball: 3, sleeves: 3, drink: 3, beaten });
  await p.click('#tKit'); await readable(p, 'pro kit'); await shot(p, 'pro-kit');
  for (const u of ['knees', 'tape', 'ball', 'sleeves', 'drink']) for (let i = 0; i < 2; i++) await p.click(`[data-u="${u}"]`);
  for (const u of ['balm', 'milo', 'band']) { ok(await p.locator(`[data-u="${u}"] img`).evaluate((i) => i.complete && i.naturalWidth > 100), `the ${u} picture loads`); for (let i = 0; i < 3; i++) await p.click(`[data-u="${u}"]`); }
  let s = await saveOf(p);
  ok(['knees', 'tape', 'ball', 'sleeves', 'drink'].every((u) => s[u] === 5) && s.balm === 3 && s.milo === 3 && s.band === 3 && s.coins === 3000 - 860 - 560, 'pro levels and the new kit bought, coins ' + s.coins);
  ok(await p.locator('[data-u="knees"]').isDisabled() && /Gold levels 6 and 7 open when you win the King’s Cup/.test(await p.locator('[data-u="knees"]').innerText()), 'level 5 is the cap until the King’s Cup, with a note, disabled');
  ok(await p.locator('[data-u="tape"]').isDisabled() && /Max level/.test(await p.locator('[data-u="tape"]').innerText()), 'the ankle tape stops at 5');
  await p.click('#tTeam'); await readable(p, 'training'); await shot(p, 'training');
  for (const m of ['tupai', 'kopi', 'mochi', 'lulu', 'boon']) for (let i = 0; i < 3; i++) await p.click(`[data-t="${m}"]`);
  s = await saveOf(p); ok(Object.values(s.train).every((v) => v === 3) && Object.keys(s.train).length === 5 && s.coins === 3000 - 860 - 560 - 900, 'every teammate trained to 3, coins ' + s.coins);
  ok(/levels 4 and 5 open when you win the cup/.test(await p.locator('[data-t="lulu"]').innerText()) && await p.locator('[data-t="lulu"]').isDisabled(), 'level 3 is the cap before the cup, with a note, disabled');
  await p.click('#tKit');
  for (const u of ['leds', 'stand', 'stall']) ok(/Opens when you win the cup/.test(await p.locator(`[data-u="${u}"]`).innerText()) && !(await p.locator(`button[data-u="${u}"]`).count()), `${u} shown locked until the cup`);
  ok(/Toa Payoh CC home court/.test(await p.locator('#homeHead').innerText()), 'the home court group has its heading'); await readable(p, 'home court locked');
  await p.close();
}
/* 3c. the home court and training levels 4 and 5, once the cup is won: every buy and Train level clicked, the lights,
   the stall and the three new neighbours on the home court and none of it away, and the stall's coins on the result */
{
  const beaten = Object.fromEntries(['monitor', 'otter', 'macaque', 'hornbill', 'mousedeer', 'pangolin', 'gecko', 'monitor2', 'otter2', 'macaque2', 'hornbill2', 'mousedeer2', 'pangolin2', 'gecko2', 'boar', 'colugo', 'heron'].map((c) => [c, true]));
  const train = Object.fromEntries(['tupai', 'kopi', 'mochi', 'lulu', 'boon', 'tukae'].map((m) => [m, 3]));
  const p = await page({ coins: 5000, drills: true, replays: false, beaten, train }, 8);
  await p.click('#tKit'); await p.locator('#homeHead').scrollIntoViewIfNeeded(); await readable(p, 'home court shop'); await shot(p, 'home-court-shop');
  for (const u of ['leds', 'stand', 'stall']) { ok(await p.locator(`[data-u="${u}"] img`).evaluate((i) => i.complete && i.naturalWidth > 100), `the ${u} picture loads`); for (let i = 0; i < 3; i++) await p.click(`[data-u="${u}"]`); }
  let s = await saveOf(p);
  ok(s.leds === 3 && s.stand === 3 && s.stall === 3 && s.coins === 5000 - 310 - 280 - 400, 'the three home court upgrades bought to level 3, coins ' + s.coins);
  for (const u of ['leds', 'stand', 'stall']) ok(await p.locator(`[data-u="${u}"]`).isDisabled() && /Max level/.test(await p.locator(`[data-u="${u}"]`).innerText()), `${u}: level 3 is max`);
  await readable(p, 'home court bought');
  await p.click('#tTeam'); await readable(p, 'training to 5'); await shot(p, 'training-cup');
  for (const m of ['tupai', 'kopi', 'mochi', 'lulu', 'boon', 'tukae']) { ok(/level 4 · 120 coins/.test(await p.locator(`[data-t="${m}"]`).innerText()), `${m}: Train level 4 offered`); await p.click(`[data-t="${m}"]`); ok(/level 5 · 150 coins/.test(await p.locator(`[data-t="${m}"]`).innerText()), `${m}: then level 5`); await p.click(`[data-t="${m}"]`); }
  s = await saveOf(p); ok(Object.values(s.train).every((v) => v === 5) && Object.keys(s.train).length === 6 && s.coins === 5000 - 990 - 6 * 270, 'every teammate trained to 5, coins ' + s.coins);
  ok(/trained to level 5 · gold levels 6 and 7 open when you win the King’s Cup/.test(await p.locator('[data-t="tukae"]').innerText()) && await p.locator('[data-t="tukae"]').isDisabled(), 'trained to 5, the gold levels wait for the King’s Cup, disabled');
  await readable(p, 'trained to 5');
  // on court at home: the LED lights, the kopi stall and the three new neighbours; a quick match won pays the stall
  await p.click('#tTeam'); await p.click('[data-m="tupai"]');
  await p.click('#mQuick'); await p.click('#qv-home'); await p.click('[data-c="0"]'); await until(p, (x) => x.run, 20000); await p.waitForTimeout(1500);
  let d = (await tk(p)).drawn;
  ok(d.props.includes('leds') && d.props.includes('stall'), 'the lights and the stall are on the home court: ' + d.props.join());
  ok(['makcik', 'ahgong', 'student'].every((k) => d.crowd.includes(k)) && d.crowd.length === 9, 'nine neighbours in the stand: ' + d.crowd.join());
  await shot(p, 'home-court-upgrades'); await zoom(p, 'home-court-stand', true); await zoom(p, 'home-court-whole'); await canvasPng(p, 'home-court-canvas');
  await p.evaluate(BOT, good);
  const r = await until(p, (x) => x.overlay === 'result', 300000);
  ok(!!r && r.us > r.them, `the good bot wins at home ${r && r.us}-${r && r.them}`);
  if (r) { const t = await p.locator('#rCoins').innerText(); ok(/of them from the kopi stall/.test(t), 'the result names the kopi stall: ' + t); await readable(p, 'result with the stall'); }
  // away: none of it
  await p.click('#rM'); await p.click('#mQuick'); await p.click('#qv-voiddeck'); await p.click('[data-c="0"]'); await until(p, (x) => x.run, 20000); await p.waitForTimeout(1500);
  d = (await tk(p)).drawn; ok(!d.props.includes('leds') && !d.props.includes('stall') && d.crowd.length === 6, 'away on the void deck: no lights, no stall, the usual six: ' + d.props.join() + ' / ' + d.crowd.join());
  await zoom(p, 'away-no-upgrades');
  await p.close();
}
/* 3d. the King's Cup gear (13-12-2026): with the World Cup won the match-day bag and the clubhouse show locked; with the
   King's Cup won every gold level, bag and clubhouse buy and Train 6 and 7 is clicked, Lulu's button says she is done,
   the team bus is parked on the home court (not away), and a match away names the bus's coins on the result */
{
  const ALL = ['monitor', 'otter', 'macaque', 'hornbill', 'mousedeer', 'pangolin', 'gecko', 'monitor2', 'otter2', 'macaque2', 'hornbill2', 'mousedeer2', 'pangolin2', 'gecko2', 'boar', 'colugo', 'heron', 'tarsier', 'tiger', 'orangutan', 'siamese', 'junglefowl', 'hawksbill', 'leopardcat', 'peacock', 'tanuki', 'redpanda', 'waterdeer', 'sunbear', 'hedgehog', 'snowleopard', 'persian', 'elephant'];
  const MATES9 = ['tupai', 'kopi', 'mochi', 'lulu', 'boon', 'tukae', 'wichien', 'batu', 'haneul'], GEAR = ['patches', 'watch', 'towel', 'gym', 'physio', 'bus'], GOLD = { knees: [140, 180], ball: [170, 220], sleeves: [150, 190], drink: [130, 170] };
  const kit5 = { knees: 5, tape: 5, ball: 5, sleeves: 5, drink: 5, balm: 3, milo: 3, band: 3 }, train5 = Object.fromEntries(MATES9.map((m) => [m, 5]));
  { const l = await page({ coins: 9000, drills: true, replays: false, kingsTold: true, timeout: true, beaten: Object.fromEntries(ALL.slice(0, -4).map((c) => [c, true])), ...kit5, train: train5 }, 8);
    await l.click('#tKit'); await l.locator('#bagHead').scrollIntoViewIfNeeded();
    for (const u of GEAR) ok(/Opens when you win the King’s Cup/.test(await l.locator(`[data-u="${u}"]`).innerText()) && !(await l.locator(`button[data-u="${u}"]`).count()), `${u} shown locked before the King’s Cup`);
    ok(/Match-day bag/.test(await l.locator('#bagHead').innerText()) && /Clubhouse/.test(await l.locator('#clubHead').innerText()), 'the bag and the clubhouse have their headings');
    await readable(l, 'bag and clubhouse locked'); await shot(l, 'gear-locked');
    await l.click('#tTeam'); ok(/gold levels 6 and 7 open when you win the King’s Cup/.test(await l.locator('[data-t="haneul"]').innerText()) && await l.locator('[data-t="haneul"]').isDisabled(), 'training waits at 5 too'); await l.close(); }
  const p = await page({ coins: 20000, drills: true, replays: false, kingsTold: true, timeout: true, beaten: Object.fromEntries(ALL.map((c) => [c, true])), ...kit5, train: train5 }, 8);
  await p.click('#tKit');
  for (const [u, [c6, c7]] of Object.entries(GOLD)) { ok(new RegExp(`Gold level 6 · ${c6} coins`).test(await p.locator(`[data-u="${u}"]`).innerText()), `${u}: gold level 6 offered at ${c6}`);
    ok(await p.locator(`[data-u="${u}"] .tk-lv i.tk-top`).count() === 2, `${u}: two gold pips on the level bar`);
    await p.click(`[data-u="${u}"]`); ok(new RegExp(`Gold level 7 · ${c7} coins`).test(await p.locator(`[data-u="${u}"]`).innerText()), `${u}: then 7 at ${c7}`); await p.click(`[data-u="${u}"]`);
    ok(await p.locator(`[data-u="${u}"]`).isDisabled() && /Platinum levels 8 and 9 open when you win the Asian Games/.test(await p.locator(`[data-u="${u}"]`).innerText()), `${u}: 7 is the last before the Asian Games`); }
  await p.locator('[data-u="knees"]').scrollIntoViewIfNeeded(); await readable(p, 'gold levels'); await shot(p, 'gold-levels');
  await p.locator('#bagHead').scrollIntoViewIfNeeded(); await readable(p, 'bag and clubhouse open'); await shot(p, 'gear-shop');
  for (const u of GEAR) { ok(await p.locator(`[data-u="${u}"] img`).evaluate((i) => i.complete && i.naturalWidth > 100), `the ${u} picture loads`); for (let i = 0; i < 3; i++) await p.click(`[data-u="${u}"]`);
    ok(await p.locator(`[data-u="${u}"]`).isDisabled() && /Max level/.test(await p.locator(`[data-u="${u}"]`).innerText()), `${u}: bought to 3, max`); }
  let s = await saveOf(p);
  const spentKit = 320 + 390 + 340 + 300 + 310 + 370 + 270 + 490 + 460 + 550;
  ok(GEAR.every((u) => s[u] === 3) && Object.keys(GOLD).every((u) => s[u] === 7) && s.coins === 20000 - spentKit, 'the gold levels, the bag and the clubhouse bought, coins ' + s.coins);
  await p.locator('#clubHead').scrollIntoViewIfNeeded(); await readable(p, 'clubhouse bought'); await shot(p, 'gear-bought');
  await p.click('#tTeam');
  ok(/fully trained at level 5: her sets already land almost exactly on Dora’s spot/.test(await p.locator('[data-t="lulu"]').innerText()) && await p.locator('[data-t="lulu"]').isDisabled(), 'Lulu’s button says plainly she is done at 5');
  for (const m of MATES9.filter((x) => x !== 'lulu')) { ok(/level 6 · 180 coins/.test(await p.locator(`[data-t="${m}"]`).innerText()), `${m}: Train level 6 offered`); await p.click(`[data-t="${m}"]`); ok(/level 7 · 210 coins/.test(await p.locator(`[data-t="${m}"]`).innerText()), `${m}: then level 7`); await p.click(`[data-t="${m}"]`);
    ok(/Asian Games/.test(await p.locator(`[data-t="${m}"]`).innerText()) && await p.locator(`[data-t="${m}"]`).isDisabled(), `${m}: 7 is the last before the Asian Games`); }
  s = await saveOf(p); ok(MATES9.every((m) => s.train[m] === (m === 'lulu' ? 5 : 7)) && s.coins === 20000 - spentKit - 8 * 390, 'every teammate trained to 7, Lulu at 5, coins ' + s.coins);
  ok(await p.locator('[data-m="kopi"] .tk-lv i.tk-top.tk-f').count() === 2 && await p.locator('[data-m="lulu"] .tk-lv i').count() === 5, 'gold pips for 6 and 7; Lulu’s bar stops at 5');
  await readable(p, 'trained to 7'); await shot(p, 'training-gold');
  // the team bus on the home court, not away; a match away pays the bus
  await p.click('[data-m="tupai"]');
  await p.click('#mQuick'); await p.click('#qv-home'); await p.click('[data-c="0"]'); await until(p, (x) => x.run, 20000); await p.waitForTimeout(1500);
  let d = (await tk(p)).drawn; ok(d.props.includes('bus'), 'the team bus is parked on the home court: ' + d.props.join());
  await shot(p, 'home-bus'); await zoom(p, 'home-bus-whole'); await canvasPng(p, 'home-bus-canvas');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300); if ((await tk(p)).overlay !== 'pause') await p.keyboard.press('Escape'); await p.click('#pQ');
  await p.click('#mQuick'); await p.click('#qv-voiddeck'); await p.click('[data-c="0"]'); await until(p, (x) => x.run, 20000); await p.waitForTimeout(1500);
  d = (await tk(p)).drawn; ok(!d.props.includes('bus'), 'no bus away: ' + d.props.join());
  await p.evaluate(BOT, good);
  const r = await until(p, (x) => x.overlay === 'result', 300000);
  ok(!!r && r.us > r.them, `the good bot wins on the void deck ${r && r.us}-${r && r.them}`);
  if (r) { const t = await p.locator('#rCoins').innerText(); ok(/from the team bus/.test(t), 'the result names the team bus: ' + t); await readable(p, 'result with the bus'); await shot(p, 'result-bus'); }
  await p.close();
}
/* 3. kit, teammates, settings */
{
  const p = await page({ coins: 1000 });
  await p.click('#tKit'); await readable(p, 'kit'); await shot(p, 'kit');
  ok(await p.locator('[data-s="2"]').isDisabled(), 'Mizuno locked before Asics');
  ok(/Opens once you own Mizuno/.test(await p.locator('[data-s="3"]').innerText()) && (await p.locator('[data-s="3"]').evaluate((e) => e.tagName)) === 'DIV', 'Nanyang shown locked until Mizuno');
  for (const i of [4, 5]) ok(/Opens when you win the night league/.test(await p.locator(`[data-s="${i}"]`).innerText()), `side pair ${i} waits for the night league`);
  await p.click('[data-s="1"]'); let s = await saveOf(p); ok(s.shoes === 1 && s.shoesOn === 1 && s.coins === 970, 'buy Asics');
  await p.click('[data-s="2"]'); s = await saveOf(p); ok(s.shoes === 2 && s.shoesOn === 2 && s.coins === 900, 'buy Mizuno');
  ok(/Buy · 80 coins/.test(await p.locator('[data-s="3"]').innerText()) && !(await p.locator('[data-s="3"]').isDisabled()), 'Mizuno owned: Nanyang can be bought');
  await p.click('[data-s="0"]'); s = await saveOf(p); ok(s.shoesOn === 0 && s.coins === 900, 'wear Bata again free');
  for (const u of ['knees', 'tape', 'ball', 'sleeves', 'drink']) { for (let i = 0; i < 3; i++) await p.click(`[data-u="${u}"]`); }
  s = await saveOf(p); ok(s.knees === 3 && s.tape === 3 && s.ball === 3 && s.sleeves === 3 && s.drink === 3 && s.coins === 900 - 95 - 80 - 130 - 110 - 97, 'all upgrades maxed, sleeves and 100PLUS included, coins ' + s.coins);
  for (const u of ['sleeves', 'drink']) ok(await p.locator(`[data-u="${u}"] img`).evaluate((i) => i.complete && i.naturalWidth > 100), `the ${u} picture loads`);
  ok(await p.locator('[data-u="ball"]').isDisabled(), 'level 3 is the cap before the night league is won');
  for (const u of ['balm', 'milo', 'band']) ok(/Opens when you win the night league/.test(await p.locator(`[data-u="${u}"]`).innerText()), `${u} shown locked`);
  await p.click('#tTeam'); ok(await p.locator('#trLock').isVisible() && !(await p.locator('[data-t]').count()), 'training locked, with a note'); await p.click('#tKit');
  await p.click('#tTeam');
  for (const m of ['kopi', 'mochi', 'lulu', 'boon', 'tupai']) { await p.click(`[data-m="${m}"]`); ok((await saveOf(p)).mate === m, 'teammate ' + m); }
  // each card says what picking does and when to: the one on court says so, the rest how to put them there
  ok(/One teammate plays at the back with Dora and Enzo/.test(await p.locator('#mateHow').innerText()), 'the team tab says one teammate plays, and only their perk works');
  ok(/On court with Dora and Enzo/.test(await p.locator('[data-m="tupai"] .tk-pick').innerText()) && /Pick to put Kopi on court/.test(await p.locator('[data-m="kopi"] .tk-pick').innerText()), 'the picked card says it is on court, the others how to pick them');
  ok(await p.locator('button[data-m] .tk-best').count() === await p.locator('button[data-m]').count() && /^Pick when /.test(await p.locator('[data-m="kopi"] .tk-best').innerText()), 'and every card says when to pick them');
  await readable(p, 'team cards'); await shot(p, 'team-cards');
  await p.click('[data-m="boon"]');
  await p.click('#tSet');
  for (const [id, k] of [['#sA', 'assist'], ['#sS', 'sound'], ['#sR', 'replays']]) { await p.click(id); ok((await saveOf(p))[k] === false, k + ' off'); await p.click(id); ok((await saveOf(p))[k] === true, k + ' on'); }
  await p.click('#sX'); ok((await saveOf(p)).coins > 0, 'reset needs a second tap');
  await p.click('#sX'); s = await saveOf(p); ok(s.coins === 0 && s.knees === 0 && s.mate === 'tupai', 'reset erases');
  // capybara in a match renders
  await p.click('#tTeam'); await p.click('[data-m="boon"]');
  await p.click('#mQuick'); await p.click('[data-c="6"]'); await until(p, s => s.run, 15000); await p.waitForTimeout(1500);
  await shot(p, 'capy-gecko');
  await p.close();
}

/* 4. quick match won by the good bot: replays, Rematch, Menu; Space must not click panel buttons */
{
  const p = await page(null, 4);
  await p.click('#mQuick'); await p.click('[data-c="1"]'); await until(p, s => s.run, 15000);
  await p.click('#tKit'); await p.keyboard.press('Space'); await p.waitForTimeout(100);
  ok((await tk(p)).run && (await tk(p)).overlay === '', 'Space after panel click stays in game');
  await p.evaluate(BOT, good);
  let shotRp = false; const jobs = new Set(), hits = [];
  // read the tag's job every few frames in the page: a receive lasts a blink at this speed, shorter than the poll below
  await p.evaluate(() => { window.__jobs = new Set(); setInterval(() => { const s = window.__tk(), m = s.drawn.marker; if (s.run && !s.replay && !s.overlay && s.ctrl && m.k === s.ctrl && m.job) window.__jobs.add(m.job); }, 15); });
  const t0 = Date.now();
  for (;;) { const s = await tk(p);
    // the YOU tag: the controlled player's name and job, never on top of another of our players
    if (s.run && !s.replay && !s.overlay && s.ctrl && s.drawn.marker.k === s.ctrl) { if (s.drawn.marker.job) jobs.add(s.drawn.marker.job); if (s.drawn.marker.hit) { hits.push(s.ctrl); if (hits.length === 1) await canvasPng(p, 'tag-hit'); } }
    if (s.replay && !shotRp) { shotRp = true; await shot(p, 'replay');
      // the tag ignores the pointer, so elementFromPoint would skip it: let it take the pointer for the hit test
      const tag = await p.evaluate(() => { const r = document.querySelector('#replay'), b = r.getBoundingClientRect(); r.style.pointerEvents = 'auto'; const top = r.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)); r.style.pointerEvents = ''; return { t: r.textContent, top }; });
      ok(tag.top && /^Replay · .+ · Space to skip$/.test(tag.t), 'the replay tag names the play and sits above the letterbox: ' + tag.t); }
    if (s.overlay === 'result' || Date.now() - t0 > 300000) break; await p.waitForTimeout(120); }
  const r = await tk(p); ok(r.us === 21 || r.us > r.them, `good bot wins quick match ${r.us}-${r.them}`);
  for (const j of await p.evaluate(() => [...window.__jobs])) jobs.add(j);
  ok(['serve', 'receive', 'set', 'spike', 'block', 'dig'].every((j) => jobs.has(j)), 'the YOU tag names the job: ' + [...jobs].join(', '));
  ok(!hits.length, `the YOU tag never sits on another of our players (${hits.length} frames: ${[...new Set(hits)].join(', ')})`);
  ok(await p.evaluate(() => window.__replays) > 0, 'replays played: ' + await p.evaluate(() => window.__replays));
  await p.click('#rR'); await until(p, s => s.run, 15000); ok((await tk(p)).us === 0, 'Rematch restarts');
  await p.keyboard.press('Escape'); await p.click('#pQ');
  await p.close();
}

/* 5. final week with the good bot: finale screen */
{
  const beaten = { monitor: true, otter: true, macaque: true, hornbill: true, mousedeer: true, pangolin: true };
  const p = await page({ beaten, drills: true, coins: 0 }, 4);
  await p.click('#mStory'); await p.click('[data-c="6"]'); await p.click('#tS');
  await until(p, s => s.run, 15000); await p.evaluate(BOT, good);
  const r = await until(p, s => s.overlay === 'result', 400000);
  console.log('     final:', r && r.us, r && r.them);
  if (r && r.us > r.them) {
    await p.click('#rC'); while ((await tk(p)).overlay === 'talk') await p.click('#tN');
    ok((await tk(p)).overlay === 'finale', 'finale after beating the Geckos'); await readable(p, 'finale'); await shot(p, 'finale');
    await p.click('#fB'); ok((await tk(p)).overlay === 'league', 'finale → league');
    ok(await p.locator('#s2h').isVisible() && await p.locator('[data-c="7"]').isEnabled(), 'the finale opens season two');
    await shot(p, 'league-done');
  } else ok(false, 'good bot lost the final, finale untested');
  await p.close();
}
/* 6. season two: league list, gate, chapter and scorebug */
{
  const beaten = { monitor: true, otter: true, macaque: true, hornbill: true, mousedeer: true, pangolin: true, gecko: true };
  const p = await page({ beaten, drills: true, coins: 0, stars: { monitor: true, monitor2: true } }, 4);
  ok(/Season two · Week 1 of 7/.test(await p.locator('#mStory').innerText()), 'the menu points at season two');
  await p.click('#mStory'); await readable(p, 'league-s2'); await shot(p, 'league-s2');
  ok(await p.locator('[data-c="7"]').isEnabled() && await p.locator('[data-c="8"]').isDisabled(), 'season two week 1 open, week 2 locked');
  ok(await p.locator('[data-c="7"]').evaluate((e) => e.classList.contains('tk-go')), 'and highlighted as next');
  await p.locator('details:has([data-c="0"])').evaluateAll((d) => d.forEach((x) => { x.open = true; }));   // season one is folded away by now
  ok(await p.locator('[data-c="0"] .tk-star').isVisible() && !(await p.locator('[data-c="1"] .tk-star').count()), 'a done challenge shows a star in the league');
  await p.click('[data-c="7"]'); ok((await tk(p)).overlay === 'talk' && /Everyone watched the final/.test(await p.locator('.tk-line').innerText()), 'the season two chapter opens');
  await p.click('#tS'); await until(p, s => s.run, 15000);
  ok((await p.locator('#bugTop').textContent()).includes('Season two · Week 1'), 'the scorebug says season two');
  ok(await p.locator('#bugTop').evaluate((e) => e.scrollWidth <= e.clientWidth), 'and fits without an ellipsis'); await shot(p, 'bug-s2');
  await p.close();
}
/* 7. a gamepad: a stub standard pad, driven through the menus and into a match */
{
  const stub = () => {
    const pad = { id: 'stub', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
    window.__pad = pad; navigator.getGamepads = () => [pad, null, null, null];
  };
  const p = await page({ drills: true }, 2, stub);
  const btn = async (i, on) => { await p.evaluate(([i, on]) => { window.__pad.buttons[i] = { pressed: on, touched: on, value: on ? 1 : 0 }; }, [i, on]); await p.waitForTimeout(120); };
  const tap = async (i) => { await btn(i, true); await btn(i, false); };
  const stick = async (x, y) => { await p.evaluate(([x, y]) => { window.__pad.axes = [x, y, 0, 0]; }, [x, y]); await p.waitForTimeout(120); };
  const focused = () => p.evaluate(() => document.activeElement?.id || document.activeElement?.dataset.c || '');
  ok(await focused() === 'mStory', 'the menu starts on Night league');
  await tap(13); ok(await focused() === 'mDaily', 'D-pad down moves to Daily rally');
  await tap(13); ok(await focused() === 'mQuick', 'and on to Quick match');
  await tap(0); ok((await tk(p)).overlay === 'quick', 'A presses it');
  await tap(1); ok((await tk(p)).overlay === 'menu', 'B goes back');
  await stick(0, .9); await stick(0, 0); await stick(0, .9); await stick(0, 0); ok(await focused() === 'mQuick', 'so does the stick');
  await tap(0); await stick(0, .9); await stick(0, 0); ok(await focused() === '1', 'and it walks the club list');
  await tap(0); const s0 = await until(p, s => s.run && s.toss, 15000); ok(!!s0, 'A starts the match');
  await tap(0); ok((await tk(p)).need?.kind === 'serve', 'A tosses our serve');
  let moved = null;
  for (let tries = 0; tries < 20 && !moved; tries++) {   // control passes between players, so compare while it stays put
    const a = await until(p, s => s.me && !s.paused, 15000); await stick(a.me.x > 3 ? -1 : 1, 0); await p.waitForTimeout(300); const b2 = await tk(p); await stick(0, 0);
    if (b2.me && b2.ctrl === a.ctrl && Math.abs(b2.me.x - a.me.x) > .1) moved = [a.me.x, b2.me.x];
  }
  ok(!!moved, `the stick runs the player (${moved && moved.map((x) => x.toFixed(2)).join(' → ')})`);
  const s = await until(p, s => s.need && s.need.kind === 'spike' && s.clock >= s.need.showAt && !s.need.swung, 30000);
  await tap(0); const s2 = await tk(p); ok(s && (!s2.need || s2.need.swung || s2.need.Tc !== s.need.Tc), 'A calls the spike');
  await tap(9); ok((await tk(p)).overlay === 'pause', 'Start pauses');
  await tap(9); ok((await tk(p)).overlay === '' && (await tk(p)).run, 'and Start resumes');
  await p.close();
}
/* 8. season two: the story's away week (intro card and scorebug), then the sunback on X, an away court picked in Quick
   match, the crowd on its stand */
{
  const beaten = { monitor: true, otter: true, macaque: true, hornbill: true, mousedeer: true, pangolin: true, gecko: true, monitor2: true, otter2: true };
  const p = await page({ beaten, drills: true }, 3);
  await p.click('#mStory'); await p.click('[data-c="9"]');
  ok((await tk(p)).overlay === 'talk' && await p.locator('#talkVenue').isVisible() && /Away · Void deck/.test(await p.locator('#talkVenue').innerText()), 'the away week names its court on the intro card');
  for (let i = 0; i < 30 && await p.locator('#tS').count(); i++) await p.click('#tN');
  await readable(p, 'away intro, last line'); await shot(p, 'away-intro');
  await p.click('#tN'); const s = await until(p, s => s.run, 20000); ok(s && s.venue === 'voiddeck', 'the story plays week 3 on the void deck');
  ok(/Season two · Week 3/.test(await p.locator('#bugTop').textContent()) && /Away · Void deck/.test(await p.locator('#bugVenue').textContent()), 'the scorebug shows the week and the away court');
  await p.waitForTimeout(1200); await readable(p, 'away story match'); await shot(p, 'away-bug');
  await p.close();
}
{
  const beaten = Object.fromEntries(['monitor', 'otter', 'macaque', 'hornbill', 'mousedeer', 'pangolin', 'gecko'].map((c) => [c, true]));
  const p = await page({ beaten, drills: true, knees: 2, tape: 2, ball: 2, sleeves: 2, drink: 2, replays: false }, 3);   // no replays, so the live crowd is on screen after a point
  await p.click('#mQuick'); await readable(p, 'quick venues');
  ok(await p.locator('#qv-home').getAttribute('aria-checked') === 'true', 'Quick match starts at home');
  await p.click('#qv-voiddeck'); ok(await p.locator('#qv-voiddeck').getAttribute('aria-checked') === 'true', 'a court can be picked'); await shot(p, 'quick-venues');
  { await p.hover('#qv-hall'); await p.waitForTimeout(100);
    const look = (id) => p.locator(id).evaluate((e) => { const s = getComputedStyle(e), a = getComputedStyle(e, '::after'); return { bw: s.borderTopWidth, bc: s.borderTopColor, bg: s.backgroundColor, tick: a.content }; });
    const on = await look('#qv-voiddeck'), hov = await look('#qv-hall');
    ok(on.tick.includes('\u2713') && !/\u2713/.test(hov.tick) && on.bw === '3px' && hov.bw === '2px' && on.bg !== hov.bg && on.bc !== hov.bc, `the picked court has a tick, a thick gold frame and a fill; the hovered one only a lighter border (${JSON.stringify([on, hov])})`);
    await shot(p, 'quick-venues-hover'); }
  await p.click('[data-c="1"]'); const s0 = await until(p, s => s.run, 20000);
  ok(s0 && s0.venue === 'voiddeck', 'the match is on the void deck');
  ok(/Away · Void deck/.test(await p.locator('#bugVenue').textContent()), 'the scorebug says away');
  ok(/Away tonight, at the Blk 92 void deck/.test(await p.locator('#tick').innerText()), 'the ticker names the court');
  ok(await p.locator('#helpSun').isVisible() && /X.*sunback/.test(await p.locator('#helpSun').innerText()), 'the help bar shows X for the sunback');
  await p.waitForTimeout(1500); await shot(p, 'venue-voiddeck'); await readable(p, 'void deck match');
  await p.evaluate(BOT, { ...casual, sun: .6 });
  let sun = null, clap = null, stand = null;
  for (let i = 0; i < 1200 && !(sun && clap && stand); i++) {
    const s = await tk(p);
    // shoot once the pose is on screen: Dora in the air in her sunback pose, and the crowd past the cat's 0.55 s lag
    if (!sun && s.dora === 'sunback') { sun = s; await shot(p, 'sunback'); await zoom(p, 'sunback-zoom'); }
    if (!clap && s.crowd && s.crowd.mood === 'clap' && s.crowd.since > .7) { clap = s; await shot(p, 'crowd-clap'); await zoom(p, 'crowd-clap-zoom', true); }
    if (!stand && s.crowd && s.crowd.mood === 'stand' && s.crowd.since > .7 && s.crowd.since < 1.6) { stand = s; await shot(p, 'crowd-stand'); await zoom(p, 'crowd-stand-zoom', true); }
    if (s.overlay === 'result') break;
    await p.waitForTimeout(100);
  }
  ok(!!sun, 'X calls the sunback in a real match, and Dora plays it in her sunback pose'); ok(!!clap, 'the crowd claps a long rally'); ok(!!stand, 'and stands for a Gunting or a sunback point');
  const r = await until(p, s => s.overlay === 'result', 300000); ok(!!r, 'the away match ends');
  if (r) { const rows = await p.$$eval('#rStats dt', (d) => d.map((x) => x.textContent)); ok(rows.includes('Sunbacks'), 'the stats sheet counts sunbacks'); await readable(p, 'result with sunbacks'); await shot(p, 'result-sunback'); }
  ok((await saveOf(p)).sunback === true, 'the save remembers the sunback was found');
  // the hall: a low roof
  await p.click('#rM').catch(() => {}); await until(p, s => s.overlay === 'menu', 10000);
  await p.click('#mQuick'); await p.click('#qv-hall'); await p.click('[data-c="2"]');
  const h = await until(p, s => s.run, 20000); ok(h && h.venue === 'hall', 'the hall is playable from Quick match');
  await p.waitForTimeout(1500); await shot(p, 'venue-hall'); await readable(p, 'hall match');
  await p.close();
}
/* 9. the sepak raga circle: the card, a round played by a keyboard bot (← → ↑ and the no-pick safe pass), pause,
   the drop, the result, coins and the best in the save, Again, Leave, and the best on the menu after a reload */
const RAGA_BOT = (plan) => {
  // plan: the picks in order ('ArrowLeft' | 'ArrowUp' | 'ArrowRight' | null for no pick); after them the bot stands still
  const held = {}, calls = new Set(); let key = null, seen = 0, at = null, i = 0;
  const down = (c) => { if (!held[c]) { held[c] = 1; dispatchEvent(new KeyboardEvent('keydown', { code: c })); } };
  const up = (c) => { if (held[c]) { held[c] = 0; dispatchEvent(new KeyboardEvent('keyup', { code: c })); } };
  window.__ragaCalls = calls;
  window.__tkBot = () => {
    const t = window.__tk(), r = t.raga; calls.add(document.querySelector('#call')?.textContent || '');
    if (!r || !r.run || r.over || t.overlay) return;
    const k = r.pick ? 'p' + r.pick.at : r.need ? 'n' + r.need.Tc : null;
    if (k !== key) { key = k; seen = r.clock; at = r.pick ? r.clock + .3 : null; if (r.pick) for (const c of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) up(c); }
    if (r.pick) { if (at != null && r.clock >= at) { at = null; const c = plan[i++]; if (c) { down(c); setTimeout(() => up(c), 60); } } return; }
    const idle = i >= plan.length;
    let ax = 0, az = 0;
    if (!idle && r.need && r.clock - seen > .25) { const dx = r.need.x - r.me.x, dz = r.need.z - r.me.z; if (Math.abs(dx) > .06) ax = Math.sign(dx); if (Math.abs(dz) > .06) az = Math.sign(dz); }
    ax > 0 ? down('ArrowRight') : up('ArrowRight'); ax < 0 ? down('ArrowLeft') : up('ArrowLeft');
    az > 0 ? down('ArrowUp') : up('ArrowUp'); az < 0 ? down('ArrowDown') : up('ArrowDown');
  };
};
{
  const p = await page({ drills: true, coins: 0 }, 1);
  ok(/Sepak raga circle/.test(await p.locator('#mRaga').innerText()), 'the menu offers the sepak raga circle');
  await p.click('#mRaga'); ok((await tk(p)).overlay === 'raga', 'it opens on its card'); await readable(p, 'raga card'); await shot(p, 'raga-card');
  ok(/white ring/.test(await p.locator('#ragaHow').innerText()) && /No best yet/.test(await p.locator('#ragaBest').innerText()), 'the card says how to play, and there is no best yet');
  await p.click('#bk'); ok((await tk(p)).overlay === 'menu', 'Back goes to the menu');
  await p.click('#mRaga'); await p.click('#gS');
  ok(!!(await until(p, (s) => s.raga?.run, 20000)), 'Start the circle starts a round');
  { const s = await tk(p); ok(s.count > 0 && await p.locator('#ragaCount').isVisible() && s.raga.clock < .05, 'with a 3-2-1 before Uncle starts it'); await shot(p, 'raga-count'); }
  ok(!!(await until(p, (s) => !s.count && s.raga.clock > .1, 5000)), 'then the round runs');
  ok(await p.evaluate(() => scrollY) === 0 || await p.evaluate(() => document.querySelector('#stage').getBoundingClientRect().top >= 0), 'the whole court is on screen'); await p.waitForTimeout(900); await shot(p, 'raga-ring');
  ok(await p.locator('#ragaBug').isVisible() && !(await p.locator('#bug').isVisible()), 'its own scorebug, not the match\'s');
  ok(/pick the pass/.test(await p.locator('#help').innerText()), 'and its own help line');
  await p.evaluate(RAGA_BOT, ['ArrowLeft', 'ArrowUp', 'ArrowRight', null, 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'ArrowUp']);
  const pk = await until(p, (s) => s.raga?.pick && s.raga.touches >= 2, 40000); await shot(p, 'raga-pick'); ok(!!pk, 'Dora touches and picks');
  const ps = await p.waitForFunction(() => /^(To|Across to) /.test(document.querySelector('#call')?.textContent || ''), null, { polling: 'raf', timeout: 30000 }).then(() => true, () => false);
  await shot(p, 'raga-pass'); ok(ps, 'a pass is called as Dora plays it');
  ok(await p.evaluate(() => { const c = document.querySelector('#cv'); return c.width === 1536; }), 'canvas up');
  await until(p, (s) => s.raga?.touches >= 3 && !s.raga.pick, 30000);
  await p.keyboard.press('Escape'); ok((await tk(p)).overlay === 'pause' && (await tk(p)).raga.paused, 'Esc pauses the circle');
  ok(/Sepak raga circle/.test(await p.locator('#box').innerText()), 'and the pause says where we are'); await shot(p, 'raga-pause'); await readable(p, 'raga pause');
  const c0 = (await tk(p)).raga.clock; await p.waitForTimeout(500); ok((await tk(p)).raga.clock === c0, 'the circle stops while paused');
  await p.click('#pR'); ok(!(await tk(p)).raga.paused, 'Resume');
  const dr = await p.waitForFunction(() => { const t = window.__tk(); return t.raga?.over && !t.overlay; }, null, { polling: 'raf', timeout: 120000 }).then(() => true, () => false);
  await shot(p, 'raga-drop'); ok(dr, 'the drop shows on the court before the result');
  const d = await until(p, (s) => s.overlay === 'ragaDone', 120000);
  ok(!!d, 'standing still, Dora drops it and the round ends');
  const r = d.raga, calls = await p.evaluate(() => [...window.__ragaCalls]);
  ok(r.touches >= 8 && r.far >= 3 && r.near >= 5, `every pass played: ${r.touches} touches, ${r.far} far, ${r.near} near`);
  ok(calls.some((c) => /^To Tupai/.test(c)) && calls.some((c) => /^Across to Uncle/.test(c)) && calls.some((c) => /^To Enzo/.test(c)), '← to Tupai, ↑ across to Uncle, → to Enzo');
  ok(calls.some((c) => /^No pick: a safe pass/.test(c)), 'and no pick is a safe pass, said on screen');
  ok(calls.some((c) => /It drops!$/.test(c)), 'the drop is called');
  await readable(p, 'raga result'); await shot(p, 'raga-done');
  ok(new RegExp(`^It drops! ${r.touches} touches`).test(await p.locator('#box h2').innerText()), 'the result names the touches');
  const rows = await p.$$eval('#ragaStats dt', (x) => x.map((e) => e.textContent)); ok(['Points', 'Touches', 'Perfect touches', 'Best combo', 'Far passes', 'Near passes', 'Time'].every((k) => rows.includes(k)), 'and the round\'s numbers');
  const sv = await saveOf(p), coinTxt = await p.locator('#ragaCoins').innerText();
  ok(sv.raga && sv.raga.score === r.score && sv.raga.touches === r.touches, `the best is saved (${JSON.stringify(sv.raga)})`);
  ok(sv.coins > 0 && coinTxt.includes(`earned ${sv.coins} coin`), `coins earned and saved: ${coinTxt}`);
  ok((await p.locator('#coins').innerText()) === `${sv.coins} coins`, 'the side panel shows them');
  await p.click('#gA'); ok(!!(await until(p, (s) => s.raga?.run && s.overlay === '' && !s.count && s.raga.clock > 0, 15000)), 'Again starts a new round, after its 3-2-1');
  await p.keyboard.press('Escape'); await p.click('#pQ'); ok((await tk(p)).overlay === 'menu' && !(await tk(p)).raga, 'Leave the circle goes to the menu');
  await p.reload(); await p.waitForSelector('main[data-ready="true"]', { timeout: 60000 });
  ok(new RegExp(`Best ${sv.raga.score} points, ${sv.raga.touches} touches`).test(await p.locator('#mRaga').innerText()), 'after a reload the menu shows the best');
  await p.click('#mRaga'); ok(/^Best: /.test(await p.locator('#ragaBest').innerText()), 'and so does the card');
  await p.close();
}
/* 10. the circle on a gamepad: the D-pad to the menu entry, A to start, the stick runs Dora, a stick held into the
   touch picks nothing, a D-pad tap picks, Start pauses, B backs out */
{
  const stub = () => {
    const pad = { id: 'stub', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
    window.__pad = pad; navigator.getGamepads = () => [pad, null, null, null];
  };
  const p = await page({ drills: true }, 1, stub);
  const btn = async (i, on) => { await p.evaluate(([i, on]) => { window.__pad.buttons[i] = { pressed: on, touched: on, value: on ? 1 : 0 }; }, [i, on]); await p.waitForTimeout(120); };
  const tap = async (i) => { await btn(i, true); await btn(i, false); };
  const focused = () => p.evaluate(() => document.activeElement?.id || '');
  for (let i = 0; i < 8 && await focused() !== 'mRaga'; i++) await tap(13);
  ok(await focused() === 'mRaga', 'the D-pad reaches the circle on the menu');
  await tap(0); ok((await tk(p)).overlay === 'raga', 'A opens it');
  await tap(1); ok((await tk(p)).overlay === 'menu', 'B backs out');
  await tap(0); ok((await tk(p)).overlay === 'raga', 'and A opens it again (the focus stayed)');
  await tap(0); ok(!!(await until(p, (s) => s.raga?.run, 15000)), 'A starts the circle');
  // a pad bot: the stick runs Dora to the ring and stays held into the touch; then it lets go and taps the D-pad
  await p.evaluate(() => {
    const pad = window.__pad; window.__padLog = [];
    let key = null, at = 0, held = false;
    window.__padCalls = new Set();
    window.__tkBot = () => {
      const r = window.__tk().raga; window.__padCalls.add(document.querySelector('#call')?.textContent || ''); if (!r || !r.run || r.over) return;
      const k = r.pick ? 'p' + r.pick.at : r.need ? 'n' + r.need.Tc : null;
      if (k !== key) { key = k; at = r.clock; if (r.pick) window.__padLog.push({ held: pad.axes[0] !== 0 || pad.axes[1] !== 0, near: r.near, far: r.far }); }
      if (r.pick) {
        if (r.clock - at > .3 && pad.axes.some((a) => a)) pad.axes = [0, 0, 0, 0];   // let go of the stick
        const b = r.touches % 2 ? 12 : 14;   // up, then left
        if (r.clock - at > .45 && !held) { held = true; pad.buttons[b] = { pressed: true, touched: true, value: 1 }; setTimeout(() => { pad.buttons[b] = { pressed: false, touched: false, value: 0 }; held = false; }, 150); }
        return;
      }
      if (!r.need || r.clock - at < .2) return;
      const dx = r.need.x - r.me.x, dz = r.need.z - r.me.z, m = Math.hypot(dx, dz);
      // run to the middle; in the last 0.3 s, when her feet are planted, push the stick again and hold it into the touch
      pad.axes = r.need.Tc - r.clock < .3 && m < .5 ? [.9, 0, 0, 0] : m > .08 ? [dx / m, -dz / m, 0, 0] : [0, 0, 0, 0];
    };
  });
  const s = await until(p, (s) => s.raga && s.raga.touches >= 4, 60000);
  const log = await p.evaluate(() => window.__padLog);
  ok(!!s && s.raga.far >= 1 && s.raga.near >= 1, `the D-pad picks: ${s && s.raga.far} far, ${s && s.raga.near} near`);
  ok(log.some((l) => l.held), 'the stick was still held at a touch');
  const pc = await p.evaluate(() => [...window.__padCalls]);
  ok(!pc.some((c) => /^No pick|^To Enzo/.test(c)) && pc.some((c) => /^To Tupai/.test(c)) && pc.some((c) => /^Across to Uncle/.test(c)), 'a stick held right into the touch never picked: only the D-pad taps did (' + pc.filter((c) => /^To|^Across|^No pick/.test(c)).join(' / ') + ')');
  await tap(9); ok((await tk(p)).overlay === 'pause', 'Start pauses the circle');
  await tap(9); ok((await tk(p)).overlay === '' && !(await tk(p)).raga.paused, 'and Start resumes');
  await p.close();
}
// the canvas at its own 1536×1024, sharper than a screenshot of it, for checking the kit at full size
/* 11. the kit shows on court: the shoes worn pick Dora and Enzo's kit look, the ball upgrade brings the competition
   ball, and owned 100PLUS, Tiger Balm and MILO stand by the court. Checked on what the canvas last drew */
{
  const champ = { coins: 2000, beaten: Object.fromEntries(['monitor', 'otter', 'macaque', 'hornbill', 'mousedeer', 'pangolin', 'gecko'].map((c) => [c, true])) };
  const p = await page(champ, 2);
  await p.click('#tKit');
  for (const i of [0, 1, 2]) ok(await p.locator(`[data-s="${i}"] .tk-look img`).evaluate((im) => (im.complete ? Promise.resolve() : new Promise((r) => { im.addEventListener('load', r); im.addEventListener('error', r); setTimeout(r, 8000); })).then(() => im.complete && im.naturalWidth > 100)), `shoe ${i} shows Dora in its look`);
  ok(/Club kit on court: Asics, knee guards and ankle tape/.test(await p.locator('[data-s="1"]').innerText()), 'Asics says what it adds');
  ok(/Pro kit on court/.test(await p.locator('[data-s="2"]').innerText()), 'and Mizuno');
  await p.click('[data-s="1"]'); await readable(p, 'kit with looks'); await shot(p, 'kit-looks');
  const rally = async (look, f) => {
    await p.click('#mQuick'); await p.click('[data-c="1"]'); await until(p, (s) => s.run, 15000);
    await p.evaluate(BOT, good);
    const s = await until(p, (s) => s.run && !s.replay && s.rally >= 2 && /-(run|kick|set|spike)/.test(s.drawn.actors.dora || ''), 60000);
    await p.evaluate(() => { window.__tkBot = null; });
    if (SHOTS) { await shot(p, f); await zoom(p, f + '-zoom'); await canvasPng(p, f + '-canvas'); }
    const d = (await tk(p)).drawn;
    ok(!!s && d.actors.dora.startsWith(look ? `dora-${look}-` : 'dora-') && !/-(club|pro)-/.test(look ? '' : d.actors.dora), `${look || 'training'}: Dora is drawn as ${d.actors.dora}`);
    ok(d.actors.enzo.startsWith(look ? `enzo-${look}-` : 'enzo-') && (look || !/-(club|pro)-/.test(d.actors.enzo)), `and Enzo as ${d.actors.enzo}`);
    ok(!/-(club|pro)-/.test(d.actors.mate + d.actors.o1), `the teammate and rivals keep theirs: ${d.actors.mate}, ${d.actors.o1}`);
    return d;
  };
  let d = await rally('club', 'look-club');
  ok(d.ball === 'ball' && d.props.length === 0, 'no ball upgrade or props yet: the plain ball, nothing by the court');
  await p.keyboard.press('Escape'); await p.click('#pQ');
  await p.click('#tKit'); await p.click('[data-s="2"]');
  for (const u of ['ball', 'drink', 'balm', 'milo']) await p.click(`[data-u="${u}"]`);
  d = await rally('pro', 'look-pro');
  ok(d.ball === 'ballpro', 'the competition ball is on court at level 1');
  ok(d.props.join() === 'drink,balm,milo', 'the 100PLUS, Tiger Balm and MILO stand by the court: ' + d.props.join());
  // a replay keeps the look that was worn
  await p.evaluate(BOT, good);
  const rp = await until(p, (s) => s.replay && !!s.drawn.actors.dora, 120000);
  ok(!!rp && rp.drawn.actors.dora.startsWith('dora-pro-'), 'a replay shows the pro kit: ' + (rp && rp.drawn.actors.dora));
  if (rp) await canvasPng(p, 'look-pro-replay');
  await p.evaluate(() => { window.__tkBot = null; });
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  if ((await tk(p)).overlay !== 'pause') await p.keyboard.press('Escape');
  await p.click('#pQ');
  await p.click('#tKit'); await p.click('[data-s="0"]');
  d = await rally('', 'look-training');
  await p.close();
}
/* 12. the daily rally, at a fixed time through the `window.__tkNow` hook (Monday 14-12-2026, 21:00 in Singapore: the
   Macaques in the school hall): the menu entry, the card, Back, the paid go played by the good bot with the goal on the
   scorebug and the burn warning on pause, the payout, the share line and Copy, a practice go that pays nothing, the
   card after it, midnight rolling over with no reload, a go left mid-match (booked as a loss), and a go that started
   before midnight booked on the day it started */
{
  const T0 = Date.parse('2026-12-14T21:00:00+08:00');
  const p = await page(null, 8, `window.__T = ${T0}; window.__tkNow = () => window.__T;`);
  await p.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
  const setT = (iso) => p.evaluate((t) => { window.__T = t; }, Date.parse(iso));
  const txt = (sel) => p.locator(sel).innerText();
  const dl = await txt('#mDaily'); ok(/Daily rally/.test(dl) && /Today: Macaques · School hall, low roof/.test(dl) && /One go for coins/.test(dl), 'the menu shows today\'s daily: ' + dl.replace(/\s+/g, ' '));
  await p.click('#mDaily'); ok((await tk(p)).overlay === 'daily', 'Daily rally opens its card');
  ok(/Mon 14-12-2026/.test(await txt('.tk-box h2')), 'the card names the day');
  ok(/Bukit Timah Macaques/.test(await txt('#dClub')) && /School hall/.test(await txt('#dCourt')) && (await txt('#dGoal')).length > 10, 'club, court and goal');
  ok(/counts from the first serve: leaving the match or closing the page counts as a loss/.test(await txt('#dRule')), 'the card says what burns the go');
  ok(/Next daily in 3 h 0 min/.test(await txt('#dNext')), 'and when the next one opens: ' + await txt('#dNext'));
  ok((await p.$$eval('#dWeek li', (l) => l.map((x) => x.dataset.r))).join() === 'none,none,none,none,none,none,open', 'a fresh 7-day row: nothing missed before the first go');
  await readable(p, 'daily card'); await shot(p, 'daily-card');
  await p.click('#bk'); ok((await tk(p)).overlay === 'menu' && await p.evaluate(() => document.activeElement?.id) === 'mDaily', 'Back to the menu, on the daily');
  await p.click('#mDaily'); await p.click('#dPlay');
  const s0 = await until(p, (s) => s.run, 15000);
  ok(s0 && s0.daily && s0.daily.paid && s0.daily.date === '2026-12-14' && s0.club === 'macaque' && s0.venue === 'hall', 'the paid go starts on the day\'s club and court');
  ok((await saveOf(p)).daily?.started === '2026-12-14', 'the go is marked started in the save');
  ok(/Daily rally · 14-12-2026/i.test(await txt('#bugTop')) && await p.locator('#bugGoal').isVisible(), 'the scorebug names the daily and counts the goal');
  await p.waitForTimeout(600); await shot(p, 'daily-match');
  await p.keyboard.press('Escape'); ok(/counts as a loss/.test(await txt('#pDaily')) && /counts as a loss/.test(await txt('#pQ')), 'pause warns that leaving costs the go');
  await readable(p, 'daily pause'); await shot(p, 'daily-pause'); await p.click('#pR');
  await p.evaluate(BOT, good);
  const r1 = await until(p, (s) => s.overlay === 'dailyDone', 240000); ok(!!r1, 'the daily plays to the end');
  await p.keyboard.press('Space'); await p.waitForTimeout(200); ok((await tk(p)).overlay === 'dailyDone' && await p.locator('#dAgain').isDisabled(), 'a Space mashed from the match does not skip the result');
  const sv1 = await saveOf(p), d1 = sv1.daily?.days?.['2026-12-14'];
  ok(r1 && Math.max(r1.us, r1.them) >= 11 && Math.max(r1.us, r1.them) <= 13, `a game to 11 (${r1 && r1.us}–${r1 && r1.them})`);
  ok(d1 && d1.r === (r1.us > r1.them ? 'won' : 'lost') && sv1.coins === d1.coins && d1.coins >= r1.us * 2, `booked and paid (${JSON.stringify(d1)}, ${sv1.coins} coins)`);
  ok(new RegExp(`You earned ${d1.coins} coins`).test(await txt('#dCoins')), 'the result shows the coins: ' + await txt('#dCoins'));
  ok(/^Goal/.test(await txt('#dGoalRes')), 'and the goal');
  ok(/Streak\s*1/.test(await txt('#dStreak')) || d1.r !== 'won', 'and the streak');
  ok(/Next daily in 2 h|Next daily in 3 h/.test(await txt('#dNext')), 'and the countdown');
  const line = await txt('#dShareTxt'); ok(/^Takraw daily 14-12-2026 · Macaques · (won|lost) \d+–\d+ · goal [✓✗] · streak \d$/.test(line), 'the share line: ' + line);
  await p.click('#dCopy'); await p.waitForTimeout(200);
  ok(/Copied|Selected/.test(await txt('#dCopied')), 'Copy answers: ' + await txt('#dCopied'));
  ok(await p.evaluate(() => navigator.clipboard.readText().catch(() => '')) === line, 'and the line is on the clipboard');
  await readable(p, 'daily result'); await shot(p, 'daily-result');
  // a second go is practice: no coins, the day stays as booked
  ok(/Practise again/.test(await txt('#dAgain')), 'the result offers practice'); await p.click('#dAgain');
  const s1 = await until(p, (s) => s.run, 15000); ok(s1 && s1.daily && !s1.daily.paid, 'the second go is practice'); ok(/practice/i.test(await txt('#bugTop')), 'and the scorebug says so');
  await p.keyboard.press('Escape'); ok(/Leaving costs nothing/.test(await txt('#pDaily')), 'pause says practice can be left'); await p.click('#pR');
  const r2 = await until(p, (s) => s.overlay === 'dailyDone', 240000); ok(!!r2, 'practice plays to the end');
  const sv2 = await saveOf(p); ok(sv2.coins === sv1.coins && JSON.stringify(sv2.daily.days) === JSON.stringify(sv1.daily.days), 'practice pays nothing and keeps the day');
  ok(/^Practice: no coins/.test(await txt('#dCoins')), 'the result says practice: ' + await txt('#dCoins'));
  await shot(p, 'daily-practice');
  await p.evaluate(() => { window.__tkBot = null; });
  await p.click('#rM'); ok(/Done ✓/.test(await txt('#mDaily')), 'the menu marks today done');
  await p.click('#mDaily'); ok(/Today’s go is done|Today's go is done/.test(await txt('#dRule')) && /Practise/.test(await txt('#dPlay')), 'the card says the go is played and offers practice');
  ok(await p.locator('#dShare').isVisible(), 'and the share line');
  // midnight rolls over on the open card, no reload
  await setT('2026-12-14T23:59:57+08:00'); await p.waitForTimeout(1100); ok(/Next daily in [123] s/.test(await txt('#dNext')), 'the countdown runs to midnight: ' + await txt('#dNext'));
  await setT('2026-12-15T00:00:01+08:00'); await p.waitForTimeout(1300);
  ok(/Tue 15-12-2026/.test(await txt('.tk-box h2')) && /Play today/.test(await txt('#dPlay')), 'after midnight the card is the new day, with a fresh go');
  const row = await p.$$eval('#dWeek li', (l) => l.map((x) => x.dataset.r)); ok(row[6] === 'open' && row[5] === d1.r.replace('left', 'lost'), 'yesterday moved along the row: ' + row.join());
  await readable(p, 'daily card, next day'); await shot(p, 'daily-card-next-day');
  // leaving the paid go burns it
  await p.click('#dPlay'); await until(p, (s) => s.run, 15000); await p.waitForTimeout(500);
  await p.keyboard.press('Escape'); await p.click('#pQ');
  const sv3 = await saveOf(p); ok((await tk(p)).overlay === 'daily' && sv3.daily.days['2026-12-15']?.r === 'left' && sv3.daily.streak === 0 && !sv3.daily.started, 'leaving the paid go books it as a loss and ends the streak');
  ok(/Left early, lost/.test(await txt('#dRule')), 'the card says so');
  ok((await p.$$eval('#dWeek li', (l) => l.map((x) => x.dataset.r)))[6] === 'lost', 'and the row shows a loss today');
  await p.click('#bk');
  // a go started before midnight belongs to the day it started
  await setT('2026-12-16T23:59:30+08:00'); await p.click('#mDaily'); await p.click('#dPlay'); await until(p, (s) => s.run, 15000);
  await setT('2026-12-17T00:00:30+08:00');
  await p.evaluate(BOT, good);
  const r4 = await until(p, (s) => s.overlay === 'dailyDone', 240000);
  const sv4 = await saveOf(p); ok(r4 && sv4.daily.days['2026-12-16'] && !sv4.daily.days['2026-12-17'], 'a go across midnight is booked on the day it started');
  ok(/Play the new daily/.test(await txt('#dAgain')), 'and the result offers the new day\'s go');
  await p.evaluate(() => { window.__tkBot = null; });
  await p.click('#dAgain'); const s5 = await until(p, (s) => s.run, 15000); ok(s5 && s5.daily.date === '2026-12-17' && s5.daily.paid, 'which is a fresh paid go');
  await p.keyboard.press('Escape'); await p.click('#pQ');
  await p.close();
}
/* 13. season three, the national cup: the season-two Geckos beaten opens it with the invitation, Tukae joins (picked
   and trained from the Teammate tab), the league lists the cup first, the quarter-final intro explains sets, and a cup
   final at the stadium shows sets on the TV scorebug, the LIVE bug, the break between sets, the replay wipe and the
   cup finale. Quick match offers the stadium and the cup clubs */
{
  const S1 = ['monitor', 'otter', 'macaque', 'hornbill', 'mousedeer', 'pangolin', 'gecko'];
  const s2 = Object.fromEntries([...S1, ...S1.slice(0, 6).map((c) => c + '2')].map((c) => [c, true]));
  // the rematch won: the invitation, then the league with the cup on top
  const p = await page({ beaten: s2, drills: true, coins: 0, shoes: 2, shoesOn: 2, knees: 3, tape: 3, ball: 3, sleeves: 3, drink: 3 }, 4);
  ok(/Season two · Week 7 of 7/.test(await p.locator('#mStory').textContent()), 'one week short of the cup');
  await p.click('#tTeam'); ok(await p.locator('#lock-tukae').isVisible() && /win season two/.test(await p.locator('#lock-tukae').textContent()) && !(await p.locator('[data-t="tukae"]').count()), 'Tukae is shown locked, with what opens him');
  await p.click('#mStory'); ok(await p.locator('#s3lock').isVisible(), 'the league says what opens the cup');
  await p.click('[data-c="13"]'); while ((await tk(p)).overlay === 'talk') await p.click(await p.locator('#tS').count() ? '#tS' : '#tN');
  await until(p, (s) => s.run, 15000); await p.evaluate(BOT, good);
  const r0 = await until(p, (s) => s.overlay === 'result', 400000);
  if (r0 && r0.us > r0.them) {
    await p.click('#rC'); let sawTukae = false;
    for (let i = 0; i < 20 && (await tk(p)).overlay === 'talk'; i++) { if (/Tukae · Toa Payoh CC/.test(await p.locator('.tk-who').textContent())) { sawTukae = true; await readable(p, 'cup invitation'); await shot(p, 'cup-invite'); } await p.click('#tN'); }
    ok(sawTukae, 'beating the Geckos again brings the cup invitation, and Tukae speaks');
    ok((await tk(p)).overlay === 'league' && await p.locator('#s3h').isVisible() && await p.locator('[data-c="14"]').isEnabled() && await p.locator('[data-c="15"]').isDisabled(), 'the league opens on the cup: the quarter-final open, the semi locked');
    await readable(p, 'cup league'); await shot(p, 'cup-league');
  } else ok(false, 'good bot lost the rematch, the invitation untested');
  await p.close();
}
{
  const S1 = ['monitor', 'otter', 'macaque', 'hornbill', 'mousedeer', 'pangolin', 'gecko'];
  const s3 = Object.fromEntries([...S1, ...S1.map((c) => c + '2')].map((c) => [c, true]));
  const p = await page({ beaten: s3, drills: true, coins: 500, shoes: 2, shoesOn: 2, knees: 3, tape: 3, ball: 3, sleeves: 3, drink: 3 }, 4);
  ok(/The cup · Quarter-final: Pasir Ris Wild Boars/.test(await p.locator('#mStory').textContent()), 'the menu points at the cup');
  // Tukae: picked and trained
  await p.click('#tTeam'); await p.click('[data-m="tukae"]'); ok((await saveOf(p)).mate === 'tukae', 'Tukae picked');
  await p.click('[data-t="tukae"]'); let sv = await saveOf(p); ok(sv.train.tukae === 1 && sv.coins === 470, 'Train Tukae: level 1 for 30 coins');
  await readable(p, 'team with Tukae'); if (SHOTS) await p.locator('.tk-panel').screenshot({ path: `${SHOTS}/takraw-tukae-shop.png` });
  // the quarter-final intro: the sets explained on its last line, the stadium on the card
  await p.click('#mStory'); await p.click('[data-c="14"]');
  ok(/Live · Singapore Indoor Stadium/.test(await p.locator('#talkVenue').textContent()), 'the intro card names the stadium');
  for (let i = 0; i < 10 && await p.locator('#tS').count(); i++) await p.click('#tN');
  ok(/best of three sets/.test(await p.locator('.tk-line').textContent()) && /Cikgu Salleh/.test(await p.locator('.tk-who').textContent()), 'Cikgu Salleh explains sets on the last line');
  ok(/Stop the charge/.test(await p.locator('#chal').textContent()) && /25 bonus coins/.test(await p.locator('#chal').textContent()), 'the coach\'s challenge pays the cup bonus');
  await readable(p, 'quarter-final intro'); await shot(p, 'cup-intro');
  // the final: TV scorebug, LIVE, the set break, the replay wipe, then the cup finale
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('takraw-save-1')); s.beaten.boar = true; s.beaten.colugo = true; localStorage.setItem('takraw-save-1', JSON.stringify(s)); });
  await p.reload(); await p.waitForSelector('main[data-ready="true"]');
  await p.click('#mStory'); await p.click('[data-c="16"]'); for (let i = 0; i < 10 && (await tk(p)).overlay === 'talk'; i++) await p.click('#tN');
  const s0 = await until(p, (s) => s.run, 20000); ok(s0 && s0.venue === 'stadium' && s0.bo3 && s0.set === 1, 'the final is best of three at the stadium');
  ok(await p.locator('#stage').evaluate((e) => e.classList.contains('tk-tv')) && await p.locator('#live').isVisible(), 'the TV scorebug and the LIVE bug');
  ok(/The cup · Final/.test(await p.locator('#bugTop').textContent()) && /Live · Singapore Indoor Stadium/.test(await p.locator('#bugVenue').textContent()), 'the scorebug names the round and the stadium');
  ok(/Set 1 of 3/.test(await p.locator('#bugSet').textContent()) && (await p.locator('#usSets').textContent()) === '0' && (await p.locator('#thSets').textContent()) === '0', 'and the sets: set 1, none won yet');
  await p.waitForTimeout(1500); await readable(p, 'stadium match'); await shot(p, 'stadium'); await zoom(p, 'stadium-zoom'); await canvasPng(p, 'stadium-canvas');
  await p.evaluate(BOT, good);
  let brk = null, wipe = false, mid = false;
  for (let i = 0; i < 4000 && !brk; i++) {
    const s = await tk(p);
    if (!wipe && s.replay) wipe = await p.locator('#wipe').count() > 0;
    if (!mid && s.run && !s.replay && s.rally >= 3) { mid = true; await canvasPng(p, 'cup-rally'); }
    if (s.brk) brk = s; else await p.waitForTimeout(100);
  }
  ok(!!brk, 'a set ends: the break between sets');
  if (brk) { await p.waitForTimeout(300); const t = await p.locator('#setBrk').textContent();
    ok(new RegExp(`Set 1 to (Toa Payoh|the Herons)`).test(t) && /Set 2: .* serve first/.test(t), 'the set break says who took it and who serves next: ' + t);
    await readable(p, 'set break'); await shot(p, 'set-break');
    const n = await until(p, (s) => s.set === 2 && !s.brk, 20000); ok(n && n.us + n.them <= 1 && n.serve === (brk.brk.next), 'set two starts from 0–0, the other side serving');
    ok(/Set 2 of 3/.test(await p.locator('#bugSet').textContent()) && (await p.locator(brk.brk.us ? '#usSets' : '#thSets').textContent()) === '1', 'the scorebug counts the set'); await shot(p, 'bug-sets'); }
  ok(wipe, 'a replay at the stadium opens with the wipe');
  const r = await until(p, (s) => s.overlay === 'result', 600000);
  ok(!!r && /in sets/.test(await p.locator('#box h2').textContent()) && await p.locator('#rSets').isVisible(), 'the result is in sets, with each set\'s score');
  if (r) { await readable(p, 'cup result'); await shot(p, 'cup-result'); }
  if (r && r.won.us > r.won.them) {
    await p.click('#rC'); while ((await tk(p)).overlay === 'talk') await p.click('#tN');
    ok((await tk(p)).overlay === 'cupFinale' && await p.locator('#cupH').isVisible(), 'winning the final plays the cup finale');
    await readable(p, 'cup finale'); await shot(p, 'cup-finale');
    // season four's invitation, then the coach's card for the kuda serve, then the league with season four open
    await p.click('#fB'); ok((await tk(p)).overlay === 'talk' && /Bangkok/.test(await p.locator('.tk-line').textContent()), 'Continue: the invitation from Bangkok');
    await readable(p, 'invitation'); await shot(p, 'asean-invite');
    for (let i = 0; i < 10 && (await tk(p)).overlay === 'talk'; i++) await p.click('#tN');
    ok((await tk(p)).overlay === 'kuda' && /gold/.test(await p.locator('#kudaHow').textContent()), 'then the coach\'s card for the kuda serve');
    await readable(p, 'kuda card'); await shot(p, 'kuda-card');
    await p.click('#kL'); ok((await tk(p)).overlay === 'league' && await p.locator('#s4h').isVisible(), 'and the league, season four open: the game goes on');
  } else ok(false, 'good bot lost the final, the cup finale untested');
  // Quick match: the stadium and the cup clubs, one game to 21
  await p.click('#bk'); await p.click('#mQuick');
  ok(await p.locator('#qv-stadium').isVisible() && await p.locator('[data-c="9"]').isVisible() && /Changi Herons/.test(await p.locator('[data-c="9"]').textContent()), 'Quick match offers the stadium and the cup clubs');
  await readable(p, 'quick with the cup'); await p.click('#qv-stadium'); await p.click('[data-c="7"]');
  const q = await until(p, (s) => s.run, 20000); ok(q && q.venue === 'stadium' && !q.bo3 && !(await p.locator('#bugSet').count()), 'a quick match at the stadium is one game to 21');
  ok(/Stadium friendly/.test(await p.locator('#bugTop').textContent()), 'and the scorebug calls it a friendly');
  await p.close();
}
/* 15. season four (12-12-2026): a save with the cup won. The league's invitational, the kuda drill played the way a
   first-timer would (toss, then Space a moment after the gold ring shows), week one's story cards with the captain,
   a kuda served in the match, the help line, Kuching and Bangkok in Quick match, and the final won to its finale */
{
  const s4 = { coins: 300, shoes: 2, shoesOn: 2, knees: 2, tape: 2, ball: 2, sleeves: 2, drink: 2, mate: 'tupai', beaten: Object.fromEntries(['monitor', 'otter', 'macaque', 'hornbill', 'mousedeer', 'pangolin', 'gecko', 'monitor2', 'otter2', 'macaque2', 'hornbill2', 'mousedeer2', 'pangolin2', 'gecko2', 'boar', 'colugo', 'heron'].map((c) => [c, true])) };
  const p = await page(s4, 1);
  ok(/ASEAN invitational · Week 1/.test(await p.locator('main').innerText()), 'the menu points at the invitational, week 1');
  await p.click('#mStory'); ok(await p.locator('#s4h').isVisible() && !(await p.locator('#s4lock').count()), 'the league opens on season four');
  ok(await p.locator('[data-c="17"]').isEnabled() && !(await p.locator('[data-c="18"]').isEnabled()), 'week 1 open, week 2 waits for it');
  await readable(p, 'league, season four'); await shot(p, 'league-s4');
  // the kuda drill, by hand: Space to toss, then Space again once the ring turns gold (plus a human's 0.12 s)
  const KUDA = () => { let st = {}; window.__tkBot = () => { const s = window.__tk(); if (!s.run || s.overlay) return; const sp = () => { dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })); };
    if (s.toss) { if (!st.t) st.t = s.clock + .5; if (s.clock >= st.t) { st = {}; sp(); } return; }
    const n = s.need; if (n && n.kind === 'serve' && !n.kuda && !n.early && !n.lob && st.k !== n.Tc && s.clock >= n.kudaAt + .12) { st.k = n.Tc; sp(); } }; };
  await p.click('#kD'); const di = await until(p, (s) => s.overlay === 'drill', 20000);
  ok(di && /Kuda drill/.test(await p.locator('.tk-who').textContent()) && !(await p.locator('#dK').count()) && !(await p.locator('.tk-prog').count()), 'the kuda drill card: on its own, no Skip, no progress dots');
  await readable(p, 'kuda drill card'); await shot(p, 'kuda-drill-card');
  await p.click('#dM'); ok((await tk(p)).overlay === 'menu', 'Menu on the kuda drill card goes to the menu');
  await p.click('#mStory'); await p.click('#kD'); await until(p, (s) => s.overlay === 'drill', 20000); await p.click('#dS');
  ok(!!(await until(p, (s) => s.run && s.toss, 15000)), 'Start drill: Enzo waits to toss');
  await p.keyboard.press('Escape'); ok(!!(await until(p, (s) => s.overlay === 'pause', 5000)) && /Leave training/.test(await p.locator('#pQ').innerText()), 'Esc pauses the kuda drill');
  await p.click('#pQ'); ok((await tk(p)).overlay === 'menu' && !(await saveOf(p)).kudaDrill, 'Leave training: back to the menu, the drill not done');
  await p.click('#mStory'); await p.click('#kD'); await until(p, (s) => s.overlay === 'drill', 20000); await p.click('#dS');
  await p.evaluate(KUDA); let ring = false;
  for (let i = 0; i < 400 && (await tk(p)).overlay !== 'kudaDone'; i++) { const s = await tk(p); if (!ring && s.need?.kind === 'serve' && s.clock >= s.need.kudaAt) { ring = true; await canvasPng(p, 'kuda-ring'); } await p.waitForTimeout(100); }
  ok((await tk(p)).overlay === 'kudaDone' && (await saveOf(p)).kudaDrill, 'three kuda serves complete the drill, and the save keeps it');
  await p.evaluate(() => { window.__tkBot = null; }); await readable(p, 'kuda drill done'); await shot(p, 'kuda-done');
  await p.click('#kR'); ok(!!(await until(p, (s) => s.overlay === 'drill', 20000)), 'Again: the kuda drill card once more');
  await p.click('#dS'); await p.evaluate(KUDA);
  ok(!!(await until(p, (s) => s.overlay === 'kudaDone', 90000)), 'and the drill plays again to the end');
  await p.evaluate(() => { window.__tkBot = null; });
  await p.click('#dL'); ok((await tk(p)).overlay === 'league' && /Done/.test(await p.locator('#kD').innerText()), 'back to the invitational, the drill marked done');
  // week one: the story cards, the captain's portrait, the challenge
  await p.click('[data-c="17"]'); ok((await tk(p)).overlay === 'talk' && /Bohol Tarsiers/.test(await p.locator('.tk-line').textContent()), 'week one opens on its story cards');
  let cap = false;
  for (let i = 0; i < 10 && (await tk(p)).overlay === 'talk'; i++) { if (!cap && /Mamag/.test(await p.locator('.tk-who').textContent())) { cap = true; ok(await p.locator('.tk-talk img').evaluate((im) => (im.complete ? Promise.resolve() : new Promise((r) => { im.onload = r; im.onerror = r; })).then(() => im.naturalWidth >= 480 && /cap-tarsier/.test(im.src))), 'Mamag speaks with his portrait'); await readable(p, 'week one, the captain'); await shot(p, 's4-captain'); }
    if (await p.locator('#chal').count()) ok(/Kuda serves/i.test(await p.locator('#chal').textContent()) && /30 bonus coins/.test(await p.locator('#chal').textContent()), 'the challenge: kuda serves, 30 bonus coins');
    await p.click('#tN'); }
  ok(cap, 'the captain had a card');
  const m = await until(p, (s) => s.run, 20000); ok(m && m.venue === 'home' && !m.bo3, 'week one is at home, one game to 21');
  ok(await p.locator('#helpKuda').isVisible() && /gold ring/.test(await p.locator('#helpKuda').innerText()), 'the help line has the kuda');
  await p.evaluate(BOT, casual); await p.evaluate(KUDA);
  const k = await until(p, (s) => s.drawn.actors && Object.values(s.drawn.actors).some((a) => /-kuda$/.test(a || '')), 90000);
  ok(!!k, 'a kuda is served in the match, the teammate drawn in the kuda pose'); if (k) { await shot(p, 's4-kuda-match'); await canvasPng(p, 's4-kuda-canvas'); }
  await readable(p, 'week one match');
  await p.evaluate(() => { window.__tkBot = null; }); await p.keyboard.press('Escape'); await p.waitForTimeout(300); if ((await tk(p)).overlay !== 'pause') await p.keyboard.press('Escape');
  await p.click('#pQ');
  // Quick match: Kuching (low roof) and Bangkok, against the invitational clubs
  await p.click('#mQuick'); ok(await p.locator('#qv-kuching').isVisible() && await p.locator('#qv-bangkok').isVisible() && /ASEAN club/.test(await p.locator('[data-c="10"]').textContent()) && !(await p.locator('[data-c="13"]').count()), 'Quick match offers Kuching, Bangkok and the invitational clubs, the later weeks once their story week opens');
  await readable(p, 'quick with the invitational'); await shot(p, 'quick-s4');
  for (const [v, c] of [['kuching', 10], ['bangkok', 10]]) {
    await p.click(`#qv-${v}`); await p.click(`[data-c="${c}"]`); const q = await until(p, (s) => s.run, 20000);
    ok(q && q.venue === v && !q.bo3, `a quick match in ${v}`); await p.waitForTimeout(1200); await readable(p, `${v} court`); await shot(p, `court-${v}`); await canvasPng(p, `court-${v}-canvas`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(300); if ((await tk(p)).overlay !== 'pause') await p.keyboard.press('Escape'); await p.click('#pQ'); await p.click('#mQuick');
  }
  await p.click('#bk'); await p.close();
  // the final, with weeks 1–3 won: Bangkok, then the finale
  const f = await page({ ...s4, beaten: { ...s4.beaten, tarsier: true, tiger: true, orangutan: true } }, 4);
  await f.click('#mStory'); await f.click('[data-c="20"]'); for (let i = 0; i < 10 && (await tk(f)).overlay === 'talk'; i++) await f.click('#tN');
  const s0 = await until(f, (s) => s.run, 20000); ok(s0 && s0.venue === 'bangkok', 'the final is in Bangkok');
  await f.evaluate(BOT, good); await f.evaluate(() => { const b = window.__tkBot; let st = {}; window.__tkBot = () => { b(); const s = window.__tk(); const n = s.need; if (s.run && !s.overlay && n && n.kind === 'serve' && !n.kuda && !n.early && !n.lob && st.k !== n.Tc && s.clock >= n.kudaAt + .12) { st.k = n.Tc; dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })); } }; });
  const r = await until(f, (s) => s.overlay === 'result', 600000);
  if (r) { await readable(f, 'invitational result'); await shot(f, 's4-result');
    const sheet = await f.locator('#box').innerText(); ok(/Kuda serves/.test(sheet) && /\d+ \(\d+ aces?\)/.test(sheet), 'the stats sheet has the kuda serves row'); }
  if (r && r.us > r.them) {
    await f.click('#rC'); for (let i = 0; i < 10 && (await tk(f)).overlay === 'talk'; i++) await f.click('#tN');
    ok((await tk(f)).overlay === 'aseanFinale' && await f.locator('#aseanH').isVisible() && await f.locator('#aseanImg').evaluate((im) => (im.complete ? Promise.resolve() : new Promise((r) => { im.onload = r; im.onerror = r; })).then(() => im.naturalWidth >= 1152)), 'winning the final plays the invitational finale');
    await readable(f, 'invitational finale'); await shot(f, 'asean-finale');
    // season five's invitation (Wichien joins), then the coach's card for the dive save, then the league with it open
    await f.click('#fB'); ok((await tk(f)).overlay === 'talk' && /island/i.test(await f.locator('#box').innerText()), 'Continue: the invitation to the island tour');
    await readable(f, 'island invitation'); await shot(f, 'island-invite');
    let wi = false; for (let i = 0; i < 10 && (await tk(f)).overlay === 'talk'; i++) { if (/Wichien/.test(await f.locator('.tk-who').textContent())) wi = true; await f.click('#tN'); }
    ok(wi, 'Wichien speaks in the invitation');
    ok((await tk(f)).overlay === 'dive' && /lights up blue/.test(await f.locator('#diveHow').textContent()), 'then the coach\'s card for the dive save');
    await readable(f, 'dive card'); await shot(f, 'dive-card');
    await f.click('#vL'); ok((await tk(f)).overlay === 'league' && await f.locator('#s5h').isVisible(), 'and the league, season five open: the game goes on');
  } else ok(false, 'good bot lost the invitational final, the finale untested');
  await f.close();
  // the other three captains and the away intro cards, from a save one week short of each
  for (const [c, n, who, venue] of [[18, ['tarsier'], 'Pak Belang', null], [19, ['tarsier', 'tiger'], 'Tuai', /Away · Kuching hall, low roof/], [20, ['tarsier', 'tiger', 'orangutan'], 'Wichien', /Nimibutr Stadium, Bangkok/]]) {
    const q = await page({ ...s4, beaten: { ...s4.beaten, ...Object.fromEntries(n.map((x) => [x, true])) } }, 2);
    await q.click('#mStory'); await q.click(`[data-c="${c}"]`); ok((await tk(q)).overlay === 'talk', `week ${c - 16}: its story cards`);
    if (venue) ok(venue.test(await q.locator('#talkVenue').innerText()), `the intro card names the court: ${await q.locator('#talkVenue').innerText()}`);
    let seen = false;
    for (let i = 0; i < 10 && (await tk(q)).overlay === 'talk'; i++) { if (!seen && (await q.locator('.tk-who').textContent()).includes(who)) { seen = true;
        ok(await q.locator('.tk-talk img').evaluate((im) => (im.complete ? Promise.resolve() : new Promise((r) => { im.onload = r; im.onerror = r; })).then(() => im.naturalWidth >= 480)), `${who} speaks with his portrait`);
        await readable(q, `${who}'s card`); await shot(q, `s4-captain-${c}`); }
      await q.click('#tN'); }
    ok(seen, `${who} had a card`);
    const m = await until(q, (s) => s.run, 20000); await q.waitForTimeout(800); ok(!!m, 'and the match starts'); await readable(q, `week ${c - 16} match`); await shot(q, `s4-match-${c}`);
    await q.close();
  }
  // the kuda card's own button: win the cup final once more on a fresh copy, then Try the kuda drill from the card
  const t = await page({ ...s4, beaten: { ...s4.beaten, heron: false } }, 8);
  await t.click('#mStory'); await t.click('[data-c="16"]'); for (let i = 0; i < 10 && (await tk(t)).overlay === 'talk'; i++) await t.click('#tN');
  await until(t, (s) => s.run, 20000); await t.evaluate(BOT, good);
  const rr = await until(t, (s) => s.overlay === 'result', 600000);
  if (rr && rr.won.us > rr.won.them) {
    await t.evaluate(() => { window.__tkBot = null; });
    await t.click('#rC'); for (let i = 0; i < 10 && (await tk(t)).overlay === 'talk'; i++) await t.click('#tN');
    await t.click('#fB'); for (let i = 0; i < 10 && (await tk(t)).overlay === 'talk'; i++) await t.click('#tN');
    ok((await tk(t)).overlay === 'kuda', 'the kuda card again'); await t.click('#kT');
    ok(!!(await until(t, (s) => s.overlay === 'drill', 20000)) && /Kuda drill/.test(await t.locator('.tk-who').textContent()), 'Try the kuda drill opens its card');
    await t.click('#dS'); ok(!!(await until(t, (s) => s.run && s.toss && s.venue === 'home', 15000)), 'and the drill starts at home, not the stadium');
  } else ok(false, 'good bot lost the cup final, the kuda card button untested');
  await t.close();
}
/* 16. season five (13-12-2026): a save with the invitational won. The island tour in the league, the dive drill
   played the way a first-timer would (Space a moment after the blue ring lights), week one's story cards with Jago, a
   dive save in the match, the help line, the four island courts in Quick match, Wichien and the diving pads in the side
   panel, the final won on Sentosa to its finale, and the dive card's own Try button */
{
  const S4 = ['monitor', 'otter', 'macaque', 'hornbill', 'mousedeer', 'pangolin', 'gecko', 'monitor2', 'otter2', 'macaque2', 'hornbill2', 'mousedeer2', 'pangolin2', 'gecko2', 'boar', 'colugo', 'heron', 'tarsier', 'tiger', 'orangutan'];
  const s5 = { coins: 400, shoes: 2, shoesOn: 2, knees: 2, tape: 2, ball: 2, sleeves: 2, drink: 2, mate: 'tupai', kuda: true, kudaDrill: true, beaten: Object.fromEntries([...S4, 'siamese'].map((c) => [c, true])) };
  // a first-timer's dive: Space 0.1 s after the blue ring lights
  const DIVE = () => { const b = window.__tkBot; let st = {}; window.__tkBot = () => { b?.(); const s = window.__tk(); if (!s.run || s.overlay) return; const n = s.need;
    if (n && n.dive && !n.dove && !n.diveEarly && st.k !== n.Tc && s.clock >= n.diveAt + .1) { st.k = n.Tc; dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })); } }; };
  const p = await page(s5, 1);
  ok(/island tour · Week 1/.test(await p.locator('main').innerText()), 'the menu points at the island tour, week 1');
  await p.click('#mStory'); ok(await p.locator('#s5h').isVisible() && !(await p.locator('#s5lock').count()), 'the league opens on season five');
  ok(await p.locator('[data-c="21"]').isEnabled() && !(await p.locator('[data-c="22"]').isEnabled()), 'week 1 open, week 2 waits for it');
  await readable(p, 'league, season five'); await shot(p, 'league-s5');
  // the dive drill: its card, Menu, Esc and Leave, then played to the end, then Again
  await p.click('#vD'); const di = await until(p, (s) => s.overlay === 'drill', 20000);
  ok(di && /Dive drill/.test(await p.locator('.tk-who').textContent()) && !(await p.locator('#dK').count()) && !(await p.locator('.tk-prog').count()), 'the dive drill card: on its own, no Skip, no progress dots');
  await readable(p, 'dive drill card'); await shot(p, 'dive-drill-card');
  await p.click('#dM'); ok((await tk(p)).overlay === 'menu', 'Menu on the dive drill card goes to the menu');
  await p.click('#mStory'); await p.click('#vD'); await until(p, (s) => s.overlay === 'drill', 20000); await p.click('#dS');
  ok(!!(await until(p, (s) => s.run && s.need?.dive, 15000)), 'Start drill: a spike to a back corner, a blue ring');
  await p.keyboard.press('Escape'); ok(!!(await until(p, (s) => s.overlay === 'pause', 5000)) && /Leave training/.test(await p.locator('#pQ').innerText()), 'Esc pauses the dive drill');
  await p.click('#pQ'); ok((await tk(p)).overlay === 'menu' && !(await saveOf(p)).diveDrill, 'Leave training: back to the menu, the drill not done');
  await p.click('#mStory'); await p.click('#vD'); await until(p, (s) => s.overlay === 'drill', 20000); await p.click('#dS');
  await p.evaluate(DIVE); let lit = false;
  for (let i = 0; i < 400 && (await tk(p)).overlay !== 'diveDone'; i++) { const s = await tk(p); if (!lit && s.need?.dive && s.clock >= s.need.diveAt) { lit = true; await canvasPng(p, 'dive-ring'); } await p.waitForTimeout(100); }
  ok((await tk(p)).overlay === 'diveDone' && (await saveOf(p)).diveDrill, 'three dive saves complete the drill, and the save keeps it');
  await p.evaluate(() => { window.__tkBot = null; }); await readable(p, 'dive drill done'); await shot(p, 'dive-done');
  await p.click('#vR'); ok(!!(await until(p, (s) => s.overlay === 'drill', 20000)), 'Again: the dive drill card once more');
  await p.click('#dS'); await p.evaluate(DIVE);
  ok(!!(await until(p, (s) => s.overlay === 'diveDone', 90000)), 'and the drill plays again to the end');
  await p.evaluate(() => { window.__tkBot = null; });
  await p.click('#vDL'); ok((await tk(p)).overlay === 'league' && /Done/.test(await p.locator('#vD').innerText()), 'back to the island tour, the drill marked done');
  // week one: the story cards, Jago's portrait, the challenge, the court on Ubin
  await p.click('[data-c="21"]'); ok((await tk(p)).overlay === 'talk' && /Ubin/.test(await p.locator('#box').innerText()), 'week one opens on its story cards');
  ok(/Pulau Ubin/.test(await p.locator('#talkVenue').innerText()), 'the intro card names the court: ' + await p.locator('#talkVenue').innerText());
  let cap = false;
  for (let i = 0; i < 10 && (await tk(p)).overlay === 'talk'; i++) { if (!cap && /Jago/.test(await p.locator('.tk-who').textContent())) { cap = true; ok(await p.locator('.tk-talk img').evaluate((im) => (im.complete ? Promise.resolve() : new Promise((r) => { im.onload = r; im.onerror = r; })).then(() => im.naturalWidth >= 480 && /cap-junglefowl/.test(im.src))), 'Jago speaks with his portrait'); await readable(p, 'week one, the captain'); await shot(p, 's5-captain'); }
    if (await p.locator('#chal').count()) ok(/Dive saves/i.test(await p.locator('#chal').textContent()) && /35 bonus coins/.test(await p.locator('#chal').textContent()), 'the challenge: dive saves, 35 bonus coins');
    await p.click('#tN'); }
  ok(cap, 'the captain had a card');
  const m = await until(p, (s) => s.run, 20000); ok(m && m.venue === 'ubin' && !m.bo3, 'week one is on Ubin, one game to 21');
  ok(await p.locator('#helpDive').isVisible() && /lights up blue/.test(await p.locator('#helpDive').innerText()), 'the help line has the dive save');
  await p.evaluate(BOT, casual); await p.evaluate(DIVE);
  const d = await until(p, (s) => s.drawn.actors && Object.values(s.drawn.actors).some((a) => /-dive$/.test(a || '')), 120000);
  ok(!!d, 'a dive save in the match, the diver drawn in the dive pose'); if (d) { await shot(p, 's5-dive-match'); await canvasPng(p, 's5-dive-canvas'); }
  await readable(p, 'week one match');
  await p.evaluate(() => { window.__tkBot = null; }); await p.keyboard.press('Escape'); await p.waitForTimeout(300); if ((await tk(p)).overlay !== 'pause') await p.keyboard.press('Escape');
  await p.click('#pQ');
  // Quick match: the four island courts, against the island clubs
  await p.click('#mQuick'); ok((await Promise.all(['ubin', 'kusu', 'tekong', 'sentosa'].map((v) => p.locator(`#qv-${v}`).isVisible()))).every(Boolean) && /island club/.test(await p.locator('[data-c="14"]').textContent()) && !(await p.locator('[data-c="17"]').count()), 'Quick match offers the island courts and clubs, the later weeks once their story week opens');
  await readable(p, 'quick with the islands'); await shot(p, 'quick-s5');
  for (const [v, c] of [['ubin', 14], ['kusu', 14], ['tekong', 14], ['sentosa', 14]]) {
    await p.click(`#qv-${v}`); await p.click(`[data-c="${c}"]`); const q = await until(p, (s) => s.run, 20000);
    ok(q && q.venue === v && !q.bo3, `a quick match on ${v}`); await p.waitForTimeout(1200); await readable(p, `${v} court`); await shot(p, `court-${v}`); await canvasPng(p, `court-${v}-canvas`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(300); if ((await tk(p)).overlay !== 'pause') await p.keyboard.press('Escape'); await p.click('#pQ'); await p.click('#mQuick');
  }
  await p.click('#bk');
  // the side panel: Wichien joins (pick him, train him), the diving pads can be bought
  await p.click('#tTeam'); ok(await p.locator('button[data-m="wichien"]').isEnabled(), 'Wichien is in the team list, open');
  await p.click('button[data-m="wichien"]'); ok((await saveOf(p)).mate === 'wichien', 'and can be picked'); await readable(p, 'team with Wichien'); await shot(p, 'team-wichien');
  await p.click('#tKit'); const pads = p.locator('button[data-u="pads"]'); ok(await pads.isEnabled() && /Diving pads/.test(await pads.innerText()), 'the diving pads are on sale');
  await pads.click(); ok((await saveOf(p)).pads === 1, 'and bought, level 1'); await readable(p, 'kit with pads'); await shot(p, 'kit-pads');
  await p.close();
  { const q = await page({ ...s5, beaten: { ...s5.beaten, siamese: false } }, 1);
    await q.click('#tTeam'); ok(await q.locator('#lock-wichien').isVisible() && /invitational/i.test(await q.locator('#lock-wichien').innerText()), 'before the invitational is won: Wichien locked, saying why');
    await q.click('#tKit'); ok(!(await q.locator('button[data-u="pads"]').count()) && /invitational/i.test(await q.locator('[data-u="pads"]').innerText()), 'and the pads locked, saying why');
    await readable(q, 'kit, pads locked'); await shot(q, 'kit-pads-locked');
    await q.click('#mStory'); ok(await q.locator('#s5lock').isVisible(), 'the invitational league says when the island tour opens'); await q.close(); }
  // the final, with weeks 1–3 won: Sentosa, then the finale
  const f = await page({ ...s5, beaten: { ...s5.beaten, junglefowl: true, hawksbill: true, leopardcat: true } }, 4);
  await f.click('#mStory'); await f.click('[data-c="24"]'); for (let i = 0; i < 10 && (await tk(f)).overlay === 'talk'; i++) await f.click('#tN');
  const s0 = await until(f, (s) => s.run, 20000); ok(s0 && s0.venue === 'sentosa', 'the final is on Sentosa');
  await f.evaluate(BOT, good); await f.evaluate(DIVE);
  const r = await until(f, (s) => s.overlay === 'result', 600000);
  if (r) { await readable(f, 'island result'); await shot(f, 's5-result');
    const sheet = await f.locator('#box').innerText(); ok(/Dive saves/.test(sheet), 'the stats sheet has the dive saves row'); }
  if (r && r.us > r.them) {
    await f.click('#rC'); for (let i = 0; i < 10 && (await tk(f)).overlay === 'talk'; i++) await f.click('#tN');
    ok((await tk(f)).overlay === 'islandFinale' && await f.locator('#islandH').isVisible() && await f.locator('#islandImg').evaluate((im) => (im.complete ? Promise.resolve() : new Promise((r) => { im.onload = r; im.onerror = r; })).then(() => im.naturalWidth >= 1152)), 'winning the final plays the island finale');
    await readable(f, 'island finale'); await shot(f, 'island-finale');
    await f.click('#fB'); for (let i = 0; i < 10 && (await tk(f)).overlay === 'talk'; i++) await f.click('#tN');
    ok((await tk(f)).overlay === 'dblock', 'and on to the World Cup invitation and the double-block card');
  } else ok(false, 'good bot lost the island final, the finale untested');
  await f.close();
  // the other three captains and the island intro cards, from a save one week short of each
  for (const [c, n, who, venue] of [[22, ['junglefowl'], 'Sisik', /Kusu/], [23, ['junglefowl', 'hawksbill'], 'Batu', /Tekong hall, low roof|low tin roof/], [24, ['junglefowl', 'hawksbill', 'leopardcat'], 'Merak', /Sentosa/]]) {
    const q = await page({ ...s5, beaten: { ...s5.beaten, ...Object.fromEntries(n.map((x) => [x, true])) } }, 2);
    await q.click('#mStory'); await q.click(`[data-c="${c}"]`); ok((await tk(q)).overlay === 'talk', `week ${c - 20}: its story cards`);
    ok(venue.test(await q.locator('#talkVenue').innerText()), `the intro card names the court: ${await q.locator('#talkVenue').innerText()}`);
    let seen = false;
    for (let i = 0; i < 10 && (await tk(q)).overlay === 'talk'; i++) { if (!seen && (await q.locator('.tk-who').textContent()).includes(who)) { seen = true;
        ok(await q.locator('.tk-talk img').evaluate((im) => (im.complete ? Promise.resolve() : new Promise((r) => { im.onload = r; im.onerror = r; })).then(() => im.naturalWidth >= 480)), `${who} speaks with his portrait`);
        await readable(q, `${who}'s card`); await shot(q, `s5-captain-${c}`); }
      await q.click('#tN'); }
    ok(seen, `${who} had a card`);
    const m = await until(q, (s) => s.run, 20000); await q.waitForTimeout(800); ok(!!m, 'and the match starts'); await readable(q, `week ${c - 20} match`); await shot(q, `s5-match-${c}`);
    await q.close();
  }
  // the dive card's own button: win the invitational final once more on a fresh copy, then Try the dive drill from the card
  const t = await page({ ...s5, beaten: { ...s5.beaten, siamese: false } }, 8);
  await t.click('#mStory'); await t.click('[data-c="20"]'); for (let i = 0; i < 10 && (await tk(t)).overlay === 'talk'; i++) await t.click('#tN');
  await until(t, (s) => s.run, 20000); await t.evaluate(BOT, good);
  const rr = await until(t, (s) => s.overlay === 'result', 600000);
  if (rr && rr.us > rr.them) {
    await t.evaluate(() => { window.__tkBot = null; });
    await t.click('#rC'); for (let i = 0; i < 10 && (await tk(t)).overlay === 'talk'; i++) await t.click('#tN');
    await t.click('#fB'); for (let i = 0; i < 10 && (await tk(t)).overlay === 'talk'; i++) await t.click('#tN');
    ok((await tk(t)).overlay === 'dive', 'the dive card again'); await t.click('#vT');
    ok(!!(await until(t, (s) => s.overlay === 'drill', 20000)) && /Dive drill/.test(await t.locator('.tk-who').textContent()), 'Try the dive drill opens its card');
    await t.click('#dS'); ok(!!(await until(t, (s) => s.run && s.venue === 'home', 15000)), 'and the drill starts at home, not Bangkok');
  } else ok(false, 'good bot lost the invitational final, the dive card button untested');
  await t.close();
}
/* 17. season six (13-12-2026): a save with the island tour won. The World Cup in the league, the double-block drill
   played the way a first-timer would (↑ held and Space a moment after the wide lane turns gold), week one's story cards
   with Daikichi, a double block in the match, the help line, the two halls in Quick match, Batu and the grip gloves in
   the side panel, the final won at OCBC Arena to its finale, the other captains, and the double-block card's own Try
   button */
{
  const S5 = ['monitor', 'otter', 'macaque', 'hornbill', 'mousedeer', 'pangolin', 'gecko', 'monitor2', 'otter2', 'macaque2', 'hornbill2', 'mousedeer2', 'pangolin2', 'gecko2', 'boar', 'colugo', 'heron', 'tarsier', 'tiger', 'orangutan', 'siamese', 'junglefowl', 'hawksbill', 'leopardcat'];
  const s6 = { coins: 400, shoes: 2, shoesOn: 2, knees: 2, tape: 2, ball: 2, sleeves: 2, drink: 2, mate: 'tupai', sunback: true, kuda: true, kudaDrill: true, dive: true, diveDrill: true, beaten: Object.fromEntries([...S5, 'peacock'].map((c) => [c, true])) };
  // a first-timer's double block: hold ↑ and press Space 0.1 s after the wide lane turns gold, never on a called soft drop
  const DBL = () => { const b = window.__tkBot; let k = null; window.__tkBot = () => { b?.(); const s = window.__tk(); if (!s.run || s.overlay || s.replay) return; const t = s.threat;
    if (t && !t.done && !t.jumped && !t.drop && t.dblOpen && k !== t.Ts && s.clock >= t.dblAt + .1) { k = t.Ts; for (const [ty, c] of [['keydown', 'ArrowUp'], ['keydown', 'Space'], ['keyup', 'Space'], ['keyup', 'ArrowUp']]) dispatchEvent(new KeyboardEvent(ty, { code: c })); } }; };
  const p = await page(s6, 1);
  ok(/World Cup at Kallang · Group week 1/.test(await p.locator('main').innerText()), 'the menu points at the World Cup, group week 1');
  await p.click('#mStory'); ok(await p.locator('#s6h').isVisible() && !(await p.locator('#s6lock').count()), 'the league opens on season six');
  ok(await p.locator('[data-c="25"]').isEnabled() && !(await p.locator('[data-c="26"]').isEnabled()), 'week 1 open, week 2 waits for it');
  await readable(p, 'league, season six'); await shot(p, 'league-s6');
  // the double-block drill: its card, Menu, Esc and Leave, then played to the end, then Again
  await p.click('#bD'); const di = await until(p, (s) => s.overlay === 'drill', 20000);
  ok(di && /Double-block drill/.test(await p.locator('.tk-who').textContent()) && !(await p.locator('#dK').count()) && !(await p.locator('.tk-prog').count()), 'the double-block drill card: on its own, no Skip, no progress dots');
  await readable(p, 'double-block drill card'); await shot(p, 'dblock-drill-card');
  await p.click('#dM'); ok((await tk(p)).overlay === 'menu', 'Menu on the drill card goes to the menu');
  await p.click('#mStory'); await p.click('#bD'); await until(p, (s) => s.overlay === 'drill', 20000); await p.click('#dS');
  ok(!!(await until(p, (s) => s.run && s.threat, 15000)), 'Start drill: their spike, a red lane');
  await p.keyboard.press('Escape'); ok(!!(await until(p, (s) => s.overlay === 'pause', 5000)) && /Leave training/.test(await p.locator('#pQ').innerText()), 'Esc pauses the drill');
  await p.click('#pQ'); ok((await tk(p)).overlay === 'menu' && !(await saveOf(p)).dblockDrill, 'Leave training: back to the menu, the drill not done');
  await p.click('#mStory'); await p.click('#bD'); await until(p, (s) => s.overlay === 'drill', 20000); await p.click('#dS');
  await p.evaluate(BOT, casual); await p.evaluate(DBL); let wide = false, pose = false;
  for (let i = 0; i < 600 && (await tk(p)).overlay !== 'dblockDone'; i++) { const s = await tk(p);
    if (!wide && s.threat && s.clock >= s.threat.dblAt) { await p.keyboard.down('ArrowUp'); await p.waitForTimeout(60); await canvasPng(p, 'dblock-lane'); await p.keyboard.up('ArrowUp'); wide = true; }
    if (!pose && Object.values(s.drawn.actors || {}).some((a) => /-dblock$/.test(a || ''))) { pose = true; await canvasPng(p, 'dblock-pose'); await zoom(p, 'dblock-pose-zoom'); }
    await p.waitForTimeout(100); }
  ok((await tk(p)).overlay === 'dblockDone' && (await saveOf(p)).dblockDrill, 'three double blocks complete the drill, and the save keeps it');
  ok(pose, 'the teammate was drawn in the double-block pose');
  await p.evaluate(() => { window.__tkBot = null; }); await readable(p, 'double-block drill done'); await shot(p, 'dblock-done');
  await p.click('#bR'); ok(!!(await until(p, (s) => s.overlay === 'drill', 20000)), 'Again: the drill card once more');
  await p.click('#dS'); await p.evaluate(BOT, casual); await p.evaluate(DBL);
  ok(!!(await until(p, (s) => s.overlay === 'dblockDone', 120000)), 'and the drill plays again to the end');
  await p.evaluate(() => { window.__tkBot = null; });
  await p.click('#bDL'); ok((await tk(p)).overlay === 'league' && /Done/.test(await p.locator('#bD').innerText()), 'back to the World Cup, the drill marked done');
  // week one: the story cards, Daikichi's portrait, the challenge, the hall at Tampines
  await p.click('[data-c="25"]'); ok((await tk(p)).overlay === 'talk' && /Tampines/.test(await p.locator('#box').innerText()), 'week one opens on its story cards');
  ok(/Tampines/.test(await p.locator('#talkVenue').innerText()), 'the intro card names the hall: ' + await p.locator('#talkVenue').innerText());
  let cap = false;
  for (let i = 0; i < 10 && (await tk(p)).overlay === 'talk'; i++) { if (!cap && /Daikichi/.test(await p.locator('.tk-who').textContent())) { cap = true; ok(await p.locator('.tk-talk img').evaluate((im) => (im.complete ? Promise.resolve() : new Promise((r) => { im.onload = r; im.onerror = r; })).then(() => im.naturalWidth >= 480 && /cap-tanuki/.test(im.src))), 'Daikichi speaks with his portrait'); await readable(p, 'week one, the captain'); await shot(p, 's6-captain'); }
    if (await p.locator('#chal').count()) ok(/double block/i.test(await p.locator('#chal').textContent()) && /40 bonus coins/.test(await p.locator('#chal').textContent()), 'the challenge: double blocks, 40 bonus coins');
    if ((await p.locator('.tk-who').textContent()).includes('Batu')) ok(await p.locator('.tk-talk img').evaluate((im) => (im.complete ? Promise.resolve() : new Promise((r) => { im.onload = r; im.onerror = r; })).then(() => im.naturalWidth >= 480 && /cap-leopardcat/.test(im.src))), 'Batu speaks with his portrait');
    await p.click('#tN'); }
  ok(cap, 'the captain had a card');
  const m = await until(p, (s) => s.run, 20000); ok(m && m.venue === 'tampines' && !m.bo3, 'week one is at Tampines, one game to 21');
  ok(await p.locator('#helpDblock').isVisible() && /hold ↑/i.test(await p.locator('#helpDblock').innerText()), 'the help line has the double block');
  await p.evaluate(BOT, casual); await p.evaluate(DBL);
  const d = await until(p, (s) => s.drawn.actors && Object.values(s.drawn.actors).some((a) => /-dblock$/.test(a || '')), 120000);
  ok(!!d, 'a double block in the match, the teammate drawn in its pose'); ok(d && !d.drawn.marker.hit, 'the YOU tag is not under the teammate beside Dora'); if (d) { await shot(p, 's6-dblock-match'); await canvasPng(p, 's6-dblock-canvas'); }
  await readable(p, 'week one match');
  await p.evaluate(() => { window.__tkBot = null; }); await p.keyboard.press('Escape'); await p.waitForTimeout(300); if ((await tk(p)).overlay !== 'pause') await p.keyboard.press('Escape');
  await p.click('#pQ');
  // Quick match: the two halls, against the World Cup sides
  await p.click('#mQuick'); ok((await Promise.all(['tampines', 'ocbc'].map((v) => p.locator(`#qv-${v}`).isVisible()))).every(Boolean) && /World Cup side/.test(await p.locator('[data-c="18"]').textContent()) && !(await p.locator('[data-c="21"]').count()), 'Quick match offers the two halls and the World Cup sides, the later weeks once their story week opens');
  await readable(p, 'quick with the World Cup'); await shot(p, 'quick-s6');
  for (const [v, c] of [['tampines', 18], ['ocbc', 18]]) {
    await p.click(`#qv-${v}`); await p.click(`[data-c="${c}"]`); const q = await until(p, (s) => s.run, 20000);
    ok(q && q.venue === v && !q.bo3, `a quick match at ${v}`); await p.waitForTimeout(1200); await readable(p, `${v} court`); await shot(p, `court-${v}`); await canvasPng(p, `court-${v}-canvas`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(300); if ((await tk(p)).overlay !== 'pause') await p.keyboard.press('Escape'); await p.click('#pQ'); await p.click('#mQuick');
  }
  await p.click('#bk');
  // the side panel: Batu joins (pick him), the grip gloves can be bought
  await p.click('#tTeam'); ok(await p.locator('button[data-m="batu"]').isEnabled(), 'Batu is in the team list, open');
  await p.click('button[data-m="batu"]'); ok((await saveOf(p)).mate === 'batu', 'and can be picked'); await readable(p, 'team with Batu'); await shot(p, 'team-batu');
  await p.click('#tKit'); const gl = p.locator('button[data-u="gloves"]'); ok(await gl.isEnabled() && /Grip gloves/.test(await gl.innerText()), 'the grip gloves are on sale');
  await gl.click(); ok((await saveOf(p)).gloves === 1, 'and bought, level 1'); await readable(p, 'kit with gloves'); await shot(p, 'kit-gloves');
  await p.close();
  { const q = await page({ ...s6, beaten: { ...s6.beaten, peacock: false } }, 1);
    await q.click('#tTeam'); ok(await q.locator('#lock-batu').isVisible() && /island tour/i.test(await q.locator('#lock-batu').innerText()), 'before the island tour is won: Batu locked, saying why');
    await q.click('#tKit'); ok(!(await q.locator('button[data-u="gloves"]').count()) && /island tour/i.test(await q.locator('[data-u="gloves"]').innerText()), 'and the gloves locked, saying why');
    await readable(q, 'kit, gloves locked'); await shot(q, 'kit-gloves-locked');
    ok(!(await q.locator('#helpDblock').count()), 'no double-block help line yet');
    await q.click('#mStory'); ok(await q.locator('#s6lock').isVisible(), 'the island league says when the World Cup opens'); await q.close(); }
  // the final, with weeks 1–3 won: OCBC Arena, then the finale
  const f = await page({ ...s6, mate: 'batu', beaten: { ...s6.beaten, tanuki: true, redpanda: true, waterdeer: true } }, 4);
  await f.click('#mStory'); await f.click('[data-c="28"]'); for (let i = 0; i < 10 && (await tk(f)).overlay === 'talk'; i++) await f.click('#tN');
  const s0 = await until(f, (s) => s.run, 20000); ok(s0 && s0.venue === 'ocbc', 'the final is at OCBC Arena');
  await f.evaluate(BOT, good); await f.evaluate(DBL);
  const r = await until(f, (s) => s.overlay === 'result', 600000);
  if (r) { await readable(f, 'World Cup result'); await shot(f, 's6-result');
    const sheet = await f.locator('#box').innerText(); ok(/Double blocks/.test(sheet), 'the stats sheet has the double blocks row'); }
  if (r && r.us > r.them) {
    await f.click('#rC'); for (let i = 0; i < 10 && (await tk(f)).overlay === 'talk'; i++) await f.click('#tN');
    ok((await tk(f)).overlay === 'worldFinale' && await f.locator('#worldH').isVisible() && await f.locator('#worldImg').evaluate((im) => (im.complete ? Promise.resolve() : new Promise((r) => { im.onload = r; im.onerror = r; })).then(() => im.naturalWidth >= 1152)), 'winning the final plays the World Cup finale');
    await readable(f, 'World Cup finale'); await shot(f, 'world-finale');
    await f.click('#fB'); let hn = false;
    for (let i = 0; i < 10 && (await tk(f)).overlay === 'talk'; i++) { if (!hn && (await f.locator('.tk-who').textContent()).includes('Haneul')) { hn = true; ok(await f.locator('.tk-talk img').evaluate((im) => (im.complete ? Promise.resolve() : new Promise((r) => { im.onload = r; im.onerror = r; })).then(() => im.naturalWidth >= 480 && /cap-waterdeer/.test(im.src))), 'Haneul asks to join, with his portrait'); await readable(f, 'the King\u2019s Cup invitation, Haneul'); await shot(f, 's7-invite-haneul'); } await f.click('#tN'); }
    ok(hn && (await tk(f)).overlay === 'timeout' && await f.locator('#timeoutH').isVisible(), 'then the King\u2019s Cup invitation, with Haneul, and the coach\u2019s timeout card');
    await f.click('#toL'); ok((await tk(f)).overlay === 'league' && await f.locator('#s7h').isVisible() && (await saveOf(f)).kingsTold, 'and on to the King\u2019s Cup league, the invitation remembered');
  } else ok(false, 'good bot lost the World Cup final, the finale untested');
  await f.close();
  // the other three captains and their intro cards, from a save one week short of each
  for (const [c, n, who, venue] of [[26, ['tanuki'], 'Khamba', /Tampines/], [27, ['tanuki', 'redpanda'], 'Haneul', /Tampines/], [28, ['tanuki', 'redpanda', 'waterdeer'], 'Thura', /OCBC Arena/]]) {
    const q = await page({ ...s6, beaten: { ...s6.beaten, ...Object.fromEntries(n.map((x) => [x, true])) } }, 2);
    await q.click('#mStory'); await q.click(`[data-c="${c}"]`); ok((await tk(q)).overlay === 'talk', `week ${c - 24}: its story cards`);
    ok(venue.test(await q.locator('#talkVenue').innerText()), `the intro card names the hall: ${await q.locator('#talkVenue').innerText()}`);
    let seen = false;
    for (let i = 0; i < 10 && (await tk(q)).overlay === 'talk'; i++) { if (!seen && (await q.locator('.tk-who').textContent()).includes(who)) { seen = true;
        ok(await q.locator('.tk-talk img').evaluate((im) => (im.complete ? Promise.resolve() : new Promise((r) => { im.onload = r; im.onerror = r; })).then(() => im.naturalWidth >= 480)), `${who} speaks with his portrait`);
        await readable(q, `${who}'s card`); await shot(q, `s6-captain-${c}`); }
      await q.click('#tN'); }
    ok(seen, `${who} had a card`);
    const m = await until(q, (s) => s.run, 20000); await q.waitForTimeout(800); ok(!!m, 'and the match starts'); await readable(q, `week ${c - 24} match`); await shot(q, `s6-match-${c}`);
    await q.close();
  }
  // the double-block card's own button: win the island final on a fresh copy, then Try the drill from the card
  const t = await page({ ...s6, beaten: { ...s6.beaten, peacock: false } }, 8);
  await t.click('#mStory'); await t.click('[data-c="24"]'); for (let i = 0; i < 10 && (await tk(t)).overlay === 'talk'; i++) await t.click('#tN');
  await until(t, (s) => s.run, 20000); await t.evaluate(BOT, good);
  const rr = await until(t, (s) => s.overlay === 'result', 600000);
  if (rr && rr.us > rr.them) {
    await t.evaluate(() => { window.__tkBot = null; });
    await t.click('#rC'); for (let i = 0; i < 10 && (await tk(t)).overlay === 'talk'; i++) await t.click('#tN');
    await t.click('#fB'); let batu = false;
    for (let i = 0; i < 10 && (await tk(t)).overlay === 'talk'; i++) { if (!batu && (await t.locator('.tk-who').textContent()).includes('Batu')) { batu = true; await readable(t, 'the World Cup invitation, Batu'); await shot(t, 's6-invite-batu'); } await t.click('#tN'); }
    ok(batu, 'the invitation has Batu');
    ok((await tk(t)).overlay === 'dblock' && await t.locator('#dblockH').isVisible(), 'the double-block card'); await readable(t, 'double-block card'); await shot(t, 'dblock-card');
    await t.click('#bT');
    ok(!!(await until(t, (s) => s.overlay === 'drill', 20000)) && /Double-block drill/.test(await t.locator('.tk-who').textContent()), 'Try the double-block drill opens its card');
    await t.click('#dS'); ok(!!(await until(t, (s) => s.run && s.venue === 'home', 15000)), 'and the drill starts at home, not on Sentosa');
  } else ok(false, 'good bot lost the island final, the double-block card button untested');
  await t.close();
}
/* 18. season seven (13-12-2026): a save with the World Cup won before season seven existed. The King's Cup
   invitation and the timeout card on the first league visit (once), week one's story cards with Henning, the timeout
   called with T in the match and with the on-screen button in a quick match, the help line, the Chiang Mai arena and the
   King's Cup sides in Quick match, Haneul picked and trained, the clipboard bought, the locks before the World Cup is
   won, the other captains, and the final won in Chiang Mai to its finale */
{
  const S6 = ['monitor', 'otter', 'macaque', 'hornbill', 'mousedeer', 'pangolin', 'gecko', 'monitor2', 'otter2', 'macaque2', 'hornbill2', 'mousedeer2', 'pangolin2', 'gecko2', 'boar', 'colugo', 'heron', 'tarsier', 'tiger', 'orangutan', 'siamese', 'junglefowl', 'hawksbill', 'leopardcat', 'peacock', 'tanuki', 'redpanda', 'waterdeer'];
  const s7 = { coins: 600, shoes: 2, shoesOn: 2, knees: 2, tape: 2, ball: 2, sleeves: 2, drink: 2, mate: 'tupai', sunback: true, kuda: true, kudaDrill: true, dive: true, diveDrill: true, dblock: true, dblockDrill: true, beaten: Object.fromEntries([...S6, 'sunbear'].map((c) => [c, true])) };
  const DBL = () => { const b = window.__tkBot; let k = null; window.__tkBot = () => { b?.(); const s = window.__tk(); if (!s.run || s.overlay || s.replay) return; const t = s.threat;
    if (t && !t.done && !t.jumped && !t.drop && t.dblOpen && k !== t.Ts && s.clock >= t.dblAt + .1) { k = t.Ts; for (const [ty, c] of [['keydown', 'ArrowUp'], ['keydown', 'Space'], ['keyup', 'Space'], ['keyup', 'ArrowUp']]) dispatchEvent(new KeyboardEvent(ty, { code: c })); } }; };
  const loaded = (q, re) => q.locator('.tk-talk img').evaluate((im, src) => (im.complete ? Promise.resolve() : new Promise((r) => { im.onload = r; im.onerror = r; })).then(() => im.naturalWidth >= 480 && new RegExp(src).test(im.src)), re);
  const p = await page(s7, 1);
  ok(/King’s Cup in Thailand · Week 1/.test(await p.locator('main').innerText()), 'the menu points at the King’s Cup, week 1');
  ok(!/night league/i.test(await p.locator('header').innerText()), 'the header no longer says night league: ' + await p.locator('header').innerText());
  // the first league visit: the invitation, then the timeout card; once only
  await p.click('#mStory'); ok((await tk(p)).overlay === 'talk' && /royal seal/.test(await p.locator('.tk-line').innerText()), 'the first league visit opens on the King’s Cup invitation');
  let hn = false;
  for (let i = 0; i < 10 && (await tk(p)).overlay === 'talk'; i++) { if (!hn && (await p.locator('.tk-who').textContent()).includes('Haneul')) { hn = true; ok(await loaded(p, 'cap-waterdeer'), 'Haneul speaks with his portrait'); } await p.click('#tN'); }
  ok(hn && (await tk(p)).overlay === 'timeout' && await p.locator('#timeoutH').isVisible() && /T/.test(await p.locator('#timeoutHow').innerText()), 'then the coach’s card for the timeout');
  await readable(p, 'timeout card'); await shot(p, 'timeout-card');
  await p.click('#toL'); ok((await tk(p)).overlay === 'league' && await p.locator('#s7h').isVisible() && !(await p.locator('#s7lock').count()), 'To the King’s Cup: the league opens on season seven');
  ok(await p.locator('[data-c="29"]').isEnabled() && !(await p.locator('[data-c="30"]').isEnabled()), 'week 1 open, week 2 waits for it');
  ok((await saveOf(p)).kingsTold, 'the save remembers the invitation'); await readable(p, 'league, season seven'); await shot(p, 'league-s7');
  await p.click('#bk'); await p.click('#mStory'); ok((await tk(p)).overlay === 'league', 'the next visit goes straight to the league');
  await p.click('#tD'); ok((await tk(p)).overlay === 'timeout', 'the timeout card can be read again from the league'); await p.click('#toL');
  // week one: the story cards, Henning's portrait, the challenge, the Bangkok hall
  await p.click('[data-c="29"]'); ok((await tk(p)).overlay === 'talk' && /Bangkok/.test(await p.locator('#talkVenue').innerText()), 'week one opens on its story cards, in the Bangkok hall: ' + await p.locator('#talkVenue').innerText());
  let cap = false;
  for (let i = 0; i < 10 && (await tk(p)).overlay === 'talk'; i++) { if (!cap && /Henning/.test(await p.locator('.tk-who').textContent())) { cap = true; ok(await loaded(p, 'cap-hedgehog'), 'Henning speaks with his portrait'); await readable(p, 'week one, the captain'); await shot(p, 's7-captain'); }
    if (await p.locator('#chal').count()) ok(/16 touches/.test(await p.locator('#chal').textContent()) && /45 bonus coins/.test(await p.locator('#chal').textContent()), 'the challenge: a 16-touch rally, 45 bonus coins');
    await p.click('#tN'); }
  ok(cap, 'the captain had a card');
  const m = await until(p, (s) => s.run, 20000); ok(m && m.venue === 'bangkok' && !m.bo3 && m.to?.open && !m.to.used, 'week one is in Bangkok, one game to 21, the timeout ready');
  ok(/King’s Cup/i.test(await p.locator('#bugVenue').innerText()) && /King’s Cup/i.test(await p.locator('header').innerText()), 'the scorebug and header say King’s Cup');
  ok(await p.locator('#helpTimeout').isVisible() && /T/.test(await p.locator('#helpTimeout').innerText()), 'the help line has the timeout');
  ok(await p.locator('#toBtn').isEnabled() && /Timeout/i.test(await p.locator('#toBtn').innerText()) && (await p.locator('#toBtn').boundingBox()).x > (await p.locator('#tick').locator('..').boundingBox()).x, 'the Timeout button sits at the top right');
  await p.evaluate(BOT, casual); await until(p, (s) => s.us + s.them >= 2, 60000);
  // the page ignores T while a point's replay plays, so wait for live play first (and try again if a replay began in between)
  await p.focus('#stage'); let t1 = null;
  for (let i = 0; i < 6 && !t1; i++) { await until(p, (s) => !s.replay && s.run && !s.paused && s.overlay === '', 60000); await p.keyboard.press('KeyT'); t1 = await until(p, (s) => s.to.used, 1500); }
  ok(t1 && t1.to.left === 3, 'T calls the timeout: three rallies'); await p.waitForTimeout(150);
  ok((await tk(p)).paused && await p.locator('[data-plan]').count() === 4, 'timeout freezes play for the tactics board');
  await p.click('[data-plan="cover"]'); await until(p, (s) => !s.paused && !s.replay, 10000); await p.waitForTimeout(150);
  ok(await p.locator('#toBtn').isDisabled() && /Defend deep · 3 rallies left/i.test(await p.locator('#toBtn').innerText()), 'choosing a plan resumes play, and the button names it and counts the rallies: ' + await p.locator('#toBtn').innerText());
  ok(/Timeout/i.test(await p.locator('#tick').innerText()), 'the coach talks on the ticker: ' + await p.locator('#tick').innerText());
  await readable(p, 'timeout in a match'); await shot(p, 's7-timeout');
  const t2 = await until(p, (s) => s.to.left === 0 || !s.run, 120000); ok(t2 && t2.to.used, 'it runs out after its rallies');
  if (t2?.run) { await until(p, (s) => !s.replay && s.overlay === '', 20000); await p.waitForTimeout(400); ok(/Timeout used/i.test(await p.locator('#toBtn').innerText()), 'and the button says it is used'); await p.keyboard.press('KeyT'); ok((await tk(p)).to.left === 0, 'T again does nothing'); }
  await p.evaluate(() => { window.__tkBot = null; }); await p.keyboard.press('Escape'); await p.waitForTimeout(300); if ((await tk(p)).overlay !== 'pause') await p.keyboard.press('Escape');
  await p.click('#pQ');
  // Quick match: the Chiang Mai arena and the King's Cup sides; the button calls the timeout
  await p.click('#mQuick'); ok(await p.locator('#qv-chiangmai').isVisible() && /King’s Cup side/.test(await p.locator('[data-c="22"]').textContent()) && !(await p.locator('[data-c="23"]').count()) && /World Cup side/.test(await p.locator('[data-c="21"]').textContent()), 'Quick match offers the Chiang Mai arena, the King’s Cup week open so far, and every World Cup side');
  await readable(p, 'quick with the King’s Cup'); await shot(p, 'quick-s7');
  await p.click('#qv-chiangmai'); await p.click('[data-c="22"]'); const q = await until(p, (s) => s.run, 20000);
  ok(q && q.venue === 'chiangmai' && !q.bo3 && q.to?.open, 'a quick match in Chiang Mai, the timeout ready'); await p.waitForTimeout(1200); await readable(p, 'chiangmai court'); await shot(p, 'court-chiangmai'); await canvasPng(p, 'court-chiangmai-canvas');
  await p.click('#toBtn'); const t3 = await until(p, (s) => s.to.used, 3000); ok(t3 && t3.to.left === 3, 'the on-screen button calls it too');
  await p.click('[data-plan="fast"]');
  await p.keyboard.press('Space'); await p.waitForTimeout(300); ok((await tk(p)).overlay !== 'pause', 'the keys still play after the click');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300); if ((await tk(p)).overlay !== 'pause') await p.keyboard.press('Escape'); await p.click('#pQ');
  // the side panel: Haneul joins (pick and train him), the clipboard can be bought
  await p.click('#tTeam'); ok(await p.locator('button[data-m="haneul"]').isEnabled(), 'Haneul is in the team list, open');
  await p.click('button[data-m="haneul"]'); ok((await saveOf(p)).mate === 'haneul', 'and can be picked');
  await p.click('button[data-t="haneul"]'); ok((await saveOf(p)).train?.haneul === 1, 'and trained, level 1'); await readable(p, 'team with Haneul'); await shot(p, 'team-haneul');
  await p.click('#tKit'); const cb = p.locator('button[data-u="clipboard"]'); ok(await cb.isEnabled() && /clipboard/i.test(await cb.innerText()), 'the coach’s clipboard is on sale');
  await cb.click(); ok((await saveOf(p)).clipboard === 1, 'and bought, level 1'); await readable(p, 'kit with clipboard'); await shot(p, 'kit-clipboard');
  await p.close();
  { const l = await page({ ...s7, beaten: { ...s7.beaten, sunbear: false } }, 1);
    await l.click('#tTeam'); ok(await l.locator('#lock-haneul').isVisible() && /World Cup/i.test(await l.locator('#lock-haneul').innerText()), 'before the World Cup is won: Haneul locked, saying why');
    await l.click('#tKit'); ok(!(await l.locator('button[data-u="clipboard"]').count()) && /World Cup/i.test(await l.locator('[data-u="clipboard"]').innerText()), 'and the clipboard locked, saying why');
    await readable(l, 'kit, clipboard locked'); ok(!(await l.locator('#helpTimeout').count()), 'no timeout help line yet');
    await l.click('#mStory'); ok(await l.locator('#s7lock').isVisible(), 'the World Cup league says when the King’s Cup opens');
    await l.click('[data-c="25"]'); for (let i = 0; i < 10 && (await tk(l)).overlay === 'talk'; i++) await l.click('#tN');
    const w = await until(l, (s) => s.run, 20000); ok(w && !w.to.open && !(await l.locator('#toBtn').count()), 'no timeout in a World Cup match'); await l.close(); }
  // the final, with weeks 1–3 won: Chiang Mai, Haneul on court, then the finale
  const f = await page({ ...s7, kingsTold: true, mate: 'haneul', beaten: { ...s7.beaten, hedgehog: true, snowleopard: true, persian: true } }, 4);
  await f.click('#mStory'); await f.click('[data-c="32"]'); for (let i = 0; i < 10 && (await tk(f)).overlay === 'talk'; i++) await f.click('#tN');
  const s0 = await until(f, (s) => s.run, 20000); ok(s0 && s0.venue === 'chiangmai', 'the final is in Chiang Mai');
  await f.evaluate(BOT, good); await f.evaluate(DBL);
  const hp = new Set(); const r = await (async () => { const t = Date.now(); for (;;) { const s = await tk(f); for (const a of Object.values(s.drawn?.actors || {})) if (/^haneul-/.test(a || '')) hp.add(a.split('-')[1]); if (s.overlay === 'result' || Date.now() - t > 600000) return s.overlay === 'result' ? s : null; await f.waitForTimeout(100); } })();
  ok(hp.size >= 6, 'Haneul is drawn on court in his own poses: ' + [...hp].join(' '));
  if (r) { await readable(f, 'King’s Cup result'); await shot(f, 's7-result'); }
  if (r && r.us > r.them) {
    await f.click('#rC'); for (let i = 0; i < 10 && (await tk(f)).overlay === 'talk'; i++) await f.click('#tN');
    ok((await tk(f)).overlay === 'kingsFinale' && await f.locator('#kingsH').isVisible() && await f.locator('#kingsImg').evaluate((im) => (im.complete ? Promise.resolve() : new Promise((r) => { im.onload = r; im.onerror = r; })).then(() => im.naturalWidth >= 1152)), 'winning the final plays the King’s Cup finale');
    await readable(f, 'King’s Cup finale'); await shot(f, 'kings-finale');
    await f.click('#fB'); let hg = false;
    for (let i = 0; i < 10 && (await tk(f)).overlay === 'talk'; i++) { if (!hg && (await f.locator('.tk-who').textContent()).includes('Henning')) { hg = true; ok(await loaded(f, 'cap-hedgehog'), 'Henning speaks with his portrait'); } await f.click('#tN'); }
    ok(hg && (await tk(f)).overlay === 'feint' && await f.locator('#feintH').isVisible(), 'then the SEA Games call-up, with Henning, and the coach\u2019s feint card');
    await f.click('#fL'); ok((await tk(f)).overlay === 'league' && await f.locator('#s8h').isVisible() && (await saveOf(f)).seaTold, 'and on to the SEA Games league, the call-up remembered');
    await f.click('#bk'); ok(/SEA Games in Singapore · Group week 1/.test(await f.locator('#mStory').innerText()), 'the menu points at the SEA Games');
  } else ok(false, 'good bot lost the King’s Cup final, the finale untested');
  await f.close();
  // the other three captains and their intro cards, from a save one week short of each
  for (const [c, n, who, venue, img] of [[30, ['hedgehog'], 'Tenzing', /Bangkok/, 'cap-snowleopard'], [31, ['hedgehog', 'snowleopard'], 'Dariush', /Bangkok/, 'cap-persian'], [32, ['hedgehog', 'snowleopard', 'persian'], 'Phlai Kham', /Chiang Mai/, 'cap-elephant']]) {
    const q = await page({ ...s7, kingsTold: true, beaten: { ...s7.beaten, ...Object.fromEntries(n.map((x) => [x, true])) } }, 2);
    await q.click('#mStory'); await q.click(`[data-c="${c}"]`); ok((await tk(q)).overlay === 'talk', `week ${c - 28}: its story cards`);
    ok(venue.test(await q.locator('#talkVenue').innerText()), `the intro card names the hall: ${await q.locator('#talkVenue').innerText()}`);
    let seen = false;
    for (let i = 0; i < 10 && (await tk(q)).overlay === 'talk'; i++) { if (!seen && (await q.locator('.tk-who').textContent()).includes(who)) { seen = true;
        ok(await loaded(q, img), `${who} speaks with his portrait`); await readable(q, `${who}'s card`); await shot(q, `s7-captain-${c}`); }
      await q.click('#tN'); }
    ok(seen, `${who} had a card`);
    const m = await until(q, (s) => s.run, 20000); await q.waitForTimeout(800); ok(!!m, 'and the match starts'); await readable(q, `week ${c - 28} match`); await shot(q, `s7-match-${c}`);
    await q.close();
  }
}
/* 19. season eight (13-12-2026): a save with the King's Cup won before season eight existed. The SEA Games call-up
   and the feint card on the first league visit (once), the feint drill played the way a first-timer would (Space, then
   the other arrow once the blocker is seen in the air), week one's story cards with Minh, the feint in the match, the help
   line, the Expo hall and the National Stadium with the SEA Games sides in Quick match, Henning picked and trained, the
   Oakleys bought, the locks before the King's Cup is won, the other captains, and the final won in the National Stadium
   to its finale */
{
  const S7 = ['monitor', 'otter', 'macaque', 'hornbill', 'mousedeer', 'pangolin', 'gecko', 'monitor2', 'otter2', 'macaque2', 'hornbill2', 'mousedeer2', 'pangolin2', 'gecko2', 'boar', 'colugo', 'heron', 'tarsier', 'tiger', 'orangutan', 'siamese', 'junglefowl', 'hawksbill', 'leopardcat', 'peacock', 'tanuki', 'redpanda', 'waterdeer', 'sunbear', 'hedgehog', 'snowleopard', 'persian'];
  const s8 = { coins: 700, shoes: 2, shoesOn: 2, knees: 2, tape: 2, ball: 2, sleeves: 2, drink: 2, mate: 'tupai', sunback: true, kuda: true, kudaDrill: true, dive: true, diveDrill: true, dblock: true, dblockDrill: true, timeout: true, kingsTold: true, beaten: Object.fromEntries([...S7, 'elephant'].map((c) => [c, true])) };
  const DBL = () => { const b = window.__tkBot; let k = null; window.__tkBot = () => { b?.(); const s = window.__tk(); if (!s.run || s.overlay || s.replay) return; const t = s.threat;
    if (t && !t.done && !t.jumped && !t.drop && t.dblOpen && k !== t.Ts && s.clock >= t.dblAt + .1) { k = t.Ts; for (const [ty, c] of [['keydown', 'ArrowUp'], ['keydown', 'Space'], ['keyup', 'Space'], ['keyup', 'ArrowUp']]) dispatchEvent(new KeyboardEvent(ty, { code: c })); } }; };
  // a first-timer's feint: once their blocker is seen in the air (0.3 s after he commits), a fresh tap of the arrow for
  // another lane: a key let go first, so the tap is new even if the bot was holding it to run
  const FEINT = (react = .3) => { const b = window.__tkBot; let k = null; window.__tkBot = () => { b?.(); const s = window.__tk(); if (!s.run || s.overlay || s.replay) return; const n = s.need;
    if (n && n.kind === 'spike' && n.cmt && n.feint == null && s.feintOpen && k !== n.Tc && s.clock >= n.cmt.at + react) { k = n.Tc; const c = n.cmt.ax < 0 ? 'ArrowRight' : n.cmt.ax > 0 ? 'ArrowLeft' : (Math.random() < .5 ? 'ArrowLeft' : 'ArrowRight');
      for (const [ty, x] of [['keyup', c], ['keydown', c], ['keyup', c]]) dispatchEvent(new KeyboardEvent(ty, { code: x })); } }; };
  const loaded = (q, re) => q.locator('.tk-talk img').evaluate((im, src) => (im.complete ? Promise.resolve() : new Promise((r) => { im.onload = r; im.onerror = r; })).then(() => im.naturalWidth >= 480 && new RegExp(src).test(im.src)), re);
  const p = await page(s8, 1);
  ok(/SEA Games in Singapore · Group week 1/.test(await p.locator('main').innerText()), 'the menu points at the SEA Games, group week 1');
  // the first league visit: the call-up, then the feint card; once only
  await p.click('#mStory'); ok((await tk(p)).overlay === 'talk' && /SEA Games/.test(await p.locator('.tk-line').innerText()), 'the first league visit opens on the SEA Games call-up');
  let hg = false;
  for (let i = 0; i < 10 && (await tk(p)).overlay === 'talk'; i++) { if (!hg && (await p.locator('.tk-who').textContent()).includes('Henning')) { hg = true; ok(await loaded(p, 'cap-hedgehog'), 'Henning speaks with his portrait'); await readable(p, 'call-up, Henning'); } await p.click('#tN'); }
  ok(hg && (await tk(p)).overlay === 'feint' && await p.locator('#feintH').isVisible() && /other arrow/.test(await p.locator('#box').innerText()), 'then the coach’s card for the feint');
  await readable(p, 'feint card'); await shot(p, 'feint-card');
  await p.click('#fL'); ok((await tk(p)).overlay === 'league' && await p.locator('#s8h').isVisible() && !(await p.locator('#s8lock').count()), 'To the SEA Games: the league opens on season eight');
  ok(await p.locator('[data-c="33"]').isEnabled() && !(await p.locator('[data-c="34"]').isEnabled()), 'week 1 open, week 2 waits for it');
  ok((await saveOf(p)).seaTold, 'the save remembers the call-up'); await readable(p, 'league, season eight'); await shot(p, 'league-s8');
  await p.click('#bk'); await p.click('#mStory'); ok((await tk(p)).overlay === 'league', 'the next visit goes straight to the league');
  await p.click('#fC'); ok((await tk(p)).overlay === 'feint', 'the feint card can be read again from the league'); await p.click('#fL');
  // the feint drill: its card, Menu, then played to the end by a first-timer, then Again
  await p.click('#fD'); const di = await until(p, (s) => s.overlay === 'drill', 20000);
  ok(di && /Feint drill/.test(await p.locator('.tk-who').textContent()) && !(await p.locator('#dK').count()) && !(await p.locator('.tk-prog').count()), 'the feint drill card: on its own, no Skip, no progress dots');
  await readable(p, 'feint drill card'); await shot(p, 'feint-drill-card');
  await p.click('#dM'); ok((await tk(p)).overlay === 'menu', 'Menu on the drill card goes to the menu');
  await p.click('#mStory'); await p.click('#fD'); await until(p, (s) => s.overlay === 'drill', 20000); await p.click('#dS');
  await p.evaluate(BOT, casual); await p.evaluate(FEINT); let cue = false, pose = false;
  for (let i = 0; i < 900 && (await tk(p)).overlay !== 'feintDone'; i++) { const s = await tk(p);
    if (!cue && s.need?.cmt && s.need.feint == null) { cue = true; await canvasPng(p, 'feint-cue'); await zoom(p, 'feint-cue-zoom'); }
    if (!pose && Object.values(s.drawn?.actors || {}).some((a) => /^dora.*-feint$/.test(a || ''))) { pose = true; await canvasPng(p, 'feint-pose'); await zoom(p, 'feint-pose-zoom'); }
    await p.waitForTimeout(80); }
  ok((await tk(p)).overlay === 'feintDone' && (await saveOf(p)).feintDrill, 'three feints complete the drill, and the save keeps it');
  ok(cue, 'their blocker committed, and the cue was up'); ok(pose, 'Dora was drawn in the feint pose');
  await p.evaluate(() => { window.__tkBot = null; }); await readable(p, 'feint drill done'); await shot(p, 'feint-done');
  await p.click('#fR'); ok(!!(await until(p, (s) => s.overlay === 'drill', 20000)), 'Again: the drill card once more');
  await p.click('#dS'); await p.evaluate(BOT, casual); await p.evaluate(FEINT);
  ok(!!(await until(p, (s) => s.overlay === 'feintDone', 180000)), 'and the drill plays again to the end');
  await p.evaluate(() => { window.__tkBot = null; });
  await p.click('#fDL'); ok((await tk(p)).overlay === 'league' && /Done/.test(await p.locator('#fD').innerText()), 'back to the SEA Games, the drill marked done');
  // week one: the story cards, Minh's portrait, the challenge, the Expo hall
  await p.click('[data-c="33"]'); ok((await tk(p)).overlay === 'talk' && /Expo/.test(await p.locator('#talkVenue').innerText()), 'week one opens on its story cards, at Singapore Expo: ' + await p.locator('#talkVenue').innerText());
  let cap = false;
  for (let i = 0; i < 10 && (await tk(p)).overlay === 'talk'; i++) { if (!cap && /Minh/.test(await p.locator('.tk-who').textContent())) { cap = true; ok(await loaded(p, 'cap-saola'), 'Minh speaks with his portrait'); await readable(p, 'week one, the captain'); await shot(p, 's8-captain'); }
    if (await p.locator('#chal').count()) ok(/4 feints/.test(await p.locator('#chal').textContent()) && /50 bonus coins/.test(await p.locator('#chal').textContent()), 'the challenge: 4 feints, 50 bonus coins');
    await p.click('#tN'); }
  ok(cap, 'the captain had a card');
  const m = await until(p, (s) => s.run, 20000); ok(m && m.venue === 'expo' && !m.bo3 && m.feintOpen && m.commitOpen, 'week one is at the Expo, one game to 21, their blockers commit and the feint is open');
  ok(/SEA Games/i.test(await p.locator('#bugVenue').innerText()) && /SEA Games/.test(await p.locator('header').innerText()), 'the scorebug and header say SEA Games');
  ok(await p.locator('#helpFeint').isVisible() && /other arrow/.test(await p.locator('#helpFeint').innerText()), 'the help line has the feint');
  await p.evaluate(BOT, casual); await p.evaluate(FEINT); let taught = false, fe = false;
  for (let i = 0; i < 1500 && (!taught || !fe); i++) { const s = await tk(p); if (!s.run && s.overlay) break;
    if (!taught && /New: the feint/.test(await p.locator('#tick').innerText().catch(() => ''))) { taught = true; await readable(p, 'feint taught on the ticker'); await shot(p, 's8-feint-ticker'); }
    if (!fe && s.need?.feint != null) { fe = true; await canvasPng(p, 's8-feint-match'); }
    await p.waitForTimeout(100); }
  ok(taught, 'the ticker teaches the feint the first time their blocker commits'); ok(fe && (await saveOf(p)).feint, 'a feint played in the match, and the save remembers');
  await p.evaluate(() => { window.__tkBot = null; }); await p.keyboard.press('Escape'); await p.waitForTimeout(300); if ((await tk(p)).overlay !== 'pause') await p.keyboard.press('Escape');
  await p.click('#pQ');
  // Quick match: the Expo hall, the National Stadium and the SEA Games sides
  await p.click('#mQuick'); ok(await p.locator('#qv-expo').isVisible() && await p.locator('#qv-national').isVisible() && /SEA Games side/.test(await p.locator('[data-c="26"]').textContent()) && !(await p.locator('[data-c="27"]').count()) && /King’s Cup side/.test(await p.locator('[data-c="25"]').textContent()), 'Quick match offers the Expo hall, the National Stadium and the SEA Games week 1 side');
  await readable(p, 'quick with the SEA Games'); await shot(p, 'quick-s8');
  for (const v of ['expo', 'national']) {
    await p.click(`#qv-${v}`); await p.click('[data-c="26"]'); const q = await until(p, (s) => s.run, 20000);
    ok(q && q.venue === v && !q.bo3 && q.commitOpen, `a quick match at ${v}, the blockers committing`); await p.waitForTimeout(1200); await readable(p, `${v} court`); await shot(p, `court-${v}`); await canvasPng(p, `court-${v}-canvas`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(300); if ((await tk(p)).overlay !== 'pause') await p.keyboard.press('Escape'); await p.click('#pQ'); if (v === 'expo') await p.click('#mQuick'); }
  // the side panel: Henning joins (pick and train him), the Oakleys can be bought
  await p.click('#tTeam'); ok(await p.locator('button[data-m="henning"]').isEnabled(), 'Henning is in the team list, open');
  await p.click('button[data-m="henning"]'); ok((await saveOf(p)).mate === 'henning', 'and can be picked');
  await p.click('button[data-t="henning"]'); ok((await saveOf(p)).train?.henning === 1, 'and trained, level 1'); await readable(p, 'team with Henning'); await shot(p, 'team-henning');
  ok(/gaps/.test(await p.locator('button[data-m="henning"]').innerText()), 'his card says what he does: ' + (await p.locator('button[data-m="henning"]').innerText()).slice(0, 160));
  await p.click('#tKit'); const ok8 = p.locator('button[data-u="oakley"]'); ok(await ok8.isEnabled() && /Oakley/.test(await ok8.innerText()), 'the Oakleys are on sale');
  await ok8.click(); ok((await saveOf(p)).oakley === 1, 'and bought, level 1'); await readable(p, 'kit with the Oakleys'); await shot(p, 'kit-oakley');
  await p.close();
  { const l = await page({ ...s8, beaten: { ...s8.beaten, elephant: false } }, 1);
    await l.click('#tTeam'); ok(await l.locator('#lock-henning').isVisible() && /King’s Cup/i.test(await l.locator('#lock-henning').innerText()), 'before the King’s Cup is won: Henning locked, saying why');
    await l.click('#tKit'); ok(!(await l.locator('button[data-u="oakley"]').count()) && /King’s Cup/i.test(await l.locator('[data-u="oakley"]').innerText()), 'and the Oakleys locked, saying why');
    await readable(l, 'kit, Oakleys locked'); ok(!(await l.locator('#helpFeint').count()), 'no feint help line yet');
    await l.click('#mStory'); ok(await l.locator('#s8lock').isVisible(), 'the King’s Cup league says when the SEA Games open');
    await l.click('[data-c="32"]'); for (let i = 0; i < 10 && (await tk(l)).overlay === 'talk'; i++) await l.click('#tN');
    const w = await until(l, (s) => s.run, 20000); ok(w && !w.feintOpen && !w.commitOpen, 'no feint and no early blockers in a King’s Cup match'); await l.close(); }
  // the final, with weeks 1–3 won: the National Stadium, Henning on court, then the finale
  const f = await page({ ...s8, seaTold: true, feint: true, mate: 'henning', beaten: { ...s8.beaten, saola: true, komodo: true, douc: true } }, 4);
  await f.click('#mStory'); await f.click('[data-c="36"]'); for (let i = 0; i < 10 && (await tk(f)).overlay === 'talk'; i++) await f.click('#tN');
  const s0 = await until(f, (s) => s.run, 20000); ok(s0 && s0.venue === 'national', 'the final is in the National Stadium');
  await f.evaluate(BOT, good); await f.evaluate(DBL); await f.evaluate(FEINT, .2);
  const hp = new Set(); const r = await (async () => { const t = Date.now(); for (;;) { const s = await tk(f); for (const a of Object.values(s.drawn?.actors || {})) if (/^henning-/.test(a || '')) hp.add(a.split('-')[1]); if (s.overlay === 'result' || Date.now() - t > 600000) return s.overlay === 'result' ? s : null; await f.waitForTimeout(150); } })();
  ok(hp.size >= 6, 'Henning is drawn on court in his own poses: ' + [...hp].join(' '));
  if (r) { await readable(f, 'SEA Games result'); await shot(f, 's8-result'); }
  if (r && r.us > r.them) {
    await f.click('#rC'); for (let i = 0; i < 10 && (await tk(f)).overlay === 'talk'; i++) await f.click('#tN');
    ok((await tk(f)).overlay === 'seaFinale' && await f.locator('#seaH').isVisible() && await f.locator('#seaImg').evaluate((im) => (im.complete ? Promise.resolve() : new Promise((r) => { im.onload = r; im.onerror = r; })).then(() => im.naturalWidth >= 1152)), 'winning the final plays the SEA Games finale');
    await readable(f, 'SEA Games finale'); await shot(f, 'sea-finale');
    await f.click('#fB'); ok((await tk(f)).overlay === 'talk' && /Asian Games/.test(await f.locator('.tk-line').innerText()), 'Continue: the call-up to the Asian Games (season nine)');
    for (let i = 0; i < 10 && (await tk(f)).overlay === 'talk'; i++) await f.click('#tN');
    ok((await tk(f)).overlay === 'bench', 'then the coach’s bench card'); await f.click('#sL'); ok((await tk(f)).overlay === 'league', 'and on to the league');
    await f.click('#bk'); ok(/Asian Games/.test(await f.locator('#mStory').innerText()), 'the menu points at the Asian Games');
  } else ok(false, 'good bot lost the SEA Games final, the finale untested');
  await f.close();
  // the other three captains and their intro cards, from a save one week short of each
  for (const [c, n, who, venue, img] of [[34, ['saola'], 'Bima', /Expo/, 'cap-komodo'], [35, ['saola', 'komodo'], 'Khamla', /Expo/, 'cap-douc'], [36, ['saola', 'komodo', 'douc'], 'Awang', /National Stadium/, 'cap-gaur']]) {
    const q = await page({ ...s8, seaTold: true, beaten: { ...s8.beaten, ...Object.fromEntries(n.map((x) => [x, true])) } }, 2);
    await q.click('#mStory'); await q.click(`[data-c="${c}"]`); ok((await tk(q)).overlay === 'talk', `week ${c - 32}: its story cards`);
    ok(venue.test(await q.locator('#talkVenue').innerText()), `the intro card names the hall: ${await q.locator('#talkVenue').innerText()}`);
    let seen = false;
    for (let i = 0; i < 10 && (await tk(q)).overlay === 'talk'; i++) { if (!seen && (await q.locator('.tk-who').textContent()).includes(who)) { seen = true;
        ok(await loaded(q, img), `${who} speaks with his portrait`); await readable(q, `${who}'s card`); await shot(q, `s8-captain-${c}`); }
      await q.click('#tN'); }
    ok(seen, `${who} had a card`);
    const m = await until(q, (s) => s.run, 20000); await q.waitForTimeout(800); ok(!!m, 'and the match starts'); await readable(q, `week ${c - 32} match`); await shot(q, `s8-match-${c}`);
    await q.close();
  }
}
/* 14. the side-grade shoes (11-12-2026): with a champion's save, buy Nanyang, Adidas and Vans, wear each and see
   Dora and Enzo in its look on court, swap back to Mizuno for free; every shop card shows its numbers, readably */
{
  const champ = { coins: 2000, shoes: 2, shoesOn: 2, beaten: Object.fromEntries(['monitor', 'otter', 'macaque', 'hornbill', 'mousedeer', 'pangolin', 'gecko'].map((c) => [c, true])) };
  const p = await page(champ, 2);
  await p.click('#tKit'); await readable(p, 'kit with side pairs'); await shot(p, 'kit-sidepairs');
  // every shoe card: speed and jump pips, the side pairs' trait, Dora in its look, and text that contrasts with the card
  await p.evaluate(() => Promise.all([...document.querySelectorAll('[data-s] img')].map((im) => im.complete ? 0 : new Promise((r) => { im.addEventListener('load', r); im.addEventListener('error', r); setTimeout(r, 8000); }))));   // the pictures load first
  const cards = await p.evaluate(() => [...document.querySelectorAll('[data-s]')].map((c) => ({ i: +c.dataset.s, rows: [...c.querySelectorAll('.tk-stat b')].map((b) => b.textContent), pips: c.querySelectorAll('.tk-pips i').length, look: c.querySelector('.tk-look img')?.naturalWidth || 0, shoe: c.querySelector('img')?.naturalWidth || 0 })));
  ok(cards.length === 6 && cards.every((c) => c.rows[0] === 'Speed' && c.rows[1] === 'Jump' && c.pips === 8 && c.look > 100 && c.shoe > 100), 'six pairs, each with speed and jump bars, its painting and Dora in its look');
  ok(cards[3].rows[2] === 'Perfect spot' && cards[4].rows[2] === 'Block' && cards[5].rows[2] === 'Rivals dig' && cards.slice(0, 3).every((c) => c.rows.length === 2), 'each side pair shows its own trait');
  const contrast = () => p.evaluate(() => {
    const rgb = (c) => (c.match(/[\d.]+/g) || []).map(Number), lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
    const bg = (el) => { for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length === 3 || c[3] > .5) return c.slice(0, 3); } return [12, 35, 28]; };
    const out = [];
    for (const el of document.querySelectorAll('[data-s] *')) {
      if (![...el.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim())) continue;
      let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity;
      const a = lum(rgb(getComputedStyle(el).color)), z = lum(bg(el)), r = (Math.max(a, z) + .05) / (Math.min(a, z) + .05);
      const need = op < 1 ? 3 : 4.5;   // a greyed (locked or disabled) card needs 3:1
      if (r < need) out.push(`"${el.textContent.trim().slice(0, 24)}" ${r.toFixed(1)}:1`);
    }
    return out;
  });
  let bad = await contrast(); ok(!bad.length, 'every shoe card text has contrast ' + bad.join('; '));
  const rally = async (look, f) => {
    await p.click('#mQuick'); await p.click('[data-c="1"]'); await until(p, (s) => s.run, 15000);
    await p.evaluate(BOT, good);
    const s = await until(p, (s) => s.run && !s.replay && s.rally >= 2 && /-(run|kick|set|spike)/.test(s.drawn.actors.dora || ''), 60000);
    await p.evaluate(() => { window.__tkBot = null; });
    if (SHOTS) { await shot(p, f); await zoom(p, f + '-zoom'); await canvasPng(p, f + '-canvas'); }
    const d = (await tk(p)).drawn;
    ok(!!s && d.actors.dora.startsWith(`dora-${look}-`), `${look}: Dora is drawn as ${d.actors.dora}`);
    ok(d.actors.enzo.startsWith(`enzo-${look}-`), `and Enzo as ${d.actors.enzo}`);
    ok((await tk(p)).look === look, `the snapshot says ${look}`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    if ((await tk(p)).overlay !== 'pause') await p.keyboard.press('Escape');
    await p.click('#pQ'); await p.click('#tKit');
  };
  let coins = 2000;   // a quit quick match keeps its points' coins, so each check counts from the save just before it
  for (const [i, look, cost] of [[3, 'nanyang', 80], [4, 'adidas', 110], [5, 'vans', 110]]) {
    ok(/Buy · \d+ coins/.test(await p.locator(`[data-s="${i}"]`).innerText()), `${look}: on sale`);
    coins = (await saveOf(p)).coins - cost; await p.click(`[data-s="${i}"]`); const s = await saveOf(p);
    ok(s.shoesOn === i && s.coins === coins && s.pairs.includes(look) && s.shoes === 2, `buy ${look} for ${cost} and wear it (coins ${s.coins}, pairs ${s.pairs})`);
    ok(/Wearing/.test(await p.locator(`[data-s="${i}"]`).innerText()), `${look}: the card says Wearing`);
    bad = await contrast(); ok(!bad.length, `${look} worn: the card text still contrasts ` + bad.join('; '));
    if (i === 3) await shot(p, 'kit-nanyang-on');
    await rally(look, `look-${look}`);
  }
  coins = (await saveOf(p)).coins; await p.click('[data-s="2"]'); let s = await saveOf(p); ok(s.shoesOn === 2 && s.coins === coins, `swap back to Mizuno for free (wearing ${s.shoesOn}, coins ${s.coins} of ${coins})`);
  ok(/Owned · tap to wear/.test(await p.locator('[data-s="5"]').innerText()), 'Vans owned, to wear again');
  await rally('pro', 'look-pro-again');
  coins = (await saveOf(p)).coins; await p.click('[data-s="3"]'); s = await saveOf(p); ok(s.shoesOn === 3 && s.coins === coins, `and Nanyang again for free (wearing ${s.shoesOn}, coins ${s.coins})`);
  await p.reload(); await p.waitForSelector('main[data-ready="true"]'); await p.click('#tKit');
  s = await tk(p); ok(s.look === 'nanyang' && /Wearing/.test(await p.locator('[data-s="3"]').innerText()), 'a reload keeps the pair worn');
  await p.close();
}
/* 20. season nine (13-12-2026): a save with the SEA Games won before season nine existed. The Asian Games call-up and
   the bench card on the first league visit (once), the bench picked in the Teammate tab (and swapped, and cleared), Bima
   picked and trained, the ice box bought, week one's story cards with Zaman, the sub on S between points and on the Sub
   button in the set break, the sub-in pose, the help line, the Nagoya hall and IG Arena in Quick match, the locks before
   the SEA Games are won, the other captains, and the final won at IG Arena to its finale */
{
  const S8 = ['monitor', 'otter', 'macaque', 'hornbill', 'mousedeer', 'pangolin', 'gecko', 'monitor2', 'otter2', 'macaque2', 'hornbill2', 'mousedeer2', 'pangolin2', 'gecko2', 'boar', 'colugo', 'heron', 'tarsier', 'tiger', 'orangutan', 'siamese', 'junglefowl', 'hawksbill', 'leopardcat', 'peacock', 'tanuki', 'redpanda', 'waterdeer', 'sunbear', 'hedgehog', 'snowleopard', 'persian', 'elephant', 'saola', 'komodo', 'douc'];
  const s9 = { coins: 900, shoes: 2, shoesOn: 2, knees: 2, tape: 2, ball: 2, sleeves: 2, drink: 2, mate: 'batu', sunback: true, kuda: true, kudaDrill: true, dive: true, diveDrill: true, dblock: true, dblockDrill: true, timeout: true, kingsTold: true, feint: true, feintDrill: true, seaTold: true, beaten: Object.fromEntries([...S8, 'gaur'].map((c) => [c, true])) };
  const loaded = (q, re) => q.locator('.tk-talk img').evaluate((im, src) => (im.complete ? Promise.resolve() : new Promise((r) => { im.onload = r; im.onerror = r; })).then(() => im.naturalWidth >= 480 && new RegExp(src).test(im.src)), re);
  const quit = async (q) => { await q.keyboard.press('Escape'); await q.waitForTimeout(300); if ((await tk(q)).overlay !== 'pause') await q.keyboard.press('Escape'); await q.click('#pQ'); };
  const p = await page(s9, 2);
  ok(/Asian Games in Nagoya · Group week 1/.test(await p.locator('main').innerText()), 'the menu points at the Asian Games, group week 1');
  // the first league visit: the call-up, then the bench card; once only
  await p.click('#mStory'); ok((await tk(p)).overlay === 'talk' && /Asian Games/.test(await p.locator('.tk-line').innerText()), 'the first league visit opens on the Asian Games call-up');
  let bg = false;
  for (let i = 0; i < 10 && (await tk(p)).overlay === 'talk'; i++) { if (!bg && (await p.locator('.tk-who').textContent()).includes('Bima')) { bg = true; ok(await loaded(p, 'cap-komodo'), 'Bima speaks with his portrait'); await readable(p, 'call-up, Bima'); } await p.click('#tN'); }
  ok(bg && (await tk(p)).overlay === 'bench' && await p.locator('#benchH').isVisible() && /Sub button/.test(await p.locator('#box').innerText()), 'then the coach’s card for the bench');
  await readable(p, 'bench card'); await shot(p, 'bench-card');
  await p.click('#sT'); ok(await p.locator('#benchNow').isVisible() && /nobody yet/.test(await p.locator('#benchNow').innerText()), 'Show me the bench picker: the bench box says nobody yet');
  await p.click('#sL'); ok((await tk(p)).overlay === 'league' && await p.locator('#s9h').isVisible() && !(await p.locator('#s9lock').count()), 'To the Asian Games: the league opens on season nine');
  ok(await p.locator('[data-c="37"]').isEnabled() && !(await p.locator('[data-c="38"]').isEnabled()), 'week 1 open, week 2 waits for it');
  ok((await saveOf(p)).asiaTold, 'the save remembers the call-up'); ok(/Nobody yet/.test(await p.locator('#s9Bench').innerText()), 'the league says no bench yet'); await readable(p, 'league, season nine'); await shot(p, 'league-s9');
  await p.click('#bk'); await p.click('#mStory'); ok((await tk(p)).overlay === 'league', 'the next visit goes straight to the league');
  await p.click('#sC'); ok((await tk(p)).overlay === 'bench', 'the bench card can be read again from the league'); await p.click('#sL');
  // the Teammate tab: the bench picked, swapped by picking the bench teammate, cleared, picked again; Bima picked and trained
  await p.click('#tTeam'); ok(!(await p.locator('button[data-b="batu"]').count()), 'no Bench button for the teammate on court');
  await p.click('button[data-b="wichien"]'); let sv = await saveOf(p); ok(sv.bench === 'wichien' && sv.mate === 'batu', 'Bench Wichien: saved');
  ok(/On court Batu.*Bench Wichien/s.test(await p.locator('#benchNow').innerText()) && /on the bench/.test(await p.locator('button[data-b="wichien"]').innerText()), 'the bench box and his button say so'); await readable(p, 'bench picked'); await shot(p, 'bench-picked');
  if (SHOTS) await p.locator('.tk-panel').screenshot({ path: `${SHOTS}/takraw-bench-panel.png` });
  await p.click('button[data-m="wichien"]'); sv = await saveOf(p); ok(sv.mate === 'wichien' && sv.bench === 'batu', 'picking the bench teammate swaps the two');
  await p.click('button[data-m="batu"]'); await p.click('#benchClr'); sv = await saveOf(p); ok(sv.mate === 'batu' && sv.bench === '', 'Clear the bench');
  ok(await p.locator('button[data-m="bima"]').isEnabled() && /Pick when/.test(await p.locator('button[data-m="bima"]').innerText()) && /long rally/.test(await p.locator('button[data-m="bima"]').innerText()), 'Bima is in the team list, with his perk and Pick when line');
  await p.click('button[data-m="bima"]'); ok((await saveOf(p)).mate === 'bima', 'Bima picked'); await p.click('button[data-t="bima"]'); ok((await saveOf(p)).train?.bima === 1, 'and trained, level 1'); await readable(p, 'team with Bima'); await shot(p, 'team-bima');
  await p.click('button[data-m="batu"]'); await p.click('button[data-b="wichien"]'); sv = await saveOf(p); ok(sv.mate === 'batu' && sv.bench === 'wichien', 'Batu on court, Wichien on the bench again');
  await p.click('#tKit'); const ice = p.locator('button[data-u="icebox"]'); ok(await ice.isEnabled() && /Ice box/.test(await ice.innerText()), 'the ice box is on sale');
  await ice.click(); ok((await saveOf(p)).icebox === 1, 'and bought, level 1'); await ice.scrollIntoViewIfNeeded(); await readable(p, 'kit with the ice box'); await shot(p, 'kit-icebox');
  // week one: the story cards, Zaman's portrait, the challenge, the Nagoya hall
  await p.click('[data-c="37"]'); ok((await tk(p)).overlay === 'talk' && /Asian Games · /.test(await p.locator('#talkVenue').innerText()), 'week one opens on its story cards, in the Nagoya hall: ' + await p.locator('#talkVenue').innerText());
  let cap = false;
  for (let i = 0; i < 10 && (await tk(p)).overlay === 'talk'; i++) { if (!cap && /Zaman/.test(await p.locator('.tk-who').textContent())) { cap = true; ok(await loaded(p, 'cap-markhor'), 'Zaman speaks with his portrait'); await readable(p, 'week one, the captain'); await shot(p, 's9-captain'); }
    if (await p.locator('#chal').count()) ok(/straight sets/.test(await p.locator('#chal').textContent()) && /55 bonus coins/.test(await p.locator('#chal').textContent()), 'the challenge: straight sets, 55 bonus coins');
    if (await p.locator('#chal').count()) { ok(/Before you press Continue/.test(await p.locator('#benchTip').textContent()) && /on court Batu, on the bench Wichien/.test(await p.locator('#benchTip').textContent()) && await p.locator('#benchNow').isVisible(), 'the last card: set the bench before Continue, with the Teammate tab open'); await readable(p, 'week one, the bench tip'); await shot(p, 's9-benchtip'); }
    await p.click('#tN'); }
  ok(cap, 'the captain had a card');
  const m = await until(p, (s) => s.run, 20000); ok(m && m.venue === 'nagoya' && m.bo3 && m.sub.bench === 'wichien' && !m.sub.next, 'week one is in the Nagoya hall, best of three, Wichien on the bench');
  ok(/Asian Games/i.test(await p.locator('#bugVenue').innerText()) && /Asian Games/.test(await p.locator('header').innerText()) && !/inter-constituency/.test(await p.locator('header').innerText()), 'the scorebug and header say Asian Games');
  ok(await p.locator('#helpSub').isVisible() && /once a set/.test(await p.locator('#helpSub').innerText()), 'the help line has the sub');
  ok(await p.locator('#subBtn').isEnabled() && /Sub Wichien/i.test(await p.locator('#subBtn').innerText()), 'the Sub button names Wichien'); await readable(p, 'match with the Sub button'); await shot(p, 's9-sub-button');
  await p.click('#tTeam'); ok(await p.locator('button[data-m="tupai"]').isDisabled() && await p.locator('button[data-b="kopi"]').isDisabled() && /Mid-match/.test(await p.locator('#benchNow').innerText()), 'mid-match the Teammate tab waits: the sub is the way');
  // B calls the sub, from the next rally, in the sub-in pose (S stays ↓ and never subs)
  await p.locator('#stage').focus(); ok(!!(await until(p, (x) => x.run && !x.paused && x.rally === 0 && !x.need && !x.threat, 30000)), 'between points: no ball in play');
  await p.keyboard.press('s'); ok(!(await tk(p)).sub.next, 'S between points does not accidentally sub');
  await p.keyboard.press('b');
  let s = await tk(p); ok(s.sub.next && /on next rally/i.test(await p.locator('#subBtn').innerText()), 'B calls the sub: Wichien on next rally');
  // every line the ticker shows, kept in the page: another of Uncle Lim's lines can replace this one within a few tenths of a second
  await p.evaluate(() => { const el = document.querySelector('#tick'); window.__ticks = []; new MutationObserver(() => { const t = el.textContent || ''; if (t && window.__ticks.at(-1) !== t) window.__ticks.push(t); }).observe(el, { childList: true, subtree: true, characterData: true }); });
  await p.evaluate(BOT, casual); let pose = false;
  for (let i = 0; i < 600 && !pose; i++) { s = await tk(p);
    if (s.sub.mate === 'wichien' && (s.sub.pose === 'subin' || /^wichien-subin$/.test(s.drawn?.actors?.mate || ''))) { pose = true; await canvasPng(p, 's9-subin'); await zoom(p, 's9-subin-zoom'); }
    await p.waitForTimeout(40); }
  ok(pose, 'Wichien comes on in the sub-in pose'); ok(!!(await p.waitForFunction(() => window.__ticks.some((t) => /Wichien on, Batu to the bench/.test(t)), null, { timeout: 5000 }).catch(() => null)), 'the ticker says who came on');
  s = await tk(p); sv = await saveOf(p); ok(s.sub.mate === 'wichien' && s.sub.bench === 'batu' && sv.mate === 'batu' && sv.bench === 'wichien' && sv.sub, 'mid-match: Wichien on court and Batu on the bench, while the saved starting lineup stays Batu/Wichien');
  ok(await p.locator('#subBtn').isDisabled() && /used this set/i.test(await p.locator('#subBtn').innerText()), 'the Sub button: used this set');
  // the set break: what set two brings, and the Sub button for set two
  const br = await until(p, (x) => !!x.brk || !x.run, 400000); ok(br && br.brk, 'set one ends: the break');
  if (br?.brk) { ok(/Set two/.test(await p.locator('#tick').innerText()), 'the break says what set two brings: ' + (await p.locator('#tick').innerText()).replace(/\n/g, ' '));
    await shot(p, 's9-break'); await readable(p, 'set break with the sub'); ok(await p.locator('#subBtn').isEnabled(), 'the Sub button is open in the break');
    await p.click('#subBtn'); s = await tk(p); ok(s.sub.next && s.sub.used, 'the Sub button in the break: Batu for set two');
    ok(!!(await until(p, (x) => x.set === 2 && x.sub.mate === 'batu', 30000)), 'set two starts with Batu on court'); }
  await p.evaluate(() => { window.__tkBot = null; }); await quit(p);
  // Quick match: the Nagoya hall, IG Arena and the Asian Games sides
  await p.click('#mQuick'); ok(await p.locator('#qv-nagoya').isVisible() && await p.locator('#qv-igarena').isVisible() && /Asian Games side/.test(await p.locator('[data-c="30"]').textContent()) && !(await p.locator('[data-c="31"]').count()) && !/set two/.test(await p.locator('[data-c="30"]').textContent()), 'Quick match offers the Nagoya hall, IG Arena and the Asian Games week 1 side');
  await readable(p, 'quick with the Asian Games'); await shot(p, 'quick-s9');
  for (const v of ['nagoya', 'igarena']) {
    await p.click(`#qv-${v}`); await p.click('[data-c="30"]'); const q = await until(p, (x) => x.run, 20000);
    ok(q && q.venue === v && !q.bo3, `a quick match at ${v}, one game to 21`); await p.waitForTimeout(1200); await readable(p, `${v} court`); await shot(p, `court-${v}`); await canvasPng(p, `court-${v}-canvas`);
    await quit(p); if (v === 'nagoya') await p.click('#mQuick'); }
  await p.close();
  // the locks before the SEA Games are won
  { const l = await page({ ...s9, beaten: { ...s9.beaten, gaur: false } }, 1);
    await l.click('#tTeam'); ok(await l.locator('#lock-bima').isVisible() && /SEA Games/i.test(await l.locator('#lock-bima').innerText()), 'before the SEA Games are won: Bima locked, saying why');
    ok(!(await l.locator('#benchNow').count()) && !(await l.locator('[data-b]').count()), 'and no bench yet');
    await l.click('#tKit'); ok(!(await l.locator('button[data-u="icebox"]').count()) && /SEA Games/i.test(await l.locator('[data-u="icebox"]').innerText()), 'the ice box locked, saying why');
    await readable(l, 'kit, ice box locked'); ok(!(await l.locator('#helpSub').count()), 'no sub help line yet');
    await l.click('#mStory'); ok(await l.locator('#s9lock').isVisible(), 'the SEA Games league says when the Asian Games open');
    await l.click('[data-c="36"]'); for (let i = 0; i < 10 && (await tk(l)).overlay === 'talk'; i++) await l.click('#tN');
    const w = await until(l, (x) => x.run, 20000); ok(w && !w.sub.open && !(await l.locator('#subBtn').count()), 'no Sub button in a SEA Games match'); await l.close(); }
  // the final, with weeks 1–3 won and a strong kit (the good bot plays no feints or double blocks here): IG Arena, Wichien on court and Batu on the bench, the Sub button in each break, then the finale
  const f = await page({ ...s9, asiaTold: true, sub: true, icebox: 3, knees: 5, tape: 5, ball: 5, sleeves: 5, drink: 5, train: { wichien: 7, batu: 7 }, mate: 'wichien', bench: 'batu', beaten: { ...s9.beaten, markhor: true, loris: true, goldmonkey: true } }, 4);
  await f.click('#mStory'); await f.click('[data-c="40"]'); for (let i = 0; i < 10 && (await tk(f)).overlay === 'talk'; i++) await f.click('#tN');
  const s0 = await until(f, (x) => x.run, 20000); ok(s0 && s0.venue === 'igarena' && s0.bo3, 'the final is at IG Arena, best of three');
  await f.evaluate(BOT, good); let subs = 0;
  const r = await (async () => { const t = Date.now(); for (;;) { const x = await tk(f); if (x.brk && x.sub.open && !x.sub.next && x.overlay === '') { await f.click('#subBtn'); subs++; } if (x.overlay === 'result' || Date.now() - t > 600000) return x.overlay === 'result' ? x : null; await f.waitForTimeout(150); } })();
  ok(subs >= 1, `the Sub button was pressed in ${subs} set break(s)`);
  if (r) { ok(/Feints/.test(await f.locator('#rLegend').innerText()), 'the result legend explains Feints'); await readable(f, 'Asian Games result'); await shot(f, 's9-result'); }
  if (r && r.won.us > r.won.them) {
    await f.click('#rC'); for (let i = 0; i < 10 && (await tk(f)).overlay === 'talk'; i++) await f.click('#tN');
    ok((await tk(f)).overlay === 'asiaFinale' && await f.locator('#asiaH').isVisible() && await f.locator('#asiaImg').evaluate((im) => (im.complete ? Promise.resolve() : new Promise((r) => { im.onload = r; im.onerror = r; })).then(() => im.naturalWidth >= 1152)), 'winning the final plays the Asian Games finale');
    await readable(f, 'Asian Games finale'); await shot(f, 'asia-finale');
    await f.click('#fB'); while ((await tk(f)).overlay === 'talk') await f.click('#tN');   // the World Tour's invitation
    ok((await tk(f)).overlay === 'curve', 'then the World Tour invitation and the curve serve card'); await f.click('#cL'); ok((await tk(f)).overlay === 'league', 'and back to the league');
    await f.click('#bk'); ok(/Asian Games champions|World Tour/.test(await f.locator('#mStory').innerText()), 'the menu says Asian Games champions');
  } else ok(false, 'good bot lost the Asian Games final, the finale untested');
  await f.close();
  // the other three captains and their intro cards, from a save one week short of each
  for (const [c, n, who, venue, img] of [[38, ['markhor'], 'Nimal', /Nagoya/, 'cap-loris'], [39, ['markhor', 'loris'], 'Jin', /Nagoya/, 'cap-goldmonkey'], [40, ['markhor', 'loris', 'goldmonkey'], 'Kenji', /IG Arena/, 'cap-snowmonkey']]) {
    const q = await page({ ...s9, asiaTold: true, bench: 'wichien', beaten: { ...s9.beaten, ...Object.fromEntries(n.map((x) => [x, true])) } }, 2);
    await q.click('#mStory'); await q.click(`[data-c="${c}"]`); ok((await tk(q)).overlay === 'talk', `week ${c - 36}: its story cards`);
    ok(venue.test(await q.locator('#talkVenue').innerText()), `the intro card names the hall: ${await q.locator('#talkVenue').innerText()}`);
    let seen = false;
    for (let i = 0; i < 10 && (await tk(q)).overlay === 'talk'; i++) { if (!seen && (await q.locator('.tk-who').textContent()).includes(who)) { seen = true;
        ok(await loaded(q, img), `${who} speaks with his portrait`); await readable(q, `${who}'s card`); await shot(q, `s9-captain-${c}`); }
      await q.click('#tN'); }
    ok(seen, `${who} had a card`);
    const mm = await until(q, (x) => x.run, 20000); await q.waitForTimeout(800); ok(!!mm, 'and the match starts'); await readable(q, `week ${c - 36} match`); await shot(q, `s9-match-${c}`);
    await q.close();
  }
}
/* seasons ten on (17-12-2026): with every button open the scoreboard and the buttons stay clear of the net, the controls
   fit on a laptop screen, and the last season's club plays with its own talk clips */
{
  const { SEASONS } = await import('../../.checks/takraw-data.js'), { freshSave } = await import('../../.checks/takraw-game.js');
  const all = SEASONS.flatMap((s) => s.clubs), at = all.findIndex((c) => c.id === 'cassowary'), told = Object.fromEntries(Object.entries(freshSave()).map(([k, v]) => [k, v === false ? true : v]));
  const p = await page({ ...told, sound: true, voice: true, replays: false, coins: 500, shoes: 2, shoesOn: 2, knees: 5, tape: 5, ball: 5, sleeves: 5, drink: 5, mate: 'tupai', bench: 'kopi', beaten: Object.fromEntries(all.slice(0, at).map((c) => [c.id, true])) }, 1);
  const clips = []; p.on('request', (r) => /\/voice\/(c-cassowary|v-harbour)/.test(r.url()) && clips.push(r.url().split('/').at(-1)));
  await p.click('#mStory'); await p.click('#box button.tk-go'); for (let i = 0; i < 8 && (await tk(p)).overlay === 'talk'; i++) await p.click('#tN');
  ok(await until(p, (s) => s.run, 20000), 'the Cassowaries week starts');
  const box = async (q) => p.locator(q).boundingBox(), st = await box('#stage'), net = st.y + st.height * .47;
  for (const q of ['#toBtn', '#subBtn', '#rallyBtn']) ok(await p.locator(q).isVisible() && await p.locator(q).isEnabled(), `${q} is ready`);
  const bug = await box('#bug'), acts = await box('#acts');
  ok(bug.y + bug.height < st.y + st.height * .36 && acts.y + acts.height < st.y + st.height * .36 && net > bug.y + bug.height, 'the scoreboard and the buttons end above the far court');
  const heads = await box('.tk-heads'); ok(acts.x >= heads.x + heads.width - 1, 'the buttons do not cover the calls');
  await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(200);
  const help = await box('#help'); ok(help.y + help.height <= 900, `every control fits on a 1440×900 screen (ends at ${Math.round(help.y + help.height)})`);
  await readable(p, 'season thirteen match'); await shot(p, 's13-match');
  ok(['c-cassowary-0.mp3', 'c-cassowary-1.mp3', 'v-harbour-0.mp3', 'v-harbour-1.mp3'].every((f) => clips.includes(f)), 'Uncle Lim’s lines for the club and court load: ' + clips.join(', '));
  await p.click('#rallyBtn'); ok((await tk(p)).capRally.left > 0 && /left/i.test(await p.locator('#rallyBtn').innerText()), 'the Rally button works from its new place');
  await p.click('#subBtn'); ok((await tk(p)).sub.next, 'so does the Sub button');
  await p.click('#toBtn'); ok(await p.locator('#box').isVisible(), 'and Timeout opens the plan board'); await p.close();
}
/* the Toa Payoh Open (17-12-2026): locked before the cup; the draw, the squad, the scouting card and the lineup; leaving
   costs nothing; a match booked and kept over a reload; a return leg that remembers; the trophy; every button */
{
  const { SEASONS } = await import('../../.checks/takraw-data.js'), { freshSave } = await import('../../.checks/takraw-game.js'), O = await import('../../.checks/takraw-open.js');
  const all = SEASONS.flatMap((s) => s.clubs), told = Object.fromEntries(Object.entries(freshSave()).map(([k, v]) => [k, v === false ? true : v])), upto = (id) => Object.fromEntries(all.slice(0, all.findIndex((c) => c.id === id) + 1).map((c) => [c.id, true]));
  const kit = { coins: 300, replays: false, shoes: 2, shoesOn: 2, knees: 5, tape: 5, ball: 5, sleeves: 5, drink: 5, train: { tupai: 5, kopi: 5, mochi: 5 }, mate: 'tupai', bench: 'kopi' };
  const focus = (p) => p.evaluate(() => document.activeElement?.id);
  // every card fits its box, so nothing hides under the fold at 1440 by 900
  const fits = async (p, w) => { const [a, b] = await p.evaluate(() => { const x = document.querySelector('#box'); return [x.scrollHeight, x.clientHeight]; }); ok(a <= b + 1, `${w} fits without scrolling (${a} in ${b})`); };
  const look = async (p, w, f) => { await p.waitForTimeout(200); await readable(p, w); await fits(p, w); await shot(p, 'open-' + f); };
  const wide = async (sv, speed = 8) => { const p = await page(sv, speed); await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(200); return p; };

  const l = await wide({ ...told, ...kit, train: {}, bench: '', beaten: upto('colugo') }); ok(await l.locator('#mOpen').isDisabled() && /national cup/.test(await l.locator('#mOpenTxt').innerText()), 'locked until the national cup is won, and it says so'); await look(l, 'the menu, the Open locked', 'locked'); await l.close();

  // fresh from the cup: six teammates to pick from, and no bench yet
  const c = await wide({ ...told, ...kit, train: {}, bench: '', beaten: upto('heron') }); await c.click('#mOpen'); await look(c, 'the Open explained', 'intro'); await c.click('#bk'); ok((await tk(c)).overlay === 'menu' && await focus(c) === 'mOpen', 'Back lands on its menu entry');
  await c.click('#mOpen'); await c.click('#oStart'); await c.click('#oNext'); ok(await c.locator('.tk-omate').count() === 6 && !(await c.locator('#oPairs').count()), 'six to pick from, and no word of pairs before the bench opens'); await c.click('#oSquadGo');
  ok(await c.locator('[data-start]').count() === 5 && !(await c.locator('[data-bench]').count()), 'the card asks only who starts'); await look(c, 'the match card without a bench', 'nobench'); await c.close();

  const p = await wide({ ...told, ...kit, beaten: upto('muskox') });
  await look(p, 'the menu with the Open', 'menu'); await p.click('#mOpen'); ok(/Enter the Open/.test(await p.locator('#oStart').innerText()), 'a first visit explains the league');
  await p.click('#oStart'); ok(await p.locator('#oTable tbody tr').count() === 5 && await p.locator('#oNights li').count() === 8, 'the draw: a table of five and eight matches'); await look(p, 'the draw', 'draw');
  const drawn = (await saveOf(p)).open.cur.rivals.join();
  await p.click('#oQuit'); ok(/again/.test(await p.locator('#oQuit').innerText()) && (await saveOf(p)).open.cur, 'Abandon asks first'); await p.click('#oQuit'); ok(!(await saveOf(p)).open.cur && await p.locator('#oStart').isVisible(), 'then gives the league up'); await p.click('#oStart'); ok((await saveOf(p)).open.cur.rivals.join() !== drawn, 'and the next draw is a fresh one');
  await p.click('#oNext'); await look(p, 'the squad', 'squad'); await p.click('#bk'); await p.click('#oNext');
  ok(await p.locator('.tk-omate[aria-pressed=true]').count() === 5 && await p.locator('.tk-omate[data-m=eira]').isDisabled(), 'five are suggested, and the squad is full');
  for (const id of await p.locator('.tk-omate[aria-pressed=true]').evaluateAll((a) => a.map((x) => x.dataset.m))) if (!['tupai', 'kopi', 'mochi'].includes(id)) await p.click(`.tk-omate[data-m=${id}]`);
  ok(await p.locator('#oSquadGo').isDisabled() && /two more/.test(await p.locator('#oSquadGo').innerText()), 'it counts what is missing'); await p.click('.tk-omate[data-m=tukae]'); await p.click('.tk-omate[data-m=wichien]'); ok(/Tukae and Wichien/.test(await p.locator('#oPairs').innerText()), 'and names the pairs'); await p.click('#oSquadGo');
  const at = await tk(p); ok(at.overlay === 'openMatch' && await p.locator('#oKnow p').count() >= 1 && await p.locator('#oFirst').isVisible() && !(await p.locator('#oMem').count()), 'the first scouting card: what we know, and a word of warning'); await look(p, 'the first match card', 'match1');
  await p.click('[data-start=tukae]'); await p.click('[data-bench=wichien]'); ok(await p.locator('.tk-opair').count() === 2 && /Old Bangkok/.test(await p.locator('#oEnergy').innerText()), 'a pair is marked');
  await p.click('[data-start=wichien]'); ok(await p.locator('.tk-oline [data-m=tukae] [data-bench]').getAttribute('aria-pressed') === 'true', 'starting the one on the bench swaps the two'); await p.click('#bk'); ok((await tk(p)).overlay === 'open', 'back to the table'); await p.click('#oNext'); await p.click('[data-start=tukae]'); await p.click('[data-bench=wichien]');
  await p.click('#oPlay'); const m = await until(p, (s) => s.run, 30000); ok(m && m.open?.i === 0 && m.sub.mate === 'tukae' && m.sub.bench === 'wichien' && !m.bo3, 'the match starts with that lineup'); ok(/Toa Payoh Open · 1 of 8/i.test(await p.locator('#bugTop').innerText()), 'the scoreboard names it');
  await p.keyboard.press('KeyB'); ok((await tk(p)).sub.next, 'B calls the sub'); ok(!!(await until(p, (s) => s.open?.pairLeft > 0, 60000)) && await p.locator('#pairBadge').isVisible(), 'and the pair badge counts its rallies'); await readable(p, 'the Open on court'); await shot(p, 'open-court');
  await p.keyboard.press('Escape'); ok(/costs nothing/.test(await p.locator('#pOpen').innerText()), 'the pause card says leaving costs nothing'); await shot(p, 'open-pause'); await p.click('#pQ');
  { const s = await saveOf(p); ok((await tk(p)).overlay === 'open' && s.open.cur.res.length === 0 && s.coins === 300 && s.open.cur.energy.tukae === 3, 'left: no result, no coins, no energy spent'); }
  await p.evaluate(BOT, good); await p.click('#oNext'); await p.waitForTimeout(700); await p.click('#oPlay'); ok(!!(await until(p, (s) => s.overlay === 'openDone', 300000)), 'the first match is played out'); await p.waitForTimeout(700);
  ok(await p.locator('#oNoted').isVisible() && await p.locator('#oOthers').isVisible() && /coins/.test(await p.locator('#oCoins').innerText()), 'the result: the coins, what they noted, the other match'); await look(p, 'the first result', 'done'); await p.click('#oCont');
  { const s = await saveOf(p); ok(s.open.cur.res.length === 1 && s.coins > 300 && s.mate === 'tupai', 'the match is booked, and the panel’s teammate is untouched'); }
  await p.reload(); await p.waitForSelector('main[data-ready="true"]'); await p.waitForTimeout(400); ok(/match 2 of 8/.test(await p.locator('#mOpenTxt').innerText()), 'the league is still there after a reload'); await p.close();

  // a return leg against a club that has something to remember, then the last match of a league already as good as won
  const lg = (n, h) => { const beaten = upto('muskox'), o = { ...O.freshOpen(), n: 4, told: { card: true, squad: true, scout: true, memory: false } }, L = O.startLeague(o, beaten); O.setSquad(L, ['tupai', 'kopi', 'mochi', 'tukae', 'wichien']); for (let i = 0; i < n; i++) O.book(o, { us: 11, them: 2, start: L.squad[i % 5], sub: L.squad[(i + 1) % 5], h }); return { ...told, ...kit, beaten, open: o }; };
  const r = await wide(lg(4, { serves: { kuda0: 6, plain1: 3 }, guns: [0, 0, 2], blocks: [2, 2] }), 2); await r.click('#mOpen'); await look(r, 'the table half way', 'half'); await r.click('#oNext');
  ok(await r.locator('#oMemHow').isVisible() && /kuda to the left 6 times out of 9/.test(await r.locator('#oMem').innerText()) && /Gunting to the right both times/.test(await r.locator('#oMem').innerText()), 'the return leg says what they remember, as recorded'); await look(r, 'the return leg card', 'return');
  await r.click('#oPlay'); const k = await until(r, (s) => s.run && s.clock > 1.6, 30000); ok(k?.open.known.serve.lane === 0 && k.open.known.gun.lane === 2, 'and the engine knows the same'); await r.waitForTimeout(700); await shot(r, 'open-return-court'); ok(!!(await r.waitForFunction(() => /remember the first leg/.test(document.querySelector('#tick')?.textContent || ''), null, { timeout: 30000 }).catch(() => null)), 'Uncle Lim reminds us');
  await r.keyboard.press('Escape'); await r.click('#pQ'); await r.click('#oNext'); ok(!(await r.locator('#oMemHow').count()) && await r.locator('#oMem').isVisible(), 'the memory is explained once'); await r.close();
  const t = await wide(lg(7, O.freshHabits())); await t.evaluate(BOT, good); await t.click('#mOpen'); await t.click('#oNext'); await t.waitForTimeout(700); await t.click('#oPlay'); ok(!!(await until(t, (s) => s.overlay === 'openDone', 300000)), 'the last match'); await t.waitForTimeout(700); await look(t, 'the last result', 'last'); ok(/trophy/i.test(await t.locator('#oCont').innerText()), 'it leads to the trophy'); await t.click('#oCont');
  ok(/Community division champions/.test(await t.locator('#oTitle').innerText()) && await t.locator('#oTrophy').evaluate((im) => (im.complete ? Promise.resolve() : new Promise((f) => { im.onload = f; im.onerror = f; })).then(() => im.naturalWidth > 300)), 'champions, with the painted trophy'); await look(t, 'the trophy', 'trophy');
  ok(/National/.test(await t.locator('#oMoved').innerText()) && (await saveOf(t)).open.cups[0] === 1, 'up to National'); await t.click('#bk'); ok(/finished 1st/.test(await t.locator('#mOpenTxt').innerText()), 'the menu remembers it'); await t.click('#mOpen'); await t.click('#oStart'); ok(/National division/.test(await t.locator('#oTitle').innerText()) && /Community 1/.test(await t.locator('#oCups').innerText()), 'the next league is in National, and the trophy is counted'); await look(t, 'the National draw', 'national'); await t.close();
}
/* doubles (17-12-2026): locked before the cup; the cup, the one card, the clubs; nothing about a third teammate on screen;
   the COVER ring and every move a player has on court; leaving, booking, a reload, the second loss and the trophy */
{
  const { SEASONS } = await import('../../.checks/takraw-data.js'), { freshSave } = await import('../../.checks/takraw-game.js'), W = await import('../../.checks/takraw-doubles.js');
  const all = SEASONS.flatMap((s) => s.clubs), told = Object.fromEntries(Object.entries(freshSave()).map(([k, v]) => [k, v === false ? true : v])), upto = (id) => Object.fromEntries(all.slice(0, all.findIndex((c) => c.id === id) + 1).map((c) => [c.id, true]));
  const kit = { coins: 300, replays: false, shoes: 2, shoesOn: 2, knees: 5, tape: 5, ball: 5, sleeves: 5, drink: 5, icebox: 2, gloves: 2, train: { tupai: 5 }, mate: 'tupai', bench: 'kopi' };
  const fits = async (p, w) => { const [a, b] = await p.evaluate(() => { const x = document.querySelector('#box'); return [x.scrollHeight, x.clientHeight]; }); ok(a <= b + 1, `${w} fits without scrolling (${a} in ${b})`); };
  const look = async (p, w, f) => { await p.waitForTimeout(200); await readable(p, w); await fits(p, w); await shot(p, 'duo-' + f); };
  const wide = async (sv, speed = 8) => { const p = await page(sv, speed); await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(200); return p; };
  // everything a player can read on the page outside the kit shop's own cards: no third teammate, bench, sub or double block
  const clean = async (p, w) => { const t = await p.evaluate(() => [...document.querySelectorAll('header, #stage, #help, .tk-note, .tk-tabs')].filter((x) => x.offsetParent !== null).map((x) => x.innerText).join(' ')); const bad = t.match(/double block|\bbench\b|\bsub\b|teammate|Tupai|Kopi\b|third|\bLB\b/i); ok(!bad, `${w}: nothing about a third teammate ${bad ? bad[0] : ''}`); };
  const hop = (p, code) => p.keyboard.press(code);
  const COVERBOT = (P) => { const st = { held: {} }, set = (c, on) => { if (!!st.held[c] === on) return; st.held[c] = on; dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c })); }, was = window.__tkBot; let k = null, at = 0;
    window.__tkBot = () => { was?.(); const s = window.__tk(), c = s.run && !s.overlay ? s.dbl?.cover : null; if (!c) { if (k) for (const a of Object.keys(st.held)) set(a, false); k = null; return; } if (k !== c.k) { k = c.k; at = s.clock; } const on = s.clock - at > P.react, dx = c.x - s.me.x, dz = c.z - s.me.z; set('ArrowRight', on && dx > .15); set('ArrowLeft', on && dx < -.15); set('ArrowUp', on && dz > .15); set('ArrowDown', on && dz < -.15); }; };

  const l = await wide({ ...told, ...kit, beaten: upto('colugo'), bench: '' }); ok(await l.locator('#mDoubles').isDisabled() && /national cup/.test(await l.locator('#mDoublesTxt').innerText()), 'doubles is locked until the national cup is won, and it says so'); await look(l, 'the menu, doubles locked', 'locked'); await l.close();

  const p = await wide({ ...told, ...kit, beaten: upto('muskox') }, 2); await look(p, 'the menu with doubles', 'menu');
  await p.click('#mDoubles'); await look(p, 'doubles explained', 'intro'); await clean(p, 'the doubles card'); ok(!(await p.locator('#tTeam').count()) && await p.locator('#tKit.tk-on').count() === 1, 'the Teammate tab is gone and the kit shows'); ok(!(await p.locator('[data-u=gloves], [data-u=icebox]').count()), 'and the shop leaves out the gloves and the ice box');
  ok(await p.locator('#dTrophy, .tk-dintro img').first().evaluate((im) => im.naturalWidth > 300), 'with the painted trophy'); await p.click('#bk'); ok(await p.evaluate(() => document.activeElement?.id) === 'mDoubles' && await p.locator('#tTeam').isVisible(), 'Menu lands on its entry, and the Teammate tab is back');
  await p.click('#mDoubles'); await p.click('#dQuick'); ok(await p.locator('#dClubs button').count() > 40, 'every club beaten is there for a quick one'); await look(p, 'the clubs', 'clubs'); await p.click('#bk');
  await p.click('#dDraw'); ok(await p.locator('#dRounds li').count() === 4 && await p.locator('#dKnow').isVisible(), 'the draw: four rounds and the first rival'); await look(p, 'the cup drawn', 'draw'); const drawn = (await saveOf(p)).doubles.cur.rivals.join();
  await p.click('#dQuit'); ok(/again/.test(await p.locator('#dQuit').innerText()) && (await saveOf(p)).doubles.cur, 'Abandon asks first'); await p.click('#dQuit'); ok(!(await saveOf(p)).doubles.cur, 'then gives the cup up'); await p.click('#dDraw'); ok((await saveOf(p)).doubles.cur.rivals.join() !== drawn, 'and the next draw is another');
  await p.click('#dPlay'); ok((await tk(p)).overlay === 'duoHow' && /stand where your partner isn’t/.test(await p.locator('.tk-line').innerText()), 'one card before the first match, with the one new thing'); await look(p, 'the first card', 'how'); await clean(p, 'the first card'); await p.click('#bk'); ok((await tk(p)).overlay === 'duo', 'Back goes back'); await p.click('#dPlay'); await p.waitForTimeout(700); await p.click('#dGo');
  const m = await until(p, (s) => s.run && s.toss, 30000); ok(m?.doubles?.cup && m.doubles.round === 0 && m.ctrl === 'enzo' && m.dbl.enzo.pose === 'feed', 'round one: Enzo has the ball at the back'); ok(/Doubles Cup · Round one/i.test(await p.locator('#bugTop').innerText()) && (await p.locator('#usName').innerText()) === 'Dora · Enzo', 'the scoreboard names the two'); ok(!(await p.locator('#subBtn').count()), 'and there is no Sub button'); await clean(p, 'on court');
  { const d = await p.evaluate(() => Object.keys(window.__tk().drawn.actors).length); ok(d >= 4, 'two a side are drawn'); } await readable(p, 'doubles on court'); await shot(p, 'duo-serve');
  // every move of ours, by hand: the kuda, the run to the COVER ring, the block, and the once-a-match calls
  await hop(p, 'KeyB'); ok(!(await tk(p)).sub.next, 'B does nothing');
  await hop(p, 'Space'); await until(p, (s) => s.need?.kind === 'serve' && s.clock >= s.need.kudaAt + .05, 9000); await hop(p, 'Space'); ok((await tk(p)).need?.kuda || (await tk(p)).dbl?.cover, 'Space on the gold ring: the kuda');
  const cv = await until(p, (s) => s.dbl?.cover, 9000); ok(cv?.ctrl === 'enzo' && cv.drawn.marker.job !== undefined, 'after the kick Enzo is still ours, with the COVER ring'); await shot(p, 'duo-cover'); 
  await p.click('#toBtn'); ok((await tk(p)).overlay === 'tactics', 'the timeout opens its plans'); await fits(p, 'the timeout'); await shot(p, 'duo-tactics'); await clean(p, 'the timeout'); await p.click('[data-plan=cover]'); ok((await tk(p)).to.left > 0, 'a plan is on'); await p.click('#rallyBtn'); ok((await tk(p)).capRally.left > 0, 'Captain’s Rally is on');
  // the rest of the moves come up in play: a bot plays, and each key is checked as its moment comes
  await p.evaluate(BOT, good); await p.evaluate(COVERBOT, good);
  const got = {}, t0 = Date.now(), want = ['curve', 'sunback', 'drop', 'block', 'enzoSpikes', 'doraSets', 'covered', 'told'];
  while (Date.now() - t0 < 150000 && want.some((k) => !got[k])) {
    const s = await tk(p); if (s.overlay) { if (/duoDone/.test(s.overlay)) { await p.waitForTimeout(700); if (await p.locator('#dCont').count()) await p.click('#dCont'); else await p.click('#bk'); await p.waitForTimeout(700); if (await p.locator('#dPlay').count()) await p.click('#dPlay'); else { await p.click('#dDraw'); await p.waitForTimeout(700); await p.click('#dPlay'); } } await p.waitForTimeout(100); continue; }
    if (s.need?.kind === 'serve' && !s.need.kuda && s.clock >= s.need.kudaAt && s.clock < s.need.Tc - .05 && !got.curve) { await hop(p, 'KeyC'); if (/Curve/.test(await p.locator('#call').innerText())) got.curve = 1; }
    if (s.need?.kind === 'spike' && s.need.who === 'dora' && !s.need.swung && s.need.Tc - s.clock > .55 && !got.sunback) { await hop(p, 'KeyX'); if ((await tk(p)).need?.sun) got.sunback = 1; }
    else if (s.need?.kind === 'spike' && !s.need.swung && !got.drop) { await p.keyboard.down('ArrowDown'); await hop(p, 'Space'); if (/Soft drop/.test(await p.locator('#call').innerText())) got.drop = 1; await p.keyboard.up('ArrowDown'); }
    if (!got.told && /COVER ring/.test(await p.locator('#tick').innerText())) got.told = 1;   // Uncle Lim, at the first kick that leaves a run to make
    if (s.threat?.jumped) got.block = 1;
    if (s.need?.kind === 'spike' && s.need.who === 'enzo') got.enzoSpikes = 1; if (s.need?.kind === 'recv' && s.need.who === 'dora' && s.rally > 1) got.doraSets = 1; if (s.dbl?.cover?.k === 'enzo' && s.me?.z < 2.7 && s.rally > 2) got.covered = 1;
    await p.waitForTimeout(15);
  }
  for (const k of want) ok(got[k], `on court: ${k}`);
  { const s = await until(p, (x) => x.run && !x.overlay, 60000); ok(!!s, 'a match is on'); await hop(p, 'Escape'); ok(/costs nothing/.test(await p.locator('#pDuo').innerText()), 'the pause card says leaving costs nothing'); await p.click('#pCtrl summary'); await clean(p, 'the pause card and its controls'); await readable(p, 'the pause card'); await shot(p, 'duo-pause'); const c0 = (await saveOf(p)), r0 = c0.doubles.cur?.res.length; await p.click('#pQ'); const c1 = await saveOf(p); ok((await tk(p)).overlay === 'duo' && c1.coins === c0.coins && c1.doubles.cur?.res.length === r0, 'left: nothing booked, nothing paid'); }
  ok((await saveOf(p)).mate === 'tupai' && (await saveOf(p)).bench === 'kopi', 'the side panel’s picks are untouched'); await p.close();

  // the dive: in plain Bata a spike often lands out of reach, so the blue ring comes; Space as it lights
  { const v = await wide({ ...told, ...kit, ...Object.fromEntries(['shoes', 'shoesOn', 'knees'].map((k) => [k, 0])), beaten: upto('muskox'), doubles: { ...W.freshDuo(), told: { card: true, cover: true } } }, 1); await v.evaluate(BOT, good); await v.evaluate(COVERBOT, good);
    await v.evaluate(() => { const was = window.__tkBot; let k = 0; window.__dives = 0; window.__tkBot = () => { was(); const s = window.__tk(), n = s.need; if (s.run && n?.dive && !n.dove && k !== n.Tc && s.clock >= n.diveAt + .03) { k = n.Tc; dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })); if (window.__tk().need?.dove) window.__dives++; } }; });
    await v.click('#mDoubles'); await v.click('#dQuick'); await v.waitForTimeout(700); await v.click('[data-club=tiger]'); ok(!!(await v.waitForFunction(() => window.__dives > 0, null, { timeout: 240000 }).catch(() => null)), 'Space on the lit blue ring is a dive save'); await shot(v, 'duo-dive'); await v.close(); }

  // the feint against a greedy blocker: the one at the net jumps, and the other arrow goes past him
  { const f = await wide({ ...told, ...kit, beaten: upto('muskox'), doubles: { ...W.freshDuo(), told: { card: true, cover: true } } }, 2); await f.evaluate(BOT, good); await f.evaluate(COVERBOT, good);
    await f.evaluate(() => { const was = window.__tkBot; let k = 0; window.__feints = 0; window.__wrong = 0; window.__tkBot = () => { was(); const s = window.__tk(), n = s.need; if (s.run && n?.kind === 'spike' && n.cmt && n.feint == null && s.meter < 5 && k !== n.Tc && s.clock >= n.cmt.at + .2) { k = n.Tc; if (n.cmt.k !== s.dbl.up) window.__wrong++; const c = n.cmt.ax < 0 ? 'ArrowRight' : 'ArrowLeft'; dispatchEvent(new KeyboardEvent('keyup', { code: c })); dispatchEvent(new KeyboardEvent('keydown', { code: c })); if (window.__tk().need?.feint != null) window.__feints++; dispatchEvent(new KeyboardEvent('keyup', { code: c })); } }; });
    await f.click('#mDoubles'); await f.click('#dQuick'); await f.waitForTimeout(700); await f.click('[data-club=saola]'); ok(!!(await f.waitForFunction(() => window.__feints > 0, null, { timeout: 200000 }).catch(() => null)) && (await f.evaluate(() => window.__wrong)) === 0, 'the one at the net jumps early, and the other arrow is a feint'); await shot(f, 'duo-feint'); await f.close(); }

  // a quick one to its result, then Rematch and back; no card the second time
  const cup = (res, won = 0) => { const beaten = upto('muskox'), d = { ...W.freshDuo(), n: 4, won, told: { card: true, cover: true } }; W.startCup(d, beaten); for (const r of res) W.bookCup(d, r); return { ...told, ...kit, beaten, doubles: d }; }, win = { us: 11, them: 6 }, loss = { us: 8, them: 11 };
  const q = await wide(cup([])); await q.evaluate(BOT, good); await q.evaluate(COVERBOT, good); await q.click('#mDoubles'); await q.click('#dQuick'); await q.waitForTimeout(700); await q.click('[data-club=otter]'); ok((await until(q, (s) => s.run, 30000))?.doubles?.cup === false, 'a quick match starts at once'); ok(/Quick doubles/i.test(await q.locator('#bugTop').innerText()), 'and is named so');
  ok(!!(await until(q, (s) => s.overlay === 'duoDone', 300000)), 'played out'); await q.waitForTimeout(700); await look(q, 'the quick result', 'quickdone'); ok((await saveOf(q)).doubles.cur.res.length === 0 && (await saveOf(q)).coins > 300, 'paid, and the cup untouched'); await q.click('#dAgain'); ok(!!(await until(q, (s) => s.run && !s.overlay, 30000)), 'Rematch'); await hop(q, 'Escape'); await q.click('#pQ');
  await q.waitForTimeout(700); await q.click('#dPlay'); ok(!!(await until(q, (s) => s.overlay === 'duoDone', 300000)), 'a cup match played out'); await q.waitForTimeout(700); await look(q, 'the cup result', 'done'); ok((await saveOf(q)).doubles.cur.res.length === 1, 'booked'); await q.reload(); await q.waitForSelector('main[data-ready="true"]'); await q.waitForTimeout(400); ok(/Doubles Cup · Round/.test(await q.locator('#mDoublesTxt').innerText()), 'and still there after a reload'); await q.click('#mDoubles'); await look(q, 'the cup going on', 'going'); await q.close();

  const s1 = await wide(cup([win, loss])); await s1.click('#mDoubles'); ok(/second chance/.test(await s1.locator('#dHow').innerText()) && /play again/.test(await s1.locator('#dRounds .tk-dnext').innerText()), 'after a loss the card says there is no other chance'); await look(s1, 'the second chance', 'second'); await s1.close();
  const s2 = await wide(cup([win, win, loss, loss])); ok(await s2.locator('#mDoubles').isEnabled(), 'a lost cup'); await s2.click('#mDoubles'); ok(/Out of the cup in the semi-final/.test(await s2.locator('#dTitle').innerText()), 'says where it ended'); await look(s2, 'a lost cup', 'out'); await s2.click('#dDraw'); ok(await s2.locator('#dPlay').isVisible(), 'and a new draw follows'); await s2.close();
  for (let i = 0, champ = false; i < 5 && !champ; i++) { const t = await wide(cup([win, win, win], 1)); await t.evaluate(BOT, { react: .12, sd: .02, pos: .05 }); await t.evaluate(COVERBOT, { react: .1 }); await t.click('#mDoubles'); if (!i) await look(t, 'before the final', 'final'); await t.waitForTimeout(700); await t.click('#dPlay'); await until(t, (s) => s.overlay === 'duoDone', 300000); await t.waitForTimeout(700); champ = (await saveOf(t)).doubles.won === 2;
    if (champ) { await look(t, 'the final won', 'lastdone'); await t.click('#dCont'); ok(/Doubles Cup champions/.test(await t.locator('#dTitle').innerText()) && await t.locator('#dTrophy').evaluate((im) => (im.complete ? Promise.resolve() : new Promise((f) => { im.onload = f; im.onerror = f; })).then(() => im.naturalWidth > 300)), 'champions, with the painted trophy'); ok(/\b2\b/.test(await t.locator('#dWon').innerText()), 'the cups won are counted'); await look(t, 'the Doubles Cup trophy', 'trophy'); await t.click('#dDraw'); ok(await t.locator('#dPlay').isVisible(), 'and the next cup is drawn'); } else if (i === 4) ok(false, 'a strong bot wins a final in five tries'); await t.close(); }
}
/* Captain's nights (17-12-2026): locked until the first captain is beaten, the list of twelve with its locked cards, a
   night's card, the one card before the first night, the rule strip all match and its red flash when the rule bites,
   the pause card, a night won for its star and coins, a replay that pays nothing, and back to the list and the menu */
{
  const { SEASONS } = await import('../../.checks/takraw-data.js'), { freshSave } = await import('../../.checks/takraw-game.js'), N = await import('../../.checks/takraw-nights.js');
  const all = SEASONS.flatMap((s) => s.clubs), told = Object.fromEntries(Object.entries(freshSave()).map(([k, v]) => [k, v === false ? true : v])), upto = (id) => Object.fromEntries(all.slice(0, all.findIndex((c) => c.id === id) + 1).map((c) => [c.id, true]));
  const kit = { coins: 300, replays: false, shoes: 2, shoesOn: 2, knees: 5, tape: 5, ball: 5, sleeves: 5, drink: 5, train: { tupai: 5 }, mate: 'tupai' };
  const fits = async (p, w) => { const [a, b] = await p.evaluate(() => { const x = document.querySelector('#box'); return [x.scrollHeight, x.clientHeight]; }); ok(a <= b + 1, `${w} fits without scrolling (${a} in ${b})`); };
  const look = async (p, w, f) => { await p.waitForTimeout(200); await readable(p, w); await fits(p, w); await shot(p, 'night-' + f); };
  const wide = async (sv, speed = 8) => { const p = await page(sv, speed); await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(200); return p; };
  const hop = (p, code) => p.keyboard.press(code);
  // the no-blocking night kept: once window.__stayDown is set the bot no longer sees their spike coming, so it stays down and digs
  const STAYDOWN = () => { const real = window.__tk; window.__tk = () => { const s = real(); return window.__stayDown && s.threat ? { ...s, threat: null } : s; }; };

  const l = await wide({ ...told, ...kit, beaten: {} }); ok(await l.locator('#mNights').isDisabled() && /Beat Pak Biawak/.test(await l.locator('#mNightsTxt').innerText()), 'the nights are locked until the first captain is beaten, and the menu says whom to beat'); await look(l, 'the menu, nights locked', 'locked'); await l.close();

  const p = await wide({ ...told, ...kit, beaten: upto('monitor'), nights: undefined }, 4); await p.evaluate(STAYDOWN);
  ok(await p.locator('#mNights').isEnabled() && /0 of 12 stars/.test(await p.locator('#mNightsTxt').innerText()), 'open after the Monitors, with no stars yet'); await look(p, 'the menu with the nights', 'menu');
  await p.click('#mNights'); ok(await p.locator('#nList button').count() === 12, 'the list of twelve'); ok(await p.locator('[data-night=monitor]').isEnabled() && await p.locator('[data-night=pangolin2]').isDisabled() && /Beat Tenggiling/.test(await p.locator('[data-night=pangolin2]').innerText()), 'the first is open; a locked card says which captain opens it'); await look(p, 'the list of nights', 'list');
  await p.click('#bk'); ok((await tk(p)).overlay === 'menu', 'Menu goes back'); await p.click('#mNights');
  await p.click('[data-night=monitor]'); ok(/No blocking/.test(await p.locator('#nTitle').innerText()) && (await p.locator('#nRule').innerText()).includes(N.NIGHTS[0].txt) && /25 coins/.test(await p.locator('#nWin').innerText()), 'the night’s card: the rule, the captain and the star'); await look(p, 'the night’s card', 'card');
  await p.click('#bk'); ok((await tk(p)).overlay === 'nights', 'Back goes to the list'); await p.click('[data-night=monitor]');
  await p.click('#nPlay'); ok((await tk(p)).overlay === 'nightHow', 'the first night is explained once'); await look(p, 'how a night works', 'how'); await p.click('#bk'); ok((await tk(p)).overlay === 'night', 'Back from it'); await p.click('#nPlay'); await p.click('#nGo');
  const m = await until(p, (s) => s.run && !s.overlay, 30000); ok(m?.night?.id === 'monitor' && m.venue === 'voiddeck', 'the night starts at the void deck'); ok((await saveOf(p)).nights?.told === true, 'and its card is not shown again');
  { const [rule, meters, top] = [await p.locator('#nightRule').innerText(), await p.locator('#bug .tk-meter').count(), await p.locator('#bugTop').innerText()]; ok(rule === N.NIGHTS[0].txt && !meters && /Captain’s night 1/i.test(top), `the rule on court, no Sepak meter, the night on the scoreboard (${rule} · ${meters} · ${top})`); } await p.waitForTimeout(600); await readable(p, 'a night on court'); await shot(p, 'night-court'); await zoom(p, 'night-court-canvas');
  await hop(p, 'Escape'); ok((await p.locator('#pNight').innerText()).includes(N.NIGHTS[0].txt) && /costs nothing/.test(await p.locator('#pNight').innerText()), 'the pause card shows the rule'); await readable(p, 'the pause card at night'); await p.click('#pR');
  // a block breaks the rule: the whistle, the call and the strip in red
  await p.evaluate(BOT, good); const f = await until(p, (s) => s.night?.fouls > 0, 120000); ok(!!f, 'a block at the no-blocking night is called');
  ok(!!(await p.waitForSelector('#nightStrip.tk-nbit', { timeout: 1500 }).catch(() => null)) && /Broken 1×/.test(await p.locator('#nightLast').innerText()), 'the strip flashes red and counts it'); await shot(p, 'night-foul');
  // then keep the rule to the end
  await p.evaluate(() => { window.__stayDown = true; }); const coins0 = (await saveOf(p)).coins;
  let won = false; for (let i = 0; i < 8 && !won; i++) { const r = await until(p, (s) => s.overlay === 'nightDone', 300000); ok(!!r, 'the night is played to a result'); await p.waitForTimeout(500); won = /Star won/.test(await p.locator('#nTitle').innerText()); if (!won) { await look(p, 'a night lost', 'lost'); await p.click('#nAgain'); } }
  ok(won && (await saveOf(p)).nights.stars.includes('monitor') && (await saveOf(p)).coins === coins0 + 25 && /\+25 coins/.test(await p.locator('#nCoins').innerText()), 'won: the star, and 25 coins once'); await look(p, 'a night won', 'won');
  await p.click('#nAgain'); const r2 = await until(p, (s) => s.overlay === 'nightDone', 300000); await p.waitForTimeout(500); ok(!!r2 && (await saveOf(p)).coins === coins0 + 25 && /replay pays no coins|No star this time/.test(await p.locator('#nCoins').innerText()), 'a replay pays nothing'); await look(p, 'a replay', 'replay');
  await p.click('#nBack'); ok((await tk(p)).overlay === 'nights' && /★/.test(await p.locator('[data-night=monitor]').innerText()) && /1 of 12/.test(await p.locator('#nStars').innerText()), 'All nights: the star is on the card'); await look(p, 'the list with a star', 'list-star');
  await p.click('[data-night=monitor]'); ok(/Play again/.test(await p.locator('#nPlay').innerText()) && /no coins/.test(await p.locator('#nWin').innerText()), 'a starred night says a replay pays no coins'); await p.click('#nPlay'); ok(!!(await until(p, (s) => s.run && !s.overlay, 30000)), 'and plays again with no card first'); await hop(p, 'Escape'); await p.click('#pQ'); ok((await tk(p)).overlay === 'nights', 'leaving a night goes back to the list'); await p.click('#bk'); ok((await tk(p)).overlay === 'menu' && /1 of 12 stars/.test(await p.locator('#mNightsTxt').innerText()), 'and the menu counts the star'); await p.close();

  // the whole list open, half starred
  const a = await wide({ ...told, ...kit, beaten: upto('lynx'), nights: { stars: N.NIGHTS.slice(0, 6).map((x) => x.id), told: true } }); await a.click('#mNights'); ok(await a.locator('#nList button:enabled').count() === 12 && await a.locator('.tk-ngot').count() === 6, 'every night open, six starred'); await look(a, 'all twelve open', 'all');
  await a.click('[data-night=lynx]'); await look(a, 'the last night’s card', 'card-lynx'); await a.click('#nPlay'); ok(!!(await until(a, (s) => s.run && !s.overlay, 30000)), 'the twelfth night starts'); await a.waitForTimeout(400); await readable(a, 'the last night on court'); await shot(a, 'night-court-lynx'); await a.close();
}
ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
console.log(fails ? `takraw e2e: ${fails} FAILED` : 'takraw e2e: ALL PASSED');
await b.close();
process.exit(fails ? 1 : 0);
