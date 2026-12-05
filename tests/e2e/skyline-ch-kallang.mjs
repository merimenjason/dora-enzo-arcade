// Skyline Guardians, chapter 5: Match day, in the browser, muted (packet C-kallang): every stage played with real keys.
// Needs `npm run dev` (or BASE_URL) and Playwright.
//
// Chapter 5 is not in LIVE, so the test starts it with the page's hook `window.__skyline().playChapter(5)` (packet U), and
// loads the chapter module from the dev server only to read its places (HOOPS, HAUL, ROOF). Every card is checked for
// readable text. Each stage is begun as flying into its beacon does (its stage card and "New:" line are checked, then
// Space flies), the hero is put near the thing to do (as tests/e2e/skyline.mjs does), and the stage's one action is done
// with real keys: W through the race's hoops, U then J at the haulers, C onto the moving capsule and Space off it, C down
// through the stadium's open roof and J at the crawler. Fails on any page error.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? process.cwd() + '/')('playwright')); }
const base = process.env.BASE_URL ?? 'http://localhost:3000', SHOTS = process.env.SHOTS, gpu = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : [];
const b = await chromium.launch({ args: ['--mute-audio', ...gpu] }), p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), errors = []; let n = 0;
const ok = (v, m) => { assert.ok(v, m); n++; }, wait = (ms) => p.waitForTimeout(ms), shot = (f) => (SHOTS ? p.screenshot({ path: `${SHOTS}/skyline-ch-kallang-${f}.png` }) : null);
p.on('pageerror', (e) => errors.push(String(e.stack ?? e))); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const G = (js) => p.evaluate(`(() => { const d = window.__skyline(), g = d.game, K = window.__kallang; ${js} })()`);
const until = (js, m, timeout = 10000) => p.waitForFunction(`(() => { const d = window.__skyline(), g = d.game, K = window.__kallang; ${js} })()`, null, { timeout, polling: 30 }).then(() => ok(true, m), () => { throw new Error(`timed out: ${m}`); });
const hold = async (k, ms) => { await p.keyboard.down(k); await wait(ms); await p.keyboard.up(k); };
const line = (sub, m) => until(`return document.querySelector('.sg-goal')?.textContent.includes(${JSON.stringify(sub)})`, m);
const place = (x, y, z, yaw) => G(`Object.assign(g.hero, { x: ${x}, y: ${y}, z: ${z}, yaw: ${yaw ?? 'g.hero.yaw'}, vx: 0, vy: 0, vz: 0, state: 'fly', t: 0, pad: null, left: null }); g.invuln = 0`);
const face = (x, z) => G(`g.hero.yaw = Math.atan2(-(${x} - g.hero.x), -(${z} - g.hero.z))`);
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
  ok(await G(`return g.stage === ${s} && !g.active`), `stage ${s + 1}'s beacon is up`);
  const [bx, by, bz] = await G('return g.stageDef.beacon'); await place(bx + 14, by - 1, bz); await face(bx, bz);
  await p.keyboard.down('KeyW'); await until(`return d.intro === ${s}`, `W into the beacon: stage ${s + 1}'s card opens`); await p.keyboard.up('KeyW');
  const idea = await G(`return g.chapter.stages[${s}].idea`);
  await until(`return document.querySelector('.sg-new')?.textContent.includes(${JSON.stringify(idea)})`, `its New: line reads "${idea}"`);
  await readable(`stage ${s + 1} card`); await shot(`card-${s + 1}`);
  await p.keyboard.press('Space'); await until('return d.intro === -1', 'Space flies'); await wait(120);
};

await p.goto(`${base}/skyline?seed=7`); await p.waitForSelector('main[data-ready="true"]', { timeout: 90000 });
await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('skyline')) localStorage.removeItem(k); });
await p.reload(); await p.waitForSelector('main[data-ready="true"]', { timeout: 90000 });
// chapter 5 through the page's own hook: its card first, with Kaki's order
await G('d.playChapter(5, 0)'); await until('return g.chapter?.id === "kallang" && d.intro === 99', 'playChapter(5) opens chapter 5\'s card');
await p.evaluate(async () => { window.__kallang = await import('/lib/skyline-chapter-kallang.ts'); });
await until("return document.body.textContent.includes('1 × match ball')", 'the card carries Kaki\'s order: the match ball');
await readable('chapter card'); await shot('0-card');
await p.keyboard.press('Space'); await until('return d.intro === -1', 'Space flies');
ok(await G('return g.hero.pad === "stadium-mrt"'), 'standing on Stadium station');
await line('Fly into the beacon to start Stage 1: Basin race', 'the goal line: the first beacon');
await readable('station HUD'); await shot('0-station');

// ---- 5.1 Basin race: W through every hoop, in order ----
await stage(0); await line('Hoop 1 of 8', 'the race: "Hoop 1 of 8 … You 1st"'); await readable('race HUD'); await shot('1-race');
for (let i = 0; i < 8; i++) {
  const [x, y, z] = await G(`return K.HOOPS[${i}]`), [px, pz] = await G(`const h = K.HOOPS[${i}], q = K.HOOPS[${i > 0 ? i - 1 : 7}]; const L = Math.hypot(h[0] - q[0], h[2] - q[2]); return [h[0] - (h[0] - q[0]) / L * 12, h[2] - (h[2] - q[2]) / L * 12]`);
  await place(px, y - 1, pz); await face(x, z);
  await hold('KeyW', 1100);
  await until(`return K.view(g).hoop > ${i} || g.stage > 0`, `W flies through hoop ${i + 1}`);
}
await until('return g.stage === 1 && !g.active', 'the race is won: stage 2\'s beacon is up');

