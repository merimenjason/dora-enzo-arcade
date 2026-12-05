// Skyline Guardians, chapter 6: Island hop. Packet C-sentosa's engine tests (docs/skyline-chapters.md):
//  - the human-delay bots (casual and steady, help on and off, five seeds) clear every stage;
//  - each idea works as the goal line says: the cabin slides along its cable only while the beam holds it (and no faster
//    than 5 m/s), a dash stuns a line and blasts bounce off riders who aren't stunned, a gust pushes a flying hero, and the
//    lifter travels; the globe's ball comes out of this game's solids in the boss only;
//  - the confetti cannon matters: never dodging still wins with help on;
//  - a first-timer model clears each new idea (help on at least 90 in 100 first try, help off at least 70);
//  - a seed replays exactly, a retry puts the boss back, and nobody ends up inside a solid.
//   node tests/skyline-ch-sentosa.mjs           check (npm test)
//   node tests/skyline-ch-sentosa.mjs --print   print the tables only
import assert from 'node:assert/strict';
import { MINDS, RECKLESS } from '../.checks/skyline-ai.js';
import { ChapterGame, playChapter } from '../.checks/skyline-story.js';
import { BODY_Y, NONE, fwdOf, insideSolid, TurnEase, rng } from '../.checks/skyline-game.js';
import { VERBS } from '../.checks/skyline-suits.js';
import { DISTRICTS } from '../.checks/skyline-districts.js';
import { CHAPTER, TOW, LINES, KITES, GUST, LIFTER, LIFT_PATH, PLINTH, GLOBE, STATION, TOWER, cabinAt, lineOf, gustOf, sentosaBot, view } from '../.checks/skyline-chapter-sentosa.js';

const ONLY = process.env.SENTOSA_FT; // "stage,lag,on|off,N": just that first-timer row
const PRINT = process.argv.includes('--print'), ok = (c, m) => { if (!PRINT) assert.ok(c, m); };
assert.equal(CHAPTER.n, 6);
assert.equal(CHAPTER.stages.length, 4, 'four stages');
assert.deepEqual(CHAPTER.stages.map((s) => s.lends ?? null), [null, 'dash', null, null], 'the dash is lent at 6.2, nothing else is marked trained');
const D = DISTRICTS.find((d) => d.id === 'sentosa');

// 0. the numbers the chapter leans on: the engine's beam reaches past the tow's and the catch's reach, the places it
// names are the district's, and every place a stage starts or sends you is clear of the city's solids
{
  ok(TOW.reach.assist <= VERBS.tractor.range && TOW.reach.strict <= VERBS.tractor.range, 'the tow reach is inside the beam\'s');
  ok(LIFTER.catch.assist + GLOBE.r <= VERBS.tractor.range, 'the catch reach is inside the beam\'s');
  ok(VERBS.dash.stunR >= 2 && VERBS.dash.dist + VERBS.dash.stunR >= LINES.lead + LINES.gap * (LINES.n.strict - 1) + 2, 'one dash from the arrow\'s start covers a whole line');
  const pad = (id) => D.pads.find((p) => p.id === id);
  ok(pad(STATION.id) && pad(STATION.id).x === STATION.x && pad(STATION.id).z === STATION.z, 'Sentosa station is the district\'s Imbiah pad');
  ok(pad(TOWER), 'the lifeguard tower is a district pad');
  ok(!D.pads.some((p) => p.id === PLINTH.id), 'the plinth is a story-only pad');
  const g = new ChapterGame({ seed: 1, assist: true, chapter: CHAPTER }); g.begin(0, true);
  const clear = (x, y, z, r = 1.1) => !insideSolid(x, y, z, r, g.solids);
  for (const s of CHAPTER.stages) ok(clear(s.start[0], s.start[1] + BODY_Y, s.start[2]), `${s.name}: the start is clear`);
  for (let t = TOW.from; t <= TOW.dock; t += 0.02) { const [x, y, z] = cabinAt(t); ok(clear(x, y, z, 1.5), `the cabin's way is clear at ${t.toFixed(2)}`); }
  for (const k of KITES) ok(clear(...k, 0.5), `kite at ${k[0]} is clear`);
  ok(clear(PLINTH.x, PLINTH.y + BODY_Y + 0.5, PLINTH.z), 'a hero on the plinth rim is clear of the globe');
  for (let l = 0; l < 3; l++) { const L = lineOf(l, LINES.n.strict); for (const p of [...L.riders, L.tail, L.head]) ok(clear(...p, 1.1), `line ${l + 1} is clear`); }
  for (const p of LIFT_PATH.slice(1)) ok(clear(...p, 3), `the lifter's way at ${p[0]},${p[2]} is clear`);
}

