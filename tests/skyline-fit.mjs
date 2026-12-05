// Skyline Guardians: how the suit parts sit on the heroes, measured on the real meshes. Skins Dora's and Enzo's bodies
// through every clip the game plays (frames sampled across each), rides each part on its bone the way the scene does
// (model.add, then bone.attach at rest), and measures, frame by frame, in model units (the hero is 1 tall):
//   gap   - how far the part is from the skin of its own bone (or from a part on that bone that is itself held on): a
//           part floating free;
//   sink  - how deep the part goes into the body (a winding-number test on the skinned body);
//   cut   - how deep the body goes into the part (the same test on the part): an arm through a plate, the tail through
//           the pack;
//   clash - how deep one part goes into another (parts on one bone are checked at rest only: they never move apart).
// A part on a limb is not blamed where the clip already sinks that limb's own skin into the body as deep (the bare
// heroes' arms go 0.1 into the torso in some clips). The fan pack is code-built in the scene; it is rebuilt here from
// PACK in lib/skyline-suits.ts. tests/skyline-models.mjs holds the suit to FIT in the clips seen most (SEEN).
// `node tests/skyline-fit.mjs [--who dora] [--frames 4] [--only cells,pod] [--before <dir of old glbs>]` prints the table
// (it needs .checks, made by `npm run test:skyline`).
import { readFileSync } from 'node:fs';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const art = (f) => new URL(`../public/art/skyline/${f}`, import.meta.url).pathname;
await MeshoptDecoder.ready;

// ---------------------------------------------------------------------------------------------------- glb reading
function glb(file) {
  const b = readFileSync(file), jl = b.readUInt32LE(12), j = JSON.parse(b.toString('utf8', 20, 20 + jl)), bin = new Uint8Array(b.buffer, b.byteOffset + 20 + jl + 8, b.readUInt32LE(20 + jl));
  const views = j.bufferViews.map((v) => {
    const m = v.extensions?.EXT_meshopt_compression;
    if (!m) return { data: bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength), stride: v.byteStride };
    const out = new Uint8Array(m.count * m.byteStride); MeshoptDecoder.decodeGltfBuffer(out, m.count, m.byteStride, bin.subarray(m.byteOffset ?? 0, (m.byteOffset ?? 0) + m.byteLength), m.mode, m.filter ?? 'NONE');
    return { data: out, stride: m.byteStride };
  });
  const read = (i) => {
    const a = j.accessors[i], v = views[a.bufferView], size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type], bytes = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[a.componentType];
    const st = v.stride ?? bytes * size, o = a.byteOffset ?? 0, dv = new DataView(v.data.buffer, v.data.byteOffset, v.data.byteLength), out = new Float64Array(a.count * size);
    for (let k = 0; k < a.count; k++) for (let c = 0; c < size; c++) {
      const p = o + k * st + c * bytes; let x;
      switch (a.componentType) { case 5126: x = dv.getFloat32(p, true); break; case 5125: x = dv.getUint32(p, true); break; case 5123: x = dv.getUint16(p, true); if (a.normalized) x /= 65535; break; case 5122: x = dv.getInt16(p, true); if (a.normalized) x = Math.max(x / 32767, -1); break; case 5121: x = dv.getUint8(p); if (a.normalized) x /= 255; break; default: x = dv.getInt8(p); if (a.normalized) x = Math.max(x / 127, -1); }
      out[k * size + c] = x;
    }
    return out;
  };
  return { j, read };
}

