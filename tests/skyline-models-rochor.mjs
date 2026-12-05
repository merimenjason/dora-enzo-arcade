// Skyline Guardians: Little India and Kampong Glam's models (packet A-rochor, art/blender/skyline_rochor.py).
// public/art/skyline/rochor.glb decodes and is meshopt-compressed; every node the design's art list names is there at the
// origin, unturned, within its triangle cap (docs/skyline-chapters.md, "Models"), with its -lod1 for the three that have one;
// the six Haji Lane mural units are there for the rows' looks; every material is one of rochor's tiles (with its night pair
// and lit map in night/rochor/), one of the districts round's shared tiles, an embedded painting, or a flat colour. Against
// the district's data: every rochor.glb model it names is there, `lods` names exactly the nodes with a -lod1, and `tex` lists
// exactly the tiles the glb uses. tests/skyline-models.mjs checks the generic part too.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { DISTRICT } from '../.checks/skyline-district-rochor.js';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; };
const art = (f) => new URL(`../public/art/skyline/${f}`, import.meta.url).pathname;
const b = readFileSync(art('rochor.glb')); assert.equal(b.toString('latin1', 0, 4), 'glTF', 'rochor.glb is a glb');
const j = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
ok(j.extensionsUsed?.includes('EXT_meshopt_compression'), 'rochor.glb is meshopt-compressed');

// node: [LOD0 cap, LOD1 cap or 0 for none] (the design's table; a mural unit is props.glb's shophouse unit with an awning, so its
// cap is that unit's size rather than the table's 90)
const MURALS = ['mural-a', 'mural-b', 'mural-c', 'mural-d', 'mural-e', 'mural-f'];
const CAPS = {
  'sultan-mosque': [15000, 5000], raffles: [1800, 600], 'bugis-junction': [700, 0], tekka: [1200, 0], ihc: [800, 0], 'tan-teng-niah': [1600, 550], heritage: [900, 0],
  ...Object.fromEntries(MURALS.map((m) => [m, [200, 0]])), 'rochor-arch': [800, 0], 'rochor-bunting': [150, 0],
};
const byName = Object.fromEntries(j.nodes.map((q, i) => [q.name, i]));
const tris = (i) => { const q = j.nodes[i]; let t = q.mesh === undefined ? 0 : j.meshes[q.mesh].primitives.reduce((s, p) => s + j.accessors[p.indices].count / 3, 0); for (const c of q.children ?? []) t += tris(c); return t; };
const top = new Set(j.scenes[j.scene ?? 0].nodes);
const atOrigin = (q) => !q.rotation && !q.scale && (!q.translation || q.translation.every((v) => Math.abs(v) < 1e-4));
let total = 0;
for (const [nm, [c0, c1]] of Object.entries(CAPS)) {
  for (const [name, cap] of [[nm, c0], ...(c1 ? [[`${nm}-lod1`, c1]] : [])]) {
    const i = byName[name]; ok(i !== undefined, `rochor.glb#${name} is there`);
    ok(top.has(i) && atOrigin(j.nodes[i]), `${name} is a top node at the origin, unturned`);
    const t = tris(i); ok(t <= cap, `${name}: ${t} of ${cap} triangles`); if (name === nm) total += t;
  }
}
ok(total <= 30000, `rochor's LOD0 stays inside the design's estimate (${total} of 30000 triangles; the district cap is 70000)`);
const lods = j.nodes.filter((q) => q.name.endsWith('-lod1')).map((q) => q.name.slice(0, -5)).sort();
ok(lods.join() === [...DISTRICT.lods].sort().join(), `the glb's far levels are exactly the data's lods (${lods.join(', ')})`);

// materials
const TILES = [...MURALS, 'tekka', 'ihc-lattice', 'tan-teng-niah', 'raffles', 'heritage'], SHARED = ['roof-tile', 'glass-a', 'shophouse-b'], used = new Set();
for (const mt of j.materials) {
  const nm = mt.name;
  if (nm.startsWith('c-') || nm === 'glass-clear') { ok(mt.pbrMetallicRoughness?.baseColorFactor, `${nm} is a flat colour`); continue; }
  if (SHARED.includes(nm)) { ok(existsSync(art(`${nm}.webp`)) && !mt.pbrMetallicRoughness?.baseColorTexture, `${nm} is the districts round's tile`); continue; }
  // (only if a Hunyuan mosque replaces the hand-built one: its own painting comes embedded, as gopuram's does)
  if (nm === 'sultan-mosque') { ok(mt.pbrMetallicRoughness?.baseColorTexture, 'the generated mosque\'s painting is embedded'); continue; }
  ok(TILES.includes(nm), `${nm} is one of rochor's tiles`); used.add(nm);
  ok(!mt.pbrMetallicRoughness?.baseColorTexture, `${nm} carries no image (the scene loads rochor/${nm}.webp)`);
  for (const f of [`rochor/${nm}.webp`, `night/rochor/${nm}.webp`, `night/rochor/${nm}-lit.webp`]) ok(existsSync(art(f)), `${f} is there`);
}
ok(TILES.every((t) => used.has(t)), 'every rochor tile is used by a model');
for (const s of ['glass-a', 'shophouse-b']) ok(existsSync(art(`night/${s}.webp`)) && existsSync(art(`night/${s}-lit.webp`)), `${s} has its night pair`);

// against the district's data (lib/skyline-district-rochor.ts, packet D-rochor)
const models = [...DISTRICT.landmarks, ...DISTRICT.fillers].map((l) => l.model).filter((m) => m.startsWith('rochor.glb#'));
for (const m of models) ok(byName[m.split('#')[1]] !== undefined, `${m} is there`);
const looks = new Set(DISTRICT.rows.flatMap((r) => r.looks).filter((k) => k.startsWith('mural-')));
for (const k of looks) ok(byName[k] !== undefined, `the rows' ${k} look is in rochor.glb`);
ok([...used].sort().join() === [...DISTRICT.tex].sort().join(), `the district's tex lists exactly the glb's tiles (${[...used].sort().join(', ')})`);
console.log(`skyline models rochor: ${n} checks pass (${total} triangles at LOD0, ${models.length} rochor.glb models placed by the data, ${looks.size} mural looks)`);
