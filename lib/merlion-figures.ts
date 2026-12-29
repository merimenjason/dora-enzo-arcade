// Merlion on Leave: the three that matter. The statue and the two chinchillas are sculpted (statue.bin, the lighter cub.bin and
// chinchilla.bin in public/merlion) and carved, furred and dressed here. The statue's jaw, cheeks, mane and tail move in its vertex shader.
import * as T from 'three/webgpu';
import { Fn, If, abs, atan, attribute, cos, exp, float, fract, max, min, mix, mx_noise_float, normalGeometry, normalView, positionGeometry, positionViewDirection, pow, sin, smoothstep, step, texture, uniform, vec2, vec3 } from 'three/tsl';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
/** how the sculpt is stood up: raised so the tail clears the ground, and a little larger */
const UP = 0.31, K = 1.04; export const TALL = (9.61 + UP) * K;
const put = (x: number, y: number, z: number): [number, number, number] => [x * 1.09 * K, (6.25 + (y - 6.2) * 1.06 + UP) * K, (0.62 + z * 1.06) * K];
/** where the eyes and brows sit, in the statue's own frame */
export const FACE = (() => { const e = put(0.74, 6.98, 2.3), b = put(0.76, 7.62, 2.42); return { ex: e[0], ey: e[1], ez: e[2], er: 0.4, bx: b[0], by: b[1], bz: b[2] }; })();
const HINGE = put(0, 5.4, 0.9), CHEEK = put(1.12, 6.0, 1.75), MOUTH = put(0, 5.5, 2.4);
export type Moves = { sq: N; bend: N; puff: N; belly: N; gulp: N; jaw: N; grin: N; flop: N; wag: N; wet: N };
export const moves = (): Moves => ({ sq: uniform(1), bend: uniform(new T.Vector2()), puff: uniform(0), belly: uniform(0), gulp: uniform(-1), jaw: uniform(0), grin: uniform(0), flop: uniform(0), wag: uniform(0), wet: uniform(0) });

