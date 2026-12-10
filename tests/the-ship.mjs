// The Ship rules: run by `npm test` against the compiled engine. Movement (run, jump, ladders, thin ledges, deep water
// and swimming), the trolley, the gondola and the line launcher, the peel, the explanations for Enzo's jobs, the swap
// rule, saving, falls and KOs, each boss's weak state, then every room's connectivity in both states with the nav
// planner, the signs, and (last, in its own section) the painted files.
//   node tests/the-ship.mjs [--quick]   (--quick skips the connectivity sweep)
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Ship, NOINP, BH, newBody, cellAt, isSolid, RUN } from '../.checks/the-ship-game.js';
import { plan } from '../.checks/the-ship-nav.js';
import { ROOMS, ROOM, W, H, TALK } from '../.checks/the-ship-world.js';
import { allAssets } from '../.checks/the-ship-art.js';

const quick = process.argv.includes('--quick');
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; }, eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const I = (o = {}) => ({ ...NOINP, ...o });
/** a game past the intro, with every first-time talk already seen so the tests aren't paused by dialogue */
function fresh(assist = true) {
  const G = new Ship(1); G.settings.assist = assist; G.newGame(); G.cut = null; G.talk = null; G.talkQ = [];
  for (const k of ['keeper', 'crane', 'motor', 'bridge', 'winch']) G.seen[`boss:${k}`] = true;
  for (const a of ['shoppes', 't1', 't2', 't3', 'sky', 'hull', 'bow']) G.seen[`area:${a}`] = true;
  return G;
}
const run = (G, frames, inp = I(), until) => { for (let k = 0; k < frames; k++) { G.step(typeof inp === 'function' ? inp(k) : inp); if (until && until()) return k + 1; } return until ? 0 : frames; };
const press = (G, o) => { G.step(I(o)); };
const evs = (G, frames, inp = I()) => { const out = []; for (let k = 0; k < frames; k++) { G.step(typeof inp === 'function' ? inp(k) : inp); out.push(...G.events); } return out; };

/* ── the key that closes a dialogue does not also jump (it dropped first-timers off ladders) ── */
{
  const G = fresh(); G.warp('s4', { x: 300, y: 520 }); run(G, 30);
  const y = G.b.y; G.queueTalk('valveHint');
  while (G.talk) press(G, { jumpP: true, jump: true });
  run(G, 10, I({ jump: true })); eq(G.b.y, y, 'closing a dialogue with Space does not jump');
  run(G, 20); press(G, { jumpP: true, jump: true }); run(G, 5, I({ jump: true })); ok(G.b.y < y, 'a fresh Space a moment later does');
}

/* ── run speed and jump height ── */
{
  const G = fresh(); G.warp('s4', { x: 300, y: 520 });
  run(G, 5); const x0 = G.b.x; run(G, 60, I({ r: true }));
  ok(Math.abs(G.b.x - x0 - RUN) < 2, `runs ${RUN} px a second (${(G.b.x - x0).toFixed(1)})`);
  run(G, 10); const y0 = G.b.y; let top = y0;
  run(G, 90, (k) => I({ jump: true, jumpP: k === 0 }), () => { top = Math.min(top, G.b.y); return false; });
  ok(y0 - top > 125 && y0 - top < 140, `a held jump rises about 136 px (${(y0 - top).toFixed(1)})`);
  ok(G.b.ground && G.b.y === y0, 'and lands back on the floor');
  top = y0; run(G, 90, (k) => I({ jump: k === 0, jumpP: k === 0 }), () => { top = Math.min(top, G.b.y); return false; });
  ok(y0 - top < 90 && y0 - top > 30, `a tapped jump is lower (${(y0 - top).toFixed(1)})`);
}

