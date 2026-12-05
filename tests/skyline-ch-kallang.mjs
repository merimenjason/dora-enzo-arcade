// Skyline Guardians, chapter 5: Match day. Packet C-kallang's engine tests: the human-delay bots (casual and steady, help on
// and off, five seeds) clear every stage, and the first-timer model clears each new idea (docs/skyline-chapters.md).
//  - The places: the hoops, the haulers' loop, the capsule's track and every start are clear of the city's solids.
//  - Each stage's one idea works as the design says: the rider wins a race you dawdle in ("So close", not a knock-out);
//    blasts clang off a hauler's shell and a rocket cracks it; the capsule rises about 1.4 m/s and carries a hero on it;
//    the stadium's roof holds a hero out while shut and lets them in while open, and only then can the crawler be hurt.
//  - The bots: casual and steady, help on and off, seeds 1 to 5, clear the chapter; a seed replays it exactly; a player who
//    never dodges beats the roof-crawler with help on and is knocked out with help off (the crane-mech's rule).
//  - The first-timer model (as tests/skyline-catch.mjs does for the crane catch): it sees only what the screen shows (the
//    marker and the goal line), 12, 20 or 28 ticks late, with no boost, through the page's turn easing, misjudging how far
//    a pad is by up to 2 m. On each new idea, from the stage's start, it must clear first try in 90 of 100 runs with help
//    on and 70 with help off.
//   node tests/skyline-ch-kallang.mjs           check
//   node tests/skyline-ch-kallang.mjs --print   print the first-timer table only
// Runs against .checks/.
import assert from 'node:assert/strict';
import { NONE, BODY_Y, BODY_R, TurnEase, rng, wrap, insideSolid } from '../.checks/skyline-game.js';
import { MINDS, RECKLESS } from '../.checks/skyline-ai.js';
import { ChapterGame, playChapter } from '../.checks/skyline-story.js';
import { CHAPTER, HOOPS, HAUL, WHEEL, CAPSULE, STADIUM, ROOF, GAP, CRAWLER, capsuleAt, roofOf, inBowl, view } from '../.checks/skyline-chapter-kallang.js';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; };
const I = (o = {}) => ({ ...NONE, ...o });
const run = (g, o, ticks) => { const ev = []; for (let k = 0; k < ticks; k++) ev.push(...g.step(I(typeof o === 'function' ? o(g) : o))); return ev; };
const fresh = (s, assist = true) => { const g = new ChapterGame({ seed: 1, chapter: CHAPTER, assist, stage: s }); g.begin(s, true); return g; };
const PRINT = process.argv.includes('--print');

