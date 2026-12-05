// Skyline Guardians, chapter 3: Lantern night (packet C-chinatown), against .checks/. What it checks:
//  - the chapter's data: four stages, one new idea each, the shield lent at 3.2, the dusk sky, the engine numbers the file
//    keeps copies of, and the layout (beacons, starts, hooks, riders, perches and the locker clear of solids and pads);
//  - each stage's rules, played by hand: a lantern taken and hung mid-air, foam blocked or splatting, a rider filling the
//    Maxwell meter until it fails, the lunch rush survived, a bolt bounced off the shield opening a locker door;
//  - the human-delay bots (casual and steady, help on and off, five seeds) clear every stage, and a seed replays exactly;
//  - a first-timer model per stage that plays only what the screen shows (as tests/skyline-catch.mjs): it sees the goal
//    only when the chase camera shows it, reacts 12, 20 or 28 ticks late, misjudges distance, and holds K on the red glow
//    or on the throw. It must clear each new idea first try in at least 90 of 100 runs with help on, 70 with help off.
//   node tests/skyline-ch-chinatown.mjs           check
//   node tests/skyline-ch-chinatown.mjs --print   print the tables only
import assert from 'node:assert/strict';
import { BODY_Y, TPS, NONE, TurnEase, rng, wrap, fwdOf, insideSolid } from '../.checks/skyline-game.js';
import { VERBS } from '../.checks/skyline-suits.js';
import { MINDS, RECKLESS } from '../.checks/skyline-ai.js';
import { ChapterGame, playChapter } from '../.checks/skyline-story.js';
import * as C from '../.checks/skyline-chapter-chinatown.js';
const { CHAPTER, ctState } = C;
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; }, print = process.argv.includes('--print');
const I = (o = {}) => ({ ...NONE, ...o });
const run = (g, o, ticks) => { const ev = []; for (let k = 0; k < ticks; k++) ev.push(...g.step(I(typeof o === 'function' ? o(g) : o))); return ev; };
/** a game at stage n, begun where its start is (a retry's place) */
const at = (n, assist = true, seed = 1) => { const g = new ChapterGame({ seed, assist, chapter: CHAPTER, stage: n }); g.begin(n, true); return g; };
const put = (g, [x, y, z], yaw = g.hero.yaw) => Object.assign(g.hero, { x, y: y - BODY_Y, z, yaw, vx: 0, vy: 0, vz: 0, state: 'fly', t: 0, pad: null, left: null });

