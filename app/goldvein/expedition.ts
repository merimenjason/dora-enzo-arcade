import { useEffect, useEffectEvent, useReducer, useRef, useState } from 'react';
import {
  FIXED_DT,
  SAVE_KEY,
  createGameState,
  parseSave,
  serializeSave,
  startNewRun,
  stepGame,
  depart,
  pickRoute,
  selectDraftRelic,
  repairAtShrine,
  leaveShop,
  type InputState,
  type RunMode,
  type GoldveinState,
} from '@/lib/goldvein-game';
import { RUN_KEY, inRun, resume, suspend } from '@/lib/goldvein-save';
import { GoldveinRenderer } from '@/lib/goldvein-scene';
import { GoldveinAudio } from '@/lib/goldvein-sound';

type Page = 'build' | 'help' | 'settings' | 'replace' | null;
type Preferences = { motion: boolean; assist: boolean; auto: boolean; dialogue: boolean };
const prefsKey = 'goldvein-controls';
function entropy() {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}
function today() {
  return new Date().toISOString().slice(0, 10);
}
const empty = (): InputState => ({ steerX: 0, steerY: 0, boost: false, slam: false });
export function steer(s: GoldveinState, input: InputState, prefs: Preferences) {
  const p = s.player;
  if (input.aimX != null || s.exploring) return input;
  const target = s.enemies
    .filter((e) => e.alive)
    .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  if (!target) return input;
  const dx = target.x - p.x,
    dy = target.y - p.y,
    len = Math.hypot(dx, dy) || 1;
  if (Math.hypot(input.steerX, input.steerY) < 0.1 && (prefs.auto || (prefs.assist && input.slam && len < 360))) {
    input.steerX = dx / len;
    input.steerY = dy / len;
  }
  return input;
}
export function useExpedition() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [s, setGame] = useState<GoldveinState | null>(null);
  const [date, setDate] = useState('');
  const [prefs, settings] = useState<Preferences>({ motion: true, assist: true, auto: false, dialogue: true });
  const [page, setPage] = useState<Page>(null);
  const [stored, setStored] = useState<GoldveinState | null>(null);
  const [saveError, report] = useState(false);
  const [, sync] = useReducer((n) => n + 1, 0);
  const pending = useRef<RunMode>('standard');
  const audio = useRef<GoldveinAudio | null>(null);
  const keys = useRef(new Set<string>());
  const pointer = useRef(empty());
  const backToPause = useRef(false);
  const reset = () => {
    keys.current.clear();
    pointer.current = empty();
  };
  function persist(game: GoldveinState) {
    try {
      const snapshot = suspend(game);
      if (snapshot) localStorage.setItem(RUN_KEY, snapshot);
      if (game.phase === 'defeat' || game.phase === 'victory') {
        localStorage.removeItem(RUN_KEY);
        setStored(null);
      }
      localStorage.setItem(SAVE_KEY, serializeSave(game.save));
    } catch {
      report(true);
    }
  }
  function act(fn: () => unknown) {
    if (!s) return;
    audio.current?.unlock();
    audio.current?.playUi(541);
    const before = s.phase;
    fn();
    if (before !== s.phase) reset();
    persist(s);
    sync();
  }
  function panel(next: Page) {
    if (!s) return;
    if (next && !page) backToPause.current = s.paused;
    reset();
    Object.assign(s, { paused: (!!next || backToPause.current) && s.phase === 'playing' });
    setPage(next);
    sync();
    persist(s);
  }
  function change(k: keyof Preferences) {
    if (!s) return;
    const next = { ...prefs, [k]: !prefs[k] };
    settings(next);
    Object.assign(s, { reducedMotion: !next.motion });
    try {
      localStorage.setItem(prefsKey, JSON.stringify(next));
    } catch {
      report(true);
    }
  }
  function mute() {
    if (s)
      act(() => {
        Object.assign(s.save, { muted: !s.save.muted });
        audio.current?.setMuted(s.save.muted);
      });
  }
  function begin(mode: RunMode, confirmed = false) {
    if (!s) return;
    if (stored && !confirmed && s.phase === 'title') {
      pending.current = mode;
      panel('replace');
      return;
    }
    act(() => {
      setStored(null);
      setPage(null);
      startNewRun(s, { mode, seed: mode === 'daily' ? undefined : entropy(), dateKey: today() });
    });
  }
  function restore() {
    if (!s || !stored) return;
    act(() => {
      Object.assign(s, stored, {
        save: s.save,
        reducedMotion: !prefs.motion,
        terrainVersion: s.terrainVersion + 1,
      });
      setStored(null);
      setPage(null);
    });
  }
  function home() {
    if (!s) return;
    if (inRun(s)) {
      persist(s);
      setStored(resume(suspend(s), s.save));
    }
    act(() => {
      Object.assign(s, { paused: false, phase: 'title' });
      setPage(null);
    });
  }
  function pause() {
    if (!s) return;
    if (page) {
      panel(null);
      return;
    }
    if (s.phase === 'playing') {
      Object.assign(s, { paused: !s.paused });
      reset();
      sync();
      persist(s);
    } else if (s.phase === 'camp' || s.phase === 'journal') home();
  }
  const handleKey = useEffectEvent((e: KeyboardEvent) => {
    if (!s || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (
      ![
        'w',
        'a',
        's',
        'd',
        'arrowup',
        'arrowdown',
        'arrowleft',
        'arrowright',
        ' ',
        'e',
        'q',
        'shift',
        'p',
        'escape',
        'b',
        'm',
        'f',
        'enter',
        '1',
        '2',
        '3',
        'h',
      ].includes(k)
    )
      return;
    if (
      (k === 'enter' || k === ' ') &&
      e.target instanceof HTMLButtonElement &&
      (!inRun(s) || s.paused || page || s.phase !== 'playing')
    )
      return;
    e.preventDefault();
    if (e.repeat) return;
    audio.current?.unlock();
    if (k === 'escape' || k === 'p') {
      pause();
      return;
    }
    if (k === 'm') {
      mute();
      return;
    }
    if (k === 'b' && inRun(s)) {
      panel(page === 'build' ? null : 'build');
      return;
    }
    if (page || s.paused) return;
    if (k === 'enter' && s.phase === 'title') {
      if (stored) restore();
      else begin('standard');
      return;
    }
    if (k === 'enter' && s.phase === 'shop') {
      act(() => leaveShop(s));
      return;
    }
    if (k === 'h' && s.phase === 'shrine') {
      act(() => repairAtShrine(s));
      return;
    }
    if (['1', '2', '3'].includes(k)) {
      const i = Number(k) - 1;
      if (s.phase === 'route' && s.routeChoices[i]) act(() => pickRoute(s, i));
      else if ((s.phase === 'draft' || s.phase === 'shrine') && s.draftChoices[i])
        act(() => selectDraftRelic(s, s.draftChoices[i].id));
      return;
    }
    if (s.phase !== 'playing') return;
    if (k === 'f' || k === 'enter') {
      if (s.exploring) act(() => depart(s));
      return;
    }
    if (k === 'shift' || k === 'e') pointer.current.slam = true;
    if (k === 'q') pointer.current.skill = true;
    keys.current.add(k);
  });
  const getInput = useEffectEvent((game: GoldveinState) => {
    const down = (a: string, b: string) => Number(keys.current.has(a) || keys.current.has(b));
    const t = pointer.current;
    const input = {
      ...t,
      steerX: down('d', 'arrowright') - down('a', 'arrowleft'),
      steerY: down('s', 'arrowdown') - down('w', 'arrowup'),
      boost: t.boost || keys.current.has(' '),
    };
    t.slam = false;
    t.skill = false;
    return steer(game, input, prefs);
  });
  useEffect(() => {
    const game = createGameState();
    const mount = requestAnimationFrame(() => {
      try {
        game.save = parseSave(localStorage.getItem(SAVE_KEY));
        game.chassis = game.save.selectedChassis;
        const saved = resume(localStorage.getItem(RUN_KEY), game.save);
        setStored(saved);
        const options = {
          motion: !matchMedia('(prefers-reduced-motion: reduce)').matches,
          assist: true,
          auto: false,
          dialogue: true,
          ...JSON.parse(localStorage.getItem(prefsKey) ?? '{}'),
        };
        settings(options);
        game.reducedMotion = !options.motion;
      } catch {
        report(true);
      }
      setDate(today());
      setGame(game);
      audio.current?.setMuted(game.save.muted);
    });
    const a = new GoldveinAudio();
    a.setMuted(game.save.muted);
    audio.current = a;
    const renderer = new GoldveinRenderer(canvas.current!);
    const api = window as unknown as Record<string, unknown>;
    api.__goldvein = () => ({
      state: game,
      spritesLoaded: () => renderer.allSpritesLoaded(),
      startRun: (opts?: { mode?: RunMode; seed?: number }) => {
        startNewRun(game, { ...opts, dateKey: today() });
        persist(game);
        sync();
      },
      openCamp: () => {
        game.phase = 'camp';
        game.paused = false;
        setPage(null);
        sync();
      },
      openJournal: () => {
        game.phase = 'journal';
        sync();
      },
      step: (n = 1, inp?: Partial<InputState>) => {
        for (let i = 0; i < n; i++) stepGame(game, { ...empty(), ...inp });
        persist(game);
        sync();
      },
    });
    const key = (e: KeyboardEvent) => handleKey(e);
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    const hide = () => {
      reset();
      if (game.phase === 'playing') game.paused = true;
      persist(game);
      sync();
    };
    const vis = () => {
      if (document.hidden) hide();
      else setDate(today());
    };
    const rollover = window.setInterval(() => setDate(today()), 30000);
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', hide);
    window.addEventListener('pagehide', hide);
    document.addEventListener('visibilitychange', vis);
    let intent = empty();
    let frame = 0,
      last = performance.now(),
      acc = 0,
      hud = 0,
      checkpoint = 0,
      padPrev = 0;
    const tick = (time: number) => {
      const delta = Math.max(0, Math.min(0.08, (time - last) / 1000));
      last = time;
      acc += delta;
      const prev = game.phase;
      const pad = navigator.getGamepads?.()[0];
      let pressed = 0;
      if (pad) {
        for (const b of [0, 1, 2, 9]) if (pad.buttons[b]?.pressed) pressed |= 1 << b;
        const edge = pressed & ~padPrev;
        padPrev = pressed;
        if (edge & 512) key(new KeyboardEvent('keydown', { key: 'p' }));
        if (game.phase === 'playing' && !game.paused) {
          if (edge & 2) pointer.current.slam = true;
          if (edge & 4) pointer.current.skill = true;
        }
        if (edge & 1 && game.exploring) key(new KeyboardEvent('keydown', { key: 'f' }));
      }
      const events: GoldveinState['events'] = [];
      while (acc >= FIXED_DT) {
        acc -= FIXED_DT;
        if (game.phase === 'playing' && !game.paused) {
          const input = getInput(game);
          if (pad) {
            if (Math.hypot(pad.axes[0], pad.axes[1]) > 0.18) {
              input.steerX = pad.axes[0];
              input.steerY = pad.axes[1];
            }
            if (pressed & 1) input.boost = true;
          }
          intent = input;
          stepGame(game, input);
          events.push(...game.events);
        } else game.events = [];
        a.update(game, FIXED_DT);
      }
      game.events = events;
      if (game.phase === 'playing' && !game.paused) renderer.render(game, delta, intent);
      if (
        prev !== game.phase ||
        events.some((e) => e.type === 'chamber_clear') ||
        (inRun(game) && time - checkpoint > 3000)
      ) {
        checkpoint = time;
        persist(game);
      }
      if (prev !== game.phase || (game.phase === 'playing' && !game.paused && time - hud > 60)) {
        hud = time;
        sync();
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      clearInterval(rollover);
      cancelAnimationFrame(mount);
      cancelAnimationFrame(frame);
      a.dispose();
      delete api.__goldvein;
      window.removeEventListener('keydown', key);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', hide);
      window.removeEventListener('pagehide', hide);
      document.removeEventListener('visibilitychange', vis);
    };
  }, []);
  const go = (phase: 'camp' | 'journal') => act(() => Object.assign(s!, { phase }));
  return {
    s,
    go,
    canvas: (c: HTMLCanvasElement | null) => {
      canvas.current = c;
    },
    page,
    prefs,
    change,
    act,
    panel,
    home,
    stored,
    restore,
    begin,
    confirm: () => begin(pending.current, true),
    pause,
    mute,
    command: (patch: Partial<InputState>) => {
      Object.assign(pointer.current, patch);
    },
    unlock: () => audio.current?.unlock(),
    date,
    saveError,
  };
}
