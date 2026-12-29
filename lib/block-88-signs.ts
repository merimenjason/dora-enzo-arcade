// Block 88: the two little signs a home hangs out: when it is busy (a loudspeaker if it is loud, a note if it is soft) and when
// it rests. The colour is the time of day, so a loudspeaker next to a "z" of the same colour is a quarrel. The same shapes are
// drawn on the canvas and in the panels.
import { HOURS, isLoud, type Hour, type Who } from './block-88-game.js';

/** morning, afternoon, night, and not known yet: [background, ink] */
export const HUE: [string, string][] = [['#ffb13d', '#3a2430'], ['#93d6f6', '#3a2430'], ['#2f3885', '#fff3c4'], ['#e6dccb', '#5f4d3f']];
type Shape = { d: string; fill?: true }[];
const LOUD: Shape = [{ d: 'M2 9v6h4l6 5V4L6 9z', fill: true }, { d: 'M15.5 8.5q2.6 3.5 0 7M19 5.5q5 6.5 0 13' }], SOFT: Shape = [{ d: 'M4 17.5a3 3 0 1 0 6 0a3 3 0 1 0-6 0M14 15.5a3 3 0 1 0 6 0a3 3 0 1 0-6 0', fill: true }, { d: 'M9.5 17V6l10-2.5V15' }], REST: Shape = [{ d: 'M5.5 5.5h12L6 18.5h13' }];
const TIME: Shape[] = [[{ d: 'M6.5 17a5.5 5.5 0 0 1 11 0z', fill: true }, { d: 'M2 17h20M12 5v3.5M4.5 8.5l2.200 2.200M19.5 8.5l-2.200 2.200' }], [{ d: 'M7.5 12a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0', fill: true }, { d: 'M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2' }], [{ d: 'M14 3a9 9 0 1 0 7 13a8 8 0 0 1-7-13z', fill: true }], [{ d: 'M8 8.5q0-4 4-4t4 3.700q0 2.300-2.400 3.5T12 15M12 18.800v.4' }]];
const what = (who: Who, k: 'busy' | 'rest') => k === 'rest' ? REST : isLoud(who) ? LOUD : SOFT;

const cache = new Map<string, Path2D>(), path = (d: string) => { let p = cache.get(d); if (!p) cache.set(d, p = new Path2D(d)); return p; };
const put = (c: CanvasRenderingContext2D, s: Shape, x: number, y: number, size: number, ink: string) => { c.save(); c.translate(x, y); c.scale(size / 24, size / 24); c.fillStyle = c.strokeStyle = ink; c.lineWidth = 2.6; c.lineCap = c.lineJoin = 'round'; for (const q of s) if (q.fill) c.fill(path(q.d)); else c.stroke(path(q.d)); c.restore(); };
export const SIGN_W = 66, SIGN_H = 32;
/** one sign, its top left corner at x, y */
export const sign = (c: CanvasRenderingContext2D, x: number, y: number, who: Who, k: 'busy' | 'rest', h: Hour | undefined) => {
  const [bg, ink] = HUE[h ?? 3]; c.beginPath(); c.roundRect(x, y, SIGN_W, SIGN_H, 9); c.fillStyle = bg; c.fill(); put(c, what(who, k), x + 6, y + 3.5, 25, ink); put(c, TIME[h ?? 3], x + 35, y + 3.5, 25, ink);
};
/** the small one, for the slab under a flat: it lies beside the name */
export const SLAB_W = 47;
export const slab = (c: CanvasRenderingContext2D, x: number, y: number, who: Who, k: 'busy' | 'rest', h: Hour | undefined) => { const [bg, ink] = HUE[h ?? 3]; c.beginPath(); c.roundRect(x, y, SLAB_W, 27, 7); c.fillStyle = bg; c.fill(); put(c, what(who, k), x + 3, y + 3, 21, ink); put(c, TIME[h ?? 3], x + 24, y + 3, 21, ink); };
const svg = (s: Shape) => `<svg viewBox="0 0 24 24" aria-hidden="true">${s.map(q => `<path d="${q.d}" ${q.fill ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"'}/>`).join('')}</svg>`;
/** the same sign for a panel, with its words */
export const signHtml = (who: Who, k: 'busy' | 'rest', h: Hour | undefined, short = false) => { const [bg, ink] = HUE[h ?? 3], word = k === 'rest' ? 'Rests' : isLoud(who) ? 'Loud' : 'Soft', when = h === undefined ? 'not known' : HOURS[h]; return `<span class="sg" style="background:${bg};color:${ink}" title="${word}: ${when}">${svg(what(who, k))}${short ? svg(TIME[h ?? 3]) : `${word}: ${h === undefined ? '?' : when}`}</span>`; };
/** the picture for one of the three times of day */
export const timeSvg = (h: Hour) => svg(TIME[h]);
