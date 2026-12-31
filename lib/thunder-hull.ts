// Lend Me Your Thunder: the outline of the boat and the shape of the sea, as plain numbers. The rules ask who stands on board, the picture
// builds the hull from it, and the shader of the sea (thunder-swell.ts) is written after the same two functions.
/** the widest half of her, how far the bow and the stern go, and how much narrower the stern is */
export const HULL = { w: 8.1, bow: 10.6, stern: 7.4, tuck: 2.6 },
  /** how high the walk round the floor stands over it */ WALKWAY = 0.14,
  /** where still water stands */ LEVEL = -1.1;
/** half her width at z; nothing before the bow and behind the stern */
export function half(z: number) {
  if (z < -HULL.bow || z > HULL.stern) return 0;
  return z < 0 ? HULL.w * Math.pow(1 - Math.pow(-z / HULL.bow, 2.2), 1.1) : HULL.w - Math.pow(z / HULL.stern, 2.4) * HULL.tuck;
}
/** 1 on board, 0 in the water */
export function aboard(x: number, z: number) {
  const w = half(z);
  return w ? Math.max(0, Math.min(1, (w + 0.15 - Math.abs(x)) / 0.5)) : 0;
}
/** the long swell that comes against her on every night: which way, how fast, how high */
export const WAVES: [kx: number, kz: number, speed: number, high: number][] = [
  [0.045, 0.15, 0.85, 1],
  [-0.1, 0.23, 1.2, 0.5],
  [0.26, 0.36, 1.75, 0.2],
];
/** it lies low where she and the crowd are, and goes high farther out */
export const CALM = { near: 0.17, far: 1.15, from: 13, to: 62 };
/** how high that swell stands at a place, over still water */
export function roller(x: number, z: number, way: number, now: number) {
  const u = Math.max(0, Math.min(1, (Math.hypot(x, z + 2) - CALM.from) / (CALM.to - CALM.from))),
    a = CALM.near + (CALM.far - CALM.near) * u * u * (3 - 2 * u);
  let h = 0;
  for (const [kx, kz, v, w] of WAVES) {
    const s = Math.sin(kx * x + kz * (z - way) - v * now);
    h += w * (s + 0.35 * s * s - 0.17);
  }
  return h * a;
}
