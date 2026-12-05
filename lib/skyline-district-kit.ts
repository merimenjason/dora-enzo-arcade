// Skyline Guardians: small helpers for writing a district's data (lib/skyline-districts.ts and each
// lib/skyline-district-<id>.ts). No imports but types, so a district file can use them without an import cycle
// (lib/skyline-districts.ts imports every district file). Same frame as the engine: metres, x east, z south, y up.
import type { DShape, Landmark } from './skyline-districts.js';

const PI = Math.PI;
/** an axis-aligned box solid from its footprint and height (and its floor, 0 by default) */
export const box = (x0: number, x1: number, z0: number, z1: number, y1: number, y0 = 0): DShape => ({ k: 'box', x0, x1, y0, y1, z0, z1 });
/** a point every `step` metres from a to b, both ends included */
export const line = (a: [number, number], b: [number, number], step: number): [number, number][] => {
  const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)), out: [number, number][] = [];
  for (let i = 0; i <= n; i++) out.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
  return out;
};
/** points round an ellipse, for loops */
export const ring = (x: number, z: number, rx: number, rz: number, n: number, y = 0): [number, number, number][] =>
  Array.from({ length: n }, (_, i) => [x + rx * Math.cos(i / n * PI * 2), y, z + rz * Math.sin(i / n * PI * 2)] as [number, number, number]);
/** a building's model at its middle: box solid from its footprint */
export const block = (id: string, name: string, model: string, x0: number, x1: number, z0: number, z1: number, h: number, yaw = 0): Landmark =>
  ({ id, name, model, x: (x0 + x1) / 2, y: 0, z: (z0 + z1) / 2, yaw, solids: [box(x0, x1, z0, z1, h)] });
