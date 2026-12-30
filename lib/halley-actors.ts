// Halley's Backhand: how everybody moves. Dora, Enzo and the one across the net, posed every frame from the rules. Every way a
// point can end has its own little scene here, for whichever side it happens to.
import * as T from 'three/webgpu';
import { sRGBTransferEOTF, texture, uniform, vec3 } from 'three/tsl';
import {
  D,
  DRAG,
  GHOST,
  SPLIT,
  W,
  endTime,
  has,
  landing,
  reachOf,
  type Ev,
  type Game,
} from './halley-game.js';
import { REST, rig } from './halley-bodies.js';
import {
  TAU,
  clamp,
  lerp,
  RAMPS,
  uChar,
  uLit,
  type N,
  type Pose,
} from './halley-figures.js';
import { RIVALS, WHOSE } from './halley-rivals.js';
import type { Court } from './halley-court.js';
import { model } from './halley-model.js';
import {
  chin,
  pose,
  type Chin,
  type HoldName,
  type Moves,
} from './halley-chin.js';
import type { Fx } from './halley-fx.js';

const hyp = Math.hypot,
  r1 = (a = 1) => (Math.random() * 2 - 1) * a,
  ease = (u: number) => 1 - Math.pow(1 - clamp(u, 0, 1), 3),
  soft = (u: number) => {
    u = clamp(u, 0, 1);
    return u * u * (3 - 2 * u);
  };
const turn = (a: number, b: number, k: number) =>
  a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
function spring(
  v: number,
  s: number,
  w: number,
  z: number,
  d: number,
  to = 0,
): [number, number] {
  const n = Math.max(1, Math.ceil(d / 0.008));
  d /= n;
  for (let i = 0; i < n; i++) {
    s += ((to - v) * w * w - 2 * z * w * s) * d;
    v += s * d;
  }
  return [v, s];
}
interface Fall {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  sq: number;
  wide: number;
  sink: number;
  thrown: number;
  daze: number;
  char: number;
  still: boolean;
  gone: boolean;
}

