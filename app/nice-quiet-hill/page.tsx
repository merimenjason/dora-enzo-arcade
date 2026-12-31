'use client';
// A Nice Quiet Hill: the page. The fixed loop, the pointer, purse, goal, shelf, the evening card and the pause. Rules in
// lib/hill-game.ts, drawing in lib/hill-scene.ts.
import { useCallback, useEffect, useRef, useState } from 'react';
import { KINDS, PLACES, STREETS, type Mark } from '@/lib/hill-town';
import { spoken } from '@/lib/hill-love';
import { ICONS, type Ico } from '@/lib/hill-icons';
import { BELL, DAYS, FRIENDS, LAST } from '@/lib/hill-days';
import { AGAIN, SECOND, TICK, bell, built, brings, canLook, cost, create, crowd, extra, goal, homeward, hush, latest, level, lure, nextCost, nose, over, presents, price, shelf, shop, sight, soon, step, tonight, useful, visit, waits, wares, type Game } from '@/lib/hill-game';
import { bridgeMove } from '@/lib/hill-now';
import { open } from '@/lib/hill-tie';
import { readyFaces } from '@/lib/hill-posts';
import { freeIn } from '@/lib/hill-net';
import { ringIn, settled } from '@/lib/hill-miss';
import { HillSound } from '@/lib/hill-sound';
import type { HillScene } from '@/lib/hill-scene';
import type { HandCtl } from '@/lib/hill-hand';
import type { Glass } from '@/lib/hill-glass';
import { Evening, PICS, Tomorrow, useCalm } from './evening';
import { Rest, Road } from './road';
import { Pause } from './pause';
import { forget, keep, kept } from './save';
import './hill.css';

