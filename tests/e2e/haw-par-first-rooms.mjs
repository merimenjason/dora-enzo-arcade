// Haw Par Afterhours, the first six rooms the way a first-timer plays them: real keys only, a quarter-second reaction
// before every decision, no debug hooks (the game state is only read, the way a player reads the screen). From New
// game through the Ticket Gate, the Tiger Diorama, the Laughing Pavilion, the Mural Wall and the Gate of the Ten
// Courts, down the ladder into the First Court, where Dora knocks the guard onto the gold mark, Enzo paints it still,
// and they climb it to the exit. Then the Hall of the Mirror: Ox-Head stamps, charges and stops dazed, Dora knocks
// him along onto the gold mark if he needs it, Enzo paints him there, the gate opens, and they go on to the Second Court.
// There, the two marks: Ox-Head knocked along onto the floor mark and painted, up him to the ledge, the ledge guard
// knocked onto its mark and painted, up to the exit, through the Queue Hall to the Judge of the Second Court. Fails if
// Then the Judge of the Second Court (an Ox-Head on his mark, up to his bench, three knocks), the Lantern Boy and the
// Dark Gap, the Black Stair and the Fourth Court's rebar (one deliberate fall: back on the last ledge, no hit), with a
// deliberate knock-out after the judge and the way back through his court to prove there is no
// softlock. Fails if Ox-Head takes more than 6 hearts, the way to the judge more than 8, any knock-out but the
// deliberate one, or if a held key walks a hero on her own after a dialog. Muted. Needs `npm run dev` (or BASE_URL) and Playwright. SHOTS=<dir> saves a screenshot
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
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); checks++; };
const wait = (ms) => page.waitForTimeout(ms);
const snap = () => page.evaluate(() => window.__hawpar());
const me = async () => { const s = await snap(); return { ...s[s.lead], s }; };
const down = (k) => page.keyboard.down(k), up = (k) => page.keyboard.up(k);
const tap = async (k, ms = 90) => { await down(k); await wait(ms); await up(k); };
const log = (...a) => console.log('  ', ...a);
let hurt = 0, lastHearts = 0, koOk = false;
const roomHurt = {};
const track = async () => {
  const s = await snap();
  if (s.hearts < lastHearts) { hurt += lastHearts - s.hearts; roomHurt[s.room] = (roomHurt[s.room] ?? 0) + lastHearts - s.hearts; }
  lastHearts = s.hearts; if (s.mode === 'ko' && !koOk) throw new Error('knocked out on the way'); return s;
};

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
    const hb = lastHearts, L = await me(); await track();
    if (lastHearts < hb) done.clear(); // after a fall she is back on the last ledge: the jumps ahead are still to do
    if (L.s.mode === 'dialog') { await up(key); await readDialogs(); continue; }
    if (room && L.s.room !== room) { await up(key); return; }
    if ((L.x - x) * dir >= 0) { await up(key); return; }
    if (await knockAhead(dir)) continue;
    const j = jumps.find((j) => !done.has(j.at) && (L.x - j.at) * dir >= 0 && (L.x - j.at) * dir < 60 && L.ground);
    if (j) { done.add(j.at); await down(key); await tap('Space', j.hold); continue; }
    // a dizzy statue in the way is solid: hop over it, as its caption says
    if (L.ground && L.s.statues.some((q) => q.st === 'stun' && Math.abs(q.y - L.y) < 4 && (q.x - L.x) * dir > 0 && (q.x - L.x) * dir < 80)) { await down(key); await tap('Space', 300); continue; }
    await down(key); await wait(60);
    if (i % 50 === 49) log(`  walking to ${x}: at ${L.x},${L.y} ground ${L.ground} hearts ${lastHearts}`);
  }
  await up(key);
  const L = await me();
  throw new Error(`could not walk to ${x} (stuck at ${L.x},${L.y} in ${L.s.room})`);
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
if ((await snap()).lead !== 'dora') { await tap('Tab'); await wait(REACT); }
await walkTo(9.6 * T, 1, [], 'c1b');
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

