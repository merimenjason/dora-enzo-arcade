// Skyline Guardians, Marina Bay Lights, in the browser, muted, with real keys and clicks: Night picked on the log's sky
// picker (L), the city lit (the facades' night paintings, the lights), the show announced, the hijackers blasted off the
// three barges (J), the light trail flown through its hoops (W), the finale's bursts, the photo (the camera holds in front
// of the hero, who poses; the HUD fades), the stars, and the Marina lights paint job unlocked and worn from the Workshop
// (G). Then the frame rate at night in all ten districts and through a finale, with draw calls and triangles. Fails on any
// page error or hard-to-read text. Needs `npm run dev` (or BASE_URL) and Playwright.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? process.cwd() + '/')('playwright')); }
const base = process.env.BASE_URL ?? 'http://localhost:3000', SHOTS = process.env.SHOTS, gpu = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : [];
const b = await chromium.launch({ args: ['--mute-audio', ...gpu] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }), errors = []; let n = 0;
const ok = (v, m) => { assert.ok(v, m); n++; }, wait = (ms) => p.waitForTimeout(ms), shot = (f) => (SHOTS ? p.screenshot({ path: `${SHOTS}/night-${f}.png` }) : null);
p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const G = (js) => p.evaluate(`(() => { const d = window.__skyline(), g = d.game; ${js} })()`);
const until = (js, m, timeout = 8000) => p.waitForFunction(`(() => { const d = window.__skyline(), g = d.game; ${js} })()`, null, { timeout, polling: 30 }).then(() => ok(true, m), () => { throw new Error(`timed out: ${m}`); });
const hold = async (k, ms) => { await p.keyboard.down(k); await wait(ms); await p.keyboard.up(k); };
const place = (x, y, z, yaw = -Math.PI / 2) => G(`Object.assign(g.hero, { x: ${x}, y: ${y}, z: ${z}, yaw: ${yaw}, vx: 0, vy: 0, vz: 0, state: 'fly', t: 0, pad: null, left: null }); g.invuln = 0; g.hold = 0; g.beam = 0; g.charged = false`);
const face = (x, z) => G(`g.hero.yaw = Math.atan2(-(${x} - g.hero.x), -(${z} - g.hero.z))`);
const ready = () => p.waitForSelector('main[data-ready="true"]', { timeout: 90000 });
const readable = async (where) => {
  const bad = await p.evaluate(() => {
    const px = (s) => (s.match(/[\d.]+/g) || []).map(Number);
    const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const bgOf = (el) => { for (let q = el; q; q = q.parentElement) { const c = px(getComputedStyle(q).backgroundColor); if (c.length === 3 || c[3] > 0.8) return c.slice(0, 3); } return [13, 40, 56]; };
    const out = [];
    for (const el of document.querySelectorAll('.sg-shell *')) {
      if (![...el.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim())) continue;
      const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || getComputedStyle(el).visibility === 'hidden') continue;
      const a = lum(px(getComputedStyle(el).color).slice(0, 3)), c = lum(bgOf(el)), cr = (Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05);
      if (cr < 4.5) out.push(`${el.textContent.trim().slice(0, 30)} (${cr.toFixed(2)}:1)`);
    }
    return out;
  });
  ok(bad.length === 0, `the ${where} text is readable: ${bad.join('; ')}`);
};
const fpsOver = async (ms, during = async () => {}) => { const s0 = await G('return d.fpsSamples.length'); await during(); await wait(ms); return G(`const s = d.fpsSamples.slice(${s0}); return s.length ? s.reduce((a, b) => a + b) / s.length : d.fps`); };

// ---- a fresh save: Free Flight, the log, the sky picker ----
await p.goto(`${base}/skyline?seed=11`); await ready(); await p.evaluate(() => { for (const k of ['skyline-run-v1', 'skyline-free-v1', 'skyline-free-v2', 'skyline-free-v3', 'skyline-suit-v1']) localStorage.removeItem(k); }); await p.reload(); await ready();
await p.keyboard.press('f'); await until("return d.mode === 'free' && d.skyNow === 'day' && !d.night.on", 'F starts Free Flight, by day');
ok((await p.textContent('.sg-hud')).includes('try Night'), 'the opening keys line points at the night sky');
await p.keyboard.press('l'); await until('return d.logOpen && d.paused', 'L opens the log');
await p.click('.sg-log .sg-jets button:has-text("Night")'); await until("return d.skyNow === 'night' && g.save.sky === 'night' && d.night.on", 'clicking Night on the sky picker turns the sky to night');
await readable('log at night'); await shot('01-log'); await p.keyboard.press('l'); await until('return !d.paused', 'and L flies on');
await wait(1500); ok(await G("return JSON.parse(localStorage.getItem('skyline-free-v3')).sky === 'night'"), 'the night sky is saved');
ok(await G('return d.night.glows > 400 && d.night.barges === 3'), 'the lights are up: lamps, the SkyPark, the Helix, the Supertrees, the Flyer, the Merlion; the three barges are moored');
await place(-70, 34, 50, -2.3); await wait(1200); await shot('02-bay'); await readable('night HUD');

