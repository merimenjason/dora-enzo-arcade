// Skyline Guardians' suit upgrades in the browser, muted, with real keys and clicks: the Workshop from the start card (G),
// the no-stars note, buying each upgrade and tier by click, taking one off and on again, every paint job, both heroes on
// the mat; then in Free Flight a training beacon and its drill, and each power by its key (K shield, I tractor, U rockets,
// X dash) with its clip and effect; the Workshop from the pause card; parts on the right bones; the frame rate with the
// whole suit on in all five districts. Fails on any page error or hard-to-read text. Needs `npm run dev` (or BASE_URL)
// and Playwright.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? process.cwd() + '/')('playwright')); }
const base = process.env.BASE_URL ?? 'http://localhost:3000', SHOTS = process.env.SHOTS, gpu = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : [];
const b = await chromium.launch({ args: ['--mute-audio', ...gpu] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }), errors = []; let n = 0;
const ok = (v, m) => { assert.ok(v, m); n++; }, wait = (ms) => p.waitForTimeout(ms), shot = (f) => (SHOTS ? p.screenshot({ path: `${SHOTS}/suit-${f}.png` }) : null);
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
const SLOT = (id) => `.sg-slot[data-slot="${id}"]`;
const buyClick = async (id) => { const t0 = await G(`return d.suit.owned['${id}'] ?? 0`); await p.click(`${SLOT(id)} .sg-slotrow button.sg-go`); await until(`return (d.suit.owned['${id}'] ?? 0) === ${t0 + 1}`, `clicking Buy on ${id} buys tier ${t0 + 1}`); };
const train = (v) => G(`d.setSuit({ ...d.suit, trained: [...d.suit.trained, '${v}'] })`);

// ---- a fresh save: the Workshop from the start card with no stars ----
await p.goto(`${base}/skyline?seed=7`); await ready(); await p.evaluate(() => { for (const k of ['skyline-run-v1', 'skyline-free-v1', 'skyline-free-v2', 'skyline-free-v3', 'skyline-suit-v1']) localStorage.removeItem(k); }); await p.reload(); await ready();
await p.keyboard.press('g'); await until("return d.shop === 'dora' && !!document.querySelector('.sg-shop') && d.suitInfo.shop", 'G on the start card opens the Workshop with Dora on the mat');
ok((await p.textContent('.sg-earn')).includes('Free Flight'), 'with no stars it says where to earn them'); ok(await p.isDisabled(`${SLOT('thrusters')} .sg-slotrow button`), 'and Buy is greyed out');
ok((await p.textContent(`${SLOT('thrusters')} .sg-slotrow button`)).includes('Needs 15'), 'saying how many stars it needs'); ok(!(await p.textContent('.sg-shop')).includes('Next up'), 'nothing is tagged Next up while nothing can be bought');
await wait(600); await readable('empty Workshop'); await shot('01-workshop-empty');
await p.keyboard.press('g'); await until("return !d.shop && !!document.querySelector('.sg-panel-start')", 'G again closes it, back to the start card');
await p.click('.sg-shopbtn'); await until("return d.shop === 'dora'", 'the Workshop button opens it too'); await p.keyboard.press('Escape'); await until('return !d.shop', 'and Esc closes it');

