// A Nice Quiet Hill: dust, chips, sparks, rings and coins.
import * as T from 'three/webgpu';
import { mix as mixT, normalLocal, smoothstep, uniform, vec3 } from 'three/tsl';
import { GOLD, GOLDV, M0, PI, at, ball, clamp, cyl, join, mix, part } from './hill-kit.js';
import { clod, green } from './hill-isles.js';
import { U } from './hill-world.js';

interface Bit {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  t: number; life: number; r: number; g: number; drag: number; rx: number; ry: number;
}
export interface Pool {
  m: T.InstancedMesh;
  cap: number;
  l: Bit[];
}
interface Coin {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  t: number; hold: number; s: number; p: number; from: T.Vector3 | null; done: boolean;
}
export type BurstO = Partial<Bit> & { pool?: Pool; v?: number; up?: number; at?: number; kx?: number; kz?: number };
const M = new T.Matrix4(),
  Q = new T.Quaternion(),
  E = new T.Euler(),
  A = new T.Vector3(),
  C = new T.Vector3();
export function makeFx(S: T.Scene, cam: T.PerspectiveCamera) {
  const pool = (geo: T.BufferGeometry, mat: T.Material, cap: number, shadow = false): Pool => {
    const m = new T.InstancedMesh(geo, mat, cap);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.frustumCulled = false;
    m.castShadow = shadow;
    m.count = 0;
    S.add(m);
    return { m, cap, l: [] };
  };
  const puffM = new T.MeshStandardNodeMaterial({ roughness: 1 }),
    chipM = new T.MeshStandardNodeMaterial({ roughness: 0.9, flatShading: true }),
    hotM = new T.MeshBasicNodeMaterial();
  // dust of the road in two warm tones, with a sure edge between them
  const tone = mixT(vec3(0.62, 0.3, 0.12), vec3(0.98, 0.72, 0.42), smoothstep(-0.08, 0.04, normalLocal.y));
  puffM.colorNode = tone;
  puffM.emissiveNode = tone.mul(0.16);
  chipM.colorNode = vec3(0.36, 0.17, 0.06);
  hotM.colorNode = GOLDV.mul(1.15);
  // three balls make a cloud, one makes an egg
  const smoke = pool(join([part(ball(0.78, 9), '#fff', at(0, 0, 0)), part(ball(0.56, 8), '#fff', at(0.6, -0.16, 0.2)), part(ball(0.5, 8), '#fff', at(-0.58, -0.2, 0.12)), part(ball(0.46, 8), '#fff', at(0.05, 0.42, -0.3))]), puffM, 420),
    turf = pool(clod(), M0, 90, true),
    trees = pool(green(), new T.MeshStandardNodeMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.5 }), 24, true),
    chips = pool(new T.DodecahedronGeometry(1, 0), chipM, 280, true),
    hot = pool(ball(1, 7), hotM, 320),
    spawn = (p: Pool, o: Partial<Bit>) => {
      if (p.l.length >= p.cap) p.l.shift();
      p.l.push({ x: 0, y: 0, z: 0, t: 0, life: 0.6, r: 0.4, g: 0, drag: 1.5, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, ...o });
    },
    burst = (x: number, y: number, z: number, n: number, o: BurstO = {}) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283,
          u = (o.v ?? 5) * (0.4 + Math.random() * 0.8);
        spawn(o.pool ?? smoke, {
          x: x + Math.cos(a) * (o.at ?? 0),
          y,
          z: z + Math.sin(a) * (o.at ?? 0),
          vx: Math.cos(a) * u + (o.kx ?? 0),
          vy: (o.up ?? 3) * (0.3 + Math.random()),
          vz: Math.sin(a) * u + (o.kz ?? 0),
          r: (o.r ?? 0.4) * (0.6 + Math.random() * 0.8),
          life: (o.life ?? 0.6) * (0.6 + Math.random() * 0.6),
          drag: o.drag ?? 2.5,
          g: o.g ?? 0,
          rx: o.rx ?? 9,
          ry: o.ry ?? 7,
        });
      }
    };
  // coins: over every house that is full, and those that fly to the purse
  const coinM = new T.MeshStandardNodeMaterial({ roughness: 0.35, metalness: 0.2 });
  coinM.colorNode = GOLDV;
  coinM.emissiveNode = GOLDV.mul(0.55);
  const CAP = 460,
    coins = new T.InstancedMesh(
      join([part(cyl(0.44, 0.44, 0.13, 20).rotateX(PI / 2), '#fff'), part(cyl(0.3, 0.3, 0.17, 16).rotateX(PI / 2), '#ddd')]),
      coinM,
      CAP,
    );
  coins.frustumCulled = false;
  coins.instanceMatrix.setUsage(T.DynamicDrawUsage);
  S.add(coins);
  const fly: Coin[] = [];
  let got = 0,
    n = 0,
    cam0 = 0;
  // flat rings that run outwards
  const ringG = new T.RingGeometry(0.91, 1, 64),
    rings = Array.from({ length: 12 }, () => {
      const u = uniform(0),
        g = uniform(0),
        m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide });
      m.colorNode = mixT(vec3(1, 1, 1), vec3(GOLD.r, GOLD.g, GOLD.b).mul(1.2), g);
      m.opacityNode = u;
      const o = new T.Mesh(ringG, m);
      o.visible = false;
      S.add(o);
      return { o, u, g, t: 1, life: 1, size: 1 };
    });
  let ringI = 0;
  return {
    smoke, chips, hot, turf, trees, spawn, burst,
    ring(x: number, y: number, z: number, size: number, life = 0.45, gold = 0, up: T.Vector3 | null = null) {
      const r = rings[ringI++ % rings.length];
      Object.assign(r, { t: 0, life, size });
      r.g.value = gold;
      r.o.visible = true;
      r.o.position.set(x, y, z);
      if (up) r.o.lookAt(A.set(x, y, z).add(up));
      else r.o.rotation.set(-PI / 2, 0, 0);
    },
    throwCoins(x: number, y: number, z: number, k: number, o: { v?: number; up?: number; s?: number } = {}) {
      for (let i = 0; i < Math.min(k, 14) && fly.length < CAP - 40; i++) {
        const a = Math.random() * 6.283,
          v = (o.v ?? 3.2) * (0.3 + Math.random() * 0.9);
        fly.push({ x, y, z, vx: Math.cos(a) * v, vy: (o.up ?? 9) * (0.7 + Math.random() * 0.5), vz: Math.sin(a) * v, t: -(i * 0.012), hold: 0.26 + Math.random() * 0.12, s: o.s ?? 0.8, p: Math.random() * 6, from: null, done: false });
      }
    },
    /** coins that stand over the houses are laid first, frame by frame */
    begin() {
      n = 0;
      cam0 = Math.atan2(cam.position.x, cam.position.z);
    },
    over(p: T.Vector3, s: number, spin: number) {
      if (n >= CAP) return;
      M.compose(p, Q.setFromEuler(E.set(-0.3, cam0 + spin, 0, 'YXZ')), C.set(s, s, s));
      coins.setMatrixAt(n++, M);
    },
    /** purse: where on the screen the money goes, from -1 to 1 */
    end(dt: number, purse: [number, number]) {
      A.set(purse[0], purse[1], 0.5).unproject(cam).sub(cam.position).normalize().multiplyScalar(9).add(cam.position);
      const px = A.x, py = A.y, pz = A.z;
      for (const c of fly) {
        c.t += dt;
        if (c.t < 0) continue;
        const u = clamp((c.t - c.hold) / 0.34, 0, 1);
        if (c.t < c.hold) {
          c.vy -= 34 * dt;
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.z += c.vz * dt;
        } else {
          const f = (c.from ??= new T.Vector3(c.x, c.y, c.z)),
            e = u * u;
          c.x = mix(f.x, px, e) + Math.sin(u * PI) * 1.2;
          c.y = mix(f.y, py, e) + Math.sin(u * PI) * 1.6;
          c.z = mix(f.z, pz, e);
          if (u >= 1) {
            c.done = true;
            got++;
          }
        }
        const s = c.s * mix(1, 0.42, u) * Math.min(1, c.t * 14 + 0.3);
        if (n < CAP) {
          M.compose(A.set(c.x, c.y, c.z), Q.setFromEuler(E.set(c.t * 11 + c.p, cam0, 0)), C.set(s, s, s));
          coins.setMatrixAt(n++, M);
        }
      }
      for (let i = fly.length - 1; i >= 0; i--) if (fly[i].done) fly.splice(i, 1);
      coins.count = n;
      coins.instanceMatrix.needsUpdate = true;
      for (const p of [smoke, hot, chips, turf, trees]) {
        let k = 0;
        for (const o of p.l) {
          o.t += dt;
          const u = o.t / o.life;
          if (u >= 1 || u < 0) continue;
          const d = Math.exp(-o.drag * dt);
          o.vx *= d;
          o.vy = o.vy * d - o.g * dt;
          o.vz *= d;
          o.x += o.vx * dt;
          o.y += o.vy * dt;
          o.z += o.vz * dt;
          const s = p === smoke ? o.r * Math.min(1, u * 7) * (1 + u * 1.2) * Math.pow(1 - u, 0.6) : o.r * (1 - u * u);
          // clouds stay upright
          M.compose(A.set(o.x, o.y, o.z), Q.setFromEuler(p === smoke ? E.set(0, o.t * 1.2 + o.r * 20, 0) : E.set(o.t * o.rx, o.t * o.ry, 0)), C.set(s, s, s));
          p.m.setMatrixAt(k++, M);
        }
        p.l = p.l.filter((o) => o.t < o.life);
        p.m.count = k;
        p.m.instanceMatrix.needsUpdate = true;
      }
      for (const q of rings) {
        if (!q.o.visible) continue;
        q.t += dt;
        const u = q.t / q.life;
        if (u >= 1) {
          q.o.visible = false;
          continue;
        }
        q.o.scale.setScalar(q.size * (0.1 + 0.9 * (1 - (1 - u) ** 3)));
        q.u.value = (1 - u * u) * 0.9;
      }
    },
    take() {
      const k = got;
      got = 0;
      return k;
    },
    /** everything shown once, tiny, so that nothing has to be prepared in the middle of play */
    warm(on: boolean) {
      for (const p of [smoke, hot, chips, turf, trees])
        if (on) spawn(p, { x: 0, y: -2, z: 0, r: 0.001, life: 0.4 });
      for (const r of rings) r.o.visible = on;
    },
  };
}
export type Fx = ReturnType<typeof makeFx>;
void at;
