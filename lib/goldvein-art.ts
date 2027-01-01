// Small shared brushes for the cave painter and the moving parts of the auger.
export type Ink = CanvasRenderingContext2D;
export type Paint = string | CanvasGradient;
export const TAU = 2 * Math.PI;

export function layer(w: number, h: number): Ink {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext('2d')!;
}

export function wash(c: Ink, top: number, bottom: number, ...colors: string[]) {
  const g = c.createLinearGradient(0, top, 0, bottom);
  colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col));
  return g;
}

function finish(c: Ink, p: Path2D, fill: Paint | null, line?: Paint, w = 1) {
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (line) {
    c.strokeStyle = line;
    c.lineWidth = w;
    c.stroke(p);
  }
}

// Only cache fixed stamp outlines. Generated contours live for a single draw.
const stamps = new Map<string, Path2D>();
export function art(c: Ink, shape: string | Path2D, fill: Paint | null, stroke?: Paint, w?: number) {
  if (typeof shape !== 'string') return finish(c, shape, fill, stroke, w);
  let path = stamps.get(shape);
  if (!path) {
    path = new Path2D(shape);
    stamps.set(shape, path);
  }
  finish(c, path, fill, stroke, w);
}

export function oval(
  c: Ink,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: Paint,
  line?: Paint,
  w = 1,
  angle = 0
) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, TAU);
  c.fillStyle = fill;
  c.fill();
  if (line) {
    c.lineWidth = w;
    c.strokeStyle = line;
    c.stroke();
  }
}

export function stroke(c: Ink, paint: Paint, width: number, ...coords: number[]) {
  c.strokeStyle = paint;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(coords[0], coords[1]);
  for (let i = 2; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1]);
  c.stroke();
}

const blooms = new Map<string, HTMLCanvasElement>();
export function glow(c: Ink, x: number, y: number, r: number, color: string, opacity = 1) {
  let bloom = blooms.get(color);
  if (!bloom) {
    const l = layer(96, 96);
    const g = l.createRadialGradient(48, 48, 0, 48, 48, 48);
    g.addColorStop(0, color);
    g.addColorStop(0.28, color + '88');
    g.addColorStop(0.6, color + '30');
    g.addColorStop(1, color + '00');
    l.fillStyle = g;
    l.fillRect(0, 0, 96, 96);
    bloom = l.canvas;
    blooms.set(color, bloom);
  }
  const alpha = c.globalAlpha;
  c.globalAlpha = alpha * opacity;
  c.drawImage(bloom, x - r, y - r, r * 2, r * 2);
  c.globalAlpha = alpha;
}

export function glint(c: Ink, x: number, y: number, r: number, col: string) {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  art(c, 'M0 -1 Q.08 -.09 .75 0 Q.08 .09 0 1 Q-.08 .09 -.75 0 Q-.08 -.09 0 -1', col);
  c.restore();
}
