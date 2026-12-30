// The Road Has Teeth: the carver's bench. Every figure is cut out of simple blocks with flat facets, and every facet's paint comes
// off one big sheet that is painted here, dot by dot, once, before the first race. Sizes are in metres, so that a dot on a wheel is
// the same dot as one on a cheek.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Geo = THREE.BufferGeometry;
const PI = Math.PI;
export interface Paint {
  /** the colour underneath */ c: string;
  /** dots, and a second row of dots */ d?: string;
  e?: string;
  /** plain: colour and gouges. dots: rows all over. line: one row along each long edge. wood: bare. tin, rubber, thread, ruler, eye: what they say */
  k?: 'plain' | 'dots' | 'line' | 'wood' | 'tin' | 'rubber' | 'thread' | 'ruler' | 'fur' | 'button';
  /** metres from dot to dot */ s?: number;
  /** pixels to the metre */ px?: number;
  /** how much of the paint has come off: 0 to 1 */ old?: number;
  /** bare wood along the edges */ worn?: boolean;
}
export const WOODS = ['#d8b384', '#c99a63', '#b27f4a', '#8d6238'];

// ---------------------------------------------------------------- the sheet
const SW = 4096,
  SH = 4096;
let sheet: { c: HTMLCanvasElement; g: CanvasRenderingContext2D; t: THREE.CanvasTexture } | null = null,
  /** shelves in four columns, each a cell or two wide, so that little is left empty */
  shelves: { y: number; h: number; x: number; end: number }[] = [],
  bottom = [0, 0, 0, 0];
const COL = SW / 4;
const SIZES = [32, 48, 64, 96, 128, 192, 256, 384, 512],
  cells = new Map<string, number[]>();
