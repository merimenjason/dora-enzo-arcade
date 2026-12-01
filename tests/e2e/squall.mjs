// Squall in the browser, muted, with real keys at 1440×900 (WebGPU, or WebGL 2 where there is none). The start card
// and its four stages (opened one by one by a star); a first-timer's whole round of stage 1 with nothing but real keys;
// then every action staged and pressed: run, climb, pull up, hop, shimmy, long jump (and Space doing nothing anywhere
// else), grab, full arms ("Arms full! Take it to Enzo" always on screen, over every message but a crow's), handing in with the +N at Enzo,
// catching, picking up off the ground, shooing a crow; the rain taking washing; pause, results with and without a star,
// and the save. Throughout: the camera square on to the wall, Dora in the picture and 80 to 180 px tall, one marker, one
// message, Enzo in sight or pointed to, and every line of text at 4.5:1. Needs `npm run dev` (or BASE_URL) and
// Playwright. SHOTS=<dir> saves screenshots.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire(process.cwd() + '/')('playwright')); }

const base = process.env.BASE_URL ?? 'http://localhost:3000';
const SHOTS = process.env.SHOTS;
const gpu = process.platform === 'darwin'
  ? ['--enable-unsafe-webgpu', '--enable-features=WebGPU', '--use-angle=metal', '--ignore-gpu-blocklist']
  : ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ args: ['--mute-audio', ...gpu] });
