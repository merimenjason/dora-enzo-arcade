// Skyline Guardians, chapter 4: Grove lights, in the browser, muted (packet C-gardens): every stage played with real keys.
// Needs `npm run dev` (or BASE_URL) and Playwright.
//
// It starts the chapter with packet U's hook, `window.__skyline().playChapter(4, stage)` (the chapter is not in LIVE yet).
// Each stage is set up where its idea starts (the hero put in front of the switch, the rider, the crate, the pin, the
// core) and the idea itself is done with real keys: W into a switch and each beacon, I held on a rider, I held to lift the
// crate with W and C to carry it and set it down, I held on each pin, J on the core. Help on for 4.1 to 4.3, help off for
// the kite-rig.
//
// The scene draws the chapter through its drawer (packet S). The page doesn't expose the scene, so to check what the
// drawer puts up this test also runs a second copy of it against a scene of its own, every frame, and looks in that; the
// screenshots show the page's own. It teleports to each target and, in the core fight, holds the band back, so the band's
// dodge is not played with keys here (the engine tests cover it).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? process.cwd() + '/')('playwright')); }
const base = process.env.BASE_URL ?? 'http://localhost:3000', SHOTS = process.env.SHOTS, gpu = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : [];
const b = await chromium.launch({ args: ['--mute-audio', ...gpu] }), p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), errors = []; let n = 0;
const ok = (v, m) => { assert.ok(v, m); n++; }, wait = (ms) => p.waitForTimeout(ms), shot = (f) => (SHOTS ? p.screenshot({ path: `${SHOTS}/skyline-gardens-${f}.png` }) : null);
p.on('pageerror', (e) => errors.push(String(e.stack ?? e))); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const G = (js) => p.evaluate(`(() => { const d = window.__skyline(), g = d.game, C = window.__gardens, s = C && g && g.chapter?.n === 4 && C.gardensOf(g); ${js} })()`);
const until = (js, m, timeout = 10000) => p.waitForFunction(`(() => { const d = window.__skyline(), g = d.game, C = window.__gardens, s = C && g && g.chapter?.n === 4 && C.gardensOf(g); ${js} })()`, null, { timeout, polling: 30 }).then(() => ok(true, m), () => { throw new Error(`timed out: ${m}`); });
const line = (sub, m) => until(`return document.querySelector('.sg-goal')?.textContent.includes(${JSON.stringify(sub)})`, m);
/** put the hero `back` metres from a point, level with it and facing it, flying, briefly safe */
const before = (x, y, z, back, from = null) => G(`const [x, y, z] = [${x}, ${y}, ${z}], f = ${JSON.stringify(from)}; let ox = f ? x - f[0] : g.hero.x - x, oz = f ? z - f[1] : g.hero.z - z; const L = Math.hypot(ox, oz) || 1; ox /= L; oz /= L;
  const hx = x + ox * ${back}, hz = z + oz * ${back}; Object.assign(g.hero, { x: hx, y: y - C.BODY_Y, z: hz, yaw: Math.atan2(ox, oz), vx: 0, vy: 0, vz: 0, state: 'fly', t: 0, pad: null, left: null }); g.invuln = 240;`);
/** let go of I until the power bar has filled again (it refills only while nothing draws on it) */
const full = () => until('return g.power >= g.powerMax * 0.8', 'the power bar fills while I is let go', 15000);
/** close the chapter or stage card if one is up (Space) */
const go = async () => { if (await G('return d.intro >= 0')) { await p.keyboard.press('Space'); await until('return d.intro === -1', 'Space closes the card'); } };
/** the next stage: its card, then W into its golden beacon starts it */
const next = async (n) => {
  await until(`return g.stage === ${n}`, `stage ${n} clears`); await wait(200); await go();
  const [x, y, z] = await G('return g.spec.beacon'); await before(x, y, z, 6, [x + 10, z]);
  await p.keyboard.down('w'); await until('return g.active', `W into the beacon starts 4.${n + 1}`, 5000); await p.keyboard.up('w'); await go();
};