// ---- stars: 700 from Free Flight (a save), then buy by click along the Next up path; a power is trained before the next is sold ----
await p.evaluate(() => localStorage.setItem('skyline-free-v3', JSON.stringify({ v: 3, stars: 700, events: {}, bests: {}, finished: [], par: [], tokens: [], roofs: [], jet: 'teal', sky: 'day' }))); await p.reload(); await ready();
ok((await p.textContent('.sg-shopbtn')).includes('700'), 'the start card shows the stars to spend');
await p.keyboard.press('g'); await until("return d.shop === 'dora'", 'Workshop open'); ok((await p.textContent('.sg-wallet')).includes('700'), 'the wallet shows 700'); ok((await p.textContent(`${SLOT('thrusters')}`)).includes('Next up'), 'with stars, Thrusters is marked Next up');
await buyClick('thrusters'); await until("return d.suitInfo.dora.parts.some(([n, b]) => n === 'thruster-1' && b === 'body') && !d.suitInfo.dora.rings", 'Thruster I shows its ducts on the body bone, the old rings gone');
await buyClick('shield'); await until("return d.suitInfo.dora.parts.filter(([n]) => n.startsWith('emitter')).map(([, b]) => b).sort().join() === 'armL,armR'", 'the shield emitters ride the forearms');
ok((await p.textContent(`${SLOT('shield')}`)).includes('gold beacon in Free Flight'), 'a new power says where to learn it');
ok((await p.textContent(`${SLOT('tractor')} .sg-slotrow button`)).includes('training'), 'and the next power waits for the training');
await buyClick('armour'); await train('shield'); await buyClick('tractor'); await buyClick('cells'); await buyClick('thrusters'); await train('tractor'); await buyClick('pods'); await buyClick('armour'); await buyClick('cells'); await train('pods'); await buyClick('dash'); await buyClick('thrusters'); await train('dash');
ok((await G('return d.wallet')) === 70, 'all 630 stars of upgrades bought from 700 leaves 70');
const all = await G('return d.suitInfo.dora.parts.map(([n]) => n).sort().join()'); ok(all.split(',').length === 18, `all 18 parts on Dora (${all})`);
ok((await G("return d.suitInfo.dora.parts.find(([n]) => n === 'winch-dish')[1]")) === 'body', 'the winch dish on the body, not the head');
ok((await G("return d.suitInfo.dora.parts.filter(([n]) => n.includes('shin') || n.includes('calf')).every(([n, b]) => b === (n.endsWith('L') ? 'legL' : 'legR'))")), 'shin guards and calf fins on the legs');
await wait(900); await readable('full Workshop'); await shot('02-workshop-dora-full');
// take the rockets off and put them back on
await p.click(`${SLOT('pods')} .sg-wear`); await until("return d.suit.off.includes('pods') && !d.suitInfo.dora.parts.some(([n]) => n.startsWith('pod-'))", 'Worn ✓ on the rockets takes them off (and hides the pods)');
await p.click(`${SLOT('pods')} .sg-wear`); await until("return !d.suit.off.includes('pods') && d.suitInfo.dora.parts.some(([n]) => n.startsWith('pod-'))", 'and again puts them back');
// both heroes
await p.keyboard.press('Tab'); await until("return d.shop === 'enzo'", 'Tab shows Enzo on the mat'); await wait(900); await shot('03-workshop-enzo-full');
// the paint jobs (700 stars earned opens all of them)
for (const [i, id] of ['chilli', 'peranakan', 'safari', 'stock'].entries()) {
  await p.click(`.sg-paints button:nth-child(${[1, 2, 3, 0][i] + 1})`); await until(`return d.suit.paint === '${id}' && d.suitInfo.enzo.paint === '${id}' && d.suitInfo.dora.paint === '${id}'`, `the ${id} paint job is picked for both heroes`);
  if (id !== 'stock') { await until(`return d.suitInfo.enzo.map.includes('paint-${id}-enzo')`, `and Enzo's suit wears the ${id} texture`); await wait(500); await shot(`04-paint-${id}-enzo`); await p.keyboard.press('Tab'); await until(`return d.suitInfo.dora.map.includes('paint-${id}-dora')`, `Dora wears it too`); await wait(500); await shot(`04-paint-${id}-dora`); await p.keyboard.press('Tab'); }
}
await p.click('.sg-shop .sg-go'); await until("return !d.shop", 'Done closes the Workshop');
ok((await p.evaluate(() => JSON.parse(localStorage.getItem('skyline-suit-v1')).spent)) === 630, 'the suit is saved under skyline-suit-v1');