export interface Told {
  x: number;
  y?: number;
  z: number;
  turn: number;
  tip?: number;
  twist?: number;
  sq?: number;
  moves: Partial<Moves>;
}
export class Actors {
  readonly root = new T.Group();
  readonly heart = new T.Vector3();
  readonly far = new T.Vector3(0, 3, -5);
  dora: Chin;
  enzo: Chin;
  foe!: ReturnType<typeof rig>;
  /** beaten: seconds since the last blow, for the falling back in */ home = 0;
  /** her light, where she is not */ private twin: T.Group | null = null;
  private skins: { m: T.MeshStandardNodeMaterial; c: T.Color }[] = [];
  private shade = 0;
  private tw = 0;
  private pose: Pose = { ...REST };
  /** act: seconds since he put on another habit */
  private F = { sq: 0, sqv: 0, yaw: 0, sw: 9, land: 9, guts: 9, act: 9 };
  private spinDir = 1;
  private H = {
    yaw: Math.PI,
    foot: 0,
    sq: 0,
    sqv: 0,
    ear: 0,
    earV: 0,
    sw: 9,
    kind: 'hit' as 'hit' | 'smash' | 'flub' | 'brace',
    sd: 1,
    wind: 0,
    char: 0,
    buy: 9,
    land: 9,
    up: 9,
    cheer: 0,
    spr: 9,
    /** flat on the floor, 0 to 1 */ lay: 0,
    /** how long the comet has been on the bat */ on: 0,
  };
  private static still = (): Moves => ({
    now: 0,
    dt: 0,
    run: 0,
    up: 0,
    side: 1,
    hold: 'carry',
    quick: 14,
    bat: true,
    flail: 0,
    cheer: 0,
    sad: 0,
    dive: 0,
    stance: 0,
    ear: 0,
    yaw: 0,
    pitch: 0,
    mood: 'calm',
  });
  private M1 = Actors.still();
  private M2 = Actors.still();
  /** told where to stand and what to do, whatever the rules say: for the title, and for a look at every pose */
  told: { dora?: Told; enzo?: Told } | null = null;
  private stand(d: Chin, t: Told, dt: number, now: number, s: number) {
    const q = t.sq ?? 1;
    d.root.position.set(t.x, t.y ?? 0, t.z);
    d.root.scale.set(s / Math.sqrt(q), s * q, s / Math.sqrt(q));
    d.root.rotation.set(0, t.turn, 0);
    d.body.rotation.set(t.tip ?? 0, t.twist ?? 0, 0);
    pose(d, { ...Actors.still(), up: t.y ?? 0, ...t.moves, now, dt });
  }
  private N = {
    yaw: Math.PI,
    sq: 0,
    sqv: 0,
    sw: 9,
    sd: 1,
    save: false,
    /** the corner he waits in */ corner: 1 as -1 | 1,
    foot: 0,
    x: 7.4,
    z: 4.2,
  };
  constructor(
    private fx: Fx,
    id: string,
  ) {
    this.dora = chin('dora');
    this.enzo = chin('enzo');
    this.dora.root.scale.setScalar(0.68);
    this.root.add(this.dora.root, this.enzo.root);
    this.setRival(id);
  }
  all() {
    return [
      this.dora.root,
      this.enzo.root,
      this.foe.root,
      ...(this.twin ? [this.twin] : []),
    ];
  }
  /** the next rival, made while nobody is waiting for him */
  private next: {
    id: string;
    foe: Actors['foe'];
    twin: T.Group | null;
  } | null = null;
  prepare(id: string): T.Object3D[] {
    this.drop();
    const foe = rig(id),
      twin = this.light2(id, foe);
    this.next = { id, foe, twin };
    const l = twin ? [foe.root, twin] : [foe.root];
    for (const q of l) q.visible = false;
    this.root.add(...l);
    return l;
  }
  private drop() {
    if (!this.next) return;
    this.root.remove(this.next.foe.root);
    if (this.next.twin) this.root.remove(this.next.twin);
    this.next = null;
  }
  who = '';
  setRival(id: string) {
    if (id === this.who && this.next?.id !== id) {
      // the same one again: put back as he came
      for (const q of this.skins) q.m.color.copy(q.c);
      this.foe.kiln.fire.value = this.foe.kiln.wash.value = 0;
      if (this.twin) this.twin.visible = false;
      this.foe.root.visible = true;
      this.home = this.shade = 0;
      this.sits = false;
      this.settle();
      return;
    }
    this.who = id;
    if (this.foe) this.root.remove(this.foe.root);
    const got = this.next?.id === id ? this.next : null;
    if (got) this.next = null;
    else this.drop();
    this.foe = got?.foe ?? rig(id);
    this.foe.root.visible = true;
    this.root.add(this.foe.root);
    this.home = 0;
    this.sits = false;
    this.settle();
    if (this.twin) {
      this.root.remove(this.twin);
      this.twin = null;
    }
    this.skins = [];
    this.shade = 0;
    if (id !== 'eclipse' && id !== 'gulp2') return;
    const seen = new Set<unknown>();
    this.foe.root.traverse((o) => {
      const m = (o as T.Mesh).material as T.MeshStandardNodeMaterial;
      if (m?.color && !seen.has(m)) {
        seen.add(m);
        this.skins.push({ m, c: m.color.clone() });
      }
    });
    this.twin = got?.twin ?? this.light2(id, this.foe);
    if (this.twin) this.root.add(this.twin);
  }
  /** a pale double, for the two who have one: the same skin on the same bones, standing somewhere else */
  private light2(id: string, of: ReturnType<typeof rig>) {
    if (id !== 'eclipse' && id !== 'gulp2') return null;
    const own = of.root.getObjectByProperty(
        'isSkinnedMesh',
        true,
      ) as T.SkinnedMesh,
      m = new T.MeshBasicNodeMaterial({ transparent: true }),
      q = new T.SkinnedMesh(own.geometry, m),
      g = new T.Group();
    m.colorNode = (
      sRGBTransferEOTF(texture(model(id)!.skin!).rgb) as unknown as N
    )
      .mul(0.75)
      .add(vec3(0.42, 0.5, 0.66));
    m.opacityNode = this.uTwin;
    q.bind(own.skeleton, new T.Matrix4());
    q.frustumCulled = false;
    // the bones say where the skin is on the court; from there it goes back to his own root, and out from this one
    q.updateMatrixWorld = function (force?: boolean) {
      T.Mesh.prototype.updateMatrixWorld.call(this, force);
      this.bindMatrixInverse.copy(of.root.matrixWorld).invert();
    };
    g.add(q);
    g.visible = false;
    return g;
  }
  private uTwin = uniform(0);
  private solid = 0;
  get light() {
    return this.twin;
  }
  settle() {
    Object.assign(this.F, {
      sq: 0,
      sqv: 0,
      land: 9,
      sw: 9,
      guts: 9,
      act: 9,
    });
    this.H.spr = 9;
    this.soot = 0;
    Object.assign(this.H, { char: 0, land: 9, up: 9, sw: 9 });
    this.pose = { ...REST };
    uChar.value = 0;
  }
  on(e: Ev, g: Game) {
    const H = this.H,
      F = this.F,
      h = g.heat;
    if (e.type === 'call') {
      H.wind = Math.max(H.wind, 0.01);
      H.sqv += 5;
    } else if (e.type === 'touch') {
      if (e.who === 0) {
        H.sw = 0;
        H.kind =
          e.how === 'brace'
            ? 'brace'
            : e.how === 'flub'
              ? 'flub'
              : e.sm
                ? 'smash'
                : 'hit';
        H.sqv += 9 + h * 0.4;
        H.earV -= 12;
      } else {
        F.sw = 0;
        F.sqv += 9 + h * 0.3;
      }
    } else if (e.type === 'hit') {
      if (e.kind === 'mate') {
        this.N.sw = 0;
        this.N.sqv += 12;
      } else if (e.who === 0) {
        H.earV += 16;
        if (e.serve) {
          H.sw = 0;
          H.kind = 'hit';
        }
      } else {
        F.sqv -= 8;
        if (e.serve) F.sw = 0;
      }
    } else if (e.type === 'trick') {
      F.act = 0;
      F.sqv += 12;
    } else if (e.type === 'tell') F.sqv += 7;
    else if (e.type === 'heron') {
      H.sqv -= 9;
      H.earV += 14;
      F.sqv += 9;
    } else if (e.type === 'crack' || e.type === 'thrown') F.sqv += 18;
    else if (e.type === 'enzo') this.N.save = e.how === 'save';
    else if (e.type === 'tangle' || e.type === 'topple') F.sqv += 8;
    else if (e.type === 'dive') {
      H.sqv += 7;
      H.earV += 10;
    } else if (e.type === 'slide') {
      this.fx.puff(g.p.x, 0.1, g.p.z, 8, 0.35, 3);
      H.sqv += 10;
    } else if (e.type === 'brace') {
      H.sqv += 12;
      this.fx.puff(g.p.x, 0.1, g.p.z, 6, 0.3, 3);
    } else if (e.type === 'ready') H.cheer = 0;
    else if (e.type === 'guts') {
      F.guts = 0;
      F.sqv += 14;
    } else if (e.type === 'spring') {
      H.spr = 0;
      H.sqv -= 16;
      H.earV += 18;
      this.fx.puff(g.p.x, 0.1, g.p.z, 12, 0.4, 4);
    } else if (e.type === 'slip') {
      F.sqv += 10;
      this.fx.puff(g.r.x, 0.1, g.r.z, 10, 0.4, 3);
    }
  }
  boomed(e: Ev, g: Game) {
    const how = e.how;
    this.spinDir = Math.random() > 0.5 ? 1 : -1;
    if (
      !e.side &&
      (how === 'fence' || how === 'burst' || how === 'drag' || how === 'bury')
    )
      this.H.char = this.soot = 1;
    if (e.side === 1) this.H.cheer = 1;
    void g;
  }
  /** he has just come down; the page listens for it */ thud = false;
  /** smoke that the blast has left on her: it wears off over the next rally */ private soot = 0;
  /** Halley has gone up to her chair */ sits = false;
  bought() {
    this.H.sqv -= 14;
    this.H.earV += 14;
    this.H.buy = 0;
  }