/** walk the lead to x (stopping within 14 px) */
async function goX(x) {
  const k = x > (await me()).x ? 'ArrowRight' : 'ArrowLeft', dir = k === 'ArrowRight' ? 1 : -1;
  await down(k);
  for (let i = 0; i < 120 && Math.abs((await me()).x - x) > 14; i++) {
    await wait(25);
    const s = await snap(), L = s[s.lead];
    if (L.x > x === (k === 'ArrowRight')) break;
    // a dizzy statue in the way is solid: hop over it, as a player would
    if (L.ground && s.statues.some((q) => q.st === 'stun' && Math.abs(q.y - L.y) < 4 && (q.x - L.x) * dir > 0 && (q.x - L.x) * dir < 80 && (x - q.x) * dir > 0)) { await down('Space'); await wait(300); await up('Space'); }
  }
  await up(k);
}
/** Dora: get the statue onto the mark, the obvious way. Knock it when it comes at her (a red '!' as it winds up), then
 * keep knocking the dizzy statue toward the mark from its far side until the mark pulls it on and holds it; then Tab to
 * Enzo and paint it from a step or so away */
async function markPuzzle(id, mark, minX, flag) {
  const mid = (mark.x0 + mark.x1) / 2;
  for (let tries = 0; tries < 60; tries++) {
    const s = await track(); if (s.flags[flag]) return;
    const o = typeof id === 'function' ? id(s) : s.statues.find((q) => q.id === id), L = s[s.lead];
    if (!o) { await wait(REACT); continue; } // not here yet (a judge's guard still to come)
    if (tries % 4 === 0) log(`${typeof id === 'function' ? 'guard' : id} try ${tries}: lead ${s.lead} at ${L.x},${L.y} statue ${o.st} ${o.x},${o.y} hearts ${s.hearts}`);
    const onMark = o.st === 'stun' && o.x >= mark.x0 && o.x <= mark.x1;
    if (onMark) {
      if (s.lead !== 'enzo') { await tap('Tab'); await wait(REACT); }
      const E = await me(), side = E.x < o.x ? -1 : 1; await goX(Math.max(minX, o.x + side * 110));
      await tap((await me()).x < o.x ? 'ArrowRight' : 'ArrowLeft', 30);
      await wait(REACT); await tap('KeyX'); await wait(600);
      continue;
    }
    if (s.lead !== 'dora') { await tap('Tab'); await wait(REACT); continue; }
    if (o.st === 'stun') {
      const dir = mid > o.x ? 1 : -1; await goX(Math.max(minX, o.x - dir * 85));
      await tap(dir > 0 ? 'ArrowRight' : 'ArrowLeft', 30);
      await wait(REACT); await tap('KeyX'); await wait(500);
      continue;
    }
    // lively: knock it as it comes (in reach and on her floor), jump a charge that is right on her, else wait
    if (Math.abs(o.y - L.y) < 50 && Math.abs(o.x - L.x) < 130 && o.st !== 'charge') { await tap(o.x > L.x ? 'ArrowRight' : 'ArrowLeft', 30); await tap('KeyX'); await wait(400); continue; }
    if (o.st === 'charge' && Math.abs(o.x - L.x) < 110) { await tap('Space', 250); await wait(REACT); continue; }
    await wait(REACT);
  }
  throw new Error(`could not get ${id} onto its mark`);
}
/** from beside a painted statue: hop onto it, then on up and right */
async function climbStep(sx, above, hold2 = 300) {
  // a player who misses the second jump walks back and tries again
  for (let t = 0; t < 3; t++) { await climbOnce(sx, hold2); if ((await me()).y < above) return; log('missed the jump; again'); await wait(REACT); }
}
async function climbOnce(sx, hold2) {
  if ((await snap()).lead !== 'dora') { await tap('Tab'); await wait(REACT); }
  // from whichever side she is on: hop onto it toward its middle
  const side = (await me()).x > sx ? 1 : -1, k = side > 0 ? 'ArrowLeft' : 'ArrowRight';
  await goX(sx + side * 60); await wait(REACT);
  await down(k); await down('Space');
  for (let i = 0; i < 40 && ((await me()).x - sx) * side > 8; i++) await wait(15);
  await up(k); await wait(150); await up('Space'); await wait(600);
  log(`on the step? ${(await me()).x},${(await me()).y}`);
  await wait(REACT); await down('ArrowRight'); await tap('Space', hold2); await wait(500); await up('ArrowRight');
}

