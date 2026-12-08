// Skyline Guardians, chapter 6: Island hop, in the browser, muted (packet C-sentosa): every stage played with real keys.
// Needs `npm run dev` (or BASE_URL) and Playwright.
//
// Chapter 6 is not in LIVE, so the test starts it with the page's hook `window.__skyline().playChapter(6, stage)` (packet
// U), and loads the chapter module from the dev server to read its places and state. Every card and HUD it stops at is
// checked for readable text. Each stage is begun as flying into its beacon does (its stage card and "New:" line are
// checked, then Space flies), the hero is put near the thing to do, and the stage's idea is done with real keys:
//  - 6.1: I held on the jammed cabin, then W (turned towards Sentosa station) until it docks;
//  - 6.2: J on a rider first (it bounces: no "Zing" or "Clang" pop, the chapter's own "Bounced off!" instead), then X
//    along each gold arrow and J on the stunned riders;
//  - 6.3: W into each kite and C onto the lifeguard tower, with a gust blowing on the way;
//  - 6.4 (help off): U and J at the lifter's pods, I held on the falling globe, and C onto the plinth.
// The scene draws the chapter through its drawer (packet S). The page doesn't expose the scene, so to check what the
// drawer puts up this test also runs a second copy of it against a scene of its own, every frame, and looks in that; the
// screenshots show the page's own. In the boss the hero is kept briefly safe after each move (the cannon's dodge is
// covered by the engine tests). Fails on any page error.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? process.cwd() + '/')('playwright')); }
const base = process.env.BASE_URL ?? 'http://localhost:3000', SHOTS = process.env.SHOTS, gpu = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : [];
const b = await chromium.launch({ args: ['--mute-audio', ...gpu] }), p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), errors = []; let n = 0;
const ok = (v, m) => { assert.ok(v, m); n++; }, wait = (ms) => p.waitForTimeout(ms), shot = (f) => (SHOTS ? p.screenshot({ path: `${SHOTS}/skyline-ch-sentosa-${f}.png` }) : null);
p.on('pageerror', (e) => errors.push(String(e.stack ?? e))); p.on('console', (m) => m.type() === 'error' && !/Failed to load resource.*404/.test(m.text()) && errors.push(m.text()));
const PRE = 'const d = window.__skyline(), g = d.game, S = window.__sentosa, v = S && g && g.chapter?.n === 6 ? S.view(g) : null;';
const G = (js) => p.evaluate(`(() => { ${PRE} ${js} })()`);
const until = (js, m, timeout = 10000) => p.waitForFunction(`(() => { ${PRE} ${js} })()`, null, { timeout, polling: 30 }).then(() => ok(true, m), () => { throw new Error(`timed out: ${m}`); });
const line = (sub, m, timeout) => until(`return document.querySelector('.sg-goal')?.textContent.includes(${JSON.stringify(sub)})`, m, timeout);
const place = (x, y, z, yaw) => G(`Object.assign(g.hero, { x: ${x}, y: ${y}, z: ${z}, yaw: ${yaw ?? 'g.hero.yaw'}, vx: 0, vy: 0, vz: 0, state: 'fly', t: 0, pad: null, left: null }); g.invuln = 0`);
const face = (x, z) => G(`g.hero.yaw = Math.atan2(-(${x} - g.hero.x), -(${z} - g.hero.z))`);
/** put the hero `back` metres from a point, level with it and facing it (from the side of `from`, or where they are), flying, briefly safe */
const before = (x, y, z, back, from = null) => G(`const [x, y, z] = [${x}, ${y}, ${z}], f = ${JSON.stringify(from)}; let ox = f ? x - f[0] : g.hero.x - x, oz = f ? z - f[1] : g.hero.z - z; const L = Math.hypot(ox, oz) || 1; ox /= L; oz /= L;
  Object.assign(g.hero, { x: x + ox * ${back}, y: y - S.BODY_Y, z: z + oz * ${back}, yaw: Math.atan2(ox, oz), vx: 0, vy: 0, vz: 0, state: 'fly', t: 0, pad: null, left: null }); g.invuln = 240;`);
