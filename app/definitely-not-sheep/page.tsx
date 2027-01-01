'use client';
// Definitely Not Sheep: the page. Keys, the fixed 60 Hz loop, the three pictures of the beasts, a few words. Rules in
// lib/sheep-game.ts, drawing in lib/sheep-scene.ts. The cards (title, pause, end) are in cards.tsx. ?meadow is the test meadow.
import { useCallback, useEffect, useRef, useState } from 'react';
import { player, type Name, type Player } from '@/lib/sheep-bot';
import { walker, type Who } from '@/lib/sheep-walker';
import { FLOOR, NONE, TICK, create, stay, step, type Act, type Ev, type Game, type Input } from '@/lib/sheep-game';
import { ACTS, BEASTS, EVERYBODY, type Stroke } from '@/lib/sheep-icons';
import { ALL } from '@/lib/sheep-crowd';
import { PLACES } from '@/lib/sheep-places';
import { behind, larder } from '@/lib/sheep-road';
import { KEY as SAVE, beasts, blank, buy, everybody, finish, gearOf, hidden, read as readSave, type Save } from '@/lib/sheep-save';
import type { Cam, SheepScene } from '@/lib/sheep-scene';
import { SheepSound } from '@/lib/sheep-sound';
import { shown, speak, voice, type Shown } from '@/lib/sheep-words';
import { End, March, Pause, Title, type Out } from './cards';
import { Bell, Gate, Head, Lever, Net, Horn, Pic, Thought, Wolf, Wool } from './pics';
import './sheep.css';

type Screen = 'title' | 'play' | 'pause' | 'done' | 'wait';
const KEY: Record<string, 'l' | 'r' | 'u' | 'd'> = {
  ArrowLeft: 'l',
  ArrowRight: 'r',
  ArrowUp: 'u',
  ArrowDown: 'd',
  KeyA: 'l',
  KeyD: 'r',
  KeyW: 'u',
  KeyS: 'd',
};
const NAMES = ['Bull', 'Snake', 'Crane'],
  /** where each beast is first had */ SINCE = [1, 3, 5],
  FACES = 30,
  STRAYS = 6,
  FLIES = 8;
