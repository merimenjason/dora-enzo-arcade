// Skyline Guardians: East Coast Park's models (packet A-eastcoast, art/blender/skyline_eastcoast.py). public/art/skyline/eastcoast.glb
// decodes and is meshopt-compressed; every node the design's art list names is there at the origin, unturned, within its
// triangle cap (docs/skyline-chapters.md, "Models"), with the ship's -lod1; every material is one of East Coast's tiles (with
// its night pair and lit map in night/eastcoast/), one of Marina Bay's shared tiles (grass, bark), or a flat colour. Against
// the district's data: every model it names is in the glb, every name in `lods` has its -lod1, `tex` lists exactly the tiles
// the glb uses, each landmark's model, turned by its yaw, covers its solids' footprint (so a ship is not drawn across its
// solids), and the `bike` mover (MOVER_NODE) runs along x. tests/skyline-models.mjs checks the generic part too.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { DISTRICT } from '../.checks/skyline-district-eastcoast.js';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; };
const art = (f) => new URL(`../public/art/skyline/${f}`, import.meta.url).pathname;
const b = readFileSync(art('eastcoast.glb')); assert.equal(b.toString('latin1', 0, 4), 'glTF', 'eastcoast.glb is a glb');
const j = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
ok(j.extensionsUsed?.includes('EXT_meshopt_compression'), 'eastcoast.glb is meshopt-compressed');

// node: [LOD0 cap, LOD1 cap or 0 for none] (the design's table; the extras' caps are this packet's)
const CAPS = {
  'hdb-slab': [300, 0], shelter: [120, 0], jetty: [1400, 0], lagoon: [800, 0], ship: [1500, 500], playtower: [500, 0], bike: [250, 0],
  'eastcoast-casuarina': [200, 0], 'eastcoast-bbq': [60, 0], 'eastcoast-beach': [20, 0],
};
const byName = Object.fromEntries(j.nodes.map((q, i) => [q.name, i]));
const tris = (i) => { const q = j.nodes[i]; let t = q.mesh === undefined ? 0 : j.meshes[q.mesh].primitives.reduce((s, p) => s + j.accessors[p.indices].count / 3, 0); for (const c of q.children ?? []) t += tris(c); return t; };
const top = new Set(j.scenes[j.scene ?? 0].nodes);
const atOrigin = (q) => !q.rotation && !q.scale && (!q.translation || q.translation.every((v) => Math.abs(v) < 1e-4));
let total = 0;
for (const [nm, [c0, c1]] of Object.entries(CAPS)) {
  for (const [name, cap] of [[nm, c0], ...(c1 ? [[`${nm}-lod1`, c1]] : [])]) {
    const i = byName[name]; ok(i !== undefined, `eastcoast.glb#${name} is there`);
    ok(top.has(i) && atOrigin(j.nodes[i]), `${name} is a top node at the origin, unturned`);
    const t = tris(i); ok(t <= cap, `${name}: ${t} of ${cap} triangles`); if (name === nm) total += t;
  }
}
ok(total <= 15000, `East Coast's LOD0 stays inside the design's estimate (${total} of 15000 triangles; the district cap is 70000)`);

// materials
const TILES = ['hdb-slab', 'casuarina', 'ship-hull', 'containers', 'jetty-deck'], SHARED = ['grass', 'bark'], used = new Set();
for (const mt of j.materials) {
  const nm = mt.name;
  if (nm.startsWith('c-')) { ok(mt.pbrMetallicRoughness?.baseColorFactor, `${nm} is a flat colour`); continue; }
  if (SHARED.includes(nm)) { ok(existsSync(art(`${nm}.webp`)), `${nm} is Marina Bay's tile`); continue; }
  ok(TILES.includes(nm), `${nm} is one of East Coast's tiles`); used.add(nm);
  ok(!mt.pbrMetallicRoughness?.baseColorTexture, `${nm} carries no image (the scene loads eastcoast/${nm}.webp)`);
  for (const f of [`eastcoast/${nm}.webp`, `night/eastcoast/${nm}.webp`, `night/eastcoast/${nm}-lit.webp`]) ok(existsSync(art(f)), `${f} is there`);
}
ok(TILES.every((t) => used.has(t)), 'every East Coast tile is used by a model');

