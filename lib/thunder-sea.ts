// Lend Me Your Thunder: the boat, and what comes past it at night: buoys on the swell, a drowned town, the back of the Eel, and spouts.
// It reads the rules and never writes to them.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { U, bar, clearOf, join, mat, table } from './thunder-land.js';
import { basaltMaterial, woodMaterial } from './thunder-paint.js';
import { Ship } from './thunder-ship.js';
import { Breaker, Water, shine } from './thunder-swell.js';
import { LEVEL, roller } from './thunder-hull.js';
import { model } from './thunder-model.js';
import { stone } from './thunder-figs.js';
import { Tubes, spoutMaterial } from './thunder-wet.js';
import { APART, BOIL, aheadAt, GAP, MASTZ, ROOF, SOON, STANDS, SWELL, backUp, clamp, street, type Game } from './thunder-game.js';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { uniform, float, hash, attribute, varying, vec2, vec3, positionLocal, positionWorld, positionViewDirection, normalView, normalLocal, normalWorldGeometry, normalWorld, dot, fract, floor, abs, length, mix, sin, smoothstep, step, time, mx_noise_float } = TSL as N,
  PI = Math.PI,
  BUOYS = 6,
  /** a street has so many roofs */ ROOFS = 10,
  /** and so many houses lie under water */ SUNK = 72,
  BACK = 13,
  /** drops in the air at once */ SPRAY = 170,
  /** so many spouts at once, each a wall and a thread within */ SPOUTS = 3;
const fract1 = (v: number) => v - Math.floor(v),
  /** she only throws spray while she makes way */ W0 = (v: number) => clamp(v / 5, 0.15, 1);