/** every text on screen at 4.5:1 or better against its background (as tests/e2e/skyline-chapters.mjs checks) */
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
/** fly into stage s's golden beacon with W, check its card and "New:" line, then Space to fly */
const stage = async (s) => {
  await until(`return g.stage === ${s} && !g.active`, `stage 6.${s + 1}'s beacon is up`, 15000);
  const [bx, by, bz] = await G('return g.stageDef.beacon'); await place(bx + 14, by - 1, bz); await face(bx, bz);
  await p.keyboard.down('KeyW'); await until(`return d.intro === ${s}`, `W into the beacon: stage 6.${s + 1}'s card opens`); await p.keyboard.up('KeyW');
  const idea = await G(`return g.chapter.stages[${s}].idea`);
  await until(`return document.querySelector('.sg-new')?.textContent.includes(${JSON.stringify(idea)})`, `its New: line reads "${idea}"`);
  await readable(`stage 6.${s + 1} card`); await shot(`card-${s + 1}`);
  await p.keyboard.press('Space'); await until('return d.intro === -1', 'Space flies'); await wait(120);
};
const ready = () => p.waitForSelector('main[data-ready="true"]', { timeout: 90000 });
/** the chapter's module (the page's own instance, for view()), and a second copy of its drawer run every frame */
async function drawer() {
  await p.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((q) => /\/lib\/skyline-chapter-sentosa\.ts/.test(q)) ?? '/lib/skyline-chapter-sentosa.ts';
    const C = await import(url), K = await import('/lib/skyline-game.ts'), D = await import('/lib/skyline-chapter-sentosa-scene.ts'), T = await import('/node_modules/three/build/three.webgpu.js');
    window.__sentosa = { ...C, BODY_Y: K.BODY_Y };
    if (window.__sDraw) return;
    const ctx = { scene: new T.Scene(), root: new T.Group(), model: () => null }, dr = D.SCENE.create(ctx); window.__sDraw = { ctx, frames: 0 };
    const tick = () => { const g = window.__skyline().game; if (g && g.chapter?.n === 6) { dr.frame(g, 1 / 60); window.__sDraw.frames++; } requestAnimationFrame(tick); }; tick();
  });
}
const drawn = (name) => G(`const o = window.__sDraw.ctx.root.getObjectByName(${JSON.stringify(name)}); return !!o && o.visible`);
/** every pop the page shows, as it shows it (to check what is never said) */
const watchPops = () => p.evaluate(() => {
  window.__pops = []; const seen = new WeakSet();
  new MutationObserver(() => { for (const el of document.querySelectorAll('.sg-pop, .sg-kaki')) if (!seen.has(el)) { seen.add(el); window.__pops.push(el.textContent); } }).observe(document.body, { childList: true, subtree: true });
});

await p.goto(`${base}/skyline?seed=7`); await ready();
await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('skyline')) localStorage.removeItem(k); });
await p.reload(); await ready(); await watchPops();
// chapter 6 through the page's own hook: its card first, with Kaki's order
await G('d.playChapter(6, 0)'); await until('return g.chapter?.id === "sentosa" && d.intro === 99', 'playChapter(6) opens chapter 6\'s card');
await drawer();
await until("return document.body.textContent.includes('Universal Studios globe')", 'the card carries Kaki\'s order: the globe');
await readable('chapter card'); await shot('0-card');
await p.keyboard.press('Space'); await until('return d.intro === -1', 'Space flies');
ok(await G('return g.hero.pad === "harbourfront-mrt"'), 'standing on HarbourFront station');
await line('Stage 1: Cable car tow', 'the goal line: the first beacon'); await readable('station HUD'); await shot('0-station');

// ---- 6.1 Cable car tow: hold I on the cabin, then fly to Sentosa station ----
await stage(0); ok(await G("return g.has('tractor')"), 'the tractor beam is lent');
{ const [x, y, z] = await G('return [v.cabin.d.x, v.cabin.d.y, v.cabin.d.z]'); await before(x, y, z, 14, [-400, 230]); }
await line('Face the stuck cabin and hold I', 'the goal line: face the cabin and hold I'); ok(await drawn('jammed-cabin') && await drawn('kaki'), 'the drawer puts up the cabin and Kaki');
await readable('cabin HUD'); await shot('1-cabin');
await p.keyboard.down('KeyI'); await until('return v.cabin.held', 'holding I takes hold of the cabin');
await line('Towing!', 'the goal line: towing, fly to Sentosa station');
await p.keyboard.down('KeyW'); let t0 = await G('return v.cabin.t');
for (let k = 0; k < 400 && (await G('return g.stage === 0')); k++) {
  await G('g.hero.yaw = Math.atan2(-(S.STATION.x - g.hero.x), -(S.STATION.z - g.hero.z)); const dy = S.STATION.y + 8 - g.hero.y; if (Math.abs(dy) > 2) g.hero.y += Math.sign(dy) * 0.3; g.invuln = 60');
  if (k === 30) { ok(await G(`return v.cabin.t > ${t0}`), 'the cabin slides along the cable behind you'); await readable('tow HUD'); await shot('1b-tow'); }
  await wait(100);
}
await p.keyboard.up('KeyW'); await p.keyboard.up('KeyI');
ok(await G('return g.stage === 1'), 'the cabin docks at Sentosa station: 6.1 cleared');

