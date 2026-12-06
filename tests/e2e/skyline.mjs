// Skyline Guardians in the browser, muted, with real keys and the mouse: every card and its buttons, every flying key
// (each direction, up, down, boost, both turn key pairs, the mouse turn by right-drag), a blast by key and by click, a
// charged beam, a landing, a catch and a carry to a pad, a hero swap, pause and resume, a knock-out and both retries, the
// save and Continue after a reload, the results, and the clips each of those plays. Fails on any page error, text that
// is hard to read, or a clip that is missing. Needs `npm run dev` (or BASE_URL) and Playwright.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? process.cwd() + '/')('playwright')); }
const base = process.env.BASE_URL ?? 'http://localhost:3000', SHOTS = process.env.SHOTS, gpu = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : [];
const b = await chromium.launch({ args: ['--mute-audio', ...gpu] }), p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), errors = []; let n = 0;
const ok = (v, m) => { assert.ok(v, m); n++; }, wait = (ms) => p.waitForTimeout(ms), shot = (f) => (SHOTS ? p.screenshot({ path: `${SHOTS}/skyline-${f}.png` }) : null);
p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const G = (js) => p.evaluate(`(() => { const d = window.__skyline(), g = d.game; ${js} })()`);
const until = (js, m, timeout = 8000) => p.waitForFunction(`(() => { const d = window.__skyline(), g = d.game; ${js} })()`, null, { timeout, polling: 30 }).then(() => ok(true, m), () => { throw new Error(`timed out: ${m}`); });
const hold = async (k, ms) => { await p.keyboard.down(k); await wait(ms); await p.keyboard.up(k); };
const text = (sel) => p.textContent(sel);
/** the goal line at the top comes to say this (the HUD redraws every 50 ms) */
const line = (sub, m) => until(`return document.querySelector('.sg-goal')?.textContent.includes(${JSON.stringify(sub)})`, m);
/** put the hero somewhere in open air, flying, with no warnings or timers left over */
const place = (x, y, z, yaw = -Math.PI / 2) => G(`Object.assign(g.hero, { x: ${x}, y: ${y}, z: ${z}, yaw: ${yaw}, vx: 0, vy: 0, vz: 0, state: 'fly', t: 0, pad: null, left: null }); g.invuln = 0; g.hold = 0; g.beam = 0; g.charged = false`);
/** a stage started where it begins, with nothing chasing the hero */
const stage = async (s) => { await G(`g.begin(${s}, true); g.drones = []; if (g.boss) { g.boss.state = 'idle'; g.boss.cd = 1e9; }`); await wait(80); };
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

await p.goto(`${base}/skyline?seed=7`); await p.waitForSelector('main[data-ready="true"]', { timeout: 90000 }); await p.evaluate(() => { localStorage.removeItem('skyline-run-v1'); localStorage.removeItem('skyline-free-v1'); localStorage.removeItem('skyline-free-v2'); localStorage.removeItem('skyline-free-v3'); }); await p.reload(); await p.waitForSelector('main[data-ready="true"]', { timeout: 90000 });
// a recorder of every clip each model plays, sampled every frame
const SEEN = { hero: new Set(), mech: new Set(), drone: new Set() };
const record = () => p.evaluate(() => { const seen = (window.__seen = { hero: new Set(), mech: new Set(), drone: new Set() }); const tick = () => { const d = window.__skyline(); if (d.playing) { seen.hero.add(d.playing.who + ':' + d.playing.hero); seen.mech.add(d.playing.mech); d.playing.drones.forEach((c) => seen.drone.add(c)); } requestAnimationFrame(tick); }; tick(); });
const harvest = async () => { const s = await p.evaluate(() => Object.fromEntries(Object.entries(window.__seen ?? {}).map(([k, v]) => [k, [...v]]))); for (const [k, v] of Object.entries(s)) v.forEach((c) => SEEN[k].add(c)); };
const seen = async (k, c) => { await harvest(); return SEEN[k].has(c); };
await record();
const clips = await G('return d.clips'); for (const who of ['dora', 'enzo']) for (const c of ['sk-hover', 'sk-fly', 'sk-boost', 'sk-blast', 'sk-beam', 'sk-carry', 'sk-ko']) ok(clips[who].includes(c), `${who} has ${c}`);
for (const c of ['idle', 'move', 'windup', 'attack', 'hurt', 'defeat']) ok(clips.drone.includes(c), `the drone has ${c}`);
for (const c of ['rise', 'idle', 'windup-slam', 'slam', 'windup-launch', 'launch', 'windup-sweep', 'sweep', 'hurt', 'defeat']) ok(clips.mech.includes(c), `the crane-mech has ${c}`);

// ---- the start card and its buttons ----
await readable('start card'); await shot('1-start');
ok((await p.getAttribute('.sg-home', 'href')) === '/', 'the Arcade link goes back to the menu');
await p.click('.sg-heroes button:has-text("Enzo")'); ok((await G('return d.save.who')) === 'enzo', 'the Enzo button picks Enzo'); ok(await p.locator('.sg-heroes button.on:has-text("Enzo")').isVisible(), 'and shows it');
await p.keyboard.press('Tab'); ok((await G('return d.save.who')) === 'dora', 'Tab on the start card swaps back'); await p.click('.sg-heroes button:has-text("Dora")'); ok((await G('return d.save.who')) === 'dora', 'the Dora button picks Dora');
await p.keyboard.press('t'); ok(!(await G('return d.save.assist')), 'T turns help off'); await p.click('text=Help: off'); ok(await G('return d.save.assist'), 'the Help button turns it on');
await p.keyboard.press('m'); ok(await G('return d.save.muted'), 'M mutes'); await until("return document.querySelector('.sg-mute')?.textContent.includes('Sound off')", 'and the button says so'); await p.click('.sg-mute'); ok(!(await G('return d.save.muted')), 'the sound button unmutes');
ok(!(await p.locator('text=Continue').count()), 'no Continue before anything is saved');