type Screen = 'load' | 'title' | 'play' | 'pause' | 'broken';
/** the part of the moment that the page itself shows */
/** what a card can become stands beside that card */
const goesAt = (n: number) => (n < 3 ? { top: `${(n * 100) / 6}%` } : { bottom: `${((5 - n) * 100) / 6}%` });
interface Look {
  day: number;
  state: string;
  coins: number;
  sel: number;
  shelf: { k: number; cost: number; next: number; can: boolean; fill: number }[];
  bell: boolean;
  awake: boolean;
  built: number;
  folk: number;
  sun: number;
  sign: string;
  /** beds free in the town; while they fly those that open with the landing are in it */ beds: number;
  soon: Mark[];
  told: boolean;
  /** how many it takes today */ goal: number;
  /** the day is won or lost for good: the evening may be rung in */ settled: string;
  /** presents that are free tonight */ left: number;
  /** a card is in the hand */ armed: boolean;
  /** in the evening: who is still missing, and how long he waits */ waits: { more: number; secs: number; what: string } | null;
  /** what a few folk more would bring */ lure: { more: number; what: string } | null;
  dreamt: boolean;
  /** everybody who lives up here */ all: number;
  shop: boolean;
  drum: boolean;
  stone: boolean;
  ups: string;
  air: boolean;
  late: boolean;
  won: boolean | null;
  tries: number;
  price: number;
  offers: { id: string; name: string; line: string; step: string }[];
  /** day 8: when she looks next, and what she would see */ her: { s: number; name: string; folk: number; again: boolean; now: boolean } | null;
  heads: number;
  /** the last day: who stands here and is not tied yet */ open: string;
  free: boolean;
  /** the end of the road: 0 while it plays, 1 when it may be left out, 2 when it is evening */ last: number;
  /** seconds of this day, up to 20: what is told comes one after the other */ secs: number;
  extra: number;
  gifts: number;
  again: boolean;
  home: number;
  best: number;
  /** what a floor costs with the card that hangs over a house of its own kind */ floor: { k: number; c: number } | null;
}
const look = (g: Game, floor: Look['floor'] = null, end = 0, now = false, armed = false): Look => ({
  armed,
  lure: lure(g),
  waits: waits(g),
  free: g.free,
  last: g.state !== 'end' ? 0 : end > 75 ? 2 : end > 6.6 && end < 62 && g.best[LAST] !== undefined ? 1 : 0,
  her: g.day === 8 && g.state === 'day' ? { s: Math.max(0, Math.ceil(((g.part + 1) * DAYS[8].len) / 3 - g.dayT)), name: spoken(sight(g)).toLowerCase(), folk: sight(g).folk, again: g.seen.includes(sight(g).name), now } : null,
  heads: g.day === LAST ? g.joinedUp : 0,
  open: g.day === LAST ? open(g).map((n) => (n === 3 ? 'The last friend' : FRIENDS[n])).join(' and ') : '',
  secs: g.day > 2 || g.tries > 1 ? 20 : Math.min(20, Math.floor(g.dayT)),
  extra: Math.min(99, extra(g)),
  gifts: g.state === 'night' ? Math.max(0, Math.min(presents(g), wares(g).length) - g.bought) : 0,
  again: canLook(g),
  home: g.home,
  best: g.best[g.day] ?? 0,
  floor,
  day: g.day,
  state: g.state,
  coins: Math.floor(g.coins),
  // for the first three houses a card is always up; after that only what is in the hand
  sel: armed || (!g.awake && built(g) < 3) ? g.sel : -1,
  // the cards keep their places; a place without a card stays free
  shelf: PLACES[g.free ? LAST : latest(g)].map((k) => {
    const c = k < 0 ? 1 : cost(g, k);
    return { k, cost: c, next: k < 0 ? 0 : nextCost(g, k), can: g.coins >= c, fill: Math.min(20, Math.floor((g.coins / c) * 20)) };
  }),
  bell: g.bell,
  awake: g.awake,
  built: built(g),
  folk: crowd(g),
  sun: Math.min(60, Math.floor((g.dayT / Math.max(1, DAYS[g.day].len)) * 60)),
  sign: over(g) && g.day < LAST ? DAYS[g.day + 1].sign : '',
  // beds get their word when the first street has filled; until then the bar only counts folk
  beds: g.awake && g.won === null ? freeIn(g) : 0,
  goal: goal(g),
  all: g.day === LAST ? Math.floor(g.folk) : 0,
  shop: shop(g),
  settled: settled(g),
  left: g.awake ? tonight(g) : 0,
  dreamt: g.day === 5 && g.dreams > 0,
  told: g.day > 2 || g.fullAt >= 0,
  // it is said once, at dusk; the places themselves show it from then on
  soon: over(g) || g.dayT > DAYS[g.day].len * 0.62 + 6 ? [] : soon(g),
  drum: !!g.thump,
  /** then the bell has to be seen, and it stands behind this line */ stone: !!g.stone,
  ups: JSON.stringify(g.ups),
  air: !!g.nose.phase,
  late: g.stateT > 0.8,
  won: g.won,
  tries: g.tries,
  price: g.state === 'night' ? price(g) : 0,
  offers: g.state === 'night' ? wares(g).map((u) => ({ id: u.id, name: u.name, line: brings(g, u), step: `${level(g, u)} of ${u.max}` })) : [],
});
/** what may be hoped for tonight: never more than there is to be had */
const promise = (s: Look) => {
  if (s.home) return `An old day. The road goes on at day ${s.home}`;
  return !s.left ? '' : s.left > 1 ? 'Tonight two presents are free' : 'Tonight one present is free';
};
/** a town as somebody would have it who has played up to that day */
async function dayGame(day: number, seed: number): Promise<Game> {
  if (day < 2) return create(seed);
  const { player, SKILLS } = await import('@/lib/hill-bot'),
    p = player(seed, SKILLS.casual);
  for (let n = 0; n < 60 * 7200; n++) {
    p.step();
    step(p.g);
    p.g.ev.length = 0;
    if (p.g.day >= day && p.g.awake && p.g.state === 'day') break;
    if (n % 3000 === 0) await new Promise((r) => setTimeout(r));
  }
  Object.assign(p.g, { tries: 1, stats: create(1).stats });
  return p.g;
}
/** the streets a kind belongs to, of those that can be built by now */
const streetsOf = (k: number, on: number[]) => STREETS.filter((s) => s.kinds.includes(k) && s.kinds.every((j) => on.includes(j)));
const a = (s: string) => s.toLowerCase();
/** whose face stands beside the number */
const THUMBS = KINDS.map((_, k) => `${PICS}house-${k}.webp`);
const FACE: Record<string, string> = { Bramble: 'bramble', 'Old Barnacle': 'barnacle', Kettleback: 'kettle', 'The next valley': 'she' };

