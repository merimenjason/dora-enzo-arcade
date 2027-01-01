// Definitely Not Sheep: what stands only in the places of the road: clover, a board, a camp.
import * as T from 'three/webgpu';
import { length, smoothstep, uv, vec3 } from 'three/tsl';
import { ground } from './sheep-field.js';
import { Ice } from './sheep-ice.js';
import { Engines } from './sheep-engines.js';
import type { Ev, Game } from './sheep-game.js';
import { Castle3 } from './sheep-castle-fx.js';
import { Snow } from './sheep-snow.js';
import { at, put, solid, wooden } from './sheep-land.js';
import * as W from './sheep-wood.js';

const { sin, cos, sqrt, max, min, hypot, exp, PI } = Math;
export class Set3 {
  readonly root = new T.Group();
  private tufts: T.InstancedMesh | null = null;
  private L: { p: number; k: number; x: number; y: number; z: number; s: number; a: number; now: number }[] = [];
  private M = new T.Matrix4();
  private Q = new T.Quaternion();
  private E = new T.Euler();
  private V = new T.Vector3();
  private S = new T.Vector3();
  /** a board that changes its mind */
  private sheet: { c: HTMLCanvasElement; m: T.CanvasTexture; now: string; o: T.Group; turn: number } | null = null;
  private write(text: string) {
    const o = this.sheet!,
      x = o.c.getContext('2d')!,
      [a, b] = text.split('|');
    o.now = text;
    x.fillStyle = '#fff1d6';
    x.fillRect(0, 0, 512, 256);
    x.fillStyle = '#3a2416';
    x.textAlign = 'center';
    x.font = '900 84px system-ui, sans-serif';
    x.fillText(a, 256, 106, 460);
    x.font = '900 74px system-ui, sans-serif';
    x.fillText(b, 256, 204, 460);
    o.m.needsUpdate = true;
  }
  /** tents, and how each flies off; the fire between them */
  private tents: { m: T.Mesh; x: number; z: number; t: number; a: number }[] = [];
  private flames: T.Mesh[] = [];
  private glow: T.Mesh | null = null;
  private camp(g: Game, vc: T.Material) {
    const { f } = g,
      geo = [0, 1, 2].map((k) => W.tent(k));
    f.tents.forEach(({ x, z }, i) => {
      const m = new T.Mesh(geo[i % 3], vc);
      m.position.set(x, 0, z);
      m.rotation.y = ((i * 37) % 7) * 0.06 - 0.2;
      m.castShadow = m.receiveShadow = true;
      this.root.add(m);
      this.tents.push({ m, x, z, t: 0, a: i * 2.4 });
    });
    // the fire, and what they had for supper
    this.root.add(solid([W.hearth(), put(W.cheese(), at(6.4, 0, 2.4, 0.6)), put(W.cheese(), at(8.8, 0, 0.2, 2, 0.5))], vc));
    for (const [h, r, c] of [
      [4.6, 1.5, '#ff7a2b'],
      [3.2, 1, '#ffc34d'],
    ] as const) {
      const m = new T.Mesh(new T.CylinderGeometry(0.02, r, h, 6), new T.MeshBasicNodeMaterial({ color: c }));
      m.position.y = h / 2 + 0.4;
      this.flames.push(m);
      this.root.add(m);
    }
    const w = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
      d = length(uv().sub(0.5)).mul(2);
    w.colorNode = vec3(1, 0.5, 0.18);
    w.opacityNode = smoothstep(1, 0, d).pow(2).mul(0.42);
    this.glow = new T.Mesh(new T.PlaneGeometry(46, 46).rotateX(-PI / 2), w);
    this.glow.position.y = 0.09;
    this.glow.renderOrder = 2;
    this.root.add(this.glow);
  }
  private fire(g: Game, dt: number, t: number) {
    // somebody runs through it: it ducks, and then it is twice as high
    const o = g.toys.find((q) => q.kind === 'fire'),
      k = o && o.t < 2 ? (o.t < 0.18 ? -0.7 : 1.5 * exp(-(o.t - 0.18) * 2.2)) : 0;
    this.flames.forEach((m, i) => m.scale.set(1 + 0.12 * sin(t * 13 + i) + 0.25 * k, 1 + k + 0.2 * sin(t * 9 + i * 2) + 0.1 * sin(t * 23), 1 + 0.12 * cos(t * 11 + i) + 0.25 * k));
    this.glow?.scale.setScalar(1 + 0.05 * sin(t * 8) + 0.03 * sin(t * 19) + 0.3 * max(0, k));
    // so loud that the tents go
    const off = g.f.walls.some((w) => w.tent && !w.on);
    for (const o of this.tents) {
      if (!off) {
        if (o.t) {
          o.t = 0;
          o.m.position.set(o.x, 0, o.z);
          o.m.rotation.set(0, 0, 0);
          o.m.visible = true;
        }
        continue;
      }
      if (o.t > 4) {
        o.m.visible = false;
        continue;
      }
      o.t += dt;
      const e = hypot(o.x - g.p.x, o.z - g.p.z) || 1,
        // the nearer ones first
        u = max(0, o.t - e * 0.006);
      o.m.position.set(o.x + ((o.x - g.p.x) / e) * u * 34, 30 * u - 9 * u * u, o.z + ((o.z - g.p.z) / e) * u * 34);
      o.m.rotation.set(sin(o.a) * u * 4, o.a * 0.2 + u * 2, cos(o.a) * u * 4);
    }
  }
  /** what is there to be run through */
  private play: { o: T.Object3D; i: number; y: number; yaw: number }[] = [];
  private toys(g: Game, vc: T.Material) {
    g.toys.forEach((q, i) => {
      if (q.kind === 'fire') return;
      const o = new T.Group(),
        y = ground(g.f, q.x, q.z);
      if (q.kind === 'washing') o.add(solid([W.washing()], vc));
      else o.add(solid([W.pan()], vc));
      o.position.set(q.x, y, q.z);
      o.rotation.y = q.yaw ?? 0;
      this.root.add(o);
      this.play.push({ o, i, y, yaw: q.yaw ?? 0 });
    });
  }
  private played(g: Game, t: number) {
    for (const { o, i, y, yaw } of this.play) {
      const q = g.toys[i],
        k = q.t < 3 ? exp(-q.t * 1.7) : 0,
        a = Math.atan2(q.vz, q.vx);
      if (q.kind === 'pan') {
        // up it goes, turns over twice, and rattles on the ground
        const u = min(1, q.t / 0.75),
          r = q.t > 0.75 ? exp(-(q.t - 0.75) * 5) : 0;
        o.position.set(q.x, y + 26 * u * (1 - u) + 0.5 * r * Math.abs(sin(q.t * 26)), q.z);
        o.rotation.set(u < 1 ? u * PI * 4 : 0.22 * r * sin(q.t * 31), yaw + q.t * (q.t < 3 ? 1 : 0), 0.18 * r * cos(q.t * 27));
      } else {
        // the line gives, swings and winds itself up
        const s = k * sin(q.t * 9);
        o.rotation.set(s * 0.75 * sin(a + yaw), yaw + s * 0.35, -s * 0.5 * cos(a + yaw) + 0.012 * sin(t * 1.3 + i));
        o.scale.set(1, 1 + 0.22 * k * sin(q.t * 13), 1);
      }
    }
  }
  private war: Engines | null = null;
  private ice: Ice | null = null;
  private snow: Snow | null = null;
  private burg: Castle3 | null = null;
  stage(on: boolean) {
    this.burg?.stage(on);
  }
  on(e: Ev, g: Game) {
    this.snow?.on(e, g);
    this.burg?.on(e);
  }
  constructor(g: Game) {
    const { f, road } = g,
      vc = wooden();
    if (g.castle) this.root.add((this.burg = new Castle3(g)).root);
    else if (g.siege) this.root.add((this.war = new Engines(g)).root);
    if (g.lake) this.root.add((this.ice = new Ice(g)).root);
    if (g.slope) this.root.add((this.snow = new Snow(g)).root);
    this.toys(g, vc);
    if (g.place.board) {
      const q = g.place.board,
        c = document.createElement('canvas'),
        o = new T.Group();
      c.width = 512;
      c.height = 256;
      const m = new T.CanvasTexture(c),
        face = new T.MeshStandardNodeMaterial({ map: m, roughness: 0.9 });
      m.colorSpace = T.SRGBColorSpace;
      m.anisotropy = 8;
      o.add(solid([W.easel()], vc));
      const e = new T.Mesh(new T.PlaneGeometry(14, 7), face);
      e.position.set(0, 8.6, 0.42);
      o.add(e);
      o.position.set(q.x, ground(f, q.x, q.z), q.z);
      o.rotation.set(-0.22, q.yaw, 0);
      this.root.add(o);
      this.sheet = { c, m, now: '', o, turn: 0 };
      this.write(q.text(g));
    }
    if (f.tents.length) this.camp(g, vc);
    if (road.patch.length) {
      // three leaves and a white head: food, and seen from far off
      const geo = W.clover();
      road.patch.forEach((q, p) => {
        const n = q.max * 5;
        for (let i = 0; i < n; i++) {
          const r = q.r * sqrt((i + 0.5) / n),
            a = i * 2.39996 + p,
            x = q.x + cos(a) * r,
            z = q.z + sin(a) * r;
          // eaten in any order
          this.L.push({ p, k: ((i * 0.618) % 1) * q.max, x, y: ground(f, x, z), z, s: 0.8 + ((i * 7) % 5) * 0.12, a, now: 1 });
        }
      });
      const m = (this.tufts = new T.InstancedMesh(geo, vc, this.L.length));
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      this.root.add(m);
    }
  }
  update(g: Game, dt: number, t: number) {
    const s = this.sheet;
    if (s) {
      const w = g.place.board!.text(g);
      // they turn it round in a hurry
      if (w !== s.now && !s.turn) s.turn = 0.001;
      if (s.turn) {
        const was = s.turn;
        s.turn = min(1, s.turn + dt * 2.6);
        if (was < 0.5 && s.turn >= 0.5) this.write(w);
        s.o.rotation.y = g.place.board!.yaw + s.turn * PI * 2;
        if (s.turn >= 1) s.turn = 0;
      }
    }
    this.war?.update(g, g.stop ? 0 : dt, t);
    this.ice?.update(g, g.stop ? 0 : dt, t);
    this.snow?.update(g, g.stop ? 0 : dt, t);
    this.burg?.update(g, g.stop ? 0 : dt, t);
    if (this.play.length) this.played(g, t);
    if (this.tents.length) this.fire(g, dt, t);
    const m = this.tufts;
    if (!m) return;
    this.L.forEach((o, i) => {
      const to = g.road.patch[o.p].n > o.k ? 1 : 0;
      o.now += (to - o.now) * min(1, dt * 9);
      const s = max(0.001, o.s * o.now);
      this.Q.setFromEuler(this.E.set(sin(t * 1.7 + o.x) * 0.08, o.a, cos(t * 1.4 + o.z) * 0.08));
      m.setMatrixAt(i, this.M.compose(this.V.set(o.x, o.y, o.z), this.Q, this.S.set(s * 1.25, s * (0.75 + 0.25 * o.now), s * 1.25)));
    });
    m.instanceMatrix.needsUpdate = true;
  }
  dispose() {
    this.sheet?.m.dispose();
    this.war?.dispose();
    this.ice?.dispose();
    this.snow?.dispose();
    this.burg?.dispose();
    this.root.traverse((o) => (o as T.Mesh).geometry?.dispose());
  }
}
