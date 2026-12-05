// Skyline Guardians, chapter 2: Up the river, in the browser, muted (packet C-river): each stage's one new idea played
// with real keys (W/A/D fly, Q/E turn, C land, J blast), the goal line read off the page, the text checked for contrast.
// The chapter is not live yet (lib/skyline-chapters.ts LIVE): packet U's test hook `window.__skyline().playChapter(2, s)`
// starts it anyway. Each stage is started that way, flown into its beacon, and its stage card closed with Space.
// The chapter's drawer (lib/skyline-chapter-river-scene.ts) is also built on a bare root, to check its node names and
// what each stage shows. Needs `npm run dev` (or BASE_URL) and Playwright.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? process.cwd() + '/')('playwright')); }
const base = process.env.BASE_URL ?? 'http://localhost:3000', SHOTS = process.env.SHOTS, gpu = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : [];
const b = await chromium.launch({ args: ['--mute-audio', ...gpu] }), p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), errors = []; let n = 0;
const ok = (v, m) => { assert.ok(v, m); n++; }, wait = (ms) => p.waitForTimeout(ms), shot = (f) => (SHOTS ? p.screenshot({ path: `${SHOTS}/skyline-river-${f}.png` }) : null);
p.on('pageerror', (e) => errors.push(String(e.stack).slice(0, 600))); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
// g: the game; R: the chapter's module (riverOf and its numbers); S: the chapter's state
const pre = 'const d = window.__skyline(), g = d.game, R = window.__river, S = R && g ? R.riverOf(g) : null;';
const G = (js) => p.evaluate(`(() => { ${pre} ${js} })()`);
const until = (js, m, timeout = 10000) => p.waitForFunction(`(() => { ${pre} ${js} })()`, null, { timeout, polling: 30 }).then(() => ok(true, m), async () => { throw new Error(`timed out: ${m}; ${JSON.stringify(await G("return { hero: [g.hero.x, g.hero.y, g.hero.z, g.hero.yaw, g.hero.state], stage: g.stage, active: g.active, t: g.t, line: document.querySelector('.sg-goal')?.textContent, boat: S?.boat, tug: S?.tug && { ...S.tug }, screen: d.screen, paused: d.paused, intro: d.intro }"))}`); });
const hold = async (k, ms) => { await p.keyboard.down(k); await wait(ms); await p.keyboard.up(k); };
const line = (sub, m, timeout) => until(`return document.querySelector('.sg-goal')?.textContent.includes(${JSON.stringify(sub)})`, m, timeout);
const place = (x, y, z, yaw) => G(`Object.assign(g.hero, { x: ${x}, y: ${y}, z: ${z}, yaw: ${yaw}, vx: 0, vy: 0, vz: 0, state: 'fly', t: 0, pad: null, left: null }); g.invuln = 0; g.hp = g.maxHp`);
/** the yaw that faces (x, z) from the hero (forward is -sin, -cos) */
const face = (x, z) => `Math.atan2(-(${x} - g.hero.x), -(${z} - g.hero.z))`;
/** hold D and Shift, facing the tug (as a player turns with the mouse), until the hatch shows */
const circle = async (m) => { await p.keyboard.down('Shift'); await p.keyboard.down('d'); await until('g.hero.yaw = ' + face('R.TUG.x', 'R.TUG.z') + '; return S.tug.exposed && Math.abs(R.roundFromBow(g, S.tug.yaw)) > Math.PI - 0.45', m, 20000); await p.keyboard.up('d'); await p.keyboard.up('Shift'); };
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
/** start chapter 2 at stage s through the page (the opening card first, for stage 1), put her at its beacon, and close
 *  the stage card with Space; R is the chapter's module, imported from the very URL the page loaded it from (Vite may add a version query), so it is
 *  the same instance and riverOf(g) finds the page's game */
const begin = async (s) => {
  await p.evaluate(async () => { const u = performance.getEntriesByType('resource').map((e) => e.name).find((n) => n.includes('/lib/skyline-chapter-river.ts')); window.__river = await import(u ?? '/lib/skyline-chapter-river.ts'); });
  await G(`d.playChapter(2, ${s})`); await until(`return g.chapter?.id === 'river' && g.stage === ${s}`, `the page starts chapter 2 at stage ${s + 1}`);
  if (s === 0) { await until('return d.intro === 99', 'on the chapter card'); await readable('chapter card'); await shot('0-chapter-card'); await p.keyboard.press('Space'); await until('return d.intro === -1', 'Space flies'); }
  const [x, y, z] = await G('return g.chapter.stages[g.stage].beacon'); await place(x, y - 1, z + 3, 0);
  await until(`return d.intro === ${s} && !!document.querySelector('.sg-new')`, `in the beacon: stage ${s + 1}'s card, with its New: line`);
  if (s === 0) { await readable('stage card'); await shot('0-stage-card'); }
  await p.keyboard.press('Space'); await until('return d.intro === -1 && g.active', 'Space starts it');
};

