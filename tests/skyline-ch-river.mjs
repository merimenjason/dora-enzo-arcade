// Skyline Guardians, chapter 2: Up the river. Packet C-river's engine tests (docs/skyline-chapters.md, 'Chapter 2'):
//  - the layout: beacons, starts and the tug's sweep are clear of the city's solids, the boat's trip is on the water;
//  - each stage's one new idea, checked by hand: out of the ring the boat stops and honks; a blasted carrier drops its
//    cooler and the cooler is caught in its column and landed; riders come from behind; the hatch only takes hits from
//    behind, the red column hurts whoever is still in it, and a retry resets the stage;
//  - the human-delay bots (casual and steady, help on and off, five seeds) clear the whole chapter;
//  - the boss rule: a player who never dodges still sinks the tug with help on, and is knocked out with help off;
//  - the first-timer model (as tests/skyline-catch.mjs): each stage played from what is on screen only, 12, 20 and 28
//    ticks late, keys through the page's turn easing, 100 seeds; help on must clear first try in at least 90, help off
//    in at least 70. "First try" means: no knock-out (2.3, 2.4), every cooler caught on its first fall (2.2), and the
//    boat home within 150 s (2.1), all within four minutes.
//   node tests/skyline-ch-river.mjs           check (npm test)
//   node tests/skyline-ch-river.mjs --print   print the tables only
import assert from 'node:assert/strict';
import { NONE, BODY_Y, TURN, TurnEase, rng, wrap, fwdOf, insideSolid } from '../.checks/skyline-game.js';
import { MINDS, RECKLESS } from '../.checks/skyline-ai.js';
import { ChapterGame, playChapter } from '../.checks/skyline-story.js';
import { CHAPTERS } from '../.checks/skyline-chapters.js';
import { RIVER_W, riverDist } from '../.checks/skyline-districts.js';
import { stationById } from '../.checks/skyline-mrt.js';
import { CHAPTER, riverOf, BOAT_PATH, TUG, QUAY_PAD, hatchAt, escort, coolers, riders, tugBoss, TUGBOSS } from '../.checks/skyline-chapter-river.js';
const print = process.argv.includes('--print'), arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? Number(process.argv[i + 1]) : null; };
// --stage n [--seeds k]: only the first-timer model on stage n (1-4), k seeds, printed (for tuning)
const ONLY = arg('--stage'), SEEDS = arg('--seeds') ?? 100;
let n = 0; const ok = (v, m) => { if (!print) assert.ok(v, m); n++; };
const I = (o = {}) => ({ ...NONE, ...o });
const run = (g, o, ticks) => { const ev = []; for (let k = 0; k < ticks; k++) ev.push(...g.step(I(o))); return ev; };
const stage = (s, assist = true, seed = 1) => { const g = new ChapterGame({ chapter: CHAPTER, seed, assist, stage: s }); g.begin(s, true); return g; };
const fly = (g, x, y, z, yaw = 0) => Object.assign(g.hero, { x, y, z, yaw, vx: 0, vy: 0, vz: 0, state: 'fly', t: 0, pad: null, left: null });

