// Skyline Guardians, chapter 9: Wheels up, in the browser, muted (packet C-changi): each stage's one new idea played with
// real keys (W/S fly, C land, J blast), the goal line read off the page, the text checked for contrast, and the results
// card read: "Chapter 10: coming soon", never "the end". The chapter is not live yet (lib/skyline-chapters.ts LIVE):
// packet U's test hook `window.__skyline().playChapter(9, s)` starts it anyway. Each stage is started that way, flown
// into its beacon, and its stage card closed with Space. The chapter's drawer (lib/skyline-chapter-changi-scene.ts) is
// also built on a bare root, to check its node names and what each stage shows. Needs `npm run dev` (or BASE_URL) and
// Playwright. SHOTS=<dir> saves a screenshot at each step.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? process.cwd() + '/')('playwright')); }
const base = process.env.BASE_URL ?? 'http://localhost:3000', SHOTS = process.env.SHOTS, gpu = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : [];
const b = await chromium.launch({ args: ['--mute-audio', ...gpu] }), p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), errors = []; let n = 0;
const ok = (v, m) => { assert.ok(v, m); n++; }, wait = (ms) => p.waitForTimeout(ms), shot = (f) => (SHOTS ? p.screenshot({ path: `${SHOTS}/skyline-changi-${f}.png` }) : null);
p.on('pageerror', (e) => errors.push(String(e.stack).slice(0, 600))); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
// g: the game; C: the chapter's module (changiOf and its numbers); S: the chapter's state
const pre = 'const d = window.__skyline(), g = d.game, C = window.__changi, S = C && g ? C.changiOf(g) : null;';
const G = (js) => p.evaluate(`(() => { ${pre} ${js} })()`);
const until = (js, m, timeout = 10000) => p.waitForFunction(`(() => { ${pre} ${js} })()`, null, { timeout, polling: 30 }).then(() => ok(true, m), async () => { throw new Error(`timed out: ${m}; ${JSON.stringify(await G("return { hero: [g.hero.x, g.hero.y, g.hero.z, g.hero.yaw, g.hero.state, g.hero.pad], stage: g.stage, active: g.active, t: g.t, line: document.querySelector('.sg-goal')?.textContent, hop: S?.hop, boss: S?.boss && { ...S.boss, valves: undefined }, screen: d.screen, intro: d.intro }"))}`); });
const line = (sub, m, timeout) => until(`return document.querySelector('.sg-goal')?.textContent.includes(${JSON.stringify(sub)})`, m, timeout);
const place = (x, y, z, yaw) => G(`Object.assign(g.hero, { x: ${x}, y: ${y}, z: ${z}, yaw: ${yaw}, vx: 0, vy: 0, vz: 0, state: 'fly', t: 0, pad: null, left: null }); g.invuln = 0; g.hp = g.maxHp`);
/** the yaw that faces (x, z) from the hero (forward is -sin, -cos) */
const face = (x, z) => `Math.atan2(-(${x} - g.hero.x), -(${z} - g.hero.z))`;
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
/** frames drawn in a second (requestAnimationFrame), for the notes: inside Jewel runs near 50 */
const fps = () => p.evaluate(() => new Promise((res) => { let k = 0; const t0 = performance.now(); const f = () => { k++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res(Math.round(k / 2)); }; requestAnimationFrame(f); }));
/** start chapter 9 at stage s through the page (the opening card first, for stage 1), put her at its beacon, and close the
 *  stage card with Space; C is the chapter's module, imported from the very URL the page loaded it from (Vite adds a
 *  version query), so it is the same instance and changiOf(g) finds the page's game */
const begin = async (s) => {
  await p.evaluate(async () => { const u = performance.getEntriesByType('resource').map((e) => e.name).find((n) => n.includes('/lib/skyline-chapter-changi.ts')); window.__changi = await import(u ?? '/lib/skyline-chapter-changi.ts'); });
  await G(`d.playChapter(9, ${s})`); await until(`return g.chapter?.id === 'changi' && g.stage === ${s}`, `the page starts chapter 9 at stage ${s + 1}`);
  if (s === 0) {
    await until('return d.intro === 99', 'on the chapter card'); await readable('chapter card'); await shot('0-chapter-card');
    ok(await p.evaluate(() => document.body.innerText.includes('Then: wheels up.')), "the chapter card has Kaki's order: 1 × Rain Vortex, bottled. Then: wheels up.");
    await p.keyboard.press('Space'); await until('return d.intro === -1', 'Space flies');
  }
  const [x, y, z] = await G('return g.chapter.stages[g.stage].beacon'); await place(x, y - 1, z + 3, 0);
  await until(`return d.intro === ${s} && !!document.querySelector('.sg-new')`, `in the beacon: stage ${s + 1}'s card, with its New: line`);
  await readable(`stage ${s + 1} card`); await shot(`${s + 1}-stage-card`);
  await p.keyboard.press('Space'); await until('return d.intro === -1 && g.active', 'Space starts it');
};

