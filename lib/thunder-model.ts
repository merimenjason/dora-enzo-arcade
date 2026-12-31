// Lend Me Your Thunder: the sculpted bodies. A model is one skin with bones in it, and one picture (art/thunder/pack.py makes the files).
// The bones of a skin ARE the joints of a Rig from thunder-rig.ts: at rest every joint lies straight in the figure's own space, so a pose
// that turns a joint turns the skin about the figure's axes, whatever way the bone was laid in the sculpting tool.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { Rig, Row } from './thunder-rig.js';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { attribute, texture, uniformArray, varying, vec3, float, mix, smoothstep, positionGeometry, mx_noise_float, sRGBTransferEOTF, abs, uniform, max, dot, normalWorld, positionViewDirection, normalView } = TSL as N;
/** every skeleton has as many bones as the largest: then all bodies share one shader */
const BONES = 32;
export type Name = 'dora' | 'enzo' | 'tail' | 'elk' | 'heron' | 'bell' | 'eel' | 'coil' | 'storm' | 'murk' | 'brute';
interface Head {
  name: Name;
  n: number;
  lo: number[];
  hi: number[];
  /** name, parent, and how it lies at rest: three rows of four */ bones: [string, number, ...number[]][];
  eyes: number[][];
  parts: Record<string, [number, number, number, number]>;
}
export interface Model {
  name: Name;
  geo: THREE.BufferGeometry;
  /** its own space: 1.8 across the longest side, x to its left, y up, z to the front */ bones: { name: string; up: number; at: THREE.Vector3 }[];
  eyes: number[][];
  skin: THREE.Texture | null;
}
/** the file as pack.mjs wrote it */
async function unpack(b: ArrayBuffer): Promise<Model> {
  await MeshoptDecoder.ready;
  const v = new DataView(b),
    l = v.getUint32(4, true),
    h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, l))) as Head,
    list = (k: string) => {
      const [at, len, count, stride] = h.parts[k],
        out = new Uint8Array(count * stride),
        src = new Uint8Array(b, 8 + l + at, len);
      if (k === 'index') MeshoptDecoder.decodeIndexBuffer(out, count, stride, src);
      else MeshoptDecoder.decodeVertexBuffer(out, count, stride, src);
      return out.buffer;
    },
    q = new Uint16Array(list('at')),
    n = new Int8Array(list('normal')),
    at = new Float32Array(h.n * 3),
    nn = new Float32Array(h.n * 3),
    g = new THREE.BufferGeometry();
  for (let i = 0; i < h.n; i++)
    for (let k = 0; k < 3; k++) {
      at[i * 3 + k] = h.lo[k] + (q[i * 4 + k] / 65535) * (h.hi[k] - h.lo[k]);
      nn[i * 3 + k] = n[i * 4 + k] / 127;
    }
  g.setAttribute('position', new THREE.BufferAttribute(at, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(list('uv')), 2, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(list('joint')), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(list('weight')), 4, true));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(list('index')), 1));
  return { name: h.name, geo: g, eyes: h.eyes, skin: null, bones: h.bones.map(([name, up, ...r]) => ({ name, up, at: new THREE.Vector3(r[3], r[7], r[11]) })) };
}
const got = new Map<Name, Model>(),
  asked = new Map<Name, Promise<Model>>();
/** fetched once; whoever asks again gets the same. A line that was cut may be tried again */
export function fetchModel(name: Name): Promise<Model> {
  let p = asked.get(name);
  if (!p) {
    const file = (e: string) =>
      fetch(`/art/thunder/${name}.${e}`).then((r) => {
        if (!r.ok) throw new Error(`${name}.${e}: ${r.status}`);
        return r;
      });
    p = Promise.all([
      file('bin')
        .then((r) => r.arrayBuffer())
        .then(unpack),
      name === 'tail'
        ? null
        : file('webp')
            .then((r) => r.blob())
            .then((b) => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })),
    ]).then(([m, i]) => {
      if (i) {
        const t = (m.skin = new THREE.Texture(i));
        t.flipY = false;
        // turned into light by the coat: smaller copies in sRGB would need a step that blocks the page while it is built
        t.colorSpace = THREE.NoColorSpace;
        t.anisotropy = 4;
        t.needsUpdate = true;
      }
      got.set(name, m);
      return m;
    });
    p.catch(() => asked.delete(name));
    asked.set(name, p);
  }
  return p;
}
export const model = (name: Name) => got.get(name);
/** THE ONE PLACE for left and right: in the files L is the figure's own left (+x); in the rules and in every pose of this game L is the
 *  side of -x, where the first hoof stands. So the names change sides here, and nowhere else */