// against the district's data (lib/skyline-district-eastcoast.ts, packet D-eastcoast)
const models = [...DISTRICT.landmarks, ...DISTRICT.fillers].map((l) => l.model);
for (const m of models) { ok(m.startsWith('eastcoast.glb#'), `${m} is in eastcoast.glb`); ok(byName[m.split('#')[1]] !== undefined, `${m} is there`); }
for (const l of DISTRICT.lods) ok(byName[`${l}-lod1`] !== undefined, `${l} (in lods) has its -lod1`);
ok([...used].sort().join() === [...DISTRICT.tex].sort().join(), `the district's tex lists exactly the glb's tiles (${[...used].sort().join(', ')})`);

// each node's bounds (three.js x, y, z), from its meshes' POSITION min and max
const bounds = (i) => {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], q = j.nodes[i];
  for (const p of q.mesh === undefined ? [] : j.meshes[q.mesh].primitives) { const a = j.accessors[p.attributes.POSITION]; for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], a.min[k]); hi[k] = Math.max(hi[k], a.max[k]); } }
  return { lo, hi };
};
// the model turned by the landmark's yaw (rotation.y, as the city places it) against its solids' footprint and top. The slack is
// what the model has outside its solids on purpose: the ship's bridge wings (to 8 m), the jetty's ramp up the beach (6 m), the
// play tower's sandpit and slide
const SLACK = { ship: 2.2, jetty: 6.5, playtower: 4.2 };
for (const l of DISTRICT.landmarks) {
  const nm = l.model.split('#')[1], { lo, hi } = bounds(byName[nm]), c = Math.cos(l.yaw), s = Math.sin(l.yaw), xs = [], zs = [];
  for (const x of [lo[0], hi[0]]) for (const z of [lo[2], hi[2]]) { xs.push(l.x + x * c + z * s); zs.push(l.z - x * s + z * c); }
  const sol = l.solids.map((d) => d.k === 'box' ? d : { x0: d.x - d.r, x1: d.x + d.r, z0: d.z - d.r, z1: d.z + d.r, y1: d.y1 });
  const sx0 = Math.min(...sol.map((d) => d.x0)), sx1 = Math.max(...sol.map((d) => d.x1)), sz0 = Math.min(...sol.map((d) => d.z0)), sz1 = Math.max(...sol.map((d) => d.z1)), sy = Math.max(...sol.map((d) => d.y1));
  const k = SLACK[nm] ?? 1.2, gap = Math.max(...[Math.min(...xs) - sx0, Math.max(...xs) - sx1, Math.min(...zs) - sz0, Math.max(...zs) - sz1].map(Math.abs));
  ok(gap <= k, `${l.id}: ${nm} at yaw ${l.yaw.toFixed(2)} covers its solids (off by ${gap.toFixed(2)} m at most, slack ${k})`);
  ok(hi[1] >= sy - 0.3 && hi[1] <= sy + 6, `${l.id}: ${nm} stands ${hi[1].toFixed(1)} high against its solids' ${sy}`);
}
{ const { lo, hi } = bounds(byName.bike); ok(hi[0] - lo[0] > 1.5 * (hi[2] - lo[2]) && Math.abs(lo[1]) < 0.05, `bike runs along x, on the ground (${(hi[0] - lo[0]).toFixed(2)} long, ${(hi[2] - lo[2]).toFixed(2)} wide)`); }
ok(DISTRICT.movers.some((m) => m.kind === 'bike'), 'the district has its bike movers (drawn from eastcoast.glb#bike)');
console.log(`skyline models eastcoast: ${n} checks pass (${total} triangles at LOD0, ${models.length} models placed by the data)`);
