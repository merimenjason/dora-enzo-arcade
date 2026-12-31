// A Nice Quiet Hill: when the picture may move, and when it lies still.
import { clamp } from './hill-kit.js';
import { flying, type Game } from './hill-game.js';
import { LAST } from './hill-days.js';
import { PLOTS, roadTo } from './hill-town.js';
import { open } from './hill-tie.js';

interface View {
  rest: number;
  calm: number;
  held: number;
  fly: number;
  hi: number;
  pal: number;
  /** the last day: how close to the bridge that is open, where it lies, and how far behind */ near: number;
  nx: number;
  nz: number;
}
let aim = [0, 0, 0];
/** the last day: nearer to the friend who waits. While they fly it stays with the one it began with */
export function nears(K: View, g: Game, dt: number) {
  if (!flying(g)) {
    const o = g.day === LAST && g.state === 'day' && g.awake ? open(g) : [],
      mid = (f: (i: number) => number) => o.reduce((s, n) => s + f(roadTo(n)[1]), 0) / (o.length || 1);
    aim = o.length ? [o.length > 1 ? 0.45 : 1, mid((i) => PLOTS[i].x), mid((i) => PLOTS[i].z)] : [0, aim[1], aim[2]];
  }
  const e = 1 - Math.exp(-4 * dt);
  K.near += (aim[0] - K.near) * e;
  K.nx += (aim[1] - K.nx) * e;
  K.nz += (aim[2] - K.nz) * e;
}
const off = (K: View) => Math.abs(aim[0] - K.near) + Math.abs(aim[1] - K.nx) * 0.1 * K.near;
/** the evening is counted. Until then one still rings, and sees the town as one always does */
export const counted = (g: Game) => g.state === 'meet' && g.won !== null;
/** beside friends one steps back */
export const pals = (g: Game) => (g.day > 8 && g.awake ? (g.heads > 2 ? 1.35 : g.heads > 0 ? 1 : 0) : 0);
/** his face is worth a look where nothing has to be read: when the evening is over, and at night. While the clock runs the picture lies
 *  still. film: somebody else holds the camera */
export function rests(K: View, g: Game, dt: number, film: boolean) {
  K.calm += dt;
  const on = g.awake && !film && (g.state === 'night' || counted(g)) && K.calm > 1.2;
  K.rest = clamp(K.rest + (on ? dt / 1.5 : -dt / 0.4), 0, 1);
}
/** the clock waits until the picture lies where one plays: when a day begins, when they have come down, when a friend is tied. Never
 *  longer than a second */
export function settling(K: View, g: Game, dt: number, film: boolean) {
  const moves = g.awake && g.state === 'day' && !g.nose.phase && !film && (K.rest > 0 || K.fly > 0.04 || K.hi > 0.04 || Math.abs(pals(g) - K.pal) > 0.04 || off(K) > 0.05);
  K.held = moves ? K.held + dt : 0;
  return moves && K.held < 1;
}