if (ONLY === null) {
// ---- the chapter's shape ----
ok(CHAPTER.n === 2 && CHAPTER.id === 'river' && CHAPTER.district === 'river' && CHAPTER.station === 'clarke-quay-mrt' && CHAPTER.stages.length === 4 && !CHAPTER.ready, 'chapter 2: four stages, on Clarke Quay station, not live yet');
ok(CHAPTERS.find((c) => c.id === 'river').stages.length === 4, 'the registry lists it');
ok(CHAPTER.stages.every((s, i) => s.id === `river-${i + 1}` && s.name && s.idea && s.news && s.keys && !s.timer && !s.lends), 'each stage has its card, its one new idea, no timer and no power lent');
{ const g = new ChapterGame({ chapter: CHAPTER, seed: 1 }), sp = stationById('clarke-quay-mrt');
  for (const s of CHAPTER.stages) {
    ok(!insideSolid(s.beacon[0], s.beacon[1], s.beacon[2], 1.5, g.solids) && !insideSolid(s.start[0], s.start[1] + BODY_Y, s.start[2], 1.5, g.solids), `${s.id}: its beacon and start are in open air`);
  }
  ok(Math.hypot(CHAPTER.stages[0].beacon[0] - sp.x, CHAPTER.stages[0].beacon[2] - sp.z) > 8, 'the first beacon is not on the station (the chapter starts standing there)');
  for (let i = 0; i < BOAT_PATH.length; i++) ok(riverDist(BOAT_PATH[i][0], BOAT_PATH[i][1]) < RIVER_W / 2 - 4, `the boat's trip stays on the river (${BOAT_PATH[i]})`);
  ok(riverDist(TUG.x, TUG.z) < 4, 'the Tug-locker sits on the river');
  const sweep = TUG.hull + 4; let clear = true;
  for (let a = 0; a < 2 * Math.PI; a += 0.2) for (const y of [1, 5, 9]) if (insideSolid(TUG.x + Math.sin(a) * sweep, y, TUG.z + Math.cos(a) * sweep, 0.5, g.solids)) clear = false;
  ok(clear, 'nothing of the city stands in the tug\'s turning circle');
  ok(Math.hypot(QUAY_PAD.x - TUG.x, QUAY_PAD.z - TUG.z) > 30 && g.pads.some((p) => p.id === QUAY_PAD.id && p.x === QUAY_PAD.x && p.y === QUAY_PAD.y), 'the coolers\' rooftop is the district\'s Clarke Quay pad'); }

// ---- 2.1: out of the ring, the boat stops and honks ----
{ const g = stage(0), S = riverOf(g); fly(g, S.boat.x, 10, S.boat.z + 5);
  run(g, {}, 120); const s1 = S.boat.s; ok(s1 > 6 && S.boat.inside, 'inside the gold ring, the bumboat sails');
  fly(g, S.boat.x + 40, 10, S.boat.z); const ev = run(g, {}, 120);
  ok(S.boat.s === riverOf(g).boat.s && !S.boat.inside && Math.abs(S.boat.s - s1 - 2 * escort(g).speed / 60) < 1, 'outside it, the boat stops');
  ok(ev.some((e) => e.k === 'toast' && e.text.startsWith('Honk')) && g.goal().label.startsWith('Honk') && !g.failed, 'it honks, the line says so, and nothing fails');
  const off = stage(0, false); ok(escort(off).ring === 15 && escort(g).ring === 25, 'the ring is 25 m with help on and 15 off'); }

// ---- 2.2: a blasted carrier drops its cooler; caught in the column, landed on the rooftop ----
{ const g = stage(1), S = riverOf(g); run(g, {}, 200); const d = g.drones.find((q) => q.tag === 'carrier');
  ok(d && S.cooler?.state === 'carried' && g.goal().kind === 'drone' && g.goal().label.startsWith('Blast the carrier'), 'a carrier comes up the river with a cooler: the line says blast it');
  const [fx, fz] = [Math.sin(0), Math.cos(0)]; fly(g, d.x, d.y, d.z + 20, 0); const ev = [];
  for (let k = 0; k < 60 && S.cooler.state === 'carried'; k++) ev.push(...g.step(I({ fire: k % 12 === 0 })));
  ok(S.cooler.state === 'fall' && ev.some((e) => e.k === 'slip') && g.goal().kind === 'worker' && g.goal().label.startsWith('Catch the cooler'), 'one blast and the carrier drops the cooler: catch it');
  const c = S.cooler; fly(g, c.x, c.y - 10, c.z); const ev2 = run(g, {}, 3);
  ok(S.cooler.state === 'held' && g.carrying && ev2.some((e) => e.k === 'catch') && g.goal().kind === 'pad', 'under it in the column of light: caught, and the line says land on the rooftop');
  fly(g, QUAY_PAD.x, QUAY_PAD.y + 4, QUAY_PAD.z); const ev3 = run(g, { down: true }, 90);
  ok(!g.carrying && S.back === 1 && ev3.some((e) => e.k === 'deliver') && g.meters.coolers.v === 1, 'landed on Clarke Quay: one cooler back');
  ok(coolers(g).n === 4 && coolers(stage(1, false)).n === 5, '4 coolers with help on, 5 off'); }
{ const g = stage(1), S = riverOf(g); run(g, {}, 200); const d = g.drones.find((q) => q.tag === 'carrier'); d.hp = 0; d.state = 'defeat'; d.t = 0;
  const ev = run(g, {}, 60 * 25); ok(ev.some((e) => e.k === 'splash') && !g.failed, 'a dropped cooler nobody catches drifts down and splashes, with no fail');
  run(g, {}, 200); ok(g.drones.some((q) => q.tag === 'carrier' && q.state !== 'defeat'), 'and another carrier comes'); }

// ---- 2.3: riders come from behind the hero ----
{ const g = stage(2); fly(g, -262, 18, -150, 0); run(g, {}, 70); const d = g.drones.find((q) => q.tag === 'rider'); const [fx, fz] = fwdOf(0);
  ok(d && ((d.x - g.hero.x) * fx + (d.z - g.hero.z) * fz) < 0 && g.goal().label.startsWith('Riders behind you'), 'a rider arrives behind the hero, and the line says turn to the red pips');
  ok(riders(g).n === 8 && riders(g).atOnce === 2 && riders(stage(2, false)).n === 10 && riders(stage(2, false)).atOnce === 2 && riders(stage(2, false)).hp === 1, '8 riders with help on, 10 off; 2 at once, one hit each'); }

// ---- 2.4: the hatch takes hits only from behind; the red column; a retry resets ----
{ const g = stage(3), S = riverOf(g); run(g, {}, TUGBOSS.rise + 5); const t = S.tug, hp = t.hp, [bx, bz] = [-Math.sin(t.yaw), -Math.cos(t.yaw)];
  fly(g, TUG.x + bx * 25, 12, TUG.z + bz * 25, Math.atan2(bx, bz)); run(g, {}, 2); const h0 = g.drones.find((q) => q.id === t.hatch);
  let ev = []; for (let k = 0; k < 40; k++) ev.push(...g.step(I({ fire: k % 12 === 0 })));
  ok(ev.some((e) => e.k === 'blast') && t.hp === hp && h0.hp === hp && ev.some((e) => e.k === 'toast' && e.text.startsWith('Clang')) && g.goal().label.startsWith('Fly round behind'), 'from in front, blasts glance off: the line says fly round behind');
  const [x, , z] = hatchAt(t.yaw); fly(g, x - bx * 16, 8, z - bz * 16, Math.atan2(-bx, -bz)); run(g, {}, 2);
  ok(t.exposed && g.goal().label.startsWith('The hatch faces you'), 'behind the tug, the hatch shows');
  ev = []; for (let k = 0; k < 12; k++) ev.push(...g.step(I({ fire: k === 0 }))); ok(t.hp === hp - 1 && g.meters.tug.v === hp - 1, 'and a blast there costs it a hit');
  t.state = 'idle'; t.cd = 1; g.invuln = 0; run(g, {}, 2); ok(t.state === 'windup' && g.goal().label.startsWith('Red column! You are in it'), 'a water arc winds up on the hero: the red column');
  const hp0 = g.hp; ev = run(g, {}, tugBoss(g).wind + 2); ok(g.hp === hp0 - 1 && ev.some((e) => e.k === 'hurt'), 'staying in it is a hit');
  g.retry(); ok(riverOf(g).tug.hp === tugBoss(g).hp && g.hp === g.maxHp && !g.failed, 'a retry: a fresh tug and full energy');
  ok(tugBoss(g).hp === 12 && tugBoss(stage(3, false)).hp === 20 && tugBoss(g).wind === 150 && tugBoss(stage(3, false)).wind === 84, '12 hits and a 2.5 s warning with help on; 20 and 1.4 s off'); }

// ---- the bots: casual and steady, help on and off, five seeds, clear the whole chapter ----
const per = [];
for (const assist of [true, false]) for (const k of ['casual', 'steady']) {
  const rs = [1, 2, 3, 4, 5].map((s) => playChapter(CHAPTER, MINDS[k], s, { assist }, 900));
  const st = [0, 1, 2, 3].map((i) => Math.round(rs.reduce((a, r) => a + (r.stageTicks[i] ?? 0), 0) / rs.length / 60));
  per.push(`help ${assist ? 'on ' : 'off'} ${k.padEnd(7)} wins ${rs.filter((r) => r.won).length}/5, retries ${rs.reduce((a, r) => a + r.fails, 0)}, avg ${Math.round(rs.reduce((a, r) => a + r.ticks, 0) / rs.length / 60)} s, per stage ${st.join('/')} s`);
  ok(rs.every((r) => r.won && r.stageTicks.length === 4), `${k} (help ${assist ? 'on' : 'off'}) clears all four stages, every seed`);
  ok(rs.every((r) => r.ticks < 8 * 60 * 60), `${k}: a chapter takes under eight minutes`);
  ok(st.every((s) => s >= 5), 'every stage takes some doing');
}
console.log('chapter 2 bots (5 seeds):'); for (const l of per) console.log(`  ${l}`);
{ const on = [1, 2, 3, 4, 5].map((s) => playChapter(CHAPTER, RECKLESS, s, { assist: true, stage: 3 }, 300)), off = [1, 2, 3, 4, 5].map((s) => playChapter(CHAPTER, RECKLESS, s, { assist: false, stage: 3 }, 300));
  console.log(`  never dodging the tug: help on won ${on.filter((r) => r.won).length}/5, help off knocked out on ${off.filter((r) => r.fails > 0).length}/5 seeds (${off.reduce((a, r) => a + r.fails, 0)} knock-outs)`);
  ok(on.every((r) => r.won && r.fails === 0), 'with help on, a player who never dodges still sinks the tug');
  ok(off.filter((r) => r.fails > 0).length >= 3, 'with help off, never dodging gets you knocked out'); }

}

