'use client';
// Same Rain: the page. Keys and gamepad, the fixed 60 Hz loop with drawing in between, hit-stop, the title, pause and the
// end, sound and the save. There is no HUD and nothing to read while playing: the street itself says what can be done.
// Rules in lib/same-rain-game.ts, drawing in lib/same-rain-scene.ts.
import { useEffect, useRef, useState } from 'react';
import { FINALE, L, SAVE_KEY, SameRainGame, TPS, parseSave, type Input, type Save } from '@/lib/same-rain-game';
import type { SameRainScene } from '@/lib/same-rain-scene';
import { SameRainSound } from './sound';
import './same-rain.css';
type Screen = 'title' | 'play' | 'end';
const KEYS: Record<string, keyof Input> = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', KeyE: 'act', Space: 'space', Enter: 'act' };

/** behind the title the wet street still reflects only itself: 1965 is for the opening to show */
const titleGame = () => { const g = new SameRainGame({ stage: 0 }); g.x = 4.6; g.reveal = 0; return g; };

export default function SameRainPage() {
  const canvas = useRef<HTMLCanvasElement>(null), scene = useRef<SameRainScene | null>(null), sound = useRef<SameRainSound | null>(null), game = useRef(new SameRainGame({ intro: true })), held = useRef(new Set<string>()), tapped = useRef(new Set<keyof Input>()), manual = useRef(false), stepper = useRef<(n: number, i?: Input) => void>(() => {});
  const [ready, setReady] = useState(false), [failed, setFailed] = useState(''), [screen, setScreenS] = useState<Screen>('title'), screenR = useRef<Screen>('title'), [paused, setPausedS] = useState(false), pausedR = useRef(false), [save, setSaveS] = useState<Save>(() => parseSave(null)), saveR = useRef(save), [line, setLine] = useState(''), [awake, setAwake] = useState(true), fps = useRef(0);
  const setScreen = (s: Screen) => { screenR.current = s; setScreenS(s); if (scene.current) scene.current.titled = s !== 'play'; }, clear = () => { held.current.clear(); tapped.current.clear(); };
  const setPaused = (p: boolean) => { pausedR.current = p; setPausedS(p); clear(); if (p) sound.current?.suspend(); else sound.current?.resume(); };
  const setSave = (s: Save) => { saveR.current = s; setSaveS(s); if (scene.current) scene.current.calm = s.calm; try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* private window */ } };
  const start = (stage: number, intro = stage === 0) => { sound.current?.unlock(); game.current = new SameRainGame({ stage, intro }); setScreen('play'); scene.current?.place(game.current); setLine(''); clear(); setPaused(false); canvas.current?.focus(); };
  const mute = () => { const m = !saveR.current.muted; sound.current?.setMuted(m); setSave({ ...saveR.current, muted: m }); };
  const calm = () => setSave({ ...saveR.current, calm: !saveR.current.calm });

  useEffect(() => {
    let raf = 0, dead = false, last = 0, acc = 0, padPrev = ''; let s = parseSave(null); try { s = parseSave(localStorage.getItem(SAVE_KEY)); if (!localStorage.getItem(SAVE_KEY) && matchMedia('(prefers-reduced-motion: reduce)').matches) s.calm = true; } catch { /* private window */ } saveR.current = s; setSaveS(s); sound.current = new SameRainSound(s.muted);
    const pad = (): Input => {
      const p = [...(navigator.getGamepads?.() ?? [])].find((q) => q?.connected); if (!p) return {}; const b = (i: number) => !!p.buttons[i]?.pressed, i: Input = { left: b(14) || p.axes[0] < -0.4, right: b(15) || p.axes[0] > 0.4, up: b(12) || b(0) || p.axes[1] < -0.6, down: b(13) || p.axes[1] > 0.6, act: b(2) || b(1) || b(3) };
      const sig = JSON.stringify(i) + b(9); if (sig !== padPrev) { padPrev = sig; if (b(9) && screenR.current === 'play') setPaused(!pausedR.current); else if (screenR.current === 'title' && (b(0) || i.act || i.right)) start(saveR.current.done ? 0 : saveR.current.stage); } return i;
    };
    const input = (): Input => { const o: Input = pad(); for (const c of held.current) if (KEYS[c]) o[KEYS[c]] = true; for (const k of tapped.current) o[k] = true; tapped.current.clear(); return o; };
    const tick = (i: Input) => {
      const g = game.current, sc = scene.current!; g.step(i); sc.after(g);
      for (const e of g.events) { sc.event(e, g); sound.current?.event(e, g); if (e.type === 'finale') setLine(e.beat === 3 ? '“Girl ah… you forgot your umbrella.”' : ''); if (e.type === 'finale' && e.beat === 4) { setSave({ ...saveR.current, done: true, stage: 0 }); setScreen('end'); } }
      if (g.phase === 'play' && g.stage > saveR.current.stage && screenR.current === 'play') setSave({ ...saveR.current, stage: g.stage });
    };
    const frame = (dt: number, alpha: number) => { const g = game.current; scene.current!.update(g, dt, alpha); sound.current?.update(g, g.phase === 'finale' || g.phase === 'done' ? 1 : g.phase === 'intro' && g.phaseT < 235 ? 1 : g.maxX > L.deep[0] - 5 ? 0.55 : 0); };
    stepper.current = (n, i = {}) => { for (let k = 0; k < n; k++) { tick(i); scene.current!.freeze = 0; frame(1 / TPS, 1); } };
    const loop = (now: number) => {
      if (dead) return; raf = requestAnimationFrame(loop); const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now; if (dt > 0) fps.current += (1 / dt - fps.current) * 0.05; const sc = scene.current; if (!sc || manual.current) return; if (pausedR.current) return;
      if (screenR.current === 'title') { pad(); sc.update(game.current, dt, 1); return; }
      acc = Math.min(acc + dt, 0.1); while (acc >= 1 / TPS) { acc -= 1 / TPS; if (sc.freeze > 0) { sc.freeze--; continue; } tick(input()); }
      frame(sc.freeze > 0 ? dt * 0.12 : dt, sc.freeze > 0 ? 1 : acc * TPS);
    };
    void import('@/lib/same-rain-scene').then((m) => m.SameRainScene.create(canvas.current!)).then((sc) => { if (dead) { sc.dispose(); return; } scene.current = sc; sc.calm = saveR.current.calm; game.current = titleGame(); sc.titled = true; sc.place(game.current); sound.current?.prepare(); setReady(true); raf = requestAnimationFrame(loop); }).catch((e) => setFailed(String(e?.message ?? e)));
    const down = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return; if (KEYS[e.code] || e.code === 'Escape') { if (!(e.target instanceof HTMLButtonElement && (e.code === 'Enter' || e.code === 'Space'))) e.preventDefault(); } if (e.repeat) return; sound.current?.unlock();
      if (e.code === 'KeyM') { mute(); return; } if (!scene.current) return;
      if (screenR.current === 'title') { if (KEYS[e.code] && !(e.target instanceof HTMLButtonElement)) start(saveR.current.done ? 0 : saveR.current.stage); return; }
      if (e.code === 'Escape' || e.code === 'KeyP') { if (screenR.current === 'play') setPaused(!pausedR.current); return; } if (screenR.current === 'end') return;
      held.current.add(e.code); if (KEYS[e.code]) tapped.current.add(KEYS[e.code]);
    }, up = (e: KeyboardEvent) => { held.current.delete(e.code); }, blur = () => { clear(); if (screenR.current === 'play' && !manual.current && !(window as unknown as { __sameRainNoBlur?: boolean }).__sameRainNoBlur) setPaused(true); }, size = () => scene.current?.resize();
    addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('blur', blur); addEventListener('resize', size);
    const api = { get game() { return game.current; }, get scene() { return scene.current; }, get screen() { return screenR.current; }, get paused() { return pausedR.current; }, get fps() { return fps.current; }, L, get voice() { return sound.current?.voice ?? 'none'; }, get manual() { return manual.current; }, set manual(v: boolean) { manual.current = v; }, step: (n = 1, i: Input = {}) => stepper.current(n, i), start: (st = 0, intro = false) => start(st, intro) }; const w = window as unknown as { __sameRain?: () => typeof api }; w.__sameRain = () => api;
    return () => { dead = true; cancelAnimationFrame(raf); removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', blur); removeEventListener('resize', size); sound.current?.dispose(); scene.current?.dispose(); scene.current = null; delete w.__sameRain; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // the buttons are there when the mouse moves, and out of the picture when it does not
  useEffect(() => { let h = setTimeout(() => setAwake(false), 4000); const wake = () => { setAwake(true); clearTimeout(h); h = setTimeout(() => setAwake(false), 2600); }; addEventListener('pointermove', wake); return () => { clearTimeout(h); removeEventListener('pointermove', wake); }; }, []);

  const go = save.stage > 0 && !save.done;
  return (
    <main className="sr" data-ready={ready ? 'true' : 'false'}>
      <canvas ref={canvas} tabIndex={-1} aria-label="Same Rain: a wet street tonight, and the kampong of 1965 in its reflection" />
      {!ready && <div className="sr-load">{failed ? `This browser could not start the picture: ${failed}` : 'After the rain…'}</div>}
      {ready && screen === 'title' && (<>
        <div className="sr-title" aria-hidden="true"><h1 className="sr-up">Same Rain</h1><h1 className="sr-down">Same Rain</h1></div>
        <div className="sr-go">{go && <button onClick={() => start(save.stage)}>Continue</button>}<button onClick={() => start(0)}>{go ? 'From the start' : 'Play'}</button><a href="/">Arcade</a></div>
      </>)}
      {screen === 'end' && (<div className="sr-end"><div className="sr-title" aria-hidden="true"><h1 className="sr-up">Same Rain</h1><h1 className="sr-down">Same Rain</h1></div><div className="sr-go" style={{ pointerEvents: 'auto' }}><button onClick={() => start(0)}>Play again</button><a href="/">Arcade</a></div></div>)}
      {line && <div className="sr-line" role="status">{line}</div>}
      {ready && screen !== 'end' && (<div className={`sr-chips${screen === 'play' && !awake && !paused ? ' sr-rest' : ''}`}><button onClick={(e) => { mute(); e.currentTarget.blur(); }} aria-pressed={!save.muted}>{save.muted ? 'Sound off' : 'Sound on'}</button>{screen === 'play' && <button onClick={(e) => { e.currentTarget.blur(); setPaused(!paused); }}>Pause</button>}</div>)}
      {paused && (<div className="sr-card" role="dialog" aria-label="Paused"><h2>Paused</h2><button autoFocus onClick={() => setPaused(false)}>Carry on</button><button onClick={calm}>{save.calm ? 'Motion: calm' : 'Motion: full'}</button><button onClick={() => start(game.current.stage, false)}>Back to the last corner</button><button onClick={() => { setPaused(false); setScreen('title'); game.current = titleGame(); scene.current?.place(game.current); setLine(''); }}>Title</button><p>Arrows or WASD · E or Space · Esc</p></div>)}
    </main>
  );
}
