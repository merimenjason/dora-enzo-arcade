// Skyline Guardians, chapter 9: Wheels up. Packet C-changi's engine tests (docs/skyline-chapters.md, 'Chapter 9'):
//  - the layout: beacons, starts and Continue points in open air, the lagoon's delivery lanes clear of the city, the
//    bottler's stand-off ring clear inside Jewel, the copied engine numbers equal to the originals;
//  - each stage's one new idea, checked by hand: a real delivery drone hit says "Sorry ah, wrong order!" and is not
//    downed (5 s off the clock with help off), help on the aim never locks onto one; landing on Marine Parade station
//    raises the ride events, taking off cancels, staying rides to Changi Airport and steps out on its pad; inside Jewel
//    the goal turns to Canopy Park and landing there clears; the funnel pulls the hero (rounded to the millimetre), only
//    the glowing valve takes hits, its mouth gulps and spits, and a retry resets the stage;
//  - the human-delay bots (casual and steady, help on and off, five seeds) clear the whole chapter;
//  - the boss rule: a player who never dodges still beats the bottler with help on, and is knocked out with help off;
//  - the first-timer model (as tests/skyline-ch-river.mjs): each stage played from what is on screen only, 12, 20 and 28
//    ticks late, keys through the page's turn easing, 100 seeds; help on must clear first try in at least 90, help off
//    in at least 70;
//  - the wording: nothing in the chapter calls it the end.
//   node tests/skyline-ch-changi.mjs           check (npm test)
//   node tests/skyline-ch-changi.mjs --print   print the tables only
//   node tests/skyline-ch-changi.mjs --stage n [--seeds k]   only the first-timer model on stage n (for tuning)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NONE, BODY_Y, TURN, TPS, TurnEase, rng, wrap, fwdOf, insideSolid } from '../.checks/skyline-game.js';
import { MINDS, RECKLESS } from '../.checks/skyline-ai.js';
import { ChapterGame, playChapter } from '../.checks/skyline-story.js';
import { CHAPTERS } from '../.checks/skyline-chapters.js';
import { stationById, arrival, RIDE_T as MRT_RIDE_T } from '../.checks/skyline-mrt.js';
import { JEWEL as JEWEL_D } from '../.checks/skyline-district-changi.js';
import {
  CHAPTER, changiOf, LAGOON, LANES, MARINE, CHANGI, JEWEL, CANOPY, MOUTH, VALVE_AT, CAB_AT, BOTTLER, DELIVERY, RIDE_T, BOARD_T, FRIEND_HP,
  inJewel, slotAt, rideTo, rides, pullOf, bottler, delivery, nextValve,
} from '../.checks/skyline-chapter-changi.js';
const print = process.argv.includes('--print'), arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? Number(process.argv[i + 1]) : null; };
const ONLY = arg('--stage'), SEEDS = arg('--seeds') ?? 100;
let n = 0; const ok = (v, m) => { if (!print) assert.ok(v, m); n++; };
const I = (o = {}) => ({ ...NONE, ...o });
const run = (g, o, ticks) => { const ev = []; for (let k = 0; k < ticks; k++) ev.push(...g.step(I(typeof o === 'function' ? o(k) : o))); return ev; };
const stage = (s, assist = true, seed = 1) => { const g = new ChapterGame({ chapter: CHAPTER, seed, assist, stage: s }); g.begin(s, true); return g; };
const fly = (g, x, y, z, yaw = 0) => Object.assign(g.hero, { x, y, z, yaw, vx: 0, vy: 0, vz: 0, state: 'fly', t: 0, pad: null, left: null });
const stand = (g, p) => Object.assign(g.hero, { x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, state: 'stand', t: 0, pad: p.id, padFrom: null, left: null });

