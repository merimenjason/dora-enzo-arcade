// Skyline Guardians: Sentosa's models (packet A-sentosa, art/blender/skyline_sentosa.py). public/art/skyline/sentosa.glb
// decodes and is meshopt-compressed; every node the design's art list names is there at the origin, unturned, within its
// triangle cap (docs/skyline-chapters.md, "Models"), with its -lod1 for the five that have one; the globe's lettered ring
// hangs off the globe on both levels, so the scene can turn it; every material is one of Sentosa's tiles (with its night
// pair and lit map in night/sentosa/), the districts round's shared grass tile, the globe's embedded painting, or a flat
// colour. Against the district's data: every model it names is in the glb, every name in `lods` has its -lod1, and once
// `tex` is filled in it lists exactly the tiles the glb uses. tests/skyline-models.mjs checks the generic part too.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { DISTRICT } from '../.checks/skyline-district-sentosa.js';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; };
const art = (f) => new URL(`../public/art/skyline/${f}`, import.meta.url).pathname;
const b = readFileSync(art('sentosa.glb')); assert.equal(b.toString('latin1', 0, 4), 'glTF', 'sentosa.glb is a glb');
const j = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
ok(j.extensionsUsed?.includes('EXT_meshopt_compression'), 'sentosa.glb is meshopt-compressed');

// node: [LOD0 cap, LOD1 cap or 0 for none] (the design's table; the globe's cap counts its ring)
const CAPS = {
  faber: [2400, 800], vivocity: [1200, 0], 'cable-tower': [1800, 600], 'cable-cabin': [300, 0], imbiah: [2000, 700], 'uss-globe': [4000, 1300],
  hardrock: [900, 0], crockfords: [1100, 0], 'rws-canopy': [600, 0], skywalk: [1600, 550], lifeguard: [200, 0], 'beach-hut': [150, 0],
  'siloso-sand': [300, 0], 'cable-span': [100, 0], cablecar: [300, 0],
};
const byName = Object.fromEntries(j.nodes.map((q, i) => [q.name, i]));
const tris = (i) => { const q = j.nodes[i]; let t = q.mesh === undefined ? 0 : j.meshes[q.mesh].primitives.reduce((s, p) => s + j.accessors[p.indices].count / 3, 0); for (const c of q.children ?? []) t += tris(c); return t; };
const top = new Set(j.scenes[j.scene ?? 0].nodes);
const atOrigin = (q) => !q.rotation && !q.scale && (!q.translation || q.translation.every((v) => Math.abs(v) < 1e-4));
let total = 0;
for (const [nm, [c0, c1]] of Object.entries(CAPS)) {
  for (const [name, cap] of [[nm, c0], ...(c1 ? [[`${nm}-lod1`, c1]] : [])]) {
    const i = byName[name]; ok(i !== undefined, `sentosa.glb#${name} is there`);
    ok(top.has(i) && atOrigin(j.nodes[i]), `${name} is a top node at the origin, unturned`);
    const t = tris(i); ok(t <= cap, `${name}: ${t} of ${cap} triangles`); if (name === nm) total += t;
  }
}
ok(total <= 25000, `Sentosa's LOD0 stays inside the design's estimate (${total} of 25000 triangles; the district cap is 70000)`);
for (const [ring, globe] of [['uss-ring', 'uss-globe'], ['uss-ring-lod1', 'uss-globe-lod1']]) {
  const r = byName[ring], g = byName[globe]; ok(r !== undefined && j.nodes[g].children?.includes(r), `${ring} hangs off ${globe}, so it turns on both levels`);
  const t = j.nodes[r].translation ?? [0, 0, 0]; ok(Math.abs(t[0]) < 1e-4 && Math.abs(t[1] - 9) < 1e-3 && Math.abs(t[2]) < 1e-4 && !j.nodes[r].rotation, `${ring} sits at the globe's middle (y 9), unturned: the scene turns it about y`);
}

// materials
const TILES = ['vivocity', 'hardrock', 'crockfords', 'sand', 'beach-hut', 'cabin-red', 'uss-band'], used = new Set();
for (const mt of j.materials) {
  const nm = mt.name;
  if (nm.startsWith('c-') || nm === 'glass-clear') { ok(mt.pbrMetallicRoughness?.baseColorFactor, `${nm} is a flat colour`); continue; }
  if (nm === 'grass') { ok(existsSync(art('grass.webp')), 'grass is the districts round\'s tile'); continue; }
  if (nm === 'uss-globe') { ok(mt.pbrMetallicRoughness?.baseColorTexture, 'the globe\'s painting is embedded'); ok(existsSync(art('night/sentosa/uss-globe.webp')) && existsSync(art('night/sentosa/uss-globe-lit.webp')), 'the globe has its night pair'); continue; }
  ok(TILES.includes(nm), `${nm} is one of Sentosa's tiles`); used.add(nm);
  ok(!mt.pbrMetallicRoughness?.baseColorTexture, `${nm} carries no image (the scene loads sentosa/${nm}.webp)`);
  for (const f of [`sentosa/${nm}.webp`, `night/sentosa/${nm}.webp`, `night/sentosa/${nm}-lit.webp`]) ok(existsSync(art(f)), `${f} is there`);
}
ok(TILES.every((t) => used.has(t)), 'every Sentosa tile is used by a model');

// against the district's data (lib/skyline-district-sentosa.ts, packet D-sentosa)
const models = [...DISTRICT.landmarks, ...DISTRICT.fillers].map((l) => l.model);
for (const m of models) { ok(m.startsWith('sentosa.glb#'), `${m} is in sentosa.glb`); ok(byName[m.split('#')[1]] !== undefined, `${m} is there`); }
for (const l of DISTRICT.lods) ok(byName[`${l}-lod1`] !== undefined, `${l} (in lods) has its -lod1`);
if (DISTRICT.tex.length) ok([...used].sort().join() === [...DISTRICT.tex].sort().join(), `the district's tex lists exactly the glb's tiles (${[...used].sort().join(', ')})`);
console.log(`skyline models sentosa: ${n} checks pass (${total} triangles at LOD0, ${models.length} models placed by the data${DISTRICT.tex.length ? '' : ', tex not filled in yet'})`);