// 1. the human-delay bots clear every stage, help on and off, five seeds
if (!ONLY) for (const k of ['casual', 'steady']) for (const assist of [true, false]) {
  const runs = [1, 2, 3, 4, 5].map((seed) => playChapter(CHAPTER, MINDS[k], seed, { assist }, 900));
  console.log(`${k} help ${assist ? 'on ' : 'off'}: won ${runs.filter((r) => r.won).length}/5, ${runs.map((r) => (r.ticks / 60).toFixed(0)).join('/')} s, stages ${runs[0].stageTicks.map((t) => (t / 60).toFixed(0)).join('/')} s, knock-outs ${runs.map((r) => r.fails).join(',')}`);
  ok(runs.every((r) => r.won && r.stageTicks.length === 4), `${k} help ${assist ? 'on' : 'off'}: clears every stage on every seed`);
  ok(runs.every((r) => r.ticks < 5 * 60 * 60), `${k}: a run takes under five minutes`);
  ok(runs.every((r) => !r.events.some((e) => e.k === 'ring')), 'no ring events (the chapter\'s hoops are its own)');
}

// 2. each idea, by hand
const stageGame = (stage, assist, seed = 1) => { const g = new ChapterGame({ seed, assist, chapter: CHAPTER, stage }); g.begin(stage, true); return g; };
const run = (g, n, inp) => { const evs = []; for (let i = 0; i < n; i++) evs.push(...g.step(typeof inp === 'function' ? inp(g) : inp)); return evs; };
const face = (g, x, z) => { g.hero.yaw = Math.atan2(-(x - g.hero.x), -(z - g.hero.z)); };
{
  // 6.1: hold I on the cabin and fly on: it slides along its cable, never faster than 5 m/s; let go and it stops
  const g = stageGame(0, true), c0 = view(g).cabin.t;
  ok(g.goal().label.startsWith('Face the stuck cabin'), `6.1 opens in reach: ${g.goal().label}`);
  run(g, 60, { ...NONE, tractor: true });
  ok(view(g).cabin.held, '6.1: the beam takes hold of the cabin');
  let fast = 0, last = cabinAt(view(g).cabin.t);
  run(g, 600, (q) => { face(q, STATION.x, STATION.z); const p = cabinAt(view(q).cabin.t); if (Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]) * 60 > TOW.speed + 0.01) fast++; last = p; return { ...NONE, tractor: true, mx: 1 }; });
  const moved = view(g).cabin.t - c0;
  ok(moved > 0.1 && fast === 0, `6.1: the cabin slid ${(moved * 171).toFixed(0)} m along the cable, never past 5 m/s`);
  const t1 = view(g).cabin.t; run(g, 120, { ...NONE, mx: 1 });
  ok(view(g).cabin.t === t1 && !view(g).cabin.held, '6.1: let go and it stops');
  // out of reach (help off: 20 m), the beam can't take hold
  const f = stageGame(0, false); f.hero.x -= 30; f.hero.z -= 20; face(f, view(f).cabin.d.x, view(f).cabin.d.z);
  ok(f.goal().label.startsWith('Fly within 20 m'), `6.1 off: far away, the line says how close: ${f.goal().label}`);
  run(f, 60, { ...NONE, tractor: true });
  ok(!view(f).cabin.held, '6.1 off: out of reach, the beam does not take hold');
}
{
  // 6.2: a blast bounces off a rider who isn't stunned (no "needs rockets" clang), a dash along the arrow stuns the line
  const g = stageGame(1, false), L = lineOf(0, LINES.n.strict);
  g.hero.x = L.tail[0] - L.dir[0] * 2; g.hero.z = L.tail[2] - L.dir[1] * 2; g.hero.y = L.tail[1] - BODY_Y; face(g, L.head[0], L.head[2]);
  const ev = run(g, 40, (q) => ({ ...NONE, fire: q.t % 12 === 0 }));
  ok(!ev.some((e) => e.k === 'armor' || e.k === 'deflect'), '6.2: no clang or zing off a rider');
  ok(g.drones.filter((d) => d.tag === 'rider').every((d) => d.state !== 'defeat'), '6.2: blasts alone don\'t take a rider down');
  ok(g.goal().label.includes('tap X'), `6.2: at the arrow's start the line says dash: ${g.goal().label}`);
  run(g, 1, { ...NONE, dash: true }); run(g, 30, NONE);
  const line0 = g.drones.filter((d) => d.tag === 'rider').slice(0, LINES.n.strict);
  ok(line0.every((d) => d.stun > 0), `6.2: one dash stuns the whole line (${line0.filter((d) => d.stun > 0).length}/${line0.length})`);
  ok(Math.abs(Math.max(...line0.map((d) => d.stun)) - LINES.stun.strict * 60) < 40, '6.2: the stun lasts the chapter\'s time, not the engine\'s');
  ok(g.goal().label.startsWith('Stunned!'), `6.2: then the line says blast: ${g.goal().label}`);
}
{
  // 6.3: a gust pushes a flying hero (and only while it blows), never turning them
  const g = stageGame(2, false); g.hero.y = 20; g.hero.x = -470; g.hero.z = 440;
  const t0 = GUST.first * 60; run(g, t0 - g.stageT - 1, NONE);
  ok(!gustOf(false, g.stageT).blowing && gustOf(false, g.stageT + 2).blowing, '6.3: the first gust is due');
  const p0 = [g.hero.x, g.hero.z], yaw = g.hero.yaw; run(g, 120, NONE);
  const moved = Math.hypot(g.hero.x - p0[0], g.hero.z - p0[1]);
  ok(Math.abs(moved - GUST.speed.strict * 2) < 0.5 && g.hero.z < p0[1] && g.hero.yaw === yaw, `6.3: a gust pushed the hero ${moved.toFixed(1)} m inland in 2 s, heading kept`);
  ok(g.goal().label.startsWith('Gust from the sea'), '6.3: the goal line says so');
}
{
  // 6.4: the lifter travels; the globe's ball is out of this game's solids in the boss only (and back on the win)
  const g = stageGame(3, true), b = view(g).lift.m;
  const inBall = (q) => insideSolid(GLOBE.x, GLOBE.y, GLOBE.z, 0.5, q.solids);
  ok(!inBall(g), '6.4: the ball is out of the solids while the lifter has it');
  run(g, 300, NONE);
  ok(view(g).lift.m - b > 20, `6.4: the lifter travels (${(view(g).lift.m - b).toFixed(0)} m in 5 s)`);
  ok(inBall(stageGame(1, true)), '6.2: the ball is solid in the other stages');
  ok(g.padOf(PLINTH.id) || g.pads.some((p) => p.id === PLINTH.id), '6.4: the plinth is a pad');
}
{
  // 6.4: landing on another roof with the globe doesn't set it down (only the plinth does), and says so
  const g = stageGame(3, true);
  for (const id of view(g).pods) g.drones.find((d) => d.id === id).state = 'defeat';
  run(g, 1, NONE); const gl = view(g).globe; ok(!!gl, '6.4: the globe drops once the pods are gone');
  Object.assign(g.hero, { x: gl.x + 6, y: gl.y - BODY_Y, z: gl.z, vx: 0, vy: 0, vz: 0 });
  run(g, 120, (q) => { face(q, gl.x, gl.z); return { ...NONE, tractor: true }; });
  ok(view(g).caught, '6.4: holding the beam on it catches the globe');
  const p = g.padOf(STATION.id); Object.assign(g.hero, { x: p.x, y: p.y + 6, z: p.z, vx: 0, vy: 0, vz: 0 });
  run(g, 240, { ...NONE, down: true });
  const v = view(g), L = g.goal().label;
  ok(g.hero.state === 'stand' && g.hero.pad === STATION.id, '6.4: landed on Sentosa station with the globe');
  ok(!g.won && !v.home && Math.hypot(v.globe.x - GLOBE.x, v.globe.z - GLOBE.z) > 20, '6.4: the globe is not set down on the wrong roof');
  ok(L.startsWith('Not this roof'), `6.4: the goal line says to take off again (${L})`);
}