export async function statueShape(name: 'statue' | 'cub'): Promise<T.BufferGeometry> {
  const b = await (await fetch(`/merlion/${name}.bin`)).arrayBuffer(), h = new Uint32Array(b, 0, 2), n = h[0], ni = h[1]; let o = 8; const q = new Int16Array(b, o, n * 3); o += n * 6; o += (4 - (o % 4)) % 4; const nm = new Int8Array(b, o, n * 4); o += n * 4; const c = new Uint8Array(b, o, n * 4); o += n * 4; const ix = new Uint32Array(b, o, ni);
  const P = new Float32Array(n * 3), M = new Float32Array(n * 3), C = new Float32Array(n * 4), J = new Float32Array(n);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { P[i * 3 + k] = (q[i * 3 + k] / 2000 + (k === 1 ? UP : 0)) * K; M[i * 3 + k] = nm[i * 4 + k] / 127; C[i * 4 + k] = (c[i * 4 + k] / 255) ** 1.7; } C[i * 4 + 3] = c[i * 4 + 3] / 255; J[i] = nm[i * 4 + 3]; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(M, 3)); g.setAttribute('paint', new T.BufferAttribute(C, 4)); g.setAttribute('jawed', new T.BufferAttribute(J, 1)); g.setIndex(new T.BufferAttribute(new Uint32Array(ix), 1)); return g;
}
/** carved stone: grain from the painting, dark in the cuts, stained by fifty years of weather, dark and shining where it is wet */
export function stoneMaterial(tex: T.Texture, time: N, u: Moves | null): T.MeshStandardNodeMaterial {
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.7 }), p: N = positionGeometry, n: N = normalGeometry, c: N = attribute('paint', 'vec4'), w: N = pow(abs(n), 3).toVar(), s = 0.21, tri: N = (texture(tex, p.zy.mul(s)) as N).rgb.mul(w.x).add((texture(tex, p.xz.mul(s)) as N).rgb.mul(w.y)).add((texture(tex, p.xy.mul(s)) as N).rgb.mul(w.z)).div(w.x.add(w.y).add(w.z));
  const stone: N = step(0.985, min(c.r, min(c.g, c.b))), ao: N = c.a, stain: N = smoothstep(0.05, 0.5, mx_noise_float(vec3(p.x.mul(1.5), p.y.mul(0.32), p.z.mul(1.5)))).mul(smoothstep(0.55, 1, ao).oneMinus().mul(0.7).add(0.2)), low: N = smoothstep(0.2, 2.6, p.y.add((mx_noise_float(p.mul(0.9)) as N).mul(0.9))).oneMinus(), damp: N = u ? max(u.wet, low.mul(0.55)) : low.mul(0.4);
  const grain: N = pow(tri.div(vec3(0.85, 0.745, 0.645)), 1.7).mul(vec3(0.93, 0.9, 0.85)), carved: N = grain.mul(mix(vec3(0.36, 0.25, 0.17), vec3(1, 1, 1), smoothstep(0.1, 0.8, ao))), old: N = mix(carved, carved.mul(vec3(0.62, 0.66, 0.55)), stain.mul(0.55));
  m.colorNode = mix(c.rgb.mul(ao.mul(0.6).add(0.4)), old.mul(mix(float(1), float(0.7), damp)), stone); m.roughnessNode = mix(float(0.24), mix(float(0.74), float(0.2), damp.mul((mx_noise_float(p.mul(3.1)) as N).mul(0.5).add(0.85)).clamp(0, 1)), stone);
  // light comes through the thin edges of the mane, warm
  m.emissiveNode = pow(float(1).sub((normalView as N).dot(positionViewDirection).abs()), 3).mul(vec3(0.3, 0.2, 0.11)).mul(ao).mul(stone);
  if (u) m.positionNode = Fn(() => {
    const P: N = (positionGeometry as N).toVar(), jw: N = attribute('jawed', 'float');
    If(jw.greaterThan(0.5), () => { const a: N = u.jaw.mul(0.5), y: N = P.y.sub(HINGE[1]).toVar(), z: N = P.z.sub(HINGE[2]).toVar(); P.y.assign(y.mul(cos(a)).sub(z.mul(sin(a))).add(HINGE[1])); P.z.assign(y.mul(sin(a)).add(z.mul(cos(a))).add(HINGE[2])); });
    { const ax: N = P.x.abs(), e: N = exp(ax.sub(CHEEK[0]).div(0.75).pow(2).negate()).mul(exp(P.y.sub(CHEEK[1] - 0.1).div(0.75).pow(2).negate())).mul(smoothstep(CHEEK[2] - 1.3, CHEEK[2], P.z)).mul(u.grin); P.y.addAssign(e.mul(0.34)); P.x.addAssign((P.x as N).sign().mul(e).mul(0.26)); }
    { const back: N = smoothstep(-2.4, 1.2, P.z).oneMinus().mul(smoothstep(4.4, 6.5, P.y)); P.y.addAssign(u.flop.mul(back)); P.x.addAssign(sin((time as N).mul(2.1).add(P.y.mul(0.9))).mul(back).mul(0.045)); const tl: N = smoothstep(-4.8, -1.6, P.z).oneMinus().mul(smoothstep(3.4, 5, P.y).oneMinus()); P.x.addAssign(u.wag.mul(tl)); P.y.addAssign(u.flop.mul(tl).mul(1.5)); }
    { const d: N = P.sub(vec3(...MOUTH)); P.addAssign(vec3(d.x, d.y.mul(0.35), d.z.mul(0.35)).mul(u.puff.mul(exp(d.dot(d).div(3.6).negate())))); }
    const h: N = P.y.div(TALL), fat: N = u.belly.mul(exp(h.sub(0.3).div(0.24).pow(2).negate())).add(exp(h.sub(u.gulp).div(0.1).pow(2).negate()).mul(0.16)); P.xz.mulAssign(fat.add(1).div(u.sq.sqrt())); P.y.mulAssign(u.sq); P.xz.addAssign(u.bend.mul(h.mul(h)).mul(TALL)); return P;
  })();
  return m;
}