// ---- Free Flight with the whole suit: each power by its key ----
await p.keyboard.press('f'); await until("return d.mode === 'free' && g.verbs.length === 4", 'Free Flight starts with all four powers');
// the start view: the Merlion stands clear of the power panel (projected statue box against the panel's box)
await wait(900);
ok(await p.evaluate(() => { const d = window.__skyline(), q = document.querySelector('.sg-power').getBoundingClientRect(), pts = []; for (let y = 0; y <= 11; y++) for (let a = 0; a < 8; a++) { const m = d.project(-80 + Math.cos(a) * 3, y, 12 + Math.sin(a) * 3); if (m && !m.behind) pts.push([m.x * innerWidth, m.y * innerHeight]); }
  const x0 = Math.min(...pts.map((v) => v[0])), x1 = Math.max(...pts.map((v) => v[0])), y0 = Math.min(...pts.map((v) => v[1])), y1 = Math.max(...pts.map((v) => v[1])); return x1 <= q.left || x0 >= q.right || y1 <= q.top || y0 >= q.bottom; }), 'at the start the Merlion stands clear of the power panel');
await G('g.cancelEvent(); g.gap = 1e9; g.quitCourse(); g.drones = []'); await place(40, 30, 40, 0); await wait(400);
ok(await p.isVisible('.sg-power'), 'the HUD shows the power bar and the power tiles'); await readable('power HUD');
// K: the shield
await p.keyboard.down('k'); await until("return g.shieldOn && d.suitInfo.bubble && d.playing.hero === 'sk-shield'", 'holding K raises the bubble and plays the shield clip'); await wait(400); await shot('05-shield'); await p.keyboard.up('k');
await until('return !g.shieldOn && !d.suitInfo.bubble', 'letting go drops it');
// I: the tractor on a drone ahead
await G("g.power = g.powerMax; const h = g.hero; g.drones.push({ id: 900, x: h.x, y: h.y + 1.2, z: h.z - 22, hp: 1, state: 'idle', t: 0, satay: false, ex: 0, ey: h.y + 1.2, ez: 0, boss: false, face: 0, prev: 'idle' })"); await wait(200);
await p.keyboard.down('i'); await until("return g.tow?.k === 'drone' && d.suitInfo.tractor && d.playing.hero === 'sk-tractor'", 'holding I locks the beam on the drone, with its clip'); await wait(250); await shot('06-tractor');
await until("return !g.drones.some((q) => q.id === 900 && q.state !== 'defeat')", 'and reels it in'); await p.keyboard.up('i');
// U: rockets at four drones ahead
await G("g.power = g.powerMax; const h = g.hero; for (let i = 0; i < 4; i++) g.drones.push({ id: 910 + i, x: h.x - 12 + i * 8, y: h.y + 3, z: h.z - 30, hp: 2, state: 'idle', t: 0, satay: false, ex: 0, ey: h.y + 3, ez: 0, boss: false, face: 0, prev: 'idle' })"); await wait(200);
await p.keyboard.press('u'); await until("return d.suitInfo.rockets >= 2 && d.playing.hero === 'sk-rockets'", 'tapping U fires the rockets, with their clip'); await wait(200); await shot('07-rockets');
await until("return [910, 911, 912, 913].every((id) => !g.drones.some((q) => q.id === id && q.state !== 'defeat'))", 'and they bring all four down', 6000);
// X: the dash through two drones
await G("g.power = g.powerMax; const h = g.hero; for (let i = 0; i < 2; i++) g.drones.push({ id: 920 + i, x: h.x, y: h.y + 1.2, z: h.z - 6 - i * 4, hp: 3, state: 'idle', t: 0, satay: false, ex: 0, ey: h.y + 1.2, ez: 0, boss: false, face: 0, prev: 'idle' })"); await wait(150);
const z0 = await G('return g.hero.z'); await p.keyboard.press('x'); await until("return d.suitInfo.dash && d.playing.hero === 'sk-dash'", 'tapping X dashes, with its clip and streak'); await shot('08-dash');
await until(`return g.hero.z < ${z0} - 9 && g.drones.filter((q) => q.id >= 920 && q.stun > 0).length === 2`, 'the dash goes about 12 m and stuns both drones');
ok(await p.locator('.sg-speed').count() === 1, 'the dash throws speed lines over the screen');
// the drone storm: blasts glance off the charged shells; K held as a bolt comes bounces it back and breaks a shell
await G("g.drones = []; g.cancelEvent(); g.power = g.powerMax; g.hp = g.maxHp"); await place(-40, 30, -20, 0); await G("g.spawn('storm')"); await wait(300);
await until("return g.drones.some((q) => q.kind === 'storm' && q.shell)", 'a drone storm: its drones wear charged shells');
for (let k = 0; k < 40 && !(await G("return d.log.includes('deflect')")); k++) { await G("const q = g.drones.find((x) => x.kind === 'storm' && x.state !== 'defeat'); if (q) g.hero.yaw = Math.atan2(-(q.x - g.hero.x), -(q.z - g.hero.z))"); await p.keyboard.press('j'); await wait(120); }
await until("return d.log.includes('deflect') && [...document.querySelectorAll('.sg-pop')].some((e) => e.textContent.includes('charged shell'))", 'a blast glances off a shell, and the pop says to hold K'); await readable('storm pops');
for (let k = 0; k < 300 && !(await G("return d.log.includes('shellbreak')")); k++) {
  const near = await G("return g.bolts.some((b) => !b.foam && !b.back) || g.drones.some((q) => q.kind === 'storm' && q.state === 'windup' && q.t > 40)"); if (near) await p.keyboard.down('k'); else await p.keyboard.up('k'); await wait(30);
}
await p.keyboard.up('k'); await until("return d.log.includes('bounce') && d.log.includes('shellbreak')", 'holding K as a bolt comes bounces it back and breaks that drone\'s shell', 3000);
await until("return document.querySelector('.sg-goal')?.textContent.includes('blast it now')", 'and the line says to blast it now'); await shot('08b-storm-cracked');
await G("g.cancelEvent(); g.drones = []");
await p.keyboard.press('j'); await wait(400);
// the burners at Thruster III, the Workshop from the pause card
ok((await G('return d.suitInfo.dora.burners')), 'Thruster III lights the burners in flight');
await p.keyboard.press('p'); await until('return d.paused', 'P pauses'); await p.click('.sg-pause button:has-text("Workshop")'); await until("return d.shop === 'dora' && d.paused", 'the pause card opens the Workshop');
await p.click(`${SLOT('dash')} .sg-wear`); await until("return !g.has('dash')", 'taking the dash off in the Workshop takes it off the hero in flight');
await p.click(`${SLOT('dash')} .sg-wear`); await until("return g.has('dash')", 'and back on'); await p.keyboard.press('g'); await until('return !d.shop && d.paused', 'G closes it back to the pause card'); await p.keyboard.press('p'); await until('return !d.paused', 'and P flies on');
await p.keyboard.press('g'); await until("return d.shop === 'dora' && d.paused", 'G in flight pauses and opens the Workshop'); await p.keyboard.press('g'); await until('return !d.shop && !d.paused', 'and G again goes straight back to flight');