// ---- stage 1: the intro card, take-off, every key ----
await p.click('text=Play Chapter 1'); await until("return d.screen === 'play' && d.intro === 0", 'Play opens stage 1 with its card'); await readable('stage card'); await shot('2-intro');
ok((await text('.sg-intro')).includes('Take off') && (await text('.sg-intro')).includes('WASD'), 'the card names the stage and its keys');
const t0 = await G('return g.t'); await wait(300); ok((await G('return g.t')) === t0, 'nothing moves behind the card'); await p.click('text=Go!'); await until('return d.intro === -1', 'Go! starts it');
await until("return g.hero.state === 'stand' && d.playing.hero === 'sk-stand'", 'she stands on the Merlion pad with the stand clip'); await line('Press Space to take off', 'the line says how to take off');
await readable('flying HUD'); await shot('3-stand');
const y0 = await G('return g.hero.y'); await hold('Space', 700); ok((await G('return g.hero.y')) > y0 + 3, 'Space takes off and climbs'); ok(await seen('hero', 'dora:sk-takeoff'), 'with the take-off clip');
const flat = ([fx, fz], [dx, dz]) => [dx * fx + dz * fz, dx * fz - dz * fx];
for (const [k, want, clip] of [['w', 'f', 'sk-fly'], ['ArrowUp', 'f', 'sk-fly'], ['s', 'b', 'sk-back'], ['ArrowDown', 'b', 'sk-back'], ['a', 'l', 'sk-strafe-l'], ['d', 'r', 'sk-strafe-r']]) {
  await place(-30, 40, 50); const a = await G('return [g.hero.x, g.hero.z, g.hero.yaw]'); await p.keyboard.down(k); await wait(450);
  ok((await G('return d.playing.hero')) === clip, `${k} plays ${clip}`); await p.keyboard.up(k); await wait(60);
  const z = await G('return [g.hero.x, g.hero.z, g.hero.vx, g.hero.vz]'), [al, side] = flat([-Math.sin(a[2]), -Math.cos(a[2])], [z[0] - a[0], z[1] - a[1]]);
  ok(want === 'f' ? al > 3 && Math.abs(side) < 0.5 : want === 'b' ? al < -3 && Math.abs(side) < 0.5 : want === 'l' ? side > 3 && Math.abs(al) < 0.5 : side < -3 && Math.abs(al) < 0.5, `${k} flies ${want === 'f' ? 'forward' : want === 'b' ? 'back' : want === 'l' ? 'left' : 'right'}`);
  ok(z[2] === 0 && z[3] === 0, `letting go of ${k} stops her dead`);
}
await place(-30, 40, 50); await wait(150); ok((await G('return d.playing.hero')) === 'sk-hover', 'hands off she hovers');
let y = await G('return g.hero.y'); await p.keyboard.down('Space'); await wait(400); ok((await G('return d.playing.hero')) === 'sk-up', 'Space plays the climb clip'); await p.keyboard.up('Space'); ok((await G('return g.hero.y')) > y + 2, 'Space climbs');
y = await G('return g.hero.y'); await p.keyboard.down('c'); await wait(400); ok((await G('return d.playing.hero')) === 'sk-down', 'C plays the dive clip'); await p.keyboard.up('c'); ok((await G('return g.hero.y')) < y - 2, 'C sinks');
await place(-30, 40, 50); await p.keyboard.down('ShiftLeft'); await p.keyboard.down('w'); await wait(400); const sp = await G('return [Math.hypot(g.hero.vx, g.hero.vz), d.playing.hero]'); await p.keyboard.up('w'); await p.keyboard.up('ShiftLeft');
ok(sp[0] > 25 && sp[1] === 'sk-boost', `Shift boosts (${sp[0].toFixed(1)} m/s) with the boost clip`);
for (const [k, dir] of [['q', 1], ['ArrowLeft', 1], ['e', -1], ['ArrowRight', -1]]) { const a = await G('return g.hero.yaw'); await hold(k, 300); const d = await G('return g.hero.yaw') - a; ok(Math.sign(d) === dir && Math.abs(d) > 0.3, `${k} turns ${dir > 0 ? 'left' : 'right'}`); }
{ const a = await G('return g.hero.yaw'); await p.mouse.move(640, 400); await p.mouse.down({ button: 'right' }); for (let k = 1; k <= 10; k++) await p.mouse.move(640 + k * 20, 400); await p.mouse.up({ button: 'right' }); await wait(80);
  const d = await G('return g.hero.yaw') - a; ok(d < -0.3, `dragging the mouse right with the right button held turns her right (${d.toFixed(2)})`); ok(!(await G('return d.paused')), 'and does not pause'); }
{ const a = await G('return g.hero.yaw'); await p.mouse.move(800, 400); await wait(100); ok((await G('return g.hero.yaw')) === a || (await G('return !!document.pointerLockElement')), 'without the button (and no pointer lock) the mouse leaves her alone'); }
await place(-72, 8, 8); const r0 = await G('return g.rings'); await hold('w', 1500); ok((await G('return g.rings')) === r0 + 1, 'flying through the first ring counts it'); ok((await G('return d.log')).includes('ring'), 'with a chime');
await line('ring 2 of 5', 'and the line moves on to ring 2'); await shot('4-flying');

// ---- stage 2: landing with C ----
await stage(1); const pad = await G("const q = { x: 106, y: 60, z: 30 }; return q"); await place(pad.x, pad.y + 5, pad.z); await wait(100); await line('Hold C to land', 'over the SkyPark pad the line says C lands');
await p.keyboard.down('c'); await until("return g.hero.state === 'land'", 'C over the pad starts the landing'); await until("return d.playing.hero === 'sk-land' || d.playing.hero === 'sk-down'", 'with the landing clip'); await until("return g.hero.state === 'stand'", 'and she lands'); await p.keyboard.up('c');
ok((await G('return g.landed')).includes('skypark'), 'the SkyPark counts'); await until("return d.playing.hero === 'sk-stand'", 'she stands on the roof'); await readable('landed'); await shot('5-landed');
await hold('Space', 300); ok((await G('return g.hero.state')) !== 'stand', 'Space takes off again'); await p.keyboard.down('c'); await wait(500); await p.keyboard.up('c'); ok((await G('return g.hero.state')) === 'fly', 'C straight after take-off sinks, it does not land back');

// landing the way a first-timer does: fly at the pad, let go a moment after passing the middle, then hold C. The ring and
// the cue show over the pad, C still catches it from past the edge, and the hero glides back in onto it
await stage(1); await place(pad.x, pad.y + 4, pad.z + 25, 0); await wait(150);
await p.keyboard.down('w'); await until(`return Math.hypot(g.hero.x - ${pad.x}, g.hero.z - ${pad.z}) < 3`, 'W flies over the SkyPark pad');
await until("return document.querySelector('.sg-landcue')?.textContent.includes('Hold to land')", 'over a pad the landing cue shows (C, hold to land)'); await readable('landing cue');
await until(`return ${pad.z} - g.hero.z > 7.5`, 'and she flies on past the edge'); await p.keyboard.up('w');
ok(await G('return !!g.padUnder()'), 'a few metres past the edge the pad is still in reach'); await p.keyboard.down('c');
await until("return g.hero.state === 'land'", 'C from past the edge starts the landing'); await until("return g.hero.state === 'stand' && g.hero.pad === 'skypark'", 'and she glides back in and lands on the pad'); await p.keyboard.up('c');
ok(await G(`return Math.hypot(g.hero.x - ${pad.x}, g.hero.z - ${pad.z}) < 2.5`), 'near the middle'); await shot('5b-landed-from-past');
// after landing (C still held) the camera stays up behind her, not down in the pad floor with the hero hidden
await p.keyboard.down('c'); await wait(1500); ok(await G('return d.camera.y > g.hero.y + 2.5 && d.camera.clear'), 'landed with C still held, the camera stays above and behind her'); await p.keyboard.up('c');
// on the way to ArtScience, the SkyPark (landed on already) is not offered: no cue, and C near its edge sinks past it
await G("if (!g.landed.includes('skypark')) g.landed.push('skypark')"); await place(pad.x + 11, pad.y + 4, pad.z, -Math.PI / 2); await wait(300);
ok(!(await p.locator('.sg-landcue').count()), 'on the way to ArtScience the SkyPark offers no landing cue');
await p.keyboard.down('c'); await wait(500); await p.keyboard.up('c'); ok((await G('return g.hero.state')) === 'fly', 'and C near its edge does not land on it');
// distances read from the hero, not the camera: right above the next pad, the cue says go lower and the marker is close
await place(62, 40, 62, 0); await wait(400); ok(((await p.locator('.sg-height').textContent().catch(() => '')) ?? '').includes('Lower'), 'straight above the ArtScience pad the cue says go lower (C)');
await place(62, 24, 82, 0); await wait(400); { const t = await p.locator('.sg-mark span').textContent().catch(() => ''); ok(/^\D*2\d m$/.test(t ?? ''), `20 m from the pad the marker reads ${t}`); }
// precise turning: a tap of Q nudges the view a little; holding it turns steadily; letting go stops dead
await place(pad.x, pad.y + 10, pad.z, 0); await wait(150);
{ const y0 = await G('return g.hero.yaw'); await hold('q', 40); await wait(120); const tap = Math.abs(await G('return g.hero.yaw') - y0) * 180 / Math.PI;
  ok(tap < 3, `a 40 ms tap of Q turns ${tap.toFixed(1)}°, a nudge (it eases in)`);
  const y1 = await G('return g.hero.yaw'); await hold('q', 500); const y2 = await G('return g.hero.yaw'); await wait(200); const y3 = await G('return g.hero.yaw');
  ok(Math.abs(y2 - y1) * 180 / Math.PI > 25, `holding Q half a second turns ${(Math.abs(y2 - y1) * 180 / Math.PI).toFixed(0)}°`); ok(Math.abs(y3 - y2) < 0.02, 'and letting go stops the turn dead'); }
// the goal marker never sits on the goal line: put the goal high above, so it would draw under the line
await stage(1); await place(pad.x + 6, pad.y - 25, pad.z + 6, Math.atan2(6, 6)); await wait(500);
ok(await p.evaluate(() => { const m = document.querySelector('.sg-mark')?.getBoundingClientRect(), q = document.querySelector('.sg-goal')?.getBoundingClientRect(); return !m || !q || m.top >= q.bottom || m.right <= q.left || m.left >= q.right; }), 'the goal marker stays clear of the goal line');

