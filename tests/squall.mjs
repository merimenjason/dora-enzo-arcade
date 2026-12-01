// Squall engine tests: the one resolver behind the keys, the marker and the bots (from every hold, every direction goes
// where it says or nowhere); Space doing nothing but the long jump; every piece and Enzo in reach with a stage's own
// verbs; washing taken by pulling level; handing in at Enzo's window; the rain; gusts and crows only in the picture, and
// only on the stages that teach them; scoring, the end and seeds; a random-key fuzz; the clips (every state its own, in
// both .glb files, no two alike); and the save read safely.
// Run after compiling the engine into .checks/ (npm run test:squall).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SquallGame, idlePad, rng, LEVELS, CARRY_MAX, CAUGHT_AT, TPS, VIEW_B, VIEW_F } from '../.checks/squall-game.js';
import { CLIP } from '../.checks/squall-clips.js';
import { doraPad, HumanDora } from '../.checks/squall-ai.js';
import { parseSave, withResult, openStages, freshSave } from '../.checks/squall-save.js';

let n = 0;
const ok = (v, m) => { assert.ok(v, m); n++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const P = (o = {}) => ({ ...idlePad(), ...o });
const DIRS = [[-1, 0, 'left'], [1, 0, 'right'], [0, 1, 'up'], [0, -1, 'down']];
/** only one piece left out, far off the block, so nothing she lands on is grabbed and the round goes on
 *  (`bare`), in a quiet game on a stage: no gusts or crows, the rain parked far off */
const quiet = (level = 0, opts = {}, seed = 1) => { const g = new SquallGame(seed, { level, ...opts }); g.gustAt = 1e9; g.crowAt = 1e9; g.front = -50; g.frontSpeed = 0; return g; };
/** is there a long jump sideways from this hold */
const h0 = (L, c, s) => quiet(L).plan(s, 0, { b: c.b, f: c.f })?.how === 'long';
const run = (g, pad = P(), ticks = 1) => { const evs = []; for (let i = 0; i < ticks; i++) { g.step(i === 0 ? pad : P()); evs.push(...g.events); } return evs; };
const settle = (g) => { const evs = []; for (let i = 0; i < 200; i++) { g.step(P()); evs.push(...g.events); if (g.dora.state === 'idle') break; } return evs; };
const put = (g, b, f) => Object.assign(g.dora, { b, f, x: b, y: f, fx: b, fy: f, tx: b, ty: f, state: 'idle', t: 0 });
const bare = (g) => { g.pieces = g.pieces.slice(0, 1); Object.assign(g.pieces[0], { state: 'pole', b: 99, f: 1 }); return g; };
const holdsOf = (g) => g.cells.flat().filter((c) => g.holds(c.b, c.f));

// ---------------------------------------------------------------- where each key leads
for (let L = 0; L < LEVELS.length; L++) {
  const g = quiet(L), lv = g.lv;
  ok(lv.layout.every((r) => r.length === lv.bays) && lv.layout.length === lv.floors, `stage ${L + 1}: the layout is square`);
  ok(g.cells.flat().filter((c) => c.kind === 'enzo').length === 1 && g.cell(g.enzo.b, g.enzo.f).kind === 'enzo', 'Enzo has one window, and is at it');
  eq(g.pieces.length, lv.wash, 'all its washing is out');
  ok(g.pieces.every((p) => g.cell(p.b, p.f).kind === 'pole' && p.slot < 2), 'on poles, two to a pole at most');
  let moves = 0, wrong = [], adjacent = [], spaced = [];
  for (const c of holdsOf(g)) for (const [dx, dy, key] of DIRS) {
    const h = bare(quiet(L)); put(h, c.b, c.f); h.dora.carried = [];
    const t = h.plan(dx, dy);
    // what looks reachable is: a hold right beside is always where the key goes
    if (h.holds(c.b + dx, c.f + dy) && !(t && t.b === c.b + dx && t.f === c.f + dy)) adjacent.push([c.b, c.f, key]);
    // the key alone
    h.step(P({ [key]: true })); const went = h.dora.state !== 'idle' && h.dora.state !== 'grab';
    if (t && t.how !== 'long') { for (let i = 0; i < 60 && !['idle', 'grab', 'give'].includes(h.dora.state); i++) h.step(P()); moves++; if (h.dora.b !== t.b || h.dora.f !== t.f) wrong.push([c.b, c.f, key]); }
    else if (went) wrong.push([c.b, c.f, key, 'moved']);
    // Space: only ever the long jump
    const j = bare(quiet(L)); put(j, c.b, c.f); j.aim = { x: dx, y: dy };
    j.step(P({ jump: true }));
    if (t?.how === 'long') { for (let i = 0; i < 60 && j.dora.state === 'long'; i++) j.step(P()); if (j.dora.b !== t.b || j.dora.f !== t.f) wrong.push([c.b, c.f, key, 'long']); }
    else if (j.dora.state === 'long') { if (![1, -1].some((s) => h0(L, c, s))) spaced.push([c.b, c.f, key]); }
    else if (!['idle', 'grab', 'give'].includes(j.dora.state)) spaced.push([c.b, c.f, key]);
  }
  eq(wrong, [], `stage ${L + 1}: from every hold every key lands on the hold the marker is on, or does nothing (${moves} moves)`);
  eq(adjacent, [], `stage ${L + 1}: no hold beside her is out of reach`);
  eq(spaced, [], `stage ${L + 1}: Space does nothing but the long jump`);
  const s0 = new SquallGame(1, { level: L }); s0.step(P({ jump: true })); ok(s0.dora.state === 'idle' && s0.dora.x === 1, `stage ${L + 1}: Space at the start does nothing`);
  // everything is in reach with the stage's own verbs, and long jumps only exist where they are taught
  const seen = new Set(['1,0']), q = [[1, 0]]; let longs = 0;
  while (q.length) { const [b, f] = q.shift(); for (const [dx, dy] of DIRS) { const t = g.plan(dx, dy, { b, f }); if (!t) continue; if (t.how === 'long') longs++; const k = `${t.b},${t.f}`; if (!seen.has(k)) { seen.add(k); q.push([t.b, t.f]); } } }
  ok(g.pieces.every((p) => seen.has(`${p.b},${p.f}`)) && seen.has(`${g.enzo.b},${g.enzo.f}`), `stage ${L + 1}: every piece and Enzo can be got to`);
  eq(longs > 0, L === 1 || L === 3, `stage ${L + 1}: ${longs ? 'it has' : 'no'} long jumps`);
  eq([lv.gusts, lv.crows], [L >= 2, L === 3], `stage ${L + 1}: gusts from the third, crows on the fourth`);
}

// ---------------------------------------------------------------- moving, and its clips
{
  const g = bare(quiet());
  eq([g.dora.b, g.dora.f], [1, 0], 'she starts on the void deck');
  run(g, P({ right: true })); ok(g.dora.state === 'step' && g.doraAnim() === 'run', 'along the ground she runs'); settle(g);
  put(g, 3, 1); run(g, P({ up: true })); ok(g.dora.state === 'climb' && g.doraAnim() === 'climbUp', 'up a drainpipe she climbs'); settle(g);
  ok(g.doraAnim() === 'hang', 'and hangs on to it');
  run(g, P({ down: true })); ok(g.doraAnim() === 'climbDown', 'and climbs down'); settle(g);
  put(g, 3, 1); run(g, P({ left: true })); ok(g.dora.state === 'hop' && g.doraAnim() === 'jump', 'across to a ledge she hops'); settle(g);
  eq(g.dora.b, 2, 'one bay'); ok(g.doraAnim() === 'land', 'and lands');
  put(g, 1, 2); run(g, P({ up: true })); ok(g.doraAnim() === 'pullUp', 'up on to a window she pulls herself up'); settle(g);
  const h = bare(quiet(1)), c = holdsOf(h).find((x) => h.plan(1, 0, x)?.how === 'long');
  put(h, c.b, c.f); run(h, P({ right: true }), 30); eq([h.dora.b, h.dora.state], [c.b, 'idle'], 'a direction alone never jumps the gap');
  const clips = []; run(h, P({ jump: true })); ok(h.dora.state === 'long', 'then Space does, the way she last pressed');
  for (let i = 0; i < 60 && h.dora.state === 'long'; i++) { clips.push(h.doraAnim()); h.step(P()); }
  ok(clips.includes('jump') && clips.includes('fall'), 'leaping, then falling, to the far side');
  eq([h.dora.b, h.dora.f], [c.b + 3, c.f], 'and lands level, across the gap');
  ok([1, 2].every((k) => !h.holds(c.b + k, c.f)), 'over nothing but air');
}

// ---------------------------------------------------------------- washing: level with it she has it; at Enzo's window he has it
{
  const g = quiet(); const p = g.pieces.find((q) => g.piecesOn(q.b, q.f).length === 2 && Math.abs(q.b - g.enzo.b) > 1);
  put(g, p.b, p.f); const ev = run(g);
  ok(ev.some((e) => e.k === 'grab') && g.dora.carried.length === 1 && g.doraAnim() === 'grab', 'pulling level takes a piece without a key');
  const ev2 = settle(g); run(g); settle(g);
  eq(g.dora.carried.length, 2, 'and then the other');
  // full arms
  for (const q of g.pieces.filter((x) => x.state === 'pole' && Math.abs(x.b - g.enzo.b) > 1).slice(0, 3)) { put(g, q.b, q.f); ev2.push(...settle(g), ...settle(g)); }
  eq(g.dora.carried.length, CARRY_MAX, 'four fill her arms');
  ok(ev2.filter((e) => e.k === 'full').length === 1, 'said once');
  const left = g.pieces.find((x) => x.state === 'pole' && Math.abs(x.b - g.enzo.b) > 1); put(g, left.b, left.f); run(g, P(), 20);
  ok(left.state === 'pole', 'full arms take no more');
  // handing in
  { for (const assist of [true, false]) for (const [x, y] of [[0, 1], [0, -1], [1, 1], [-1, -1]]) { const h = quiet(0, { assist }); const q = h.pieces[0]; q.state = 'carried'; h.dora.carried = [q]; put(h, h.enzo.b + x, h.enzo.f + y); run(h, P(), 8); eq(h.tally.saved, assist ? 1 : 0, `a hold next to his window ${x},${y}: ${assist}`); } }
  { for (const face of [1, -1]) { const h = quiet(1); h.pieces = []; h.over = false; const b = h.lv.layout[2].indexOf(' ') - 1; put(h, b, 3); h.dora.face = face; h.aim = { x: 0, y: 1 }; const q = h.plan(1, 0); ok(q?.how === 'long', 'that is a gap'); { h.pieces = [{ ...quiet(1).pieces[0], b: 12, f: 5 }]; h.step(P({ jump: true })); eq(h.dora.state, 'long', `Space jumps the gap after arriving by Up, facing ${face}`); } } }
  put(g, g.enzo.b, g.enzo.f + 3); run(g, P(), 5); eq(g.tally.saved, 0, 'not from three floors up');
  put(g, g.enzo.b, g.enzo.f); const ev3 = run(g);
  ok(ev3.some((e) => e.k === 'give' && e.n === CARRY_MAX) && g.tally.saved === CARRY_MAX && !g.dora.carried.length, 'at his window she hands in the lot');
  ok(g.doraAnim() === 'handIn' && g.enzoAnim() === 'handIn', 'and both play it');
  const ats = g.pieces.filter((x) => x.state === 'saved').map((x) => x.at).sort((a, b) => a - b);
  ok(ats.every((t, i) => !i || t > ats[i - 1]), 'a piece at a time');
  // the assist's reach: the bay beside
  for (const assist of [true, false]) { const h = quiet(0, { assist }); const q = h.pieces[0]; q.state = 'carried'; h.dora.carried = [q]; put(h, h.enzo.b - 1, h.enzo.f); run(h); eq(h.tally.saved, assist ? 1 : 0, `from the bay beside: ${assist ? 'with' : 'not without'} the assist`); }
  const w = quiet(); w.dora.carried = [w.pieces[0]]; w.pieces[0].state = 'carried'; ok(w.enzoAnim() === 'cheer', 'he beckons while she carries'); w.dora.carried = []; w.pieces[0].state = 'pole'; ok(w.enzoAnim() === 'idle', 'and only then');
  const e0 = { ...w.enzo }; run(w, P({ right: true }), 400); eq([w.enzo.b, w.enzo.f], [e0.b, e0.f], 'and never leaves his window');
}
// a key tapped while she hands in is kept; one held since before is not, so she stops where it was let go
for (const kept of [true, false]) {
  const g = quiet(1), e = g.enzo, t = [1, -1].map((x) => [x, g.plan(x, 0, { b: e.b - 1, f: e.f })]).find(([, p]) => p && p.how !== 'long'); ok(t, 'a way on from beside Enzo');
  put(g, e.b - 1, e.f); for (const p of g.pieces) if (p.b === e.b - 1 && p.f === e.f) p.state = 'saved';
  g.dora.carried = g.pieces.filter((p) => p.state === 'pole').slice(0, CARRY_MAX); for (const p of g.dora.carried) p.state = 'carried';
  const key = P(t[0] > 0 ? { right: true } : { left: true });
  if (!kept) g.step(key); else g.step(P());
  ok(g.dora.state === 'give', 'she hands in first'); run(g, key, 1); run(g, P(), 60);
  ok((g.dora.b === t[1].b) === kept && g.dora.state === 'idle', kept ? 'a tap during the hand-in is kept' : 'a key held into the hand-in is not repeated');
}

// a key tapped in the middle of a move is kept: Up then Down at once brings her back, and Up then Up takes her two up
for (const [second, d] of [['down', 0], ['up', 2]]) {
  const g = quiet(0); g.pieces = g.pieces.slice(0, 1); Object.assign(g.pieces[0], { b: 99, f: 99 }); const c = g.cells.flat().find((q) => q.f > 0 && g.plan(0, 1, q)?.f === q.f + 1 && g.plan(0, 1, { b: q.b, f: q.f + 1 })?.f === q.f + 2); ok(c, 'a column to climb');
  put(g, c.b, c.f); g.step(P()); run(g, P({ up: true }), 3); run(g, P(), 2); ok(g.dora.state !== 'idle', 'she is on her way'); run(g, P({ [second]: true }), 3); run(g, P(), 90);
  eq(g.dora.f, c.f + d, `up, then a quick ${second}, is kept`);
}
// the first gust waits for a free arm, so what it teaches can be done; later ones do not
{
  const g = quiet(2); put(g, 4, 2); const four = g.pieces.filter((p) => Math.abs(p.b - 4) > 2).slice(0, CARRY_MAX);
  for (const p of four) p.state = 'carried'; g.dora.carried = four; g.gustAt = 0; run(g, P(), 30); ok(g.gustT < 0, 'no first gust with full arms');
  four[0].state = 'pole'; g.dora.carried = four.slice(1); run(g, P(), 2); ok(g.gustT >= 0, 'it comes when an arm is free');
}

// ---------------------------------------------------------------- the rain
{
  const g = new SquallGame(3, { level: 0 }); let early = [], caught = [];
  for (let i = 0; i < 80 * TPS && !g.over; i++) { g.step(P()); for (const e of g.events) if (e.k === 'lost') { const p = g.pieces.find((q) => q.id === e.piece); caught.push(p); if (p.b > g.front - CAUGHT_AT + 1e-6) early.push(p.id); } }
  eq(early, [], 'a piece is lost only once the rain has gone past it');
  ok(caught.length > 10 && caught.every((p) => p.at > 0), 'and each one says when, for its flight');
  ok(g.over && g.front > 6 && !g.piecesOut().length, 'the round ends when the rain has taken all that is left');
  const k = new SquallGame(3); k.dora.carried = [k.pieces[0]]; k.pieces[0].state = 'carried'; for (let i = 0; i < 80 * TPS && !k.over; i++) k.step(P());
  ok(k.over && Math.abs(k.tick / TPS - LEVELS[0].secs) < 1 && k.secondsLeft === 0 && k.frontProgress === 1, 'and at the latest when it has covered the block, as the clock and the bar say');
  eq([g.tally.saved, g.stars], [0, 0], 'idling saves nothing'); ok(g.doraAnim() === 'shiver' && g.enzoAnim() === 'idle', 'and nobody cheers');
  const h = quiet(); h.front = 3; put(h, 1, 0); run(h); ok(h.dora.soaked && h.doraAnim() === 'shiver', 'in the rain she shivers');
  h.dora.carried = [h.pieces.find((p) => p.state === 'pole')]; h.dora.carried[0].state = 'carried'; run(h, P(), 60); eq(h.dora.carried.length, 1, 'what she carries is safe');
  run(h, P({ right: true })); ok(h.dora.state !== 'idle', 'and she still moves');
  const s = new SquallGame(1, { assist: false }), a = new SquallGame(1); ok(s.frontSpeed > a.frontSpeed, 'without the assist the rain is faster');
  for (const x of [s, a]) { const t = x.secondsLeft; for (let i = 0; i < 600; i++) x.step(P()); ok(Math.abs(t - x.secondsLeft - 10) <= 1, 'the clock counts true seconds'); }
}

// ---------------------------------------------------------------- gusts and crows: only in the picture, only where taught
for (let L = 0; L < 4; L++) {
  const seen = { gust: 0, crow: 0, long: 0, far: 0 };
  for (let s = 1; s <= 12; s++) {
    const g = new SquallGame(s, { level: L }), bot = new HumanDora(rng(s), [12, 15], 0.03); const was = new Map();
    for (let i = 0; i < 120 * TPS && !g.over; i++) {
      g.step(bot.pad(g));
      for (const e of g.events) { if (e.k in seen) seen[e.k]++; if (e.k === 'crow') { const c = g.crows.find((x) => x.id === e.crow); if (!g.inView(c.b, c.f)) seen.far++; } }
      for (const p of g.pieces) { if (p.state === 'loose' && was.get(p.id) === 'pole' && !g.inView(p.b, p.f)) seen.far++; was.set(p.id, p.state); }
    }
  }
  ok((seen.gust > 0) === (L >= 2) && (seen.crow > 0) === (L === 3) && (seen.long > 0) === (L === 1 || L === 3), `stage ${L + 1} plays only what it has taught: ${JSON.stringify(seen)}`);
  eq(seen.far, 0, 'and never out of the picture');
}
{
  ok(VIEW_B >= 1 && VIEW_F >= 1, 'a picture to be in');
  const g = quiet(2); const p = g.pieces.find((q) => q.f >= 3 && Math.abs(q.b - g.enzo.b) > 2);
  p.state = 'loose'; p.looseT = 30; run(g, P(), 29); eq(p.state, 'loose', 'loose washing shakes first'); run(g, P(), 2); eq(p.state, 'falling', 'then falls');
  put(g, p.b, 1); g.pieces = g.pieces.filter((q) => q === p || q.f !== 1); let clip = ''; for (let i = 0; i < 400 && p.state === 'falling'; i++) { g.step(P()); if (p.state === 'carried') clip = g.doraAnim(); }
  eq([p.state, clip], ['carried', 'catch'], 'and being under it catches it');
  const h = quiet(2), q = h.pieces.find((x) => x.f >= 3); q.state = 'falling'; q.x = q.b; q.y = q.f; put(h, q.b > 4 ? 0 : 9, 0); run(h, P(), 800);
  eq([q.state, q.f], ['down', 0], 'missed, it lies on the ground'); put(h, q.b, 0); run(h); eq(q.state, 'carried', 'where she can still pick it up');
  const full = quiet(2); for (const x of full.pieces.slice(0, 4)) { x.state = 'carried'; full.dora.carried.push(x); } const y = full.pieces[6]; y.state = 'falling'; y.x = y.b; y.y = 2; put(full, y.b, 2); run(full); eq(y.state, 'falling', 'full arms cannot catch');
  // crows
  const mk = () => { const c = quiet(3); c.gustAt = 1e9; put(c, 4, 3); c.dora.carried = []; c.crowAt = 0; for (let i = 0; i < 300 && !c.crows.length; i++) c.step(P()); return c; };
  const c = mk(); ok(c.crows.length === 1 && c.crows[0].state === 'in', 'a crow flies in'); c.crowAt = 1e9;
  let peg = false; for (let i = 0; i < 400 && !peg; i++) { c.step(P()); peg = c.events.some((e) => e.k === 'crow-peg'); }
  ok(peg && c.pieces.some((x) => x.state === 'loose'), 'left alone it has a peg, and the piece comes loose');
  const d = mk(), cr = d.crows[0]; d.crowAt = 1e9; put(d, cr.b, cr.f); const ev = run(d); ok(ev.some((e) => e.k === 'crow-shoo') && cr.state === 'off', 'Dora coming close shoos it');
}

// ---------------------------------------------------------------- the end, scoring, seeds
for (let L = 0; L < 4; L++) {
  let worst = 3;
  for (let s = 1; s <= 12; s++) { const g = new SquallGame(s, { level: L }), bot = new HumanDora(rng(s), [24, 27], 0.08); for (let i = 0; i < 120 * TPS && !g.over; i++) g.step(bot.pad(g)); worst = Math.min(worst, g.stars); ok(g.over && g.tally.saved + g.tally.lost + g.tally.carried === g.tally.total, `stage ${L + 1} seed ${s}: every piece is accounted for`); }
  ok(worst >= 1, `stage ${L + 1}: a slow player earns a star even at the worst of twelve seeds (${worst})`);
}
{
  const g = new SquallGame(1); const need = g.need;
  for (let k = 0; k < 3; k++) { for (const p of g.pieces) p.state = 'pole'; g.pieces.slice(0, need[k]).forEach((p) => { p.state = 'saved'; }); eq(g.stars, k + 1, `${need[k]} saved is ${k + 1} stars`); g.pieces[0].state = 'pole'; eq(g.stars, k, 'one fewer is not'); }
  const done = quiet(); for (const p of done.pieces) p.state = 'saved'; run(done); ok(done.over && done.stars === 3 && done.doraAnim() === 'cheer', 'with every piece in, the round is won at once');
  const a = new SquallGame(9, { level: 3 }), b = new SquallGame(9, { level: 3 });
  for (let i = 0; i < 3000; i++) { a.step(doraPad(a)); b.step(doraPad(b)); }
  eq(JSON.stringify(a.pieces), JSON.stringify(b.pieces), 'a seed replays exactly');
  ok(JSON.stringify(new SquallGame(10).pieces) !== JSON.stringify(new SquallGame(9).pieces), 'another seed hangs other washing');
}

// ---------------------------------------------------------------- fuzz: random keys never strand Dora
for (let s = 1; s <= 8; s++) {
  const g = new SquallGame(s, { level: s % 4 }), r = rng(s * 101); let bad = 0, last = 0, lx = 0, ly = 0;
  for (let i = 0; i < 100 * TPS && !g.over; i++) {
    const k = () => r() < 0.3; g.step({ left: k(), right: k(), up: k(), down: k(), jump: r() < 0.05 });
    const d = g.dora; if (d.state === 'idle' && !g.holds(d.b, d.f) || d.carried.length > CARRY_MAX || !Number.isFinite(d.x + d.y)) bad++;
    if (d.x !== lx || d.y !== ly) { last = i; lx = d.x; ly = d.y; }
  }
  eq(bad, 0, `fuzz ${s}: always on a hold`); ok(g.tick - last < 300, `fuzz ${s}: never frozen`);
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
  const seen = new Set();
  for (let L = 0; L < 4; L++) { const g = new SquallGame(4, { level: L }); for (let i = 0; i < 5000; i++) { g.step(doraPad(g)); seen.add(g.doraAnim()); seen.add(g.enzoAnim()); } }
  ok([...seen].every((s) => CLIP[s]), 'every state the engine plays has a clip');
}

// ---------------------------------------------------------------- the save
{
  const f = freshSave();
  for (const bad of [null, '', '{', '1', 'null', '[]', '"x"', '{"v":2}', '{"v":3}', '{"v":3,"best":7,"level":"a","rounds":-1,"muted":1,"assist":0}']) eq(parseSave(bad), f, `a save of ${bad} is a fresh one`);
  const good = withResult(f, 0, { saved: 10, total: 18, stars: 1 }); eq(parseSave(JSON.stringify(good)), good, 'a save reads back as written');
  eq([openStages(f), openStages(good)], [1, 2], 'a star opens the next stage');
  eq(openStages(withResult(f, 0, { saved: 2, total: 18, stars: 0 })), 1, 'no star does not');
  eq(withResult(good, 0, { saved: 9, total: 18, stars: 1 }).best[0].saved, 10, 'a worse round keeps the best');
  const odd = parseSave(JSON.stringify({ v: 3, best: [{ saved: 99, total: 18, stars: 1 }, { saved: 5, total: 22, stars: 2 }, { saved: 1, total: 2, stars: 9 }, 'x', 1, 2], level: 3, muted: true }));
  eq([odd.best, odd.level, odd.muted, openStages(odd)], [[null, { saved: 5, total: 22, stars: 2 }, null, null], 0, true, 1], 'only what is wrong in a save is lost, and no stage is open past a gap');
}

console.log(`PASS Squall: ${n} checks — every key from every hold, Space, reach, grabbing, handing in, the rain, gusts, crows, scoring, seeds, the fuzz, the clips and the save`);
