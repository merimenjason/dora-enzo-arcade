// Skyline Guardians: Jewel Changi's own layout checks (packet D-changi). tests/skyline.mjs already runs the generic ones over
// every district in play; this file runs them, and more, over Jewel Changi while it is still `ready: false`, by turning it on
// in this process only (before the engine loads, so Free Flight's lists are built with it). Checks: the model and tile
// names match the design's node-name list (the art packet builds to it); no solid overlaps another; pads stand on roofs;
// hoops are 6 m clear; tokens are in open air; every spot is within 80 m of a call or a loop; the station is on land, away
// from the soft edge, and a hero can land on it; the old lists and the story's fingerprints are unchanged; the tokens save
// under TOKEN_BASE; and the human-delay bots clear the course and every kind of event here. Runs against .checks/.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { DISTRICT as D } from '../.checks/skyline-district-changi.js';
const ID = 'changi';
// the design's node names (docs/skyline-chapters.md, "Models"), the ones with a -lod1, and its tiles
const NODES = ['jewel', 'vortex', 'forest-valley', 'canopy-park', 'terminal', 'tower', 'skytrain', 'jet', 'changi-runway'];
const LOD1 = ['jewel', 'forest-valley', 'jet'];
const TILES = ['jewel-glass', 'vortex-water', 'terminal', 'tower', 'jet-sia', 'runway'];
/** nodes no landmark places: the scene draws them */
const UNPLACED = {};
/** props.glb nodes it may reuse */
const PROPS = [];
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; };
const I = (o = {}) => ({ ...NONE, ...o });
const hash = (v) => createHash('sha256').update(JSON.stringify(v, (k, x) => typeof x === 'number' ? Math.round(x * 1e6) / 1e6 : x)).digest('hex').slice(0, 16);

// ---- the data, as shipped (not in play) ----
ok(D.id === ID && D.ready === true, `${D.name} is in play (ready: true, switched on by packet I)`);
const placed = [...D.landmarks, ...D.fillers];
ok(new Set(placed.map((l) => l.id)).size === placed.length, 'every landmark and filler has its own id');
for (const l of placed) { const [f, nd] = l.model.split('#'); ok(f === `${ID}.glb` ? NODES.includes(nd) : PROPS.includes(l.model), `${l.name}: ${l.model} is a node in the design's list`); }
for (const nd of NODES) ok(UNPLACED[nd] || placed.some((l) => l.model === `${ID}.glb#${nd}`), `${ID}.glb#${nd} is placed${UNPLACED[nd] ? ` (by ${UNPLACED[nd]})` : ''}`);
ok([...D.lods].sort().join() === [...LOD1].sort().join(), `far levels (-lod1) for ${D.lods.join(', ')}, as the design lists`);
ok([...D.tex].sort().join() === [...TILES].sort().join(), `its tiles: ${D.tex.join(', ')}`);
ok(D.collectibles.length === 10 && D.course.length >= 6 && D.pads.length >= 2, `ten tokens, ${D.course.length} hoops, ${D.pads.length} rooftops`);
ok(D.station && D.station.y === 4 && D.station.r === 5 && D.station.line && !D.pads.some((p) => p.id === D.station.id), `${D.station.name}: a canopy pad (y 4, r 5), not also a rooftop`);
ok(D.free && D.free.course && D.free.cat.length >= 1 && D.free.kite.length >= 1 && D.free.fall.length >= 1, 'it has its calls and its course name');
ok(D.cells.length >= 1 && D.cells.every((c) => c.x0 >= D.bounds.x0 && c.x1 <= D.bounds.x1 && c.z0 >= D.bounds.z0 && c.z1 <= D.bounds.z1), 'culling cells inside its bounds');

