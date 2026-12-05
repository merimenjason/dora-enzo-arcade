// Skyline Guardians, chapter 8: Lane colours. Packet C-rochor's engine tests (docs/skyline-chapters.md):
//  - the human-delay bots (casual and steady, help on and off, five seeds) clear every stage;
//  - the spray-mech needs the Tab swap: a player who never swaps can't beat it, and every winning run swaps; only the
//    shield's colour gets through, and it is never fought at or over the Sultan Mosque;
//  - a first-timer model clears each new idea (help on at least 90 in 100 first try, help off at least 70);
//  - the bunting bounces you back and under, a retry puts the stage back, a seed replays exactly, nobody ends up inside a
//    solid, and the chapter's copies of engine numbers match the engine.
//   node tests/skyline-ch-rochor.mjs           check (npm test)
//   node tests/skyline-ch-rochor.mjs --print   print the tables only
import assert from 'node:assert/strict';
import { MINDS, RECKLESS } from '../.checks/skyline-ai.js';
import { ChapterGame, playChapter } from '../.checks/skyline-story.js';
import * as E from '../.checks/skyline-game.js';
import * as C from '../.checks/skyline-chapter-rochor.js';

const { BODY_Y, fwdOf, insideSolid, TurnEase, rng } = E;
const { CHAPTER, rochorBot, rochorOf } = C;
const ONLY = process.env.ROCHOR_FT; // "stage,lag,on|off,N": just that first-timer row
const PRINT = process.argv.includes('--print'), ok = (c, m) => { if (!PRINT) assert.ok(c, m); };
assert.equal(CHAPTER.n, 8);
assert.equal(CHAPTER.stages.length, 4, 'four stages');
assert.ok(CHAPTER.stages.every((s) => s.sky === 'day'), 'all by day');
assert.ok(CHAPTER.stages.every((s) => s.timer === undefined), 'no countdowns: the lunch rush counts up');
// the chapter's copies of engine numbers
for (const k of ['TPS', 'BODY_Y', 'BODY_R', 'BLAST_SPEED', 'BEAM_T', 'BLAST_LIFE']) if (k in E) assert.equal(C[k], E[k], `${k} matches the engine`);

// 0. the Sultan Mosque is scenery: the mech, every stand-off and every start keep well away from it
{
  ok(C.fromMosque(C.MECH.x, C.MECH.z) >= C.MOSQUE_CLEAR, `the mech is ${C.fromMosque(C.MECH.x, C.MECH.z).toFixed(0)} m from the mosque`);
  for (const s of CHAPTER.stages) ok(C.fromMosque(s.start[0], s.start[2]) >= C.MOSQUE_CLEAR && C.fromMosque(s.beacon[0], s.beacon[2]) >= C.MOSQUE_CLEAR, `${s.name}: starts away from the mosque`);
  // fighting from the stand-off, the mosque is never behind the mech
  const [wx, , wz] = C.MECH_WATCH, dx = C.MECH.x - wx, dz = C.MECH.z - wz, L = Math.hypot(dx, dz);
  for (let k = 0; k <= 200; k++) { const t = 1 + k * 0.5; ok(C.fromMosque(wx + (dx / L) * t, wz + (dz / L) * t) >= C.MOSQUE_CLEAR, 'the line of fire stays away from the mosque'); }
}

// 1. the human-delay bots clear every stage, help on and off, five seeds
const wins = [];
for (const k of ['casual', 'steady']) for (const assist of [true, false]) {
  if (ONLY) break;
  const runs = [1, 2, 3, 4, 5].map((seed) => playChapter(CHAPTER, MINDS[k], seed, { assist }, 900));
  console.log(`${k} help ${assist ? 'on ' : 'off'}: won ${runs.filter((r) => r.won).length}/5, ${runs.map((r) => (r.ticks / 60).toFixed(0)).join('/')} s, stages ${runs[0].stageTicks.map((t) => (t / 60).toFixed(0)).join('/')} s, knock-outs ${runs.map((r) => r.fails).join(',')}`);
  ok(runs.every((r) => r.won && r.stageTicks.length === 4), `${k} help ${assist ? 'on' : 'off'}: clears every stage on every seed`);
  ok(runs.every((r) => r.ticks < 5 * 60 * 60), `${k}: a run takes under five minutes`);
  wins.push(...runs);
}
// every winning run swaps heroes in the boss fight, and every column it fired stayed 30 m off the mosque
if (!ONLY) for (const r of wins) {
  const i = r.events.findIndex((e) => e.k === 'stage' && e.n === 3), fight = r.events.slice(i);
  ok(fight.filter((e) => e.k === 'switch').length >= 2, 'a winning run swaps heroes in the boss fight');
}