await p.goto(`${base}/skyline?seed=7`); await p.waitForSelector('main[data-ready="true"]', { timeout: 90000 });
await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('skyline')) localStorage.removeItem(k); });

// ---- 9.1 Real deliveries: blast only the red-tagged riders; a green bag says "Sorry ah, wrong order!" ----
await begin(0); ok(await G('return C.changiOf(g) !== null'), 'the page runs chapter 9, stage 1, with the chapter\'s own state');
await line('Only the red-tagged ones', 'the line says "Only the red-tagged ones"');
ok(await G("return g.drones.filter((q) => q.tag === 'friend').length >= 4 && g.drones.filter((q) => q.tag === 'rider').length === 3"), 'riders fly among the real deliveries');
ok(await G('return !!document.querySelector(".sg-meter[data-meter=riders]")'), 'the riders meter shows in the goal box');
await G(`const q = g.drones.find((q) => q.tag === 'rider'); Object.assign(g.hero, { x: q.x + 12, y: q.y - 1, z: q.z, vx: 0, vy: 0, vz: 0 }); g.hero.yaw = ${face('q.x', 'q.z')}`);
await wait(300); await readable('lagoon HUD'); await shot('1-lagoon');
for (let k = 0; k < 30 && (await G('return S.downed < 1')); k++) {
  await G(`const q = g.drones.find((q) => q.tag === 'rider' && q.state !== 'defeat'); if (q) { Object.assign(g.hero, { x: q.x + 12, y: q.y - 1, z: q.z, vx: 0, vy: 0, vz: 0 }); g.hero.yaw = ${face('q.x', 'q.z')}; g.invuln = 60; }`);
  await p.keyboard.press('j'); await wait(200);
}
ok(await G('return S.downed >= 1 && g.meters.riders.v >= 1'), 'J blasts a red-tagged rider down');
// a real delivery dead ahead, close, no rider near the view: a blast hits it, and it says sorry
for (let k = 0; k < 20 && (await G('return S.wrong < 1')); k++) {
  await G(`const q = g.drones.find((q) => q.tag === 'friend'); Object.assign(g.hero, { x: q.x, y: q.y - 1, z: q.z + 5, vx: 0, vy: 0, vz: 0 }); g.hero.yaw = ${face('q.x', 'q.z')}; g.invuln = 60;`);
  await p.keyboard.press('j'); await wait(120);
}
await until("return S.wrong >= 1 && [...document.querySelectorAll('.sg-pop')].some((e) => e.textContent.startsWith('Sorry ah, wrong order!'))", 'a green-bag delivery hit says "Sorry ah, wrong order!"');
ok(await G("return g.drones.filter((q) => q.tag === 'friend' && q.state !== 'defeat').length >= 4"), 'and flies on'); await shot('1-wrong-order');
await G('S.downed = C.delivery(g).riders - 1; S.sent = C.delivery(g).riders');
for (let k = 0; k < 40 && (await G('return g.stage === 0')); k++) {
  await G(`const q = g.drones.find((q) => q.tag === 'rider' && q.state !== 'defeat'); if (q) { Object.assign(g.hero, { x: q.x + 12, y: q.y - 1, z: q.z, vx: 0, vy: 0, vz: 0 }); g.hero.yaw = ${face('q.x', 'q.z')}; g.invuln = 60; }`);
  await p.keyboard.press('j'); await wait(200);
}
await until('return g.stage === 1', 'the last rider down: stage 1 clear');

// ---- 9.2 Next stop: Changi Airport: land on the MRT pad, stay on the platform, ride, step out ----
await begin(1); await line('Land on the MRT pad', 'the line says "Land on the MRT pad"');
await place('C.MARINE.x', 'C.MARINE.y + 6', 'C.MARINE.z', 0); await line('Hold C to land on the MRT pad', 'over the station: the line says hold C');
await p.keyboard.down('c'); await until("return g.hero.state === 'stand' && g.hero.pad === C.MARINE.id", 'C lands her on Marine Parade station', 8000); await p.keyboard.up('c');
await until("return S.hop?.phase === 'card'", 'the ride opens: Changi Airport only'); await line('doors closing', 'the line says the doors are closing: stay on the platform');
ok(await G('return C.rides(g).join() === C.CHANGI.id'), 'it offers only Changi Airport'); await readable('MRT platform HUD'); await shot('2-platform');
await until("return S.hop?.phase === 'ride'", 'staying put, the train leaves', 5000); await line('On the MRT: next station, Changi Airport', 'on the train: the line says next station, Changi Airport');
await p.keyboard.down('w'); await wait(400); await p.keyboard.up('w'); ok(await G("return g.hero.state === 'stand'"), 'W on the train takes nothing off');
await shot('2-on-the-train');
await until('return g.stage === 2 && g.hero.pad === C.CHANGI.id', 'the train arrives: she steps out at Changi Airport, stage 2 clear', 8000);

