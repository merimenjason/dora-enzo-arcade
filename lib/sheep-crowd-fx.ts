// Definitely Not Sheep: the picture of everybody, anywhere: the small ones in one draw call, and what the beast with wings wears.
import * as T from 'three/webgpu';
import { ALL, type Crowd } from './sheep-crowd.js';
import { Dress } from './sheep-dress.js';
import type { Game } from './sheep-game.js';
import { Many, type Kin } from './sheep-kin.js';

const { min } = Math;
export class Crowd3 {
  readonly root = new T.Group();
  private many: Many;
  private dress = new Dress(true);
  /** drawn once behind the cover, so that nothing has to be made ready when they are called */ warm = true;
  private Y = new Float32Array(0);
  private PY = new Float32Array(0);
  constructor(kin: Kin, n: number) {
    this.many = new Many(kin.far, n);
    this.root.add(this.many.mesh, this.dress.root);
  }
  keep(g: Game) {
    if (g.b.all) this.dress.keep(this.like(g, true));
  }
  private like(g: Game, on: boolean) {
    const { b } = g;
    return { b: { on, job: null, t: b.t, T: b.T, kind: ALL, q: b.q, M: b.M }, gear: g.gear } as unknown as Game;
  }
  /** base = how high the beast stands; up = how high the ground is anywhere */
  draw(g: Game, u: number, dt: number, t: number, base: number, up: (x: number, z: number) => number) {
    const c: Crowd | null = g.crowd,
      on = !!c && c.st > 0;
    this.many.begin();
    if (c && (on || this.warm)) {
      const { mob: m } = c;
      if (this.Y.length !== m.n) {
        this.Y = new Float32Array(m.n);
        this.PY = new Float32Array(m.n);
      }
      for (let i = 0; i < m.n; i++) {
        // (who sits stands on the same ground as the beast)
        const k = c.st === 1 && c.seat[i] >= 0 ? min(1, m.y[i] / 2) : 0;
        // (the ground under it once: it does not get far in one tick)
        const y = base * k + (k < 1 && m.size[i] > 0.01 ? up(m.x[i], m.z[i]) * (1 - k) : 0);
        this.Y[i] = m.y[i] + y;
        this.PY[i] = m.py[i] + y;
      }
      const o = { ...m, y: this.Y, py: this.PY };
      for (let i = 0; i < m.n; i++) if (m.size[i] > 0.01 || this.warm) this.many.add(o, i, u, c.st === 1 ? 1 : 0);
    }
    this.many.end();
    const stands = !!c && g.b.on && g.b.all;
    this.dress.lid = Math.sin(t * 0.8) > 0.985 ? 0.1 : 1;
    this.dress.root.position.y = base;
    // (off it comes with the last of them)
    this.dress.draw(this.like(g, stands), u, dt, t);
    this.dress.root.visible = this.many.mesh.visible || this.warm;
    if (this.warm) this.many.mesh.visible = true;
  }
}