type Part = { p: Float32Array; n: Float32Array; r: Float32Array; ix: Uint32Array }; export type Cast = Record<string, Part>;
export async function chinchillaShape(): Promise<Cast> {
  const b = await (await fetch('/merlion/chinchilla.bin')).arrayBuffer(), hn = new Uint32Array(b, 0, 1)[0], H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hn))) as [string, number, number][], o: Cast = {}; let at = 4 + hn;
  for (const [name, n, ni] of H) { const p = new Float32Array(b, at, n * 3); at += n * 12; const nm = new Float32Array(b, at, n * 3); at += n * 12; const r = new Float32Array(b, at, n); at += n * 4; const ix = new Uint32Array(b, at, ni); at += ni * 4; o[name] = { p, n: nm, r, ix }; } return o;
}
export type Rider = { g: T.Group; head: T.Group; armL: T.Group; armR: T.Group; ears: T.Group; tail: T.Group; y: number; vy: number };
/** Dora: cream-white, ruby eyes, a yellow sundress with white dots and a frangipani by her ear. Enzo: grey, dark eyes, a teal
 *  shirt with white hibiscus, sunglasses pushed up, and the leave form on its clipboard */
export function rider(S: Cast, dora: boolean, keep: <X extends { dispose(): void }>(o: X) => X): Rider {
  const lin = (c: number) => { const q = new T.Color(c); return [q.r, q.g, q.b]; }, fur = dora ? 0xfff3dc : 0x8f949e, PAL = [fur, dora ? 0xffffff : 0xd6d8dc, dora ? 0xf7a8a2 : 0xf09f9c, dora ? 0xffae00 : 0x0797b0, dora ? 0xb00d2b : 0x14161b, 0xe07a80, 0xffffff, dora ? 0xf4ead8 : 0x747984, dora ? 0xffffff : 0xffffff].map(lin), furry = [1, 1, 0.25, 0, 0, 0, 0, 1, 0];
  const mat = (cloth: 'body' | 'arm' | null) => {
    const m = keep(new T.MeshStandardNodeMaterial({ roughness: 0.8 })), c: N = attribute('paint', 'vec4'), p: N = positionGeometry, fuzz: N = (mx_noise_float(p.mul(vec3(30, 14, 30))) as N).mul(0.6).add((mx_noise_float(p.mul(9)) as N).mul(0.4)), f: N = c.a, rim: N = pow(float(1).sub((normalView as N).dot(positionViewDirection).abs()), 2);
    let col: N = c.rgb.mul(fuzz.mul(f).mul(0.24).add(1)), on: N = float(0);
    if (cloth) { const hem: N = cloth === 'body' ? step(0.42, p.y).mul(step(p.y, 1.24)) : step(p.z, 0.33), trim: N = cloth === 'body' ? max(step(p.y, 0.475), step(1.12, p.y)) : step(0.285, p.z); on = hem.mul(step(0.3, f)); const q: N = cloth === 'body' ? vec2((atan(p.x, p.z) as N).mul(dora ? 1.9 : 1.43), p.y.mul(dora ? 4.1 : 2.9)) : vec2(p.x.add(p.y).mul(5), p.z.mul(5)), row: N = q.y.floor(), e: N = fract(vec2(q.x.add(row.mul(0.5)), q.y)).sub(0.5), a: N = atan(e.y, e.x), r: N = e.length(), spot: N = dora ? smoothstep(0.25, 0.29, r).oneMinus() : smoothstep(0, 0.03, r.sub(cos(a.mul(5)).mul(0.12).add(0.33))).oneMinus(), dot: N = dora ? float(0) : smoothstep(0.06, 0.09, r).oneMinus(); const base: N = vec3(...(PAL[3] as [number, number, number])); col = mix(col, mix(mix(mix(base, vec3(0.95, 0.95, 0.92), spot), vec3(0.95, 0.55, 0.1), dot), vec3(0.95, 0.95, 0.92), trim), on); }
    m.colorNode = col; m.roughnessNode = mix(mix(float(0.12), float(0.95), smoothstep(0, 0.25, f)), float(0.75), on); m.emissiveNode = c.rgb.mul(rim).mul(f).mul(float(1).sub(on)).mul(0.42); return m;
  };
  const mesh = (name: string, cloth: 'body' | 'arm' | null, ox = 0, oy = 0, oz = 0) => { const s = S[name], n = s.r.length, g = keep(new T.BufferGeometry()), c = new Float32Array(n * 4), p = new Float32Array(s.p); for (let i = 0; i < n; i++) { const r = Math.round(s.r[i]), q = r === 3 || r === 8 ? 0 : r; c.set([...PAL[q], furry[q]], i * 4); p[i * 3] -= ox; p[i * 3 + 1] -= oy; p[i * 3 + 2] -= oz; } g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(s.n), 3)); g.setAttribute('paint', new T.BufferAttribute(c, 4)); g.setIndex(new T.BufferAttribute(new Uint32Array(s.ix), 1)); const q = new T.Mesh(g, mat(cloth)); q.castShadow = q.receiveShadow = true; return q; };
  const plain = (g: T.BufferGeometry, c: number, x: number, y: number, z: number, rough = 0.5) => { const q = new T.Mesh(keep(g), keep(new T.MeshStandardNodeMaterial({ color: c, roughness: rough }))); q.position.set(x, y, z); q.castShadow = true; return q; };
  const g = new T.Group(), head = new T.Group(), ears = new T.Group(), tail = new T.Group(), arm = (s: number) => { const a = new T.Group(); a.add(mesh('arm', 'arm')); a.position.set(s * 0.46, 0.9, 0.12); return a; }, armL = arm(-1), armR = arm(1); head.add(mesh('head', null), ears); ears.add(mesh('ears', null, 0, 0.7, -0.1)); ears.position.set(0, 0.7, -0.1); head.position.set(0, 1.08, 0.04); tail.add(mesh('tail', null, 0, 0.3, -0.42)); tail.position.set(0, 0.3, -0.42);
  if (dora) { const F = new T.Group(); for (let i = 0; i < 5; i++) { const a = i * 1.2566, q = plain(new T.SphereGeometry(0.12, 10, 7).scale(0.8, 1.15, 0.3), 0xfff6ea, Math.sin(a) * 0.13, Math.cos(a) * 0.13, 0); q.rotation.z = -a; F.add(q); } F.add(plain(new T.SphereGeometry(0.075, 8, 6), 0xffb51f, 0, 0, 0.04)); F.position.set(0.33, 0.86, 0.36); F.rotation.set(-0.35, 0.35, 0); F.scale.setScalar(1.25); head.add(F); const B = new T.Group(), red = 0xd8283a; for (const s of [-1, 1]) { const w = plain(new T.SphereGeometry(0.25, 14, 10).scale(1.15, 0.8, 0.42), red, s * 0.27, 0.03, 0, 0.6), d = plain(new T.CapsuleGeometry(0.075, 0.34, 4, 8).scale(1, 1, 0.45), red, s * 0.13, -0.27, 0.02, 0.6); w.rotation.z = s * 0.35; d.rotation.z = s * 0.35; B.add(w, d); } B.add(plain(new T.SphereGeometry(0.11, 10, 8), 0xf04a55, 0, 0, -0.06, 0.5)); B.position.set(0, 0.86, -0.56); B.rotation.x = 0.1; g.add(B); }
  else { for (const s of [-1, 1]) { const l = plain(new T.SphereGeometry(0.17, 16, 10).scale(1, 0.85, 0.35), 0x101418, s * 0.2, 0.86, 0.36, 0.08); l.rotation.x = -0.75; head.add(l); } const br = plain(new T.CapsuleGeometry(0.025, 0.14, 3, 6).rotateZ(Math.PI / 2), 0xf4b63a, 0, 0.88, 0.39); head.add(br);
    const c = new T.Group(); c.add(plain(new T.BoxGeometry(0.9, 1.15, 0.06), 0x8b5e3c, 0, 0, 0, 0.7), plain(new T.BoxGeometry(0.78, 0.98, 0.04), 0xfffcf2, 0, -0.03, 0.03, 0.9), plain(new T.BoxGeometry(0.3, 0.12, 0.08), 0xc9ced4, 0, 0.53, 0.03, 0.3)); for (let i = 0; i < 5; i++) c.add(plain(new T.BoxGeometry(i ? 0.58 - (i % 2) * 0.14 : 0.4, 0.05, 0.02), i ? 0x8fa3b5 : 0xd9483b, i % 2 ? -0.07 : 0, 0.3 - i * 0.16, 0.055)); c.position.set(-0.04, 0.32, 0.6); c.rotation.set(-0.3, 0, 0.1); armL.add(c); }
  g.add(mesh('body', 'body'), head, armL, armR, tail); return { g, head, armL, armR, ears, tail, y: 0, vy: 0 };
}
