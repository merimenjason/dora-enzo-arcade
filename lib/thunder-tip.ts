// Lend Me Your Thunder: a stone that tips, as it is seen. The rules stay flat; here the water comes in over the low side, and what lies
// loose rolls down to it.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { U } from './thunder-land.js';
import { roomOf, slid, tips, zOf, type Game } from './thunder-game.js';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { uniform, positionLocal, positionWorld, vec2, vec3, mix, smoothstep, max, abs, pow, time, mx_noise_float, dot } = TSL as N,
  LOOSE = 16;
export class Tipped {
  private wash: THREE.Mesh;
  private balls: THREE.InstancedMesh;
  private dir = uniform(new THREE.Vector2(1, 0));
  private up = uniform(0);
  private q = Array.from({ length: LOOSE }, (_, i) => ({ x: Math.cos(i * 2.4) * (3 + i * 0.7), z: Math.sin(i * 2.4) * (2 + i * 0.4), vx: 0, vz: 0, r: 0.11 + ((i * 37) % 10) * 0.016, a: i }));
  private M = new THREE.Matrix4();
  private Q = new THREE.Quaternion();
  private X = new THREE.Vector3();
  private P = new THREE.Vector3();
  private Sc = new THREE.Vector3();
  constructor(S: THREE.Scene) {
    const m: N = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }),
      p = positionLocal.xz,
      // how far out towards the edge, on a floor with round corners, and how far down
      out = pow(pow(abs(p.x), 3).add(pow(abs(p.y), 3)), 1 / 3),
      down = dot(p, this.dir),
      n = mx_noise_float(vec3(positionWorld.xz.mul(0.45), time.mul(0.5))).mul(0.12),
      deep = max(0, down)
        .mul(out)
        .add(n)
        .sub(this.up.mul(0.5).oneMinus()),
      lip = smoothstep(0, 0.02, deep).mul(smoothstep(0.075, 0.03, deep));
    m.colorNode = mix(vec3(0.012, 0.016, 0.024).add(U.sky.mul(0.25)), vec3(0.34, 0.37, 0.42), lip);
    m.opacityNode = smoothstep(0, 0.02, deep).mul(lip.mul(0.35).add(0.6)).mul(smoothstep(1.01, 0.99, out)).mul(smoothstep(0.02, 0.3, this.up));
    void vec2;
    this.wash = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), m);
    this.wash.renderOrder = 1;
    this.wash.position.y = 0.04;
    this.balls = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardNodeMaterial({ color: '#5b606b', roughness: 0.8, flatShading: true }), LOOSE);
    this.balls.castShadow = true;
    this.balls.frustumCulled = false;
    this.balls.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.wash.visible = this.balls.visible = false;
    S.add(this.wash, this.balls);
  }
  draw(g: Game, dt: number) {
    const on = g.sail ? false : !g.fight ? g.L.rooms[g.room].beats.some((b) => b.tilt) : tips(g),
      o = roomOf(g),
      k = on ? Math.hypot(g.tip.x, g.tip.z) : 0;
    this.balls.visible = on;
    this.wash.visible = k > 0.03;
    if (!on) return;
    this.wash.position.set(o.x, 0.04, zOf(g.room));
    this.wash.scale.set(o.w, 1, o.d);
    if (k > 0.03) this.dir.value.set(g.tip.x / k, g.tip.z / k);
    this.up.value = k * 0.9;
    this.q.forEach((q, i) => {
      q.vx += (g.tip.x * 15 - q.vx * 1.1) * dt;
      q.vz += (g.tip.z * 15 - q.vz * 1.1) * dt;
      q.x += q.vx * dt;
      q.z += q.vz * dt;
      const e = Math.pow(Math.abs(q.x / (o.w - 0.6)) ** 3 + Math.abs(q.z / (o.d - 0.6)) ** 3, 1 / 3);
      if (e > 1) ((q.x /= e), (q.z /= e), (q.vx *= 0.7), (q.vz *= 0.7));
      const v = Math.hypot(q.vx, q.vz);
      q.a += (v * dt) / q.r;
      this.X.set(q.vz, 0, -q.vx);
      if (v > 0.01) this.X.multiplyScalar(1 / v);
      else this.X.set(1, 0, 0);
      this.Q.setFromAxisAngle(this.X, q.a);
      this.balls.setMatrixAt(i, this.M.compose(this.P.set(o.x + q.x, q.r * 0.8, zOf(g.room) + q.z), this.Q, this.Sc.setScalar(q.r * 1.5)));
    });
    this.balls.instanceMatrix.needsUpdate = true;
  }
  warm() {
    this.wash.visible = this.balls.visible = true;
  }
}
export { slid };
