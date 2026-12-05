// Skyline Guardians, chapter 7: Light-up, in the browser, muted (packet C-orchard): every stage played with real keys.
// Needs `npm run dev` (or BASE_URL) and Playwright.
//
// It starts the chapter with packet U's hook, `window.__skyline().playChapter(7, stage)` (the chapter is not in LIVE yet).
// Each stage is set up where its idea starts (the hero put in front of the lit arch, under the gold gift, outside the
// Istana's green line, in front of the ribbon-mech) and the idea itself is done with real keys: W through each lit arch,
// W into each falling gift and W over the basket, I held on a rider until it is past the line then J, and J, J (and U
// once) on the two bulbs. Help on for 7.1 to 7.3, help off for the ribbon-mech.
//
// The scene draws the chapter through its drawer (packet S). The page doesn't expose the scene, so to check what the
// drawer puts up this test also runs a second copy of it against a scene of its own, every frame, and looks in that; the
// screenshots show the page's own. It teleports to each target and, in the boss, holds the band back once it has been
// seen, so the band's dodge is not played with keys here (the engine tests cover it).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? process.cwd() + '/')('playwright')); }
const base = process.env.BASE_URL ?? 'http://localhost:3000', SHOTS = process.env.SHOTS, gpu = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : [];
const b = await chromium.launch({ args: ['--mute-audio', ...gpu] }), p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), errors = []; let n = 0;
const ok = (v, m) => { assert.ok(v, m); n++; }, wait = (ms) => p.waitForTimeout(ms), shot = (f) => (SHOTS ? p.screenshot({ path: `${SHOTS}/skyline-orchard-${f}.png` }) : null);
p.on('pageerror', (e) => errors.push(String(e.stack ?? e))); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const PRE = 'const d = window.__skyline(), g = d.game, C = window.__orchard, s = C && g && g.chapter?.n === 7 && C.orchardOf(g), m = s && s.mech;';
const G = (js) => p.evaluate(`(() => { ${PRE} ${js} })()`);
const until = (js, msg, timeout = 10000) => p.waitForFunction(`(() => { ${PRE} ${js} })()`, null, { timeout, polling: 30 }).then(() => ok(true, msg), () => { throw new Error(`timed out: ${msg}`); });
const line = (sub, msg) => until(`return document.querySelector('.sg-goal')?.textContent.includes(${JSON.stringify(sub)})`, msg);
/** put the hero `back` metres from a point (on the side of `from`, or where it is now), level with it, facing it, flying */
const before = (x, y, z, back, from = null) => G(`const [x, y, z] = [${x}, ${y}, ${z}], f = ${JSON.stringify(from)}; let ox = f ? f[0] - x : g.hero.x - x, oz = f ? f[1] - z : g.hero.z - z; const L = Math.hypot(ox, oz) || 1; ox /= L; oz /= L;
  const hx = x + ox * ${back}, hz = z + oz * ${back}; Object.assign(g.hero, { x: hx, y: y - C.BODY_Y, z: hz, yaw: Math.atan2(ox, oz), vx: 0, vy: 0, vz: 0, state: 'fly', t: 0, pad: null, left: null }); g.invuln = 240;`);
const full = () => until('return g.power >= g.powerMax * 0.8', 'the power bar fills while I is let go', 15000);
const go = async () => { if (await G('return d.intro >= 0')) { await p.keyboard.press('Space'); await until('return d.intro === -1', 'Space closes the card'); } };
const beacon = async (n) => {
  const [x, y, z] = await G('return g.spec.beacon'); await before(x, y, z, 6, [x + 10, z]);
  await p.keyboard.down('w'); await until(`return d.intro === ${n} || g.active`, `W into the beacon opens 7.${n + 1}`, 5000); await p.keyboard.up('w');
};
const next = async (n) => { await until(`return g.stage === ${n}`, `stage ${n} clears`); await wait(200); await go(); await beacon(n); await go(); };

