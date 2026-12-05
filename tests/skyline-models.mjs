// Skyline Guardians models: Dora and Enzo's hover-suit rigs (v2, with the wide pack trim), the SwarmCo drone, the
// crane-mech, the five districts' glbs and the suit upgrades (parts and power clips). Fails when a bone
// carries no skin (a model that looks right standing still and never moves), when a clip the game plays is missing, when
// two hero clips are the same motion, or when the arms sit still in the clips that are about the arms.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { HERO_CLIPS, DRONE_CLIPS, BOSS_CLIPS } from '../.checks/skyline-game.js';
import { DISTRICTS, NEW_DISTRICTS } from '../.checks/skyline-districts.js';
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
  // the four suit power clips come in their own skeleton file, made on the same rest pose (art/blender/skyline_suit_clips.py)
  const sm = load(art(`suit/clips-${who}.glb`)), scl = clips(sm);
  ok(Object.keys(scl).sort().join() === 'sk-dash,sk-rockets,sk-shield,sk-tractor', `${who}: suit/clips-${who}.glb holds the four power clips and nothing else`);
  for (const nd of sm.j.nodes) { const h = m.j.nodes.find((q) => q.name === nd.name); if (nd.name === 'clip-stub') continue; ok(h && ['rotation', 'translation'].every((k) => (nd[k] ?? [0, 0, 0, 1]).every((v, i) => Math.abs(v - (h[k] ?? [0, 0, 0, 1])[i]) < 1e-4)), `${who}: the clips' ${nd.name} rests where the hero's does`); }
  Object.assign(cl, scl);
  // the night show's photo pose has a file of its own too (SKYLINE_CLIPS=sk-photo, the same script and rest pose)
  const nm = load(art(`night/clips-${who}.glb`)), ncl = clips(nm);
  ok(Object.keys(ncl).join() === 'sk-photo', `${who}: night/clips-${who}.glb holds the photo pose and nothing else`);
  for (const nd of nm.j.nodes) { const h = m.j.nodes.find((q) => q.name === nd.name); if (nd.name === 'clip-stub') continue; ok(h && ['rotation', 'translation'].every((k) => (nd[k] ?? [0, 0, 0, 1]).every((v, i) => Math.abs(v - (h[k] ?? [0, 0, 0, 1])[i]) < 1e-4)), `${who}: night clips: ${nd.name} rests as in ${who}-v2.glb`); }
  Object.assign(cl, ncl);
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
  for (const p of ['shield', 'tractor', 'rockets', 'photo']) {
    const c = cl[HERO_CLIPS[p]]; let best = 0;
    for (const arm of ['arm.L', 'arm.R']) { const r = c[arm]?.rotation; ok(r, `${who}: ${HERO_CLIPS[p]} animates ${arm}`); best = Math.max(best, spread(r), ang(mean(r), mean(rest[arm].rotation))); }
    ok(best > 0.35, `${who}: the arms move in ${HERO_CLIPS[p]} (${deg(best)}°)`);
  }
  for (const p of ['shield', 'tractor', 'rockets', 'dash']) { const c = cl[HERO_CLIPS[p]]; ok(['body', 'head', 'leg.L', 'tail', 'ear.L'].every((b) => c[b]?.rotation && spread(c[b].rotation) + ang(mean(c[b].rotation), mean(rest[b].rotation)) > 0.05), `${who}: ${HERO_CLIPS[p]} moves the body, head, legs, tail and ears too`); }
  for (const p of ['fly', 'boost', 'strafeL', 'strafeR', 'back', 'dash']) { const r = cl[HERO_CLIPS[p]].body?.rotation; ok(r && ang(mean(r), mean(rest.body.rotation)) > 0.2, `${who}: the body leans in ${HERO_CLIPS[p]}`); }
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
// each district's own glb (lib/skyline-districts.ts): a ready one must have it; one not ready yet (its packet still making it) is
// checked once the file is there, and skipped until then. The first five are pinned, as they were on 05-12-2026
ok(DISTRICTS.slice(0, 5).map((d) => d.id).join() === 'bay,river,chinatown,kallang,gardens' && DISTRICTS.slice(0, 5).every((d) => d.ready), 'the first five districts, in order, all ready');
const drawn = DISTRICTS.filter((d) => d.ready || existsSync(art(`${d.id}.glb`))), waiting = DISTRICTS.filter((d) => !drawn.includes(d));
const files = {}; for (const f of [...drawn.map((d) => d.id), 'props', ...HD.map((h) => `hd/${h}`)]) files[f] = json(art(`${f}.glb`));
// movers the city draws from a district's own glb (MOVER_NODE in lib/skyline-city.ts); until that glb exists it draws a stand-in
const MOVER_NODE = { cablecar: 'sentosa.glb#cable-cabin', plane: 'changi.glb#jet', bike: 'eastcoast.glb#bike' };
const refs = new Set(['hd/merlion.glb#merlion-spout', 'hd/merlion.glb#merlion-spout-lod1', 'gardens.glb#supertree-crown', 'gardens.glb#supertree-crown-lod1', 'hd/flyer.glb#flyer-wheel', 'hd/flyer.glb#flyer-wheel-lod1']);
// the city draws these with a far level, the node's -lod1 copy
// (each district lists them in `lods`; the first five's are pinned as they were)
const LODS = new Set(DISTRICTS.flatMap((d) => d.lods));
ok(DISTRICTS.slice(0, 5).flatMap((d) => d.lods).join() === 'merlion,mbs,artscience,helix,anderson,fullerton,mariamman,buddha-tooth,flyer,flyer-terminal,stadium,flower-dome,cloud-forest', 'the first five districts\' far levels, as they were');
for (const d of drawn) {
  for (const l of [...d.landmarks, ...d.fillers]) { refs.add(l.model); if (LODS.has(l.model.split('#')[1])) refs.add(`${l.model}-lod1`); }
  // murals live in rochor.glb, every other row look in props.glb (same rule as rowLook in lib/skyline-city.ts)
  for (const r of d.rows) for (const k of r.looks) refs.add(k.startsWith('mural-') ? `rochor.glb#${k}` : `props.glb#${k}`);
  for (const t of d.trees) refs.add(`props.glb#${t.kind}`); for (const m of d.movers) { const own = MOVER_NODE[m.kind]; if (!own) refs.add(`props.glb#${m.kind}`); else if (files[own.split('.glb')[0]]) refs.add(own); }
}
for (const r of refs) { const [f, nm] = r.replace('.glb', '').split('#'); ok(files[f]?.nodes.some((q) => q.name === nm), `${r} is there`); }
for (const h of HD) ok([...refs].some((r) => r.startsWith(`hd/${h}.glb#`)), `the city uses hd/${h}.glb`);
for (const nm of ['flyer-wheel', 'flyer-wheel-lod1']) { const j = files['hd/flyer'], i = j.nodes.findIndex((q) => q.name === nm), par = j.nodes.find((q) => q.children?.includes(i)); ok(par?.name === nm.replace('-wheel', ''), `${nm} hangs off ${nm.replace('-wheel', '')}, so it turns with that level`); }
// a new district's glb: at most its 70k budget at LOD0 (docs/skyline-chapters.md, "Fog, far plane and culling")
const CAP = { bay: 30000, river: 12000, chinatown: 8000, kallang: 15000, gardens: 15000, props: 6500, sentosa: 70000, orchard: 70000, rochor: 70000, eastcoast: 70000, changi: 70000,
  'hd/merlion': 32000, 'hd/mbs': 8000, 'hd/esplanade': 5000, 'hd/helix': 18000, 'hd/artscience': 15000, 'hd/fullerton': 7500, 'hd/buddha-tooth': 5000, 'hd/mariamman': 10000, 'hd/flyer': 20000, 'hd/stadium': 12000 };