// ---- 6.2 Globe guard: the dash (lent here), along each gold arrow, then J on the stunned ----
await stage(1); ok(await G("return g.has('dash')"), 'the dash is lent at 6.2');
await p.evaluate(() => { window.__pops.length = 0; });
await line('fly to the start of the gold arrow', 'the goal line: to the gold arrow'); ok(await drawn('line-arrow'), 'the drawer puts up the gold arrow');
{ const r = await G("const q = g.drones.find((o) => o.tag === 'rider'); return [q.x, q.y, q.z]"); await before(r[0], r[1], r[2], 9); for (let k = 0; k < 3; k++) { await p.keyboard.press('KeyJ'); await wait(200); } }
await until("return window.__pops.some((t) => t.includes('Bounced off'))", 'J on a rider who isn\'t stunned: "Bounced off! Dash through them first"'); await readable('bounce HUD'); await shot('2-bounce');
ok(await G("return g.drones.filter((o) => o.tag === 'rider').every((o) => o.state !== 'defeat')"), 'blasts alone take no rider down');
for (let l = 0; l < 3; l++) {
  const L = await G(`const n = g.assist ? S.LINES.n.assist : S.LINES.n.strict; return S.lineOf(${l}, n)`);
  // a player waits for the dash to cool and the power to refill after the last line's blasts (it costs 30)
  await until('return g.dashCd === 0 && g.power >= 30', `the dash is ready for line ${l + 1}`, 8000);
  await before(L.tail[0], L.tail[1], L.tail[2], 1.5, [L.head[0], L.head[2]]);
  await line('tap X to dash through', `line ${l + 1}: at the arrow's start, "tap X to dash through!"`);
  if (l === 0) { await readable('dash HUD'); await shot('2b-arrow'); }
  await p.keyboard.press('KeyX'); await until(`return g.drones.filter((o) => o.tag === 'rider' && v.riders.find((r) => r.id === o.id)?.line === ${l}).every((o) => o.stun > 0 || o.state === 'defeat')`, `X dashes through line ${l + 1} and stuns it`, 3000);
  await line('Stunned! Blast them now', 'the goal line: blast the stunned');
  if (l === 0) await shot('2c-stunned');
  for (let k = 0; k < 30 && (await G(`return g.drones.some((o) => o.tag === 'rider' && o.state !== 'defeat' && v.riders.find((r) => r.id === o.id)?.line === ${l})`)); k++) {
    const r = await G(`const q = g.drones.find((o) => o.tag === 'rider' && o.state !== 'defeat' && v.riders.find((r) => r.id === o.id)?.line === ${l}); return [q.x, q.y, q.z]`);
    await before(r[0], r[1], r[2], 7, [-262, 335]); await p.keyboard.press('KeyJ'); await wait(170);
  }
}
await until('return g.stage === 2', 'every rider down: 6.2 cleared');
ok(!(await p.evaluate(() => window.__pops.some((t) => /Zing|Clang/.test(t)))), 'no "Zing" or "Clang" pop in the globe guard');

