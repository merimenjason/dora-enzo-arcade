'use client';
// Halley's Backhand: the page. Keys, the fixed 60 Hz loop, the score, the purse, key prompts beside whoever needs them, the
// match-point replay (the rules run again from a copy), the shelf after each match and the save. Rules in lib/halley-game.ts,
// drawing in lib/halley-scene.ts.
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  limit,
  intro,
  INTRO,
  NONE,
  TICK,
  create,
  aimSpot,
  asks,
  step,
  type Ev,
  type Game,
  type Input,
  has,
  zone,
} from '@/lib/halley-game';
import { LAST, LEARNT, RIVALS, SHOP, WHOSE } from '@/lib/halley-rivals';
import {
  SAVE_KEY,
  freshSave,
  nextYear,
  parseSave,
  reached,
  gift,
  settle,
  startAt,
  type Save,
} from '@/lib/halley-save';
import { AWAY, LATE, LAZY, SKILLS, bot as makeBot } from '@/lib/halley-bot';
import { HalleySound } from '@/lib/halley-sound';
import type { HalleyScene } from '@/lib/halley-scene';
import './halley.css';

type Screen =
  | 'title'
  | 'wait'
  | 'play'
  | 'pause'
  | 'settings'
  | 'replay'
  | 'card'
  | 'ending';
interface Pop {
  id: number;
  text: string;
  x: number;
  y: number;
  z: number;
}
interface Card {
  win: boolean;
  us: number;
  them: number;
  won: number;
  who: number;
  first: boolean;
}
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
/** Start can be seen before the page's scripts have come. A press until then is kept here (and Start throbs to
 *  say it was felt), and the page acts on it as soon as it runs. */
const EARLY = `(() => {
  const q = () => document.querySelector('[data-first]');
  const felt = () => {
    if (window.__hbEarly) return;
    window.__hbEarly = 1;
    q().animate([{ opacity: 1 }, { opacity: 0.55 }, { opacity: 1 }], { duration: 900, iterations: Infinity });
  };
  const key = (e) => {
    const a = document.activeElement;
    if ((e.code === 'Enter' || e.code === 'Space') && q() && (a === document.body || a === q())) {
      e.preventDefault();
      felt();
    }
  };
  const click = (e) => {
    if (q() && q().contains(e.target)) felt();
  };
  addEventListener('keydown', key, true);
  addEventListener('click', click, true);
  window.__hbLate = () => {
    removeEventListener('keydown', key, true);
    removeEventListener('click', click, true);
    const was = window.__hbEarly;
    window.__hbEarly = 0;
    return !!was;
  };
})()`;
/** whose habit he has just put on */
const likeWhom = (g: Game) => {
  const id = g.trick && WHOSE[g.trick];
  if (!id) return '';
  return id === RIVALS[g.who].id
    ? 'OWN TRICK AGAIN!'
    : `LIKE ${RIVALS.find((r) => r.id === id)!.short.toUpperCase()}!`;
};
/** the loose slab, with the keys that aim at it */
const slabTip = (g: Game) => {
  const q = g.dents[0];
  if (!q) return '';
  const a = zone(q.x, q.z),
    s = a.x < 0 ? 'Left' : a.x > 0 ? 'Right' : '',
    // Up goes back to the middle as well, so the side comes after it
    k = a.z > 0 ? [s, 'Down'] : a.z < 0 ? ['Up', s] : [s],
    t = k
      .filter(Boolean)
      .join(a.z < 0 ? ', then ' : ' and ')
      .replace(' Down', ' down');
  return t ? `${t}: the loose slab` : 'Straight ahead: the loose slab';
};
/** the answer to a press of Space that has set nothing off */
const WORD: Record<string, string> = {
  late: 'TOO LATE',
  early: 'TOO EARLY',
  low: 'TOO LOW TO SMASH',
  once: 'THE PAN: ONCE A POINT',
  need: 'NO NEED',
  on: 'ON IT!',
  mate: 'ENZO’S BALL',
  down: 'GET UP FIRST',
  run: 'RUN TO THE RING',
  called: 'ONE CALL A POINT',
  never: 'ONLY THE BACKHAND NOW',
  falls: 'SMASH THE NEXT ONE',
};
/** said once, after the first one of all */
const SAVES = 'A save leaves them flat. Smash now: no other save can help';
/** what Halley says: before the first ball of the match, and at the point that decides it */
const halleySays = (g: Game) =>
  g.who !== LAST
    ? ''
    : g.stage === 3
      ? g.state === 'serve' || (g.state === 'rally' && !g.backs)
        ? `My backhand. Nobody holds it ${g.show > 1 ? 'twice' : 'three times'}`
        : ''
      : g.year < 2 && !g.points.length && (g.state === 'serve' || g.hits < 2)
        ? 'You came all this way. Look which side I leave'
        : '';
/** one that came back: what to do next time */
const WHY: Record<string, string> = {
  at: 'RIGHT AT HIM! AIM AWAY',
  soft: 'TOO SOFT! SPACE: SMASH',
  never: 'ONLY HER BACKHAND IS LEFT',
};
/** his own habit has put him on the floor, and up it goes: this is the moment */
const NOW: Record<string, string> = {
  through: 'THE LADDER IS BROKEN',
  dazzle: 'SHE SEES NOTHING',
  topple: 'HE FELL OVER',
  beach: 'SHE IS STUCK',
  tangle: 'LEGS IN A KNOT',
  kick: 'SLAB IN THE FACE',
  slip: 'SLIPPED',
};
/** what to do about the habit he is showing now */
const tipOf = (g: Game) =>
  ((has(g, 'dents') && slabTip(g)) ||
    RIVALS.find((r) => g.trick && r.id === WHOSE[g.trick])?.tip) ??
  RIVALS[g.who].tip;
/** one picture out of a strip of tiles */
const Tile = ({
  i,
  of,
  raw,
}: {
  i: number;
  of: 'rivals' | 'shelf';
  raw?: boolean;
}) => (
  <span
    className={`hb-tile ${of}`}
    aria-hidden
    style={{
      backgroundPosition: `${(i / (of === 'rivals' ? 8 : 7)) * 100}% ${raw ? 100 : 0}%`,
    }}
  />
);
/** keys drawn on the court, with a word for what they do */
const Keys = ({ k }: { k: string }) => {
  const [key, ...rest] = k.split(' '),
    word = rest.join(' ');
  if (!k) return null;
  if (key === 'HOLE') return <strong className="hb-slab hot">THE HOLE!</strong>;
  if (key === 'SLAB') return <strong className="hb-slab">THE SLAB!</strong>;
  if (word === 'BALLS') return <strong className="hb-slab">{k}</strong>;
  if (key === 'ARROWS')
    return (
      <div className="hb-arrows">
        <i style={{ left: 41, top: 0 }}>↑</i>
        <i style={{ left: 2, top: 40 }}>←</i>
        <i style={{ left: 41, top: 40 }}>↓</i>
        <i style={{ left: 80, top: 40 }}>→</i>
      </div>
    );
  return (
    <div>
      <span
        className={`hb-key${key === 'WAIT' || key === 'RUN' ? ' wait' : key === 'SPACE!' ? ' now' : ''}`}
      >
        {key === 'DOWN' ? <big>↓</big> : key.replace('!', '')}
      </span>
      {(word || key === 'DOWN') && <b>{word || 'short'}</b>}
    </div>
  );
};
/** what the keys do: in Pause and in Settings */
const Controls = () => (
  <dl className="hb-keys">
    <dt>Arrows</dt>
    <dd>run. At the ring: aim (Up: middle)</dd>
    <dt>Space</dt>
    <dd>serve, smash, dive, brace</dd>
    <dt>Esc</dt>
    <dd>pause</dd>
    <dt>M</dt>
    <dd>sound</dd>
  </dl>
);
const HIM = ['HIM', 'HIM', 'HIM', 'THEM', 'HER', 'HIM', 'HER', 'HIM', 'HER'],
  YEARS = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth'];