type Hud = Pick<Shown, 'n' | 'kind' | 'on' | 'act' | 'free' | 'deed' | 'ring' | 'tip' | 'delta' | 'calm'> & { bells: boolean[]; pic: number | 'wolf' | 'door' | 'horn' | null; wool: number; kinds: number; all: boolean; need: number };
export default function Page() {
  const canvas = useRef<HTMLCanvasElement>(null),
    word = useRef<HTMLDivElement>(null),
    card = useRef<(HTMLDivElement | null)[]>([]),
    [screen, setScreen] = useState<Screen>('title'),
    scr = useRef<Screen>('title'),
    [ready, setReady] = useState(false),
    [failed, setFailed] = useState(''),
    [bare, setBare] = useState(false),
    mark = useRef<(HTMLDivElement | null)[]>([]),
    mind = useRef<(HTMLDivElement | null)[]>([]),
    stray = useRef<(HTMLDivElement | null)[]>([]),
    fly = useRef<(HTMLDivElement | null)[]>([]),
    purse = useRef<HTMLSpanElement>(null),
    boast = useRef<HTMLDivElement>(null),
    sign = useRef<HTMLDivElement>(null),
    doorNo = useRef<HTMLDivElement>(null),
    why = useRef<HTMLDivElement>(null),
    [hud, setHud] = useState<Hud>({ n: FLOOR, kind: 0, on: false, act: 'none', free: false, deed: '', ring: 0, bells: [false, false, false], tip: '', delta: 0, pic: null, all: false, wool: 0, kinds: 1, need: 0 }),
    [save, setSave] = useState<Save>(blank),
    kept = useRef<Save>(save),
    [at, setAt] = useState(1),
    [out, setOut] = useState<Out | null>(null),
    talk = useRef<HTMLDivElement>(null),
    aim = useRef<HTMLDivElement>(null),
    wild = useRef<HTMLDivElement>(null),
    snd = useRef<SheepSound | null>(null),
    api = useRef<{ again: () => void; stay: () => void; play: (id: number) => void; gear: () => void; road: () => void; wear: () => void } | null>(null);
  const go = useCallback((s: Screen) => {
    scr.current = s;
    setScreen(s);
  }, []);
  /** changes what is kept, and keeps it */
  const keep = useCallback((f: (s: Save) => void) => {
    const s: Save = structuredClone(kept.current);
    f(s);
    kept.current = s;
    setSave(s);
    try {
      localStorage.setItem(SAVE, JSON.stringify(s));
    } catch {}
  }, []);
  const mute = useCallback(() => {
    keep((s) => {
      s.sound = !s.sound;
      snd.current?.setOn(s.sound);
    });
  }, [keep]);
  useEffect(() => {
    const q = new URLSearchParams(location.search),
      num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) || 0 : d),
      // the meadow is for the tests
      meadow = q.has('meadow'),
      seed = num('seed', 1),
      s = (snd.current = new SheepSound()),
      keys = { l: false, r: false, u: false, d: false },
      lastOf = { x: 0, z: 0 };
    try {
      kept.current = readSave(localStorage.getItem(SAVE));
    } catch {}
    setSave(kept.current);
    s.setOn(kept.current.sound);
    void s.prepare();
    let id = meadow ? 0 : Math.max(1, Math.min(PLACES.length - 1, num('place', kept.current.home ? 1 : kept.current.far)));
    setAt(id);
    /** the last place shows nothing of itself behind a card */
    const opts = (real = true) => ({ start: num('n', id ? Math.max(PLACES[id].from ?? FLOOR, kept.current.from[id] ?? FLOOR) : FLOOR), empty: q.has('empty') || (id === 10 && !real), small: num('small', 0), crowd: num('crowd', everybody(kept.current, id)), place: PLACES[id], gear: gearOf(kept.current), kinds: beasts(kept.current), paid: kept.current.paid[id], been: kept.current.paid });
    const botOf = () => (id ? walker((q.get('bot') || 'good') as Who, seed) : player((q.get('bot') || 'good') as Name, seed));
    let g: Game = create(seed, opts(q.has('play') || q.has('bot'))),
      bot: Player | null = q.has('bot') ? botOf() : null,
      sc: SheepScene | null = null,
      raf = 0,
      last = 0,
      acc = 0,
      hold = false,
      deed = false,
      more = false,
      pick = -1,
      calm = 0,
      settle = 0,
      alive = false,
      v = voice(),
      wordId = 0,
      gone = false;
    const frames: number[] = [],
      cpu: number[] = [],
      /** frames within a second after Space went down */ change: number[] = [];
    let pressed = -1e9;
    /** wool flies from where it was earned into the purse; a bite of clover without a number */
    let flies = 0;
    const flight = (n: number, x: number, z: number) => {
      const d = fly.current[flies++ % FLIES],
        c = canvas.current,
        to = purse.current?.getBoundingClientRect();
      if (!d || !c || !sc || !to || scr.current !== 'play') return;
      const [u, w] = sc.spot(x, 5, z),
        X = Math.max(40, Math.min(c.clientWidth - 90, u * c.clientWidth)),
        Y = Math.max(100, Math.min(c.clientHeight - 150, w * c.clientHeight));
      d.lastElementChild!.textContent = n > 1 ? `+${n}` : '';
      const s0 = n > 1 ? 1.5 : 0.8;
      d.animate(
        [
          { transform: `translate(${X}px,${Y}px) scale(.3)`, opacity: 0 },
          { transform: `translate(${X}px,${Y - 34}px) scale(${s0})`, opacity: 1, offset: 0.15 },
          { transform: `translate(${X}px,${Y - 40}px) scale(${s0})`, opacity: 1, offset: n > 1 ? 0.6 : 0.2 },
          { transform: `translate(${to.left + 8}px,${to.top + 4}px) scale(.8)`, opacity: 1 },
        ],
        { duration: n > 1 ? 1500 : 700, easing: 'ease-in' },
      );
      purse.current!.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25)', offset: 0.4 }, { transform: 'scale(1)' }], { duration: 260, delay: n > 1 ? 1450 : 660 });
    };
    /** something has just been bought: the beast beside the card is pleased */
    let glad = false;
    /** a card with the shop on it: beside it the beast stands, whole and in the light, for as long as it is open */
    const shop = () => id > 0 && (scr.current === 'done' || (scr.current === 'title' && kept.current.far > 1));
    const react = (e: Ev) => {
      if (e.type === 'wool') flight(e.n, e.x, e.z);
      if (e.type === 'munch') flight(1, e.x, e.z);
      // the gate shakes its sign, the picture chosen its head
      if (e.type === 'shy' && e.why === 'bells') why.current?.firstElementChild?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)', offset: 0.3 }, { transform: 'scale(1)' }], { duration: 420 });
      else if (e.type === 'shy' && e.why !== 'x')
        card.current[g.all ? ALL : g.kind]?.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(7px)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(0)' }], { duration: 380 });
      // the end is where she walks out, and nowhere else: when all of them are through, the card
      if (e.type === 'gate' && scr.current === 'play' && (id || !bot)) {
        hold = more = keys.l = keys.r = keys.u = keys.d = false;
        if (id) {
          let more = 0;
          const left = behind(g);
          keep((k) => {
            more = finish(k, id, g.count, g.road, g.place.goals(g.f).reduce((n, o) => Math.max(n, o.need), FLOOR), left.find((o) => o.where === hidden(id)?.where)?.n ?? 0, g.time);
          });
          setOut({ id, n: g.count, wool: more, left, more: larder(g) });
        }
        go('done');
      }
    };
    const read = (): Input => {
      const x = (keys.r ? 1 : 0) - (keys.l ? 1 : 0),
        z = (keys.d ? 1 : 0) - (keys.u ? 1 : 0),
        o = { x, z, hold, deed, pick, more };
      deed = false;
      pick = -1;
      return o;
    };
    const tick = (inp: Input) => {
      sc?.keepPrev(g);
      g.ev = [];
      step(g, inp);
      lastOf.x = inp.x;
      lastOf.z = inp.z;
      for (const e of g.ev) {
        sc?.on(e, g);
        s.on(e, g);
        react(e);
      }
      if (scr.current !== 'title') speak(g, v, inp, TICK);
    };
    // behind the title the flock shows what it can do
    const show = (): Input => {
      const t = g.time % 6.4,
        // in a stall there is no room to run about
        turn = id ? t % 3 < 0.12 : true;
      return { ...NONE, x: turn ? (g.time % 12.8 < 6.4 ? 1 : -1) : 0, z: 0, hold: t > 2.2 && t < 5.2, pick: t < 0.05 ? Math.floor(g.time / 6.4) % g.place.kinds : -1 };
    };
    /** beside the shop: it stands, turns to whoever looks, and each beast has its turn. Pleased, it bounces */
    const wears = (): Input => {
      if (glad && g.b.on && g.b.t > g.b.T) {
        glad = false;
        g.b.sqv = 9;
        g.b.say = 1;
        const e: Ev = { type: 'grow', n: g.b.n, more: 0 };
        sc?.on(e, g);
        s.on({ type: 'baa', n: 90, big: false }, g);
      }
      const t = g.time % 7;
      return { ...NONE, hold: true, pick: scr.current === 'title' && t < TICK * 1.5 ? Math.floor(g.time / 7) % g.place.kinds : -1 };
    };
    let hudT = 0;
    const words = (s: Shown) =>
      setHud((o) => {
        const h: Hud = { n: s.n, kind: s.kind, on: s.on, act: s.act, free: s.free, deed: s.deed, calm: s.calm, ring: s.ring, tip: scr.current === 'play' ? s.tip : '', delta: s.delta, pic: s.word?.pic ?? null, bells: g.place.id ? [] : g.bells.map((b) => b.rung), wool: kept.current.wool + (scr.current === 'play' ? s.wool : 0), kinds: g.place.kinds, all: !!g.crowd, need: s.gate?.need ?? 0 };
        return (['n', 'kind', 'on', 'act', 'free', 'deed', 'calm', 'ring', 'tip', 'delta', 'pic', 'wool', 'kinds', 'all', 'need'] as const).every((k) => o[k] === h[k]) && o.bells.join() === h.bells.join() ? o : h;
      });
    /** what hangs over somebody or lies at the edge of the picture. All of it keeps off the counter, the bells and the tiles */
    const TOP = 94,
      LOW = 128;
    const marks = (s: Shown) => {
      const c = canvas.current!,
        W = c.clientWidth,
        H = c.clientHeight;
      // the word stands as long as it is true
      let onThing = false;
      const e0 = word.current;
      if (e0) {
        const w = scr.current === 'play' ? s.word : null;
        if (w && w.id !== wordId) {
          e0.style.fontSize = `${Math.round(34 * w.size)}px`;
          e0.animate([{ transform: 'translate(-50%,0) scale(.5)' }, { transform: 'translate(-50%,0) scale(1.12)', offset: 0.6 }, { transform: 'translate(-50%,0) scale(1)' }], { duration: 180 });
        }
        const t0 = e0.lastElementChild!;
        if (w && t0.textContent !== w.text) t0.textContent = w.text;
        wordId = w?.id ?? wordId;
        // written on the thing itself, or in the middle above
        const p0 = w?.at && sc ? sc.spot(w.at.x, 7.5, w.at.z) : null,
          near = !!p0 && p0[0] > 0.04 && p0[0] < 0.96 && p0[1] > 0.02 && p0[1] < 0.9;
        e0.style.left = near ? `${Math.max(190, Math.min(W - 190, p0[0] * W))}px` : '';
        e0.style.top = near ? `${Math.max(TOP + 20, Math.min(H - LOW - 60, p0[1] * H - 24))}px` : '';
        onThing = near;
        e0.style.opacity = w ? '1' : '0';
      }
      // the word in the middle keeps its place, whatever hangs over somebody goes below it
      const said = scr.current === 'play' ? s.word : null,
        over = (x: number, y: number) => !!said && !onThing && y < 150 && Math.abs(x - W / 2) < 400;
      // where somebody speaks nothing else is written: worked out from the last picture, and that is near enough
      const speech = [talk.current, boast.current, onThing ? word.current : null].filter((e): e is HTMLDivElement => !!e && e.style.opacity === '1').map((e) => e.getBoundingClientRect()),
        covers = (x: number, y: number, w: number, h: number) => speech.some((q) => x - w < q.right && x + w > q.left && y - h < q.bottom && y + h > q.top);
      // over each wolf its opinion
      let m = 0;
      const seenIds = new Set<number>();
      for (const k of g.packs)
        for (const w of k.w) {
          const t = s.faces[m],
            e = mind.current[w.id];
          m++;
          if (!e || !sc) continue;
          seenIds.add(w.id);
          const [x, y] = t ? sc.spot(w.x, w.y + 7.8 - (w.sleep > 0.5 || w.stiff ? 1.6 : 0), w.z) : [0, 0],
            seen = !!t && x > -0.02 && x < 1.02 && y > (w.y > 9 ? -0.6 : -0.12) && y < 1;
          if (seen) {
            const X = Math.max(30, Math.min(W - 30, x * W));
            let Y = Math.max(TOP + 52, Math.min(H - LOW, y * H)) - 52;
            if (over(X, Y)) Y = 150;
            e.style.transform = `translate(${X - 26}px,${Y}px)`;
            if (e.dataset.t !== t) {
              e.dataset.t = t;
              e.firstElementChild!.animate([{ transform: 'scale(.4)' }, { transform: 'scale(1.35)', offset: 0.5 }, { transform: 'scale(1)' }], { duration: 260 });
            }
          }
          e.style.opacity = seen && !covers(Math.max(30, Math.min(W - 30, x * W)), Math.max(TOP + 52, Math.min(H - LOW, y * H)) - 26, 20, 20) ? '1' : '0';
        }
      for (let i = 0; i < FACES; i++) if (!seenIds.has(i) && mind.current[i]) mind.current[i]!.style.opacity = '0';
      // where one is: on a board in the corner, for the first seconds, out of everybody's way
      if (sign.current) sign.current.style.opacity = scr.current === 'play' && g.time < 5 ? '1' : '0';
      const b0 = boast.current;
      if (b0 && sc) {
        const o = s.bubble,
          [x, y] = o ? sc.spot(o.x, o.y + 6.4, o.z) : [0, 0],
          left = x * W > W - 330;
        if (o) {
          if (b0.textContent !== o.text) b0.textContent = o.text;
          const X = Math.max(30, Math.min(W - 30, x * W)) + (left ? -34 : 34);
          let Y = Math.max(TOP + 52, Math.min(H - LOW, y * H)) - 26;
          if (over(X, Y - 30) || (said && !onThing && Y < 180 && Math.abs(X - W / 2) < 520)) Y = 176;
          // beside its face, never over it
          b0.style.transform = `translate(${X}px,${Y}px) translate(${left ? -100 : 0}%,-50%)`;
        }
        b0.style.opacity = o && x > 0 && x < 1 && y > -0.8 && y < 1 ? '1' : '0';
      }
      // the two of them, each over their own head
      const t0 = talk.current;
      if (t0 && sc) {
        const o = scr.current === 'play' ? s.talk : null,
          d = o?.who ? g.enzo : g.dora,
          [x, y] = o ? sc.spot(d.x, d.y + (g.b.on ? 8.5 : 8), d.z) : [0, 0];
        if (o) {
          if (t0.dataset.who !== String(o.who)) t0.dataset.who = String(o.who);
          const [a, b] = t0.children;
          if (b.textContent !== o.text) {
            a.textContent = o.who ? 'Enzo' : 'Dora';
            b.textContent = o.text;
          }
          let Y = Math.max(TOP + 64, Math.min(H - LOW - 60, y * H));
          if (said && !onThing && Y < 190) Y = 190;
          // no room over a high beast: then behind its head, never before its face
          const X = x * W + (g.b.on && y * H < TOP + 60 ? (Math.cos(g.p.yaw) > 0 ? -300 : 300) : 0);
          const half = Math.max(120, t0.offsetWidth / 2) + 12;
          t0.style.transform = `translate(${Math.max(half, Math.min(W - half, X))}px,${Y}px) translate(-50%,-100%)`;
        }
        t0.style.opacity = o ? '1' : '0';
      }
      // what the shut door still takes, and why the gate is shut: written on the thing itself
      const on = (e: HTMLElement | null, o: { x: number; z: number } | null, h: number) => {
        if (!e || !sc) return;
        const [x, y] = o ? sc.spot(o.x, h, o.z) : [-9, 0],
          seen = !!o && x > 0.02 && x < 0.98 && y > 0.02 && y * H < H - LOW - 16;
        if (seen) {
          // a number that belongs to a thing goes up beside what is being said, never under it
          const X = Math.max(90, Math.min(W - 90, x * W));
          let Y = Math.max(TOP + 30, y * H);
          for (const q of speech) if (X - 60 < q.right && X + 60 > q.left && Y - 26 < q.bottom && Y + 26 > q.top) Y = q.top - 30 > TOP + 20 ? q.top - 30 : q.bottom + 30;
          e.style.transform = `translate(${X}px,${Y}px) translate(-50%,-50%)`;
        }
        e.style.opacity = seen && scr.current === 'play' ? '1' : '0';
      };
      // (while the word is there it says the number itself)
      on(doorNo.current, onThing ? null : s.door, g.siege && !g.f.gate.open ? 31 : 8.4);
      if (doorNo.current && s.door) {
        doorNo.current.dataset.how = s.door.how;
        doorNo.current.lastElementChild!.textContent = String(s.door.n);
      }
      on(why.current, onThing ? null : s.gate, 11);
      if (why.current && s.gate) why.current.dataset.how = s.gate.how;
      // at the edge: which way something lies that one cannot see
      const rim = (dx: number, dz: number, inner = 0): [number, number] => {
          const k = Math.min((W / 2 - 44 - inner) / Math.max(1e-3, Math.abs(dx)), (H / 2 - (dz < 0 ? 168 : 192) - inner) / Math.max(1e-3, Math.abs(dz)));
          return [W / 2 + dx * k, H / 2 + dz * k];
        },
        edge = (e: HTMLElement, dx: number, dz: number, [x, y] = rim(dx, dz)) => {
          e.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
          // its point sits on the rim of the board, however wide that is
          const a = Math.atan2(dz, dx),
            u = Math.cos(a),
            w = Math.sin(a),
            k = Math.min((e.offsetWidth / 2) / Math.max(1e-3, Math.abs(u)), (e.offsetHeight / 2) / Math.max(1e-3, Math.abs(w)));
          (e.firstElementChild as HTMLElement).style.transform = `translate(${u * k}px,${w * k}px) rotate(${a}rad)`;
        };
      const taken: [number, number][] = [];
      // (what already has its number written on it needs no second one)
      const signed = (o: { x: number; z: number }) => [[doorNo.current, s.door] as const, [why.current, s.gate] as const].some(([e, q]) => !!q && e?.style.opacity === '1' && Math.hypot(q.x - o.x, q.z - o.z) < 3);
      // the road: what comes next, and, with too few for it, where some are grazing
      const point = (e: HTMLElement | null, o: { x: number; z: number } | null, n: number) => {
        if (!e || !sc) return;
        const [x, y] = o ? sc.spot(o.x, 4, o.z) : [0, 0],
          dx = o ? o.x - g.p.x : 0,
          dz = o ? (o.z - g.p.z) * 0.75 : 0,
          seen = !o || (Math.hypot(dx, dz) < 75 && x > 0.05 && x < 0.95 && y > 0.09 && y * H < H - LOW - 20) || signed(o);
        e.style.opacity = seen || scr.current !== 'play' ? '0' : '1';
        if (seen) return;
        const a = Math.atan2(dz, dx),
          r = [0, 0.14, -0.14, 0.28, -0.28].map((k) => rim(Math.cos(a + k), Math.sin(a + k))),
          free = r.filter(([X, Y]) => taken.every(([u, w]) => Math.hypot((X - u) * 0.7, Y - w) > 74)),
          // (and never on what somebody is saying)
          to = free.find(([X, Y]) => !covers(X, Y, 62, 30)) ?? free[0] ?? r[0];
        to[0] = Math.max(78, Math.min(W - 78, to[0]));
        taken.push(to);
        edge(e, dx, dz, to);
        const t = n ? String(n) : '';
        if (e.lastElementChild!.textContent !== t) e.lastElementChild!.textContent = t;
      };
      if (g.place.id) {
        if (aim.current && s.aim) {
          aim.current.dataset.how = s.aim.how;
          // a machine of the wolves, not a door
          aim.current.dataset.who = s.aim.who ?? '';
          aim.current.dataset.kind = String(s.aim.kind ?? '');
          aim.current.dataset.foe = g.siege?.E.some((e) => e.st !== 'wait' && e.st !== 'gone' && e.x === s.aim!.x && e.z === s.aim!.z) ? '1' : '';
        }
        point(aim.current, s.aim, s.aim?.need ?? 0);
        point(wild.current, s.wild, 0);
      }
      (g.place.id ? [] : [...g.bells, { ...g.f.gate, rung: !g.done || g.at }]).forEach((b, i) => {
        const e = mark.current[i];
        if (!e || !sc) return;
        const [x, y] = sc.spot(b.x, 7, b.z),
          dx = b.x - g.p.x,
          dz = (b.z - g.p.z) * 0.75,
          seen = Math.hypot(dx, dz) < 75 && x > 0.05 && x < 0.95 && y > 0.09 && y < 0.8;
        e.style.opacity = b.rung || seen ? '0' : '1';
        if (!b.rung) taken.push(seen ? [x * W, y * H] : rim(dx, dz));
        if (!b.rung && !seen) edge(e, dx, dz);
      });
      // those that are hers and not with her: a small bell over them, or the way there
      let far = 0;
      for (let i = 0; i < STRAYS; i++) {
        const e = stray.current[i],
          o = s.strays[i];
        if (!e || !sc) continue;
        if (!o) {
          e.style.opacity = '0';
          continue;
        }
        const [x, y] = sc.spot(o.x, 4, o.z),
          near = Math.hypot(o.x - g.p.x, o.z - g.p.z) < 90 && x > 0.03 && x < 0.97 && y > 0.12 && y < 0.82;
        e.dataset.near = String(near);
        e.dataset.held = String(o.held);
        e.lastElementChild!.textContent = String(o.n);
        // two at the edge are enough: the nearest ones
        e.style.opacity = near ? (covers(x * W, y * H - 34, 34, 18) ? '0' : '1') : far++ < 2 ? '1' : '0';
        if (near) e.style.transform = `translate(${x * W}px,${Math.max(TOP + 26, y * H - 34)}px) translate(-50%,-50%)`;
        else {
          // never on top of a goal or of each other: along the edge until there is room
          const dx = o.x - g.p.x,
            dz = (o.z - g.p.z) * 0.75,
            a = Math.atan2(dz, dx),
            r = [0, 0.12, -0.12, 0.24, -0.24, 0.36, -0.36, 0.5, -0.5].map((q) => rim(Math.cos(a + q), Math.sin(a + q))),
            q = r.find(([X, Y]) => taken.every(([u, w]) => Math.hypot((X - u) * 0.8, Y - w) > 74)) ?? r[0];
          taken.push(q);
          edge(e, dx, dz, q);
        }
      }
    };
    /** while one waits: so much of it stands. It never goes back */
    let far = 0;
    const march = () => {
      far = Math.max(far, sc!.stands);
      document.querySelector<HTMLElement>('.dns-march')?.style.setProperty('--far', far.toFixed(3));
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!sc) return;
      const raw = now - last,
        t0 = performance.now();
      last = now;
      let dt = Math.min(0.05, raw / 1000 || TICK);
      // on a 60 Hz screen one tick is one picture, exactly
      if (Math.abs(dt - TICK) < 0.0035) dt = TICK;
      if (!alive) {
        march();
        sc.load.budget = 14;
        if (sc.ready && ++calm > 14) {
          alive = true;
          sc.fx.warm(false);
          setReady(true);
        }
        sc.draw(g, 0.001, 1);
        return;
      }
      if (raw < 1000) {
        frames.push(raw);
        if (now - pressed < 1200) change.push(raw);
      }
      // another place: a few pictures behind the cover, until everything in it has been drawn once
      if (scr.current === 'wait') march();
      if (scr.current === 'wait' && !hook.manual) {
        sc.load.budget = 14;
        sc.draw(g, 0.001, 1);
        if (sc.ready && ++settle > 10) go('play');
        return;
      }
      sc.load.budget = 5;
      sc.show = shop();
      if (hook.manual) return;
      if (scr.current !== 'pause') {
        acc = Math.min(acc + dt, 0.07);
        while (acc >= TICK - 1e-6) {
          acc -= TICK;
          tick(shop() ? wears() : scr.current === 'title' ? show() : scr.current === 'done' || scr.current === 'wait' ? NONE : bot ? bot(g) : read());
        }
      }
      s.tick(g, dt, scr.current === 'pause');
      sc.draw(g, scr.current === 'pause' ? 0 : dt, acc < 1e-5 ? 1 : acc / TICK);
      const claims = shown(g, v);
      marks(claims);
      if (now - hudT > 60) {
        hudT = now;
        words(claims);
        // how much of the picture the card leaves free, on its left
        // (the last of them has a picture of its own)
        const card = shop() && !(g.high && scr.current === 'done') ? document.querySelector(scr.current === 'done' ? '.dns-end' : '.dns-title.been') : null;
        sc.room = card ? Math.max(0.12, card.getBoundingClientRect().left / innerWidth) : 0;
      }
      cpu.push(performance.now() - t0);
    };
    const fresh = (real = true) => {
      g = hook.g = create(seed, opts(real));
      bot = q.has('bot') ? botOf() : null;
      acc = 0;
      hold = false;
      // (whoever has flown with everybody knows how)
      Object.assign(v, voice(), { flown: v.flown });
    };
    const again = () => {
      fresh();
      // the barn is whole again
      sc?.renew(g);
      go('play');
    };
    const start = () => {
      s.start();
      // (much has to be put up for it)
      if (id === 10 && !sc?.whole) return play(id);
      if (scr.current === 'title') {
        fresh();
        sc?.renew(g);
      }
      go('play');
    };
    /** on to a place: the same one at once, another as soon as it stands */
    const play = (to: number) => {
      s.start();
      to = Math.max(1, Math.min(PLACES.length - 1, to));
      if (to === id && !(id === 10 && !sc?.whole)) {
        // behind the title the flock has been showing off: from the beginning, then
        return again();
      }
      id = to;
      // (that number was meant for the first one)
      q.delete('n');
      setAt(id);
      // (from here on: or the old place, which has everything it needs, would take the cover away again)
      hook.manual = true;
      settle = far = 0;
      sc?.clear();
      go('wait');
      void (async () => {
        // one picture with the cover over it first
        await new Promise((f) => setTimeout(f, 60));
        const n = create(seed, opts());
        await sc?.move(n);
        fresh();
        sc?.renew(g);
        hook.manual = false;
        last = performance.now();
        settle = 0;
      })();
    };
    api.current = {
      again: () => (scr.current === 'title' ? start() : again()),
      stay: () => {
        stay(g);
        go('play');
      },
      play,
      road: () => {
        fresh(false);
        sc?.renew(g);
        go('title');
      },
      wear: () => {
        glad = true;
      },
      gear: () => {
        g.gear = gearOf(kept.current);
        if (sc) sc.shakeOn = kept.current.shake;
      },
    };
    const hook = {
      g,
      get claims() {
        return shown(g, v);
      },
      get scene() {
        return sc;
      },
      frames,
      cpu,
      change,
      manual: false,
      built: PLACES.length - 1,
      step: (inp: Partial<Input>, n = 1) => {
        for (let i = 0; i < n; i++) tick({ ...NONE, ...inp, deed: !!inp.deed && i === 0, pick: i ? -1 : (inp.pick ?? -1), more: !!inp.more });
      },
      /** the bot plays on until this happens (or so many ticks), then n more. Says how many it took */
      auto: (until: string, n = 0, most = 20000) => {
        let k = 0;
        if (until) while (k++ < most && !g.ev.some((e) => e.type + ('i' in e ? e.i : '') === until || e.type === until)) tick(bot ? bot(g) : NONE);
        for (let i = 0; i < n; i++) tick(bot ? bot(g) : NONE);
        return k;
      },
      /** from here on this one plays, however one came here */
      bot: (who: Who | '') => {
        bot = who ? walker(who, seed) : null;
      },
      draw: (dt = TICK) => sc?.draw(g, dt, 1),
      hud: () => {
        const s = shown(g, v);
        marks(s);
        words(s);
      },
      snd: s,
      get screen() {
        return scr.current;
      },
      go,
      start,
    };
    (window as unknown as { __sheep: typeof hook }).__sheep = hook;
    void (async () => {
      const { SheepScene: S } = await import('@/lib/sheep-scene');
      sc = await S.create(canvas.current!, g, q.has('webgl'), !q.has('nosigns'));
      if (gone) return sc.dispose();
      sc.shakeOn = kept.current.shake;
      sc.mode = (q.get('cam') as Cam) || 'ease';
      if (q.has('bare')) {
        // for pictures: no words. ?bare=all: no riders either
        sc.bare = q.get('bare') === 'all';
        setBare(true);
        sc.fx.off = q.has('nodust');
      }
      if (q.has('play') || q.has('bot')) go('play');
      last = performance.now();
      raf = requestAnimationFrame(frame);
    })().catch((e: unknown) => {
      console.error(e);
      setFailed(String(e));
    });
    let byKey = false;
    const down = (e: KeyboardEvent) => {
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        const k = KEY[e.code],
          st = scr.current;
        if (k || e.code === 'Space') e.preventDefault();
        if (e.repeat) return;
        s.start();
        if (e.code === 'KeyM') return mute();
        if (st === 'play') {
          if (k) keys[k] = true;
          else if (e.code === 'Space') {
            hold = true;
            pressed = performance.now();
          }
          else if (e.code === 'KeyX') deed = more = true;
          else if (/^(Digit|Numpad)[1-3]$/.test(e.code) && Number(e.code.slice(-1)) <= g.place.kinds) pick = Number(e.code.slice(-1)) - 1;
          else if (/^(Digit|Numpad)4$/.test(e.code) && g.crowd) pick = ALL;
          else if (e.code === 'Escape' || e.code === 'KeyP') go('pause');
          return;
        }
        if (e.code === 'Escape' && st === 'pause') return go('play');
        const L = [...document.querySelectorAll<HTMLElement>('[data-menu] button,[data-menu] a')],
          i = L.indexOf(document.activeElement as HTMLElement);
        if (e.code === 'Tab') byKey = true;
        // (from the first there is no way up, and from the last none down: the way out is never one step from the way on)
        if (k && L.length) {
          const main0 = L.findIndex((o) => o.hasAttribute('data-first'));
          byKey = i >= 0;
          L[i < 0 ? Math.max(0, main0) : Math.max(0, Math.min(L.length - 1, i + (k === 'r' || k === 'd' ? 1 : -1)))].focus();
        }
        else if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          // Enter goes on, unless the arrows have just gone somewhere else
          const main = L.find((o) => o.hasAttribute('data-first'));
          (byKey && i >= 0 ? L[i] : (main ?? L[0]))?.click();
          byKey = false;
        }
      },
      up = (e: KeyboardEvent) => {
        const k = KEY[e.code];
        if (k) keys[k] = false;
        if (e.code === 'Space') hold = false;
        if (e.code === 'KeyX') more = false;
      },
      blur = () => {
        keys.l = keys.r = keys.u = keys.d = hold = more = false;
        if (scr.current === 'play' && !bot && !hook.manual) go('pause');
      },
      size = () => sc?.size();
    addEventListener('keydown', down);
    addEventListener('keyup', up);
    addEventListener('blur', blur);
    addEventListener('resize', size);
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      removeEventListener('keydown', down);
      removeEventListener('keyup', up);
      removeEventListener('blur', blur);
      removeEventListener('resize', size);
      s.stop();
      sc?.dispose();
    };
  }, [go, mute, keep]);
  useEffect(() => {
    if (screen !== 'play') document.querySelector<HTMLElement>('[data-first]')?.focus();
  }, [screen, ready]);
  return (
    <main className="dns" data-ready={ready} data-screen={screen}>
      <canvas ref={canvas} />
      {!bare && screen === 'play' && (
        <>
          <div className="dns-top">
            <span className="dns-n">
              <Head />
              <span className="dns-num">{hud.n}</span>
              {hud.delta !== 0 && <b className={hud.delta > 0 ? 'up' : 'down'}>{hud.delta > 0 ? `+${hud.delta}` : `\u2212${-hud.delta}`}</b>}
            </span>
            {at > 0 && (
              <span className="dns-n dns-wool" ref={purse} data-none={!hud.wool}>
                <Wool />
                <span>{hud.wool}</span>
              </span>
            )}
            <span className="dns-bells" hidden={!hud.bells.length}>
              {hud.bells.map((b, i) => (
                <Bell key={i} on={b} />
              ))}
            </span>
          </div>
          {Array.from({ length: FACES }, (_, i) => (
            <div
              key={`m${i}`}
              className="dns-mind"
              ref={(e) => {
                mind.current[i] = e;
              }}
            >
              <Thought />
              <b />
            </div>
          ))}
          {Array.from({ length: STRAYS }, (_, i) => (
            <div
              key={`s${i}`}
              className="dns-mark dns-stray"
              ref={(e) => {
                stray.current[i] = e;
              }}
            >
              <i />
              <Head />
              <Wolf />
              <b />
            </div>
          ))}
          <div ref={doorNo} className="dns-need">
            <Horn />
            <Head />
            <b />
          </div>
          <div ref={why} className="dns-need">
            <Horn />
            {hud.need ? (
              <>
                <Head />
                <b>{hud.need}</b>
              </>
            ) : (
              <span>
                {hud.bells.map((b, i) => (
                  <Bell key={i} on={b} />
                ))}
              </span>
            )}
          </div>
          {Array.from({ length: FLIES }, (_, i) => (
            <div
              key={`f${i}`}
              className="dns-fly"
              ref={(e) => {
                fly.current[i] = e;
              }}
            >
              <Wool />
              <b />
            </div>
          ))}
          {at > 0 && (
            <div ref={sign} className="dns-sign">
              <b>{at}</b>
              {PLACES[at].name}
            </div>
          )}
          <div ref={boast} className="dns-boast" />
          <div ref={talk} className="dns-talk">
            <i />
            <span />
          </div>
          <div ref={aim} className="dns-mark dns-aim">
            <i />
            <Horn />
            <Wolf />
            <Net />
            <Lever />
            <Pic of={BEASTS[1]} />
            {BEASTS.map((q, i) => (
              <span key={i} className="dns-his">
                <Pic of={q} />
              </span>
            ))}
            <Gate />
            <b />
          </div>
          <div ref={wild} className="dns-mark dns-wild">
            <i />
            <Head />
            <b />
          </div>
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="dns-mark"
              ref={(e) => {
                mark.current[i] = e;
              }}
            >
              <i />
              {i < 3 ? <Bell on /> : <Gate />}
            </div>
          ))}
          <div className="dns-bar" data-calm={hud.calm}>
            {hud.tip && <div className="dns-tip">{hud.tip}</div>}
            <div className={hud.on ? 'dns-key wide on' : 'dns-key wide'}>
              <kbd>Space</kbd>
            </div>
            {NAMES.map((n, i) => {
              const has = !at || i < hud.kinds;
              // the next one stands there as a grey shape
              if (!has && i > hud.kinds) return null;
              return (
                <div
                  key={n}
                  ref={(e) => {
                    card.current[i] = e;
                  }}
                  aria-label={has ? n : 'not yet'}
                  className={!has ? 'dns-card dns-later' : hud.kind === i ? 'dns-card on' : 'dns-card'}
                >
                  <Pic of={BEASTS[i]} />
                  {has && <span>{n.toLowerCase()}</span>}
                  {has ? <kbd>{i + 1}</kbd> : <em>Place {SINCE[i]}</em>}
                </div>
              );
            })}
            {at > 0 && hud.all && (
              <div
                ref={(e) => {
                  card.current[ALL] = e;
                }}
                aria-label="Everybody"
                className={hud.kind === ALL ? 'dns-card dns-all on' : 'dns-card dns-all'}
              >
                <Pic of={EVERYBODY} />
                <span>everybody</span>
                <kbd>4</kbd>
              </div>
            )}
            <div key={hud.act} data-act={hud.act} className={`dns-key deed${hud.act === 'none' && hud.calm !== 'x' ? ' off' : hud.free ? ' jump' : ' jump wait'}`}>
              <kbd>X</kbd>
              {hud.act !== 'none' && <Pic of={ACTS[hud.act]} />}
              <span>
                {hud.act === 'baa' && hud.ring > 0 && hud.ring < 1 && (
                  <i className="dns-mind" data-t="laugh">
                    <Thought />
                  </i>
                )}
                {hud.deed}
              </span>
              {hud.ring > 0 && (
                <svg className={hud.ring < 1 ? 'dns-ring' : 'dns-ring full'} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
                  <rect x="3" y="3" width="94" height="94" rx="14" pathLength="100" strokeDasharray={`${100 * hud.ring} 200`} />
                </svg>
              )}
            </div>
          </div>
        </>
      )}
      <div ref={word} className="dns-word" aria-live="polite">
        {hud.pic === 'wolf' ? (
          <i className="dns-mind" data-t="laugh">
            <Thought />
          </i>
        ) : hud.pic === 'horn' ? (
          <Horn />
        ) : hud.pic === 'door' ? (
          <Head />
        ) : (
          hud.pic !== null && (
            <span className="dns-who">
              <Pic of={BEASTS[hud.pic]} />
              <kbd>{hud.pic + 1}</kbd>
            </span>
          )
        )}
        <b />
      </div>
      {screen === 'wait' && (
        <div className="dns-cover">
          {at > 0 && PLACES[at].name}
          <March />
        </div>
      )}
      {!bare && screen === 'title' && (
        <Title
          ready={ready}
          failed={failed}
          save={save}
          at={at}
          built={PLACES.length - 1}
          onStart={() => (at ? api.current?.play(at) : api.current?.again())}
          onPlace={(i) => api.current?.play(i)}
          onBuy={(w) => {
            keep((s) => void buy(s, w));
            api.current?.gear();
            api.current?.wear();
          }}
        />
      )}
      {screen === 'pause' && (
        <Pause
          save={save}
          kinds={at ? hud.kinds : 3}
          all={hud.all}
          voice={at ? PLACES[at].voice : true}
          from={at ? Math.max(PLACES[at].from ?? FLOOR, save.from[at] ?? FLOOR) : 0}
          onResume={() => go('play')}
          onAgain={() => api.current?.again()}
          onRoad={at && save.home ? () => api.current?.road() : null}
          onSound={mute}
          onShake={() => {
            keep((s) => {
              s.shake = !s.shake;
            });
            api.current?.gear();
          }}
        />
      )}
      {screen === 'done' &&
        (at && out ? (
          <End
            out={out}
            save={save}
            built={PLACES.length - 1}
            onNext={() => api.current?.play(at + 1)}
            onAgain={() => api.current?.again()}
            onRoad={() => api.current?.road()}
            onBuy={(w) => {
              keep((s) => void buy(s, w));
              api.current?.gear();
              api.current?.wear();
            }}
          />
        ) : (
          <section className="dns-panel" data-menu>
            <h2>Out through the gate</h2>
            <p>{hud.n} sheep came out with you.</p>
            <button data-first onClick={() => api.current?.stay()}>
              Stay in the meadow
            </button>
            <button onClick={() => api.current?.again()}>Once more from the start</button>
            <a href="/">Back to the arcade</a>
          </section>
        ))}
    </main>
  );
}