/** how pale each stone is: one number for a whole piece */
const shade = (g: THREE.BufferGeometry, v: number) => g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(v), 1));
/** the island they are bound for: a table of basalt, broken columns behind it and at its sides, and stumps in the water in front */
const isle = () => {
  const l: [THREE.BufferGeometry, THREE.Matrix4][] = [],
    odd = (i: number, k: number) => (Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1;
  for (let i = 0; i < 74; i++) {
    const a = PI * (0.93 + 1.14 * (i / 73)) + odd(i, 1) * 0.05,
      // highest at the two shoulders, open in the middle where the beast stands
      up = Math.pow(Math.abs(Math.cos(a)), 1.6),
      r = 16.6 + Math.abs(odd(i, 2)) * 3.4,
      h = 0.7 + up * (2 + Math.abs(odd(i, 3)) * 5.6) + Math.abs(odd(i, 4)) * 0.9,
      w = 0.75 + Math.abs(odd(i, 5)) * 0.5;
    l.push([new THREE.CylinderGeometry(w * 0.96, w, h + 4, 6), mat(Math.cos(a) * r, (h - 4) / 2, Math.sin(a) * r * 0.96, 1, 1, 1, 0, i)]);
  }
  for (let i = 0; i < 15; i++) {
    const a = PI * (0.06 + 0.88 * (i / 14)) + odd(i, 6) * 0.12,
      r = 19.6 + Math.abs(odd(i, 7)) * 2.6;
    l.push([new THREE.CylinderGeometry(0.8, 0.9, 4, 6), mat(Math.cos(a) * r, -2.4 + Math.abs(odd(i, 8)) * 1.2, Math.sin(a) * r, 1, 1, 1, 0, i)]);
  }
  const g = join([[table(17.4, 34, 3.4)], ...l])!;
  g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(0.4), 1));
  return g;
};
/** houses of a town that went down: tiles, walls, and a window here and there with a light in it. `aK` is 0 wall, 1 roof, 2 wood */
function houseMaterial(): N {
  const m: N = new THREE.MeshStandardNodeMaterial({ flatShading: true }),
    k: N = varying(attribute('aK', 'float')),
    own: N = varying(attribute('aI', 'float')),
    q: N = positionLocal,
    // tiles in rows, every second row half a tile on
    row: N = q.y.mul(3.1),
    tx: N = q.x.mul(2.3).add(floor(row).mul(0.5)),
    tile: N = hash(floor(tx).mul(17.3).add(floor(row).mul(91.7)).add(own.mul(31)).add(4000)),
    lap: N = smoothstep(0.0, 0.3, fract(row)).mul(smoothstep(0.0, 0.1, float(0.5).sub(abs(fract(tx).sub(0.5))))),
    slates: N = mix(vec3(0.13, 0.1, 0.1), vec3(0.27, 0.165, 0.135), tile).mul(lap.mul(0.65).add(0.35)),
    crag: N = mx_noise_float(positionWorld.mul(1.7)),
    wall: N = vec3(0.1, 0.098, 0.098).mul(crag.mul(0.5).add(1)),
    // two rows of windows a floor, on every side
    side: N = abs(normalLocal.x).greaterThan(0.6).select(q.z, q.x),
    deep: N = smoothstep(LEVEL, LEVEL - 0.7, positionWorld.y).toVar(),
    waver: N = sin(positionWorld.y.mul(2.3).add(positionWorld.x.mul(0.8)).add(time.mul(1.3))).mul(0.05).mul(deep),
    cell: N = vec2(side.add(waver).div(1.25), q.y.add(0.35).div(1.9)),
    f: N = fract(cell).sub(0.5),
    // under water a window has no sharp edge
    soft: N = deep.mul(0.13).add(0.012),
    box: N = smoothstep(soft.add(0.2), float(0.2).sub(soft), abs(f.x)).mul(smoothstep(soft.add(0.27), float(0.27).sub(soft), abs(f.y.add(0.02)))),
    // and down there it is only a glow
    haze: N = smoothstep(0.52, 0.0, length(f.mul(vec2(1.25, 1)))),
    bars: N = step(0.025, abs(f.x)).mul(step(0.03, abs(f.y.sub(0.04)))).max(deep),
    luck: N = hash(floor(cell.x).add(floor(cell.y).mul(13)).add(own.mul(57)).add(normalLocal.z.sign().mul(7)).add(900)),
    at: N = k.lessThan(0.5).select(1, 0).mul(step(abs(normalLocal.y), 0.3)),
    lamp: N = at.mul(mix(box, haze.mul(haze).mul(0.8).add(box.mul(0.35)), deep)).mul(step(mix(0.55, 0.84, deep), luck)).mul(bars.mul(0.8).add(0.2)).mul(sin(time.mul(luck.mul(1.4).add(0.5)).add(luck.mul(60))).mul(0.16).add(0.84)),
    wet: N = smoothstep(LEVEL + 1.6, LEVEL, positionWorld.y);
  m.colorNode = k.lessThan(0.5).select(mix(wall, vec3(0.012), at.mul(box)), k.lessThan(1.5).select(slates, vec3(0.09, 0.07, 0.055))).mul(wet.mul(-0.4).add(1));
  m.roughnessNode = mix(0.62, 0.3, wet).max(deep.max(step(1.5, k)).mul(0.9));
  m.emissiveNode = mix(vec3(1, 0.56, 0.2), vec3(1, 0.5, 0.17), deep)
    .mul(lamp)
    .mul(mix(1.5, 0.85, deep))
    // under water everything has a little of its light
    .add(k.lessThan(0.5).select(vec3(0.004, 0.014, 0.018), vec3(0.012, 0.036, 0.042).mul(lap.mul(0.5).add(0.5))).mul(deep))
    .add(float(1).sub(dot(normalView, positionViewDirection).clamp(0, 1)).pow(2.4).mul(vec3(0.03, 0.042, 0.06)).mul(U.sky.mul(3).add(1)));
  return clearOf(m);
}
/** pieces with a number of their kind each */
const kinds = (l: [THREE.BufferGeometry, THREE.Matrix4, number][]) => {
  const g = join(l.map(([q, m]) => [q, m])),
    a = new Float32Array(g.attributes.position.count);
  let n = 0;
  for (const [q, , k] of l) {
    const c = q.index ? q.index.count : q.attributes.position.count;
    a.fill(k, n, n + c);
    n += c;
  }
  g.setAttribute('aK', new THREE.BufferAttribute(a, 1));
  return g;
};
/** a house: a steep roof with eaves, a chimney and gables; it goes down four floors */
function house() {
  const L = 4.7,
    H = 1.74,
    slab = new THREE.BoxGeometry(L, 0.16, 2.75),
    a = 0.72,
    gable = new THREE.CylinderGeometry(1.9, 1.9, L - 0.5, 3);
  return kinds([
    [slab, mat(0, H - 0.92, 1.0, 1, 1, 1, a), 1],
    [slab.clone(), mat(0, H - 0.92, -1.0, 1, 1, 1, -a), 1],
    [gable, mat(0, H - 2.05, 0, 1, 1, 1.02, 0, 0, PI / 2), 0],
    [new THREE.BoxGeometry(L - 0.5, 9, 3.2), mat(0, H - 6.35, 0), 0],
    [new THREE.BoxGeometry(L + 0.1, 0.14, 0.26), mat(0, H + 0.03, 0), 2],
    [new THREE.BoxGeometry(0.58, 1.6, 0.58), mat(1.35, H - 0.15, 0.55), 0],
    [new THREE.BoxGeometry(0.76, 0.16, 0.76), mat(1.35, H + 0.68, 0.55), 2],
  ]);
}
export class Sea {
  private all = new THREE.Group();
  private ship: Ship;
  water = new Water();
  private breaker = new Breaker(this.water.L);
  /** how she rolls: the eye rolls with her */ lean = { x: 0, z: 0 };
  /** the ground under the water, so far down that nobody sees it */ private bed: THREE.Mesh;
  private sunk: THREE.InstancedMesh;
  private bells: THREE.Mesh[] = [];
  private spray: THREE.InstancedMesh;
  private sprays: { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; d: number; r: number }[] = [];
  private buoys: { o: THREE.Group; glow: { value: number } }[] = [];
  private roofs: THREE.InstancedMesh;
  private towers: { o: THREE.Group; glow: { value: number } }[] = [];
  private back: THREE.InstancedMesh;
  /** the sculpted piece of the Eel has come */ private skin = false;
  private spout: Tubes;
  private rock: THREE.Mesh;
  /** how wet the arches are: they stream when they come up */ private run = uniform(0);
  private M = new THREE.Matrix4();
  private Q = new THREE.Quaternion();
  private E = new THREE.Euler();
  private P = new THREE.Vector3();
  private Sc = new THREE.Vector3();
  constructor(S: THREE.Scene) {
    const drift = woodMaterial(),
      wall = basaltMaterial(),
      glows = () => {
        const g = uniform(0),
          m: N = new THREE.MeshBasicNodeMaterial();
        m.colorNode = mix(vec3(0.16), U.hot.mul(2).add(0.6), g);
        return { g, m };
      },
      many = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => {
        const q = new THREE.InstancedMesh(g, m, n);
        q.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        q.frustumCulled = false;
        q.castShadow = q.receiveShadow = true;
        this.all.add(q);
        return q;
      };
    this.ship = new Ship(this.water.L);
    const bm: N = new THREE.MeshBasicNodeMaterial({ fog: false });
    bm.colorNode = vec3(0.002, 0.005, 0.009);
    this.bed = new THREE.Mesh(new THREE.PlaneGeometry(1700, 1700).rotateX(-PI / 2), bm);
    this.bed.position.y = -13;
    this.all.add(this.ship.root, this.water.mesh, this.breaker.mesh, this.bed);
    // ---- buoys and steeples, each with a lamp of its own
    const cage = join([
        // a barrel that floats, two hoops, three legs and a ring for the lamp
        [new THREE.CylinderGeometry(1, 1.35, 1.1, 14), mat(0, 0.2, 0)],
        [new THREE.TorusGeometry(1.08, 0.08, 6, 18), mat(0, 0.6, 0, 1, 1, 1, PI / 2)],
        [new THREE.TorusGeometry(1.24, 0.08, 6, 18), mat(0, 0.1, 0, 1, 1, 1, PI / 2)],
        [new THREE.TorusGeometry(0.66, 0.07, 6, 16), mat(0, 3.3, 0, 1, 1, 1, PI / 2)],
        bar([-0.8, 0.7, 0.5], [0, 3.1, 0], 0.1, 0.06),
        bar([0.8, 0.7, 0.5], [0, 3.1, 0], 0.1, 0.06),
        bar([0, 0.7, -0.9], [0, 3.1, 0], 0.1, 0.06),
      ]),
      // a bell tower: a shaft with windows that goes far down, a ledge, an open belfry and a steep hat
      box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d),
      spire = kinds([
        [box(2.5, 10.4, 2.5), mat(0, -4.1, 0), 0],
        [box(2.9, 0.28, 2.9), mat(0, 1.15, 0), 2],
        ...[-1, 1].flatMap((a) => [-1, 1].map((b): [THREE.BufferGeometry, THREE.Matrix4, number] => [box(0.42, 2.3, 0.42), mat(a * 1.02, 2.4, b * 1.02), 2])),
        ...[0, 1, 2, 3].map((j): [THREE.BufferGeometry, THREE.Matrix4, number] => [new THREE.TorusGeometry(0.8, 0.13, 5, 10, PI), mat(Math.sin((j * PI) / 2) * 1.02, 2.7, Math.cos((j * PI) / 2) * 1.02, 1, 1, 1, 0, (j * PI) / 2), 2]),
        [box(2.9, 0.3, 2.9), mat(0, 3.62, 0), 2],
        [new THREE.ConeGeometry(2.05, 2.7, 4), mat(0, 5.1, 0, 1, 1, 1, 0, PI / 4), 1],
        ...[-1, 1].flatMap((a) => [-1, 1].map((b): [THREE.BufferGeometry, THREE.Matrix4, number] => [new THREE.ConeGeometry(0.22, 0.85 + (a + b) * 0.12, 4), mat(a * 1.24, 4.1, b * 1.24), 1])),
      ]),
      seed = (g: THREE.BufferGeometry, n: number) => {
        g.setAttribute('aI', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(n), 1));
        return g;
      },
      homes = houseMaterial(),
      bronze: N = new THREE.MeshStandardNodeMaterial({ roughness: 0.4, metalness: 0.4, side: THREE.DoubleSide }),
      bell = new THREE.LatheGeometry([[0.06, 0], [0.3, -0.05], [0.36, -0.35], [0.44, -0.7], [0.66, -1], [0.7, -1.08]].map(([x, y]) => new THREE.Vector2(x, y)), 16);
    bronze.colorNode = vec3(0.3, 0.2, 0.09);
    bronze.emissiveNode = vec3(0.03, 0.02, 0.008);
    for (let i = 0; i < BUOYS; i++) {
      const o = new THREE.Group(),
        q = glows(),
        l = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 10), q.m),
        b = new THREE.Mesh(cage, drift);
      l.position.y = 3.3;
      b.castShadow = true;
      o.add(b, l);
      this.all.add(o);
      this.buoys.push({ o, glow: q.g });
    }
    for (let i = 0; i < 4; i++) {
      const o = new THREE.Group(),
        q = glows(),
        l = new THREE.Mesh(new THREE.SphereGeometry(0.7, 14, 10), q.m),
        b = new THREE.Mesh(seed(spire.clone(), i * 3 + 1), homes),
        c = new THREE.Mesh(bell, bronze);
      l.position.y = 6.75;
      c.position.y = 3.35;
      b.castShadow = true;
      o.add(b, l, c);
      this.bells.push(c);
      this.all.add(o);
      this.towers.push({ o, glow: q.g });
    }
    // ---- roofs that look out of the water: a ridge with two sides, two murk to a roof
    const seeds = (g: THREE.BufferGeometry, n: number) => {
      g.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(n), 1));
      return g;
    };
    this.roofs = many(seeds(house(), ROOFS * 3), homes, ROOFS * 3);
    this.sunk = many(seeds(house(), SUNK), homes, SUNK);
    this.sunk.castShadow = this.sunk.receiveShadow = false;
    // round lumps until the body of the Eel is here
    const lump = new THREE.SphereGeometry(0.65, 14, 10);
    shade(lump, 0.4);
    this.back = many(lump, wall, BACK * 3);
    this.spout = new Tubes(SPOUTS * 2, 24, 18, spoutMaterial());
    this.spout.mesh.renderOrder = 2;
    this.all.add(this.spout.mesh);
    const dm: N = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    dm.colorNode = vec3(0.3, 0.4, 0.48).add(U.hot.mul(0.12)).add(U.sky.mul(0.5));
    dm.opacityNode = float(0.75);
    this.spray = many(new THREE.IcosahedronGeometry(1, 0), dm, SPRAY);
    this.spray.castShadow = this.spray.receiveShadow = false;
    this.spray.renderOrder = 1;
    // the island they are bound for: a table of basalt with a rim of columns
    this.rock = new THREE.Mesh(isle(), wall);
    this.all.add(this.rock);
    this.all.visible = false;
    S.add(this.all);
  }
  draw(g: Game, dt: number, now: number, ahead: number) {
    const S = g.sail,
      k = (r: number) => 1 - Math.exp(-r * dt);
    this.all.visible = !!S;
    this.all.scale.setScalar(1);
    this.all.position.y = 0;
    if (!S) return;
    const W = this.water,
      town = S.sea === 'town',
      swells = S.sea === 'swell';
    W.high.value = swells ? S.high : 0;
    W.dir.value = S.dir;
    W.t.value = g.time;
    W.now.value = now;
    W.run.value = clamp(S.v / 6, 0.25, 1);
    W.long.value = swells ? 0.55 : town ? 0.7 : 1;
    W.clear.value = town ? 1 : swells ? 0.45 : 0.25;
        // the boat rides on it: the floor a little, and the eye the rest of it
    const roll = swells ? Math.cos(-g.time * 2.05) * S.high * S.dir : Math.sin(now * 0.8) * 0.45;
    this.lean.z = roll;
    this.lean.x = Math.sin(now * 0.63) * 0.5;
    this.ship.draw(now, { x: this.lean.x * 0.014, z: roll * 0.02 }, S.ask?.kind === 'lamps' && S.ask.t > 0 ? S.ask.lit : null, dt);
    this.lights(g, k(14));
    const surge = g.marks.find((m) => m.kind === 'surge');
    this.breaker.draw(surge, dt, now);
    const on = g.p.lit > 0 && !!S.iron && g.path.links.slice(0, g.path.lit).some((l) => l.e === S.iron),
      iron = this.ship.iron;
    iron.value += ((on ? 1 : S.iron ? 0.07 + 0.04 * Math.sin(now * 3) : 0) - iron.value) * k(10);
    this.rock.position.set(g.L.fight.x, -0.1, -3 * GAP + ahead);
    this.rock.visible = S.sea !== 'backs';
    W.isle.value.set(this.rock.position.x, this.rock.position.z, this.rock.visible ? 0.55 : 0);
    // ---- buoys: the one that is meant, the next ones, and those that burn already
    const goal = g.goal && S.sea === 'swell' ? g.goal.spots[0] : null,
      lit = S.sea === 'swell' ? S.done : [];
    this.buoys.forEach((q, i) => {
      const old = i < lit.length ? lit[lit.length - 1 - i] : null,
        n = i - lit.length,
        x = old ? old.x : (S.n + n) % 2 ? -12.4 : 12.4,
        z = old ? old.z : !n && goal ? goal.z : S.at - n * APART;
      q.o.visible = S.sea === 'swell' && (!!old || n < 3);
      if (!q.o.visible) return;
      const y = Math.sin(0.27 * S.dir * x - g.time * 2.05) * S.high * SWELL;
      q.o.position.set(x, -0.9 + y * (Math.abs(z) < 30 ? 1 : 0.5) + roller(x, z, U.way.value, now) * W.long.value, z);
      q.o.rotation.set(Math.sin(now * 1.1 + i) * 0.07, 0, Math.cos(now * 0.9 + i) * 0.09);
      q.glow.value += ((old ? 1 : g.hit && !n ? 0.8 : 0) - q.glow.value) * k(9);
    });
    // ---- the drowned town: this street and the next two
    let r = 0;
    const put = (m: THREE.InstancedMesh, i: number, x: number, y: number, z: number, ry: number, sx: number, sy = sx, sz = sx, rx = 0, rz = 0) =>
        m.setMatrixAt(i, this.M.compose(this.P.set(x, y, z), this.Q.setFromEuler(this.E.set(rx, ry, rz, 'YXZ')), this.Sc.set(sx, sy, sz)));
    if (town)
      for (let s = 0; s < 3; s++) {
        const f = street(S.n + s, 24),
          z0 = aheadAt(S, s),
          p = f.line!.p,
          at = f.at;
        let i = 0;
        for (; i < at.length && r < ROOFS * 3; i += 2) {
          const j = i + 1 < at.length && f.run[i + 1] === f.run[i] ? i + 1 : i,
            u = (at[i] + at[j]) / 2,
            q = f.line!.s.findIndex((v) => v >= u),
            a = p[Math.max(0, q - 2)],
            b = p[Math.min(p.length - 1, q + 2)];
          this.roofs.geometry.attributes.aI.setX(r, ((S.n + s) % 40) * 16 + i);
          put(this.roofs, r++, p[q][0], ROOF - 1.42, z0 + p[q][1], -Math.atan2(b[1] - a[1], b[0] - a[0]), i === j ? 0.6 : 1, 1, 1);
          if (j === i) i--;
        }
      }
    if (S.ask?.kind === 'save' && r < ROOFS * 3) {
      this.roofs.geometry.attributes.aI.setX(r, 7 + S.asked);
      put(this.roofs, r++, S.ask.side * 11.4, ROOF - 1.5, S.ask.z, PI / 2, 1);
    }
    this.roofs.count = r;
    this.roofs.visible = r > 0;
    this.roofs.instanceMatrix.needsUpdate = this.roofs.geometry.attributes.aI.needsUpdate = true;
    // what lies deeper: rows of houses along a wide street, and she sails over the middle of it
    this.sunk.visible = town;
    if (town) {
      const rows = SUNK / 6,
        deep = 7.4,
        j0 = Math.floor(S.way / deep);
      let c = 0;
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < 6; i++) {
          const n = (j0 - j) * 6 + i,
            h = (v: number) => fract1(Math.sin(n * v) * 43758.5),
            side = i < 3 ? -1 : 1,
            x = side * (10.8 + (i % 3) * 7.6 + h(12.9) * 1.8),
            z = 24 + (S.way - j0 * deep) - j * deep + h(4.1) * 2;
          this.sunk.geometry.attributes.aI.setX(c, ((n % 997) + 997) % 997);
          put(this.sunk, c++, x, -3.7 - h(7.7) * 1.5, z, (h(9.3) < 0.6 ? PI / 2 : 0) + (h(3.3) - 0.5) * 0.35, 1);
        }
      this.sunk.count = c;
      this.sunk.instanceMatrix.needsUpdate = this.sunk.geometry.attributes.aI.needsUpdate = true;
    }
    this.towers.forEach((q, i) => {
      const old = i < S.done.length && town ? S.done[S.done.length - 1 - i] : null,
        n = i - (town ? S.done.length : 0),
        e = town && !old ? street(S.n + n, 24).line!.p.at(-1)! : null;
      q.o.visible = town && (!!old || n < 3);
      if (!q.o.visible) return;
      q.o.position.set(old ? old.x : e![0] - Math.sign(e![0]) * 2.4, 0, old ? old.z : aheadAt(S, n) + e![1] - 2);
      // its bell swings with the water, and hard once it has been struck
      this.bells[i].rotation.z = Math.sin(now * (old || (surge && !n) ? 4.6 : 1.3) + i) * (surge && !n ? 0.8 : old ? 0.55 : 0.13);
      q.glow.value += ((old ? 1 : g.hit && !n ? 0.8 : 0) - q.glow.value) * k(9);
    });
    // ---- the back of the Eel: pieces of it in an arch, each laid along the bend and into the next
    if (!this.skin && model('coil')) {
      const c = model('coil')!,
        q = c.geo.clone();
      q.deleteAttribute('skinIndex');
      q.deleteAttribute('skinWeight');
      this.back.geometry.dispose();
      this.back.geometry = q;
      this.back.material = this.wet(stone(c, float(0), uniform(0)));
      this.skin = true;
    }
    let b = 0;
    if (S.sea === 'backs')
      S.backs.forEach((q, i) => {
        if (q.t < 0.2 || b + BACK > BACK * 3) return;
        const up = clamp((q.t - BOIL + 0.45) / 0.45, 0, 1) * clamp((BOIL + STANDS + 0.45 - q.t) / 0.45, 0, 1),
          y = -5.4 + 5.2 * up * up * (3 - 2 * up),
          soon = backUp(q) && q.t > BOIL + STANDS - SOON ? 0.12 : 0,
          near = 0.85 + 0.35 * Math.min(1, g.beat / 10);
        for (let j = 0; j < BACK; j++) {
          const a = (j / (BACK - 1)) * PI,
            c = Math.cos(a) * 3.3 * near,
            // which way it bends here
            dx = -Math.sin(a) * 3.3 * Math.cos(q.a),
            dy = Math.cos(a) * 4.1,
            dz = -Math.sin(a) * 3.3 * Math.sin(q.a),
            k = ((0.72 + 0.4 * Math.sin(a)) * near) / 0.62;
          put(this.back, b++, q.x + Math.cos(q.a) * c + Math.sin(now * 60 + i) * soon, y + Math.sin(a) * 4.1 * near, q.z + Math.sin(q.a) * c, Math.atan2(dx, dz), k, k, k * 0.6, -Math.atan2(dy, Math.hypot(dx, dz)), 0);
        }
      });
    this.foam(S, now, dt);
    this.back.count = b;
    this.back.visible = b > 0;
    this.back.instanceMatrix.needsUpdate = true;
    // ---- spouts: a wall of water that turns, and a thick thread within
    const wet = S.sea === 'spouts' ? S.spouts : [];
    this.spout.mesh.visible = wet.length > 0;
    if (wet.length) {
      for (let i = 0; i < SPOUTS * 2; i++) {
        const q = wet[i >> 1],
          x = q ? Math.cos(q.a) * q.r * 1.05 : 0,
          z = q ? Math.sin(q.a) * q.r * 0.76 : 0,
          thin = i & 1 ? 0.45 : 1,
          at = Array.from({ length: 7 }, (_, j) => {
            const u = j / 6;
            return new THREE.Vector3(x + Math.sin(now * 2.4 + u * 5) * 0.7 * u, -1 + u * 13, z + Math.cos(now * 2.1 + u * 4) * 0.5 * u);
          });
        this.spout.set(
          i,
          at,
          (u) => (q ? (0.55 + u * u * 1.7) * thin + 0.7 * Math.exp(-u * 14) + 0.07 * Math.sin(u * 20 - now * 9) : 0),
          () => 0,
          q ? (i & 1 ? 0.9 : 0.72) : 0,
        );
      }
      this.spout.end();
    }
  }
  /** what comes out of the sea is wet: it shines, and water runs down it in threads */
  private wet(m: N): N {
    const w: N = positionWorld,
      thread: N = mx_noise_float(vec3(w.x.mul(3.6), w.y.mul(0.55).add(time.mul(2.6)), w.z.mul(3.6))),
      film: N = smoothstep(0.12, 0.5, thread),
      edge: N = float(1).sub(dot(normalView, positionViewDirection).clamp(0, 1)),
      up: N = smoothstep(0.1, 0.9, normalWorldGeometry.y);
    m.roughnessNode = mix(0.3, 0.1, film);
    m.emissiveNode = m.emissiveNode
      .add(vec3(0.11, 0.17, 0.21).mul(film).mul(edge.mul(0.7).add(0.22)))
      .add(vec3(0.1, 0.16, 0.2).mul(up).mul(edge.mul(0.8).add(0.2)).mul(mx_noise_float(w.mul(2.3)).mul(0.6).add(0.7)))
      .add(vec3(0.16, 0.22, 0.26).mul(smoothstep(LEVEL + 1.1, LEVEL + 0.1, w.y.add(thread.mul(0.4)))))
      .add(m.colorNode.mul(shine(this.water.L, w, normalWorld)).mul(1.2));
    return m;
  }
  /** white water wherever something breaks through, and drops that fly */
  private foam(S: NonNullable<Game['sail']>, now: number, dt: number) {
    const F = this.water.feet,
      M = this.M,
      drop = (x: number, z: number, v: number, wide: number, r: number, y = LEVEL) => {
        if (this.sprays.length >= SPRAY) return;
        const a = Math.random() * PI * 2,
          s = Math.random() * wide;
        this.sprays.push({ x: x + Math.cos(a) * s, y, z: z + Math.sin(a) * s, vx: Math.cos(a) * (0.6 + Math.random() * 1.6), vy: v * (0.45 + Math.random() * 0.55), vz: Math.sin(a) * (0.6 + Math.random() * 1.6), t: 0, d: 1.5, r: r * (0.5 + Math.random()) });
      };
    let i = 0;
    if (S.sea === 'backs')
      S.backs.forEach((q) => {
        const boil = q.t > 0 && q.t < BOIL + q.up + 0.7,
          rush = Math.abs(q.t - BOIL) < 0.55 || Math.abs(q.t - BOIL - q.up) < 0.4;
        for (const s of [-1, 1]) {
          if (i >= F.length) return;
          const x = q.x + Math.cos(q.a) * 3 * s,
            z = q.z + Math.sin(q.a) * 3 * s;
          F[i++].set(x, z, 1.7 + (rush ? 0.5 : 0) + Math.sin(now * 2.3 + s) * 0.12, boil ? clamp(q.t * 1.2, 0, 1) * (rush ? 1 : 0.7) : 0);
          if (boil && Math.random() < dt * (rush ? 70 : q.t < BOIL ? 14 : 5)) drop(x, z, rush ? 8.5 : 3.6, 1.1, rush ? 0.13 : 0.08);
          // water falls off the arch while it stands
          if (q.t > BOIL && q.t < BOIL + q.up && Math.random() < dt * 9) drop(q.x + Math.cos(q.a) * 2.4 * s * Math.random(), q.z + Math.sin(q.a) * 2.4 * s * Math.random(), 0.4, 0.4, 0.07, 2.4);
        }
      });
    if (S.sea === 'spouts')
      S.spouts.forEach((q) => {
        const x = Math.cos(q.a) * q.r * 1.05,
          z = Math.sin(q.a) * q.r * 0.76;
        if (i < F.length) F[i++].set(x, z, 2.1 + Math.sin(now * 3) * 0.15, 1);
        if (Math.random() < dt * 26) drop(x, z, 5.5, 1.2, 0.09);
      });
    // the bow goes in, and it flies up on both sides
    const dip = Math.sin(now * 0.63);
    if (dip > 0.6 && Math.random() < dt * 22 * W0(S.v)) drop((Math.random() < 0.5 ? -1 : 1) * 1.4, -10.2, 4.2, 0.8, 0.08);
    for (; i < F.length; i++) F[i].w = 0;
    let n = 0;
    for (const q of this.sprays) {
      q.t += dt;
      q.vy -= 13 * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z += (q.vz + S.v * 0.25) * dt;
      if (q.y < LEVEL - 0.1) q.t = q.d;
      if (q.t < q.d && n < SPRAY) {
        const r = q.r * (1 - (q.t / q.d) * 0.6);
        this.spray.setMatrixAt(n++, M.makeScale(r, r * 1.5, r).setPosition(q.x, q.y, q.z));
      }
    }
    this.sprays = this.sprays.filter((q) => q.t < q.d);
    this.spray.count = n;
    this.spray.visible = n > 0;
    this.spray.instanceMatrix.needsUpdate = true;
  }
  /** where light falls on the water from: the chain as far as it burns, the bolt on its way, buoys and steeples that burn, and her lanterns */
  private lights(g: Game, e: number) {
    const L = this.water.lights,
      want: [number, number, number, number][] = [],
      chain = (at: { x: number; z: number }[], v: number, slots: number) => {
        // as many lights as there is room for, and always the same light in all
        const n = Math.min(slots, at.length);
        for (let i = 0; i < n; i++) {
          const q = at[Math.min(at.length - 1, Math.floor(((i + 0.5) * at.length) / n))];
          want.push([q.x, q.z, v * Math.min(1.7, Math.sqrt(at.length / n)), 1]);
        }
      };
    Ship.LAMPS.forEach((q, i) => want.push([q[0] * (i > 1 ? 1.45 : 1), q[2] + (i === 1 ? -1.2 : i > 1 ? 1.4 : 0), (i ? 0.45 : 0.3) * this.ship.burns[i], 0]));
    const lit = g.path.links.slice(0, g.path.lit);
    if (g.p.lit > 0) chain(lit.map((l) => l.e), 0.62, 11);
    for (const T of g.throws) chain(T.at.slice(Math.max(0, T.i - 14), T.i), 1.05, 9);
    const S = g.sail!;
    if (S.sea === 'swell' || S.sea === 'town') for (const q of S.done.slice(-3)) want.push([q.x, q.z, 0.8, 1]);
    for (let i = 0; i < L.length; i++) {
      const q = want[i];
      if (!q) {
        L[i].z += (0 - L[i].z) * e * 0.5;
        continue;
      }
      // a light that was out comes on where it is; one that burns slides over
      const u = L[i].z < 0.02 ? 1 : e;
      L[i].x += (q[0] - L[i].x) * u;
      L[i].y += (q[1] - L[i].y) * u;
      L[i].z += (q[2] - L[i].z) * e;
      L[i].w += (q[3] - L[i].w) * u;
    }
  }
  /** one of everything, too small to see */
  warm() {
    if (this.all.visible) return;
    this.all.visible = this.spray.visible = this.sunk.visible = true;
    this.all.scale.setScalar(0.0001);
    this.all.position.y = -30;
    for (const q of [...this.buoys, ...this.towers]) q.o.visible = true;
    this.M.makeScale(0.001, 0.001, 0.001).setPosition(0, -30, 0);
    this.spout.mesh.visible = true;
    for (const m of [this.roofs, this.sunk, this.spray, this.back]) {
      m.setMatrixAt(0, this.M);
      m.count = 1;
      m.visible = true;
      m.instanceMatrix.needsUpdate = true;
    }
  }
}
