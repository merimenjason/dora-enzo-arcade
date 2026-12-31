// A Nice Quiet Hill: three things that are counted, and a small picture for each: a coin, a bed, a head. The page and the glass draw
// them from the same lines, in a square of 24.
export type Ico = 'coin' | 'bed' | 'folk';
/** filled shapes first, then the line that goes round or through */
export const ICONS: Record<Ico, { fill: [string, string][]; line: string; col: string }> = {
  coin: { fill: [['M12 3a9 9 0 1 0 .01 0z', '#ffc21f']], line: 'M12 3a9 9 0 1 0 .01 0z', col: '#4a1c08' },
  bed: { fill: [['M4 12h5.5v4H4z', '#fffaf0'], ['M10.5 10.5H18a4 4 0 0 1 4 4V17H10.5z', '#4f93e6']], line: 'M2.5 5v15M2.5 17.5h19M21.5 14v6M10.5 10.5H18a4 4 0 0 1 3.5 4V17H10.5z', col: '#14509e' },
  folk: { fill: [['M12 6.5c4 0 6 2.6 6 6.3 0 4.6-2.6 8.2-6 8.2s-6-3.6-6-8.2c0-3.7 2-6.3 6-6.3z', '#fff3d6'], ['M6.5 9.5 2 11.5l3.8 2.3zM17.5 9.5l4.5 2-3.8 2.3z', '#e8b7a0']], line: 'M12 6.5c4 0 6 2.6 6 6.3 0 4.6-2.6 8.2-6 8.2s-6-3.6-6-8.2c0-3.7 2-6.3 6-6.3zM8.5 7C6.5 6 6 4 6.5 2.5M15.5 7c2-1 2.5-3 2-4.5M9.6 12.5v1M14.4 12.5v1M10.7 17.5h2.6', col: '#4a1c08' },
};
const paths = new Map<string, Path2D>();
const path = (d: string) => paths.get(d) ?? (paths.set(d, new Path2D(d)), paths.get(d)!);
/** its middle, and how large. one: all in this colour, where the ground has a strong colour of its own */
export function drawIcon(c: CanvasRenderingContext2D, k: Ico, x: number, y: number, size: number, one?: string) {
  const o = ICONS[k];
  c.save();
  c.translate(x - size / 2, y - size / 2);
  c.scale(size / 24, size / 24);
  for (const [d, col] of o.fill) {
    c.fillStyle = one ?? col;
    c.fill(path(d));
  }
  c.lineWidth = 2.2;
  c.lineJoin = c.lineCap = 'round';
  c.strokeStyle = one ?? o.col;
  c.stroke(path(o.line));
  c.restore();
}
