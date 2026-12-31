// A Nice Quiet Hill: the hand. A click on a card and then on a plot, or a card dragged there, puts a house down; a click on a
// house rings it; while the houses fly they can be dragged. Before anything is let go it says what would come of it.
import * as T from 'three/webgpu';
import { BELL_PLOT, KINDS, STREETS, bridged, lanes, roadTo, titled, type What } from './hill-town.js';
import { spoken, type Figure } from './hill-love.js';
import { FLOOR_BEDS } from './hill-beds.js';
import { bests, netCard, netMove, type Best, type Net } from './hill-net.js';
import { ahead, barred, bedsOf, build, built, canSwap, chain, click, cost, dreamy, firstFly, flying, free, frozen, grab, hangs, hold, hot, ifBuilt, ifMoved, nose, pick, shelf, shop, showMe, sight, soon, storey, swap, today, town, type Game, type Would } from './hill-game.js';
import { BELL, LAST } from './hill-days.js';
import type { Hand } from './hill-town3d.js';
import { toneOf, type Label, type Word } from './hill-tags.js';
import type { Pic } from './hill-posts.js';
import { called, card, moves, open, type Tie } from './hill-tie.js';
import type { HillScene } from './hill-scene.js';

export interface Tag {
  x: number;
  y: number;
  /** what comes of it, best first; gold: a street; big: the one number */ lines: { s: string; gold?: boolean; dull?: boolean; big?: boolean; /** what is counted, or whose face */ ico?: Pic; /** the last to be left out when the box is full: 0 */ rank?: number }[];
}
/** +38 beds, 24 beds less */
export const beds = (n: number) => (n > 0 ? `+${n}` : `−${-n}`) + (Math.abs(n) === 1 ? ' bed' : ' beds');
const some = (n: number) => `${n} ${n === 1 ? 'bed' : 'beds'}`;
const signed = (n: number) => (n > 0 ? `+${n}` : `−${-n}`);
/** seconds in the air with nothing picked up, after which a few houses glow; right away after a lost day */
const IDLE = 4;
const SHUT: Record<What, string> = { wave: 'Waves shut it', bough: 'Fruit shuts it', dream: 'The night shuts it here', snow: 'Snow shuts it', stone: 'Hides from the stones', light: 'Stays dark', mist: 'Mist shuts it' };
const names = (a: string[]) => (a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : (a[0] ?? ''));
/** why a house is shut just now, and what would stay open there */
export function closed(g: Game, i: number) {
  const m = today(g).find((o) => o.on.includes(i));
  if (!m) return g.houses[i]?.shut ? 'He turned over: open again in a moment' : '';
  if (m.what === 'snow') return 'Snow shuts it: it needs an oven or a kettle beside it';
  return `${SHUT[m.what]}: only ${names(m.like.filter((k) => shelf(g).includes(k)).map((k) => KINDS[k].name.toLowerCase()))} stay open`;
}
/** waves shut the mill */
export function shuts(g: Game, i: number, kind: number, would = false) {
  const w = today(g).find((o) => o.on.includes(i))?.what,
    s = { wave: 'waves', bough: 'falling fruit', dream: 'the night', snow: 'snow', stone: 'stones', light: 'nobody', mist: 'mist' }[w ?? 'light'];
  return w ? `${s} ${would ? 'would shut' : w !== 'wave' && w !== 'stone' ? 'shuts' : 'shut'} the ${KINDS[kind].name.toLowerCase()}` : `the ${KINDS[kind].name.toLowerCase()} is shut`;
}
/** what a press would do at a place. There is one answer to that, and the picture shows it before the press asks for it */
export interface Act {
  do: '' | 'grab' | 'nose' | 'bell' | 'ring' | 'dark' | 'shut' | 'scratch' | 'mend' | 'lift' | 'build' | /** worse than what stands there: it wants a second click */ 'ask' | 'full' | 'take' | 'kept';
  /** the plot */ i: number;
  /** the card, and what it costs there */ k: number;
  cost: number;
  /** the houses that ring */ at: number[] | null;
  /** the one that is still dark */ wait: number;
  id: number;
}
const LOVE: Record<What, string> = { wave: 'Loves the waves', bough: 'Loves the fruit', dream: 'Dreams come twice here', snow: 'Warm in the snow', stone: 'Can take a stone', light: 'Shines', mist: 'Loves the mist' };
/** the same line twice becomes one line with a number in front */
const alike = (l: Tag['lines']): Tag['lines'] => {
  const n = new Map<string, number>();
  for (const o of l) n.set(o.s, (n.get(o.s) ?? 0) + 1);
  return l.filter((o, i) => l.findIndex((q) => q.s === o.s) === i).map((o) => ({ ...o, s: n.get(o.s)! > 1 ? `${n.get(o.s)} × ${o.s}${/beds?$/.test(o.s) ? ' each' : ''}` : o.s }));
};
const NOTHING: Act = { do: '', i: -1, k: -1, cost: 0, at: null, wait: -1, id: 0 };
export class HandCtl {
  readonly hand: Hand = { plot: -1, card: -1, arm: -1, ring: null, wait: -1, held: -1, at: new T.Vector3(), near: -1, show: null, glow: [], nums: null };
  /** a card was taken with a click and is in the hand until something is done with it */ armed = false;
  /** what the card in the hand costs just here: the shelf and the hand say the same */ floor: { k: number; c: number } | null = null;
  /** the numbers on the tiles, as they are drawn and as they are pressed */ labels: Label[] = [];
  /** the kinds as small pictures, for the hand */ pics: HTMLImageElement[] = [];
  /** what a press would do just now */ act: Act = NOTHING;
  /** a card on its way from the shelf */ drag: { k: number; x: number; y: number; far: boolean } | null = null;
  /** a flying house that was pressed */ lift: { i: number; x: number; y: number; far: boolean; go: boolean } | null = null;
  tag: Tag | null = null;
  over = 'default';
  x = -1;
  y = -1;
  /** where it was a moment ago */ private px = 0;
  private py = 0;
  /** what every plot would bring with what is in the hand now: null where nothing can come down */ nums: (number | null)[] | null = null;
  private numKey = '';
  /** for every house in the air the best that can be made of it */ best: (Best | null)[] = [];
  private bestKey = '';
  /** the last two days: what every change of places does for a friend at his bridge */ private ties = new Map<number, Tie>();
  /** day 8: what the lights would draw if the hand let go now */ fig: Figure | null = null;
  /** a worse house was clicked once at this place: the next click does it */ private sure: { i: number; k: number } | null = null;
  /** where a house was let go just now: until the hand goes elsewhere nothing is said about what hangs there */ private done = { i: -1, x: 0, y: 0, t: -9 };
  private down = false;
  private last = -1;
  /** a house whose lantern is dark, pressed and not let go yet */ private dim: { i: number; x: number; y: number } | null = null;
  constructor(
    private S: HillScene,
    private ear: (type: string, n?: number) => void,
  ) {}
  /** a card taken with a key */
  take(g: Game, k: number) {
    this.S.touch();
    if (this.kindIn(g) === k && this.armed) return void (this.armed = false);
    pick(g, k);
    this.armed = shelf(g).includes(k);
    this.unpaid = g.coins < cost(g, k);
  }
  card(g: Game, k: number, x: number, y: number) {
    this.S.touch();
    this.x = x;
    this.y = y;
    this.again = this.armed && g.sel === k;
    if (g.sel !== k) pick(g, k);
    this.drag = { k, x, y, far: false };
    this.armed = true;
    this.unpaid = g.coins < cost(g, k);
  }
  /** the card in the hand was pressed once more: that puts it back */ private again = false;
  /** it was taken before there were coins for it, to see what it would bring */ private unpaid = false;
  /** the card in the hand: one that was taken; for the first three houses, as long as there is only one thing to do, the one that is up */
  kindIn(g: Game) {
    if (flying(g) || g.nose.phase || g.state !== 'day' || !shop(g)) return -1;
    return this.drag?.far ? this.drag.k : this.armed || (!g.awake && built(g) < 3) ? g.sel : -1;
  }
  /** what a press at this place does. The number, or the ground, takes the card; a house and its lantern always ring */
  what(g: Game, x: number, y: number): Act {
    const k = this.kindIn(g),
      drag = !!this.drag?.far,
      u = this.S.under(g, x, y, drag, k >= 0 && g.awake),
      a = { ...NOTHING, i: u.plot ?? -1 },
      i = a.i;
    if (u.drop !== undefined) return { ...a, do: 'grab', id: u.drop };
    if (u.nose) return { ...a, do: 'nose' };
    if (i < 0) return a;
    if (i === BELL_PLOT) return drag && !g.stone ? NOTHING : { ...a, do: 'bell' };
    if (flying(g)) return g.houses[i] ? { ...a, do: 'lift' } : a;
    const h = g.houses[i];
    if (u.build || !h) {
      if (k < 0) return { ...a, do: g.state === 'day' && shop(g) ? 'take' : '' };
      const c = h?.kind === k ? storey(g, i) : cost(g, k);
      // a card there are no coins for stays in the hand, and the house under it still rings; its number still says what is missing
      // and so it does where the card would bring nothing: coins are never spent on that by a click that was meant for the lanterns
      const gain = this.nums?.[i] ?? 0,
        rings = g.awake && !!h && !drag && !u.tag && (g.coins < c || !c || gain <= 0) && chain(g, i).at.length > 0;
      if (!rings) {
        const bad = !!c && !!h && g.awake && !!this.risk(g, i, k) && !(this.sure?.i === i && this.sure.k === k);
        return { ...a, do: !c ? 'full' : bad ? 'ask' : 'build', k, cost: c };
      }
    }
    if (!h) return a;
    if (g.itch?.i === i) return { ...a, do: 'scratch' };
    if (h.down) return { ...a, do: 'mend' };
    if (h.shut > 0 || frozen(g, i)) return { ...a, do: 'shut' };
    const c = chain(g, i);
    return c.at.length ? { ...a, do: 'ring', at: c.at } : { ...a, do: 'dark', wait: c.dark };
  }
  /** why a card on a house that stands wants a second click, or '' */
  private risk(g: Game, i: number, k: number) {
    const n = this.nums?.[i] ?? 0;
    return n < 0 ? 'Worse than now: click twice' : g.houses[i]?.kind !== k && netCard(g, i, k).broken.length ? 'It breaks a street: click twice' : n ? '' : g.day === LAST ? 'It ties nobody: click twice' : 'No new beds: click twice';
  }
  /** back to the shelf with it */
  away() {
    const had = this.armed || !!this.drag;
    this.armed = false;
    this.drag = this.sure = null;
    return had;
  }
  press(g: Game, x: number, y: number) {
    this.x = x;
    this.y = y;
    this.down = true;
    const a = this.what(g, x, y);
    this.S.touch();
    if (a.do === 'ask') {
      this.sure = { i: a.i, k: a.k };
      this.last = a.i;
      this.armed = true;
      return;
    }
    if (a.do === 'build' || a.do === 'full') {
      this.last = a.i;
      this.sure = null;
      // it goes back to the shelf in any case: a card nobody could pay for does not wait in the hand until one can
      this.armed = false;
      return void build(g, a.i, a.k);
    }
    // whatever flies by is caught with the other hand
    if (a.do === 'grab') return grab(g, a.id);
    this.armed = false;
    // one click too many at the nose is not the word to come down
    if (a.do === 'nose') return g.nose.phase === 'hang' && g.nose.t < 0.5 ? undefined : nose(g);
    if (a.i < 0) return;
    this.last = a.i;
    if (a.do === 'lift') {
      if (g.nose.phase === 'fall') return;
      this.lift = { i: a.i, x, y, far: false, go: false };
      return this.ear('lift');
    }
    // free ground and nothing in the hand
    if (a.do === 'take') return void g.ev.push({ type: 'take', i: a.i });
    // a dark lantern answers a click, not a hand that begins to sweep there
    if (a.do === 'dark' && g.awake) this.dim = { i: a.i, x, y };
    else if (a.do) click(g, a.i);
  }
  move(g: Game, x: number, y: number) {
    this.x = x;
    this.y = y;
    if (this.dim && Math.hypot(x - this.dim.x, y - this.dim.y) > 14) this.dim = null;
    for (const d of [this.drag, this.lift]) if (d && Math.hypot(x - d.x, y - d.y) > 9) d.far = true;
    // a house comes along at once, but less than a third of a plot is a hand that trembled: it means no other place yet
    if (this.lift && Math.hypot(x - this.lift.x, y - this.lift.y) > this.S.half(g, this.lift.i) * 0.66) this.lift.go = true;
    // at night a sweep of the mouse is enough: whatever dream it passes is caught
    if (g.day === 5 && g.drops.length) {
      const a = this.px,
        b = this.py;
      for (const d of [...g.drops]) {
        if (d.kind !== 'dream' || d.t < 0) continue;
        const p = this.S.dropPx(d),
          dx = x - a,
          dy = y - b,
          u = Math.max(0, Math.min(1, ((p[0] - a) * dx + (p[1] - b) * dy) / (dx * dx + dy * dy || 1)));
        if (Math.hypot(p[0] - a - dx * u, p[1] - b - dy * u) < 40) grab(g, d.id);
      }
    }
    this.px = x;
    this.py = y;
    // held down, the pointer rings what it crosses
    if (!this.down || this.drag || this.lift || flying(g) || g.itch) return;
    const u = this.S.under(g, x, y).plot;
    if (u && u > 0 && u !== this.last && chain(g, u).at.length) {
      this.last = u;
      click(g, u);
    }
  }
  release(g: Game) {
    this.down = false;
    const d = this.drag,
      l = this.lift;
    this.drag = this.lift = null;
    if (d && !d.far && this.again) this.armed = false;
    this.again = false;
    if (this.dim) click(g, this.dim.i);
    this.dim = null;
    if (d?.far) {
      this.armed = false;
      this.drag = d;
      const a = this.what(g, this.x, this.y);
      this.drag = null;
      if (a.do === 'build') build(g, a.i, a.k);
      else if (a.do === 'ask') {
        this.sure = { i: a.i, k: a.k };
        this.armed = true;
      }
      // let go over the bell while a stone flies: that is a ring
      else if (a.do === 'bell') click(g, a.i);
    }
    if (!l) return;
    const to = g.held?.to ?? -1;
    hold(g, -1);
    if (!flying(g)) return;
    if (!l.far) hot(g, l.i);
    else if (to >= 0 && to !== l.i) {
      // a red number wants a second word, as it does for a card
      const k = -1 - l.i;
      if ((this.nums?.[to] ?? 0) < 0 && !(this.sure?.i === to && this.sure.k === k)) {
        this.sure = { i: to, k };
        return void g.ev.push({ type: 'worse', i: to });
      }
      this.sure = null;
      if (swap(g, l.i, to)) this.done = { i: to, x: this.x, y: this.y, t: g.time };
    }
  }
  /** nothing in the hand any more: the pointer has left, or the game rests */
  drop(g: Game) {
    this.down = false;
    this.drag = this.lift = null;
    if (g.held) hold(g, -1);
  }
  /** once for every picture */
  look(g: Game) {
    const h = this.hand,
      was = h.plot,
      /** a press there would build or let go, not ring */ meant = h.card >= 0 || h.held >= 0,
      wasStreets = this.tag?.lines[0]?.gold ?? false;
    this.tag = null;
    this.floor = null;
    h.plot = h.card = h.held = h.near = h.wait = -1;
    h.ring = null;
    this.act = NOTHING;
    // a card goes back when there is nothing it could be put on
    if (this.armed && g.awake && (g.state !== 'day' || !shop(g))) this.armed = false;
    // the coins are there now: whoever wants to buy takes it again
    if (this.armed && this.unpaid && !this.drag && (g.awake || built(g) > 2) && g.coins >= cost(g, g.sel)) this.armed = false;
    h.arm = this.kindIn(g);
    this.over = 'default';
    const hang = g.nose.phase === 'hang';
    // only the first time they fly it shows one house and one plot
    if (!hang || g.moves || !firstFly(g)) h.show = null;
    else h.show ??= showMe(g);
    this.S.ask.i = h.show?.i ?? -1;
    this.fig = null;
    if (hang) {
      const k = `${g.day} ${g.sneezes} ${g.moves}`;
      if (k !== this.bestKey) {
        this.bestKey = k;
        this.best = bests(g);
      }
    }
    this.reach(g);
    // hints that play the game are no help: a few houses glow only for somebody who has lost this day, or does not know where to begin
    h.glow = hang && !h.show && !this.lift && (g.tries > 1 || (!g.moves && g.nose.t > Math.min(IDLE, hangs(g) - 2)))
      ? this.best.flatMap((b) => (b && b.n > 0 ? [b] : [])).sort((a, b) => b.n - a.n).slice(0, 4).map((b) => b.i)
      : [];
    this.can = [];
    // the last day: when the row over the bridge hangs there nobody waits for the clock, down they come and he is tied
    this.set = hang && g.day === LAST && g.moves && g.heads > g.ties.length && !this.lift && !open(g).length ? (this.set >= 0 ? this.set : g.nose.t) : -1;
    if (this.set >= 0 && g.nose.t - this.set > 0.7) nose(g);
    // the last day asks for one thing, and which houses can do it is no secret: those one can see first
    if (hang && g.day === LAST && !this.lift?.far) {
      const all = [...this.ties].map(([k, t]) => ({ i: k >> 6, j: k & 63, ...t, back: +this.S.hidden(g, h, k >> 6) })).filter((o) => roadTo(o.n).includes(o.j) && g.houses[o.i]);
      all.sort((a, b) => a.left - b.left || a.back - b.back || a.i - b.i);
      this.can = all.filter((o, n) => all.findIndex((q) => q.i === o.i) === n).slice(0, 5);
      h.glow = this.can.map((o) => o.i);
    }
    this.count(g);
    h.nums = this.nums;
    this.labels = this.S.number(g, this.nums, g.day > 8, meant ? was : -1, (i) => this.word(g, i));
    const on = this.labels.find((l) => l.i === was),
      num = this.nums?.[was] ?? 0;
    // a number near the pointer whose house one cannot see well: that house shows its outline
    if (h.arm >= 0 && g.awake && !hang)
      h.glow = this.labels
        .map((l) => ({ i: l.i, d: Math.hypot(l.to[0] - this.x, l.to[1] - this.y) }))
        .filter((o) => g.houses[o.i] && o.d < 4 * this.S.half(g, o.i) && this.S.hidden(g, h, o.i))
        .sort((a, b) => a.d - b.d)
        .slice(0, 3)
        .map((o) => o.i);
    h.tone = on ? toneOf(on) : num ? (num > 0 ? 'good' : 'bad') : null;
    if (this.x < 0 || g.state === 'night' || g.state === 'wake' || g.state === 'end') return;
    if (this.lift && g.nose.phase !== 'up' && !hang) this.lift = null;
    if (this.lift?.far && hang) {
      const i = this.lift.i;
      if (!g.held) hold(g, i);
      const u = this.S.under(g, this.x, this.y).plot ?? -1,
        to = this.lift.go && u > 0 && canSwap(g, i, u) ? u : -1;
      hold(g, i, to);
      h.held = i;
      h.plot = to;
      // it hangs right under the pointer, its foot over the slab with the outline
      this.S.over(this.x, this.y + 30, 2.4, h.at);
      this.over = 'grabbing';
      if (to === i) this.at(i, [{ s: 'Back where it was' }]);
      else if (to >= 0 && g.houses[to]?.kind === g.houses[i]!.kind) this.at(to, [{ s: `Two ${KINDS[g.houses[i]!.kind].name.toLowerCase().replace(/y$/, 'ie')}s: nothing changes` }]);
      else if (to >= 0) this.say(g, to, ifMoved(g, i, to), netMove(g, i, to), 'No street here');
    } else {
      const a = (this.act = this.what(g, this.x, this.y)),
        d = this.drag?.far,
        buy = a.do === 'build' || a.do === 'full' || a.do === 'ask';
      h.plot = a.i;
      if (this.sure && (this.sure.k < 0 ? !flying(g) : this.sure.i !== a.i)) this.sure = null;
      if (g.time - this.done.t > 3 || (a.i !== this.done.i && Math.hypot(this.x - this.done.x, this.y - this.done.y) > 12)) this.done.i = -1;
      h.ring = a.at;
      h.wait = a.wait;
      if (!flying(g) && g.state === 'day') h.near = this.S.nearGold(this.x, this.y, d || this.armed ? 130 : 80);
      this.over = d ? 'grabbing' : a.do ? 'pointer' : 'default';
      const i = h.plot;
      if (buy) h.card = a.k;
      if (!i && !g.bell) this.at(0, [{ s: built(g) < 3 ? 'Kept for a bell: first three houses' : `The bell stands here: ${BELL} coins` }]);
      else if (buy) {
        const k = h.card,
          on = g.houses[i];
        if (on?.kind === k) {
          const c = a.cost,
            n = netCard(g, i, k).n;
          if (c) this.floor = { k, c };
          this.at(i, [...(c && n ? [{ s: beds(n), gold: true, big: true, ico: 'bed' as const }] : []), { s: !c ? 'Tall enough' : n ? 'One floor more' : `One floor more: ${FLOOR_BEDS} beds in each new street` }, ...(c ? [{ s: c > g.coins ? `${c - Math.floor(g.coins)} more coins` : `${c} coins`, dull: c > g.coins, ico: 'coin' as const }] : [])]);
        } else {
          const w = ifBuilt(g, i, k),
            short = cost(g, k) - Math.floor(g.coins);
          this.say(g, i, w, netCard(g, i, k), on ? `${KINDS[k].name}, not ${KINDS[on.kind].name.toLowerCase()}` : `${KINDS[k].name}: pays ${w.pays} a ring`, short > 0 ? `${short} more coins` : on ? `${cost(g, k)} coins, and the ${KINDS[on.kind].name.toLowerCase()} goes` : '');
        }
        if (this.sure || a.do === 'ask') this.tag!.lines.push({ s: this.sure ? 'Click again to do it' : this.risk(g, i, k), dull: true, rank: 0 });
      } else if (i > 0 && hang && g.houses[i] && !h.show && this.done.i < 0) {
        // a house in the air says the best that can be made of it, not where
        const n = this.best[i]?.n ?? 0,
          t = g.day === LAST ? [...this.ties].filter(([k]) => k >> 6 === i).map(([, o]) => o).sort((a, b) => a.left - b.left)[0] : undefined;
        if (g.day === LAST) this.at(i, [t ? { s: t.left ? 'Could come one plot from the bridge' : `Could tie ${called(t.n)}`, gold: !t.left, big: !t.left, ico: t.n as Pic } : g.lanes.some((l) => bridged(l) && l.at.includes(i)) ? { s: 'Its street runs over the bridge', gold: true } : { s: 'It ties nobody just now' }]);
        else this.at(i, [n > 0 ? { s: `Could bring ${beds(n)}`, gold: true, big: true, ico: 'bed' } : { s: 'No place gives it new beds' }]);
      } else if (i > 0 && g.houses[i] && g.awake && !flying(g) && !g.itch && a.do !== 'mend' && !(g.day === 5 && g.drops.length)) this.tell(g, i);
    }
    const st = (this.tag as Tag | null)?.lines[0]?.gold ?? false;
    if (h.plot >= 0 && h.plot !== was && (h.card >= 0 || h.held >= 0)) this.ear('over', st && !wasStreets ? 1 : 0);
  }
  /** the kind that would stand on a plot if the hand let go now */
  private kind(g: Game, i: number) {
    const h = this.hand,
      a = h.held;
    if (a >= 0) return (i === h.plot ? g.houses[a] : i === a ? g.houses[h.plot] : g.houses[i])!.kind;
    return i === h.plot && h.card >= 0 ? h.card : g.houses[i]!.kind;
  }
  private at(i: number, lines: Tag['lines']) {
    const a = this.hand.at,
      p = this.hand.held >= 0 ? this.S.local(a.x, a.y + 4.6, a.z) : this.S.topPx(i, 3.4);
    this.tag = { x: p[0], y: p[1], lines };
  }
  /** the number for every plot, while a house or a card is in the hand */
  private count(g: Game) {
    const held = g.nose.phase === 'hang' && this.lift?.far ? this.lift.i : -1,
      k = g.awake ? this.hand.arm : -1;
    if (held < 0 && k < 0) return void (this.nums = null);
    // whoever moves in takes a bed: the numbers are counted anew at once, so that tag and box always say the same
    const key = `${held} ${k} ${g.sneezes} ${g.moves} ${g.ids} ${Math.floor(g.time * 5)} ${g.stats.builds} ${g.folk} ${g.lanes.length}`;
    if (key === this.numKey && this.nums) return;
    this.numKey = key;
    this.nums = g.houses.map((h, i) =>
      !i || !free(g, i) ? null : g.day === LAST ? 2 - (this.tie(g, held, i, k)?.left ?? 2) || null : held >= 0 ? (i === held ? null : netMove(g, held, i).n + this.hers(g, i, held, -1)) : h?.kind === k && !storey(g, i) ? null : netCard(g, i, k).n + this.hers(g, i, -1, k),
    );
  }
  /** the last two days: worked out anew when somebody has changed places */
  private reach(g: Game) {
    if (g.day < LAST - 1 || !g.awake) return void (this.ties.size && this.ties.clear());
    const k = `${g.day} ${g.sneezes} ${g.moves} ${g.ids} ${g.heads} ${g.ties.length} ${g.lanes.length} ${g.stats.builds} ${g.nose.phase}`;
    if (k === this.tieKey) return;
    this.tieKey = k;
    this.ties = moves(g);
  }
  /** the last day, in the air: the houses that can tie somebody, and whom. His face hangs over them */ can: { i: number; n: number }[] = [];
  private tieKey = '';
  /** when in the air the last open bridge got its street */ private set = -1;
  private tie = (g: Game, held: number, i: number, k: number) => (g.day < LAST - 1 || !g.awake ? null : held >= 0 ? (this.ties.get(held * 64 + i) ?? null) : k >= 0 ? card(g, i, k) : null);
  /** what a tag says of a friend. Only on the last day it says nothing else */
  private word(g: Game, i: number): Word | null {
    const t = this.tie(g, this.lift?.far ? this.lift.i : -1, i, this.hand.arm);
    if (!t || (t.left && g.day < LAST)) return null;
    return { s: g.day < LAST ? undefined : t.left ? 'One plot short' : `Ties ${called(t.n)}!`, face: t.n as Pic, gold: !t.left };
  }
  /** day 8: what she would see if this came down there */
  private seen(g: Game, i: number, held: number, k: number) {
    const t = town(g);
    if (held >= 0) [t[held], t[i]] = [t[i], t[held]];
    else if (k >= 0) t[i] = k;
    return sight(g, t, lanes(t));
  }
  /** day 8: how many folk more or less her picture brings then. One number counts both */
  private hers(g: Game, i: number, held: number, k: number) {
    return g.day === 8 && g.awake ? this.seen(g, i, held, k).folk - sight(g).folk : 0;
  }
  /** what would come of it: one number, and under it at most two streets, the best new one and the one that breaks */
  private say(g: Game, i: number, w: Would, n: Net, plain: string, short = '') {
    const a = ahead(g),
      later = a.length > 0,
      m = (later ? a : today(g)).find((o) => o.on.includes(i)),
      nx = later ? undefined : soon(g).find((o) => o.on.includes(i)),
      l: Tag['lines'] = [],
      tie = this.tie(g, this.hand.held, i, this.hand.card);
    // the day before the last the number comes first, and this under it
    const ends: Tag['lines'] = [];
    if (tie && !tie.left) ends.push({ s: `Ties ${called(tie.n)}${g.day < LAST ? ': 20 more beds' : '!'}`, gold: true, big: g.day === LAST, ico: tie.n as Pic, rank: 0 });
    else if (tie) ends.push({ s: 'One plot from the bridge', big: g.day === LAST, ico: tie.n as Pic, rank: 1 });
    if (g.day === LAST) {
      l.push(...ends);
      const s = tie && !tie.left && w.streets.find((o) => bridged(o.l));
      if (s) l.push({ s: `${STREETS[s.l.s].name}, from head to head`, gold: true });
      else if (tie) l.push({ s: `One more house, and ${tie.n === 3 ? 'she' : called(tie.n)} is tied` });
      else l.push({ s: open(g).length ? 'Ties nobody' : plain });
      if (short) l.push({ s: short, dull: /more coins/.test(short), ico: /coins/.test(short) ? 'coin' : undefined });
      return this.at(i, l);
    }
    if (!g.awake) l.push(...w.streets.slice(0, 2).map((o) => ({ s: `${STREETS[o.l.s].name}: a street`, gold: true })));
    else {
      // on day 8 one sum, and right under it the parts it is made of
      const her = this.hers(g, i, this.hand.held, this.hand.card),
        all = n.n + her;
      if (her) {
        l.push({ s: all ? signed(all) : 'As much as now', gold: all > 0, dull: all < 0, big: true });
        // what is lost is red, also beside a gain
        const mixed = n.n * her < 0;
        if (mixed) l.push({ s: beds(n.n), gold: n.n > 0, dull: n.n < 0, ico: 'bed', rank: 0 });
        l.push({ s: `${n.n && !mixed ? `${beds(n.n)}, ` : ''}${signed(her)} folk from her`, gold: her > 0, dull: her < 0, ico: 'folk', rank: 0 });
      } else if (n.n) l.push({ s: beds(n.n), gold: n.n > 0, dull: n.n < 0, big: true, ico: 'bed' });
      l.push(...ends);
      const p = n.made,
        r = n.broken,
        sum = (q: Net['made']) => q.reduce((v, o) => v + o.beds, 0);
      if (p[0]) l.push({ s: `${STREETS[p[0].l.s].name}${p.length > 1 ? ` and ${p.length - 1} more` : ''}: ${some(sum(p))}${dreamy(g, p[0].l) ? ', and dreams' : ''}`, gold: true });
      if (r[0]) l.push({ s: `${r.length > 1 ? `${r.length} streets break` : `${STREETS[r[0].l.s].name} breaks`}: ${some(sum(r))}`, dull: true, rank: 1.2 });
      else if (n.shut) l.push({ s: `${STREETS[n.shut.l.s].name}: ${shuts(g, n.shut.i, this.kind(g, n.shut.i), true)}`, dull: true });
      // a street that has had its guests today is there, but has no bed left
      if (!l.length && w.streets.length) l.push({ s: `${STREETS[w.streets[0].l.s].name} has stood today, no new beds` });
    }
    if (!l.length) l.push({ s: plain });
    // one word on the ground: what the day makes of the house, or what tomorrow will
    if (m && !w.luck && !n.shut) l.push({ s: (later ? 'Tomorrow: ' : '') + SHUT[m.what], dull: true });
    else if (m && w.luck === 3) l.push({ s: (later ? 'Tomorrow: ' : '') + LOVE[m.what], gold: true });
    else if (nx && w.next !== 1) l.push({ s: 'Tomorrow: ' + (w.next ? LOVE : SHUT)[nx.what].toLowerCase(), dull: !w.next });
    if (g.day === 8 && g.state === 'day') {
      const f = (this.fig = this.seen(g, i, this.hand.held, this.hand.card));
      l.push({ s: `She sees ${spoken(f).toLowerCase()}${g.seen.includes(f.name) ? ' again, that brings less' : ''}`, rank: 1.1 });
    }
    if (short) l.push({ s: short, dull: /more coins/.test(short), ico: /coins/.test(short) ? 'coin' : undefined, rank: 1 });
    this.at(i, l);
  }
  /** a house that stands: how full its streets are */
  private tell(g: Game, i: number) {
    const mine = g.lanes.filter((l) => l.at.includes(i)),
      h = g.houses[i]!,
      each = alike(
        mine.map((o) => {
          const b = bedsOf(g, o),
            x = barred(g, o);
          return { s: `${titled(g.lanes, o)}: ${b.in >= b.n ? 'full' : x !== undefined ? shuts(g, x, g.houses[x]!.kind) : `${b.in} of ${some(b.n)}`}`, gold: b.in < b.n && x === undefined, dull: b.in < b.n && x !== undefined };
        }),
      ),
      l = each.slice(0, 3);
    if (each.length > 3) l.push({ s: 'and more' });
    if (!l.length) l.push({ s: `${KINDS[h.kind].name}: no street yet` });
    // the lantern is lit, but its street waits for another one
    const w = this.act.wait;
    if (this.act.do === 'dark' && w !== i && g.houses[w]) l.unshift({ s: `Waits for the ${KINDS[g.houses[w]!.kind].name.toLowerCase()}` });
    // a shut house always says why, and what to do about it
    if (h.shut > 0 || frozen(g, i)) l.unshift({ s: closed(g, i), dull: true });
    this.at(i, l);
  }
}