/* ── ladders: grab, climb, climb off at the top; thin ledges: jump up through, Down+Space drops ── */
{
  const G = fresh(); G.warp('s1', { woke: ['shoppes'], x: 1140, y: 640 });
  eq(G.state, 'ship', 's1 is in its ship state');
  press(G, { u: true }); eq(G.b.mode, 'ladder', 'Up at a ladder grabs it');
  const y0 = G.b.y; run(G, 30, I({ u: true }));
  ok(Math.abs(y0 - G.b.y - 85) < 4, `climbs 170 px a second (${(y0 - G.b.y).toFixed(1)})`);
  run(G, 30); ok(G.b.mode === 'ladder' && Math.abs(G.b.y - (y0 - 85)) < 4, 'and holds still on the ladder with no keys');
  const e = evs(G, 200, I({ u: true }));
  ok(e.includes('climboff'), 'climbs off at the top');
  eq([G.b.mode, G.b.y, G.b.ground], ['norm', 240, true], 'standing on the catwalk');
  run(G, 40, I({ l: true })); ok(G.b.y === 240 && G.b.ground, 'and walks along it');
  run(G, 1, I({ d: true, jump: true, jumpP: true })); run(G, 20);
  ok(G.b.y > 280, 'Down+Space drops through the thin catwalk');
  run(G, 120); eq([G.b.y, G.b.ground], [520, true], 'onto the thin ledge below');
  // jump up through a thin ledge from below (s1 row 13, cols 20-24)
  G.warp('s1', { woke: ['shoppes'], x: 880, y: 640 });
  run(G, 80, (k) => I({ jump: true, jumpP: k === 0 }));
  eq([G.b.y, G.b.ground], [520, true], 'a jump goes up through a thin ledge and lands on it');
  // a ladder top is a floor too, and Down climbs back onto it
  G.warp('s1', { woke: ['shoppes'], x: 1140, y: 240 }); run(G, 5);
  eq(G.b.y, 240, 'the top of a ladder holds you up');
  press(G, { d: true }); eq(G.b.mode, 'ladder', 'Down at a ladder top climbs on');
  const e2 = evs(G, 300, I({ d: true })); ok(e2.includes('land') && G.b.y === 640 && G.b.mode === 'norm', 'and climbs down to the floor');
}

/* ── deep water: without goggles you go back to the last ledge; with them you swim and jump out ── */
{
  const G = fresh(); G.warp('s3', { x: 380, y: 480 }); run(G, 5);
  const safe = { ...G.safe };
  ok(run(G, 90, I({ r: true }), () => G.events.includes('return')), 'walking into deep water without goggles sends you back');
  ok(G.msg.startsWith('Too deep to swim down'), `with the "too deep" message (${G.msg})`);
  ok(G.b.y === 480 && Math.abs(G.b.x - safe.x) < 80 && G.b.x < 440, 'onto the last ledge');
  eq(G.hp, G.maxHp, 'and no damage');
  const D = fresh(); D.warp('s3', { ab: ['dive'], x: 380, y: 480 }); run(D, 5);
  const e3 = evs(D, 40, I({ r: true }));
  ok(e3.includes('splash') && D.b.mode === 'swim', 'with the goggles you dive in');
  const y1 = D.b.y; run(D, 30, I({ d: true })); ok(D.b.y > y1 + 60, 'and swim down');
  run(D, 120, I({ u: true })); ok(D.b.mode === 'swim', 'up to the surface');
  const e4 = evs(D, 1, I({ jump: true, jumpP: true }));
  ok(e4.includes('jump') && D.b.mode === 'norm' && D.b.vy < 0, 'Space at the surface jumps out');
  run(D, 30, I({ jump: true, l: true })); run(D, 20);
  ok(D.b.ground && D.b.y === 480, 'and back onto the side');
}

/* ── the trolley: chained without the key, end to end with it ── */
{
  const G = fresh(); G.warp('t1c', { woke: ['t1'], x: 500, y: 480 }); run(G, 3);
  press(G, { act: true });
  ok(!G.riding && G.msg.includes('chained to its rail') && G.msg.includes('housekeeper'), `no key: the chained-trolley message (${G.msg})`);
  const T = fresh(); T.warp('t1c', { woke: ['t1'], ab: ['trolley'], x: 500, y: 480 }); run(T, 3);
  ok(T.prompt.includes('ride the trolley'), 'with the key, X is offered');
  press(T, { act: true }); eq(T.riding?.kind, 'trolley', 'X boards');
  const e = evs(T, 300, I(), () => false);
  ok(e.includes('stop') && Math.abs(T.b.x - 1180) < 1, `and it rides to the far end (${T.b.x})`);
  ok(T.prompt.includes('hop off'), 'where it offers to hop off or ride back');
  press(T, { act: true }); run(T, 10); ok(T.riding.moving && T.b.x < 1180, 'X rides it back');
  run(T, 300); ok(Math.abs(T.b.x - 500) < 1, 'to where it started');
  press(T, { jumpP: true, jump: true }); ok(!T.riding && T.b.vy < 0, 'Space jumps off');
}