const ready = async () => { await p.waitForSelector('main[data-ready="true"]', { timeout: 90000 }); };
await p.goto(`${base}/skyline?seed=7`); await ready();
await p.evaluate(() => { localStorage.removeItem('skyline-run-v1'); localStorage.removeItem('skyline-run-v2'); }); await p.reload(); await ready();
/** the chapter's module (the page's own instance: dev may have added ?t= to its URL), and a second copy of the drawer */
async function drawer() {
  await p.evaluate(async () => {
    const res = performance.getEntriesByType('resource').map((e) => e.name), find = (re, d) => res.find((u) => re.test(u)) ?? d;
    const C = await import(find(/\/lib\/skyline-chapter-orchard\.ts/, '/lib/skyline-chapter-orchard.ts')), K = await import(find(/\/lib\/skyline-game\.ts/, '/lib/skyline-game.ts'));
    const D = await import(find(/\/lib\/skyline-chapter-orchard-scene\.ts/, '/lib/skyline-chapter-orchard-scene.ts')), T = await import('/node_modules/three/build/three.webgpu.js');
    window.__orchard = { ...C, BODY_Y: K.BODY_Y };
    if (window.__oDraw) return;
    const ctx = { scene: new T.Scene(), root: new T.Group(), model: () => null }, dr = D.SCENE.create(ctx); window.__oDraw = { ctx, frames: 0 };
    const tick = () => { const g = window.__skyline().game; if (g && g.chapter?.n === 7) { dr.frame(g, 1 / 60); window.__oDraw.frames++; } requestAnimationFrame(tick); }; tick();
  });
}
await drawer();
const shown = (name) => G(`const o = window.__oDraw.ctx.root.getObjectByName(${JSON.stringify(name)}); return !!o && o.visible`);
// the drawer's module must see the page's state: the same orchardOf
const same = () => G('return C.orchardOf(g) === s');

// ---- 7.1 Arch by arch: fly through each lit arch along Orchard Road before it goes dark ----
await G('d.playChapter(7, 0)'); await until('return g.chapter?.n === 7 && d.intro === 99', 'playChapter(7) opens chapter 7 on its card'); await shot('0-opening');
await go(); await line('beacon', 'the goal line sends you to the first beacon'); await beacon(0);
await until("return document.querySelector('.sg-new')?.textContent.length > 0", 'the stage card has its New: line'); await shot('1a-card'); await go();
await line('arch', 'the goal line asks for the lit arch'); ok(await same(), 'the test reads the page\'s own chapter state');
ok(await shown('arch-lit') && await shown('arch-timer'), 'the drawer puts up the lit arch and its draining timer'); await shot('1-arch');
const nArch = await G('return C.ARCH_AT.length');
for (let i = 0; i < nArch && (await G('return g.stage === 0')); i++) {
  await until('return s.litT > 0 || g.stage > 0', `arch ${i + 1} is lit`, 6000);
  const [x, y, z] = await G(`return C.ARCH_AT[${i}]`); await before(x, y, z, 7, [x + 10, z]);
  await p.keyboard.down('w'); await until(`return s.cur > ${i} || g.stage > 0`, `W through lit arch ${i + 1} counts`, 4000); await p.keyboard.up('w');
}
await next(1);

// ---- 7.2 Gift drop: catch the falling gifts (W into each), carry them, W over the basket at the tree ----
await line('gift', 'the goal line asks for the gifts'); await until('return C.nextGift(s) !== null', 'a gift falls from ION', 8000);
ok(await shown('basket-ring') && await shown('gift-box'), 'the drawer puts up the basket and the gifts'); await shot('2-gifts');
for (let k = 0; k < 12 && (await G('return g.stage === 1 && g.active')); k++) {
  await until('return C.nextGift(s) !== null || g.carrying || g.stage > 1', 'a gift is falling', 8000);
  if (await G('return !g.carrying && C.nextGift(s) !== null')) {
    const c = await G('const c = C.nextGift(s); return [c.x, c.y - 2, c.z]'); await before(c[0], c[1], c[2], 9, [c[0], c[2] + 10]);
    await p.keyboard.down('w'); await until("return g.carrying || s.gifts.some((c) => c.state === 'held') || g.stage > 1", `W into gift ${k + 1} catches it`, 5000); await p.keyboard.up('w');
    if (k === 0) await shot('2b-held');
  }
  const was = await G('return s.delivered');
  const B = await G('return C.BASKET'); await before(B.x, 5, B.z, 12, [B.x, B.z - 10]);
  await p.keyboard.down('w'); await until(`return s.delivered > ${was} || g.stage > 1`, `W over the basket drops gift ${k + 1} in`, 5000); await p.keyboard.up('w');
}
await next(2);