// ---- in play: turned on in this process only, before the engine and Free Flight build their lists ----
D.ready = true;
const { DISTRICTS, TOKEN_BASE, districtAt, rowSolid } = await import('../.checks/skyline-districts.js');
const { SkylineGame, NONE, TPS, BODY_Y, insideSolid, pushOut, PADS } = await import('../.checks/skyline-game.js');
const { FreeFlight, FREE_PADS, FREE_SOLIDS, SITES, LOOPS, TOKENS, TOKEN_KEYS, COURSES, STALLS } = await import('../.checks/skyline-free.js');
const { REGION, FULL, EDGE, inRegion, edgeOf, onLand } = await import('../.checks/skyline-world.js');
const { stationSolid } = await import('../.checks/skyline-mrt.js');
const { MINDS, makeBot, playFree } = await import('../.checks/skyline-ai.js');
const key = (s) => JSON.stringify(s);
const stallBox = (s) => ({ k: 'box', x0: s.x0, x1: s.x1, y0: 0, y1: s.h, z0: s.z0, z1: s.z1 });
const mineSolids = [...D.landmarks.flatMap((l) => l.solids), ...D.fillers.flatMap((l) => l.solids), ...D.rows.map(rowSolid), ...D.free.stalls.filter((s) => s.build).map(stallBox)];
const mineKeys = new Set(mineSolids.map(key)), OLD = FREE_SOLIDS.filter((s) => !mineKeys.has(key(s)));
ok(mineSolids.every((s) => FREE_SOLIDS.some((q) => key(q) === key(s))), "in play, its solids are Free Flight's");
const clear = (x, y, z, R) => !insideSolid(x, y, z, R, FREE_SOLIDS);
ok(inRegion((D.bounds.x0 + D.bounds.x1) / 2, (D.bounds.z0 + D.bounds.z1) / 2, REGION), 'its ground is flyable');

// Jewel's shell: the door on the west (towards the station) is open, the glass elsewhere is not, and the oculus is open
{ const J = D.landmarks.find((l) => l.id === 'jewel').solids[0], hit = (x, y, z) => pushOut({ x, y, z }, J, 1.1);
  ok(J.k === 'shell' && J.door && !hit(J.x - J.rx, 5, J.z) && hit(J.x + J.rx, 5, J.z) && hit(J.x - J.rx * Math.cos(0.5), 5, J.z + J.rz * Math.sin(0.5)) && hit(J.x, 5, J.z - J.rz),
    'Jewel: the door is on its west side, facing the station, and the glass holds elsewhere');
  ok(!hit(J.x, J.ry, J.z) && !hit(J.x + J.hole - 3, J.ry - 0.5, J.z), 'and the oculus is open'); }
// no overlaps: its bounds with the other districts', and every solid with every other one (its own, the city's, the station)
for (const o of DISTRICTS) if (o !== D) ok(!(D.bounds.x0 < o.bounds.x1 && o.bounds.x0 < D.bounds.x1 && D.bounds.z0 < o.bounds.z1 && o.bounds.z0 < D.bounds.z1), `its bounds stay off ${o.name}'s`);
const inside = (s, x, y, z) => pushOut({ x, y, z }, s, 0.01);
const ext = (s) => s.k === 'box' ? [s.x0, s.x1, s.y0, s.y1, s.z0, s.z1] : s.k === 'cyl' ? [s.x - s.r, s.x + s.r, s.y0, s.y1, s.z - s.r, s.z + s.r]
  : s.k === 'dome' ? [s.x - s.rx, s.x + s.rx, 0, s.ry, s.z - s.rz, s.z + s.rz] : s.k === 'shell' ? [s.x - s.rx - s.t, s.x + s.rx + s.t, 0, s.ry + s.t, s.z - s.rz - s.t, s.z + s.rz + s.t]
  : [Math.min(s.a[0], s.b[0]) - s.r, Math.max(s.a[0], s.b[0]) + s.r, Math.min(s.a[1], s.b[1]) - s.r, Math.max(s.a[1], s.b[1]) + s.r, Math.min(s.a[2], s.b[2]) - s.r, Math.max(s.a[2], s.b[2]) + s.r];
/** points inside a solid, on a grid of at most 14 a side (a hair in from its faces) */
const samples = (s) => { const [x0, x1, y0, y1, z0, z1] = ext(s), N = 14, out = [], st = (a, b) => Array.from({ length: N + 1 }, (_, i) => a + 0.06 + (b - a - 0.12) * i / N);
  for (const x of st(x0, x1)) for (const y of st(y0, y1)) for (const z of st(z0, z1)) if (inside(s, x, y, z)) out.push([x, y, z]); return out; };
