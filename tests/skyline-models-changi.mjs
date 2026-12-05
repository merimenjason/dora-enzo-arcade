// Skyline Guardians: Jewel Changi's models (packet A-changi, art/blender/skyline_changi.py). public/art/skyline/changi.glb
// decodes and is meshopt-compressed; every node the design's art list names is there at the origin, unturned, within its
// triangle cap (docs/skyline-chapters.md, "Models"), with its -lod1 for the three that have one; Jewel's glass is as
// big as the engine's shell (the city then draws it in place of the scene's own), its top the oculus's rim;
// the jet's nose runs along +x with its wheels at y 0 (the movers' way: the city's MOVER_NODE draws `plane` from it); every
// material is one of Changi's tiles (with its night pair and lit map in night/changi/), the districts round's shared grass
// tile, or a flat colour. Against the district's data: every model it names is in the glb, every name in `lods` has its
// -lod1, and its `tex` lists exactly the tiles the glb uses. tests/skyline-models.mjs checks the generic part too.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { DISTRICT, JEWEL } from '../.checks/skyline-district-changi.js';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; };
const art = (f) => new URL(`../public/art/skyline/${f}`, import.meta.url).pathname;
const b = readFileSync(art('changi.glb')); assert.equal(b.toString('latin1', 0, 4), 'glTF', 'changi.glb is a glb');
const j = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
ok(j.extensionsUsed?.includes('EXT_meshopt_compression'), 'changi.glb is meshopt-compressed');

// node: [LOD0 cap, LOD1 cap or 0 for none] (the design's table)
const CAPS = {
  jewel: [9000, 3000], vortex: [600, 0], 'forest-valley': [6000, 2000], 'canopy-park': [500, 0], terminal: [1000, 0], tower: [1400, 0],
  skytrain: [300, 0], jet: [1800, 600], 'changi-runway': [400, 0],
};
const byName = Object.fromEntries(j.nodes.map((q, i) => [q.name, i]));
const tris = (i) => { const q = j.nodes[i]; let t = q.mesh === undefined ? 0 : j.meshes[q.mesh].primitives.reduce((s, p) => s + j.accessors[p.indices].count / 3, 0); for (const c of q.children ?? []) t += tris(c); return t; };
const top = new Set(j.scenes[j.scene ?? 0].nodes);
const atOrigin = (q) => !q.rotation && !q.scale && (!q.translation || q.translation.every((v) => Math.abs(v) < 1e-4));
let total = 0;
for (const [nm, [c0, c1]] of Object.entries(CAPS)) {
  for (const [name, cap] of [[nm, c0], ...(c1 ? [[`${nm}-lod1`, c1]] : [])]) {
    const i = byName[name]; ok(i !== undefined, `changi.glb#${name} is there`);
    ok(top.has(i) && atOrigin(j.nodes[i]), `${name} is a top node at the origin, unturned`);
    const t = tris(i); ok(t <= cap, `${name}: ${t} of ${cap} triangles`); if (name === nm) total += t;
  }
}
ok(total <= 30000, `Changi's LOD0 stays inside the design's estimate (${total} of 30000 triangles; the district cap is 70000)`);

