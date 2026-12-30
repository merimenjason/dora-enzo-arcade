'use client';
// The Road Has Teeth: the page. Keys, the fixed 60 Hz loop, the little that is written over the picture, the cards between races
// and the save. Rules in lib/teeth-game.ts, the picture in lib/teeth-scene.ts, sound in lib/teeth-sound.ts.
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CAST,
  MAIN,
  RACES,
  SAVE_KEY,
  TICK,
  buy,
  create,
  easeOf,
  fitOf,
  fitPart,
  freshSave,
  parseSave,
  settle,
  step,
  type Ev,
  type Fit,
  type Game,
  type Save,
} from '@/lib/teeth-game';
import { SERPENTS, type PartId } from '@/lib/teeth-world';
import { bot, type Kind } from '@/lib/teeth-bot';
import type { TeethScene } from '@/lib/teeth-scene';
import type { Rival } from '@/lib/teeth-rivals';
import { TeethSound } from '@/lib/teeth-sound';
import { hall, recordings, rehearse } from '@/lib/teeth-band';
import { Face, Paused, Result, RoadMap, Settings, Shelf, clock, nth, type Outcome } from './panels';
import './road-has-teeth.css';

type Screen = 'title' | 'parts' | 'settings' | 'play' | 'pause' | 'result' | 'morning';
const LEFT = new Set(['ArrowLeft', 'KeyA']),
  RIGHT = new Set(['ArrowRight', 'KeyD']),
  DIRS: Record<string, [number, number]> = {
    ArrowLeft: [-1, 0],
    KeyA: [-1, 0],
    ArrowRight: [1, 0],
    KeyD: [1, 0],
    ArrowUp: [0, -1],
    KeyW: [0, -1],
    ArrowDown: [0, 1],
    KeyS: [0, 1],
  };
const clamp = (a: number, l: number, h: number) => Math.max(l, Math.min(h, a));

