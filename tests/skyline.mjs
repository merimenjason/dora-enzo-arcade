// Skyline Guardians engine: direct flying with no drift, every key, buildings that block but never hurt, the rings, the
// landing order, blasts and the charged beam, the satay raid, the crane rescue, the crane-mech's three phases and its
// telegraphed attacks, knock-outs and retries, and the save. Runs against the compiled engine in .checks/.
import assert from 'node:assert/strict';
import {
  SkylineGame, NONE, STAGES, RINGS, PADS, SOLIDS, LAND_ORDER, BOSS, CRANE, GLUTTONS, BOOST, SPEED, CLIMB, BODY_Y, BEAM_T, CHARGE_T, HP, TPS,
  padById, fwdOf, insideSolid, parseSave, freshSave, record, HERO_CLIPS, SAVE_KEY,
} from '../.checks/skyline-game.js';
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
ok(Object.keys(HERO_CLIPS).length === 20 && new Set(Object.values(HERO_CLIPS)).size === 20, 'every hero state has its own clip');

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
console.log(`skyline: ${n} checks passed`);
