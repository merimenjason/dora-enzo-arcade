import { drawChinchilla } from './chinchilla-art';
export type C = CanvasRenderingContext2D;
export const tau = Math.PI * 2;
export function disk(c: C, x: number, y: number, r: number, color: string, h = r, edge = '', w = 3) {
  c.beginPath();
  c.ellipse(x, y, r, h, 0, 0, tau);
  c.fillStyle = color;
  c.fill();
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = w;
    c.stroke();
  }
}
export function box(
  c: C,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string,
  edge = '',
  width = 3,
) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = color;
  c.fill();
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = width;
    c.stroke();
  }
}
export function line(c: C, color: string, w: number, ...a: number[]) {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(a[0], a[1]);
  for (let j = 2; j < a.length; j += 2) c.lineTo(a[j], a[j + 1]);
  c.stroke();
}
export function poly(c: C, color: string, ...a: number[]) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(a[0], a[1]);
  for (let j = 2; j < a.length; j += 2) c.lineTo(a[j], a[j + 1]);
  c.closePath();
  c.fill();
}
export function label(c: C, text: string, x: number, y: number, size = 26, color = '#fff6dc', stroke = '') {
  c.font = '900 ' + size + 'px Trebuchet MS, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (stroke) {
    c.lineWidth = 6;
    c.strokeStyle = stroke;
    c.strokeText(text, x, y);
  }
  c.fillStyle = color;
  c.fillText(text, x, y);
}
export function hud(c: C, left: string, right: string) {
  for (const [x, text] of [
    [166, left],
    [1034, right],
  ] as const) {
    box(c, x - 143, 20, 286, 56, 24, '#130f23df', '#fff5cc66', 2);
    label(c, text, x, 49, 26);
  }
}
export function chin(
  c: C,
  x: number,
  y: number,
  h: number,
  t: number,
  grey = false,
  face: 1 | -1 = grey ? -1 : 1,
) {
  drawChinchilla(c, grey ? 'enzo' : 'dora', x, y, {
    face,
    h,
    time: t / 60,
    blink: (Math.floor(t) + (grey ? 70 : 0)) % 240 < 7,
    bib: { color: grey ? '#229992' : '#da5247', trim: '#ffdc88' },
  });
}
export function glow(c: C, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