if (!PRINT) {
  // ---- the chapter's shape ----
  ok(CHAPTER.n === 5 && CHAPTER.district === 'kallang' && CHAPTER.station === 'stadium-mrt' && !CHAPTER.ready, 'chapter 5, Kallang, from Stadium station, not live yet');
  ok(CHAPTER.stages.length === 4 && CHAPTER.stages.every((s, i) => s.id === `kallang-${i + 1}` && s.idea && s.news && s.keys), 'four stages, each with its one idea, its sentence and its keys');
  ok(CHAPTER.stages.map((s) => s.lends ?? '').join() === ',pods,,', 'stage 2 lends the rocket pods, and nothing else is lent');
  ok(CHAPTER.stages.every((s) => !s.timer), 'no stage is timed');
  ok(CHAPTER.kaki.next === 'Rerouting to: Sentosa.', 'Kaki reroutes to Sentosa');

  // ---- the places are clear ----
  const g0 = new ChapterGame({ seed: 1, chapter: CHAPTER }), S = g0.solids;
  for (const [i, [x, y, z]] of HOOPS.entries()) ok(!insideSolid(x, y, z, 6, S), `hoop ${i + 1} is 6 m clear of every solid`);
  for (let a = 0; a < 2 * Math.PI; a += 0.2) ok(!insideSolid(HAUL.x + HAUL.r * Math.cos(a), HAUL.y + 1, HAUL.z + HAUL.r * Math.sin(a), 3, S), `the haulers' loop is clear (${a.toFixed(1)})`);
  for (let t = 0; t <= 60 * 60; t += 120) { const [x, y, z] = capsuleAt(t); ok(!insideSolid(x, y + WHEEL.roof + BODY_Y + 0.3, z, BODY_R, S), `a hero standing on the capsule's roof is clear of the wheel (${t / 60} s)`); }
  for (const s of CHAPTER.stages) ok(!insideSolid(s.start[0], s.start[1] + BODY_Y, s.start[2], 2, S) && !insideSolid(...s.beacon, 2, S), `${s.name}: its start and beacon are in open air`);
  ok(insideSolid(STADIUM.x, 10, STADIUM.z, 0.5, S), 'outside the boss stage the stadium is the city\'s solid dome');

  // ---- 5.1 the race ----
  { const g = fresh(0); ok(g.goal().kind === 'ring' && g.goal().label.startsWith('Hoop 1 of 8') && g.goal().label.endsWith('You 1st'), 'the race: the first hoop is marked, and you lead at the start');
    const ev = run(g, {}, 40 * 60); ok(g.failed.startsWith('So close!') && g.hero.state !== 'ko' && ev.filter((e) => e.k === 'fail').length === 1, 'dawdle and the rider wins: "So close! … Again?", not a knock-out');
    ok(view(g).riderM > 200, 'the rider flew its lap');
    g.retry(); ok(!g.failed && view(g).hoop === 0 && view(g).riderM === 0, 'a retry restarts the race'); }
  { const g = fresh(0); run(g, {}, 120); ok(g.goal().label.endsWith('You 2nd'), 'hovering at the start, the place tag says 2nd'); }

  // ---- 5.2 the haulers ----
  { const g = fresh(1); ok(g.has('pods') && g.drones.filter((d) => d.tag === 'hauler').length === HAUL.assist && g.drones.every((d) => d.armour && d.hp === HAUL.hp), 'the haulers: 4 armoured with help on, and the rockets are lent');
    ok(fresh(1, false).drones.filter((d) => d.tag === 'hauler').length === HAUL.strict, '6 with help off');
    ok(g.goal().label.includes('tap U'), 'the line says to tap U');
    const d = g.drones[0]; Object.assign(g.hero, { x: d.x + 20, y: d.y - BODY_Y, z: d.z, yaw: Math.PI / 2 });
    let ev = []; for (let k = 0; k < 60 && !ev.some((e) => e.k === 'armor'); k++) ev.push(...g.step(I({ fire: k % 12 === 0 })));
    ok(ev.some((e) => e.k === 'armor') && g.drones.every((q) => q.armour && q.hp === HAUL.hp), 'a blast clangs off the shell and does nothing');
    ev = []; g.podCd = 0; g.power = g.powerMax; for (let k = 0; k < 120; k++) ev.push(...g.step(I({ pods: k === 0, turn: 0 })));
    const cracked = g.drones.filter((q) => !q.armour); ok(ev.some((e) => e.k === 'rockets' && e.locks >= 1) && ev.some((e) => e.k === 'crack') && cracked.length >= 1, `one tap of U locks and cracks them (${cracked.length} cracked)`);
    ok(cracked.every((q) => q.state === 'defeat' || q.hp < HAUL.hp), 'a cracked hauler is hurt'); }

  // ---- 5.3 the capsule ----
  { const g = fresh(2), p0 = { ...g.padOf('flyer-capsule') }; run(g, {}, 120); const p1 = { ...g.padOf('flyer-capsule') }, v = Math.hypot(p1.x - p0.x, p1.y - p0.y) / 2;
    ok(Math.abs(v - CAPSULE.speed) < 0.05 && p1.y > p0.y, `the capsule's roof rises with the wheel at ${v.toFixed(2)} m/s`);
    ok(p1.r === CAPSULE.assist && fresh(2, false).padOf('flyer-capsule').r === CAPSULE.strict, 'its pad: r 5 with help on, 4 off');
    Object.assign(g.hero, { x: p1.x, y: p1.y + 3, z: p1.z, state: 'fly' }); const ev = run(g, { down: true }, 60);
    ok(g.hero.state === 'stand' && g.hero.pad === 'flyer-capsule' && g.carrying && ev.some((e) => e.k === 'catch'), 'landing on it: the engineer climbs on');
    const dy = g.hero.y - g.padOf('flyer-capsule').y; run(g, {}, 300); ok(Math.abs(g.hero.y - g.padOf('flyer-capsule').y - dy) < 1e-9 && g.padOf('flyer-capsule').y > p1.y + 3, `standing, the hero rides up with it (${g.hero.y - g.padOf('flyer-capsule').y - dy}, ${g.padOf('flyer-capsule').y} vs ${p1.y})`);
    ok(g.goal().label.includes('Flyer terminal'), 'then the line points to the terminal');
    const t = g.padOf('flyer'); Object.assign(g.hero, { x: t.x, y: t.y + 3, z: t.z, state: 'fly', pad: null, left: null }); const ev2 = run(g, { down: true }, 60);
    ok(ev2.some((e) => e.k === 'deliver') && ev2.some((e) => e.k === 'clear') && !g.carrying, 'landing at the terminal drops the engineer off and clears the stage'); }

  // ---- 5.4 the roof-crawler ----
  { const g = fresh(3), c = view(g).crawler;
    ok(!insideSolid(STADIUM.x, 10, STADIUM.z, 0.5, g.solids) && g.solids.some((s) => s.k === 'shell'), 'in the boss stage the stadium is hollow under its roof');
    ok(!roofOf(true, 0).open && roofOf(true, ROOF.first * 60).open && !roofOf(true, (ROOF.first + ROOF.open.assist) * 60).open && roofOf(true, (ROOF.first + ROOF.every) * 60).open, 'the roof opens 6 s in, for 8 s, every 20 s');
    ok(!roofOf(false, (ROOF.first + ROOF.open.strict) * 60).open && roofOf(false, (ROOF.first + ROOF.open.strict) * 60 - 1).open, 'for 5 s with help off');
    ok(g.goal().label.startsWith('The roof opens in') && g.goal().kind === 'ring', 'shut, the line says when it opens, and marks the gap');
    // shut: dropping onto the gap is held out
    Object.assign(g.hero, { x: GAP[0], y: GAP[1] + 6, z: GAP[2], state: 'fly' }); run(g, { down: true }, 100); ok(g.hero.y + BODY_Y > STADIUM.ry - 1 && !inBowl(g.hero.x, g.hero.y + BODY_Y, g.hero.z), 'while shut, the roof holds a hero out');
    // open: the line calls you in, and in you go
    g.hero.y = GAP[1] + 8; run(g, {}, ROOF.first * 60 - g.stageT); ok(view(g).roof.open && g.goal().label.startsWith('The roof is opening: fly in!'), 'open: "The roof is opening: fly in!"');
    run(g, { down: true }, 120); ok(inBowl(g.hero.x, g.hero.y + BODY_Y, g.hero.z) && g.hero.y < 14, 'and down through the gap, into the bowl');
    ok(g.goal().label.startsWith('Blast the crawler') && !c.shell, 'inside with the roof open, the crawler can be hurt');
    const hp = c.hp; c.state = 'idle'; g.cd = 0; g.hero.yaw = Math.atan2(-(c.x - g.hero.x), -(c.z - g.hero.z)); run(g, (gg) => ({ fire: gg.t % 10 === 0, turn: 0 }), 60); ok(c.hp < hp, `blasts hurt it (${hp} → ${c.hp})`);
    // shut again with the hero inside: the spray
    run(g, {}, (ROOF.first + ROOF.open.assist) * 60 - g.stageT + 1); ok(!view(g).roof.open && c.shell, 'the roof shuts: the crawler is out of reach again');
    let ev = run(g, {}, 6 * 60); ok(ev.some((e) => e.k === 'windup') && ev.some((e) => e.k === 'strike') && ev.some((e) => e.k === 'hurt'), 'a hero hovering inside is sprayed: a red column, then the strike');
    ok(inBowl(g.hero.x, g.hero.y + BODY_Y, g.hero.z), 'and stays inside until it opens');
    // dodging: in the red, the line says to move, and sidestepping clears it
    const g2 = fresh(3); g2.stageT = (ROOF.first + ROOF.open.assist) * 60 + 70; Object.assign(g2.hero, { x: STADIUM.x - 10, y: 8, z: STADIUM.z, state: 'fly' }); let said = false, hurt = false;
    for (let k = 0; k < 600; k++) { const lab = g2.goal().label; if (lab.startsWith('Red column! You are in it')) said = true; for (const e of g2.step(I({ sx: lab.startsWith('Red column! You are in it') ? 1 : 0 }))) if (e.k === 'hurt') hurt = true; }
    ok(said && !hurt, 'in the red column the line says "fly sideways", and a sidestep clears it'); }
  { const g = fresh(3); g.stageT = ROOF.first * 60; Object.assign(g.hero, { x: CRAWLER[0] - 8, y: 10, z: CRAWLER[2], state: 'fly' }); const c = view(g).crawler; c.hp = 1;
    run(g, (gg) => ({ fire: gg.t % 10 === 0 }), 120); ok(g.won && g.goal().label === 'Kallang is safe!', 'the last hit wins the chapter: Kallang is safe');
    ok(insideSolid(STADIUM.x, 10, STADIUM.z, 0.5, g.solids), 'and the stadium is solid again'); }

  // ---- the bots: casual and steady, help on and off, five seeds ----
  const times = {};
  for (const mind of ['casual', 'steady']) for (const assist of [true, false]) for (const seed of [1, 2, 3, 4, 5]) {
    const r = playChapter(CHAPTER, MINDS[mind], seed, { assist }, 900), k = `${mind} ${assist ? 'on' : 'off'}`;
    ok(r.won && r.stageTicks.length === 4, `${k} seed ${seed}: clears the chapter (${(r.ticks / 60).toFixed(0)} s, ${r.fails} retries)`);
    ok(r.events.filter((e) => e.k === 'lend').map((e) => e.verb).join() === 'pods', 'the rockets are lent once');
    ok(r.events.filter((e) => e.k === 'toast' && e.from === 'kaki').map((e) => e.text).slice(-2).join('|') === `${CHAPTER.kaki.done}|${CHAPTER.kaki.next}`, 'Kaki: "Order failed", "Rerouting to: Sentosa."');
    (times[k] ??= []).push(r.stageTicks.map((t) => Math.round(t / 60)).join('/'));
  }
  console.log('  stage seconds (race/haulers/capsule/boss):', Object.entries(times).map(([k, v]) => `${k} ${v.join(' ')}`).join('; '));
  { const a = playChapter(CHAPTER, MINDS.casual, 9, {}, 900), b = playChapter(CHAPTER, MINDS.casual, 9, {}, 900);
    ok(a.ticks === b.ticks && JSON.stringify(a.events) === JSON.stringify(b.events), 'a seed replays the chapter tick for tick'); }
  // a player who never dodges: beats it with help on, knocked out with help off
  { const boss = (assist) => { let wins = 0, kos = 0; for (const seed of [1, 2, 3, 4, 5]) { const g = fresh(3, assist); g.seed; const bot = CHAPTER.rules.bot(RECKLESS, seed); let ko = false; while (!g.won && !g.failed && g.t < 240 * 60) g.step(bot(g)); if (g.won) wins++; if (g.failed) { ko = true; kos++; } void ko; } return { wins, kos }; };
    const on = boss(true), off = boss(false);
    ok(on.wins === 5, `a player who never dodges beats the roof-crawler with help on (${on.wins} of 5)`);
    ok(off.kos === 5, `and is knocked out with help off (${off.kos} of 5)`); }
}

