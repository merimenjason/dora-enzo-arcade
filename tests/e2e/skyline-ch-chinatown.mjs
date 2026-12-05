// Skyline Guardians, chapter 3: Lantern night in the browser, muted, with real keys (packet C-chinatown). The chapter is
// not in LIVE, so the page's test hook playChapter(3) starts it (docs/skyline-chapters-notes/U.md). Then the whole chapter
// is flown as a player flies it, with real keys: off the Chinatown station into the first beacon, each stage card, and
// 3.1 flying into the crate and touching each lantern to its gold hook, mid-air; 3.2 holding K as the red rider throws;
// 3.3 blasting riders off Maxwell's roof with J (the 90 s lunch rush is sped up once three are down); 3.4 holding K to
// bounce the locker's bolts and J to blast each open door, until Kaki pops out and the results card says Chinatown is
// safe. Each stage after the first is reached by flying into its beacon. The scene draws the chapter (its drawer, seen in
// the screenshots); a second copy of the drawer also runs against the live game into a stand-in root, to check its frames
// throw nothing and that it placed its pieces. Fails on any page error or hard-to-read text. Needs `npm run dev` (or
// BASE_URL) and Playwright.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? process.cwd() + '/')('playwright')); }
const base = process.env.BASE_URL ?? 'http://localhost:3000', SHOTS = process.env.SHOTS, gpu = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : [];
const b = await chromium.launch({ args: ['--mute-audio', ...gpu] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }), errors = []; let n = 0;
const ok = (v, m) => { assert.ok(v, m); n++; }, wait = (ms) => p.waitForTimeout(ms), shot = (f) => (SHOTS ? p.screenshot({ path: `${SHOTS}/ch3-${f}.png` }) : null);
p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const G = (js) => p.evaluate(`(() => { const d = window.__skyline(), g = d.game, X = window.__ch3, s = X && X.C.ctState(g); ${js} })()`);
const until = (js, m, timeout = 8000) => p.waitForFunction(`(() => { const d = window.__skyline(), g = d.game, X = window.__ch3, s = X && X.C.ctState(g); ${js} })()`, null, { timeout, polling: 30 }).then(() => ok(true, m), () => { throw new Error(`timed out: ${m}`); });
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
  const url = performance.getEntriesByType('resource').map((e) => new URL(e.name).pathname + new URL(e.name).search).filter((n) => n.startsWith('/lib/skyline-chapter-chinatown.ts')).pop() ?? '/lib/skyline-chapter-chinatown.ts';
  const C = await import(url), D = await import('/lib/skyline-chapter-chinatown-scene.ts');
  const kids = [], draw = D.SCENE.create({ scene: null, root: { add: (...o) => kids.push(...o) }, model: () => null });
  window.__ch3 = { C, kids, draw, frames: 0 };
  const tick = () => { const g = window.__skyline().game; if (g && g.chapter) { try { draw.frame(g, 1 / 60); window.__ch3.frames++; } catch (e) { window.__ch3.err = String(e); } } requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
});
/** the stage card for stage n: readable, then Space flies */
async function card(n) {
  await until(`return d.intro === ${n}`, `the stage ${n + 1} card opens`); await wait(300);
  const t = await p.textContent('.sg-intro'), sp = await G(`return g.chapter.stages[${n}]`);
  ok(t.includes(sp.name) && t.includes(sp.idea), `it names "${sp.name}" and its New: line "${sp.idea}"`);
  await readable(`stage ${n + 1} card`); await shot(`3${n + 1}-card`);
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

// ---- chapter 3 from the page's test hook: the opening card, off the station, into the first beacon ----
await p.goto(`${base}/skyline?seed=7`); await ready();
await p.evaluate(() => { for (const k of ['skyline-run-v1', 'skyline-run-v2', 'skyline-free-v1', 'skyline-free-v2', 'skyline-free-v3', 'skyline-suit-v1']) localStorage.removeItem(k); }); await p.reload(); await ready();
await attach();
await p.evaluate(() => window.__skyline().playChapter(3, 0));
await until("return d.intro === 99 && g.chapter.id === 'chinatown' && g.hero.state === 'stand'", 'playChapter(3) opens Lantern night on its chapter card, standing on Chinatown station');
await wait(400); ok((await p.textContent('.sg-shell')).includes('All lanterns, Pagoda Street'), 'Kaki\'s order is on the card'); await readable('chapter card'); await shot('30-chapter-card');
await p.keyboard.press('Space'); await until('return d.intro === -1', 'Space flies');
await flyTo(await G('return g.chapter.stages[0].beacon'), 'd.intro === 0', 'off the station with real keys and into the golden beacon', 40000);
await card(0);

// ---- 3.1 Hang them back ----
await until("return g.chapter.rules === X.C.CHAPTER.rules && s.hooks.length === 5 && g.spec.sky === 'golden'", 'Hang them back: five gold hooks, golden hour (the page and the test share the chapter\'s state)');
await until('return window.__ch3.frames > 5 && !window.__ch3.err', 'the chapter drawer runs every frame against the live game');
ok(await G('return window.__ch3.kids.length > 10'), 'it placed the crate, hooks, lanterns, stall, locker and Kaki');
ok((await G('return d.goal.label')).startsWith('Fly into the crate'), 'the goal line says to fly into the crate');
await wait(400); await shot('31-start'); await readable('3.1 HUD');
const crate = await G('return X.C.CRATE');
await flyTo(crate, 's.holding', 'flying into the crate with real keys takes a lantern', 40000);
ok(await G('return d.log.includes("pickup") && d.goal.label.startsWith("Touch the lantern to the gold hook")'), 'and the line says to touch it to the gold hook');
for (let i = 0; i < 5; i++) {
  const hk = await G(`return X.C.HOOKS[${i}]`);
  await flyTo(hk, `s.hung > ${i}`, `lantern ${i + 1} hung on its hook, mid-air`, 40000);
  if (i === 1) { await wait(200); await shot('31-hung'); }
  if (i < 4) await flyTo(crate, 's.holding', `back to the crate for lantern ${i + 2}`, 40000);
}
await until("return g.stage === 1 && !g.active && !g.failed && g.hero.state !== 'land' && g.hero.state !== 'stand'", 'all five hung: stage clear, without ever landing');

// ---- 3.2 Firecracker foam: its beacon is the guard ring ----
await flyTo(await G('return g.chapter.stages[1].beacon'), 'd.intro === 1', 'into the next beacon', 40000); await card(1);
await until("return g.stage === 1 && g.spec.sky === 'dusk' && g.has('shield') && g.lent.includes('shield')", 'Firecracker foam: the Workshop lends the shield');
ok((await G('return d.goal.label')).includes('red one throws') || (await G('return d.goal.label')).includes('Watch the riders'), 'the line says to hold K as the red one throws');
await wait(300); await shot('32-start'); await readable('3.2 HUD');
{ const t0 = Date.now(); let shotGlow = false;
  while (Date.now() - t0 < 60000 && !(await G('return s.blocked >= 5'))) {
    const st = await G("return { ph: s.phase, red: s.red !== null ? g.drones.find((q) => q.id === s.red) : null }"), h = await hero();
    const k = steer(h, st.red ? [st.red.x, st.red.y, st.red.z] : [-256, 10.5, 8], 0, true).k; if (st.ph !== 'gap') k.add('KeyK');
    await keys(k); if (st.ph === 'glow' && !shotGlow) { shotGlow = true; await shot('32-glow'); } await wait(40);
  }
  await release(); }
await until("return s.blocked >= 5 && d.log.includes('block') && g.stage === 2 && !g.active", 'holding K as they throw blocks five pellets: clear');

// ---- 3.3 Maxwell lunch guard ----
await flyTo(await G('return g.chapter.stages[2].beacon'), 'd.intro === 2', 'over to Maxwell Food Centre and into its beacon', 60000); await card(2);
await until("return g.stage === 2 && g.meters.maxwell && g.meters.lunch", 'Maxwell lunch guard: the meter and the lunch-rush count are up');
{ const t0 = Date.now(); let downed = 0, shotP = false;
  while (Date.now() - t0 < 45000 && downed < 3) {
    const st = await G("const r = g.drones.filter((q) => q.tag === 'lunch' && q.state !== 'defeat').sort((a, b) => (b.state === 'attack') - (a.state === 'attack'))[0]; return { r: r ? [r.x, r.y, r.z, r.state] : null, dn: g.drones.filter((q) => q.tag === 'lunch' && q.state === 'defeat').length, hits: d.log.filter((e) => e === 'hit').length }");
    const h = await hero(), tgt = st.r ?? [-206, 8, 100], fl = Math.hypot(tgt[0] - h.x, tgt[2] - h.z);
    const k = steer(h, [tgt[0], 15, tgt[2]], 14).k; if (fl < 12) k.delete('KeyW'); if (fl < 8) k.add('KeyS');
    await keys(k);
    if (st.r) { const sr = steer(h, tgt, 0, true); if (Math.abs(sr.turn) < 0.4) await p.keyboard.press('KeyJ'); }
    if (st.r && st.r[3] === 'attack' && !shotP) { shotP = true; await shot('33-perched'); await readable('3.3 HUD'); }
    downed = Math.max(downed, st.hits); await wait(60);
  }
  await release(); ok(downed >= 3, `J knocks riders off Maxwell's roof (${downed} hits)`); }
ok(await G('return s.fill < 1 && !g.failed'), 'and the meter has not filled');
// the rest of the 90 s lunch rush, sped up (test-only): the clock moved on to 88 s, the riders kept off as before
await G('g.stageT = 88 * 60; for (const q of g.drones) if (q.tag === "lunch") g.damageDrone(q, 9, [])');
await until("return g.stage === 3 && !g.active && !g.failed", 'survive the lunch rush: clear', 8000); await shot('33-clear');

// ---- 3.4 The Pinnacle locker ----
await flyTo(await G('return g.chapter.stages[3].beacon'), 'd.intro === 3', 'up to the Pinnacle@Duxton and into its beacon', 60000); await card(3);
await until("return g.stage === 3 && s.doors.length === 3 && g.has('shield')", 'The Pinnacle locker: three doors, the shield still lent');
await wait(300); await shot('34-start'); await readable('3.4 HUD');
{ const t0 = Date.now(), seen = new Set();
  while (Date.now() - t0 < 90000 && !(await G('return s.end > 0 || g.won'))) {
    const c = await G('return { ...X.C.cues(g), glow: s.glow, back: !!(s.shots[0] && s.shots[0].back), label: d.goal.label }'), h = await hero();
    const k = steer(h, c.aim ?? [-227, 57, 160], 0, true).k; if (c.threat) k.add('KeyK');
    // hold the stand-off spot
    const so = await G('return X.C.STANDOFF'); if (Math.hypot(so[0] - h.x, so[2] - h.z) > 4) { const m = steer(h, so, 2).k; if (m.has('KeyW') && !c.aim) k.add('KeyW'); }
    await keys(k);
    if (c.open) { const sr = steer(h, c.aim, 0, true); if (Math.abs(sr.turn) < 0.4) await p.keyboard.press('KeyJ'); }
    for (const [key, v] of [['glow', c.glow > 0], ['bounce', c.back], ['open', c.open]]) if (v && !seen.has(key)) { seen.add(key); await shot(`34-${key}`); }
    await wait(40);
  }
  await release(); ok(seen.has('glow') && seen.has('bounce') && seen.has('open'), 'the cannon glowed, K bounced its bolt back, and the door opened'); }
await until("return s.end > 0 && d.goal.label.includes('Kaki')", 'all three doors emptied: Kaki pops out', 20000);
await wait(500); await shot('34-kaki'); await readable('3.4 end');
await until("return g.won", 'and the chapter is won', 10000);
await wait(2500); const res = await p.textContent('.sg-shell'); ok(res.includes('Chinatown is safe'), 'the results card: Chinatown is safe!'); await readable('results card'); await shot('35-results');
ok(await G('return !window.__ch3.err && window.__ch3.frames > 200'), `the drawer ran through all four stages without an error (${await G('return window.__ch3.err || "ok"')})`);

ok(errors.length === 0, `no page errors: ${errors.join(' | ')}`);
await b.close();
console.log(`skyline chapter 3 e2e: ${n} checks passed`);