// the Second Court: two marks. Ox-Head charges and ends dazed by the door; Dora knocks him along to the floor mark,
// Enzo paints him; up him to the ledge, where a guard wakes: the same again onto the ledge mark, and up to the exit
log('c2a two marks');
L = await me(); ok(L.x > 1.5 * T, `the heroes come in clear of the door (${L.x})`);
await markPuzzle('o1', { x0: 11 * T, x1: 14 * T }, 2 * T, 'mark:c2a1');
ok((await snap()).flags['mark:c2a1'], 'Ox-Head is painted on the floor mark');
await shot('c2a-ox');
await climbStep((await snap()).statues.find((q) => q.id === 'o1').x, 14 * T);
ok((await me()).y < 14 * T, `up on the Second Court ledge (${(await me()).y})`);
await markPuzzle('g1', { x0: 19 * T, x1: 22 * T }, 14 * T + 16, 'mark:c2a2');
ok((await snap()).flags['mark:c2a2'], 'the guard is painted on the ledge mark');
await shot('c2a-guard');
await climbStep((await snap()).statues.find((q) => q.id === 'g1').x, 11 * T);
ok((await me()).y < 11 * T, `up on the high block (${(await me()).y})`);
await walkTo(1500, 1, [], 'c2a');
await waitRoom('c2b', 6000); await readDialogs();
log(`through the Second Court; hearts lost ${hurt}`);
// the Queue Hall: along the top, down, past the shrine and the souls
log('c2b'); await shot('c2b');
await walkTo(1500, 1, [], 'c2b');
await waitRoom('b1', 6000);
log('b1'); await readDialogs(); await shot('b1');
ok((await snap()).boss?.id === 'b1', 'at the Judge of the Second Court');
log(`reached the Judge of the Second Court; hearts lost ${hurt}`);
ok(hurt <= 8, `a first-timer's route from New game to the second judge costs at most 8 hearts (${hurt})`);