if (ONLY === null) {
// ---- the chapter's shape ----
ok(CHAPTER.n === 9 && CHAPTER.id === 'changi' && CHAPTER.district === 'eastcoast' && CHAPTER.also?.includes('changi') && CHAPTER.station === 'marine-parade-mrt' && CHAPTER.stages.length === 4 && !CHAPTER.ready, 'chapter 9: four stages, on Marine Parade station, not live yet');
ok(CHAPTERS.find((c) => c.id === 'changi').stages.length === 4, 'the registry lists it');
ok(CHAPTER.kaki.open === 'Order placed! 1 × Rain Vortex, bottled. Then: wheels up.' && CHAPTER.kaki.next === 'Order rescheduled. New ETA: soon lah!', "Kaki's lines are the design's");
ok(CHAPTER.stages.every((s, i) => s.id === `changi-${i + 1}` && s.name && s.idea && s.news && s.keys && !s.lends), 'each stage has its card and its one new idea, and lends no power');
ok(CHAPTER.stages[0].timer?.assist === 180 && CHAPTER.stages[0].timer?.strict === 120 && CHAPTER.stages.slice(1).every((s) => !s.timer), 'only 9.1 is timed: 180 s with help on, the design\'s 120 s off');
// the wording: the chapter is not a finale (the page shows "Chapter 10: coming soon")
for (const f of ['lib/skyline-chapter-changi.ts', 'lib/skyline-chapter-changi-scene.ts']) ok(!/the end\b|finale/i.test(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/not a finale|never a finale|no finale/gi, '')), `${f} never calls the chapter the end`);
// the numbers copied from the engine
ok(RIDE_T === MRT_RIDE_T && BODY_Y === 1.0 && TPS === 60, 'the copied engine numbers match lib/skyline-mrt.ts and lib/skyline-game.ts');
ok(JEWEL.x === JEWEL_D.x && JEWEL.z === JEWEL_D.z, "Jewel's middle matches lib/skyline-district-changi.ts");
{ const m = stationById(MARINE.id), c = stationById(CHANGI.id), a = arrival(CHANGI.id);
  ok(m && m.x === MARINE.x && m.z === MARINE.z && c && c.x === CHANGI.x && c.z === CHANGI.z, 'the hop\'s two stations are the real ones');
  ok(a && a.x === CHANGI.x && a.y === CHANGI.y && a.z === CHANGI.z && Math.abs(wrap(a.yaw - CHANGI.yaw)) < 1e-9, 'the chapter sets the hero down where Free Flight\'s ride does, facing the same way'); }

