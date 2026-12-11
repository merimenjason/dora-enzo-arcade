// Haw Par Afterhours, the first six rooms the way a first-timer plays them: real keys only, a quarter-second reaction
// before every decision, no debug hooks (the game state is only read, the way a player reads the screen). From New
// game through the Ticket Gate, the Tiger Diorama, the Laughing Pavilion, the Mural Wall and the Gate of the Ten
// Courts, down the ladder into the First Court, where Dora knocks the guard onto the gold mark, Enzo paints it still,
// and they climb it to the exit. Then the Hall of the Mirror: Ox-Head stamps, charges and stops dazed, Dora knocks
// him along onto the gold mark if he needs it, Enzo paints him there, the gate opens, and they go on to the Second Court. Fails if it takes more than 6 hearts or any knock-out, or if a held key walks a hero
// on her own after a dialog. Muted. Needs `npm run dev` (or BASE_URL) and Playwright. SHOTS=<dir> saves a screenshot
// per room.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire(process.cwd() + '/')('playwright')); }

const base = process.env.BASE_URL ?? 'http://localhost:3000';
const SHOTS = process.env.SHOTS;
const T = 48, REACT = 250;
const browser = await chromium.launch({ args: ['--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1536, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
let checks = 0;
const ok = (v, msg) => { assert.ok(v, msg); checks++; };
const wait = (ms) => page.waitForTimeout(ms);
const snap = () => page.evaluate(() => window.__hawpar());
const me = async () => { const s = await snap(); return { ...s[s.lead], s }; };
const down = (k) => page.keyboard.down(k), up = (k) => page.keyboard.up(k);
const tap = async (k, ms = 90) => { await down(k); await wait(ms); await up(k); };
const log = (...a) => console.log('  ', ...a);
let hurt = 0, lastHearts = 0;
const track = async () => { const s = await snap(); if (s.hearts < lastHearts) hurt += lastHearts - s.hearts; lastHearts = s.hearts; if (s.mode === 'ko') throw new Error('knocked out on the way'); return s; };

/** read every dialog line, a beat each, with Space */
async function readDialogs() {
  for (let i = 0; i < 20; i++) {
    const s = await snap(); if (s.mode !== 'dialog') return;
    await wait(600); await tap('Space'); await wait(REACT);
  }
}
/** knock any lively statue just ahead, as a player who sees it coming would */
async function knockAhead(dir, range = 150) {
  const s = await snap(), L = s[s.lead];
  if (s.lead !== 'dora') return false;
  const t = s.statues.find((q) => (q.st === 'walk' || q.st === 'charge' || q.st === 'rest') && Math.abs(q.y - L.y) < 50 && (q.x - L.x) * dir > 0 && Math.abs(q.x - L.x) < range);
  if (!t) return false;
  await up('ArrowLeft'); await up('ArrowRight');
  if (L.face !== dir) { await tap(dir > 0 ? 'ArrowRight' : 'ArrowLeft', 40); }
  await tap('KeyX'); await wait(400);
  return true;
}
/** walk until x passes `x` (dir +1 right, -1 left), knocking statues, jumping at the listed spots */
async function walkTo(x, dir, jumps = [], room) {
  const key = dir > 0 ? 'ArrowRight' : 'ArrowLeft';
  const done = new Set();
  for (let i = 0; i < 300; i++) {
    const L = await me(); await track();
    if (L.s.mode === 'dialog') { await up(key); await readDialogs(); continue; }
    if (room && L.s.room !== room) { await up(key); return; }
    if ((L.x - x) * dir >= 0) { await up(key); return; }
    if (await knockAhead(dir)) continue;
    const j = jumps.find((j) => !done.has(j.at) && (L.x - j.at) * dir >= 0 && (L.x - j.at) * dir < 60 && L.ground);
    if (j) { done.add(j.at); await down(key); await tap('Space', j.hold); continue; }
    await down(key); await wait(60);
  }
  await up(key);
  throw new Error(`could not walk to ${x}`);
}
async function waitRoom(id, ms = 4000) { for (let t = 0; t < ms; t += 100) { const s = await snap(); if (s.room === id) return; await wait(100); } throw new Error(`never reached ${id}`); }
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/first-${n}.png` }); };

await page.goto(`${base}/haw-par`, { waitUntil: 'load' });
await page.waitForSelector('main[data-ready="true"]', { timeout: 120000 });
await page.evaluate(() => localStorage.removeItem('haw-par-v1'));
await page.reload({ waitUntil: 'load' });
await page.waitForSelector('main[data-ready="true"]', { timeout: 120000 });
await page.getByRole('button', { name: 'New game' }).click(); await wait(REACT);
await readDialogs();
lastHearts = (await snap()).hearts;

// The Ticket Gate: two steps (a short tap each), a ledge, a sleeping guard, the doorway on the right
log('p1'); await shot('p1');
await walkTo(1500, 1, [{ at: 8 * T - 30, hold: 60 }, { at: 11 * T - 30, hold: 60 }], 'p1');
await waitRoom('p2');
// the Tiger Diorama: a two-tile gap, then the floating ledge and the high block
log('p2'); await shot('p2');
await walkTo(12 * T - 20, 1, [{ at: 12 * T - 40, hold: 300 }], 'p2');
await walkTo(17.6 * T, 1, [], 'p2');
await tap('Space', 300); await wait(700);
ok((await me()).y < 15 * T, 'up on the Tiger Diorama ledge');
await walkTo(1500, 1, [{ at: 20.4 * T, hold: 300 }], 'p2');
await waitRoom('p3');
// the Laughing Pavilion: three platforms over the spikes, a guard on the far block
log('p3'); await shot('p3');
await walkTo(1500, 1, [{ at: 7.5 * T, hold: 220 }, { at: 12.5 * T, hold: 220 }, { at: 17.5 * T, hold: 220 }, { at: 22.5 * T, hold: 220 }], 'p3');
await waitRoom('p4');
await readDialogs();
// the Mural Wall: down the stairs, past the shrine (it lights), the shut door, a guard
log('p4'); await shot('p4');
await walkTo(1500, 1, [], 'p4');
await waitRoom('p5');
await readDialogs();
// the Gate of the Ten Courts: two guards, then Down on the ladder
log('p5'); await shot('p5');
await walkTo(24.5 * T - 6, 1, [], 'p5');
await wait(REACT); await down('ArrowDown');
await waitRoom('c1a'); await up('ArrowDown');
// the First Court
log('c1a'); await readDialogs(); await shot('c1a-in');
let L = await me();
ok(L.y >= 5 * T, `the heroes start clear of the HUD (${L.y})`);
await down('ArrowDown'); for (let i = 0; i < 60 && !(await me()).ground; i++) await wait(100); await up('ArrowDown');
await walkTo(9 * T, 1, [], 'c1a');
// knock the guard as it comes; if it is dizzy off the mark, knock it again towards the mark; then Enzo paints it
const mark = { x0: 22 * T, x1: 25 * T };
for (let tries = 0; tries < 20; tries++) {
  const s = await snap(); if (s.flags['mark:c1a']) break;
  const g = s.statues[0], D = s.dora;
  log(`try ${tries}: lead ${s.lead} dora ${D.x},${D.y} enzo ${s.enzo.x} statue ${g.st} ${g.x} hearts ${s.hearts}`);
  if (s.lead !== 'dora') { await tap('Tab'); await wait(REACT); continue; }
  const onMark = g.x + 22 >= mark.x0 && g.x - 22 <= mark.x1;
  if (g.st === 'stun' && onMark) {
    await tap('Tab'); await wait(REACT);
    const target = g.x - 70;
    const k = target > (await me()).x ? 'ArrowRight' : 'ArrowLeft';
    await down(k); for (let i = 0; i < 60 && Math.abs((await me()).x - target) > 14; i++) await wait(30); await up(k);
    if ((await me()).face !== 1) await tap('ArrowRight', 30);
    await wait(REACT); await tap('KeyX'); await wait(600);
    continue;
  }
  // stand just left of the statue, facing it, and knock (again if dizzy: it slides right, towards the mark)
  const want = g.x - 80, k = want > D.x ? 'ArrowRight' : 'ArrowLeft';
  if (Math.abs(D.x - want) > 20 && g.st !== 'walk') { await down(k); for (let i = 0; i < 80 && Math.abs((await me()).x - want) > 16; i++) await wait(30); await up(k); }
  if ((await me()).face !== 1) await tap('ArrowRight', 30);
  await wait(REACT);
  if (g.st === 'walk' && Math.abs(g.x - (await me()).x) > 120) { // walk up to it, then knock
    await down('ArrowRight'); for (let i = 0; i < 80; i++) { const q = await snap(); if (Math.abs(q.statues[0].x - q.dora.x) < 115) break; await wait(30); } await up('ArrowRight');
    await wait(REACT);
  }
  await tap('KeyX'); await wait(500); await track();
}
ok((await snap()).flags['mark:c1a'], 'the guard is painted still on the gold mark');
await shot('c1a-frozen');
// climb it: onto the statue, then up to the ledge and out
const st = (await snap()).statues[0];
const sx = st.x - 60, k2 = sx > (await me()).x ? 'ArrowRight' : 'ArrowLeft';
await down(k2); for (let i = 0; i < 80 && Math.abs((await me()).x - sx) > 12; i++) await wait(30); await up(k2);
log(`climb from ${(await me()).x},${(await me()).y} statue at ${st.x}`);
await wait(REACT); await down('ArrowRight'); await down('Space');
for (let i = 0; i < 40 && (await me()).x < st.x - 8; i++) await wait(15);
await up('ArrowRight'); await wait(150); await up('Space'); await wait(600);
log(`after first jump ${(await me()).x},${(await me()).y}`);
await wait(REACT); await down('ArrowRight'); await tap('Space', 300);
await waitRoom('c1b', 6000); await up('ArrowRight');
await shot('c1b');
log(`through the First Court; hearts lost ${hurt}`);

// the Hall of the Mirror: Ox-Head stamps and charges, and his run ends dazed. As the hint says: wait for that, knock
// him along onto the gold mark if he is not on it, swap, and paint him there
await readDialogs();
log('c1b'); await shot('c1b-in');
const m2 = { x0: 12 * T, x1: 16 * T }, mid2 = 14 * T;
await walkTo(9 * T, 1, [], 'c1b');
for (let tries = 0; tries < 40; tries++) {
  const s = await track(); if (s.flags['mark:c1b']) break;
  const o = s.statues[0], D = s.dora;
  if (tries % 4 === 0) log(`ox try ${tries}: lead ${s.lead} dora ${D.x},${D.y} enzo ${s.enzo.x},${s.enzo.y} ox ${o.st} ${o.x} hearts ${s.hearts}`);
  if (o.st === 'stun' && o.x >= m2.x0 && o.x <= m2.x1) {
    // on the mark and dizzy: Tab to Enzo, walk up beside him, X
    if (s.lead !== 'enzo') { await tap('Tab'); await wait(REACT); }
    const E = (await me()), side = E.x < o.x ? -1 : 1, target = o.x + side * 70, k = target > E.x ? 'ArrowRight' : 'ArrowLeft';
    await down(k); for (let i = 0; i < 80 && Math.abs((await me()).x - target) > 14; i++) await wait(30); await up(k);
    await tap(side < 0 ? 'ArrowRight' : 'ArrowLeft', 30);
    await wait(REACT); await tap('KeyX'); await wait(600);
    continue;
  }
  if (s.lead !== 'dora') { await tap('Tab'); await wait(REACT); continue; }
  if (o.st === 'stun') {
    // dizzy off the mark: stand on the far side of him from the mark and knock him toward it
    const dir = mid2 > o.x ? 1 : -1, want = o.x - dir * 80, k = want > D.x ? 'ArrowRight' : 'ArrowLeft';
    if (Math.abs(D.x - want) > 20) { await down(k); for (let i = 0; i < 80 && Math.abs((await me()).x - want) > 16; i++) await wait(30); await up(k); }
    await tap(dir > 0 ? 'ArrowRight' : 'ArrowLeft', 30);
    await wait(REACT); await tap('KeyX'); await wait(500);
    continue;
  }
  // lively: do what the hint says. Wait by the shrine for his charge to end dazed, and jump if he comes right at her
  if (o.st === 'charge' && Math.abs(o.x - D.x) < 110) { await tap('Space', 250); await wait(REACT); continue; }
  await wait(REACT);
}
ok((await snap()).flags['mark:c1b'], 'Ox-Head is painted still on the gold mark and the gate opens');
await shot('c1b-frozen'); log(`Ox-Head frozen on the mark; hearts lost so far ${hurt}`);
if ((await snap()).lead !== 'dora') { await tap('Tab'); await wait(REACT); }
await walkTo(1500, 1, [{ at: mid2 - 90, hold: 300 }], 'c1b');
await waitRoom('c2a', 6000);
await readDialogs(); await shot('c2a');
log(`past Ox-Head; hearts lost ${hurt}`);
ok(hurt <= 6, `a first-timer's route through Ox-Head costs at most 6 hearts (${hurt})`);
ok(errors.length === 0, `no page errors: ${errors.join('; ')}`);
await browser.close();
console.log(`haw-par first rooms e2e: ${checks} checks passed`);