// ---- 7.3 Istana hush: hold I to pull each rider out past the green line, then J ----
ok(await G("return g.has('tractor')"), 'the tractor is lent at 7.3'); await line('hold I', 'the goal line says to hold I');
ok(await shown('istana-line'), 'the drawer puts up the green line'); await shot('3-lawn');
// J inside the line does nothing
{
  const r = await G("const q = s.riders.find((r) => r.state === 'hide'), o = g.drones.find((d) => d.id === q.id); return [o.x, o.y, o.z, q.id]");
  await before(r[0], r[1], r[2], 6); await p.keyboard.press('j'); await wait(400);
  ok(await G(`return s.riders.find((q) => q.id === ${r[3]}).state === 'hide' && s.downed === 0`), 'J inside the green line does nothing');
}
for (let k = 0; k < 8 && (await G('return g.stage === 2 && g.active')); k++) {
  const r = await G("const q = s.riders.find((r) => r.state === 'hide'); if (!q) return null; const o = g.drones.find((d) => d.id === q.id); return [o.x, o.y, o.z, q.id]"); if (!r) break;
  await full();
  // outside the line, on the line through the rider, facing it
  await G(`const L = C.LAWN, dx = ${r[0]} - L.x, dz = ${r[2]} - L.z, l = Math.hypot(dx, dz) || 1, hx = L.x + dx / l * (L.r + 7), hz = L.z + dz / l * (L.r + 7);
    Object.assign(g.hero, { x: hx, y: ${r[1]} - C.BODY_Y, z: hz, yaw: Math.atan2(-(${r[0]} - hx), -(${r[2]} - hz)), vx: 0, vy: 0, vz: 0, state: 'fly', t: 0, pad: null, left: null }); g.invuln = 240;`);
  await p.keyboard.down('i'); await until(`return s.riders.find((q) => q.id === ${r[3]}).state !== 'hide'`, `holding I pulls rider ${k + 1} out past the line`, 6000); await p.keyboard.up('i');
  if (k === 0) { ok(await G("return window.__oDraw.ctx.root.children.some((o) => o.visible && o.type === 'Group' && o.children.length === 4)"), 'the dazed stars show over the rider'); await shot('3b-out'); }
  for (let j = 0; j < 20 && (await G(`return s.riders.find((q) => q.id === ${r[3]}).state === 'out'`)); j++) {
    await G(`const o = g.drones.find((d) => d.id === ${r[3]}); g.hero.yaw = Math.atan2(-(o.x - g.hero.x), -(o.z - g.hero.z))`); await p.keyboard.press('j'); await wait(180);
  }
  ok(await G(`return s.riders.find((q) => q.id === ${r[3]}).state === 'down' || g.stage > 2`), `J outside the line downs rider ${k + 1}`);
}
await next(3);

// ---- 7.4 Ribbon-mech: help off. Dodge the band, then J, J on the two bulbs (and U once) ----
await p.reload(); await ready(); await p.keyboard.press('t'); ok(!(await G('return d.story.assist')), 'T turns help off');
await G('d.playChapter(7, 3)'); await until('return g.chapter?.n === 7 && g.stage === 3 && !g.assist', 'playChapter(7, 3) starts the ribbon-mech with help off'); await drawer();
await beacon(3); await go(); ok(await G("return g.has('pods')"), 'the rockets are lent at 7.4');
ok(await shown('rig-ribbon') && await same(), 'the drawer puts up the ribbon-mech'); await shot('4-mech');
const face = () => before(-560, 31, -293, 22, [-560, -330]);
await face(); await until("return m.band === 'warn'", 'after docking it swings the red band first', 8000);
await line('band', 'the goal line warns about the band'); ok(await shown('ribbon-band'), 'the drawer puts up the red band'); await shot('5-band');
await G('g.invuln = 600'); await until("return m.band === 'off' && m.lit", 'the bulbs glow after the band', 8000);
await line('bulbs', 'the goal line asks for both bulbs');
let usedU = false;
for (let k = 0; k < 60 && (await G('return !g.won')); k++) {
  // hold the band back once it has been seen
  await G("if (m.band === 'off') m.bt = 0; g.invuln = 600");
  if (!(await G("return m.state === 'idle' && m.band === 'off' && m.lit"))) { await wait(150); continue; }
  await face();
  if (!usedU && (await G('return m.layers === 2'))) {
    await G('g.power = g.powerMax; g.podCd = 0'); const was = await G('return m.layers'); await p.keyboard.press('u');
    await until(`return m.layers < ${was} || g.won`, 'one U volley hits both bulbs and unwraps a layer', 5000); usedU = true; continue;
  }
  await p.keyboard.press('j'); await wait(200);
  if (await G('return m.pinged[0] !== m.pinged[1]')) { if (k < 3) { ok(await shown('bulb-window'), 'the gold ring marks the other bulb'); await shot('6-window'); } await p.keyboard.press('j'); await wait(250); }
}
ok(usedU, 'U was used on the bulbs');
await until("return g.won && m.state === 'down'", 'the last layer brings the ribbon-mech down and wins the chapter', 8000); await wait(800); await shot('7-won');
ok(await G('return window.__oDraw.frames > 100'), 'the drawer ran every frame');
ok(errors.length === 0, `no page errors: ${errors.join(' | ')}`);
await b.close();
console.log(`skyline chapter 7 (orchard) e2e: ${n} checks passed`);