const ready = async () => { await p.waitForSelector('main[data-ready="true"]', { timeout: 90000 }); };
await p.goto(`${base}/skyline?seed=7`); await ready();
await p.evaluate(() => { localStorage.removeItem('skyline-run-v1'); localStorage.removeItem('skyline-run-v2'); }); await p.reload(); await ready();
/** the chapter's module (for its numbers), and a second copy of its drawer run every frame */
async function drawer() {
  await p.evaluate(async () => {
    // the same module instance as the page's (the dev server may have added a ?t= to its URL), for gardensOf's state
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/lib\/skyline-chapter-gardens\.ts/.test(n)) ?? '/lib/skyline-chapter-gardens.ts';
    const C = await import(url), K = await import('/lib/skyline-game.ts'), D = await import('/lib/skyline-chapter-gardens-scene.ts'), T = await import('/node_modules/three/build/three.webgpu.js');
    window.__gardens = { ...C, BODY_Y: K.BODY_Y };
    if (window.__gDraw) return;
    const ctx = { scene: new T.Scene(), root: new T.Group(), model: () => null }, dr = D.SCENE.create(ctx); window.__gDraw = { ctx, frames: 0 };
    const tick = () => { const g = window.__skyline().game; if (g && g.chapter?.n === 4) { dr.frame(g, 1 / 60); window.__gDraw.frames++; } requestAnimationFrame(tick); }; tick();
  });
}
await drawer();
const drawn = (name) => G(`return !!window.__gDraw.ctx.root.getObjectByName(${JSON.stringify(name)})`);

// ---- 4.1 Switch the grove on: fly into each switch on top of the Supertrees ----
await G('d.playChapter(4, 0)'); await until('return g.chapter?.n === 4 && d.intro === 99', 'playChapter(4) opens chapter 4 on its card'); await shot('0-opening');
await go(); await line('beacon', 'the goal line sends you to the first beacon');
{ const [x, y, z] = await G('return g.spec.beacon'); await before(x, y, z, 6, [x + 10, z]); await p.keyboard.down('w'); await until('return d.intro === 0 || g.active', 'W into the beacon opens 4.1', 5000); await p.keyboard.up('w'); }
await until("return document.querySelector('.sg-new')?.textContent.length > 0", 'the stage card has its New: line'); await shot('1a-card'); await go();
await line('switch', 'the goal line asks for the switches'); await shot('1-switches');
ok(await drawn('switch') && await drawn('kaki'), 'the drawer puts up the switches and Kaki');
const nSw = await G('return C.SWITCHES.length');
for (let i = 0; i < nSw; i++) {
  const [x, y, z] = await G(`return C.SWITCHES[${i}]`); await before(x, y, z, 3, [x - 10, z]);
  await p.keyboard.down('w'); await until(`return s.lit[${i}] || g.stage > 0`, `W into switch ${i + 1} lights it`, 4000); await p.keyboard.up('w');
}
await next(1);

// ---- 4.2 Reel them in: the tractor, lent here; hold I on each tangled rider ----
ok(await G("return g.has('tractor')"), 'the tractor is lent at 4.2'); await line('hold I', 'the goal line says to hold I'); await shot('2-riders');
for (let k = 0; k < 6 && (await G('return g.stage === 1 && g.active')); k++) {
  const [x, y, z, id] = await G("const q = g.goal(), r = g.drones.filter((o) => s.riders.includes(o.id) && o.state !== 'defeat').sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z))[0]; return [r.x, r.y, r.z, r.id]");
  await full(); await before(x, y, z, 10); await p.keyboard.down('i');
  await until(`return g.stage > 1 || g.drones.find((o) => o.id === ${id})?.state === 'defeat'`, `holding I reels rider ${k + 1} in`, 6000); await p.keyboard.up('i'); await wait(100);
}
await next(2);

