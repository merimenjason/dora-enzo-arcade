// Skyline Guardians, chapter 8: Lane colours in the browser, muted, with real keys (packet C-rochor). The chapter is not
// in LIVE, so the page's test hook playChapter(8) starts it (docs/skyline-chapters-notes/U.md). Then the whole chapter is
// flown as a player flies it, with real keys: off Bugis station into the first beacon, each stage card, and
// 8.1 climbing into Haji Lane's bunting (it bounces you back, and the line says keep low), then down the lane through its
// hoops; 8.2 turning to each rattling water tank and blasting the sprayer with J as it peeks out; 8.3 blasting riders off
// Tekka Centre and the House of Tan Teng Niah with J (the 100 s lunch rush is sped up once three are down); 8.4 the
// spray-mech: J on the wrong colour clangs off, the "Tab: Enzo" chip and sign say what to do, real Tab swaps heroes
// mid-fight (Dora's blasts orange, Enzo's lime), A or D out of the red column, until Kaki pops out and the results card
// says Little India & Kampong Glam is safe. Each stage after the first is reached by flying into its beacon. The scene
// draws the chapter (its drawer, seen in the screenshots); a second copy of the drawer also runs against the live game
// into a stand-in root, to check its frames throw nothing and that it placed its pieces. Fails on any page error or
// hard-to-read text. Needs `npm run dev` (or BASE_URL) and Playwright.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? process.cwd() + '/')('playwright')); }
const base = process.env.BASE_URL ?? 'http://localhost:3000', SHOTS = process.env.SHOTS, gpu = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : [];
const b = await chromium.launch({ args: ['--mute-audio', ...gpu] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }), errors = []; let n = 0;
const ok = (v, m) => { assert.ok(v, m); n++; }, wait = (ms) => p.waitForTimeout(ms), shot = (f) => (SHOTS ? p.screenshot({ path: `${SHOTS}/ch8-${f}.png` }) : null);
p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const G = (js) => p.evaluate(`(() => { const d = window.__skyline(), g = d.game, X = window.__ch8, s = X && X.C.rochorOf(g); ${js} })()`);
const until = (js, m, timeout = 8000) => p.waitForFunction(`(() => { const d = window.__skyline(), g = d.game, X = window.__ch8, s = X && X.C.rochorOf(g); ${js} })()`, null, { timeout, polling: 30 }).then(() => ok(true, m), () => { throw new Error(`timed out: ${m}`); });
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