// ---- the layout ----
{ const g = new ChapterGame({ chapter: CHAPTER, seed: 1 }), S = g.solids;
  for (const s of CHAPTER.stages) {
    const [x, y, z, yaw] = s.start, cx = x - 18 * Math.sin(yaw + Math.PI), cz = z - 18 * Math.cos(yaw + Math.PI);
    ok(!insideSolid(s.beacon[0], s.beacon[1], s.beacon[2], 1.5, S) && !insideSolid(x, y + BODY_Y, z, 1.5, S), `${s.id}: its beacon and start are in open air`);
    ok(!insideSolid(cx, y + BODY_Y, cz, 1.5, S), `${s.id}: its Continue point (18 m behind the start) is in open air`);
  }
  const sp = stationById(MARINE.id), b = CHAPTER.stages.map((s) => s.beacon);
  ok(Math.hypot(b[0][0] - sp.x, b[0][2] - sp.z) > 8, 'the first beacon is not on the station (the chapter starts standing there)');
  ok(Math.hypot(b[2][0] - CHANGI.x, b[2][1] - CHANGI.y, b[2][2] - CHANGI.z) > 8 && Math.hypot(b[3][0] - CANOPY.x, b[3][1] - CANOPY.y, b[3][2] - CANOPY.z) > 8, 'each next beacon is more than 8 m from where the last stage ends');
  ok(inJewel(b[3][0], b[3][1] + BODY_Y, b[3][2]) && !inJewel(b[2][0], b[2][1], b[2][2]), '9.4 starts inside Jewel; 9.3 outside it');
  const st4 = CHAPTER.stages[3].start, c4 = [st4[0] - 18 * Math.sin(st4[3] + Math.PI), st4[2] - 18 * Math.cos(st4[3] + Math.PI)];
  ok(inJewel(c4[0], st4[1] + BODY_Y, c4[1]), "9.4's Continue point is inside the glass too");
  let lanes = true;
  for (const L of LANES) for (let a = 0; a < 2 * Math.PI; a += 0.1) if (insideSolid(LAGOON.x + Math.cos(a) * L.r, L.y, LAGOON.z + Math.sin(a) * L.r, 1.5, S)) lanes = false;
  ok(lanes, 'the delivery lanes round East Coast Lagoon are clear of the city');
  ok(g.pads.some((p) => p.id === MARINE.id) && g.pads.some((p) => p.id === CHANGI.id) && g.pads.some((p) => p.id === CANOPY.id && p.y === CANOPY.y), 'Marine Parade, Changi Airport and Canopy Park are pads in play');
  // the bottler's parts: valves round the rim, the cab facing Canopy Park, the stand-off ring clear inside the glass
  ok(VALVE_AT.every(([x, y, z]) => Math.abs(Math.hypot(x - JEWEL.x, z - JEWEL.z) - 6.6) < 0.05 && y === 14.3) && CAB_AT[0] > JEWEL.x + 7 && Math.abs(CAB_AT[2] - JEWEL.z) < 0.01, 'the valves sit round the rim (6.6 m out), the cab faces east');
  const g4 = stage(3); let ring = true;
  for (let a = 0; a < 2 * Math.PI; a += 0.1) for (const r of [16, 22, 30]) for (const y of [20, 23]) { const x = JEWEL.x + Math.cos(a) * r, z = JEWEL.z + Math.sin(a) * r; if (insideSolid(x, y, z, 1.2, g4.solids) || !inJewel(x, y, z)) ring = false; }
  ok(ring, 'a ring 16 to 30 m round the funnel, 20 to 23 m up (over Canopy Park), is open air inside the glass');
  ok(MOUTH[1] === 16 && g4.solids.some((s) => s.k === 'cyl' && s.x === JEWEL.x && s.r === 4), 'the bottle stands in the pool; the funnel\'s mouth is 16 m up'); }

// ---- 9.1: tell friend from foe ----
{ const g = stage(0), S = changiOf(g), k = delivery(g);
  ok(k.riders === 6 && delivery(stage(0, false)).riders === 8 && k.cost === 0 && delivery(stage(0, false)).cost === 5, '6 riders and a wrong hit costs nothing with help on; 8 and 5 s off');
  const riders = g.drones.filter((d) => d.tag === 'rider'), friends = g.drones.filter((d) => d.tag === 'friend');
  ok(riders.length === k.atOnce && friends.length === k.friends, 'riders (red tags) and real deliveries (green bags) fly together');
  let gap = Infinity; for (let t = 0; t < 600; t += 5) { g.step(I()); for (const a of g.drones) for (const b of g.drones) if (a.tag === 'rider' && b.tag === 'friend') gap = Math.min(gap, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)); }
  ok(gap > 6, `a rider never flies within 6 m of a real delivery (closest ${gap.toFixed(1)} m)`);
  ok(g.goal().kind === 'drone' && g.goal().label.startsWith('Only the red-tagged ones'), 'the line says "Only the red-tagged ones"');
  // a real delivery hit: not downed, "Sorry ah, wrong order!"
  const f = g.drones.find((d) => d.tag === 'friend'); f.hp -= 5; const ev = run(g, {}, 2);
  ok(f.hp === FRIEND_HP && f.state !== 'defeat' && S.wrong === 1 && ev.some((e) => e.k === 'toast' && e.text.startsWith('Sorry ah, wrong order!')), 'a hit real delivery flies on, and says "Sorry ah, wrong order!"');
  ok(g.timer > 170 * TPS, 'with help on it costs nothing');
  const off = stage(0, false), t0 = off.timer, f2 = off.drones.find((d) => d.tag === 'friend'); f2.hp -= 1; run(off, {}, 1);
  ok(t0 - off.timer === 5 * TPS + 1, 'with help off it takes 5 s off the clock');
  // help on, the aim locks onto a rider and never a real delivery, even one dead ahead
  { const h = stage(0); const fr = h.drones.find((d) => d.tag === 'friend'), rd = h.drones.find((d) => d.tag === 'rider');
    fly(h, fr.x, fr.y - BODY_Y, fr.z + 12, 0); ok(h.target() === null || h.target() === rd.id, 'help on: the aim skips a real delivery in the middle of the view');
    const o = stage(0, false), fo = o.drones.find((d) => d.tag === 'friend'); fly(o, fo.x, fo.y - BODY_Y, fo.z + 12, 0); ok(o.target() === fo.id, 'help off: the aim takes it (you have to look)');
    const nx = stage(1); fly(nx, 0, 30, 0); ok(typeof Object.getOwnPropertyDescriptor(nx, 'target') === 'undefined', 'other stages keep the plain aim'); }
  // downing every rider clears it; another flies in after each
  const c = stage(0); let cleared = false;
  for (let t = 0; t < 120 * TPS && !cleared; t++) { for (const d of c.drones) if (d.tag === 'rider' && d.state !== 'defeat' && d.state !== 'hurt') d.hp = 0, d.state = 'defeat', d.t = 0; cleared = c.step(I()).some((e) => e.k === 'clear'); }
  ok(cleared && changiOf(c).downed === 6 && changiOf(c).sent === 6, 'six riders down clears 9.1'); }