// ---- stage 3: blasting by key and by click, the charged beam, the hero swap ----
await stage(2); await place(-47, 14, -40, 0); const drone = (id, x, y, z, hp = 2) => G(`g.drones.push({ id: ${id}, x: ${x}, y: ${y}, z: ${z}, hp: ${hp}, state: 'idle', t: -9999, satay: true, ex: ${x}, ey: ${y}, ez: -400, boss: false, face: 0, prev: 'idle' }); g.spawned = g.droneCount`);
await drone(901, -47, 15, -62); await until('return d.counts.drones >= 1', 'a drone is drawn'); await line('Blast the drones', 'the line says to blast'); await until("return document.querySelector('.sg-mark.drone') !== null", 'and the drone is marked');
await readable('raid'); await shot('6-raid');
await p.keyboard.press('j'); await until("return d.log.includes('blast')", 'J blasts'); await until("return d.playing.hero === 'sk-blast'", 'with the blast clip'); await until('return g.drones.find((q) => q.id === 901)?.hp === 1', 'and it homes in and hits');
await until("return d.playing.drones.includes('hurt')", 'the drone flinches with its hurt clip');
await p.mouse.move(640, 300); await p.mouse.down(); await wait(30); await p.mouse.up(); await until("return !g.drones.some((q) => q.id === 901 && q.state !== 'defeat')", 'a left click blasts too, and the drone goes down'); await until("return d.playing.drones.includes('defeat')", 'with its defeat clip');
const locked = await G('return !!document.pointerLockElement'); console.log(`a click ${locked ? 'locked' : 'did not lock'} the pointer`);
if (locked) { await p.evaluate(() => document.exitPointerLock()); await until('return d.paused', 'freeing the mouse pauses'); await p.keyboard.press('p'); await until('return !d.paused', 'P carries on'); }
await drone(902, -47, 15, -62, 9); await p.keyboard.down('j'); await until("return d.playing.hero === 'sk-charge'", 'holding J charges with its own clip'); await until("return d.log.includes('charged')", 'until it is charged'); await shot('7-charge'); await p.keyboard.up('j');
await until("return d.log.includes('beam') && d.playing.hero === 'sk-beam'", 'letting go fires the beam with the beam clip'); await shot('8-beam'); ok((await G('return g.drones.find((q) => q.id === 902).hp')) <= 4, 'and it hits for five');
await p.keyboard.press('Tab'); await until("return g.who === 'enzo' && d.playing.who === 'enzo'", 'Tab swaps to Enzo'); await until("return d.playing.hero === 'sk-switch'", 'with the swap clip'); await until("return document.querySelector('.sg-who')?.textContent.includes('Enzo')", 'and the HUD shows him'); await shot('9-enzo');
await wait(600); await p.keyboard.press('Tab'); await until("return g.who === 'dora'", 'and back to Dora');

// ---- stage 4: catch the worker, carry them, land ----
// first the way first-timers play it (05-12-2026), real keys from the stage start: hold W at the marker and hold Space only
// while the written "Higher" cue shows; being under them in their column of light catches them, which turns gold
await stage(3); await p.keyboard.down('w');
{ let up = false, gold = false; const t0 = Date.now();
  while (!(await G('return g.carrying')) && Date.now() - t0 < 15000) {
    const cue = (await p.locator('.sg-height').textContent().catch(() => '')) ?? '';
    if (cue.includes('Higher') !== up) { up = !up; await (up ? p.keyboard.down('Space') : p.keyboard.up('Space')); }
    gold ||= await G('const w = g.worker; return w.state === "fall" && Math.hypot(g.hero.x - w.x, g.hero.z - w.z) < g.workerCol.r'); await wait(60);
  }
  await p.keyboard.up('w'); if (up) await p.keyboard.up('Space');
  ok(await G('return g.carrying && g.stats.misses === 0'), 'holding W and following the Higher cue catches the worker first try'); ok(gold, 'flying under them puts her inside their column'); }
await stage(3); await G('const w = g.worker; w.state = "fall"; w.t = 0; w.y = 30'); await place(10, 16, 52); await until('return g.carrying', 'she catches the falling worker', 12000);
await until("return d.playing.hero === 'sk-carry'", 'and carries them with the carry clip'); await until("const l = document.querySelector('.sg-goal')?.textContent ?? ''; return l.includes('Carry the worker') || l.includes('drop the worker off')", 'the line says where to take them'); await shot('10-carry');
const sp2 = await G('const p = g.nearestPad(); return p'); await place(sp2.x, sp2.y + 4, sp2.z); await p.keyboard.down('c'); await until("return d.log.includes('deliver')", 'landing on a pad drops them off'); await p.keyboard.up('c');
ok((await G('return g.stage')) === 4 && !(await G('return g.active')), 'that clears stage 4'); await line('beacon', 'and the line points at the next beacon');
const bc = await G('return g.stageDef.beacon'); await place(bc[0], bc[1] - 1, bc[2]); await until('return d.intro === 4', 'flying into the beacon opens the crane-mech card'); await readable('boss card'); await p.keyboard.press('Space'); await until('return d.intro === -1', 'Space starts it');

// ---- stage 5: the crane-mech's clips and warnings ----
await until("return d.playing.mech === 'rise'", 'the crane-mech rises out of the bay'); await G('g.boss.state = "idle"; g.boss.t = 0; g.boss.cd = 1'); await until("return d.playing.mech === 'windup-slam'", 'it winds up a slam'); await until("return document.querySelector('.sg-goal.warn') !== null", 'and the line turns red'); await line('You are in it', 'saying she is in the column'); await readable('red warning'); await shot('11-slam');
await G('g.hero.x += 20'); await until("return document.querySelector('.sg-goal.warn') === null", 'flown out of it the line calms down'); await line('you are clear', 'and says she is clear');
await until("return d.playing.mech === 'slam'", 'then slams'); await G('g.boss.phase = 1; g.boss.state = "idle"; g.boss.cd = 1; g.boss.n = 0'); await until("return d.playing.mech === 'windup-launch'", 'phase 2 launches drones'); await until("return d.playing.mech === 'launch'", '');
await until("return d.playing.drones.includes('windup')", 'its drones wind up'); await G('g.drones = []; g.boss.phase = 2; g.boss.state = "idle"; g.boss.cd = 1; g.boss.n = 0'); await until("return d.playing.mech === 'windup-sweep'", 'phase 3 sweeps its boom'); await shot('12-sweep'); await until("return d.playing.mech === 'sweep'", '');
ok((await p.locator('.sg-boss').isVisible()), 'the boss bar shows');
// a real dodge with real keys: the red column comes, a first-timer's pause (0.4 s), then A held for a second gets her clear and unhurt
const dodge = async (where) => {
  await G('g.drones = []; const b = g.boss; b.phase = 0; b.n = 0; b.state = "idle"; b.t = 0; b.cd = 30; b.safeT = 0; g.invuln = 0');
  await until("return g.boss.state === 'windup' && g.boss.attack === 'slam'", `${where}: the red column comes`); await line('You are in it', `${where}: and the line says she is in it`);
  const a = await G('return [g.hero.x, g.hero.z, g.hp]'); await wait(400); await hold('a', 1000);
  const z = await G('return [g.hero.x, g.hero.z, g.inDanger]'); ok(Math.hypot(z[0] - a[0], z[1] - a[1]) > 8 && !z[2], `${where}: holding A for a second carries her out of it (${Math.hypot(z[0] - a[0], z[1] - a[1]).toFixed(1)} m)`);
  await until("return g.boss.state === 'attack' || g.boss.state === 'idle'", `${where}: the slam lands`); await wait(200); ok((await G('return g.hp')) === a[2], `${where}: and misses her`);
};
await place(-24, 18, -28, -Math.PI * 0.84); await dodge('flying');

// ---- pause, resume and its buttons ----
await G('g.boss.state = "idle"; g.boss.cd = 1e9; g.drones = []'); await place(0, 30, 60, 0); await p.keyboard.press('p'); await until('return d.paused', 'P pauses'); await readable('pause'); await shot('13-pause');
let tt = await G('return g.t'); await hold('w', 300); ok((await G('return g.t')) === tt, 'nothing moves while paused'); await p.keyboard.press('p'); await until('return !d.paused', 'P resumes'); await wait(100); ok((await G('return g.t')) > tt, 'and the game runs again');
await p.keyboard.press('Escape'); await until('return d.paused', 'Esc pauses'); await p.click('text=Carry on'); await until('return !d.paused', 'Carry on resumes');
await G('g.boss.hp = 10'); await p.keyboard.press('Escape'); await p.click('text=Restart stage'); await until('return !d.paused && g.boss.hp === g.boss.max', 'Restart stage starts the stage again');

