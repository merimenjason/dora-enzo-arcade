// Skyline Guardians models: Dora and Enzo's hover-suit rigs (v2, with the wide pack trim), the SwarmCo drone, the
// crane-mech and the five districts' glbs. Fails when a bone
// carries no skin (a model that looks right standing still and never moves), when a clip the game plays is missing, when
// two hero clips are the same motion, or when the arms sit still in the clips that are about the arms.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { HERO_CLIPS, DRONE_CLIPS, BOSS_CLIPS } from '../.checks/skyline-game.js';
import { DISTRICTS } from '../.checks/skyline-districts.js';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; };
function load(file) {
  const b = readFileSync(file); assert.equal(b.toString('latin1', 0, 4), 'glTF', `${file} is a glb`);
  const jl = b.readUInt32LE(12), j = JSON.parse(b.toString('utf8', 20, 20 + jl)), bin = b.subarray(20 + jl + 8);
  const read = (i) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], n = { 5121: 1, 5123: 2, 5126: 4 }[a.componentType], out = [];
    assert.ok(!v.extensions, 'stored uncompressed'); const st = v.byteStride ?? n * size, o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    for (let k = 0; k < a.count; k++) for (let c = 0; c < size; c++) { const p = o + k * st + c * n; out.push(n === 1 ? (a.normalized ? bin[p] / 255 : bin[p]) : n === 2 ? (a.normalized ? bin.readUInt16LE(p) / 65535 : bin.readUInt16LE(p)) : bin.readFloatLE(p)); }
    return out;
  };
  return { j, read };
}
/** the skin weight on each joint, summed over every vertex */
function weights({ j, read }) {
  const sum = {}; let total = 0, joints = new Set();
  for (const nd of j.nodes) {
    if (nd.mesh === undefined || nd.skin === undefined) continue; const names = j.skins[nd.skin].joints.map((x) => j.nodes[x].name); names.forEach((x) => joints.add(x));
    for (const p of j.meshes[nd.mesh].primitives) { const J = read(p.attributes.JOINTS_0), W = read(p.attributes.WEIGHTS_0); W.forEach((w, k) => { if (w > 0) { sum[names[J[k]]] = (sum[names[J[k]]] ?? 0) + w; total += w; } }); }
  }
  return { sum, total, joints: [...joints] };
}
/** each clip as joint -> rotation keys (quaternions) and translation keys */
function clips({ j, read }) {
  const out = {};
  for (const a of j.animations) {
    const c = (out[a.name] = {});
    for (const ch of a.channels) { const nm = j.nodes[ch.target.node].name, s = a.samplers[ch.sampler], v = read(s.output), w = ch.target.path === 'rotation' ? 4 : ch.target.path === 'translation' ? 3 : 0; if (!w) continue; const keys = []; for (let k = 0; k < v.length; k += w) keys.push(v.slice(k, k + w)); (c[nm] ??= {})[ch.target.path] = keys; }
  }
  return out;
}
const ang = (p, q) => 2 * Math.acos(Math.min(1, Math.abs(p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3])));
const mean = (keys) => { const m = [0, 0, 0, 0]; for (const k of keys) { const s = Math.sign(k[0] * keys[0][0] + k[1] * keys[0][1] + k[2] * keys[0][2] + k[3] * keys[0][3]) || 1; for (let i = 0; i < 4; i++) m[i] += k[i] * s; } const L = Math.hypot(...m); return m.map((x) => x / L); };
const spread = (keys) => Math.max(...keys.map((k) => ang(k, keys[0])));
const deg = (r) => Math.round(r * 180 / Math.PI);
/** how far apart two clips are: the biggest gap between any joint's average pose, or in how much it moves */
function gap(a, b) {
  let g = 0;
  for (const nm of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const ra = a[nm]?.rotation, rb = b[nm]?.rotation; if (ra && rb) g = Math.max(g, ang(mean(ra), mean(rb)), Math.abs(spread(ra) - spread(rb)));
    const ta = a[nm]?.translation, tb = b[nm]?.translation; if (ta && tb) { const ma = ta.reduce((s, k) => s + k[2] + k[1], 0) / ta.length, mb = tb.reduce((s, k) => s + k[2] + k[1], 0) / tb.length; g = Math.max(g, Math.abs(ma - mb) * 2); }
  }
  return g;
}
const art = (f) => new URL(`../public/art/skyline/${f}`, import.meta.url).pathname;

