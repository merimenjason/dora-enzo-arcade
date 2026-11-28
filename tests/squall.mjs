// Squall engine tests: the facade, Dora's moves (steps, climbs, jumps to the marked hold, a missed jump caught below,
// at Enzo's window or on the void deck), grabbing and catching, carrying and handing over, Enzo's corridor, stairs,
// pushing and pulling poles with every refusal saying why, the front soaking and the drizzle dampening, gusts and
// crows, scoring and the end of the round, seeds replaying exactly, a random-key fuzz, and the clips: every state has
// its own clip, every clip is in both .glb files, and no two clips carry the same keys.
// Run after compiling the engine into .checks/ (npm run test:squall).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SquallGame, idlePad, rng, BAYS, FLOORS, LAYOUT, STAIRS, CARRY_MAX, SPARES, FRONT_SPEED, FRONT_END, ROUND_TICKS, DAMP_AT, TPS, SWING, SWING_OK } from '../.checks/squall-game.js';
import { CLIP } from '../.checks/squall-clips.js';
import { doraPad, enzoPad, doraPaths } from '../.checks/squall-ai.js';

let n = 0;
const ok = (v, m) => { assert.ok(v, m); n++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const P = (o = {}) => ({ ...idlePad(), ...o });
/** a quiet game: no gusts or crows unless asked, the front parked far off */
const quiet = (seed = 1, opts) => { const g = new SquallGame(seed, opts); g.gustAt = 1e9; g.crowAt = 1e9; g.front = -50; return g; };
const run = (g, dpad = P(), epad = P(), ticks = 1) => { const evs = []; for (let i = 0; i < ticks; i++) { g.step(i === 0 ? dpad : P(), i === 0 ? epad : P()); evs.push(...g.events); } return evs; };
const settle = (g, max = 200) => { for (let i = 0; i < max && (g.dora.state !== 'idle' || g.enzo.state !== 'idle'); i++) g.step(P(), P()); };
/** put Dora on a hold, mid-swing (so a long jump made on the next tick carries) */
const put = (g, b, f) => { Object.assign(g.dora, { b, f, x: b, y: f, state: 'idle', t: 0, restAt: g.tick + 1 - Math.round(SWING * (SWING_OK[0] + SWING_OK[1]) / 2) }); };
const putE = (g, b, f) => { Object.assign(g.enzo, { b, f, x: b, y: f, state: 'idle', t: 0 }); };
const find = (g, pred) => { for (let f = 1; f <= FLOORS; f++) for (let b = 0; b < BAYS; b++) if (pred(g.cell(b, f), b, f)) return { b, f }; return null; };

// ---------------------------------------------------------------- the facade
{
  const g = quiet();
  ok(LAYOUT.length === FLOORS && LAYOUT.every((r) => r.length === BAYS), 'the layout is 12 floors of 16 bays');
  ok(g.cells.length === FLOORS + 1 && g.cells[0].every((c) => c.kind === 'ground'), 'floor 0 is the void deck');
  ok(STAIRS.every((b) => g.cells.slice(1).every((row) => row[b].kind === 'stair')), 'the stairwells run the full height');
  ok(g.pieces.length > 50 && g.pieces.length < 110, `a full block of washing (${g.pieces.length} pieces)`);
  ok(g.pieces.every((p) => g.cell(p.b, p.f).pole), 'every piece hangs on a pole');
  // every cell with washing can be reached from the void deck
  const paths = doraPaths(g);
  ok(g.pieces.every((p) => [p.b - 1, p.b, p.b + 1].some((b) => paths.cost(b, p.f) < Infinity)), 'every piece of washing is in reach from the ground');
}

// ---------------------------------------------------------------- steps, climbs and refusals
{
  const g = quiet();
  eq([g.dora.b, g.dora.f], [2, 0], 'Dora starts on the void deck');
  run(g, P({ right: true })); ok(g.dora.state === 'step', 'Right steps along'); settle(g);
  eq([g.dora.b, g.dora.f], [3, 0], 'one bay a step');
  ok(g.doraAnim() === 'idle', 'standing on the ground she idles');
  run(g, P({ right: true })); ok(g.doraAnim() === 'run', 'on the ground a step is a run'); settle(g);
  eq(g.dora.b, 4, 'to the drainpipe');
  run(g, P({ up: true })); ok(g.doraAnim() === 'climbUp', 'Up on the drainpipe climbs'); settle(g);
  eq(g.dora.f, 1, 'one floor up');
  ok(g.doraAnim() === 'hang', 'holding the pipe she hangs on');
  run(g, P({ down: true })); ok(g.doraAnim() === 'climbDown', 'Down climbs down'); settle(g);
  eq(g.dora.f, 0, 'back on the ground');
  let ev = run(g, P({ down: true }));
  ok(ev.some((e) => e.k === 'refuse' && /ground/.test(e.why)), 'Down on the ground says why it does nothing');
  put(g, 4, FLOORS); ev = run(g, P({ up: true }));
  ok(ev.some((e) => e.k === 'refuse' && /top floor/.test(e.why)), 'Up on the top floor says why');
  put(g, 0, 3); ev = run(g, P({ left: true }));
  ok(ev.some((e) => e.k === 'refuse' && /end of the block/.test(e.why)), 'Left at the end of the block says why');
  // a gap: a hold with an empty window beside it
  const gap = find(g, (c, b, f) => c.kind !== 'window' && g.cell(b + 1, f)?.kind === 'window' && !g.cell(b + 1, f).pole && !(g.enzo.f === f));
  put(g, gap.b, gap.f); ev = run(g, P({ right: true }));
  ok(ev.some((e) => e.k === 'refuse' && /gap/i.test(e.why)), 'a step into a gap says to jump');
  eq([g.dora.b, g.dora.f], [gap.b, gap.f], 'and she stays put');
  ok(g.note.who === 'dora' && /\[jump\]/.test(g.note.why), 'the HUD note names the key (the page puts in the player\'s own)');
  // nothing above
  const flat = find(g, (c, b, f) => (c.kind === 'ledge' || c.kind === 'aircon') && f < FLOORS && !g.holds(b, f + 1));
  put(g, flat.b, flat.f); ev = run(g, P({ up: true }));
  ok(ev.some((e) => e.k === 'refuse' && /above/.test(e.why)), 'Up with nothing above says why');
  const flat2 = find(g, (c, b, f) => (c.kind === 'ledge' || c.kind === 'aircon') && f > 1 && !g.holds(b, f - 1));
  put(g, flat2.b, flat2.f); ev = run(g, P({ down: true }));
  ok(ev.some((e) => e.k === 'refuse' && /below/.test(e.why)), 'Down with nothing below says why');
}

// ---------------------------------------------------------------- the swing: long jumps need timing
{
  const g = quiet();
  const gap = find(g, (c, b, f) => c.kind !== 'window' && b < BAYS - 3 && g.cell(b + 1, f).kind === 'window' && !g.cell(b + 1, f).pole && g.holds(b + 2, f) && f !== g.enzo.f && f > 1);
  put(g, gap.b, gap.f); g.dora.face = 1;
  const t = g.jumpTarget(1, 0);
  ok(t.ok && t.timed, 'a jump across a gap two bays wide is a long one, and needs the swing');
  ok(!g.jumpTarget(0, 1, { b: 4, f: 3 }).timed || g.jumpTarget(0, 1, { b: 4, f: 3 }).f - 3 >= 2, 'a hop of one bay or one floor needs no timing');
  // the swing runs from when she came to rest
  g.dora.restAt = g.tick; const seen = new Set();
  for (let i = 0; i < SWING; i++) seen.add(g.swingOk(g.tick + i));
  ok(seen.has(true) && seen.has(false), 'every swing has a good part and a bad part');
  // off the swing: she falls a bay short and drops to the hold below
  g.dora.restAt = g.tick + 1; // the next tick is the very start of the swing
  const before = g.dora.f;
  const ev = run(g, P({ right: true, jump: true }), P(), 200);
  ok(ev.some((e) => e.k === 'miss') && ev.some((e) => e.k === 'caught'), 'a long jump off the swing falls short and is caught');
  ok(g.dora.f < before && g.holds(g.dora.b, g.dora.f), `caught lower down (floor ${g.dora.f} from ${before})`);
  ok(g.dora.b === gap.b + 1, 'a bay short of the mark');
  // on the swing: it carries
  const h = quiet(); put(h, gap.b, gap.f); h.dora.face = 1;
  const ev2 = run(h, P({ right: true, jump: true }), P(), 80);
  ok(ev2.some((e) => e.k === 'land') && !ev2.some((e) => e.k === 'miss') && h.dora.b === gap.b + 2, 'launched on the swing it lands on the mark');
  // after landing, the swing starts again
  ok(h.dora.restAt > 0 && h.swing() < 1, 'landing starts a new swing');
}

// ---------------------------------------------------------------- jumps, the marker and misses
{
  const g = quiet();
  const gap = find(g, (c, b, f) => c.kind !== 'window' && b < BAYS - 3 && g.cell(b + 1, f).kind === 'window' && !g.cell(b + 1, f).pole && g.holds(b + 2, f) && f !== g.enzo.f);
  put(g, gap.b, gap.f); g.dora.face = 1;
  const t = g.jumpTarget(1, 0);
  ok(t.ok && t.b === gap.b + 2 && t.f === gap.f, 'the marker shows the hold across the gap');
  run(g, P({ right: true, jump: true }));
  ok(g.dora.state === 'jump' && g.doraAnim() === 'jump', 'Space with Right jumps');
  let mid = 0; for (let i = 0; i < 60 && g.dora.state === 'jump'; i++) { g.step(P(), P()); mid = Math.max(mid, g.dora.y); }
  ok(mid > gap.f + 0.3, 'the jump arcs up');
  ok(g.dora.state === 'land' && g.doraAnim() === 'land', 'she lands'); settle(g);
  eq([g.dora.b, g.dora.f], [t.b, t.f], 'on the marked hold');
  // with no keys held she jumps the way she last moved
  ok(g.aim.x === 1, 'the aim remembers the last direction');
  // assist off: only straight lines
  const h = quiet(1, { assist: false });
  put(h, gap.b, gap.f);
  const t2 = h.jumpTarget(1, 0);
  ok(!t2.ok || (t2.f === gap.f && t2.b - gap.b <= 2), 'with the assist off a sideways jump only looks straight across');
  // a miss: jump out where nothing is in reach
  const g2 = quiet(); putE(g2, 14, 12);
  let spot = null;
  for (let f = 3; f <= FLOORS && !spot; f++) for (let b = 1; b < BAYS - 1 && !spot; b++) for (const dx of [-1, 1]) if (g2.holds(b, f) && !g2.jumpTarget(dx, 0, { b, f }).ok && g2.cell(b, f).kind !== 'stair') { spot = { b, f, dx }; break; }
  if (!spot) {
    // carve one: clear the poles round a ledge so there is nowhere to land to the left
    spot = { b: 2, f: 6, dx: -1 }; g2.cells[6][2] = { ...g2.cells[6][2], kind: 'ledge', pole: false };
    for (let f = 4; f <= 8; f++) for (let b = 0; b < 2; b++) g2.cells[f][b] = { ...g2.cells[f][b], kind: 'window', pole: false };
  }
  put(g2, spot.b, spot.f);
  const t3 = g2.jumpTarget(spot.dx, 0);
  ok(!t3.ok && t3.cf < spot.f, 'with nothing in reach the marker shows the drop and where she will be caught');
  const evs = run(g2, P({ left: spot.dx < 0, right: spot.dx > 0, jump: true }), P(), 200);
  ok(evs.some((e) => e.k === 'miss') && evs.some((e) => e.k === 'caught'), 'a missed jump falls and is caught');
  ok(g2.holds(g2.dora.b, g2.dora.f), 'caught on a hold');
  eq(g2.dora.f, t3.cf, 'on the floor the marker said');
  // falling animation and the caught clip
  const g3 = quiet(); put(g3, spot.b, spot.f); if (g2.cells[6][2].kind === 'ledge') g3.cells = g2.cells;
  run(g3, P({ left: spot.dx < 0, right: spot.dx > 0, jump: true }));
  let sawFall = false, sawCaught = false; for (let i = 0; i < 200; i++) { g3.step(P(), P()); if (g3.doraAnim() === 'fall') sawFall = true; if (g3.doraAnim() === 'caught') sawCaught = true; }
  ok(sawFall && sawCaught, 'the drop plays fall, then caught');
  // Enzo catches her at his window
  const g4 = quiet();
  const w = find(g4, (c, b, f) => f >= 3 && c.kind === 'window' && !c.pole && !g4.holds(b, f - 1) && g4.holds(b, f + 2));
  ok(w, 'a window to be caught at');
  {
    for (let f = w.f + 1; f >= 1; f--) if (f !== w.f + 2) { const c = g4.cells[f][w.b]; if (c.kind !== 'window') g4.cells[f][w.b] = { ...c, kind: 'window' }; c.pole = false; g4.cells[f][w.b].pole = false; }
    putE(g4, w.b, w.f); put(g4, w.b, w.f + 2); g4.cells[w.f + 2][w.b].pole = true; g4.cells[w.f + 2][w.b].kind = 'window';
    g4.dora.miss = true; g4.dora.state = 'jump'; g4.dora.fx = w.b; g4.dora.fy = w.f + 2; g4.dora.tx = w.b; g4.dora.ty = w.f + 1; g4.dora.dur = 10; g4.dora.t = 0;
    run(g4, P(), P(), 120);
    eq([g4.dora.b, g4.dora.f], [w.b, w.f], 'Enzo catches her at his window');
  }
  // the void deck at worst
  const g5 = quiet(); g5.cells = g5.cells.map((row, f) => row.map((c) => (f === 0 ? c : { ...c, kind: 'window', pole: false }))); g5.cells[5][5].kind = 'ledge';
  putE(g5, 15, 12); put(g5, 5, 5);
  run(g5, P({ right: true, jump: true }), P(), 200);
  eq([g5.dora.b, g5.dora.f], [7, 0], 'with nothing below she lands on the void deck');
}

// ---------------------------------------------------------------- grabbing, carrying, handing over
{
  const g = quiet();
  const pole = g.pieces.find((p) => g.piecesOn(p.b, p.f).length >= 2 && p.f !== g.enzo.f && Math.abs(p.f - g.enzo.f) > 1);
  put(g, pole.b, pole.f);
  ok(g.doraAnim() === 'hang', 'on a pole she hangs');
  const before = g.piecesOn(pole.b, pole.f).length;
  const ev = run(g, P({ act: true }));
  ok(ev.some((e) => e.k === 'grab') && g.dora.carried.length === 1, 'E grabs a piece off the pole');
  ok(g.doraAnim() === 'grab', 'with the grab clip');
  ok(g.piecesOn(pole.b, pole.f).length === before - 1, 'the pole has one less');
  settle(g);
  // fill her arms
  const extra = g.pieces.filter((p) => p.state === 'pole').slice(0, CARRY_MAX);
  for (const p of extra) { if (g.dora.carried.length >= CARRY_MAX) break; p.state = 'carried'; g.dora.carried.push(p); }
  const ev2 = run(g, P({ act: true }));
  ok(ev2.some((e) => e.k === 'refuse' && /Arms full/.test(e.why)), 'arms full says to take them to Enzo');
  // hand over at Enzo's window
  putE(g, g.dora.b + 1 < BAYS ? g.dora.b + 1 : g.dora.b - 1, g.dora.f);
  const ev3 = run(g);
  ok(ev3.some((e) => e.k === 'bank' && e.how === 'handed' && e.n === CARRY_MAX), 'beside Enzo she hands him everything');
  ok(g.dora.carried.length === 0 && g.enzoAnim() === 'handIn', 'he takes it in at the window');
  run(g, P(), P(), 20);
  ok(g.enzoAnim() === 'carry', 'and carries the basket in');
  ok(g.tally.saved === CARRY_MAX, 'banked pieces count as saved');
  // nothing to grab
  const g2 = quiet(1, { assist: false }); const ev4 = run(g2, P({ act: true }));
  ok(ev4.some((e) => e.k === 'refuse' && /Nothing to grab/.test(e.why)), 'E with nothing in reach says so');
  // the assist's longer reach: the pole over her head and two bays along
  {
    const ga = quiet(), gn = quiet(1, { assist: false });
    for (const h of [ga, gn]) { h.pieces.length = 0; Object.assign(h.dora, { b: 4, f: 3, x: 4, y: 3, state: 'idle' }); }
    const hang = (h, b, f) => h.pieces.push({ id: 900 + h.pieces.length, kind: 'shirt', fabric: 0, state: 'pole', b, f, slot: 0, x: b, y: f, vx: 0, vy: 0, spin: 0, wet: 0, looseT: 0, how: '' });
    hang(ga, 4, 4); hang(gn, 4, 4);
    ok(ga.reachable() && !gn.reachable(), 'with the assist she reaches the pole above her, without it she cannot');
    ga.pieces.length = 0; gn.pieces.length = 0; ga.dora.face = gn.dora.face = 1; hang(ga, 6, 3); hang(gn, 6, 3);
    ok(ga.reachable() && !gn.reachable(), 'with the assist she reaches two bays along');
  }
  // grab from the next pole along
  const g3 = quiet();
  const p3 = g3.pieces.find((p) => g3.holds(p.b - 1, p.f) && !g3.cell(p.b - 1, p.f).pole);
  put(g3, p3.b - 1, p3.f); putE(g3, 15, 12); g3.dora.face = 1;
  run(g3, P({ act: true })); ok(g3.dora.carried.length === 1, 'she can reach a pole beside her');
}

// ---------------------------------------------------------------- Enzo: the corridor, stairs, poles
{
  const g = quiet(); putE(g, 3, 4);
  run(g, P(), P({ right: true })); ok(g.enzoAnim() === 'run', 'Enzo runs the corridor'); settle(g);
  eq(g.enzo.b, 4, 'one bay a step');
  let ev = run(g, P(), P({ up: true }));
  ok(ev.some((e) => e.k === 'refuse' && e.who === 'enzo' && /stairs/.test(e.why)), 'Up away from the stairs says floors change on the stairs');
  putE(g, 7, 4); run(g, P(), P({ up: true }));
  ok(g.enzoAnim() === 'climbUp', 'on the stairs he climbs'); settle(g); eq(g.enzo.f, 5, 'a floor up');
  run(g, P(), P({ down: true })); ok(g.enzoAnim() === 'climbDown', 'and down'); settle(g); eq(g.enzo.f, 4, 'a floor down');
  putE(g, 7, 1); ev = run(g, P(), P({ down: true })); ok(ev.some((e) => e.k === 'refuse' && /lowest/.test(e.why)), 'no corridor below the first floor');
  putE(g, 0, 3); ev = run(g, P(), P({ left: true })); ok(ev.some((e) => e.k === 'refuse' && /end of the corridor/.test(e.why)), 'the corridor ends');
  // push: on the stairs, on a pole, a wall, no spares
  putE(g, 7, 3); ev = run(g, P(), P({ jump: true })); ok(ev.some((e) => e.k === 'refuse' && /stairs/.test(e.why)), 'no pole from the stairs');
  const lp = find(g, (c) => c.kind === 'ledge'); putE(g, lp.b, lp.f); ev = run(g, P(), P({ jump: true })); ok(ev.some((e) => e.k === 'refuse' && /wall/.test(e.why)), 'no pole from a wall');
  const pp = find(g, (c) => c.pole); putE(g, pp.b, pp.f); ev = run(g, P(), P({ jump: true })); ok(ev.some((e) => e.k === 'refuse' && /already a pole/.test(e.why)), 'a pole is already out');
  const ww = find(g, (c, b, f) => c.kind === 'window' && !c.pole && !(g.dora.b === b && g.dora.f === f));
  putE(g, ww.b, ww.f); g.enzo.spares = SPARES;
  ev = run(g, P(), P({ jump: true }));
  ok(ev.some((e) => e.k === 'push') && g.cell(ww.b, ww.f).pole && g.enzo.spares === SPARES - 1, 'Space pushes a spare pole out of the window');
  ok(g.enzoAnim() === 'push', 'with the push clip'); settle(g);
  ok(g.holds(ww.b, ww.f), 'and Dora can hold it');
  g.enzo.spares = 0; const ww2 = find(g, (c, b, f) => c.kind === 'window' && !c.pole);
  putE(g, ww2.b, ww2.f); ev = run(g, P(), P({ jump: true })); ok(ev.some((e) => e.k === 'refuse' && /No spare poles/.test(e.why)), 'with no spares it says to pull one in first');
  // pull: no pole, Dora on it, a full pole banks its washing
  ev = run(g, P(), P({ act: true })); ok(ev.some((e) => e.k === 'refuse' && /no pole here/.test(e.why)), 'E with no pole says so');
  const full = g.pieces.find((p) => p.state === 'pole' && g.piecesOn(p.b, p.f).length >= 2);
  putE(g, full.b, full.f); put(g, full.b, full.f);
  ev = run(g, P(), P({ act: true })); ok(ev.some((e) => e.k === 'refuse' && /Dora is on that pole/.test(e.why)), 'he will not pull the pole she is on');
  put(g, 2, 0);
  const k = g.piecesOn(full.b, full.f).length;
  ev = run(g, P(), P({ act: true }));
  ok(ev.some((e) => e.k === 'bank' && e.how === 'pulled' && e.n === k), 'pulling a full pole in banks its washing');
  ok(!g.cell(full.b, full.f).pole && g.enzo.spares === 1 && g.enzoAnim() === 'pull', 'the pole comes in and is a spare');
  // the sill: Enzo's window holds Dora while he is at it
  const g2 = quiet(); const sw = find(g2, (c, b, f) => c.kind === 'window' && !c.pole);
  ok(!g2.holds(sw.b, sw.f), 'an empty window holds nothing');
  putE(g2, sw.b, sw.f); ok(g2.holds(sw.b, sw.f), 'but holds Dora while Enzo is at it');
  put(g2, sw.b, sw.f); putE(g2, sw.b === 0 ? 1 : sw.b - 1, sw.f); const ev2 = run(g2, P(), P(), 60);
  ok(ev2.some((e) => e.k === 'miss'), 'when he walks off she drops to the next hold');
}

// ---------------------------------------------------------------- weather: front, drizzle, gusts, crows
{
  const g = new SquallGame(3); g.gustAt = 1e9; g.crowAt = 1e9;
  const p0 = g.pieces.find((p) => p.b === Math.min(...g.pieces.map((q) => q.b)));
  for (let i = 0; i < ROUND_TICKS && p0.state === 'pole'; i++) g.step(P(), P());
  ok(p0.state === 'lost' && p0.how === 'soaked', 'the front soaks what is left on the poles');
  ok(p0.b < g.front - 0.5 - g.lv.grace + FRONT_SPEED * 2, 'washing under the rain soaks through for a while before it is lost');
  const later = g.pieces.find((p) => p.state === 'pole' && p.b > g.front + 0.5 && p.b < g.front + 2.4 && p.wet > 0);
  ok(later, 'the drizzle ahead of the front dampens washing');
  ok(Math.abs(g.front - (-5 + FRONT_SPEED * g.tick)) < 1e-6, 'the front moves at a steady pace');
  // drenched Dora shivers
  const g2 = quiet(); g2.front = 10; put(g2, 4, 3); g2.step(P(), P());
  ok(g2.dora.soaked, 'behind the front Dora is soaked');
  const ledge = find(g2, (c, b) => c.kind === 'ledge' && b < 9); put(g2, ledge.b, ledge.f); g2.step(P(), P());
  ok(g2.doraAnim() === 'shiver', 'and shivers on a ledge');
  // carried pieces go damp in the rain, not lost
  const g3 = quiet(); g3.front = 12; put(g3, 4, 1); putE(g3, 15, 12); const cp = g3.pieces.find((p) => p.b > 13); cp.state = 'carried'; g3.dora.carried.push(cp);
  run(g3, P(), P(), 120); ok(cp.state === 'carried' && cp.wet >= DAMP_AT, 'carried pieces in the rain get damp but are kept');
  // gusts
  const g4 = new SquallGame(5); g4.crowAt = 1e9; g4.front = 2;
  const warnAt = g4.gustAt - 90; let warned = false, gusted = false, fell = 0;
  for (let i = 0; i < 2000 && !gusted; i++) { g4.step(P(), P()); for (const e of g4.events) { if (e.k === 'gust-warn') { warned = true; ok(g4.tick >= warnAt, 'warned a second and a half ahead'); } if (e.k === 'gust') gusted = true; if (e.k === 'fell') fell++; } }
  ok(warned && gusted, 'a gust is warned, then blows');
  // a falling piece: caught in reach, by Enzo at his window, or lost on the ground
  const g5 = quiet(); const fp = g5.pieces.find((p) => p.f >= 6); put(g5, 2, 0); putE(g5, 0, 1);
  fp.state = 'falling'; fp.x = fp.b; fp.y = fp.f; fp.vx = 0; fp.vy = -0.012; fp.spin = 0;
  run(g5, P(), P(), 900); ok(fp.state === 'lost' && fp.how === 'ground', 'a piece nobody catches lands in a puddle and is lost');
  const g6 = quiet(); const fq = g6.pieces.find((p) => p.f >= 6 && g6.holds(p.b, p.f - 2)); put(g6, fq.b, fq.f - 2); putE(g6, 15, 12);
  fq.state = 'falling'; fq.x = fq.b; fq.y = fq.f - 1; fq.vx = 0; fq.vy = -0.01; fq.spin = 0;
  const ev6 = run(g6, P({ act: true })); ok(ev6.some((e) => e.k === 'catch') && fq.state === 'carried', 'E catches a falling piece in reach');
  ok(g6.doraAnim() === 'catch', 'with the catch clip');
  const g7 = quiet(); const fr = g7.pieces.find((p) => p.f >= 6); putE(g7, Math.round(fr.b), 3); put(g7, 2, 0);
  fr.state = 'falling'; fr.x = fr.b; fr.y = fr.f; fr.vx = 0; fr.vy = -0.012; fr.spin = 0;
  const ev7 = run(g7, P(), P(), 900); ok(ev7.some((e) => e.k === 'enzo-catch') && fr.state === 'banked', 'Enzo snatches a piece blowing past his window');
  // jumping into a falling piece catches it in the air
  const g8 = quiet(); const gap = find(g8, (c, b, f) => c.kind !== 'window' && b < BAYS - 3 && g8.holds(b + 2, f) && !g8.holds(b + 1, f) && f !== g8.enzo.f);
  put(g8, gap.b, gap.f); const fs = g8.pieces.find((p) => p.f !== gap.f);
  fs.state = 'falling'; fs.x = gap.b + 1; fs.y = gap.f + 0.4; fs.vx = 0; fs.vy = 0; fs.spin = 0;
  run(g8, P({ right: true, jump: true })); let air = false; for (let i = 0; i < 40; i++) { g8.step(P(), P()); if (g8.doraAnim() === 'catch' && g8.dora.state === 'jump') air = true; }
  ok(fs.state === 'carried' && air, 'a jump through a falling piece catches it in the air');
  // crows
  const g9 = new SquallGame(7); g9.gustAt = 1e9; g9.front = 0;
  let crow = null, pegged = false;
  for (let i = 0; i < 4000 && !pegged; i++) { g9.step(P(), P()); for (const e of g9.events) { if (e.k === 'crow') crow = g9.crows.find((c) => c.id === e.crow); if (e.k === 'crow-peg') pegged = true; } }
  ok(crow && pegged, 'a crow flies in, pecks, and takes a peg');
  ok(g9.pieces.some((p) => p.state === 'loose' || p.how === 'ground' || p.state === 'falling'), 'and the piece works loose');
  const g10 = new SquallGame(7); g10.gustAt = 1e9; g10.front = 0;
  for (let i = 0; i < 4000 && !g10.crows.length; i++) g10.step(P(), P());
  const c10 = g10.crows[0]; put(g10, c10.b, c10.f); const ev10 = run(g10);
  ok(ev10.some((e) => e.k === 'crow-shoo') && c10.state === 'off', 'Dora coming close shoos the crow');
}

// ---------------------------------------------------------------- the end, scoring, seeds
{
  const g = new SquallGame(2);
  for (let i = 0; i < ROUND_TICKS + 100 && !g.over; i++) g.step(P(), enzoPad(g));
  ok(g.over, 'the round ends when the front has crossed the block');
  ok(g.front >= FRONT_END - 0.01 || !g.piecesOut().length, 'at the far end');
  ok(g.tick <= ROUND_TICKS + 2, `in about ninety seconds (${(g.tick / TPS).toFixed(1)} s)`);
  const t = g.tally; ok(t.dry + t.damp + t.lost === t.total && t.out === 0, 'every piece is saved or lost at the end');
  ok(t.score === t.dry * 10 + t.damp * 5, 'dry scores 10, damp 5');
  ok(g.doraAnim() === 'shiver' || g.doraAnim() === 'cheer', 'the end plays cheer or shiver');
  const a = new SquallGame(9), b = new SquallGame(9);
  for (let i = 0; i < 3000; i++) { a.step(doraPad(a), enzoPad(a)); b.step(doraPad(b), enzoPad(b)); }
  eq(a.tally, b.tally, 'a seed replays exactly');
  eq(a.pieces.map((p) => p.state), b.pieces.map((p) => p.state), 'piece for piece');
  const c = new SquallGame(10); ok(JSON.stringify(c.pieces.map((p) => p.kind)) !== JSON.stringify(a.pieces.map((p) => p.kind)), 'another seed hangs other washing');
}

// ---------------------------------------------------------------- fuzz: random keys never strand Dora
{
  for (let s = 1; s <= 6; s++) {
    const g = new SquallGame(s), r = rng(s * 101);
    let stuck = 0, lastMove = 0, lx = -1, ly = -1;
    for (let i = 0; i < ROUND_TICKS && !g.over; i++) {
      const k = () => r() < 0.3;
      g.step({ left: k(), right: k(), up: k(), down: k(), jump: r() < 0.05, act: r() < 0.05, act2: false }, { left: k(), right: k(), up: k(), down: k(), jump: r() < 0.04, act: r() < 0.04, act2: false });
      const d = g.dora;
      if (d.state === 'idle' && !g.holds(d.b, d.f)) stuck++;
      if (d.x !== lx || d.y !== ly) { lastMove = i; lx = d.x; ly = d.y; }
      if (!(d.b >= 0 && d.b < BAYS && d.f >= 0 && d.f <= FLOORS)) stuck += 100;
    }
    ok(stuck <= 2, `seed ${s}: idle Dora is always on a hold (${stuck})`);
    ok(g.tick - lastMove < 600, `seed ${s}: Dora never freezes`);
  }
}

// ---------------------------------------------------------------- the clips
{
  const states = Object.keys(CLIP), clips = Object.values(CLIP);
  ok(new Set(clips).size === clips.length, 'no two states share a clip');
  const glb = (who) => {
    const buf = readFileSync(new URL(`../public/art/squall/${who}.glb`, import.meta.url));
    const len = buf.readUInt32LE(12); const json = JSON.parse(buf.subarray(20, 20 + len).toString('utf8'));
    const binStart = 20 + len + 8;
    const anims = {};
    for (const a of json.animations ?? []) {
      // the clip's keys: every sampler's output values, so two clips with the same poses would match
      anims[a.name] = a.channels.map((ch) => { const acc = json.accessors[a.samplers[ch.sampler].output], bv = json.bufferViews[acc.bufferView]; const off = binStart + (bv.byteOffset ?? 0) + (acc.byteOffset ?? 0); return `${json.nodes[ch.target.node].name}.${ch.target.path}:` + buf.subarray(off, off + acc.count * ({ VEC3: 3, VEC4: 4, SCALAR: 1 }[acc.type]) * 4).toString('base64'); }).sort().join('|');
    }
    return { json, anims, size: buf.length };
  };
  for (const who of ['dora', 'enzo']) {
    const { anims, size } = glb(who);
    for (const s of states) ok(anims[CLIP[s]], `${who}.glb has the ${CLIP[s]} clip for ${s}`);
    const keys = clips.map((c) => anims[c]);
    ok(new Set(keys).size === keys.length, `${who}: no two clips carry the same keys`);
    ok(size < 8 * 1024 * 1024, `${who}.glb is small (${(size / 1048576).toFixed(1)} MB)`);
  }
  // every state the engine can produce is in the map
  const g = quiet(); const seen = new Set();
  for (let i = 0; i < 4000; i++) { g.step(doraPad(g), enzoPad(g)); seen.add(g.doraAnim()); seen.add(g.enzoAnim()); }
  ok([...seen].every((s) => CLIP[s]), 'every state the engine plays has a clip');
}

console.log(`PASS Squall: ${n} checks — the facade, steps, climbs, jumps and misses, grabs, catches, hand-overs, Enzo's poles and refusals, the front, gusts, crows, scoring, seeds, the fuzz and the clips`);