// 2. the spray-mech: the swap is needed, the column hurts, the mosque is never fought over
if (!ONLY) {
  const boss = (mind, assist, seed, noSwap = false, secs = 240) => {
    const g = new ChapterGame({ seed, assist, chapter: CHAPTER, stage: 3 }), bot = rochorBot(mind, seed); g.begin(3, true);
    let fails = 0, low = g.hp, cols = [], hits = 0, best = 0;
    while (!g.won && g.t < secs * 60) {
      const inp = bot(g); if (noSwap) inp.swap = false;
      const ev = g.step(inp); low = Math.min(low, g.hp);
      const m = rochorOf(g).mech; if (m) { best = Math.max(best, m.hits); if (m.state === 'warn' && m.t === 0) cols.push([m.tx, m.tz]); }
      for (const e of ev) if (e.k === 'hurt') hits++;
      if (g.failed && g.failT > 60) { fails++; g.retry(); }
    }
    return { won: g.won, fails, low, cols, hits, best };
  };
  const never = [1, 2, 3].map((seed) => boss(MINDS.steady, true, seed, true, 120));
  console.log(`never pressing Tab: won ${never.filter((r) => r.won).length}/3, most hits ${never.map((r) => r.best).join(',')}`);
  ok(never.every((r) => !r.won), 'never swapping heroes never beats the spray-mech');
  ok(never.every((r) => r.best === 0), '…nor lands a single hit (its shield never shows your colour)');
  const reck = [1, 2, 3].map((seed) => boss(RECKLESS, false, seed));
  console.log(`never dodging the red column (help off): knock-outs ${reck.map((r) => r.fails).join(',')}, lowest energy ${reck.map((r) => r.low).join(',')}`);
  ok(reck.every((r) => r.hits > 0), 'the red column hurts a player who sits in it');
  const all = [...reck, ...[1, 2].map((seed) => boss(MINDS.casual, true, seed))].flatMap((r) => r.cols);
  ok(all.length > 3 && all.every(([x, z]) => C.fromMosque(x, z) >= C.MOSQUE_CLEAR), `every red column (${all.length}) stays 30 m off the mosque`);
  // only the shield's colour gets through: a wrong-colour blast glances off; the right one counts
  const g = new ChapterGame({ seed: 1, assist: true, chapter: CHAPTER, stage: 3 }); g.begin(3, true);
  const m = rochorOf(g).mech; ok(m.col !== g.who, 'the shield starts in the other hero\'s colour');
  const fire = (n) => { const ev = []; for (let k = 0; k < n; k++) { const e = g.step({ mx: 0, sx: 0, up: false, down: false, boost: false, turn: 0, look: 0, fire: k % 12 === 0, swap: false }); ev.push(...e); } return ev; };
  // face it
  g.hero.yaw = Math.atan2(-(C.MECH.x - g.hero.x), -(C.MECH.z - g.hero.z));
  let ev = fire(90); ok(m.hits === 0 && ev.some((e) => e.k === 'armor'), 'wrong colour: it clangs off, no damage');
  ok(!ev.some((e) => e.k === 'deflect'), '…and never says "deflect" (the page reads that as the charged shell)');
  g.step({ mx: 0, sx: 0, up: false, down: false, boost: false, turn: 0, look: 0, fire: false, swap: true });
  ok(g.who === m.col, 'Tab swaps to the shield\'s colour');
  ev = fire(90); ok(m.hits > 0, `right colour: it counts (${m.hits})`);
  // hanging over the mosque: no fight there
  Object.assign(g.hero, { x: -10, z: -420, y: 40 }); const before = m.hits; let warn = false;
  for (let k = 0; k < 400; k++) { g.step({ mx: 0, sx: 0, up: false, down: false, boost: false, turn: 0, look: 0, fire: k % 12 === 0, swap: false }); if (m.state === 'warn') warn = true; }
  ok(m.hits === before && !warn, 'over the Sultan Mosque the mech holds its spray and takes no hits');
  ok(/mosque/i.test(g.goal().label), 'and the line says to fly back over the park');
}

