// Skyline Guardians, chapter 4: Grove lights. Packet C-gardens's engine tests (docs/skyline-chapters.md):
//  - the human-delay bots (casual and steady, help on and off, five seeds) clear every stage;
//  - the kite-rig's red band matters: never dodging it still wins with help on, and gets you knocked out with help off;
//  - a first-timer model clears each new idea (help on at least 90 in 100 first try, help off at least 70);
//  - the beam takes what is in front of you point-blank, a retry puts the stage back, a seed replays exactly, and nobody
//    (Dora or the crate) ends up inside a solid.
//   node tests/skyline-ch-gardens.mjs           check (npm test)
//   node tests/skyline-ch-gardens.mjs --print   print the tables only
import assert from 'node:assert/strict';
import { MINDS, RECKLESS } from '../.checks/skyline-ai.js';
import { ChapterGame, playChapter } from '../.checks/skyline-story.js';
import { BODY_Y, fwdOf, insideSolid, TurnEase, rng } from '../.checks/skyline-game.js';
import { CHAPTER, STAGES_4, RIG, PIN_COUNT, gardensBot, gardensOf, beamWouldTake } from '../.checks/skyline-chapter-gardens.js';

const ONLY = process.env.GARDENS_FT; // "stage,lag,on|off,N": just that first-timer row
const PRINT = process.argv.includes('--print'), ok = (c, m) => { if (!PRINT) assert.ok(c, m); };
assert.equal(CHAPTER.n, 4);
assert.equal(CHAPTER.stages.length, 4, 'four stages');
assert.ok(STAGES_4.every((s) => s.sky === 'dusk'), 'all at dusk');
assert.equal(STAGES_4[1].lends, 'tractor', 'the tractor is lent at 4.2');

// 1. the human-delay bots clear every stage, help on and off, five seeds; nobody is ever inside a solid
if (!ONLY) for (const k of ['casual', 'steady']) for (const assist of [true, false]) {
  const runs = [1, 2, 3, 4, 5].map((seed) => playChapter(CHAPTER, MINDS[k], seed, { assist }, 900));
  console.log(`${k} help ${assist ? 'on ' : 'off'}: won ${runs.filter((r) => r.won).length}/5, ${runs.map((r) => (r.ticks / 60).toFixed(0)).join('/')} s, stages ${runs[0].stageTicks.map((t) => (t / 60).toFixed(0)).join('/')} s, knock-outs ${runs.map((r) => r.fails).join(',')}`);
  ok(runs.every((r) => r.won && r.stageTicks.length === 4), `${k} help ${assist ? 'on' : 'off'}: clears every stage on every seed`);
  ok(runs.every((r) => r.ticks < 4 * 60 * 60), `${k}: a run takes under four minutes`);
}
// 2. the red band: a player who never dodges still wins with help on; with help off it knocks them out
if (!ONLY) {
  const boss = (assist, seed) => {
    const g = new ChapterGame({ seed, assist, chapter: CHAPTER, stage: 3 }), bot = gardensBot(RECKLESS, seed); g.begin(3, true); let fails = 0, low = g.hp;
    while (!g.won && g.t < 400 * 60) { g.step(bot(g)); low = Math.min(low, g.hp); if (g.failed && g.failT > 60) { fails++; g.retry(); } }
    return { won: g.won, fails, low };
  };
  const on = [1, 2, 3, 4, 5].map((seed) => boss(true, seed)), off = [1, 2, 3, 4, 5].map((seed) => boss(false, seed));
  console.log(`never dodging the red band (the kite-rig alone): help on won ${on.filter((r) => r.won).length}/5, lowest energy ${on.map((r) => r.low).join(',')}; help off knock-outs ${off.map((r) => r.fails).join(',')}, lowest energy ${off.map((r) => r.low).join(',')}`);
  ok(on.every((r) => r.won && r.fails === 0), 'with help on, never dodging still wins');
  ok(off.every((r) => r.fails > 0 || r.low <= 2), 'with help off, never dodging gets you knocked out, or nearly');
}