// ---- the whole suit on Enzo in flight, and the frame rate in each district ----
await G('g.drones = []'); await p.keyboard.press('Tab'); await until("return g.who === 'enzo' && d.playing.who === 'enzo'", 'Tab swaps to Enzo'); await wait(600); await shot('09-enzo-flight');
const DIST = { bay: [40, 30, 40], river: [-250, 25, -110], chinatown: [-240, 25, 60], kallang: [100, 30, -210], gardens: [200, 30, 50] };
for (const [id, at] of Object.entries(DIST)) {
  await G('g.drones = []; g.cancelEvent(); g.power = g.powerMax'); await place(...at, 0.6); await wait(800); const s0 = await G('return d.fpsSamples.length');
  await p.keyboard.down('w'); await p.keyboard.down('k'); await hold('e', 900); await wait(2600); ok(await G('return g.shieldOn && d.suitInfo.bubble'), `the shield is still up for the ${id} measure`); await p.keyboard.up('k'); await p.keyboard.up('w');
  const f = await G(`const s = d.fpsSamples.slice(${s0}); return s.length ? s.reduce((a, b) => a + b) / s.length : d.fps`), calls = await G('return d.info.calls');
  console.log(`suit ${id}: ${f.toFixed(1)} fps, ${calls} draw calls`); ok(f > 40, `the whole suit flies at a smooth frame rate in ${id} (${f.toFixed(0)} fps)`); await shot(`10-fps-${id}`);
}

