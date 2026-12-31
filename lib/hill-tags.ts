// A Nice Quiet Hill: the numbers over the town while a card or a house is in the hand. Each sits on a small tag with a stem to the
// roof it speaks of, or to the middle of the free tile. No tag lies over another one, and none over the middle of another house.
import { drawPic, type Pic } from './hill-posts.js';

export interface Label {
  i: number;
  n: number;
  /** the middle of the tag */ x: number;
  y: number;
  w: number;
  h: number;
  size: number;
  /** beds and nothing else are counted: a small bed stands beside the number */ bed: boolean;
  best: boolean;
  /** where the stem ends */ to: readonly [number, number];
  /** words in the place of the number, and a face beside it */ s?: string;
  face?: Pic;
  /** it is drawn, and takes the press */ on: boolean;
}
export type Tone = 'best' | 'good' | 'bad';
export const toneOf = (l: Pick<Label, 'n' | 'best'>): Tone => (l.best ? 'best' : l.n > 0 ? 'good' : 'bad');
/** k: aside, in half widths of a slab */
type Place = { up: number; dx: number; far: number; k?: number };
/** how far a tag may stand from its house: up, and to the side; the nearest first */
const AWAY: Place[] = [9, 20, 31, 42, 54, 66, 80, 96, 114, -26, -40, -56, -74]
  .flatMap((up) => [0, 15, -15, 30, -30, 46, -46, 64, -64, 84, -84, 106, -106, 130, -130].map((dx) => ({ up, dx, far: (up < 0 ? 30 - up : up) + Math.abs(dx) * 0.95 })))
  .sort((a, b) => a.far - b.far);
/** in the air a tag lies on its own slab: a little up or down, and never further aside than the slab is wide on one side */
const CLOSE = [3, -7, 12, -16, 21, -25, 30, -34, 38].flatMap((up) => [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9].map((k) => ({ up, dx: 0, k, far: Math.abs(up) + Math.abs(k) * 22 }))).sort((a, b) => a.far - b.far),
  /** words are wide: they may stand one over the other */ HIGH = [3, 16, 30, 44, 58, -12, -30].flatMap((up) => [0, 0.5, -0.5, 0.9, -0.9].map((k) => ({ up, dx: 0, k, far: Math.abs(up) + Math.abs(k) * 30 }))).sort((a, b) => a.far - b.far);
/** the gold word stands over the plot it means and points at it */
const OVER: Place[] = [16, 26, 38, 50, 64, 80, 96, -62, -76, -92].flatMap((up) => [0, 0.35, -0.35, 0.9, -0.9, 1.6, -1.6, 2.4, -2.4].map((k) => ({ up, dx: 0, k, far: (up < 0 ? 20 - up : up) + Math.abs(k) * 50 }))).sort((a, b) => a.far - b.far);
export interface Word {
  /** in the place of the number */ s?: string;
  face?: Pic;
  gold: boolean;
}
export interface Way {
  /** they hang in the air, and the numbers speak of slabs */ air: boolean;
  /** half the width of a slab on the glass */ half: (i: number) => number;
  word?: (i: number) => Word | null;
}
export function makeTags(box: () => [number, number], solid: () => number[][]) {
  /** where each stood a moment ago: it stays there as long as it can, so that nothing jumps while he walks */
  let was = new Map<number, Place>(),
    wasAir = false;
  /** most: so many are written at once; bed: it counts nothing else; over: the plot under the hand always has its own */
  return (nums: (number | null)[], over: number, most: number, bed: boolean, foot: (i: number) => readonly [number, number], mids: Map<number, readonly [number, number]>, how: Way = { air: false, half: () => 40 }): Label[] => {
    const all = nums.flatMap((n, i) => (n ? [{ n, i }] : [])).sort((a, b) => b.n - a.n || a.i - b.i),
      top = all[0]?.n ?? 0,
      out: Label[] = [],
      next: typeof was = new Map(),
      [W, H] = box(),
      // where one plot ties somebody nothing else has a word
      sure = all.some(({ i }) => how.word?.(i)?.gold && how.word(i)?.s);
    for (const [k, { n, i }] of all.entries()) {
      const o = how.word?.(i),
        best = o?.s ? o.gold : n === top && n > 0,
        two = !!o?.s && best,
        pool: Place[] = two ? OVER : o?.s ? HIGH : how.air ? CLOSE : AWAY,
        size = o?.s ? 18 : best ? 28 : 21,
        w = two ? size * Math.max(3.4, 0.5 * (o!.s!.length - 5)) + 14 : size * (o?.s ? 0.47 * o.s.length : 0.5 * (1 + String(Math.abs(n)).length)) + 14 + (bed && !o?.s ? size * 1.1 : 0) + (o?.face !== undefined ? size * 1.3 : 0),
        h = two ? size * 2 + 9 : size + 7,
        to = foot(i),
        meets = (o: Label, x: number, y: number, slack: number) => Math.abs(o.x - x) < (o.w + w) / 2 + 3 - slack && Math.abs(o.y - y) < (o.h + h) / 2 + 3 - slack,
        side = (a: Place) => a.dx + (a.k ?? 0) * how.half(i),
        fits = (a: Place, slack: number, alone = false, mid = !o?.s || two) => {
          const x = to[0] + side(a),
            y = to[1] - a.up - h / 2;
          // clear of the cards on the left and of the bar and the line under it
          if (x - w / 2 < 212 || x + w / 2 > W - 8 || y - h / 2 < (x + w / 2 > W / 2 - 56 ? 126 : 8) || y + h / 2 > H - 8) return false;
          if (solid().some((b) => x + w / 2 > b[0] - 4 && x - w / 2 < b[0] + b[2] + 4 && y + h / 2 > b[1] - 4 && y - h / 2 < b[1] + b[3] + 4)) return false;
          if (!alone && out.some((o) => meets(o, x, y, slack))) return false;
          if (mid) for (const [j, m] of mids) if (j !== i && Math.abs(m[0] - x) < w / 2 + 4 - slack && Math.abs(m[1] - y) < h / 2 + 4 - slack) return false;
          return true;
        },
        old = wasAir === how.air ? was.get(i) : undefined,
        // the plot under the hand comes first: where there is no room left, the tags in its way go
        a = old && fits(old, 2.5) ? old : (pool.find((q) => fits(q, 0)) ?? (two ? (pool.find((q) => fits(q, 0, false, false)) ?? pool.find((q) => fits(q, 0, true, false)) ?? pool[0]) : undefined) ?? (i === over ? (pool.find((q) => fits(q, 0, true)) ?? (how.air ? pool[0] : undefined)) : undefined));
      if (!a || (sure && o?.s && !o.gold)) continue;
      for (let j = out.length - 1; j >= 0; j--) if (meets(out[j], to[0] + side(a), to[1] - a.up - h / 2, 2.5)) next.delete(out.splice(j, 1)[0].i);
      next.set(i, a);
      out.push({ i, n, x: to[0] + side(a), y: to[1] - a.up - h / 2, w, h, size, bed: bed && !o?.s, best, to, s: o?.s, face: o?.face, on: (n > 0 && k < most) || i === over });
    }
    was = next;
    wasAir = how.air;
    return out.filter((l) => l.on);
  };
}
const FILL: Record<Tone, string> = { best: '#ffc21f', good: '#237a37', bad: '#c62a18' },
  LINE = '#4a1c08',
  FONT = '"Avenir Next Condensed","Avenir Next","Helvetica Neue",Arial,sans-serif';