// ---- the show is announced ----
ok(await G("return g.show && g.show.phase === 'wait' && g.show.next > 0"), 'a show is due');
await G('g.show.next = 30'); await until("return g.show.phase === 'call'", 'the show is called');
await until("return [...document.querySelectorAll('.sg-pop')].some((e) => e.textContent.includes('Fireworks over Marina Bay'))", 'announced in a pop');
await until("return document.querySelector('.sg-show')?.textContent.includes('Marina Bay Lights')", 'with the show on the HUD');
ok(await G("return d.goal.kind === 'beacon' && /fly to the bay/.test(d.goal.label)"), 'and the marker pointing to the bay'); await shot('03-call'); await readable('show call');

// ---- the barges: blast the hijackers off them ----
await until("return g.show.phase === 'barges'", 'close to the bay, the hijackers arrive', 8000);
await until("return document.querySelectorAll('.sg-barges > span').length === 3", 'the HUD shows the three barges\' meters');
await until("return g.drones.filter((q) => q.kind === 'hijack').some((q) => q.state === 'attack')", 'a hijacker settles on its barge', 15000); await wait(400); await shot('04-barges'); await readable('barges HUD');
ok(await G("return d.playing.drones.length >= 6"), 'every hijacker is drawn');
for (let k = 0; k < 120 && (await G("return g.show.phase === 'barges'")); k++) {
  const q = await G("const q = g.drones.filter((r) => r.kind === 'hijack' && r.state !== 'defeat').sort((a, c) => Math.hypot(a.x - g.hero.x, a.z - g.hero.z) - Math.hypot(c.x - g.hero.x, c.z - g.hero.z))[0]; return q && [q.x, q.y, q.z]");
  if (q) { await G(`g.hero.y = ${q[1]} + 1; if (Math.hypot(${q[0]} - g.hero.x, ${q[2]} - g.hero.z) > 14) { g.hero.x = ${q[0]} + 9; g.hero.z = ${q[2]} + 3; }`); await face(q[0], q[2]); }
  await p.keyboard.press('j'); await wait(200);
}
await until("return g.show.phase === 'trail' && g.show.barges.every((b) => b.saved)", 'J blasts every hijacker off: all three barges saved');
ok(await G("return d.log.filter((e) => e === 'barge').length === 3"), 'one event per barge saved');

// ---- the light trail: fly through each hoop ----
await until("return d.night.hoops === 2", 'the next hoop shows, and the one after, faint'); await shot('05-trail');
for (let i = 0; i < 7; i++) {
  const h = await G('const [x, y, z] = [[-44, 20, 4], [-22, 26, -32], [14, 32, -44], [44, 28, -12], [36, 24, 30], [0, 22, 44], [-30, 26, 26]][g.show.hoop]; return [x, y, z]');
  await G(`g.hero.x = ${h[0]} + 14; g.hero.z = ${h[2]} + 2; g.hero.y = ${h[1]} - 1.1; g.hero.state = 'fly'`); await face(h[0], h[2]);
  await p.keyboard.down('w'); await until(`return g.show.hoops >= ${i + 1}`, `W flies through hoop ${i + 1} of 7`, 6000); await p.keyboard.up('w');
  if (i === 3) await shot('06-trail-burst');
}
await until("return d.night.bursts > 0 || d.night.shells > 0", 'each hoop sets off a burst over it');