// a node's bounds (the meshes' accessor min/max; no node below the top is moved, so these are the model's own)
const bounds = (name) => {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  const walk = (i) => { const q = j.nodes[i]; if (q.mesh !== undefined) for (const p of j.meshes[q.mesh].primitives) { const a = j.accessors[p.attributes.POSITION]; for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], a.min[k]); hi[k] = Math.max(hi[k], a.max[k]); } } for (const c of q.children ?? []) walk(c); };
  walk(byName[name]); return { lo, hi };
};
const near = (a, b, e, m) => ok(Math.abs(a - b) <= e, `${m} (${a.toFixed(2)}, want ${b} +-${e})`);
// Jewel's glass is the engine's shell: as wide, deep and tall as the data's numbers (the granite kerb round its foot stands
// 1.5 m out, the oculus's rim a little proud)
const shell = DISTRICT.landmarks.find((l) => l.id === 'jewel').solids.find((s) => s.k === 'shell');
ok(shell && shell.x === JEWEL.x && shell.z === JEWEL.z, 'the data\'s shell is at JEWEL');
{ const { lo, hi } = bounds('jewel'); near(hi[0], shell.rx + 0.75, 0.9, 'jewel reaches the shell\'s rx east'); near(hi[2], shell.rz + 0.75, 0.9, 'jewel reaches the shell\'s rz south'); ok(hi[1] > shell.ry - 1 && hi[1] < shell.ry + 0.5, `jewel's top (${hi[1].toFixed(1)}) is the oculus's rim, at the shell's crown`); ok(lo[1] > -0.5, 'jewel stands on the ground'); }
// what is inside Jewel stands within its foot (the build asserts every vertex is under the glass too)
for (const [name, off] of [['vortex', [0, 0]], ['forest-valley', [0, 0]], ['forest-valley-lod1', [0, 0]], ['canopy-park', [1085 - JEWEL.x, 20 - JEWEL.z]]]) {
  const { lo, hi } = bounds(name); let worst = 0;
  for (const x of [lo[0], hi[0]]) for (const z of [lo[2], hi[2]]) worst = Math.max(worst, Math.abs(x + off[0]) / shell.rx, Math.abs(z + off[1]) / shell.rz);
  ok(worst < 1, `${name} stands inside Jewel's foot (${worst.toFixed(2)})`);
}
// the deck's top is its origin (the data places it at y 18), the Skytrain's axis is its origin (y 8)
near(bounds('canopy-park').lo[1], -1.2, 0.4, 'canopy-park hangs under its origin, the deck top');
{ const { lo, hi } = bounds('skytrain'); near(hi[2], 36, 0.5, 'skytrain runs 36 m south of its axis'); near(lo[2], -36, 0.5, 'and 36 m north'); ok(hi[1] <= 2.2, 'nothing on the Skytrain stands over its capsule (the token and the cat call)'); }
// the tower: its cab roof at 45 (the pad), the catwalk's railing out at r 8.6 (the cat call)
{ const { hi } = bounds('tower'); near(hi[0], 9, 0.2, 'the tower\'s catwalk reaches r 9'); }
// the jet: nose along +x, wheels on the ground, the fuselage's capsule (axis y 3, r 2.6, 32 m between its ends)
{ const { lo, hi } = bounds('jet'); near(hi[0], 18.6, 0.3, 'the jet\'s nose is at x +18.6'); near(lo[0], -19.6, 0.4, 'its tail fin at x -19.6'); near(lo[1], 0, 0.15, 'its wheels on the ground');
  ok(hi[2] - lo[2] <= 29, `its wings (${(hi[2] - lo[2]).toFixed(1)} m) fit the 30 m between gates`); near(hi[1], 12, 0.3, 'its fin tops out at y 12'); }

// materials
const TILES = ['jewel-glass', 'vortex-water', 'terminal', 'tower', 'jet-sia', 'runway'], used = new Set();
for (const mt of j.materials) {
  const nm = mt.name;
  if (nm.startsWith('c-') || nm === 'glass-clear') { ok(mt.pbrMetallicRoughness?.baseColorFactor, `${nm} is a flat colour`); continue; }
  if (nm === 'grass') { ok(existsSync(art('grass.webp')), 'grass is the districts round\'s tile'); continue; }
  ok(TILES.includes(nm), `${nm} is one of Changi's tiles`); used.add(nm);
  ok(!mt.pbrMetallicRoughness?.baseColorTexture, `${nm} carries no image (the scene loads changi/${nm}.webp)`);
  for (const f of [`changi/${nm}.webp`, `night/changi/${nm}.webp`, `night/changi/${nm}-lit.webp`]) ok(existsSync(art(f)), `${f} is there`);
}
ok(TILES.every((t) => used.has(t)), 'every Changi tile is used by a model');
ok(!j.materials.some((m) => m.name === 'c-jet'), 'no c-jet (the city draws that name as the Merlion\'s see-through water)');

// against the district's data (lib/skyline-district-changi.ts, packet D-changi)
const models = [...DISTRICT.landmarks, ...DISTRICT.fillers].map((l) => l.model);
for (const m of new Set(models)) { ok(m.startsWith('changi.glb#'), `${m} is in changi.glb`); ok(byName[m.split('#')[1]] !== undefined, `${m} is there`); }
for (const l of DISTRICT.lods) ok(byName[`${l}-lod1`] !== undefined, `${l} (in lods) has its -lod1`);
ok(DISTRICT.movers.some((m) => m.kind === 'plane') && byName.jet !== undefined, 'the plane mover has changi.glb#jet (the city\'s MOVER_NODE)');
ok([...used].sort().join() === [...DISTRICT.tex].sort().join(), `the district's tex lists exactly the glb's tiles (${[...used].sort().join(', ')})`);
console.log(`skyline models changi: ${n} checks pass (${total} triangles at LOD0, ${models.length} models placed by the data)`);