/** the chapter's module (the page's own instance, from the dev server) for its state, and its drawer run every frame */
const attach = () => p.evaluate(async () => {
  // the page's own instance of the chapter module (after an edit the dev server serves it with a ?t= stamp)
  const url = performance.getEntriesByType('resource').map((e) => new URL(e.name).pathname + new URL(e.name).search).filter((n) => n.startsWith('/lib/skyline-chapter-rochor.ts')).pop() ?? '/lib/skyline-chapter-rochor.ts';
  const C = await import(url), D = await import('/lib/skyline-chapter-rochor-scene.ts');
  const kids = [], draw = D.SCENE.create({ scene: null, root: { add: (...o) => kids.push(...o) }, model: () => null });
  window.__ch8 = { C, kids, draw, frames: 0 };
  const tick = () => { const g = window.__skyline().game; if (g && g.chapter) { try { draw.frame(g, 1 / 60); window.__ch8.frames++; } catch (e) { window.__ch8.err = String(e); } } requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
});
/** the stage card for stage n: readable, then Space flies */
async function card(n) {
  await until(`return d.intro === ${n}`, `the stage ${n + 1} card opens`); await wait(300);
  const t = await p.textContent('.sg-intro'), sp = await G(`return g.chapter.stages[${n}]`);
  ok(t.includes(sp.name) && t.includes(sp.idea), `it names "${sp.name}" and its New: line "${sp.idea}"`);
  await readable(`stage ${n + 1} card`); await shot(`8${n + 1}-card`);
  await p.keyboard.press('Space'); await until('return d.intro === -1 && g.active', 'Space starts it');
}

// ---- real keys: steering the way a player does (turn with the arrows, W forward, Space up, C down) ----
const down = new Set();
const keys = async (want) => { for (const k of [...down]) if (!want.has(k)) { down.delete(k); await p.keyboard.up(k); } for (const k of want) if (!down.has(k)) { down.add(k); await p.keyboard.down(k); } };
const release = () => keys(new Set());
const hero = () => G('return { x: g.hero.x, y: g.hero.y, z: g.hero.z, yaw: g.hero.yaw, st: g.hero.state }');
/** the keys that fly towards (x, y, z), stopping within `stop` m across; or only turning to face it with `faceOnly` */
function steer(h, [x, y, z], stop = 0.5, faceOnly = false) {
  const dx = x - h.x, dz = z - h.z, fl = Math.hypot(dx, dz), dy = y - (h.y + 1), want = Math.atan2(-dx, -dz), turn = Math.atan2(Math.sin(want - h.yaw), Math.cos(want - h.yaw)), k = new Set();
  if (fl > 1 && turn > 0.06) k.add('ArrowLeft'); else if (fl > 1 && turn < -0.06) k.add('ArrowRight');
  if (!faceOnly && fl > stop && Math.abs(turn) < 0.5) k.add('KeyW');
  if (!faceOnly || Math.abs(dy) > 3) { if (dy > 0.6) k.add('Space'); else if (dy < -0.6) k.add('KeyC'); }
  return { k, fl, turn };
}
/** fly with keys towards a point until `done` (page JS) is true */
async function flyTo(pt, done, m, timeout = 30000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (await G(`return !!(${done})`)) { await release(); ok(true, m); return; }
    const h = await hero(); await keys(steer(h, pt, 0.3).k); await wait(40);
  }
  await release(); throw new Error(`timed out: ${m}`);
}
/** hold a spot, face a target and tap J when it is in front (`shoot` says it may be hit now) */
async function blastAt(spot, aim, shoot) {
  const h = await hero(), k = steer(h, spot, 3).k;
  if (aim) { const f = steer(h, aim, 0, true); for (const q of ['ArrowLeft', 'ArrowRight']) k.delete(q); for (const q of f.k) if (q.startsWith('Arrow')) k.add(q); if (Math.abs(f.turn) > 0.5) k.delete('KeyW'); }
  await keys(k);
  if (aim && shoot) { const f = steer(h, aim, 0, true); if (Math.abs(f.turn) < 0.3) await p.keyboard.press('KeyJ'); }
}

// ---- chapter 8 from the page's test hook: the opening card, off Bugis station, into the first beacon ----
await p.goto(`${base}/skyline?seed=7`); await ready();
await p.evaluate(() => { for (const k of ['skyline-run-v1', 'skyline-run-v2', 'skyline-free-v1', 'skyline-free-v2', 'skyline-free-v3', 'skyline-suit-v1']) localStorage.removeItem(k); }); await p.reload(); await ready();
await attach();
await p.evaluate(() => window.__skyline().playChapter(8, 0));
await until("return d.intro === 99 && g.chapter.id === 'rochor' && g.hero.state === 'stand'", 'playChapter(8) opens Lane colours on its chapter card, standing on Bugis station');
await wait(400); ok((await p.textContent('.sg-shell')).includes("Haji Lane's walls"), 'Kaki\'s order is on the card'); await readable('chapter card'); await shot('80-chapter-card');
await p.keyboard.press('Space'); await until('return d.intro === -1', 'Space flies');
await flyTo(await G('return g.chapter.stages[0].beacon'), 'd.intro === 0', 'off the station with real keys and into the golden beacon', 40000);
await card(0);

// ---- 8.1 Bunting lane ----
await until("return g.chapter.rules === X.C.CHAPTER.rules && g.spec.sky === 'day' && g.meters.hoops", 'Bunting lane: by day, the hoops meter up (the page and the test share the chapter\'s state)');
await until('return window.__ch8.frames > 5 && !window.__ch8.err', 'the chapter drawer runs every frame against the live game');
ok(await G('return window.__ch8.kids.length > 20'), 'it placed the bunting, hoops, tanks, the mech and Kaki');
ok((await G('return d.goal.label')).includes('under the bunting'), 'the goal line says to stay under the bunting');
await wait(400); await shot('81-start'); await readable('8.1 HUD');
// into the lane, then up into the bunting: it bounces you back and the line says keep low
await flyTo([-30, 5, -358], 'X.C.inLane(g.hero.x, g.hero.z) && g.hero.x < -30', 'into Haji Lane with real keys', 20000);
{ const t0 = Date.now(), hp0 = await G('return g.hp'); await keys(new Set(['Space']));
  while (Date.now() - t0 < 5000 && !(await G("return d.log.includes('bump')"))) await wait(30);
  await release(); ok(await G("return d.log.includes('bump')"), 'climbing into the bunting bounces you (bump)');
  await wait(60); await shot('81-bump'); ok(/keep low/i.test(await G('return d.goal.label')), 'and the line says keep low (C)');
  ok((await G('return g.hp')) === hp0, 'with no harm'); }