export function sheetTexture() {
  if (!sheet) {
    const c = document.createElement('canvas');
    c.width = SW;
    c.height = SH;
    const g = c.getContext('2d')!;
    g.fillStyle = '#6a5a4a';
    g.fillRect(0, 0, SW, SH);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    sheet = { c, g, t };
    shelves = [];
    bottom = [0, 0, 0, 0];
    cells.clear();
  }
  return sheet.t;
}
export const sheetFull = () => [+(Math.max(...bottom) / SH).toFixed(2), cells.size];
const shade = (hex: string, k: number, a = 1) => {
  const c = new THREE.Color(hex),
    f = (v: number) => Math.round(255 * Math.max(0, Math.min(1, v)));
  c.convertLinearToSRGB();
  return `rgba(${f(c.r * k)},${f(c.g * k)},${f(c.b * k)},${a})`;
};
function cell(p: Paint, W: number, H: number, box: boolean): number[] {
  const px = p.px ?? 100,
    // few sizes, so that many blocks can share one painting and the shelves pack tight
    snap = (v: number) => SIZES.reduce((a, b) => (Math.abs(Math.log(b / (v * px))) < Math.abs(Math.log(a / (v * px))) ? b : a)),
    w = snap(W),
    h = snap(H),
    key = JSON.stringify(p) + w + 'x' + h + box;
  const had = cells.get(key);
  if (had) return had;
  sheetTexture();
  const pad = 8,
    fw = w + pad * 2,
    fh = h + pad * 2;
  let s = shelves.find((q) => q.h >= fh && q.h < fh * 1.2 && q.x + fw <= q.end);
  if (!s) {
    const k = bottom.indexOf(Math.min(...bottom));
    if (bottom[k] + fh > SH) {
      // no room: borrow the nearest thing already painted, so that a race never stops for a lack of paper
      console.warn('the paint sheet is full');
      return [...cells.values()][0];
    }
    s = { y: bottom[k], h: fh, x: k * COL, end: (k + 1) * COL };
    bottom[k] += fh;
    shelves.push(s);
  }
  const x0 = s.x,
    y0 = s.y;
  s.x += fw;
  const g = sheet!.g;
  g.save();
  g.beginPath();
  g.rect(x0, y0, fw, fh);
  g.clip();
  g.translate(x0 + pad, y0 + pad);
  brush(g, p, w, h, W, H, box, pad);
  g.restore();
  sheet!.t.needsUpdate = true;
  const r = [(x0 + pad) / SW, 1 - (y0 + pad + h) / SH, w / SW, h / SH];
  cells.set(key, r);
  return r;
}
/** one cell of the sheet. w, h: pixels; W, H: the metres they stand for */
function brush(g: CanvasRenderingContext2D, p: Paint, w: number, h: number, W: number, H: number, box: boolean, pad: number) {
  let seed = 1 + ((w * 31 + h * 17 + p.c.charCodeAt(2) * 7 + p.c.charCodeAt(4)) % 9973);
  const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    mx = w / W,
    my = h / H,
    k = p.k ?? 'plain',
    long = W >= H,
    streaks = (n: number, col: (q: number) => string, th: number) => {
      for (let i = 0; i < n; i++) {
        g.strokeStyle = col(R());
        g.lineWidth = th * (0.5 + R());
        g.beginPath();
        const a = (R() * 1.2 - 0.1) * (long ? h : w),
          b = R() * (long ? w : h) * 0.9 - 0.1 * w,
          l = (0.15 + R() * 0.8) * (long ? w : h),
          o = (R() - 0.5) * 5;
        if (long) {
          g.moveTo(b, a);
          g.quadraticCurveTo(b + l / 2, a + o, b + l, a);
        } else {
          g.moveTo(a, b);
          g.quadraticCurveTo(a + o, b + l / 2, a, b + l);
        }
        g.stroke();
      }
    },
    dot = (x: number, y: number, r: number, col: string) => {
      const q = 0.86 + R() * 0.28;
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.beginPath();
      g.ellipse(x + r * mx * 0.16, y + r * my * 0.22, r * q * mx, r * q * my, 0, 0, 7);
      g.fill();
      g.fillStyle = col;
      g.beginPath();
      g.ellipse(x, y, r * q * mx, r * q * my, R(), 0, 7);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.3)';
      g.beginPath();
      g.ellipse(x - r * mx * 0.25, y - r * my * 0.3, r * 0.3 * mx, r * 0.26 * my, 0, 0, 7);
      g.fill();
    },
    /** a row of dots at height y, a whole number of them so that it closes round a wheel or a head */
    row = (y: number, s: number, r: number, col: string, off = 0) => {
      const n = Math.min(240, Math.max(1, Math.round(W / s)));
      for (let i = 0; i <= n; i++) dot(((i + off) / n) * w, y * my + (R() - 0.5) * r * my * 0.35, r, col);
    },
    col = (y: number, s: number, r: number, c: string) => {
      const n = Math.min(240, Math.max(1, Math.round(H / s)));
      for (let i = 0; i <= n; i++) dot(y * mx + (R() - 0.5) * r * mx * 0.35, ((i + 0.5) / n) * h, r, c);
    };
  g.fillStyle = p.c;
  g.fillRect(-pad, -pad, w + pad * 2, h + pad * 2);
  if (k === 'rubber') {
    streaks(40, (q) => shade('#ffffff', 1, 0.02 + q * 0.03), 2);
    for (let x = 0; x < W; x += 0.16) {
      g.fillStyle = 'rgba(0,0,0,0.4)';
      g.fillRect(x * mx, 0, 0.05 * mx, h);
    }
    return;
  }
  if (k === 'thread') {
    for (let y = 0; y < h; y += 3) {
      g.fillStyle = y % 6 ? 'rgba(255,255,255,0.13)' : 'rgba(0,0,0,0.24)';
      g.fillRect(-pad, y, w + pad * 2, 1.6);
    }
    streaks(24, (q) => shade(p.c, 0.8 + q * 0.6, 0.4), 2);
    return;
  }
  if (k === 'tin') {
    streaks(120, (q) => (q > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(10,20,40,0.1)'), 1.5);
    for (const y of [0.1, 0.9]) {
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.fillRect(-pad, y * h - 2, w + pad * 2, 2);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(-pad, y * h, w + pad * 2, 3);
    }
    if (p.d) row(H * 0.5, p.s ?? 0.2, (p.s ?? 0.2) * 0.3, p.d);
    return;
  }
  // knife marks: shallow facets, each catching the light its own way
  const quiet = k === 'fur' ? 0.45 : 1;
  for (let i = 0; i < Math.min(260, W * H * 90 + 10); i++) {
    g.fillStyle = R() > 0.5 ? 'rgba(255,255,255,0.055)' : `rgba(0,0,0,${0.075 * quiet})`;
    g.beginPath();
    g.ellipse(R() * w, R() * h, (0.05 + R() * 0.13) * mx, (0.03 + R() * 0.06) * my, R() * 3, 0, 7);
    g.fill();
  }
  streaks(Math.min(160, 24 + W * H * 30), (q) => (q > 0.55 ? 'rgba(255,240,210,0.07)' : `rgba(30,14,6,${0.12 * quiet})`), 1.6);
  if (k === 'wood') {
    streaks(Math.min(140, 30 + W * H * 30), (q) => shade(WOODS[3], 0.7 + q * 0.5, 0.2), 1.8);
    if (p.d) row(H * 0.5, p.s ?? 0.15, (p.s ?? 0.15) * 0.3, p.d);
    return;
  }
  if (k === 'ruler') {
    for (let i = 0; i <= Math.round((long ? W : H) / 0.1); i++) {
      const l = i % 10 === 0 ? 0.5 : i % 5 === 0 ? 0.36 : 0.22;
      g.fillStyle = '#2a201a';
      if (long) g.fillRect(i * 0.1 * mx, 0, 2, h * l);
      else g.fillRect(0, i * 0.1 * my, w * l, 2);
    }
    return;
  }
  const s = p.s ?? 0.15,
    r = s * 0.3;
  if (p.d && k === 'dots') {
    const n = Math.max(1, Math.round(H / (s * 1.25)));
    for (let i = 0; i < n; i++) {
      const y = ((i + 0.5) / n) * H,
        m = i % 3;
      if (m === 1 && p.e) row(y, s * 1.5, r * 1.35, p.e, 0.5);
      else row(y, m === 2 ? s * 0.75 : s, m === 2 ? r * 0.62 : r, p.d, m === 2 ? 0.25 : 0);
    }
  } else if (p.d && k === 'line') {
    const inset = Math.min(s * 1.1, Math.min(W, H) * 0.22);
    row(inset, s, r, p.d);
    row(H - inset, s, r, p.d);
    if (box) {
      col(inset, s, r, p.d);
      col(W - inset, s, r, p.d);
    }
    if (p.e && H > s * 5) row(H * 0.5, s * 1.7, r * 1.7, p.e, 0.5);
  } else if (k === 'fur') {
    // short knife strokes the way the fur lies, and a few rows of dots a shade away from it
    for (let i = 0; i < Math.min(700, W * H * 260); i++) {
      const x = R() * w,
        y = R() * h;
      g.strokeStyle = R() > 0.5 ? 'rgba(255,255,255,0.13)' : 'rgba(90,60,50,0.1)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (R() - 0.5) * 3, y + (0.05 + R() * 0.05) * my);
      g.stroke();
    }
    if (p.d) {
      row(H * 0.3, s, r, p.d);
      row(H * 0.3 + s * 0.95, s * 0.8, r * 0.7, p.e ?? p.d, 0.5);
    }
  } else if (k === 'button') {
    row(H * 0.5, s, r, p.d ?? '#f1e4c4');
  }
  // chips: the dark edge of the paint, then the wood
  const old = p.old ?? 0.35,
    chip = (x: number, y: number, q: number) => {
      const n = 7,
        pts = Array.from({ length: n }, (_, i) => [((i + R() * 0.5) / n) * 6.283, 0.5 + R() * 0.6]);
      for (const [grow, c] of [
        [1.18, shade(p.c, 0.45, 0.8)],
        [1, WOODS[(R() * 2) | 0]],
      ] as const) {
        g.fillStyle = c;
        g.beginPath();
        pts.forEach(([a, l], i) => {
          const X = x + Math.cos(a) * l * q * grow * mx,
            Y = y + Math.sin(a) * l * q * grow * my * 0.7;
          if (i) g.lineTo(X, Y);
          else g.moveTo(X, Y);
        });
        g.fill();
      }
    };
  for (let i = 0; i < Math.min(240, old * W * H * 9); i++) chip(R() * w, R() * h, 0.02 + R() * R() * 0.07);
  if (box || p.worn) {
    const L = Math.max(2, 0.028 * mx),
      M = Math.max(2, 0.028 * my);
    g.fillStyle = WOODS[0];
    g.fillRect(-pad, -pad, w + pad * 2, pad + M * (0.7 + R() * 0.5));
    g.fillRect(-pad, h - M * (0.7 + R() * 0.5), w + pad * 2, pad + M * 2);
    if (box) {
      g.fillRect(-pad, -pad, pad + L * (0.7 + R() * 0.5), h + pad * 2);
      g.fillRect(w - L * (0.7 + R() * 0.5), -pad, pad + L * 2, h + pad * 2);
    }
    for (let i = 0; i < Math.min(160, (W + H) * 4 * (0.4 + old)); i++) {
      const e = R() > 0.5;
      chip(e ? R() * w : R() > 0.5 ? 0 : w, e ? (R() > 0.5 ? 0 : h) : R() * h, 0.03 + R() * 0.05);
    }
  }
}

// ---------------------------------------------------------------- the blocks
export const at = (x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz),
  );