  /** where a body is, and how it lies, `t` seconds into the ending that took it */
  private fall(g: Game, side: 0 | 1): Fall {
    const v = side ? g.r : g.p,
      t = v.t,
      E = endTime(g),
      u = clamp(t / E, 0, 1),
      s = side ? -1 : 1,
      dir = this.spinDir,
      p = g.pow,
      o: Fall = {
        x: v.fx,
        y: 0,
        z: v.fz,
        rx: 0,
        ry: 0,
        rz: 0,
        sq: 1,
        wide: 1,
        sink: 0,
        thrown: 1,
        daze: 0,
        char: 0,
        still: false,
        gone: false,
      },
      back = soft((u - 0.72) / 0.28);
    if (g.how === 'fence' || g.how === 'burst') {
      if (g.last && side) {
        o.x = lerp(v.fx, 3.2, clamp(t / 1.6, 0, 1));
        o.y = 13.5 * t + 1.2 * t * t;
        o.z = v.fz - 13 * t;
        o.rx = -t * 9;
        o.rz = dir * t * 5;
        o.gone = t > 1.7;
        return o;
      }
      if (side) {
        // over the fence, into the crowd, and thrown back
        const a = 0.56;
        if (u < a) {
          const k = u / a;
          o.x = lerp(v.fx, v.fx + dir * 2.5, k);
          o.z = lerp(v.fz, -17.5, k);
          o.y = 3.2 * k + 4 * (2.2 + p) * k * (1 - k);
          o.rx = -k * TAU * 1.5;
          o.rz = dir * Math.sin(k * 3) * 1.2;
        } else {
          const k = (u - a) / (1 - a);
          o.x = lerp(v.fx + dir * 2.5, v.lx, k);
          o.z = lerp(-17.5, v.lz, k);
          o.y = lerp(3.2, 0, k * k) + 4 * 2.6 * k * (1 - k);
          o.rx = k * TAU;
        }
        return o;
      }
      const k = clamp(t / (E * 0.92), 0, 1);
      o.y = 4 * (2.4 + 3.6 * p) * k * (1 - k);
      o.x = lerp(v.fx, v.lx, k);
      o.z = lerp(v.fz, v.lz, k);
      o.rx = -k * TAU * (p > 0.5 ? 2 : 1);
      o.rz = Math.sin(k * 3.1) * 1.4 * dir;
      if (k >= 1) o.thrown = 0;
      return o;
    }
    if (g.how === 'squash') {
      const k = ease(t / 0.12);
      o.sq = lerp(1, 0.16, k);
      o.wide = lerp(1, 1.55, k);
      o.thrown = 0.3;
      o.daze = 1;
      if (u > 0.72 && !g.last) {
        o.sq = lerp(0.16, 1, back) + Math.sin(back * 3.1) * 0.35;
        o.wide = lerp(1.55, 1, back);
      }
      return o;
    }
    if (g.how === 'drag') {
      const k = ease(t / 0.35),
        wall = side ? -11.6 : 9.6;
      o.z = lerp(v.fz, wall, k);
      o.y = 1.9 * k - Math.max(0, t - 0.5) * 1.1;
      o.rx = s * -k * 2.9;
      o.thrown = 0.5;
      o.daze = t > 0.35 ? 1 : 0;
      o.y = Math.max(0.9 * k, o.y);
      if (!g.last) {
        o.z = lerp(o.z, v.lz, back);
        o.y = lerp(o.y, 0, back) + Math.sin(back * 3.1) * 1.4;
        o.rx = lerp(o.rx, 0, back);
        o.x = lerp(v.fx, v.lx, back);
      }
      return o;
    }
    if (g.how === 'bury') {
      const k = ease(t / 0.1);
      o.sink = k * (g.last ? 1 : 1 - soft((u - 0.8) / 0.12));
      o.thrown = 0;
      o.daze = 1;
      o.sq = 1;
      o.ry = Math.sin(t * 7) * 0.4 * (1 - back);
      if (u > 0.8 && !g.last)
        o.y = Math.sin(clamp((u - 0.8) / 0.2, 0, 1) * Math.PI) * 1.7;
      return o;
    }
    if (g.how === 'skid') {
      const k = clamp(t / (E * 0.8), 0, 1);
      o.y = 4 * (2.2 + 2.2 * p) * k * (1 - k);
      o.x = lerp(v.fx, v.lx, k);
      o.z = lerp(v.fz, v.lz, k);
      o.ry = k * TAU * 3 * dir;
      o.sq = k >= 1 ? 0.6 + 0.4 * soft((u - 0.8) / 0.2) : 1.12;
      o.thrown = k < 1 ? 1 : 0.2;
      o.daze = 1;
      return o;
    }
    if (g.how === 'sky' || g.how === 'home') {
      o.thrown = 0;
      o.rx = -0.35 * ease(t / 0.4);
      o.still = true;
      return o;
    }
    if (g.how === 'hole') {
      o.thrown = 0;
      o.daze = 0;
      o.rx = 0.4 * ease(t / 0.3);
      o.sq = 1 - 0.12 * ease(t / 0.3);
      o.still = true;
      return o;
    }
    if (g.how === 'out') {
      o.thrown = 0;
      o.rx = 0.25;
      o.rz = Math.sin(t * 13) * 0.1;
      o.still = true;
      return o;
    }
    // clean past an outstretched paw: full length on the floor, nose first
    {
      const k = ease(t / 0.28);
      o.x = lerp(v.fx, v.lx, k);
      o.z = lerp(v.fz, v.lz, k);
      o.y = 0.5 * Math.sin(clamp(t / 0.28, 0, 1) * Math.PI);
      const up = soft((u - 0.7) / 0.3),
        dx = v.lx - v.fx,
        tilt = s * (side ? 1 : 1);
      o.rx = 1.35 * k * (1 - up);
      o.rz = clamp(-dx * 0.35, -0.6, 0.6) * k * (1 - up) * tilt;
      o.thrown = 0.6 * (1 - k) + 0.15 * (1 - up);
      o.daze = up > 0 ? 0.4 : 0;
      return o;
    }
  }

  update(
    g: Game,
    dt: number,
    adt: number,
    now: number,
    hot: number,
    comet: T.Vector3,
    court: Court,
    alive: boolean,
    frozen: boolean,
  ) {
    const t = this.told;
    if (t?.dora) this.stand(this.dora, t.dora, dt, now, 0.68);
    else this.doraIs(g, dt, adt, now, hot, comet, court, alive, frozen);
    if (t?.enzo) this.stand(this.enzo, t.enzo, dt, now, 0.62);
    else this.enzoIs(g, dt, adt, now, comet, court);
    this.foeIs(g, dt, adt, now, hot, comet, court, frozen);
  }

