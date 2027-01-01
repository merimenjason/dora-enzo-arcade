// Definitely Not Sheep: the way home as a picture: the nine places below, as they were left. All of them are put up before the last place
// begins; over each cloud one takes the place of another.
import { create, openDoor, type Game } from './sheep-game.js';
import { rest } from './halley-load.js';
import { PLACES } from './sheep-places.js';
import { Place } from './sheep-place.js';
import { Set3 } from './sheep-set.js';

const { atan2, min, sin } = Math;
export interface Home {
  id: number;
  g: Game;
  place: Place;
  set: Set3;
}
/** what has happened there since the first day */
function lived(g: Game, been?: Record<string, number>) {
  const { castle, lake, siege, slope, f } = g;
  // (what she broke has paid her: that is how one knows. Without any record it was all of it)
  f.doors.forEach((o, i) => {
    if (castle || !been || !Object.keys(been).length || been[`break${i}`] || been[`latch${i}`]) if (!o.open) openDoor(g, i);
  });
  f.gate.open = true;
  g.ev.length = 0;
  for (const h of g.hooks) h.done = true;
  if (castle) {
    castle.fall = 30;
    castle.stage = 5;
    castle.down = 1;
    for (const q of f.rifts) if (q.bridge) q.bridge.down = true;
  }
  if (lake) Object.assign(lake, { up: 8, love: 1, seen: true, over: false });
  if (siege) {
    siege.wave = 2;
    for (const e of siege.E) Object.assign(e, { st: 'gone', t: 99 });
  }
  if (slope) slope.found = 99;
  // (the wolves of the castle, all but one, went up the hill)
  if (castle) for (const k of g.packs) for (const w of k.w) w.st = k === g.packs[g.packs.length - 1] ? 'here' : 'gone';
}
export class Homes {
  readonly L: Home[] = [];
  /** one after the other, and the page breathes in between */
  async build(put: (h: Home) => void, been: Record<string, number>[] = []) {
    for (let id = 9; id > 0; id--) {
      const g = create(7, { place: PLACES[id], start: 24 });
      lived(g, been[id]);
      await rest();
      const place = new Place(g, false);
      await rest();
      const set = new Set3(g),
        h: Home = { id, g, place, set };
      // whatever fell has long been lying there
      for (let i = 0; i < 64; i++) {
        if (i < 30) place.update(g, 0.08, i * 0.08);
        set.update(g, 0.1, i * 0.1);
      }
      place.lies = true;
      await rest();
      place.root.visible = set.root.visible = false;
      this.L.push(h);
      put(h);
      await rest();
    }
  }
  of(id: number) {
    return this.L.find((h) => h.id === id) ?? null;
  }
  dispose() {
    for (const h of this.L) {
      h.place.dispose();
      h.set.dispose();
    }
    this.L.length = 0;
  }
}
/** whoever is still there looks up, and some of them rub their eyes */
export function lookUp(h: Home, x: number, z: number, dt: number) {
  const { g } = h;
  g.time += dt;
  if (g.castle) g.castle.fall += dt;
  if (g.lake) {
    g.lake.up += dt;
    // it nods as long as it sees them
    g.lake.nod = 1.2;
    g.lake.yaw = atan2(z - g.lake.bz, x - g.lake.bx);
  }
  for (const k of g.packs)
    for (const w of k.w) {
      if (w.st !== 'here' || w.sleep >= 1) continue;
      const a = atan2(z - w.z, x - w.x) - w.yaw;
      w.yaw += atan2(sin(a), Math.cos(a)) * min(1, dt * 5);
      w.go = 0;
      w.ha = 0;
      w.doubt = w.id % 2 ? 0.5 : 0;
    }
}
