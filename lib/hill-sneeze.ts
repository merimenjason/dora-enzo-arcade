// A Nice Quiet Hill: the sneeze. The whole town flies up and hangs there for a while, and only then can houses change places.
import { PLOTS } from './hill-town.js';
import { own, relay, type Game } from './hill-state.js';
import { canSneeze, canSwap, flying, hangs, live } from './hill-now.js';
import { called, ev, fresh, pop } from './hill-ring.js';

/** he breathes in; they fly up; they come down one after another */
export const IN = 0.95,
  UP = 0.55,
  FALL = 0.32,
  NOTE = 0.085;

/** a click on the nose. Three make him sneeze; while the houses hang one lets them down */
export function nose(g: Game) {
  if (!live(g) || !g.awake || g.state === 'wake') return;
  g.stats.clicks++;
  const n = g.nose;
  if (n.phase === 'hang') {
    n.t = Math.max(n.t, hangs(g));
    return;
  }
  if (n.phase) return;
  if (!canSneeze(g)) {
    ev(g, 'sniff');
    return;
  }
  n.taps++;
  n.at = g.time;
  ev(g, 'tickle', { n: n.taps });
  if (n.taps >= 3) {
    n.phase = 'in';
    n.t = 0;
    ev(g, 'inhale');
  }
}
/** a click on a house in the air: it pays when it lands */
export function hot(g: Game, i: number) {
  const h = g.houses[i];
  if (!h || !own(i) || h.hot || !flying(g)) return;
  h.hot = true;
  ev(g, 'hot', { i, id: h.id });
}
/** the two change places; one of them may be an empty plot */
export function swap(g: Game, i: number, j: number) {
  if (!flying(g) || g.nose.phase === 'fall' || !canSwap(g, i, j)) return false;
  const h = g.houses[i];
  g.houses[i] = g.houses[j];
  g.houses[j] = h;
  relay(g);
  g.moves++;
  g.stats.swaps++;
  ev(g, 'swap', { i, j });
  return true;
}
/** what the hand has hold of, and which plot is under it. i < 0: nothing */
export function hold(g: Game, i: number, to = -1) {
  g.held = i < 0 ? null : { i, to };
}
export function sneeze(g: Game, dt: number) {
  const n = g.nose;
  if (!n.phase) return;
  n.t += dt;
  if (n.phase === 'in' && n.t >= IN) {
    // whatever was still ringing is rung out
    for (const p of g.pops) pop(g, p.i, p.link, p.by, p.of, p.half);
    for (const c of g.calls) called(g, c.lane, c.by);
    // a sneeze blows away the itch, and whatever flies about
    // in the pepper wood it itches too much for that: his hand waits until the houses are down again
    const stays = g.itch && g.day > 3 ? g.itch : null;
    if (g.itch && !stays) ev(g, 'relief', { i: g.itch.i });
    if (g.stone) ev(g, 'blown', { i: g.stone.i });
    Object.assign(g, { pops: [], calls: [], drops: [], moves: 0, landed: 0, order: [], itch: stays, stone: null });
    Object.assign(n, { phase: 'up', t: 0 });
    g.sneezes++;
    g.houses.forEach((h, i) => {
      if (h && own(i)) h.down = h.shut = 0;
    });
    ev(g, 'choo');
  } else if (n.phase === 'up' && n.t >= UP) {
    n.phase = 'hang';
    n.t = 0;
    ev(g, 'hang');
  } else if (n.phase === 'hang' && n.t >= hangs(g)) {
    // time is up with a house still in the hand: it goes where the hand was pointing
    if (g.held && g.held.to >= 0) swap(g, g.held.i, g.held.to);
    g.held = null;
    n.phase = 'fall';
    n.t = 0;
    // streets come down first, road by road, then everybody else
    const all = [...g.lanes.flatMap((l) => l.at), ...PLOTS.map((_, i) => i)];
    g.order = all.filter((i, k) => own(i) && g.houses[i] && all.indexOf(i) === k);
    ev(g, 'fall', { n: g.order.length });
  } else if (n.phase === 'fall') {
    while (g.landed < g.order.length && n.t >= FALL + g.landed * NOTE) {
      const i = g.order[g.landed++],
        h = g.houses[i]!;
      h.fill = 1;
      if (h.hot) pop(g, i, 1, 'self', 1);
      ev(g, 'landed', { i, id: h.id, n: g.landed, hot: h.hot });
      h.hot = false;
    }
    if (n.t >= FALL + g.order.length * NOTE + 0.25) {
      Object.assign(n, { phase: '', v: 0, taps: 0, at: -9 });
      ev(g, 'down', { streets: fresh(g, 0.05), moves: g.moves });
    }
  }
}
