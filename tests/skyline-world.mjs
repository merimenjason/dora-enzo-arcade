// Skyline Guardians: where a hero can fly (lib/skyline-world.ts). The flyable region is the old world until a new district
// is ready; the soft edge slows a hero flying out to a stop about 30 m past the line with no wall and no steering, lets them
// drift back when they let go, and a dash pointed straight out stops at the backstop. The finished map's union of
// rectangles has no seams inside it. Also the shell solid (a hollow dome with an oculus and a door). Runs against .checks/.
import assert from 'node:assert/strict';
import { SkylineGame, NONE, SPEED, BODY_Y, pushOut } from '../.checks/skyline-game.js';
import { FreeFlight } from '../.checks/skyline-free.js';
import { CORE, WORLD, DISTRICTS, NEW_DISTRICTS, districtById } from '../.checks/skyline-districts.js';
import { EDGE, FLY, REGION, FULL, regionFor, edgeOf, inRegion, onLand, isWater, edgeKind, edgeWarning } from '../.checks/skyline-world.js';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; };
const I = (o = {}) => ({ ...NONE, ...o });
const air = (g, x, y, z, yaw = 0) => Object.assign(g.hero, { x, y, z, yaw, vx: 0, vy: 0, vz: 0, state: 'fly', t: 0, pad: null, left: null });
const free = (o = {}) => { const g = new FreeFlight({ seed: 4, ...o }); g.gap = 1e9; return g; };

// ---- the numbers and the region ----
ok(EDGE.warn === 40 && EDGE.stop === 30 && EDGE.drift === 4 && EDGE.back === 45, 'the soft edge: warn at 40 m, stop about 30 m out, drift back at 4 m/s, backstop at 45 m');
ok(CORE.x0 === -350 && CORE.x1 === 320 && CORE.z0 === -320 && CORE.z1 === 190, 'the old world is the box it always was');
ok(WORLD.x0 <= -720 && WORLD.x1 >= 1180 && WORLD.z0 <= -600 && WORLD.z1 >= 540, 'WORLD is the finished map\'s bounding box');
const readyNew = DISTRICTS.filter((d) => NEW_DISTRICTS.includes(d.id) && d.ready);
if (!readyNew.length) ok(REGION.length === 1 && REGION[0] === CORE, 'with no new district ready, the region is the old world alone');
for (const d of DISTRICTS) ok(FULL.some((b) => b.x0 <= d.bounds.x0 && b.x1 >= d.bounds.x1 && b.z0 <= d.bounds.z0 && b.z1 >= d.bounds.z1) || inRegion((d.bounds.x0 + d.bounds.x1) / 2, (d.bounds.z0 + d.bounds.z1) / 2, FULL), `${d.name} lies in the finished map`);
for (const d of DISTRICTS) if (d.station) ok(inRegion(d.station.x, d.station.z, FULL), `${d.station.name} is in the finished map`);
ok(FLY.every((f) => f.needs.every((id) => NEW_DISTRICTS.includes(id))), 'each FLY rectangle waits only on new districts');
{ const R = regionFor((id) => id === 'sentosa'); ok(inRegion(-380, 400, R) && !inRegion(600, 100, R), 'Sentosa ready: its island is flyable, East Coast is not yet'); }
// edgeOf against the old world's box alone: inside, outside, along the inward normal
{ const c = edgeOf(0, 0, [CORE]); ok(c.d === 0 && Math.abs(c.inner - Math.min(0 - CORE.x0, CORE.x1, 0 - CORE.z0, CORE.z1)) < 1e-9, 'the middle of the bay: inside, the nearest edge the south one');
  const o = edgeOf(0, CORE.z0 - 12, [CORE]); ok(Math.abs(o.d - 12) < 1e-9 && o.inner === 0 && o.n[1] === 1, '12 m north of the line: 12 m out, inward is south');
  const corner = edgeOf(CORE.x1 + 3, CORE.z1 + 4, [CORE]); ok(Math.abs(corner.d - 5) < 1e-9, 'past a corner: measured to the corner'); }
// no seams inside the finished map: wherever a point is, just past its nearest edge point is outside the union
{ let bad = 0, tried = 0;
  for (let x = WORLD.x0 + 3; x < WORLD.x1; x += 9.7) for (let z = WORLD.z0 + 3; z < WORLD.z1; z += 9.7) {
    if (!inRegion(x, z, FULL)) continue; tried++; const e = edgeOf(x, z, FULL); if (e.inner < 1e-6) continue;
    if (inRegion(e.at[0] - e.n[0] * 0.5, e.at[1] - e.n[1] * 0.5, FULL)) bad++;
  }
  ok(tried > 5000 && bad === 0, `the finished map's outline has no seams inside it (${tried} points, ${bad} bad)`);
  let thin = 0; for (let x = 0; x <= 110; x += 0.37) if (edgeOf(x, -100, FULL).inner < 20) thin++; ok(thin === 0, 'across the city-west and city-east seam (x 55) the edge stays far away'); }

// ---- land and sea ----
ok(onLand(0, -300) && !onLand(0, 300) && onLand(-380, 400), 'the mainland, the Strait, and Sentosa');
ok(isWater(0, 0) && !isWater(-150, -280), 'Marina Bay is water; Bras Basah is not');
ok(edgeKind(0, CORE.z1 - 5, [CORE]) === 'sea' && edgeKind(0, CORE.z0 + 5, [CORE]) === 'haze', 'south of the old world is open sea; north is haze');
ok(edgeWarning(0, 0, [CORE]) === null && edgeWarning(0, CORE.z1 - 30, [CORE]) === 'Open sea ahead: turn back' && edgeWarning(0, CORE.z0 + 10, [CORE]) === 'Haze ahead: turn back', 'the goal line warns within 40 m of the edge, naming what lies past it');