// ---------------------------------------------------------------------------------------------------- 4x4 maths (column-major, as glTF)
const I4 = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
function trs(t = [0, 0, 0], q = [0, 0, 0, 1], s = [1, 1, 1]) {
  const [x, y, z, w] = q, xx = x * x, yy = y * y, zz = z * z, xy = x * y, xz = x * z, yz = y * z, wx = w * x, wy = w * y, wz = w * z;
  return [(1 - 2 * (yy + zz)) * s[0], 2 * (xy + wz) * s[0], 2 * (xz - wy) * s[0], 0, 2 * (xy - wz) * s[1], (1 - 2 * (xx + zz)) * s[1], 2 * (yz + wx) * s[1], 0, 2 * (xz + wy) * s[2], 2 * (yz - wx) * s[2], (1 - 2 * (xx + yy)) * s[2], 0, t[0], t[1], t[2], 1];
}
function inv(m) { // affine inverse
  const [a, b, c, , d, e, f, , g, h, i] = m, det = a * (e * i - f * h) - d * (b * i - c * h) + g * (b * f - c * e), r = 1 / det;
  const n = [(e * i - f * h) * r, (c * h - b * i) * r, (b * f - c * e) * r, 0, (f * g - d * i) * r, (a * i - c * g) * r, (c * d - a * f) * r, 0, (d * h - e * g) * r, (b * g - a * h) * r, (a * e - b * d) * r, 0, 0, 0, 0, 1];
  n[12] = -(n[0] * m[12] + n[4] * m[13] + n[8] * m[14]); n[13] = -(n[1] * m[12] + n[5] * m[13] + n[9] * m[14]); n[14] = -(n[2] * m[12] + n[6] * m[13] + n[10] * m[14]); return n;
}
const ap = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
const av = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z];
function slerp(a, b, t) {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (d < 0) { d = -d; s = -1; }
  const o = [0, 1, 2, 3].map((i) => a[i] * (1 - t) + b[i] * s * t), L = Math.hypot(...o); return o.map((x) => x / L);
}

// ---------------------------------------------------------------------------------------------------- the hero: rig, skin, clips
export function loadHero(who) {
  const files = [art(`${who}-v2.glb`), art(`suit/clips-${who}.glb`), art(`night/clips-${who}.glb`)].map(glb), { j, read } = files[0];
  const parent = new Map(); j.nodes.forEach((n, i) => (n.children ?? []).forEach((c) => parent.set(c, i)));
  const rest = j.nodes.map((n) => ({ t: n.translation ?? [0, 0, 0], r: n.rotation ?? [0, 0, 0, 1], s: n.scale ?? [1, 1, 1] }));
  const meshNode = j.nodes.findIndex((n) => n.skin !== undefined), skin = j.skins[j.nodes[meshNode].skin], ibm = read(skin.inverseBindMatrices);
  const prim = j.meshes[j.nodes[meshNode].mesh].primitives[0], tri = Uint32Array.from(read(prim.indices)), P = read(prim.attributes.POSITION), N = read(prim.attributes.NORMAL), J = read(prim.attributes.JOINTS_0), W = read(prim.attributes.WEIGHTS_0);
  const byName = new Map(j.nodes.map((n, i) => [n.name, i]));
  // clips: each file's channels, bound by node name onto the hero's nodes
  const clips = {};
  for (const f of files) for (const a of f.j.animations ?? []) {
    const ch = [];
    for (const c of a.channels) {
      const nm = f.j.nodes[c.target.node].name, node = byName.get(nm); if (node === undefined || !['rotation', 'translation', 'scale'].includes(c.target.path)) continue;
      const s = a.samplers[c.sampler], times = f.read(s.input), vals = f.read(s.output), w = c.target.path === 'rotation' ? 4 : 3, cubic = s.interpolation === 'CUBICSPLINE';
      ch.push({ node, path: c.target.path, times, vals, w, step: s.interpolation === 'STEP', cubic });
    }
    const end = Math.max(...ch.map((c) => c.times[c.times.length - 1]));
    clips[a.name] = { ch, end };
  }
  /** every node's world matrix with a clip at time t (null: the rest pose) */
  function pose(clip, t) {
    const loc = rest.map((r) => ({ t: r.t, r: r.r, s: r.s }));
    if (clip) for (const c of clips[clip].ch) {
      const T = c.times, n = T.length; let k = 0; while (k < n - 1 && T[k + 1] <= t) k++;
      const get = (i) => { const o = c.cubic ? (i * 3 + 1) * c.w : i * c.w; return Array.from(c.vals.subarray(o, o + c.w)); };
      let v; if (k >= n - 1 || c.step) v = get(k); else { const u = Math.min(1, Math.max(0, (t - T[k]) / (T[k + 1] - T[k]))), a = get(k), b = get(k + 1); v = c.path === 'rotation' ? slerp(a, b, u) : a.map((x, i) => x + (b[i] - x) * u); }
      loc[c.node] = { ...loc[c.node], [c.path === 'rotation' ? 'r' : c.path === 'translation' ? 't' : 's']: v };
    }
    const world = new Array(j.nodes.length);
    const get = (i) => world[i] ?? (world[i] = parent.has(i) ? mul(get(parent.get(i)), trs(loc[i].t, loc[i].r, loc[i].s)) : trs(loc[i].t, loc[i].r, loc[i].s));
    for (let i = 0; i < j.nodes.length; i++) get(i);
    return world;
  }
  const region = new Uint8Array(P.length / 3), jointName = skin.joints.map((x) => j.nodes[x].name);
  for (let v = 0; v < region.length; v++) { let b = 0; for (let k = 1; k < 4; k++) if (W[v * 4 + k] > W[v * 4 + b]) b = k; region[v] = J[v * 4 + b]; }
  /** the skinned body (positions and normals, model space) */
  function body(world) {
    const M = skin.joints.map((x, i) => mul(world[x], Array.from(ibm.subarray(i * 16, i * 16 + 16)))), n = P.length / 3, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
    for (let v = 0; v < n; v++) {
      let px = 0, py = 0, pz = 0, nx = 0, ny = 0, nz = 0;
      for (let k = 0; k < 4; k++) { const w = W[v * 4 + k]; if (!w) continue; const m = M[J[v * 4 + k]], x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], a = N[v * 3], b = N[v * 3 + 1], c = N[v * 3 + 2];
        px += w * (m[0] * x + m[4] * y + m[8] * z + m[12]); py += w * (m[1] * x + m[5] * y + m[9] * z + m[13]); pz += w * (m[2] * x + m[6] * y + m[10] * z + m[14]);
        nx += w * (m[0] * a + m[4] * b + m[8] * c); ny += w * (m[1] * a + m[5] * b + m[9] * c); nz += w * (m[2] * a + m[6] * b + m[10] * c); }
      const L = Math.hypot(nx, ny, nz) || 1; pos.set([px, py, pz], v * 3); nor.set([nx / L, ny / L, nz / L], v * 3);
    }
    return { pos, nor, tri, region, jointName };
  }
  const bone = (name) => byName.get(name.replace('.', '')) ?? byName.get(name);
  // three.js drops the dot (armL); the glb keeps Blender's names (arm.L)
  for (const n of [...byName.keys()]) if (n.includes('.')) byName.set(n.replace('.', ''), byName.get(n));
  return { who, clips, pose, body, bone, rest: pose(null, 0) };
}

