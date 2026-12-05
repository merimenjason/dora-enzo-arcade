// Skyline Guardians, chapter 7: Light-up. Packet C-orchard's engine tests (docs/skyline-chapters.md, 'Chapter 7'):
//  - the human-delay bots (casual and steady, help on and off, five seeds) clear every stage;
//  - each stage's idea works as the card says: a dark arch doesn't count and lights again, several gifts can be caught at
//    once and too many broken is "Try again", no blast works inside the Istana's green line, and the ribbon-mech's bulbs
//    must both be hit inside the window (two blasts, or one rocket volley);
//  - the ribbon-mech's red band matters: never dodging it still wins with help on, and gets you knocked out with help off;
//  - a first-timer model clears each new idea (help on at least 90 in 100 first try, help off at least 70);
//  - a retry puts the stage back, a seed replays exactly, and nobody ends up inside a solid.
//   node tests/skyline-ch-orchard.mjs           check (npm test)
//   node tests/skyline-ch-orchard.mjs --print   print the tables only
//   ORCHARD_FT=stage,lag,on|off,N node tests/skyline-ch-orchard.mjs   one first-timer row
import assert from 'node:assert/strict';
import { MINDS, RECKLESS } from '../.checks/skyline-ai.js';
import { ChapterGame, playChapter } from '../.checks/skyline-story.js';
import { BODY_Y, NONE, fwdOf, insideSolid, TurnEase, rng } from '../.checks/skyline-game.js';
import { CHAPTER, STAGES_7, ARCH_AT, ARCH, GIFTS, LAWN, HUSH, RIBBON, TREE, orchardOf, orchardBot, inLawn, bulbAt } from '../.checks/skyline-chapter-orchard.js';

const ONLY = process.env.ORCHARD_FT;
const PRINT = process.argv.includes('--print'), ok = (c, m) => { if (!PRINT) assert.ok(c, m); };
assert.equal(CHAPTER.n, 7);
assert.equal(CHAPTER.id, 'orchard');
assert.equal(CHAPTER.stages.length, 4, 'four stages');
assert.ok(STAGES_7.every((s) => s.sky === 'dusk' && !s.timer), 'all at dusk, none timed');
assert.equal(STAGES_7[2].lends, 'tractor', 'the tractor is lent again at 7.3 (it needs it)');
assert.equal(STAGES_7[3].lends, 'pods', 'the rockets are lent at 7.4 (the card offers U)');
const stageGame = (stage, assist, seed = 1) => { const g = new ChapterGame({ seed, assist, chapter: CHAPTER, stage }); g.begin(stage, true); return g; };
const run = (g, n, inp = () => NONE) => { const ev = []; for (let i = 0; i < n; i++) ev.push(...g.step(inp(g))); return ev; };
const place = (g, x, y, z, yaw) => Object.assign(g.hero, { x, y: y - BODY_Y, z, yaw: yaw ?? g.hero.yaw, vx: 0, vy: 0, vz: 0, state: 'fly', t: 0, pad: null, left: null });

