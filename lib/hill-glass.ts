// A Nice Quiet Hill: what is written on the glass in front of the picture: numbers that fly up, the word at the thing to click,
// what a plot would give, the ring around the nose, the one big word.
import { BELL_PLOT, KINDS, PLOTS, OWN, STREETS, headOf, roadTo, titled } from './hill-town.js';
import { BELL, DAYS, FRIENDS, LAST } from './hill-days.js';
import { spoken, type Figure } from './hill-love.js';
import { asks, bellGlow, carried } from './hill-asks.js';
import { AGAIN, SECOND, allFull, built, canSneeze, chain, cost, crosses, flying, free, goal, hangs, crowd, headed, hush, lit, loose, lure, others, ready, ringing, ripe, shelf, shop, twoLeft, sight, storey, stuck, today, waits, type Game } from './hill-game.js';
import type { Ev } from './hill-state.js';
import { beds, closed, shuts, type HandCtl, type Tag } from './hill-hand.js';
import { ground } from './hill-beds.js';
import type { Under } from './hill-pick.js';
import { shutIn } from './hill-net.js';
import type { HillScene } from './hill-scene.js';
import { drawLights, stoneMark } from './hill-marks.js';
import { drawTags } from './hill-tags.js';
import type { Ico } from './hill-icons.js';
import { badge, drawPic, drawPosts, type Pic } from './hill-posts.js';

const F = '"Avenir Next Condensed","Avenir Next","Helvetica Neue",Arial,sans-serif',
  GOLD = '#ffd23a',
  INK = '#3a1606',
  LINE = '#4a1c08',
  CREAM = '#fff3d6',
  /** on the cream: what is good, and what is not */ GOOD = '#17642e',
  BAD = '#b3200f',
  YOLK = '#ffc21f',
  RED = '#ffb3a1',
  clamp = (a: number, l: number, h: number) => Math.max(l, Math.min(h, a));
