'use client';
// Squall: the page. The start card, the round, pause and the results card; keys for one player (Dora, with Enzo as
// the helper bot, or the other way round after Q) or two on one keyboard (player two joins with Enter); the fixed-step
// loop at 60 ticks a second; the HUD (the storm-front meter, the washing saved, the floor lamps, who you are); the save
// (`squall-v2`: the best round of each block, and whether the evening block is open) and the sound. Rules in lib/squall-game.ts, helpers in lib/squall-ai.ts, drawing in lib/squall-scene.ts.
import { useCallback, useEffect, useRef, useState } from 'react';
import { SquallGame, idlePad, CARRY_MAX, FLOORS, LEVELS, SAVE_KEY, TPS, type Pad, type Ev } from '@/lib/squall-game';
import { doraPad, enzoPad } from '@/lib/squall-ai';
import type { SquallScene } from '@/lib/squall-scene';
import { SquallSound } from './sound';
import './squall.css';

type Screen = 'loading' | 'start' | 'play' | 'results';
type Hero = 'dora' | 'enzo';
const NAME: Record<Hero, string> = { dora: 'Dora', enzo: 'Enzo' };
const other = (h: Hero): Hero => (h === 'dora' ? 'enzo' : 'dora');
const art = (n: string) => `/art/squall/${n}.webp`;
type Best = { score: number; saved: number; total: number; stars: number } | null;
/** best: one per block (LEVELS); open: how many blocks can be played (the evening opens with a starred afternoon) */
interface Save { v: 2; best: Best[]; open: number; level: number; rounds: number; muted: boolean; assist: boolean }
const freshSave = (): Save => ({ v: 2, best: LEVELS.map(() => null), open: 1, level: 0, rounds: 0, muted: false, assist: true });
function readSave(): Save {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null');
    if (s && s.v === 2) { const f = freshSave(), m = { ...f, ...s }; m.best = LEVELS.map((_, i) => (Array.isArray(s.best) ? s.best[i] ?? null : null)); m.open = Math.max(1, Math.min(LEVELS.length, Number(s.open) || 1)); m.level = Math.min(m.open - 1, Math.max(0, Number(s.level) || 0)); return m; }
  } catch { /* a bad save */ }
  return freshSave();
}
/** the keys for one step of the glow trail, in words: "→", "↑", "hold → and press Space" */
function padWords(p: Pad, k: { jump: string }) {
  const dir = [p.left && '←', p.right && '→', p.up && '↑', p.down && '↓'].filter(Boolean).join('');
  return p.jump ? (dir ? `hold ${dir} and press ${k.jump}` : `press ${k.jump}`) : dir ? `press ${dir}` : 'wait';
}
function writeSave(s: Save) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* private window */ } }