const errors = [];
let checks = 0;
const ok = (v, msg) => { assert.ok(v, msg); checks++; };
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const wait = (ms) => page.waitForTimeout(ms);
const PREFIX = process.env.SHOT_PREFIX ?? 'squall-';
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${PREFIX}${n}.png` }); };
const tap = async (key, ms = 25) => { await page.keyboard.down(key); await wait(ms); await page.keyboard.up(key); };
const st = () => page.evaluate(() => { const s = window.__squall(); return { screen: s.screen, paused: s.paused, muted: s.muted, save: s.save, level: s.level, scene: s.scene }; });
const G = (fn, arg) => page.evaluate(([f, a]) => { const g = window.__squall().game; return new Function('g', 'a', f)(g, a); }, [fn, arg ?? null]);
const dora = () => G('const d = g.dora; return { b: d.b, f: d.f, state: d.state, carried: d.carried.length, anim: g.doraAnim() }');
const tip = () => page.evaluate(() => [...document.querySelectorAll('.sq-tip')].map((e) => e.textContent).join(' | '));
/** wait until a condition on the game holds (polling), or fail with its message */
const until = async (fn, msg, ms = 4000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await G(fn)) { checks++; return; } await wait(20); } ok(false, msg); };
const idle = () => until('return g.dora.state === "idle"', 'Dora comes to rest');
const quiet = () => G('g.gustAt = 1e9; g.crowAt = 1e9; g.frontSpeed = 0; g.front = -5; g.crows.length = 0');
/** put Dora on a hold, empty-handed, with nothing hanging there to grab unless asked */
const put = (b, f, keep = false) => G('if (!a[2]) { g.dora.carried.length = 0; for (const p of g.pieces) if (p.state === "carried" || (p.b === a[0] && p.f === a[1])) { p.state = "saved"; p.at = g.tick - 999; } } Object.assign(g.dora, { b: a[0], f: a[1], x: a[0], y: a[1], fx: a[0], fy: a[1], tx: a[0], ty: a[1], state: "idle", t: 0, landT: 0, catchT: 0 })', [b, f, keep]);
/** press a key and watch, every frame inside the page, for the clip to play on the model (a fast press can't slip by) */
const press = async (key, clip) => {
  await page.evaluate(() => { window.__clips = []; const id = window.__cw = {}; const f = () => { window.__clips.push(window.__squall().scene.clips.dora); if (window.__cw === id) requestAnimationFrame(f); }; f(); });
  const t0 = await G('return g.tick'); await tap(key, 40); await until(`return g.tick >= ${t0 + 36}`, 'the game runs', 8000);
  const seen = await page.evaluate(() => { window.__cw = null; return [...new Set(window.__clips)]; });
  const d = await dora(); ok(seen.includes(clip.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)), `${key} plays ${clip} (${seen}; at ${d.b},${d.f} ${d.state})`);
};
const readable = async (where) => {
  const bad = await page.evaluate(() => {
    const px = (s) => (s.match(/[\d.]+/g) || []).map(Number);
    const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const bgOf = (el) => { for (let n = el; n; n = n.parentElement) { const c = px(getComputedStyle(n).backgroundColor); if (c.length === 3 || c[3] > 0.85) return c.slice(0, 3); } return null; };
    const out = [];
    for (const el of document.querySelectorAll('.sq-card, .sq-card *, .sq-load *, .sq-front *, .sq-arms *, .sq-tip *, .sq-saved *')) {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
      // the saved plaque is a painted panel (dark teal); measure against its darkest colour
      const bg = bgOf(el) ?? (el.closest('.sq-saved') ? [10, 40, 48] : [27, 38, 51]);
      const a = lum(px(getComputedStyle(el).color).slice(0, 3)), b = lum(bg);
      const cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (cr < 4.5) out.push(`${el.textContent.trim().slice(0, 30)} (${cr.toFixed(2)}:1)`);
    }
    return out;
  });
  ok(bad.length === 0, `the ${where} text is readable: ${bad.join('; ')}`);
};
/** what must hold in every picture of a round */
const picture = async (where) => {
  const s = await st(), c = s.scene;
  ok(Math.abs(c.cam.yaw) < 0.01 && c.cam.tilt < 0 && c.cam.tilt > -6, `${where}: the camera is square on (${c.cam.yaw.toFixed(2)}°, ${c.cam.tilt.toFixed(2)}°)`);
  ok(c.dora.x > 0.06 && c.dora.x < 0.94 && c.dora.y > 0.14 && c.dora.y < 0.92, `${where}: Dora is in the picture (${c.dora.x.toFixed(2)}, ${c.dora.y.toFixed(2)})`);
  ok(c.px.dora >= 80 && c.px.dora <= 180, `${where}: and ${c.px.dora.toFixed(0)} px tall`);
  ok(c.cloth.wrong === 0 && c.cloth.stray === 0, `${where}: the washing drawn is the washing in the game`);
  ok(await page.evaluate(() => document.querySelectorAll('.sq-tip').length) <= 1, `${where}: one message at most`);
  const p = await page.evaluate(() => { const e = document.querySelector('.sq-ptr'); return { up: getComputedStyle(e).display !== 'none', r: e.querySelector('img').getBoundingClientRect().toJSON(), a: e.querySelector('svg').getBoundingClientRect().toJSON() }; });
  const on = c.enzo.x > 0 && c.enzo.x < 1 && c.enzo.y > 0.06 && c.enzo.y < 1;
  ok(on || (p.up && p.r.width > 30 && p.r.left >= 0 && p.r.right <= 1440 && p.r.top >= 90 && p.r.bottom <= 900), `${where}: Enzo is in sight, or pointed to`);
  const carrying = (await dora()).carried > 0;
  if (carrying && s.screen === 'play' && !(await G('return g.over'))) ok(p.up && p.a.width > 20, `${where}: carrying, the pointer to him is up`);
};

// ---------------------------------------------------------------- the start card
await page.goto(`${base}/squall?seed=7`);
await page.waitForSelector('main[data-ready="true"]', { timeout: 90000 });
await wait(800);
let s = await st();
ok(s.screen === 'start', 'the start card is up once the models have loaded');
ok(s.scene && (s.scene.backend === 'webgpu' || s.scene.backend === 'webgl2'), `the renderer started (${s.scene?.backend})`);
await readable('start card'); await shot('01-start');
ok((await page.$$('.sq-stages button')).length === 4 && (await page.$$('.sq-stages button:disabled')).length === 3, 'four stages, the first one open');
await tap('Digit2'); await tap('ArrowRight'); s = await st(); ok(s.level === 0, 'a closed stage cannot be picked');
await tap('KeyT'); s = await st(); ok(s.save.assist === false, 'T turns the assist off'); await tap('KeyT'); s = await st(); ok(s.save.assist === true, 'and on');
await tap('KeyM'); s = await st(); ok(s.muted && s.save.muted, 'M mutes, and the save remembers'); await tap('KeyM');
await page.click('.sq-card button:has-text("Assist")'); s = await st(); ok(s.save.assist === false, 'the Assist button works'); await page.click('.sq-card button:has-text("Assist")');
await page.click('.sq-card button:has-text("Sound")'); s = await st(); ok(s.muted, 'the Sound button works'); await page.click('.sq-card button:has-text("Sound")');

// ---------------------------------------------------------------- stage 1, a whole round on real keys
await tap('Space'); await wait(500);
s = await st(); ok(s.screen === 'play' && !s.muted, 'Space starts a round, and does not click the last button again');
ok(await tip() === 'Arrow keys: climb to the washing', 'the first message says what to do');
ok(s.scene.marked.how === 'climb' && s.scene.markerSpot.y > 0.1, 'the marker is on the hold the next key reaches');
await picture('the start'); await readable('HUD'); await shot('02-play');
const x0 = await dora(); await tap('Space'); await wait(300); s = await st();
ok((await dora()).b === x0.b && (await dora()).f === 0 && s.scene.clips.dora === 'idle', 'Space does nothing on the ground');
const KEYS = { '1,0': 'ArrowRight', '-1,0': 'ArrowLeft', '0,1': 'ArrowUp', '0,-1': 'ArrowDown' };
const next = () => G(`const d = g.dora; if (g.over) return 'over'; if (d.state !== 'idle') return null;
  const full = d.carried.length >= 4, out = g.pieces.filter((p) => p.state === 'pole' || p.state === 'down');
  const goal = (b, f) => full || !out.length ? b === g.enzo.b && f === g.enzo.f : out.some((p) => p.b === b && p.f === f);
  const seen = new Set([d.b + ',' + d.f]), q = [[d.b, d.f, null]];
  while (q.length) { const [b, f, k] = q.shift(); if (k && goal(b, f)) return k; for (const [x, y] of [[-1, 0], [0, 1], [1, 0], [0, -1]]) { const t = g.plan(x, y, { b, f }); if (t && !seen.has(t.b + ',' + t.f)) { seen.add(t.b + ',' + t.f); q.push([t.b, t.f, k ?? x + ',' + y]); } } }
  return null;`);
let pops = 0, fullTip = 0, fulls = 0, shots = 0, camBad = 0, offPicture = 0;
for (let t0 = Date.now(); Date.now() - t0 < 100000;) {
  const k = await next(); if (k === 'over') break; if (!k) { await wait(20); continue; }
  const was = await dora();
  await wait(120);
  s = await st(); if (Math.abs(s.scene.cam.yaw) > 0.01) camBad++; if (s.scene.dora.x < 0.03 || s.scene.dora.x > 0.97 || s.scene.dora.y < 0.1 || s.scene.dora.y > 0.95) offPicture++;
  if (was.carried >= 4) { fulls++; if (await tip() === 'Arms full! Take it to Enzo') fullTip++; }
  if (await page.$('.sq-pop p')) pops++;
  if (shots < 8 && (was.carried === 4 || shots % 2 === 0)) await shot(`03-round-${shots++}`);
  await tap(KEYS[k], 45); await wait(40);
}
ok(await G('return g.over && g.stars >= 1'), 'played on real keys alone, stage 1 earns a star');
ok(camBad === 0 && offPicture === 0, `all the way the camera kept square on, and Dora in the picture (${camBad}, ${offPicture})`);
ok(fulls > 0 && fullTip === fulls, `every time her arms were full the one message said so (${fullTip} of ${fulls})`);
ok(pops > 0, 'handing in shows its +N');
await page.waitForFunction(() => window.__squall().screen === 'results', null, { timeout: 6000 }); await wait(300);
await readable('results'); await shot('04-results');
s = await st(); ok(s.save.best[0] && JSON.parse(await page.evaluate(() => localStorage.getItem('squall-v3'))).best[0].saved === s.save.best[0].saved, 'the round is saved under squall-v3');
ok(await page.$('.sq-card button:has-text("Next: Two blocks")') && /Stage 2 is open/.test(await page.textContent('.sq-card')), 'and stage 2 opens');
await tap('Space'); await wait(700); s = await st(); ok(s.screen === 'play' && s.level === 1, 'Space goes on to it');

// ---------------------------------------------------------------- stage 2: every move, and the long jump
await quiet();
await put(1, 0); await press('ArrowRight', 'run'); ok((await dora()).b === 2, 'Right runs along the ground'); await picture('the ground');
await put(0, 2); await press('ArrowUp', 'climbUp'); await press('ArrowDown', 'climbDown'); ok((await dora()).f === 2, 'up and down the stairwell'); await picture('the left end');
const pull = await G('for (const c of g.cells.flat()) { const t = g.plan(0, 1, c); if (c.f > 0 && t?.how === "climb" && g.cell(t.b, t.f).kind === "ledge") return [c.b, c.f]; }');
await put(...pull); await press('KeyW', 'pullUp');
const shim = await G('for (const c of g.cells.flat()) { const t = g.plan(1, 0, c); if (c.f > 0 && t?.how === "step" && g.cell(c.b, c.f).kind !== "enzo" && g.cell(t.b, t.f).kind !== "enzo" && Math.abs(t.b - g.enzo.b) > 1) return [c.b, c.f]; }') ?? await G('g.cells[3][0].kind = "stair"; g.cells[3][1].kind = "pipe"; return [0, 3]');
await put(...shim); await press('KeyD', 'shimmy');
const hop = await G('for (const c of g.cells.flat()) { const t = g.plan(1, 0, c); if (c.f > 1 && t?.how === "hop" && t.b === c.b + 1 && !g.piecesOn(t.b, t.f).length && Math.abs(t.b - g.enzo.b) > 2) return [c.b, c.f]; }');
await put(...hop); await press('ArrowRight', 'jump'); ok((await dora()).b === hop[0] + 1, 'a hop goes to the next hold by itself');
await put(...hop); await press('ArrowRight', 'land');
const still = await dora(); await tap('Space'); await wait(250); ok((await dora()).b === still.b && (await dora()).f === still.f, 'Space does nothing where there is no long jump');
// a gap reached by climbing, with no sideways key: after a moment she looks across it, and everything shows it
const under = await G('for (const f of [2, 4]) { const t = g.plan(0, 3 - f, { b: 5, f }); if (t && t.b === 5 && t.f === 3) return [5, f]; } return null');
ok(under, 'the hold by the gap can be climbed to');
const climbToGap = async () => {
  await put(...under); await wait(100); await tap(under[1] < 3 ? 'ArrowUp' : 'ArrowDown', 60); await wait(1100);
  ok((await dora()).b === 5 && (await dora()).f === 3, 'she climbed to the gap');
  s = await st(); ok(s.scene.marked?.how === 'long' && s.scene.markerSpot.x > 0.05 && s.scene.markerSpot.x < 0.95, 'a gap she climbed to is marked, in the picture');
};
await climbToGap(); ok(await tip() === 'Press Space to jump across', 'and, the first time, says what to press'); await shot('05a-climbed-to-gap');
await put(5, 3); await wait(200); await tap('ArrowRight', 40); await wait(700);
ok((await dora()).b === 5 && (await dora()).state === 'idle', 'Right alone stays at the edge of the gap');
s = await st(); ok(s.scene.marked?.how === 'long' && s.scene.markerSpot.x > 0.1 && s.scene.markerSpot.x < 0.95, 'and the marker is across it, in the picture');
ok(await tip() === 'Press Space to jump across', 'with what to press'); await picture('the gap'); await shot('05-gap');
await press('Space', 'jump'); await idle(); ok((await dora()).b === 8 && (await dora()).f === 3, 'Space jumps the gap to the marker'); await picture('across');
await climbToGap(); await press('Space', 'jump'); await idle(); ok((await dora()).b === 8 && (await dora()).f === 3, 'Space alone crosses it'); await shot('05b-crossed');
await put(5, 3); await wait(700); await tap('ArrowRight', 40); await press('Space', 'fall'); await shot('06-across');
for (const [b, f, w] of [[12, 5, 'the top right'], [0, 5, 'the top left'], [12, 1, 'the bottom right']]) { await put(b, f); await wait(700); await picture(w); }
// grabbing, full arms, handing in
const pole = await G('const p = g.pieces.find((q) => q.state === "pole" && g.plan(0, 1, { b: q.b, f: q.f - 1 })?.f === q.f && q.f > 1 && Math.abs(q.b - g.enzo.b) > 1 && !g.piecesOn(q.b, q.f - 1).length); return p && [p.b, p.f]');
await put(pole[0], pole[1] - 1); await wait(600); await press('ArrowUp', 'grab'); ok((await dora()).carried >= 1, 'climbing level with washing takes it, with no other key');
await picture('carrying'); await shot('07-grab');
await G('for (const p of g.pieces) { if (g.dora.carried.length >= 4) break; if (p.state === "pole") { p.state = "carried"; p.at = g.tick; g.dora.carried.push(p); } }'); await wait(200);
for (let i = 0; i < 4; i++) { ok(await tip() === 'Arms full! Take it to Enzo', 'with full arms that is the message, and the only one'); await tap(i % 2 ? 'ArrowLeft' : 'ArrowRight', 30); await wait(300); if (i === 1) { const q = await G('const p = g.pieces.find((x) => x.state === "pole" && g.inView(x.b, x.f)) ?? g.pieces.find((x) => x.state === "pole"); p.state = "loose"; p.looseT = 400; return 1'); ok(q === 1, 'even with washing shaking loose beside her'); } }
await readable('HUD with full arms'); await shot('08-full');
const ez = await G('return [g.enzo.b, g.enzo.f]'); const before = await G('return g.tally.saved');
await put(ez[0], ez[1] - 1, true); await wait(600); await page.evaluate(() => { window.__clips = []; window.__cw = setInterval(() => window.__clips.push(window.__squall().scene.clips), 8); });
await tap('ArrowUp', 40); await until('return g.dora.carried.length === 0', 'she hands it in'); await wait(250); await shot('09-hand-in');
ok(await page.textContent('.sq-pop p') === '+4', '+4, where Enzo is');
const at = await page.evaluate(() => { const r = document.querySelector('.sq-pop').getBoundingClientRect(), e = window.__squall().view.enzoAt; return Math.hypot(r.x - e.x, r.y - e.y); }); ok(at < 120, `at Enzo, not somewhere else (${at.toFixed(0)} px)`);
await wait(500); const both = await page.evaluate(() => { clearInterval(window.__cw); return [window.__clips.some((c) => c.dora === 'hand-in'), window.__clips.some((c) => c.enzo === 'hand-in')]; });
ok(both[0] && both[1], 'both play the hand-in'); ok(await G('return g.tally.saved') === before + 4, 'and four are saved');
// a key tapped while she hands in a full load moves her when it is done
{
  const to = await G('for (const x of [1, -1]) { const t = g.plan(x, 0, { b: g.enzo.b - 1, f: g.enzo.f }); if (t && t.how !== "long" && !g.piecesOn(t.b, t.f).length) return [x, t.b]; } return null'); ok(to, 'a way on from beside Enzo');
  await put(...await G('return [g.enzo.b - 1, g.enzo.f]'));
  await G('g.dora.carried = g.pieces.filter((p) => p.state === "pole").slice(0, 4); for (const p of g.dora.carried) p.state = "carried"; return 0');
  await until('return g.dora.state === "give"', 'she starts handing in'); await tap(to[0] > 0 ? 'ArrowRight' : 'ArrowLeft', 30);
  await wait(1600); ok((await dora()).b === to[1], 'a tap during the hand-in is not lost');
}
// the rain
await put(8, 3); await G('g.front = 9; '); await wait(900); await picture('in the rain'); s = await st(); ok(s.scene.clips.dora === 'shiver', 'in the rain she shivers, and can be seen'); await shot('10-rain');
const lost = await G('const p = g.pieces.find((q) => q.state === "pole"); if (!p) return "none"; g.front = p.b - 0.5; return p.id'); await wait(100);
if (lost !== 'none') { await G('g.front = g.pieces.find((q) => q.id === a).b + 0.35', lost); await wait(60); const y0 = await page.evaluate((id) => window.__squall().view.pieces.get(id).o.position.y, lost); await wait(700); const v = await page.evaluate((id) => { const o = window.__squall().view.pieces.get(id); return { y: o.o.position.y, done: o.done }; }, lost); ok(v.y < y0 - 0.3 && !v.done, 'washing the rain reaches is seen torn off and swept down'); }
// pause
await tap('Escape'); await wait(100); s = await st(); ok(s.paused, 'Esc pauses'); await readable('pause'); await shot('11-pause');
await tap('KeyP'); s = await st(); ok(!s.paused, 'P carries on'); await tap('KeyP');
// the round is over by now: the results must wait behind the pause card, however long it stays up
ok(await G('return g.over'), 'the round has ended under the pause'); await wait(2200); s = await st(); ok(s.screen === 'play' && s.paused && await page.locator('.sq-card button:has-text("Carry on")').isVisible(), 'the results wait while paused');
await page.click('.sq-card button:has-text("Carry on")'); s = await st(); ok(!s.paused, 'so does its button');
await tap('KeyP'); await tap('KeyR'); await wait(200); ok(await G('return g.tick') < 60, 'R starts again'); await tap('KeyP'); await tap('KeyQ'); s = await st(); ok(s.screen === 'start', 'Q goes to the stages');
// a round without a star
await tap('Space'); await wait(300); await G('g.front = g.lv.bays + 0.5; g.frontSpeed = 0.02'); await page.waitForFunction(() => window.__squall().screen === 'results', null, { timeout: 8000 }); await wait(300);
ok(await page.evaluate(() => /sky2/.test(document.querySelector('.sq-veil').style.backgroundImage)) && !(await page.$('.sq-card button:has-text("Next")')), 'no star: no cheering picture and no next stage');
await readable('results without a star'); await shot('12-no-star');
await tap('KeyR'); await wait(200); s = await st(); ok(s.screen === 'play', 'R plays again'); await tap('Escape'); await tap('KeyQ');

// ---------------------------------------------------------------- stages 3 and 4: gusts and crows
await page.evaluate(() => localStorage.setItem('squall-v3', JSON.stringify({ v: 3, best: [0, 1, 2].map(() => ({ saved: 10, total: 22, stars: 1 })).concat(null), level: 2, rounds: 3, muted: false, assist: true })));
await page.reload(); await page.waitForSelector('main[data-ready="true"]', { timeout: 90000 }); await wait(500);
s = await st(); ok(s.level === 2 && !(await page.$('.sq-stages button:disabled')), 'a save brings the stages back');
await readable('start card with every stage open');
await tap('Digit1'); s = await st(); ok(s.level === 0, 'a number picks a stage'); await page.click('.sq-stages button:nth-child(3)'); s = await st(); ok(s.level === 2, 'and so does a click');
await tap('Enter'); await wait(400); await quiet(); s = await st(); ok(s.screen === 'play', 'Enter plays');
await put(4, 2); await wait(600); await G('g.gustAt = 0'); await wait(400);
ok(await G('return g.pieces.filter((p) => p.state === "loose").every((p) => g.inView(p.b, p.f)) && g.pieces.some((p) => p.state === "loose")'), 'a gust shakes washing loose, in the picture');
ok(await tip() === 'Loose washing! Get under it', 'and the message says so'); await picture('a gust'); await shot('13-gust'); await G('g.gustAt = 1e9');
const loose = await G('const p = g.pieces.find((q) => q.state === "loose"); for (const q of g.pieces) if (q.b === p.b && q !== p && q.state !== "saved") { q.state = "saved"; q.at = -999; } p.looseT = 2; Object.assign(g.dora, { b: p.b, f: p.f - 1, x: p.b, y: p.f - 1, state: "idle" }); return p.id');
await page.evaluate(() => { window.__clips = []; window.__cw = setInterval(() => window.__clips.push(window.__squall().scene.clips.dora), 8); });
await until(`return ["carried", "saved"].includes(g.pieces.find((p) => p.id === ${loose}).state)`, 'under it, she catches it'); await wait(200);
ok(await page.evaluate(() => { clearInterval(window.__cw); return window.__clips.includes('catch'); }), 'with the catch');
await put(1, 1); await G('const p = g.pieces.find((q) => q.state === "pole" && q.f > 2); Object.assign(p, { state: "down", b: 2, f: 0, x: 2, y: 0, at: g.tick })'); await put(1, 0); await wait(600); await shot('14-ground'); await tap('ArrowRight', 40); await until('return g.dora.carried.length > 0', 'washing on the ground is picked up by walking to it');
await tap('Escape'); await tap('KeyQ'); await tap('ArrowRight'); s = await st(); ok(s.level === 3, 'the arrows pick a stage too'); await tap('Space'); await wait(400); await quiet();
await put(4, 3); await wait(700); await picture('the evening block'); await shot('15-evening');
await G('g.front = 5.5'); await wait(900); await picture('the evening block in the rain'); await shot('16-evening-rain'); await G('g.front = -5'); await put(10, 4); await wait(700); await G('g.crowAt = 0'); await until('return g.crows.length > 0', 'a crow comes'); await G('g.crowAt = 1e9'); await until('return g.crows[0]?.state === "peck"', 'and pecks', 6000);
// what the game calls in the picture is in the camera's: at the edge of the gap, marker across it, and along the block
for (const [b, f, key] of [[5, 2, 'ArrowRight'], [8, 2, 'ArrowLeft'], [3, 3, null], [0, 5, null], [11, 4, null]]) {
  await G('for (const c of g.crows) c.state = "off"'); await put(b, f); if (key) await tap(key, 40); await wait(900);
  // the camera at rest (a busy machine draws few frames in that time)
  await page.waitForFunction(() => { const v = window.__squall().view, y = v.camLook.y, x = v.camLook.x, was = window.__cam; window.__cam = [x, y]; return was && Math.abs(was[0] - x) + Math.abs(was[1] - y) < 0.002; }, null, { timeout: 8000, polling: 250 });
  const out = await page.evaluate(() => { const { game: g, view } = window.__squall(), bad = []; for (const c of g.cells.flat()) if (c.f > 0 && c.kind === 'pole' && g.inView(c.b, c.f)) { const p = view.facadePoint(c.b, c.f); if (p.x < 0 || p.x > 1 || p.y < 0.02 || p.y > 1) bad.push([c.b, c.f, +p.x.toFixed(2), +p.y.toFixed(2)]); } return bad; });
  ok(out.length === 0, `from bay ${b}, all that counts as in the picture is in it: ${JSON.stringify(out)}`);
}
// a crow is marked on its way in, and its message comes before 'Arms full': she can shoo it with full arms
await quiet(); await put(4, 3); await wait(700); await G('const c = g.cells.flat().find((q) => q.kind === "pole" && q.f >= 2 && g.inView(q.b, q.f) && Math.abs(q.b - 4) + Math.abs(q.f - 3) >= 2), four = g.pieces.slice(0, 4); Object.assign(g.pieces[4], { b: c.b, f: c.f, x: c.b, y: c.f, slot: 0, state: "pole", at: g.tick }); for (const p of four) p.state = "carried"; g.dora.carried = four; g.crowAt = 0'); await until('return g.crows[0]?.state === "in"', 'a crow flies in'); await wait(150); await G('g.crowAt = 1e9');
ok(await page.locator('.sq-crow b').isVisible(), 'a crow is marked on its way in'); ok(await G('return g.dora.carried.length') === 4, 'her arms are full'); ok(/^A crow /.test(await tip()), 'and with full arms the message is about the crow'); await shot('17a-crow-in'); await G('for (const c of g.crows) { c.state = "off"; c.t = 200; } for (const p of g.dora.carried) { p.state = "saved"; p.at = -999; } g.dora.carried = []'); await wait(300);
ok(!(await page.locator('.sq-crow b').isVisible()), 'and not once it has gone');
// Enzo's cheer keeps his head up: both ears over his eyes, not thrown back behind him
{ const tilt = await page.evaluate(() => { const c = window.__squall().view.enzo, t = [...c.actions.values()].map((a) => a.getClip()), q = (n) => t.find((x) => x.name === n).tracks.find((k) => k.name === 'head.quaternion').values, a = q('idle'), b = q('cheer'); let worst = 0; for (let i = 0; i < b.length; i += 4) worst = Math.max(worst, 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[i] + a[1] * b[i + 1] + a[2] * b[i + 2] + a[3] * b[i + 3])))); return worst; }); ok(tilt < 0.2, `Enzo's cheer keeps his head up (${tilt.toFixed(2)} rad)`); }
await quiet(); await put(10, 4); await wait(700); await G('g.crowAt = 0'); await until('return g.crows[0]?.state === "peck"', 'another crow pecks', 6000); await G('g.crowAt = 1e9');
ok(/^A crow (on the left|on the right|above|below)! Get close to shoo it off$/.test(await tip()), 'the message says what to do'); await shot('17-crow');
await G('const c = g.crows[0]; Object.assign(g.dora, { b: c.b, f: c.f, x: c.b, y: c.f, state: "idle" })'); await until('return g.crows[0]?.state === "off"', 'close to it, she shoos it off');

ok(errors.length === 0, `no page errors: ${errors.slice(0, 3).join(' | ')}`);
await browser.close();
console.log(`PASS Squall e2e: ${checks} checks — the stages, a real-key round, every move and its clip, grabbing, full arms, handing in, the rain, gusts, crows, pause, results and the save`);