if (!print) {
  // ---- the data ----
  ok(C.TPS === TPS && C.BODY_Y === BODY_Y && C.SHIELD_R === VERBS.shield.radius, 'the copied engine numbers match the engine');
  const S = CHAPTER.stages;
  ok(CHAPTER.n === 3 && CHAPTER.id === 'chinatown' && CHAPTER.station === 'chinatown-mrt' && !CHAPTER.ready && S.length === 4, 'chapter 3, Lantern night: four stages from Chinatown station, not ready until packet I');
  ok(S.every((s, i) => s.id === `chinatown-${i + 1}` && s.idea && s.news && s.keys && s.sky === (i === 0 ? 'golden' : 'dusk') && !s.timer), 'each stage has its card, a "New:" idea and no timer; golden hour for 3.1, then dusk');
  ok(CHAPTER.kaki.open === 'Order placed! All lanterns, Pagoda Street.', 'Kaki\'s order, as the design has it');
  ok(S.map((s) => s.lends ?? '').join() === ',shield,,', 'the Bubble shield is lent at 3.2, and only there');
  ok(new Set(S.map((s) => s.idea)).size === 4, 'four different new ideas');
  ok(CHAPTER.kaki.next === 'Rerouting to: Gardens by the Bay.', 'Kaki reroutes to chapter 4');
  // ---- the layout ----
  for (let i = 0; i < 4; i++) {
    const g = at(i), sol = g.solids, s = S[i], [x, y, z, yaw] = s.start;
    ok(!insideSolid(...s.beacon, 1.5, sol) && !insideSolid(x, y + BODY_Y, z, 1.5, sol), `${s.name}: the beacon and the start are in open air`);
    ok(!insideSolid(x + 18 * Math.sin(yaw), y + BODY_Y, z + 18 * Math.cos(yaw), 1.5, sol), `${s.name}: so is Continue's spot 18 m behind the start`);
    ok(g.edgeWarn === null, `${s.name}: the start is well inside the soft edge`);
    const q = g.goal(), [fx, fz] = fwdOf(g.hero.yaw); ok(q.kind !== 'boss', `${s.name}: the goal is never 'boss' (makeBot's crane-mech aim)`);
    if (i > 0) ok((q.x - g.hero.x) * fx + (q.z - g.hero.z) * fz > 0, `${s.name}: the start faces its first goal`);
  }
  { const g = at(0), sol = g.solids, pads = g.pads, reach = (p) => p.r + 2 + 5 + 1.1;
    for (const h of [...C.HOOKS, C.CRATE]) ok(!insideSolid(...h, 1.5, sol) && pads.every((p) => Math.hypot(p.x - h[0], p.z - h[2]) > reach(p) || h[1] < p.y - 1), `the hook or crate at ${h} is in the open street, clear of every pad's landing reach`); }
  { const g = at(1); for (const r of C.RIDERS) ok(!insideSolid(...r, 1.2, g.solids), `a 3.2 rider at ${r} hovers in the open`); ok(!insideSolid(...C.GUARD, 1.5, g.solids), 'the guard spot is open'); }
  { const g = at(2); for (const p of C.PERCH) ok(!insideSolid(p[0], p[1] + 0.5, p[2], 0.4, g.solids) && insideSolid(p[0], 6.5, p[2], 0.1, g.solids), `a Maxwell perch at ${p} sits on the roof`); }
  { const g = at(3); ok(insideSolid(C.LOCKER.x, 55, 161.5, 0.1, g.solids), 'the locker is solid on the Pinnacle\'s sky bridge');
    ok(!insideSolid(...C.STANDOFF, 1.5, g.solids) && g.goal().z < C.LOCKER.z0, 'the stand-off is open and the doors face north, towards it');
    put(g, C.STANDOFF); ok(g.edgeWarn === null, 'no soft-edge warning at the stand-off (the edge is at z 190)');
    const pin = g.pads.find((p) => p.id === 'pinnacle'); ok(pin.x + pin.r < C.LOCKER.x0, 'the Pinnacle\'s rooftop pad stays clear, west of the locker');
    ok(at(0).solids.length === at(3).solids.length - 1, 'the locker is a solid only in its own stage'); }

  // ---- 3.1 Hang them back ----
  { const g = at(0), s = ctState(g); ok(s.hooks.length === 5 && ctState(at(0, false)).hooks.length === 6, '5 lanterns with help on, 6 off');
    put(g, C.HOOKS[0]); run(g, {}, 2); ok(s.hung === 0, 'touching a hook with nothing in hand does nothing');
    put(g, C.CRATE); const e1 = run(g, {}, 2); ok(s.holding && e1.some((e) => e.k === 'pickup'), 'flying into the crate takes a lantern');
    put(g, C.HOOKS[1]); run(g, {}, 2); ok(s.hung === 0 && s.holding, 'only the gold hook takes it, in order');
    const [hx, hy, hz] = C.HOOKS[0]; put(g, [hx + 3.9, hy, hz]); run(g, {}, 1); ok(s.hung === 1 && !s.holding && g.hero.state === 'fly', 'within reach of the gold hook (help on) the lantern hangs, mid-air, no landing');
    const o = at(0, false), so = ctState(o); put(o, C.CRATE); run(o, {}, 1); put(o, [hx + 3.4, hy, hz]); run(o, {}, 1); ok(so.hung === 0, 'help off, the reach is shorter'); put(o, [hx + 2.8, hy, hz]); run(o, {}, 1); ok(so.hung === 1, 'and still catches close in');
    const m = g.meters.lanterns; ok(m && m.v === 1 && m.max === 5, 'the HUD meter counts lanterns hung'); }

  // ---- 3.2 Firecracker foam ----
  { const g = at(1); ok(g.has('shield') && g.lent.includes('shield'), 'the shield is lent from 3.2 (with no suit owned)');
    const s = ctState(g); let ev = run(g, {}, 61); ok(s.phase === 'glow' && g.drones.find((d) => d.id === s.red).state === 'windup', 'a rider glows red (winds up) before it throws');
    ok(g.goal().label.startsWith('Hold K as the red one throws'), 'and the line says to hold K');
    ev = run(g, {}, 72 + 120); ok(ev.some((e) => e.k === 'splat') && g.hp === g.maxHp && s.blocked === 0, 'help on, foam that gets through is a harmless splat');
    ev = run(g, (gg) => ({ shield: ctState(gg).phase !== 'gap' }), 150 + 72 + 120); ok(ev.some((e) => e.k === 'block') && s.blocked === 1, 'held up as it comes, the shield blocks the pellet');
    const o = at(1, false), so = ctState(o); const e2 = run(o, {}, 60 + 48 + 90); ok(e2.some((e) => e.k === 'hurt') && o.hp === o.maxHp - 1 && so.blocked === 0, 'help off, a pellet that gets through costs one energy');
    const d = o.drones[0], e3 = []; o.damageDrone(d, 1, e3); ok(e3.some((e) => e.k === 'deflect') && d.state !== 'defeat', 'blasts glance off the riders: the shield is the answer');
    const far = at(1); put(far, [C.RIDERS[1][0] + 4, 10, C.RIDERS[1][2]]); run(far, {}, 300); ok(ctState(far).phase === 'gap' && far.goal().label.startsWith('Back to Mdm Lim'), 'chasing the riders (out of the gold ring), nobody throws and the line calls the hero back'); }

  // ---- 3.3 Maxwell lunch guard ----
  { const g = at(2), s = ctState(g); run(g, {}, 61); ok(g.drones.filter((d) => d.tag === 'lunch').length === 1, 'a rider flies in');
    run(g, {}, 60 * 12); const perched = g.drones.filter((d) => d.tag === 'lunch' && d.state === 'attack'); ok(perched.length >= 1 && s.fill > 0, 'it perches on the roof and the meter starts to fill');
    const ev = run(g, {}, 60 * 40); ok(g.failed && ev.some((e) => e.k === 'fail'), `left alone, the riders fill it and the stage is "Try again" (${(g.stageT / 60).toFixed(0)} s)`);
    const h = at(2), sh = ctState(h); const ev2 = run(h, (gg) => { for (const d of gg.drones) if (d.tag === 'lunch' && d.state === 'attack') gg.damageDrone(d, 9, []); return {}; }, 60 * 91);
    ok(ev2.some((e) => e.k === 'clear') && h.stage === 3 && sh.fill < 0.01, 'keep them off for 90 s and the lunch rush is saved');
    ok(ev2.some((e) => e.k === 'meter' && e.id === 'lunch' && e.v === 45), 'the HUD counts the lunch rush up'); }

  // ---- 3.4 the Pinnacle locker ----
  { const g = at(3), s = ctState(g); ok(s.doors.length === 3 && ctState(at(3, false)).doors.length === 4, '3 doors with help on, 4 off');
    put(g, C.STANDOFF, Math.PI); let ev = run(g, {}, 92); ok(s.glow > 0 && g.goal().label.startsWith('The cannon glows red'), 'the cannon over the next door glows red first');
    ev = run(g, { fire: false }, 72 + 120); ok(ev.some((e) => e.k === 'hurt') && !s.doors[0].open, 'a bolt that gets through hurts, and the door stays shut');
    const e5 = run(g, (gg) => ({ fire: gg.t % 10 === 0 }), 30); ok(!e5.some((e) => e.k === 'hit'), 'blasts at the shut locker do nothing');
    ev = run(g, (gg) => ({ shield: cs(gg).threat }), 600); ok(ev.some((e) => e.k === 'bounce') && ev.some((e) => e.k === 'shellbreak') && s.doors[0].open > 0, 'held up as it comes, the bolt bounces back and opens its door');
    ok(g.goal().label.startsWith('Door open! Blast inside'), 'and the line says to blast inside');
    ev = []; for (let k = 0; k < 240 && s.cur === 0; k++) ev.push(...g.step(I({ fire: g.t % 12 === 0 })));
    ok(s.cur === 1 && s.doors[0].done && ev.some((e) => e.k === 'meter' && e.id === 'doors' && e.v === 1), 'three blasts empty the door');
    ok(s.pause >= 100 && s.glow === 0, 'and there is a safe pause (2 s) before the next cannon'); }
  for (const assist of [true, false]) { const r = playChapter(CHAPTER, RECKLESS, 4, { assist, stage: 3 }, 120); ok(!r.won && r.events.some((e) => e.k === 'fail' && /Pinnacle locker/.test(e.why)), `a player who never raises the shield can't open it and is knocked out (help ${assist ? 'on' : 'off'})`); }
}
function cs(g) { return C.cues(g); }

