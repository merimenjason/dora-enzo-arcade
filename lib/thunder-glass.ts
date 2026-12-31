// Lend Me Your Thunder: the way of glass. Where the bolt ran over the water there lies fused sand: thick plates, clear enough to see the dark
// sea through them, a bright rim, and the last of the bolt still running about inside. It cracks under her feet and falls behind her.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { U } from './thunder-paint.js';
import { GLASS, type Game } from './thunder-state.js';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { Fn, Loop, If, uniform, attribute, varying, float, vec2, vec3, vec4, positionWorld, cameraPosition, normalize, dot, length, abs, min, max, pow, sin, exp, fract, floor, mix, smoothstep, normalWorld, mx_noise_float, normalView, positionViewDirection, instanceIndex, hash } = TSL as N;
const PI = Math.PI,
  /** so many cross-cuts at most, one every 0.35, and so many points in each: the under side, the edge, the slope and the top */ ROWS = 260,
  STEP = 0.35,
  CUT: [across: number, y: number, kind: number][] = [
    [-0.82, -0.62, 0],
    [-1, -0.3, 0.55],
    [-0.98, -0.08, 1],
    [-0.88, 0.02, 1],
    [-0.45, 0.03, 0.2],
    [0, 0.03, 0],
    [0.45, 0.03, 0.2],
    [0.88, 0.02, 1],
    [0.98, -0.08, 1],
    [1, -0.3, 0.55],
    [0.82, -0.62, 0],
  ],
  /** pieces in the air at once */ PIECES = 90;
