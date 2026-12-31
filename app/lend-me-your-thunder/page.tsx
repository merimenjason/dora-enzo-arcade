'use client';
// Lend Me Your Thunder: the page. Keys, the fixed 60 Hz loop, the road from the title over ten stages to the open sky, and the save.
// Rules in lib/thunder-game.ts, drawing in lib/thunder-scene.ts.
import { useCallback, useEffect, useRef, useState } from 'react';
import { HP, LOOKS, SKY, mothy, POWERS, STAGES, TICK, beatOf, create, nameOf, roomOf, step, stepOf, stepsOf, sunrise, type Ev, type Game, type Input, type Kit } from '@/lib/thunder-game';
import { NIB, type PowerId } from '@/lib/thunder-world';
import { SAVE_KEY, buy, carry, done, dye, freshSave, gift, parseSave, sailed, sailsTo, saveAt, settle, type Save } from '@/lib/thunder-save';
import { bot as makeBot, type Kind } from '@/lib/thunder-bot';
import { ThunderSound } from '@/lib/thunder-sound';
import type { ThunderScene } from '@/lib/thunder-scene';
import { Play, cueOf, pipsOf, type Did, type Hud } from './hud';
import { Blue, Board, Card, Ending, Pause, Settings, Title, type Act, type Out } from './panels';
import './thunder.css';

type Screen = 'title' | 'play' | 'pause' | 'settings' | 'board' | 'card' | 'ending';
const KEY: Record<string, 'l' | 'r' | 'u' | 'd'> = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', KeyA: 'l', KeyD: 'r', KeyW: 'u', KeyS: 'd' };
const NONE: Input = {};
const query = () => new URLSearchParams(window.location.search);
/** the nearest button that way on the screen */
const toward = (L: HTMLElement[], i: number, k: 'l' | 'r' | 'u' | 'd') => {
  if (i < 0) return null;
  const c = (e: HTMLElement) => {
      const r = e.getBoundingClientRect();
      return [r.x + Math.min(r.width / 2, 120), r.y + r.height / 2];
    },
    [x, y] = c(L[i]);
  let best: HTMLElement | null = null,
    m = 1e9;
  for (const e of L) {
    const [a, b] = c(e),
      dx = a - x,
      dy = b - y,
      on = k === 'l' ? -dx : k === 'r' ? dx : k === 'u' ? -dy : dy,
      off = k === 'l' || k === 'r' ? Math.abs(dy) : Math.abs(dx);
    if (on > 8 && on + off * 2.5 < m) ((m = on + off * 2.5), (best = e));
  }
  return best;
};

