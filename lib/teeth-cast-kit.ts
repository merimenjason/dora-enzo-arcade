// The Road Has Teeth: what the eight rivals are put together from: colours, eyes, wheels, and what a rival is to the picture.
import * as THREE from 'three/webgpu';
import { grp, mesh, wheelG, type Kit } from './teeth-figures.js';
import { at, ball, both, carve, ringG, type Geo, type Paint } from './teeth-wood.js';

export const PI = Math.PI,
  OAK: Paint = { c: '#c99a63', k: 'wood' },
  PALE: Paint = { c: '#e3c795', k: 'wood' },
  TIN: Paint = { c: '#8e98a6', k: 'tin' },
  DARK: Paint = { c: '#26262e', k: 'plain', old: 0.1 },
  BONE = '#ecdfc0',
  DOT = '#f4e6c4';
export interface RivalFig {
  root: THREE.Group;
  hull: THREE.Group;
  wheels: { s: THREE.Group; m: THREE.Mesh }[];
  head: THREE.Group;
  tick: (o: { t: number; fan: number; knocked: number; near: number; mood: number }) => void;
  /** where the light of it is */
  lamp?: THREE.Object3D;
}
export type Tick = RivalFig['tick'];
/** two glass eyes: dark, with a brown ring and a spark in each */
export const eyes = (x: number, y: number, z: number, r: number, turn = 0.5, lid?: string): Geo[] =>
  both((k) => {
    const ox = Math.sin(turn) * k,
      oz = -Math.cos(turn);
    return [
      carve(ball(r, 12), { c: '#7a3f20', old: 0 }, at(k * x, y, z), true),
      carve(ball(r * 0.72, 10), { c: '#15131a', old: 0 }, at(k * x + ox * r * 0.42, y, z + oz * r * 0.42), true),
      carve(ball(r * 0.24, 6), { c: '#ffffff', old: 0 }, at(k * x + ox * r * 0.95 - r * 0.15, y + r * 0.42, z + oz * r * 0.92), true),
      carve(
        ringG(r * 1.02, r * 0.2, PI * 2, 14),
        { c: lid ?? DOT, old: 0.1 },
        at(k * x - ox * r * 0.1, y, z - oz * r * 0.1, 1, 1, 1, 0, PI - k * turn),
      ),
    ];
  });

export interface Made {
  head: THREE.Group;
  wheels: RivalFig['wheels'];
  tick: Tick;
  /** where the light of it is */
  lamp?: THREE.Object3D;
}
export type Maker = (o: { root: THREE.Group; hull: THREE.Group; kit: Kit; glow: THREE.Material }) => Made;
export const wheelsOf = (root: THREE.Group, kit: Kit, list: number[][], w: number, face?: Paint) =>
    list.map(([x, y, z, r]) => {
      const s = grp(root, x, y, z);
      return { s, m: mesh(s, wheelG(r, w, face), kit.car) };
    }),
  four = (w: number, z: number, a = 0.42, b = 0.5) => [
    [-w, a, -z, a],
    [w, a, -z, a],
    [-w - 0.02, b, z, b],
    [w + 0.02, b, z, b],
  ];
