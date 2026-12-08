// Skyline Guardians engine: direct flying with no drift, every key, buildings that block but never hurt, the rings, the
// landing order, blasts and the charged beam, the satay raid, the crane rescue, the crane-mech's three phases and its
// telegraphed attacks, knock-outs and retries, and the save. Runs against the compiled engine in .checks/.
import assert from 'node:assert/strict';
import {
  SkylineGame, NONE, STAGES, RINGS, PADS, SOLIDS, LAND_ORDER, BOSS, CRANE, GLUTTONS, BOOST, SPEED, CLIMB, BODY_Y, BEAM_T, CHARGE_T, HP, TPS,
  padById, fwdOf, insideSolid, parseSave, freshSave, record, HERO_CLIPS, SAVE_KEY, rng as rngT,
} from '../.checks/skyline-game.js';
import { FreeFlight, FREE_KEY, FREE_KEY_V1, FREE_KEY_V2, FREE_PADS, FREE_SOLIDS, ROOFTOPS, SITES, TOKENS, COURSES, EVENT_KINDS, LOOPS, JETS, STALLS, FLYER, FLYER_SITE, flyerSpin, parseFree, freshFree, freePad, migrateFree, resumePad, resumeWhere } from '../.checks/skyline-free.js';
import { CORE, TOKEN_BASE, NEW_DISTRICTS, liveDistricts, districtAt, districtPads } from '../.checks/skyline-districts.js';
import { EDGE, edgeOf, inRegion } from '../.checks/skyline-world.js';
import { TOKEN_KEYS, TOKEN_KEY_MAX } from '../.checks/skyline-free.js';
import { createHash } from 'node:crypto';
// (numbers rounded to 1e-6, so a trig result's last bit, which differs between macOS and Linux, doesn't move a hash)
const hash = (v) => createHash('sha256').update(JSON.stringify(v, (k, x) => typeof x === 'number' ? Math.round(x * 1e6) / 1e6 : x)).digest('hex').slice(0, 16);
/** the new districts in play (none until packet I): the checks below grow with them */
const NEW_LIVE = liveDistricts().filter((d) => NEW_DISTRICTS.includes(d.id));
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; };
const I = (o = {}) => ({ ...NONE, ...o });
const run = (g, o, ticks) => { const ev = []; for (let k = 0; k < ticks; k++) ev.push(...g.step(I(o))); return ev; };
const fly = (stage, o = {}) => { const g = new SkylineGame({ seed: 3, ...o }); g.begin(stage, true); return g; };
const at = (g, x, y, z, yaw = g.hero.yaw) => Object.assign(g.hero, { x, y, z, yaw, state: 'fly', t: 0, pad: null, left: null });

ok(SAVE_KEY === 'skyline-run-v1', 'the save key');
// ---- the world is laid out so nothing starts inside a building ----
for (const p of PADS) ok(!insideSolid(p.x, p.y + BODY_Y, p.z, 1.0), `${p.name}: the pad is clear to stand on`);
for (const [x, y, z] of RINGS) ok(!insideSolid(x, y, z, 1.2), `ring at ${x},${y},${z} is in open air`);
for (const s of STAGES) { const [x, y, z] = s.start; ok(!insideSolid(x, y + BODY_Y, z, 1.1), `${s.name}: the start is in open air`); const [bx, by, bz] = s.beacon; ok(!insideSolid(bx, by, bz, 1.1), `${s.name}: the beacon is in open air`); }
ok(Object.keys(HERO_CLIPS).length === 25 && new Set(Object.values(HERO_CLIPS)).size === 25, 'every hero state (the four suit powers and the night photo included) has its own clip');