/* ── the gondola ── */
{
  const G = fresh(); G.warp('t3a', { ab: ['trolley'], x: 100, y: 480 }); run(G, 3);
  press(G, { act: true }); ok(!G.riding && G.msg.includes('harness'), 'no harness: the gondola explains itself');
  const C = fresh(); C.warp('t3a', { ab: ['trolley', 'gondola'], x: 100, y: 480 }); run(C, 3);
  press(C, { act: true }); eq(C.riding?.kind, 'gondola', 'with the harness X boards the gondola');
  const v = C.riding, end = C.vehPosAt(v, v.len);
  const k = run(C, 900, I(), () => !v.moving);
  ok(k > 0 && Math.hypot(C.b.x - end.x, C.b.y - end.y) < 1, `it rides the whole cable to (${end.x}, ${end.y})`);
  press(C, { jumpP: true, jump: true }); ok(!C.riding, 'and Space hops off');
}

/* ── the line launcher: zip, hang, chain, jump off; Enzo is told it is Dora's ── */
{
  const G = fresh(); G.warp('h2', { ab: ['line'], x: 240, y: 640 }); run(G, 3);
  eq(G.prompt, 'X: fire the line', 'near a ring Dora is offered the line');
  press(G, { r: true, act: true }); ok(G.zip?.id === 'h2:11,9', 'X fires it at the ring ahead');
  run(G, 120, I(), () => !!G.ring); ok(G.ring?.id === 'h2:11,9' && G.b.y === G.ring.y + 58, 'and pulls her up to hang from it');
  run(G, 30); ok(G.ring && G.pose === 'hang', 'she hangs there');
  press(G, { r: true, act: true }); run(G, 120, I(), () => !!G.ring);
  eq(G.ring?.id, 'h2:19,9', 'X again chains to the next ring');
  press(G, { jumpP: true, jump: true }); ok(!G.ring && G.b.vy < 0, 'Space jumps off');
  const E = fresh(); E.warp('h2', { ab: ['line'], x: 240, y: 640 }); E.lead = 'enzo'; run(E, 3);
  press(E, { r: true, act: true });
  ok(!E.zip && E.msg === "The line launcher is Dora's. Tab to swap.", `Enzo gets the hint (${E.msg})`);
  // a foe in swing reach takes X before the line
  const F = fresh(); F.warp('p4', { woke: ['shoppes', 't1', 't2', 't3', 'sky'], ab: ['line', 'dive'], x: 1000, y: 480 }); run(F, 2);
  const f = F.foes.find((x) => x.x > 900); f.x = 1050; f.face = 1; f.t = 9; f.st = 'walk'; F.b.face = 1;
  press(F, { act: true }); run(F, 10);
  ok(!F.zip && !F.ring && f.hp === 1, 'under a ring, X swings at a foe in reach instead of firing the line');
}