// ---- the first-timer model ----
// what the screen shows: the marker (the goal's spot) and the goal line, seen `lag` ticks late; keys only (W A S D, Space,
// C, J, U, Q/E through the page's turn easing), no boost
function firstTimer(lag, seed) {
  const r = rng(seed * 977 + lag), past = [], ease = new TurnEase(); let wob = 0, err = (r() * 2 - 1) * 2, side = 1, sideT = 0, tapT = 0, podT = 0, stuck = 0, lx = 0, lz = 0, climb = 0;
  return (g) => {
    const h = g.hero, q = g.goal();
    past.push({ gx: q.x, gy: q.y, gz: q.z, kind: q.kind, label: q.label, x: h.x, y: h.y, z: h.z, yaw: h.yaw }); if (past.length > 60) past.shift();
    const s = past[Math.max(0, past.length - 1 - lag)], inp = I();
    if (h.state === 'stand') { if (!s.label.includes('climbing')) inp.up = true; return inp; }
    if (h.state !== 'fly' && h.state !== 'switch') return inp;
    if (g.t % 40 === 0) wob = (r() * 2 - 1) * 0.12;
    const dx = s.gx - h.x, dz = s.gz - h.z, flat = Math.hypot(dx, dz); let ty = s.gy, mx = 1, near = 0.5;
    if (s.kind === 'pad') { ty = flat > 12 ? Math.max(s.gy + 6, Math.min(h.y, s.gy + 20)) : s.gy + 4; near = 1.5 + err; }
    if (s.kind === 'drone' || s.label.startsWith('Blast')) { near = 0; mx = flat > 22 ? 1 : flat < 8 ? -1 : 0; ty = s.gy - BODY_Y; }
    if (s.label.startsWith('The roof opens') || s.label.startsWith('The roof is shut') || s.label.startsWith('It\'s rattled') || s.label.startsWith('Red column: you are clear')) { mx = flat > 14 && s.label.startsWith('The roof opens') ? 1 : 0; ty = s.label.startsWith('The roof opens') ? s.gy + 8 : h.y + BODY_Y; }
    if (s.label.startsWith('The roof is opening')) { ty = flat < 5 ? s.gy - 12 : s.gy + 4; if (flat < 4) mx = 0; }
    const turn = wrap(Math.atan2(-dx, -dz) + wob - h.yaw); let t = 0; if (Math.abs(turn) > 0.1) t = turn > 0 ? -1 : 1;
    if (s.label.startsWith('Red column! You are in it')) { if (sideT <= 0) { side = r() < 0.5 ? -1 : 1; sideT = 45; } sideT--; inp.sx = side; mx = 0; t = 0; ty = h.y + BODY_Y; }
    inp.turn = ease.step(t);
    inp.mx = mx === 1 ? (Math.abs(turn) < 0.6 && flat > near ? 1 : 0) : mx;
    const dy = ty - (h.y + (s.kind === 'pad' ? 0 : BODY_Y)); if (dy > 1) inp.up = true; else if (dy < -1) inp.down = true;
    if (s.kind === 'pad' && flat < 3 + err * 0.5 && h.y >= s.gy - 1) { inp.down = true; inp.up = false; inp.mx = 0; }
    if (g.t % 30 === 0) { const mv = Math.hypot(h.x - lx, h.z - lz); stuck = inp.mx && mv < 2 ? stuck + 1 : 0; lx = h.x; lz = h.z; if (stuck >= 2) climb = 45; }
    if (climb > 0) { climb--; inp.up = true; inp.down = false; }
    const ahead = flat < 80 && (dx * -Math.sin(h.yaw) + dz * -Math.cos(h.yaw)) / Math.max(flat, 1e-6) > 0.8;
    if (s.label.includes('tap U') && ahead && ++podT >= 20) { podT = 0; inp.pods = true; }
    else if ((s.kind === 'drone' || s.label.startsWith('Blast')) && !s.label.includes('U') && ahead && ++tapT >= 20) { tapT = 0; inp.fire = true; }
    return inp;
  };
}
const IDEAS = ['A rival in the race', 'Tap U to crack armour', 'Land on a moving pad', 'Get in while the gap is open'];
function firstTry(stage, assist, N = 100) {
  let first = 0, secs = 0;
  for (let seed = 1; seed <= N; seed++) {
    const g = new ChapterGame({ seed, chapter: CHAPTER, assist, stage }); g.begin(stage, true); const bot = firstTimer([12, 20, 28][seed % 3], seed);
    while (g.t < 240 * 60 && !g.failed && g.stage === stage && !g.won) g.step(bot(g));
    if (!g.failed && (g.stage > stage || g.won)) { first++; secs += g.t / 60; }
  }
  return { first, secs: first ? secs / first : 0 };
}
const table = [];
for (const [s, idea] of IDEAS.entries()) {
  const on = firstTry(s, true), off = firstTry(s, false); table.push(`  5.${s + 1} ${idea}: help on ${on.first}/100 (${on.secs.toFixed(0)} s), off ${off.first}/100 (${off.secs.toFixed(0)} s)`);
  if (!PRINT) { ok(on.first >= 90, `first-timer, ${idea}, help on: ${on.first}/100 first try (needs 90)`); ok(off.first >= 70, `first-timer, ${idea}, help off: ${off.first}/100 first try (needs 70)`); }
}
console.log(table.join('\n'));
if (!PRINT) console.log(`skyline chapter 5 (kallang): ${n} checks passed`);