export default function Page() {
  const canvas = useRef<HTMLCanvasElement>(null),
    scene = useRef<TeethScene | null>(null),
    sound = useRef<TeethSound | null>(null),
    game = useRef<Game | null>(null),
    saveR = useRef<Save>(freshSave()),
    scr = useRef<Screen>('title'),
    back = useRef<Screen>('title'),
    opened = useRef(0),
    root = useRef<HTMLElement>(null);
  const keys = useRef({ left: 0, right: 0, space: false, press: false, n: 0 }),
    driver = useRef<ReturnType<typeof bot> | null>(null),
    auto = useRef(0),
    done = useRef(false),
    frozen = useRef(false),
    outcome = useRef<Outcome | null>(null),
    lit = useRef(false);
  const [ready, setReady] = useState(false),
    [failed, setFailed] = useState(false),
    [screen, setScreen] = useState<Screen>('title'),
    [save, setSave] = useState<Save>(freshSave),
    [sel, setSel] = useState(0),
    [out, setOut] = useState<Outcome | null>(null),
    [index, setIndex] = useState(0),
    [intro, setIntro] = useState(false),
    [bright, setBright] = useState(false);
  const selR = useRef(0),
    place = useRef<HTMLDivElement>(null),
    coins = useRef<HTMLSpanElement>(null),
    line = useRef<HTMLDivElement>(null),
    arc = useRef<SVGSVGElement>(null),
    fill = useRef<SVGPathElement>(null),
    tag = useRef<HTMLDivElement>(null),
    bubble = useRef<HTMLDivElement>(null),
    pop = useRef<HTMLDivElement>(null),
    cue = useRef<HTMLDivElement>(null),
    jaws = useRef<HTMLDivElement>(null),
    pips = useRef<(HTMLElement | null)[]>([]),
    talk = useRef<{ i: number; t: number; side?: number; next?: { r: Rival; text: string; at: number } } | null>(null),
    popT = useRef(0),
    popEnds = useRef(0);

  const go = useCallback((s: Screen) => {
    scr.current = s;
    opened.current = performance.now();
    keys.current.left = keys.current.right = 0;
    keys.current.space = keys.current.press = false;
    sound.current?.hush(s === 'pause' || (s === 'settings' && back.current === 'pause'));
    setScreen(s);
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
  const obey = useCallback((g: Game) => {
    g.c.steerMode = saveR.current.set.steer;
    if (scene.current) scene.current.eye.wild = saveR.current.set.wild;
    sound.current?.setOn(saveR.current.set.sound);
  }, []);
  const load = useCallback(
    (i: number, seed?: number, fit?: Fit) => {
      const g = create(
        seed ?? 1 + ((saveR.current.races * 7 + i) % 997),
        i,
        fit ?? fitOf(saveR.current),
        fit ? 0 : easeOf(saveR.current, i),
      );
      game.current = g;
      obey(g);
      setIndex(i);
      done.current = false;
      talk.current = null;
      popEnds.current = 0;
      if (pop.current) pop.current.style.opacity = '0';
      if (bubble.current) bubble.current.style.opacity = '0';
      if (scene.current) {
        scene.current.setGame(g);
        scene.current.ghostTrace = saveR.current.ghost[i] ?? null;
      }
      return g;
    },
    [obey],
  );
  /** into a race: the name of it for a moment, and down you go. Space drops you sooner */
  const race = useCallback(
    (i: number, wait = 1.5) => {
      sound.current?.boot();
      if (
        game.current?.index !== i ||
        game.current.state !== 'ready' ||
        JSON.stringify(game.current.fit) !== JSON.stringify(fitOf(saveR.current)) ||
        game.current.ease !== Math.min(5, easeOf(saveR.current, i))
      )
        load(i);
      auto.current = wait;
      setIntro(true);
      go('play');
    },
    [go, load],
  );
  const pick = useCallback(
    (i: number) => {
      if (selR.current === i && game.current?.index === i) return;
      selR.current = i;
      setSel(i);
      if (scr.current === 'title') load(i);
    },
    [load],
  );
  const nextOf = useCallback((o: Outcome) => (o.won ? Math.min(o.index + 1, RACES.length - 1) : o.index), []);
  const title = useCallback(
    (i: number) => {
      selR.current = i;
      setSel(i);
      load(i);
      go('title');
    },
    [go, load],
  );
  const act = useCallback(
    (id: PartId, what: 'main' | 'bigger') => {
      const s = saveR.current,
        own = s.own[id] ?? 0;
      let ok = false;
      if (own && what === 'main') {
        write((q) => fitPart(q, id));
        sound.current?.tick();
        return;
      }
      write((q) => {
        ok = buy(q, id);
      });
      if (ok) sound.current?.buy();
      else sound.current?.no();
    },
    [write],
  );
  const set = useCallback(
    (f: (s: Save['set']) => void) => {
      write((s) => f(s.set));
      if (game.current) obey(game.current);
      sound.current?.tick();
    },
    [obey, write],
  );
  const flash = useCallback((text: string, gold = false, secs = 0.9) => {
    const e = pop.current;
    if (!e) return;
    e.textContent = text;
    e.className = `rt-pop${gold ? ' gold' : ''}`;
    e.style.opacity = '1';
    popT.current = 0;
    popEnds.current = secs;
  }, []);

  /** the race is run: into the save at once, so that nothing is lost if the window is closed */
  const finish = useCallback(
    (g: Game) => {
      if (done.current) return;
      done.current = true;
      const first = g.won && g.index === MAIN - 1 && !saveR.current.ended;
      let r = { part: null as PartId | null, opened: false, record: false };
      write((s) => {
        r = settle(s, g);
      });
      const foe = g.won ? g.rivals.slice().sort((a, b) => b.s - a.s)[0] : (g.rivals.filter((q) => q.done || q.gap > 0)[0] ?? g.rivals[0]);
      outcome.current = {
        index: g.index,
        won: g.won,
        place: g.place,
        time: g.time,
        coins: g.coins,
        prize: g.bonus,
        part: r.part,
        record: r.record,
        best: saveR.current.best[g.index] ?? 0,
        caught: g.stats.caught,
        dist: g.dist,
        ended: first,
        says: foe ? { who: foe.k.name, text: g.won ? foe.k.says.lose : foe.k.says.win } : null,
        passed: 0,
      };
    },
    [write],
  );
  /** the morning after the last road. The page goes white while the picture is made ready */
  const dawn = useCallback(() => {
    const s = scene.current;
    if (!s) return;
    lit.current = false;
    setBright(false);
    go('morning');
    void Promise.all([s.morning(), new Promise((k) => setTimeout(k, 700))])
      .then(() => {
        lit.current = true;
        setBright(true);
      })
      .catch(() => go(outcome.current?.ended ? 'result' : 'title'));
  }, [go]);
  const seen = useCallback(() => {
    if (scr.current !== 'morning') return;
    if (outcome.current?.ended && done.current) go('result');
    else title(selR.current);
  }, [go, title]);
  const show = useCallback(() => {
    const o = outcome.current;
    if (!o || scr.current !== 'play') return;
    setOut(o);
    if (o.ended) dawn();
    else go('result');
  }, [dawn, go]);

  const speak = useCallback((r: Rival, text: string) => {
    talk.current = { i: r.i, t: 0 };
    if (bubble.current) {
      bubble.current.textContent = text;
      bubble.current.dataset.who = r.k.name;
    }
  }, []);
  const hear = useCallback(
    (e: Ev, g: Game) => {
      scene.current?.on(e, g);
      sound.current?.on(e, g);
      if (e.type === 'say') {
        // nobody is talked over: a line stays up long enough to read, and only then the newest one waiting comes
        const T = talk.current;
        if (T && T.t < 1.8) T.next = { r: e.r, text: e.text, at: g.time };
        else speak(e.r, e.text);
      } else if (e.type === 'pass') flash(e.first ? (g.rivals.length > 1 ? 'First!' : 'Past!') : nth(g.place), e.first);
      else if (e.type === 'boost' && e.why === 'sling') flash('Slingshot!', true, 0.7);
      else if (e.type === 'boost' && e.why === 'lamps') flash('Lamps lit!', true, 0.8);
      else if (e.type === 'spring' && e.clean) flash('Clean!', true, 0.6);
      else if (e.type === 'loot') flash(`+${e.n} coins`, true, 1.1);
      else if (e.type === 'spin') flash('Held too long', false, 1);
      else if (e.type === 'ring' && e.n % 4 === 1) flash('Ring', true, 0.4);
      else if (e.type === 'chase') flash('She has turned. Go!', true, 1.8);
      else if (e.type === 'gulp') flash('Swallowed. Spat out.', false, 1.4);
      else if (e.type === 'mouth') flash('Through the teeth!', true, 1.6);
      else if (e.type === 'snap') flash(g.won ? 'Snap!' : 'Snap', true, 0.8);
      if (e.type === 'leap' || e.type === 'over') finish(g);
    },
    [finish, flash, speak],
  );

  // ---- what is written over the picture, straight onto the page: thirty of these a second through React would be a waste
  const paint = useCallback((g: Game, dt: number) => {
    const S = scene.current!,
      on = scr.current === 'play' && g.state === 'play',
      W = canvas.current!.clientWidth,
      H = canvas.current!.clientHeight,
      vis = (e: HTMLElement | SVGElement | null, v: number) => {
        if (e) e.style.opacity = String(v);
      };
    if (place.current) {
      const n = g.rivals.length + 1,
        t = `${nth(g.place)}`;
      if (place.current.dataset.v !== t + n) {
        place.current.dataset.v = t + n;
        place.current.innerHTML = `${t}<small> of ${n}</small>`;
      }
    }
    if (coins.current) {
      const t = String(g.coins);
      if (coins.current.textContent !== t) coins.current.textContent = t;
    }
    pips.current.forEach((e, i) => {
      if (!e) return;
      const s = i ? g.rivals[i - 1]?.s : g.S;
      if (s === undefined) {
        e.style.opacity = '0';
        return;
      }
      e.style.left = `${clamp((s / g.t.len) * 100, 0, 100)}%`;
      e.style.opacity = i && g.rivals[i - 1].gone ? '0' : '1';
    });
    // the slide: an arc round the back of the car, with its three marks
    const c = S.carAt(0.9),
      a = arc.current;
    vis(a, on && g.drift ? 1 : 0);
    if (a && g.drift) {
      const j = g.over > 0 && !g.walled ? 4 : 0;
      a.style.transform = `translate(${c.x * W + (Math.random() - 0.5) * j}px,${c.y * H + (Math.random() - 0.5) * j}px)`;
      a.dataset.tier = String(g.tier);
      a.dataset.over = g.over > 0 && !g.walled && !g.fit.keel ? '1' : '';
      fill.current!.style.strokeDashoffset = String(100 - g.charge * 100);
    }
    // the next one ahead has a name over it; whoever speaks has a bubble
    const near = on ? g.rivals.filter((r) => !r.gone && r.gap > 5 && r.gap < 95).sort((x, y) => x.gap - y.gap)[0] : undefined,
      T = talk.current;
    if (T) {
      T.t += dt;
      const n = T.next;
      if (n && T.t > 1.8) {
        if (g.time - n.at < 2) speak(n.r, n.text);
        else T.next = undefined;
      } else if (T.t > 2.3) talk.current = null;
    }
    const tg = tag.current;
    if (near && tg && T?.i !== near.i) {
      const q = S.rivalAt(near.i);
      vis(tg, q.ok ? 1 : 0);
      if (tg.textContent !== near.k.name) tg.textContent = near.k.name;
      tg.style.transform = `translate(${clamp(q.x, 0.06, 0.94) * W}px,${clamp(q.y, 0.1, 0.9) * H}px) translate(-50%,-100%)`;
    } else vis(tg, 0);
    const b = bubble.current;
    if (T && b && scr.current === 'play') {
      const q = S.rivalAt(T.i),
        behind = !q.ok || g.rivals[T.i].gap < -4,
        w = b.offsetWidth / 2 + 14,
        h = b.offsetHeight + 14,
        // the car, with whoever is hanging off the side of it: a bubble is never on top of that
        lo = S.carAt(-0.4),
        hi = S.carAt(3.6),
        cx = ((lo.x + hi.x) / 2) * W,
        tall = Math.max(150, Math.abs(lo.y - hi.y) * H),
        side = (T.side ??= g.rivals[T.i].d > g.d ? 1 : -1),
        left = cx - tall * 0.95 - w,
        right = cx + tall * 0.95 + w;
      let x = clamp(q.x, 0.15, 0.85) * W,
        y = clamp(q.y, 0.18, 0.9) * H;
      if (behind || (Math.abs(x - cx) < tall * 0.95 + w && y > hi.y * H - 20)) {
        if (!behind && hi.y * H - 26 - h > 0.12 * H) y = hi.y * H - 26;
        else {
          x = (side > 0 && right < W - w) || left < w ? Math.min(W - w, right) : left;
          y = Math.min(0.95 * H, Math.max(lo.y * H, 0.6 * H));
        }
      }
      vis(b, Math.min(1, T.t * 12) * (1 - clamp((T.t - 2) / 0.3, 0, 1)));
      b.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%) scale(${Math.min(1, 0.6 + T.t * 5)})`;
    } else vis(b, 0);
    popT.current += dt;
    if (pop.current) {
      const u = popT.current;
      pop.current.style.opacity = String(on || g.state === 'leap' ? 1 - clamp((u - popEnds.current) / 0.2, 0, 1) : 0);
      pop.current.style.transform = `translate(-50%,0) scale(${1 + 0.35 * Math.max(0, 1 - u * 9)})`;
    }
    // one key to learn, shown on the first road only, where and when it is wanted
    let w = '';
    if (on && g.index === 0 && g.stats.tiers[2] + g.stats.tiers[3] < 2 && g.spin <= 0) {
      const i = (g.S / 4) | 0,
        bend = g.t.bends.find((q) => q[1] > g.S + 20 && q[0] < g.S + 45);
      if (g.drift)
        w =
          g.over > 0 || g.tier > 2 || !(g.t.k[i] * g.drift > 0.0015 || g.t.k[i + 8] * g.drift > 0.0015)
            ? 'let go!'
            : g.tier
              ? 'keep holding'
              : 'hold';
      else if (bend) w = `${bend[2] > 0 ? '←' : '→'} and hold`;
    }
    // the glowing crests: said on the two roads that teach them, until it has been done twice
    const lip = on && !g.spin ? g.t.crests.find((q) => q > g.S - 2 && q < g.S + 90) : undefined;
    if (g.index === 2 && g.stats.springs < 2 && lip && !g.drift && g.h < 0.5)
      w = g.wind ? 'hold!' : lip - g.S < 44 ? 'now!' : 'on the gold';
    if (g.index === 8 && g.stats.sideways < 2) {
      if (lip && !g.drift && g.h < 0.5) w = 'on the gold, and hold';
      else if (g.h > 1 && g.sprung >= 0 && g.time > 1) w = 'hold until you land';
    }
    if (cue.current) {
      vis(cue.current, w ? 1 : 0);
      if (w && cue.current.dataset.w !== w) {
        cue.current.dataset.w = w;
        cue.current.innerHTML = `<kbd class="${w === 'let go!' ? 'up' : ''}">Space</kbd> ${w}`;
      }
    }
    const q = g.chase;
    if (jaws.current) {
      vis(jaws.current, on && q?.on ? 1 : 0);
      if (q?.on) {
        const m = `${Math.max(0, Math.round(q.gap / 2))} m`;
        if (jaws.current.dataset.m !== m) {
          jaws.current.dataset.m = m;
          jaws.current.innerHTML = `Her jaws <b>${m}</b>`;
        }
        jaws.current.classList.toggle('hot', q.gap < 45);
      }
    }
  }, []);

  useEffect(() => {
    let dead = false,
      last = 0,
      acc = 0;
    const sv = (() => {
      try {
        return parseSave(localStorage.getItem(SAVE_KEY));
      } catch {
        return freshSave();
      }
    })();
    saveR.current = sv;
    const todo = RACES.findIndex((_, i) => !sv.best[i]),
      at = sv.ended ? (todo < 0 ? RACES.length - 1 : Math.min(todo, sv.open)) : Math.min(sv.open, MAIN - 1);
    selR.current = at;
    const snd = (sound.current = new TeethSound());
    void (async () => {
      try {
        const { TeethScene } = await import('@/lib/teeth-scene');
        if (dead || !canvas.current) return;
        const s = await TeethScene.create(canvas.current);
        if (dead) {
          s.dispose();
          return;
        }
        scene.current = s;
        setSave(sv);
        setSel(at);
        const g = load(at);
        await s.warm(g);
        recordings();
        hall();
        snd.prepare();
        if (dead) return;
        setReady(true);
        const input = () => {
          const k = keys.current,
            x = k.left && k.right ? (k.left > k.right ? 1 : -1) : k.left ? 1 : k.right ? -1 : 0,
            press = k.press;
          k.press = false;
          return { x, press, held: k.space || press };
        };
        s.R.setAnimationLoop((now: number) => {
          let dt = Math.min(0.1, (now - last) / 1000 || 0.016);
          last = now;
          if (frozen.current) return;
          if (Math.abs(dt - TICK) < 0.0022) dt = TICK;
          s.frames.push(dt);
          if (s.frames.length > 4000) s.frames.shift();
          const g = game.current;
          if (!g) return;
          if (scr.current === 'morning') {
            if (lit.current && s.drawMorning(dt)) seen();
            snd.morning(s.morningAt);
            return;
          }
          const live = scr.current === 'play',
            idle = scr.current === 'title' || scr.current === 'parts' || (scr.current === 'settings' && back.current === 'title');
          s.frame(scr.current === 'title');
          const run = dt * (g.slow > 0 && g.state === 'play' ? 0.4 : 1);
          if (live || idle || scr.current === 'result') {
            acc += run;
            let n = 0;
            while (acc >= TICK - 1e-6 && n++ < 6) {
              acc -= TICK;
              let i = live ? (driver.current ? driver.current(g) : input()) : { x: 0, press: false, held: false };
              if (live && g.state === 'ready') {
                auto.current -= TICK;
                const p = i.press || auto.current <= 0;
                i = { x: 0, press: p, held: false };
                if (p) setIntro(false);
              }
              g.ev.length = 0;
              step(g, i);
              for (const e of g.ev.slice()) hear(e, g);
              if (live && ((g.state === 'over' && g.stateT > (g.fly ? 0.7 : 1.3)) || (g.state === 'leap' && g.stateT > 1.7 && i.press)))
                show();
            }
            if (n > 5) acc = 0;
          }
          s.eye.show = idle && g.state === 'ready' ? 1 : 0;
          s.render(scr.current === 'pause' ? 0 : run, clamp(acc / TICK, 0, 1));
          snd.follow(g, s.info.low);
          paint(g, run);
        });
      } catch (e) {
        console.warn('The Road Has Teeth could not start', e);
        if (!dead) setFailed(true);
      }
    })();
    const size = () => scene.current?.resize();
    window.addEventListener('resize', size);
    return () => {
      dead = true;
      window.removeEventListener('resize', size);
      scene.current?.dispose();
      scene.current = null;
      snd.stop();
    };
  }, [hear, load, paint, seen, show]);

  // ---- keys. In a race: arrows and Space. On a card: arrows move the light, Space or Enter presses it
  useEffect(() => {
    const light = (d: [number, number]) => {
      const all = [...(root.current?.querySelectorAll<HTMLElement>('[data-f]:not(:disabled)') ?? [])],
        a = document.activeElement as HTMLElement;
      if (!all.includes(a)) {
        (root.current?.querySelector<HTMLElement>('[data-main]') ?? all[0])?.focus();
        return;
      }
      const p = a.getBoundingClientRect(),
        px = p.x + p.width / 2,
        py = p.y + p.height / 2;
      let best: HTMLElement | null = null,
        bv = 1e9;
      for (const e of all) {
        if (e === a) continue;
        const r = e.getBoundingClientRect(),
          x = r.x + r.width / 2 - px,
          y = r.y + r.height / 2 - py,
          f = x * d[0] + y * d[1],
          s = Math.abs(x * d[1]) + Math.abs(y * d[0]);
        if (f < 6 || (d[0] && s > f * 1.6 && !(a.dataset.node && e.dataset.node))) continue;
        const v = f + s * (d[1] ? 0.6 : 2.2);
        if (v < bv) {
          bv = v;
          best = e;
        }
      }
      if (best) {
        best.focus();
        sound.current?.tick();
      }
    };
    const down = (e: KeyboardEvent) => {
      const k = keys.current,
        play = scr.current === 'play';
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === 'KeyM' && !e.repeat) {
        set((s) => {
          s.sound = !s.sound;
        });
        return;
      }
      if (e.code === 'Escape') {
        e.preventDefault();
        if (play) {
          back.current = 'play';
          go('pause');
        } else if (scr.current === 'pause') go('play');
        else if (scr.current === 'settings') go(back.current);
        else if (scr.current === 'morning') seen();
        else if (scr.current === 'parts') go('title');
        else if (scr.current === 'result' && outcome.current) title(nextOf(outcome.current));
        return;
      }
      if (play) {
        if (LEFT.has(e.code)) {
          e.preventDefault();
          if (!e.repeat) k.left = ++k.n;
        } else if (RIGHT.has(e.code)) {
          e.preventDefault();
          if (!e.repeat) k.right = ++k.n;
        } else if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          if (!e.repeat) {
            k.space = true;
            k.press = true;
          }
        } else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') e.preventDefault();
        return;
      }
      if (scr.current === 'morning') {
        e.preventDefault();
        // held from the last leap, or pressed too soon: it is only skipped by someone who means it
        if (!e.repeat && (e.code === 'Space' || e.code === 'Enter') && (scene.current?.morningAt ?? 0) > 3) seen();
        return;
      }
      if (DIRS[e.code]) {
        e.preventDefault();
        light(DIRS[e.code]);
      } else if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (e.repeat || performance.now() - opened.current < 350) return;
        const a = document.activeElement as HTMLElement,
          b = a?.matches?.('[data-f]') && root.current?.contains(a) ? a : root.current?.querySelector<HTMLElement>('[data-main]');
        b?.click();
      }
    };
    const up = (e: KeyboardEvent) => {
      const k = keys.current;
      if (LEFT.has(e.code)) k.left = 0;
      else if (RIGHT.has(e.code)) k.right = 0;
      else if (e.code === 'Space' || e.code === 'Enter') {
        k.space = false;
        if (scr.current !== 'play') e.preventDefault();
      }
    };
    const away = () => {
      if (scr.current === 'play' && !driver.current) {
        back.current = 'play';
        go('pause');
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', away);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', away);
    };
  }, [go, nextOf, seen, set, title]);
  // the light starts on the button that goes on
  useEffect(() => {
    if (!ready) return;
    const e = root.current?.querySelector<HTMLElement>(screen === 'title' ? `[data-node="${selR.current}"]` : '[data-main]');
    if (e) e.focus({ preventScroll: true });
    else (document.activeElement as HTMLElement)?.blur?.();
  }, [screen, ready]);
  useEffect(() => {
    // for the checks: tests/e2e/teeth.mjs
    (window as unknown as Record<string, unknown>).__teeth = () => ({
      screen: scr.current,
      g: game.current,
      scene: scene.current,
      sound: sound.current,
      save: saveR.current,
      race: (i: number, seed = 3, fit?: Fit) => {
        load(i, seed, fit);
        auto.current = 0.6;
        setIntro(true);
        go('play');
      },
      drive: (k: Kind | '', seed = 1) => {
        driver.current = k ? bot(k, seed) : null;
      },
      freeze: (v: boolean) => {
        frozen.current = v;
      },
      title,
      dawn,
      rehearse,
    });
  }, [dawn, go, load, title]);

  const r = RACES[sel],
    R = RACES[index],
    next = out ? nextOf(out) : 0;
  return (
    <main ref={root} className="rt" data-ready={ready} data-screen={screen}>
      <canvas ref={canvas} aria-label="A hot rod racing along the back of a flying serpent" />
      <div className="rt-hud" hidden={screen !== 'play' && screen !== 'pause'}>
        <div className="rt-place" ref={place} />
        <div className="rt-coins">
          <i />
          <span ref={coins}>0</span>
        </div>
        <div className="rt-track" ref={line}>
          {[0, 1, 2, 3, 4].map((i) => (
            <i
              key={i}
              ref={(e) => {
                pips.current[i] = e;
              }}
              className={i ? '' : 'you'}
              hidden={i > R.foes.length}
            >
              {i > 0 && i <= R.foes.length && <Face who={R.foes[i - 1]} />}
            </i>
          ))}
        </div>
        <svg className="rt-arc" ref={arc} viewBox="-100 -100 200 200" aria-hidden="true">
          <path className="bed" d="M-78 -26A82 82 0 0 1 78 -26" pathLength={100} />
          <path className="fill" ref={fill} d="M-78 -26A82 82 0 0 1 78 -26" pathLength={100} />
          {[33, 67].map((m) => {
            const a0 = Math.atan2(-26, -78),
              a1 = Math.atan2(-26, 78),
              a = a0 + ((a1 - a0) * m) / 100;
            return <line key={m} x1={Math.cos(a) * 72} y1={Math.sin(a) * 72} x2={Math.cos(a) * 92} y2={Math.sin(a) * 92} />;
          })}
        </svg>
        <div className="rt-tag" ref={tag} />
        <div className="rt-bubble" ref={bubble} />
        <div className="rt-pop" ref={pop} />
        <div className="rt-cue" ref={cue} />
        <div className="rt-jaws" ref={jaws} />
        {intro && screen === 'play' && (
          <div className="rt-intro">
            <span>
              {SERPENTS[R.serpent].name}
              {index < MAIN ? `, race ${(index % 3) + 1} of 3` : ', by day'}
            </span>
            <h2>{R.name}</h2>
            <b>{R.learn}</b>
          </div>
        )}
      </div>
      {screen === 'title' && ready && (
        <div className="rt-title">
          <div className="rt-head">
            <h1>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/road-has-teeth/logo.webp" alt="The Road Has Teeth" width={900} height={419} />
            </h1>
            <div className="rt-menu">
              <button type="button" data-f onClick={() => go('parts')}>
                Parts <b>{save.coins}</b>
                <i className="rt-coin" />
              </button>
              <button
                type="button"
                data-f
                onClick={() => {
                  back.current = 'title';
                  go('settings');
                }}
              >
                Settings
              </button>
              {save.ended && (
                <button type="button" data-f onClick={dawn}>
                  That morning
                </button>
              )}
              <a href="/" data-f>
                Back to the arcade
              </a>
            </div>
          </div>
          <div className="rt-foot">
            <div className="rt-pick">
              <div>
                <h2>{r.name}</h2>
                <span>
                  <b>{SERPENTS[r.serpent].name}</b> {SERPENTS[r.serpent].line}
                </span>
              </div>
              <div className="rt-foes">
                {r.foes.map((f) => (
                  <span key={f}>
                    <Face who={f} />
                    <b>{CAST[f].name}</b>
                    <small>{CAST[f].line}</small>
                  </span>
                ))}
              </div>
              {save.best[sel] ? <span className="rt-best">Best {clock(save.best[sel])}</span> : null}
            </div>
            <RoadMap
              save={save}
              sel={sel}
              pick={pick}
              start={(i) => {
                pick(i);
                race(i);
              }}
            />
            <div className="rt-row">
              <button type="button" data-f data-main className="rt-go" onClick={() => race(selR.current)}>
                Race <kbd>Space</kbd>
              </button>
              <span className="rt-learn">
                <kbd>←</kbd> <kbd>→</kbd> steer, <kbd>Space</kbd> slides. The road does the rest.
              </span>
            </div>
          </div>
        </div>
      )}
      {screen === 'parts' && (
        <div className="rt-card wide">
          <div className="rt-top">
            <h2>Parts</h2>
            <div className="rt-purse">
              <i>
                {save.coins} <span className="rt-coin" />
              </i>
              <span>Two fit at once</span>
            </div>
          </div>
          <Shelf save={save} act={act} race={sel} />
          <div className="rt-row">
            <button type="button" data-f data-main className="rt-go" onClick={() => title(selR.current)}>
              Done <kbd>Space</kbd>
            </button>
          </div>
        </div>
      )}
      {screen === 'settings' && <Settings save={save} set={set} done={() => go(back.current)} />}
      {screen === 'pause' && (
        <Paused
          save={save}
          set={set}
          resume={() => go('play')}
          again={() => {
            load(index);
            race(index, 0.7);
          }}
          settings={() => {
            back.current = 'pause';
            go('settings');
          }}
          road={() => title(index)}
        />
      )}
      {screen === 'result' && out && (
        <Result
          o={out}
          save={save}
          next={next}
          act={act}
          road={() => title(next)}
          go={() => {
            selR.current = next;
            setSel(next);
            race(next, out.won ? 1.6 : 0.6);
          }}
        />
      )}
      {screen === 'morning' && <div className={`rt-morning${bright ? ' on' : ''}`} />}
      {!ready && (
        <div className="rt-wait">
          {failed ? (
            <span>
              This game needs WebGL or WebGPU, and this browser would not give it any. <a href="/">Back to the arcade</a>
            </span>
          ) : (
            <span>Waking the serpent</span>
          )}
        </div>
      )}
    </main>
  );
}