// ---------------------------------------------------------------------------------------------------- the parts
/**
 * Every suit part, and the code-built pack's pieces (from PACK), as triangles in model space at rest, with its bone, its
 * slot and its own inside test (a winding-number occupancy, like the body's: the parts are rigid, so it is built once in
 * the rest frame and points are carried back into it). `dir` reads the glbs from somewhere else (the old ones, for the
 * before numbers).
 */
export function loadParts(SLOTS, PACK, { dir = null } = {}) {
  const out = [];
  for (const sl of SLOTS) {
    const { j, read } = glb(dir ? `${dir}/suit-${sl.id}.glb` : art(`suit/suit-${sl.id}.glb`));
    for (const nd of j.nodes) {
      if (nd.mesh === undefined) continue; const pos = [], tri = [];
      for (const p of j.meshes[nd.mesh].primitives) { const P = read(p.attributes.POSITION), ix = read(p.indices), base = pos.length / 3; for (const x of P) pos.push(x); for (const i of ix) tri.push(i + base); }
      out.push(solid({ name: nd.name, slot: sl.id, tier: nd.extras.tier, bone: nd.extras.bone, pos: Float64Array.from(pos), tri: Uint32Array.from(tri) }));
    }
  }
  if (PACK) for (const b of PACK.pieces) out.push(solid({ name: `pack-${b.name}`, slot: 'pack', tier: 0, bone: 'body', ...(b.kind === 'cyl' ? cylMesh(b) : boxMesh(b)) }));
  return out;
}
function solid(p) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let v = 0; v < p.pos.length; v += 3) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p.pos[v + i]); hi[i] = Math.max(hi[i], p.pos[v + i]); }
  return { ...p, lo, hi, occ: occupancy(p.pos, p.tri) };
}
/** the pack's pieces as the scene builds them (centre and size in the three.js frame) */
function boxMesh({ at, size }) {
  const pos = [], tri = [], [cx, cy, cz] = at, [w, h, d] = size;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) pos.push(cx + sx * w / 2, cy + sy * h / 2, cz + sz * d / 2);
  const q = (a, b, c, e) => tri.push(a, b, c, a, c, e); // outward faces, corners indexed (sx, sy, sz) as bits 4, 2, 1
  q(0, 1, 3, 2); q(4, 6, 7, 5); q(0, 4, 5, 1); q(2, 3, 7, 6); q(0, 2, 6, 4); q(1, 5, 7, 3);
  return { pos: Float64Array.from(pos), tri: Uint32Array.from(tri) };
}
function cylMesh({ at, size }, n = 24) {
  const pos = [], tri = [], [cx, cy, cz] = at, [r, h] = size;
  for (let k = 0; k < n; k++) { const a = (2 * Math.PI * k) / n; for (const s of [-1, 1]) pos.push(cx + r * Math.cos(a), cy + (s * h) / 2, cz + r * Math.sin(a)); }
  const bot = pos.length / 3; pos.push(cx, cy - h / 2, cz); const top = bot + 1; pos.push(cx, cy + h / 2, cz);
  for (let k = 0; k < n; k++) { const a = k * 2, b = ((k + 1) % n) * 2; tri.push(a, a + 1, b + 1, a, b + 1, b, bot, a, b, top, b + 1, a + 1); }
  return { pos: Float64Array.from(pos), tri: Uint32Array.from(tri) };
}
/** closest distance from p to a part's surface at rest, by its triangles (for parts holding each other on) */
function surfDist(part, p) {
  let best = 1e9; const T = part.tri, P = part.pos;
  for (let t = 0; t < T.length; t += 3) { const a = [P[T[t] * 3], P[T[t] * 3 + 1], P[T[t] * 3 + 2]], b = [P[T[t + 1] * 3], P[T[t + 1] * 3 + 1], P[T[t + 1] * 3 + 2]], c = [P[T[t + 2] * 3], P[T[t + 2] * 3 + 1], P[T[t + 2] * 3 + 2]];
    if (Math.min(a[0], b[0], c[0]) > p[0] + best || Math.max(a[0], b[0], c[0]) < p[0] - best || Math.min(a[1], b[1], c[1]) > p[1] + best || Math.max(a[1], b[1], c[1]) < p[1] - best || Math.min(a[2], b[2], c[2]) > p[2] + best || Math.max(a[2], b[2], c[2]) < p[2] - best) continue;
    const q = closest(p, a, b, c); best = Math.min(best, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); }
  return best;
}