// ---- 9.3 Into Jewel: over the glass, down through the gold ring, land on Canopy Park ----
await begin(2); await line('Fly up over Jewel and down through the hole', 'the line says fly up over Jewel and down through the hole');
await place('C.JEWEL.x - 60', 'C.JEWEL.ry + 6', 'C.JEWEL.z', '-Math.PI / 2'); await wait(400); await readable('Jewel HUD'); await shot('3-over-jewel');
await p.keyboard.down('w'); await until('return Math.hypot(g.hero.x - C.JEWEL.x, g.hero.z - C.JEWEL.z) < 4', 'W flies her over the glass to the oculus', 12000); await p.keyboard.up('w');
await line('Fly down through the hole', 'over the gold ring: the line says fly down through the hole');
await p.keyboard.down('c'); await until('return S.inside', 'C takes her down through the oculus, inside Jewel', 8000); await p.keyboard.up('c');
await line('Canopy Park', 'inside: the line says land on Canopy Park'); await shot('3-inside-jewel');
const inside = await fps(); console.log(`  inside Jewel: ${inside} fps`);
await place('C.CANOPY.x', 'C.CANOPY.y + 5', 'C.CANOPY.z', 'Math.PI / 2');
await p.keyboard.down('c'); await until('return g.stage === 3', 'C lands her on Canopy Park: stage 3 clear', 8000); await p.keyboard.up('c');

// ---- 9.4 Vortex bottler: the pull, the glowing valves, the gulp, Kaki's cab ----
await begin(3); await until("return S.boss && S.boss.state === 'valves'", 'Kaki docks into the bottler', 8000);
await line('Fly against the pull and blast the valves', 'the line says "Fly against the pull and blast the valves"');
await G('S.boss.cd = 1e9'); await place('C.JEWEL.x + 22', 21, 'C.JEWEL.z', 'Math.PI / 2');
const x0 = await G('return g.hero.x'); await wait(1000); const x1 = await G('return g.hero.x');
ok(x1 < x0 - 0.8, `the funnel pulls her towards it (${(x0 - x1).toFixed(2)} m in a second, keys off)`);
await p.keyboard.down('s'); await wait(800); await p.keyboard.up('s'); ok((await G('return g.hero.x')) > x1, 'S flies her back against the pull');
await readable('bottler HUD'); await shot('4-bottler');
const v0 = await G('return S.boss.lit');
for (let k = 0; k < 40 && (await G(`return !S.boss.valves[${v0}].shut`)); k++) {
  await G('const v = S.boss.valves[S.boss.lit]; if (v) { const a = Math.atan2(v.at[2] - C.JEWEL.z, v.at[0] - C.JEWEL.x); Object.assign(g.hero, { x: C.JEWEL.x + Math.cos(a) * 16, y: 14.3, z: C.JEWEL.z + Math.sin(a) * 16, vx: 0, vy: 0, vz: 0 }); g.hero.yaw = ' + face('v.at[0]', 'v.at[2]') + '; g.invuln = 60; S.boss.litT = 0; }');
  await p.keyboard.press('j'); await wait(180);
}
ok(await G(`return S.boss.valves[${v0}].shut && g.meters.valves.v === 1`), 'J on the glowing valve shuts it');
// the gulp: the funnel winds up, the line says fly away, and S does
await G('S.boss.cd = 1'); await place('C.JEWEL.x + 22', 21, 'C.JEWEL.z', 'Math.PI / 2');
await line('Red funnel: a big gulp is coming! Fly away from it', 'the funnel winds up: the line says fly away'); await readable('gulp warning'); await shot('4-gulp-warning');
await p.keyboard.down('s'); await until("return S.boss.gulp === 'calm'", 'S holds her clear through the gulp', 10000); await p.keyboard.up('s');
ok(await G('return g.hp === g.maxHp'), 'and the funnel never gulps her');
// every valve shut: Kaki's cab
await G("S.boss.cd = 1e9; for (const v of S.boss.valves) { const q = g.drones.find((q) => q.id === v.id); if (q && !v.shut) { q.hp = 0; q.state = 'defeat'; q.t = 0; } }");
await until("return S.boss.state === 'cab'", 'every valve shut: the cab opens', 6000); await line("Blast Kaki's cab", "the line says blast Kaki's cab");
await G('S.boss.half = true; const q = g.drones.find((q) => q.tag === "cab"); q.hp = 1; S.boss.hp = 1');
for (let k = 0; k < 30 && (await G("return S.boss.state === 'cab'")); k++) {
  await G('Object.assign(g.hero, { x: C.CAB_AT[0] + 14, y: C.CAB_AT[1], z: C.CAB_AT[2], vx: 0, vy: 0, vz: 0 }); g.hero.yaw = ' + face('C.CAB_AT[0]', 'C.CAB_AT[2]') + '; g.invuln = 60');
  await p.keyboard.press('j'); await wait(200);
}
await until("return S.boss.state === 'down'", 'J on the cab beats the bottler'); await line('The Rain Vortex pours again', 'the line says the Rain Vortex pours again');
await G('Object.assign(g.hero, { x: C.JEWEL.x + 26, y: 22, z: C.JEWEL.z + 10 }); g.hero.yaw = ' + face('C.JEWEL.x', 'C.JEWEL.z'));
await wait(900); await shot('4-ending-kaki-pops-out');
await until('return g.won', 'chapter 9 is won', 10000);
await until("return !!document.querySelector('.sg-panel-results')", 'the results card shows (held 9 s while the jet leaves)', 16000); await wait(400);
const res = await p.evaluate(() => document.querySelector('.sg-panel-results').innerText);
ok(res.includes('Chapter 10: coming soon') && (res.includes('Order rescheduled') || res.includes('soon lah')), `the results card says Chapter 10 is coming soon (${res.replace(/\s+/g, ' ').slice(0, 160)})`);
ok(!/the end\b|finale/i.test(await p.evaluate(() => document.body.innerText)), 'nothing on the page calls it the end');
await readable('results card'); await shot('5-results');