  private doraIs(
    g: Game,
    dt: number,
    adt: number,
    now: number,
    hot: number,
    comet: T.Vector3,
    court: Court,
    alive: boolean,
    frozen: boolean,
  ) {
    const d = this.dora,
      H = this.H,
      p = g.p,
      b = g.b,
      f = b.f,
      fx = this.fx,
      hold = b.hold?.who === 0 ? b.hold : null,
      inc = f && f.by === 1 && g.state === 'rally' ? f : null,
      q = inc ? landing(inc) : null,
      inside = q ? hyp(p.x - q.x, p.z - q.z) <= reachOf(g) : false,
      left = inc ? inc.T - inc.t : 9,
      mv = p.st === 'run' && !frozen ? hyp(p.vx, p.vz) : 0,
      run = hold ? 0 : clamp(mv / 5, 0, 1),
      win = g.state === 'over' && g.last && g.loser === 1,
      lost = g.state === 'over' && g.loser === 0;
    [H.sq, H.sqv] = spring(H.sq, H.sqv, 27, 0.34, dt);
    [H.ear, H.earV] = spring(
      H.ear,
      H.earV,
      15,
      0.26,
      dt,
      run * 0.35 + (hold ? 0.5 + hot : 0) + (p.st === 'dive' ? 1.2 : 0),
    );
    H.sw += dt * (frozen ? 0.15 : 1);
    H.buy += dt;
    H.land += dt;
    H.char = Math.max(
      0,
      H.char - (p.st === 'out' && g.state !== 'over' ? 0 : dt * 0.55),
    );
    this.soot = Math.max(0, this.soot - dt * (p.st === 'out' ? 0 : 0.17));
    uChar.value = this.soot;
    H.wind += ((p.smash ? 1 : 0) - H.wind) * (1 - Math.exp(-20 * dt));
    let x = p.x,
      y = d.feet.bob * 0.2,
      z = p.z,
      rx = run * 0.16,
      rz = 0,
      sy = clamp(1 - H.sq * 0.32, 0.5, 1.6),
      wide = 1,
      yaw =
        run > 0.3 && !p.plant && !hold
          ? Math.atan2(p.vx, p.vz)
          : Math.atan2(comet.x - p.x, comet.z - p.z - (alive ? 0.6 : 6)),
      cheer = 0,
      flat = 0,
      roll = 0,
      flail = 0,
      sad = 0;
    const prep = inc && inside ? clamp(1 - left / 0.28, 0, 1) : 0;
    if (inc && inside && p.smash && inc.high && left < 0.24)
      y += Math.sin(((1 - left / 0.24) * Math.PI) / 2) * 1.35;
    else if (H.kind === 'smash' && H.sw < 0.42)
      y += Math.max(0, 1.35 * (1 - (H.sw / 0.42) ** 2));
    if (hold) {
      rx = 0.28 + hot * 0.2;
      x += r1(0.03 * hot);
      if (Math.random() < 0.6)
        fx.puff(p.x, 0.05, p.z + 0.4, 1, 0.22 + hot * 0.25, 2, { up: 1 });
      if (hold.brace) {
        rx = 0.62;
        sy = 0.86;
        wide = 1.08;
        x += r1(0.05);
        if (Math.random() < 0.8) fx.chip(p.x, p.z + 0.4, 2, 0.09, 3, 4);
        fx.spark(b.x, b.y, b.z, 4, 9, { d: 0.5, vz: 4 });
      } else if (hold.crush || hold.from === 'heavy') {
        rx = -0.9;
        y += 0.25;
        flail = 1;
      }
      if (H.kind === 'flub') {
        rx = 0.75;
      }
    }
    if (p.st === 'dive') {
      rx = 1.32;
      y =
        0.35 * Math.sin(clamp(p.t / Math.max(p.bt, 0.05), 0, 1) * Math.PI) +
        0.08;
      yaw = Math.atan2(p.dx, p.dz);
      flat = 1;
      // like a keeper: on her side, her face and the bat to whoever looks on
      roll = (p.dx > 0 ? -1 : 1) * 0.95;
      if (Math.random() < 0.6) fx.puff(p.x, 0.05, p.z, 1, 0.25, 1.5);
    } else if (p.st === 'lie') {
      const up = g.kit.boots
        ? soft((p.t - 0.1) / 0.18)
        : soft((p.t - 0.42) / 0.2);
      rx = 1.38 * (1 - up);
      yaw = lerp(Math.atan2(p.dx, p.dz), yaw, up);
      flat = 1 - up;
      roll = (p.dx > 0 ? -1 : 1) * 0.95 * (1 - up);
      sy *= 1 - 0.12 * (1 - up);
      if (p.t < 0.18) fx.puff(p.x, 0.05, p.z, 1, 0.22, 1.5);
    } else if (p.st === 'stun') {
      rz = Math.sin(now * 30) * 0.16;
      rx = 0.5 * (1 - p.t / 0.34);
    } else if (p.st === 'hit' && hold?.q === 0) {
      // from the floor: she stays as she lies, and heaves
      rx = 1.2;
      yaw = Math.atan2(p.dx, p.dz);
      roll = (p.dx > 0 ? -1 : 1) * 1.05;
      flat = 1;
    }
    H.spr += dt * (frozen ? 0.15 : 1);
    if (H.spr < 0.5 && p.st !== 'out') {
      const u = H.spr / 0.5;
      y = 1.5 * Math.sin(Math.min(1, u * 1.1) * Math.PI) + 0.1;
      rx = 1.3 - u * (TAU + 1.3);
      flat = 1;
    }
    if (p.st === 'out') {
      const o = this.fall(g, 0);
      x = o.x;
      y = o.y;
      z = o.z;
      rx = o.rx;
      rz = o.rz;
      sy *= o.sq;
      wide *= o.wide;
      flail = o.thrown;
      yaw = o.still
        ? Math.PI
        : (g.how === 'pass'
            ? Math.atan2(p.lx - p.fx, p.lz - p.fz - 0.01)
            : 0.3) + o.ry;
      if (o.sink) y -= o.sink * 0.98;
      if (o.thrown > 0.5 && Math.random() < 0.7)
        fx.puff(x, y + 0.5, z, 1, 0.3, 0.6, { d: 0.9, o: 0.5 });
      if (g.how === 'hole' || g.how === 'pass') sad = 1;
    } else if (H.char > 0.25 && Math.random() < 0.3)
      fx.puff(p.x, 1.4, p.z, 1, 0.16, 0.3, { d: 0.9, up: 2, k: 1 });
    // a point won: two hops and the bat in the air. The match: she does not stop
    if (g.state === 'boom' && g.loser === 1 && p.st !== 'out') {
      const t = Math.max(0, g.st - 0.25);
      if (g.how === 'burst') {
        rx = -0.5 * Math.exp(-g.st * 3);
      }
      if (t > 0 && t < 0.95) {
        y += Math.abs(Math.sin(t * 6.6)) * 0.7;
        cheer = 1;
        yaw = 0;
        rz = Math.sin(t * 13) * 0.14;
      }
    }
    if (win) {
      y += Math.abs(Math.sin(now * 6)) * 0.75;
      yaw = Math.sin(now * 1.5) * 0.6;
      cheer = 1;
      rz = Math.sin(now * 3) * 0.12;
    }
    if (lost) {
      sad = 1;
      rx = 0.32;
      yaw = 0.2;
      sy *= 0.94;
    }
    const buy = H.buy < 0.5 ? Math.max(0, Math.sin(H.buy * TAU)) * 1.1 : 0;
    H.yaw = turn(H.yaw, yaw, 1 - Math.exp(-(p.st === 'out' ? 8 : 24) * dt));
    // she turns over at her feet: flat out, it is the bat that is to be on the spot, and not her toes
    H.lay +=
      ((roll ? Math.min(1, flat) : 0) - H.lay) *
      (1 - Math.exp(-(p.st === 'dive' ? 22 : 16) * dt));
    const far = (H.lay * 1.05) / Math.max(1, Math.hypot(p.dx, p.dz));
    x -= p.dx * far;
    z -= p.dz * far;
    const S = 0.68,
      w = (S * wide) / Math.sqrt(sy);
    d.root.position.set(x, y + buy + court.lift(x, z), z);
    d.root.scale.set(w, S * sy, w);
    d.root.rotation.set(0, H.yaw + (H.buy < 0.5 ? H.buy * 2 * TAU : 0), 0);
    d.body.rotation.set(rx, roll, rz);
    // ---- what she does with the bat, and with her face ----
    // a stroke ends on her other side, and the next one starts from there: forehand, backhand, forehand
    const swing = H.sw < 0.36 && !hold,
      near = Math.hypot(comet.x - x, comet.z - z);
    let grip: HoldName = 'carry',
      quick = 13;
    if (H.on && !hold) {
      if (H.kind === 'hit' || H.kind === 'brace') H.sd = -H.sd;
      H.on = 0;
    }
    if (hold) {
      H.on = 1;
      quick = 46;
      grip = hold.crush
        ? 'crush'
        : hold.brace
          ? 'shield'
          : H.kind === 'smash'
            ? 'slam'
            : 'meet';
    } else if (swing) {
      quick = 24;
      grip = H.kind === 'smash' || H.kind === 'flub' ? 'slam' : 'back';
      // through: the side has changed over already, so on the new side it is up over the shoulder
      if (grip === 'back') grip = 'follow';
    } else if (p.st === 'dive' || p.st === 'lie') {
      grip = 'reach';
      quick = 26;
    } else if (H.wind > 0.05) {
      grip = 'cock';
      quick = 22;
    } else if (p.brace) {
      grip = 'shield';
      quick = 24;
    } else if (g.state === 'serve' && g.side === 0) grip = 'back';
    else if (inc && (inside || left < 0.5)) {
      grip = 'back';
      quick = 16;
    }
    if (win || cheer > 0.5) {
      grip = 'cheer';
      quick = 16;
    } else if (sad && p.st !== 'out') grip = 'droop';
    else if (sad) grip = 'droop';
    if (H.spr < 0.5) grip = 'reach';
    const M = this.M1,
      face = Math.atan2(comet.x - x, comet.z - z),
      off = Math.atan2(Math.sin(face - H.yaw), Math.cos(face - H.yaw));
    Object.assign(M, {
      now,
      dt: dt * (frozen ? 0.25 : 1),
      run,
      up: p.st === 'out' && g.how === 'bury' ? 0 : Math.max(0, y + buy),
      side: H.sd,
      hold: grip,
      quick,
      flail,
      cheer,
      sad: sad * (p.st === 'out' ? 0.6 : 1),
      dive: flat,
      stance: hold?.brace || p.brace ? 1 : hold ? 0.5 : prep * 0.35,
      ear: H.ear,
      // flat out she looks along the bat, and nobody loses sight of her face
      yaw: flat > 0.5 ? (p.dx > 0 ? -0.35 : 0.35) : alive ? off : 0,
      pitch:
        flat > 0.5
          ? 0.25
          : alive
            ? -clamp((comet.y - 1.4) / Math.max(near, 1.5), -0.35, 0.6) -
              rx * 0.6
            : 0,
      mood:
        win || cheer > 0.5
          ? 'glad'
          : lost
            ? 'sad'
            : flail > 0.4
              ? 'shock'
              : p.st === 'out' || p.st === 'stun'
                ? 'dizzy'
                : hold || p.brace || swing
                  ? 'grit'
                  : this.soot > 0.35
                    ? 'dizzy'
                    : inc && (inc.kind === 'heavy' || inc.kind === 'backhand')
                      ? 'shock'
                      : g.state === 'serve' &&
                          Math.max(...g.score) === g.need - 1
                        ? 'grit'
                        : inc || run > 0.4
                          ? 'keen'
                          : 'calm',
      boots: !!g.kit.boots,
    });
    pose(d, M);
    if (g.kit.boots && run > 0.5 && !frozen && Math.random() < 0.4)
      fx.puff(p.x, 0.02, p.z, 1, 0.16, 0.8, { d: 0.4, o: 0.4 });
    const big = (H.sw < 0.12 ? 1.2 : 1) * (g.kit.pan ? 1.24 : 1);
    d.blade.scale.setScalar(big);
    // however large it is, its rim sits on the handle
    d.blade.position.y = 0.275 + 0.775 * big + (g.kit.pan ? 0.2 : 0);
    d.neck.visible = !!g.kit.pan;
    d.glow.value +=
      ((p.smash ? 1.5 : 0) +
        (p.brace ? 2 : 0) +
        (g.kit.furnace ? 0.75 + 0.25 * Math.sin(now * 9) : 0) +
        (H.sw < 0.2 ? hot : 0) -
        d.glow.value) *
      (1 - Math.exp(-18 * dt));
    this.heart.set(x, y + 0.8, z);
    void adt;
  }