const groups = [...placed.map((l) => ({ name: l.name, solids: l.solids })), ...D.rows.map((r, i) => ({ name: `row ${i}`, solids: [rowSolid(r)] })),
  { name: D.station.name, solids: [stationSolid(D.station)] }];
const hitIn = (pts, S) => pts.find(([x, y, z]) => S.some((s) => inside(s, x, y, z)));
for (const [i, a] of groups.entries()) {
  const pts = a.solids.flatMap(samples), others = [...groups.filter((_, j) => j !== i).flatMap((g) => g.solids), ...OLD], h = hitIn(pts, others);
  ok(!h, `${a.name} overlaps nothing${h ? ` (at ${h.map((v) => v.toFixed(1))})` : ''}`);
}

// pads stand on roofs: clear to stand on, with a solid just under them; every pad id its own across the whole city
const allIds = [...PADS, ...FREE_PADS, ...DISTRICTS.flatMap((d) => [...d.pads, ...(d.station ? [d.station] : [])])].map((p) => p.id);
for (const p of D.pads) {
  ok(clear(p.x, p.y + BODY_Y, p.z, 1.0) && insideSolid(p.x, p.y - 0.15, p.z, 0.05, FREE_SOLIDS), `${p.name}: stands on its roof, clear to land on`);
  ok(FREE_PADS.includes(p) || FREE_PADS.some((q) => q.id === p.id), `${p.name} is a Free Flight rooftop`);
}
ok(new Set(allIds).size === new Set([...PADS, ...FREE_PADS].map((p) => p.id)).size + DISTRICTS.filter((d) => !d.ready).reduce((a, d) => a + d.pads.length, 0) + DISTRICTS.filter((d) => d.station).length, 'every pad and station id is its own, city-wide');

// hoops: 6 m clear of every solid, in the flyable region
const ringClear = (x, y, z) => clear(x, y, z, 6);
for (const [i, [x, y, z]] of D.course.entries()) ok(ringClear(x, y, z) && inRegion(x, z, REGION) && y >= 6, `hoop ${i + 1} (${x}, ${y}, ${z}) is 6 m clear of every solid`);
// tokens: in open air, at least eight in its own bounds, saved as TOKEN_BASE onwards
for (const [x, y, z] of D.collectibles) ok(clear(x, y, z, 1.2) && inRegion(x, z, REGION), `token at ${x}, ${y}, ${z} is in open air`);
ok(D.collectibles.filter(([x, , z]) => districtAt(x, z) === ID).length >= 8, 'at least eight tokens lie in its bounds');
{ const i0 = TOKENS.indexOf(D.collectibles[0]); ok(i0 === TOKEN_BASE[ID] && D.collectibles.every((t, i) => TOKENS[i0 + i] === t && TOKEN_KEYS[i0 + i] === TOKEN_BASE[ID] + i), `its ten tokens save as ${TOKEN_BASE[ID]} onwards`); }
// calls: in open air, a pad within 70 m to carry to; loops in open air; its stall
const F = D.free;
for (const k of ['cat', 'kite', 'fall']) for (const [x, y, z, w] of F[k]) {
  ok(clear(x, y, z, 1.0), `${k} at ${w} is in open air`);
  ok(Math.min(...FREE_PADS.map((p) => Math.hypot(p.x - x, p.z - z))) < 70, `${k} at ${w}: a pad within 70 m`);
  ok(SITES[k].some((s) => s[3] === w && s[0] === x), `${k} at ${w} is a Free Flight call`);
}
ok(['cat', 'kite', 'fall'].every((k) => F[k].some(([x, , z]) => districtAt(x, z) === ID)), 'a cat, a kite and a fall in its own bounds');
for (const [x, y, z] of F.loops) ok(clear(x, y, z, 3) && inRegion(x, z, REGION) && LOOPS.some((l) => l[0] === x && l[2] === z), `the drone loop at ${x}, ${z} is open air`);
for (const s of F.stalls) { ok(STALLS.includes(s) && (s.build ? !hitIn(samples(stallBox(s)), [...OLD, ...mineSolids.filter((q) => key(q) !== key(stallBox(s)))]) : insideSolid((s.x0 + s.x1) / 2, s.h - 0.5, (s.z0 + s.z1) / 2, 0.05, FREE_SOLIDS)), `${s.name}: a hawker stall (${s.build ? 'its own stall row, on clear ground' : 'the building itself'})`); }
// the sweep: from anywhere over it, a call site or a loop within 80 m
{ const pts = [...SITES.cat, ...SITES.kite, ...SITES.fall, ...LOOPS]; let worst = 0, at = null;
  for (let x = D.bounds.x0; x <= D.bounds.x1; x += 10) for (let z = D.bounds.z0; z <= D.bounds.z1; z += 10) { const d = Math.min(...pts.map((p) => Math.hypot(p[0] - x, p[2] - z))); if (d > worst) { worst = d; at = [x, z]; } }
  ok(worst <= 80, `a call or a loop within 80 m everywhere over it (worst ${worst.toFixed(0)} m at ${at})`); }