// ---- the first-timer model ----
// the chase camera (as tests/skyline-catch.mjs): 9 m behind and 3.2 above the body, looking down while C is held or a
// goal is below close by; 62 degrees tall, 16:9
const CAM_BACK = 9, CAM_UP = 3.2, TAN = Math.tan((31 * Math.PI) / 180), ASPECT = 16 / 9, K = 1 - Math.exp(-2.5 / 60);
function onScreen(h, look, px, py, pz) {
  const [fx, fz] = fwdOf(h.yaw), cy = h.y + BODY_Y, c = [h.x - fx * CAM_BACK, cy + CAM_UP + look * 3, h.z - fz * CAM_BACK];
  const f = [h.x + fx * 8 - c[0], cy + 1.2 - look * 6 - c[1], h.z + fz * 8 - c[2]], m = Math.hypot(...f); f[0] /= m; f[1] /= m; f[2] /= m;
  const rn = Math.hypot(f[0], f[2]), r = [-f[2] / rn, 0, f[0] / rn], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const v = [px - c[0], py - c[1], pz - c[2]], z = v[0] * f[0] + v[1] * f[1] + v[2] * f[2];
  if (z < 0.5) return { on: false, behind: true, sx: 0 };
  const sx = (v[0] * r[0] + v[2] * r[2]) / (z * TAN * ASPECT), sy = (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / (z * TAN);
  return { on: Math.abs(sx) < 0.92 && sy < 0.7 && sy > -0.8, behind: false, sx };
}
/** a first-timer: sees the goal marker (or its edge arrow) and the line `lag` ticks late, misjudges distances on screen by
 *  up to DEPTH metres a try (a third of that under a falling cooler, where its column of light shows the spot), picks a
 *  side at random to circle the tug and to sidestep with, and sidesteps a rider only when it glows red on screen; keys only */
const DEPTH = 10;
export function firstTimer(lag, seed) {
  const r = rng(seed * 977 + lag), past = [], ease = new TurnEase(); let err = 0, wob = 0, look = 0, down = false, tap = 0, side = r() < 0.5 ? 1 : -1, lastLabel = '', turnT = 0, turnDir = 0, settle = 0;
  return (g) => {
    const h = g.hero, q = g.goal(), S = riverOf(g), below = (q.kind === 'pad' || q.kind === 'worker') && q.y < h.y - 2 && Math.hypot(q.x - h.x, q.z - h.z) < 30;
    look += (((down && h.state !== 'stand') || below ? 1 : 0) - look) * K;
    past.push({ q, sc: onScreen(h, look, q.x, q.y, q.z), wind: g.drones.some((d) => d.tag === 'rider' && d.state === 'windup' && onScreen(h, look, d.x, d.y, d.z).on), x: h.x, y: h.y, z: h.z, yaw: h.yaw, ring: escort(g).ring, under: g.padUnder()?.id === QUAY_PAD.id });
    if (past.length > 120) past.shift();
    const s = past[Math.max(0, past.length - 1 - lag)], inp = { ...NONE }; down = false;
    if (h.state === 'stand') { inp.up = true; return inp; }
    if (h.state !== 'fly' && h.state !== 'switch') return inp;
    if (s.q.label !== lastLabel) { lastLabel = s.q.label; err = (r() * 2 - 1) * DEPTH; }
    if (g.t % 40 === 0) wob = (r() * 2 - 1) * 0.12;
    const dx = s.q.x - s.x, dz = s.q.z - s.z, flat = Math.hypot(dx, dz), turn = wrap(Math.atan2(-dx, -dz) + wob - s.yaw);
    // turning as people do: one turn of about the size the (late) view asks for, then a wait for the view to catch up
    let t = 0, wantY = s.q.y + BODY_Y;
    if (turnT > 0) { turnT--; t = turnDir; if (!turnT) settle = lag; }
    else if (settle > 0) settle--;
    else if (Math.abs(turn) > 0.12) { turnDir = turn > 0 ? -1 : 1; turnT = Math.max(2, Math.round((Math.abs(turn) / TURN) * 60 * 0.85)); t = turnDir; }
    const L = s.q.label;
    if (!g.active) { inp.mx = Math.abs(turn) < 0.6 ? 1 : 0; }
    else if (g.stage === 0) {
      // stay inside the ring: go to the boat when it looks far, hover when it looks well inside
      wantY = 10; inp.mx = Math.abs(turn) < 0.6 && (!s.sc.on || flat + err * 0.5 > s.ring * 0.5) ? 1 : 0;
    } else if (g.stage === 1) {
      if (s.q.kind === 'pad') { wantY = flat > 12 ? Math.max(s.q.y + 8, Math.min(s.y, s.q.y + 25)) : s.q.y + 3; inp.mx = Math.abs(turn) < 0.6 && flat > 2 ? 1 : 0; if (s.under && flat < 3 + Math.abs(err) * 0.2) { inp.down = true; inp.mx = 0; } }
      else if (s.q.kind === 'worker') { wantY = s.q.y - 2; inp.mx = Math.abs(turn) < 0.6 && (!s.sc.on || flat + err * 0.3 > 1.6) ? 1 : 0; } // the column of light on the water shows where under is: a third of the misjudging
      else { inp.mx = Math.abs(turn) < 0.6 && flat + err > 24 ? 1 : 0; if (s.sc.on && Math.abs(turn) < 0.35 && L.startsWith('Blast') && ++tap >= 20) { tap = 0; inp.fire = true; } }
    } else if (g.stage === 2) {
      inp.mx = Math.abs(turn) < 0.6 && flat + err > 28 ? 1 : 0;
      if (s.sc.on && Math.abs(turn) < 0.35 && ++tap >= 20) { tap = 0; inp.fire = true; }
      if (s.wind) { inp.sx = side; inp.mx = 0; } // a rider glowing red on screen: sidestep, the way picked first
    } else {
      // the tug: face the marker on the hatch, keep a stand-off, and slide round the way first picked while the line says so
      const d = Math.hypot(TUG.x - s.x, TUG.z - s.z); wantY = 14;
      inp.mx = d + err > 34 ? 1 : d + err < 16 ? -1 : 0;
      if (L.startsWith('Fly round')) inp.sx = side;
      if (L.startsWith('Red column! You are in it')) { inp.sx = side; inp.mx = 0; }
      if (L.startsWith('The hatch faces you') && Math.abs(turn) < 0.4 && ++tap >= 20) { tap = 0; inp.fire = true; }
    }
    inp.turn = ease.step(t);
    const dy = wantY - (h.y + BODY_Y); if (!inp.down) { if (dy > 1.5) inp.up = true; else if (dy < -1.5) inp.down = true; }
    down = inp.down; return inp;
  };
}
const CAPS = [150, 240, 240, 240];
export function firstTry(s, lag, assist, N = 100) {
  let first = 0, cleared = 0, secs = 0;
  for (let seed = 1; seed <= N; seed++) {
    const g = stage(s, assist, seed), bot = firstTimer(lag, seed); let bad = false, done = false;
    while (g.stageT < CAPS[s] * 60) {
      const ev = g.step(bot(g));
      if (ev.some((e) => e.k === 'splash')) bad = true;
      if (ev.some((e) => e.k === 'clear')) { done = true; break; }
      if (g.failed) { bad = true; break; }
    }
    if (done) cleared++; if (done && !bad) first++; secs += g.stageT / 60;
  }
  return { first, cleared, secs: secs / N };
}
const rows = [];
console.log('chapter 2 first-timer model (100 seeds, first try):');
for (let s = 0; s < 4; s++) for (const assist of [true, false]) for (const lag of [12, 20, 28]) { if (ONLY !== null && s !== ONLY - 1) continue; const x = { s, assist, lag, ...firstTry(s, lag, assist, SEEDS) }; rows.push(x); console.log(`  ${CHAPTER.stages[x.s].id} ${CHAPTER.stages[x.s].name.padEnd(17)} help ${x.assist ? 'on ' : 'off'} ${x.lag}-tick: ${x.first}/${SEEDS} first try, ${x.cleared}/${SEEDS} cleared, ${x.secs.toFixed(1)} s`); }
if (ONLY === null) for (const x of rows) ok(x.first >= (x.assist ? 90 : 70), `${CHAPTER.stages[x.s].id} help ${x.assist ? 'on' : 'off'}, ${x.lag}-tick: a first-timer clears it first try ${x.assist ? 90 : 70}+ times in 100 (${x.first})`);
if (!print && ONLY === null) console.log(`skyline chapter 2 (river): ${n} checks passed`);