// ---------------------------------------------------------------------------------------------------- spatial queries
const K = (i, k, l) => ((i + 512) * 1024 + (k + 512)) * 1024 + (l + 512);
class Grid {
  constructor(cell) { this.c = cell; this.m = new Map(); }
  key(x, y, z) { return K(Math.floor(x / this.c), Math.floor(y / this.c), Math.floor(z / this.c)); }
  add(x, y, z, v) { const k = this.key(x, y, z); let a = this.m.get(k); if (!a) this.m.set(k, (a = [])); a.push(v); }
  near(x, y, z, r, f) { const c = this.c, x0 = Math.floor((x - r) / c), x1 = Math.floor((x + r) / c), y0 = Math.floor((y - r) / c), y1 = Math.floor((y + r) / c), z0 = Math.floor((z - r) / c), z1 = Math.floor((z + r) / c);
    for (let i = x0; i <= x1; i++) for (let k = y0; k <= y1; k++) for (let l = z0; l <= z1; l++) { const a = this.m.get(K(i, k, l)); if (a) for (const v of a) f(v); } }
}
/** closest point on triangle abc to p (Ericson) */
function closest(p, a, b, c) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], ap_ = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const d1 = dot(ab, ap_), d2 = dot(ac, ap_); if (d1 <= 0 && d2 <= 0) return a;
  const bp = [p[0] - b[0], p[1] - b[1], p[2] - b[2]], d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return b;
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return [a[0] + ab[0] * v, a[1] + ab[1] * v, a[2] + ab[2] * v]; }
  const cp = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return c;
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return [a[0] + ac[0] * w, a[1] + ac[1] * w, a[2] + ac[2] * w]; }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return [b[0] + (c[0] - b[0]) * w, b[1] + (c[1] - b[1]) * w, b[2] + (c[2] - b[2]) * w]; }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den; return [a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w];
}
// ---------------------------------------------------------------------------------------------------- the body's inside
// The heroes' meshes are several closed shells pushed into each other (the legs, arms and tail into the torso), so the
// nearest surface's normal can't tell inside from out. Instead: rays along each axis through a fine grid of columns,
// each crossing counted +1 going in and -1 coming out (the winding number), sorted along the column. A point is inside
// where the count is above 0, and how deep is the shortest way out along the six axis directions. The parts are piles of
// closed pieces too, and use the same test.
const OC = 0.004;
export function occupancy(pos, tri) {
  const axes = [];
  for (let ax = 0; ax < 3; ax++) {
    const u = (ax + 1) % 3, w = (ax + 2) % 3, cols = new Map();
    for (let t = 0; t < tri.length; t += 3) {
      const A = tri[t] * 3, B = tri[t + 1] * 3, C = tri[t + 2] * 3;
      const au = pos[A + u], aw = pos[A + w], bu = pos[B + u], bw = pos[B + w], cu = pos[C + u], cw = pos[C + w];
      const den = (bw - cw) * (au - cu) + (cu - bu) * (aw - cw); if (Math.abs(den) < 1e-14) continue;
      const nax = (bu - au) * (cw - aw) - (bw - aw) * (cu - au); // the normal's ax part (u x w = ax)
      const i0 = Math.ceil(Math.min(au, bu, cu) / OC - 0.5 - 1e-3), i1 = Math.floor(Math.max(au, bu, cu) / OC - 0.5 - 1e-3), k0 = Math.ceil(Math.min(aw, bw, cw) / OC - 0.5 - 1e-3), k1 = Math.floor(Math.max(aw, bw, cw) / OC - 0.5 - 1e-3);
      for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) {
        const pu = (i + 0.5 + 1e-3) * OC, pw = (k + 0.5 + 1e-3) * OC, l1 = ((bw - cw) * (pu - cu) + (cu - bu) * (pw - cw)) / den, l2 = ((cw - aw) * (pu - cu) + (au - cu) * (pw - cw)) / den, l3 = 1 - l1 - l2;
        if (l1 < 0 || l2 < 0 || l3 < 0) continue;
        const key = (i + 4096) * 8192 + (k + 4096); let c = cols.get(key); if (!c) cols.set(key, (c = []));
        c.push(l1 * pos[A + ax] + l2 * pos[B + ax] + l3 * pos[C + ax], nax < 0 ? 1 : -1);
      }
    }
    // each column: the crossings sorted, as [position, winding after it]
    for (const [key, c] of cols) { const idx = []; for (let q = 0; q < c.length; q += 2) idx.push(q); idx.sort((x, y) => c[x] - c[y]); const o = new Float64Array(idx.length * 2); let wn = 0; idx.forEach((q, r) => { wn += c[q + 1]; o[r * 2] = c[q]; o[r * 2 + 1] = wn; }); cols.set(key, o); }
    axes.push({ u, w, cols });
  }
  /** how deep p is inside the body along the axes (0: outside) */
  return function depth(x, y, z) {
    const p = [x, y, z]; let best = 1e9;
    for (let ax = 0; ax < 3; ax++) {
      const { u, w, cols } = axes[ax], c = cols.get((Math.floor(p[u] / OC) + 4096) * 8192 + (Math.floor(p[w] / OC) + 4096)); if (!c) return 0;
      const m = c.length / 2; let lo = 0, hi = m; while (lo < hi) { const q = (lo + hi) >> 1; if (c[q * 2] <= p[ax]) lo = q + 1; else hi = q; } // lo: crossings at or before p
      const wn = lo ? c[(lo - 1) * 2 + 1] : 0; if (wn <= 0) return 0;
      let a = lo - 1; while (a > 0 && c[(a - 1) * 2 + 1] > 0) a--; let b = lo; while (b < m && c[b * 2 + 1] > 0) b++;
      best = Math.min(best, p[ax] - c[a * 2], b < m ? c[b * 2] - p[ax] : 1e9);
    }
    return best;
  };
}