/* ── the peel: the pump room becomes a ship, a ladder opens at col 27 ── */
{
  const G = fresh(); G.warp('s4', { x: 900, y: 520 }); G.lead = 'enzo'; run(G, 2);
  eq(G.state, 'hotel', 's4 starts as the hotel');
  ok(G.grid.t.every((row) => row[27] !== 'H'), 'with no ladder');
  eq(G.prompt, 'X: start the pump', 'Enzo is offered the pump');
  const e = evs(G, 60, (k) => I({ act: k === 0 }));
  ok(e.includes('wrench') && e.includes('peel'), 'X works it and the peel starts');
  run(G, 200, I(), () => !!G.talk);
  eq([G.state, G.woke.shoppes, G.talk?.key], ['ship', true, 'peel_shoppes'], 'the area wakes and Enzo and Dora talk about it');
  ok([0, 1, 5, 8, 11].every((r) => G.grid.t[r][27] === 'H'), 'a ladder now climbs at col 27');
  ok(!G.overlapsSolid(G.b) && G.b.ground, 'and the hero stands clear of the new walls');
  eq(G.neighbour('s4', 'U'), 't1a', 'it leads up into Tower 1');
  // every breaker's peel leaves the hero standing clear
  for (const [room, beaten, woke] of [['t1e', ['keeper'], ['shoppes']], ['t2e', ['keeper', 'crane'], ['shoppes', 't1']], ['t3e', ['keeper', 'crane', 'motor'], ['shoppes', 't1', 't2']], ['p5', ['keeper', 'crane', 'motor', 'bridge'], ['shoppes', 't1', 't2', 't3']]]) {
    const P = fresh(); P.warp(room, { beaten, woke, ab: ['trolley', 'gondola', 'dive'] });
    const E = P.grid.things.find((t) => t.k === 'E'); P.warp(room, { x: E.x - 20, y: P.floorBelow(E.c, E.r) }); P.lead = 'enzo'; run(P, 2);
    press(P, { act: true }); run(P, 60);
    if (room === 'p5') { eq(P.talk?.key, 'beat_bridge', 'the master breaker warns first'); while (P.talk) press(P, { jumpP: true }); ok(!P.woke.sky, 'and does nothing yet'); run(P, 30); press(P, { act: true }); run(P, 60); }
    run(P, 200, I(), () => P.woke[ROOM[room].area] && !P.peel);
    ok(P.woke[ROOM[room].area] && P.state === 'ship' && !P.overlapsSolid(P.b), `${room}: the breaker wakes the area and the hero is clear of walls`);
    if (room === 'p5') { eq(P.cut?.id, 'cut-liftoff', 'the master breaker lifts the SkyPark off'); eq(P.posOf('p5')[0], 'air', 'and the SkyPark moves to the air map'); }
  }
}

/* ── Enzo's jobs: valves, hatches and breakers explain themselves ── */
{
  const G = fresh(); G.warp('s2', { x: 340, y: 640 }); run(G, 2);
  eq(G.prompt, 'A valve: Tab to Enzo', 'Dora at the valve is told to swap');
  press(G, { act: true });
  ok(G.msg.startsWith("Valves are Enzo's job") && G.talk?.key === 'valveHint', 'X as Dora: "Enzo\'s job" and Enzo says so');
  G.talk = null; ok(!G.opened['s2:8,14'], 'and the valve stays shut');
  run(G, 200, I({ r: true }));
  ok(G.b.x < 18 * 40 && G.msg.includes('sluice gate is shut'), 'the shut gate stops you and says why');
  const S = fresh(); S.warp('s3', { x: 1040, y: 480 }); run(S, 60, I({ r: true }));
  ok(S.b.x < 1120 && S.msg.includes("Enzo's spanner opens it") && S.msg.includes('Tab'), `bumping a hatch as Dora gives a hint (${S.msg})`);
  S.lead = 'enzo'; S.hintT = {}; run(S, 5, I({ r: true }));
  ok(S.msg.includes('Face it and press X'), 'and as Enzo too');
  press(S, { act: true }); run(S, 60);
  ok(S.opened['s3:28,9'] && cellAt(S.grid, 28, 10) === '.', 'X as Enzo opens the hatch');
  const B = fresh(); B.warp('t1e', { x: 1180, y: 640 }); B.lead = 'enzo'; run(B, 2);
  press(B, { act: true });
  ok(B.msg.includes("won't let anyone near the breaker") && !B.peel && !B.woke.t1, `the breaker is refused while the boss is up (${B.msg})`);
  // and X there still swings: the keeper is dizzy right beside the breaker
  const K = fresh(); K.warp('t1e', { x: 1136, y: 640 }); run(K, 2);
  Object.assign(K.boss, { st: 'stun', t: 3, x: 1192 }); K.b.face = 1;
  press(K, { act: true }); run(K, 12);
  eq(K.boss.hp, K.boss.max - 1, 'X beside the guarded breaker still hits the dizzy keeper');
}

