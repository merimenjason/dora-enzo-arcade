// A Nice Quiet Hill: what is drawn on the glass round a thing in the picture, without a word.
import { Vector3 } from 'three/webgpu';
import { HEAD, headed, type Game } from './hill-game.js';
import type { Figure } from './hill-love.js';
import { BELL_PLOT, PLOTS } from './hill-town.js';
import type { HillScene } from './hill-scene.js';

const STONE_AT = new Vector3(),
  YOLK = '#ffc21f';
/** a stone in the air: its way down, and around the house it is meant for a ring that closes and turns gold. In front of everything */
export function stoneMark(c: CanvasRenderingContext2D, S: HillScene, g: Game, now: number) {
  const s = g.stone!,
    a = S.local(...S.days.stoneAt(g, STONE_AT).toArray()),
    b = S.plotPx(s.i, 0.9),
    now2 = headed(g),
    r = (s.big ? 1.4 : 1) * (now2 ? 50 + Math.sin(now * 22) * 4 : 50 + 130 * (1 - s.t / (s.lim - HEAD)));
  c.lineCap = 'round';
  c.setLineDash([2, 14]);
  c.lineWidth = 5;
  c.strokeStyle = '#ffffffb0';
  c.beginPath();
  c.moveTo(a[0], a[1]);
  c.lineTo(b[0], b[1]);
  c.stroke();
  c.setLineDash([]);
  for (const [w, col] of [[now2 ? 15 : 10, '#4a1c0890'], [now2 ? 9 : 5, now2 ? YOLK : '#fff']] as const) {
    c.lineWidth = w;
    c.strokeStyle = col;
    c.beginPath();
    c.arc(b[0], b[1], r, 0, 7);
    c.stroke();
  }
}
const clamp = (a: number, l: number, h: number) => Math.max(l, Math.min(h, a));
/** day 8: every house that shines, and the lines between those that hang together. t: seconds since she began to look, or -1. sure: it is
 *  what the hand would make of it */
export function drawLights(c: CanvasRenderingContext2D, S: HillScene, now: number, f: Figure, t: number, sure: boolean) {
  const her = t >= 0;
  // while she looks they light up one after the other
  const n = her ? clamp((t - 0.95) / 0.09, 0, f.on.length) : f.on.length,
    at = (i: number) => (i === BELL_PLOT ? S.plotPx(0, 5) : S.topPx(i, 0.5)),
    pts = new Map(f.on.map((i) => [i, at(i)])),
    k = her ? 1.6 : 1;
  c.globalCompositeOperation = 'lighter';
  c.lineCap = 'round';
  c.lineWidth = 3 * k;
  c.strokeStyle = `rgba(255,226,160,${her ? 0.85 * clamp((t - 0.95 - f.on.length * 0.09) * 3, 0, 1) : sure ? 0.75 : 0.34})`;
  c.beginPath();
  for (const [a, b] of f.lines) {
    const p = pts.get(a) ?? at(a),
      q = pts.get(b) ?? at(b);
    c.moveTo(p[0], p[1]);
    c.lineTo(q[0], q[1]);
  }
  c.stroke();
  // what is not lit of the picture she takes it for: small pale rings, and the lines that would join them
  if (f.form.length && (!her || n >= f.on.length)) {
    const s = new Set(f.form),
      d = new Set(f.lines.map((q) => Math.min(...q) + '-' + Math.max(...q))),
      q = (i: number) => S.topPx(i, 0.5);
    c.strokeStyle = `rgba(214,226,255,${her ? 0.8 : sure ? 0.6 : 0.26})`;
    c.lineWidth = 2 * k;
    c.setLineDash([3, 8]);
    c.beginPath();
    for (const i of f.form)
      for (const j of PLOTS[i].near)
        if (j > i && s.has(j) && !d.has(i + '-' + j)) {
          const a = q(i),
            b = q(j);
          c.moveTo(a[0], a[1]);
          c.lineTo(b[0], b[1]);
        }
    c.stroke();
    c.setLineDash([]);
    for (const i of f.form) {
      if (pts.has(i)) continue;
      const a = q(i);
      c.beginPath();
      c.arc(a[0], a[1], 7 * k, 0, 7);
      c.stroke();
    }
  }
  f.on.forEach((i, m) => {
    if (m >= n) return;
    const p = pts.get(i)!,
      r = (24 + 3 * Math.sin(now * 3 + i)) * k * (her ? 1 + Math.max(0, 1 - (n - m)) * 0.8 : 1),
      q = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], r);
    q.addColorStop(0, 'rgba(255,246,220,0.95)');
    q.addColorStop(0.22, 'rgba(255,214,130,0.6)');
    q.addColorStop(1, 'rgba(255,190,90,0)');
    c.fillStyle = q;
    c.fillRect(p[0] - r, p[1] - r, r * 2, r * 2);
  });
  c.globalCompositeOperation = 'source-over';
}
