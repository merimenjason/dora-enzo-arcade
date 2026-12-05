// Skyline Guardians: Orchard Road's models (packet A-orchard, art/blender/skyline_orchard.py): public/art/skyline/orchard.glb
// decodes, every node the district names is there (and its -lod1 for anything in `lods`), each stays within its triangle
// cap from docs/skyline-chapters.md ("Art list") and its height, every top node is at the origin unturned, and each
// material is a flat colour, an embedded bake, a shared tile, or one of Orchard's tiles with its webp and night pair.
// tests/skyline-models.mjs checks the generic part too (docs/skyline-chapters.md, "P0 contracts").
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { DISTRICT } from '../.checks/skyline-district-orchard.js';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; };
const art = (f) => new URL(`../public/art/skyline/${f}`, import.meta.url).pathname;
const b = readFileSync(art('orchard.glb')); ok(b.toString('latin1', 0, 4) === 'glTF', 'orchard.glb is a glb');
const j = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
ok(j.extensionsUsed?.includes('EXT_meshopt_compression'), 'orchard.glb is meshopt-compressed');
const top = j.scenes[j.scene ?? 0].nodes.map((i) => j.nodes[i]), byName = new Map(top.map((q) => [q.name, q]));
ok(top.every((q) => !q.rotation && !q.scale && (!q.translation || q.translation.every((v) => Math.abs(v) < 1e-4))), 'every top node is at the origin, unturned');
const tris = (q) => q.mesh === undefined ? 0 : j.meshes[q.mesh].primitives.reduce((t, p) => t + j.accessors[p.indices].count / 3, 0);
/** a node's bounds in three.js metres, from its primitives' position accessors */
const bounds = (q) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const p of j.meshes[q.mesh].primitives) { const a = j.accessors[p.attributes.POSITION]; for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], a.min[i]); hi[i] = Math.max(hi[i], a.max[i]); } }
  return { lo, hi }; };
// the design's caps at LOD0 (and LOD1), and how tall each may stand (its solids' top, plus what sits on the roof or
// rises above it: the crown's spires, the star, the cupola, Fort Canning's flagstaff)
const CAP = { 'fort-canning': [1500, 0, 25], istana: [12000, 4000, 24], 'istana-gate': [400, 0, 7.5], 'plaza-sing': [600, 0, 21], mandarin: [900, 0, 54],
  tangs: [10000, 3300, 41], 'ngee-ann': [1400, 0, 41], 'xmas-tree': [3000, 1000, 22.5], wisma: [500, 0, 13], paragon: [500, 0, 25], ion: [4500, 1500, 71],
  newton: [600, 0, 6.5], 'light-arch': [800, 0, 16.5] };
const names = new Set([...DISTRICT.landmarks, ...DISTRICT.fillers].map((l) => l.model.split('#')[1]));
ok([...DISTRICT.landmarks, ...DISTRICT.fillers].every((l) => l.model.startsWith('orchard.glb#')), 'every Orchard model is in orchard.glb');
ok([...names].sort().join() === Object.keys(CAP).sort().join(), `the district names the thirteen models of the art list (${[...names].join(', ')})`);
for (const nm of names) {
  const q = byName.get(nm); ok(q && q.mesh !== undefined, `${nm} is a top node with a mesh`);
  const [cap, cap1, h] = CAP[nm], t = tris(q), { lo, hi } = bounds(q);
  ok(t <= cap, `${nm}: ${t} triangles, within ${cap}`); ok(hi[1] <= h && lo[1] > -0.5, `${nm}: stands from ${lo[1].toFixed(1)} to ${hi[1].toFixed(1)} m (at most ${h})`);
  if (DISTRICT.lods.includes(nm)) {
    const f = byName.get(`${nm}-lod1`), tf = f ? tris(f) : 0;
    ok(f, `${nm}-lod1 is there`); ok(tf <= cap1 && tf <= t * 0.4, `${nm}-lod1: ${tf} triangles, within ${cap1} and about a third of ${t}`);
  } else ok(t <= 1500 && !byName.has(`${nm}-lod1`), `${nm}: no far level, so at most 1,500 triangles (${t})`);
}
ok(DISTRICT.lods.every((l) => names.has(l)), 'every far level is a model the district places');
ok(top.every((q) => names.has(q.name) || (q.name.endsWith('-lod1') && DISTRICT.lods.includes(q.name.slice(0, -5)))), 'nothing else in the glb');
const total = top.reduce((s, q) => s + tris(q), 0); ok(total <= 70000, `the glb stays in its 70k budget (${total})`);
// the light-up arch's legs where the data's leg solids are (9 m either side of the road's middle, along three.js z)
{ const { lo, hi } = bounds(byName.get('light-arch')); ok(Math.abs(lo[2] + 9.8) < 0.5 && Math.abs(hi[2] - 9.8) < 0.5 && hi[0] - lo[0] < 5, `the arch spans z ${lo[2].toFixed(1)} to ${hi[2].toFixed(1)}, flat across the road`); }
// the story props' names stay theirs (tests/skyline-models-kaki.mjs): no Orchard node takes one
const PROPS = ['lantern', 'lantern-hook', 'cooler', 'orchid-crate', 'gift-box', 'basket-ring', 'grove-switch', 'anchor-pin', 'ball-crate', 'match-ball', 'foam-pellet', 'bumboat-tag', 'delivery-drone'];
ok(j.nodes.every((q) => !PROPS.includes(q.name)), 'no node is named like a story prop');
// the materials, and the tiles: each of Orchard's tiles a webp with its night painting and its lit windows
const isWebp = (f) => { const x = readFileSync(f); return x.toString('latin1', 0, 4) === 'RIFF' && x.toString('latin1', 8, 12) === 'WEBP'; };
for (const t of DISTRICT.tex) for (const f of [`orchard/${t}.webp`, `night/orchard/${t}.webp`, `night/orchard/${t}-lit.webp`]) ok(existsSync(art(f)) && isWebp(art(f)), `${f} is a webp`);
const used = new Set();
for (const mt of j.materials) {
  const own = DISTRICT.tex.includes(mt.name); if (own) used.add(mt.name);
  ok(mt.pbrMetallicRoughness?.baseColorTexture || mt.name.startsWith('c-') || mt.name === 'glass-clear' || own || existsSync(art(`${mt.name}.webp`)), `${mt.name} is painted or a flat colour`);
  if (mt.pbrMetallicRoughness?.baseColorTexture) ok(/^(istana|tangs)-paint(-far)?$/.test(mt.name), `${mt.name}: only the generated two carry their own bake`);
}
for (const t of DISTRICT.tex) ok(used.has(t), `the ${t} tile is worn by some model`);
console.log(`skyline models orchard: ${n} checks passed (${total} triangles)`);
