// A Nice Quiet Hill: the last two days. While a friend is not tied yet, a post with his face stands at his bridge, the two plots that
// lead there and the house over there have a ring of his colour, and a rope runs through all three. Drawn on the glass, before everything.
import { drawIcon, type Ico } from './hill-icons.js';

/** green Bramble, sea-blue Barnacle, icy Kettleback, and she in pink */
export const OWNS = ['#7ed957', '#28c4c9', '#a9c4ff', '#ff9ccb'];
const LINE = '#4a1c08',
  FACES = ['bramble', 'barnacle', 'kettle', 'she'];
/** a picture that is counted, or the face of friend 0 to 3 */
export type Pic = Ico | 0 | 1 | 2 | 3;
let faces: HTMLImageElement[] | null = null;
const face = (n: number) => {
  faces ??= FACES.map((f) => Object.assign(new Image(), { src: `/art/hill/pics/face-${f}.webp` }));
  return faces[n];
};
/** loaded before they are needed */
export const readyFaces = () => void face(0);
export function drawPic(c: CanvasRenderingContext2D, k: Pic, x: number, y: number, size: number, one?: string) {
  if (typeof k === 'string') return drawIcon(c, k, x, y, size, one);
  const f = face(k),
    r = size * 0.56;
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fillStyle = OWNS[k];
  c.fill();
  c.lineWidth = Math.max(2, size * 0.09);
  c.strokeStyle = LINE;
  c.stroke();
  c.clip();
  if (f.complete && f.naturalWidth) c.drawImage(f, x - r * 1.05, y - r * 1.05, r * 2.1, r * 2.1);
  c.restore();
}
export interface Post {
  n: number;
  /** the outlines of the plots of the row, the one over there last */ rings: (readonly [number, number, ...unknown[]])[][];
  /** the middles of the three */ row: (readonly [number, number, ...unknown[]])[];
  /** foot and top of the post at the end of the bridge */ foot: readonly [number, number, ...unknown[]];
  top: readonly [number, number, ...unknown[]];
}
/** where its face lies: left, top, width, height */
export const badge = (p: Post, small: boolean) => {
  const r = small ? 15 : 23;
  return [p.top[0] - r - 2, p.top[1] - r - 2, r * 2 + 4, r * 2 + 4];
};
/** small: the day before the last, where beds are what counts */
export function drawPosts(c: CanvasRenderingContext2D, posts: Post[], small: boolean, now: number) {
  c.lineJoin = c.lineCap = 'round';
  for (const p of posts) {
    const col = OWNS[p.n],
      way = (q: Post['row'], close: boolean, w: number) => {
        c.beginPath();
        q.forEach((o, k) => (k ? c.lineTo(o[0], o[1]) : c.moveTo(o[0], o[1])));
        if (close) c.closePath();
        c.lineWidth = w + 4;
        c.strokeStyle = LINE;
        c.stroke();
        c.lineWidth = w;
        c.strokeStyle = col;
        c.stroke();
      };
    c.globalAlpha = 0.85;
    c.setLineDash([2, small ? 9 : 13]);
    c.lineDashOffset = -now * 26;
    way(p.row, false, small ? 3 : 5);
    c.setLineDash([]);
    c.globalAlpha = 1;
    for (const r of p.rings) way(r, true, small ? 2.5 : 4 + Math.sin(now * 4));
    way([p.foot, p.top], false, small ? 4 : 6);
    drawPic(c, p.n as Pic, p.top[0], p.top[1], small ? 27 : 41);
  }
}
