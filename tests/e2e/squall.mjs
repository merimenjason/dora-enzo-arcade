// Squall in the browser, muted, with real keys at 1440×900 on the WebGPU renderer (WebGL 2 where there is none):
// the start card (its text read at 4.5:1, T toggles the assist and M the sound); Space starts a round with Enzo as
// the helper bot, who gets on with things on his own; Q swaps who you play and back; Enter brings in player two. Then,
// with the weather held off and each setup staged through window.__squall(), every action by real key: Dora steps
// (D), climbs a drainpipe up (W) and down (S), is refused a climb with nothing above (and the reason shows), jumps to
// the green marker (Space) and misses a jump with nothing in reach (caught below), grabs washing (E), catches a piece
// blowing down (E), is refused with full arms, and hands her washing to Enzo at his window; Enzo (player two) runs
// (arrows), takes the stairs, pushes a pole out (.), pulls one in banking its washing (/), and is refused a pole at a
// wall and the stairs away from a stairwell. Then a gust and a crow (shooed), the squall front over the block, pause
// (Esc and P, with R to restart from it), the results card, the save under squall-v1, and R for another round. The
// camera rides close: the hero you play is 80 to 180 px tall, and a far-off Enzo gets a picture-in-picture. Fails on any page error or card text under 4.5:1 contrast. Needs
// `npm run dev` (or BASE_URL) and Playwright. SHOTS=<dir> saves screenshots.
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
const st = () => page.evaluate(() => { const s = window.__squall(); return { screen: s.screen, paused: s.paused, twoP: s.twoP, control: s.control, muted: s.muted, assist: s.assist, save: s.save, scene: s.scene }; });
const G = (fn, arg) => page.evaluate(([f, a]) => { const g = window.__squall().game; return new Function('g', 'a', f)(g, a); }, [fn, arg ?? null]);
const dora = () => G('const d = g.dora; return { b: d.b, f: d.f, state: d.state, carried: d.carried.length, anim: g.doraAnim() }');
const enzo = () => G('const e = g.enzo; return { b: e.b, f: e.f, state: e.state, spares: e.spares, anim: g.enzoAnim() }');
const note = () => G('return g.note.why');
const tip = () => page.evaluate(() => document.querySelector('.sq-tip')?.textContent ?? '');
/** wait until a condition on the game holds (polling), or fail with its message */
const until = async (fn, msg, ms = 4000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await G(fn)) return true; await wait(40); } ok(false, msg); };
/** poll (every frame or so) for Dora's clip to become `name`, for up to half a second */
const sawE = async (name) => { const t0 = Date.now(); while (Date.now() - t0 < 600) { if ((await enzo()).anim === name) return true; await wait(10); } return false; };
const sawAnim = async (name) => { const t0 = Date.now(); while (Date.now() - t0 < 600) { if ((await dora()).anim === name) return true; await wait(10); } return false; };
const idle = () => until('return g.dora.state === "idle" && g.enzo.state === "idle"', 'the heroes settle', 5000);
/** no weather while a setup is staged */
// the weather held off: no gusts or crows, and the front stopped where it is, short of the block but in sight
const quiet = () => G('g.gustAt = 1e9; g.crowAt = 1e9; g.gustWarn = false; g.frontSpeed = 0; g.front = Math.min(g.front, -2); g.crows.length = 0');
const putD = (b, f, keep = false) => G('if (!a[2]) { for (const p of g.dora.carried) p.state = "banked"; g.dora.carried.length = 0; } Object.assign(g.dora, { b: a[0], f: a[1], x: a[0], y: a[1], state: "idle", t: 0, miss: false }); g.note.why = ""', [b, f, keep]);
const putE = (b, f) => G('Object.assign(g.enzo, { b: a[0], f: a[1], x: a[0], y: a[1], state: "idle", t: 0 })', [b, f]);
/** Enzo parked near Dora (so the two-player camera frames them close) but out of her way: five bays off, inside a bay
 *  with no window, so he adds no sill for her to hold */
const aside = () => G('const d = g.dora; for (const dx of [5, -5, 6, -6, 4, -4]) { const b = d.b + dx; if (b < 1 || b > 14) continue; for (const f of [d.f, d.f - 1, d.f + 1]) { if (f < 1 || f > 12) continue; const c = g.cell(b, f); if (c.kind !== "stair" && c.kind !== "window") { Object.assign(g.enzo, { b, f, x: b, y: f, state: "idle", t: 0 }); return; } } }');
/** every line of text on the open cards and the HUD reads at 4.5:1 or better against what it sits on; app/globals.css
 *  paints bare `p` a pale grey, so Squall sets every colour */
