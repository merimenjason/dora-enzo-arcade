// The Road Has Teeth: her head and neck: under the last leap, behind the title, and in the chase.
import * as THREE from 'three/webgpu';
import { clamp, place, smooth, spot, type Spot } from './teeth-road.js';
import type { Game } from './teeth-game.js';
import { SERPENTS } from './teeth-world.js';
import type { Kit } from './teeth-figures.js';
import { headFig, type HeadFig } from './teeth-heads.js';

const V3 = THREE.Vector3,
  PI = Math.PI,
  M4 = new THREE.Matrix4(),
  bA = new V3(),
  bB = new V3(),
  bC = new V3();
/** stand something on the road: right, up and back as the road has them there */
export const basis = (o: THREE.Object3D, f: Spot) => {
  M4.makeBasis(bA.set(f.bx, f.by, f.bz), bB.set(f.nx, f.ny, f.nz), bC.set(-f.tx, -f.ty, -f.tz));
  o.position.set(f.x, f.y, f.z);
  o.quaternion.setFromRotationMatrix(M4);
};
interface Seen {
  /** where the car is drawn */ S: number;
  F: Spot;
  /** how far the camera has walked round the two of them */ k: number;
  roar: number;
}
export class Her {
  fig!: HeadFig;
  neck: THREE.InstancedMesh;
  private figs = new Map<string, HeadFig>();
  light = new THREE.PointLight('#ff9a52', 0, 160, 1.2);
  private trail: THREE.Matrix4[] = [];
  private mouthT = 0;
  private A = new V3();
  private B = new V3();
  private P = spot();
  constructor(
    private S: THREE.Scene,
    private kit: Kit,
  ) {
    S.add(this.light);
    this.neck = new THREE.InstancedMesh(new THREE.BufferGeometry(), kit.soft, 46);
    this.reset(0);
    this.neck.frustumCulled = false;
    S.add(this.neck);
  }
  reset(index: number) {
    const look = SERPENTS[index];
    let f = this.figs.get(look.fin);
    if (!f) this.figs.set(look.fin, (f = headFig(this.S, look.fin, this.kit)));
    for (const q of this.figs.values()) q.head.visible = q === f;
    this.fig = f;
    this.neck.geometry = f.neck;
    this.trail = [];
    this.neck.count = 0;
    this.mouthT = 0;
    f.head.scale.setScalar(look.girth);
  }
  letGo() {
    this.trail = [];
  }
  warm(on: boolean) {
    this.neck.count = on ? 1 : 0;
    for (const q of this.figs.values()) q.head.visible = on || q === this.fig;
    if (on) this.neck.setMatrixAt(0, M4.makeScale(1e-4, 1e-4, 1e-4));
  }
  // ---------------------------------------------------------------- her head
  draw(g: Game, dt: number, now: number, o: Seen) {
    const { head, jaw } = this.fig,
      t = g.t,
      look = SERPENTS[g.race.serpent],
      sc = look.girth,
      P = this.P,
      L = this.light;
    L.intensity = 0;
    // she blinks, slowly, and is wide awake when she is after you
    const wide = g.race.chase && g.chase?.on ? 1.25 : { rag: 0.42, lamp: 1.1, spiral: 0.95, plate: 0.55 }[look.fin],
      blink = smooth(0.965, 0.985, Math.sin(now * 0.9 + 1)) * (g.state === 'leap' ? 0 : 1);
    for (const l of this.fig.lids) l.rotation.x = wide + (-0.75 - wide) * blink;
    head.scale.setScalar(
      g.race.chase || g.state === 'ready' || g.state === 'play' ? sc : sc + (1 - sc) * smooth(0, 0.5, g.state === 'over' ? 1 : g.stateT),
    );
    if (g.state === 'ready' && o.k > 0.02) {
      // behind the two of them, while they wait, she comes up out of the cloud. They have not noticed
      const f = o.F,
        an = 0.55,
        vx = -(f.tx * Math.cos(an) + f.bx * Math.sin(an)),
        vz = -(f.tz * Math.cos(an) + f.bz * Math.sin(an)),
        l = Math.hypot(vx, vz) || 1,
        x = vx / l,
        z = vz / l,
        far = 140 * sc,
        side = 23 * sc,
        up = -170 * (1 - smooth(0, 1, o.k)) + 13 * sc + Math.sin(now * 0.7) * 3,
        sway = 0.3 + Math.sin(now * 0.43) * 0.16,
        q: Spot = {
          x: f.x + x * far + z * side,
          y: f.y + up,
          z: f.z + z * far - x * side,
          tx: -x * Math.cos(sway) - z * Math.sin(sway),
          ty: 0,
          tz: -z * Math.cos(sway) + x * Math.sin(sway),
          nx: 0,
          ny: 1,
          nz: 0,
          bx: 0,
          by: 0,
          bz: 0,
        };
      q.bx = -q.tz;
      q.bz = q.tx;
      head.visible = true;
      basis(head, q);
      head.rotateX(-0.2);
      jaw.rotation.x = -0.24 - 0.34 * smooth(-0.2, 1, Math.sin(now * 0.55));
      const M = new THREE.Matrix4(),
        Q = new THREE.Quaternion(),
        ax = new V3(1, 0, 0);
      for (let i = 0; i < 24; i++) {
        const b = i * 9.5 * sc,
          dn = Math.pow(i / 24, 2) * 190;
        Q.copy(head.quaternion).multiply(
          new THREE.Quaternion().setFromAxisAngle(ax, Math.atan2(Math.pow(i / 24, 1) * 2 * 190, 24 * 9.5 * sc)),
        );
        this.neck.setMatrixAt(
          i,
          M.compose(new V3(q.x - q.tx * (b + 8), q.y - 14 * sc - dn, q.z - q.tz * (b + 8)), Q, new V3(sc, sc, sc * 1.3)),
        );
      }
      this.neck.count = 24;
      this.neck.instanceMatrix.needsUpdate = true;
      return;
    }
    if (g.race.chase) {
      const q = g.chase;
      head.visible = !!q || !!g.fly;
      if (!head.visible) {
        this.neck.count = 0;
        return;
      }
      if (g.fly) {
        const u = g.state === 'over' ? 1 : smooth(0.9, 2.2, g.stateT);
        head.visible = u > 0.02;
        place(g.b, t.len - 150, 0, 0, P);
        basis(head, P);
        head.position.y += -120 + 150 * u + Math.sin(now * 1.3) * 2;
        jaw.rotation.x = -0.12;
        this.neck.count = 0;
        return;
      } // she has had her fun, and watches you go
      const end = t.tags.throat[0];
      let s: number, up: number, open: number;
      if (q!.on) {
        s = o.S - 26 - q!.gap;
        up = (21 + 12 * smooth(20, 95, q!.gap)) * sc + 2;
        open = 0.5 + 0.35 * smooth(80, 20, q!.gap) + Math.sin(now * 5) * 0.06;
        place(g.b, Math.max(2, s), 0, up, P);
        basis(head, P);
        this.mouthT = 0;
        L.position.copy(head.position);
        L.intensity = 60 * smooth(90, 20, q!.gap);
      } else {
        // over your head, down the road, and round with her mouth open
        this.mouthT += dt;
        const u = smooth(0, 1.9, this.mouthT),
          s1 = end + 16;
        s = o.S - 30 + (s1 - o.S + 30) * u;
        up = 33 * sc + 2 + 34 * Math.sin(u * PI) - 5 * sc * u;
        open = 0.5 + 0.3 * smooth(0.5, 1, u);
        place(g.b, clamp(s, 2, t.len - 6), 0, up, P);
        basis(head, P);
        head.rotateY(PI * smooth(0.45, 0.8, u));
        head.rotateX(0.34 * smooth(0.6, 1, u));
        L.position.copy(head.position).addScaledVector(this.A.set(P.nx, P.ny, P.nz), -16);
        L.intensity = 320 * smooth(0.5, 1, u);
        if (o.S > end - 36 * sc) {
          head.visible = false;
          this.neck.count = 0;
          this.trail = [];
        }
      }
      jaw.rotation.x = -open;
      if (!head.visible) {
        this.neck.count = 0;
        return;
      }
      const M = new THREE.Matrix4().compose(head.position.clone(), head.quaternion.clone(), new V3(sc, sc, sc));
      this.trail.unshift(M);
      if (this.trail.length > 230) this.trail.pop();
      let c = 0;
      for (let i = 6; i < this.trail.length && c < 46; i += 5) {
        const m = this.trail[i].clone();
        m.multiply(new THREE.Matrix4().makeTranslation(0, -14, 8));
        this.neck.setMatrixAt(c++, m);
      }
      this.neck.count = q!.on ? 0 : c;
      this.neck.instanceMatrix.needsUpdate = true;
      return;
    }
    head.visible = true;
    this.neck.count = 0;
    const out = g.state === 'over' && g.fly ? 1 : g.state === 'leap' ? smooth(0.42, 1.05, g.stateT) : 0;
    place(g.b, t.len - 66 + 59 * out, 0, 0, P);
    basis(head, P);
    head.position.addScaledVector(this.B.set(P.nx, P.ny, P.nz), -11 * (1 - out));
    const near = g.fly ? 1 : o.roar;
    jaw.rotation.x =
      g.state === 'leap'
        ? -0.75 * smooth(0, 0.7, g.stateT) * (g.stateT > 1.1 ? Math.max(0, 1 - (g.stateT - 1.1) * 16) : 1) - 0.04
        : -0.1 - near * 0.4;
  }
}
