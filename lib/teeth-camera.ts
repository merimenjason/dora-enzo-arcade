// The Road Has Teeth: the camera. It lives in road coordinates and only then goes out into the world, so the picture stays
// level with the car whatever the serpent does, and left is always left. Calm by default: small steps in the view, little
// shake, and the horizon eased through loops and rolls. The wild one is for those who ask for it in the settings.
import * as THREE from 'three/webgpu';
import { HALF, SIDE, clamp, lerpAt, place, smooth, spot, type Spot } from './teeth-road.js';
import { carSpot, type Game } from './teeth-game.js';

const V3 = THREE.Vector3,
  ek = (k: number, dt: number) => 1 - Math.exp(-k * dt);
export interface Now {
  S: number;
  d: number;
  psi: number;
  h: number;
  b: number;
  u: number;
  lift: number;
}
export class Eye {
  cam = new THREE.PerspectiveCamera(62, 1.6, 0.3, 5200);
  wild = false;
  /** 1: walk round the two of them while they wait. It swings in behind when the race begins */ show = 0;
  k = 0;
  shake = 0;
  kick = 0;
  fov = 62;
  private a = 0;
  private x = 0;
  private h = 0;
  private look = 0;
  private pitch = 0;
  private dist = 6.9;
  private roll = 0;
  private up: THREE.Vector3 | null = null;
  private arc = 0;
  private dip = 0;
  /** somebody drives right in front of you: look over them */ private over = 0;
  private pv = new V3();
  private lv = new V3();
  private A = new V3();
  private B = new V3();
  private C = new V3();
  private F = spot();
  private G = spot();
  private H = spot();
  private q = new THREE.Quaternion();
  private lc = new V3();
  private ll = new V3();
  private flew = false;
  reset(h: number) {
    this.up = null;
    this.h = h;
    this.a = 0;
    this.x = 0;
    this.arc = 0;
    this.dip = 0;
    this.over = 0;
    this.flew = false;
    this.shake = 0;
    this.kick = 0;
  }
  jolt(n: number) {
    this.shake = Math.max(this.shake, n * (this.wild ? 1 : 0.45));
  }
  follow(g: Game, I: Now, dt: number, now: number) {
    const { cam, wild } = this,
      W = wild ? 1 : 0.42,
      bo = g.boost > 0 ? 1 : 0,
      speedK = clamp((g.vd - 45) / 55, 0, 1);
    this.flew = false;
    // half where it points, half where it goes, as in Kumori Pass, smoothed against the road and not against the world
    this.a += (I.psi + 0.55 * I.b - this.a) * ek(7.5, dt);
    this.x += (-I.d * SIDE - this.x) * ek(16, dt);
    this.dip += ((g.pit > 0.25 ? 1 : 0) - this.dip) * ek(g.pit > 0 ? 11 : 6, dt);
    /* down a hole: the eye goes up and looks in after them */ const lift = Math.max(g.pit > 0 ? 0 : -2.5, I.h) + I.lift;
    this.h += (lift - this.h) * ek(lift > this.h ? 9 : 14, dt);
    this.dist +=
      (6.9 +
        speedK * 0.5 +
        bo * (0.8 + g.boostN * 0.22) * (wild ? 1 : 0.7) -
        (g.drift ? 0.25 : 0) -
        Math.max(0, this.pitch) * 9 -
        this.dist) *
      ek(bo ? 7 : 3.2, dt);
    this.kick *= Math.exp(-dt * 7);
    let wall = 0;
    for (const r of g.rivals)
      if (!r.gone && r.gap > 1 && Math.abs(r.d - I.d) < 2.6)
        wall = Math.max(wall, smooth(2.6, 1.2, Math.abs(r.d - I.d)) * smooth(30, 14, r.gap) * r.k.size);
    this.over += (wall - this.over) * ek(3, dt);
    // the bend coming up, and whether the road ahead climbs or falls away
    let bend = 0,
      rise = 0;
    for (let i = 1; i <= 6; i++) {
      bend += lerpAt(g.t.k, I.S + i * 9) / 6;
      rise += lerpAt(g.b.kn, I.S + i * 7) / 6;
    }
    this.look += (clamp(bend * 11, -0.28, 0.28) - this.look) * ek(3, dt);
    this.pitch += (clamp(rise * (rise > 0 ? 13 : 9), -0.2, 0.14) - this.pitch) * ek(5, dt);
    const dist = this.dist + this.kick * (wild ? 1 : 0.6),
      ca = Math.cos(this.a),
      sa = Math.sin(this.a),
      hgt = 3.0 - (g.drift ? 0.12 : 0) - speedK * 0.18 + clamp(I.h * 0.06, 0, 0.9) + this.dip * 4.4 + this.over * 1.1;
    const { F, G, pv, lv, A } = this;
    const side = (HALF - 0.55) * SIDE; // never out over the wall: the car may climb it, the eye stays on the road
    place(g.b, I.S - ca * dist, clamp(this.x + sa * dist, -side, side), this.h + hgt, F);
    pv.set(F.x, F.y, F.z);
    const N: Spot = place(g.b, I.S, this.x, this.h, G);
    this.arc += ((g.hop ? 1 : 0) - this.arc) * ek(g.hop ? 14 : 9, dt);
    let n = N;
    if (this.arc > 0.01) {
      const H = g.hop ? carSpot(g, I.S, this.x, 0, { ...F }, I.u) : this.last;
      this.last = H;
      const k = g.hop ? 1 : this.arc,
        q = (a: number, b: number) => a + (b - a) * k;
      n = {
        ...N,
        tx: q(N.tx, H.tx),
        ty: q(N.ty, H.ty),
        tz: q(N.tz, H.tz),
        nx: q(N.nx, H.nx),
        ny: q(N.ny, H.ny),
        nz: q(N.nz, H.nz),
        bx: q(N.bx, H.bx),
        by: q(N.by, H.by),
        bz: q(N.bz, H.bz),
      };
      if (g.hop) {
        A.set(
          H.x - H.tx * dist * ca + H.bx * sa * dist + H.nx * (hgt + 0.7),
          H.y - H.ty * dist * ca + H.by * sa * dist + H.ny * (hgt + 0.7),
          H.z - H.tz * dist * ca + H.bz * sa * dist + H.nz * (hgt + 0.7),
        );
        pv.lerp(A, clamp(this.arc * 1.15, 0, 1));
      }
    }
    const la = this.a + this.look,
      pit = -0.115 + this.pitch - this.dip * 0.62 - this.over * 0.095,
      cl = Math.cos(la) * Math.cos(pit),
      sl = -Math.sin(la) * Math.cos(pit),
      sp = Math.sin(pit);
    lv.set(n.tx * cl + n.bx * sl + n.nx * sp, n.ty * cl + n.by * sl + n.ny * sp, n.tz * cl + n.bz * sl + n.nz * sp)
      .multiplyScalar(16)
      .add(pv);
    const u = this.B.set(n.nx, n.ny, n.nz),
      flat = wild ? 0 : 0.55 * smooth(0.72, 0.96, n.ny);
    u.lerp(A.set(0, 1, 0), flat).normalize();
    if (!this.up) this.up = u.clone();
    this.up.lerp(u, ek(wild ? 14 : 8, dt)).normalize();
    this.shake *= Math.exp(-dt * 6.5);
    const s = this.shake + (speedK * 0.012 + bo * 0.02 + (g.over > 0 ? 0.03 : 0)) * W;
    pv.addScaledVector(A.set(n.bx, n.by, n.bz), Math.sin(now * 53) * s).addScaledVector(
      A.set(n.nx, n.ny, n.nz),
      Math.sin(now * 41 + 1.3) * s,
    );
    cam.position.copy(pv);
    cam.up.copy(this.up);
    cam.lookAt(lv);
    this.roll += ((g.drift ? g.drift * 0.035 : 0) - this.roll) * ek(5, dt);
    // the car never drops out of the bottom of the picture: past six tenths of the way down, the eye tips after it
    if (this.dip < 0.98 && !g.hop) {
      const c = place(g.b, I.S, -I.d * SIDE, I.h + I.lift, this.H);
      A.set(c.x, c.y, c.z).sub(cam.position).applyQuaternion(this.q.copy(cam.quaternion).invert());
      const low = Math.atan2(-A.y, -A.z) - Math.atan(0.6 * Math.tan((this.fov * Math.PI) / 360));
      if (low > 0 && A.z < 0) cam.rotateX(-low * (1 - this.dip));
    }
    cam.rotateZ(this.roll * (wild ? 1 : 0.6));
    const f = wild ? 62 + speedK * 13 + bo * (7 + g.boostN * 2.5) : 64 + speedK * 7 + bo * (2.5 + g.boostN);
    this.fov += (f - this.fov) * ek(f > this.fov ? (wild ? 8 : 4) : wild ? 2.8 : 2, dt);
    this.lens(this.fov);
  }
  /** between races: round the front of the car, slowly, where their faces are */
  walk(at: Spot, dt: number, now: number) {
    this.k += (this.show - this.k) * ek(this.show > this.k ? 20 : 3.4, dt);
    if (this.k < 0.004) return;
    const { cam, A, B, C } = this,
      k = this.k,
      an = Math.PI + (0.62 + Math.sin(now * 0.23) * 0.3 - Math.PI) * smooth(0, 1, k),
      d = 7.4,
      w = smooth(0, 0.35, k),
      ca = Math.cos(an) * d,
      sa = Math.sin(an) * d,
      up = 1.5 + Math.sin(now * 0.31) * 0.5;
    A.set(
      at.x + at.tx * ca + at.bx * sa + at.nx * up,
      at.y + at.ty * ca + at.by * sa + at.ny * up,
      at.z + at.tz * ca + at.bz * sa + at.nz * up,
    );
    const f = cam.getWorldDirection(C).clone();
    cam.position.lerp(A, w);
    B.set(at.x + at.nx * 1.5, at.y + at.ny * 1.5, at.z + at.nz * 1.5).sub(cam.position);
    const off = B.length() * 0.2 * k;
    B.addScaledVector(A.set(-B.z, 0, B.x).normalize(), -off).normalize();
    f.lerp(B, w).add(cam.position);
    cam.up
      .set(at.nx, at.ny, at.nz)
      .lerp(this.up ?? (at as unknown as THREE.Vector3), 1 - w)
      .normalize();
    cam.lookAt(f);
    this.lens(this.fov + (46 - this.fov) * w);
  }
  private last: Spot = spot();
  private lens(f: number) {
    this.cam.fov = f;
    this.cam.updateProjectionMatrix();
  }
  /** the last leap: it lets you fly, then swings round the front to show what is coming after you */
  leap(g: Game, dt: number, now: number) {
    const f = g.fly;
    if (!f) return;
    const { cam, A, C, lv } = this,
      over = g.state === 'over',
      u = over ? 1 : smooth(0.18, 0.95, g.stateT),
      an = u * 2.86,
      l = Math.hypot(f.tx, f.tz) || 1,
      tx = f.tx / l,
      tz = f.tz / l,
      d = 6.9 + u * 5.5,
      first = !this.flew;
    this.flew = true;
    A.set(f.x - tx * Math.cos(an) * d + tz * Math.sin(an) * d, f.y + 2.8 - u * 4.6, f.z - tz * Math.cos(an) * d - tx * Math.sin(an) * d);
    if (first) this.lc.copy(cam.position).sub(A);
    this.lc.multiplyScalar(Math.exp(-dt * 6));
    cam.position.copy(A).add(this.lc);
    (this.up ??= new V3(0, 1, 0)).lerp(C.set(0, 1, 0), ek(5, dt)).normalize();
    cam.up.copy(this.up);
    const s = (this.shake *= Math.exp(-dt * 5));
    cam.position.x += Math.sin(now * 53) * s;
    cam.position.y += Math.sin(now * 41) * s;
    A.set(f.x - tx * u * 7, f.y + 0.6 + u * 1.9, f.z - tz * u * 7);
    if (first) this.ll.copy(lv).sub(A);
    this.ll.multiplyScalar(Math.exp(-dt * 7));
    lv.copy(A).add(this.ll);
    cam.lookAt(lv);
    this.fov += (60 - this.fov) * ek(3, dt);
    this.lens(this.fov);
  }
}
