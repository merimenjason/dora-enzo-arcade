// Halley's Backhand: how a place is fired. Every point she wins sends a ring of heat out from where the comet came down. It runs over
// the stands, the houses and the hills, and a slice of the place about a sixth wide keeps its colour; the match point does the rest.
// All of it goes by the clock of the rules and can be put away and taken out again, so a replay shows the same.
import { uniformArray, uniform } from 'three/tsl';
import * as T from 'three/webgpu';

export const WAVES = 8,
  PIECES = 480;
/** what the clay looks at: each ring (where from, how far it has come, how hot its front still is), and which ring fired which piece */
export const FIRE = {
  ring: uniformArray(
    Array.from({ length: WAVES }, () => new T.Vector4(0, 0, -9, 0)),
    'vec4',
  ),
  /** four pieces to a vector; -1: still raw */
  of: uniformArray(
    Array.from({ length: PIECES / 4 }, () => new T.Vector4(-1, -1, -1, -1)),
    'vec4',
  ),
  /** the newest ring, which warms all it passes */
  last: uniform(new T.Vector4(0, 0, -9, 0)),
};
export interface Bit {
  x: number;
  z: number;
  /** how much of the picture it is */ big: number;
}
/** where the fixed camera stands: a slice is a slice of the picture */
const EYE = 20,
  across = (x: number, z: number) => x / Math.max(3, EYE - z);

export class Fire {
  /** the houses and hills, the slabs beside the court, the crowd: which ring fired each */
  sets: { bits: Bit[]; of: Int8Array; court?: boolean[] }[] = [];
  n = 0;
  rings: { x: number; z: number; t: number }[] = [];
  /** raised whenever the lists have changed, for whoever copies them to the card */ dirty = true;
  /** a new place: nothing is fired */
  set(sets: { bits: Bit[]; court?: boolean[] }[]) {
    this.sets = sets.map((s) => ({
      ...s,
      of: new Int8Array(s.bits.length).fill(-1),
    }));
    this.clear();
  }
  clear() {
    for (const s of this.sets) s.of.fill(-1);
    this.rings = [];
    this.n = 0;
    this.dirty = true;
    this.show();
  }
  /** she has won a point at (x, z): `share` of the place goes with it, or all that is left */
  won(x: number, z: number, share: number, all: boolean) {
    const k = Math.min(WAVES - 1, this.n++),
      to = across(x, z) * 1.7;
    this.rings[k] = { x, z, t: 0 };
    for (const s of this.sets) {
      if (all) {
        s.of.forEach((v, i) => {
          if (v < 0) s.of[i] = k;
        });
        continue;
      }
      // what the camera hardly sees weighs next to nothing, and no one long wall may count for a whole point
      const seen = (b: Bit) =>
          Math.min(0.016, b.big) *
          (Math.abs(across(b.x, b.z)) > 0.5 ? 0.05 : 1),
        total = s.bits.reduce((a, b, i) => a + (s.court?.[i] ? 0 : seen(b)), 0),
        order = s.bits
          .map((b, i) => ({
            i,
            big: seen(b),
            d: Math.abs(across(b.x, b.z) - to),
          }))
          .filter((q) => s.of[q.i] < 0 && !s.court?.[q.i])
          .sort((a, b) => a.d - b.d);
      let got = 0;
      for (const q of order) {
        if (got >= total * share) break;
        s.of[q.i] = k;
        got += q.big;
      }
    }
    this.dirty = true;
  }
  static far = (t: number) => (t <= 0 ? -9 : Math.min(150, 4 * t + 13 * t * t));
  tick(dt: number) {
    for (const r of this.rings) r.t += dt;
  }
  /** has the ring that fired this one passed it? how far beyond, or -9 */
  past(set: number, i: number) {
    const s = this.sets[set],
      k = s.of[i];
    if (k < 0) return -9;
    const r = this.rings[k],
      b = s.bits[i];
    return Fire.far(r.t) - Math.hypot(b.x - r.x, b.z - r.z);
  }
  /** to the shaders */
  show() {
    const R = FIRE.ring.array as T.Vector4[];
    for (let k = 0; k < WAVES; k++) {
      const r = this.rings[k];
      if (!r) R[k].set(0, 0, -9, 0);
      else
        R[k].set(
          r.x,
          r.z,
          Fire.far(r.t),
          Math.max(0, Math.min(1, (3.6 - r.t) / 1.2)),
        );
    }
    const l = this.rings.at(-1);
    FIRE.last.value.copy(l ? R[this.rings.length - 1] : R[WAVES - 1]);
    if (!this.dirty) return;
    this.dirty = false;
    const O = FIRE.of.array as T.Vector4[],
      of = this.sets[0]?.of;
    for (let i = 0; i < PIECES; i++)
      O[i >> 2].setComponent(i & 3, of && i < of.length ? of[i] : -1);
  }
  state() {
    return [
      [this.n],
      this.rings.flatMap((r) => [r.x, r.z, r.t]),
      ...this.sets.map((s) => [...s.of]),
    ];
  }
  restore([n, r, ...sets]: number[][]) {
    this.n = n[0];
    this.rings = [];
    for (let i = 0; i < r.length; i += 3)
      this.rings.push({ x: r[i], z: r[i + 1], t: r[i + 2] });
    sets.forEach((v, i) => this.sets[i].of.set(v));
    this.dirty = true;
  }
}