  private enzoIs(
    g: Game,
    dt: number,
    adt: number,
    now: number,
    comet: T.Vector3,
    court: Court,
  ) {
    const d = this.enzo,
      N = this.N,
      e = g.e,
      act = e.t < 0.9 && g.state !== 'over',
      f = g.b.f;
    let ex = 7.4,
      ez = 4.2,
      y = court.excite * Math.abs(Math.sin(now * 7)) * 0.35,
      rx = 0,
      cheer = court.excite > 0.55 ? 1 : 0;
    // a point she has lost: a start, paws to his mouth, and his head goes down. Then he nods to her: on with it
    const lostOne =
        g.points.at(-1)?.w === 1 && (g.state === 'boom' || g.state === 'over'),
      woe = lostOne ? clamp(g.st / 0.15, 0, 1) : 0,
      nod =
        g.points.at(-1)?.w === 1 && g.state === 'serve'
          ? Math.max(0, 1 - g.st / 0.9)
          : 0;
    // and his arms stay down until the next one has gone to and fro
    if (
      lostOne ||
      (g.points.at(-1)?.w === 1 && (g.state === 'serve' || g.hits < 3))
    )
      cheer = y = 0;
    if (lostOne) rx = 0.2 * woe;
    if (nod) {
      rx = 0.12 + 0.16 * Math.sin(now * 13) * nod;
      y = 0.18 * Math.abs(Math.sin(now * 9)) * nod;
    }
    [N.sq, N.sqv] = spring(N.sq, N.sqv, 27, 0.34, dt);
    N.sw += adt;
    const last = g.b.hold?.who === 0 && g.backs >= 2,
      // at the point that decides everything he comes and winds up beside her, more with every one she holds
      winds =
        g.stage === 3 && (g.state === 'serve' || g.state === 'rally') && !last;
    if (last) {
      ex = g.p.x;
      ez = g.p.z + 1.0;
      rx = 0.55;
      y = 0;
      cheer = 0;
    } // at the last he puts his shoulder to her back
    else if (winds) {
      const ring = f?.by === 1 ? f.x1 : g.p.x;
      if (Math.abs(ring) > 1) N.corner = ring > 0 ? -1 : 1;
      ex = (f?.by === 1 ? f.x1 : g.p.x) + N.corner * (3 - 0.3 * g.backs);
      ez = 5.9;
      y = Math.abs(Math.sin(now * (5 + 3 * g.backs))) * (0.16 + 0.14 * g.backs);
      cheer = 0;
    } else if (e.mode === 'mate') {
      // beside the floor, where he is in front of nothing: not on her ring, not before her. And he stays on the side he is on
      if (Math.abs(N.x) > 0.5) N.corner = N.x > 0 ? 1 : -1;
      ex = N.corner * 5.9;
      ez = 7.0;
      y = 0;
      if (f?.mate && g.state === 'rally') {
        ex = f.x1;
        ez = f.z1 + 0.35;
      }
      cheer = 0;
    } else if (e.mode === 'saver') {
      ex = 6.4;
      ez = 5.4;
      y = e.saves ? Math.abs(Math.sin(now * 5)) * 0.12 : 0;
    }
    let vx = 0,
      vz = 0;
    if (act && N.save) {
      const u = e.t / 0.9,
        in0 = 1 - Math.exp(-32 * dt);
      N.x += (e.x - N.x) * in0;
      N.z += (e.z + 0.4 + u * 1.5 - N.z) * in0;
      y = 1.6 * Math.sin(Math.min(1, u * 1.15) * Math.PI);
      rx = -u * TAU;
      cheer = 1;
    } else {
      const dx = ex - N.x,
        dz = ez - N.z,
        l = hyp(dx, dz),
        s = last
          ? 14
          : f?.mate
            ? // he is there when it comes down, however far it was
              Math.max(8.2, l / Math.max(0.05, f.T - f.t - 0.12))
            : 8.2,
        m = Math.min(1, (s * dt) / (l || 1));
      if (l > 0.05) {
        vx = dx * m;
        vz = dz * m;
        N.x += vx;
        N.z += vz;
      }
    }
    const mv = clamp(hyp(vx, vz) / Math.max(dt, 0.001) / 5, 0, 1);
    if (g.state === 'over' && g.loser === 1) {
      y = Math.abs(Math.sin(now * 7 + 1)) * 0.8;
      cheer = 1;
    }
    const yaw =
        mv > 0.4 && !act
          ? Math.atan2(vx, vz)
          : Math.atan2(comet.x - N.x, comet.z - N.z),
      sy = clamp(1 - N.sq * 0.32, 0.6, 1.5);
    N.yaw = turn(N.yaw, yaw, 1 - Math.exp(-18 * dt));
    d.root.position.set(N.x, y + d.feet.bob * 0.18 + court.lift(N.x, N.z), N.z);
    d.root.scale.set(0.62 / Math.sqrt(sy), 0.62 * sy, 0.62 / Math.sqrt(sy));
    d.root.rotation.set(0, N.yaw, 0);
    d.body.rotation.set(rx + mv * 0.16, 0, 0);
    const plays = e.mode !== 'bench' || winds || last,
      hit = N.sw < 0.34,
      off = Math.atan2(comet.x - N.x, comet.z - N.z) - N.yaw;
    if (N.sw < dt * 1.5) N.sd = -N.sd;
    pose(
      d,
      Object.assign(this.M2, {
        now: now + 1.7,
        dt,
        run: mv,
        up: Math.max(0, y + d.feet.bob * 0.18),
        side: N.sd,
        hold:
          act && N.save
            ? 'cock'
            : last
              ? 'shield'
              : winds && g.state === 'rally'
                ? 'cock'
                : hit
                  ? 'follow'
                  : g.state === 'over' && g.loser === 1
                    ? 'cheer'
                    : f?.mate
                      ? 'back'
                      : 'carry',
        quick: hit ? 26 : 13,
        // on the bench he has nothing in his paws
        bat: plays,
        cheer,
        sad: lostOne ? woe : 0,
        dive: last ? 0.35 : 0,
        flail: act && N.save ? 0.3 : 0,
        stance: last ? 1 : 0,
        ear: mv * 0.8 + court.excite * 0.2,
        yaw: Math.atan2(Math.sin(off), Math.cos(off)),
        pitch: 0,
        mood: cheer
          ? 'glad'
          : last
            ? 'grit'
            : lostOne
              ? g.state === 'boom' && g.st < 0.55
                ? 'shock'
                : 'sad'
              : nod
                ? 'keen'
                : f?.doom
                  ? 'shock'
                  : 'calm',
      }),
    );
    d.blade.scale.setScalar(N.sw < 0.14 ? 1.2 : 1);
  }