// ---------------------------------------------------------------------------------------------------- the measurement
/** the frames each clip is sampled at (the game's clips are short loops: n frames spread over each) */
export function frames(hero, names, n = 6) { const out = []; for (const c of names) { const e = hero.clips[c]?.end ?? 0; for (let k = 0; k < n; k++) out.push([c, (e * k) / Math.max(1, n - 1)]); } return out; }
/** which skin holds a part on: its own bone's (three.js names drop the dot, the glbs keep it) */
const OWN = { body: ['body', 'root'], 'arm.L': ['arm.L'], 'arm.R': ['arm.R'], 'leg.L': ['leg.L'], 'leg.R': ['leg.R'], head: ['head'], tail: ['tail'] };
/** part pairs never drawn together: the pack's lip rings give way to Thruster I's ducts */
export const APART = (a, b) => (a.startsWith('pack-ring') && b.startsWith('thruster-')) || (b.startsWith('pack-ring') && a.startsWith('thruster-'));
/**
 * Measure every part (on its bone) against the body and against each other, over the frames.
 * Per part, the worst over the frames (model units: the hero is 1 tall, x2.3 in the city) and the frame it happened at:
 *   gap   - how far it is from its own bone's skin (0 when it touches it, or touches a part of its own slot, or of the
 *           pack, that does): a part floating free. Worn alone, so a part can't hang off a part of another upgrade;
 *   reach - the furthest any of its vertices is from the body's surface (how far it sticks out);
 *   sink  - how deep its vertices go into the body;
 *   cut   - how deep the body's outer skin goes into it, and whose skin: an arm through a plate, the tail through the pack;
 *   clash - how deep it goes into another part that can be worn with it. Pairs on one bone never move apart, so they
 *           are measured at rest only (and parts of one slot are built to nest, so not at all).
 */
