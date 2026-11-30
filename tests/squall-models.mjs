// Painted models: every main bone of Dora and Enzo must carry skin. A failed skinning exports a model that looks right
// standing still and never moves (it shipped that way once), so the weights in each .glb are read and summed per joint.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const MAIN = ['body', 'head', 'arm.L', 'arm.R', 'leg.L', 'leg.R', 'ear.L', 'ear.R', 'tail'];
export function boneWeights(file) {
  const b = readFileSync(file); assert.equal(b.toString('latin1', 0, 4), 'glTF');
  const jl = b.readUInt32LE(12), j = JSON.parse(b.toString('utf8', 20, 20 + jl)), bin = b.subarray(20 + jl + 8);
  const read = (i) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], n = { 5121: 1, 5123: 2, 5126: 4 }[a.componentType], out = [];
    assert.ok(!v.extensions, 'weights are stored uncompressed');
    const st = v.byteStride ?? n * 4, o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    for (let k = 0; k < a.count; k++) for (let c = 0; c < 4; c++) { const p = o + k * st + c * n; out.push(n === 1 ? (a.normalized ? bin[p] / 255 : bin[p]) : n === 2 ? (a.normalized ? bin.readUInt16LE(p) / 65535 : bin.readUInt16LE(p)) : bin.readFloatLE(p)); }
    return out;
  };
  const sum = {}; let total = 0;
  for (const nd of j.nodes) {
    if (nd.mesh === undefined || nd.skin === undefined) continue;
    const names = j.skins[nd.skin].joints.map((x) => j.nodes[x].name);
    for (const p of j.meshes[nd.mesh].primitives) {
      const J = read(p.attributes.JOINTS_0), W = read(p.attributes.WEIGHTS_0);
      W.forEach((w, k) => { if (w > 0) { sum[names[J[k]]] = (sum[names[J[k]]] ?? 0) + w; total += w; } });
    }
  }
  return { sum, total };
}
export function checkModel(file) {
  const { sum, total } = boneWeights(file);
  for (const n of MAIN) assert.ok((sum[n] ?? 0) > total * 0.005, `${file}: ${n} carries no skin (${Math.round(sum[n] ?? 0)} of ${Math.round(total)})`);
  assert.ok((sum.neutral_bone ?? 0) < total * 0.01, `${file}: ${Math.round(sum.neutral_bone)} vertices stuck on no bone`);
}
for (const who of ['dora', 'enzo']) checkModel(new URL(`../public/art/squall/${who}.glb`, import.meta.url).pathname);
console.log('squall models: every main bone carries skin');