for (const who of ['dora', 'enzo']) {
  const m = load(art(`${who}-v2.glb`)), { sum, total, joints } = weights(m), cl = clips(m);
  for (const b of ['body', 'head', 'arm.L', 'arm.R', 'leg.L', 'leg.R', 'ear.L', 'ear.R', 'tail']) ok(joints.includes(b) && (sum[b] ?? 0) > total * 0.005, `${who}: ${b} carries skin (${Math.round(sum[b] ?? 0)} of ${Math.round(total)})`);
  ok((sum.neutral_bone ?? 0) < total * 0.01, `${who}: no vertices stuck on no bone`);
  const names = Object.values(HERO_CLIPS); for (const c of names) ok(cl[c], `${who}: the ${c} clip is there`);
  for (let i = 0; i < names.length; i++) for (let k = i + 1; k < names.length; k++) { const g = gap(cl[names[i]], cl[names[k]]); ok(g > 0.08, `${who}: ${names[i]} and ${names[k]} are different motions (${deg(g)}°)`); }
  const rest = cl[HERO_CLIPS.hover];
  for (const p of ['blast', 'charge', 'beam', 'carry', 'up']) {
    const c = cl[HERO_CLIPS[p]]; let best = 0;
    for (const arm of ['arm.L', 'arm.R']) { const r = c[arm]?.rotation; ok(r, `${who}: ${HERO_CLIPS[p]} animates ${arm}`); best = Math.max(best, spread(r), ang(mean(r), mean(rest[arm].rotation))); }
    ok(best > 0.35, `${who}: the arms move in ${HERO_CLIPS[p]} (${deg(best)}°)`);
  }
  for (const p of ['fly', 'boost', 'strafeL', 'strafeR', 'back']) { const r = cl[HERO_CLIPS[p]].body?.rotation; ok(r && ang(mean(r), mean(rest.body.rotation)) > 0.2, `${who}: the body leans in ${HERO_CLIPS[p]}`); }
}
for (const [file, want, parts] of [['drone.glb', Object.values(DRONE_CLIPS), ['body', 'claw', 'rotor.FL', 'rotor.FR', 'rotor.BL', 'rotor.BR']], ['mech.glb', [...new Set(Object.values(BOSS_CLIPS))], ['torso', 'cab', 'boom.R', 'jib.R', 'hook', 'arm.L', 'fist.L', 'leg.L', 'leg.R']]]) {
  const m = load(art(file)), { sum, total } = weights(m), cl = clips(m);
  for (const b of parts) ok((sum[b] ?? 0) >= 3, `${file}: ${b} carries skin (a rigid part: at least one face, ${Math.round(sum[b] ?? 0)} of ${Math.round(total)})`);
  for (const c of want) ok(cl[c] && Object.keys(cl[c]).length > 0, `${file}: the ${c} clip is there`);
  for (let i = 0; i < want.length; i++) for (let k = i + 1; k < want.length; k++) ok(gap(cl[want[i]], cl[want[k]]) > 0.05, `${file}: ${want[i]} and ${want[k]} differ`);
}
// the districts and the HD landmarks (hd/): every node the city places is there, sits at the origin unturned (the city places it),
// the files stay light enough to draw, and each material is painted (its own image, a webp of its name, hd-x as hd/x.webp) or a flat colour
const json = (file) => { const b = readFileSync(file); assert.equal(b.toString('latin1', 0, 4), 'glTF', `${file} is a glb`); return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))); };
const HD = ['merlion', 'mbs', 'esplanade', 'helix', 'artscience', 'fullerton', 'buddha-tooth', 'mariamman', 'flyer', 'stadium'];
const files = {}; for (const f of ['bay', 'river', 'chinatown', 'kallang', 'gardens', 'props', ...HD.map((h) => `hd/${h}`)]) files[f] = json(art(`${f}.glb`));
const refs = new Set(['hd/merlion.glb#merlion-spout', 'hd/merlion.glb#merlion-spout-lod1', 'gardens.glb#supertree-crown', 'gardens.glb#supertree-crown-lod1', 'hd/flyer.glb#flyer-wheel', 'hd/flyer.glb#flyer-wheel-lod1']);
// the city draws these with a far level, the node's -lod1 copy
const LODS = new Set(['merlion', 'mbs', 'artscience', 'helix', 'anderson', 'fullerton', 'mariamman', 'buddha-tooth', 'flyer', 'flyer-terminal', 'stadium', 'flower-dome', 'cloud-forest']);
for (const d of DISTRICTS) {
  for (const l of [...d.landmarks, ...d.fillers]) { refs.add(l.model); if (LODS.has(l.model.split('#')[1])) refs.add(`${l.model}-lod1`); }
  for (const r of d.rows) for (const k of r.looks) refs.add(`props.glb#${k}`);
  for (const t of d.trees) refs.add(`props.glb#${t.kind}`); for (const m of d.movers) refs.add(`props.glb#${m.kind}`);
}
for (const r of refs) { const [f, nm] = r.replace('.glb', '').split('#'); ok(files[f]?.nodes.some((q) => q.name === nm), `${r} is there`); }
for (const h of HD) ok([...refs].some((r) => r.startsWith(`hd/${h}.glb#`)), `the city uses hd/${h}.glb`);
for (const nm of ['flyer-wheel', 'flyer-wheel-lod1']) { const j = files['hd/flyer'], i = j.nodes.findIndex((q) => q.name === nm), par = j.nodes.find((q) => q.children?.includes(i)); ok(par?.name === nm.replace('-wheel', ''), `${nm} hangs off ${nm.replace('-wheel', '')}, so it turns with that level`); }
const CAP = { bay: 30000, river: 12000, chinatown: 8000, kallang: 15000, gardens: 15000, props: 6500,
  'hd/merlion': 32000, 'hd/mbs': 8000, 'hd/esplanade': 5000, 'hd/helix': 18000, 'hd/artscience': 15000, 'hd/fullerton': 7500, 'hd/buddha-tooth': 5000, 'hd/mariamman': 10000, 'hd/flyer': 20000, 'hd/stadium': 12000 };
for (const [f, j] of Object.entries(files)) {
  ok(j.extensionsUsed?.includes('EXT_meshopt_compression'), `${f}.glb is meshopt-compressed`);
  const top = j.scenes[j.scene ?? 0].nodes.map((i) => j.nodes[i]);
  ok(top.every((q) => !q.rotation && !q.scale && (!q.translation || q.translation.every((v) => Math.abs(v) < 1e-4))), `${f}.glb: every top node is at the origin, unturned`);
  const tris = j.meshes.reduce((s, m) => s + m.primitives.reduce((t, p) => t + j.accessors[p.indices].count / 3, 0), 0);
  ok(tris <= CAP[f], `${f}.glb stays light (${tris} of ${CAP[f]} triangles)`);
  for (const mt of j.materials) ok(mt.pbrMetallicRoughness?.baseColorTexture || existsSync(art(mt.name.startsWith('hd-') ? `hd/${mt.name.slice(3)}.webp` : `${mt.name}.webp`)) || mt.pbrMetallicRoughness?.baseColorFactor || mt.name.startsWith('c-'), `${f}.glb: ${mt.name} is painted or a flat colour`);
}
console.log(`skyline models: ${n} checks passed`);