for (let i = 0; i < 5; i++) {
  const hp = await G(`return X.C.HOOPS[${i}]`);
  await flyTo(hp, `s.hoop > ${i} || g.stage > 0`, `through hoop ${i + 1}`, 30000);
  if (i === 1) await shot('81-lane');
}
await until("return g.stage === 1 && !g.active && !g.failed", 'through the gold end hoop: stage clear');

// ---- 8.2 Peekaboo sprayers ----
await flyTo(await G('return g.chapter.stages[1].beacon'), 'd.intro === 1', 'up over the rooftops and into the next beacon', 40000); await card(1);
await until('return g.stage === 1 && s.riders.length === (g.assist ? 6 : 8)', 'Peekaboo sprayers: a rider behind each water tank');
await wait(300); await shot('82-start'); await readable('8.2 HUD');
{ const t0 = Date.now(), seen = new Set(), N = await G('return s.riders.length'), X_WATCH = await G('return X.C.WATCH');
  while (Date.now() - t0 < 90000 && !(await G(`return s.downed >= ${N}`))) {
    const c = await G('return { ...X.C.cues(g), ph: s.phase, label: d.goal.label }');
    await blastAt(X_WATCH, c.aim, c.shoot);
    if (c.ph === 'rattle' && !seen.has('rattle')) { seen.add('rattle'); ok(/rattling/.test(c.label), 'a rattling tank: the line says wait for it to peek out'); await shot('82-rattle'); }
    if (c.ph === 'peek' && !seen.has('peek')) { seen.add('peek'); ok(/peeking out/.test(c.label), 'it peeks out: the line says blast it now'); await shot('82-peek'); }
    await wait(40);
  }
  await release(); }
await until('return g.stage === 2 && !g.active && !g.failed', 'every sprayer blasted as it peeked: clear');

// ---- 8.3 Tekka lunch rush ----
await flyTo(await G('return g.chapter.stages[2].beacon'), 'd.intro === 2', 'over to Tekka Centre and into its beacon', 60000); await card(2);
await until('return g.stage === 2 && g.meters.tekka && g.meters.ttn && g.meters.lunch', 'Tekka lunch rush: both meters and the lunch-rush count are up');
{ const t0 = Date.now(); let downed = 0, shotP = false; const W = await G('return X.C.RUSH_WATCH');
  while (Date.now() - t0 < 60000 && downed < 3) {
    const c = await G("return { ...X.C.cues(g), dn: d.log.filter((e) => e === 'hit').length, perched: g.drones.some((q) => q.tag === 'luncher' && q.state === 'attack') }");
    await blastAt(W, c.aim, c.shoot);
    if (c.perched && !shotP) { shotP = true; await shot('83-perched'); await readable('8.3 HUD'); }
    downed = Math.max(downed, c.dn); await wait(50);
  }
  await release(); ok(downed >= 3, `J knocks riders off the roofs (${downed} hits)`); }
ok(await G('return s.fill.every((f) => f < 1) && !g.failed'), 'and neither meter has filled');
ok(await G("return document.querySelector('.sg-meter[data-meter=tekka]') && document.querySelector('.sg-meter[data-meter=ttn]')"), 'both meters are on screen');
// the rest of the 100 s lunch rush, sped up (test-only): the clock moved on to 98 s, the riders kept off as before
await G('g.stageT = 98 * 60; for (const q of g.drones) if (q.tag === "luncher") g.damageDrone(q, 9, [])');
await until('return g.stage === 3 && !g.active && !g.failed', 'survive the lunch rush: clear', 8000); await shot('83-clear');