// ---- a knock-out, the fail card and both retries ----
const ko = () => G('g.boss && (g.boss.state = "idle", g.boss.cd = 1e9); g.drones = []; g.hp = 1; g.invuln = 0; g.hero.state = "fly"; g.hurtHero([])');
await ko(); await until("return d.playing.hero === 'sk-ko'", 'out of energy she falls with the knock-out clip'); await until("return document.querySelector('.sg-fail') !== null", 'and the fail card comes'); await readable('fail card'); await shot('14-fail');
await p.click('text=Try again'); await until("return !d.fail && g.hero.state === 'recover'", 'Try again restarts the stage and she shakes it off'); await until("return g.hero.state === 'fly'", 'then flies'); await dodge('after a retry'); await until("return d.playing.hero === 'sk-recover' || d.playing.hero === 'sk-hover'", 'with the recover clip');
await ko(); await until("return document.querySelector('.sg-fail') !== null", 'a second knock-out'); await p.keyboard.press('Space'); await until('return !d.fail && g.hp === g.maxHp', 'Space retries too');
await ko(); await until("return document.querySelector('.sg-fail') !== null", 'a third'); await p.click('.sg-fail >> text=Menu'); await until("return d.screen === 'start'", 'Menu goes back to the start card');

// ---- the save: Continue after a reload ----
ok((await G('return d.save.stage')) === 4, 'the cleared stages are saved'); await harvest(); await p.reload(); await p.waitForSelector('main[data-ready="true"]', { timeout: 90000 }); await record();
ok((await text('.sg-panel-start')).includes('Continue: Chapter 1, Stage 5'), 'after a reload the start card offers Continue'); await p.click('text=Continue: Chapter 1, Stage 5'); await until("return d.screen === 'play' && g.stage === 4 && !g.active", 'Continue starts by the stage 5 beacon');
await line('beacon', 'and the line says to fly into it'); await p.keyboard.press('Escape'); await p.click('.sg-pause >> text=Menu'); await until("return d.screen === 'start'", 'the pause Menu button goes back');
await p.keyboard.press('n'); await until("return d.screen === 'play' && g.stage === 0 && d.intro === 0", 'N on the start card starts a new run from stage 1'); await p.keyboard.press('Escape'); await until("return d.screen === 'start'", 'Esc on the stage card goes back');
await p.click('text=Chapter 1 from Stage 1'); await until("return d.screen === 'play' && g.stage === 0 && d.intro === 0", 'so does the New run button'); await p.click('.sg-intro >> text=Menu'); await until("return d.screen === 'start'", 'and Menu goes back');
await G('localStorage.setItem("skyline-run-v1", JSON.stringify(d.save))'); ok((await G('return d.save.stage')) === 4, 'starting over does not throw the saved stage away until a stage is cleared');
await p.keyboard.press('Space'); await until("return d.screen === 'play' && g.stage === 4", 'with a save, Space on the start card continues');

// ---- the win and the results card ----
await G('g.begin(4, true); g.boss.state = "attack"; g.boss.hp = 1; g.drones = []'); await place(0, 26, 45, 0); await p.keyboard.press('j'); await until("return d.log.includes('win')", 'the last hit beats the crane-mech'); await until("return d.playing.mech === 'defeat'", 'which falls with its defeat clip');
await until("return d.playing.hero === 'sk-cheer'", 'and she cheers'); await until("return d.screen === 'results'", 'then the results come', 12000); await readable('results'); await shot('15-results'); ok((await text('.sg-panel-results')).includes('Best time!'), 'a run begun at stage 1 and continued after a reload still sets a best time'); ok(Number(await text('.sg-stats li:first-child b')) >= 1, 'and its totals carried over the reload (the ring from stage 1)'); ok((await text('.sg-stats')).includes('rings'), 'the totals are listed');
ok((await G('return d.save.clears')) === 1 && (await G('return d.save.stage')) === 0, 'the clear is saved and the next run starts at stage 1');
await p.click('text=Fly again'); await until("return d.screen === 'play' && g.stage === 0 && d.intro === 0", 'Fly again starts over'); await p.click('.sg-intro >> text=Menu'); await until("return d.screen === 'start'", 'the card\'s Menu button goes back');
ok((await text('.sg-panel-start')).includes('Cleared 1 time'), 'the start card shows the clear');
// with the chapters live, Space would go on to chapter 2: chapter 1 again is picked from the chapter list
await p.keyboard.press('c'); await until('return d.list && d.listSel === 1', 'C opens the chapter list on chapter 2, the next one'); await p.keyboard.press('ArrowLeft'); await until('return d.listSel === 0', 'the left arrow picks chapter 1');
await p.keyboard.press('Enter'); await until('return d.intro === 0 && !g.chapter', 'Enter starts chapter 1 again from stage 1'); await p.keyboard.press('Space'); await until('return d.intro === -1', '');
await G('g.begin(4, true); g.boss.state = "attack"; g.boss.hp = 1; g.drones = []'); await place(0, 26, 45, 0); await p.keyboard.press('j'); await until("return d.screen === 'results'", 'a second win', 15000);
await p.click('.sg-panel-results >> text=Menu'); await until("return d.screen === 'start'", 'the results Menu button goes back'); ok((await text('.sg-panel-start')).includes('Cleared 2 times'), 'and counts both clears');

for (const c of ['sk-fly', 'sk-back', 'sk-strafe-l', 'sk-strafe-r', 'sk-up', 'sk-down', 'sk-boost', 'sk-blast', 'sk-charge', 'sk-beam', 'sk-carry', 'sk-land', 'sk-takeoff', 'sk-ko', 'sk-cheer']) ok(await seen('hero', 'dora:' + c), `Dora played ${c}`);
ok(await seen('hero', 'enzo:sk-switch'), 'Enzo played his swap clip');
const fps = await G('return { fps: d.fps, backend: d.backend, samples: d.fpsSamples.length }'); console.log(`skyline: ${fps.backend}, ${fps.fps.toFixed(1)} fps average over ${fps.samples} s`); ok(fps.fps > 20, 'it runs at a playable frame rate');