// the station: on land, inside the flyable region, away from the soft edge, its canopy clear, and a hero can land on it
{ const s = D.station, onlyThis = edgeOf(s.x, s.z, REGION).inner, full = edgeOf(s.x, s.z, FULL).inner;
  ok(onLand(s.x, s.z) && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dz]) => onLand(s.x + dx * (s.r - 0.5), s.z + dz * (s.r - 0.5))), `${s.name} stands on land (its canopy may reach the sea wall)`);
  ok(inRegion(s.x, s.z, REGION) && full >= EDGE.warn, `and in the finished map it is ${full.toFixed(0)} m inside the soft edge (${onlyThis.toFixed(0)} m with only ${D.name} added to the old world)`);
  const g = new FreeFlight({ seed: 1, mrt: true }); g.gap = 1e9;
  ok(clear(s.x, s.y + BODY_Y, s.z, 1.0) && !insideSolid(s.x, s.y + BODY_Y, s.z, 1.0, g.solids), 'its pad is clear to stand on');
  const [gx, gy, gz] = D.gate; ok(clear(gx, gy + BODY_Y, gz, 1.1) && inRegion(gx, gz, REGION), 'its gate is in open air');
  Object.assign(g.hero, { x: s.x + 6, y: s.y + 10, z: s.z - 4, state: 'fly', pad: null, left: null }); const ev = [];
  for (let k = 0; k < 60 * 20 && g.hero.state !== 'stand'; k++) { const h = g.hero, d = Math.hypot(s.x - h.x, s.z - h.z); ev.push(...g.step(I(d > 1.5 ? { mx: 1, down: h.y > s.y + 3, look: 0 } : { down: true }))); if (d > 1.5) h.yaw = Math.atan2(-(s.x - h.x), -(s.z - h.z)); }
  ok(g.hero.pad === s.id && ev.some((e) => e.k === 'ride' && e.phase === 'open' && e.at === s.id) && g.save.stations.includes(s.id), `landing on ${s.name} opens the ride card`); }

// the old lists, as pinned in tests/skyline.mjs, and the story's fingerprints (tests/skyline-print.mjs), are unchanged
ok(hash(TOKENS.slice(0, 70)) === '68b41cbda8f47cf9' && hash(FREE_PADS.slice(0, 26)) === '0dc4ee926bc2ddc0' && hash(LOOPS.slice(0, 19)) === '3311d21c1793ebc8' && hash(STALLS.slice(0, 5)) === '894571f7d8797c9c' && hash(COURSES.slice(0, 8)) === '839c51d022d4c137', 'the first districts\' tokens, pads, loops, stalls and courses are as they were');
{ const f = (v) => Math.round(v * 1000);
  const story = (m, seed, assist) => { const h = createHash('sha256'), g = new SkylineGame({ seed, assist }), bot = makeBot(m, seed);
    while (!g.won && g.t < 1500 * TPS) { const ev = g.failed ? (g.failT > 60 ? (g.retry(), []) : g.step(NONE)) : g.step(bot(g)), o = g.hero; h.update(`${g.t}|${f(o.x)},${f(o.y)},${f(o.z)},${f(o.yaw)}|${g.hp}|${g.stage}|${g.drones.length}|${ev.map((e) => e.k).join(',')};`); }
    return h.digest('hex').slice(0, 16); };
  ok(story(MINDS.casual, 1, true) === '915e4c7e98f01cbf' && story(MINDS.steady, 2, false) === '8b9dfda2e35c2fe1', 'with it in play, the story plays tick for tick as before'); }

