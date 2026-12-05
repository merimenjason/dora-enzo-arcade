// Skyline Guardians: Kaki, the chapter rigs and the story props (packet K1, then K2): public/art/skyline/kaki/ decodes,
// every bone carries skin, every clip the chapters play is there and moves (docs/skyline-chapters.md, "P0 contracts";
// the bones, clips and anchors are in docs/skyline-chapters-notes/K1.md). Built by art/blender/skyline_kaki.py.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; };
const art = (f) => new URL(`../public/art/skyline/${f}`, import.meta.url).pathname;
function load(file) {
  const b = readFileSync(file); assert.equal(b.toString('latin1', 0, 4), 'glTF', `${file} is a glb`);
  const jl = b.readUInt32LE(12), j = JSON.parse(b.toString('utf8', 20, 20 + jl)), bin = b.subarray(20 + jl + 8);
  const read = (i) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], w = { 5121: 1, 5123: 2, 5126: 4 }[a.componentType], out = [];
    assert.ok(!v.extensions, 'stored uncompressed'); const st = v.byteStride ?? w * size, o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    for (let k = 0; k < a.count; k++) for (let c = 0; c < size; c++) { const p = o + k * st + c * w; out.push(w === 1 ? (a.normalized ? bin[p] / 255 : bin[p]) : w === 2 ? (a.normalized ? bin.readUInt16LE(p) / 65535 : bin.readUInt16LE(p)) : bin.readFloatLE(p)); }
    return out;
  };
  return { j, read };
}
const tris = (j) => j.meshes.reduce((s, m) => s + m.primitives.reduce((t, p) => t + j.accessors[p.indices].count / 3, 0), 0);
/** the skin weight on each joint, summed over every vertex, and every joint the skins name */
function weights({ j, read }) {
  const sum = {}, joints = new Set();
  for (const nd of j.nodes) {
    if (nd.mesh === undefined || nd.skin === undefined) continue; const names = j.skins[nd.skin].joints.map((x) => j.nodes[x].name); names.forEach((x) => joints.add(x));
    for (const p of j.meshes[nd.mesh].primitives) { const J = read(p.attributes.JOINTS_0), W = read(p.attributes.WEIGHTS_0); W.forEach((w, k) => { if (w > 0) sum[names[J[k]]] = (sum[names[J[k]]] ?? 0) + w; }); }
  }
  return { sum, joints: [...joints] };
}
const ang = (p, q) => 2 * Math.acos(Math.min(1, Math.abs(p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3])));
/** each clip as node -> { rotation, translation, scale: keys } */
function clips({ j, read }) {
  const out = {};
  for (const a of j.animations ?? []) {
    const c = (out[a.name] = {});
    for (const ch of a.channels) {
      const nm = j.nodes[ch.target.node].name, w = { rotation: 4, translation: 3, scale: 3 }[ch.target.path]; if (!w) continue;
      const v = read(a.samplers[ch.sampler].output), keys = []; for (let k = 0; k < v.length; k += w) keys.push(v.slice(k, k + w)); (c[nm] ??= {})[ch.target.path] = keys;
    }
  }
  return out;
}
/** how much a clip moves its most-moved bone: radians turned, or metres (or scale) travelled */
function motion(c) {
  let m = 0;
  for (const t of Object.values(c)) {
    if (t.rotation) m = Math.max(m, ...t.rotation.map((k) => ang(k, t.rotation[0])));
    for (const p of ['translation', 'scale']) if (t[p]) m = Math.max(m, ...t[p].map((k) => Math.hypot(...k.map((v, i) => v - t[p][0][i]))));
  }
  return m;
}
/** the biggest gap between two clips: any bone's pose at any of eight matching moments */
function gap(a, b) {
  let g = 0; const at = (keys, f) => keys[Math.min(keys.length - 1, Math.round(f * (keys.length - 1)))];
  for (const nm of new Set([...Object.keys(a), ...Object.keys(b)])) for (let s = 0; s < 8; s++) {
    const f = s / 7, ra = a[nm]?.rotation, rb = b[nm]?.rotation; if (ra && rb) g = Math.max(g, ang(at(ra, f), at(rb, f)));
    for (const p of ['translation', 'scale']) { const ta = a[nm]?.[p], tb = b[nm]?.[p]; if (ta && tb) g = Math.max(g, Math.hypot(...at(ta, f).map((v, i) => v - at(tb, f)[i]))); }
  }
  return g;
}
const range = (p, k) => Array.from({ length: k }, (_, i) => `${p}-${i + 1}`);
const BODY = ['dock', 'idle', 'move', 'windup', 'attack', 'hurt', 'defeat'];
// what each glb holds: its triangle cap, its clips, its anchors, its weak spot, and which clips move only their own part
const RIGS = [
  { file: 'kaki.glb', cap: 3000, clips: ['idle', 'move', 'wave', 'pop-out', 'zoom-off', 'sulk'], anchors: [], parts: {} },
  { file: 'rig-tug.glb', min: 2500, cap: 4000, clips: BODY, anchors: ['dock', 'muzzle', 'tow'], parts: {} },
  { file: 'rig-locker.glb', min: 2500, cap: 4000, clips: ['dock', 'idle', 'hurt', 'defeat', ...range('windup', 4), ...range('fire', 4), ...range('open', 4)], anchors: ['dock', ...range('muzzle', 4).map((x) => x.replace('-', '.'))],
    parts: Object.fromEntries([1, 2, 3, 4].flatMap((i) => [[`windup-${i}`, [`cannon.${i}`]], [`fire-${i}`, [`cannon.${i}`]], [`open-${i}`, [`door.${i}`]]])), body: ['dock', 'idle', 'hurt'], bodyBones: ['frame', 'cab'] },
  { file: 'rig-kite.glb', min: 2500, cap: 4000, clips: [...BODY, 'sag', ...range('pull', 6)], anchors: ['dock'],
    parts: Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [`pull-${i}`, [`cable.${i}`, `pin.${i}`]])), body: ['dock', 'idle', 'move', 'windup', 'attack', 'hurt', 'sag'], bodyBones: ['kite', 'core', 'tail.1', 'tail.2'] },
  { file: 'rig-crawler.glb', min: 2500, cap: 4000, clips: BODY, anchors: ['dock', 'muzzle', 'ball'], parts: {} },
  // packet K2's rigs for chapters 6 to 9 (art/blender/skyline_kaki_rigs2.py; docs/skyline-chapters-notes/K2.md)
  { file: 'rig-lifter.glb', min: 2500, cap: 4000, clips: [...BODY, 'drop-1', ...range('pop', 6)], anchors: ['dock', 'muzzle'],
    parts: { 'drop-1': ['claw'], ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [`pop-${i}`, [`pod.${i}`]])) }, body: BODY.slice(0, 6), bodyBones: ['frame', 'cab', 'globe', ...range('rotor', 6).map((x) => x.replace('-', '.'))] },
  { file: 'rig-ribbon.glb', min: 2500, cap: 4000, clips: [...BODY, ...range('ping', 2), ...range('unwrap', 3)], anchors: ['dock', 'muzzle', 'bulb.1', 'bulb.2'],
    parts: { ...Object.fromEntries([1, 2].map((i) => [`ping-${i}`, [`antenna.${i}`]])), ...Object.fromEntries([1, 2, 3].map((i) => [`unwrap-${i}`, [`wrap.${i}`]])) }, body: BODY.slice(0, 6), bodyBones: ['frame', 'body', 'cab', 'spool', 'arm.1', 'arm.2'] },
  { file: 'rig-spray.glb', min: 2500, cap: 4000, clips: [...BODY, 'swap-1'], anchors: ['dock', 'muzzle'], parts: { 'swap-1': ['shield'] }, body: BODY.slice(0, 6), bodyBones: ['body', 'cab', 'can.1', 'can.2', 'nozzle'] },
  { file: 'rig-bottler.glb', min: 2500, cap: 4000, clips: ['dock', 'idle', 'windup', 'attack', 'hurt', 'defeat', ...range('shut', 6)], anchors: ['dock', 'muzzle', 'mouth'],
    parts: Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [`shut-${i}`, [`valve.${i}`]])), body: ['dock', 'idle', 'windup', 'attack', 'hurt'], bodyBones: ['frame', 'bottle', 'funnel', 'cab'] },
];
for (const R of RIGS) {
  const f = art(`kaki/${R.file}`);
  if (R.later && !existsSync(f)) { console.log(`skyline models kaki: ${R.file} not built yet (packet K2), skipped`); continue; }
  const m = load(f), { j } = m, { sum, joints } = weights(m), cl = clips(m), t = tris(j);
  ok(t <= R.cap && t >= (R.min ?? 0), `${R.file}: ${t} triangles, within ${R.min ?? 0} to ${R.cap}`);
  // the weights gate: every bone of the skin carries a rigid part (at least one face's worth of weight)
  ok(joints.length >= 4, `${R.file}: a skeleton (${joints.length} bones)`);
  for (const b of joints) ok((sum[b] ?? 0) >= 3, `${R.file}: bone ${b} carries skin (${Math.round(sum[b] ?? 0)})`);
  // every clip is there, every clip moves, and only bones move in it
  for (const c of R.clips) ok(cl[c], `${R.file}: the ${c} clip is there`);
  for (const [c, tr] of Object.entries(cl)) {
    ok(motion(tr) > 0.05, `${R.file}: ${c} moves (${motion(tr).toFixed(2)})`);
    ok(Object.keys(tr).every((b) => joints.includes(b)), `${R.file}: ${c} drives bones only`);
  }
  // a part clip moves only its own part, and the body clips leave every part alone, so the two layer
  for (const [c, bones] of Object.entries(R.parts)) ok(Object.keys(cl[c]).sort().join() === [...bones].sort().join(), `${R.file}: ${c} drives ${bones.join(' and ')} only`);
  for (const c of R.body ?? []) ok(Object.keys(cl[c]).every((b) => R.bodyBones.includes(b)), `${R.file}: ${c} leaves the parts to their own clips`);
  // the whole-body clips are different motions
  const whole = R.clips.filter((c) => !R.parts[c] && cl[c]);
  for (let a = 0; a < whole.length; a++) for (let b = a + 1; b < whole.length; b++) ok(gap(cl[whole[a]], cl[whole[b]]) > 0.08, `${R.file}: ${whole[a]} and ${whole[b]} differ`);
  // the anchors ride their bones (a drawer reads their world positions)
  for (const a of R.anchors) { const i = j.nodes.findIndex((q) => q.name === a), par = j.nodes.find((q) => q.children?.includes(i)); ok(i >= 0 && par && joints.includes(par.name), `${R.file}: anchor ${a} rides bone ${par?.name}`); }
  // Kaki's screen: the face atlas, showing the happy cell (top left, a quarter wide and half high) until a drawer swaps it
  const fm = j.materials.findIndex((q) => q.name === 'kaki-faces'); ok(fm >= 0 && j.materials[fm].pbrMetallicRoughness?.baseColorTexture, `${R.file}: Kaki's screen wears the face atlas`);
  for (const me of j.meshes) for (const p of me.primitives) if (p.material === fm) {
    const uv = m.read(p.attributes.TEXCOORD_0); ok(uv.every((v, k) => v >= -1e-4 && v <= (k % 2 ? 0.5 : 0.25) + 1e-4), `${R.file}: the screen shows the atlas's first cell`);
  }
}
// K2: the lifter's gift-wrapped globe is a plain mesh node riding the globe bone, so a drawer can lift it off the rig when
// it drops; and each K2 rig's extras name its weak spots
{
  const { j } = load(art('kaki/rig-lifter.glb')), i = j.nodes.findIndex((q) => q.name === 'globe-gift'), par = j.nodes.find((q) => q.children?.includes(i));
  ok(i >= 0 && j.nodes[i].mesh !== undefined && j.nodes[i].skin === undefined && par?.name === 'globe', `rig-lifter.glb: globe-gift is a plain mesh on the globe bone (${par?.name})`);
  for (const x of ['lifter', 'ribbon', 'spray', 'bottler']) {
    const { j: q } = load(art(`kaki/rig-${x}.glb`)), ex = JSON.parse(q.nodes.find((n) => n.extras?.kaki)?.extras.kaki ?? '{}'), weak = [ex.weak ?? []].flat();
    ok(q.scenes[q.scene ?? 0].nodes.map((n) => q.nodes[n].name).join() === `${x}-rig`, `rig-${x}.glb: one root, ${x}-rig`);
    ok(weak.length && weak.every((b) => q.nodes.some((n) => n.name === b)), `rig-${x}.glb: its weak spots are bones (${weak.join(', ')})`);
  }
}
// Kaki's face for each clip, and the atlas's order, travel in the armature's extras
{
  const { j } = load(art('kaki/kaki.glb')), ex = JSON.parse(j.nodes.find((q) => q.extras?.kaki)?.extras.kaki ?? '{}');
  ok(ex.faces?.join() === 'happy,blink,wink,wow,sulk,grin,dizzy,love' && ex.grid?.join() === '4,2', 'kaki.glb: the atlas order and grid in its extras');
  for (const c of ['idle', 'move', 'wave', 'pop-out', 'zoom-off', 'sulk']) ok(ex.faces.includes(ex.clipFaces?.[c]), `kaki.glb: ${c} has a face (${ex.clipFaces?.[c]})`);
}
// the tiles: Codex paintings as webp, the shared SwarmCo panel K2 builds on, and the face atlas (2048 x 1024)
for (const t of ['swarm-panel', 'kaki-bag', 'locker', 'kite-sail', 'lantern', 'crate-wood', 'gift-wrap', 'kaki-faces', 'beach-stripe', 'ribbon-satin', 'mural', 'bottle-glass']) {
  const b = readFileSync(art(`kaki/${t}.webp`)); ok(b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP', `kaki/${t}.webp is a webp`);
}
{
  const b = readFileSync(art('kaki/kaki-faces.webp')), at = b.indexOf('VP8 ', 0, 'latin1');
  const w = b.readUInt16LE(at + 14) & 0x3fff, h = b.readUInt16LE(at + 16) & 0x3fff; ok(w === 2048 && h === 1024, `the face atlas is 2048 x 1024 (${w} x ${h})`);
}
// the story props: one meshopt glb, every node at the origin and unturned, each within 100 to 600 triangles, and no
// node name another glb the chapter drawers look up by name already uses
{
  const json = (file) => { const b = readFileSync(file); return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))); };
  const j = json(art('kaki/props-story.glb')), top = j.scenes[j.scene ?? 0].nodes.map((i) => j.nodes[i]);
  ok(j.extensionsUsed?.includes('EXT_meshopt_compression'), 'props-story.glb is meshopt-compressed');
  ok(top.every((q) => !q.rotation && !q.scale && (!q.translation || q.translation.every((v) => Math.abs(v) < 1e-4))), 'props-story.glb: every top node is at the origin, unturned');
  const PROPS = ['lantern', 'lantern-hook', 'cooler', 'orchid-crate', 'gift-box', 'basket-ring', 'grove-switch', 'anchor-pin', 'ball-crate', 'match-ball', 'foam-pellet', 'bumboat-tag', 'delivery-drone'];
  ok(top.map((q) => q.name).sort().join() === [...PROPS].sort().join(), `props-story.glb holds the ${PROPS.length} props`);
  const meshTris = (i) => j.meshes[i].primitives.reduce((t, p) => t + j.accessors[p.indices].count / 3, 0);
  for (const q of top) { const t = meshTris(q.mesh) + (q.children ?? []).reduce((s, c) => s + meshTris(j.nodes[c].mesh), 0); ok(t >= 100 && t <= 600, `${q.name}: ${t} triangles (100 to 600)`); }
  ok(['grove-switch-lever', ...['fl', 'fr', 'bl', 'br'].map((x) => `delivery-drone-rotor-${x}`)].every((c) => j.nodes.some((q) => q.name === c)), 'the switch\'s lever and the delivery drone\'s rotors are their own nodes');
  const others = new Set();
  for (const f of readdirSync(art('')).filter((x) => x.endsWith('.glb'))) json(art(f)).nodes.forEach((q) => others.add(q.name));
  for (const f of existsSync(art('hd')) ? readdirSync(art('hd')).filter((x) => x.endsWith('.glb')) : []) json(art(`hd/${f}`)).nodes.forEach((q) => others.add(q.name));
  for (const q of j.nodes) ok(!others.has(q.name), `props-story.glb: ${q.name} is a name no other skyline glb uses`);
}
console.log(`skyline models kaki: ${n} checks passed`);