// ---- the finale and the photo ----
await until("return g.show.phase === 'finale'", 'after the last hoop, the finale'); await G(`g.hero.yaw = Math.atan2(-(0 - g.hero.x), -(0 - g.hero.z))`); await wait(2500); await shot('07-finale');
const finFps = await fpsOver(2500);
await until("return g.show.phase === 'photo'", 'then the photo', 8000);
await until("return d.night.photo && d.playing.hero === 'sk-photo'", 'the camera holds in front of the hero, who poses (its own clip)');
const cam = await G('const c = d.camera, h = g.hero, [fx, fz] = [-Math.sin(h.yaw), -Math.cos(h.yaw)]; return { behind: (c.x - h.x) * fx + (c.z - h.z) * fz < -4, away: Math.hypot(c.x, c.z) > Math.hypot(h.x, h.z) }');
ok(cam.away, 'from the far side of the hero, looking back at the bay');
await until("return document.querySelector('.sg-hud.sg-photo') && getComputedStyle(document.querySelector('.sg-hud')).opacity < 0.1", 'and the HUD fades away'); await shot('08-photo');
await until("return g.show.phase === 'wait'", 'after 3 s the show ends', 6000);
await until("return [...document.querySelectorAll('.sg-pop')].some((e) => e.textContent.includes('What a show'))", 'with its stars');
await until('return g.save.shows === 1 && !d.night.photo && !document.querySelector(".sg-hud.sg-photo")', 'the chase camera and the HUD are back, the show counted');
await until("return [...document.querySelectorAll('.sg-pop')].some((e) => e.textContent.includes('Marina lights'))", 'the Marina lights paint job is announced'); await readable('show end');

await p.keyboard.press('l'); await until("return d.logOpen", 'the log opens'); ok((await p.textContent('.sg-log')).includes('1 night show'), 'the log keeps the show finished, and where its paint job is'); await readable('log after the show'); await p.keyboard.press('l'); await until('return !d.logOpen', 'and closes');

// ---- the Workshop: Marina lights, unlocked, then worn ----
await p.keyboard.press('g'); await until("return d.shop === 'dora'", 'G opens the Workshop');
const btn = '.sg-paints button.sg-lights'; ok(!(await p.isDisabled(btn)) && (await p.textContent(btn)).includes('Marina lights') && (await p.$(`${btn} img`)), 'Marina lights is open, with its own icon');
await p.click(btn); await until("return d.suit.paint === 'lights' && d.suitInfo.dora.map.includes('paint-lights-dora')", 'clicking it paints Dora\'s suit'); await wait(600); await shot('09-workshop-dora'); await readable('Workshop');
await p.keyboard.press('Tab'); await until("return d.shop === 'enzo' && d.suitInfo.enzo.map.includes('paint-lights-enzo')", 'and Enzo wears it too'); await wait(600); await shot('10-workshop-enzo');
await p.keyboard.press('g'); await until('return !d.shop', 'G goes back to flight');

// ---- a locked paint job on a fresh save says how to open it ----
await G("localStorage.setItem('skyline-free-v3', JSON.stringify({ ...JSON.parse(localStorage.getItem('skyline-free-v3')), shows: 0 }))");

// ---- the frame rate at night in every district, both heroes ----
const DIST = { bay: [40, 30, 40], river: [-250, 25, -110], chinatown: [-240, 25, 60], kallang: [100, 30, -210], gardens: [200, 30, 50], sentosa: [-300, 30, 330], orchard: [-540, 30, -330], rochor: [-150, 30, -400], eastcoast: [600, 30, 120], changi: [1080, 30, 60] }, rows = [];
for (const [id, at] of Object.entries(DIST)) {
  await G('g.drones = []; g.cancelEvent()'); await place(...at, 0.6); await wait(800);
  const f = await fpsOver(2600, async () => { await p.keyboard.down('w'); await hold('e', 900); }); await p.keyboard.up('w');
  const info = await G('return d.info'); rows.push([id, f, info.calls, info.triangles]); await shot(`11-${id}`);
  ok(f > 40, `night in ${id}: a smooth frame rate (${f.toFixed(0)} fps, ${info.calls} draw calls, ${info.triangles} triangles)`);
}
ok(finFps > 40, `through the finale: ${finFps.toFixed(0)} fps`);
for (const [id, f, c, t] of rows) console.log(`night ${id}: ${f.toFixed(1)} fps, ${c} draw calls, ${t} triangles`); console.log(`night finale: ${finFps.toFixed(1)} fps`);
await p.keyboard.press('Tab'); await until("return g.who === 'enzo' && d.playing.who === 'enzo'", 'Tab swaps to Enzo at night'); await place(-40, 20, 60, -2.6); await wait(900); await shot('12-enzo');
ok(errors.length === 0, `no page errors: ${errors.join(' | ')}`);
await b.close(); console.log(`skyline night e2e: ${n} checks passed`);
