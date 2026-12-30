// The Road Has Teeth: the shapes that stand along her edges: carved flames, lamp stalks, a tight spiral of spines, roof-tile plates.
// Each is sawn out of a board: a curved spine line with a width at every height. aF tells the paint where it is on the board:
// metres up, metres from the middle, metres in from the edge and metres along that edge.
import * as THREE from 'three/webgpu';
import type { Kind } from './teeth-coat.js';

interface Board {
  /** height it is drawn at, before it is scaled */ high: number;
  thick: number;
  rows: number;
  /** the middle line: along and outwards, for 0 to 1 */ mid: (p: number) => [number, number];
  /** height of the middle line */ up: (p: number) => number;
  /** half the width along the road */ half: (p: number) => number;
}
const pow = Math.pow,
  BOARD: Record<Kind, Board> = {
    // a flame that leans back and curls at the tip, wide enough at the foot to join its neighbour
    rag: {
      high: 6,
      thick: 0.42,
      rows: 11,
      mid: (p) => [0.9 - 1.2 * p - 3.5 * pow(p, 2.6), 0.5 * p],
      up: (p) => -1.2 + 6.6 * (p - 0.16 * pow(p, 4)),
      half: (p) => 4.6 * pow(1 - p, 2.1) + 1.0 * pow(1 - p, 0.75) + 0.05,
    },
    lamp: {
      high: 6,
      thick: 0.34,
      rows: 9,
      mid: (p) => [0.5 * Math.sin(p * 2.6) - 1.9 * pow(p, 3), 0.25 * p],
      up: (p) => -0.8 + 6.8 * p,
      half: (p) => 0.95 * pow(1 - p, 1.6) + 0.2,
    },
    spiral: {
      high: 6,
      thick: 0.6,
      rows: 7,
      mid: (p) => [0.4 - 2.2 * p * p, -0.5 * p],
      up: (p) => -0.8 + 6.4 * p,
      half: (p) => 1.5 * pow(1 - p, 0.8) + 0.04,
    },
    plate: {
      high: 7,
      thick: 0.75,
      rows: 8,
      mid: (p) => [0.6 - 1.8 * p * p, 1.8 * pow(p, 1.4)],
      up: (p) => -1.2 + 7.6 * p,
      half: (p) => 4.7 * Math.sqrt(Math.max(0, 1 - pow(p, 3.2))) * (0.82 + 0.3 * p) + 0.05,
    },
  };
/** x along the road, y outwards, z up */
export function finGeo(kind: Kind) {
  const B = BOARD[kind],
    edge = (p: number, k: number) => [B.mid(p)[0] + k * B.half(p), B.up(p)],
    /** metres along the edge up to height p, on either side */
    arc = (p: number, k: number) => {
      let l = 0;
      for (let i = 0; i < 24; i++) {
        const a = edge((p * i) / 24, k),
          b = edge((p * (i + 1)) / 24, k);
        l += Math.hypot(b[0] - a[0], b[1] - a[1]);
      }
      return l;
    },
    /** how steep the edge is there: 1 straight up, 0 lying down */
    steep = (p: number, k: number) => {
      const a = edge(Math.max(0, p - 0.02), k),
        b = edge(Math.min(1, p + 0.02), k);
      return Math.abs(b[1] - a[1]) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
    },
    pos: number[] = [],
    paint: number[] = [],
    Q = [-1, -0.55, 0, 0.55, 1],
    pt = (p: number, q: number, side: number) => {
      const [x, y] = B.mid(p),
        h = B.half(p),
        // rounded off towards the edges and the tip, as a knife would leave it
        t = (B.thick / 2) * (1 - 0.7 * p) * Math.sqrt(1 - 0.72 * q * q);
      return {
        v: [x + q * h, y + side * t, B.up(p)],
        f: [
          B.up(p),
          q * h,
          (1 - Math.abs(q)) * h * Math.max(0.3, q ? steep(p, Math.sign(q)) : 1),
          q ? arc(p, Math.sign(q)) : (arc(p, 1) + arc(p, -1)) / 2,
        ],
      };
    },
    quad = (a: ReturnType<typeof pt>, b: ReturnType<typeof pt>, c: ReturnType<typeof pt>, d: ReturnType<typeof pt>) => {
      for (const e of [a, b, c, a, c, d]) {
        pos.push(...e.v);
        paint.push(...e.f);
      }
    };
  for (let i = 0; i < B.rows; i++) {
    const p0 = i / B.rows,
      p1 = (i + 1) / B.rows;
    for (let j = 0; j < Q.length - 1; j++) {
      quad(pt(p0, Q[j], 1), pt(p1, Q[j], 1), pt(p1, Q[j + 1], 1), pt(p0, Q[j + 1], 1));
      quad(pt(p0, Q[j + 1], -1), pt(p1, Q[j + 1], -1), pt(p1, Q[j], -1), pt(p0, Q[j], -1));
    }
    quad(pt(p0, 1, 1), pt(p1, 1, 1), pt(p1, 1, -1), pt(p0, 1, -1));
    quad(pt(p0, -1, -1), pt(p1, -1, -1), pt(p1, -1, 1), pt(p0, -1, 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aF', new THREE.Float32BufferAttribute(paint, 4));
  g.computeVertexNormals();
  return g;
}