const learntFrom = (who: number) =>
  RIVALS.find((r) => r.id === WHOSE[LEARNT[RIVALS[who].id]])!;
const yearName = (n: number) => `The ${YEARS[n] ?? `${n}th`} year`;
/** only the endings that would puzzle somebody have a word. It comes when the flash has gone */
const WORDS: Partial<Record<string, string>> = {
  burst: 'TOO HOT! IT BURST!',
  sky: 'BACK TO THE SKY!',
  hole: 'DOWN THE HOLE!',
  out: 'OUT!',
};
/** aimed twice, or gone on long enough without: then the next thing */
const aims = (D: Record<string, number>) =>
  (D.aimed ?? 0) >= 2 || (D.touch ?? 0) >= 9;
/** the first match says one thing at a time, and only until it has been done */
const teach = (g: Game, D: Record<string, number>) =>
  g.b.f?.high && (D.smash ?? 0) < 1
    ? 'A high one! Space: smash'
    : (D.touch ?? 0) < 2
      ? 'Run to the ring. Dora hits by herself'
      : !aims(D)
        ? 'Tap an arrow: the mark on his side goes there'
        : !(D.flop ?? 0)
          ? 'Down: a short one. He belly-flops'
          : '';
/** what is said about the number, once each */
const PAY =
    'Every hit adds to the number. It pays a third now, the rest if you win the match',
  HOT = [
    '',
    'Too hot: whoever misses it now is blown away',
    'Too hot: hit it once more and it bursts on his side',
  ];

/** time for a hint: a match lost to him, two points behind him, or a whole point without finding what beats him */
const lost = (g: Game) =>
  g.show > 0 ||
  (g.score[1] >= 2 && g.score[1] >= g.score[0]) ||
  (g.who > 0 && g.points.length > 0 && g.stats.firstTrick < 0);
/** the nearest button that way on the screen, if there is one */
const toward = (L: HTMLElement[], i: number, k: 'l' | 'r' | 'u' | 'd') => {
  if (i < 0) return null;
  const c = (e: HTMLElement) => {
      const r = e.getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    },
    [x, y] = c(L[i]);
  let best: HTMLElement | null = null,
    m = 1e9;
  for (const e of L) {
    const [a, b] = c(e),
      dx = a - x,
      dy = b - y,
      go = k === 'l' ? -dx : k === 'r' ? dx : k === 'u' ? -dy : dy,
      off = k === 'l' || k === 'r' ? Math.abs(dy) : Math.abs(dx);
    if (go > 8 && go + off * 3 < m) {
      m = go + off * 3;
      best = e;
    }
  }
  return best;
};

