// A Nice Quiet Hill: from the picture to the glass and back. Where things are on the screen, and what lies under the pointer.
import * as T from 'three/webgpu';
import { BELL_PLOT, OWN, PLOTS, headOf, roadTo } from './hill-town.js';
import { built, canSneeze, dropAt, flying, free, headed, hush, waits, type Game } from './hill-game.js';
import { BELL, LAST } from './hill-days.js';
import type { Drop } from './hill-state.js';
import { BELL_AT, type Hand, type Town3D } from './hill-town3d.js';
import { AZ } from './hill-world.js';
import { PI, clamp } from './hill-kit.js';
import { makeTags, type Label, type Word } from './hill-tags.js';
import { open } from './hill-tie.js';
import { badge, type Post } from './hill-posts.js';

/** the tip of the nose, from the crown */
export const NOSE = new T.Vector3(0, -5.9, 12.7);
export type Under = { drop?: number; nose?: boolean; plot?: number; /** something is put there */ build?: boolean; /** it is the number that lies under the pointer */ tag?: boolean };
export type { Label };
export function makePick(cam: T.PerspectiveCamera, P: T.Object3D, town: Town3D, box: () => [number, number]) {
  const px = (v: T.Vector3): [number, number, boolean] => {
      v.project(cam);
      return [(v.x * 0.5 + 0.5) * box()[0], (0.5 - v.y * 0.5) * box()[1], v.z < 1];
    },
    Z = new T.Vector3(),
    local = (x: number, y: number, z: number) => px(Z.set(x, y, z).applyMatrix4(P.matrixWorld)),
    plotPx = (i: number, up = 0) => (i === BELL_PLOT ? local(BELL_AT.x, BELL_AT.y + up, BELL_AT.z) : local(PLOTS[i].x, PLOTS[i].y + up, PLOTS[i].z)),
    topPx = (i: number, up = 0) => px(town.top(i, up, Z).applyMatrix4(P.matrixWorld)),
    dropPx = (d: Drop) => local(...dropAt(d)),
    nosePx = () => local(NOSE.x, NOSE.y, NOSE.z),
    /** the foot of a house wherever it hangs */
    foot = (i: number) => {
      const v = town.at(i)!;
      return local(v.g.position.x, v.g.position.y - 0.5, v.g.position.z);
    },
    /** the house the words ask for the first time they fly: it comes before whatever hangs in front of it */
    ask = { i: -1 },
    /** the gold word on the glass, and what it asks for: a press on the word does it */
    word: { at: number[] | null; u: Under } = { at: null, u: {} },
    /** the boxes that lie over the picture and have their own place: x, y, width, height */
    solid: { at: number[][] } = { at: [] },
    ray = new T.Raycaster(),
    N2 = new T.Vector2();
  /** the house that is drawn under the pointer, or -1 */
  /** the last day: the houses that can tie somebody. What hangs before the first two is glassy, and the hand goes through it */
  let shine: number[] = [];
  function drawn(g: Game, x: number, y: number) {
    const [w, h] = box();
    ray.setFromCamera(N2.set((x / w) * 2 - 1, 1 - (y / h) * 2), cam);
    let b = -1,
      bd = 1e9;
    for (let i = 1; i < OWN; i++) {
      const v = g.houses[i] && town.at(i);
      if (!v || g.held?.i === i) continue;
      const hit = ray.intersectObjects([v.top, ...v.st.filter((o) => o.visible), ...(v.sail.visible ? [v.sail] : [])], false)[0];
      const d = hit && hit.distance - (flying(g) && shine.includes(i) ? 500 : 0);
      if (hit && d < bd) {
        bd = d;
        b = i;
      }
    }
    return b;
  }
  /** the middle of what stands on a plot, or of the free tile */
  const middle = (g: Game, i: number): readonly [number, number] => {
      const a = plotPx(i, 0.2);
      if (!g.houses[i] || flying(g)) return [a[0], a[1]];
      const t = topPx(i, 0);
      return [(a[0] + t[0]) / 2, (a[1] + t[1]) / 2];
    },
    tags = makeTags(box, () => [...solid.at, ...marks, [box()[0] - 374, 150, 366, 180]]);
  let labels: Label[] = [];
  /** the numbers of this moment, the best first. few: beside the houses of the friends there is less room. over: the plot under the hand */
  function number(g: Game, nums: (number | null)[] | null, few: boolean, over: number, word?: (i: number) => Word | null): Label[] {
    if (!nums) return (labels = []);
    const air = flying(g),
      mids = new Map<number, readonly [number, number]>();
    for (let i = 1; i < OWN; i++) if (g.houses[i] || free(g, i)) mids.set(i, middle(g, i));
    return (labels = tags(nums, over, few ? 4 : 6, g.day !== 8, (i) => (g.houses[i] && !air ? topPx(i, -0.15) : plotPx(i, 0.25)) as unknown as [number, number], mids, { air, word, half: (i) => half(g, i) }));
  }
  /** half the width of a slab on the glass */
  const half = (g: Game, i: number) => span(g, i, true)[2] - plotPx(i)[0],
    /** something stands before this house */ hidden = (g: Game, hand: Hand, i: number) => (flying(g) ? covers(g, i) : hides(g, hand, i)).size > 0;
  let marks: number[][] = [];
  /** the friends who wait for a street over their bridge: what is drawn for them. Their faces are boxes no tag lies over */
  function posts(g: Game): Post[] {
    const all = open(g).filter((n) => town.far[n].lengthSq() < 9).map((n) => {
      const r = [...roadTo(n), headOf(n)[0]],
        a = PLOTS[r[1]],
        b = PLOTS[r[2]],
        // on the edge of his head, where the first plank lies
        at = (up: number) => local(a.x + (b.x - a.x) * 0.2, a.y + 0.3 + up, a.z + (b.z - a.z) * 0.2);
      return { n, rings: r.map(level), row: r.map((i) => plotPx(i, 0.4)), foot: at(0), top: at(g.day > 9 ? 4.2 : 3) };
    });
    // never where the box of the hand opens
    for (const p of all) {
      const [x, y, w, h] = badge(p, g.day < 10),
        end = box()[0] - 378;
      if (x + w > end && y < 334 && y + h > 148) p.top = [end - w / 2, p.top[1], true];
    }
    marks = all.map((p) => badge(p, g.day < 10));
    return all;
  }
  const onTag = (x: number, y: number) => labels.find((o) => Math.abs(x - o.x) <= o.w / 2 && Math.abs(y - o.y) <= o.h / 2);
  /** where a card would come down: the house one sees under the pointer, else the free tile by its outline */
  function groundUnder(g: Game, x: number, y: number) {
    const i = drawn(g, x, y);
    if (i > 0) return free(g, i) ? i : -1;
    for (let j = 1; j < OWN; j++) if (!g.houses[j] && free(g, j) && onPlot(j, x, y)) return j;
    // the tile a house stands on belongs to it
    for (let j = 1; j < OWN; j++) if (g.houses[j] && free(g, j) && onPlot(j, x, y)) return j;
    return -1;
  }
  /** what lies under the pointer: something to catch, the nose, then the nearest plot. Generous on purpose. card: one is being
   *  dragged; buy: one was taken with a click, so that the ground wants it */
  function under(g: Game, x: number, y: number, card = false, buy = false): Under {
    if (g.state === 'night' || g.state === 'wake' || g.state === 'end') return {};
    // a sign lies on its slab and means it
    const mark = card || buy || g.held ? onTag(x, y) : undefined;
    if (mark) return g.held ? { plot: mark.i } : { plot: mark.i, build: true, tag: true };
    // a house in the hand comes down on the slab it hangs over: the one with the outline, and no other
    if (g.held) for (const on of [onPlot, (i: number, a: number, b: number) => inside(ring(i), a, b)]) for (let i = 1; i < OWN; i++) if (free(g, i) && on(i, x, y)) return { plot: i };
    if (card) {
      const i = groundUnder(g, x, y);
      if (i > 0) return { plot: i, build: true };
      const u = plotUnder(g, x, y, true);
      return u.plot ? { ...u, build: true } : u;
    }
    const q = word.at;
    if (q && g.held === null && x >= q[0] && x <= q[0] + q[2] && y >= q[1] && y <= q[1] + q[3]) return word.u;
    const plot = plotUnder(g, x, y, false);
    const n = nosePx(),
      off = Math.hypot(n[0] - x, n[1] - y),
      gold = canSneeze(g);
    // inside the gold ring nothing comes before the nose
    if (gold && off < 50) return { nose: true };
    // and while the words ask for the bell nothing comes before that, not even an itch beside it
    if (headed(g) && away(x, y, plotPx(BELL_PLOT), topPx(BELL_PLOT, 5)) < 50) return { plot: BELL_PLOT };
    // the word and the gold ring stand at the house it is meant for: a press in there rings the bell as well
    if (headed(g)) {
      const [a, c] = plotPx(g.stone!.i, 0.9);
      if (Math.hypot(x - a, y - c) < (g.stone!.big ? 76 : 56)) return { plot: BELL_PLOT };
    }
    if (g.itch) {
      // the bubble, the sparks and the whole house are one thing to scratch, and it lies over everything else
      const a = plotPx(g.itch.i),
        t = topPx(g.itch.i, 1.4);
      if (Math.abs(x - t[0]) < 150 && y > t[1] - 70 && y < t[1] + 4) return { plot: g.itch.i };
      if (away(x, y, a, t) < 62) return { plot: g.itch.i };
    }
    if (buy && !flying(g)) {
      const i = groundUnder(g, x, y);
      if (i > 0 && !g.houses[i]?.down) return { plot: i, build: true };
    }
    if (g.awake && off < (gold || g.nose.phase ? 74 : 46)) return { nose: true };
    // whatever passes by never takes a click from a house or a plot; dreams rise from the roofs and may
    for (const d of g.drops) {
      const p = dropPx(d);
      if (Math.hypot(p[0] - x, p[1] - y) < (d.kind === 'dream' ? 36 : plot.plot === undefined ? 62 : 0)) return { drop: d.id };
    }
    return plot;
  }
  /** how far a point is from a line between two others */
  const away = (x: number, y: number, a: readonly [number, number, ...unknown[]], c: readonly [number, number, ...unknown[]]) => {
    const dx = c[0] - a[0],
      dy = c[1] - a[1],
      u = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(x - a[0] - dx * u, y - a[1] - dy * u);
  };
  const none = new Set<number>();
  /** is the point on the six-sided plot, as one sees it */
  const cor = Array.from({ length: 6 }, (_, k) => [1.95 * Math.sin((k * PI) / 3), 1.95 * Math.cos((k * PI) / 3)]);
  const inside = (q: (readonly [number, number, ...unknown[]])[], x: number, y: number) => {
    let s = 0;
    for (let j = 0; j < 6; j++) {
      const a = q[j],
        b = q[(j + 1) % 6];
      s += (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) > 0 ? 1 : -1;
    }
    return Math.abs(s) === 6;
  };
  function onPlot(i: number, x: number, y: number, k = 1) {
    const g = town.plots[i].g;
    return inside(cor.map(([a, b]) => px(Z.set(a * k, 0.26, b * k).applyMatrix4(g.matrixWorld))), x, y);
  }
  /** the same tile as if his head were flat there: at the edge one sees the real one from the side, as a line */
  const level = (i: number) => cor.map(([x, z]) => local(PLOTS[i].x + x * 0.95, PLOTS[i].y + 0.3, PLOTS[i].z + z * 0.95)),
    size = (q: (readonly [number, number, ...unknown[]])[]) => Math.abs(q.reduce((s, a, j) => s + a[0] * q[(j + 1) % 6][1] - a[1] * q[(j + 1) % 6][0], 0));
  /** the six corners of a tile on the glass */
  const ring = (i: number) => {
    const g = town.plots[i].g;
    const q = cor.map(([a, b]) => px(Z.set(a, 0.26, b).applyMatrix4(g.matrixWorld))),
      f = level(i);
    return size(q) < size(f) * 0.5 ? f : q;
  };
  /** the gold plot nearest to the pointer, if it is close */
  function nearGold(x: number, y: number, r = 95) {
    let b = -1;
    for (let i = 1; i < OWN; i++) {
      if (!town.plots[i].gold) continue;
      const p = plotPx(i),
        d = Math.hypot(p[0] - x, p[1] - y);
      if (d < r) {
        r = d;
        b = i;
      }
    }
    return b;
  }
  /** the houses between the camera and what the hand points at */
  function inFront(g: Game, hand: Hand) {
    if (g.nose.phase === 'hang' && hand.held < 0 && ask.i > 0 && town.at(ask.i)) return covers(g, ask.i);
    shine = flying(g) && g.day === LAST && hand.held < 0 ? hand.glow.slice(0, 2) : [];
    // only while something is in the hand: else a house one passes with the pointer would come and go
    const a = hand.arm >= 0 || hand.held >= 0 ? new Set(hides(g, hand, hand.plot)) : none;
    // whoever would have to make room does not hide the one that comes, and neither does what hangs before that slab
    if (flying(g) && hand.held >= 0 && hand.plot > 0) for (const j of [hand.plot, ...over(g, hand.plot)]) if (j !== hand.held && g.houses[j]) a.add(j);
    const bell = !!g.stone || hush(g),
      near = hand.near > 0 && hand.near !== hand.plot;
    // the last day: the plots at the bridge that is open are seen, whatever hangs before them
    if (flying(g) && g.day === LAST && open(g).length) {
      const o = new Set([...a, ...shine.flatMap((i) => [...covers(g, i)]), ...roadTo(open(g)[0]).flatMap((i) => over(g, i))]);
      o.delete(hand.held);
      for (const i of shine) o.delete(i);
      if (hand.held < 0) o.delete(hand.plot);
      return o;
    }
    if ((!near && !bell) || flying(g)) return a;
    const b = new Set([...a, ...(near ? hides(g, hand, hand.near) : none), ...(bell ? hides(g, hand, BELL_PLOT) : none)]);
    // but never the one the hand is on
    b.delete(hand.plot);
    return b;
  }
  /** in the air: whatever hangs before one slab */
  const over = (g: Game, i: number) => {
    const a = plotPx(i);
    return PLOTS.map((_, j) => j).filter((j) => j > 0 && j < OWN && g.houses[j] && town.at(j) && away(a[0], a[1], foot(j), topPx(j, -0.2)) < 30);
  };
  /** in the air: whatever hangs before one house */
  function covers(g: Game, i: number) {
    const s = new Set<number>(),
      dist = (j: number) => Z.copy(town.at(j)!.g.position).applyMatrix4(P.matrixWorld).distanceTo(cam.position),
      a = foot(i),
      t = topPx(i, -0.4),
      m = [(a[0] + t[0]) / 2, (a[1] + t[1]) / 2];
    for (let j = 1; j < OWN; j++) {
      if (j === i || !g.houses[j] || !town.at(j) || dist(j) > dist(i)) continue;
      const p = foot(j),
        q = topPx(j, 0);
      if (Math.min(away(a[0], a[1], p, q), away(m[0], m[1], p, q), away(t[0], t[1], p, q)) < 44) s.add(j);
    }
    return s;
  }
  function hides(g: Game, hand: Hand, i: number) {
    // the end of the road is a picture and nothing else
    if (g.state === 'end' || i < 0 || (!i && !g.stone && !hush(g)) || i >= OWN || (flying(g) && hand.held < 0 && g.day < LAST)) return none;
    const s = new Set<number>(),
      m = span(g, i),
      deep = (j: number) => (j ? PLOTS[j].x * Math.sin(AZ) + PLOTS[j].z * Math.cos(AZ) : BELL_AT.x * Math.sin(AZ) + BELL_AT.z * Math.cos(AZ));
    for (let j = 1; j < OWN; j++) {
      if (j === i || j === hand.held || !g.houses[j] || deep(j) < deep(i) + 1) continue;
      const q = span(g, j),
        w = Math.min(m[2], q[2]) - Math.max(m[0], q[0]),
        h = Math.min(m[3], q[3]) - Math.max(m[1], q[1]);
      // only what really lies over it on the glass, and not by a hair
      if (w > 0 && h > 0 && w * h > 0.1 * (m[2] - m[0]) * (m[3] - m[1])) s.add(j);
    }
    return s;
  }
  /** what a house, a free tile or the bell takes up on the glass: left, top, right, bottom */
  function span(g: Game, i: number, tile = false) {
    const a = plotPx(i),
      p = i ? PLOTS[i] : BELL_AT,
      r = i ? 1.3 : 2.2,
      b = local(p.x + r * Math.cos(AZ), p.y, p.z - r * Math.sin(AZ)),
      w = Math.abs(b[0] - a[0]),
      t = !i ? plotPx(0, 5)[1] : g.houses[i] && !tile && !flying(g) ? topPx(i, -0.3)[1] : a[1] - w * 0.6;
    return [a[0] - w, t, a[0] + w, a[1] + w * 0.6];
  }
  function plotUnder(g: Game, x: number, y: number, card: boolean): Under {
    const air = flying(g),
      held = g.held?.i ?? -1;
    let b = -1,
      bd = card || held >= 0 ? 74 : air ? 34 : 58;
    // in the air the house one sees under the pointer is the one that is meant; beside all of them the nearest, if it is close
    if (air && held < 0) {
      if (ask.i > 0 && g.houses[ask.i] && away(x, y, foot(ask.i), topPx(ask.i, -0.2)) < 40) return { plot: ask.i };
      const i = drawn(g, x, y);
      if (i > 0) return { plot: i };
    }
    // a house that lies flat takes the clicks, not a lantern in front of it
    if (!air && !card) {
      const i = g.houses.findIndex((h, j) => h?.down && j < OWN && away(x, y, plotPx(j, -0.3), plotPx(j, 1.8)) < 50);
      if (i > 0) return { plot: i };
    }
    // free ground is flat and easily hidden: with a card in the hand it comes before every house, by its outline, and so does a
    // plot that shines
    if (!air)
      for (let i = 1; i < OWN; i++) if (!g.houses[i] && free(g, i) && (card || town.plots[i].gold) && onPlot(i, x, y)) return { plot: i };
    // a stone in the air, or the last ring of all: then the bell is wanted, and it is a big one
    const ring = !!g.stone || hush(g);
    for (let i = 0; i < PLOTS.length; i++) {
      const h = g.houses[i];
      if (i >= OWN ? !h || air || card : i && !free(g, i)) continue;
      // with a card in the hand the bell still answers while a stone is in the air
      if (!i && card && ring) {
        const [a, c] = plotPx(0, 2);
        if (Math.hypot(x - a, y - c) < 70) return { plot: 0 };
        continue;
      }
      // the bell only counts while it has something to do
      if (!i && ((card && g.bell) || (g.awake && g.bell && (g.state !== 'meet' || waits(g)) && !ring))) continue;
      const a = plotPx(i),
        // the place for the bell is flat ground until the bell can be put there
        c = i ? (h ? topPx(i, -0.2) : a) : g.bell || (g.coins >= BELL && built(g) >= 3) ? topPx(0, 5) : a;
      let d: number;
      if (held >= 0) d = Math.hypot(a[0] - x, a[1] - y);
      else if (air) {
        // the whole house is the handle, with the goats that dangle from it
        const v = h && town.at(i);
        d = v ? away(x, y, foot(i), c) : 999;
      } else d = away(x, y, a, c) - (!i && ring ? 45 : 0);
      if (d < bd) {
        bd = d;
        b = i;
      }
    }
    return b >= 0 ? { plot: b } : {};
  }
  return { px, local, plotPx, topPx, dropPx, nosePx, ask, word, solid, under, inFront, nearGold, onPlot, number, posts, half, hidden, middle, ring };
}