// 3. the first-timer model: sees only what is on screen, `lag` ticks late (12, 20 or 28), keys only. It plays like the
// casual bot (rochorBot drives it, so it knows how each idea is done once the goal line says so), but:
//  - the marker is seen only when the chase camera shows it (placed as lib/skyline-scene.ts places it); otherwise all it
//    has is the HUD's edge arrow, so it turns that way and holds its height, flying on only while the arrow says ahead;
//  - it climbs a little whenever it isn't told to keep low (a first-timer's habit, and what finds the bunting);
//  - its turns go through the page's turn easing, and it reads the shield's colour (and so presses Tab) late;
//  - success is clearing the stage on the first try (no knock-out) inside two minutes (the lunch rush is 100 s itself).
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
  const drive = rochorBot(mind, seed), seen = [], ease = new TurnEase(), r = rng(seed * 131 + lag);
  let drift = 0, swapLate = 0;
  return (g) => {
    const h = g.hero, q = g.goal(); seen.push(onScreen(h, q.x, q.y, q.z)); if (seen.length > 60) seen.shift();
    if (g.t % 120 === 0) drift = r() < 0.35 ? 40 : 0;
    const inp = { ...drive(g) }, on = seen[Math.max(0, seen.length - 1 - lag)];
    if (!on && (h.state === 'fly' || h.state === 'switch')) {
      const [fx, fz] = fwdOf(h.yaw), dx = q.x - h.x, dz = q.z - h.z, L = Math.hypot(dx, dz) || 1, ahead = (dx * fx + dz * fz) / L, dy = q.y - (h.y + BODY_Y);
      // (the mech is big: it reads from 30 m; a peeking rider or a tank is small)
      if (L > (g.stage === 3 ? 30 : 14)) { inp.mx = ahead > 0.7 ? 1 : 0; inp.boost = false; inp.up = dy > 8 && dy > L * 0.6; inp.down = dy < -8 && -dy > L * 0.6; }
    }
    // the habit of drifting up: only the 'keep low' line stops it
    if (drift > 0) { drift--; if (!/keep low/i.test(q.label) && !inp.down) inp.up = true; }
    // reads the shield late: a second or so after the swap cue, then presses
    if (inp.swap) { if (swapLate === 0) swapLate = 20 + Math.floor(r() * 40); inp.swap = false; }
    if (swapLate > 0 && --swapLate === 0) inp.swap = g.swapCd === 0;
    inp.turn = ease.step(inp.turn);
    return inp;
  };
}
export function firstStats(stage, lag, assist, N = 100, cap = 120) {
  let first = 0, secs = 0;
  for (let seed = 1; seed <= N; seed++) {
    const g = new ChapterGame({ seed, assist, chapter: CHAPTER, stage }); g.begin(stage, true);
    const bot = firstTimer(lag, seed); let cleared = false;
    while (g.t < cap * 60 && !g.failed) { const ev = g.step(bot(g)); if (g.won || ev.some((e) => e.k === 'clear')) { cleared = true; break; } }
    if (cleared) first++; secs += g.stageT / 60;
  }
  return { first, secs: secs / N };
}
if (ONLY) { const [st, lag, as, N] = ONLY.split(','); console.log(firstStats(+st, +lag, as === 'on', +N)); process.exit(0); }
console.log('first-timer model, cleared first try inside two minutes (100 seeds):');
for (let stage = 0; stage < 4; stage++) for (const assist of [true, false]) {
  const rows = [12, 20, 28].map((lag) => ({ lag, ...firstStats(stage, lag, assist) }));
  console.log(`  8.${stage + 1} ${CHAPTER.stages[stage].name}, help ${assist ? 'on ' : 'off'}: ${rows.map((x) => `${x.lag}-tick ${x.first}/100 (${x.secs.toFixed(0)} s)`).join(', ')}`);
  for (const x of rows) ok(x.first >= (assist ? 90 : 70), `8.${stage + 1} help ${assist ? 'on' : 'off'}, ${x.lag}-tick: ${x.first}/100 first try`);
}