interface Piece {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  a: THREE.Vector3;
  w: number;
  t: number;
  r: number;
}
/** where the plates meet: how far it is to the next seam, and a number for the plate */
const plates = (p: N): { seam: N; id: N } => {
  const c: N = floor(p),
    f: N = fract(p),
    a: N = float(9).toVar(),
    b: N = float(9).toVar(),
    id: N = float(0).toVar();
  Loop({ start: -1, end: 1, type: 'int', condition: '<=', name: 'i' }, { start: -1, end: 1, type: 'int', condition: '<=', name: 'j' }, ({ i, j }: N) => {
    const g: N = vec2(float(i), float(j)),
      q: N = c.add(g),
      n: N = q.x.mul(127.1).add(q.y.mul(311.7)),
      h: N = fract(sin(vec2(n, n.add(74.7))).mul(43758.5453)),
      d: N = length(g.add(h.mul(0.8).add(0.1)).sub(f));
    If(d.lessThan(a), () => {
      b.assign(a);
      a.assign(d);
      id.assign(h.x);
    }).ElseIf(d.lessThan(b), () => {
      b.assign(d);
    });
  });
  return { seam: b.sub(a), id };
};
export class GlassWay {
  private mesh: THREE.Mesh;
  private bits: THREE.InstancedMesh;
  private list: Piece[] = [];
  private pos = new Float32Array(ROWS * CUT.length * 3);
  private way = new Float32Array(ROWS * CUT.length * 4);
  /** how far it is laid, how far it has broken, the clock */ private laid = uniform(0);
  private gone = uniform(-9);
  private now = uniform(0);
  /** her feet */ private feet = uniform(new THREE.Vector2());
  private had: Game['glass'] = null;
  private M = new THREE.Matrix4();
  private Q = new THREE.Quaternion();
  constructor(S: THREE.Scene) {
    const g = new THREE.BufferGeometry(),
      W = CUT.length,
      ix: number[] = [];
    for (let j = 0; j < ROWS - 1; j++)
      for (let i = 0; i < W - 1; i++) {
        const a = j * W + i;
        ix.push(a, a + 1, a + W, a + 1, a + W + 1, a + W);
      }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.pos.length).fill(0.577), 3).setUsage(THREE.DynamicDrawUsage));
    // along it, across it, and how much of a rim this is
    g.setAttribute('aG', new THREE.BufferAttribute(this.way, 4).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(ix);
    const m: N = new THREE.MeshBasicNodeMaterial({ transparent: true, fog: false, side: THREE.DoubleSide }),
      q: N = varying(attribute('aG', 'vec4')),
      s: N = q.x,
      rim: N = q.z,
      w: N = positionWorld,
      ahead: N = s.sub(this.gone),
      // new glass glows at its end, and the end where it breaks burns
      fresh: N = exp(this.laid.sub(s).max(0).mul(-0.35)),
      dying: N = smoothstep(4.2, 0.3, ahead),
      made: N = smoothstep(this.laid, this.laid.sub(0.5), s),
      out: N = Fn(() => {
        const { seam, id } = plates(w.xz.mul(0.86).add(mx_noise_float(w.xz.mul(1.1)).mul(0.16))),
          fine = plates(w.xz.mul(2.3).add(7)),
          near: N = smoothstep(2.6, 0.4, length(w.xz.sub(this.feet))),
          // seams are always there, hair-thin; they open where she treads and where it is about to go
          open: N = max(near.mul(0.7), dying).toVar(),
          crack: N = smoothstep(open.mul(0.085).add(0.022), 0, seam),
          web: N = smoothstep(0.075, 0, fine.seam).mul(open).mul(smoothstep(0.25, 0.7, open.add(fine.id.mul(0.3)))),
          // every plate lies a little otherwise
          t: N = sin(vec2(id.mul(41), id.mul(97))).mul(0.17),
          n: N = normalize(normalWorld.add(vec3(t.x, 0, t.y)).add(vec3(mx_noise_float(w.xz.mul(1.7)).mul(0.12), 0, mx_noise_float(w.zx.mul(1.9)).mul(0.12)))),
          V: N = normalize(cameraPosition.sub(w)),
          glance: N = pow(abs(dot(n, V)).oneMinus(), 3),
          // a moon somewhere behind the clouds
          shine: N = pow(max(dot(n, normalize(V.add(normalize(vec3(-0.3, 0.75, -0.75))))), 0), 60),
          // bubbles and streaks in the sand it was
          sand: N = mx_noise_float(vec3(s.mul(0.9), q.y.mul(3.2), 3)).mul(0.5).add(0.5),
          // the last of the bolt: threads that run along inside, in pulses
          thread: N = abs(mx_noise_float(vec3(s.mul(0.55).sub(this.now.mul(0.5)), q.y.mul(1.7), this.now.mul(0.35)))),
          pulse: N = pow(sin(s.mul(0.55).sub(this.now.mul(5.2))).mul(0.5).add(0.5), 3).mul(0.8).add(0.25),
          vein: N = smoothstep(0.05, 0.0, thread).mul(pulse).mul(smoothstep(1, 0.7, abs(q.y))),
          halo: N = smoothstep(0.3, 0.0, thread).mul(pulse).mul(0.2),
          deep: N = mix(vec3(0.006, 0.03, 0.034), vec3(0.022, 0.085, 0.08), sand.mul(id.mul(0.6).add(0.5))),
          edge: N = smoothstep(0.35, 1, rim),
          col: N = deep
            .add(vec3(0.2, 0.32, 0.36).mul(glance.mul(1.3).add(shine)))
            .add(vec3(0.3, 0.52, 0.48).mul(edge.mul(0.75)))
            .add(U.hot.mul(edge.mul(pulse).mul(0.3).add(vein.mul(1.25)).add(halo).add(crack.mul(open.mul(0.8).add(0.1))).add(fresh.mul(0.75)).add(web.mul(0.5))))
            .add(vec3(0.75, 0.86, 0.82).mul(crack.mul(open.mul(0.35).add(0.12)).add(web.mul(0.4)))),
          a: N = float(0.62).add(edge.mul(0.33)).add(glance.mul(0.3)).add(vein).add(crack.mul(0.3)).add(web.mul(0.3)).add(fresh.mul(0.3));
        return vec4(col, min(a, 1).mul(made).mul(smoothstep(-0.05, 0.1, ahead)));
      })();
    m.colorNode = out.xyz;
    m.opacityNode = out.w;
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
    // ---- what breaks off: thick splinters with five corners
    const f = new THREE.Shape([[-0.6, -0.35], [0.1, -0.62], [0.68, -0.1], [0.3, 0.56], [-0.5, 0.42]].map(([x, y]) => new THREE.Vector2(x, y))),
      pg = new THREE.ExtrudeGeometry(f, { depth: 0.3, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 1 }).rotateX(PI / 2),
      pm: N = new THREE.MeshBasicNodeMaterial({ transparent: true, fog: false }),
      turn: N = dot(normalView, positionViewDirection).clamp(0, 1).oneMinus();
    pm.colorNode = vec3(0.02, 0.075, 0.075)
      .add(vec3(0.4, 0.62, 0.58).mul(pow(turn, 1.5)))
      .add(U.hot.mul(pow(turn, 2.5).mul(0.7).add(hash(instanceIndex).mul(0.12))));
    pm.opacityNode = float(0.8).add(turn.mul(0.2));
    this.bits = new THREE.InstancedMesh(pg, pm, PIECES);
    this.bits.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.bits.frustumCulled = false;
    this.bits.renderOrder = 1;
    this.bits.count = 0;
    S.add(this.mesh, this.bits);
  }
  /** the whole of it, once: an uneven slab along the way the bolt went */
  private lay(G: NonNullable<Game['glass']>) {
    const p = G.p,
      s = G.s,
      end = s[s.length - 1],
      n = Math.min(ROWS, Math.max(2, Math.ceil((end + 1.6) / STEP))),
      W = CUT.length,
      at = (u: number) => {
        // a little before it begins and a little after it ends
        const v = Math.max(0, Math.min(end, u));
        let k = 0;
        while (k < s.length - 2 && s[k + 1] < v) k++;
        const e = (v - s[k]) / (s[k + 1] - s[k] || 1),
          dx = p[k + 1].x - p[k].x,
          dz = p[k + 1].z - p[k].z,
          l = Math.hypot(dx, dz) || 1;
        return [p[k].x + dx * e + ((u - v) * dx) / l, p[k].z + dz * e + ((u - v) * dz) / l];
      };
    for (let j = 0; j < n; j++) {
      const u = -0.8 + j * STEP,
        a = at(u - 0.9),
        b = at(u + 0.9),
        // corners are rounded off
        c = at(u),
        x = (a[0] + b[0] + c[0]) / 3,
        z = (a[1] + b[1] + c[1]) / 3,
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        nx = -(b[1] - a[1]) / l,
        nz = (b[0] - a[0]) / l,
        cap = Math.sqrt(Math.max(0.05, Math.min(1, (u + 0.8) / 1.1, (end + 0.8 - u) / 1.1)));
      for (let i = 0; i < W; i++) {
        const [v, y, k] = CUT[i],
          r = GLASS * cap * (1 + 0.1 * Math.sin(u * 2.1 + Math.sign(v)) + 0.07 * Math.sin(u * 5.3 + 2 * Math.sign(v))),
          q = j * W + i;
        this.pos.set([x + nx * v * r, y, z + nz * v * r], q * 3);
        this.way.set([u, v, k, 0], q * 4);
      }
    }
    const g = this.mesh.geometry;
    g.setDrawRange(0, (n - 1) * (W - 1) * 6);
    g.attributes.position.needsUpdate = g.attributes.aG.needsUpdate = true;
    g.computeVertexNormals();
  }
  /** a bit of it goes */
  crack(x: number, z: number) {
    for (let i = 0; i < 5 && this.list.length < PIECES; i++) {
      const a = Math.random() * PI * 2,
        r = Math.random() * GLASS * 0.85;
      this.list.push({
        x: x + Math.cos(a) * r, y: -0.1, z: z + Math.sin(a) * r, vx: Math.cos(a) * 0.9, vy: 0.4 + Math.random() * 1.5, vz: Math.sin(a) * 0.9,
        a: new THREE.Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.4, Math.random() - 0.5).normalize(), w: 2 + Math.random() * 5, t: 0, r: 0.55 + Math.random() * 0.65,
      });
    }
  }
  /** `hiss` is called where a piece goes into the sea */
  draw(g: Game, dt: number, now: number, hiss: (x: number, z: number) => void) {
    const G = g.glass;
    if (G && G !== this.had) this.lay(G);
    this.had = G;
    this.mesh.visible = !!G;
    this.now.value = now;
    if (G) {
      this.laid.value = G.wait * 42;
      this.gone.value = G.gone > 0 ? G.gone : -9;
      this.feet.value.set(g.p.x, g.p.z);
    }
    let n = 0;
    this.list = this.list.filter((q) => {
      q.t += dt;
      q.vy -= 12 * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z += q.vz * dt;
      if (q.y < -1.3) {
        hiss(q.x, q.z);
        return false;
      }
      this.bits.setMatrixAt(n++, this.M.compose(new THREE.Vector3(q.x, q.y, q.z), this.Q.setFromAxisAngle(q.a, q.w * q.t), new THREE.Vector3(q.r, q.r, q.r)));
      return true;
    });
    this.bits.count = n;
    this.bits.visible = n > 0;
    this.bits.instanceMatrix.needsUpdate = true;
  }
  /** one of each, too small to see */
  warm() {
    if (this.mesh.visible) return;
    this.pos.fill(0);
    for (let i = 1; i < this.pos.length; i += 3) this.pos[i] = -30;
    this.mesh.geometry.setDrawRange(0, 60);
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.visible = this.bits.visible = true;
    this.bits.setMatrixAt(0, this.M.makeScale(0.001, 0.001, 0.001).setPosition(0, -30, 0));
    this.bits.count = 1;
    this.bits.instanceMatrix.needsUpdate = true;
  }
}