export function measure(hero, parts, frameList) {
  const res = new Map(parts.map((p) => [p.name, { gap: 0, reach: 0, sink: 0, cut: 0, clash: 0, at: {} }]));
  const restBone = parts.map((p) => hero.rest[hero.bone(p.bone)]);
  const worst = (r, k, v, where) => { if (v > r[k]) { r[k] = v; r.at[k] = where; } };
  // held on through each other: parts of one slot (or the pack) touching at rest, on the same bone (they never move apart)
  const mates = parts.map((a, i) => parts.map((b, k) => k).filter((k) => k !== i && parts[k].bone === a.bone && (parts[k].slot === a.slot || parts[k].slot === 'pack') && !APART(a.name, parts[k].name) &&
    parts[k].lo.every((x, d) => x <= a.hi[d] + 0.015 && a.lo[d] <= parts[k].hi[d] + 0.015) && (() => { for (let v = 0; v < a.pos.length; v += 3) if (surfDist(parts[k], [a.pos[v], a.pos[v + 1], a.pos[v + 2]]) <= 0.015) return true; return false; })()));
  for (const [clip, t] of frameList) {
    const where = clip ? `${clip}@${t.toFixed(2)}` : 'rest', world = hero.pose(clip, t), B = hero.body(world), n = B.pos.length / 3, depth = occupancy(B.pos, B.tri);
    // the outer skin: vertices with open air just off them (the shells' buried parts don't count), in a fine grid for the
    // close search and a coarse one (every 4th vertex) for far points; and every vertex per bone for the held-on test
    // (and every vertex per bone, with whether it is buried: where a limb goes into the body, so do the parts on it)
    const outer = [], all = [new Grid(0.025), new Grid(0.06)], limb = new Map(), skin = new Map(), buried = new Uint8Array(n);
    for (let v = 0; v < n; v++) { const x = B.pos[v * 3], y = B.pos[v * 3 + 1], z = B.pos[v * 3 + 2], a = B.nor[v * 3] * 0.006, b = B.nor[v * 3 + 1] * 0.006, c = B.nor[v * 3 + 2] * 0.006;
      const jn = B.jointName[B.region[v]]; let lg = limb.get(jn); if (!lg) limb.set(jn, (lg = new Grid(0.02))); lg.add(x, y, z, v);
      let ga = skin.get(jn); if (!ga) skin.set(jn, (ga = [new Grid(0.025), new Grid(0.06)])); ga[0].add(x, y, z, v); if (v % 4 === 0) ga[1].add(x, y, z, v);
      if (depth(x + a, y + b, z + c) && depth(x - a, y - b, z - c)) { buried[v] = 1; continue; }
      outer.push(v);
      all[0].add(x, y, z, v); if (outer.length % 4 === 0) all[1].add(x, y, z, v); }
    const nearest = (G, x, y, z) => { let best = 1e18; const f = (k) => { const e = (B.pos[k * 3] - x) ** 2 + (B.pos[k * 3 + 1] - y) ** 2 + (B.pos[k * 3 + 2] - z) ** 2; if (e < best) best = e; };
      G[0].near(x, y, z, 0.025, f); if (best > 0.025 ** 2) G[1].near(x, y, z, 0.18, f); return Math.sqrt(Math.min(best, 0.18 ** 2)); };
    // a limb's part in the body no deeper than the limb's own skin round it is buried: the clip puts the limb there, not
    // the part (the bare hero's arms go 0.1 into the torso in some clips). Round it: the part's own bone's skin within 0.06,
    // as deep as its deepest buried vertex there, give or take 0.012. A part pushed into its own limb still counts.
    const under = (k) => { const a = B.nor[k * 3] * 0.006, b = B.nor[k * 3 + 1] * 0.006, c = B.nor[k * 3 + 2] * 0.006, x = B.pos[k * 3], y = B.pos[k * 3 + 1], z = B.pos[k * 3 + 2]; return Math.min(depth(x + a, y + b, z + c), depth(x - a, y - b, z - c)); };
    const limbIn = (bone, x, y, z, d) => { let deep = 0; for (const j of OWN[bone]) limb.get(j)?.near(x, y, z, 0.06, (v) => { if (buried[v] && (B.pos[v * 3] - x) ** 2 + (B.pos[v * 3 + 1] - y) ** 2 + (B.pos[v * 3 + 2] - z) ** 2 <= 0.0036) deep = Math.max(deep, under(v)); }); return d <= deep + 0.012; };
    const whose = (x, y, z) => { let best = 1e9, j = ''; for (const [jn, g] of limb) g.near(x, y, z, 0.06, (v) => { const e = (B.pos[v * 3] - x) ** 2 + (B.pos[v * 3 + 1] - y) ** 2 + (B.pos[v * 3 + 2] - z) ** 2; if (e < best) { best = e; j = jn; } }); return j; };
    const M = parts.map((p, i) => mul(world[hero.bone(p.bone)], inv(restBone[i]))), Mi = M.map(inv);
    const P = parts.map((p, i) => { const o = new Float64Array(p.pos.length); for (let v = 0; v < p.pos.length; v += 3) o.set(ap(M[i], p.pos[v], p.pos[v + 1], p.pos[v + 2]), v); return o; });
    const box = P.map((o) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let v = 0; v < o.length; v += 3) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], o[v + i]); hi[i] = Math.max(hi[i], o[v + i]); } return { lo, hi }; });
    const touch = parts.map((q, i) => {
      const r = res.get(q.name), o = P[i], mine = OWN[q.bone].map((j) => skin.get(j)).filter(Boolean); let gap = 1e9, reach = 0, sink = 0, sinkIn = '', cut = 0, cutBy = '';
      for (let v = 0; v < o.length; v += 3) {
        const x = o[v], y = o[v + 1], z = o[v + 2], d = depth(x, y, z);
        if (d > 0) { if (mine.length) gap = 0; if (q.bone !== 'body' && limbIn(q.bone, x, y, z, d)) continue; const e = Math.min(d, nearest(all, x, y, z)); if (e > sink) { sink = e; sinkIn = whose(x, y, z); } continue; }
        reach = Math.max(reach, nearest(all, x, y, z)); for (const G of mine) gap = Math.min(gap, nearest(G, x, y, z));
      }
      const { lo, hi } = box[i];
      for (const v of outer) { const x = B.pos[v * 3], y = B.pos[v * 3 + 1], z = B.pos[v * 3 + 2]; if (x < lo[0] || y < lo[1] || z < lo[2] || x > hi[0] || y > hi[1] || z > hi[2]) continue;
        const [a, b, c] = ap(Mi[i], x, y, z), d = q.occ(a, b, c); if (d > cut && !(q.bone !== 'body' && limbIn(q.bone, x, y, z, d))) { cut = d; cutBy = B.jointName[B.region[v]]; } }
      worst(r, 'reach', reach, where); worst(r, 'sink', sink, `${where} in ${sinkIn}`); worst(r, 'cut', cut, `${where} by ${cutBy}`); return gap;
    });
    // part against part
    for (let i = 0; i < parts.length; i++) for (let k = 0; k < parts.length; k++) {
      const a = parts[i], b = parts[k]; if (i === k || APART(a.name, b.name) || (a.bone === b.bone && (clip || a.slot === b.slot))) continue;
      if (box[i].lo.some((x, d) => x > box[k].hi[d]) || box[k].lo.some((x, d) => x > box[i].hi[d])) continue;
      let deep = 0; for (let v = 0; v < P[i].length; v += 3) { const [x, y, z] = ap(Mi[k], P[i][v], P[i][v + 1], P[i][v + 2]); deep = Math.max(deep, b.occ(x, y, z)); }
      worst(res.get(a.name), 'clash', deep, `${where} in ${b.name}`);
    }
    // held on: touching its own skin, or a mate that is (to within 1.5 cm in model units)
    const held = new Set(parts.map((_, i) => i).filter((i) => touch[i] <= 0.015)); let grew = true;
    while (grew) { grew = false; parts.forEach((_, i) => { if (!held.has(i) && mates[i].some((k) => held.has(k))) { held.add(i); grew = true; } }); }
    parts.forEach((q, i) => worst(res.get(q.name), 'gap', held.has(i) ? 0 : Math.min(touch[i], 0.18), where));
  }
  return res;
}
/** what the suit must meet, in model units (x2.3 in the city): every part on, nothing through anything */
export const FIT = { gap: 0.015, sink: 0.03, cut: 0.012, clash: 0.012 };
/** the clips seen most (idle, flying, the dash, landing, the powers, the night show's photo wave): held to FIT; the rest
 * (turns, the charge, carrying, hurt, knocked out and back up, cheering) are reported apart */