// ---- Free Flight: from the start card, every kind of call played through with real keys, a course, a token, a rooftop, the log, the save ----
ok((await G('return d.free.stars')) === 0, 'Free Flight starts with an empty log'); const story = await G('return JSON.stringify(d.save)');
await p.keyboard.press('f'); await until("return d.screen === 'play' && d.mode === 'free' && d.intro === -1 && !d.paused", 'F on the start card starts Free Flight, straight into the air, no stage card');
// the pops start below the goal box, its start help wrapped to two or three lines and all (they drew over its last line)
for (const [width, height] of [[1280, 720], [1024, 640]]) {
  await p.setViewportSize({ width, height }); await wait(300);
  // the HUD reflows after a resize over a frame or two (longer on a loaded machine): read it until it settles, up to 3 s
  let r; for (let k = 0; k < 10; k++) { r = await p.evaluate(() => { const g = document.querySelector('.sg-goal'), k = g?.querySelector('small, p, span:last-child'), gb = g?.getBoundingClientRect(); const lh = parseFloat(getComputedStyle(k ?? g).lineHeight) || 18; return { gb: gb ? gb.bottom : 0, lines: k ? Math.round(k.getBoundingClientRect().height / lh) : 0, tops: [...document.querySelectorAll('.sg-pops .sg-pop')].map((q) => q.getBoundingClientRect().top), hits: ['.sg-who', '.sg-tally', '.sg-now'].filter((c) => { const b = document.querySelector(c)?.getBoundingClientRect(); return b && gb && b.width > 0 && b.top < gb.bottom && gb.top < b.bottom && b.left < gb.right && gb.left < b.right; }) }; }); if (r.tops.length && r.tops.every((t) => t >= r.gb) && !r.hits.length) break; await wait(300); }
  ok(r.tops.length > 0 && r.tops.every((t) => t >= r.gb), `at ${width}×${height} the pops start below the goal box (its bottom ${r.gb.toFixed(0)} px, help ${r.lines} lines; pops at ${r.tops.map((t) => t.toFixed(0)).join(', ')} px)`);
  ok(!r.hits.length, `at ${width}×${height} the goal box keeps off the corner panels (${r.hits.join(', ') || 'clear'})`);
  await shot(`15-free-pops-${width}`);
}
await p.setViewportSize({ width: 1280, height: 720 }); await wait(200);
await until("return document.querySelector('.sg-tally')?.textContent.includes('0/120') && document.querySelector('.sg-tally')?.textContent.includes('0/57')", 'the HUD counts stars, tokens and rooftops');
ok(!(await p.locator('.sg-stage').count()), 'and has no stage box'); await line('Fly anywhere', 'the line says what Free Flight is');
await until('return !!g.event', 'a call pops up within a few seconds', 10000); await until("return d.log.includes('call')", 'with a sound and a call line'); await readable('Free Flight HUD'); await shot('16-free-hud');
// fps in free play, flying about
const fs0 = await G('return d.fpsSamples.length'); await p.keyboard.down('w'); await p.keyboard.down('ShiftLeft'); await hold('e', 1500); await wait(3000); await p.keyboard.up('ShiftLeft'); await p.keyboard.up('w');
const ffps = await G(`const s = d.fpsSamples.slice(${fs0} - d.fpsSamples.length || undefined); return s.length ? s.reduce((a, b) => a + b) / s.length : d.fps`); console.log(`skyline free flight: ${ffps.toFixed(1)} fps average while flying about`); ok(ffps > 20, 'Free Flight runs at a playable frame rate');
/** a fresh call of this kind, with the hero placed a short flight from it (as if it had just popped up nearby) */
const call = async (kind, x, y, z, yaw = 0) => { await G('g.cancelEvent(); g.drones = []; g.gap = 1e9; g.quitCourse()'); await place(x, y, z, yaw); await G(`const e = g.spawn('${kind}'); d.log.push('call'); g.hero.yaw = Math.atan2(-(e.x - g.hero.x), -(e.z - g.hero.z))`); await wait(120); };
// every timed call shows its clock: seconds left and a draining bar
await call('pack', 0, 30, 0); await until("return /\\d+ s left/.test(document.querySelector('.sg-now')?.textContent ?? '') && !!document.querySelector('.sg-now [role=timer] i')", 'a satay call shows its seconds left and a timer bar');
{ const w0 = await p.evaluate(() => parseFloat(document.querySelector('.sg-now [role=timer] i').style.width)); await wait(1500); const w1 = await p.evaluate(() => parseFloat(document.querySelector('.sg-now [role=timer] i').style.width)); ok(w1 < w0, `and the bar drains (${w0.toFixed(0)}% to ${w1.toFixed(0)}%)`); }
await readable('call clock'); await G('g.cancelEvent()');
// Tab in flight swaps the hero, and the swap is saved for the next flight
{ const w0 = await G('return g.who'); await p.keyboard.press('Tab'); await until(`return g.who !== '${w0}' && d.save.who === g.who`, 'Tab in flight swaps the hero and saves the choice');
  await until("return g.hero.state === 'fly' && g.swapCd === 0", 'the swap finishes'); await p.keyboard.press('Tab'); await until(`return g.who === '${w0}' && d.save.who === '${w0}'`, 'and Tab back saves that too'); }
/** turn to face a point (as the player would with Q/E or the mouse) */
const face = (x, z) => G(`g.hero.yaw = Math.atan2(-(${x} - g.hero.x), -(${z} - g.hero.z))`);
const doneOf = async (kind, m) => { await until(`return d.log.includes('done') && (d.save, true) && g.save.events.${kind} >= 1 && !g.event`, m, 30000); await until(`return d.free.events.${kind} >= 1`, 'and the log saves it'); ok(JSON.parse(await G("return localStorage.getItem('skyline-free-v3')")).events[kind] >= 1, 'to its own save key (v3)'); };
// satay snatchers: blast them with J (they flee once they wake)
await call('pack', -47, 14, -40, 0); await line('satay snatchers', 'the satay snatchers: the line says to blast them'); await until("return document.querySelector('.sg-now')?.textContent.includes('Satay snatchers')", 'the HUD names the call and its time left');
await until("return d.counts.drones >= 3", 'three drones are drawn at the hawker centre'); await readable('satay snatchers'); await shot('17-pack');
for (let k = 0; k < 60 && (await G('return !!g.event')); k++) { const q = await G('const q = g.nearestDrone(); return q && [q.x, q.y, q.z]'); if (q) { await face(q[0], q[2]); await G(`g.hero.y = ${q[1]} - 1.2; if (Math.hypot(${q[0]} - g.hero.x, ${q[2]} - g.hero.z) > 22) { g.hero.x += (${q[0]} - g.hero.x) * 0.5; g.hero.z += (${q[2]} - g.hero.z) * 0.5; }`); } await p.keyboard.press('j'); await wait(220); }
await until("return g.save.events.pack === 1", 'blasting them clears the call'); ok(await G('return d.log.includes("done")'), 'with a cheer and stars');
// the runaway delivery drone: chase it round its loop and blast it
await call('runaway', 0, 30, 0); await line('runaway delivery drone', 'a runaway drone: the line says to blast it'); await until('return d.counts.drones >= 1', 'it is drawn, parcel and all'); await shot('18-runaway');
for (let k = 0; k < 80 && (await G('return !!g.event')); k++) { const q = await G('const q = g.drones.find((r) => r.parcel && r.state !== "defeat"); return q && [q.x, q.y, q.z, q.face]'); if (q) { await G(`g.hero.x = ${q[0]} - Math.sin(${q[3]}) * 10; g.hero.z = ${q[2]} - Math.cos(${q[3]}) * 10; g.hero.y = ${q[1]} - 1`); await face(q[0], q[2]); } await p.keyboard.press('j'); await wait(200); }
await until('return g.save.events.runaway === 1', 'shot down: the parcel is saved');
// a cat up a Supertree: fly into it, then land on a pad with C
const grabAndLand = async (kind, what) => {
  const e = await G('const e = g.event; return [e.x, e.y, e.z]'); await place(e[0] + 9, e[1] - 1, e[2], 0); await face(e[0], e[2]); await p.keyboard.down('w'); await until('return g.carrying', `flying into the ${what} grabs it`); await p.keyboard.up('w');
  await until("return d.playing.hero === 'sk-carry'", 'and she carries it with the carry clip'); await shot(`19-${kind}-held`);
  const pad = await G(`const e = g.event; const p = e.kind === 'kite' ? g.padOf(e.pad) : g.nearestPad(); return [p.x, p.y, p.z, p.name]`); await line(kind === 'kite' ? 'kid' : 'pad', `the line says where to take the ${what}`);
  await place(pad[0], pad[1] + 4, pad[2]); await p.keyboard.down('c'); await until("return !g.carrying && !g.event && g.hero.state === 'stand'", `C lands on ${pad[3]} and sets the ${what} down`, 12000); await p.keyboard.up('c');
};
await call('cat', 150, 30, 10); await line('cat is stuck', 'a stuck cat: the line says where'); await until("return document.querySelector('.sg-mark.item') !== null", 'with a marker on it'); await readable('stuck cat'); await shot('19-cat');
await grabAndLand('cat', 'cat'); await until('return g.save.events.cat === 1', 'the cat is safe');
// a kid's kite: it has to go back to the kid's own pad
await call('kite', 60, 20, -10); await line('kite is stuck', 'a stuck kite: the line says where'); await shot('20-kite'); await grabAndLand('kite', 'kite'); await until('return g.save.events.kite === 1', 'the kite is back with the kid');
// a falling tourist: come close, they slip, fly into them on the way down, land
await call('fall', 100, 40, -40); await line('slipping off', 'a tourist slipping: the line says to come close'); await shot('21-fall');
{ const e = await G('const e = g.event; return [e.x, e.y, e.z]'); await place(e[0] + 8, e[1] - 6, e[2]); await face(e[0], e[2]); await until("return g.event.item === 'fall'", 'coming close makes them slip'); await line('Catch the falling tourist', 'the line turns to catching');
  const f = await G('const e = g.event; return [e.x, e.y, e.z]'); await place(f[0] + 2, f[1] - 10, f[2]); await face(f[0], f[2]); await until('return g.carrying', 'hovering under them catches them'); await until("return d.playing.hero === 'sk-carry'", 'and she carries them'); await shot('21-fall-caught');
  const pad = await G('const p = g.nearestPad(); return [p.x, p.y, p.z]'); await place(pad[0], pad[1] + 4, pad[2]); await p.keyboard.down('c'); await until("return !g.carrying && !g.event && g.hero.state === 'stand'", 'and landing on a pad sets them down', 12000); await p.keyboard.up('c'); await until('return g.save.events.fall === 1', 'the tourist is safe'); }
