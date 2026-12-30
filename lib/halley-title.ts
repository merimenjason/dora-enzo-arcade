// Halley's Backhand: the picture behind the title. Dora in the village, bat back, and the comet coming in with its tail lit. It
// strikes the clay before her, a ring of colour runs out from there over everything, she sends it off, and it comes round again.
// Every time the whole place takes another colour. Nothing of the last point is given away here.
import * as T from 'three/webgpu';
import type { Told } from './halley-actors.js';
import type { Court } from './halley-court.js';
import type { Tail } from './halley-tail.js';
import type { Fx } from './halley-fx.js';
import type { Game } from './halley-game.js';
import { layGlaze, type Glaze } from './halley-clay.js';

const COLOURS: Glaze[] = [
    ['#1f6f62', '#a9d8bd', '#0f3a35'],
    ['#1b3fa8', '#86a9ee', '#071245'],
    ['#8c1c4a', '#ee9db8', '#3a0519'],
    ['#6d3f0c', '#d9a648', '#241103'],
  ],
  ROUND = 6.8,
  LAND = 3.5,
  HIT = 4.2,
  /** where it strikes, and where she meets it */ L = new T.Vector3(
    -0.75,
    0.45,
    9.7,
  ),
  H = new T.Vector3(0.42, 1.4, 9.7),
  FAR = new T.Vector3(32, 21, -55),
  OUT = new T.Vector3(-3, 24, -46),
  smooth = (u: number) => {
    u = Math.max(0, Math.min(1, u));
    return u * u * (3 - 2 * u);
  };
export class Title {
  /** seconds into the round; it opens with the last colour lying there and the comet on its way in */ private t = 0.85;
  private n = 0;
  readonly dora: Told = { x: 1.35, z: 8.6, turn: -0.62, moves: {} };
  readonly enzo: Told = { x: 5.3, z: 5.4, turn: -0.5, moves: {} };
  constructor(
    private court: Court,
    private fx: Fx,
    private tail: Tail,
  ) {
    layGlaze(COLOURS[0], null);
    court.reset(false);
    court.won(L.x, L.z, 1, true);
    for (let i = 0; i < 300; i++) court.fire.tick(1 / 60);
  }
  update(g: Game, dt: number, now: number) {
    const was = this.t,
      b = g.b,
      C = this.court;
    let t = (this.t += dt);
    if (t >= ROUND) {
      t = this.t = t - ROUND;
      this.tail.clear();
    }
    const past = (at: number) => was < at && t >= at;
    if (past(LAND)) {
      // the next colour, over the last
      this.n++;
      layGlaze(COLOURS[this.n % 4], COLOURS[(this.n - 1) % 4]);
      C.again();
      C.won(L.x, L.z, 1, true);
      C.wave(L.x, L.z, 0.5, 14, 2, 1.8);
      this.fx.spark(L.x, 0.3, L.z, 60, 9, { d: 0.7, up: 5 });
      this.fx.ring(L.x, 0.1, L.z, 0.4, 7, 0.5, 0.9, 0.14);
    }
    if (past(HIT + 0.08)) {
      this.fx.spark(H.x, H.y, H.z, 40, 9, { d: 0.6, vz: -5 });
      this.fx.ring(
        H.x,
        H.y,
        H.z,
        0.3,
        3.4,
        0.4,
        0.8,
        0.1,
        '#ffd9a0',
        1,
        'camera',
      );
    }
    C.tick(dt, 0, 0, 9, 0, false);
    // ---- the comet ----
    const P = b as unknown as T.Vector3;
    b.vis = true;
    b.r = 0.46;
    g.heat = 13;
    g.pot = 34;
    if (t < LAND) {
      // from far off, and slower and slower as it comes close
      const u = 1 - Math.pow(1 - t / LAND, 1.7),
        s = 1 - u;
      // over the hills on the right, round behind her, down before her feet
      P.x = FAR.x * s * s - 4 * u * s + L.x * u * u;
      P.y = FAR.y * s * s + 16 * u * s + L.y * u * u;
      P.z = FAR.z * s * s + L.z * u * u;
    } else if (t < HIT) {
      const u = (t - LAND) / (HIT - LAND);
      P.x = L.x + (H.x - L.x) * u;
      P.y = L.y + (H.y - L.y) * u + 3.4 * u * (1 - u);
      P.z = L.z + (H.z - L.z) * u;
    } else if (t < HIT + 0.09) {
      P.x = H.x;
      P.y = H.y;
      P.z = H.z;
    } else {
      const u = (t - HIT - 0.09) / 1.7;
      P.x = H.x + (OUT.x - H.x) * u;
      P.y = H.y + (OUT.y - H.y) * u + 5 * u * (1 - u);
      P.z = H.z + (OUT.z - H.z) * u;
      b.vis = u < 1.6;
    }
    // ---- and she ----
    const m = this.dora.moves,
      on = t >= HIT - 0.05 && t < HIT + 0.09,
      through = t >= HIT + 0.09 && t < HIT + 0.75,
      ready = t < HIT;
    m.side = 1;
    m.hold = on
      ? 'meet'
      : through
        ? 'follow'
        : ready && t > 0.6
          ? 'back'
          : 'carry';
    m.quick = on ? 40 : through ? 20 : 6;
    m.stance = ready ? 0.7 * smooth(t - 0.4) : 0.2;
    m.mood =
      on || through ? 'grit' : t > HIT + 0.7 && t < HIT + 3 ? 'glad' : 'keen';
    m.ear = through ? 0.7 : 0.1 * Math.sin(now * 1.3);
    m.run = 0;
    const dx = b.x - this.dora.x,
      dz = b.z - this.dora.z,
      a = Math.atan2(dx, dz) - this.dora.turn;
    m.yaw = b.vis
      ? Math.max(-0.75, Math.min(0.5, Math.atan2(Math.sin(a), Math.cos(a)))) *
        0.7
      : 0.35;
    m.pitch = b.vis ? -Math.min(0.3, (b.y - 1.3) / Math.hypot(dx, dz)) : 0;
    this.dora.twist = on
      ? 0.1
      : through
        ? -0.45
        : ready
          ? 0.38 * smooth(t - 0.5)
          : 0;
    this.dora.tip = on ? 0.16 : ready ? 0.1 : 0;
    const hop = t - HIT - 0.9;
    this.dora.y =
      hop > 0 && hop < 1.3 ? Math.abs(Math.sin(hop * 4.8)) * 0.22 : 0;
    this.dora.sq = 1 + 0.02 * Math.sin(now * 2.4);
    const e = this.enzo.moves;
    e.bat = false;
    e.cheer = hop > 0 && hop < 2 ? 1 : 0;
    e.mood = e.cheer ? 'glad' : 'keen';
    this.enzo.y = e.cheer ? Math.abs(Math.sin(hop * 6)) * 0.3 : 0;
  }
}