for (const [f, j] of Object.entries(files)) {
  ok(j.extensionsUsed?.includes('EXT_meshopt_compression'), `${f}.glb is meshopt-compressed`);
  const top = j.scenes[j.scene ?? 0].nodes.map((i) => j.nodes[i]);
  ok(top.every((q) => !q.rotation && !q.scale && (!q.translation || q.translation.every((v) => Math.abs(v) < 1e-4))), `${f}.glb: every top node is at the origin, unturned`);
  const tris = j.meshes.reduce((s, m) => s + m.primitives.reduce((t, p) => t + j.accessors[p.indices].count / 3, 0), 0);
  ok(tris <= CAP[f], `${f}.glb stays light (${tris} of ${CAP[f]} triangles)`);
  // (a new district paints its materials from its own folder: <id>/<material>.webp)
  for (const mt of j.materials) ok(mt.pbrMetallicRoughness?.baseColorTexture || existsSync(art(mt.name.startsWith('hd-') ? `hd/${mt.name.slice(3)}.webp` : `${mt.name}.webp`)) || (NEW_DISTRICTS.includes(f) && existsSync(art(`${f}/${mt.name}.webp`))) || mt.pbrMetallicRoughness?.baseColorFactor || mt.name.startsWith('c-'), `${f}.glb: ${mt.name} is painted or a flat colour`);
}
// the suit upgrades: one meshopt glb per slot. Every part names its bone, slot and tier (the scene attaches by these),
// every anchor its bone; each material is a painted skin (suit/<name>.webp), the hero's trim, or a flat or glowing colour.
{
  const { SLOTS, PART_BONE, ANCHORS } = await import('../.checks/skyline-suits.js');
  const seen = new Set(), anchors = new Set(); let tris = 0;
  for (const sl of SLOTS) {
    const j = json(art(`suit/suit-${sl.id}.glb`)); ok(j.extensionsUsed?.includes('EXT_meshopt_compression'), `suit-${sl.id}.glb is meshopt-compressed`);
    for (const nd of j.nodes) {
      if (nd.name.startsWith('anchor-')) { anchors.add(nd.name); ok(nd.extras?.bone, `suit-${sl.id}.glb: ${nd.name} names its bone`); continue; }
      seen.add(nd.name); ok(nd.extras?.slot === sl.id && nd.extras.tier >= 1 && nd.extras.bone?.replace('.', '') === PART_BONE[nd.name], `suit-${sl.id}.glb: ${nd.name} is on ${nd.extras?.bone}, slot ${nd.extras?.slot}, tier ${nd.extras?.tier}`);
      ok(!nd.rotation && !nd.scale && (!nd.translation || nd.translation.every((v) => Math.abs(v) < 1e-4)), `suit-${sl.id}.glb: ${nd.name} sits at the origin (its vertices are already in place)`);
      if (nd.mesh !== undefined) tris += j.meshes[nd.mesh].primitives.reduce((t, p) => t + j.accessors[p.indices].count / 3, 0);
    }
    for (const mt of j.materials) ok(existsSync(art(`suit/${mt.name}.webp`)) || ['trim', 'c-dark', 'c-red', 'glow-cyan', 'glow-burner'].includes(mt.name), `suit-${sl.id}.glb: ${mt.name} is a skin or a flat colour`);
  }
  for (const sl of SLOTS) for (const t of sl.tiers) for (const p of t.parts) ok(seen.has(p), `${sl.id} tier: part ${p} is in its glb`);
  for (const a of Object.values(ANCHORS).flat()) ok(anchors.has(a), `anchor ${a} is there`);
  ok(tris < 20000, `the whole suit stays light (${tris} triangles)`);
}
// how the suit sits on the heroes (tests/skyline-fit.mjs): every part and the fan pack ridden on its bone through the
// clips, measured against the skinned body. In the clips seen most (idle, flying, the dash, landing, the powers, the photo
// wave) and at rest, every part keeps within FIT: none floats off the body, sinks into it, has a limb or the tail through
// it, or runs into another part. The few known misses are listed with why. The other clips (turns, the charge, carrying,
// hurt, knocked out, cheering) swing the limbs further than the suit can follow; there nothing may come loose or go deep.
{
  const { SLOTS, PACK } = await import('../.checks/skyline-suits.js');
  const { loadHero, loadParts, measure, frames, FIT, SEEN } = await import('./skyline-fit.mjs');
  // the belly below the chest is a third leg-weighted on both heroes, so it draws back from the body bone when the legs
  // tuck (landing): the belt, its cells and the winch on the belly part from it or press into it by up to 0.045
  const BELLY = 'the belly skin is part leg-weighted';
  const KNOWN = {
    'winch-dish': { gap: 0.045, cut: 0.016, why: BELLY },
    'cells-1': { sink: 0.04, cut: 0.02, clash: 0.016, why: BELLY },
    'cells-2': { sink: 0.04, clash: 0.018, why: BELLY },
    'armour-chest-1': { gap: 0.02, sink: 0.034, clash: 0.016, why: BELLY },
    // the wrist cuff and the pauldron on one short arm come within a hair of each other
    'armour-shoulder-2-L': { clash: 0.015, why: 'touches the wrist cuff' }, 'armour-shoulder-2-R': { clash: 0.015, why: 'touches the wrist cuff' },
    'emitter-L': { clash: 0.015, why: 'touches the pauldron' }, 'emitter-R': { clash: 0.015, why: 'touches the pauldron' },
  };
  const LOOSE = { gap: 0.05, sink: 0.1, cut: 0.04, clash: 0.03 };
  const parts = loadParts(SLOTS, PACK);
  for (const who of ['dora', 'enzo']) {
    const h = loadHero(who), all = [...new Set(Object.values(HERO_CLIPS))].filter((c) => h.clips[c]);
    const seen = measure(h, parts, [[null, 0], ...frames(h, all.filter((c) => SEEN.includes(c)), 3)]), rest = measure(h, parts, frames(h, all.filter((c) => !SEEN.includes(c)), 2));
    for (const [name, v] of seen) for (const k of ['gap', 'sink', 'cut', 'clash']) { const lim = KNOWN[name]?.[k] ?? FIT[k];
      ok(v[k] <= lim, `${who}: ${name} ${k} ${v[k].toFixed(3)} (at ${v.at[k]}) is within ${lim}${KNOWN[name]?.[k] ? ` (${KNOWN[name].why})` : ''}`); }
    for (const [name, v] of rest) for (const k of ['gap', 'sink', 'cut', 'clash']) ok(v[k] <= LOOSE[k], `${who}: ${name} ${k} ${v[k].toFixed(3)} (at ${v.at[k]}) is within ${LOOSE[k]} in the other clips`);
  }
}
console.log(`skyline models: ${n} checks passed${waiting.length ? ` (not ready and no glb yet, skipped: ${waiting.map((d) => d.id).join(', ')})` : ''}`);