// ---- 9.2: the MRT hop ----
{ const g = stage(1), sp = g.padOf(MARINE.id);
  ok(g.goal().kind === 'pad' && g.goal().label.startsWith('Land on the MRT pad') && g.goal().x === MARINE.x, 'the line says "Land on the MRT pad", at Marine Parade station');
  stand(g, sp); let ev = run(g, {}, 1);
  ok(ev.some((e) => e.k === 'ride' && e.phase === 'open' && e.at === MARINE.id) && rides(g).length === 1 && rides(g)[0] === CHANGI.id, 'standing on the station opens the ride: it offers only Changi Airport');
  ev = run(g, { up: true }, 2);
  ok(ev.some((e) => e.k === 'ride' && e.phase === 'cancel') && changiOf(g).hop === null, 'taking off from the platform cancels it');
  stand(g, sp); run(g, {}, 1); ev = run(g, {}, BOARD_T + 2);
  ok(ev.some((e) => e.k === 'ride' && e.phase === 'go' && e.to === CHANGI.id) && changiOf(g).hop.phase === 'ride', 'staying put, the doors close and the train leaves for Changi Airport');
  ev = run(g, (k) => ({ up: k % 2 === 0, mx: 1 }), 30);
  ok(!ev.some((e) => e.k === 'takeoff') && g.hero.pad === MARINE.id && g.hero.state === 'stand', 'aboard, the keys take nothing off');
  ev = run(g, {}, RIDE_T);
  ok(ev.some((e) => e.k === 'ride' && e.phase === 'arrive' && e.to === CHANGI.id) && ev.some((e) => e.k === 'clear'), 'after the ride it arrives, and the stage clears');
  ok(g.hero.x === CHANGI.x && g.hero.z === CHANGI.z && g.hero.state === 'stand' && g.hero.pad === CHANGI.id && changiOf(g).rode, 'the hero steps out on Changi Airport station');
  const p = stage(1); stand(p, p.padOf(MARINE.id)); run(p, {}, 1); ok(rideTo(p, CHANGI.id) && changiOf(p).hop.phase === 'ride' && !rideTo(p, 'bugis-mrt'), 'rideTo boards at once (for a page that draws the card)'); }