// 3. the confetti cannon: a player who never dodges still wins with help on (and the cannon does hit them)
if (!ONLY) {
  const boss = (assist, seed) => {
    const g = stageGame(3, assist, seed), bot = sentosaBot(RECKLESS, seed); let fails = 0, low = g.hp;
    while (!g.won && g.t < 300 * 60) { g.step(bot(g)); low = Math.min(low, g.hp); if (g.failed && g.failT > 60) { fails++; g.retry(); } }
    return { won: g.won, fails, low };
  };
  const on = [1, 2, 3, 4, 5].map((seed) => boss(true, seed)), off = [1, 2, 3, 4, 5].map((seed) => boss(false, seed));
  console.log(`never dodging the confetti cannon: help on won ${on.filter((r) => r.won).length}/5, lowest energy ${on.map((r) => r.low).join(',')}; help off knock-outs ${off.map((r) => r.fails).join(',')}, lowest energy ${off.map((r) => r.low).join(',')}`);
  ok(on.every((r) => r.won && r.fails === 0), 'with help on, never dodging still wins');
  ok(off.every((r) => r.fails > 0 || r.low <= 2), 'with help off, never dodging gets you knocked out, or nearly');
}

// 4. the first-timer model: sees only what is on screen, `lag` ticks late (12, 20 or 28), keys only. It plays like the
// casual bot (sentosaBot drives it, so it knows how each idea is done once the goal line says so), but the marker is seen
// only when the chase camera shows it; otherwise it has the HUD's edge arrow; its turns go through the page's turn
// easing, and its sense of distance is off by a few metres. Success: clearing the stage first try inside two minutes.
const CAM_BACK = 9, CAM_UP = 3.2, TAN = Math.tan((31 * Math.PI) / 180), ASPECT = 16 / 9;
function onScreen(h, px, py, pz) {
  const [fx, fz] = fwdOf(h.yaw), cy = h.y + BODY_Y, c = [h.x - fx * CAM_BACK, cy + CAM_UP, h.z - fz * CAM_BACK];
  const f = [h.x + fx * 8 - c[0], cy + 1.2 - c[1], h.z + fz * 8 - c[2]], n = Math.hypot(...f); f[0] /= n; f[1] /= n; f[2] /= n;
  const rn = Math.hypot(f[0], f[2]), r = [-f[2] / rn, 0, f[0] / rn], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const v = [px - c[0], py - c[1], pz - c[2]], z = v[0] * f[0] + v[1] * f[1] + v[2] * f[2];
  if (z < 0.5) return false;
  const sx = (v[0] * r[0] + v[2] * r[2]) / (z * TAN * ASPECT), sy = (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / (z * TAN);
  return Math.abs(sx) < 0.92 && sy < 0.7 && sy > -0.8;
}
function firstTimer(lag, seed) {
  const mind = { name: 'first', delay: [lag, lag], noise: 0.3, tap: 30, beam: false, boost: false };
  const drive = sentosaBot(mind, seed), seen = [], ease = new TurnEase(), r = rng(seed * 131 + lag);
  let err = (r() * 2 - 1) * 4;
  return (g) => {
    const h = g.hero, q = g.goal(); seen.push(onScreen(h, q.x, q.y, q.z)); if (seen.length > 60) seen.shift();
    if (g.t % 240 === 0) err = (r() * 2 - 1) * 4;
    const inp = { ...drive(g) }, on = seen[Math.max(0, seen.length - 1 - lag)];
    if (!on && h.state === 'fly' && !g.tow) {
      // off screen: the edge arrow only. Far off, turn toward it and fly on only once it says ahead; climb or drop only
      // when it says Above or Below. Close by, the thing is on screen and the goal line says what to do
      const [fx, fz] = fwdOf(h.yaw), dx = q.x - h.x, dz = q.z - h.z, L = Math.hypot(dx, dz) || 1, ahead = (dx * fx + dz * fz) / L, dy = q.y - (h.y + BODY_Y);
      if (L > (g.stage === 3 ? 30 : 14)) { inp.mx = ahead > 0.7 ? 1 : 0; inp.boost = false; inp.up = dy > 8 && dy > L * 0.6; inp.down = dy < -8 && -dy > L * 0.6; }
    }
    // the beam goes on only for what it saw in front of it, and stays on for what it already holds
    if (!on && !g.tow) inp.tractor = false;
    // misjudged distance: stops short when close and not towing
    if (on && inp.mx === 1 && !g.tow && Math.hypot(q.x - h.x, q.z - h.z) < Math.abs(err) && err < 0) inp.mx = 0;
    inp.turn = ease.step(inp.turn);
    return inp;
  };
}
export function firstStats(stage, lag, assist, N = 100, cap = 120) {
  let first = 0, secs = 0;
  for (let seed = 1; seed <= N; seed++) {
    const g = stageGame(stage, assist, seed), bot = firstTimer(lag, seed); let cleared = false;
    while (g.t < cap * 60 && !g.failed) { const ev = g.step(bot(g)); if (g.won || ev.some((e) => e.k === 'clear')) { cleared = true; break; } }
    if (cleared) first++; secs += g.stageT / 60;
  }
  return { first, secs: secs / N };
}
if (ONLY) { const [st, lag, as, N] = ONLY.split(','); console.log(firstStats(+st, +lag, as === 'on', +N)); process.exit(0); }
console.log('first-timer model, cleared first try inside two minutes (100 seeds):');
for (let stage = 0; stage < 4; stage++) for (const assist of [true, false]) {
  const rows = [12, 20, 28].map((lag) => ({ lag, ...firstStats(stage, lag, assist) }));
  console.log(`  6.${stage + 1} ${CHAPTER.stages[stage].name}, help ${assist ? 'on ' : 'off'}: ${rows.map((x) => `${x.lag}-tick ${x.first}/100 (${x.secs.toFixed(0)} s)`).join(', ')}`);
  for (const x of rows) ok(x.first >= (assist ? 90 : 70), `6.${stage + 1} help ${assist ? 'on' : 'off'}, ${x.lag}-tick: ${x.first}/100 first try`);
}

// 5. a retry puts the boss back: every pod on, the lifter at the plinth, no globe
{
  const g = stageGame(3, false, 2), bot = sentosaBot(MINDS.steady, 2);
  while (g.t < 60 * 60 && g.drones.filter((d) => d.tag === 'pod' && d.state === 'defeat').length < 2) g.step(bot(g));
  ok(g.drones.some((d) => d.tag === 'pod' && d.state === 'defeat'), 'a pod popped');
  g.retry(); const v = view(g);
  ok(v.pods.length === LIFTER.n.strict && g.drones.filter((d) => d.tag === 'pod' && d.state !== 'defeat').length === LIFTER.n.strict, 'retry: every pod back on');
  ok(v.lift.x === LIFT_PATH[1][0] && v.lift.z === LIFT_PATH[1][2] && v.lift.dir === 1 && !v.globe && !v.caught, 'retry: the lifter back over the plinth, no globe');
}
// 6. a seed replays exactly, and nobody is inside a solid
{
  const a = playChapter(CHAPTER, MINDS.casual, 3, { assist: false }, 900), b = playChapter(CHAPTER, MINDS.casual, 3, { assist: false }, 900);
  ok(a.ticks === b.ticks && a.game.hero.x === b.game.hero.x && a.game.hero.z === b.game.hero.z, 'a seed replays exactly');
  for (const assist of [true, false]) {
    const g = new ChapterGame({ seed: 4, assist, chapter: CHAPTER }), bot = sentosaBot(MINDS.casual, 4); let worst = 0;
    while (!g.won && g.t < 600 * 60) {
      g.step(bot(g)); if (g.failed && g.failT > 60) g.retry();
      const h = g.hero; if (insideSolid(h.x, h.y + BODY_Y, h.z, 0.01, g.solids)) worst++;
    }
    ok(g.won && worst === 0, `help ${assist ? 'on' : 'off'}: nobody inside a solid (${worst} ticks)`);
    ok(!insideSolid(GLOBE.x, GLOBE.y, GLOBE.z, 0.5, g.solids) === false, 'the globe\'s ball is solid again after the win');
  }
}
console.log('skyline chapter 6 (sentosa): bots clear it, first-timers clear each idea');