// a token here picked up in Free Flight saves under its own key
{ const g = new FreeFlight({ seed: 1 }); g.gap = 1e9; const [x, y, z] = D.collectibles[3]; Object.assign(g.hero, { x, y: y - BODY_Y, z, state: 'fly', pad: null, left: null });
  const ev = g.step(I()); ok(ev.some((e) => e.k === 'token') && g.save.tokens.includes(TOKEN_BASE[ID] + 3), `a token picked up here saves as ${TOKEN_BASE[ID] + 3}`); }

// the human-delay bots: the course from a run-up, with help on and off, and its par; every kind of event called here
{ const c = COURSES.find((q) => q.id === ID); ok(c && c.name === F.course.name && c.par === F.course.par && c.hoops === D.course, `the "${F.course.name}" course is in Free Flight`);
  const off = [];
  for (const assist of [true, false]) for (const [k, m] of Object.entries(MINDS)) for (const seed of [1, 2]) {
    const g = new FreeFlight({ seed, assist }); const [x, y, z] = c.hoops[0], [x2, , z2] = c.hoops[1]; g.step(NONE); g.event = null; g.drones = []; g.gap = 1e9; g.guide = c.id;
    const L = Math.hypot(x2 - x, z2 - z); Object.assign(g.hero, { x: x - (x2 - x) / L * 40, y, z: z - (z2 - z) / L * 40, yaw: Math.atan2(-(x2 - x), -(z2 - z)), state: 'fly', pad: null, left: null });
    const out = playFree(m, g, seed, (_, ev) => ev.some((q) => q.k === 'finish' || q.k === 'quit'), 120), fin = out.events.find((q) => q.k === 'finish');
    ok(fin, `${k} (help ${assist ? 'on' : 'off'}, seed ${seed}) flies the ${c.name}${fin ? ` in ${(fin.ticks / TPS).toFixed(1)} s` : ''}`);
    if (!assist && k === 'casual' && fin) off.push(fin.ticks / TPS);
  }
  const avg = off.reduce((a, b) => a + b, 0) / off.length; ok(Math.abs(c.par - 1.2 * avg) <= 2.5, `par ${c.par} s is about 1.2 times the casual bot's help-off time (${avg.toFixed(1)} s)`); }
// every kind of event, from anywhere over it, as tests/skyline-bot.mjs does once it is live (seeds 1 to 4 here, 15 there)
{ const { rng } = await import('../.checks/skyline-game.js'); const { EVENT_KINDS } = await import('../.checks/skyline-free.js'); const B = D.bounds;
  for (const assist of [true, false]) for (const [k, m] of Object.entries(MINDS)) for (const kind of EVENT_KINDS) for (let s = 1; s <= 4; s++) {
    const r = rng(s * 17 + 3), g = new FreeFlight({ seed: s, assist }); g.step(NONE); let x, y, z;
    do { x = B.x0 + 10 + r() * (B.x1 - B.x0 - 20); y = 10 + r() * 50; z = B.z0 + 10 + r() * (B.z1 - B.z0 - 20); } while (insideSolid(x, y + 1, z, 1.5, g.solids));
    Object.assign(g.hero, { x, y, z, yaw: r() * 6.28, state: 'fly', pad: null, left: null }); g.drones = []; g.event = null; g.gap = 1e9;
    const e = g.spawn(kind), out = playFree(m, g, s, (_, ev) => ev.some((q) => q.k === 'done' || q.k === 'missed'), 120);
    ok(out.ok && out.events.some((q) => q.k === 'done' && q.kind === kind) && out.ticks <= 60 * TPS, `${k} (help ${assist ? 'on' : 'off'}, seed ${s}) clears the ${kind} event at ${e.where} in ${(out.ticks / TPS).toFixed(0)} s`);
  } }