await doneOf('fall', 'every kind of call is in the log');
for (const k of ['pack', 'runaway', 'cat', 'kite', 'fall']) ok((await G(`return d.free.events.${k}`)) === 1, `the ${k} call counts once`);
await G('g.cancelEvent(); g.gap = 1e9');
// a time trial: fly through its start hoop, then each hoop in turn, with W
const runCourse = async (id, name, f) => {
  const c = await G(`return d.courses.find((q) => q.id === '${id}').hoops`); await G('g.cancelEvent(); g.gap = 1e9; g.quitCourse()'); const l0 = await G("return d.log.filter((x) => x === 'finish').length");
  const thru = async (i) => { const [x, y, z] = c[i], [px, , pz] = i ? c[i - 1] : [2 * x - c[1][0], y, 2 * z - c[1][2]], L = Math.hypot(x - px, z - pz); await place(x - (x - px) / L * 7, y - 1, z - (z - pz) / L * 7); await face(x, z); await p.keyboard.down('w'); await until(i === 0 ? `return g.course?.id === '${id}'` : `return !g.course || g.course.n > ${i}`, i ? `${name}: hoop ${i}` : `the start hoop starts the ${name}`); await p.keyboard.up('w'); };
  await thru(0); await until(`return document.querySelector('.sg-now')?.textContent.includes(${JSON.stringify(name)})`, `the HUD shows the ${name} and its clock`); if (f) { await readable('time trial'); await shot(f); }
  for (let i = 1; i < c.length; i++) await thru(i);
  await until(`return d.log.filter((x) => x === 'finish').length > ${l0} && !g.course`, `the last hoop of the ${name} stops the clock`); await until(`return d.free.bests['${id}'] > 0 && d.free.finished.includes('${id}')`, `and the ${name} best time is saved`);
};
await runCourse('cbd', 'CBD tower slalom', '22-course');
// a golden token: fly into it
{ const t = await G('return d.tokens[0]'); await place(t[0] + 8, t[1] - 1, t[2]); await face(t[0], t[2]); await p.keyboard.down('w'); await until('return d.free.tokens.includes(0)', 'flying into a golden token picks it up'); await p.keyboard.up('w');
  await until("return document.querySelector('.sg-tally')?.textContent.includes(`${d.free.tokens.length}/120`) && d.free.tokens.length >= 1", 'and the HUD counts it'); }
// a first rooftop landing: Guoco Tower
{ const r0 = await G('return d.free.roofs.length'), pd = await G("const p = g.padOf('guoco'); return [p.x, p.y, p.z]"); await place(pd[0], pd[1] + 4, pd[2]); await p.keyboard.down('c'); await until("return g.hero.state === 'stand' && g.hero.pad === 'guoco'", 'C lands on the Guoco Tower roof'); await p.keyboard.up('c');
  await until(`return d.free.roofs.length === ${r0} + 1 && d.free.roofs.includes('guoco')`, 'a first landing there counts'); await until(`return document.querySelector('.sg-tally')?.textContent.includes('${r0 + 1}/57')`, 'and the HUD shows it'); await shot('23-roof'); await hold('Space', 400); }
// the log: L opens it, every section filled in; pick a jet colour; Show me a course; L closes it
await p.keyboard.press('l'); await until('return d.logOpen && d.paused', 'L opens the Free Flight log and pauses'); await readable('Free Flight log'); await shot('24-log');
{ const lt = await text('.sg-log'), tk = await G('return d.free.tokens.length'); for (const s of ['Satay snatchers', 'Runaway drone', 'Stuck cat', 'Stuck kite', 'Falling tourist', 'CBD tower slalom', 'best', '✓ Guoco Tower roof', `${tk}/120`, 'Sky', 'Golden hour']) ok(lt.includes(s), `the log lists ${s}`); }
if ((await G('return d.free.stars')) >= 15) { await p.click('.sg-jets button:has-text("Gold jets")'); await until("return d.free.jet === 'gold' && g.jetColor === 0xffd45a", 'an unlocked jet colour can be picked'); }
ok(await p.locator('.sg-jets button:has-text("Violet jets")').isDisabled(), 'a locked one cannot');
await p.click('.sg-jets button:has-text("Golden hour")'); await until("return d.free.sky === 'golden' && d.skyNow === 'golden'", 'the log picks a golden hour sky'); await readable('Free Flight log, golden hour'); await shot('24-log-golden');
let ft = await G('return g.t'); await wait(250); ok((await G('return g.t')) === ft, 'nothing moves while the log is open'); await p.keyboard.press('l'); await until('return !d.logOpen && !d.paused', 'L closes it and flying carries on');
await p.keyboard.press('l'); await p.click('.sg-loglist li:has-text("Helix") >> text=Show me'); await until("return !d.paused && g.guide === 'helix'", 'Show me on a course closes the log and picks it'); await line('Helix Bridge zig-zag', 'the line points at its start hoop');
await G('g.guide = null');
// ---- the districts: a banner on the way in, each district's calls (their own sites), a call played through in each, the
// satay drones at Maxwell and Clarke Quay, each district's course, a token and a rooftop ----
await G('g.cancelEvent(); g.gap = 1e9; g.quitCourse()'); await place(-66, 22, -50, Math.PI / 2); await wait(300);
await p.keyboard.down('w'); await until("return d.banner === 'Singapore River' && document.querySelector('.sg-banner')?.textContent.includes('Singapore River')", 'flying west off the bay shows a Singapore River banner'); await p.keyboard.up('w');
await readable('district banner'); await shot('25-banner'); await until('return !document.querySelector(".sg-banner")', 'and the banner goes after a moment', 6000);
await place(-200, 30, -75, Math.PI); await p.keyboard.down('w'); await until("return d.banner === 'Chinatown'", 'flying south into Chinatown names it', 15000); await p.keyboard.up('w');
const DIST = {
  river: { at: [-250, 25, -110], name: 'Singapore River', sites: ['Cavenagh Bridge', 'Fullerton Hotel', 'Clarke Quay', 'Anderson Bridge', 'Boat Quay'] },
  chinatown: { at: [-240, 25, 60], name: 'Chinatown', sites: ['Sri Mariamman', 'Buddha Tooth', "People's Park", 'Pagoda Street', 'Temple Street', 'Pinnacle', 'Chinatown HDB'] },
  kallang: { at: [100, 30, -210], name: 'Kallang', sites: ['Singapore Flyer', 'Kallang HDB', 'National Stadium', 'Indoor Stadium'] },
  gardens: { at: [200, 30, 50], name: 'Gardens by the Bay', sites: ['Supertree', 'Flower Dome', 'Cloud Forest', 'OCBC Skyway'] },
};
for (const [id, D] of Object.entries(DIST)) for (const kind of ['cat', 'kite', 'fall']) {
  await call(kind, ...D.at); const w = await G('const e = g.event; return [e.kind, e.where, Math.hypot(e.x - g.hero.x, e.z - g.hero.z)]');
  ok(w[0] === kind && D.sites.some((q) => w[1].includes(q)) && w[2] < 90, `a ${kind} call in ${D.name} uses one of its own sites, close by (${w[1]}, ${w[2].toFixed(0)} m)`);
  await line(w[1], `and the line names ${w[1]}`);
}
const blastPack = async (where) => {
  for (let k = 0; k < 60 && (await G('return !!g.event')); k++) { const q = await G('const q = g.nearestDrone(); return q && [q.x, q.y, q.z]'); if (q) { await face(q[0], q[2]); await G(`g.hero.y = ${q[1]} - 1.2; if (Math.hypot(${q[0]} - g.hero.x, ${q[2]} - g.hero.z) > 22) { g.hero.x += (${q[0]} - g.hero.x) * 0.5; g.hero.z += (${q[2]} - g.hero.z) * 0.5; }`); } await p.keyboard.press('j'); await wait(220); }
  await until('return !g.event', `blasting the satay snatchers at ${where} clears the call`);
};
for (const [where, at, f] of [['Maxwell Food Centre', [-206, 16, 70], '26-maxwell'], ['Clarke Quay', [-264, 20, -100], '27-clarke-quay']]) {
  const p0 = await G('return g.save.events.pack'); await call('pack', ...at); await line(`satay snatchers at ${where}`, `satay snatchers at ${where}: the line names it`);
  await until('return d.counts.drones >= 3', `and the drones are drawn at ${where}`); await shot(f); await blastPack(where); await until(`return g.save.events.pack === ${p0 + 1}`, `the ${where} call counts`);
}
// a stuck kite back to a Boat Quay kid, a tourist off the Pinnacle@Duxton, the cat riding a Flyer capsule, a cat up a Supertree
await call('kite', -186, 18, -40); ok((await G('return g.event.where')).includes('Boat Quay'), 'a Boat Quay kite'); await grabAndLand('kite', 'kite'); await until('return g.save.events.kite === 2', 'goes back to its kid');
await call('fall', -215, 50, 150); { const e = await G('const e = g.event; return [e.x, e.y, e.z, e.where]'); ok(e[3].includes('Pinnacle'), 'a tourist slipping off the Pinnacle@Duxton');
  await place(e[0] + 8, e[1] - 6, e[2]); await face(e[0], e[2]); await until("return g.event.item === 'fall'", 'coming close makes them slip');
  const f = await G('const e = g.event; return [e.x, e.y, e.z]'); await place(f[0] + 2, f[1] - 10, f[2]); await face(f[0], f[2]); await until('return g.carrying', 'hovering under them catches them'); await shot('28-pinnacle-caught');
  const pad = await G('const p = g.nearestPad(); return [p.x, p.y, p.z]'); await place(pad[0], pad[1] + 4, pad[2]); await p.keyboard.down('c'); await until("return !g.carrying && !g.event && g.hero.state === 'stand'", 'and a Chinatown pad takes them', 12000); await p.keyboard.up('c'); await until('return g.save.events.fall === 2', 'the tourist is safe'); }