export const box = (w: number, h: number, d: number): Geo => new THREE.BoxGeometry(w, h, d),
  cyl = (a: number, b: number, h: number, n = 14): Geo => new THREE.CylinderGeometry(a, b, h, n),
  ball = (r: number, n = 14): Geo => new THREE.SphereGeometry(r, n, Math.max(6, (n * 0.7) | 0)),
  cone = (r: number, h: number, n = 9): Geo => new THREE.ConeGeometry(r, h, n),
  ringG = (r: number, t: number, arc = PI * 2, n = 18): Geo => new THREE.TorusGeometry(r, t, 7, n, arc),
  turned = (pts: number[][], n = 16): Geo =>
    new THREE.LatheGeometry(
      pts.map(([x, y]) => new THREE.Vector2(x, y)),
      n,
    ),
  join = (a: Geo[]) => mergeGeometries(a)!,
  both = (f: (k: number) => Geo[]) => [-1, 1].flatMap(f);
/** a body from a row of cross-sections, nose to tail: z, height of its middle, half its width, half its height, how square it is */
export type Section = [z: number, y: number, w: number, h: number, sq?: number, x?: number];
export function loft(S: Section[], n = 12, cap = true): Geo {
  const pos: number[] = [],
    uv: number[] = [],
    ring = (s: Section) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const a = -PI / 2 + (i / n) * PI * 2,
          e = 2 / (2 + (s[4] ?? 0)),
          c = Math.cos(a),
          q = Math.sin(a),
          f = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), e);
        return [(s[5] ?? 0) + f(c) * s[2], s[1] + f(q) * s[3], s[0]];
      }),
    R = S.map(ring),
    len = [0];
  for (let i = 1; i < S.length; i++) len.push(len[i - 1] + Math.hypot(S[i][0] - S[i - 1][0], S[i][1] - S[i - 1][1], S[i][2] - S[i - 1][2]));
  const L = len[len.length - 1] || 1,
    put = (p: number[], u: number, v: number) => {
      pos.push(...p);
      uv.push(u, v);
    };
  for (let i = 0; i + 1 < S.length; i++)
    for (let j = 0; j < n; j++) {
      const a = R[i][j],
        b = R[i][j + 1],
        c = R[i + 1][j + 1],
        d = R[i + 1][j],
        u0 = j / n,
        u1 = (j + 1) / n,
        v0 = len[i] / L,
        v1 = len[i + 1] / L;
      put(a, u0, v0);
      put(b, u1, v0);
      put(c, u1, v1);
      put(a, u0, v0);
      put(c, u1, v1);
      put(d, u0, v1);
    }
  if (cap)
    for (const [i, k] of [
      [0, 1],
      [S.length - 1, -1],
    ]) {
      const m = [S[i][5] ?? 0, S[i][1], S[i][0]],
        // the rows of dots go on round the end, closer and closer, to the middle of it
        v = i ? 1 : 0,
        u = (S[i][2] + S[i][3]) / 2 / L,
        inn = i ? 1 - u : u;
      for (let j = 0; j < n; j++) {
        const a = R[i][j],
          b = R[i][j + 1];
        for (const [q, x, y] of k > 0
          ? ([
              [m, (j + 0.5) / n, inn],
              [b, (j + 1) / n, v],
              [a, j / n, v],
            ] as const)
          : ([
              [m, (j + 0.5) / n, inn],
              [a, j / n, v],
              [b, (j + 1) / n, v],
            ] as const))
          put(q, x, y);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
/** a flat shape sawn out of a board, its front towards -z */
export function sawn(pts: number[][], thick: number, curve = 6): Geo {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  if (curve > 1) s.splineThru([...pts.slice(1), pts[0]].map(([x, y]) => new THREE.Vector2(x, y)));
  else pts.slice(1).forEach(([x, y]) => s.lineTo(x, y));
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: curve }).translate(0, 0, -thick / 2);
  // the paint of a board is laid flat over it
  const p = g.attributes.position,
    b = new THREE.Box3().setFromBufferAttribute(p as THREE.BufferAttribute),
    uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - b.min.x) / (b.max.x - b.min.x), (p.getY(i) - b.min.y) / (b.max.y - b.min.y));
  return g;
}
/** cut a block to shape, lay its paint on the sheet and give it back ready to be glued to the others. smooth: no facets */
export function carve(geo: Geo, p: Paint | string, m?: THREE.Matrix4, smooth = false): Geo {
  const isBox = geo.type === 'BoxGeometry',
    g = geo.index ? geo.toNonIndexed() : geo;
  if (m) g.applyMatrix4(m);
  if (m && m.determinant() < 0) {
    // turned inside out by a mirror: put it right
    for (const k of ['position', 'normal', 'uv']) {
      const a = g.attributes[k];
      if (!a) continue;
      for (let i = 0; i < a.count; i += 3)
        for (let c = 0; c < a.itemSize; c++) {
          const x = a.getComponent(i + 1, c);
          a.setComponent(i + 1, c, a.getComponent(i + 2, c));
          a.setComponent(i + 2, c, x);
        }
    }
  }
  if (!smooth) g.computeVertexNormals();
  const P = g.attributes.position,
    U = g.attributes.uv,
    a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    c = new THREE.Vector3();
  // how many metres the sheet has to cover, each way, on average
  let W = 0,
    H = 0,
    A = 0;
  for (let i = 0; i < P.count; i += 3) {
    a.fromBufferAttribute(P, i);
    b.fromBufferAttribute(P, i + 1).sub(a);
    c.fromBufferAttribute(P, i + 2).sub(a);
    const u1 = U.getX(i + 1) - U.getX(i),
      v1 = U.getY(i + 1) - U.getY(i),
      u2 = U.getX(i + 2) - U.getX(i),
      v2 = U.getY(i + 2) - U.getY(i),
      D = u1 * v2 - u2 * v1,
      area = new THREE.Vector3().crossVectors(b, c).length();
    if (Math.abs(D) < 1e-7) continue;
    const du = b.clone().multiplyScalar(v2).addScaledVector(c, -v1).divideScalar(D).length(),
      dv = c.clone().multiplyScalar(u1).addScaledVector(b, -u2).divideScalar(D).length();
    W += du * area;
    H += dv * area;
    A += area;
  }
  const spec = typeof p === 'string' ? { c: p } : p,
    r = cell(spec, Math.max(0.05, W / (A || 1)), Math.max(0.05, H / (A || 1)), isBox);
  for (let i = 0; i < U.count; i++) {
    const f = (v: number) => Math.max(0, Math.min(1, v));
    U.setXY(i, r[0] + f(U.getX(i)) * r[2], r[1] + f(U.getY(i)) * r[3]);
  }
  for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  g.morphAttributes = {};
  return g;
}