export default function Page() {
  const canvas = useRef<HTMLCanvasElement>(null),
    flash = useRef<HTMLDivElement>(null),
    main = useRef<HTMLElement>(null),
    scene = useRef<HalleyScene | null>(null),
    sound = useRef<HalleySound | null>(null),
    game = useRef<Game | null>(null),
    keys = useRef({ ...NONE }),
    hit = useRef(false),
    auto = useRef<((g: Game) => Input) | null>(null),
    manual = useRef(false);
  const [ready, setReady] = useState(false),
    [failed, setFailed] = useState(''),
    [screen, setScreen] = useState<Screen>('title'),
    [save, setSave] = useState<Save>(freshSave),
    [score, setScore] = useState<[number, number]>([0, 0]),
    [who, setWho] = useState(0),
    [purse, setPurse] = useState(0),
    [pops, setPops] = useState<Pop[]>([]),
    [cue, setCue] = useState(''),
    [name, setName] = useState(0),
    [tip, setTip] = useState(''),
    [call, setCall] = useState(''),
    /** his last-ditch saves in this point: left, and to begin with */ [
      saves,
      setSaves,
    ] = useState<[number, number]>([0, 0]),
    [aim, setAim] = useState(''),
    [talk, setTalk] = useState(''),
    /** Halley's backhand held: how many times, of how many */ [
      count,
      setCount,
    ] = useState<[number, number] | null>(null),
    [card, setCard] = useState<Card | null>(null);
  const scr = useRef<Screen>('title'),
    back = useRef<Screen>('title'),
    saveR = useRef<Save>(freshSave()),
    // the title may be pressed from the first moment on, so it does not count as just opened
    at = useRef(-1000),
    cueEl = useRef<HTMLDivElement>(null),
    aimEl = useRef<HTMLDivElement>(null),
    callT = useRef(0),
    countT = useRef(0),
    /** the last point in which Halley's side was pointed out */ told =
      useRef(-1),
    /** the coloured moon has been looked at long enough */ enough =
      useRef(false),
    chose = useRef(false),
    held = useRef('0000'),
    /** pressed since the last tick: a short tap between two frames still counts */ taps =
      useRef<Partial<Input>>({}),
    /** the match asked for before its place was ready */ wanted = useRef<
      number | null
    >(null),
    bar = useRef<HTMLElement>(null),
    cardR = useRef<Card | null>(null),
    popEls = useRef(new Map<number, HTMLDivElement>()),
    popList = useRef<Pop[]>([]),
    popId = useRef(0),
    shown = useRef(0),
    done = useRef<Record<string, number>>({}),
    /** what his habit has just done to him */ fell = useRef(''),
    snaps = useRef<{ g: Game; n: number }[]>([]),
    inputs = useRef<Input[]>([]),
    floor = useRef<number[][] | null>(null),
    after = useRef<number[][] | null>(null),
    reel = useRef<{ g: Game; n: number; acc: number } | null>(null),
    paid = useRef(false),
    stats = useRef({
      frames: [] as number[],
      log: [] as (string | number)[][],
    });
  const go = useCallback((s: Screen) => {
    scr.current = s;
    at.current = performance.now();
    keys.current = { ...NONE };
    taps.current = {};
    hit.current = false;
    setScreen(s);
    sound.current?.hush(s !== 'play' && s !== 'replay');
    if (scene.current && s !== 'wait')
      scene.current.view =
        s === 'title' || (s === 'settings' && back.current === 'title')
          ? 'title'
          : s === 'replay'
            ? 'replay'
            : s === 'card' || s === 'ending'
              ? 'card'
              : 'play';
  }, []);
  const write = useCallback((f: (s: Save) => void) => {
    const s = structuredClone(saveR.current);
    f(s);
    saveR.current = s;
    setSave(s);
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(s));
    } catch {
      /* a private window: play on without saving */
    }
  }, []);
  const query = () => new URLSearchParams(window.location.search);

  /** a match, from the first serve */
  const begin = useCallback(
    (n: number) => {
      const q = query(),
        s = saveR.current,
        seed =
          (Number(q.get('seed')) ||
            (Math.floor(performance.now()) % 9973) + 1) +
          s.played * 101,
        g = create(seed, n, s.kit, s.lost[n] ?? 0, s.year);
      game.current = g;
      snaps.current = [];
      inputs.current = [];
      paid.current = false;
      reel.current = null;
      after.current = null;
      const sc = scene.current;
      if (sc) {
        sc.shakeOn = s.shake;
        sc.setGame(g, reached(s));
        sc.cut();
        floor.current = sc.floor();
      }
      const b = q.get('bot');
      auto.current = b
        ? makeBot(
            seed,
            b in SKILLS
              ? SKILLS[b]
              : b === 'late'
                ? LATE
                : b === 'away'
                  ? AWAY
                  : LAZY[b],
          )
        : null;
      popList.current = [];
      setPops([]);
      setScore([0, 0]);
      setWho(n);
      setName((v) => v + 1);
      setCard(null);
      setTip('');
      setCall('');
      setSaves([0, 0]);
      setCount(null);
      told.current = -1;
      enough.current = false;
      setReady(true);
      wanted.current = null;
      sound.current?.start(s.sound, s.music);
      go('play');
    },
    [go],
  );
  /** the same, for the buttons: if the place is not ready yet, a card says so and shows how far it is */
  const play = useCallback(
    (n: number) => {
      const far = reached(saveR.current),
        sc = scene.current;
      if (sc?.prepared(n, far) || sc?.stands(n, far)) {
        begin(n);
        return;
      }
      wanted.current = n;
      setWho(n);
      setCard(null);
      go('wait');
    },
    [begin, go],
  );
  /** after Halley: the same nine again, each with something new */
  const again = useCallback(() => {
    write(nextYear);
    play(0);
  }, [play, write]);
  const start = useCallback(() => {
    if (saveR.current.beaten > LAST) write(nextYear);
    sound.current?.start(saveR.current.sound, saveR.current.music);
    sound.current?.ui('go');
    play(Math.min(LAST, saveR.current.beaten));
  }, [play, write]);
  const finish = useCallback(() => {
    const g = game.current!,
      win = g.score[0] >= g.need;
    reel.current = null;
    // however far the replay had got: the place as the match has left it
    if (after.current) scene.current?.court.restore(after.current);
    after.current = null;
    if (win && g.who === LAST) scene.current?.halleySits();
    setCard((c) => c);
    go(win && g.who === LAST ? 'ending' : 'card');
  }, [go]);
  const say = useCallback((text: string, x: number, y: number, z: number) => {
    const p: Pop = { id: ++popId.current, text, x, y, z };
    // the same again takes the place of the one before
    popList.current = [
      ...popList.current.filter((q) => q.text !== text).slice(-1),
      p,
    ];
    setPops(popList.current);
    window.setTimeout(() => {
      popList.current = popList.current.filter((q) => q.id !== p.id);
      popEls.current.delete(p.id);
      setPops(popList.current);
    }, 1150);
  }, []);

  /** one line, large, under the score: nothing on the court is behind it */
  const shout = useCallback((text: string) => {
    window.clearTimeout(callT.current);
    setCall(text);
    callT.current = window.setTimeout(() => setCall(''), 1700);
  }, []);

  /** what the page itself does about what happened */
  const hear = useCallback(
    (evs: Ev[]) => {
      const g = game.current!,
        p = g.p,
        r = g.r,
        S = stats.current,
        did0 = (k: string) => done.current[k] ?? 0,
        did = (k: string) => {
          done.current[k] = (done.current[k] ?? 0) + 1;
        };
      for (const e of evs) {
        if (e.type in NOW) fell.current = e.type;
        if (e.type === 'ready') {
          floor.current = scene.current?.floor() ?? null;
          snaps.current = [];
          inputs.current = [];
          setSaves([g.guts, g.guts0]);
          fell.current = '';
          if (e.match) shout('MATCH POINT');
          else if (g.guts0 && !did0('guts') && saveR.current.hints) {
            did('guts');
            shout(
              `${RIVALS[g.who].name}: ${g.guts0 > 1 ? 'TWO SAVES' : 'ONE SAVE'} A POINT`,
            );
          }
          if (lost(g) && saveR.current.hints) setTip(tipOf(g));
          else if (
            saveR.current.hints &&
            g.score[0] &&
            !did0('pay') &&
            (g.who || !teach(g, done.current))
          ) {
            did('pay');
            setTip(PAY);
          }
        } else if (e.type === 'boom') {
          setScore([...g.score]);
          const v = e.side ? r : p;
          if (WORDS[e.how!]) {
            const x = e.how === 'out' ? e.x! * 0.8 : v.fx * 0.7;
            window.setTimeout(() => {
              if (game.current === g)
                say(WORDS[e.how!]!, x, 3.4, e.side ? -4 : 3.5);
            }, 600);
          }
          setTip('');
          S.log.push([
            'boom',
            +g.real.toFixed(1),
            e.how!,
            e.side!,
            e.hits!,
            +e.heat.toFixed(1),
            performance.now() | 0,
          ]);
        } else if (e.type === 'touch' && e.who === 0) {
          did('touch');
          if (e.how === 'drive') {
            did('pan');
            say('BIG PAN!', p.x, 0, p.z + 1.3);
          }
          if (e.how === 'brace') {
            did('brace');
            if (g.b.hold?.from === 'backhand') {
              setCount([g.backs + 1, g.show > 1 ? 2 : 3]);
              window.clearTimeout(countT.current);
              countT.current = window.setTimeout(() => setCount(null), 1500);
            } else say('HELD IT!', p.x + (p.x > 1 ? -3.6 : 3.6), 1, p.z);
          }
          if (e.sm) did('smash');
        } else if (e.type === 'dive' && !e.how) did('dive');
        else if (e.type === 'early') say(WORD.early, p.x, 3, p.z);
        else if (e.type === 'word') say(WORD[e.how!], p.x, 3, p.z);
        else if (e.type === 'enzo' && e.how === 'save')
          say('ENZO!', e.x!, 2.8, e.z!);
        else if (e.type === 'high') {
          did('high');
          if (g.r.out && e.how !== 'save' && NOW[fell.current])
            shout(`${NOW[fell.current]}! SMASH!`);
        } else if (e.type === 'again') shout('TRY AGAIN!');
        else if (e.type === 'touch' && e.how === 'flop') did('flop');
        else if (e.type === 'guts') {
          setSaves([g.guts, g.guts0]);
          // spent: what comes now is hers to put away
          shout(
            e.sm
              ? 'LAST-DITCH SAVE! SMASH AGAIN'
              : 'LAST-DITCH SAVE! NOW SMASH IT',
          );
          if (!did0('saved') && saveR.current.hints) setTip(SAVES);
          did('saved');
        } else if (e.type === 'gone') {
          setSaves([0, g.guts0]);
          // the pan has just broken one of them itself
          const pan = evs.some((q) => q.type === 'crack');
          shout(
            `${pan ? 'BIG PAN! ' : ''}${pan || e.n! > 1 ? 'SAVES' : 'SAVE'} GONE!`,
          );
        } else if (e.type === 'why')
          say(
            e.how === 'at' ? WHY.at.replace('HIM', HIM[g.who]) : WHY[e.how!],
            r.x,
            3.6,
            r.z,
          );
        else if (e.type === 'dent') {
          if (saveR.current.hints && (lost(g) || did0('slab') < 2))
            setTip(slabTip(g));
          did('slab');
        } else if (e.type === 'kick') setTip('');
        else if (e.type === 'far' && e.how === 'teach')
          setTip('Too far to run. Space: she dives');
        else if (e.type === 'spring') say('SPRING!', p.x, 2.6, p.z);
        else if (e.type === 'rash') say('SOFT! RUN FOR THAT', p.x, 2.6, p.z);
        else if (e.type === 'crack') {
          setSaves([g.guts, g.guts0]);
          shout('BIG PAN! ONE SAVE LESS');
        } else if (e.type === 'thrown') shout('BIG PAN! KNOCKED BACK');
        else if (e.type === 'burn') shout('FURNACE BAT! STRAIGHT THROUGH');
        else if (e.type === 'heron') {
          const w = g.sign && aimSpot(g.sign);
          say('SHOW ME!', p.x, 3, p.z);
          if (w) say('HERE!', w.x * 1.15, 1.9, w.z);
        } else if (e.type === 'sweep') {
          // on her first two, and again after every point she has won
          const n = g.points.length;
          if (
            g.call !== 2 &&
            saveR.current.hints &&
            (did0('sweep') < 2 ||
              (g.points.at(-1)?.w === 1 && told.current < n))
          ) {
            told.current = n;
            did('sweep');
            say('SHE LEFT THIS SIDE!', -e.x! * 3.4, 2.5, -5.4);
          }
        } else if (e.type === 'wind') say('PLAY IT AGAIN!', 0, 4, 2);
        else if (e.type === 'trick') {
          const t = likeWhom(g);
          // his name is still up at the first serve
          if (t && (g.who === 7 || (g.year > 1 && g.points.length)))
            say(t, 0, g.points.length ? 4.4 : 2.6, -4);
        } else if (e.type === 'act')
          say(e.n === 2 ? 'LIGHTS OUT' : 'THE BACKHAND', 0, 4.4, -3);
        else if (e.type === 'hit' && e.who === 0 && e.serve) did('serve');
        else if (e.type === 'hit' && e.who === 0) {
          // and only once it has been asked for
          if (did0('touch') > 2 && e.a && (e.a.x || e.a.z) && chose.current)
            did('aimed');
        } else if (e.type === 'hit' && e.who === 1 && limit(g)) {
          // the last moment, in words
          if (limit(g) === 2) shout('ONE MORE HIT BURSTS IT!');
          else if (g.hot === 1) shout('TOO HOT! DO NOT MISS IT');
          if (saveR.current.hints && !did0(`hot${limit(g)}`)) {
            did(`hot${limit(g)}`);
            setTip(HOT[limit(g)]);
          }
        } else if (e.type === 'over' && !paid.current) {
          paid.current = true;
          const win = !!e.win,
            extra = win ? 0 : gift(saveR.current, g.who, g.won),
            won = g.won + extra,
            first = win && g.who >= saveR.current.beaten;
          setCard(
            (cardR.current = {
              win,
              us: g.score[0],
              them: g.score[1],
              won,
              who: g.who,
              first,
            }),
          );
          S.log.push([
            'over',
            +g.real.toFixed(1),
            g.score[0],
            g.score[1],
            g.won,
            performance.now() | 0,
          ]);
          write((s) => {
            settle(
              s,
              g.who,
              win,
              won,
              Math.max(...g.points.map((q) => q.hits)),
            );
          });
        }
      }
    },
    [say, shout, write],
  );

  useEffect(() => {
    let alive = true,
      raf = 0,
      last = 0,
      acc = 0,
      alive0 = false,
      calm = 0,
      settling = 0,
      reachedTo = 0,
      cueKey = '',
      aimKey = '',
      gutsWas = 0,
      said = '',
      spoke = '';
    const q = query(),
      s0 = parseSave(
        (() => {
          try {
            return localStorage.getItem(SAVE_KEY);
          } catch {
            return null;
          }
        })(),
      );
    if (q.has('kit'))
      for (const k of q.get('kit')!.split(',')) s0.kit[k] = true;
    if (q.has('beaten')) s0.beaten = Number(q.get('beaten'));
    if (q.has('coins')) s0.coins = Number(q.get('coins'));
    if (q.has('year')) s0.year = Number(q.get('year'));
    if (q.has('match'))
      Object.assign(s0, startAt(s0, Number(q.get('match')) || 1));
    saveR.current = s0;
    setSave(s0);
    setPurse(s0.coins);
    shown.current = s0.coins;
    sound.current = new HalleySound();
    const first = q.has('who')
      ? Number(q.get('who')) - 1
      : Math.min(LAST, s0.beaten);
    game.current = create(7, first, s0.kit, 0, s0.year);
    setWho(first);
    if (q.has('who')) play(first);
    const read = (): Input => {
      const o =
        auto.current && !manual.current
          ? auto.current(game.current!)
          : { ...keys.current, ...taps.current, hit: hit.current };
      hit.current = false;
      taps.current = {};
      return o;
    };
    const tick = (inp: Input) => {
      const g = game.current!;
      if (g.state === 'rally' || g.state === 'serve') {
        if (g.tick % 12 === 0) {
          const { ev: _e, ...rest } = g;
          void _e;
          snaps.current.push({
            g: { ...structuredClone(rest), ev: [] },
            n: inputs.current.length,
          });
          if (snaps.current.length > 14) snaps.current.shift();
        }
      }
      inputs.current.push(inp);
      if (inputs.current.length > 4000) {
        inputs.current.splice(0, 2000);
        for (const k of snaps.current) k.n -= 2000;
      }
      // aiming is an arrow changed after she is planted: one still held from running teaches nothing
      const arrows = `${+!!inp.l}${+!!inp.r}${+!!inp.u}${+!!inp.d}`;
      if (!g.p.set && !g.b.hold) {
        chose.current = false;
        held.current = arrows;
      } else if (arrows !== held.current) {
        held.current = arrows;
        if (arrows !== '0000') chose.current = true;
      }
      step(g, inp);
      scene.current?.tick(g);
      const ev = g.ev;
      if (ev.length) {
        g.ev = [];
        for (const e of ev) {
          scene.current?.on(e, g);
          sound.current?.on(e);
        }
        hear(ev);
      }
      if (
        g.state === 'over' &&
        // the last one of all is worth waiting for: the whole moon turns to colour, and there it is for a while
        (g.st > (g.how === 'home' ? 13.2 : 0.5) || enough.current) &&
        scr.current === 'play'
      ) {
        const win = g.score[0] >= g.need,
          k =
            snaps.current.length > 5
              ? snaps.current[Math.max(0, snaps.current.length - 6)]
              : null,
          sc = scene.current;
        if (
          win &&
          k &&
          sc &&
          floor.current &&
          g.how !== 'home' &&
          !manual.current
        ) {
          reel.current = { g: structuredClone(k.g), n: k.n, acc: 0 };
          after.current = sc.floor();
          sc.setFloor(floor.current);
          go('replay');
          sc.side(k.g, g);
        } else finish();
      }
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const raw = (now - last) / 1000 || 0.016,
        dt = Math.min(0.05, raw),
        g = game.current,
        sc = scene.current;
      last = now;
      if (!g || !sc) return;
      const s = scr.current,
        far = reached(saveR.current),
        idle = s === 'title' || (s === 'settings' && back.current === 'title');
      // ---- getting ready, a little in every frame ----
      if (!alive0) {
        // the first moment of the title, out of sight, until all of it is there
        sc.load.budget = 14;
        if (sc.load.ready && settling >= 24 && ++calm > 2) {
          alive0 = true;
          setReady(true);
        }
      } else sc.load.budget = s === 'wait' ? 14 : 5;
      // all at once while somebody waits, but only when the card that says so has been painted; else a few at a time, so that
      // a press of Start is answered at once
      sc.load.lane =
        !alive0 || (s === 'wait' && now - at.current > 250) ? 99 : 3;
      if (s === 'wait') {
        const n = wanted.current ?? 0;
        void sc.prepare(n, far);
        reachedTo = Math.max(reachedTo, 0.36 + 0.64 * sc.load.share);
        if (bar.current) bar.current.style.width = `${reachedTo * 100}%`;
        if (sc.prepared(n, far)) {
          begin(n);
          return;
        }
      } else if (alive0 && idle) {
        const n = Math.min(LAST, saveR.current.beaten % 9);
        void sc.prepare(n, far);
        // the picture is up and nobody has pressed anything: those in the front row may come
        if (sc.prepared(n, far)) void sc.ahead(n, far);
      } else if (s === 'card' && cardR.current?.win && now - at.current > 900)
        void sc.prepare(Math.min(LAST, cardR.current.who + 1), far);
      else if (s === 'play' && now - at.current > 9000)
        void sc.ahead(Math.min(LAST, g.who + 1), far);
      if (raw < 1) stats.current.frames.push(raw * 1000);
      let drawn = g,
        inp: Input = NONE;
      if (s === 'play' && !manual.current) {
        acc = Math.min(acc + dt, 0.07);
        while (acc >= TICK && scr.current === 'play') {
          acc -= TICK;
          inp = read();
          tick(inp);
        }
      } else if (idle || (s === 'wait' && !alive0)) {
        // before it is shown the comet comes in with its tail, and there it holds still
        const d = alive0 ? dt : settling < 24 ? 1 / 60 : 0;
        g.time += d;
        sc.title(g, d);
      } else if ((s === 'card' || s === 'ending') && !manual.current) {
        acc = Math.min(acc + dt, 0.07);
        while (acc >= TICK) {
          acc -= TICK;
          step(g, NONE);
          sc.tick(g);
          g.ev = [];
        }
      }
      if (s === 'replay' && reel.current) {
        const R = reel.current,
          boom = R.g.state === 'boom';
        R.acc += dt * (boom ? 0.75 : 0.42);
        while (R.acc >= TICK) {
          R.acc -= TICK;
          const i = inputs.current[R.n++] ?? NONE;
          step(R.g, i);
          sc.tick(R.g);
          for (const e of R.g.ev) {
            sc.on(e, R.g);
            if (e.type === 'boom' || e.type === 'hit') sound.current?.on(e);
          }
          R.g.ev = [];
        }
        drawn = R.g;
        if (R.g.state === 'over' || (boom && R.g.st > 1.25)) finish();
      }
      if (scr.current === 'play') sound.current?.frame(g);
      if (s !== 'pause' && s !== 'settings')
        sound.current?.ticks(sc.court.ticking, g.state !== 'rally');
      if (sc.cast.thud) {
        sc.cast.thud = false;
        sound.current?.thud();
      }
      sc.hints =
        saveR.current.hints &&
        ((g.who === 0 &&
          g.year < 2 &&
          saveR.current.beaten === 0 &&
          (done.current.high ?? 0) < 3) ||
          lost(g));
      sc.render(
        drawn,
        (!alive0 && ++settling > 24) ||
          s === 'pause' ||
          (s === 'settings' && back.current === 'pause')
          ? 0
          : dt,
        manual.current
          ? NONE
          : { ...keys.current, ...(auto.current ? inp : {}) },
      );
      if (flash.current)
        flash.current.style.opacity = String(
          Math.min(0.85, sc.flash) * (saveR.current.shake ? 1 : 0.4),
        );
      const want =
          (s === 'play' ||
            s === 'replay' ||
            s === 'pause' ||
            (s === 'settings' && back.current === 'pause')) &&
          !paid.current
            ? saveR.current.coins +
              (g.state === 'boom' && g.st < 0.7
                ? g.won - (g.points.at(-1)?.pay ?? 0)
                : g.won)
            : saveR.current.coins,
        was = Math.round(shown.current);
      if (want < shown.current) shown.current = want;
      else shown.current += (want - shown.current) * (1 - Math.exp(-7 * dt));
      if (want - shown.current < 0.5) shown.current = want;
      if (Math.round(shown.current) !== was)
        setPurse(Math.round(shown.current));
      // the prompts: what to press, beside her, only while it is news
      const f = g.b.f,
        D = done.current;
      let c = '';
      if (s === 'play') {
        // whose ball is whose, before anything flies
        if (g.state === 'serve' && intro(g) && g.st < INTRO)
          c = g.st < INTRO / 2 ? 'YOUR BALLS' : 'ENZO’S BALLS';
        else if (
          g.state === 'serve' &&
          g.side === 0 &&
          g.st > 0.35 &&
          (D.serve ?? 0) < 4
        )
          c = 'SPACE serve';
        else if (f?.by === 1 && g.state === 'rally') {
          // only what a press would do from here: the rules have worked it out
          const a = asks(g),
            heavy = f.kind === 'heavy' || f.kind === 'backhand';
          if (a === 'smash') {
            if ((D.smash ?? 0) < 4 || g.r.out) c = 'SPACE smash';
          } else if (a === 'dive') c = 'SPACE dive';
          else if (
            heavy &&
            !g.p.brace &&
            !f.spoilt &&
            ((D.brace ?? 0) < 5 || f.kind === 'backhand')
          )
            c =
              a === 'brace'
                ? 'SPACE! brace'
                : a === 'wait'
                  ? 'WAIT then brace'
                  : f.T - f.t > 0.4 && !g.p.go
                    ? 'RUN then brace'
                    : '';
          else if (a === 'pan') {
            if ((D.pan ?? 0) < 4) c = 'SPACE! pan';
          } else if (
            g.who === 0 &&
            saveR.current.beaten === 0 &&
            g.year < 2 &&
            !g.p.set &&
            !f.mate &&
            (D.touch ?? 0) < 3
          )
            c = 'ARROWS';
        }
      }
      if (c !== cueKey) {
        cueKey = c;
        setCue(c);
      }
      // ---- the first match: the next thing to do, and the keys for it where they count ----
      const first =
        s === 'play' &&
        g.who === 0 &&
        g.year < 2 &&
        saveR.current.beaten === 0 &&
        saveR.current.hints;
      let k = '';
      if (
        first &&
        g.state === 'rally' &&
        !f?.high &&
        (g.p.set || g.b.hold?.who === 0)
      ) {
        if ((D.touch ?? 0) >= 2 && !aims(D)) k = 'ARROWS';
        else if (
          aims(D) &&
          (D.flop ?? 0) < 3 &&
          g.r.wary <= 0 &&
          g.r.st === 'run'
        )
          k = 'DOWN';
      } else if (s === 'play' && sc.onSlab && g.state === 'rally') k = 'SLAB';
      else if (s === 'play' && sc.onHole && g.state === 'rally') k = 'HOLE';
      if (k !== aimKey) {
        aimKey = k;
        setAim(k);
      }
      if (main.current)
        main.current.dataset.moon = String(
          g.how === 'home' && g.state === 'over' && s === 'play',
        );
      const says = s === 'play' ? halleySays(g) : '';
      if (says !== spoke) {
        spoke = says;
        setTalk(says);
      }
      if (g.guts !== gutsWas) {
        gutsWas = g.guts;
        setSaves([g.guts, g.guts0]);
      }
      const line =
        first && (D.serve ?? 0) > 0 && g.state !== 'boom' && g.state !== 'over'
          ? teach(g, D)
          : '';
      if (line !== said) {
        said = line;
        setTip(line);
      }
      const w = canvas.current!.clientWidth,
        h = canvas.current!.clientHeight,
        place = (
          el: HTMLElement | null | undefined,
          x: number,
          y: number,
          z: number,
        ) => {
          if (!el) return;
          const k = sc.project(x, y, z);
          el.style.transform = `translate(${Math.max(130, Math.min(w - 130, k.x * w)).toFixed(1)}px,${Math.max(100, Math.min(h - 96, k.y * h)).toFixed(1)}px)`;
          el.style.visibility = 'visible';
        };
      place(cueEl.current, g.p.x, 0, c === 'ENZO’S BALLS' ? 7.6 : g.p.z + 0.9);
      // beside the mark, on the side the number does not come from
      const off = sc.aimAt.x < g.b.x - 0.5 || sc.aimAt.x > 2.5 ? -1 : 1;
      if (k === 'SLAB' || k === 'HOLE')
        place(aimEl.current, sc.aimAt.x, 2.2, sc.aimAt.z);
      else
        place(
          aimEl.current,
          sc.aimAt.x + off * (k === 'DOWN' ? 1.9 : 2.5),
          k === 'DOWN' ? 0 : 0.9,
          sc.aimAt.z,
        );
      for (const p of popList.current)
        place(popEls.current.get(p.id), p.x, p.y, p.z);
    };
    void import('@/lib/halley-scene')
      .then((m) => {
        sound.current?.prepare(saveR.current.sound, saveR.current.music);
        return m.HalleyScene.create(
          canvas.current!,
          q.has('gl'),
          first,
          (u) => {
            reachedTo = u;
            if (bar.current) bar.current.style.width = `${u * 100}%`;
          },
        );
      })
      .then((sc) => {
        if (!alive) {
          sc.dispose();
          return;
        }
        scene.current = sc;
        sc.fx.got = () => sound.current?.ui('got');
        raf = requestAnimationFrame((t) => {
          last = t;
          frame(t);
        });
      })
      .catch((e: unknown) => {
        console.error(e);
        setFailed(String(e));
      });
    const focusables = () => [
      ...(main.current?.querySelectorAll<HTMLElement>(
        '[data-menu] button:not(:disabled),[data-menu] a',
      ) ?? []),
    ];
    const down = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = KEY[e.code],
        act = e.code === 'Space' || e.code === 'Enter',
        s = scr.current;
      if (k || act) e.preventDefault();
      if (e.repeat) return;
      sound.current?.start(saveR.current.sound, saveR.current.music);
      if (e.code === 'KeyM') {
        write((o) => {
          o.sound = !o.sound;
        });
        sound.current?.setOn(saveR.current.sound);
        return;
      }
      if (s === 'play') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          go('pause');
          return;
        }
        if (k) {
          keys.current[k] = true;
          if (!e.repeat) taps.current[k] = true;
        } else if (e.code === 'Space') {
          hit.current = true;
          const g = game.current;
          if (g?.state === 'over' && g.how === 'home' && g.st > 2.5)
            enough.current = true;
        }
        return;
      }
      if (s === 'replay') {
        if (
          (act || e.code === 'Escape') &&
          performance.now() - at.current > 250
        )
          finish();
        return;
      }
      if (e.code === 'Escape') {
        if (s === 'wait') go('title');
        else if (s === 'pause') go('play');
        else if (s === 'settings') go(back.current);
        return;
      }
      const L = focusables(),
        i = L.indexOf(document.activeElement as HTMLElement);
      if (k) {
        const n = L.length;
        if (n) {
          (
            toward(L, i, k) ??
            L[(i + (k === 'r' || k === 'd' ? 1 : n - 1) + n) % n]
          ).focus();
          sound.current?.ui('move');
        }
      } else if (act && performance.now() - at.current > 350)
        (L[i] ?? L[0])?.click();
    };
    const up = (e: KeyboardEvent) => {
        const k = KEY[e.code];
        if (k) keys.current[k] = false;
        if (e.code === 'Space' || e.code === 'Enter') e.preventDefault();
      },
      blur = () => {
        keys.current = { ...NONE };
        if (scr.current === 'play' && !auto.current && !manual.current)
          go('pause');
      },
      size = () => scene.current?.resize();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    window.addEventListener('resize', size);
    (window as unknown as { __halley: unknown }).__halley = {
      get g() {
        return game.current;
      },
      get scene() {
        return scene.current;
      },
      get sound() {
        return sound.current;
      },
      get screen() {
        return scr.current;
      },
      get save() {
        return saveR.current;
      },
      get stats() {
        return stats.current;
      },
      get reel() {
        return reel.current;
      },
      get manual() {
        return manual.current;
      },
      set manual(v: boolean) {
        manual.current = v;
      },
      begin,
      /** the checks jump about: this fetches the rival of any match first */
      fetch: async (n: number) => {
        const m = await import('@/lib/halley-model');
        await m.fetchRival(RIVALS[n].id);
      },
      step: (n = 1, inp?: Partial<Input>) => {
        for (let i = 0; i < n; i++) tick({ ...NONE, ...inp });
      },
      bot: (k: string | null) => {
        auto.current = k ? makeBot(5, k in SKILLS ? SKILLS[k] : LAZY[k]) : null;
      },
      run: (k: string, max = 60 * 600) => {
        const b = makeBot(game.current!.seed, SKILLS[k]);
        for (let i = 0; i < max && game.current!.state !== 'over'; i++)
          tick(b(game.current!));
      },
    };
    // a press from before any of this ran
    if ((window as unknown as { __hbLate?: () => boolean }).__hbLate?.())
      start();
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      window.removeEventListener('resize', size);
      sound.current?.stop();
      scene.current?.dispose();
      scene.current = null;
    };
  }, [begin, finish, go, hear, play, start, write]);

  // the button that matters is lit when a menu opens
  useEffect(() => {
    main.current
      ?.querySelector<HTMLElement>('[data-first]')
      ?.focus({ preventScroll: true });
  }, [screen, save.coins]);
  const buy = (id: string, cost: number) => {
    if (saveR.current.coins < cost) {
      sound.current?.ui('no');
      return;
    }
    write((s) => {
      s.coins -= cost;
      s.kit[id] = true;
    });
    if (game.current) game.current.kit[id] = true;
    sound.current?.ui('buy');
    scene.current?.cast.bought();
  };
  const nearest = SHOP.filter(
      (i) => !save.kit[i.id] && i.after < reached(save),
    ).sort((a, b) => a.cost - b.cost)[0],
    R = RIVALS[who],
    openTo = Math.min(LAST, save.beaten),
    next = card ? (card.win ? Math.min(LAST, card.who + 1) : card.who) : openTo;
  const shelf = SHOP.filter((i) => !save.kit[i.id]),
    best = shelf
      .filter((i) => i.after < reached(save) && i.cost <= save.coins)
      .at(-1),
    live =
      screen === 'play' ||
      screen === 'pause' ||
      (screen === 'settings' && back.current === 'pause'),
    onOff = (v: boolean) => (v ? 'on' : 'off');
  const pips = (n: number, cls: string, need: number) => (
    <span className={`hb-pips ${cls}`} aria-label={`${n} of ${need}`}>
      {Array.from({ length: need }, (_, i) => (
        <i
          key={i}
          className={`${i < n ? 'on' : ''} ${i === n - 1 ? 'new' : ''}`}
        />
      ))}
    </span>
  );
  return (
    <main className="hb" ref={main} data-ready={ready} data-screen={screen}>
      {/* the title's own first moment, until the real one is ready to go on from there */}
      <div className="hb-first" aria-hidden />
      <canvas ref={canvas} tabIndex={-1} aria-label="The court on the moon" />
      <div className="hb-flash" ref={flash} />
      {ready && (screen === 'play' || screen === 'pause') && (
        <div className={`hb-score${(R.need ?? 6) > 6 ? ' long' : ''}`}>
          <span>DORA</span>
          {pips(score[0], 'us', R.need ?? 6)}
          {pips(score[1], 'them', R.need ?? 6)}
          <span>{R.name}</span>
          {saves[1] > 0 && (
            <span
              className="hb-saves"
              aria-label={`${saves[0]} last-ditch saves left`}
            >
              {saves[1] > 1 ? 'saves' : 'save'}
              {Array.from({ length: saves[1] }, (_, i) => (
                <i key={i} className={i < saves[0] ? 'on' : 'gone'} />
              ))}
            </span>
          )}
        </div>
      )}
      {ready &&
        screen !== 'title' &&
        screen !== 'wait' &&
        screen !== 'replay' &&
        screen !== 'settings' && (
          <div className="hb-purse">
            <b data-purse>{purse}</b>
            {nearest && (
              <>
                <span>
                  {nearest.name} {nearest.cost}
                </span>
                <span className="hb-bar">
                  <i
                    style={{
                      width: `${Math.min(100, (purse / nearest.cost) * 100)}%`,
                    }}
                  />
                </span>
              </>
            )}
          </div>
        )}
      <div className="hb-at" ref={cueEl}>
        <Keys k={cue} />
      </div>
      <div className="hb-at" ref={aimEl}>
        <Keys k={aim} />
      </div>
      {screen === 'play' &&
        pops.map((p) => (
          <div
            key={p.id}
            className="hb-pop"
            ref={(el) => {
              if (el) popEls.current.set(p.id, el);
            }}
          >
            <div>{p.text}</div>
          </div>
        ))}
      {/* it stays where it is behind the pause, or it would play again on the way back */}
      {live && name > 0 && (
        <div className="hb-name" key={name}>
          {R.name}
          <small>
            {save.year > 1
              ? `year ${save.year}, match ${who + 1} · ${save.streak} in a row`
              : `match ${who + 1} of ${LAST + 1}`}
            {R.need && R.need !== 6 && ` · first to ${R.need}`}
          </small>
        </div>
      )}
      {screen === 'play' && count && (
        <div className="hb-count" key={count[0]}>
          {['', 'ONE!', 'TWO!', 'THREE!'][count[0]] ?? 'THREE!'}
          <span aria-hidden>
            {Array.from({ length: count[1] }, (_, i) => (
              <i key={i} className={i < count[0] ? 'on' : ''} />
            ))}
          </span>
        </div>
      )}
      {screen === 'play' && (call || tip || talk) && (
        <div className="hb-top">
          {talk ? (
            <div className="hb-tip hb-talk">
              <b>HALLEY:</b> {talk}
            </div>
          ) : (
            tip && <div className="hb-tip">{tip}</div>
          )}
          {call && (
            <div className="hb-call" key={call}>
              {call}
            </div>
          )}
        </div>
      )}
      {screen === 'replay' && <div className="hb-again">SPACE to go on</div>}
      {/* the browser makes a small shader for a card like this one the first time it paints it. Asked for only once Start is
          pressed, that stands in line behind all of the game's own; so it is painted right away, too faint to see */}
      {screen === 'title' && !ready && (
        <div className="hb-load ghost" aria-hidden="true">
          <div className="hb-box">
            <Tile of="rivals" i={who} raw />
            <h2>9</h2>
            <p>9</p>
            <span className="hb-bar">
              <i style={{ width: '40%' }} />
            </span>
          </div>
        </div>
      )}
      {screen === 'wait' && (
        <div className="hb-load">
          <div className="hb-box">
            <Tile of="rivals" i={who} raw />
            <h2>{R.name}</h2>
            <p>
              match {who + 1} of {LAST + 1}
            </p>
            <span className="hb-bar">
              <i ref={bar} />
            </span>
          </div>
        </div>
      )}
      {failed && (
        <div className="hb-load">
          <div className="hb-box">
            <h2>The moon would not load</h2>
            <p>{failed}</p>
            <a className="hb-btn alt" href="/">
              Back to the arcade
            </a>
          </div>
        </div>
      )}

      <script dangerouslySetInnerHTML={{ __html: EARLY }} />
      {screen === 'title' && (
        <>
          <div className="hb-title" data-menu>
            <h1>
              Halley’s
              <br />
              <em>Backhand</em>
            </h1>
            <p>
              {save.beaten > LAST
                ? `${yearName(save.year + 1)}: they have all learnt something.`
                : save.year > 1
                  ? `${yearName(save.year)}. ${save.streak} in a row, ${save.top} at best.`
                  : 'Nobody has ever returned it.'}
            </p>
            <div className="hb-row">
              <button className="hb-btn" data-first onClick={start}>
                {save.beaten > LAST
                  ? yearName(save.year + 1)
                  : save.beaten || save.year > 1
                    ? `Play ${RIVALS[openTo].name}`
                    : 'Start'}
              </button>
            </div>
            <div className="hb-row">
              <button
                className="hb-btn alt"
                onClick={() => {
                  back.current = 'title';
                  go('settings');
                }}
              >
                Settings
              </button>
              <a className="hb-btn alt" href="/">
                Back to the arcade
              </a>
            </div>
          </div>
          <div className="hb-road" data-menu>
            {RIVALS.map((r, i) =>
              i < save.beaten ? (
                <button key={r.id} onClick={() => play(i)}>
                  <Tile of="rivals" i={i} />
                  {r.short}
                </button>
              ) : (
                <div key={r.id} className={i === save.beaten ? 'now' : ''}>
                  <Tile of="rivals" i={i} raw />
                  {r.short}
                </div>
              ),
            )}
          </div>
        </>
      )}
      {screen === 'pause' && (
        <div className="hb-veil" data-menu>
          <div className="hb-box">
            <h2>Paused</h2>
            <Controls />
            <button className="hb-btn" data-first onClick={() => go('play')}>
              Resume
            </button>
            <button className="hb-btn alt" onClick={() => play(who)}>
              Restart
            </button>
            <button
              className="hb-btn alt"
              onClick={() => {
                write((s) => {
                  s.sound = !s.sound;
                });
                sound.current?.setOn(saveR.current.sound);
              }}
            >
              Sound: {onOff(save.sound)}
            </button>
            <button
              className="hb-btn alt"
              onClick={() => {
                back.current = 'pause';
                go('settings');
              }}
            >
              Settings
            </button>
            <a className="hb-btn alt" href="/">
              Back to the arcade
            </a>
          </div>
        </div>
      )}
      {screen === 'settings' && (
        <div className="hb-veil" data-menu>
          <div className="hb-box">
            <h2>Settings</h2>
            <Controls />
            <button
              className="hb-btn alt"
              data-first
              onClick={() => {
                write((s) => {
                  s.sound = !s.sound;
                });
                sound.current?.setOn(saveR.current.sound);
              }}
            >
              Sound: {onOff(save.sound)}
            </button>
            <button
              className="hb-btn alt"
              onClick={() => {
                write((s) => {
                  s.music = !s.music;
                });
                sound.current?.setMusic(saveR.current.music);
              }}
            >
              Music: {onOff(save.music)}
            </button>
            <button
              className="hb-btn alt"
              onClick={() => {
                write((s) => {
                  s.shake = !s.shake;
                });
                if (scene.current) scene.current.shakeOn = saveR.current.shake;
              }}
            >
              Shake and flashes: {save.shake ? 'full' : 'less'}
            </button>
            <button
              className="hb-btn alt"
              onClick={() =>
                write((s) => {
                  s.hints = !s.hints;
                })
              }
            >
              Hints: {onOff(save.hints)}
            </button>
            <button className="hb-btn" onClick={() => go(back.current)}>
              Done
            </button>
          </div>
        </div>
      )}
      {screen === 'card' && card && (
        <div className="hb-end" data-menu>
          <h2>
            {card.us}–{card.them} <em>+{card.won}</em>
            {save.year > 1 && (
              <small data-streak>
                {save.streak} in a row · best {save.top}
              </small>
            )}
          </h2>
          <p className="say">
            {card.win ? (
              <>
                <b>{RIVALS[card.who].name}:</b> {RIVALS[card.who].line}
              </>
            ) : (
              <>
                {save.year > 1 && card.who !== 7 && (
                  <>
                    Watch for the trick of <b>{learntFrom(card.who).name}</b>
                    :{' '}
                  </>
                )}
                {
                  (save.year > 1 && card.who !== 7
                    ? learntFrom(card.who)
                    : RIVALS[card.who]
                  ).tip
                }
                .
                {card.who > 0 && (save.lost[card.who] ?? 0) < 3 && (
                  <small>
                    {card.who === 2
                      ? ' Next time he has one save less.'
                      : ' Next time: a target on the floor, one save less.'}
                  </small>
                )}
              </>
            )}
          </p>
          <ol className="hb-line">
            {RIVALS.map((r, i) => (
              <li
                key={r.id}
                className={
                  i < save.beaten ? 'done' : i === save.beaten ? 'now' : ''
                }
              >
                <Tile of="rivals" i={i} raw={i >= save.beaten} />
                {r.short}
              </li>
            ))}
          </ol>
          <div className="hb-shelf">
            <div className="hb-goods">
              {SHOP.map((i, at) => {
                const mine = !!save.kit[i.id],
                  locked = i.after >= reached(save),
                  can = !mine && !locked && i.cost <= save.coins;
                return (
                  <button
                    key={i.id}
                    disabled={mine}
                    className={mine ? 'mine' : can ? '' : 'far'}
                    data-first={best?.id === i.id || undefined}
                    onClick={() =>
                      locked ? sound.current?.ui('no') : buy(i.id, i.cost)
                    }
                  >
                    <Tile of="shelf" i={at} />
                    <span>
                      {i.name}
                      <s>{mine ? '✓' : i.cost}</s>
                    </span>
                    <p>{i.what}</p>
                    {mine ? (
                      <u>yours</u>
                    ) : locked ? (
                      <u>beat {RIVALS[i.after].name} first</u>
                    ) : can ? (
                      <u className="yes">buy it</u>
                    ) : (
                      <u>{i.cost - save.coins} more</u>
                    )}
                  </button>
                );
              })}
            </div>
            <button
              className="go"
              data-first={!best || undefined}
              data-go
              onClick={() => play(next)}
            >
              {card.win ? 'NEXT' : 'AGAIN'}
              <p>{RIVALS[next].name}</p>
            </button>
          </div>
        </div>
      )}
      {screen === 'ending' && card && (
        <div className="hb-end" data-menu>
          <h2>
            {card.us}–{card.them} <em>+{card.won}</em>
          </h2>
          <p className="say">
            <b>HALLEY:</b> {RIVALS[LAST].line}
          </p>
          <div className="hb-shelf two">
            <button className="go" data-first data-year onClick={again}>
              {yearName(save.year + 1).toUpperCase()}
              <p>they have all learnt something</p>
            </button>
            <button
              className="go alt"
              onClick={() => {
                game.current = create(7, LAST, saveR.current.kit);
                scene.current?.setGame(game.current, LAST + 1);
                go('title');
              }}
            >
              TITLE<p>the moon is yours</p>
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