interface Float {
  s: string;
  x: number;
  y: number;
  size: number;
  col: string;
  life: number;
  t: number;
  /** the coins of one ring, added up */ run: boolean;
  /** what is counted */ ico?: Ico;
}
/** what a few folk more would bring: only what is really to be had tonight */
const next = (g: Game) => {
  const l = lure(g);
  return l ? `${l.more} more: ${l.what}` : '';
};
const S0 = (a: readonly [number, number, ...unknown[]], b: readonly [number, number, ...unknown[]]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
export class Glass {
  private c: CanvasRenderingContext2D;
  private W = 1;
  private H = 1;
  private px = 1;
  private floats: Float[] = [];
  private big: { s: string; sub: string; t: number; life: number; low: boolean } | null = null;
  private hello = 0;
  /** the house whose box is open: what stands in it is not said a second time */ private told = -1;
  /** what the two of them say, once each time something great happens; and who has rung last */
  private talk: { who: 'dora' | 'enzo'; s: string; t: number; life: number }[] = [];
  private said = new Set<string>();
  private by = '';
  /** the last day: the houses a face hangs over */ faces: number[] = [];
  /** the friend just tied, and since when */ private tied: { n: number; t: number } | null = null;

  /** what has been done once needs no word any more */
  readonly seen = { rung: 0, street: 0, choo: 0, moved: 0, hot: 0, itch: 0, fish: 0, nose: 0, full: 0, floor: 0, dream: 0, stone: 0 };
  /** day 8: what the lights draw now, and how often it was looked up */ private fig: Figure | null = null;
  private figN = 0;
  /** what she has just seen */ private her: { name: string; folk: number; again: boolean } | null = null;
  constructor(
    private cv: HTMLCanvasElement,
    private S: HillScene,
  ) {
    this.c = cv.getContext('2d')!;
  }
  resize(w: number, h: number) {
    this.px = Math.min(2, window.devicePixelRatio || 1);
    this.W = w;
    this.H = h;
    this.cv.width = w * this.px;
    this.cv.height = h * this.px;
  }
  private rr(x: number, y: number, w: number, h: number, r: number, fill: string) {
    this.c.beginPath();
    this.c.roundRect(x, y, w, h, r);
    this.c.fillStyle = fill;
    this.c.fill();
  }
  /** a piece of enamel: a colour with one sure brown line round it */
  private plate(x: number, y: number, w: number, h: number, r: number, fill = CREAM) {
    this.rr(x, y, w, h, r, fill);
    this.c.lineWidth = 3;
    this.c.strokeStyle = LINE;
    this.c.stroke();
  }
  /** a pointed end on a plate, open towards it */
  private tip(a: number[], b: number[], to: number[], fill: string) {
    const c = this.c;
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(to[0], to[1]);
    c.lineTo(b[0], b[1]);
    c.fillStyle = fill;
    c.fill();
    c.lineWidth = 3;
    c.lineJoin = 'round';
    c.strokeStyle = LINE;
    c.stroke();
  }
  /** the shelf stands on the left */ private cards = false;
  /** the words that stand over the town just now, for the check that counts them */ words: string[] = [];
  private strong(s: string, x: number, y: number, size: number, col: string, side: CanvasTextAlign = 'center') {
    const c = this.c;
    c.font = `800 ${size}px ${F}`;
    c.textAlign = side;
    c.lineJoin = 'round';
    c.lineWidth = Math.max(5, size * 0.24);
    c.strokeStyle = LINE;
    c.strokeText(s, x, y);
    c.fillStyle = col;
    c.fillText(s, x, y);
  }
  /** where the gold word stands */ private box: number[] | null = null;
  /** all boxes of this moment, those of the page first: no two of them lie over each other */ boxes: number[][] = [];
  /** a place for one more, as near as can be to where it would like to stand; null if there is none. It is taken from then on */
  private seat(x: number, y: number, w: number, h: number, far = 150): [number, number] | null {
    const lo = this.cards ? 212 : 8;
    let b: [number, number] | null = null,
      bd = 1e9;
    for (let dy = -far; dy <= far; dy += 10)
      for (let dx = -far * 2; dx <= far * 2; dx += 20) {
        const d = Math.abs(dy) * (dy > 0 ? 1.6 : 1) + Math.abs(dx) * 0.8;
        if (d >= bd) continue;
        const X = clamp(x, lo, this.W - w - 8) + dx,
          Y = clamp(y, 8, this.H - h - 8) + dy;
        if (X < lo || X + w > this.W - 8 || Y < 8 || Y + h > this.H - 8) continue;
        if (this.boxes.some((q) => X < q[0] + q[2] + 4 && X + w > q[0] - 4 && Y < q[1] + q[3] + 4 && Y + h > q[1] - 4)) continue;
        b = [X, Y];
        bd = d;
      }
    if (b) this.boxes.push([...b, w, h]);
    return b;
  }
  /** a gold word with an arrow at the thing to click */
  private tag(s: string, x: number, y: number, now: number, free = false) {
    const c = this.c;
    c.font = `800 23px ${F}`;
    const w = c.measureText(s).width + 28;
    // never over the cards, another box or, while a stone flies, the bell; the arrow keeps pointing at the thing
    const b = this.S.plotPx(0, 2.6);
    if (free) this.boxes.push([b[0] - 58, b[1] - 66, 116, 140]);
    const q = this.seat(x - w / 2, y - 52, w, 38);
    if (free) this.boxes.splice(this.boxes.findIndex((o) => o[2] === 116 && o[3] === 140), 1);
    if (!q) return void (this.box = null);
    const hop = Math.abs(Math.sin(now * 5)) * 5,
      e = clamp(x, q[0] + 20, q[0] + w - 20),
      low = y > q[1] + 19;
    this.words.push(s);
    this.box = [q[0], q[1] - 6, w, 54];
    this.plate(q[0], q[1], w, 38, 12, YOLK);
    if (low) this.tip([e - 10, q[1] + 37], [e + 10, q[1] + 37], [e + clamp(x - e, -40, 40), Math.min(y, q[1] + 58) - hop], YOLK);
    else this.tip([e - 10, q[1] + 1], [e + 10, q[1] + 1], [e + clamp(x - e, -40, 40), q[1] - 15 + hop], YOLK);
    c.fillStyle = INK;
    c.textAlign = 'center';
    c.fillText(s, q[0] + w / 2, q[1] + 27);
  }
  /** the same beside the bell, which stands at the back under the bar: nothing may lie over it */
  private beside(s: string, p: readonly [number, number, ...unknown[]], now: number) {
    const c = this.c;
    c.font = `800 23px ${F}`;
    const w = c.measureText(s).width + 28,
      x = p[0] + 46 + Math.abs(Math.sin(now * 5)) * 7,
      y = Math.max(p[1], 60);
    // where the bar or a number is in the way, a little lower
    const q = this.seat(p[0] + 59, y - 19, w, 38);
    if (!q) return void (this.box = null);
    const m = clamp(y, q[1] + 12, q[1] + 26),
      hop = x - p[0] - 46;
    this.box = [q[0] - 7, q[1] - 5, w + 14, 48];
    this.words.push(s);
    this.plate(q[0], q[1], w, 38, 12, YOLK);
    if (q[0] > p[0] + 20) this.tip([q[0] + 1, m - 10], [q[0] + 1, m + 10], [q[0] - 20 + hop, m], YOLK);
    c.fillStyle = INK;
    c.textAlign = 'center';
    c.fillText(s, q[0] + w / 2, q[1] + 27);
  }
  /** the town walks: one label at a time */ private alone = false;
  float(s: string, p: readonly [number, number, ...unknown[]], size: number, col = GOLD, life = 0.9, run = false, ico?: Ico) {
    // the same words again move the ones that are there
    const same = this.floats.findIndex((f) => f.s === s && Math.hypot(f.x - p[0], f.y - p[1]) < 60 && !/^\+/.test(s));
    if (same >= 0) this.floats.splice(same, 1);
    // over a town that walks one label at a time: the newest, and the coins of one ring run up in one number
    if (this.alone) {
      const l = this.floats[0];
      // what Enzo does by himself waits for nobody, and interrupts nobody
      if (l && /^Enzo/.test(s) && l.t < l.life * 0.7) return;
      if (run && l?.run && l.t < 0.6) s = '+' + (+l.s + +s);
      this.floats.length = 0;
    }
    this.floats.push({ s, x: p[0], y: p[1], size, col, life, t: 0, run, ico });
    if (this.floats.length > 50) this.floats.shift();
  }
  /** the one place for big words is the lower right corner, clear of the town; low: under his nose, while the cards are away */
  say(s: string, sub = '', life = 1.6, low = false) {
    this.big = { s, sub, t: 0, life, low };
  }
  /** Dora and Enzo, each once: a short line over the head of the one who says it */
  private chat(key: string, dora: string, enzo: string, life = 2.4) {
    if (this.said.has(key)) return;
    this.said.add(key);
    // one after the other
    const each = life * 0.72;
    this.talk = [{ who: 'dora', s: dora, t: 0, life: each }, { who: 'enzo', s: enzo, t: -each, life: each }];
  }
  private chats(dt: number) {
    const c = this.c;
    for (const q of this.talk) {
      q.t += dt;
      if (q.t < 0 || q.t > q.life) continue;
      const p = this.S.above(q.who);
      if (!p[2]) continue;
      const k = Math.min(1, 0.5 + q.t * 5),
        name = q.who === 'dora' ? 'Dora' : 'Enzo';
      c.font = `800 ${19 * k}px ${F}`;
      const a = c.measureText(name + '  ').width,
        w = a + c.measureText(q.s).width + 22,
        o = this.seat(p[0] - w / 2, p[1] - 39, w, 31, 120);
      if (!o) continue;
      const x = o[0] + w / 2,
        y = o[1] + 31;
      this.words.push(q.s);
      c.globalAlpha = clamp((q.life - q.t) * 4, 0, 1);
      this.plate(x - w / 2, y - 31, w, 31, 11, '#fffaf0');
      const e = clamp(p[0], x - w / 2 + 16, x + w / 2 - 16);
      this.tip([e - 7, y - 1], [e + 7, y - 1], [e, y + 9], '#fffaf0');
      c.textAlign = 'left';
      c.fillStyle = '#a3311d';
      c.fillText(name, x - w / 2 + 11, y - 9);
      c.fillStyle = INK;
      c.fillText(q.s, x - w / 2 + 11 + a, y - 9);
      c.globalAlpha = 1;
    }
    this.talk = this.talk.filter((q) => q.t < q.life);
  }
  /** words that go over into another line */
  private lines(s: string, w: number) {
    const out = [''];
    for (const q of s.split(' ')) {
      const n = (out[out.length - 1] + ' ' + q).trim();
      if (this.c.measureText(n).width > w && out[out.length - 1]) out.push(q);
      else out[out.length - 1] = n;
    }
    return out;
  }
  on(e: Ev, g: Game) {
    const S = this.S,
      see = this.seen;
    switch (e.type) {
      case 'pop':
        if (e.by === 'you') see.rung++;
        if (e.by !== 'enzo') this.float('+' + e.n, S.topPx(e.i, 1.1), 22 + Math.min(20, e.link * 3), GOLD, 0.8, true, 'coin');
        break;
      case 'ring':
        if (e.lanes) see.street++;
        break;
      case 'true':
        if (!e.n) {
          // never "shut" and new beds in one breath
          const x = g.awake ? shutIn(g, ground(g, today(g)), { s: e.s, at: e.at }) : -1;
          this.say(titled(g.lanes, { s: e.s, at: e.at }), !g.awake ? 'Three houses in a row' : x >= 0 ? `${shuts(g, x, g.houses[x]!.kind).replace(/^./, (q) => q.toUpperCase())}: no beds today` : `${e.beds} new ${e.beds === 1 ? 'bed' : 'beds'}${e.first ? `. ${STREETS[e.s].line}` : ''}`, e.first ? 2.6 : 1.5);
        }
        break;
      case 'folk':
        if (g.state === 'day' && e.i >= 0) this.float(`${this.by === 'enzo' ? 'Enzo: ' : ''}+${e.n} folk`, S.plotPx(Math.min(e.i, OWN - 1), 0.4), 21, '#fff', 1.1, false, 'folk');
        break;
      case 'lane':
        // the words name whoever rang it
        this.by = e.by;
        break;
      case 'take':
        this.float('Take a card first', S.plotPx(e.i, 0.6), 24, '#fff', 1.2);
        break;
      case 'walk':
        this.chat('walk', 'A quiet hill, they said', 'It walks! Ring it again!', 3.2);
        break;
      case 'dawn':
        if (e.day === 3) this.chat('sea', 'The sea! Hold your roofs', 'I can swim. I think', 3);
        break;
      case 'floor':
        see.floor++;
        this.float(e.beds ? beds(e.beds) : 'Taller!', S.topPx(e.i, 2.4), 24, '#fff', 1, false, e.beds ? 'bed' : undefined);
        break;
      case 'poor':
        if (e.bell) this.float(`${e.short} more`, S.plotPx(0, 2), 26, '#fff');
        else if (e.i !== undefined) this.float(`${e.short} more coins`, S.plotPx(e.i, 1), 26, '#fff');
        break;
      case 'tickle':
        see.nose++;
        this.float(['Ah', 'Aah', 'Aaah'][e.n - 1], [S.nosePx()[0] - 250 + e.n * 45, S.nosePx()[1] + 10], 34 + e.n * 14, '#fff', 0.8);
        break;
      case 'choo':
        see.choo++;
        this.say('ACHOO!', '', 1, true);
        this.chat('choo', 'My roofs!', 'Again! Again!');
        break;
      case 'worse':
        this.float('Worse than now: once more to do it', S.plotPx(e.i, 1), 22, RED, 1.8);
        break;
      case 'swap':
        see.moved++;
        break;
      case 'quick':
        this.float(e.by === 'enzo' ? 'Enzo was quicker' : 'Just rung', S.topPx(e.i, 1.6), 20, '#fff', 0.8);
        break;
      case 'dark': {
        const h = g.houses[e.at];
        // at the lantern that swings, not somewhere else
        if (h && this.told !== e.i) this.float('Not lit yet', S.topPx(e.at, 1.6), 20, '#fff', 0.9);
        break;
      }
      case 'thunk': {
        const h = g.houses[e.i];
        if (h && this.told !== e.i) this.float(closed(g, e.i) || `${KINDS[h.kind].name} is shut`, S.topPx(e.i, 1.6), 22, '#fff', 2);
        break;
      }
      case 'filled':
        // the first one that fills is told in full, the others in one word
        if (!see.full++ && g.day < LAST) this.say(`${titled(g.lanes, { s: e.s, at: e.at })} is full`, 'New beds come with a new street or one floor more', 3.4);
        else this.float('Full', S.topPx(e.at[1], 2.2), 24, '#fff', 1.1);
        break;
      case 'sniff': {
        const p = S.nosePx();
        this.float('Not yet: the ring must be full', [p[0], p[1] - 52], 24, '#fff', 1.1);
        break;
      }
      case 'relief':
        this.say('Itch gone', 'The sneeze blew it away', 1.6);
        break;
      case 'blown':
        this.say('Blown away!', 'A sneeze beats a stone', 1.8);
        break;
      case 'tens':
        if (!e.n) this.say(DAYS[g.day].foe && g.day !== 8 ? `${crowd(g) > goal(g) ? 'More than' : 'As many as'} ${DAYS[g.day].foe.replace('The ', 'the ')}!` : 'Enough!', next(g), 3);
        else {
          const two = e.more === SECOND && twoLeft(g),
            look = e.more === AGAIN && others(g);
          this.say(two ? 'A second present!' : look ? 'Other presents!' : `${e.more} more than it takes`, two ? 'Pick two tonight' : look ? 'Tonight you may swap the three once' : '', 2.2);
          this.float('+' + e.coins, S.plotPx(0, 5), 36, GOLD, 0.9, false, 'coin');
        }
        break;
      case 'hot':
        see.hot++;
        this.float('Pays when it lands', S.topPx(e.i, 0), 22, GOLD, 0.9);
        break;
      case 'scratch':
        this.float(['Mm', 'Mmm', 'Oh', 'Ohh', 'Yes', 'YES'][Math.min(5, e.n - 1)], S.topPx(e.i, 1.6), 22 + e.n * 4, '#fff', 0.6);
        break;
      case 'bliss':
        see.itch++;
        this.say('Aaahhh', '', 1.3);
        break;
      case 'slam':
        this.say('Swat!', e.hit.length > 1 ? 'Put each one up again: 3 clicks' : e.hit.length ? 'Put it up again: 3 clicks' : 'His hand came down beside the house', 1.8);
        break;
      case 'grab':
        if (e.d.kind === 'dream') {
          see.dream++;
          this.float(e.sweet ? 'Sweet dreams: +3 folk' : '+1', S.dropPx(e.d), e.sweet ? 32 : 24 + Math.min(12, e.sweep * 2), e.sweet ? GOLD : '#fff', e.sweet ? 1.4 : 0.8);
          break;
        }
        see.fish++;
        this.float('+' + e.n, S.dropPx(e.d), 34);
        break;
      case 'grump':
        this.say('Too loud!', 'He turns over, and every dream in the air bursts', 2.2);
        break;
      case 'throw':
        this.chat('throw', 'Heads down!', 'Not my bell!', 2);
        // the words stand at the stone, where one looks: see guide()
        break;
      case 'crash':
        if (e.hit.length) this.say('Too late!', 'Put it up again: 3 clicks', 1.8);
        else this.float(`The ${KINDS[g.houses[e.i]!.kind].name.toLowerCase()} holds it`, S.topPx(e.i, 1.6), 24, '#fff', 1.6);
        break;
      case 'friend':
        if (g.day === LAST && e.n < 3) this.say(FRIENDS[e.n], 'walks along', 2.2);
        break;
      case 'tied':
        this.tied = { n: e.n, t: 0 };
        break;
      case 'look':
        this.her = { name: spoken({ name: e.name, like: e.like }), folk: e.folk, again: e.again };
        break;
      case 'stay':
        this.float(`${e.more} more first`, S.plotPx(0, 6), 28, '#fff', 1.3);
        break;
      case 'early':
        this.float('Too early', S.plotPx(0, 6), 28, '#fff');
        break;
      case 'header':
        see.stone++;
        this.say('Bonk!', `${e.folk} more folk for you`, 1.5);
        this.float('+' + e.n, S.plotPx(e.i, 4), 40);
        break;
      case 'join':
        this.say(`${e.n} folk move in`, g.day === 8 ? 'She sends them over with a wave' : DAYS[g.day].foe ? 'They come over from the other head' : 'Word gets round how well one sleeps here', 3);
        break;
    }
  }

  /** the one thing to say just now, or nothing */
  private guide(g: Game, now: number, hand: HandCtl) {
    const S = this.S,
      see = this.seen,
      n = built(g),
      // above the thing it speaks of; where there is no room for that, beside it
      // u: what a press on the word itself does, which is what the word says
      put = (s: string, p: readonly [number, number, ...unknown[]], up = 6, u: Under | null = null) => {
        if (p[1] - up < 100 && p[0] < this.W * 0.62) this.beside(s, p, now);
        else this.tag(s, p[0], p[1] - up, now, !!g.stone);
        if (u) S.word.u = u;
        S.word.at = u ? this.box : null;
      },
      bell = (s: string) => {
        this.beside(s, S.plotPx(0, 2.6), now);
        Object.assign(S.word, { at: this.box, u: { plot: BELL_PLOT } });
      };
    const left = `Again: ${3 - g.nose.taps} more`,
      nose = [S.nosePx()[0], S.nosePx()[1] - 44] as const;
    S.word.at = null;
    this.cards = g.state === 'day' && !g.nose.phase;
    if (g.state === 'meet') {
      // below the goal, or two short of a present, nobody is told to end the day: the bar says what is missing
      if (g.won === null && g.stateT > 0.8 && !waits(g) && !ringing(g)) bell('Ring the bell: say hello');
      return;
    }
    if (g.state !== 'day') return;
    if (!g.bell && n < 3) {
      if (g.coins < cost(g, g.sel)) {
        const j = [14, 13, 15].find((q) => ready(g, q));
        if (j) put('Click a house: it pays', S.topPx(j, 1.9), 6, { plot: j });
        return;
      }
      if (hand.hand.plot > 0) return;
      const i = [14, 13, 15].find((j) => free(g, j) && !g.houses[j]);
      if (i) put([`Click: put a ${KINDS[g.sel].name.toLowerCase()} here`, `Now a ${KINDS[g.sel].name.toLowerCase()} beside it`, `And a ${KINDS[g.sel].name.toLowerCase()}`][n], S.plotPx(i, 0.6), 6, { plot: i });
      return;
    }
    if (!g.bell && g.coins >= BELL) return put('Click: the bell goes here', S.plotPx(0, 4.4), 6, { plot: BELL_PLOT });
    // the coins for the first three houses are single houses: the first street is a new thing, and it is said until it has been rung twice
    if (!g.awake && (see.rung < 3 || (!g.bell && g.lanes.length > 0 && see.street < 2))) {
      // a street rings as one: it is only pointed at when every lantern on it is lit
      const i = [14, 13, 15].find((j) => chain(g, j).at.length);
      if (i) put(g.lanes.length ? 'All lanterns lit: click the street' : 'Click a house to ring it', S.topPx(i, 1.9), 6, { plot: i });
      return;
    }
    if (g.bell && !g.awake) return bell('Ring the bell!');
    if (hush(g)) return g.headT <= 0 ? bell('Ring the bell: from head to head') : undefined;
    // a promise: while it stands there the bell heads the stone
    if (g.stone) return put(headed(g) ? 'Now! Ring the bell' : `${g.stone.big ? 'A big stone' : 'A stone'}! Ring the bell when this ring is gold`, S.topPx(g.stone.i, 1.9), 6, { plot: BELL_PLOT });
    if (g.itch && !g.nose.phase) return put(g.itch.n ? 'More!' : `It itches here: click ${g.itch.need} times`, S.topPx(g.itch.i, 1.4), 6, { plot: g.itch.i });
    const flat = g.houses.findIndex((h) => h?.down);
    if (flat > 0 && !g.nose.phase) return put(`Click to put it up: ${g.houses[flat]!.down}`, S.plotPx(flat, 1.6), 6, { plot: flat });
    if (g.day === 5 && !g.dreams && g.drops.length) {
      const d = g.drops.find((o) => o.t > 0.5 && o.life - o.t > 1);
      if (d) return put('A dream! Sweep the mouse through it', S.dropPx(d), 34);
    }
    if (g.nose.phase === 'hang') {
      const show = hand.hand.show;
      if (show) {
        // up they go; then one house, then one plot
        if (g.nose.t < 0.5) return;
        if (!g.held) return put('Take this house and hold it', S.topPx(show.i, 0.4));
        const q = S.plotPx(g.held.i === show.i ? show.j : show.i);
        if (g.held.i === show.i && g.held.to !== show.j) put('Let go here: a new street', q);
        else if (g.held.to === show.j) this.strong('Let go!', q[0] + 70, q[1] + 34, 30, GOLD, 'left');
        return;
      }
      if (!see.moved && !g.held && g.day < LAST) {
        // the one nearest to the eye
        const i = g.houses.reduce((b, h, j) => (h && j > 0 && j < OWN && (b < 0 || S.topPx(j)[1] > S.topPx(b)[1]) ? j : b), -1);
        if (i > 0) put('Drag a house: a new street has new beds', S.topPx(i, 1.2));
      }
      return;
    }
    // the last day: nothing is built any more. How houses are moved is said until it has been done once
    if (g.day === LAST && !g.sneezes && g.heads > 0 && canSneeze(g)) return put(g.nose.taps ? left : 'Tickle the nose, then drag houses into a row', nose, 6, { nose: true });
    // one word at a time: while the corner says something the nose waits for it
    if (this.big && !this.big.low && this.big.t < Math.min(3, this.big.life) && !g.nose.taps) return;
    const none = allFull(g);
    if (canSneeze(g) && (see.choo < 2 || g.nose.taps || stuck(g))) {
      return put(g.nose.taps ? left : none && g.lanes.length ? 'No bed is free: tickle the nose, 3 clicks' : stuck(g) && g.lanes.length ? 'The rest is shut: tickle the nose, 3 clicks' : 'Tickle the nose: 3 clicks', nose, 6, { nose: true });
    }
    // coins, no free ground and full streets: a floor makes beds, and that has to be said once
    if (none && this.cards && shop(g) && see.floor < 1 && g.day > 1 && hand.hand.card < 0 && !hand.tag) {
      const i = g.houses.findIndex((h, j) => h && j > 0 && shelf(g).includes(h.kind) && storey(g, j) > 0 && storey(g, j) <= g.coins && cost(g, h.kind) <= g.coins && g.lanes.some((l) => l.at.includes(j)));
      if (i > 0) return put(`Drag a ${KINDS[g.houses[i]!.kind].name.toLowerCase()} card here: one floor more`, S.topPx(i, 1.9));
    }
    if (!see.fish && g.drops[0]) {
      const p = S.dropPx(g.drops[0]);
      // never over what the mouse is told about a house
      if (p[0] > this.W / 2 + 300 && p[1] > 150 && !hand.tag) return put('Catch it!', p, 40, { drop: g.drops[0].id });
    }
  }
  /** day 8: every house that shines, and the lines between those that hang together */
  private lights(g: Game, now: number, hand: HandCtl) {
    const c = this.c,
      S = this.S,
      t = S.her.t,
      her = S.her.on;
    if (this.figN++ % 6 === 0 && !her) this.fig = sight(g);
    const f = her ? this.fig : (hand.fig ?? this.fig);
    if (!f || g.nose.phase === 'up' || g.nose.phase === 'fall') return;
    drawLights(c, S, now, f, her ? t : -1, !!hand.fig);
    if (her && this.her) {
      const u = t - 1.25 - f.on.length * 0.09;
      if (u > 0) {
        const z = Math.min(1, 0.6 + u * 4);
        this.strong(this.her.again ? `${this.her.name} again` : this.her.name, this.W / 2, 128, 72 * z, '#fff');
        if (u > 0.5) this.strong(`+${this.her.folk} folk`, this.W / 2, 184, 40 * Math.min(1, 0.6 + (u - 0.5) * 4), GOLD);
        if (u > 1 && this.her.again) this.strong('Another picture brings more', this.W / 2, 222, 24, '#fff');
      }
    }
  }
  /** the end of the road: hardly a word while she gets up, and in the evening the names of the streets, one after another */
  private finish(g: Game, dt: number, now: number) {
    const c = this.c,
      { W, H } = this,
      { t, veil } = this.S.gran.X;
    this.big = null;
    for (const f of this.floats) f.t += dt;
    this.floats = [];
    if (veil > 0.01) {
      c.fillStyle = `rgba(20,17,18,${veil})`;
      c.fillRect(0, 0, W, H);
    }
    const word = (s: string, a: number, z: number, size: number, y: number) => {
      const u = clamp(Math.min((t - a) * 1.4, (z - t) * 1.4), 0, 1);
      if (!u) return;
      c.globalAlpha = u;
      this.strong(s, W / 2, y, size, '#fff');
      c.globalAlpha = 1;
    };
    word('Somebody answers', 12.6, 16.2, 40, H - 64);
    word('The Grandmother', 42.4, 45.4, 84, H - 70);
    word('A nice quiet hill', 68.6, 72.6, 76, 120);
    if (t < 72.5) return;
    // names rise from the streets like smoke
    const l = g.lanes;
    if (!l.length) return;
    const beat = 2.1,
      n = Math.floor((t - 72.5) / beat);
    for (let k = Math.max(0, n - 1); k <= n; k++) {
      const s = l[k % l.length],
        u = (t - 72.5 - k * beat) / (beat * 1.25),
        a = this.S.topPx(s.at[1], 1.4);
      c.globalAlpha = clamp(Math.min(u * 6, (1 - u) * 3), 0, 1);
      this.strong(titled(l, s), clamp(a[0], 150, W - 150), a[1] - 14 - u * 56, 25, '#ffe2a6');
      c.globalAlpha = 1;
    }
    void now;
  }
  draw(g: Game, dt: number, now: number, hand: HandCtl, on: boolean) {
    const c = this.c,
      { W, H } = this;
    c.setTransform(this.px, 0, 0, this.px, 0, 0);
    c.clearRect(0, 0, W, H);
    this.words.length = 0;
    this.boxes = this.S.solid.at.map((b) => [...b]);
    if (!on) return;
    if (g.state === 'end') return this.finish(g, dt, now);
    if (g.day === 8 && (g.state === 'day' || this.S.her.on)) this.lights(g, now, hand);
    if (this.S.her.hail >= 0) {
      const u = this.S.her.hail;
      if (u > 0.5) this.strong('The lady from the next valley is here too', W / 2, H - 70, 44 * Math.min(1, 0.7 + (u - 0.5) * 3), '#fff');
      this.chat('hail', 'There she is', 'His ears are red', 3);
      return;
    }
    if (this.S.her.on) {
      const u = this.S.her.peek,
        b = [W * 0.7 - 175, 98, 350, 56];
      // the line of the day goes first
      if (u >= 0 && !this.boxes.some((o) => o[0] < b[0] + b[2] && o[0] + o[2] > b[0] && o[1] < b[1] + b[3] && o[1] + o[3] > b[1])) {
        this.strong('She is looking!', W * 0.7, 142, 54 * Math.min(1, 0.6 + u * 4), '#fff');
        this.boxes.push(b);
      }
      return void (this.talk = []);
    }
    // nothing lies flat any more: then nobody is asked to put it up
    if (this.big && /^Put /.test(this.big.sub) && !g.houses.some((h) => h?.down)) this.big = null;
    const wide = this.S.K.wide > 0.2;
    // his nose fills up: when the ring is closed he can sneeze
    if (g.awake && g.state === 'day' && !g.nose.phase && !hush(g)) {
      const p = this.S.nosePx(),
        // closed only when he really can: until then a gap stays that one can see
        q = canSneeze(g) ? 1 : clamp((g.nose.v / ripe(g)) * 0.9, 0, 0.9);
      if (q > 0.02 && p[2]) {
        c.lineCap = 'round';
        c.lineWidth = 9;
        c.strokeStyle = '#4a1c0880';
        c.beginPath();
        c.arc(p[0], p[1], 40, 0, 7);
        c.stroke();
        c.strokeStyle = q >= 1 ? YOLK : '#ffffffd8';
        c.lineWidth = q >= 1 ? 8 + Math.sin(now * 9) * 3 : 5;
        c.beginPath();
        c.arc(p[0], p[1], 40, -1.571, -1.571 + 6.283 * q);
        c.stroke();
      }
    }
    // how long they still hang in the air
    if (g.nose.phase === 'hang') {
      const u = 1 - g.nose.t / hangs(g),
        w = 260,
        // on the last day the middle belongs to the line that says who is still to be tied
        x = g.day === LAST ? 226 : W / 2 - w / 2;
      this.boxes.push([x - 4, 83, w + 8, 20]);
      this.plate(x - 4, 83, w + 8, 20, 10);
      this.rr(x, 88, Math.max(10, w * u), 10, 5, u < 0.3 ? '#d9261a' : YOLK);
      if (g.nose.t > 1.2 && !hand.hand.show && hand.hand.held < 0) {
        const p = this.S.nosePx();
        this.strong('Click the nose: down now', p[0] - 56, p[1] + 8, 22, '#fff', 'right');
        this.boxes.push([p[0] - 296, p[1] - 14, 242, 30]);
      }
    }
    if (g.day === 5 && g.state === 'day' && !g.nose.phase) {
      const p = this.S.nosePx(),
        loud = g.noise > 0.55;
      if (loud) this.strong('Ssh! Too much noise', p[0] - 60, p[1] + 6, 26, GOLD, 'right');
      else for (let i = 0; i < 3; i++) {
        const u = (now * 0.32 + i / 3) % 1;
        c.globalAlpha = Math.min(1, u * 5) * (1 - u);
        this.strong('z', p[0] + 58 + u * 60, p[1] - 10 - u * 84, 20 + u * 22, '#fff');
        c.globalAlpha = 1;
      }
    }
    // the last two days: who waits at which bridge
    const posts = this.S.posts(g),
      late = g.day === LAST;
    if (g.state === 'day' && !wide) {
      drawPosts(c, late || hand.nums ? posts : posts.map((p) => ({ ...p, rings: [], row: [] })), !late, now);
      for (const p of posts) this.boxes.push(badge(p, !late));
    }
    this.faces = [];
    for (const { i, n } of hand.can) {
      const p = this.S.topPx(i, 0.9),
        q = this.seat(p[0] - 17, p[1] - 30, 34, 34, 24);
      if (!q) continue;
      drawPic(c, n as Pic, q[0] + 17, q[1] + 17 + Math.sin(now * 4 + i) * 2, 29);
      this.faces.push(i);
    }
    if (this.tied && (this.tied.t += dt) < 1.8) {
      const { n, t } = this.tied,
        a = S0(this.S.plotPx(roadTo(n)[1], 2), this.S.plotPx(headOf(n)[0], 2)),
        z = Math.min(1, 0.5 + t * 4),
        q = this.seat(clamp(a[0], 330, W - 130) - 120, clamp(a[1], 190, H - 90) - 60, 240, 74);
      if (q) this.strong('Tied!', q[0] + 120, q[1] + 60, 72 * z, GOLD);
    }
    const plot = hand.hand.plot;
    if (hand.nums) drawTags(c, hand.labels, plot, plot > 0 && (!g.houses[plot] || flying(g)) ? this.S.ring(plot) : null, flying(g), hand.hand.tone ?? null, hand.labels.filter((l) => l.s && l.best).map((l) => this.S.ring(l.i)));
    for (const l of hand.labels) this.boxes.push([l.x - l.w / 2, l.y - l.h / 2, l.w, l.h]);
    // one label at a time: what is urgent, then the number just earned, then what the two say, then what the hand is told, then the hint
    this.alone = g.awake && !g.nose.phase && (g.state === 'day' || g.state === 'meet');
    const must = this.alone ? asks(g) : 0,
      urgent = must > 1 || !!g.stone || !!g.itch || g.nose.taps > 0 || g.houses.some((h) => h?.down),
      num = this.alone && !urgent && this.floats.length > 0,
      talk = this.alone && !urgent && !num && this.talk.some((q) => q.t + dt >= 0),
      t = (hand.hand.show && g.held?.to !== hand.hand.show.j) || (this.alone && !hand.nums && (urgent || num || talk)) || (must && (must > 1 || !hand.nums)) ? null : hand.tag;
    this.box = null;
    if (must > 1 && !wide && hush(g)) bellGlow(c, this.S.plotPx(0, 2.6), now);
    if (g.stone && g.state === 'day' && !g.nose.phase) stoneMark(this.c, this.S, g, now);
    this.told = t && !g.stone && !hand.nums ? hand.hand.plot : -1;
    // the lower right corner is kept for the big words
    const b = this.big;
    if (b && (b.t += dt) < b.life) this.loud(b);
    if (t && !g.stone) this.sheet(t, !!hand.nums || (g.awake && !g.nose.phase));
    // the one thing to do has its place before everything that is only said
    this.S.word.at = null;
    if (!wide && !(this.alone && !urgent && (num || talk || t))) this.guide(g, now, hand);
    const foe = this.S.foePx();
    if (foe?.[2] && g.state === 'day' && DAYS[g.day].foe) {
      // he says one thing when he comes alongside; after that his count stays at his own town
      if (this.S.foeNear() > 0.7) this.hello += dt;
      const hi = g.dayT < DAYS[g.day].len * 0.3 ? 'Good morning!' : 'Hello!',
        s = g.tries > 1 ? `${hi} Only ${goal(g)} of us today` : `${hi} ${goal(g)} folk today. And you?`;
      c.font = `800 19px ${F}`;
      // under his chin, so that his face stays free
      const w = c.measureText(s).width + 24,
        x = clamp(foe[0], w / 2 + 10, W - w / 2 - 14),
        y = clamp(foe[1] + 215, 330, H * 0.62);
      const q = this.hello > 0 && this.hello < 4.5 && foe[0] < W + 60 && !hand.nums ? this.seat(x - w / 2, y - 31, w, 31) : null;
      if (q) {
        this.plate(q[0], q[1], w, 31, 11);
        c.fillStyle = INK;
        c.textAlign = 'center';
        c.fillText(s, q[0] + w / 2, q[1] + 22);
      }
    } else this.hello = 0;
    for (const f of this.floats) f.t += dt;
    this.floats = this.floats.filter((f) => f.t < f.life);
    if (!wide)
      for (const f of this.floats) {
        // while a stone flies there is one thing to read
        if (this.alone ? urgent : g.stone && !/^\+/.test(f.s)) continue;
        const u = f.t / f.life,
          s = f.size * (u < 0.12 ? 0.5 + (u / 0.12) * 0.75 : 1.25 - Math.min(0.25, (u - 0.12) * 1.6));
        c.globalAlpha = clamp((1 - u) * 3, 0, 1);
        c.font = `800 ${f.size}px ${F}`;
        const m = f.ico ? f.size * 1.15 : 0,
          w = c.measureText(f.s).width + m + 8,
          q = this.seat(f.x - w / 2, f.y - (1 - (1 - u) ** 2) * 46 - f.size, w, f.size * 1.3, 90);
        if (!q) continue;
        this.words.push(f.s);
        this.strong(f.s, q[0] + (w - m) / 2, q[1] + f.size, s, f.col);
        if (f.ico) drawPic(c, f.ico, q[0] + w - m / 2 - 2, q[1] + f.size * 0.66, m * 1.05);
      }

    c.globalAlpha = 1;
    // who the two of them are, before anything else has happened
    if (!g.bell && this.S.K.play > 1.4 && g.stats.builds < 4) this.chat('who', 'I wanted a quiet hill', 'I ring everything', 5);
    // the one thing to do lies over all of it
    c.globalAlpha = 1;
    if (!wide && !g.nose.taps && (!this.alone || talk)) this.chats(dt);
    carried(c, g, hand, this.boxes, [W, H], (...a) => this.plate(...a));
  }
  /** big words. The corner at the lower right is theirs alone; what he sneezes stands under his nose */
  private loud(b: { s: string; sub: string; t: number; life: number; low: boolean }) {
    const c = this.c,
      { W, H } = this,
      k = Math.min(1, 0.6 + b.t * 5) * (1 + Math.max(0, 0.16 - b.t) * 1.4);
    c.globalAlpha = clamp((b.life - b.t) * 3, 0, 1);
    if (b.low) {
      this.strong(b.s, W / 2, H - 70, 84 * k, '#fff');
      this.boxes.push([W / 2 - 200, H - 140, 400, 90]);
    } else {
      const room = W * 0.27;
      c.font = `800 44px ${F}`;
      const top = this.lines(b.s, room);
      c.font = `800 23px ${F}`;
      const sub = b.sub ? this.lines(b.sub, room) : [];
      let y = H - 26 - sub.length * 28 - (top.length - 1) * 46;
      this.boxes.push([W - 34 - room, y - 44, room + 26, H - y + 36]);
      for (const o of top) {
        this.strong(o, W - 26, y, 44 * k, '#fff', 'right');
        y += 46;
      }
      for (const o of sub) {
        this.strong(o, W - 26, y - 10, 23, '#fff', 'right');
        y += 28;
      }
    }
    c.globalAlpha = 1;
  }
  /** what is told about a house or a place. It has one spot, at the right under the bar, where no house stands: the number itself is at
   *  the house. Only what is said on the first day, and of a house in the air, stands with the house */
  private sheet(t: Tag, fixed: boolean) {
    const c = this.c,
      set = (all: Tag['lines']) => all.flatMap((l) => {
        const size = l.big ? 30 : 19;
        c.font = `800 ${size}px ${F}`;
        return this.lines(l.s, 334).map((s, n) => ({ ...l, s, size, w: c.measureText(s).width + (l.ico !== undefined ? size * 1.25 : 0), ico: n ? undefined : l.ico }));
      });
    // four lines at most: what matters least goes first
    let told = t.lines,
      rows = set(told);
    const weight = (l: Tag['lines'][0], n: number) => l.rank ?? (n ? 2 + n / 10 : 0);
    while (rows.length > 4 && told.length > 1) {
      const last = told.reduce((b, l, n) => (weight(l, t.lines.indexOf(l)) >= weight(told[b], t.lines.indexOf(told[b])) ? n : b), 0);
      told = told.filter((_, n) => n !== last);
      rows = set(told);
    }
    const w = Math.max(...rows.map((l) => l.w)) + 26,
      h = rows.reduce((n, l) => n + l.size + 6, 14),
      side = t.x + w + 84 < this.W ? 1 : -1,
      // no room above the house: beside it
      tight = t.y - 14 - h < 90,
      q = fixed ? [this.W - 14 - w, 154] : this.seat(tight ? t.x + (side > 0 ? 76 : -76 - w) : t.x - w / 2, tight ? Math.max(90, t.y - 14 - h) : t.y - 14 - h, w, h);
    if (!q) return;
    if (fixed) this.boxes.push([q[0], q[1], w, h]);
    this.words.push(t.lines[0].s);
    this.plate(q[0], q[1], w, h, 13);
    let y = q[1] + 5;
    for (const l of rows) {
      y += l.size + 6;
      c.font = `800 ${l.size}px ${F}`;
      c.textAlign = 'left';
      c.fillStyle = l.gold ? GOOD : l.dull ? BAD : INK;
      const x = q[0] + (w - l.w) / 2,
        a = l.ico !== undefined ? l.size * 1.25 : 0;
      if (l.ico !== undefined) drawPic(c, l.ico, x + a * 0.42, y - l.size * 0.33 - 5, l.size * 1.1);
      c.fillText(l.s, x + a, y - 5);
    }
  }
}
void PLOTS;
void flying;