export default function Page() {
  const canvas = useRef<HTMLCanvasElement>(null),
    main = useRef<HTMLElement>(null),
    scene = useRef<ThunderScene | null>(null),
    sound = useRef<ThunderSound | null>(null),
    game = useRef<Game | null>(null),
    keys = useRef<Input>({}),
    press = useRef(false),
    dash = useRef(false),
    auto = useRef<((g: Game) => Input) | null>(null),
    manual = useRef(false),
    scr = useRef<Screen>('title'),
    from = useRef<Screen>('title'),
    at = useRef(0),
    saveR = useRef<Save>(freshSave()),
    did = useRef<Did>({}),
    paid = useRef(false),
    words = useRef(0),
    wordT = useRef(0),
    talkT = useRef(0),
    atT = useRef(0),
    passT = useRef(0),
    met = useRef<Record<string, number>>({}),
    shown = useRef(0),
    frames = useRef<number[]>([]),
    /** what Start will do as soon as the picture is ready */ wait = useRef<{ off: () => void; t: number } | null>(null);
  const [screen, setScreen] = useState<Screen>('title'),
    [save, setSave] = useState<Save>(freshSave),
    [ready, setReady] = useState(false),
    /** Start was pressed before the picture was ready for it */ [soon, setSoon] = useState(false),
    [failed, setFailed] = useState(''),
    [hud, setHud] = useState<Hud | null>(null),
    [coins, setCoins] = useState(0),
    [word, setWord] = useState<{ id: number; text: string } | null>(null),
    [mark, setMark] = useState<{ id: number; text: string; x: number; y: number } | null>(null),
    [talk, setTalk] = useState<{ who: string; says: string } | null>(null),
    [out, setOut] = useState<Out | null>(null),
    /** from the boat to the island: counts them */ [pass, setPass] = useState(0);

  const go = useCallback((s: Screen) => {
    scr.current = s;
    at.current = performance.now();
    keys.current = {};
    press.current = dash.current = false;
    setScreen(s);
    sound.current?.hush(s !== 'play');
    if (scene.current) scene.current.view = s === 'title' || ((s === 'settings' || s === 'board') && from.current === 'title') ? 'title' : 'play';
  }, []);
  const dress = useCallback((s: Save) => {
    const sc = scene.current,
      hex = LOOKS.find((l) => l.id === s.look)!.hex;
    main.current?.style.setProperty('--hot', hex);
    if (!sc) return;
    sc.look(hex);
    sc.light.gentle = s.gentle;
    sc.shakeOn = s.shake;
  }, []);
  const write = useCallback(
    (f: (s: Save) => void) => {
      const s = structuredClone(saveR.current);
      f(s);
      saveR.current = s;
      setSave(s);
      dress(s);
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(s));
      } catch {
        /* a private window: play on without saving */
      }
    },
    [dress],
  );
  /** one large line at a time, always in the same place */
  const shout = useCallback((text: string, ms = 1500) => {
    window.clearTimeout(wordT.current);
    setWord({ id: ++words.current, text });
    wordT.current = window.setTimeout(() => setWord(null), ms);
  }, []);
  /** said where she stands, not at the side */
  const by = useCallback((text: string, ax?: number, az?: number) => {
    const g = game.current,
      s = scene.current;
    if (!g || !s) return;
    window.clearTimeout(atT.current);
    const [x, y] = ax === undefined ? s.place(g.p.x, 4.6, g.p.z) : s.place(ax, 2.6, az!);
    // far off she stands high in the picture: there it keeps clear of the words at the top left
    setMark({ id: ++words.current, text, x: y < 0.32 ? Math.max(x, 0.6) : x, y });
    atT.current = window.setTimeout(() => setMark(null), 1500);
  }, []);
  /** back to the button that goes on: whoever has bought something wants to play with it */
  const onward = () => window.setTimeout(() => main.current?.querySelector<HTMLElement>('[data-menu] .main')?.focus({ preventScroll: true }), 0);
  const enter = useCallback(
    (g: Game, cut: boolean) => {
      game.current = g;
      paid.current = false;
      auto.current = null;
      setOut(null);
      setTalk(null);
      setWord(null);
      scene.current?.reset(g, cut);
      sound.current?.start(saveR.current.sound);
      const b = query().get('bot');
      if (b) auto.current = makeBot(b as Kind, g.seed);
      go('play');
      // how it is climbed is said before it is asked for
      if (g.fight && g.state === 'play') window.setTimeout(() => game.current === g && scr.current === 'play' && shout({ elk: 'Up a leg!', bell: 'Up the strings!', heron: 'Up its leg!', eel: 'Into its head!', storm: 'Up its legs!' }[g.L.id as string]!, 1900), 900);
    },
    [go, shout],
  );
  const begin = useCallback(
    (stage: number, hard = false, cut = true) => {
      const s = saveR.current,
        q = query(),
        kit: Kit = { wares: s.wares, powers: s.powers, hard, ease: s.lost },
        seed = (Number(q.get('seed')) || (Math.floor(performance.now()) % 9973) + 1) + s.throws;
      enter(create(seed, stage, kit, stage % 2 ? { wounds: s.from } : sailsTo(s, stage, hard) && !q.has('land') ? { boat: s.from } : { room: s.from }), cut);
    },
    [enter],
  );
  const kitOf = (): Kit => ({ wares: saveR.current.wares, powers: saveR.current.powers });
  const walk = useCallback((isle: number) => enter(sunrise(7, isle, kitOf()), true), [enter]);
  const title = useCallback(() => {
    const s = saveR.current,
      // whoever has been to the end finds the open sky, and all four on the beach
      g = done(s) ? sunrise(7, 4, kitOf()) : create(7, s.stage & ~1, kitOf());
    game.current = g;
    scene.current?.reset(g);
    setHud(null);
    from.current = 'title';
    go('title');
  }, [go]);
  const again = useCallback(() => {
    const g = game.current!;
    begin(g.stage, !!g.kit.hard);
  }, [begin]);
  /** from a stage that is won to what comes after it */
  const next = useCallback(() => {
    const g = game.current!,
      hard = !!g.kit.hard;
    if (g.stage % 2 === 0) begin(g.stage + 1, hard);
    else walk(g.isle);
  }, [begin, walk]);
  const act: Act = {
    start: (hard) => {
      const s = saveR.current;
      sound.current?.start(s.sound);
      sound.current?.ui('go');
      write((o) => {
        if (done(o)) o.lost = o.from = 0;
      });
      const off = () => {
        if (hard) begin(s.hard >= STAGES ? 0 : s.hard, true, false);
        else begin(done(s) ? 0 : s.stage, false, false);
      };
      if (scene.current?.settled) return off();
      wait.current = { off, t: wait.current?.t ?? performance.now() };
      setSoon(true);
    },
    next,
    again,
    walk,
    resume: () => go('play'),
    restart: () => {
      const g = game.current!;
      if (g.state === 'day') walk(g.isle);
      else again();
    },
    title,
    open: (s) => {
      from.current = scr.current;
      go(s);
    },
    back: () => go(from.current),
    set: (k) => {
      write((s) => {
        s[k] = !s[k];
      });
      sound.current?.set(saveR.current.sound);
    },
    buy: (id) => {
      let ok = false;
      write((s) => {
        ok = buy(s, id);
      });
      sound.current?.ui(ok ? 'buy' : 'no');
      if (ok) onward();
    },
    dye: (id) => {
      let ok = false;
      write((s) => {
        ok = dye(s, id);
      });
      sound.current?.ui(ok ? 'go' : 'no');
    },
    carry: (id: PowerId) => {
      let ok = false;
      write((s) => {
        ok = carry(s, id);
      });
      sound.current?.ui(ok ? 'go' : 'no');
      if (ok && saveR.current.powers.length > 1) onward();
    },
  };
  const actR = useRef(act);
  useEffect(() => {
    actR.current = act;
  });

  /** what the page itself does about what happened */
  const hear = useCallback(
    (evs: Ev[]) => {
      const g = game.current!,
        D = did.current,
        n = (k: string) => (D[k] = (D[k] ?? 0) + 1);
      // what counted twice is read to its end before anything else is said
      let more = 0;
      for (const e of evs) {
        const t = e.type;
        if (t === 'catch') {
          n('catch');
          if (g.isle === 3) n('catch3');
        } else if (t === 'room') {
          n('room');
          // what was too much for the last floor counts here
          if (g.beat) shout(`${g.beat > 1 ? `${g.beat} are` : 'One is'} done already: your last throw was that long`, 2600);
        } else if (t === 'dash' || t === 'punt' || t === 'toll' || t === 'slid') {
          n(t);
          if (e.lit) n('keep');
        }
        else if (t === 'throw') {
          // it went by itself: Space is still down, and has to come up before the next one
          if (e.self) D.stuck = 1;
          if (e.hit && g.sail && mothy(g)) n('rail');
          if (g.kit.powers.includes('anchor') && g.rod) n('anchor');
          if (g.throws.at(-1)?.links.some((l) => l.leap)) n('leap');
          if (e.hit && g.sail) n(`sea-${g.sail.sea}`);
          if (e.hit && g.goal) for (const k of ['moth', 'tilt'] as const) if (beatOf(g)[k]) n(k);
        }
        else if (t === 'boom' && !e.hit) {
          // a throw that did nothing says why, until she has done it a few times
          const G = g.goal,
            m = e.n ?? 0,
            job = roomOf(g).job,
            what = g.sail ? { swell: 'the buoy', town: 'the steeple', backs: 'an arch', spouts: 'the spout' }[g.sail.sea] : g.giants.length ? 'all four' : g.fight ? { elk: 'a hoof', bell: g.b.turned ? 'the crown' : 'a string', heron: 'its leg', eel: 'the head', storm: 'a leg' }[g.L.id as string] : { mast: 'the mast', pair: G?.spots.length === 3 ? 'all three' : 'both masts', thief: 'the thief', escort: 'your friend', glass: !g.beat ? 'the lamp out there' : 'the far mast', duel: 'the rival', beast: '', boat: '' }[job];
          if (job === 'thief' && !g.fight && m >= G!.need && n('thief-miss') > 1 && !D['job-thief']) shout('It runs from you: drive it into the line', 2600);
          else if (G && m < G.need && e.gx !== undefined) by('A gap!', e.gx as number, e.gz as number);
          else if (G) shout(m < G.need ? `Too short: ${m} of ${G.need}` : `Did not touch ${what}`, 1700);
        }
        else if (t === 'strike' && e.take) {
          n('take');
          shout(`Caught! ${SKY} more`);
        } else if (t === 'lamp') {
          n('hit');
          n(`job-${e.job as string}`);
          const k = e.times as number;
          more = k > 1 ? 1300 : 0;
          if (k > 1) n('twice');
          if (k > 2) n('thrice');
          if (e.job === 'boat' && (e.last || k < 2)) shout(e.last ? 'Land ahead!' : `${e.n}!`, e.last ? 2400 : 1000);
          else if (e.job === 'escort') shout(`${e.n}! ${k > 1 ? `Counts ${k > 2 ? 'three times' : 'twice'}! ` : ''}The way is clear`, k > 1 ? 1900 : 1400);
          else if (e.job === 'glass' && g.glass) shout(`${e.n}! Run over the glass!`, 2200);
          else if (!e.last) shout(k > 2 ? `${e.n}! Counts three times!` : k > 1 ? `${e.n}! Counts twice!` : `${e.n}! And the next ones`, k > 1 ? 1900 : 1200);
          else if (k > 1) shout(`${e.n}! Counts ${k > 2 ? 'three times' : 'twice'}!`, 1900);
        } else if (t === 'mast') window.setTimeout(() => scr.current === 'play' && shout(g.room < 2 ? 'The way on is open' : `Now ${g.L.beast.replace('The', 'the')}`, 1700), 700 + more);
        else if (t === 'steal') shout('Stop the thief!', 1700);
        else if (t === 'squeak') shout('It runs from your light', 1900);
        else if (t === 'swallow') n('swallow') < 4 && shout('The sleeper swallowed it', 1500);
        else if (t === 'shade') shout(e.n ? 'It puts out the light!' : 'The light is back', 2200);
        else if (t === 'met') shout('It ran into it!', 1200);
        else if (t === 'snatch') {
          n('snatch');
          shout('You were first!', 1300);
        } else if (t === 'guard') by('The rod took the blow!');
        else if (t === 'hurt' && e.lost) by('Bolt lost!');
        else if (t === 'hurt' && e.kept) by('Firm Paws kept the bolt!');
        else if (t === 'heart') by(e.why === 'feast' ? 'Three times: a heart!' : 'The lamp gives a heart');
        else if (t === 'across') shout('Safe!', 1500);
        else if (t === 'aboard') {
          n('ask-save');
          shout(e.n ? 'Safe on board!' : 'They had to swim!', 1500);
        } else if (t === 'hushed') {
          n('ask-hush');
          shout('It saw nobody', 1500);
        } else if (t === 'lantern') {
          n('ask-lamps');
          if (e.n === 3) shout('All three burn!', 1400);
        }
        else if (t === 'ride') n('ride');
        else if (t === 'home') {
          n('home');
          if (D.home < 3) shout('It came home. The next one is free', 1800);
        } else if (t === 'turn') {
          D.rear = D.wind = D.close = D.gaze = 0;
          if (g.L.id === 'bell') window.setTimeout(() => scr.current === 'play' && shout('It turns over! Now its crown', 2000), 1700);
          // the new thing gets its word when it does it for the first time, not before
        } else if (t === 'rear' || t === 'wind' || t === 'close' || t === 'gaze') n(t) < 2 && shout({ rear: 'It rears!', wind: 'It takes off!', close: 'It closes the ring!', gaze: 'It looks at you!' }[t], 1800);
        else if (t === 'wound') {
          n('wound');
          n(g.L.id !== 'bell' ? g.L.id : g.b.turned && g.b.tt ? 'crown' : 'string');
          if ((e.times as number) > 1) n('twice');
          if ((e.times as number) > 2) n('thrice');
          const left = g.L.fight.beats.length - (e.i ?? 0);
          // the bolt in its horns is looked at first, and then the word comes
          window.setTimeout(() => scr.current === 'play' && shout(e.last ? `${g.L.beast} falls!` : `${(e.times as number) > 1 ? `${e.n}! Counts ${(e.times as number) > 2 ? 'three times' : 'twice'}! ` : ''}${left === 1 ? 'One more' : `${left} more`}`, e.last ? (g.stage === 9 ? 1700 : 3600) : 1300), e.last ? 1900 : 800);
        } else if (t === 'down') shout('Knocked down', 2200);
        else if (t === 'friends') shout('They are back! Through all four!', 3000);
        else if (t === 'spoil') shout(`${e.n} more for the next one`, 1500);
        else if (t === 'over' && g.sail && !paid.current) {
          // no card on the boat: it goes on at once, to the island or from the crowd she was knocked down by
          paid.current = true;
          const win = !!e.n;
          write((s) => sailed(s, { isle: g.isle, win, won: g.won, best: g.stats.best, from: g.beat, time: g.time, throws: g.stats.throws }));
          if (!win) {
            begin(g.stage);
            return;
          }
          // the night closes over the boat, and opens over the island
          setPass((k) => k + 1);
          passT.current = window.setTimeout(() => {
            if (game.current === g && scr.current !== 'title') begin(g.stage);
          }, 600);
          return;
        } else if (t === 'over' && !paid.current) {
          paid.current = true;
          const win = !!e.n,
            beats = g.fight ? g.L.fight.beats.length : g.L.rooms.reduce((a, r) => a + stepsOf(r), 0),
            before = g.L.rooms.slice(0, g.room).reduce((a, r) => a + stepsOf(r), 0),
            had = saveR.current.coins,
            was = saveR.current.stage;
          let record = false;
          write((s) => {
            record = settle(s, { stage: g.stage, hard: !!g.kit.hard, win, won: g.won, best: g.stats.best, from: g.fight ? Math.max(0, g.b.i - 1) : g.room, time: g.time, throws: g.stats.throws });
          });
          // the last sky of all: no shelf over it, only what the people say
          if (win && g.stage + 1 >= STAGES && !g.kit.hard) {
            go('ending');
            continue;
          }
          const got = win && g.fight && saveR.current.stage > was ? POWERS.find((p) => p.from === g.isle) : null;
          setOut({ stage: g.stage, hard: !!g.kit.hard, win, won: g.won, had, best: g.stats.best, record, did: win ? beats : g.fight ? Math.max(0, g.b.i - 1) : before, of: beats, power: got ? `${got.name}. ${got.line}` : '' });
          go('card');
        }
      }
    },
    [begin, by, go, shout, write],
  );
  /** Space in the daylight */
  const deed = useCallback(() => {
    const g = game.current!;
    did.current.walked = 9;
    if (g.near === 'stall') {
      window.clearTimeout(talkT.current);
      let fresh = false;
      write((s) => {
        fresh = gift(s, g.isle);
      });
      sound.current?.ui(fresh ? 'buy' : 'go');
      setTalk({ who: 'Nib', says: NIB[g.isle][fresh ? 0 : 1] });
      talkT.current = window.setTimeout(() => setTalk(null), 4200);
    } else if (g.near === 'boat') {
      if (g.kit.hard || done(saveR.current)) title();
      else begin(saveR.current.stage);
    } else if (g.near) {
      window.clearTimeout(talkT.current);
      const f = g.L.folk[g.near === 'folk1' ? 1 : 0],
        k = `${g.isle}${g.near}`,
        i = met.current[k] ?? 0;
      // the first time one thing, the second time another, and then that again
      met.current[k] = i + 1;
      setTalk({ who: f.who, says: f.says[Math.min(i, f.says.length - 1)] });
      talkT.current = window.setTimeout(() => setTalk(null), 4200);
    }
  }, [begin, title, write]);

  useEffect(() => {
    let alive = true,
      raf = 0,
      last = 0,
      acc = 0,
      up = false,
      n = 0,
      hudKey = '',
      nearby = '',
      storm = 1.4;
    const q = query(),
      s0 = q.has('round') ? saveAt(Number(q.get('round'))) : parseSave(
        (() => {
          try {
            return localStorage.getItem(SAVE_KEY);
          } catch {
            return null;
          }
        })(),
      );
    if (q.has('stage')) s0.stage = Number(q.get('stage'));
    if (q.has('powers')) s0.powers = q.get('powers')!.split(',') as PowerId[];
    if (q.has('coins')) s0.coins = Number(q.get('coins'));
    if (q.has('gentle')) s0.gentle = true;
    saveR.current = s0;
    setSave(s0);
    shown.current = s0.coins;
    setCoins(s0.coins);
    sound.current = new ThunderSound();
    // in a turn of its own: opening the sound and starting the page together held everything up for more than a fifth of a second
    window.setTimeout(() => alive && sound.current?.prime(s0.sound), 30);
    title();
    const tick = (inp: Input) => {
      const g = game.current!;
      if (g.state === 'day' && inp.press) {
        deed();
        return;
      }
      step(g, inp);
      const ev = g.ev;
      if (!ev.length) return;
      g.ev = [];
      for (const e of ev) {
        scene.current?.on(e, g);
        sound.current?.on(e, g);
      }
      hear(ev);
    };
    const read = (): Input => {
      if (auto.current) return auto.current(game.current!);
      const o = { ...keys.current, press: press.current, dash: dash.current };
      press.current = dash.current = false;
      return o;
    };
    const frame = (now: number) => {
      if (!alive) return;
      raf = requestAnimationFrame(frame);
      const raw = (now - last) / 1000 || 0.016,
        dt = Math.min(0.05, raw),
        g0 = game.current,
        sc = scene.current;
      last = now;
      if (!g0 || !sc) return;
      if (raw < 1) frames.current.push(raw * 1000);
      if (frames.current.length > 20000) frames.current.splice(0, 10000);
      const s = scr.current;
      if (s === 'play' && !manual.current) {
        acc = Math.min(acc + dt, 0.07);
        while (acc >= TICK && scr.current === 'play') {
          acc -= TICK;
          tick(read());
        }
      }
      const g = game.current!,
        idle = sc.view === 'title';
      // on the title the storm shows from time to time what stands at the end of the road
      if (idle && up && g.state !== 'day' && (storm -= dt) < 0) {
        storm = 4.2;
        sc.far();
      }
      sc.warming = n++ < 40 || (idle && !sc.load.ready);
      sc.load.budget = s === 'play' ? 5 : 12;
      sc.draw(g, s === 'pause' || (s !== 'title' && s !== 'play' && from.current === 'play') ? 0 : dt);
      if (!up && n > 3 && (sc.load.ready || n > 90)) {
        up = true;
        setReady(true);
      }
      if (wait.current && (sc.settled || now - wait.current.t > 5000)) {
        const { off } = wait.current;
        wait.current = null;
        setSoon(false);
        if (s === 'title') off();
      }
      sound.current?.tick(g);
      const inGame = s === 'play' || s === 'pause' || (from.current !== 'title' && s === 'settings'),
        want = saveR.current.coins + (inGame && !paid.current && g.state !== 'day' ? g.won : 0),
        was = Math.round(shown.current);
      shown.current = want < shown.current || want - shown.current < 0.5 ? want : shown.current + (want - shown.current) * (1 - Math.exp(-7 * dt));
      if (Math.round(shown.current) !== was) setCoins(Math.round(shown.current));
      // whoever walks away from somebody does not hear them any more
      if (g.state === 'day' && g.near !== nearby) {
        nearby = g.near;
        if (!nearby) setTalk(null);
      }
      if (s === 'play') {
        const c = cueOf(g, did.current, saveR.current.throws < 60),
          h: Hud = { blue: sc.close, bare: g.stage === 9 && g.state === 'win' && g.st > 3.7, hp: Math.max(0, g.p.hp), max: HP + (g.kit.wares.heart ?? 0), name: g.state === 'day' ? g.L.name : g.sail ? g.L.boat!.name : nameOf(g.stage), pips: pipsOf(g), key: c?.[0] ?? '', cue: c?.[1] ?? '', hot: !!c?.[2] },
          k = JSON.stringify(h);
        if (k !== hudKey) {
          hudKey = k;
          setHud(h);
        }
      }
    };
    void import('@/lib/thunder-scene')
      .then((m) => m.ThunderScene.make(canvas.current!, q.has('gl')))
      .then((sc) => {
        if (!alive) {
          sc.dispose();
          return;
        }
        scene.current = sc;
        sc.hear = (near) => sound.current?.far(near);
        dress(saveR.current);
        sc.view = scr.current === 'title' ? 'title' : 'play';
        sc.reset(game.current!);
        raf = requestAnimationFrame((t) => {
          last = t;
          frame(t);
        });
      })
      .catch((e: unknown) => {
        console.error(e);
        setFailed(String(e));
      });
    const focusables = () => [...(main.current?.querySelectorAll<HTMLElement>('[data-menu] button:not(:disabled),[data-menu] a') ?? [])];
    const down = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = KEY[e.code],
        yes = e.code === 'Space' || e.code === 'Enter',
        s = scr.current;
      if (k || yes) e.preventDefault();
      if (e.repeat) return;
      sound.current?.start(saveR.current.sound);
      if (e.code === 'KeyM') {
        actR.current.set('sound');
        return;
      }
      if (s === 'play') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          from.current = 'play';
          go('pause');
        } else if (k) keys.current[k] = true;
        else if (e.code === 'Space') keys.current.held = press.current = true;
        else if (e.key === 'Shift') dash.current = true;
        return;
      }
      if (e.code === 'Escape') {
        if (s === 'pause') go('play');
        else if (s === 'settings' || s === 'board') go(from.current);
        return;
      }
      const L = focusables(),
        i = L.indexOf(document.activeElement as HTMLElement);
      if (k && L.length) {
        (toward(L, i, k) ?? L[(i + (k === 'r' || k === 'd' ? 1 : L.length - 1) + L.length) % L.length]).focus();
        sound.current?.ui('move');
        // a key that was still down from the game does not press the button it meets
      } else if (yes && performance.now() - at.current > 350) (L[i] ?? main.current?.querySelector<HTMLElement>('[data-menu] .main') ?? L[0])?.click();
    };
    const upKey = (e: KeyboardEvent) => {
        const k = KEY[e.code];
        if (k) keys.current[k] = false;
        if (e.code === 'Space') {
          keys.current.held = false;
          did.current.stuck = 0;
        }
        if (e.code === 'Space' || e.code === 'Enter') e.preventDefault();
      },
      blur = () => {
        keys.current = {};
        if (scr.current === 'play' && !auto.current && !manual.current) {
          from.current = 'play';
          go('pause');
        }
      },
      size = () => scene.current?.size();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', upKey);
    window.addEventListener('blur', blur);
    window.addEventListener('resize', size);
    const H = {
      get g() {
        return game.current;
      },
      get scene() {
        return scene.current;
      },
      get screen() {
        return scr.current;
      },
      get save() {
        return saveR.current;
      },
      get frames() {
        return frames.current;
      },
      set manual(v: boolean) {
        manual.current = v;
      },
      begin,
      walk,
      write,
      bot: (k: Kind | null, seed = 5) => {
        auto.current = k ? makeBot(k, seed) : null;
      },
      mk: makeBot,
      step: (m = 1, inp: Input = NONE) => {
        for (let i = 0; i < m; i++) tick(inp);
      },
      run: (k: Kind, max = 60 * 400) => {
        const b = makeBot(k, game.current!.seed);
        for (let i = 0; i < max && scr.current === 'play' && game.current!.state !== 'over'; i++) tick(b(game.current!));
      },
    };
    (window as unknown as { __thunder: unknown }).__thunder = H;
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', upKey);
      window.removeEventListener('blur', blur);
      window.removeEventListener('resize', size);
      scene.current?.dispose();
      scene.current = null;
      sound.current?.end();
    };
    // the loop is started once; everything it needs it reads from refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // the main button has the focus as soon as a menu is there
  useEffect(() => {
    if (screen !== 'play') main.current?.querySelector<HTMLElement>('[data-menu] .main')?.focus({ preventScroll: true });
  }, [screen]);

  return (
    <main ref={main} className="ty" data-ready={ready} data-screen={screen}>
      <canvas ref={canvas} />
      {hud && (screen === 'play' || screen === 'pause') && <Play h={hud} coins={coins} word={screen === 'play' ? word : null} />}
      {screen === 'play' && hud?.blue && <Blue />}
      {screen === 'play' && mark && (
        <div key={mark.id} className="ty-at" style={{ left: `${mark.x * 100}%`, top: `${mark.y * 100}%` }}>
          {mark.text}
        </div>
      )}
      {screen === 'play' && talk && (
        <div className="ty-talk">
          <b>{talk.who}</b>
          {talk.says}
        </div>
      )}
      {pass > 0 && screen === 'play' && <div key={pass} className="ty-pass" onAnimationEnd={() => setPass(0)} />}
      {screen === 'title' && !failed && <Title save={save} act={act} soon={soon} />}
      {screen === 'pause' && <Pause save={save} act={act} />}
      {screen === 'settings' && <Settings save={save} act={act} />}
      {screen === 'board' && <Board save={save} act={act} />}
      {screen === 'card' && out && <Card o={out} save={save} act={act} />}
      {screen === 'ending' && <Ending save={save} act={act} />}
      {failed && (
        <div className="ty-wait">
          <span>
            This game needs WebGL or WebGPU, and this browser would not give it any. <a href="/">Back to the arcade</a>
          </span>
        </div>
      )}
    </main>
  );
}