// ---- the human-delay bots, and the replay ----
const botRows = [];
for (const mind of ['casual', 'steady']) for (const assist of [true, false]) for (let seed = 1; seed <= 5; seed++) {
  const r = playChapter(CHAPTER, MINDS[mind], seed, { assist }, 900), fill = Math.max(0, ...r.events.filter((e) => e.k === 'meter' && e.id === 'maxwell' && e.v !== null).map((e) => e.v));
  botRows.push({ mind, assist, seed, won: r.won, fails: r.fails, secs: r.ticks / TPS, stages: r.stageTicks.map((t) => t / TPS), fill });
  if (!print) ok(r.won && r.stageTicks.length === 4, `${mind} bot, help ${assist ? 'on' : 'off'}, seed ${seed}: clears all four stages (${(r.ticks / TPS).toFixed(0)} s, ${r.fails} retries)`);
}
if (!print) { const a = playChapter(CHAPTER, MINDS.casual, 3, { assist: false }, 900), b = playChapter(CHAPTER, MINDS.casual, 3, { assist: false }, 900); ok(a.ticks === b.ticks && JSON.stringify(a.events) === JSON.stringify(b.events), 'a seed replays the chapter exactly'); }

// ---- the first-timer model ----
// the chase camera as lib/skyline-scene.ts places it (9 m behind, 3.2 above the body), 62 degrees tall, 16:9
const CAM_BACK = 9, CAM_UP = 3.2, TAN = Math.tan((31 * Math.PI) / 180), ASPECT = 16 / 9;
function onScreen(h, px, py, pz) {
  const [fx, fz] = fwdOf(h.yaw), cy = h.y + BODY_Y, c = [h.x - fx * CAM_BACK, cy + CAM_UP, h.z - fz * CAM_BACK];
  const f = [h.x + fx * 8 - c[0], cy + 1.2 - c[1], h.z + fz * 8 - c[2]], nn = Math.hypot(...f); f[0] /= nn; f[1] /= nn; f[2] /= nn;
  const rn = Math.hypot(f[0], f[2]), r = [-f[2] / rn, 0, f[0] / rn], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const v = [px - c[0], py - c[1], pz - c[2]], z = v[0] * f[0] + v[1] * f[1] + v[2] * f[2];
  if (z < 0.5) return false;
  const sx = (v[0] * r[0] + v[2] * r[2]) / (z * TAN * ASPECT), sy = (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / (z * TAN);
  return Math.abs(sx) < 0.92 && sy < 0.7 && sy > -0.8;
}
/** what the first-timer sees this tick: the goal (on screen, or only the edge arrow), and the red glow or a thrown thing if on screen */
function look(g) {
  const h = g.hero, q = g.goal(), s = ctState(g), seen = (x, y, z) => onScreen(h, x, y, z);
  let glow = false, thrown = false, open = null, riders = [];
  if (g.stage === 1) { const red = s.red !== null ? g.drones.find((d) => d.id === s.red) : null; glow = !!red && s.phase === 'glow' && seen(red.x, red.y, red.z); thrown = !!s.shots[0] && seen(s.shots[0].x, s.shots[0].y, s.shots[0].z); }
  if (g.stage === 3) { const d = s.doors[s.cur], c = d && C.cannonAt(d.i, s.doors.length); glow = !!c && s.glow > 0 && seen(...c); const b = s.shots[0]; thrown = !!b && !b.back && seen(b.x, b.y, b.z); if (d && d.open > 0) open = [d.x, d.y, d.z]; }
  if (g.stage === 2) riders = g.drones.filter((d) => d.tag === 'lunch' && d.state !== 'defeat' && seen(d.x, d.y, d.z)).map((d) => [d.x, d.y, d.z, d.state === 'attack' ? 1 : 0]);
  return { x: h.x, y: h.y, z: h.z, yaw: h.yaw, q, on: seen(q.x, q.y, q.z), glow, thrown, open, riders };
}
function firstTimer(lag, seed, onGlow) {
  const r = rng(seed * 977 + lag), past = [], ease = new TurnEase(); let wob = 0, err = (r() * 2 - 1) * 3, still = 0, tap = 0;
  return (g) => {
    past.push(look(g)); if (past.length > 60) past.shift();
    const s = past[Math.max(0, past.length - 1 - lag)], h = g.hero, inp = { ...NONE };
    if (h.state === 'stand') { inp.up = true; return inp; }
    if (h.state !== 'fly' && h.state !== 'hurt' && h.state !== 'switch') return inp;
    if (g.t % 40 === 0) wob = (r() * 2 - 1) * 0.12;
    const q = s.q; let tx = q.x, ty = q.y, tz = q.z, near = 1;
    // in the fights a first-timer holds roughly where the stage put them and turns to what they are told to watch
    // the foam line says to guard from the gold ring and watch the riders: they turn to watch, and only fly when told to go back
    if (g.stage === 1) { near = q.kind === 'ring' ? 1.5 : 1e9; }
    if (g.stage === 2) { const pick = s.riders.sort((a, b) => b[3] - a[3] || Math.hypot(a[0] - s.x, a[2] - s.z) - Math.hypot(b[0] - s.x, b[2] - s.z))[0]; if (pick) [tx, ty, tz] = pick; else { tx = C.MAXWELL.x; ty = 12; tz = C.MAXWELL.z; } near = 26; ty = Math.max(ty + 6, 12); }
    if (g.stage === 3 && q.kind !== 'ring') { near = 22; }
    const dx = tx - s.x, dz = tz - s.z, fl = Math.hypot(dx, dz), dy = ty - (s.y + BODY_Y);
    const turn = wrap(Math.atan2(-dx, -dz) + wob - s.yaw); let t = 0; if (Math.abs(turn) > 0.1) t = turn > 0 ? -1 : 1; inp.turn = ease.step(t);
    if (s.on || g.stage === 1 || g.stage === 3) {
      inp.mx = Math.abs(turn) < 0.6 && fl + (g.stage === 0 ? err : 0) > near ? 1 : 0;
      if (g.stage === 2 && fl < near - 8) inp.mx = -1;
      if (dy > 1) inp.up = true; else if (dy < -1) inp.down = true;
    } else {
      // off screen: the edge arrow says which way; height only on the written cue within 14 m across
      inp.mx = Math.abs(turn) < 0.6 ? 1 : 0; if (fl < 14 && dy > 6) inp.up = true; else if (fl < 14 && dy < -6) inp.down = true;
    }
    // Maxwell's roof is a big landmark in view all stage: they keep a little above it whatever the arrow says
    if (g.stage === 2) { inp.up = dy > 1; inp.down = dy < -1; }
    // stopped short of a hook, they notice and nudge in (a new guess at the distance)
    if (g.stage === 0) { still = !inp.mx ? still + 1 : 0; if (still > 50) { err = (r() * 2 - 1) * 1.5 + 1; still = 0; } }
    // the shield: on the red glow, or only once the thing is thrown (half the players each way)
    if (onGlow ? s.glow || s.thrown : s.thrown) inp.shield = true;
    // blasting: taps when what they aim at is near the middle of the view
    const aim = g.stage === 2 ? (s.riders.length ? [tx, ty - 6, tz] : null) : g.stage === 3 ? s.open : null;
    if (aim) { const ax = aim[0] - s.x, az = aim[2] - s.z, L = Math.hypot(ax, az), [fx, fz] = fwdOf(s.yaw); if (L < 70 && (ax * fx + az * fz) / Math.max(L, 1e-6) > 0.85 && ++tap >= 20) { tap = 0; inp.fire = true; } }
    return inp;
  };
}
const LIMIT = [180, 150, 100, 180];
function firstTry(n, assist, N = 100) {
  let pass = 0, secs = 0;
  for (let seed = 1; seed <= N; seed++) {
    const lag = [12, 20, 28][seed % 3], g = at(n, assist, seed), bot = firstTimer(lag, seed, seed % 2 === 0); let done = false;
    while (g.t < LIMIT[n] * TPS) { const ev = g.step(bot(g)); if (ev.some((e) => e.k === 'clear')) { done = true; break; } if (g.failed) break; }
    if (done) pass++; secs += g.stageT / TPS;
  }
  return { pass, secs: secs / N };
}
const ftRows = [];
for (let s = 0; s < 4; s++) for (const assist of [true, false]) ftRows.push({ stage: CHAPTER.stages[s].name, idea: CHAPTER.stages[s].idea, assist, ...firstTry(s, assist) });
console.log('chapter 3 first-timer model (100 runs each, lags 12/20/28, half holding K on the glow and half on the throw):');
for (const x of ftRows) console.log(`  ${x.stage} (${x.idea}), help ${x.assist ? 'on ' : 'off'}: first try ${x.pass}/100, ${x.secs.toFixed(1)} s`);
console.log('chapter 3 bots:');
for (const x of botRows) console.log(`  ${x.mind} help ${x.assist ? 'on ' : 'off'} seed ${x.seed}: ${x.won ? 'won' : 'LOST'} in ${x.secs.toFixed(0)} s (${x.stages.map((v) => v.toFixed(0)).join(' / ')}), retries ${x.fails}, Maxwell meter peak ${x.fill}%`);
if (!print) {
  for (const x of ftRows) ok(x.pass >= (x.assist ? 90 : 70), `${x.stage}, help ${x.assist ? 'on' : 'off'}: a first-timer clears "${x.idea}" first try ${x.pass}/100 (needs ${x.assist ? 90 : 70})`);
  console.log(`skyline chapter 3 (chinatown): ${n} checks passed`);
}