function RingIn({ on }: { on: () => void }) {
  const calm = useCalm(true, 600);
  return <button className="plain ringin" onClick={() => calm && on()}>Ring in the evening</button>;
}
/** a coin, a bed, a head: the same small pictures as on the glass */
const Pic = ({ k }: { k: Ico }) => (
  <svg className="ico" viewBox="0 0 24 24" aria-hidden>
    {ICONS[k].fill.map(([d, c]) => <path key={d} d={d} fill={c} />)}
    <path d={ICONS[k].line} fill="none" stroke={ICONS[k].col} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
export default function Page() {
  const box = useRef<HTMLDivElement>(null),
    cv = useRef<HTMLCanvasElement>(null),
    gl = useRef<HTMLCanvasElement>(null),
    game = useRef<Game>(null as unknown as Game),
    scene = useRef<HillScene | null>(null),
    hand = useRef<HandCtl | null>(null),
    glass = useRef<Glass | null>(null),
    snd = useRef<HillSound | null>(null),
    at = useRef<Screen>('load'),
    purse = useRef<HTMLElement>(null),
    foot = useRef<HTMLDivElement>(null),
    [screen, setScreen0] = useState<Screen>('load'),
    [s, setS] = useState<Look | null>(null),
    [hover, setHover] = useState(-1),
    [quiet, setQuiet] = useState(false),
    [fresh, setFresh] = useState(''),
    [taken, setTaken] = useState<string[]>([]),
    [old, setOld] = useState<Game | null>(null),
    [sure, setSure] = useState(false),
    [road, setRoad] = useState(false),
    dawn = useRef('');
  const setScreen = useCallback((v: Screen) => {
    at.current = v;
    setScreen0(v);
  }, []);

  useEffect(() => {
    let gone = false,
      raf = 0,
      off = () => {};
    const q = new URLSearchParams(location.search),
      day = Math.max(1, Math.min(LAST, +(q.get('day') ?? 1) || 1)),
      sound = (snd.current = new HillSound());
    void (async () => {
      const [{ makeScene }, { HandCtl }, { Glass }, g0] = await Promise.all([import('@/lib/hill-scene'), import('@/lib/hill-hand'), import('@/lib/hill-glass'), dayGame(day, +(q.get('seed') ?? 7))]);
      if (gone) return;
      const size = (): [number, number] => [box.current!.clientWidth, box.current!.clientHeight],
        S = await makeScene(cv.current!, size, q.has('webgl'));
      if (gone) return S.dispose();
      let g = (game.current = g0),
        acc = 0,
        last = 0,
        stop = 0,
        shown = g.coins,
        pop = 0,
        key = '',
        nextLook = 0;
      const H = new HandCtl(S, (type, n) => sound.on({ type, n })),
        G = (readyFaces(), new Glass(gl.current!, S)),
        frames: number[] = [],
        log: [string, number][] = [];
      scene.current = S;
      hand.current = H;
      glass.current = G;
      const fit = () => {
        S.resize();
        G.resize(...size());
      };
      fit();
      window.addEventListener('resize', fit);
      H.pics = THUMBS.map((src) => Object.assign(new Image(), { src }));
      // whoever walks along today is there before Start may be pressed; the others are made ready while one plays
      await S.warm(g, H.hand);
      if (g.awake) await S.visit.today(g.day);
      if (gone) return;
      if (g.awake) S.K.play = 9;
      if (!q.has('day')) setOld(kept());
      if (g.awake) dawn.current = JSON.stringify({ ...g, ev: [] });
      const flush = () => {
        for (const e of g.ev) {
          S.on(e, g);
          sound.on(e, g);
          G.on(e, g);
          log.push([e.type, +g.time.toFixed(2)]);
          if (log.length > 4000) log.shift();
          if (e.type === 'bong' && e.wake) stop = 0.1;
          if (e.type === 'choo') stop = 0.09;
          if (e.type === 'slam') stop = 0.08;
          // whatever happens now, the road has been walked to its end
          if (e.type === 'last' && !q.has('day')) keep({ ...g, stateT: 76, pops: [], calls: [], best: { ...g.best, [LAST]: Math.max(g.best[LAST] ?? 0, crowd(g)) } });
          if (e.type === 'walk' || e.type === 'dawn') {
            setTaken([]);
            setRoad(false);
            dawn.current = JSON.stringify({ ...g, ev: [] });
            if (!q.has('day') && !g.home) keep(g);
            const d = DAYS[g.day],
              n = shelf(g).find((k) => !shelf({ ...g, day: g.day - 1 } as Game).includes(k));
            G.say(d.name, `Day ${g.day}`, 2.6);
            const w = n === undefined ? [] : streetsOf(n, shelf(g));
            setFresh(n === undefined || g.tries > 1 ? '' : `New: ${a(KINDS[n].name)}.${w[0] ? ` In a row with a ${w[0].kinds.filter((k) => k !== n).map((k) => a(KINDS[k].name)).join(' and a ')} it makes ${w[0].name}` : ''}`);
          }
        }
        g.ev.length = 0;
      };
      const frame = (t: number) => {
        raf = requestAnimationFrame(frame);
        const raw = (t - last) / 1000 || 0,
          dt = Math.min(0.05, raw),
          play = at.current === 'play';
        last = t;
        if (g !== game.current) {
          g = game.current;
          shown = g.coins;
        }
        if (raw < 1) frames.push(raw * 1000);
        if (frames.length > 6000) frames.splice(0, 3000);
        let gd = dt;
        if (stop > 0) {
          stop -= dt;
          gd = 0;
        }
        // while she looks across the day stands still
        if (at.current === 'pause' || S.her.on) gd = 0;
        if (g.ev.length) flush();
        if (play) {
          acc = S.settling(g, gd) ? 0 : Math.min(acc + gd, 0.1);
          while (acc >= TICK) {
            acc -= TICK;
            step(g);
            if (g.ev.length) flush();
          }
          H.look(g);
          box.current!.style.cursor = H.over;
        }
        const w = size();
        S.draw(g, at.current === 'pause' ? 0 : S.her.on ? dt : gd || dt * 0.02, t / 1000, H.hand, [(46 / w[0]) * 2 - 1, 1 - (44 / w[1]) * 2]);
        G.draw(g, at.current === 'pause' ? 0 : dt, t / 1000, H, at.current === 'play');
        for (const s of S.gran.X.cues.splice(0)) sound.on({ type: 'gran', s });
        const got = S.take();
        if (got.coins) {
          pop = Math.min(1, pop + 0.5);
          sound.on({ type: 'coin' });
        }
        if (got.lit && play) sound.on({ type: 'lit' });
        if (got.plops) sound.on({ type: 'plop' });
        pop = Math.max(0, pop - dt * 6);
        shown += (g.coins - shown) * Math.min(1, dt * 9);
        if (Math.abs(g.coins - shown) < 0.6) shown = g.coins;
        if (purse.current) {
          purse.current.textContent = String(Math.floor(shown));
          purse.current.style.transform = `scale(${1 + pop * 0.13})`;
        }
        if (foot.current) foot.current.style.opacity = String(play && S.K.foot > 0.05 ? 1 : 0);
        if (play) sound.beat(g.stats.builds, g.awake && g.state === 'day', g.state === 'night');
        // the page itself is only told when something it shows has changed
        if (t > nextLook) {
          nextLook = t + 80;
          const l = look(g, H.floor, S.gran.X.t, S.her.on, H.armed),
            k = JSON.stringify(l);
          if (k !== key) {
            key = k;
            setS(l);
          }
        }
      };
      const hide = () => {
        if (document.hidden && at.current === 'play') {
          H.drop(g);
          sound.rest(true);
          setScreen('pause');
        }
      };
      document.addEventListener('visibilitychange', hide);
      off = () => {
        window.removeEventListener('resize', fit);
        document.removeEventListener('visibilitychange', hide);
        S.dispose();
      };
      sound.prepare();
      raf = requestAnimationFrame((t) => {
        last = t;
        frame(t);
        setS(look(g));
        setScreen('title');
      });
      (window as unknown as { __hill: object }).__hill = {
        get g() {
          return game.current;
        },
        S, H, G, frames, log,
        useful: () => useful(game.current),
        /** a move towards a street over a bridge, for the checks only: the game itself never shows it */ way: () => bridgeMove(game.current),
        get screen() {
          return at.current;
        },
      };
    })().catch((e) => {
      console.error(e);
      setScreen('broken');
    });
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      off();
      sound.close();
    };
  }, [setScreen]);

  /** another game in the place of this one: this morning again, or the town that was kept */
  const swapIn = useCallback((g: Game) => {
    hand.current!.drop(game.current);
    game.current = g;
    scene.current!.K.play = 9;
    if (g.state !== 'end') g.ev.push({ type: 'dawn', day: g.day });
  }, []);
  const start = useCallback((o?: Game | null) => {
      if (at.current !== 'title') return;
      if (o) swapIn(o);
      snd.current?.boot();
      scene.current!.K.title = false;
      scene.current!.dora.leap(-1, 'wave', 0.4, 2.4, 7.4);
      setScreen('play');
    }, [setScreen, swapIn]),
    pause = useCallback(
      (on: boolean) => {
        if (on ? at.current !== 'play' : at.current !== 'pause') return;
        hand.current?.drop(game.current);
        snd.current?.rest(on);
        setScreen(on ? 'pause' : 'play');
      },
      [setScreen],
    );
  useEffect(() => {
    const pos = (e: PointerEvent): [number, number] => {
        const r = box.current!.getBoundingClientRect();
        return [e.clientX - r.left, e.clientY - r.top];
      },
      down = (e: PointerEvent) => {
        // the other button puts the card back
        if (e.button === 2 && at.current === 'play') hand.current!.away();
        if (e.button || at.current !== 'play') return;
        snd.current?.boot();
        const el = (e.target as HTMLElement).closest<HTMLElement>('[data-card]');
        if (el) {
          e.preventDefault();
          hand.current!.card(game.current, +el.dataset.card!, ...pos(e));
        } else if (e.target === gl.current) {
          e.preventDefault();
          if (scene.current!.her.on) return scene.current!.her.skip();
          if (game.current.state === 'end') {
            scene.current!.gran.poke();
            scene.current!.town.hop(3);
            return snd.current?.on({ type: 'pop', i: 1, link: 1 + Math.floor(Math.random() * 9), by: 'you', n: 1, of: 1 });
          }
          hand.current!.press(game.current, ...pos(e));
        }
      },
      move = (e: PointerEvent) => {
        if (at.current !== 'play') return;
        const h = hand.current!;
        // over the shelf and the buttons the hand does not point at the hill
        if (!h.drag && !h.lift && e.target !== gl.current) h.x = -1;
        else h.move(game.current, ...pos(e));
      },
      up = () => at.current === 'play' && hand.current!.release(game.current),
      key = (e: KeyboardEvent) => {
        // first the card goes back, then the game rests
        if (e.key === 'Escape') return at.current === 'play' && hand.current!.away() ? undefined : pause(at.current === 'play');
        const g = game.current,
          n = +e.key;
        if (at.current !== 'play' || scene.current!.her.on || !['day', 'meet'].includes(g.state)) return;
        if (e.key === ' ') {
          e.preventDefault();
          if (g.nose.phase === 'hang') nose(g);
          else if (g.stone || g.state === 'meet' || hush(g)) bell(g);
        }
        if (g.state !== 'day') return;
        const k = PLACES[latest(g)][n - 1];
        if (k >= 0) hand.current!.take(g, k);
      };
    const quiet = (e: Event) => at.current === 'play' && e.preventDefault();
    window.addEventListener('contextmenu', quiet);
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('contextmenu', quiet);
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('keydown', key);
    };
  }, [pause]);

  // the glass writes nothing where a box of the page stands
  useEffect(() => {
    const look = () => {
      const S = scene.current,
        o = box.current?.getBoundingClientRect();
      if (!S || !o) return;
      S.solid.at = [...box.current!.querySelectorAll('.purse, .flag, .shelf:not(.away), .goal, .line, .day, .rest, .ringin, .soon, .goes p, .skip')].map((e) => {
        const q = e.getBoundingClientRect();
        // the neighbour's face stands out over the bar
        const f = e.matches('.goal') ? e.querySelector('img')?.getBoundingClientRect() : null,
          l = Math.min(q.left, f?.left ?? q.left),
          t = Math.min(q.top, f?.top ?? q.top);
        return [l - o.left, t - o.top, Math.max(q.right, f?.right ?? 0) - l, Math.max(q.bottom, f?.bottom ?? 0) - t];
      });
    };
    look();
    const n = setTimeout(look, 380);
    window.addEventListener('resize', look);
    return () => {
      clearTimeout(n);
      window.removeEventListener('resize', look);
    };
  });

  const hud = !!s && (screen === 'play' || screen === 'pause'),
    live = hud && s.state !== 'wake' && s.state !== 'night' && s.state !== 'end',
    d = s ? DAYS[s.day] : DAYS[1],
    show = hover >= 0 ? hover : -1,
    face = d.foe && FACE[d.foe] && `${PICS}face-${FACE[d.foe]}.webp`,
    past = !!s && d.folk > 0 && s.folk >= s.goal,
    // one line at a time: first what is new on the shelf, then what the day is about
    line = s?.day === LAST ? (s.open ? `${s.open}: three in a row up to the bridge` : s.heads ? '' : d.how)
      : !s || s.sun < 3 || s.stone ? '' : s.day === 2
      ? s.sun < 14 ? 'Ring a street when all its lanterns are lit: folk move in' : s.sun < 30 ? fresh : s.sun < 40 ? 'A card on a house swaps it. The same kind makes it taller' : ''
      : s.her ? (s.her.now ? '' : s.sun < 12 ? d.how : `She looks in ${s.her.s}: ${s.her.name}${s.her.again ? ' again, only' : ','} ${s.her.folk} folk`)
      // what has been done once is not asked for again
      : d.how ? (s.sun < 16 && !(s.day === 5 && s.dreamt) ? d.how : s.sun < 28 ? fresh || d.sign : s.sun < 46 ? d.sign : '')
      : s.sun < 18 ? fresh || d.sign : s.sun < 46 ? d.sign : '';
  return (
    <main className="hill" data-ready={screen !== 'load'} data-screen={screen}>
      <div className="hq" ref={box}>
        {/* there from the first moment on, until the drawn hill takes its place */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="still" src="/art/hill/still.webp" alt="" fetchPriority="high" draggable={false} />
        <canvas ref={cv} className="pic" />
        <canvas ref={gl} className="glass" />
        <div className="foot" ref={foot} aria-hidden />
        {live && (
          <div className="purse">
            <i className="coin" />
            <b ref={purse}>0</b>
          </div>
        )}
        {live && s.awake && s.state === 'day' && s.secs > 12 && s.day < LAST && !(s.settled && !s.air && !s.stone) && promise(s) && <p className="flag">{promise(s)}</p>}
        {live && s.state === 'day' && s.soon.length > 0 && !s.drum && show < 0 && <Tomorrow marks={s.soon} thumbs={THUMBS} />}
        {live && !s.awake && (
          <div className="goal">
            <span>A bell for the hill</span>
            <span>{s.bell ? 'Ring it!' : s.coins >= BELL ? 'Put it up' : `${BELL - s.coins} more coins`}</span>
            <i style={{ width: `${Math.min(100, (s.coins / BELL) * 100)}%` }} className="gold" />
          </div>
        )}
        {live && s.day === LAST && s.awake && (
          <div className="goal">
            <span>{s.all} folk on the hill</span>
            <span>{s.heads} of 4 friends tied</span>
            <i style={{ width: `calc((100% - 28px) * ${s.heads / 4})` }} className="gold" />
          </div>
        )}
        {live && s.awake && d.folk > 0 && s.secs > 5 && (
          <div className={'goal' + (face ? ' faced' : '')}>
            <span>
              <Pic k="folk" /> {s.folk} new{s.told && (s.state === 'day' || s.beds > 0) && <em><Pic k="bed" /> {s.beds} free</em>}
            </span>
            {!past ? (
              <span>{d.foe ? `${d.foe}: ${s.goal}` : `${s.goal} wanted`}</span>
            ) : s.lure ? (
              <span className="more">{s.lure.more} more: {s.lure.what}</span>
            ) : (
              <span className="more">+{s.extra}. Every 10: coins</span>
            )}
            {past ? (
              // beyond the visitor the bar starts anew, and a chest rolls towards the hand
              <>
                <i style={{ width: `calc((100% - 28px) * ${Math.min(1, s.extra / SECOND)})` }} className="gold" />
                <s style={{ left: `calc(14px + (100% - 28px) * ${AGAIN / SECOND})` }} />
                <svg className="chest" viewBox="0 0 34 28" aria-hidden style={{ left: `calc(100% - 30px - (100% - 60px) * ${Math.min(1, s.extra / SECOND) * 0.5})`, transform: `rotate(${-Math.min(SECOND, s.extra) * 14.4}deg)` }}>
                  <rect x="3" y="5" width="28" height="20" rx="4" /><path d="M3 13h28M17 5v20" /><circle cx="17" cy="13" r="3.4" />
                </svg>
              </>
            ) : (
              // folk now, the beds still open in pale, and a mark where the visitor stands
              <>
                <u style={{ width: `calc((100% - 28px) * ${Math.min(1, (s.folk + (s.state === 'day' && s.told ? s.beds : 0)) / s.goal / 1.25)})` }} />
                <i style={{ width: `calc((100% - 28px) * ${Math.min(1, s.folk / s.goal / 1.25)})` }} />
                <s />
              </>
            )}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {face && <img src={face} alt="" className={past ? 'beaten' : ''} />}
          </div>
        )}
        {live && s.settled && !s.air && !s.stone && (
          <RingIn on={() => ringIn(game.current)} />
        )}
        {live && s.awake && s.state === 'day' && (!s.air || s.day === LAST) && (s.sign ? <p className="line">Tomorrow: {s.sign[0].toLowerCase() + s.sign.slice(1)}</p> : line ? <p className="line">{line}</p> : null)}
        {live && s.waits && (
          <p className="line big">
            <b>{s.waits.secs} s.</b> Ring the lit streets: {s.waits.more} more{s.waits.what && ` for ${s.waits.what}`}
          </p>
        )}
        {hud && s.awake && s.state === 'day' && (
          <div className="day">
            <b>Day {s.day}</b>
            <span>
              <i style={{ width: `${(s.sun / 60) * 100}%` }} />
            </span>
          </div>
        )}
        {hud && (
          <button className="rest" onClick={() => pause(true)} aria-label="Pause">
            <i />
            <i />
          </button>
        )}
        {live && s.state === 'day' && s.shop && (
          <div className={'shelf' + (s.air ? ' away' : '')}>
            {show >= 0 && s.built > 2 && !s.armed && (
              <div className="goes" style={goesAt(s.shelf.findIndex((c) => c.k === show))}>
                <p>
                  <b>After this one {s.shelf.find((c) => c.k === show)?.next} coins</b>
                </p>
                {streetsOf(show, s.shelf.map((c) => c.k)).slice(0, 3).map((o) => (
                  <p key={o.name}>
                    {o.kinds.map((k) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img key={k} src={THUMBS[k]} alt={KINDS[k].name} />
                    ))}
                    <b>{o.name}</b>
                  </p>
                ))}
              </div>
            )}
            {s.shelf.map((c, n) => c.k < 0 ? <div key={'free' + n} className="card none" /> : (
              <button
                key={c.k}
                data-card={c.k}
                className={'card' + (c.can ? ' can' : '') + (s.sel === c.k ? ' sel' : '')}
                onPointerEnter={() => setHover(c.k)}
                onPointerLeave={() => setHover(-1)}
                onKeyDown={(e) => e.key === 'Enter' && hand.current!.take(game.current, c.k)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={THUMBS[c.k]} alt="" draggable={false} />
                <b>{s.floor?.k === c.k ? 'One floor' : KINDS[c.k].name}</b>
                <span>
                  <i className="coin" />
                  {s.floor?.k === c.k ? s.floor.c : c.cost}
                </span>
                {!c.can && <em style={{ width: `${c.fill * 5}%` }} />}
                <small>{n + 1}</small>
              </button>
            ))}
          </div>
        )}
        {hud && s.state === 'night' && s.late && road && screen === 'play' && <Road g={game.current} back={() => setRoad(false)} />}
        {hud && s.state === 'night' && s.late && !(road && s.free) && screen === 'play' && <Evening onward={s.free ? () => setRoad(true) : undefined} thumbs={THUMBS} s={s} g={game.current} taken={taken} take={(id) => setTaken((t) => [...t, id])} />}
        {hud && s.state === 'end' && screen === 'play' && s.last > 1 && <Rest g={game.current} />}
        {hud && s.state === 'end' && screen === 'play' && s.last === 1 && (
          <button className="plain skip" onClick={() => scene.current!.gran.skip()}>To the evening</button>
        )}
        {(screen === 'load' || screen === 'title') && (
          <div className="title">
            <h1>A Nice Quiet Hill</h1>
            <p>Just the place for a small town.</p>
            {screen === 'load' ? (
              <div className="row">
                <span className="wakes">The town wakes up</span>
              </div>
            ) : sure ? (
              <div className="row">
                <button data-first onClick={() => setSure(false)}>Keep the town</button>
                <button
                  className="plain tall"
                  onClick={() => {
                    forget();
                    setOld(null);
                    setSure(false);
                  }}
                >
                  Give it up
                </button>
              </div>
            ) : (
              <div className="row">
                <button data-first onClick={() => start(old)}>
                  {old ? (old.free ? 'Go on walking' : `Go on: day ${old.day}`) : 'Start'}
                </button>
                {old && <button className="plain tall" onClick={() => setSure(true)}>From the start</button>}
              </div>
            )}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/">Back to the arcade</a>
          </div>
        )}
        {screen === 'broken' && (
          <div className="card-big">
            <h2>The picture did not start</h2>
            <p>This browser has neither WebGPU nor WebGL 2.</p>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/">Back to the arcade</a>
          </div>
        )}
        {screen === 'pause' && (
          <Pause
            g={game.current}
            on={() => pause(false)}
            quiet={quiet}
            sound={() => {
              snd.current?.volume(quiet ? 0.6 : 0);
              setQuiet(!quiet);
            }}
            morning={
              dawn.current && s?.awake && s.state !== 'end'
                ? () => {
                    swapIn(JSON.parse(dawn.current) as Game);
                    pause(false);
                  }
                : undefined
            }
            visit={(d) => {
              if (visit(game.current, d)) pause(false);
            }}
            home={() => {
              if (homeward(game.current)) pause(false);
            }}
            anew={() => {
              forget();
              location.assign(location.pathname);
            }}
          />
        )}
      </div>
    </main>
  );
}