/* ── the swap rule ── */
{
  const G = fresh(); G.warp('s4', { x: 400, y: 520 }); run(G, 30, I({ r: true })); run(G, 3);
  press(G, { swap: true }); eq(G.lead, 'enzo', 'Tab swaps on the ground');
  ok(G.events.includes('swap') && G.msg.startsWith('Enzo leads'), 'and says who leads');
  run(G, 1, I({ jump: true, jumpP: true })); run(G, 4, I({ jump: true }));
  press(G, { swap: true });
  eq([G.lead, G.msg], ['enzo', 'Land first, then swap.'], 'in the air: "Land first, then swap."');
}

/* ── saving at a bell and loading it back ── */
{
  const G = fresh(); G.warp('t1d', { woke: ['shoppes'], x: 900, y: 600 }); run(G, 3);
  const e = evs(G, 200, I({ r: true }));
  ok(e.includes('save') && G.bell.room === 't1d', 'walking past a bell saves');
  G.opened['x'] = true; G.ab.trolley = true; G.hearts = 1;
  const s = JSON.parse(JSON.stringify(G.toSave()));
  const L = new Ship(5); ok(L.fromSave(s), 'the save loads');
  eq([L.room, L.b.x, L.b.y, L.title], ['t1d', G.bell.x, G.bell.y, false], 'you are put at the bell');
  eq([L.woke, L.ab, L.opened, L.hearts, L.hp, L.state], [G.woke, G.ab, G.opened, 1, L.maxHp, 'hotel'], 'with progress, hearts and full health');
  eq(JSON.stringify(L.toSave()), JSON.stringify({ ...s, room: 't1d' }), 'and saves the same again');
  ok(!new Ship().fromSave({ v: 2 }) && !new Ship().fromSave(null), 'other versions are ignored');
}

/* ── falls go back to the last ledge (no damage with assist), KOs to the bell ── */
{
  const G = fresh(); G.warp('h1', { ab: ['line'], x: 200, y: 640 }); run(G, 5);
  const hp = G.hp;
  ok(run(G, 240, I({ r: true }), () => G.events.includes('fall')) && G.b.y === 640 && G.b.x < 290, `a fall into the sky lands you back on the last ledge (${G.b.x}, ${G.b.y})`);
  eq(G.hp, hp, 'with assist, at no cost');
  const A = fresh(false); A.warp('h1', { ab: ['line'], x: 200, y: 640 }); run(A, 5);
  const hp2 = A.hp; run(A, 240, I({ r: true }), () => A.events.includes('fall')); eq(A.hp, hp2 - 1, 'without assist a fall costs a heart');
  eq([G.maxHp, A.maxHp], [8, 5], 'assist gives 8 hearts, 5 without');
  const K = fresh(); K.warp('t1d', { woke: ['shoppes'] }); run(K, 3);
  const bell = { ...K.bell }; eq(bell.room, 't1d', 'the bell is set');
  K.warp('t1c'); K.hp = 1; K.damage(1);
  ok(K.ko > 0 && K.events.includes('ko'), 'the last heart is a KO');
  run(K, 200);
  eq([K.room, K.b.x, K.b.y, K.hp], [bell.room, bell.x, bell.y, K.maxHp], 'which wakes you at the bell, healed');
}