// ---- the soft edge in flight ----
// the north edge above the bay is wherever the region ends (the old world's line, or further north once Little India & Kampong Glam is in)
const NORTH = (() => { let z = CORE.z0; while (inRegion(10, z - 1, REGION) && inRegion(0, z - 1, REGION)) z -= 1; return z; })();
// inside, nothing changes: full speed straight across the middle
{ const g = free(); air(g, 0, 40, 0, Math.PI / 2); const x0 = g.hero.x; for (let k = 0; k < 60; k++) g.step(I({ mx: 1 })); ok(Math.abs((x0 - g.hero.x) - SPEED) < 1e-6, 'well inside, a second\'s flight covers SPEED metres'); }
// holding forward out of the north edge (boosting): slows to a stop about 30 m past it, no turn, no wall
for (const [name, make] of [['Free Flight', () => free()], ['the story', () => { const g = new SkylineGame({ seed: 2 }); g.begin(2, true); g.drones = []; g.spawned = 99; return g; }]]) {
  const g = make(); air(g, 10, 40, NORTH + 20, 0); const yaw = g.hero.yaw; let most = 0, at20 = -1;
  for (let k = 0; k < 60 * 20; k++) { g.step(I({ mx: 1, boost: true })); const d = edgeOf(g.hero.x, g.hero.z).d; most = Math.max(most, d); if (at20 < 0 && d >= 20) at20 = k; }
  ok(most <= EDGE.stop + 2 && most >= 20 && at20 > 0 && g.hero.yaw === yaw, `${name}: holding W out of the north edge stops ${most.toFixed(1)} m past it (never past ${EDGE.stop + 2}), facing the same way`);
  ok(Math.abs(g.hero.x - 10) < 1e-6, `${name}: and nothing pushes the hero sideways`);
  ok(g.edgeWarn === 'Haze ahead: turn back', `${name}: the goal line says "Haze ahead: turn back"`);
  // letting go: drifts all the way back in, at no more than 4 m/s
  let fastest = 0, t = 0; for (; t < 60 * 20 && edgeOf(g.hero.x, g.hero.z).d > 0; t++) { const z0 = g.hero.z; g.step(I()); fastest = Math.max(fastest, (g.hero.z - z0) * 60); }
  ok(edgeOf(g.hero.x, g.hero.z).d === 0 && fastest <= EDGE.drift + 1e-6, `${name}: letting go drifts back inside in ${(t / 60).toFixed(1)} s, never faster than ${EDGE.drift} m/s`);
  // flying back in is never slowed
  air(g, 10, 40, NORTH - 25, Math.PI); const z1 = g.hero.z; g.step(I({ mx: 1 })); ok(Math.abs((g.hero.z - z1) * 60 - SPEED) < 1e-6, `${name}: flying back in from past the edge is full speed`);
  // sliding along the edge while past it: the along-edge part of the keys is kept
  air(g, 10, 40, NORTH - 15, Math.PI / 4); const xs = g.hero.x; for (let k = 0; k < 30; k++) g.step(I({ mx: 1 })); ok(xs - g.hero.x > 5, `${name}: flying along the edge past it still goes along it`);
}
// a dash pointed straight out stops at the backstop
{ const s = { v: 1, spent: 0, owned: { dash: 1 }, trained: ['dash'], paint: 'stock', off: [], story: [], full: false, chapters: [] };
  const g = free({ suit: s }); air(g, 0, 40, NORTH - 29, 0); let most = 0;
  for (let k = 0; k < 600; k++) { g.power = g.powerMax; g.step(I({ mx: 1, dash: k % 20 === 0 })); most = Math.max(most, edgeOf(g.hero.x, g.hero.z).d); }
  ok(most <= EDGE.back + 1e-6 && most > EDGE.stop, `dashing out again and again: never more than ${EDGE.back} m past the edge (${most.toFixed(1)} m)`); }

// ---- the shell: a hollow dome with an oculus and a door ----
{ const S = { k: 'shell', x: 0, z: 0, rx: 20, ry: 14, rz: 20, t: 1.2, hole: 3, door: { yaw: 0, w: 6, h: 6 } }, R = 1.1;
  const at = (x, y, z) => { const p = { x, y, z }; return { hit: pushOut(p, S, R), p }; };
  const out = at(-20.5, 3, 0); ok(out.hit && out.p.x < -20 - 0.6, 'flying into the wall from outside: pushed back out');
  const inn = at(-19.4, 3, 0); ok(inn.hit && inn.p.x > -20 + 0.6, 'and from inside: pushed back in');
  ok(!at(-10, 3, 0).hit && !at(-30, 3, 0).hit, 'clear of the wall inside and out: nothing');
  ok(!at(0, 13.8, 0).hit && !at(1.5, 14.6, 0).hit, 'the oculus at the top is open: fly in or out through it');
  ok(!at(0, 3, 20).hit && !at(2, 4, 19.5).hit, 'the door (facing +z) is open below its lintel');
  ok(at(0, 8, 16.4).hit && at(0, 8, 17.4).hit, 'and above the door is wall');
  ok(at(0, 3, -20).hit, 'the far side, with no door, is wall'); }
console.log(`skyline world: ${n} checks passed`);