const readable = async (where) => {
  const bad = await page.evaluate(() => {
    const px = (s) => (s.match(/[\d.]+/g) || []).map(Number);
    const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const bgOf = (el) => { for (let n = el; n; n = n.parentElement) { const c = px(getComputedStyle(n).backgroundColor); if (c.length === 3 || c[3] > 0.85) return c.slice(0, 3); } return null; };
    const out = [];
    for (const el of document.querySelectorAll('.sq-card, .sq-card *, .sq-load *, .sq-front *, .sq-floors *, .sq-who *, .sq-banner *, .sq-tip *, .sq-mute, .sq-saved *')) {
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
const figures = async (where) => {
  const s = await st();
  ok(s.scene.px.dora >= 30, `${where}: Dora is ${s.scene.px.dora.toFixed(0)} px tall (30+)`);
  ok(!s.scene.onScreen.enzo || s.scene.px.enzo >= 30, `${where}: Enzo is ${s.scene.px.enzo.toFixed(0)} px tall (30+)`);
};

// ---------------------------------------------------------------- the start card
await page.goto(`${base}/squall?seed=7`);
await page.waitForSelector('main[data-ready="true"]', { timeout: 90000 });
await wait(800);
let s = await st();
ok(s.screen === 'start', 'the start card is up once the models have loaded');
ok(s.scene && (s.scene.backend === 'webgpu' || s.scene.backend === 'webgl2'), `the renderer started (${s.scene?.backend})`);
await readable('start card'); await shot('1-start');
await tap('KeyT'); s = await st(); ok(s.assist === false, 'T turns the assist off');
await tap('KeyT'); s = await st(); ok(s.assist === true, 'and T turns it back on');
await tap('KeyM'); s = await st(); ok(s.muted === true && s.save.muted === true, 'M mutes, and the save remembers');
await tap('KeyM'); s = await st(); ok(s.muted === false, 'M unmutes');
await page.click('.sq-card button:has-text("Assist")'); s = await st(); ok(s.assist === false, 'the Assist button turns the assist off');
await page.click('.sq-card button:has-text("Assist")'); s = await st(); ok(s.assist === true, 'and on');
await page.click('.sq-card button:has-text("Sound")'); s = await st(); ok(s.muted === true, 'the Sound button mutes');
await page.click('.sq-card button:has-text("Sound")'); s = await st(); ok(s.muted === false, 'and unmutes');

// ---------------------------------------------------------------- a solo round: Enzo helps on his own
await tap('Space'); await wait(300);
s = await st(); ok(s.screen === 'play' && !s.twoP && s.control === 'dora', 'Space starts a round as Dora');
ok(s.muted === false, 'Space after clicking a button starts the round without clicking the button again');
await figures('the opening');
// (with assist on, Dora's reach takes in the pole above her, so a round can open with washing already in reach)
ok(await page.waitForFunction(() => window.__squall().scene?.guide && /Follow the glow to the washing: (press|hold)|E: grab the washing/.test(document.querySelector('.sq-tip')?.textContent ?? ''), null, { timeout: 2000 }).then(() => true, () => false), 'a round opens with a glow trail to the nearest washing, and the tip names the key for its next step (or E, with washing already in reach)');
await wait(1200); s = await st();
ok(s.scene.px.dora >= 80 && s.scene.px.dora <= 180, `the close third-person camera shows Dora ${s.scene.px.dora.toFixed(0)} px tall at 1440×900 (80-180)`);
await shot('1-play');
await readable('HUD');
// Dora up the block on the far side: the helper Enzo heads for her floor on his own
const far = await G(`for (let f = 5; f <= 8; f++) for (let b = 13; b > 8; b--) { const k = g.holdKind(b, f); if (g.holds(b, f) && k !== 'climb') return [b, f]; } return null`);
await G('Object.assign(g.dora, { b: a[0], f: a[1], x: a[0], y: a[1], state: "idle", t: 0 })', far);
await until(`return g.enzo.f === ${far[1]} && Math.abs(g.enzo.b - ${far[0]}) <= 2`, 'the helper Enzo follows Dora to her floor by himself', 15000);
await tap('KeyQ'); s = await st(); ok(s.control === 'enzo', 'Q swaps to Enzo');
ok((await page.textContent('.sq-who .me p')).includes('Enzo'), 'and the who-you-are panel says so');
await wait(400); await figures('following Enzo');
// playing Enzo solo: WASD runs and takes the stairs, Space pushes a pole out, E pulls one in; Dora is the bot now
await G('g.gustAt = 1e9; g.crowAt = 1e9; g.crows.length = 0');
const d0 = await dora();
const sr = await G(`for (let f = 2; f <= 11; f++) for (let b = 1; b < 14; b++) if (g.cell(b, f).kind !== 'stair' && g.cell(b + 1, f).kind !== 'stair') return [b, f]; return null`);
await putE(...sr); await tap('KeyD');
await until(`return g.enzo.state === 'run' || g.enzo.b === ${sr[0] + 1}`, 'D runs Enzo when you play him', 1500);
await idle(); ok((await enzo()).b === sr[0] + 1, 'one bay along');
await putE(7, 3); await tap('KeyW');
await until(`return g.enzo.state === 'stairs'`, 'W takes the stairs', 1500);
await until(`return g.enzo.state === 'idle' && g.enzo.f === 4`, 'a floor up', 4000);
const sb = await G(`for (let f = 2; f <= 11; f++) for (let b = 1; b < 15; b++) { const c = g.cell(b, f); if (c.kind === 'window' && c.pole && !g.piecesOn(b, f).length && !(g.dora.b === b && g.dora.f === f)) { c.pole = false; return [b, f]; } } for (let f = 2; f <= 11; f++) for (let b = 1; b < 15; b++) { const c = g.cell(b, f); if (c.kind === 'window' && !c.pole) return [b, f]; } return null`);
await putE(...sb); await G('g.enzo.spares = 2'); await tap('Space');
await until(`return g.cell(${sb[0]}, ${sb[1]}).pole`, 'Space pushes a pole out when you play Enzo', 3000);
const sf = await G(`for (let f = 2; f <= 11; f++) for (let b = 1; b < 15; b++) { const c = g.cell(b, f); if (c.kind === 'window' && c.pole && g.piecesOn(b, f).length && !(g.dora.b === b && g.dora.f === f) && !(g.dora.state === 'jump' && g.dora.tx === b && g.dora.ty === f)) return [b, f]; } return null`);
await idle().catch(() => {}); await putE(...sf); await tap('KeyE');
await until(`return !g.cell(${sf[0]}, ${sf[1]}).pole`, 'E pulls a pole in when you play Enzo', 3000);
const d1 = await dora(); ok(d1.b !== d0.b || d1.f !== d0.f || d1.carried !== d0.carried || (await G('return g.tally.saved')) > 0, 'meanwhile the bot Dora gets on with the washing');
await tap('KeyQ'); s = await st(); ok(s.control === 'dora', 'Q swaps back to Dora');
await tap('Enter'); s = await st(); ok(s.twoP, 'Enter brings in player two');
ok((await page.textContent('.sq-who')).includes('P2'), 'the panel shows both players');
await G('g.gustAt = 1e9; g.crowAt = 1e9; g.frontSpeed = 0; g.front = Math.min(g.front, -2)');
const top = await G(`for (let b = 1; b < 6; b++) if (g.holds(b, 11) && g.cell(b, 11).kind !== 'window') return [b, 11]; return null`);
await putD(...top); await putE(12, 2); await wait(1800);
s = await st(); ok(s.scene.onScreen.dora && s.scene.onScreen.enzo, 'with two players far apart, the camera keeps both in the picture');
ok(s.scene.pip === 'enzo' && s.scene.px.dora >= 80, `far apart, Enzo gets a picture-in-picture and the camera stays close on Dora (${s.scene.px.dora.toFixed(0)} px)`);
ok(await page.isVisible('.sq-pip'), 'and the picture-in-picture is labelled');
await shot('11-pip');
await figures('two players far apart');

// ---------------------------------------------------------------- Dora, by real key (P1: WASD, Space, E)
await quiet(); await wait(100); await idle();
// a step along a ledge row
const step = await G(`for (let f = 1; f <= 12; f++) for (let b = 1; b < 15; b++) if (g.holdKind(b, f) === 'ledge' && g.holdKind(b + 1, f) === 'ledge') return [b, f]; return null`);
await putD(...step); await aside();
await tap('KeyD'); await idle();
let d = await dora(); ok(d.b === step[0] + 1 && d.f === step[1], `D steps her along the ledge (${d.b},${d.f}; from ${step[0]},${step[1]})`);
// climbing a drainpipe
const pipe = await G(`for (let f = 2; f <= 10; f++) for (let b = 0; b < 16; b++) if (g.cell(b, f).kind === 'pipe') return [b, f]; return null`);
await putD(...pipe) ; await aside();
await tap('KeyW');
ok(await sawAnim('climbUp'), 'W climbs the drainpipe with the climb-up clip');
await idle(); d = await dora(); ok(d.f === pipe[1] + 1, 'and she is a floor up');
await shot('2-climb');
await figures('mid-climb');
await tap('KeyS');
ok(await sawAnim('climbDown'), 'S climbs down with the climb-down clip');
await idle(); d = await dora(); ok(d.f === pipe[1], 'and she is back down');
// a climb refused: nothing to hold above, and the reason is shown
const flat = await G(`for (let f = 2; f <= 10; f++) for (let b = 1; b < 15; b++) { const k = g.holdKind(b, f); if (g.holds(b, f) && k !== 'climb' && !g.holds(b, f + 1) && ![b - 2, b - 1, b, b + 1, b + 2].some((x) => g.piecesOn(x, f).length || g.piecesOn(x, f + 1).length)) return [b, f]; } return null`);
await putD(...flat) ; await aside();
await tap('KeyW'); await wait(150);
ok((await note()).includes('Nothing to hold above'), 'W with nothing above is refused, with the reason');
ok(await page.waitForFunction(() => /Nothing to hold above/.test(document.querySelector('.sq-tip')?.textContent ?? ''), null, { timeout: 1500 }).then(() => true, () => false), 'and the reason is on screen');
await readable('refusal tip');
// a jump to the marker across a gap
const gap = await G(`for (let f = 2; f <= 11; f++) for (let b = 0; b < 13; b++) { if (!g.holds(b, f) || g.cell(b, f).kind === 'stair' || g.holds(b + 1, f) || [b - 1, b, b + 1].some((x) => g.piecesOn(x, f).length)) continue; Object.assign(g.dora, { b, f, x: b, y: f }); if (g.reachable()) continue; const t = g.jumpTarget(1, 0); if (t.ok && t.b >= b + 2) return [b, f, t.b, t.f]; } return null`);
ok(gap, 'the block has a gap to jump');
await putD(gap[0], gap[1]) ; await aside();
await page.keyboard.down('KeyD'); await wait(120);
s = await st(); ok(s.scene.marker === 'land', 'holding D at a gap shows the green landing marker');
ok((await note()).includes('A gap'), 'and the step is refused with "A gap: press Space"');
ok(await page.waitForFunction(() => /the blue, then Space|Space now for the long jump/.test(document.querySelector('.sq-tip')?.textContent ?? ''), null, { timeout: 1500 }).then(() => true, () => false), 'a long jump: the tip says to press Space when the bead reaches the blue (player one\'s key)');
ok(await page.waitForFunction(() => window.__squall().scene?.markerOn === true, null, { timeout: 1500 }).then(() => true, () => false), 'the camera swings to keep the marker on screen');
ok(['wait', 'go'].includes((await st()).scene.timed), 'a long jump shows the swing dial on the marker');
// the swing: a long jump carries only while the bead is in the dial's blue stretch; wait for it, as a player would
await shot('3-marker');
{ const a = (await st()).scene.camAngle; ok(a >= 45 && a <= 85, `the camera stays three-quarters on to the wall with the marker up (${a.toFixed(0)}°)`); }
ok(await page.waitForFunction(() => window.__squall().scene?.timed === 'wait', null, { timeout: 2000 }).then(() => true, () => false), 'the bead goes round (not yet)');
ok(await page.waitForFunction(() => window.__squall().scene?.timed !== 'wait' || /reach the blue, then/.test(document.querySelector('.sq-tip')?.textContent ?? ''), null, { timeout: 1000 }).then(() => true, () => false) && /reach the blue|now for the long jump/.test(await page.textContent('.sq-tip')), 'and the tip explains the timing while it does');
ok(await page.waitForFunction(() => window.__squall().scene?.timed === 'go', null, { timeout: 2000, polling: 'raf' }).then(() => true, () => false), 'and the bead comes into the blue');
// then pressed on time: the swing is put just inside the green window first, so a slow machine still lands the jump
await G('g.dora.restAt = g.tick - Math.round(48 * 0.53)'); await page.keyboard.down('Space'); await wait(60); await page.keyboard.up('Space');
await page.keyboard.up('KeyD'); ok(await sawAnim('jump'), 'Space jumps (jump clip)');
{ let lo = 90, hi = 0; for (let i = 0; i < 12; i++) { const a = (await st()).scene.camAngle; lo = Math.min(lo, a); hi = Math.max(hi, a); await wait(40); }
  ok(lo >= 45 && hi <= 85, `a jump towards the camera keeps the three-quarter angle, never square-on (${lo.toFixed(0)}-${hi.toFixed(0)}°)`); }
await shot('3-jump');
await idle(); d = await dora(); ok(d.b === gap[2] && d.f === gap[3], `and she lands on the marked hold (${d.b},${d.f}; marked ${gap[2]},${gap[3]} from ${gap[0]},${gap[1]})`);
// a missed jump: with the assist off (T on the pause card) there are gaps nothing reaches; she drops and is caught
await tap('Escape'); await tap('KeyT'); s = await st(); ok(s.paused && s.assist === false, 'T on the pause card turns the assist off');
await tap('Escape');
const miss = await G(`for (const [x, y] of [[1, 0], [-1, 0], [0, 1]]) for (let f = 3; f <= 11; f++) for (let b = 1; b < 15; b++) { if (!g.holds(b, f) || g.cell(b, f).kind === 'stair') continue; Object.assign(g.dora, { b, f }); const t = g.jumpTarget(x, y); if (!t.ok && t.cf > 0) return [b, f, t.cf, x, y]; } return null`);
ok(miss, 'the block has a jump with nothing in reach');
await putD(miss[0], miss[1]); await G('g.lastDir = { x: a[0], y: a[1] }; if (a[0]) g.dora.face = a[0]', [miss[3], miss[4]]);
await aside(); await wait(1300); // the camera settles on her (the test moved her there)
await wait(80); s = await st(); ok(s.scene.marker === 'drop', 'with nothing in reach the marker shows a drop (red ring)');
await tap('Space'); await until('return g.dora.state === "fall" || g.dora.state === "caught"', 'a missed jump falls');
await until('return g.dora.state === "caught"', 'and she is caught');
ok((await dora()).anim === 'caught', 'with the caught clip');
await shot('4-caught');
{ await wait(1200); const px = (await st()).scene.px.dora; ok(px >= 75, `and the camera follows her down: she is ${px.toFixed(0)} px tall`); }
await idle(); d = await dora(); ok(d.f < miss[1] && d.f >= 1, `caught on a lower hold (floor ${d.f})`);
await tap('Escape'); await tap('KeyT'); await tap('Escape'); s = await st(); ok(s.assist && !s.paused, 'and back on');
// grabbing washing off a pole
const pole = await G(`const p = g.pieces.find((p) => p.state === 'pole' && p.f >= 3 && g.holds(p.b, p.f) && p.b !== 0 && p.b !== 15); return [p.b, p.f]`);
await putD(...pole) ; await aside();
await tap('KeyE');
ok(await sawAnim('grab'), 'E grabs with the grab clip');
await wait(200); ok((await st()).scene.clips.dora === 'grab', 'and holds the reach a beat after the engine settles, so it reads');
await idle(); d = await dora(); ok(d.carried === 1, 'and she carries the piece');
// catching a piece blowing down
await G(`const p = g.pieces.find((p) => p.state === 'pole' && Math.abs(p.f - g.dora.f) > 2); Object.assign(p, { state: 'falling', x: g.dora.b, y: g.dora.f + 0.5, vx: 0, vy: -0.004, spin: 0 })`);
ok(await page.waitForFunction(() => /catch it/.test(document.querySelector('.sq-tip')?.textContent ?? ''), null, { timeout: 1500 }).then(() => true, () => false), 'a piece in reach brings up the "E: catch it!" prompt');
await tap('KeyE');
ok(await sawAnim('catch'), 'E catches it out of the air (catch clip)'); d = await dora(); ok(d.carried === 2, `and she holds it (${d.carried})`);
await shot('5-catch');
await idle();
// arms full
await G(`for (const p of g.pieces.filter((p) => p.state === 'pole' && p.f > 8).slice(0, 2)) { p.state = 'carried'; g.dora.carried.push(p); }`);
const pole2 = await G(`const p = g.pieces.find((p) => p.state === 'pole' && p.f >= 3 && g.holds(p.b, p.f) && p.b !== 0 && p.b !== 15); return [p.b, p.f]`);
await putD(...pole2, true) ; await aside();
await tap('KeyE'); await wait(100);
ok((await note()).includes('Arms full'), 'with four pieces her arms are full, and she is told why');
// handing over to Enzo at his window
const banked0 = await G(`return g.pieces.filter((p) => p.state === 'banked').length`);
const win = await G(`for (let f = 3; f <= 11; f++) for (let b = 1; b < 14; b++) if (g.cell(b, f).kind === 'window' && g.holds(b + 1, f) && g.cell(b + 1, f).kind !== 'stair') return [b, f]; return null`);
await putE(win[0], win[1]); await putD(win[0] + 2, win[1], true);
await tap('KeyA'); await until(`return g.pieces.filter((p) => p.state === 'banked').length > ${banked0}`, 'stepping up to Enzo hands the washing over');
d = await dora(); ok(d.carried === 0, 'and her arms are empty again');

// ---------------------------------------------------------------- Enzo, by real key (P2: arrows, . and /)
await idle();
await putD(0, 0);
const run0 = await G(`for (let f = 2; f <= 11; f++) for (let b = 1; b < 14; b++) if (g.cell(b, f).kind !== 'stair' && g.cell(b + 1, f).kind !== 'stair') return [b, f]; return null`);
await putE(...run0);
await tap('ArrowRight'); 
ok(await sawE('run'), 'the right arrow runs Enzo along the corridor (run clip)');
await idle(); let e = await enzo(); ok(e.b === run0[0] + 1, 'one bay along');
await tap('ArrowUp'); await wait(80);
ok((await note()).includes('stairs'), 'up away from the stairwell is refused: floors change on the stairs');
await putE(7, 5);
await tap('ArrowUp'); 
ok(await sawE('climbUp'), 'up at the stairwell takes the stairs');
await idle(); e = await enzo(); ok(e.f === 6, 'a floor up');
// pushing a pole out
const bare = await G(`for (let f = 2; f <= 11; f++) for (let b = 1; b < 15; b++) { const c = g.cell(b, f); if (c.kind === 'window' && !c.pole) return [b, f]; } for (let f = 2; f <= 11; f++) for (let b = 1; b < 15; b++) { const c = g.cell(b, f); if (c.kind === 'window' && c.pole) { c.pole = false; for (const p of g.piecesOn(b, f)) p.state = 'banked'; return [b, f]; } } return null`);
await putE(...bare); await G('g.enzo.spares = 2');
const near = await G(`for (const dx of [-1, 1, -2, 2]) if (g.holds(a[0] + dx, a[1]) && g.cell(a[0] + dx, a[1]).kind !== 'window') return [a[0] + dx, a[1]]; return [0, 0]`, bare); await putD(...near); await wait(700);
await tap('Period'); 
ok(await sawE('push'), '. pushes a pole out (push clip)');
await shot('6-push');
await idle(); ok(await G(`return g.cell(${bare[0]}, ${bare[1]}).pole`), 'and the pole is out');
e = await enzo(); ok(e.spares === 1, 'from his spares');
// pulling a full pole in
const full = await G(`for (let f = 2; f <= 11; f++) for (let b = 1; b < 15; b++) { const c = g.cell(b, f); if (c.kind === 'window' && c.pole && g.piecesOn(b, f).length) return [b, f]; } return null`);
await putE(...full);
const bk = await G(`return g.pieces.filter((p) => p.state === 'banked').length`);
await tap('Slash'); 
ok(await sawE('pull'), '/ pulls the pole in (pull clip)');
await idle();
ok(await G(`return g.pieces.filter((p) => p.state === 'banked').length`) > bk, 'and banks the washing on it');
ok(!(await G(`return g.cell(${full[0]}, ${full[1]}).pole`)), 'the pole is in');
// a pole at a wall
const wall = await G(`for (let f = 2; f <= 11; f++) for (let b = 1; b < 15; b++) { const c = g.cell(b, f); if (c.kind === 'ledge' || c.kind === 'aircon') return [b, f]; } return null`);
await putE(...wall);
await tap('Period'); await wait(80);
ok((await note()).includes('No pole holder'), '. at a wall is refused: no pole holder here');
// no spares left: the refusal names player two's own pull key
const noSpare = await G(`for (let f = 2; f <= 11; f++) for (let b = 1; b < 15; b++) { const c = g.cell(b, f); if (c.kind === 'window' && !c.pole) return [b, f]; } return null`);
await putE(...noSpare); const sp = await G('const n = g.enzo.spares; g.enzo.spares = 0; return n');
await tap('Period');
ok(await page.waitForFunction(() => /No spare poles: pull one in first \(\/\)/.test(document.querySelector('.sq-tip')?.textContent ?? ''), null, { timeout: 1500 }).then(() => true, () => false), 'with no spares, . is refused and the tip names player two\'s pull key (/)');
await G(`g.enzo.spares = ${sp}`);

// ---------------------------------------------------------------- the weather: a gust, a crow, the front
await putD(10, 6); await putE(12, 6); await idle();
await G('g.front = 3; g.gustAt = g.tick + 100; g.gustWarn = false');
await until('return g.gustWarn', 'a gust is warned');
ok(await page.waitForFunction(() => /gust/i.test(document.querySelector('.sq-banner')?.textContent ?? ''), null, { timeout: 2000 }).then(() => true, () => false), 'and the warning shows');
await until('return g.pieces.some((p) => p.state === "falling")', 'the gust blows washing loose', 4000);
await shot('7-gust');
await G('g.gustAt = 1e9; g.crowAt = g.tick + 2');
await until('return g.crows.length > 0', 'a crow comes for the pegs');
await until('return g.crows.some((c) => c.state === "peck")', 'and lands to peck', 5000);
const crow = await G('const c = g.crows.find((c) => c.state === "peck"); return [c.b, c.f]');
// Dora two bays off watches it peck (the shot), then climbs in beside it and it flies off
const watch = await G(`for (const dx of [2, 3, -2, -3]) for (const df of [0, -1, 1]) if (g.holds(a[0] + dx, a[1] + df) && a[1] + df >= 1) return [a[0] + dx, a[1] + df]; return null`, crow);
if (watch) { await putD(...watch); await aside(); await G('g.crows.forEach((c) => { if (c.state === "peck") c.t = 0; })'); await wait(1500); }
ok(await G('return g.crows.some((c) => c.state === "peck")'), 'the crow pecks while Dora is two bays off');
ok(await page.evaluate(() => window.__squall().caws) > 0, 'it caws as it comes (counted, as the test runs muted)');
ok((await st()).scene.tell, 'and a "!" tell marks where it is');
await shot('8-crow');
const perch = await G(`for (const dx of [0, -1, 1]) if (g.holds(a[0] + dx, a[1])) return [a[0] + dx, a[1]]; return null`, crow);
if (perch) {
  await putD(...perch);
  await until('return g.crows.every((c) => c.state !== "peck")', 'Dora close by shoos the crow');
}
await G('g.crowAt = 1e9; g.front = g.dora.x - 2.5'); await wait(500);
await shot('9-front');
await figures('in the downpour');

// ---------------------------------------------------------------- pause and restart from pause
await tap('Escape'); s = await st(); ok(s.paused, 'Esc pauses');
await readable('pause card');
const t0 = await G('return g.tick'); await wait(300); ok((await G('return g.tick')) === t0, 'nothing moves while paused');
await tap('KeyP'); s = await st(); ok(!s.paused, 'P carries on');
await tap('KeyP'); s = await st(); ok(s.paused, 'P pauses too');
await tap('KeyR'); await wait(200); s = await st();
ok(s.screen === 'play' && !s.paused && (await G('return g.tick')) < 60, 'R on the pause card starts the round again');

// ---------------------------------------------------------------- the results card, the save, another round
const rounds0 = (await st()).save.rounds;
await G('for (const p of g.pieces.slice(0, 40)) { p.state = "banked"; p.how = "pulled"; } g.front = 16.5');
await page.waitForFunction(() => window.__squall().screen === 'results', null, { timeout: 8000 });
await wait(400);
s = await st();
ok(s.save.rounds === rounds0 + 1 && s.save.best, 'the round is saved under squall-v2');
ok(await page.evaluate(() => JSON.parse(localStorage.getItem('squall-v2')).rounds) === rounds0 + 1, 'in localStorage');
ok(s.save.open === 2 && /evening squall/i.test(await page.textContent('.sq-card')), 'a starred round opens the evening block, and the card says so');
ok((await page.textContent('.sq-card .tally')).includes('dry'), 'the results card tallies dry, damp and lost');
{ const h = await page.textContent('.sq-card h2'), sc = await page.textContent('.sq-card .score'), n = await G('return g.stars'), share = await G('return g.tally.share');
  ok(n === (share >= 0.75 ? 3 : share >= 0.55 ? 2 : share >= 0.3 ? 1 : 0) && (sc.match(/★/g) ?? []).length === n, `the stars (${n}) come from the share saved (${Math.round(share * 100)}%)`);
  ok(n === 0 ? /Soaked/.test(h) : !/Soaked/.test(h), `and the headline matches ("${h}")`); }
await readable('results card'); await shot('10-results');
await tap('KeyR'); await wait(300); s = await st();
ok(s.screen === 'play' && (await G('return g.tick')) < 60, 'R plays another round');
await tap('Escape'); await tap('KeyQ'); s = await st(); ok(s.screen === 'start', 'Q on the pause card goes back to the start card');
ok((await page.textContent('.sq-card')).includes('Best'), 'which shows the best round');

// ---------------------------------------------------------------- unseeded, the buttons, and a fresh round's washing
await page.goto(`${base}/squall`);
await page.waitForSelector('main[data-ready="true"]', { timeout: 90000 }); await wait(500);
await page.click('.sq-card button:has-text("Play (Space)")'); await wait(600);
s = await st(); ok(s.screen === 'play', 'the Play button starts a round');
ok(s.scene.cloth.wrong === 0 && s.scene.cloth.stray <= 0 && s.scene.cloth.n === s.scene.cloth.engine, `the washing drawn is this round's washing (${s.scene.cloth.n} of ${s.scene.cloth.engine}, ${s.scene.cloth.wrong} wrong)`);
await page.click('.sq-mute'); s = await st(); ok(s.muted, 'the HUD sound button mutes');
await tap('Space'); s = await st(); ok(s.muted, 'and Space afterwards does not press it again');
await page.click('.sq-mute'); s = await st(); ok(!s.muted, 'and unmutes');
await tap('Escape'); await page.click('.sq-card button:has-text("Carry on")'); s = await st(); ok(!s.paused, 'the Carry on button resumes');
await tap('Escape'); await page.click('.sq-card button:has-text("Start again")'); await wait(400); s = await st();
ok(s.screen === 'play' && !s.paused && (await G('return g.tick')) < 60, 'the Start again button restarts');
ok(s.scene.cloth.wrong === 0 && s.scene.cloth.stray <= 0, 'and the restarted round draws its own washing');
await G('g.front = 16.5'); await page.waitForFunction(() => window.__squall().screen === 'results', null, { timeout: 8000 });
ok(!(await page.textContent('.sq-card .score')).includes('new best') && /Soaked/.test(await page.textContent('.sq-card h2')), 'a round with nothing saved is "Soaked through", with no new best');
await page.click('.sq-card button:has-text("Play again")'); await wait(400); s = await st(); ok(s.screen === 'play', 'the Play again button plays another round');
ok(s.scene.cloth.wrong === 0 && s.scene.cloth.stray <= 0, 'with its own washing');
await G('g.front = 16.5'); await page.waitForFunction(() => window.__squall().screen === 'results', null, { timeout: 8000 });
await page.click('.sq-card button:has-text("Start card")'); s = await st(); ok(s.screen === 'start', 'the Start card button goes back');
await page.click('.sq-card button:has-text("Two players")'); await wait(300); s = await st(); ok(s.screen === 'play' && s.twoP, 'the Two players button starts a two-player round');
await tap('Escape'); await tap('KeyQ'); await tap('Digit2'); await wait(300); s = await st(); ok(s.screen === 'play' && s.twoP, 'and so does 2 on the start card');

// ---------------------------------------------------------------- the evening block
await tap('Escape'); await tap('KeyQ'); await wait(200); s = await st(); ok(s.screen === 'start', 'back to the start card');
await tap('KeyB'); await wait(1200); s = await st(); ok(s.save.level === 1, 'B picks the evening block');
ok(/Toa Payoh/.test(await page.textContent('.sq-card')), 'and the card names it');
await readable('start card, evening block'); await shot('b2-start');
await tap('Space'); await wait(1500);
ok(await G('return g.lv.name') === 'Evening squall', 'Space plays the evening squall');
await figures('the evening block');
await G('g.gustAt = 1e9; g.crowAt = 1e9; g.frontSpeed = 0; g.front = 1.5; g.crows.length = 0');
const mid = await G(`const p = g.pieces.find((p) => p.state === 'pole' && p.f >= 5 && p.f <= 8 && g.holds(p.b + 1, p.f) && p.b > 2 && p.b < 13); return [p.b, p.f]`);
await putD(mid[0] + 1, mid[1]); await putE(mid[0], mid[1]); await wait(1600);
s = await st(); ok(s.scene.onScreen.enzo && s.scene.px.enzo >= 30, `Enzo shows over the corridor parapet (${s.scene.px.enzo.toFixed(0)} px)`);
await shot('b2-play');
ok(errors.length === 0, `no page errors: ${errors.slice(0, 3).join(' | ')}`);
await browser.close();
console.log(`squall e2e: ${checks} checks passed`);
