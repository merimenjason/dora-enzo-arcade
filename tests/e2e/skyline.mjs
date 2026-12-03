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
const b = await chromium.launch({ args: ['--mute-audio', ...gpu] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }), errors = []; let n = 0;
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

await p.goto(`${base}/skyline`); await p.waitForSelector('main[data-ready="true"]', { timeout: 90000 }); await p.evaluate(() => localStorage.removeItem('skyline-run-v1')); await p.reload(); await p.waitForSelector('main[data-ready="true"]', { timeout: 90000 });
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
await p.click('text=Play from Stage 1'); await until("return d.screen === 'play' && d.intro === 0", 'Play opens stage 1 with its card'); await readable('stage card'); await shot('2-intro');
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
ok((await text('.sg-panel-start')).includes('Continue: Stage 5'), 'after a reload the start card offers Continue'); await p.click('text=Continue: Stage 5'); await until("return d.screen === 'play' && g.stage === 4 && !g.active", 'Continue starts by the stage 5 beacon');
await line('beacon', 'and the line says to fly into it'); await p.keyboard.press('Escape'); await p.click('.sg-pause >> text=Menu'); await until("return d.screen === 'start'", 'the pause Menu button goes back');
await p.keyboard.press('n'); await until("return d.screen === 'play' && g.stage === 0 && d.intro === 0", 'N on the start card starts a new run from stage 1'); await p.keyboard.press('Escape'); await until("return d.screen === 'start'", 'Esc on the stage card goes back');
await p.click('text=New run from Stage 1'); await until("return d.screen === 'play' && g.stage === 0 && d.intro === 0", 'so does the New run button'); await p.click('.sg-intro >> text=Menu'); await until("return d.screen === 'start'", 'and Menu goes back');
await G('localStorage.setItem("skyline-run-v1", JSON.stringify(d.save))'); ok((await G('return d.save.stage')) === 4, 'starting over does not throw the saved stage away until a stage is cleared');
await p.keyboard.press('Space'); await until("return d.screen === 'play' && g.stage === 4", 'with a save, Space on the start card continues');

// ---- the win and the results card ----
await G('g.begin(4, true); g.boss.state = "attack"; g.boss.hp = 1; g.drones = []'); await place(0, 26, 45, 0); await p.keyboard.press('j'); await until("return d.log.includes('win')", 'the last hit beats the crane-mech'); await until("return d.playing.mech === 'defeat'", 'which falls with its defeat clip');
await until("return d.playing.hero === 'sk-cheer'", 'and she cheers'); await until("return d.screen === 'results'", 'then the results come', 12000); await readable('results'); await shot('15-results'); ok((await text('.sg-panel-results')).includes('Best time!'), 'a run begun at stage 1 and continued after a reload still sets a best time'); ok(Number(await text('.sg-stats li:first-child b')) >= 1, 'and its totals carried over the reload (the ring from stage 1)'); ok((await text('.sg-stats')).includes('rings'), 'the totals are listed');
ok((await G('return d.save.clears')) === 1 && (await G('return d.save.stage')) === 0, 'the clear is saved and the next run starts at stage 1');
await p.click('text=Fly again'); await until("return d.screen === 'play' && g.stage === 0 && d.intro === 0", 'Fly again starts over'); await p.click('.sg-intro >> text=Menu'); await until("return d.screen === 'start'", 'the card\'s Menu button goes back');
ok((await text('.sg-panel-start')).includes('Cleared 1 time'), 'the start card shows the clear');
await p.keyboard.press('Space'); await until('return d.intro === 0', 'Space starts a fresh run'); await p.keyboard.press('Space'); await until('return d.intro === -1', '');
await G('g.begin(4, true); g.boss.state = "attack"; g.boss.hp = 1; g.drones = []'); await place(0, 26, 45, 0); await p.keyboard.press('j'); await until("return d.screen === 'results'", 'a second win', 15000);
await p.click('.sg-panel-results >> text=Menu'); await until("return d.screen === 'start'", 'the results Menu button goes back'); ok((await text('.sg-panel-start')).includes('Cleared 2 times'), 'and counts both clears');

for (const c of ['sk-fly', 'sk-back', 'sk-strafe-l', 'sk-strafe-r', 'sk-up', 'sk-down', 'sk-boost', 'sk-blast', 'sk-charge', 'sk-beam', 'sk-carry', 'sk-land', 'sk-takeoff', 'sk-ko', 'sk-cheer']) ok(await seen('hero', 'dora:' + c), `Dora played ${c}`);
ok(await seen('hero', 'enzo:sk-switch'), 'Enzo played his swap clip');
const fps = await G('return { fps: d.fps, backend: d.backend, samples: d.fpsSamples.length }'); console.log(`skyline: ${fps.backend}, ${fps.fps.toFixed(1)} fps average over ${fps.samples} s`); ok(fps.fps > 20, 'it runs at a playable frame rate');
ok(!errors.length, errors.join('\n')); console.log(`skyline e2e: ${n} checks passed`); await b.close();