if (!ONLY) {
  // ---- 1. each stage's idea ----
  // 7.1: the first arch is lit; through it counts; through a dark one doesn't, and it lights again after 3 s
  {
    const g = stageGame(0, false), s = orchardOf(g), [ax, ay, az] = ARCH_AT[0];
    ok(s.litT === ARCH.lit.strict * 60 && s.cur === 0, '7.1: the first arch starts lit');
    place(g, ax + 2, ay, az, Math.PI / 2); run(g, 1); place(g, ax - 1, ay, az); s.px = ax + 1; run(g, 1);
    ok(s.cur === 1, '7.1: flying through the lit arch counts');
    // stay near the next arch until it goes dark
    const [bx, by, bz] = ARCH_AT[1]; place(g, bx + 6, by, bz); run(g, ARCH.lit.strict * 60 + 2);
    ok(s.litT === 0 && s.darkT > 0, '7.1: an arch stays lit only a while');
    place(g, bx - 1, by, bz); s.px = bx + 1; run(g, 1); ok(s.cur === 1, '7.1: through a dark arch doesn\'t count');
    run(g, ARCH.relight * 60 + 2); ok(s.litT > 0, '7.1: a dark arch lights again after 3 s');
    // over the top doesn't count
    place(g, bx - 1, 16, bz); s.px = bx + 1; s.py = 16; run(g, 1); ok(s.cur === 1, '7.1: over the arch\'s top doesn\'t count');
  }
  // 7.2: two gifts at once with help off, both caught, both dropped in at once; too many broken is "Try again"
  {
    const g = stageGame(1, false), s = orchardOf(g); place(g, -560, 40, -380); // far off: the gifts drift
    run(g, 200); ok(s.gifts.filter((c) => c.state === 'fall').length === GIFTS.strict.atOnce, '7.2: with help off two gifts fall at once');
    ok(s.gifts.every((c) => c.y > 24), '7.2: they drift while you are far off');
    for (const c of s.gifts.filter((q) => q.state === 'fall')) { place(g, c.x, c.y - 2, c.z); run(g, 1); }
    ok(s.gifts.filter((c) => c.state === 'held').length === 2 && g.carrying, '7.2: both caught and carried together');
    place(g, -545, 4, -297); const ev = run(g, 1);
    ok(s.delivered === 2 && ev.some((e) => e.k === 'deliver') && !g.carrying, '7.2: over the basket they drop in, both at once');
    const h = stageGame(1, true), t = orchardOf(h); place(h, -660, 3, -322); let fail = '';
    for (let i = 0; i < 60 * 90 && !h.failed; i++) { h.step(NONE); for (const c of t.gifts) if (c.state === 'held') c.state = 'broken'; h.carrying = false; }
    ok(h.failed && t.gifts.length >= GIFTS.assist.total - GIFTS.assist.need + 1, `7.2: too many gifts broken is "Try again" (${h.failed})`);
    fail = h.failed; ok(/try again/i.test(fail), '7.2: and says so');
  }
  // 7.3: inside the green line a blast fizzles; outside, pulled out, it counts
  {
    const g = stageGame(2, false), s = orchardOf(g), r = s.riders[0], d = g.drones.find((q) => q.id === r.id);
    ok(s.riders.length === HUSH.strict && s.riders.every((q) => inLawn(...[g.drones.find((o) => o.id === q.id)].map((o) => [o.x, o.z])[0])), '7.3: every rider hides inside the line');
    ok(g.has('tractor'), '7.3: the tractor is lent');
    // point-blank inside: J does nothing
    place(g, d.x, d.y, d.z + 6, 0); let ev = []; for (let i = 0; i < 40; i++) ev.push(...g.step({ ...NONE, fire: i % 10 === 0 }));
    ok(r.state === 'hide' && d.state !== 'defeat' && s.downed === 0, '7.3: blasts inside the green line do nothing');
    ok(!ev.some((e) => e.k === 'hit' && e.kill), '7.3: not even a knock');
    // from outside: hold I facing it, it comes out past the line, then J
    const ox = d.x - LAWN.x, oz = d.z - LAWN.z, L = Math.hypot(ox, oz); place(g, LAWN.x + ox / L * (LAWN.r + 7), d.y, LAWN.z + oz / L * (LAWN.r + 7));
    g.hero.yaw = Math.atan2(-(d.x - g.hero.x), -(d.z - g.hero.z)); g.invuln = 999;
    for (let i = 0; i < 240 && r.state === 'hide'; i++) g.step({ ...NONE, tractor: true });
    ok(r.state === 'out' && !inLawn(d.x, d.z), '7.3: held on the beam, the rider comes out past the line');
    g.step(NONE); g.hero.yaw = Math.atan2(-(d.x - g.hero.x), -(d.z - g.hero.z));
    for (let i = 0; i < 90 && r.state !== 'down'; i++) g.step({ ...NONE, fire: i % 10 === 0 });
    ok(r.state === 'down' && s.downed === 1, '7.3: outside the line, a blast downs it');
  }
  // 7.4: one bulb, then wait: the window closes and nothing unwraps; two hits inside it unwrap a layer; one rocket volley does too
  {
    const g = stageGame(3, false), s = orchardOf(g), m = s.mech;
    ok(m.bulbs.every((id) => g.drones.find((d) => d.id === id).state === 'defeat'), '7.4: the bulbs are dark while it docks');
    const wait = (f, n = 2000) => { for (let i = 0; i < n && !f(); i++) g.step(NONE); return f(); };
    g.invuln = 1e6; place(g, TREE.x, RIBBON.bulbY, TREE.z - 22, Math.PI);
    ok(wait(() => m.band === 'warn'), '7.4: after the dock it swings a red band first');
    ok(m.bulbs.every((id) => g.drones.find((d) => d.id === id).state === 'defeat'), '7.4: the bulbs are dim during the band');
    ok(wait(() => m.band === 'off' && m.lit), '7.4: then the bulbs glow');
    const b0 = g.drones.find((d) => d.id === m.bulbs[0]); b0.hp -= 1; g.step(NONE);
    ok(m.pinged[0] && m.window > 0, '7.4: one bulb hit opens the window');
    ok(wait(() => m.window <= 0, 400) && !m.pinged[0] && m.layers === 3, '7.4: wait too long and the bulb dims: no layer');
    wait(() => m.lit && m.band === 'off');
    g.drones.find((d) => d.id === m.bulbs[0]).hp -= 1; g.step(NONE); run(g, 30);
    g.drones.find((d) => d.id === m.bulbs[1]).hp -= 1; g.step(NONE);
    ok(m.layers === 2 && m.state === 'pause', '7.4: two hits inside the window unwrap a layer, then a safe pause');
    // rockets: face the pair and tap U once
    run(g, 2); ok(wait(() => m.state === 'idle' && m.lit && m.band === 'off'), '7.4: the bulbs glow again after the next band');
    const [x, , z] = bulbAt(m.yaw, 0); g.hero.yaw = Math.atan2(-(TREE.x - g.hero.x), -(TREE.z - g.hero.z)); g.power = g.powerMax; g.podCd = 0;
    g.step({ ...NONE, pods: true }); run(g, 90);
    ok(m.layers === 1, `7.4: one rocket volley locks both bulbs and unwraps a layer (layers ${m.layers}, bulb at ${x.toFixed(0)}, ${z.toFixed(0)})`);
  }

  // ---- 2. the human-delay bots clear every stage, help on and off, five seeds ----
  for (const k of ['casual', 'steady']) for (const assist of [true, false]) {
    const runs = [1, 2, 3, 4, 5].map((seed) => playChapter(CHAPTER, MINDS[k], seed, { assist }, 900));
    console.log(`${k} help ${assist ? 'on ' : 'off'}: won ${runs.filter((r) => r.won).length}/5, ${runs.map((r) => (r.ticks / 60).toFixed(0)).join('/')} s, stages ${runs[0].stageTicks.map((t) => (t / 60).toFixed(0)).join('/')} s, retries ${runs.map((r) => r.fails).join(',')}`);
    ok(runs.every((r) => r.won && r.stageTicks.length === 4), `${k} help ${assist ? 'on' : 'off'}: clears every stage on every seed`);
    ok(runs.every((r) => r.ticks < 4 * 60 * 60), `${k}: a run takes under four minutes`);
  }
  // ---- 3. the red band: a player who never dodges still wins with help on; with help off it knocks them out ----
  {
    const boss = (assist, seed) => {
      const g = stageGame(3, assist, seed), bot = orchardBot(RECKLESS, seed); let fails = 0, low = g.hp;
      while (!g.won && g.t < 300 * 60) { g.step(bot(g)); low = Math.min(low, g.hp); if (g.failed && g.failT > 60) { fails++; g.retry(); } }
      return { won: g.won, fails, low };
    };
    const on = [1, 2, 3, 4, 5].map((seed) => boss(true, seed)), off = [1, 2, 3, 4, 5].map((seed) => boss(false, seed));
    console.log(`never dodging the red band (the ribbon-mech alone): help on won ${on.filter((r) => r.won).length}/5, lowest energy ${on.map((r) => r.low).join(',')}; help off knock-outs ${off.map((r) => r.fails).join(',')}`);
    ok(on.every((r) => r.won && r.fails === 0), 'with help on, never dodging still wins');
    ok(off.every((r) => r.fails > 0), 'with help off, never dodging gets you knocked out');
  }
}