// all five new districts in play at once (packet I's end state), in a child process so this one's lists stay as they are:
// every pad and station id its own, no solid of one district inside another's, every token key from 70 to 119 once
{ const { execFileSync } = await import('node:child_process');
  const code = `
    const ids = ['sentosa', 'orchard', 'rochor', 'eastcoast', 'changi'];
    for (const id of ids) (await import('./.checks/skyline-district-' + id + '.js')).DISTRICT.ready = true;
    const { DISTRICTS, rowSolid, solidsOfDistrict } = await import('./.checks/skyline-districts.js');
    const { pushOut, PADS } = await import('./.checks/skyline-game.js');
    const { FREE_PADS, TOKEN_KEYS } = await import('./.checks/skyline-free.js');
    const { REGION, FULL } = await import('./.checks/skyline-world.js');
    const out = [];
    const all = [...PADS.map((p) => p.id), ...FREE_PADS.map((p) => p.id), ...DISTRICTS.filter((d) => d.station).map((d) => d.station.id)];
    const seen = new Set(PADS.map((p) => p.id)); const dup = [...FREE_PADS.map((p) => p.id), ...DISTRICTS.filter((d) => d.station).map((d) => d.station.id)].filter((id) => !PADS.some((p) => p.id === id) && (seen.has(id) || !seen.add(id)));
    if (dup.length) out.push('pad ids used twice: ' + dup.join());
    const keys = TOKEN_KEYS.slice(70); if (keys.join() !== Array.from({ length: 50 }, (_, i) => 70 + i).join()) out.push('token keys ' + keys.join());
    if (REGION.length !== FULL.length) out.push('the region is not the full map');
    const ext = (s) => s.k === 'box' ? [s.x0, s.x1, s.z0, s.z1] : s.k === 'cyl' ? [s.x - s.r, s.x + s.r, s.z - s.r, s.z + s.r] : s.k === 'dome' || s.k === 'shell' ? [s.x - s.rx - 1, s.x + s.rx + 1, s.z - s.rz - 1, s.z + s.rz + 1]
      : [Math.min(s.a[0], s.b[0]) - s.r, Math.max(s.a[0], s.b[0]) + s.r, Math.min(s.a[2], s.b[2]) - s.r, Math.max(s.a[2], s.b[2]) + s.r];
    const mine = DISTRICTS.slice(5).map((d) => ({ id: d.id, S: solidsOfDistrict(d) })), others = (id) => DISTRICTS.filter((d) => d.id !== id).flatMap(solidsOfDistrict);
    for (const { id, S } of mine) { const O = others(id);
      for (const s of S) { const [x0, x1, z0, z1] = ext(s), near = O.filter((o) => { const [a0, a1, b0, b1] = ext(o); return a0 < x1 && x0 < a1 && b0 < z1 && z0 < b1; }); if (!near.length) continue;
        for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) for (let k = 0; k <= 10; k++) { const x = x0 + (x1 - x0) * i / 10, y = 60 * k / 10, z = z0 + (z1 - z0) * j / 10;
          if (pushOut({ x, y, z }, s, 0.01) && near.some((o) => pushOut({ x, y, z }, o, 0.01))) { out.push(id + ' overlaps another district at ' + [x, y, z].map((v) => v.toFixed(0))); i = j = k = 99; } } } }
    console.log(JSON.stringify(out));`;
  const res = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', code], { cwd: new URL('..', import.meta.url), encoding: 'utf8' }).trim().split('\n').pop());
  ok(res.length === 0, `all five in play at once: pad ids unique, no district's solids inside another's, token keys 70 to 119${res.length ? ': ' + res.join('; ') : ''}`); }
console.log(`skyline district ${ID}: ${n} checks passed`);