// ---- 9.3: fly inside a building ----
{ const g = stage(2);
  ok(g.goal().label.startsWith('Fly up over Jewel and down through the hole') && g.goal().y > JEWEL.ry, 'outside, the line points over the glass to the oculus');
  ok(insideSolid(JEWEL.x + JEWEL.rx * Math.sqrt(1 - (20 / JEWEL.ry) ** 2), 20, JEWEL.z, 0.5, g.solids), 'Jewel\'s glass is solid');
  fly(g, JEWEL.x, JEWEL.ry + 3, JEWEL.z); ok(g.goal().label.startsWith('Fly down through the hole'), 'over the oculus, the line says "Fly down through the hole"');
  run(g, { down: true }, 90); ok(changiOf(g).inside && changiOf(g).way === 'oculus' && g.goal().kind === 'pad' && g.goal().label.includes('Canopy Park'), 'down through the oculus: inside, the goal is Canopy Park');
  fly(g, CANOPY.x, CANOPY.y + 4, CANOPY.z); const ev = run(g, { down: true }, 120);
  ok(ev.some((e) => e.k === 'clear'), 'landing on Canopy Park clears it');
  const d = stage(2); fly(d, JEWEL.x - JEWEL.rx - 6, 5, JEWEL.z, -Math.PI / 2); run(d, { mx: 1 }, 90);
  ok(changiOf(d).inside && changiOf(d).way === 'door', 'or in at the west door'); }

// ---- 9.4: a pull towards the boss ----
{ const g = stage(3), S = changiOf(g), b = S.boss;
  ok(b.valves.length === 4 && bottler(stage(3, false)).valves === 6 && b.max === 8 && bottler(stage(3, false)).cab === 14 && bottler(g).pull === 2 && bottler(stage(3, false)).pull === 3, '4 valves, cab 8 hits, pull 2 m/s with help on; 6, 14, 3 m/s off');
  run(g, {}, BOTTLER.rise + 1); ok(b.state === 'valves' && b.lit === 0 && nextValve(g) === b.valves[0], 'after Kaki docks, one valve glows');
  ok(g.goal().label.startsWith('Fly against the pull and blast the valves') && g.goal().kind === 'boss', 'the line says "Fly against the pull and blast the valves"');
  // the pull: a push on position towards the mouth, at 2 m/s, rounded to the millimetre
  fly(g, JEWEL.x + 20, 20, JEWEL.z); const x0 = g.hero.x; run(g, {}, 60);
  ok(Math.abs(x0 - g.hero.x - 2 * (20 / Math.hypot(20, 5))) < 0.15 && [g.hero.x, g.hero.y, g.hero.z].every((v) => Math.round(v * 1e3) === v * 1e3), `the funnel pulls the hero 2 m/s towards its mouth (${(x0 - g.hero.x).toFixed(2)} m in 1 s), rounded to the millimetre`);
  fly(g, JEWEL.x + 20, 20, JEWEL.z, -Math.PI / 2); const x1 = g.hero.x; run(g, { mx: 1 }, 60); ok(g.hero.x > x1 + 8, 'flying against it gets away');
  // only the glowing valve takes hits
  const dv = (i) => g.drones.find((d) => d.id === b.valves[i].id);
  dv(1).hp -= 1; run(g, {}, 1); ok(dv(1).hp === 99 && b.valves[1].hp === 3, 'a valve that is not glowing clangs');
  dv(0).hp -= 3; dv(0).state = 'defeat'; dv(0).t = 0; run(g, {}, 1); ok(b.valves[0].shut && b.lit === 1, 'the glowing valve, blasted shut: the next one glows');
  run(g, {}, bottler(g).hop); ok(b.lit === 2, 'left alone, the glow moves round the rim');
  // the gulp: a warning, then a strong pull; at the mouth the hero is hurt and spat out
  const w = stage(3); let ev = run(w, {}, BOTTLER.rise + BOTTLER.first + 2);
  ok(ev.some((e) => e.k === 'windup' && e.a === 'sweep') && changiOf(w).boss.gulp === 'windup' && w.goal().label.startsWith('Red funnel'), 'the funnel winds up: a red warning, and the line says to fly away');
  ev = run(w, {}, bottler(w).wind); ok(ev.some((e) => e.k === 'strike' && e.a === 'sweep') && pullOf(w) === 6, 'then it gulps: the pull triples');
  fly(w, MOUTH[0] + 4, MOUTH[1] + 2, MOUTH[2]); const hp = w.hp; ev = run(w, {}, 1);
  ok(w.hp === hp - 1 && Math.hypot(w.hero.x - MOUTH[0], w.hero.z - MOUTH[2]) > 15 && !w.failed, 'at the mouth: a hit, and spat out across the pool');
  ok(!ev.some((e) => e.k === 'splash'), 'no "splash" event (the page reads that as a missed catch)');
  // the cab: shut while the funnel gulps, open between; down, the stage clears after the ending plays
  const c = stage(3); for (const v of changiOf(c).boss.valves) { v.shut = true; const d = c.drones.find((q) => q.id === v.id); d.state = 'defeat'; }
  run(c, {}, BOTTLER.rise + BOTTLER.pause + 4); const cb = changiOf(c).boss, cd = c.drones.find((d) => d.tag === 'cab');
  ok(cb.state === 'cab' && cd && c.goal().label.startsWith("Blast Kaki's cab"), 'every valve shut: Kaki\'s cab is the target');
  cb.gulp = 'gulp'; run(c, {}, 1); ok(cd.armour, 'while the funnel gulps, the cab is shut (a blast clangs)');
  cb.gulp = 'calm'; cb.cd = 9999; run(c, {}, 1); ok(!cd.armour, 'between gulps it is open');
  cd.hp = 3; run(c, {}, 1); ok(cb.half && cb.state === 'pause', 'at half its hits, a safe pause');
  run(c, {}, BOTTLER.pause + 2); cd.hp = 0; cd.state = 'defeat'; ev = run(c, {}, 2); ok(cb.state === 'down' && c.goal().label.includes('Rain Vortex pours'), 'down: the Rain Vortex pours again');
  ev = run(c, {}, BOTTLER.down); ok(ev.some((e) => e.k === 'clear') && c.won, 'and the chapter is won');
  ok(c.goal().label === 'Jewel Changi is safe!', `after the win the line reads "${c.goal().label}"`);
  // a retry resets the stage
  const r = stage(3); run(r, {}, BOTTLER.rise + 30); changiOf(r).boss.valves[0].shut = true; r.fail('test', []); r.retry(); run(r, {}, 1);
  ok(changiOf(r).boss.valves.every((v) => !v.shut) && changiOf(r).boss.state === 'rise' && r.hp === r.maxHp, 'a retry: a fresh bottler and full energy'); }