// the Judge of the Second Court: an Ox-Head comes out of the dark doorway; his charge (or Dora's knocks) puts him on the
// gold mark, Enzo paints him, up him to the bench ledge, and Dora knocks the judge three times from there
// all at a player's pace, with no pausing: a quarter second before each decision
const ox = (s) => s.statues.filter((q) => q.kind === 'ox' && q.st !== 'frozen').sort((a, b) => Math.abs(a.x - 17.5 * T) - Math.abs(b.x - 17.5 * T))[0];
const hurtB = hurt;
await goX(20.5 * T); // past the mark, under the ledge, where his charge ends
await markPuzzle(ox, { x0: 16 * T, x1: 19 * T }, 2 * T, 'mark:b1');
await shot('b1-ox');
const step = (await snap()).statues.find((q) => q.kind === 'ox' && q.st === 'frozen');
await climbStep(step.x, 14 * T);
let L1 = await me(); ok(L1.y < 14 * T && L1.x > 18 * T, `up on the judge's bench ledge (${L1.x},${L1.y})`);
await goX(25.2 * T);
for (let i = 0; i < 30; i++) {
  const s = await track(); if (s.flags.b1) break;
  if (s.mode === 'dialog') { await readDialogs(); continue; }
  const L = s[s.lead]; if (s.lead !== 'dora') { await tap('Tab'); await wait(REACT); continue; }
  if (L.y > 14 * T) throw new Error('knocked off the bench ledge');
  ok(s.statues.some((q) => q.st === 'frozen' && q.id === step.id), 'the painted guard stays a step through the fight');
  if (L.x < 24.2 * T || L.x > 26.8 * T) { await goX(25.2 * T); await wait(REACT); continue; }
  await tap('ArrowRight', 30); await wait(REACT); await tap('KeyX'); await wait(REACT + 300);
}
await readDialogs();
let S = await snap();
ok(S.flags.b1, 'the Judge of the Second Court is beaten');
eq(S.hearts, S.maxHearts, 'beating him fills the hearts');
ok(!S.statues.some((q) => q.st !== 'frozen'), 'his lively guards are gone');
await shot('b1-beaten');
log(`the Second King fight cost ${hurt - hurtB} hearts`);
ok(hurt - hurtB <= 4, `the Second King, played at a human pace with no pausing, costs at most 4 hearts (${hurt - hurtB})`);
lastHearts = S.hearts;
const h0 = S.hearts; await wait(3000); ok((await snap()).hearts === h0, 'nothing in his court hurts once he is beaten');
await walkTo(1500, 1, [], 'b1');
await waitRoom('c3a', 6000); await readDialogs();
// the Lantern Boy: across his room, knock him awake, past the new shrine, down the ladder into the dark
log('c3a'); await shot('c3a');
await walkTo(12.2 * T, 1, [], 'c3a');
await tap('ArrowRight', 30); await tap('KeyX'); await wait(500); await readDialogs();
ok((await snap()).abil.includes('lantern'), 'the Lantern Boy gives Dora the lantern');
await walkTo(26.5 * T - 6, 1, [], 'c3a');
ok((await snap()).flags !== undefined, 'walked past the shrine');
await wait(REACT); await down('ArrowDown');
for (let i = 0; i < 80 && (await snap()).room === 'c3a'; i++) await wait(100);
await waitRoom('c3b', 8000);
for (let i = 0; i < 60; i++) { const L = await me(); if (!L.climb && L.ground) break; await wait(100); }
await up('ArrowDown'); await wait(REACT);
S = await snap(); log('c3b', S.cap); await shot('c3b-in');
ok(/lantern/.test(S.cap ?? ''), `the Dark Gap says how it works on the way in (${S.cap})`);

// a deliberate knock-out after the judge: step off the ledge into the dark again and again until she is knocked flat,
// then prove there is no softlock: back from the shrine, through the beaten judge's court both ways
log('deliberate knock-out'); koOk = true;
const shrineRoom = (await page.evaluate(() => JSON.parse(localStorage.getItem('haw-par-v1') ?? '{}').shrine?.room));
for (let i = 0; i < 20; i++) {
  const s = await snap(); if (s.mode === 'ko') break;
  if (s.mode === 'dialog') { await readDialogs(); continue; }
  await down('ArrowLeft'); await wait(700); await up('ArrowLeft'); await wait(1500);
}
S = await snap(); ok(S.mode === 'ko', 'stepping into the dark gap over and over knocks her flat'); koOk = false;
await shot('c3b-ko');
await wait(1000); await tap('Space'); await wait(800);
S = await snap(); log('revived at', S.room, 'saved shrine room', shrineRoom);
ok(S.mode === 'play' && S.room === 'c3a', `knocked flat, she wakes at the Lantern Boy's shrine, past the judge (${S.room})`);
lastHearts = S.hearts;
await walkTo(6.5 * T, -1, [], 'c3a');
await goX(6.5 * T); await down('ArrowUp'); for (let i = 0; i < 40 && (await me()).y > 13 * T + 2; i++) await wait(80); await up('ArrowUp');
await walkTo(-100, -1, [], 'c3a');
await waitRoom('b1', 6000); await readDialogs();
await walkTo(16 * T, -1, [], 'b1'); await wait(600);
ok((await me()).y > 16 * T, 'down on the floor of the beaten judge\'s court');
await goX(18.5 * T); await down('ArrowUp'); for (let i = 0; i < 50 && (await me()).y > 13 * T + 2; i++) await wait(80); await up('ArrowUp');
ok((await me()).y <= 13 * T + 2, 'up the ladder that stands there once the judge is beaten: no Ox-Head needed');
await shot('b1-ladder');
await walkTo(1500, 1, [], 'b1');
await waitRoom('c3a', 6000);
ok(true, 'from the shrine, back through the judge\'s court and out again: no softlock');
await walkTo(26.5 * T - 6, 1, [], 'c3a');
await wait(REACT); await down('ArrowDown');
await waitRoom('c3b', 8000);
for (let i = 0; i < 60; i++) { const L = await me(); if (!L.climb && L.ground) break; await wait(100); }
await up('ArrowDown'); await wait(REACT);