// 4. the bunting: flying up into it puts you back 3 m and under it, with no harm, and never into a wall
{
  for (const assist of [true, false]) {
    const g = new ChapterGame({ seed: 1, assist, chapter: CHAPTER, stage: 0 }); g.begin(0, true);
    Object.assign(g.hero, { x: -50, y: 4, z: -358, yaw: Math.PI / 2, state: 'fly' }); const hp = g.hp; let bump = 0, x0 = g.hero.x, top = 0;
    for (let k = 0; k < 90; k++) { const ev = g.step({ mx: 0, sx: 0, up: true, down: false, boost: false, turn: 0, look: 0, fire: false, swap: false }); if (ev.some((e) => e.k === 'bump')) { bump++; if (bump === 1) ok(g.hero.x > x0 + 2, 'bounced back along the lane'); } top = Math.max(top, g.hero.y + BODY_Y); ok(!insideSolid(g.hero.x, g.hero.y + BODY_Y, g.hero.z, 0.01, g.solids), 'never into a wall'); }
    ok(bump > 0 && g.hp === hp, `help ${assist ? 'on' : 'off'}: the bunting bounces you, no harm`);
    ok(top < C.CEIL[assist ? 'on' : 'off'] + 1.2, 'and keeps you under it');
    ok(/keep low/i.test(g.goal().label), 'the line says keep low');
  }
}
// 5. 8.2: a rider can only be hit while it peeks; 8.3: a retry puts both meters back
{
  const g = new ChapterGame({ seed: 1, assist: true, chapter: CHAPTER, stage: 1 }); g.begin(1, true); let peeked = 0, hidden = 0;
  for (let k = 0; k < 900; k++) { g.step({ mx: 0, sx: 0, up: false, down: false, boost: false, turn: 0, look: 0, fire: false, swap: false }); const s = rochorOf(g); if (s.phase === 'peek') { peeked++; ok(g.drones.length === 1, 'a peeking rider is there to hit'); } else { hidden++; ok(g.drones.length === 0, 'a hidden one is not'); } }
  ok(peeked > 0 && hidden > 0 && rochorOf(g).downed === 0, 'riders peek and duck again when nobody blasts them');
  const h = new ChapterGame({ seed: 2, assist: false, chapter: CHAPTER, stage: 2 }); h.begin(2, true);
  for (let k = 0; k < 40 * 60; k++) h.step({ mx: 0, sx: 0, up: false, down: false, boost: false, turn: 0, look: 0, fire: false, swap: false });
  ok(rochorOf(h).fill.some((f) => f > 0.3), 'left alone, the riders fill a meter');
  let lost = h.failed; for (let k = 0; k < 60 * 60 && !lost; k++) { h.step({ mx: 0, sx: 0, up: false, down: false, boost: false, turn: 0, look: 0, fire: false, swap: false }); lost = h.failed; }
  ok(lost, 'and a full meter loses the stage');
  for (let k = 0; k < 90; k++) h.step({ mx: 0, sx: 0, up: false, down: false, boost: false, turn: 0, look: 0, fire: false, swap: false });
  h.retry(); ok(rochorOf(h).fill.every((f) => f === 0) && !h.drones.length, 'retry: both meters empty, no riders');
}
// 6. a seed replays exactly, and nobody is inside a solid
{
  const a = playChapter(CHAPTER, MINDS.casual, 3, { assist: false }, 900), b = playChapter(CHAPTER, MINDS.casual, 3, { assist: false }, 900);
  ok(a.ticks === b.ticks && a.game.hero.x === b.game.hero.x && a.game.hero.z === b.game.hero.z, 'a seed replays exactly');
  for (const assist of [true, false]) {
    const g = new ChapterGame({ seed: 4, assist, chapter: CHAPTER }), bot = rochorBot(MINDS.casual, 4); let worst = 0;
    while (!g.won && g.t < 600 * 60) {
      g.step(bot(g)); if (g.failed && g.failT > 60) g.retry();
      const h = g.hero; if (insideSolid(h.x, h.y + BODY_Y, h.z, 0.01, g.solids)) worst++;
    }
    ok(g.won && worst === 0, `help ${assist ? 'on' : 'off'}: nobody inside a solid (${worst} ticks)`);
  }
}
console.log('skyline chapter 8 (rochor): bots clear it, the swap is needed, first-timers clear each idea');