// ---- the bots: casual and steady, help on and off, five seeds, clear the whole chapter ----
const per = [];
for (const assist of [true, false]) for (const k of ['casual', 'steady']) {
  const rs = [1, 2, 3, 4, 5].map((s) => playChapter(CHAPTER, MINDS[k], s, { assist }, 900));
  const st = [0, 1, 2, 3].map((i) => Math.round(rs.reduce((a, r) => a + (r.stageTicks[i] ?? 0), 0) / rs.length / 60));
  per.push(`help ${assist ? 'on ' : 'off'} ${k.padEnd(7)} wins ${rs.filter((r) => r.won).length}/5, retries ${rs.reduce((a, r) => a + r.fails, 0)}, avg ${Math.round(rs.reduce((a, r) => a + r.ticks, 0) / rs.length / 60)} s, per stage ${st.join('/')} s`);
  ok(rs.every((r) => r.won && r.stageTicks.length === 4), `${k} (help ${assist ? 'on' : 'off'}) clears all four stages, every seed`);
  ok(rs.every((r) => r.ticks < 8 * 60 * 60), `${k}: a chapter takes under eight minutes`);
  ok(st.every((s) => s >= 5), 'every stage takes some doing');
  ok(rs.every((r) => r.events.some((e) => e.k === 'ride' && e.phase === 'arrive')), `${k}: every run rides the MRT`);
}
console.log('chapter 9 bots (5 seeds):'); for (const l of per) console.log(`  ${l}`);
{ const on = [1, 2, 3, 4, 5].map((s) => playChapter(CHAPTER, RECKLESS, s, { assist: true, stage: 3 }, 300)), off = [1, 2, 3, 4, 5].map((s) => playChapter(CHAPTER, RECKLESS, s, { assist: false, stage: 3 }, 300));
  console.log(`  never dodging the gulp: help on won ${on.filter((r) => r.won).length}/5, help off knocked out on ${off.filter((r) => r.fails > 0).length}/5 seeds (${off.reduce((a, r) => a + r.fails, 0)} knock-outs)`);
  ok(on.every((r) => r.won && r.fails === 0), 'with help on, a player who never dodges still beats the bottler');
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
 *  up to DEPTH metres a try, and uses keys only. At the lagoon it fires at the marked rider when it is on screen, holding
 *  fire (help off, where the aim takes either) while a green bag is nearer the middle of the view; on the MRT platform it
 *  waits as the line says; at Jewel it climbs over the glass to the gold ring and holds C down the hole; at the bottler it
 *  keeps a stand-off, slides round the way it picked first towards the glowing valve, and backs off with S at the red
 *  warning */
const DEPTH = 10;
export function firstTimer(lag, seed) {
  const r = rng(seed * 977 + lag), past = [], ease = new TurnEase(); let err = 0, wob = 0, look = 0, down = false, tap = 0, lastLabel = '', turnT = 0, turnDir = 0, settle = 0;
  return (g) => {
    const h = g.hero, q = g.goal(), S = changiOf(g), below = q.kind === 'pad' && q.y < h.y - 2 && Math.hypot(q.x - h.x, q.z - h.z) < 30;
    look += (((down && h.state !== 'stand') || below ? 1 : 0) - look) * K;
    const sc = onScreen(h, look, q.x, q.y, q.z);
    const bagNear = g.stage === 0 && g.drones.some((d) => d.tag === 'friend' && ((o) => o.on && Math.abs(o.sx) < Math.abs(sc.sx) + 0.08)(onScreen(h, look, d.x, d.y, d.z)));
    past.push({ q, sc, bagNear, x: h.x, y: h.y, z: h.z, yaw: h.yaw, under: g.padUnder()?.id ?? null });
    if (past.length > 120) past.shift();
    const s = past[Math.max(0, past.length - 1 - lag)], inp = { ...NONE }; down = false;
    // standing: on the Marine Parade platform it waits for the train (the line says to); anywhere else it takes off
    if (h.state === 'stand') { if (!(g.active && g.stage === 1 && h.pad === MARINE.id)) inp.up = true; return inp; }
    if (h.state !== 'fly' && h.state !== 'switch') return inp;
    if (s.q.label !== lastLabel) { lastLabel = s.q.label; err = (r() * 2 - 1) * DEPTH; }
    if (g.t % 40 === 0) wob = (r() * 2 - 1) * 0.12;
    const dx = s.q.x - s.x, dz = s.q.z - s.z, flat = Math.hypot(dx, dz);
    let face = Math.atan2(-dx, -dz), wantY = s.q.y + BODY_Y;
    const L = s.q.label;
    if (g.active && g.stage === 3) {
      // the bottler: face the glowing valve (or the cab); keep 16 to 30 m from the funnel's middle; slide round towards
      // the marker when it is off to the side; back off at the red warning
      const d = Math.hypot(JEWEL.x - s.x, JEWEL.z - s.z), ta = Math.atan2(s.q.z - JEWEL.z, s.q.x - JEWEL.x), ha = Math.atan2(s.z - JEWEL.z, s.x - JEWEL.x), off = wrap(ta - ha);
      wantY = 21; inp.mx = d + err * 0.4 > 28 ? 1 : d + err * 0.4 < 17 ? -1 : 0;
      if (Math.abs(off) > 0.5) { const rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw), tx = -Math.sin(ha) * Math.sign(off), tz = Math.cos(ha) * Math.sign(off); inp.sx = tx * rx + tz * rz > 0 ? 1 : -1; }
      if (L.startsWith('Red funnel') || L.startsWith('Gulp')) { inp.mx = -1; inp.sx = 0; }
      if (L.startsWith('Kaki is rerouting') || L.startsWith('Every valve')) inp.mx = d < 24 ? -1 : 0;
    }
    const turn = wrap(face + wob - s.yaw);
    // turning as people do: one turn of about the size the (late) view asks for, then a wait for the view to catch up
    let t = 0;
    if (turnT > 0) { turnT--; t = turnDir; if (!turnT) settle = lag; }
    else if (settle > 0) settle--;
    else if (Math.abs(turn) > 0.12) { turnDir = turn > 0 ? -1 : 1; turnT = Math.max(2, Math.round((Math.abs(turn) / TURN) * 60 * 0.85)); t = turnDir; }
    if (!g.active) { inp.mx = Math.abs(turn) < 0.6 ? 1 : 0; }
    else if (g.stage === 0) {
      // close in on the marked rider to a comfortable range, a little above its lane, and blast it when it is in view
      wantY = s.q.y + 2; inp.mx = Math.abs(turn) < 0.6 && flat + err > 22 ? 1 : 0;
      if (s.sc.on && Math.abs(turn) < 0.35 && !(s.bagNear && !g.assist) && ++tap >= 20) { tap = 0; inp.fire = true; }
    } else if (g.stage === 1 || (g.stage === 2 && s.q.kind === 'pad')) {
      if (s.q.kind === 'pad') { wantY = flat > 12 ? Math.max(s.q.y + 8, Math.min(s.y, s.q.y + 25)) : s.q.y + 3; inp.mx = Math.abs(turn) < 0.6 && flat > 2 ? 1 : 0; if (s.under === (g.stage === 1 ? MARINE.id : CANOPY.id) && flat < 3 + Math.abs(err) * 0.2) { inp.down = true; inp.mx = 0; } }
    } else if (g.stage === 2) {
      // to the gold ring over the oculus: up over the glass first, then (the line says so) hold C down the hole
      if (L.startsWith('Fly down')) { inp.down = true; inp.mx = flat > 3 ? 1 : 0; }
      else { wantY = s.q.y + 2; inp.mx = Math.abs(turn) < 0.6 && (s.y > JEWEL.ry + 1 || flat > 75) ? 1 : 0; }
    } else if (g.stage === 3) {
      if (s.q.kind === 'boss' && s.sc.on && Math.abs(turn) < 0.35 && !L.startsWith('Red funnel') && !L.startsWith('Gulp') && ++tap >= 20) { tap = 0; inp.fire = true; }
    }
    inp.turn = ease.step(t);
    const dy = wantY - (h.y + BODY_Y); if (!inp.down) { if (dy > 1.5) inp.up = true; else if (dy < -1.5) inp.down = true; }
    down = inp.down; return inp;
  };
}
const CAPS = [200, 150, 150, 240];
export function firstTry(s, lag, assist, N = 100) {
  let first = 0, cleared = 0, secs = 0;
  for (let seed = 1; seed <= N; seed++) {
    const g = stage(s, assist, seed), bot = firstTimer(lag, seed); let bad = false, done = false;
    while (g.stageT < CAPS[s] * 60) {
      const ev = g.step(bot(g));
      if (ev.some((e) => e.k === 'clear')) { done = true; break; }
      if (g.failed) { bad = true; break; }
    }
    if (done) cleared++; if (done && !bad) first++; secs += g.stageT / 60;
  }
  return { first, cleared, secs: secs / N };
}
const rows = [];
console.log('chapter 9 first-timer model (first try):');
for (let s = 0; s < 4; s++) for (const assist of [true, false]) for (const lag of [12, 20, 28]) { if (ONLY !== null && s !== ONLY - 1) continue; const x = { s, assist, lag, ...firstTry(s, lag, assist, SEEDS) }; rows.push(x); console.log(`  ${CHAPTER.stages[x.s].id} ${CHAPTER.stages[x.s].name.padEnd(25)} help ${x.assist ? 'on ' : 'off'} ${x.lag}-tick: ${x.first}/${SEEDS} first try, ${x.cleared}/${SEEDS} cleared, ${x.secs.toFixed(1)} s`); }
if (ONLY === null) for (const x of rows) ok(x.first >= (x.assist ? 90 : 70), `${CHAPTER.stages[x.s].id} help ${x.assist ? 'on' : 'off'}, ${x.lag}-tick: a first-timer clears it first try ${x.assist ? 90 : 70}+ times in 100 (${x.first})`);
if (!print && ONLY === null) console.log(`skyline chapter 9 (changi): ${n} checks passed`);