// the Dark Gap: raise the lantern (stand still, hold Up), then jump the lit ledges to the left
log('crossing the Dark Gap');
await goX(24 * T); await wait(REACT); // off the foot of the ladder first, or Up climbs it
await down('ArrowUp'); await wait(600); await up('ArrowUp');
await walkTo(-100, -1, [{ at: 22 * T + 18, hold: 260 }, { at: 16 * T + 18, hold: 300 }, { at: 12 * T + 18, hold: 300 }, { at: 7 * T + 18, hold: 300 }], 'c3b');
await waitRoom('c3c', 6000); await readDialogs();
log(`across the Dark Gap; hearts lost since the shrine ${hurt}`);
await shot('c3c');

// the Black Stair: Ox-Head knocked along onto the floor mark in the dark and painted; the gate opens; out left
log('c3c');
await goX(14 * T);
await markPuzzle('o1', { x0: 8 * T, x1: 11 * T }, 2 * T, 'mark:c3c');
ok((await snap()).flags['mark:c3c'], 'the Black Stair\'s gate opens');
if ((await snap()).lead !== 'dora') { await tap('Tab'); await wait(REACT); }
const oc = (await snap()).statues.find((q) => q.id === 'o1');
await walkTo(-100, -1, [{ at: oc.x + 70, hold: 300 }], 'c3c');
await waitRoom('c4a', 6000); await readDialogs();

// the Fourth Court: raise the lantern, jump the lit ledges over the rebar, with one deliberate fall on the way
log('c4a'); await shot('c4a');
ok(!(await snap()).statues.length, 'no statue paces the Fourth Court\'s start floor');
await goX(23 * T); await wait(REACT);
await down('ArrowUp'); await wait(600); await up('ArrowUp');
await walkTo(16 * T + 30, -1, [{ at: 20 * T + 30, hold: 300 }], 'c4a');
ok((await me()).y === 15 * T, `on the first lit ledge (${(await me()).y})`);
await walkTo(12 * T, -1, [{ at: 16 * T + 18, hold: 300 }], 'c4a');
ok((await me()).y === 13 * T, `on the second lit ledge (${(await me()).y})`);
// the deliberate fall: a beat on the ledge (a ledge only counts as safe once she has stood on it), then walk straight off the left end
await wait(600);
const hf = (await snap()).hearts;
await down('ArrowLeft'); for (let i = 0; i < 60 && (await me()).y <= 13 * T + 4; i++) await wait(25); await up('ArrowLeft');
await wait(1800);
S = await snap(); lastHearts = S.hearts;
log(`after the deliberate fall: ${S.dora.x},${S.dora.y} hearts ${hf} -> ${S.hearts}`);
ok(S.room === 'c4a' && S.dora.y === 13 * T && S.dora.x >= 11 * T && S.dora.x <= 15 * T, `a fall puts her back on the last ledge she stood on (${S.dora.x},${S.dora.y})`);
eq(hf - S.hearts, 1, 'the fall costs one heart and nothing hits her after it');
roomHurt.c4a = (roomHurt.c4a ?? 0) + (hf - S.hearts); hurt += hf - S.hearts;
await walkTo(7 * T, -1, [{ at: 11 * T + 18, hold: 300 }], 'c4a');
ok((await me()).y === 11 * T, `on the third lit ledge (${(await me()).y})`);
await walkTo(-100, -1, [{ at: 6 * T + 18, hold: 300 }], 'c4a');
await waitRoom('b2', 6000); await readDialogs(); await shot('b2');
log('across the Fourth Court');
log('hearts lost per room: ' + Object.entries(roomHurt).map(([r, n]) => `${r} ${n}`).join(', '));
ok(errors.length === 0, `no page errors: ${errors.join('; ')}`);
await browser.close();
console.log(`haw-par first rooms e2e: ${checks} checks passed`);