await call('cat', 120, 30, -180); ok((await G('return g.event.where')) === 'a Singapore Flyer capsule', 'the Kallang cat is on a Singapore Flyer capsule');
{ const a = await G('return [g.event.x, g.event.y]'); await wait(1500); const b = await G('return [g.event.x, g.event.y]'); ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.5, 'and rides the wheel round'); }
await shot('29-flyer-cat'); await grabAndLand('cat', 'cat'); await until('return g.save.events.cat === 2', 'the Flyer cat is safe');
await call('cat', 205, 30, 40); ok(/Supertree|Flower Dome/.test(await G('return g.event.where')), 'a Gardens cat'); await grabAndLand('cat', 'cat'); await until('return g.save.events.cat === 3', 'the Gardens cat is safe');
await G('g.cancelEvent(); g.gap = 1e9');
// each district's course, start to finish
for (const [cid, name, f] of [['river', 'Singapore River run', '30-river-course'], ['chinatown', 'Chinatown rooftops', '31-chinatown-course'], ['kallang', 'Kallang Flyer loop', '32-kallang-course'], ['gardens', 'Gardens glide', '33-gardens-course']]) await runCourse(cid, name, f);
// a golden token in each district: come down onto it with C (or fly into it from the side)
for (let k = 0; k < 4; k++) { const i = 30 + k * 10, t = await G(`return d.tokens[${i}]`);
  await place(t[0], t[1] + 4, t[2]); await p.keyboard.down('c'); const got = await p.waitForFunction(`window.__skyline().free.tokens.includes(${i})`, null, { timeout: 3000, polling: 30 }).then(() => true, () => false); await p.keyboard.up('c');
  if (!got) { await place(t[0] + 8, t[1] - 1, t[2]); await face(t[0], t[2]); await p.keyboard.down('w'); await until(`return d.free.tokens.includes(${i})`, `token ${i}`); await p.keyboard.up('w'); } else ok(true, `token ${i}`);
}
await until("return document.querySelector('.sg-tally')?.textContent.includes(`${d.free.tokens.length}/120`) && d.free.tokens.length >= 5", 'the district tokens count on the HUD');
// a rooftop in each district: C lands on it
for (const rid of ['clarke-quay', 'pinnacle', 'flyer', 'tree-east']) { const pd = await G(`const p = g.padOf('${rid}'); return [p.x, p.y, p.z, p.name]`); await place(pd[0], pd[1] + 4, pd[2]); await p.keyboard.down('c'); await until(`return g.hero.state === 'stand' && g.hero.pad === '${rid}'`, `C lands on ${pd[3]}`); await p.keyboard.up('c');
  await until(`return d.free.roofs.includes('${rid}')`, `and ${pd[3]} counts as a rooftop`); await hold('Space', 400); }