// ---- 4. the first-timer model: sees only what is on screen, `lag` ticks late (12, 20 or 28), keys only ----
// It plays like the casual bot (orchardBot drives it, so it knows how each idea is done once the goal line says so), but:
//  - the marker is seen only when the chase camera shows it (placed as lib/skyline-scene.ts places it); otherwise all it
//    has is the HUD's edge arrow, so it turns that way and holds its height, flying on only while the arrow says ahead;
//  - its turns go through the page's turn easing, and its sense of how far away something is is off by a few metres;
//  - success is clearing the stage on the first try (no knock-out, no "Try again") inside two minutes.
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
  const drive = orchardBot(mind, seed), seen = [], ease = new TurnEase(), r = rng(seed * 131 + lag);
  let err = (r() * 2 - 1) * 4;
  return (g) => {
    const h = g.hero, q = g.goal(); seen.push(onScreen(h, q.x, q.y, q.z)); if (seen.length > 60) seen.shift();
    if (g.t % 240 === 0) err = (r() * 2 - 1) * 4;
    const inp = { ...drive(g) }, on = seen[Math.max(0, seen.length - 1 - lag)];
    if (!on && h.state === 'fly' && !g.tow) {
      // off screen: the edge arrow only. Far off, turn toward it and fly on only once it says ahead; climb or drop only
      // when it says Above or Below. Close by (inside 14 m; 30 m for the big ribbon-mech) it plays as it would anyway.
      // The red band is a wide ring round the tree, on screen wherever you look: its dodge is never off screen
      const m = orchardOf(g).mech, band = m && m.band !== 'off';
      const [fx, fz] = fwdOf(h.yaw), dx = q.x - h.x, dz = q.z - h.z, L = Math.hypot(dx, dz) || 1, ahead = (dx * fx + dz * fz) / L, dy = q.y - (h.y + BODY_Y);
      if (L > (g.stage === 3 ? 30 : 14)) { inp.mx = ahead > 0.7 ? 1 : 0; inp.sx = 0; inp.boost = false; if (!band) { inp.up = dy > 8 && dy > L * 0.6; inp.down = dy < -8 && -dy > L * 0.6; } }
    }
    // the beam goes on only for what it saw in front of it (lag ticks ago), and stays on for what it already holds
    if (!on && !g.tow) inp.tractor = false;
    // misjudged distance: stops short when close, not towing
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
  console.log(`  7.${stage + 1} ${STAGES_7[stage].name}, help ${assist ? 'on ' : 'off'}: ${rows.map((x) => `${x.lag}-tick ${x.first}/100 (${x.secs.toFixed(0)} s)`).join(', ')}`);
  for (const x of rows) ok(x.first >= (assist ? 90 : 70), `7.${stage + 1} help ${assist ? 'on' : 'off'}, ${x.lag}-tick: ${x.first}/100 first try`);
}