// 3. the first-timer model: sees only what is on screen, `lag` ticks late (12, 20 or 28), keys only. It plays like the
// casual bot (gardensBot drives it, so it knows how each idea is done once the goal line says so), but:
//  - the marker is seen only when the chase camera shows it (placed as lib/skyline-scene.ts places it); otherwise all it
//    has is the HUD's edge arrow, so it turns that way and holds its height, flying on only while the arrow says ahead;
//  - its turns go through the page's turn easing, and its sense of how far away something is is off by a few metres;
//  - success is clearing the stage on the first try (no knock-out) inside a time a first-timer would stand (two minutes).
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
  const drive = gardensBot(mind, seed), seen = [], ease = new TurnEase(), r = rng(seed * 131 + lag);
  let err = (r() * 2 - 1) * 4;
  return (g) => {
    const h = g.hero, q = g.goal(); seen.push(onScreen(h, q.x, q.y, q.z)); if (seen.length > 60) seen.shift();
    if (g.t % 240 === 0) err = (r() * 2 - 1) * 4;
    const inp = { ...drive(g) }, on = seen[Math.max(0, seen.length - 1 - lag)];
    if (!on && h.state === 'fly' && !g.tow) {
      // off screen: the edge arrow only (This way, Behind you, Above you, Below you). Far off, turn toward it and fly on
      // only once it says ahead; climb or drop only when it says Above or Below. Close by (inside 14 m), the tree, the
      // rider or the rig is on screen and the goal line says what to do, so it plays as it would anyway
      // the red band is a wide ring round the dome, on screen wherever you look: its dodge is never off screen
      const rg = gardensOf(g).rig, band = rg && (rg.state === 'warn' || rg.state === 'sweep');
      const [fx, fz] = fwdOf(h.yaw), dx = q.x - h.x, dz = q.z - h.z, L = Math.hypot(dx, dz) || 1, ahead = (dx * fx + dz * fz) / L, dy = q.y - (h.y + BODY_Y);
      // (the kite-rig is big: it reads from 30 m)
      if (L > (g.stage === 3 ? 30 : 14)) { inp.mx = ahead > 0.7 ? 1 : 0; inp.boost = false; if (!band) { inp.up = dy > 8 && dy > L * 0.6; inp.down = dy < -8 && -dy > L * 0.6; } }
    }
    // the beam goes on only for what it saw in front of it (lag ticks ago), and stays on for what it already holds
    if (!on && !g.tow) inp.tractor = false;
    // misjudged distance: stops short or runs on a little, when close and not towing
    if (on && inp.mx === 1 && !g.tow && Math.hypot(q.x - h.x, q.z - h.z) < Math.abs(err) && err < 0) inp.mx = 0;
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
  console.log(`  4.${stage + 1} ${STAGES_4[stage].name}, help ${assist ? 'on ' : 'off'}: ${rows.map((x) => `${x.lag}-tick ${x.first}/100 (${x.secs.toFixed(0)} s)`).join(', ')}`);
  for (const x of rows) ok(x.first >= (assist ? 90 : 70), `4.${stage + 1} help ${assist ? 'on' : 'off'}, ${x.lag}-tick: ${x.first}/100 first try`);
}

// 4. the beam point-blank: a rider right in front is taken, one behind is not
{
  const g = new ChapterGame({ seed: 1, assist: false, chapter: CHAPTER, stage: 1 }); g.begin(1, true);
  const h = g.hero, [fx, fz] = fwdOf(h.yaw), y = h.y + BODY_Y;
  ok(beamWouldTake(g, h.x + fx * 3, y, h.z + fz * 3), 'the beam takes a rider 3 m in front');
  ok(beamWouldTake(g, h.x + fx * 30, y + 2, h.z + fz * 30), 'and one 30 m in front');
  ok(!beamWouldTake(g, h.x - fx * 6, y, h.z - fz * 6), 'but not one 6 m behind'); ok(beamWouldTake(g, h.x - fx * 2, y, h.z - fz * 2), 'right up close (3 m) it takes one on any side');
}
// 5. a retry puts the boss back: the pins in, the rig up, no core
{
  const g = new ChapterGame({ seed: 2, assist: false, chapter: CHAPTER, stage: 3 }); g.begin(3, true);
  const bot = gardensBot(MINDS.steady, 2);
  while (g.t < 60 * 60 && !gardensOf(g).pins.some((p) => p.out)) g.step(bot(g));
  ok(gardensOf(g).pins.some((p) => p.out), 'a pin came out');
  g.retry();
  const s = gardensOf(g);
  ok(s.pins.length === PIN_COUNT.strict && s.pins.every((p) => !p.out && p.hold === 0), 'retry: every pin back in');
  ok(s.rig && s.rig.y === RIG.y && s.rig.core === null && s.rig.state === 'idle', 'retry: the rig back up, no core');
}
// 6. a seed replays exactly, and nobody is inside a solid
{
  const a = playChapter(CHAPTER, MINDS.casual, 3, { assist: false }, 900), b = playChapter(CHAPTER, MINDS.casual, 3, { assist: false }, 900);
  ok(a.ticks === b.ticks && a.game.hero.x === b.game.hero.x && a.game.hero.z === b.game.hero.z, 'a seed replays exactly');
  for (const assist of [true, false]) {
    const g = new ChapterGame({ seed: 4, assist, chapter: CHAPTER }), bot = gardensBot(MINDS.casual, 4); let worst = 0;
    while (!g.won && g.t < 600 * 60) {
      g.step(bot(g)); if (g.failed && g.failT > 60) g.retry();
      const h = g.hero, c = gardensOf(g).crate;
      if (insideSolid(h.x, h.y + BODY_Y, h.z, 0.01, g.solids)) worst++;
      if (c && !c.done && insideSolid(c.x, c.y, c.z, 0.01, g.solids)) worst++;
    }
    ok(g.won && worst === 0, `help ${assist ? 'on' : 'off'}: nobody inside a solid (${worst} ticks)`);
  }
}
console.log('skyline chapter 4 (gardens): bots clear it, first-timers clear each idea');