// ---- 4.3 Orchid tow: lift the crate on the beam, carry it to the Flower Dome, set it down with C ----
await line('orchid crate', 'the goal line points at the crate'); ok(await drawn('orchid-crate'), 'the drawer puts up the crate');
{ const c = await G('return [s.crate.x, s.crate.y, s.crate.z]'); await before(c[0], c[1] + 3, c[2], 7); }
await full(); await p.keyboard.down('i'); await until('return s.crate.held', 'holding I lifts the crate'); await shot('3-crate');
await line('Flower Dome', 'the goal line points at the gold pad');
// fly it there with W (the beam's drag slows you), turned towards the pad as a player would
await p.keyboard.down(' '); await wait(500); await p.keyboard.up(' '); await p.keyboard.down('w');
for (let k = 0; k < 200 && (await G('const p = C.DOME_PAD; return Math.hypot(p.x - g.hero.x, p.z - g.hero.z) > 2.5')); k++) { await G('const p = C.DOME_PAD; g.hero.yaw = Math.atan2(-(p.x - g.hero.x), -(p.z - g.hero.z))'); await wait(100); }
await p.keyboard.up('w'); ok(await G('return s.crate.held'), 'the crate is still on the beam over the pad'); await shot('3b-pad');
await p.keyboard.down('c'); await until('return g.stage === 3 || s.crate.done', 'C sets the crate down on the gold pad', 8000); await p.keyboard.up('c'); await p.keyboard.up('i');
await next(3);

// ---- 4.4 Cloud Forest kite-rig: pull the pins (I), dodge the band, blast the core (J) ----
// the boss with help off: back to the start card, T, and the chapter at stage 4
await p.reload(); await ready(); await p.keyboard.press('t'); ok(!(await G('return d.story.assist')), 'T turns help off');
await G('d.playChapter(4, 3)'); await until('return g.chapter?.n === 4 && g.stage === 3 && !g.assist', 'playChapter(4, 3) starts the kite-rig with help off'); await drawer();
{ const [x, y, z] = await G('return g.spec.beacon'); await before(x, y, z, 6, [x + 10, z]); await p.keyboard.down('w'); await until('return d.intro === 3 || g.active', 'W into the beacon opens 4.4', 5000); await p.keyboard.up('w'); await go(); } await line('gold pins', 'the goal line asks for the pins'); ok(await drawn('rig-kite') && await drawn('anchor-pin'), 'the drawer puts up the rig and the pins');
await shot('4-pins');
for (let k = 0; k < 6 && (await G("return !s.rig.core && s.rig.state !== 'sag'")); k++) {
  const pin = await G('const left = s.pins.filter((q) => !q.out); return left.length ? [left[0].x, left[0].y, left[0].z, s.pins.indexOf(left[0])] : null'); if (!pin) break;
  await full(); await before(pin[0], pin[1], pin[2], 12, [236, 92]); await p.keyboard.down('i');
  await until(`return s.pins[${pin[3]}].out`, `holding I pulls pin ${k + 1}`, 6000); await p.keyboard.up('i'); await wait(80);
}
await until("return s.rig.state === 'sag' || s.rig.core !== null", 'the last pin out makes the rig sag'); await line('kite-rig', 'the goal line moves on to the sagging rig and its core');
await until('return s.rig.core !== null', 'the core shows after the sag', 6000);
// the red band: set one off by hand and watch it get drawn
await G("s.rig.state = 'warn'; s.rig.t = 0; s.rig.bandY = g.hero.y + C.BODY_Y"); await wait(120);
ok(await G("return window.__gDraw.ctx.root.children.some((o) => o.visible && o.geometry && o.geometry.type === 'CylinderGeometry' && o.position.y === s.rig.bandY)"), 'the red band is drawn at its height'); await shot('5-band');
await G("s.rig.state = 'idle'; s.rig.t = 0"); await shot('6-core');
for (let k = 0; k < 40 && (await G('return !g.won')); k++) {
  const c = await G('const r = g.drones.find((o) => o.id === s.rig.core); return r ? [r.x, r.y, r.z] : null'); if (!c) break;
  await before(c[0], c[1], c[2], 18, [236, 92]); await G("if (s.rig.state !== 'idle') { s.rig.state = 'idle'; s.rig.t = 0; }"); await p.keyboard.press('j'); await wait(160);
}
await until("return g.won && s.rig.state === 'down'", 'J on the core brings the kite-rig down and wins the chapter'); await shot('7-won');
ok(await G('return window.__gDraw.frames > 100'), 'the drawer ran every frame');
ok(errors.length === 0, `no page errors: ${errors.join(' | ')}`);
await b.close();
console.log(`skyline chapter 4 (gardens) e2e: ${n} checks passed`);