await p.goto(`${base}/skyline?seed=7`); await p.waitForSelector('main[data-ready="true"]', { timeout: 90000 });
await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('skyline')) localStorage.removeItem(k); });

// ---- 2.1 Bumboat escort: inside the ring the boat sails; out of it, it stops and honks ----
await begin(0); ok(await G('return R.riverOf(g) !== null'), 'the page runs chapter 2, stage 1, with the chapter\'s own state');
await G(`const b = S.boat; Object.assign(g.hero, { x: b.x, y: 10, z: b.z + 6, yaw: 0, vx: 0, vy: 0, vz: 0, state: 'fly', t: 0, pad: null, left: null })`);
await line('Stay inside the gold ring', 'the line says stay inside the gold ring'); const s0 = await G('return S.boat.s');
await wait(1200); ok((await G('return S.boat.s')) > s0 + 2, 'inside the ring, the bumboat sails up the river');
await readable('escort HUD'); await shot('1-escort');
await G(`const b = S.boat; Object.assign(g.hero, { x: b.x, y: 30, z: b.z + 45 }); g.hero.yaw = ${face('S.boat.x', 'S.boat.z')}`);
await line('Honk! Fly back inside', 'out of the ring: the line says Honk, fly back'); const s1 = await G('return S.boat.s'); await wait(600);
ok((await G('return S.boat.s')) === s1, 'and the boat waits');
await p.keyboard.down('w'); await until('g.hero.yaw = ' + face('S.boat.x', 'S.boat.z') + '; return S.boat.inside', 'W flies back into the ring', 8000); await p.keyboard.up('w');
await line('Stay inside the gold ring', 'and the line goes back to the escort');
await G('S.boat.s = R.BOAT_TRIP - 1.5'); await wait(100); await G('Object.assign(g.hero, { x: S.boat.x, y: 10, z: S.boat.z + 4 })');
await until('return g.stage === 1', 'the boat reaches Clarke Quay: stage 1 clear');

// ---- 2.2 Return to sender: blast the carrier, catch the cooler in its column, land it on the rooftop ----
await begin(1); await until("return g.drones.some((q) => q.tag === 'carrier' && q.state !== 'defeat')", 'a carrier comes up the river');
await line('Blast the carrier', 'the line says blast the carrier');
for (let k = 0; k < 30 && (await G("return S.cooler?.state === 'carried'")); k++) {
  await G(`const q = g.drones.find((q) => q.tag === 'carrier'); Object.assign(g.hero, { x: q.x + 14, y: q.y - 1, z: q.z, vx: 0, vy: 0, vz: 0 }); g.hero.yaw = ${face('q.x', 'q.z')}`);
  await p.keyboard.press('j'); await wait(150);
}
ok(await G("return S.cooler.state === 'fall'"), 'J blasts the carrier and it drops the cooler'); await line('Catch the cooler', 'the line says catch it');
await G('Object.assign(g.hero, { x: S.cooler.x + 3, y: Math.max(3, S.cooler.y - 6), z: S.cooler.z, vx: 0, vy: 0, vz: 0 })'); await readable('falling cooler'); await shot('2-cooler');
await until("if (S.cooler.state === 'fall') Object.assign(g.hero, { x: S.cooler.x + 2, z: S.cooler.z }); return S.cooler.state === 'held' && g.carrying", 'under it in the column of light: caught');
await line('Land the cooler on the Clarke Quay rooftop', 'the line says land it on the Clarke Quay rooftop');
await G('Object.assign(g.hero, { x: R.QUAY_PAD.x, y: R.QUAY_PAD.y + 5, z: R.QUAY_PAD.z, vx: 0, vy: 0, vz: 0 })');
await line('Hold C to land', 'over the rooftop: the line says hold C');
await p.keyboard.down('c'); await until('return S.back === 1 && !g.carrying', 'C lands it: one cooler back', 8000); await p.keyboard.up('c');
ok(await G("return !!document.querySelector('.sg-meter[data-meter=coolers]')"), 'the coolers meter shows in the goal box');

// ---- 2.3 Rider rush: riders come from behind; turn with Q/E to find them, J to blast ----
await begin(2); await place(-262, 18, -150, 0);
await until("return g.drones.some((q) => q.tag === 'rider')", 'a rider comes', 6000);
await line('Riders behind you', 'it comes from behind: the line says turn to the red pips'); await readable('rider HUD'); await shot('3-riders');
await p.keyboard.down('e'); await until("const q = g.drones.find((q) => q.tag === 'rider' && q.state !== 'defeat'); return q && !R.offView(g, q.x, q.z)", 'E turns her round to face it', 8000); await p.keyboard.up('e');
for (let k = 0; k < 30 && (await G('return (g.meters.riders?.v ?? 0) < 1')); k++) {
  await G(`const q = g.drones.find((q) => q.tag === 'rider' && q.state !== 'defeat'); if (q) { g.hero.yaw = ${face('q.x', 'q.z')}; g.invuln = 60; }`);
  await p.keyboard.press('j'); await wait(200);
}
ok(await G('return g.meters.riders.v >= 1'), 'J blasts it down');