await shot('34-roof-tree');
// the chase camera never ends up inside a landmark: back the hero up against each big shape and look
for (const [x, y, z, yaw, what] of [[-2, 6, -66, Math.PI, 'an Esplanade dome'], [24, 6, -72, Math.PI, 'the other Esplanade dome'], [106, 20, 10, Math.PI / 2, 'Marina Bay Sands'], [238, 12, 46, Math.PI, 'the Flower Dome'], [-250, 30, 140, Math.PI, 'the Pinnacle@Duxton'], [265, 20, -185, Math.PI, 'the National Stadium']]) {
  await place(x, y, z, yaw); await wait(700); ok(await G('return d.camera.clear'), `the camera stays in open air beside ${what}`);
}
// and against the drawn models, not only the game's rough shapes: the camera sat inside the ArtScience lotus's petals on its kite
// call and inside the Fullerton Hotel's wall on its ledge call (camProbe casts from the hero's head to the camera through every mesh)
for (const [x, y, z, yaw, what] of [[45, 20, 60, Math.PI / 2, 'the ArtScience lotus kite call'], [48, 20, 60, Math.PI / 2, 'just short of it'], [-111.5, 12, -37, Math.PI / 2, 'the Fullerton Hotel ledge call'], [-18.6, 9.1, -87.1, Math.PI * 1.25, 'the Esplanade terrace call']]) {
  await place(x, y, z, yaw); await wait(700); const r = await G('return d.camProbe()');
  ok(!(r.blocked && r.at < r.pull - 0.3), `the camera is not behind a wall at ${what} (${r.blocked ? `${r.what} at ${r.at} m, pulled to ${r.pull.toFixed(1)} m` : 'clear'})`);
}
// nothing draws as a solid black area under the Supertrees: the camera came to 6 cm from a crown, inside the near plane, and the
// outline pass's dark shell filled the top of the view as a black wedge. The frame (the HUD hidden) is cut into 64 px cells;
// no cell may be almost all near-black
for (const [x, y, z, yaw, what] of [[135, 22, 30, Math.PI / 2, 'under a Supertree by the Bay (the black wedge)'], [158.5, 21, 100, Math.PI / 2, 'by a Supertree near the Cloud Forest'], [158, 33, 84.5, Math.PI, 'at the tallest Supertree'], [140, 25, 26, 0, 'right under a crown']]) {
  await G('g.cancelEvent(); g.drones = []'); await place(x, y, z, yaw); await wait(900);
  await p.addStyleTag({ content: '.sg-shell *:not(.sg-canvas){visibility:hidden !important}.sg-canvas{visibility:visible !important}' }).then((h) => h.evaluate((el) => el.setAttribute('id', 'sg-nohud')));
  const png = (await p.screenshot()).toString('base64'); await p.evaluate(() => document.getElementById('sg-nohud')?.remove());
  const worst = await p.evaluate(async (b64) => {
    const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = new OffscreenCanvas(im.width, im.height), cx = c.getContext('2d'); cx.drawImage(im, 0, 0);
    const d = cx.getImageData(0, 0, im.width, im.height).data, S = 64; let worst = 0;
    for (let y0 = 0; y0 + S <= im.height; y0 += S) for (let x0 = 0; x0 + S <= im.width; x0 += S) { let n = 0; for (let y = y0; y < y0 + S; y++) for (let x = x0; x < x0 + S; x++) { const i = (y * im.width + x) * 4; if (Math.max(d[i], d[i + 1], d[i + 2]) < 56) n++; } worst = Math.max(worst, n / (S * S)); }
    return worst;
  }, png);
  ok(worst < 0.85, `no solid black area ${what} (darkest 64 px cell ${(worst * 100).toFixed(0)}% near-black)`);
}
// hero swap, pause and its log button, no fail on a knock-out, then back to the menu
await p.keyboard.press('Tab'); await until("return g.who === 'enzo' && document.querySelector('.sg-who')?.textContent.includes('Enzo')", 'Tab swaps hero in Free Flight'); await wait(600);
await p.keyboard.press('p'); await until('return d.paused && !d.logOpen', 'P pauses'); await readable('Free Flight pause'); ok(!(await p.locator('text=Restart stage').count()), 'with no Restart stage in Free Flight');
await p.click('text=Free Flight log'); await until('return d.logOpen', 'the pause card opens the log'); await p.keyboard.press('Escape'); await until('return !d.logOpen && d.paused', 'Esc closes the log back to the pause card');
await p.click('text=Carry on'); await until('return !d.paused', 'Carry on resumes'); ft = await G('return g.t'); await wait(200); ok((await G('return g.t')) > ft, 'and the game runs');
await G('g.drones = []; g.hp = 1; g.invuln = 0; g.hero.state = "fly"; g.hurtHero([])'); await until("return d.log.includes('respawn')", 'a knock-out in Free Flight respawns the hero', 10000);
ok(!(await G('return d.fail')) && !(await p.locator('.sg-fail').count()), 'with no fail card'); await until('return g.hp === g.maxHp && g.hero.state === "stand"', 'on a pad, full energy');
const before = await G('return JSON.stringify(d.free)'); await p.keyboard.press('Escape'); await until('return d.paused', 'Esc pauses'); await p.click('.sg-pause >> text=Menu'); await until("return d.screen === 'start'", 'Menu goes back to the start card');
ok((await text('.sg-panel-start')).includes('★'), 'the start card shows the Free Flight tally'); ok((await G(`return JSON.stringify({ ...d.save, who: ${JSON.stringify(JSON.parse(story).who)} })`)) === story, 'and Free Flight left the story save alone (bar the hero last swapped to, which is meant to carry over)');
// reload: the Free Flight progress is still there, and Free Flight picks it up
await harvest(); await p.reload(); await p.waitForSelector('main[data-ready="true"]', { timeout: 90000 }); await record();
const after = await G('return d.free'); ok(JSON.stringify({ ...after, at: null }) === JSON.stringify({ ...JSON.parse(before), at: null }) && after.at && after.stars > 0 && after.tokens.includes(0) && after.roofs.includes('guoco') && after.bests.cbd > 0, `after a reload the Free Flight log is all still there (${after.stars} stars)`);
ok((await G("return JSON.parse(localStorage.getItem('skyline-run-v1')).clears")) === 2, 'and the story save is untouched');
ok((await G("return JSON.parse(localStorage.getItem('skyline-free-v3')).v")) === 3 && (await G("return localStorage.getItem('skyline-free-v1') === null && localStorage.getItem('skyline-free-v2') === null")), 'Free Flight saves under skyline-free-v3 only');
ok((await text('button:has-text("Continue Free Flight") .sg-saved')).includes(`${after.stars} ★`) && / from /.test(await text('button:has-text("Continue Free Flight") .sg-saved')) && (await text('.sg-panel-start')).includes('Continue Free Flight'), 'the start card shows the saved Free Flight progress and where it carries on'); await readable('start card with a Free Flight save');
await p.click('text=Free Flight (F)'); await until("return d.mode === 'free' && g.save.stars === " + after.stars + ' && g.save.tokens.includes(0)', 'the Free Flight button carries on with it');
await until(`return document.querySelector('.sg-tally')?.textContent.includes('${after.stars}')`, 'and the HUD shows the stars'); await until("return d.skyNow === 'golden'", 'under the golden hour sky it was left in');
await p.keyboard.press('Escape'); await p.click('.sg-pause >> text=Menu'); await until("return d.screen === 'start' && d.skyNow === 'day'", 'and back to the menu, where the sky is day again');
// an old v1 save carries over; a broken v3 save starts afresh, without a crash
await G(`localStorage.removeItem('skyline-free-v3'); localStorage.removeItem('skyline-free-v2'); localStorage.setItem('skyline-free-v1', JSON.stringify({ v: 1, stars: 7, events: { pack: 1, cat: 1, kite: 0, fall: 0, runaway: 0 }, bests: { cbd: 300 }, finished: ['cbd'], par: [], tokens: [0, 3], roofs: ['guoco'], jet: 'teal' }))`);
await harvest(); await p.reload(); await p.waitForSelector('main[data-ready="true"]', { timeout: 90000 }); await record();
{ const f = await G('return d.free'); ok(f.v === 3 && f.stars === 7 && f.tokens.join() === '0,3' && f.roofs.includes('guoco') && f.sky === 'day' && f.at === null, 'a v1 save carries over into v3'); }
await p.keyboard.press('f'); await until("return d.mode === 'free' && g.save.stars === 7", 'and Free Flight plays on from it'); await p.keyboard.press('Escape'); await p.click('.sg-pause >> text=Menu'); await until("return d.screen === 'start'", 'back to the menu');
await G(`localStorage.setItem('skyline-free-v3', '{not json')`); await harvest(); await p.reload(); await p.waitForSelector('main[data-ready="true"]', { timeout: 90000 }); await record();
ok((await G('return d.free.stars')) === 0 && (await G('return d.free.v')) === 3, 'a broken v3 save starts a fresh log');
// reloading or closing mid-flight loses nothing: earn a token, fly on a little and reload at once (no event in between to save on)
{ await p.keyboard.press('f'); await until("return d.mode === 'free'", 'Free Flight again'); await G('d.manual(true)');
  const pad = await G("return g.pads.find((q) => q.id === 'fullerton-hotel')");
  await G(`const T = d.tokens; Object.assign(g.hero, { x: T[1][0], y: T[1][1] - 1, z: T[1][2], state: 'fly', t: 0, pad: null, left: null }); d.step({}, 3)`);
  await G(`Object.assign(g.hero, { x: ${pad.x + 7}, y: ${pad.y + 9}, z: ${pad.z + 3}, yaw: 0.7, state: 'fly', t: 0, pad: null, left: null }); d.step({}, 2)`);
  const had = await G('return g.save.tokens.length'); ok(had === 1, 'a token earned mid-flight'); await G('d.manual(false)');
  await harvest(); await p.reload(); await p.waitForSelector('main[data-ready="true"]', { timeout: 90000 }); await record();
  const f = await G('return d.free'); ok(f.tokens.length === 1 && f.at && Math.hypot(f.at.x - (pad.x + 7), f.at.z - (pad.z + 3)) < 3, `a reload mid-flight keeps the token and where the hero was (${JSON.stringify(f.at)})`);
  ok(/Fullerton Hotel/.test(await text('button:has-text("Continue Free Flight") .sg-saved')), 'the start card says Free Flight carries on from the Fullerton Hotel roof'); await shot('39-free-saved');
  await p.keyboard.press('f'); await until(`return d.mode === 'free' && g.hero.pad === 'fullerton-hotel' && g.hero.state === 'stand'`, 'Free Flight carries on standing on the pad nearest where it was left');
  await p.keyboard.press('Escape'); await p.click('.sg-pause >> text=Menu'); await until("return d.screen === 'start'", 'back to the menu'); }

// reopened in a second tab while the first keeps flying (a first-timer did this): the old tab goes quiet once the new one
// starts, so its save every 5 s can't put the hero back where the old tab is
{ await p.keyboard.press('f'); await until("return d.mode === 'free'", 'Free Flight in the first tab');
  const q = await p.context().newPage(); await q.goto(`${base}/skyline`); await q.waitForSelector('main[data-ready="true"]', { timeout: 90000 });
  await q.keyboard.press('f'); await q.waitForFunction("window.__skyline().mode === 'free'");
  await G("Object.assign(g.hero, { x: 150, y: 40, z: 150, state: 'fly', t: 0, pad: null, left: null })"); await wait(6500);
  const at = await p.evaluate(() => JSON.parse(localStorage.getItem('skyline-free-v3')).at);
  ok(!at || Math.hypot(at.x - 150, at.z - 150) > 20, `the first tab left open behind a second does not overwrite where the second tab is (${JSON.stringify(at)})`);
  await q.close(); await p.bringToFront(); await p.keyboard.press('Escape'); await p.click('.sg-pause >> text=Menu'); await until("return d.screen === 'start'", 'back to the menu'); }

// each visit flies its own seed (no ?seed=): two fresh loads start Free Flight on different seeds, so the first call varies
{ const seeds = []; for (let k = 0; k < 2; k++) { await p.goto(`${base}/skyline`); await p.waitForSelector('main[data-ready="true"]', { timeout: 90000 }); await p.keyboard.press('f'); await until("return d.mode === 'free'", `fresh visit ${k + 1}: F starts Free Flight`); seeds.push(await G('return g.seed')); }
  ok(seeds[0] !== seeds[1], `two visits fly different seeds (${seeds.join(', ')})`); }
ok(!errors.length, errors.join('\n')); console.log(`skyline e2e: ${n} checks passed`); await b.close();