// ---- 8.4 The spray-mech: real Tab mid-fight ----
await flyTo(await G('return g.chapter.stages[3].beacon'), 'd.intro === 3', 'over to Kampong Glam Park and into its beacon', 60000); await card(3);
await until('return g.stage === 3 && s.mech && s.mech.col !== g.who', 'The spray-mech: its shield shows the other hero\'s colour');
await wait(500); await shot('84-start'); await readable('8.4 HUD');
{ const chip = await p.textContent('.sg-meter[data-meter=tab]'), want = await G('return X.C.HERO[s.mech.col]');
  ok(chip.includes(`Tab: ${want}`), `the chip says "Tab: ${want}" (${chip.trim()})`);
  ok(await G("return document.querySelector('.sg-meter[data-meter=tab]').classList.contains('warn')"), 'and is lit red while your colour is wrong');
  ok((await G('return d.goal.label')).includes('(Tab)'), 'the goal line says swap (Tab)'); }
// J in the wrong colour: it clangs off
{ const W = await G('return X.C.MECH_WATCH'), t0 = Date.now();
  while (Date.now() - t0 < 8000 && !(await G('return s.mech.glance.length > 0'))) { const c = await G('return X.C.cues(g)'); await blastAt(W, c.aim, true); await wait(60); }
  await release(); ok(await G("return d.log.includes('armor') && s.mech.hits === 0"), 'J in the wrong colour clangs off the shield, no damage'); await shot('84-clang'); }
// the whole fight with real keys: Tab when the shield shows the other hero, J when it is yours, A/D out of the red column
{ const t0 = Date.now(), seen = new Set(), W = await G('return X.C.MECH_WATCH'); let side = 'KeyA';
  while (Date.now() - t0 < 120000 && !(await G('return s.end > 0 || g.won'))) {
    const c = await G('return { ...X.C.cues(g), who: g.who, col: s.mech.col, hx: g.hero.x, hz: g.hero.z, cd: g.swapCd, st: s.mech.state, r: X.C.BOSS8[g.assist ? "on" : "off"].col }');
    if (c.swap && c.cd === 0) { const was = c.who; await p.keyboard.press('Tab'); await until(`return g.who !== '${was}'`, `real Tab swaps ${was} for the other hero mid-fight`, 3000); await shot(`84-swap-${seen.size}`); seen.add(`swap-${seen.size}`); continue; }
    const inRed = c.red && Math.hypot(c.hx - c.red[0], c.hz - c.red[2]) < c.r + 3;
    if (inRed) { await keys(new Set([side])); if (!seen.has('red')) { seen.add('red'); await shot('84-red'); } await wait(60); continue; }
    side = Math.random() < 0.5 ? 'KeyA' : 'KeyD';
    await blastAt(W, c.aim, c.shoot);
    if (c.shoot && !seen.has(`hit-${c.who}`) && (await G('return s.mech.hits > 0'))) { seen.add(`hit-${c.who}`); await shot(`84-hit-${c.who}`); }
    await wait(40);
  }
  await release();
  ok([...seen].filter((k) => k.startsWith('swap')).length >= 2, 'swapped heroes more than once in the fight');
  ok(seen.has('hit-dora') && seen.has('hit-enzo'), 'both Dora\'s orange and Enzo\'s lime blasts got through, each in its colour'); }
await until("return s.end > 0 && d.goal.label.includes('Kaki')", 'the spray-mech is down: Kaki pops out', 20000);
await wait(500); await shot('84-kaki'); await readable('8.4 end');
await until('return g.won', 'and the chapter is won', 10000);
await wait(2500); const res = await p.textContent('.sg-shell'); ok(res.includes('Little India & Kampong Glam is safe'), 'the results card: Little India & Kampong Glam is safe!'); await readable('results card'); await shot('85-results');
ok(await G('return !window.__ch8.err && window.__ch8.frames > 200'), `the drawer ran through all four stages without an error (${await G('return window.__ch8.err || "ok"')})`);

ok(errors.length === 0, `no page errors: ${errors.join(' | ')}`);
await b.close();
console.log(`skyline chapter 8 e2e: ${n} checks passed`);