// ---- 2.4 Tug-locker: clang from the front; fly round behind; the red column; sink it ----
await begin(3); await until("return S.tug && S.tug.state !== 'rise'", 'Kaki docks into the Tug-locker', 6000);
await G('const t = S.tug, bx = -Math.sin(t.yaw), bz = -Math.cos(t.yaw); Object.assign(g.hero, { x: R.TUG.x + bx * 25, y: 12, z: R.TUG.z + bz * 25, vx: 0, vy: 0, vz: 0, state: "fly" }); g.hero.yaw = ' + face('R.TUG.x', 'R.TUG.z') + '; S.tug.cd = 1e9');
await line('Fly round behind the tug', 'in front of it: the line says fly round behind'); const hp0 = await G('return S.tug.hp');
await p.keyboard.press('j'); await wait(500); ok((await G('return S.tug.hp')) === hp0, 'a blast at its bow does nothing'); await readable('Tug-locker HUD'); await shot('4-tug-front');
await circle('D strafes her round it (Shift to boost) until the hatch shows'); await line('The hatch faces you', 'the line says blast the hatch');
await G('g.hero.yaw = ' + face('R.hatchAt(S.tug.yaw)[0]', 'R.hatchAt(S.tug.yaw)[2]')); await p.keyboard.press('j');
await until(`return S.tug.hp < ${hp0}`, 'J on the hatch costs it a hit'); await shot('5-tug-hatch');
await G('S.tug.state = "idle"; S.tug.t = 999; S.tug.cd = 1; g.invuln = 0');
// the shot and the contrast check come after she is out: the arc lands 2.5 s after it winds up
await line('Red column! You are in it', 'a water arc winds up on her: the line says fly sideways'); const hp1 = await G('return g.hp');
await p.keyboard.down('d'); await until('return !R.inArc(g)', 'D carries her out of the column', 2000); await p.keyboard.up('d');
await line('Red column: you are clear', 'the line says she is clear'); await readable('red column HUD'); await shot('6-red-column');
await until("return S.tug.state !== 'windup'", 'the arc comes down', 6000); ok((await G('return g.hp')) === hp1, 'and misses her');
await G('S.tug.cd = 1e9; S.tug.hp = 1; S.tug.phase = 2; S.tug.exposed = false; g.drones.find((q) => q.id === S.tug.hatch).hp = 1');
await circle('round behind again');
await G('g.hero.yaw = ' + face('R.hatchAt(S.tug.yaw)[0]', 'R.hatchAt(S.tug.yaw)[2]')); await p.keyboard.press('j');
await until("return S.tug.state === 'sink'", 'the last hit sinks the Tug-locker'); await line('sinking', 'the line says it is sinking');
await until('return g.won', 'and chapter 2 is won', 10000); await shot('7-won');

// ---- the drawer, on a bare root of its own: its node names, and what each stage shows ----
{ const r = await p.evaluate(async () => {
    const { SCENE } = await import('/lib/skyline-chapter-river-scene.ts'), g = window.__skyline().game, R = window.__river;
    const root = { children: [], add(...o) { this.children.push(...o); } };
    const dr = SCENE.create({ scene: null, root, model: () => null }), names = new Set(); for (const c of root.children) c.traverse((o) => o.name && names.add(o.name));
    const seen = [];
    for (let s = 0; s < 4; s++) {
      g.won = false; g.begin(s, true); for (let k = 0; k < 130; k++) g.step({ mx: 0, sx: 0, up: false, down: false, boost: false, turn: 0, look: 0, fire: false, swap: false, shield: false, tractor: false, pods: false, dash: false });
      if (s === 1) { const S = R.riverOf(g); if (S.cooler) S.cooler.state = 'fall'; }
      dr.frame(g, 1 / 60); seen.push(root.children.filter((o) => o.visible).map((o) => o.name || o.type).join(','));
    }
    dr.dispose(); return { id: SCENE.id, names: [...names], seen };
  });
  ok(r.id === 'river' && ['kaki', 'rig-tug', 'cooler', 'bumboat', 'bumboat-tag'].every((x) => r.names.includes(x)), `the drawer's placeholders carry the art's node names (${r.names.join(', ')})`);
  ok(r.seen[0] === 'escort-boat,escort-ring' && r.seen[1] === 'cooler,cooler-light' && r.seen[2] === '' && r.seen[3].includes('rig-tug') && r.seen[3].includes('kaki'), `each stage draws its own set pieces (${r.seen.join(' | ')})`); }

ok(errors.length === 0, `no page errors: ${errors.join(' | ')}`);
console.log(`skyline chapter 2 (river) e2e: ${n} checks passed`);
await b.close();
