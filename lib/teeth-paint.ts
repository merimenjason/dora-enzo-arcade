// The Road Has Teeth: the paint box. Wood grain, gouge marks and rows of dots, worked out on the spot so that they are crisp under
// the wheels, and faded into their own average before they could ever flicker in the distance.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
/* eslint-disable @typescript-eslint/no-explicit-any */
export type N = any; // a shader node: the types of long node chains are not worth their weight here
const {
  vec2,
  vec3,
  float,
  mix,
  smoothstep,
  fract,
  floor,
  abs,
  max,
  sin,
  dot,
  length,
  atan,
  fwidth,
  texture,
  mod,
  step: sstep,
  sqrt,
} = TSL as N;

/** a paint, mixed on the palette in ordinary screen colours */
export const paint = (hex: string): N => {
  const c = new THREE.Color(hex);
  return vec3(c.r, c.g, c.b);
};
export const WOOD = '#d3ab78',
  WOOD_DARK = '#8d6238';

// ---------------------------------------------------------------- one small picture with all the noise in it, that repeats without a seam
const SIZE = 512;
function grid(seed: number, nx: number, ny: number) {
  const a = new Float32Array(nx * ny);
  let s = seed;
  for (let i = 0; i < a.length; i++) a[i] = (s = (s * 16807) % 2147483647) / 2147483647;
  return (u: number, v: number) => {
    const x = u * nx,
      y = v * ny,
      x0 = Math.floor(x),
      y0 = Math.floor(y),
      fx = x - x0,
      fy = y - y0,
      w = (q: number) => q * q * (3 - 2 * q),
      at = (i: number, j: number) => a[(((j % ny) + ny) % ny) * nx + (((i % nx) + nx) % nx)],
      l = (p: number, q: number, k: number) => p + (q - p) * k;
    return l(l(at(x0, y0), at(x0 + 1, y0), w(fx)), l(at(x0, y0 + 1), at(x0 + 1, y0 + 1), w(fx)), w(fy));
  };
}
function bake() {
  const A = new Uint8Array(SIZE * SIZE * 4),
    B = new Uint8Array(SIZE * SIZE * 4),
    g1 = grid(11, 5, 70),
    g2 = grid(23, 9, 190),
    w1 = grid(5, 3, 4),
    b1 = grid(41, 5, 5),
    b2 = grid(43, 13, 13),
    b3 = grid(47, 37, 37),
    c1 = grid(53, 11, 11),
    c2 = grid(59, 29, 29),
    c3 = grid(61, 71, 71),
    // gouges: shallow scoops, each one leaning on its neighbours
    n = 9,
    rnd = (() => {
      let s = 97;
      return () => (s = (s * 16807) % 2147483647) / 2147483647;
    })(),
    P = Array.from({ length: n * n }, (_, i) => [
      ((i % n) + 0.15 + rnd() * 0.7) / n,
      (((i / n) | 0) + 0.15 + rnd() * 0.7) / n,
      rnd() * 0.25,
    ]),
    H = new Float32Array(SIZE * SIZE),
    G = new Float32Array(SIZE * SIZE);
  for (let j = 0; j < SIZE; j++)
    for (let i = 0; i < SIZE; i++) {
      const u = i / SIZE,
        v = j / SIZE,
        k = j * SIZE + i,
        warp = (w1(u, v) - 0.5) * 0.05,
        gr = 0.62 * g1(u, v + warp) + 0.38 * g2(u, v + warp);
      let h = 9;
      const ci = Math.floor(u * n),
        cj = Math.floor(v * n);
      for (let y = -1; y <= 1; y++)
        for (let x = -1; x <= 1; x++) {
          const q = P[((cj + y + n) % n) * n + ((ci + x + n) % n)],
            dx = u - q[0] - Math.floor((ci + x) / n),
            dy = v - q[1] - Math.floor((cj + y) / n);
          h = Math.min(h, (dx * dx * 0.55 + dy * dy * 1.6) * n * n + q[2] * 0.4);
        }
      H[k] = Math.min(1, h * 1.6);
      G[k] = gr;
      A[k * 4] = gr * 255;
      A[k * 4 + 1] = (0.5 * b1(u, v) + 0.32 * b2(u, v) + 0.18 * b3(u, v)) * 255;
      A[k * 4 + 2] = (0.45 * c1(u, v) + 0.35 * c2(u, v) + 0.2 * c3(u, v)) * 255;
      A[k * 4 + 3] = H[k] * 255;
    }
  for (let j = 0; j < SIZE; j++)
    for (let i = 0; i < SIZE; i++) {
      const k = j * SIZE + i,
        r = j * SIZE + ((i + 1) % SIZE),
        d = ((j + 1) % SIZE) * SIZE + i,
        q = (x: number) => Math.max(0, Math.min(255, 128 + x * 127));
      B[k * 4] = q((H[r] - H[k]) * 12);
      B[k * 4 + 1] = q((H[d] - H[k]) * 12);
      B[k * 4 + 2] = q((G[r] - G[k]) * 4);
      B[k * 4 + 3] = q((G[d] - G[k]) * 4);
    }
  return [A, B].map((d) => {
    const t = new THREE.DataTexture(d, SIZE, SIZE, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  });
}
let baked: THREE.DataTexture[] | null = null;
/** red: grain along u. green: blotches. blue: where paint comes off. alpha: how deep the gouge */
export const grainTex = () => (baked ??= bake())[0];
/** red and green: the slope of the gouges. blue and alpha: the slope of the grain */
export const slopeTex = () => (baked ??= bake())[1];
export const grain = (uv: N): N => texture(grainTex(), uv);
export const slope = (uv: N): N => texture(slopeTex(), uv).sub(0.502).mul(2);

export const hash1 = (p: N): N => fract(sin(dot(p, vec2(12.9898, 78.233))).mul(43758.5453));

/**
 * A row, or a field, of painted dots. p: where, counted in dots. r: how big, against the space between them. w: how much of that space
 * one pixel covers, so that far away the dots become the colour they would average to, long before they are smaller than a pixel.
 */
export const dots = (p: N, r: N | number, w: N, wobble = 0.16): N => {
  const id = floor(p),
    h = hash1(mod(id, 289)),
    h2 = hash1(mod(id, 289).add(7.7)),
    f = fract(p)
      .sub(0.5)
      .add(vec2(h.sub(0.5), h2.sub(0.5)).mul(wobble)),
    R = float(r).mul(h2.mul(0.3).add(0.85)),
    aa = max(w.mul(0.7), 0.02),
    c = smoothstep(R.add(aa), R.sub(aa), length(f)),
    mean = float(r).mul(r).mul(Math.PI);
  return mix(c, mean, smoothstep(0.3, 0.75, w));
};
/** the same for one single row: v is the way across it, in the same measure, 0 on the row */
export const dotRow = (u: N, v: N, r: N | number, w: N, wobble = 0.12): N => {
  const id = floor(u),
    h = hash1(vec2(mod(id, 289), 3.1)),
    h2 = hash1(vec2(mod(id, 289), 9.4)),
    f = vec2(fract(u).sub(0.5).add(h.sub(0.5).mul(wobble)), v.add(h2.sub(0.5).mul(wobble * 0.6))),
    R = float(r).mul(h.mul(0.3).add(0.85)),
    aa = max(w.mul(0.7), 0.02),
    c = smoothstep(R.add(aa), R.sub(aa), length(f)),
    band = smoothstep(float(r).add(aa), float(r).sub(aa), abs(v)).mul(float(r).mul(1.57));
  return mix(c, band, smoothstep(0.3, 0.75, w));
};
export const pixel = (p: N): N => max(length(fwidth(p)), 1e-4);

/** Scales laid like roof tiles, each lying over the one behind. p.x across, p.y along, counted in scales. */
export const scales = (p: N) => {
  const j = floor(p.y).add(1),
    t = j.sub(p.y),
    odd = mod(j, 2).mul(0.5),
    cx = floor(p.x.sub(odd)).add(0.5).add(odd),
    dx = p.x.sub(cx),
    top = float(1).sub(sqrt(dx.mul(dx).div(0.33).add(t.mul(t).div(0.94)))),
    on = sstep(0, top),
    j2 = j.sub(1),
    odd2 = mod(j2, 2).mul(0.5),
    cx2 = floor(p.x.sub(odd2)).add(0.5).add(odd2),
    /** where on its own scale: x across, y down towards the tip */ lx = mix(p.x.sub(cx2), dx, on),
    ly = mix(t.sub(1), t, on),
    id = mix(vec2(cx2, j2), vec2(cx, j), on),
    rho = sqrt(
      lx
        .mul(lx)
        .div(0.33)
        .add(max(ly, 0).mul(max(ly, 0)).div(0.94)),
    ),
    ang = atan(lx.div(0.57), max(ly, 0.001).div(0.97));
  return {
    id,
    rho,
    ang,
    lx,
    ly,
    /** the shadow a scale throws on the one behind it */ shade: mix(smoothstep(-0.34, -0.02, top), float(1), on),
    rim: mix(float(0), smoothstep(0.1, 0.03, top), on),
  };
};
