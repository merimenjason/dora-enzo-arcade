// The Road Has Teeth: what is written over the picture while you race, straight onto the page: thirty of these a second through
// React would be a waste. Everything has a place of its own: big words at the top, one at a time; names and bubbles only over
// somebody who is in the picture, and never over the car, the place or each other.
import { CART, SPRING, TOW, roomOf, round, type Ev, type Game } from '@/lib/teeth-game';
import type { Rival } from '@/lib/teeth-rivals';
import type { TeethScene } from '@/lib/teeth-scene';

export const nth = (n: number) => ['', '1st', '2nd', '3rd', '4th', '5th'][n] ?? `${n}th`;
const clamp = (a: number, l: number, h: number) => Math.max(l, Math.min(h, a));
type El = HTMLElement | SVGElement;
export type Part = 'place' | 'coins' | 'gain' | 'arc' | 'burn' | 'draft' | 'gauge' | 'tag' | 'bubble' | 'pop' | 'cue' | 'jaws';
interface Box {
  l: number;
  t: number;
  r: number;
  b: number;
}
const hits = (a: Box, b: Box | null) => !!b && a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
interface Cue {
  key?: string;
  text: string;
  up?: boolean;
}
/** where the arc round the car runs, and one piece of it from u to v of its length */
export const ARC = { r: 82, a0: Math.atan2(-26, -78), a1: Math.atan2(-26, 78) };
export const arcPath = (u: number, v: number, r = ARC.r) => {
  const p = (m: number) => {
    const a = ARC.a0 + (ARC.a1 - ARC.a0) * m;
    return `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
  };
  return `M${p(u)}A${r} ${r} 0 0 1 ${p(v)}`;
};
/** names and bubbles stay below this many pixels: above it are the place, the road so far and the big words */
const TOP = 150;

export class Hud {
  private el: Partial<Record<Part, El | null>> = {};
  private pips: (HTMLElement | null)[] = [];
  private steps: (SVGPathElement | null)[] = [];
  private talk: { i: number; t: number; shown: boolean; next?: { r: Rival; text: string; at: number } } | null = null;
  /** the big word: `live` is your place, which may change while it stands there; `wait` is gone as soon as the gold is there */
  private word = { t: 9, ends: 0, rank: 0, live: false, wait: false };
  private gainT = 9;
  private flat = 0;
  private tow = 0;
  private robbed = false;

  /** hand a piece of the page over */
  at = (k: Part) => (e: El | null) => {
    this.el[k] = e;
  };
  pip = (i: number) => (e: HTMLElement | null) => {
    this.pips[i] = e;
  };
  step = (i: number) => (e: SVGPathElement | null) => {
    this.steps[i] = e;
  };
  reset() {
    this.talk = null;
    this.word = { t: 9, ends: 0, rank: 0, live: false, wait: false };
    this.gainT = 9;
    this.robbed = false;
    for (const k of ['pop', 'bubble', 'tag', 'gain', 'arc', 'gauge', 'cue'] as const) this.vis(k, 0);
  }
  private vis(k: Part, v: number) {
    const e = this.el[k];
    if (e) e.style.opacity = String(v);
  }
  private text(k: Part, s: string) {
    const e = this.el[k];
    if (e && e.textContent !== s) e.textContent = s;
  }
  private pos(k: Part, x: number, y: number, more = '') {
    const e = this.el[k];
    if (e) e.style.transform = `translate(${x}px,${y}px)${more}`;
  }

  /** a big word. A smaller matter never pushes a bigger one away, and there is never more than one */
  say(text: string, o: { gold?: boolean; secs?: number; rank?: number; live?: boolean; huge?: boolean; wait?: boolean } = {}) {
    const w = this.word,
      e = this.el.pop,
      rank = o.rank ?? 0;
    if (!e || (w.t < w.ends && rank < w.rank)) return;
    this.word = { t: 0, ends: o.secs ?? 0.9, rank, live: !!o.live, wait: !!o.wait };
    e.textContent = text;
    e.setAttribute('class', `rt-pop${o.gold ? ' gold' : ''}${o.huge ? ' huge' : ''}`);
  }
  private speak(r: Rival, text: string) {
    this.talk = { i: r.i, t: 0, shown: false };
    this.text('bubble', text);
  }
  hear(e: Ev, g: Game) {
    switch (e.type) {
      case 'say': {
        // whoever is behind you is heard, not read. Nobody is talked over: a line stays long enough, then the newest one waiting comes
        if (e.r.gap <= 0) return;
        const T = this.talk;
        if (T && T.t < 1.8) T.next = { r: e.r, text: e.text, at: g.time };
        else this.speak(e.r, e.text);
        return;
      }
      case 'pass':
        return this.say('', { live: true, rank: 1, gold: true });
      case 'boost':
        if (e.why === 'sling') this.say('Slingshot!', { gold: true, secs: 0.7 });
        if (e.why === 'lamps') this.say('Lamps lit!', { gold: true, secs: 0.8 });
        return;
      case 'spring':
        return this.say('Fly!', { gold: true, secs: 0.6 });
      case 'early':
        return this.say('Wait for the gold!', { secs: 0.8, rank: 1, wait: true });
      case 'steal':
        if (this.robbed) return;
        this.robbed = true;
        return this.say(`${e.r.k.name} takes your coins!`, { secs: 1.5 });
      case 'loot':
        this.gainT = 0;
        return this.text('gain', `+${e.n} back from ${e.r.k.name}`);
      case 'spin':
        return this.say('Held too long', { secs: 1, rank: 2 });
      case 'ring':
        if (e.n % 4 === 1) this.say('Ring!', { gold: true, secs: 0.4 });
        return;
      case 'place':
        if (e.k === 'neck' && !g.race.chase) this.say('Last stretch!', { secs: 1.5, rank: 3 });
        return;
      case 'chase':
        return this.say('She has turned. Go!', { gold: true, secs: 1.8, rank: 3 });
      case 'gulp':
        return this.say('Swallowed. Spat out.', { secs: 1.4, rank: 3 });
      case 'mouth':
        return this.say('Through the teeth!', { gold: true, secs: 1.6, rank: 3 });
      case 'leap':
        return this.say(`${nth(g.place)}!`, { gold: e.won, secs: 9, rank: 9, huge: true });
    }
  }

  paint(g: Game, dt: number, S: TeethScene, W: number, H: number, live: boolean) {
    const on = live && g.state === 'play',
      n = g.rivals.length + 1,
      place = this.el.place as HTMLElement | null | undefined;
    if (place && place.dataset.v !== `${g.place}/${n}`) {
      place.dataset.v = `${g.place}/${n}`;
      place.innerHTML = `${nth(g.place)}<small> of ${n}</small>`;
    }
    this.text('coins', String(g.coins));
    this.gainT += dt;
    this.vis('gain', on ? 1 - clamp((this.gainT - 1.6) / 0.3, 0, 1) : 0);
    this.pips.forEach((e, i) => {
      if (!e) return;
      const r = i ? g.rivals[i - 1] : null,
        s = i ? r?.s : g.S;
      e.style.opacity = s === undefined || r?.gone ? '0' : '1';
      if (s !== undefined) e.style.left = `${clamp((s / g.t.len) * 100, 0, 100)}%`;
    });
    const car = this.gauge(g, dt, S, W, H, on);
    this.names(g, dt, S, W, H, on, car);
    this.big(g, dt, on);
    this.lesson(g, on);
    const q = g.chase,
      j = this.el.jaws as HTMLElement | null | undefined;
    this.vis('jaws', on && q?.on ? 1 : 0);
    if (j && q?.on) {
      const m = `${Math.max(0, Math.round(q.gap / 2))} m`;
      if (j.dataset.m !== m) {
        j.dataset.m = m;
        j.innerHTML = `Her jaws <b>${m}</b>`;
      }
      j.classList.toggle('hot', q.gap < 45);
    }
  }

  /** round the back of the car: the three steps of a slide, or the wake you sit in. Gives back the room the car takes up on the picture */
  private gauge(g: Game, dt: number, S: TeethScene, W: number, H: number, on: boolean): Box {
    const a = this.el.arc,
      c = S.carAt(0.9),
      lo = S.carAt(-0.4).y * H,
      hi = S.carAt(3.4).y * H,
      x = c.x * W,
      y = c.y * H,
      half = Math.max(70, Math.abs(lo - hi) * 0.72),
      pulls = g.tow > 0.12 && g.tow >= this.tow - 1e-6,
      kind = !on ? '' : g.drift ? 'slide' : pulls ? 'tow' : '';
    this.tow = g.tow;
    this.vis('arc', kind ? 1 : 0);
    let word = '',
      tone = '';
    const room = roomOf(g),
      risk = kind === 'slide' && !g.walled && !g.fit.keel ? clamp(g.over / room, 0, 1) : 0,
      // it shakes harder and harder, so that the end of it is no surprise
      j = risk ? 3 + 13 * risk : 0,
      jx = (Math.random() - 0.5) * j,
      jy = (Math.random() - 0.5) * j;
    if (kind && a) {
      this.pos('arc', x + jx, y + jy);
      a.setAttribute('data-kind', kind);
      a.setAttribute('data-risk', risk > 0 ? '1' : '');
      if (kind === 'slide') {
        const r = round(g);
        this.flat = r < 1 && g.h < 1 && g.tier < 3 ? this.flat + dt : 0;
        a.setAttribute('data-flat', this.flat > 0.2 ? '1' : '');
        const marks = [0, 0.33, 0.67, 1];
        this.steps.forEach((e, i) => {
          if (!e) return;
          const u = clamp((g.charge - marks[i]) / (marks[i + 1] - marks[i]), 0, 1);
          e.style.strokeDashoffset = String(100 - u * 100);
          e.setAttribute('data-got', g.tier > i ? '1' : '');
        });
        const b = this.el.burn;
        if (b) b.style.strokeDashoffset = String(100 - risk * 100);
        if (risk > 0) {
          word = 'Let go!';
          tone = 'hot';
        } else if (this.flat > 0.2 && !g.tier) word = r < 0 ? 'Slide into the bend' : 'Fills only in a bend';
        else word = ['', 'Boost', 'Big boost', 'Full boost'][g.tier];
      } else {
        const b = this.el.draft;
        if (b) {
          b.style.strokeDashoffset = String(100 - g.tow * 100);
          b.setAttribute('data-got', g.tow > 0.6 ? '1' : '');
        }
        word = g.tow > 0.6 ? 'Swing out!' : 'In the wake';
      }
      if (!tone && (g.tier || (kind === 'tow' && g.tow > 0.6))) tone = 'gold';
    }
    this.vis('gauge', word ? 1 : 0);
    const t = this.el.gauge;
    if (word && t) {
      this.text('gauge', word);
      t.setAttribute('class', `rt-gauge ${tone}`);
      this.pos('gauge', x + jx, Math.max(TOP + 34, y - 122 + jy), ' translate(-50%,-100%)');
    }
    return kind ? { l: x - 128, r: x + 128, t: Math.min(hi, y - 160), b: lo } : { l: x - half, r: x + half, t: hi, b: lo };
  }

  /** the next one ahead has a name over it, and a thief what he has in his cart; whoever speaks has a bubble */
  private names(g: Game, dt: number, S: TeethScene, W: number, H: number, on: boolean, car: Box) {
    const seen = (r: Rival) => {
      const q = S.rivalAt(r.i);
      return q.ok && r.gap > 0 && !r.gone && q.x > 0.03 && q.x < 0.97 && q.y > 0.02 && q.y < 0.95 ? q : null;
    };
    let said: Box | null = null;
    const T = this.talk;
    if (T) {
      T.t += dt;
      const q = on ? seen(g.rivals[T.i]) : null,
        b = this.el.bubble as HTMLElement | null | undefined;
      if (q && b) {
        const w = b.offsetWidth / 2 + 8,
          h = b.offsetHeight + 8,
          box = (x: number, y: number): Box => ({ l: x - w, r: x + w, t: y - h, b: y });
        let x = clamp(q.x * W, w + 6, W - w - 6);
        const y = clamp(q.y * H, TOP + h, H * 0.9);
        if (hits(box(x, y), car)) x = q.x * W > (car.l + car.r) / 2 ? car.r + w : car.l - w;
        const free = x > w && x < W - w && !hits(box(x, y), car);
        if (free) {
          said = box(x, y);
          this.pos('bubble', x, y, ` translate(-50%,-100%) scale(${Math.min(1, 0.6 + T.t * 5)})`);
        }
        this.vis('bubble', free ? Math.min(1, T.t * 12) * (1 - clamp((T.t - 2) / 0.3, 0, 1)) : 0);
      } else this.vis('bubble', 0);
      if (!q || T.t > 2.3 || (T.next && T.t > 1.8)) {
        const m = T.next;
        this.talk = null;
        this.vis('bubble', 0);
        if (m && g.time - m.at < 2 && m.r.gap > 0) this.speak(m.r, m.text);
      }
    } else this.vis('bubble', 0);

    const near = on ? g.rivals.filter((r) => !r.gone && r.gap > 4 && r.gap < 95).sort((a, b) => a.gap - b.gap) : [],
      r = near.find((q) => q.purse > 0 && q.gap < 60) ?? near[0],
      q = r && seen(r),
      e = this.el.tag as HTMLElement | null | undefined;
    let show = false;
    if (r && q && e) {
      const v = `${r.k.name}/${r.k.thief ? r.purse : ''}`;
      if (e.dataset.v !== v) {
        e.dataset.v = v;
        e.innerHTML = r.k.thief ? `${r.k.name} <i class="rt-coin"></i> ${r.purse}${r.purse >= CART ? ', full' : ''}` : r.k.name;
      }
      const w = e.offsetWidth / 2,
        h = e.offsetHeight,
        x = clamp(q.x * W, w + 6, W - w - 6),
        y = Math.max(q.y * H, TOP + h),
        box = { l: x - w, r: x + w, t: y - h, b: y };
      show = !hits(box, car) && !hits(box, said);
      if (show) this.pos('tag', x, y, ' translate(-50%,-100%)');
    }
    this.vis('tag', show ? 1 : 0);
  }

  private big(g: Game, dt: number, on: boolean) {
    const w = this.word,
      e = this.el.pop as HTMLElement | null | undefined;
    w.t += dt;
    if (!e) return;
    if (w.wait && g.t.crests.some((q) => q > g.S && q - g.S < SPRING.from)) w.ends = Math.min(w.ends, w.t);
    if (w.live) {
      this.text('pop', `${nth(g.place)}!`);
      e.classList.toggle('gold', g.place === 1);
    }
    const flying = g.state === 'leap' || (g.state === 'over' && !!g.fly);
    this.vis('pop', on || flying ? 1 - clamp((w.t - w.ends) / 0.15, 0, 1) : 0);
    e.style.transform = `translate(-50%,0) scale(${1 + 0.35 * Math.max(0, 1 - w.t * 9)})`;
  }

  /** each road teaches one thing. It is said where and when it is wanted, until it has been done twice */
  private lesson(g: Game, on: boolean) {
    let w: Cue | null = null;
    if (on && g.spin <= 0) {
      if (g.index === 0 && g.stats.tiers[2] + g.stats.tiers[3] < 2) {
        const i = (g.S / 4) | 0,
          goes = g.t.k[i] * g.drift > 0.0015 || g.t.k[i + 3] * g.drift > 0.0015,
          bend = g.t.bends.find((q) => q[1] > g.S + 20 && q[0] < g.S + 45);
        if (g.drift)
          w =
            g.over > 0 || g.tier > 2 || (!goes && g.tier)
              ? { key: 'Space', text: 'let go!', up: true }
              : goes
                ? { key: 'Space', text: 'keep holding' }
                : null;
        else if (bend) w = { key: 'Space', text: 'hold it through the bend' };
      }
      if (g.index === 1 && g.stats.slings < 2 && !g.drift && g.boost <= 0 && g.h < 1) {
        const r = g.rivals.filter((q) => !q.gone && q.gap > TOW.near && q.gap < 45).sort((a, b) => a.gap - b.gap)[0];
        if (r)
          w =
            g.tow > 0.6
              ? { key: '← →', text: 'swing out now!' }
              : g.tow > 0.1
                ? { text: `Stay behind ${r.k.name}` }
                : { text: `Get right behind ${r.k.name}` };
      }
      const lip = g.t.crests.find((q) => q > g.S - SPRING.to && q < g.S + 150),
        gold = lip !== undefined && lip - g.S < SPRING.from;
      if (lip !== undefined && !g.drift && g.h < 0.5 && !g.wind && g.t.crests[g.sprung] !== lip) {
        if (g.index === 2 && g.stats.springs < 2) w = gold ? { key: 'Space', text: 'now!' } : { text: 'Wait for the gold' };
        if (g.index === 8 && g.stats.sideways < 2) w = gold ? { key: 'Space', text: 'now, and hold' } : { text: 'Wait for the gold' };
      } else if (g.index === 8 && g.stats.sideways < 2 && g.h > 1 && g.sprung >= 0 && g.time > 1)
        w = { key: 'Space', text: 'hold until you land' };
    }
    const e = this.el.cue as HTMLElement | null | undefined;
    this.vis('cue', w ? 1 : 0);
    if (!w || !e) return;
    const v = `${w.key ?? ''}/${w.text}`;
    if (e.dataset.w === v) return;
    e.dataset.w = v;
    e.innerHTML = `${w.key ? `<kbd class="${w.up ? 'up' : ''}">${w.key}</kbd> ` : ''}${w.text}`;
  }
}
