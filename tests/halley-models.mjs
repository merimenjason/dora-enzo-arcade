// Halley's Backhand: the sculpted bodies. A figure can look right standing still and yet have an arm that no bone moves, so every bone
// must carry skin, every state of a rival and every hold of Dora's must move the skin it is there for, no two may look the same,
// the bat must be in a paw, and a foot that stands must not slide.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three/webgpu';
globalThis.fetch = async (u) => ({ ok: true, arrayBuffer: async () => { const b = readFileSync(new URL('../public' + u, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); }, blob: async () => 0 });
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
const { fetchModel, fetchRival } = await import('../.checks/halley-model.js'), { rig, REST } = await import('../.checks/halley-bodies.js'), { chin, pose } = await import('../.checks/halley-chin.js');

const RIVALS = ['gulp', 'stilts', 'quarry', 'twins', 'eclipse', 'champion', 'tide', 'gulp2', 'halley'], ALL = ['dora', 'enzo', 'plume', 'crowd', 'gulp', 'stilts', 'quarry', 'twin', 'eclipse', 'champion', 'lowtide', 'halley'];
for (const n of ALL) {
  const m = await fetchModel(n), J = m.geo.attributes.skinIndex, W = m.geo.attributes.skinWeight, sum = m.bones.map(() => 0);
  assert.ok(m.bones.length <= 32, `${n}: ${m.bones.length} bones, more than the shader has room for`);
  for (let i = 0; i < J.count; i++) { let t = 0; for (let k = 0; k < 4; k++) { const w = W.getComponent(i, k); t += w; if (w) sum[J.getComponent(i, k)] += w; } assert.ok(Math.abs(t - 1) < 0.02, `${n}: corner ${i} is held by ${t}`); }
  m.bones.forEach((b, k) => { if (b.name !== 'root' && !b.name.startsWith('tip')) assert.ok(sum[k] > J.count * 0.0012, `${n}: ${b.name} carries no skin (${sum[k].toFixed(1)} of ${J.count})`); });
}
// where the skin is now, as its owner sees it: every seventh corner, and which bones hold it
const V = new T.Vector3();
function skinOf(root, frame) {
  root.updateMatrixWorld(true);
  const all = []; frame.traverse((o) => { if (o.isSkinnedMesh && o.geometry.attributes.position.count > 5000) all.push(o); });
  const inv = root.matrixWorld.clone().invert(), out = [];
  for (const mesh of all) { const J = mesh.geometry.attributes.skinIndex, W = mesh.geometry.attributes.skinWeight;
  mesh.skeleton.update();
  for (let i = 0; i < J.count; i += 7) { mesh.getVertexPosition(i, V).applyMatrix4(mesh.matrixWorld).applyMatrix4(inv); assert.ok(Number.isFinite(V.x + V.y + V.z), 'a corner is nowhere'); const by = []; for (let k = 0; k < 4; k++) if (W.getComponent(i, k) > 0.24) by.push(mesh.skeleton.bones[J.getComponent(i, k)].name); out.push([V.x, V.y, V.z, by]); } }
  return { out };
}
const moved = (a, b, bone) => { let s = 0, n = 0; a.out.forEach((p, i) => { if (bone && !p[3].some((n) => n.startsWith(bone))) return; s += Math.hypot(p[0] - b.out[i][0], p[1] - b.out[i][1], p[2] - b.out[i][2]); n++; }); assert.ok(n, `nothing is held by ${bone}`); return s / n; };
// state -> the parts that it must move
const STATES = { run: ['foot', 'upper'], flop: ['foot', 'head'], strain: ['spine', 'upper'], tangle: ['upper'], topple: ['foot', 'upper'], dazzle: ['upper'], puff: ['belly', 'throat', 'upper'], hit: ['spine', 'upper'], happy: ['upper'], sad: ['head', 'spine'], thrown: ['foot', 'upper', 'jaw'], daze: ['head'], guess: ['spine'], scared: ['spine'], wind: ['upper', 'spine'], cock: ['spine', 'upper'], thru: ['spine', 'upper'] };
// what each of them has instead: she has no feet, she has no spine and no arms, only he has a throat
const OWN = {
  // he strikes with his whole weight in one go: that is 'hit'
  gulp: { cock: 0, thru: 0 }, gulp2: { cock: 0, thru: 0 },
  stilts: { puff: ['upper', 'neck'], thrown: ['foot', 'upper', 'neck'], cock: ['neck', 'upper', 'spine'], sad: ['head', 'neck'], guess: ['neck'], wrap: ['upper'], lifted: ['hand'] },
  quarry: { puff: ['upper', 'spine'], thrown: ['foot', 'upper', 'tail'], wrap: ['upper'], lifted: ['fore'] },
  twins: { puff: ['upper'], thrown: ['foot', 'upper', 'ear'], split: ['spine', 'head'], posed: ['spine'] },
  eclipse: { run: ['hips', 'wingA', 'wingB'], flop: ['wingA', 'head'], topple: ['wingA', 'upper'], puff: ['upper', 'wingA'], thrown: ['wingA', 'upper'], wrap: ['wingA', 'wingB', 'upper'], cock: ['wingA', 'upper'], thru: ['wingA', 'upper'] },
  champion: { puff: ['upper', 'neck'], thrown: ['foot', 'upper', 'neck'], scared: ['neck', 'head'], lean: ['spine', 'upper'] },
  tide: { run: ['leg', 'eye'], flop: ['claw1', 'body'], strain: ['claw1', 'claw2'], tangle: ['arm2'], topple: ['leg', 'claw1'], dazzle: ['claw1'], puff: ['claw1', 'pinch1'], hit: ['claw1', 'claw2'], happy: ['claw1', 'claw2'], sad: ['claw1', 'eye'], thrown: ['leg', 'claw1'], daze: ['eye'], guess: ['eye', 'body'], scared: ['claw1', 'eye'], wind: ['claw1'], cock: ['arm2'], thru: ['claw2'] },
  halley: { puff: ['upper'], thrown: ['foot', 'upper'], run: ['foot', 'upper', 'tail'], wind: ['spine', 'upper', 'tail'], cock: ['spine', 'upper', 'tail', 'mane'], scared: ['upper'] },
};
const DT = 1 / 60; let states = 0;
for (const n of RIVALS) {
  await fetchRival(n);
  const seen = {}, far = (a, b, bone) => Math.max(...a.map((q, i) => moved(q, b[i], bone))); // over a third of a second: some of it shakes
  const run = (st) => { const R = rig(n), P = { ...REST, dt: DT, t: 0 }; const film = []; for (let i = 0; i < 80; i++) { P.t += DT; if (st) P[st] = Math.min(1, i / 12); if (st === 'run') { P.vx = 5; R.root.position.x += 5 * DT; } R.body.position.set(0, 0, 0); R.move(P); if (i > 59 && i % 5 === 0) film.push(skinOf(R.root, R.body)); } return film; };
  const still = run(null);
  for (const [st, parts] of Object.entries({ ...STATES, ...OWN[n] })) { if (!parts) continue; if (!(st in REST)) assert.fail(`no such state: ${st}`); seen[st] = run(st); for (const b of parts) { const d = far(seen[st], still, b); assert.ok(d > 0.03, `${n}: ${st} does not move his ${b} (${d.toFixed(3)})`); } states++; }
  const k = Object.keys(seen); for (let i = 0; i < k.length; i++) for (let j = 0; j < i; j++) assert.ok(far(seen[k[i]], seen[k[j]]) > 0.012, `${n}: ${k[i]} and ${k[j]} look the same`);
}
// ---- Dora and Enzo ----
const still = { now: 0, dt: DT, run: 0, up: 0, side: 1, hold: 'carry', quick: 20, stance: 0, mood: 'calm', yaw: 0, pitch: 0, ear: 0, dive: 0, flail: 0, sad: 0, cheer: 0, bat: true, tip: 0, twist: 0 };
const HOLDS = ['carry', 'back', 'meet', 'follow', 'cock', 'slam', 'shield', 'cheer', 'droop', 'crush'];
for (const who of ['dora', 'enzo']) {
  const at = {};
  for (const hold of HOLDS) for (const side of [1, -1]) {
    const d = chin(who), G = new T.Vector3(), H = new T.Vector3(); let now = 0;
    for (let i = 0; i < 90; i++) { now += DT; pose(d, { ...still, now, hold, side }); }
    const s = skinOf(d.root, d.doll.frame); at[hold + side] = s;
    d.bat.getWorldPosition(G);
    const near = Math.min(...['handL', 'handR'].map((h) => d.doll.j[h].bone.getWorldPosition(H).distanceTo(G)));
    assert.ok(near < 0.3, `${who}: ${hold} (${side}): the bat is ${near.toFixed(2)} from the nearest paw`);
  }
  const k = Object.keys(at); for (let i = 0; i < k.length; i++) for (let j = 0; j < i; j++) assert.ok(moved(at[k[i]], at[k[j]]) > 0.015, `${who}: ${k[i]} and ${k[j]} look the same`);
}
// ---- a foot that stands stays where it stands ----
let worst = 0, steps = 0; const slips = [];
for (const v of [2.5, 5, 7]) {
  const d = chin('dora'); d.root.scale.setScalar(0.68); const was = [null, null], P = new T.Vector3(); let now = 0; // was: where each came down
  for (let i = 0; i < 150; i++) {
    now += DT; d.root.position.x += v * DT * 0.6; d.root.position.z += v * DT * 0.8; d.root.rotation.y = Math.atan2(0.6, 0.8); d.root.position.y = d.feet.bob * 0.2;
    pose(d, { ...still, now, run: 1, up: d.root.position.y }); d.root.updateMatrixWorld(true);
    d.feet.l.forEach((f, q) => { d.doll.j[q ? 'footR' : 'footL'].bone.getWorldPosition(P); if (i > 40 && f.on && was[q]) { const s = Math.hypot(P.x - was[q].x, P.z - was[q].z); worst = Math.max(worst, s); } if (i > 40 && f.on && !was[q]) steps++; was[q] = f.on ? was[q] ?? P.clone() : null; });
  }
}
// the rivals' feet, the same way: whole steps, at the speed each of them runs
const FEET = { gulp: ['footL', 'footR'], stilts: ['footL', 'footR'], quarry: ['footL', 'footR'], champion: ['footL', 'footR'], halley: ['footL', 'footR'], tide: ['tip1L', 'tip1R', 'tip2L', 'tip2R', 'tip3L', 'tip3R'] };
for (const [n, feet] of Object.entries(FEET)) {
  const R = rig(n), P = { ...REST, dt: DT, t: 0, vx: 5 }, was = feet.map(() => null), Q = new T.Vector3(); let bad = 0, by = '', bones; const from = steps; R.root.traverse((o) => { if (o.isSkinnedMesh) bones ??= o.skeleton.bones; });
  R.root.scale.setScalar(R.k * 1.15);
  for (let i = 0; i < 160; i++) {
    P.t += DT; R.root.position.x += 5 * DT; R.root.position.y = P.up = R.feet.bob * R.hop; R.body.position.set(0, 0, 0); R.move(P); R.root.updateMatrixWorld(true);
    R.feet.l.forEach((f, q) => { bones.find((b) => b.name === feet[q]).getWorldPosition(Q); if (i > 40 && f.on && was[q]) { const s = Math.hypot(Q.x - was[q].x, Q.z - was[q].z); if (s > bad) { bad = s; by = feet[q]; } } if (i > 40 && f.on && !was[q]) steps++; was[q] = f.on ? was[q] ?? Q.clone() : null; });
  }
  assert.ok(bad < 0.13, `${n}: his ${by} slides ${bad.toFixed(3)} while it stands`);
  assert.ok(steps - from >= 4, `${n}: only ${steps - from} steps`);
  slips.push(`${n} ${bad.toFixed(3)}`);
}
assert.ok(steps > 12, `only ${steps} steps`);
assert.ok(worst < 0.06, `a standing foot slides ${worst.toFixed(3)} before it is lifted`);
console.log(`halley models: ${ALL.length} skins, ${states} states of ${RIVALS.length} rivals, ${HOLDS.length * 4} holds, ${steps} steps, worst slip ${worst.toFixed(3)} (${slips.join(', ')})`);