/* ── each boss can be hurt only in its weak state ── */
{
  const at = (room, extra = {}) => { const G = fresh(); G.warp(room, extra); return G; };
  const swing = (G, x, face, who = 'dora') => { G.lead = who; G.b = newBody(x, G.b.y); G.b.ground = true; G.b.face = face; G.atk = 0; G.inv = 9; press(G, { act: true }); run(G, 14); };
  // keeper: only while dizzy
  let G = at('t1e'); let B = G.boss; B.x = 600; B.st = 'walk'; B.t = 9;
  swing(G, 510, 1); eq(B.hp, B.max, 'keeper: walking, she shrugs it off');
  ok(G.msg.includes('charge into a wall'), 'with a tip about the wall');
  B.st = 'stun'; B.t = 3; B.x = 600; G.atk = 0; swing(G, 510, 1); eq(B.hp, B.max - 1, 'keeper: dizzy, she takes the hit');
  // crane: only with its motor box open
  G = at('t2e'); B = G.boss; B.x = 600; B.y = 640; B.st = 'aim'; B.t = 9;
  swing(G, 500, 1); eq(B.hp, B.max, 'crane: aiming, it clanks');
  B.st = 'open'; B.t = 3; swing(G, 500, 1); eq(B.hp, B.max - 1, 'crane: open, it takes the hit');
  // motor: only the exposed brake, and only Enzo's spanner
  G = at('t3e'); B = G.boss; B.st = 'idle'; B.t = 9;
  swing(G, 300, -1, 'enzo'); eq(B.hp, B.max, 'motor: brake shut, nothing');
  B.st = 'brake'; B.t = 4; swing(G, 300, -1, 'dora'); eq(B.hp, B.max, "motor: Dora's suitcase does nothing to the brake");
  ok(G.msg.includes('Tab to Enzo'), 'and she is told to swap');
  B.hitT = 0; swing(G, 300, -1, 'enzo'); eq(B.hp, B.max - 1, "motor: Enzo's spanner on the open brake counts");
  // bridge: only while it peers down
  G = at('p5', { ab: ['dive'] }); B = G.boss; B.st = 'idle'; B.t = 9;
  swing(G, 410, -1); eq(B.hp, B.max, 'bridge: not peering, nothing');
  B.st = 'peer'; B.t = 3; swing(G, 410, -1); eq(B.hp, B.max - 1, 'bridge: peering, the eye takes the hit');
  // winch: the clutch when the anchor bites, then Enzo's brake
  G = at('b2', { ab: ['line', 'dive', 'trolley', 'gondola'], woke: ['sky'] }); B = G.boss; B.st = 'swing'; B.t = 1.05;
  swing(G, 990, 1); eq([B.hp, B.st], [B.max, 'swing'], 'winch: swinging, nothing');
  B.st = 'bite'; B.t = 4; swing(G, 990, 1); eq([B.hp, B.st], [B.max, 'clutch'], 'winch: the bite lets you knock the clutch free');
  G.talk = null; B.hitT = 0; G.quiet = 0; swing(G, 990, 1, 'dora'); eq(B.hp, B.max, "winch: Dora can't turn the brake");
  B.hitT = 0; G.quiet = 0; swing(G, 990, 1, 'enzo'); eq([B.hp, B.st], [B.max - 1, 'swing'], "winch: Enzo's brake does, and it swings again");
  const t0 = B.t; run(G, 60); ok(B.t > t0 + 0.9, 'the winch swing clock runs (it bites every second swing)');
  // the bridge's beam skims its own deck
  G = at('p5', { ab: ['dive'] }); B = G.boss; G.b = newBody(900, 480); G.b.ground = true; B.st = 'sweep'; B.beamX = 800;
  const e = evs(G, 30); ok(e.includes('hurt'), 'the bridge beam hits a hero standing on the deck');
}

/* ── signs ── */
{
  for (const d of ROOMS) for (const st of ['hotel', 'ship']) {
    const m = d[st]; if (!m) continue;
    const count = m.join('').split('i').length - 1;
    const signs = (st === 'ship' ? d.signsShip ?? d.signs : d.signs) ?? [];
    for (let k = 0; k < count; k++) ok(typeof signs[k] === 'string' && signs[k].length > 10, `${d.id} ${st}: sign ${k + 1} has text`);
    eq(signs.length, count, `${d.id} ${st}: every sign text has a sign to read it at`);
  }
  for (const d of ROOMS) for (const st of ['hotel', 'ship']) if (d[st]) eq(d[st].length === 18 && d[st].every((r) => r.length === 32), true, `${d.id} ${st} is 32×18`);
  for (const k of ['intro', 'valveHint', 'peel_shoppes', 'boss_keeper', 'beat_keeper', 'peel_t1', 'boss_crane', 'beat_crane', 'peel_t2', 'boss_motor', 'beat_motor', 'peel_t3', 'got_dive', 'boss_bridge', 'beat_bridge', 'liftoff', 'boss_winch', 'winch_brake', 'ending']) ok(TALK[k]?.length, `talk ${k}`);
}