export const other = (n: string) => n.replace(/([LR])$/, (s) => (s === 'L' ? 'R' : 'L'));
/** the joints of a model as rows of a rig, `k` times as large, with its feet (or whatever `y` says) on zero */
export function rowsOf(m: Model, k: number, y = 0.9): Row[] {
  return m.bones
    .filter((b) => b.up >= 0)
    .map((b) => {
      const u = m.bones[b.up],
        top = u.up < 0;
      return [other(b.name), top ? '' : other(u.name), (b.at.x - (top ? 0 : u.at.x)) * k, (b.at.y - (top ? -y : u.at.y)) * k, (b.at.z - (top ? 0 : u.at.z)) * k];
    });
}
/** the skin over the joints of a rig. `to` takes the model's space to the space of the rig at rest */
export function skinned(m: Model, r: Rig, mat: THREE.Material, to: THREE.Matrix4, name: (bone: string) => string = other) {
  const at = r.places(),
    root = r.root as unknown as THREE.Bone,
    bones: THREE.Bone[] = [],
    inv: THREE.Matrix4[] = [];
  for (const b of m.bones) {
    const n = name(b.name),
      p = at[n];
    bones.push((p ? r.j[n] : root) as THREE.Bone);
    inv.push(p ? new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z).multiply(to) : to.clone());
  }
  while (bones.length < BONES) {
    bones.push(bones[0]);
    inv.push(inv[0]);
  }
  const q = new THREE.SkinnedMesh(m.geo, mat);
  q.bind(new THREE.Skeleton(bones, inv), new THREE.Matrix4());
  q.castShadow = true;
  // it goes where its bones go: the box of the standing figure says nothing
  q.frustumCulled = false;
  r.root.add(q);
  return q;
}
export const scaled = (k: number, y = 0.9) => new THREE.Matrix4().makeScale(k, k, k).setPosition(0, y * k, 0);

// ---------------------------------------------------------------- what they wear
/** the painting, as light */
export const paint = (m: Model): N => sRGBTransferEOTF(texture(m.skin!).rgb);
/** how much of a place is ice: pale and blue */
export const iceOf = (c: N): N => smoothstep(0.02, 0.14, c.b.sub(c.r)).mul(smoothstep(0.12, 0.4, c.b));
export interface Lit {
  /** how much light stands in each bone, 0 to 1 */ v: number[];
  node: N;
}
/** light that lives in the bones: every corner of the skin takes it from the bones that hold it */
export function boneLight(): Lit {
  const v = Array.from({ length: BONES }, () => 0),
    u = uniformArray(v, 'float'),
    i = attribute('skinIndex', 'uvec4'),
    w = attribute('skinWeight', 'vec4');
  return { v, node: varying(u.element(i.x).mul(w.x).add(u.element(i.y).mul(w.y)).add(u.element(i.z).mul(w.z)).add(u.element(i.w).mul(w.w))) };
}
/** the thin bright lines that run through a body with a bolt in it: 1 on a line. `n` is how fine they are */
export const veins = (n: number): N => {
  const p = positionGeometry.mul(n),
    a = abs(mx_noise_float(p)),
    b = abs(mx_noise_float(p.mul(2.3).add(7)));
  return smoothstep(0.075, 0.0, a).add(smoothstep(0.06, 0, b).mul(0.5)).clamp(0, 1);
};
/** a thin rim of light on whatever turns away from the eye */
export const edgeOf = (k = 3): N => float(1).sub(dot(normalView, positionViewDirection).clamp(0, 1)).pow(k);
export { max, mix, normalWorld, uniform, vec3 };