// ---- 5.2 Armoured haulers: U cracks them, J downs them ----
await stage(1); await until('return g.has("pods") && g.drones.filter((q) => q.tag === "hauler").length === 4', 'four armoured haulers, and the rockets are lent');
ok(await G('return !!document.querySelector(\'.sg-verbs span.lent[data-verb="pods"]\')'), 'the rockets tile carries the Lent badge');
await line('tap U', 'the line says to tap U');
const H = await G('return [K.HAUL.x, K.HAUL.y, K.HAUL.z]'); await place(H[0] + 30, H[1] - 1, H[2]); await face(H[0], H[2]); await readable('haulers HUD'); await shot('2-haulers');
await p.keyboard.press('KeyJ'); await until('return g.drones.every((q) => q.armour)', 'a blast clangs off');
await p.keyboard.press('KeyU'); await until('return g.drones.some((q) => q.tag === "hauler" && !q.armour)', 'one tap of U cracks their shells', 6000);
for (let k = 0; k < 80 && (await G('return g.stage === 1 && g.active')); k++) {
  await G(`const q = g.drones.filter((d) => d.tag === 'hauler' && d.state !== 'defeat').sort((a, b) => (a.armour ? 1 : 0) - (b.armour ? 1 : 0))[0]; if (q) { g.hero.yaw = Math.atan2(-(q.x - g.hero.x), -(q.z - g.hero.z)); }`);
  const label = await G('return g.goal().label');
  await p.keyboard.press(label.includes('tap U') ? 'KeyU' : 'KeyJ'); await wait(220);
}
await until('return g.stage === 2 && !g.active', 'every hauler down: stage 3\'s beacon is up');

// ---- 5.3 Capsule hop: C onto the moving capsule, Space off, C onto the terminal ----
await stage(2); await line('marked capsule', 'the line points to the marked capsule');
{ const [x, y, z] = await G('const c = g.padOf("flyer-capsule"); return [c.x, c.y, c.z]'); await place(x, y + 3, z); }
await line('Hold C to land on the capsule', 'over it: "Hold C to land on the capsule\'s roof"'); await readable('capsule HUD'); await shot('3-capsule');
await p.keyboard.down('KeyC'); await until('return g.hero.state === "stand" && g.hero.pad === "flyer-capsule" && g.carrying', 'C lands on the moving capsule: the engineer climbs on'); await p.keyboard.up('KeyC');
const y0 = await G('return g.hero.y'); await wait(1500); ok((await G('return g.hero.y')) > y0 + 0.5, 'standing, the hero rides up with the wheel');
await line('Flyer terminal', 'then the line points to the terminal');
await hold('Space', 400); await until('return g.hero.state === "fly"', 'Space takes off');
{ const [x, y, z] = await G('const t = g.padOf("flyer"); return [t.x, t.y, t.z]'); await place(x, y + 3, z); }
await p.keyboard.down('KeyC'); await until('return g.stage === 3 && !g.active', 'C lands on the terminal: the engineer is home'); await p.keyboard.up('KeyC');

// ---- 5.4 the roof-crawler: wait for the gap, C down through it, J at the crawler ----
await stage(3); await line('The roof opens in', 'shut: "The roof opens in … wait by the gold ring"');
ok(await G('return !!document.querySelector(\'.sg-meter[data-meter="crawler"]\')'), 'the crawler\'s meter shows');
await place(265, 34, -215); await G('g.stageT = K.ROOF.first * 60 - 10'); await line('The roof is opening: fly in!', 'it opens: "The roof is opening: fly in!"'); await shot('4-gap');
await p.keyboard.down('KeyC'); await until('return K.inBowl(g.hero.x, g.hero.y + 1, g.hero.z) && g.hero.y < 16', 'C drops through the gap into the bowl'); await p.keyboard.up('KeyC');
await line('Blast the crawler', 'inside: "Blast the crawler"'); await readable('boss HUD'); await shot('5-inside');
await G('const c = K.view(g).crawler; c.hp = 3; g.stageT = K.ROOF.first * 60 + 30');
for (let k = 0; k < 40 && !(await G('return g.won')); k++) { await G('const c = K.view(g).crawler; g.hero.yaw = Math.atan2(-(c.x - g.hero.x), -(c.z - g.hero.z)); if (g.stageT > K.ROOF.first * 60 + 400) g.stageT = K.ROOF.first * 60 + 30'); await p.keyboard.press('KeyJ'); await wait(250); }
await until('return g.won', 'J at the open crawler beats it'); await line('Kallang is safe!', 'the line: "Kallang is safe!"'); await shot('6-won');
ok(await G('return g.solids.some((s) => s.k === "dome" && s.x === 265)'), 'and the stadium is solid again');
await until("return d.screen === 'results'", 'the results card', 20000);
await until("return document.body.textContent.includes('Order failed.')", 'with Kaki\'s "Order failed."');
await readable('results card'); await shot('7-results');

ok(errors.length === 0, `no page errors: ${errors.join(' | ')}`);
await b.close();
console.log(`skyline chapter 5 (kallang) e2e: ${n} checks passed`);