  private foeIs(
    g: Game,
    dt: number,
    adt: number,
    now: number,
    hot: number,
    comet: T.Vector3,
    court: Court,
    frozen: boolean,
  ) {
    const R = this.foe,
      F = this.F,
      P = this.pose,
      r = g.r,
      b = g.b,
      f = b.f,
      fx = this.fx,
      hold = b.hold?.who === 1 ? b.hold : null,
      mine = f && f.by === 0,
      mv = frozen || r.st === 'out' ? 0 : hyp(r.vx, r.vz),
      k = (n: number) => 1 - Math.exp(-n * dt),
      to = (key: keyof Pose, v: number, n = 12) => {
        P[key] += (v - P[key]) * k(n);
      };
    [F.sq, F.sqv] = spring(F.sq, F.sqv, 22, 0.3, dt);
    F.sw += adt;
    F.land += dt;
    const down = r.st === 'down' || (!!hold && hold.how !== 'clean'),
      strain = hold?.crush ? clamp(hold.t / 0.95, 0, 1) : 0,
      dragging = !!hold?.crush && r.far > DRAG,
      over = g.state === 'over',
      lostIt = g.state === 'boom' && g.loser === 0,
      dark = has(g, 'dark');
    P.t = now;
    P.dt = dt;
    P.run = clamp(mv / 3, 0, 1);
    P.foot += mv * dt * g.ts * (R.hop > 0.3 ? 1.5 : 1.9);
    P.vx = r.vx;
    P.vz = r.vz;
    to('flop', down ? 1 : 0, down ? 26 : 7);
    to(
      'puff',
      Math.max(
        r.puff,
        r.plan?.kind === 'heavy' && mine ? 0.8 : 0,
        f && f.by === 0 && f.kind === 'smash' && r.st === 'run' ? 0.5 : 0,
      ),
      18,
    );
    P.strain = strain;
    P.hit = F.sw < 0.3 ? Math.sin((F.sw / 0.3) * Math.PI) : hold ? 0.6 : 0;
    // he sees it coming and winds up; he strikes; and it runs out
    const left = mine && r.st === 'run' && !f!.doom ? f!.T - f!.t : 9,
      serves =
        g.state === 'serve' && g.side === 1
          ? clamp((g.st - 0.35) * 3, 0, 1)
          : 0,
      dxb = b.x - r.x;
    to(
      'cock',
      F.sw < 0.4 || hold ? 0 : Math.max(serves, left < 0.46 ? 1 : 0),
      F.sw < 0.1 ? 60 : 13,
    );
    P.thru = F.sw < 0.17 ? 1 : ease(1 - (F.sw - 0.17) / 0.34);
    if (P.cock > 0.1 && Math.abs(dxb) > 0.15) P.side = Math.sign(dxb);
    to('tangle', r.st === 'tangle' ? 1 : 0, 20);
    to('topple', r.st === 'topple' ? 1 : 0, 14);
    to('dazzle', r.st === 'dazzle' ? 1 : 0, 20);
    to(
      'wrap',
      dark && hold && !hold.crush
        ? 1
        : dark && mine && f!.T - f!.t < 0.3
          ? 0.7
          : 0,
      14,
    );
    to('wind', r.plan?.kind === 'backhand' && mine ? 1 : 0, 7);
    to(
      'split',
      r.split >= SPLIT || (r.out && has(g, 'gap')) ? 1 : r.split * 0.35,
      9,
    );
    to('lifted', r.plan?.kind === 'drop' && mine ? 1 : 0, 14);
    to('lean', r.lean, 10);
    to('guess', r.guess, 9);
    to('face', clamp(-r.vx * 0.05, -0.5, 0.5) * -1, 12);
    to(
      'happy',
      (over && g.loser === 0) || (lostIt && g.st > 0.3 && g.st < 1.2) ? 1 : 0,
      12,
    );
    to('sad', over && g.loser === 1 ? 1 : 0, 6);
    P.posed = ease(clamp((this.home - 1.3) / 0.6, 0, 1));
    let x = r.x,
      y = R.feet
        ? R.feet.bob * R.hop
        : Math.abs(Math.sin(P.foot)) * R.hop * P.run,
      z = r.z,
      rx = P.flop * (R.mid ? 1.3 : 1.2),
      ry = 0,
      rz = 0,
      sq = clamp(
        1 -
          F.sq * 0.3 -
          (dragging ? 0 : strain * 0.42 * (R.tall > 3 ? 0.6 : 1)),
        0.4,
        1.5,
      ),
      wide = 1 + P.puff * 0.14,
      sink = 0,
      gone = false;
    P.thrown = 0;
    P.daze = 0;
    if (P.happy > 0.05) y += Math.abs(Math.sin(now * 8)) * 0.5 * P.happy;
    if (hold && !down) {
      rx = strain ? 0.05 * Math.sin(now * 31) : -0.15;
      rz = strain ? Math.sin(now * 23) * 0.12 : 0;
      x += r1(0.03 + 0.1 * strain + hot * 0.03);
      if (dragging) {
        rx = -0.75 - strain * 0.5;
        y += 0.35;
      }
      if (Math.random() < 0.5 + strain)
        fx.puff(r.x + r1(0.8), 0.05, r.z - 0.7, 1, 0.3 + 0.3 * strain, 2, {
          up: 1,
        });
      if (strain) fx.spark(b.x, b.y - b.r, b.z, 3, 6, { d: 0.6 });
    }
    F.guts += dt * (frozen ? 0.15 : 1);
    if (F.guts < 0.55 && r.st !== 'out') {
      const u = F.guts / 0.55;
      y += 1.7 * Math.sin(u * Math.PI);
      rz += u * TAU * (r.x > 0 ? 1 : -1);
      wide *= 1.1;
      if (Math.random() < 0.7) fx.puff(x, y + 0.6, z, 1, 0.3, 1.5);
    }
    F.act += dt * (frozen ? 0.15 : 1);
    if (F.act < 0.6 && r.st !== 'out') {
      // a twirl, and he is somebody else
      const u = F.act / 0.6;
      y += 0.9 * Math.sin(u * Math.PI);
      ry += ease(u) * TAU;
    }
    if (r.st === 'tangle') {
      rz = Math.sin(now * 22) * 0.3;
      rx = 0.3;
    }
    if (r.st === 'dazzle') {
      rx = -0.35;
      rz = Math.sin(now * 17) * 0.14;
    }
    if (P.topple > 0.02) {
      rx -= P.topple * 1.55;
      rz += Math.sin(now * 5) * 0.3 * P.topple;
      y += P.topple * 0.5;
    }
    // out of it: flat, and seeing stars, until her next one has come down
    if (r.out && r.st === 'down') {
      P.daze = 1;
      if (Math.random() < adt * 26) {
        const a = now * 5 + Math.floor(Math.random() * 3) * (TAU / 3);
        fx.spark(x + Math.cos(a) * 0.9, 1.9, z + Math.sin(a) * 0.5, 1, 0.4, {
          d: 0.5,
          g: 0,
          r: 0.13,
          h: 0.4,
        });
      }
    }
    if (r.st === 'dazed') {
      rz = Math.sin(now * 26) * 0.18;
      P.daze = 1;
    }
    if (!P.topple && r.lean) rz -= P.lean * 0.52;
    else rz -= P.lean * 0.52 * (1 - P.topple);
    if (P.guess) rz -= P.guess * 0.1 * P.run;
    if (r.st === 'out') {
      const o = this.fall(g, 1);
      x = o.x;
      y = o.y;
      z = o.z;
      rx = o.rx;
      ry = o.ry;
      rz = o.rz;
      sq = o.sq;
      wide = o.wide;
      sink = o.sink;
      gone = o.gone;
      P.thrown = o.thrown;
      P.daze = o.daze;
      P.flop = 0;
      F.land = 0;
      if (o.thrown > 0.6 && r.t < 1.5 && !frozen) {
        if (Math.random() < 0.8)
          fx.puff(x, y + 1, z, 1, 0.5, 0.8, { d: 1.1, o: 0.5 });
        fx.spark(x, y + 1, z, 1, 2, { d: 0.7, g: 2, r: 0.1, h: 6 });
      }
    } else if (F.land < 0.5) sq *= 1 - 0.4 * Math.exp(-F.land * 8);
    P.scared =
      strain > 0.1 ||
      (f?.doom && f.by === 0) ||
      P.thrown > 0.5 ||
      r.st === 'topple'
        ? 1
        : 0;
    const dx = (comet.x - x) * 0.09,
      dy = (comet.y - 2) * 0.1;
    P.lx = dx;
    P.ly = dy;
    uLit.value += ((P.thrown ? 0.45 : strain ? 0.3 : 0) - uLit.value) * k(12);
    F.yaw += (clamp(r.vx * 0.05, -0.5, 0.5) - F.yaw) * k(12);
    // tipping turns about the feet; tumbling turns about the middle
    const free =
        r.st === 'out' &&
        (g.how === 'fence' ||
          g.how === 'burst' ||
          g.how === 'drag' ||
          g.how === 'skid')
          ? 1
          : 0,
      mid = 1.1;
    const big = R.k * 1.15,
      s = big / Math.sqrt(sq);
    R.root.visible = !gone;
    R.root.position.set(x, y + court.lift(x, z) - sink * R.tall * 0.62, z);
    R.root.scale.set(s * wide, big * sq * (1 + P.puff * 0.08), s * wide);
    R.root.rotation.set(0, F.yaw + ry, 0);
    R.body.rotation.set(rx, 0, rz);
    R.body.position.set(
      0,
      R.mid * (1 - P.flop * 0.65) - (R.mid ? 0 : P.flop * 0.3),
      P.flop * 0.35,
    );
    if (free) {
      const c = Math.cos(rx),
        n = Math.sin(rx);
      R.body.position.y += mid * (1 - c);
      R.body.position.z += -mid * n;
    }
    P.up = Math.max(0, y);
    P.away = free;
    R.move(P);
    this.far.set(x, y + 1.4, z);
    // ---- the kiln ----
    const beaten = g.last && g.loser === 1 && (over || g.state === 'boom'),
      own = R.kiln,
      whose = g.trick && WHOSE[g.trick];
    own.fire.value +=
      ((beaten && (over || g.st > 0.1) ? 1 : 0) - own.fire.value) *
      (beaten ? k(3.2) : 1);
    // somebody else's habit on him: a wash of that one's glaze, for as long as he wears it
    if (whose && RAMPS[whose]) own.washC.value.set(RAMPS[whose][1]);
    own.wash.value +=
      ((whose && whose !== RIVALS[g.who].id && !beaten ? 0.52 : 0) -
        own.wash.value) *
      k(6);
    this.home = over && beaten ? this.home + dt : 0;
    if (over && beaten && (g.how === 'fence' || g.how === 'burst')) {
      // blown out over the hills, and back again: hard, shining, and much surprised
      const u = this.home - 0.5,
        h = 15 - 17 * u * u;
      R.root.visible = u > 0;
      const land = u - Math.sqrt(15 / 17),
        hop = land > 0 && land < 0.5 ? 2.2 * land * (0.5 - land) * 4 : 0,
        q =
          land > 0
            ? 1 - 0.45 * Math.exp(-land * 9) * Math.cos(land * 22)
            : 1.12;
      if (land > 0 && land - dt <= 0) {
        fx.puff(0, 0.1, -4, 16, 0.5, 5);
        fx.ring(0, 0.1, -4, 0.5, 4.6, 0.4, 1, 0.12);
        court.wave(0, -4, 0.5, 13, 1.8, 1.4);
        this.thud = true;
      }
      R.root.position.set(0, Math.max(0, h) + hop, -4);
      R.root.scale.set(big / Math.sqrt(q), big * q, big / Math.sqrt(q));
      R.root.rotation.set(0, land > 0 ? 0 : u * 7, 0);
      R.body.rotation.set(0, 0, land > 0 ? 0 : Math.sin(u * 9) * 0.4);
      R.body.position.set(0, R.mid, 0);
      P.thrown = land > 0 ? 0 : 1;
      P.sad = 0;
      P.scared = land < 2.2 ? 1 : 0;
      P.daze = 0;
      P.up = Math.max(0, h) + hop;
      P.away = land > 0 ? 0 : 1;
      R.move(P);
      this.far.set(0, 1.6, -4);
    }
    void D;
    void W;
    if (this.sits) R.root.visible = false;
    // the moth: her light goes one way and she goes the other, dark, with her shadow at her feet
    const gone2 = r.ghost && r.st === 'run' && !over ? 1 : 0;
    this.shade += (gone2 - this.shade) * k(gone2 ? 9 : 16);
    if (this.twin) {
      for (const q of this.skins)
        q.m.color
          .copy(q.c)
          .multiplyScalar(1 - 0.86 * this.shade * (1 - this.solid));
      this.tw +=
        (-(r.ghost || Math.sign(this.tw) * -1) * GHOST - this.tw) * k(9);
      const t = this.twin;
      t.visible = this.shade > 0.05;
      // asked to show himself he is as solid as ever, and the double is thin air
      const now1 = g.sign ? 1 : 0;
      this.solid += (now1 - this.solid) * k(12);
      this.uTwin.value =
        this.shade *
        (0.86 + 0.14 * Math.sin(now * 23)) *
        (1 - 0.62 * this.solid);
      t.position.set(
        lerp(x, this.tw, this.shade),
        0.25 + Math.abs(Math.sin(now * 5)) * 0.25,
        z,
      );
      t.scale.copy(R.root.scale);
      t.rotation.y = -this.tw * 0.05;
      if (t.visible && Math.random() < 0.5)
        fx.spark(t.position.x, 1.4, z, 1, 3, { d: 0.6, g: -1, r: 0.06, h: 1 });
    }
  }
}