/* ── connectivity: every room in both states, with the abilities you hold when you first get there ── */
if (!quick) {
  const t0 = performance.now(), MAX = 200000;
  const G = new Ship(1); G.title = false;
  const abOf = (d, st) => {
    const a = { shoppes: [[], []], t1: [[], ['trolley']], t2: [['trolley'], ['trolley', 'gondola']], t3: [['trolley', 'gondola'], ['trolley', 'gondola']],
      sky: [['trolley', 'gondola', 'dive'], ['trolley', 'gondola', 'dive', 'line']], hull: [[], ['trolley', 'gondola', 'dive', 'line']], bow: [[], ['trolley', 'gondola', 'dive', 'line']] }[d.area][st === 'ship' ? 1 : 0];
    if (st === 'hotel' && (d.id === 'p1' || d.id === 'p2')) return a.filter((x) => x !== 'dive');   // the goggles are in p2
    if (st === 'ship' && d.id === 'p5') return a.filter((x) => x !== 'line');                       // the launcher is in p5's locker
    return a;
  };
  const worldOf = (abs) => {
    const open = {}; for (const s of 'LRUD') open[s] = !!G.neighbour(G.room, s);
    return { grid: G.grid, vehs: G.vehs, rings: G.rings, swim: abs.includes('dive'), trolley: abs.includes('trolley'), gondola: abs.includes('gondola'), line: abs.includes('line'), open, vehEnd: (v, e) => G.vehPosAt(v, e ? v.len : 0) };
  };
  const stand = (c, r) => { for (let rr = r; rr < 18; rr++) { const ch = cellAt(G.grid, c, rr); if (isSolid(ch) || ch === '=') return rr * 40; } return null; };
  const exits = () => 'LRUD'.split('').filter((s) => G.neighbour(G.room, s) && G.edgeOpen(G.room, s));
  function entries() {
    const out = [];
    for (const s of exits()) {
      const cells = [];
      for (let k = 0; k < (s === 'L' || s === 'R' ? 18 : 32); k++) { const c = s === 'L' ? 0 : s === 'R' ? 31 : k, r = s === 'U' ? 0 : s === 'D' ? 17 : k; if (!isSolid(G.grid.t[r][c])) cells.push([c, r]); }
      if (s === 'L' || s === 'R') { const [c, r] = cells[cells.length - 1]; const y = stand(c, r); if (y !== null && y <= 720) out.push([s, newBody(s === 'L' ? 16 : W - 16, y)]); }
      else { const lad = cells.find(([c, r]) => G.grid.t[r][c] === 'H'); if (lad) { const b = newBody(lad[0] * 40 + 20, s === 'U' ? 60 : H - 4); b.mode = 'ladder'; out.push([s, b]); } }
    }
    for (const t of G.grid.things) if (t.k === 'B' || t.k === '@') out.push([t.k, newBody(t.x, G.floorBelow(t.c, t.r))]);
    return out;
  }
  function targets() {
    const out = [];
    for (const s of exits()) out.push([s, (b) => (s === 'L' ? b.x < 0 : s === 'R' ? b.x > W : s === 'U' ? b.y < BH / 2 : b.y - BH > H)]);
    for (const t of G.grid.things) {
      if (t.k === 'D' && G.grid.t[t.r - 1]?.[t.c] === 'D') continue;
      if (!'VEDB!'.includes(t.k)) continue;
      const f = t.k === 'D'
        ? (b) => b.ground && b.y > t.r * 40 && b.y <= (t.r + 3) * 40 + 2 && (Math.abs(b.x - t.c * 40) < 30 || Math.abs(b.x - t.c * 40 - 40) < 30)
        : (b) => b.ground && b.mode === 'norm' && Math.abs(b.x - t.x) < 40 && Math.abs(b.y - 20 - t.y) < 50;
      out.push([t.k + t.c, f]);
    }
    for (const v of G.vehs) for (const e of [0, 1]) { const p = G.vehPosAt(v, e ? v.len : 0); out.push([`${v.kind[0]}${e ? 'end' : 'start'}`, (b) => b.ground && Math.abs(p.x - b.x) < 52 && Math.abs(p.y - b.y) < 64]); }
    return out;
  }
  /** which targets each entry can't reach: "room.state entry>target" */
  function sweep(d, st, abs, opened = {}) {
    G.woke = {}; if (st === 'ship') G.woke[d.area] = true; G.opened = opened; G.landed = false;
    G.loadRoom(d.id);
    const W0 = worldOf(abs), tg = targets(), miss = [];
    for (const [name, b] of entries()) {
      const res = plan(W0, b, null, MAX);
      ok(res.nodes < MAX, `${d.id} ${st} from ${name}: the search finished (${res.nodes} nodes)`);
      for (const [tn, f] of tg) if (tn !== name && !res.seen.some(f)) miss.push(`${d.id}.${st[0]} ${name}>${tn}`);
    }
    return miss;
  }
  const miss = [];
  for (const d of ROOMS) for (const st of ['hotel', 'ship']) if (d[st]) miss.push(...sweep(d, st, abOf(d, st)));
  // the only places you can't get to yet are behind a shut gate or hatch, deep water, or a one-way drop
  const t3b = (st) => ['L>U', 'L>D', 'L>B23', 'U>L', 'U>gstart', 'U>gend', 'D>L', 'D>gstart', 'D>gend', 'B>L', 'B>gstart', 'B>gend'].map((x) => `t3b.${st} ${x}`);
  const GATED = [
    's2.h L>R', 's2.h R>L', 's2.h R>V8',          // the sluice gate, until Enzo turns the valve
    's3.h L>R', 's3.h R>L', 's3.s L>R', 's3.s R>L', // the hatch past the Rain Oculus pool
    ...t3b('h'), ...t3b('s'),                       // Tower 3's facade hatch splits the gondola side from the ladder side
    'p2.h L>R', 'p2.h L>!28', 'p2.h R>L',           // the infinity pool, until the goggles (which are on the east side)
    'h1.s L>U',                                     // the hull is crossed westward: no climbing back up to the stern
  ];
  console.log(`connectivity: ${miss.length} gated or one-way legs, sweep took ${((performance.now() - t0) / 1000).toFixed(1)} s`);
  eq(miss, GATED, `the only unreachable legs are the known gated ones (got: ${miss.join(', ')})`);
  // and each gate, once open, joins its room up
  eq(sweep(ROOM.s2, 'hotel', [], { 's2:8,14': true }), [], 's2: with the valve turned, the whole room connects');
  eq(sweep(ROOM.s3, 'hotel', [], { 's3:28,9': true }), [], 's3 (hotel): with the hatch open, the whole room connects');
  eq(sweep(ROOM.s3, 'ship', [], { 's3:28,9': true }), [], 's3 (ship): the same');
  for (const st of ['hotel', 'ship']) eq(sweep(ROOM.t3b, st, ['trolley', 'gondola'], { 't3b:20,5': true }), [], `t3b (${st}): with the hatch open, the gondola side reaches the ladder and the bell`);
  eq(sweep(ROOM.p2, 'hotel', ['trolley', 'gondola', 'dive']), [], 'p2: with the goggles, the pool is crossed both ways');
}

console.log(`the-ship: ${n} checks pass`);

/* ── painted files: art is still being painted, so this is its own section, last ── */
{
  const root = fileURLToPath(new URL('../public/', import.meta.url));
  const files = allAssets(), missing = files.filter((f) => !existsSync(root + f));
  console.log(`the-ship art: ${files.length - missing.length}/${files.length} painted files present`);
  if (missing.length) {
    console.log(`  missing ${missing.length}, e.g. ${missing.slice(0, 8).join(', ')}`);
    console.log('the-ship art: FAILED (painted files missing)');
    process.exit(1);
  }
}