// ---- the drawer, on a bare root of its own: its node names, and what each stage shows ----
{ const r = await p.evaluate(async () => {
    const su = performance.getEntriesByType('resource').map((e) => e.name).find((n) => n.includes('/lib/skyline-chapter-changi-scene.ts'));
    const { SCENE } = await import(su ?? '/lib/skyline-chapter-changi-scene.ts'), g = window.__skyline().game, C = window.__changi;
    const root = { children: [], add(...o) { this.children.push(...o); } }, scene = { traverse() {} };
    const dr = SCENE.create({ scene, root, model: () => null }), names = new Set(); for (const c of root.children) c.traverse((o) => o.name && names.add(o.name));
    const seen = [], I = { mx: 0, sx: 0, up: false, down: false, boost: false, turn: 0, look: 0, fire: false, swap: false, shield: false, tractor: false, pods: false, dash: false };
    for (let s = 0; s < 4; s++) {
      g.won = false; g.failed = null; g.begin(s, true); for (let k = 0; k < 130; k++) g.step(I);
      dr.frame(g, 1 / 60); seen.push([...new Set(root.children.filter((o) => o.visible).map((o) => o.name || o.type))].join(','));
    }
    // the ending: the bottler down, Kaki out, the cargo jet on the runway
    const B = C.changiOf(g).boss; B.state = 'down'; B.t = 0; for (let k = 0; k < 90; k++) dr.frame(g, 1 / 30);
    const end = root.children.filter((o) => o.visible).map((o) => o.name).join(','), jet = root.children.find((o) => o.name === 'cargo-jet');
    dr.dispose(); return { id: SCENE.id, names: [...names], seen, end, jetX: jet.position.x };
  });
  ok(r.id === 'changi' && ['kaki', 'rig-bottler', 'cargo-jet', 'oculus-ring', 'delivery-bag', 'rider-tag', 'suction-streaks', 'kaki-courier'].every((x) => r.names.includes(x)), `the drawer's placeholders carry the art's node names (${r.names.join(', ')})`);
  ok(r.seen[0] === 'delivery-bag,rider-tag' && r.seen[1] === 'kaki-courier' && r.seen[2] === 'oculus-ring' && r.seen[3].includes('rig-bottler') && r.seen[3].includes('valve-glow') && r.seen[3].includes('suction-streaks'), `each stage draws its own set pieces (${r.seen.join(' | ')})`);
  ok(r.end.includes('kaki') && r.end.includes('cargo-jet') && r.jetX > 1150, `the ending: Kaki out and the cargo jet on the runway (${r.end})`); }

ok(errors.length === 0, `no page errors: ${errors.join(' | ')}`);
console.log(`skyline chapter 9 (changi) e2e: ${n} checks passed; inside Jewel ${inside} fps`);
await b.close();
