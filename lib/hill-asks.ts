// A Nice Quiet Hill: what has to be done now, or nothing goes on. It is never replaced by what the hand is told about a house. And the
// two things on the glass that belong to the hand: the light on the bell that waits for it, and the card it carries.
import { LAST } from './hill-days.js';
import { canSneeze, hush, ringing, stuck, waits, type Game } from './hill-game.js';
import type { HandCtl } from './hill-hand.js';

/** 2: that and nothing else is said; 1: only what the hand is told about a house stands back */
export function asks(g: Game): 0 | 1 | 2 {
  if (hush(g)) return g.headT <= 0 ? 2 : 1;
  if (g.state === 'meet') return g.won === null && g.stateT > 0.8 && !waits(g) && !ringing(g) ? 1 : 0;
  if (!canSneeze(g)) return 0;
  // on the last day that is how it all begins, and it is said until it has been done
  return g.day === LAST && !g.sneezes && g.heads > 0 ? 2 : stuck(g) ? 1 : 0;
}
/** light round the great bell: it is the bell one has to look at */
export function bellGlow(c: CanvasRenderingContext2D, at: readonly [number, number, ...unknown[]], now: number) {
  const r = 104 + Math.sin(now * 5) * 10,
    q = c.createRadialGradient(at[0], at[1], 8, at[0], at[1], r);
  q.addColorStop(0, 'rgba(255,214,70,.78)');
  q.addColorStop(0.5, 'rgba(255,196,40,.4)');
  q.addColorStop(1, 'rgba(255,196,40,0)');
  c.save();
  c.globalAlpha = 1;
  c.fillStyle = q;
  c.fillRect(at[0] - r, at[1] - r, r * 2, r * 2);
  c.restore();
}
/** the card in the hand: the small house beside the pointer, wherever no box lies. Where a press would do something else it steps back */
export function carried(c: CanvasRenderingContext2D, g: Game, hand: HandCtl, boxes: number[][], [W, H]: [number, number], plate: (x: number, y: number, w: number, h: number, r: number) => void) {
  const k = hand.hand.arm,
    a = hand.act,
    into = (v: number, end: number) => Math.max(8, Math.min(end - 50, v));
  if (k < 0 || hand.x < 0 || g.nose.phase || (!g.awake && a.do !== 'build') || !['', 'build', 'ask', 'full'].includes(a.do)) return;
  const at = [[16, 22], [16, -62], [-58, 22], [-58, -62], [60, 22], [60, -20], [-100, -20], [-20, 60]]
    .map(([a, b]) => [into(hand.x + a, W), into(hand.y + b, H)])
    .find(([a, b]) => !boxes.some((q) => a < q[0] + q[2] + 2 && a + 42 > q[0] - 2 && b < q[1] + q[3] + 2 && b + 42 > q[1] - 2));
  if (!at) return;
  const [x, y] = at,
    pic = hand.pics[k];
  boxes.push([x, y, 42, 42]);
  plate(x, y, 42, 42, 12);
  if (pic?.complete) c.drawImage(pic, x + 3, y + 3, 36, 36);
}