/** the tags, and round the free tile that is meant a line in the colour of its number, as a house gets one in the picture */
export function drawTags(c: CanvasRenderingContext2D, labels: Label[], on: number, tile: [number, number, boolean][] | null, air: boolean, tone: Tone | null, aim: [number, number, boolean][][] = []) {
  c.lineJoin = c.lineCap = 'round';
  const way = (p: (readonly [number, number, ...unknown[]])[], close: boolean, widths: [number, string][]) => {
    c.beginPath();
    p.forEach((q, k) => (k ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])));
    if (close) c.closePath();
    for (const [w, s] of widths) {
      c.lineWidth = w;
      c.strokeStyle = s;
      c.stroke();
    }
  };
  // the plot that ties somebody has a line of gold round it
  for (const r of aim) way(r, true, [[13, LINE], [7, FILL.best]]);
  if (tile) {
    // in the air it is the slab a hand that lets go would mean
    way(tile, true, air ? tone ? [[14, LINE], [8, FILL[tone]]] : [[7, LINE], [3, '#ffffff']] : [[9, LINE], [5, tone ? FILL[tone] : '#ffffff']]);
  }
  for (const l of [...labels].sort((a, b) => +(a.i === on) - +(b.i === on) || a.to[1] - b.to[1])) {
    const col = FILL[toneOf(l)],
      z = l.i === on ? 1.08 : 1;
    const two = l.s && l.best ? l.s.split(' ') : null;
    if (two) {
      // its tip lies on the plot
      const y = l.y + Math.sign(l.to[1] - l.y) * (l.h / 2 - 3);
      way([[l.x - 15, y], l.to, [l.x + 15, y]], true, [[7, LINE]]);
      c.fillStyle = col;
      c.fill();
    } else if (!air || l.s) {
      way([[l.x, l.y], l.to], false, [[7, LINE], [3.5, col]]);
      c.beginPath();
      c.arc(l.to[0], l.to[1], 4.5, 0, 7);
      c.fillStyle = LINE;
      c.fill();
    }
    c.beginPath();
    c.roundRect(l.x - (l.w * z) / 2, l.y - (l.h * z) / 2, l.w * z, l.h * z, 9);
    c.fillStyle = col;
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = LINE;
    c.stroke();
    c.font = `800 ${l.size * z}px ${FONT}`;
    c.textAlign = 'center';
    c.fillStyle = l.best ? '#3a1606' : '#ffffff';
    const u = l.size * z,
      pics = two ? 0 : (l.bed ? 1.1 : 0) + (l.face !== undefined ? 1.3 : 0);
    if (two) {
      c.fillText(two[0], l.x + u * 0.62, l.y - u * 0.2);
      c.fillText(two.slice(1).join(' '), l.x, l.y + u * 0.82);
      drawPic(c, l.face!, l.x - u * 0.85, l.y - u * 0.5, u * 0.98);
      continue;
    }
    c.fillText(l.s ?? (l.n > 0 ? `+${l.n}` : `−${-l.n}`), l.x - (pics * u) / 2, l.y + u * 0.35);
    if (l.bed) drawPic(c, 'bed', l.x + (l.w * z) / 2 - u * (0.68 + (l.face !== undefined ? 1.25 : 0)), l.y, u, l.best ? '#3a1606' : '#ffffff');
    if (l.face !== undefined) drawPic(c, l.face, l.x + (l.w * z) / 2 - u * 0.8, l.y, u * 1.06);
  }
}