// ---- 5. a retry puts the boss back; a seed replays exactly; nobody inside a solid ----
{
  const g = stageGame(3, false, 2), bot = orchardBot(MINDS.steady, 2);
  while (g.t < 90 * 60 && orchardOf(g).mech.layers === RIBBON.layers) g.step(bot(g));
  ok(orchardOf(g).mech.layers < RIBBON.layers, 'a layer came off');
  g.retry(); const m = orchardOf(g).mech;
  ok(m && m.layers === RIBBON.layers && m.state === 'dock' && !m.pinged[0] && !m.pinged[1], 'retry: the ribbons back on, docking again');
}
{
  const a = playChapter(CHAPTER, MINDS.casual, 3, { assist: false }, 900), b = playChapter(CHAPTER, MINDS.casual, 3, { assist: false }, 900);
  ok(a.ticks === b.ticks && a.game.hero.x === b.game.hero.x && a.game.hero.z === b.game.hero.z, 'a seed replays exactly');
  for (const assist of [true, false]) {
    const g = new ChapterGame({ seed: 4, assist, chapter: CHAPTER }), bot = orchardBot(MINDS.casual, 4); let worst = 0;
    while (!g.won && g.t < 600 * 60) {
      g.step(bot(g)); if (g.failed && g.failT > 60) g.retry();
      const h = g.hero; if (insideSolid(h.x, h.y + BODY_Y, h.z, 0.01, g.solids)) worst++;
      for (const c of orchardOf(g).gifts) if (c.state === 'fall' && insideSolid(c.x, c.y, c.z, 0.01, g.solids)) worst++;
    }
    ok(g.won && worst === 0, `help ${assist ? 'on' : 'off'}: nobody inside a solid (${worst} ticks)`);
  }
}
console.log('skyline chapter 7 (orchard): bots clear it, first-timers clear each idea');