// ---- 6.3 Siloso breeze: W into each kite, C onto the lifeguard tower; a gust on the way ----
await stage(2); await line('Free kite 1 of 4', 'the goal line: free kite 1');
for (let k = 0; k < 4; k++) {
  const [x, y, z] = await G(`return S.KITES[${k}]`); await before(x, y, z, 5, [x + 10, z - 10]);
  if (k === 0) await shot('3-kite');
  await p.keyboard.down('KeyW'); await until('return v.carrying', `W into kite ${k + 1} frees it`, 5000); await p.keyboard.up('KeyW');
  await line('lifeguard tower', 'the goal line: take it to the lifeguard tower');
  if (k === 0) { await until('return v.gust.blowing', 'a gust blows from the sea', 12000); await line('Gust from the sea', 'the goal line says so'); ok(await G('return window.__sDraw.ctx.root.children.filter((o) => o.visible && o.geometry?.type === "BoxGeometry").length >= 20'), 'the wind streaks are drawn'); await readable('gust HUD'); await shot('3b-gust'); }
  const t = await G("const q = g.padOf('siloso-lifeguard'); return [q.x, q.y, q.z]"); await place(t[0], t[1] + 3, t[2]);
  await p.keyboard.down('KeyC'); await until(`return v.kite > ${k} || g.stage > 2`, `C onto the tower hands kite ${k + 1} back`, 8000); await p.keyboard.up('KeyC');
  if (k === 0) await shot('3c-tower');
  if (k < 3) { await p.keyboard.press('Space'); await wait(400); }
}
await until('return g.stage === 3', 'every kite back: 6.3 cleared');

// ---- 6.4 The globe-lifter, help off: back to the start card, T, and the chapter at stage 4 ----
await p.reload(); await ready(); await p.keyboard.press('t'); ok(!(await G('return d.story.assist')), 'T turns help off');
await G('d.playChapter(6, 3)'); await until('return g.chapter?.n === 6 && g.stage === 3 && !g.assist', 'playChapter(6, 3) starts the globe-lifter with help off'); await drawer(); await watchPops();
if (await G('return d.intro >= 0')) { await p.keyboard.press('Space'); await until('return d.intro === -1', 'Space flies'); }
await stage(3); ok(await G("return g.has('pods') && g.has('tractor')"), 'rockets and the beam are lent for the boss');
await line('Armoured pods! Face them and tap U', 'the goal line: rockets for the armoured pods'); ok(await drawn('lifter-rig'), 'the drawer puts up the lifter');
{ const q = await G("const o = g.drones.find((o) => o.tag === 'pod' && o.state !== 'defeat'); return [o.x, o.y, o.z]"); await before(q[0], q[1], q[2], 20); }
await readable('boss HUD'); await shot('4-lifter');
for (let k = 0; k < 120 && (await G('return !v.globe')); k++) {
  const q = await G("const ps = g.drones.filter((o) => o.tag === 'pod' && o.state !== 'defeat'), o = ps.find((o) => !o.armour) ?? ps[0]; return o ? [o.x, o.y, o.z, !!o.armour] : null"); if (!q) break;
  await before(q[0], q[1], q[2], 16);
  if (k === 2 && (await G('return !!v.shot'))) await shot('4b-red');
  if (q[3] && (await G('return g.podCd === 0 && g.power >= 40'))) await p.keyboard.press('KeyU'); else await p.keyboard.press('KeyJ');
  await wait(200);
}
await until('return !!v.globe', 'the last pod pops: the globe drops', 5000); await line('The globe is falling!', 'the goal line: the globe is falling'); await shot('4c-drop');
ok(await drawn('globe-dropped'), 'the drawer puts up the falling globe');
{ const q = await G('return [v.globe.x, v.globe.y, v.globe.z]'); await before(q[0], q[1], q[2], 4); }
await line('Catch the globe: face it and hold I', 'close by: "Catch the globe: face it and hold I"');
await p.keyboard.down('KeyI'); await until('return v.caught', 'holding I catches the globe'); await line('Caught!', 'the goal line: fly it home'); await shot('4d-caught');
{ const q = await G('return [S.PLINTH.x, S.PLINTH.y, S.PLINTH.z]'); await place(q[0], q[1] + 10, q[2]); } await until('return v.globe && Math.hypot(v.globe.x - g.hero.x, v.globe.z - g.hero.z) < 2', 'the globe hangs under you', 8000);
await line('Hold C to set the globe down', 'over the plinth: "Hold C to set the globe down"'); await readable('plinth HUD'); await shot('4e-plinth');
await p.keyboard.down('KeyC'); await until('return g.won', 'C onto the plinth: the globe is home and the chapter won', 15000); await p.keyboard.up('KeyC'); await p.keyboard.up('KeyI');
await wait(1500); await shot('5-won');
ok(await G('return window.__sDraw.frames > 100'), 'the drawer ran every frame');
ok(errors.length === 0, `no page errors: ${errors.join(' | ')}`);
await b.close();
console.log(`skyline chapter 6 (sentosa) e2e: ${n} checks passed`);