// ---- take-off, the keys, and no drift ----
{
  const g = new SkylineGame({ seed: 1 }); ok(g.hero.state === 'stand' && g.hero.pad === 'merlion', 'the run starts standing on the Merlion Park pad');
  ok(g.goal().label === 'Press Space to take off', 'and says how to take off');
  const y0 = g.hero.y; const ev = run(g, { up: true }, 30); ok(ev.some((e) => e.k === 'takeoff') && g.hero.y > y0 + 2, 'Space takes off and rises');
  run(g, { up: true }, 60); g.hero.state = 'fly';
  const moves = [[{ mx: 1 }, 'forward', 0], [{ mx: -1 }, 'back', 0], [{ sx: -1 }, 'left', 1], [{ sx: 1 }, 'right', 1]];
  for (const [o, name] of moves) {
    const h = g.hero, [fx, fz] = fwdOf(h.yaw), x0 = h.x, z0 = h.z; run(g, o, 30); const dx = h.x - x0, dz = h.z - z0;
    const along = dx * fx + dz * fz, side = dx * fz - dz * fx; // side is positive to the left
    if (name === 'forward') ok(along > 6 && Math.abs(side) < 0.5, 'W flies forward');
    if (name === 'back') ok(along < -6 && Math.abs(side) < 0.5, 'S flies back');
    if (name === 'left') ok(side > 6 && Math.abs(along) < 0.5, 'A strafes left');
    if (name === 'right') ok(side < -6 && Math.abs(along) < 0.5, 'D strafes right');
    const x1 = h.x, y1 = h.y, z1 = h.z; run(g, {}, 1); ok(h.x === x1 && h.y === y1 && h.z === z1, `letting go of ${name} stops dead: no drift`);
  }
  let y = g.hero.y; run(g, { up: true }, 30); ok(Math.abs(g.hero.y - y - CLIMB * 0.5) < 0.01, 'Space climbs at a steady rate');
  y = g.hero.y; run(g, { down: true }, 30); ok(Math.abs(y - g.hero.y - CLIMB * 0.5) < 0.01, 'C sinks at the same rate');
  y = g.hero.y; run(g, {}, 120); ok(g.hero.y === y && g.pose === 'hover', 'hands off: she hovers in place');
  const yaw = g.hero.yaw; run(g, { turn: 1 }, 20); ok(g.hero.yaw < yaw - 0.5, 'E turns right'); const yaw2 = g.hero.yaw; run(g, { turn: -1 }, 20); ok(g.hero.yaw > yaw2 + 0.5, 'Q turns left');
  const yaw3 = g.hero.yaw; g.step(I({ look: 0.3 })); ok(Math.abs(g.hero.yaw - (yaw3 - 0.3)) < 1e-9, 'the mouse turns her by exactly what it moved');
  const yaw4 = g.hero.yaw; run(g, { mx: 1, sx: 1 }, 60); ok(g.hero.yaw === yaw4, 'flying never turns her by itself');
  const sp = (who) => { const q = fly(1, { who }); const x0 = q.hero.x, z0 = q.hero.z; run(q, { mx: 1, boost: true }, 30); return Math.hypot(q.hero.x - x0, q.hero.z - z0) / 0.5; };
  ok(Math.abs(sp('dora') - SPEED * BOOST.dora) < 0.5 && Math.abs(sp('enzo') - SPEED * BOOST.enzo) < 0.5 && BOOST.dora > BOOST.enzo, 'Shift boosts, and Dora boosts faster than Enzo');
}
// ---- buildings block, never hurt ----
{
  const g = fly(1); at(g, 92, 30, 30, -Math.PI / 2); const hp = g.hp; const ev = run(g, { mx: 1, boost: true }, 240);
  ok(g.hero.x < 100 && !insideSolid(g.hero.x, g.hero.y + BODY_Y, g.hero.z, 1.0), 'flying into a Marina Bay Sands tower stops at its wall');
  ok(g.hp === hp && !g.failed && ev.some((e) => e.k === 'bump'), 'it bumps but costs nothing');
  at(g, -2, 3, -70); run(g, { mx: 1, down: true }, 200); ok(!insideSolid(g.hero.x, g.hero.y + BODY_Y, g.hero.z, 1.0), 'the Esplanade domes push her round, not in');
  at(g, 0, 50, 0); run(g, { down: true }, 400); ok(g.hero.y >= 0.6 && g.hp === hp, 'the bay floor stops her too');
}
// ---- stage 1: the rings, in order ----
{
  const g = new SkylineGame({ seed: 1 }); run(g, { up: true }, 40); const [x2, y2, z2] = RINGS[1]; at(g, x2, y2 - BODY_Y, z2); run(g, {}, 2); ok(g.rings === 0, 'the second ring does nothing before the first');
  for (let k = 0; k < RINGS.length; k++) { const [x, y, z] = RINGS[k]; at(g, x, y - BODY_Y, z); const ev = run(g, {}, 2); ok(ev.some((e) => e.k === 'ring' && e.n === k + 1), `ring ${k + 1} counts`); }
  ok(g.stage === 1 && !g.active, 'five rings clear stage 1 and point at the next beacon'); ok(g.goal().kind === 'beacon', 'the goal is the beacon');
  const [bx, by, bz] = STAGES[1].beacon; at(g, bx, by - BODY_Y, bz); const ev = run(g, {}, 2); ok(ev.some((e) => e.k === 'stage' && e.n === 1) && g.active, 'flying into the beacon starts stage 2');
}
// ---- stage 2: land in order; C over a pad lands, Space takes off, the pad just left can't grab you ----
{
  const g = fly(1); const land = (id) => { const p = padById(id); at(g, p.x, p.y + 4, p.z); return run(g, { down: true }, 120); };
  land('artscience'); ok(g.hero.state === 'stand' && g.landed.length === 0, 'landing on the wrong pad first does not count');
  run(g, { up: true }, 40); ok(g.hero.state !== 'stand', 'Space takes off again'); const y = g.hero.y; run(g, { down: true }, 30); ok(g.hero.state === 'fly' && g.hero.y < y, 'C straight after take-off sinks, it does not land back on the same pad');
  for (const id of LAND_ORDER) { const ev = land(id); ok(ev.some((e) => e.k === 'land' && e.pad === id), `C over ${padById(id).name} lands on it`); if (id !== LAND_ORDER.at(-1)) { ok(g.landed.at(-1) === id, `and it counts`); run(g, { up: true }, 30); } }
  ok(g.stage === 2 && !g.active, 'three pads in order clear stage 2');
}
// ---- blasting: aim assist, the charged beam, Enzo's wider blast ----
{
  const g = fly(2); g.drones = []; g.spawned = g.droneCount; const d = { id: 900, x: 0, y: 20, z: -40, hp: 2, state: 'idle', t: 0, satay: true, ex: 0, ey: 20, ez: -200, boss: false, face: 0, prev: 'idle' };
  g.drones.push(d); at(g, 8, 20 - BODY_Y, 0, 0); ok(g.target() === 900, 'a drone off to one side is still locked by the aim assist');
  const ev = [...g.step(I({ fire: true })), ...run(g, {}, 60)]; ok(ev.some((e) => e.k === 'blast' && e.to === 900) && ev.some((e) => e.k === 'hit') && d.hp === 1, 'a tap blasts and homes in');
  d.hp = 9; const e2 = run(g, { fire: true }, CHARGE_T + 2); ok(e2.some((e) => e.k === 'charged') && g.pose === 'charge', 'holding charges (with its own pose)');
  const e3 = run(g, {}, 2); ok(e3.some((e) => e.k === 'beam' && e.hits >= 1) && g.beam === BEAM_T - 1, 'letting go fires the beam through the drone');
  const q = fly(2, { who: 'enzo' }); q.drones = []; q.spawned = q.droneCount; for (const [id, x] of [[901, 0], [902, 2.5]]) q.drones.push({ id, x, y: 20, z: -30, hp: 2, state: 'idle', t: 0, satay: true, ex: 0, ey: 20, ez: -200, boss: false, face: 0, prev: 'idle' });
  at(q, 0, 20 - BODY_Y, 0, 0); q.step(I({ fire: true })); run(q, {}, 60); ok(q.drones.every((x) => x.hp === 1), 'Enzo\'s blast splashes onto the drone beside');
  const r = fly(2); r.drones = []; r.spawned = r.droneCount; for (const [id, x] of [[901, 0], [902, 2.5]]) r.drones.push({ id, x, y: 20, z: -30, hp: 2, state: 'idle', t: 0, satay: true, ex: 0, ey: 20, ez: -200, boss: false, face: 0, prev: 'idle' });
  at(r, 0, 20 - BODY_Y, 0, 0); r.step(I({ fire: true })); run(r, {}, 60); ok(r.drones.filter((x) => x.hp === 1).length === 1, 'Dora\'s does not');
  const s = fly(2); const ev4 = s.step(I({ swap: true })); ok(ev4.some((e) => e.k === 'switch' && e.who === 'enzo') && s.who === 'enzo' && s.pose === 'switch', 'Tab swaps hero mid-air');
  s.step(I({ swap: true })); s.step(I({ swap: true })); ok(s.who === 'enzo', 'holding Tab does not keep swapping');
}
// ---- stage 3: the satay raid ----
{
  const g = fly(2); const ev = run(g, {}, 60); ok(ev.some((e) => e.k === 'drone') && g.drones.length > 0 && g.drones.every((d) => d.satay), 'drones come for the satay');
  ok(g.drones.every((d) => d.x >= GLUTTONS.x0 && d.x <= GLUTTONS.x1), 'at Gluttons Bay');
  const idle = fly(2); const e2 = run(idle, {}, 60 * 120); ok(idle.failed && e2.some((e) => e.k === 'stolen'), 'left alone they get away with the satay and the stage fails');
  idle.retry(); ok(!idle.failed && idle.stolen === 0 && idle.drones.length === 0 && idle.active, 'retry starts the raid over');
}
// ---- stage 4: the crane rescue ----
{
  const g = fly(3); ok(g.worker.state === 'hang', 'the worker hangs from the crane'); const w = g.worker; at(g, w.x, w.y - 20, w.z); run(g, {}, 70);
  ok(w.state === 'fall', 'coming close makes them slip'); const ev = run(g, {}, 400); ok(ev.some((e) => e.k === 'catch') && g.carrying, 'they fall into her arms'); ok(g.pose === 'carry', 'she carries them with the carry pose');
  ok(g.goal().kind === 'pad', 'then a pad is the goal'); const p = g.nearestPad(); at(g, p.x, p.y + 3, p.z); const e2 = run(g, { down: true }, 120); ok(e2.some((e) => e.k === 'deliver') && g.stage === 4, 'landing on a pad delivers them');
  const m = fly(3); at(m, CRANE.tip[0] + 22, 6, CRANE.tip[2]); let k = 0; while (m.worker.state !== 'splash' && k++ < 60 * 20) m.step(NONE); ok(m.worker.state === 'splash' && !m.failed, 'a miss is a splash, not a fail');
  k = 0; while (m.worker.state !== 'hang' && k++ < 60 * 8) m.step(NONE); ok(m.worker.state === 'hang' && m.worker.y > 40, 'and the crane lifts them back up for another go');
}
// ---- stage 5: the crane-mech ----
{
  const g = fly(4); const b = g.boss; ok(b.state === 'rise' && b.hp === 18, 'the crane-mech rises with 18 hits of armour (assist)');
  ok(fly(4, { assist: false }).boss.hp === 32, 'and 32 with help off');
  at(g, BOSS.x, 26, BOSS.z + 30, 0); run(g, {}, 121); ok(b.state === 'idle', 'it stands up');
  const ev = g.step(I({ fire: true })); run(g, {}, 30); ok(ev.some((e) => e.k === 'blast') && !g.bossOpen && b.hp === 18, 'blasting the shut cab does nothing');
  const ev2 = []; for (let k = 0; k < 400 && !ev2.some((e) => e.k === 'windup'); k++) ev2.push(...g.step(NONE)); const w = ev2.find((e) => e.k === 'windup'); ok(w && w.a === 'slam', 'phase 1 winds up a slam'); ok(g.goal().label.startsWith('Red column'), 'and the line says to get out of the red');
  const hp = g.hp; const tx = b.tx; run(g, { sx: 1 }, 60); ok(Math.abs(g.hero.x - tx) > 8, 'flying sideways leaves the column'); const ev3 = run(g, {}, 120); ok(ev3.some((e) => e.k === 'strike') && g.hp === hp, 'the slam misses');
  ok(g.bossOpen, 'after it strikes the cab is open'); g.step(I({ fire: true })); run(g, {}, 30); ok(b.hp === 17, 'and a blast hurts it');
  const s = fly(4); s.boss.state = 'idle'; s.boss.cd = 1; at(s, BOSS.x, 20, BOSS.z + 30, 0); run(s, {}, 200); ok(s.hp < s.maxHp, 'staying in the red column gets you hit');
  // phases: two thirds and one third
  const p = fly(4); const pb = p.boss; pb.state = 'idle'; pb.open = 999; at(p, BOSS.x, 26, BOSS.z + 30, 0); const phases = [];
  for (let k = 0; k < 2000 && pb.hp > 0; k++) { pb.open = 999; if (pb.state === 'windup' || pb.state === 'attack') { pb.state = 'idle'; pb.cd = 999; } for (const e of p.step(I({ fire: k % 12 === 0 }))) if (e.k === 'phase') phases.push([e.n, pb.hp]); }
  ok(phases.length === 2 && phases[0][0] === 1 && phases[0][1] === 12 && phases[1][0] === 2 && phases[1][1] === 6, `the phases come at 12 and 6 (${JSON.stringify(phases)})`);
  ok(pb.state === 'defeat', 'the last hit knocks it down'); ok(p.goal().kind === 'none' && p.goal().label.includes('going down'), 'and the line stops talking about its cab'); run(p, {}, 200); ok(p.won && p.pose === 'cheer', 'and Marina Bay is safe');
  const m = fly(4); m.boss.state = 'idle'; m.boss.phase = 1; m.boss.cd = 1; m.boss.n = 0; at(m, BOSS.x, 26, BOSS.z + 40, 0); const e4 = run(m, {}, 80); ok(e4.some((e) => e.k === 'windup' && e.a === 'launch') && m.drones.length > 0, 'phase 2 opens with a drone launch');
  const sw = fly(4); sw.boss.state = 'idle'; sw.boss.phase = 2; sw.boss.cd = 1; sw.boss.n = 0; at(sw, BOSS.x, 26, BOSS.z + 40, 0); const e5 = run(sw, {}, 10); ok(e5.some((e) => e.k === 'windup' && e.a === 'sweep'), 'phase 3 opens with a boom sweep');
  ok(sw.goal().label.startsWith('Red band'), 'which says to go up or down'); const hp2 = sw.hp; run(sw, { up: true }, 60); run(sw, {}, 120); ok(sw.hp === hp2, 'climbing out of the band dodges it');
}
// ---- knock-outs and retry ----
{
  const g = fly(4); g.boss.state = 'idle'; at(g, 0, 26, 50); for (let k = 0; k < HP.assist; k++) { g.invuln = 0; g.hero.state = 'fly'; g.hurtHero([]); }
  ok(g.hero.state === 'ko', 'out of energy: knocked out'); run(g, {}, 130); ok(!!g.failed, 'which fails the stage after the fall');
  g.retry(); ok(!g.failed && g.hp === g.maxHp && g.boss.hp === g.boss.max && g.hero.state === 'recover', 'retry: full energy, a fresh crane-mech, and she shakes it off first');
  run(g, {}, 30); ok(g.hero.state === 'fly', 'then flies');
}
// ---- the save ----
{
  ok(JSON.stringify(parseSave(null)) === JSON.stringify(freshSave()) && parseSave('{bad').stage === 0, 'a missing or broken save is a fresh one');
  ok(parseSave(JSON.stringify({ v: 1, stage: 3, assist: false, who: 'enzo', muted: true, best: 200, clears: 2 })).stage === 3, 'a good save loads');
  ok(parseSave(JSON.stringify({ v: 2, stage: 3 })).stage === 0, 'another version is ignored'); ok(parseSave(JSON.stringify({ v: 1, stage: 99 })).stage === STAGES.length - 1, 'and the stage is clamped');
  const g = fly(1); g.stage = 3; const s = record(freshSave(), g); ok(s.stage === 3, 'clearing a stage saves the next one');
  const w = fly(4); w.won = true; w.stats.time = 100 * TPS; const s2 = record({ ...freshSave(), best: 150, clears: 1, stage: 4 }, w); ok(s2.best === 100 && s2.clears === 2 && s2.stage === 0, 'a clear keeps the best time and starts over');
  const c = new SkylineGame({ stage: 3 }); ok(!c.active && c.goal().kind === 'beacon', 'continuing starts by the stage\'s beacon');
  // a continued run keeps its totals, and only a run from stage 1 sets a best time
  const part = fly(2); part.stats.rings = 5; part.stats.kos = 1; part.stats.time = 90 * TPS; part.stage = 3; const sp = record(freshSave(), part);
  ok(sp.run && sp.run.rings === 5 && sp.run.kos === 1 && sp.run.full, 'a stage clear saves the run so far');
  const back = parseSave(JSON.stringify(sp)); ok(back.run.rings === 5 && back.run.time === 90 * TPS && back.run.full, 'and it loads back');
  const cont = new SkylineGame({ stage: 3, run: back.run }); ok(cont.stats.rings === 5 && cont.stats.kos === 1 && cont.full, 'continuing carries the totals on');
  const late = new SkylineGame({ stage: 4, run: null }); ok(!late.full, 'a save with no run is not a whole run');
  late.won = true; late.stats.time = 30 * TPS; const sl = record({ ...freshSave(), best: 150, stage: 4 }, late); ok(sl.best === 150 && sl.run === null, 'so its time is not a best');
  ok(parseSave(JSON.stringify({ v: 1, stage: 0, run: { rings: 3 } })).run === null, 'no run is kept at stage 1');
}
// ---- the red warnings say whether you are in them; a stage begun from its beacon faces its goal ----
{
  const g = fly(4); g.boss.state = 'idle'; g.boss.cd = 1; at(g, 0, 20, 60); run(g, {}, 2); ok(g.boss.state === 'windup' && g.inDanger, 'the slam winds up on the hero');
  ok(g.goal().label.includes('You are in it'), `and the line says so: ${g.goal().label}`); at(g, 20, 20, 60); ok(!g.inDanger && g.goal().label.includes('you are clear'), 'out of the column it says you are clear');
  const b = fly(4); b.boss.phase = 2; b.boss.n = 0; b.boss.state = 'idle'; b.boss.cd = 1; at(b, 0, 20, 60); run(b, {}, 2); ok(b.boss.attack === 'sweep' && b.inDanger, 'the sweep band too');
  b.hero.y += 10; ok(!b.inDanger && b.goal().label.includes('you are clear'), 'and above it you are clear');
  const e = new SkylineGame({ stage: 4 }); e.hero.yaw = 0; const [bx, by, bz] = STAGES[4].beacon; at(e, bx, by - BODY_Y, bz, 0.3); run(e, {}, 1);
  const [fx, fz] = fwdOf(e.hero.yaw), dx = BOSS.x - e.hero.x, dz = BOSS.z - e.hero.z; ok(e.active && (fx * dx + fz * dz) / Math.hypot(dx, dz) > 0.99, 'flying into the boss beacon turns the hero to face the crane-mech');
}
// ---- Free Flight (lib/skyline-free.ts): events near the hero, each kind played through, the courses, tokens, rooftops, the save, no fail state ----
{
  const free = (o = {}) => { const g = new FreeFlight({ seed: 4, ...o }); g.gap = 1e9; return g; };
  const air = (g, x, y, z, yaw = 0) => Object.assign(g.hero, { x, y, z, yaw, state: 'fly', t: 0, pad: null, left: null });
  const clear = (x, y, z, R) => !insideSolid(x, y, z, R, FREE_SOLIDS);
  const toward = (g, x, y, z) => { const h = g.hero, dx = x - h.x, dz = z - h.z; h.yaw = Math.atan2(-dx, -dz); const dy = y - (h.y + BODY_Y); return { mx: Math.hypot(dx, dz) > 1 ? 1 : 0, up: dy > 0.5, down: dy < -0.5 }; };
  const landOn = (g, p) => { for (let k = 0; k < 1500 && g.hero.state !== 'stand'; k++) { const h = g.hero, d = Math.hypot(p.x - h.x, p.z - h.z); g.step(I(d > 2 ? (h.y < p.y + 5 ? { up: true } : { ...toward(g, p.x, p.y + 6, p.z), down: false }) : { down: true })); } };
  ok(FREE_KEY === 'skyline-free-v3' && FREE_KEY_V2 === 'skyline-free-v2' && FREE_KEY_V1 === 'skyline-free-v1' && FREE_KEY !== SAVE_KEY, 'Free Flight saves under its own key (v3 since the last spot), apart from the story');
  const st = new SkylineGame({ seed: 1 }); ok(!st.free && st.pads === PADS && st.solids === SOLIDS, 'the story keeps its own five pads and its solids');
  // the first five districts' lists are pinned as they were on 05-12-2026: a new district in play only adds after them
  ok(hash(TOKENS.slice(0, 70)) === '68b41cbda8f47cf9' && hash(FREE_PADS.slice(0, 26)) === '0dc4ee926bc2ddc0' && hash(LOOPS.slice(0, 19)) === '3311d21c1793ebc8' && hash(STALLS.slice(0, 5)) === '894571f7d8797c9c' && hash(COURSES.slice(0, 8)) === '839c51d022d4c137', "the first districts' tokens, pads, loops, stalls and courses are as they were, in order");
  ok(NEW_LIVE.length || (hash(SITES) === '9f802e4f633264f7' && hash(FREE_SOLIDS) === '0dcc422d1e717d92'), 'with no new district in play, the calls and the solids are as they were');
  ok(TOKEN_KEYS.length === TOKENS.length && TOKEN_KEYS.slice(0, 70).every((k, i) => k === i) && new Set(TOKEN_KEYS).size === TOKEN_KEYS.length && TOKEN_KEYS.every((k) => k < TOKEN_KEY_MAX), 'every token has its own save key, the first seventy their index');
  ok(NEW_DISTRICTS.every((id, i) => TOKEN_BASE[id] === 70 + 10 * i) && TOKEN_KEY_MAX === 120, 'each new district owns ten save keys, fixed whatever order they go ready in (Sentosa 70 ... Changi 110)');
  for (const d of NEW_LIVE) { const i0 = TOKENS.indexOf(d.collectibles[0]); ok(d.collectibles.length === 10 && d.collectibles.every((_, i) => TOKEN_KEYS[i0 + i] === TOKEN_BASE[d.id] + i), `${d.name}'s ten tokens save as ${TOKEN_BASE[d.id]} onwards, whatever else is in play`); }
  const dp = districtPads().length; ok(dp === 13 + NEW_LIVE.reduce((a, d) => a + d.pads.length, 0) && ROOFTOPS.length === 12 + dp && !ROOFTOPS.includes('merlion') && FREE_PADS.length === 13 + dp && new Set(FREE_PADS.map((p) => p.id)).size === FREE_PADS.length, `${ROOFTOPS.length} rooftops to land on, every id its own (the Merlion Park pad is at ground level)`);
  ok(TOKENS.length === 70 + 10 * NEW_LIVE.length && COURSES.length === 8 + NEW_LIVE.length && EVENT_KINDS.length === 5, `${TOKENS.length} tokens, ${COURSES.length} courses, five kinds of event`);
  // every district has its own calls, course, tokens and rooftops
  for (const d of liveDistricts().filter((q) => q.id !== 'bay')) {
    const inD = (x, z) => districtAt(x, z) === d.id;
    for (const k of ['cat', 'kite', 'fall']) ok(SITES[k].some(([x, , z]) => inD(x, z)), `${d.name} has a ${k} call`);
    ok(COURSES.some((c) => c.id === d.id && c.hoops.every(([x, , z]) => inRegion(x, z))), `${d.name} has a time trial`);
    ok(TOKENS.filter(([x, , z]) => inD(x, z)).length >= 8, `${d.name} hides golden tokens`); ok(d.pads.length >= 2 && d.pads.every((p) => ROOFTOPS.includes(p.id)), `${d.name} has rooftops`);
  }
  ok(['Lau Pa Sat', 'Maxwell Food Centre', 'Clarke Quay'].every((n) => STALLS.some((s) => s.name === n)), 'satay snatchers raid Lau Pa Sat, Maxwell and Clarke Quay too');
  for (const p of FREE_PADS) ok(clear(p.x, p.y + BODY_Y, p.z, 1.0), `${p.name}: the pad is clear to stand on`);
  TOKENS.forEach(([x, y, z], i) => ok(clear(x, y, z, 1.2), `token ${i} is in open air`));
  for (const c of COURSES) c.hoops.forEach(([x, y, z], i) => ok(clear(x, y, z, 1.6), `${c.name} hoop ${i} is in open air`));
  for (const [k, list] of Object.entries(SITES)) for (const [x, y, z, w] of list) {
    ok(clear(x, y, z, 1.0), `${k} at ${w} (${x},${z}) is in open air`);
    ok(Math.min(...FREE_PADS.map((p) => Math.hypot(p.x - x, p.z - z))) < 70, `${k} at ${w}: a pad within 70 m to carry it down to`);
  }
  for (const [x, y, z] of LOOPS) ok(clear(x, y, z, 3), `the fallback drone loop at ${x},${z} is open air`);
  // spawns land close: from a grid over the whole map at three heights, every event is a short flight away
  let worst = 0, worstIn = 0;
  const byD = {};
  // (over the old world as before, then each new district in play)
  for (const B of [CORE, ...NEW_LIVE.map((d) => d.bounds)]) for (let x = B.x0 + 10; x <= B.x1 - 10; x += 30) for (let z = B.z0 + 10; z <= B.z1 - 10; z += 30) for (const y of [5, 40, 90]) {
    if (insideSolid(x, y + BODY_Y, z, 1.1, FREE_SOLIDS)) continue;
    const g = free({ seed: 1000 + x + z * 3 + y }); air(g, x, y, z, (x + z) * 0.01); const e = g.spawn(); const d = Math.hypot(e.x - x, e.z - z) + Math.abs(e.y - y) * 0.5;
    worst = Math.max(worst, d); if (Math.abs(x) <= 150 && Math.abs(z) <= 150) worstIn = Math.max(worstIn, d); const di = districtAt(x, z); byD[di] = Math.max(byD[di] ?? 0, d);
  }
  ok(worstIn <= 82, `an event always spawns a few seconds' flight away inside the bay (worst ${worstIn.toFixed(0)} m)`); ok(worst <= 100, `and within 100 m anywhere in the city, the corners included (worst ${worst.toFixed(0)} m; ${Object.entries(byD).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ')})`);
  // the cat on a Flyer capsule rides the wheel round, and can still be grabbed and set down
  { const g = free(); air(g, 140, 30, -120, Math.PI / 2); g.t = 1234; const e = g.spawn('cat'); ok(e.where === FLYER_SITE, `near the Flyer, a cat is stuck on ${e.where}`);
    const step = Math.PI * 2 / FLYER.caps, k = e.a0 / step; ok(Math.abs(k - Math.round(k)) < 1e-9 && Math.abs(Math.hypot(e.x - FLYER.x, e.y - FLYER.y) - FLYER.r) < 1e-6, 'on one of the 28 capsules');
    const a = Math.atan2(e.y - FLYER.y, e.x - FLYER.x); run(g, {}, 600); const b = Math.atan2(e.y - FLYER.y, e.x - FLYER.x);
    ok(Math.abs(Math.atan2(Math.sin(b - a - (flyerSpin(g.t) - flyerSpin(g.t - 600))), Math.cos(b - a))) < 1e-6 && Math.abs(b - a) > 0.4, 'and it turns with the wheel (as the scene turns the model)');
    for (let k2 = 0; k2 < 1200 && e.item === 'stuck'; k2++) g.step(I(toward(g, e.x, e.y, e.z))); ok(e.item === 'held', 'flying into the moving capsule grabs the cat');
    landOn(g, g.nearestPad()); run(g, {}, 30); ok(!g.event && g.save.events.cat === 1, `set down on ${g.hero.pad}`); }
  // crossing into a district names it (for the HUD's banner)
  { const g = free(); air(g, -60, 30, -40, Math.PI / 2); const ev = run(g, { mx: 1, boost: true }, 300); const d = ev.find((e) => e.k === 'district'); ok(d && d.id === 'river' && d.name === 'Singapore River' && g.district === 'river', 'flying west up the river: "Singapore River"');
    air(g, 200, 40, -200); const e2 = run(g, {}, 1); ok(e2.some((e) => e.k === 'district' && e.id === 'kallang'), 'and Kallang'); }
  { const g = new FreeFlight({ seed: 9 }); const ev = run(g, {}, 120); ok(ev.some((e) => e.k === 'call') && g.event, 'the first event is called within two seconds');
    let open = 1, most = 1, ends = 0; for (let k = 0; k < 60 * 300; k++) for (const e of g.step(I())) { if (e.k === 'call') open++; if (e.k === 'done' || e.k === 'missed') { open--; ends++; } most = Math.max(most, open); }
    ok(most === 1 && ends >= 3, `one event at a time, and the next follows after a short gap (${ends} came and went in five idle minutes)`); }
  { const a = new FreeFlight({ seed: 11 }), b = new FreeFlight({ seed: 11 }); run(a, { mx: 1 }, 500); run(b, { mx: 1 }, 500); ok(JSON.stringify(a.event) === JSON.stringify(b.event) && a.drones.length === b.drones.length, 'events come from the seed: the same seed, the same events'); }
  // each kind of event, played through with the keys
  { const g = free(); air(g, -47, 14, -40, 0); const e = g.spawn('pack'); ok(e.kind === 'pack' && e.where === 'Makansutra Gluttons Bay' && g.drones.length === 3, 'the satay snatchers: three drones at the nearest hawker centre');
    const ev = []; for (let k = 0; k < 2400 && g.event; k++) { const d = g.nearestDrone(); ev.push(...g.step(I(d ? { ...toward(g, d.x, d.y, d.z), mx: 0, fire: k % 8 === 0 } : {}))); }
    const done = ev.find((x) => x.k === 'done'); ok(done && done.kind === 'pack' && done.stars >= 3 && g.save.events.pack === 1, `blasting them clears it: ${done?.text}`); }
  { const g = free(); air(g, -47, 14, -40, 0); g.spawn('pack'); const ev = run(g, {}, 60 * 70); ok(ev.some((x) => x.k === 'missed' && x.kind === 'pack') && g.event?.kind !== 'pack' && !g.failed, 'left alone, the drones get away: a missed event, never a fail'); }
  { const g = free(); air(g, 140, 20, 10); const e = g.spawn('cat'); ok(e.kind === 'cat' && e.item === 'stuck' && g.goal().kind === 'item', `a cat is stuck on ${e.where}`);
    for (let k = 0; k < 900 && e.item === 'stuck'; k++) g.step(I(toward(g, e.x, e.y, e.z))); ok(e.item === 'held' && g.carrying && g.pose === 'carry' && g.goal().kind === 'pad', 'flying into the cat grabs it, and the goal is a pad');
    const fire = run(g, { fire: true }, 2); ok(!fire.some((x) => x.k === 'blast'), 'no blasting with your arms full');
    const s0 = g.save.stars; landOn(g, g.nearestPad()); run(g, {}, 30); ok(!g.event && g.save.events.cat === 1 && g.save.stars >= s0 + 3, 'landing on a pad sets the cat down: 3 stars'); }
  { const g = free(); air(g, 60, 20, -10); const e = g.spawn('kite'); ok(e.kind === 'kite' && e.pad, `a kite is stuck on ${e.where}, the kid waits on ${freePad(e.pad).name}`);
    for (let k = 0; k < 900 && e.item === 'stuck'; k++) g.step(I(toward(g, e.x, e.y, e.z))); ok(e.item === 'held', 'grab the kite');
    const other = FREE_PADS.filter((p) => p.id !== e.pad && p.id !== 'merlion').sort((a, b) => Math.hypot(a.x - g.hero.x, a.z - g.hero.z) - Math.hypot(b.x - g.hero.x, b.z - g.hero.z))[0]; landOn(g, other); run(g, {}, 30);
    ok(g.hero.pad === other.id && g.event && e.item === 'held' && g.goal().label.includes('kid'), 'a different pad is not the kid\'s: still carrying it');
    run(g, { up: true }, 40); landOn(g, freePad(e.pad)); run(g, {}, 30); ok(!g.event && g.save.events.kite === 1, 'the kid\'s pad: kite returned'); }
  { const g = free(); air(g, 100, 40, -40); const e = g.spawn('fall'); ok(e.kind === 'fall' && g.goal().kind === 'worker', `a tourist slips at ${e.where}`);
    for (let k = 0; k < 900 && e.item !== 'fall'; k++) g.step(I(toward(g, e.x, e.y - 8, e.z))); ok(e.item === 'fall', 'coming close makes them slip');
    air(g, e.x + 30, e.y, e.z); for (let k = 0; k < 60 * 30 && e.item !== 'splash'; k++) g.step(I()); ok(e.item === 'splash' && e.misses === 1 && g.event && !g.failed, 'a miss is a splash, never a fail, and the event goes on');
    for (let k = 0; k < 900 && e.item !== 'stuck'; k++) g.step(I()); ok(e.item === 'stuck', 'they climb back up to try again');
    for (let k = 0; k < 2000 && e.item !== 'held'; k++) g.step(I(e.item === 'fall' ? toward(g, e.x, e.y - 1, e.z) : toward(g, e.x, e.y - 8, e.z))); ok(e.item === 'held' && g.carrying, 'caught on the way down');
    landOn(g, g.nearestPad()); run(g, {}, 30); ok(!g.event && g.save.events.fall === 1, 'landed: the tourist is safe'); }
  { const g = free(); air(g, 0, 30, 0); const e = g.spawn('runaway'); const d = g.drones.find((q) => q.parcel); ok(e.kind === 'runaway' && d && Math.hypot(d.x, d.z) < 80, 'a runaway drone with a parcel, close by');
    const p0 = [d.x, d.z]; run(g, {}, 60); ok(Math.hypot(d.x - p0[0], d.z - p0[1]) > 5, 'it keeps moving');
    const ev = []; for (let k = 0; k < 3000 && g.event; k++) { const q = g.nearestDrone(); ev.push(...g.step(I(q ? { ...toward(g, q.x, q.y, q.z), mx: Math.hypot(q.x - g.hero.x, q.z - g.hero.z) > 25 ? 1 : 0, fire: k % 8 === 0 } : {}))); }
    ok(ev.some((x) => x.k === 'done' && x.kind === 'runaway') && g.save.events.runaway === 1, 'blasting it down clears it'); }
  // no fail state: a knock-out respawns on the nearest pad with full energy and puts back what was carried
  { const g = free(); air(g, 140, 20, 10); const e = g.spawn('cat'); for (let k = 0; k < 900 && e.item === 'stuck'; k++) g.step(I(toward(g, e.x, e.y, e.z)));
    for (let k = 0; k < g.maxHp; k++) { g.invuln = 0; if (g.hero.state === 'hurt') g.hero.state = 'fly'; g.hurtHero([]); } ok(g.hero.state === 'ko', 'out of energy is a knock-out');
    const ev = run(g, {}, 200); ok(!g.failed && ev.some((x) => x.k === 'respawn') && !ev.some((x) => x.k === 'fail'), 'but no fail: the hero respawns');
    ok(g.hero.state === 'stand' && g.hp === g.maxHp && !g.carrying && e.item === 'stuck' && g.event === e, 'standing on a pad, full energy, the cat back on its ledge'); }
  // ring courses: the start hoop starts the clock, hoops count in order, the last stops it; best times and par
  for (const c of COURSES) {
    const g = free(); const [sx, sy, sz] = c.hoops[0]; air(g, sx, sy - BODY_Y, sz); const ev0 = run(g, {}, 1); ok(ev0.some((e) => e.k === 'course' && e.id === c.id) && g.course, `${c.name}: the start hoop starts it`);
    ok(g.goal().kind === 'ring' && g.goal().label.includes('hoop 1 of'), 'and the goal is the next hoop');
    let fin = null; for (let i = 1; i < c.hoops.length; i++) { const [x, y, z] = c.hoops[i]; run(g, {}, 29); air(g, x, y - BODY_Y, z); fin = run(g, {}, 1).find((e) => e.k === 'finish') ?? fin; }
    ok(fin && fin.ticks === 30 * (c.hoops.length - 1) && !g.course, `the clock counts the ticks from start hoop to finish (${fin?.ticks})`);
    ok(g.save.bests[c.id] === fin.ticks && g.save.finished.includes(c.id) && fin.stars === 5 && g.save.par.includes(c.id), 'a first finish under par: 5 stars and a best time');
    air(g, sx, sy - BODY_Y, sz); run(g, {}, 1); let slow = null; for (let i = 1; i < c.hoops.length; i++) { const [x, y, z] = c.hoops[i]; run(g, {}, 59); air(g, x, y - BODY_Y, z); slow = run(g, {}, 1).find((e) => e.k === 'finish') ?? slow; }
    ok(slow && !slow.best && slow.stars === 0 && g.save.bests[c.id] === fin.ticks, 'a slower run keeps the best, and stars come once');
  }
  { const g = free(); const c = COURSES[0], h0 = c.hoops[0], [x, y, z] = c.hoops[2]; air(g, h0[0], h0[1] - BODY_Y, h0[2]); run(g, {}, 1); air(g, x, y - BODY_Y, z); run(g, {}, 1); ok(g.course && g.course.n === 1, 'hoops count only in order');
    const ev = run(g, {}, 25 * TPS + 5); ok(ev.some((e) => e.k === 'quit') && !g.course, 'a course left alone for 25 s is dropped'); }
  { const g = free(); air(g, 0, 30, 0); g.spawn('cat'); g.gap = 1; const [sx, sy, sz] = COURSES[1].hoops[0]; air(g, sx, sy - BODY_Y, sz); run(g, {}, 1); ok(g.course && !g.event, 'starting a course sets aside the event'); run(g, {}, 900); ok(!g.event, 'and no event spawns during a course'); }
  { const g = new FreeFlight({ seed: 2 }); g.guide = 'cbd'; run(g, { up: true }, 600); ok(!g.event && g.goal().label.includes('CBD tower slalom') && g.goal().kind === 'ring', 'with a course picked in the log, no event spawns and the goal is its start hoop'); }
  // tokens: picked up by flying into them, counted once, with a ping and a hint when one is near
  { const g = free(); const [x, y, z] = TOKENS[10]; air(g, x + 20, y - BODY_Y, z); const near = run(g, {}, 2); ok(near.some((e) => e.k === 'near') && g.goal().label.includes('token'), 'a ping and a hint when a token is close');
    air(g, x + 2, y - BODY_Y, z); const ev = run(g, {}, 1); ok(ev.some((e) => e.k === 'token' && e.n === 1 && e.of === TOKENS.length) && g.save.tokens.includes(10) && g.save.stars === 1, `flying into a token picks it up: 1 of ${TOKENS.length}, a star`);
    run(g, {}, 1); ok(g.save.tokens.length === 1 && g.tokensLeft === TOKENS.length - 1, 'and it counts once'); }
  // rooftops: the first landing on each counts once; the Merlion Park pad is not a rooftop
  { const g = free(); const p = freePad('guoco'); air(g, p.x, p.y + 3, p.z); const ev = run(g, { down: true }, 120); ok(g.hero.state === 'stand' && g.hero.pad === 'guoco' && ev.some((e) => e.k === 'roof' && e.n === 1 && e.of === ROOFTOPS.length), `a first landing on a rooftop counts: 1 of ${ROOFTOPS.length}`);
    run(g, { up: true }, 40); air(g, p.x + 20, p.y + 6, p.z); run(g, {}, 1); air(g, p.x, p.y + 3, p.z); const ev2 = run(g, { down: true }, 120); ok(g.hero.state === 'stand' && !ev2.some((e) => e.k === 'roof') && g.save.roofs.length === 1, 'landing there again does not');
    const m = free({ seed: 1 }), mp = freePad('merlion'); air(m, mp.x, mp.y + 3, mp.z); run(m, { down: true }, 200); ok(m.hero.pad === 'merlion' && m.save.roofs.length === 0, 'the Merlion Park pad is not a rooftop'); }
  // stars unlock jet colours; the save round-trips and drops junk
  { const g = free(); g.save.stars = 14; const t0 = TOKENS[0]; air(g, t0[0], t0[1] - BODY_Y, t0[2]); const ev = run(g, {}, 1); ok(ev.some((e) => e.k === 'unlock' && e.name === 'Gold jets'), 'fifteen stars unlock gold jets');
    const s = JSON.parse(JSON.stringify(g.save)), back = parseFree(JSON.stringify(s)); ok(back.stars === 15 && back.tokens.includes(0) && back.v === 3, 'the Free Flight save loads back');
    s.sky = 'golden'; ok(parseFree(JSON.stringify(s)).sky === 'golden', 'the picked sky is kept'); s.sky = 'storm'; ok(parseFree(JSON.stringify(s)).sky === 'day' && freshFree().sky === 'day', 'an unknown sky is day, as is a fresh log'); s.sky = 'day';
    s.jet = 'gold'; ok(parseFree(JSON.stringify(s)).jet === 'gold', 'an unlocked jet colour is kept'); s.jet = 'violet'; ok(parseFree(JSON.stringify(s)).jet === 'teal', 'a locked one is not');
    ok(JSON.stringify(parseFree('{nope')) === JSON.stringify(freshFree()) && parseFree(JSON.stringify({ v: 4, stars: 9 })).stars === 0, 'a broken or other-version save is a fresh one');
    // a v1 save (from before the districts) carries over: every id and token index means the same thing
    const v1 = JSON.stringify({ v: 1, stars: 20, tokens: [0, 29], roofs: ['guoco', 'tree-tall'], bests: { helix: 700 }, finished: ['helix'], par: [], events: { cat: 3, pack: 1 }, jet: 'gold' });
    const mig = migrateFree(null, null, v1); ok(mig.sky === 'day', 'a v1 log flies by day'); ok(mig.v === 3 && mig.at === null && mig.stars === 20 && mig.tokens.join() === '0,29' && mig.roofs.join() === 'guoco,tree-tall' && mig.bests.helix === 700 && mig.events.cat === 3 && mig.jet === 'gold', 'a v1 save carries over into v3 (no last spot: Merlion Park)');
    ok(migrateFree(null, JSON.stringify({ ...freshFree(), v: 2, at: undefined, stars: 2 }), v1).stars === 2 && JSON.stringify(migrateFree(null, null, null)) === JSON.stringify(freshFree()) && JSON.stringify(migrateFree(null, null, '{bad')) === JSON.stringify(freshFree()), 'a v2 save wins over v1; none or a broken one is a fresh start, never a crash');
    { const v2 = JSON.stringify({ v: 2, stars: 31, tokens: [4], roofs: ['guoco'], bests: {}, finished: [], par: [], events: { cat: 1 }, jet: 'gold', sky: 'night', shows: 1 }), m = migrateFree(null, v2, v1);
      ok(m.v === 3 && m.stars === 31 && m.sky === 'night' && m.shows === 1 && m.tokens.join() === '4' && m.at === null, 'a v2 save carries over into v3, sky and shows and all');
      ok(migrateFree(JSON.stringify({ ...freshFree(), stars: 5 }), v2, v1).stars === 5, 'and a v3 save wins over both'); }
    // where the hero last was: kept, checked, and Free Flight carries on from the pad nearest it
    { const roof = freePad('fullerton'), sv = { ...freshFree(), stars: 3, at: { x: roof.x + 6, z: roof.z - 4, yaw: 1.2 } }, back3 = parseFree(JSON.stringify(sv));
      ok(back3.at && back3.at.x === roof.x + 6 && back3.at.yaw === 1.2, 'the last spot is saved');
      ok(parseFree(JSON.stringify({ ...sv, at: { x: 'a', z: 1, yaw: 0 } })).at === null && parseFree(JSON.stringify({ ...sv, at: { x: 1e6, z: 0, yaw: 0 } })).at === null, 'a junk or out-of-the-world spot is dropped');
      ok(resumePad(null).id === 'merlion' && resumePad(back3.at).id === 'fullerton' && /Fullerton/.test(resumeWhere(back3.at).pad) && resumeWhere(back3.at).district.length > 0, 'it resolves to the nearest pad and its district (Merlion Park with none)');
      const g3 = new FreeFlight({ seed: 1, save: back3 }); ok(g3.hero.pad === 'fullerton' && g3.hero.state === 'stand' && g3.hero.x === roof.x && g3.hero.y === roof.y && g3.hero.yaw === 1.2, 'a saved Free Flight carries on standing on that pad, facing the same way');
      const ev3 = run(g3, {}, 120); ok(!ev3.some((e) => e.k === 'roof' || e.k === 'land') && g3.hero.state === 'stand', 'standing there again is not a new landing');
      Object.assign(g3.hero, { x: 10, z: 20, yaw: -0.5 }); const now = g3.saveNow; ok(now.at.x === 10 && now.at.z === 20 && now.at.yaw === -0.5 && now.stars === 3 && g3.save.at !== now.at, 'saveNow is the save with where the hero is now');
      const gf = new FreeFlight({ seed: 1, save: freshFree() }); ok(gf.hero.pad === 'merlion', 'a fresh save still starts at Merlion Park'); }
    const junk = parseFree(JSON.stringify({ v: 1, stars: -4, tokens: [1, 1, 999, 'x'], roofs: ['skypark', 'mars'], bests: { helix: 300, nope: 5 }, finished: ['helix', 'zz'], events: { cat: 2.4, dog: 3 } }));
    ok(junk.stars === 0 && junk.tokens.join() === '1' && junk.roofs.join() === 'skypark' && junk.bests.helix === 300 && !('nope' in junk.bests) && junk.finished.join() === 'helix' && junk.events.cat === 2, 'junk in a save is dropped');
    const g2 = new FreeFlight({ seed: 1, save: back }); ok(g2.save.tokens.includes(0) && g2.tokensLeft === TOKENS.length - 1 && g2.save !== back, 'a new Free Flight picks up the saved progress (as a copy)');
    ok(JETS[0].stars === 0 && JETS.every((j, i) => !i || j.stars > JETS[i - 1].stars), 'jet colours unlock in order'); }
  // four minutes of mashing keys: never a fail, never off the map, and events keep coming
  { const g = new FreeFlight({ seed: 21 }); const r = rngT(5); let calls = 0, inp = I();
    for (let k = 0; k < 60 * 240; k++) { if (k % 40 === 0) inp = I({ mx: Math.floor(r() * 3) - 1, sx: Math.floor(r() * 3) - 1, up: r() < 0.4, down: r() < 0.2, turn: Math.floor(r() * 3) - 1, fire: r() < 0.3, boost: r() < 0.3, swap: r() < 0.02 }); for (const e of g.step(inp)) if (e.k === 'call') calls++; }
    ok(!g.failed && !g.won && edgeOf(g.hero.x, g.hero.z).d <= EDGE.back && calls >= 3, `four minutes of mashing keys: no fail, never past the backstop, ${calls} events called`); }
}
console.log(`skyline: ${n} checks passed`);