// ---- the story pays stars too: 3 for a stage the first time, and the suit flies in the story ----
await p.keyboard.press('Escape'); await until('return d.paused', 'Esc pauses'); await p.click('.sg-pause button:has-text("Menu")'); await until("return d.screen === 'start'", 'back to the start card');
await p.keyboard.press('n'); await until("return d.mode === 'story' && d.intro === 0", 'N starts the story'); await p.keyboard.press('Space'); await until('return d.intro < 0 && g.verbs.length === 4 && g.maxHp === 9', 'the story hero wears the suit too (all four powers, two more hits)');
const w0 = await G('return d.wallet');
// fly through the last ring: the rings before it counted, the hero put in the last one
await p.evaluate(() => { const d = window.__skyline(), g = d.game; d.manual(true); Object.assign(g.hero, { state: 'fly', t: 0 }); g.rings = Number(g.goal().label.match(/of (\d+)/)[1]) - 1; const ring = g.goal(); Object.assign(g.hero, { x: ring.x, y: ring.y - 1.2, z: ring.z }); d.step({}, 2); d.manual(false); });
await until(`return d.suit.story.includes(0) && d.wallet === ${w0} + 3`, 'clearing Stage 1 the first time adds 3 stars to the Workshop');
await until("return [...document.querySelectorAll('.sg-pop')].some((e) => e.textContent.includes('for the Workshop'))", 'and says so');

// ---- a training run: a power bought, not trained, puts a beacon out; flying into it starts the drill ----
await p.keyboard.press('Escape'); await until('return d.paused', 'Esc pauses'); await p.click('.sg-pause button:has-text("Menu")'); await until("return d.screen === 'start'", 'back to the start card');
await p.evaluate(() => localStorage.setItem('skyline-suit-v1', JSON.stringify({ v: 1, spent: 45, owned: { thrusters: 1, shield: 1 }, trained: [], paint: 'stock', off: [], story: [], full: false }))); await p.reload(); await ready();
await p.keyboard.press('f'); await until("return d.mode === 'free'", 'Free Flight'); await G('g.cancelEvent(); g.gap = 1e9'); await place(40, 30, 40, 0); await wait(300);
await until("return !!g.trainAt && document.querySelector('.sg-goal')?.textContent.includes('gold beacon')", 'an untrained shield puts a gold beacon out and the line says to fly in');
ok(await p.isVisible('.sg-verbs span.fresh'), 'and the shield tile pulses, saying train it'); await wait(300); await shot('11-train-beacon');
await G('const [x, y, z] = g.trainAt; Object.assign(g.hero, { x, y: y - 1.2, z })'); await until("return g.training?.verb === 'shield'", 'flying into the beacon starts the Umbrella drill');
for (let k = 0; k < 120 && (await G('return !!g.training')); k++) { const wind = await G("return g.drones.some((q) => q.kind === 'drill' && q.state === 'windup' && q.t > 15) || g.bolts.length > 0"); if (wind) await p.keyboard.down('k'); else await p.keyboard.up('k'); if (k === 20) await shot('12-train-drill'); await wait(150); }
await p.keyboard.up('k'); await until("return d.suit.trained.includes('shield')", 'holding K on each red flash passes the drill and the shield is trained', 3000);

ok(errors.length === 0, `no page errors: ${errors.join(' | ')}`);
console.log(`skyline suits e2e: ${n} checks passed`); await b.close();