const SOLO_DIR = { left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'] };
const P1_DIR = { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'] };
const P2_DIR = { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'] };
const P1_ACT = { jump: 'Space', act: 'KeyE' }, P2_ACT = { jump: 'Period', act: 'Slash' };

interface Hud {
  saved: number; total: number; dry: number; damp: number; lost: number; carried: number; progress: number; secs: number;
  doraFloor: number; enzoFloor: number; left: number[]; spares: number; note: string; noteWho: string; banner: string; hint: string;
}

export default function Squall() {
  const cvRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<SquallScene | null>(null);
  const pipRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<SquallGame>(new SquallGame(1));
  const soundRef = useRef<SquallSound | null>(null);
  const saveRef = useRef<Save>(freshSave());
  const [screen, setScreenS] = useState<Screen>('loading'); const screenRef = useRef<Screen>('loading');
  const [paused, setPausedS] = useState(false); const pausedRef = useRef(false);
  const [twoP, setTwoPS] = useState(false); const twoPRef = useRef(false);
  const [control, setControlS] = useState<Hero>('dora'); const controlRef = useRef<Hero>('dora');
  const [muted, setMutedS] = useState(false);
  const [assist, setAssistS] = useState(true);
  const [level, setLevelS] = useState(0); const levelRef = useRef(0);
  const [open, setOpen] = useState(1);
  const [failed, setFailed] = useState('');
  const [hud, setHud] = useState<Hud | null>(null);
  const [result, setResult] = useState<{ dry: number; damp: number; lost: number; total: number; score: number; stars: number; best: boolean; opened: boolean } | null>(null);
  const held = useRef(new Set<string>());
  /** keys pressed since the last tick, so a quick tap released before the tick still moves (on a slow frame) */
  const pressed = useRef(new Set<string>());
  const taps = useRef(new Set<string>());
  const banner = useRef({ text: '', until: 0 });
  const arrived = useRef(false);
  /** the crow tell over the canvas (pinned to the edge when the crow is out of the picture), and how often a crow cawed */
  const tellRef = useRef<HTMLImageElement | null>(null);
  const caws = useRef(0); const cawAt = useRef(0);
  const lastTimed = useRef('');
  /** pieces grabbed so far and when the last one was, for the glow trail when she is lost */
  const gotN = useRef(0); const gotAt = useRef(0);

  const setScreen = useCallback((s: Screen) => { screenRef.current = s; setScreenS(s); }, []);
  const setPaused = useCallback((p: boolean) => { pausedRef.current = p; setPausedS(p); }, []);
  const setTwoP = useCallback((p: boolean) => { twoPRef.current = p; setTwoPS(p); }, []);
  const setControl = useCallback((h: Hero) => { controlRef.current = h; setControlS(h); }, []);
  const persist = (s: Save) => { saveRef.current = s; writeSave(s); };
  const setMuted = useCallback((m: boolean) => { setMutedS(m); soundRef.current?.setMuted(m); persist({ ...saveRef.current, muted: m }); }, []);
  const setAssist = useCallback((a: boolean) => { setAssistS(a); gameRef.current.opts.assist = a; persist({ ...saveRef.current, assist: a }); }, []);
  /** pick a block on the start card (only an open one) */
  const setLevel = useCallback((l: number) => {
    if (l < 0 || l >= saveRef.current.open) return;
    levelRef.current = l; setLevelS(l); persist({ ...saveRef.current, level: l });
    // the start card shows the block picked
    if (screenRef.current === 'start') gameRef.current = new SquallGame(1, { assist: saveRef.current.assist, level: l });
  }, []);
  const sfx = (k: string) => soundRef.current?.cue(k);

  const newRound = useCallback((two: boolean) => {
    soundRef.current?.start(); sfx('button');
    const seed = new URLSearchParams(location.search).get('seed'), level = levelRef.current;
    gameRef.current = new SquallGame(seed ? Number(seed) || 1 : (Date.now() % 100000) + 1, { assist: saveRef.current.assist, level });
    arrived.current = false; banner.current = { text: '', until: 0 };
    setTwoP(two); setControl('dora'); setPaused(false); setResult(null); setScreen('play');
    held.current.clear(); taps.current.clear(); pressed.current.clear();
  }, [setControl, setPaused, setScreen, setTwoP]);

  // ---------------------------------------------------------------- set-up: the save, the scene, the sound
  useEffect(() => {
    const s = readSave(); saveRef.current = s; setMutedS(s.muted); setAssistS(s.assist); gameRef.current.opts.assist = s.assist;
    setOpen(s.open); levelRef.current = s.level; setLevelS(s.level);
    gameRef.current = new SquallGame(1, { assist: s.assist, level: s.level });
    soundRef.current = new SquallSound(s.muted);
    let gone = false;
    void import('@/lib/squall-scene').then((m) => m.SquallScene.build(cvRef.current!, gameRef.current)).then((sc) => {
      if (gone) { sc.dispose(); return; }
      const cam = Number(new URLSearchParams(location.search).get('cam')); if (cam >= 0.3 && cam <= 4) sc.camDist = cam;
      sceneRef.current = sc; setScreen('start');
    }).catch((e) => setFailed(String(e?.message ?? e)));
    const vis = () => { if (document.hidden) { soundRef.current?.suspend(); if (screenRef.current === 'play') setPaused(true); } else soundRef.current?.resume(); };
    const rs = () => sceneRef.current?.resize();
    document.addEventListener('visibilitychange', vis); window.addEventListener('resize', rs);
    return () => { gone = true; document.removeEventListener('visibilitychange', vis); window.removeEventListener('resize', rs); sceneRef.current?.dispose(); sceneRef.current = null; soundRef.current?.dispose(); };
  }, [setPaused, setScreen]);

  // ---------------------------------------------------------------- keys
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const c = e.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Slash', 'Tab'].includes(c)) e.preventDefault();
      // a clicked button keeps focus, and Space or Enter would click it again: hand the keys back to the game
      if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
      if (e.repeat) { held.current.add(c); return; }
      soundRef.current?.start();
      held.current.add(c); pressed.current.add(c);
      const sc = screenRef.current;
      if (c === 'KeyM') { setMuted(!soundRef.current?.muted); return; }
      if (sc === 'start') {
        if (c === 'Space' || c === 'Enter') newRound(false);
        else if (c === 'Digit2') newRound(true);
        else if (c === 'KeyT') setAssist(!gameRef.current.opts.assist);
        else if (c === 'KeyB') { sfx('button'); setLevel((levelRef.current + 1) % saveRef.current.open); }
        return;
      }
      if (sc === 'results') {
        if (c === 'KeyR' || c === 'Space' || c === 'Enter') newRound(twoPRef.current);
        else if (c === 'KeyN' && levelRef.current + 1 < saveRef.current.open) { setLevel(levelRef.current + 1); newRound(twoPRef.current); }
        else if (c === 'Escape') { sfx('button'); setScreen('start'); }
        return;
      }
      if (sc !== 'play') return;
      if (c === 'KeyP' || c === 'Escape') { sfx('button'); setPaused(!pausedRef.current); return; }
      if (pausedRef.current) {
        if (c === 'KeyR') newRound(twoPRef.current);
        else if (c === 'KeyT') setAssist(!gameRef.current.opts.assist);
        else if (c === 'KeyQ') { sfx('button'); setPaused(false); setScreen('start'); }
        return;
      }
      if (c === 'KeyQ') { sfx('button'); setControl(other(controlRef.current)); return; }
      if (c === 'Enter' && !twoPRef.current) { sfx('button'); setTwoP(true); banner.current = { text: `Player 2 joins as ${NAME[other(controlRef.current)]}: arrow keys, . and /`, until: performance.now() + 3500 }; return; }
      taps.current.add(c);
    };
    const up = (e: KeyboardEvent) => { held.current.delete(e.code); };
    const blur = () => held.current.clear();
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); };
  }, [newRound, setAssist, setControl, setLevel, setMuted, setPaused, setScreen, setTwoP]);

  // ---------------------------------------------------------------- the loop
  useEffect(() => {
    let raf = 0, last = performance.now(), acc = 0, hudAt = 0;
    const padFrom = (dir: typeof SOLO_DIR, act: typeof P1_ACT): Pad => {
      const h = held.current, p = pressed.current, any = (ks: string[]) => ks.some((k) => h.has(k) || p.has(k));
      return { left: any(dir.left), right: any(dir.right), up: any(dir.up), down: any(dir.down), jump: taps.current.has(act.jump), act: taps.current.has(act.act), act2: false };
    };
    const onEvents = (evs: Ev[], g: SquallGame) => {
      for (const e of evs) {
        switch (e.k) {
          case 'grab': sfx('grab'); break;
          case 'catch': sfx('catch'); break;
          case 'enzo-catch': sfx('catch'); break;
          case 'bank': sfx('bank'); banner.current = { text: e.how === 'handed' ? `Dora hands Enzo ${e.n} piece${e.n === 1 ? '' : 's'}: in the basket!` : `Enzo pulls the pole in: ${e.n} piece${e.n === 1 ? '' : 's'} saved`, until: performance.now() + 1800 }; break;
          case 'push': case 'pull': sfx('pole'); break;
          case 'jump': sfx('jump'); break;
          case 'land': sfx('land'); break;
          case 'miss': sfx('miss'); break;
          case 'caught': sfx('caught'); break;
          case 'crow': sfx('crow'); caws.current++; cawAt.current = g.tick; banner.current = { text: 'A house crow is after the pegs: get close to shoo it!', until: performance.now() + 2600 }; break;
          case 'crow-shoo': sfx('shoo'); break;
          case 'crow-peg': sfx('peg'); banner.current = { text: 'A crow pulled a peg: that piece will blow loose', until: performance.now() + 2600 }; break;
          case 'gust-warn': sfx('gust'); banner.current = { text: 'A gust is coming!', until: performance.now() + 1600 }; break;
          case 'gust': sfx('thunder'); banner.current = { text: 'Gust! Catch the washing blowing down', until: performance.now() + 2200 }; break;
          case 'soaked': sfx('soaked'); break;
          case 'refuse': sfx('refuse'); break;
          case 'step': case 'climb': sfx('step'); break;
          case 'over': sfx('over'); break;
        }
      }
      // a crow on a pole keeps cawing while it works at the pegs
      if (g.crows.some((c) => c.state === 'peck') && g.tick - cawAt.current > 4 * TPS) { sfx('crow'); caws.current++; cawAt.current = g.tick; }
      if (!arrived.current && g.front > -0.5) { arrived.current = true; sfx('thunder'); banner.current = { text: 'The squall reaches the block!', until: performance.now() + 2400 }; }
    };
    const tick = () => {
      const g = gameRef.current, ctl = controlRef.current;
      let dp: Pad, ep: Pad;
      if (twoPRef.current) {
        const p1 = padFrom(P1_DIR, P1_ACT), p2 = padFrom(P2_DIR, P2_ACT);
        dp = ctl === 'dora' ? p1 : p2; ep = ctl === 'dora' ? p2 : p1;
      } else {
        const me = padFrom(SOLO_DIR, P1_ACT);
        if (ctl === 'dora') { dp = me; ep = enzoPad(g); } else { ep = me; dp = doraPad(g); }
      }
      taps.current.clear(); pressed.current.clear();
      g.step(dp, ep);
      onEvents(g.events, g);
      if (g.over) finish(g);
    };
    const finish = (g: SquallGame) => {
      const t = g.tally, s = saveRef.current, lv = g.opts.level, was = s.best[lv], best = g.stars > 0 && (!was || t.score > was.score);
      const bests = s.best.slice(); if (best) bests[lv] = { score: t.score, saved: t.saved, total: t.total, stars: g.stars };
      // a starred round opens the next block
      const opened = g.stars > 0 && lv + 1 < LEVELS.length && s.open < lv + 2;
      persist({ ...s, rounds: s.rounds + 1, best: bests, open: opened ? lv + 2 : s.open });
      if (opened) setOpen(lv + 2);
      setResult({ dry: t.dry, damp: t.damp, lost: t.lost, total: t.total, score: t.score, stars: g.stars, best, opened });
      setTimeout(() => { if (screenRef.current === 'play' && gameRef.current === g) setScreen('results'); }, 1400);
    };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const sc = sceneRef.current, g = gameRef.current;
      const playing = screenRef.current === 'play' && !pausedRef.current;
      if (playing && !g.over) {
        acc += dt; let n = 0;
        while (acc >= 1 / TPS && n < 8) { tick(); acc -= 1 / TPS; n++; }
        if (n === 8) acc = 0;
      } else if (playing && g.over) g.step(idlePad(), idlePad());
      if (sc) {
        // the marker follows the keys Dora's player is holding
        const h = held.current, dir = twoPRef.current ? (controlRef.current === 'dora' ? P1_DIR : P2_DIR) : SOLO_DIR;
        const any = (ks: string[]) => ks.some((k) => h.has(k));
        const human = twoPRef.current || controlRef.current === 'dora';
        sc.aim = human ? { x: (any(dir.right) ? 1 : 0) - (any(dir.left) ? 1 : 0), y: (any(dir.up) ? 1 : 0) - (any(dir.down) ? 1 : 0) } : { x: 0, y: 0 };
        sc.showMarker = screenRef.current === 'play' && human;
        sc.follow = twoPRef.current ? 'both' : controlRef.current;
        // the glow trail: in a round's first moments to the nearest washing (until she has grabbed two pieces or 20 seconds
        // pass), and with assist on whenever she is lost (8 seconds without grabbing anything) or has an armful for Enzo
        // (Dora's own: what she carries and has handed in, not what Enzo pulls in)
        const got = g.pieces.reduce((n, p) => n + (p.state === 'carried' || (p.state === 'banked' && (p.how === 'handed' || p.how === 'carried-end')) ? 1 : 0), 0);
        if (got !== gotN.current || g.tick < gotAt.current) { gotN.current = got; gotAt.current = g.tick; }
        const opening = g.tick < 20 * TPS && got < 2, lost = g.opts.assist && g.tick - gotAt.current > 8 * TPS;
        const carry = g.dora.carried.length, toEnzo = carry >= CARRY_MAX - 1;
        sc.guide = screenRef.current === 'play' && human && (opening || lost || (g.opts.assist && toEnzo)) ? (toEnzo ? 'enzo' : 'washing') : false;
        sc.update(g, screenRef.current === 'play' && pausedRef.current ? 0 : dt);
        // the swing dial ticks as the bead comes into the blue
        if (sc.markerTimed === 'go' && lastTimed.current !== 'go') sfx('tick');
        lastTimed.current = sc.markerTimed;
        // a crow out of the picture: its "!" pinned to the edge of the screen on its side (in the picture, the scene draws it)
        const tl = tellRef.current, ct = screenRef.current === 'play' && sc.crowTell?.edge ? sc.crowTell : null;
        if (tl) { tl.style.display = ct ? 'block' : 'none'; if (ct) { tl.style.left = `${ct.x}px`; tl.style.top = `${ct.y}px`; } }
        const pl = pipRef.current;
        if (pl) { const r = sc.pipRect; pl.style.display = sc.pip ? 'block' : 'none'; if (sc.pip) { pl.style.left = `${r.x}px`; pl.style.top = `${r.y - 24}px`; pl.style.width = `${r.w}px`; } }
        const near = Math.max(0, Math.min(1, (g.front - (g.dora.x - 4)) / 4));
        soundRef.current?.weather(near, g.gustWarn || g.tick - g.gustT < 90 ? 1 : 0, screenRef.current === 'play' && !pausedRef.current);
      }
      if (now - hudAt > 90 && screenRef.current === 'play') { hudAt = now; setHud(readHud(g)); }
    };
    /** the engine's refusals name keys as [jump], [act], [push] and [pull]: swap in the real key of whoever is refused */
    const keyed = (why: string, who: Hero) => {
      const p1 = !twoPRef.current || controlRef.current === who;
      const keys = !twoPRef.current ? { jump: 'Space', act: 'E', push: 'Space', pull: 'E' } : p1 ? { jump: 'Space', act: 'E', push: 'Space', pull: 'E' } : { jump: '.', act: '/', push: '.', pull: '/' };
      return why.replace(/\[(jump|act|push|pull)\]/g, (_, k: keyof typeof keys) => keys[k]);
    };
    const readHud = (g: SquallGame): Hud => {
      const t = g.tally, d = g.dora, e = g.enzo, ctl = controlRef.current;
      const left = new Array(FLOORS + 1).fill(0); for (const p of g.pieces) if (p.state === 'pole' || p.state === 'loose') left[p.f]++;
      const recent = g.tick - g.note.t < 150 && g.note.why;
      let hint = '', urgent = false;
      // the keys of whoever plays Dora: in two-player, player one has WASD, Space and E, player two the arrows, . and /
      const k = !twoPRef.current ? { move: 'Arrows/WASD', jump: 'Space', act: 'E' } : ctl === 'dora' ? { move: 'WASD', jump: 'Space', act: 'E' } : { move: 'Arrows', jump: '.', act: '/' };
      if (ctl === 'dora' || twoPRef.current) {
        if (g.nearFalling(1.25)) { hint = `${k.act}: catch it!`; urgent = true; }
        else if (d.carried.length >= CARRY_MAX) hint = sceneRef.current?.guide === 'enzo' && sceneRef.current.guideNext ? `Arms full: follow the glow to Enzo: ${padWords(sceneRef.current.guideNext, k)}` : 'Arms full: get to Enzo’s window (the blue lamp is his floor)';
        else if (g.reachable() && d.state === 'idle') { hint = `${k.act}: grab the washing`; urgent = true; }
        else if (d.carried.length && sceneRef.current?.guide === 'enzo' && sceneRef.current.guideNext && d.state === 'idle') hint = `Carrying ${d.carried.length}: follow the glow to Enzo: ${padWords(sceneRef.current.guideNext, k)}`;
        else if (d.carried.length) hint = `Carrying ${d.carried.length}: reach Enzo’s window to hand it in (his floor has the blue lamp)`;
        else if (sceneRef.current?.markerTimed === 'wait') { hint = `Long jump: wait for the orange bead to reach the blue, then ${k.jump}`; urgent = true; }
        else if (sceneRef.current?.markerTimed === 'go') { hint = `In the blue: ${k.jump} now for the long jump!`; urgent = true; }
        else if (sceneRef.current?.guide && sceneRef.current.guideNext) { hint = `Follow the glow to the washing: ${padWords(sceneRef.current.guideNext, k)}`; urgent = true; }
        else if (d.f === 0) hint = `Walk to a drainpipe or the stairwell vents and press ${k.move === 'Arrows' ? 'Up' : k.move === 'WASD' ? 'W' : 'W or Up'} to climb`;
        else hint = `${k.move} move and climb · ${k.jump} jumps to the green marker`;
      } else {
        const c = g.cell(e.b, e.f);
        if (c?.pole && g.piecesOn(e.b, e.f).length) hint = 'E: pull this pole in and bank its washing';
        else if (c?.pole) hint = 'E: pull this empty pole in (you get it back as a spare)';
        else if (c?.kind === 'window') hint = `Space: push a pole out as a bridge (${e.spares} spare)`;
        else if (c?.kind === 'stair') hint = 'Up/Down: take the stairs';
        else hint = 'Left/Right run the corridor · the stairs are at the vent-block columns';
      }
      return {
        saved: t.saved, total: t.total, dry: t.dry, damp: t.damp, lost: t.lost, carried: d.carried.length, progress: g.frontProgress, secs: g.secondsLeft,
        doraFloor: Math.round(d.y), enzoFloor: e.f, left, spares: e.spares,
        note: recent && !urgent ? keyed(g.note.why, g.note.who as Hero) : '', noteWho: recent && !urgent ? NAME[g.note.who as Hero] ?? '' : '',
        banner: performance.now() < banner.current.until ? banner.current.text : '', hint,
      };
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [setScreen]);

  // ---------------------------------------------------------------- for the browser tests
  useEffect(() => {
    (window as unknown as { __squall: () => unknown }).__squall = () => {
      const sc = sceneRef.current;
      return {
        screen: screenRef.current, paused: pausedRef.current, twoP: twoPRef.current, control: controlRef.current, muted: soundRef.current?.muted ?? false,
        assist: gameRef.current.opts.assist, game: gameRef.current, save: saveRef.current,
        caws: caws.current,
        scene: sc ? { camAngle: sc.camAngle(), guide: sc.guide, guideNext: sc.guideNext, tell: sc.crowTell, backend: sc.backend, px: sc.figurePx(), cloth: sc.clothShown(), marker: sc.markerState, markerOn: sc.markerOnScreen(), timed: sc.markerTimed, pip: sc.pip, onScreen: { dora: sc.onScreen('dora'), enzo: sc.onScreen('enzo') }, clips: sc.clips() } : null,
        view: sc,
      };
    };
  }, []);

  const h = hud, me = control, mate = other(control);
  const stars = (n: number) => <>{'★'.repeat(n)}<span className="sq-dim">{'☆'.repeat(3 - n)}</span></>;
  /** the results headline, by stars (which come from the share of the washing saved) */
  const HEADLINE = ['Soaked through…', 'Some of it saved from the rain', 'Most of it in, just in time!', 'A dry haul: the block’s washing is in!'];
  return (
    <main className="sq" data-ready={screen !== 'loading' ? 'true' : 'false'}>
      <canvas ref={cvRef} className="sq-cv" />
      {screen === 'loading' && !failed && <div className="sq-load"><p>Hanging out the washing…</p></div>}
      {failed && <div className="sq-load"><p>Squall needs WebGPU or WebGL 2, which this browser could not start. ({failed})</p></div>}

      {screen === 'play' && h && (
        <div className="sq-hud">
          <div className="sq-saved">
            <img src={art('basket')} alt="" />
            <div>
              <p className="big">{h.saved}<span> / {h.total} saved</span></p>
              <p>{h.dry} dry · {h.damp} damp · {h.lost} lost</p>
              <p>Dora carries {h.carried}/{CARRY_MAX} · Enzo has {h.spares} spare pole{h.spares === 1 ? '' : 's'}</p>
            </div>
          </div>
          <div className="sq-front" aria-label="storm front">
            <img className="end" src={art('cloud')} alt="" />
            <div className="track">
              <img src={art('track')} alt="" />
              <div className="fill" style={{ width: `${(h.progress * 100).toFixed(1)}%` }} />
            </div>
            <img className="end" src={art('sun')} alt="" />
            <p className="secs">{h.secs}s</p>
          </div>
          <div className="sq-floors">
            {Array.from({ length: FLOORS }, (_, i) => FLOORS - i).map((f) => (
              <div key={f} className="lamp" data-floor={f}>
                <span className="n">{f}</span>
                <img src={art(f === h.doraFloor || f === h.enzoFloor ? 'lamp-on' : 'lamp-off')} alt="" className={f === h.enzoFloor && f !== h.doraFloor ? 'enzo' : ''} />
                {f === h.doraFloor && <img className="who" src={art('dora')} alt="Dora" />}
                {f === h.enzoFloor && <img className="who" src={art('enzo')} alt="Enzo" />}
                {h.left[f] > 0 && <span className="left">{h.left[f]}</span>}
              </div>
            ))}
            <p className="g">{h.doraFloor === 0 ? 'void deck' : 'floors'}</p>
          </div>
          <div className="sq-pip" ref={pipRef}>Enzo, off-screen</div>
          <div className="sq-who">
            <div className="me"><img src={art(me)} alt="" /><p>{twoP ? 'P1' : 'You'}: {NAME[me]}</p></div>
            <div className="mate"><img src={art(mate)} alt="" /><p>{twoP ? 'P2' : 'Helper'}: {NAME[mate]}</p></div>
            <p className="keys">{twoP ? `P1 WASD Space E · P2 arrows . /` : 'Q swaps · Enter: player 2'}</p>
          </div>
          {h.banner && <div className="sq-banner"><p>{h.banner}</p></div>}
          <img ref={tellRef} className="sq-tell" src={art('bang')} alt="A crow is after the pegs" style={{ display: 'none' }} />
          <div className="sq-tip"><p>{h.note ? <><b>{h.noteWho}:</b> {h.note}</> : h.hint}</p></div>
          <button className="sq-mute" onClick={() => setMuted(!muted)}>{muted ? 'Sound off (M)' : 'Sound on (M)'}</button>
        </div>
      )}

      {screen === 'play' && paused && (
        <div className="sq-veil"><div className="sq-card small">
          <h2>Paused</h2>
          <p>P or Esc: carry on · R: start the round again · Q: back to the start card</p>
          <p>T: assist is <b>{assist ? 'on' : 'off'}</b> · M: sound is <b>{muted ? 'off' : 'on'}</b></p>
          <div className="row">
            <button onClick={() => setPaused(false)}>Carry on</button>
            <button onClick={() => newRound(twoP)}>Start again</button>
          </div>
        </div></div>
      )}

      {screen === 'start' && (
        <div className="sq-veil art" style={{ backgroundImage: `url(${art('start')})` }}><div className="sq-card">
          <h1>Squall</h1>
          <p className="lede">{level === 0
            ? <>A Sumatra squall is ninety seconds from Block 314 in Ang Mo Kio, and every flat has its washing out on bamboo poles. Bring it in before it&rsquo;s soaked!</>
            : <>Evening at Block 28, Toa Payoh Lorong 6: the washing hangs off the open corridors, the lights are coming on, and the squall is rolling in with stronger gusts. Bring it in!</>}</p>
          <div className="sq-blocks" role="radiogroup" aria-label="block">
            {LEVELS.map((l, i) => (
              <button key={i} role="radio" aria-checked={level === i} className={level === i ? 'on' : ''} disabled={i >= open} onClick={() => { sfx('button'); setLevel(i); }}>
                <b>{l.name}</b><span>{i < open ? l.place : 'Save washing for a star in the afternoon to open it'}</span>
                {i < open && saveRef.current.best[i] && <span className="b">Best {saveRef.current.best[i]!.saved} of {saveRef.current.best[i]!.total} · {stars(saveRef.current.best[i]!.stars)}</span>}
              </button>
            ))}
          </div>
          <div className="cols">
            <div><h3>Dora, outside</h3><p>Arrows or WASD move and climb. Space jumps to the green marker. E grabs washing off a pole or catches it in the air. Reach Enzo&rsquo;s window to hand it over.</p></div>
            <div><h3>Enzo, inside</h3><p>Runs the corridors and takes the stairs. Space pushes a pole out as a bridge; E pulls a pole in, washing and all. He helps on his own when you play Dora.</p></div>
          </div>
          <p>Q swaps who you play · Enter in a round lets player 2 join (arrows, . and /) · P pauses · M sound{open > 1 ? ' · B picks the block' : ''}</p>
          <div className="row">
            <button onClick={() => newRound(false)}>Play (Space)</button>
            <button onClick={() => newRound(true)}>Two players (2)</button>
            <button onClick={() => setAssist(!assist)}>Assist: {assist ? 'on' : 'off'} (T)</button>
            <button onClick={() => setMuted(!muted)}>{muted ? 'Sound off' : 'Sound on'} (M)</button>
          </div>
        </div></div>
      )}

      {screen === 'results' && result && (
        <div className="sq-veil art" style={{ backgroundImage: `url(${art('results')})` }}><div className="sq-card">
          <h2>{HEADLINE[result.stars]}</h2>
          <p className="score"><span aria-label={`${result.stars} of 3 stars`}>{stars(result.stars)}</span> · {Math.round(((result.dry + result.damp) / Math.max(1, result.total)) * 100)}% saved · {result.score} points{result.best ? ' · a new best!' : ''}</p>
          <div className="tally">
            <p><b>{result.dry}</b> dry</p><p><b>{result.damp}</b> damp</p><p><b>{result.lost}</b> lost</p><p><b>{result.dry + result.damp}</b> of {result.total} saved</p>
          </div>
          <p>Dry washing scores 10, damp 5. Washing left out when the front passes is soaked and lost. Stars: ★ for 30% saved, ★★ for 55%, ★★★ for 75%.</p>
          {result.opened && <p className="opened">The evening squall at Toa Payoh is open: a new block, its washing out on the corridors, and stronger gusts.</p>}
          <div className="row">
            <button onClick={() => newRound(twoP)}>Play again (R)</button>
            {level + 1 < open && <button onClick={() => { setLevel(level + 1); newRound(twoP); }}>{LEVELS[level + 1].name} (N)</button>}
            <button onClick={() => setScreen('start')}>Start card (Esc)</button>
          </div>
        </div></div>
      )}
    </main>
  );
}