export const SEEN = ['sk-hover', 'sk-stand', 'sk-fly', 'sk-dash', 'sk-land', 'sk-shield', 'sk-tractor', 'sk-rockets', 'sk-photo'];

// ---------------------------------------------------------------------------------------------------- the report
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const { SLOTS, PACK } = await import('../.checks/skyline-suits.js'), { HERO_CLIPS } = await import('../.checks/skyline-game.js');
  const arg = (n, d) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : d);
  const whos = arg('--who') ? [arg('--who')] : ['dora', 'enzo'], per = Number(arg('--frames', 4)), only = arg('--only');
  // --before <dir>: the old glbs (from git) and the old pack, a box with arms and rings out at the head's sides
  const OLD_PACK = { pieces: [{ name: 'box', kind: 'box', at: [0, 0.47, -0.2], size: [0.3, 0.26, 0.12] }, ...[1, -1].flatMap((s) => [{ name: `arm-${s > 0 ? 'L' : 'R'}`, kind: 'box', at: [s * 0.2, 0.55, -0.22], size: [0.2, 0.035, 0.035] }, { name: `ring-${s > 0 ? 'L' : 'R'}`, kind: 'cyl', at: [s * 0.32, 0.55, -0.22], size: [0.11, 0.06] }])] };
  const before = arg('--before'), parts = loadParts(SLOTS, before ? OLD_PACK : PACK, { dir: before }).filter((p) => !only || only.split(',').some((o) => p.name.startsWith(o)));
  let bad = 0;
  for (const who of whos) {
    const h = loadHero(who), all = [...new Set(Object.values(HERO_CLIPS))].filter((c) => h.clips[c]);
    for (const [label, names] of [['seen clips and rest', all.filter((c) => SEEN.includes(c))], ['other clips', all.filter((c) => !SEEN.includes(c))]]) {
      const t0 = Date.now(), r = measure(h, parts, [...(label.endsWith('rest') ? [[null, 0]] : []), ...frames(h, names, per)]);
      console.log(`\n${who}, ${label}: ${names.length} clips x ${per} frames (${((Date.now() - t0) / 1000).toFixed(1)} s); model units (the hero is 1 tall; x2.3 in the city); * over the limit`);
      console.log('part'.padEnd(22), ...['gap', 'reach', 'sink', 'cut', 'clash'].map((k) => k.padStart(7)), ' worst at');
      for (const [n, v] of r) { const f = (k) => (v[k].toFixed(3) + (FIT[k] !== undefined && v[k] > FIT[k] ? '*' : ' ')).padStart(7); if (['gap', 'sink', 'cut', 'clash'].some((k) => v[k] > FIT[k])) bad++;
        console.log(n.padEnd(22), f('gap'), f('reach'), f('sink'), f('cut'), f('clash'), ' ', JSON.stringify(v.at)); }
    }
  }
  console.log(`\n${bad} part rows over the limits`, JSON.stringify(FIT));
}
