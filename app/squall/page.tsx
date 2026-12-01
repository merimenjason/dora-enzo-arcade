'use client';
// Squall: the page. The start card with its four stages (each opened by a star on the one before), the round, pause and
// the results card; the keys (arrows or WASD, and Space for the long jump); the fixed-step loop at 60 ticks a second;
// the HUD (the time until the rain has covered the block, the washing saved against the stars, her arms, the pointer to
// Enzo and one message at a time, only ever about what is in the picture); and the sound. Rules in lib/squall-game.ts,
// drawing in lib/squall-scene.ts, the save in lib/squall-save.ts.
import { useCallback, useEffect, useRef, useState } from 'react';
import { SquallGame, idlePad, CARRY_MAX, LEVELS, TPS, type Pad, type Ev } from '@/lib/squall-game';
import type { SquallScene } from '@/lib/squall-scene';
import { SquallSound } from './sound';
import { freshSave, openStages, readSave, withResult, writeSave, type Save } from '@/lib/squall-save';
import './squall.css';

type Screen = 'loading' | 'start' | 'play' | 'results';
const art = (n: string) => `/art/squall/${n}.webp`;
const DIR = { left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'] };
interface Hud { saved: number; need: number[]; stars: number; carried: number; progress: number; secs: number; msg: string }
interface Result { saved: number; total: number; carried: number; stars: number; need: number[]; best: boolean; early: boolean; opened: boolean }

export default function Squall() {
  const cvRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<SquallScene | null>(null);
  const gameRef = useRef<SquallGame>(new SquallGame(1));
  const soundRef = useRef<SquallSound | null>(null);
  const saveRef = useRef<Save>(freshSave());
  const [screen, setScreenS] = useState<Screen>('loading'); const screenRef = useRef<Screen>('loading');
  const [paused, setPausedS] = useState(false); const pausedRef = useRef(false);
  const [save, setSave] = useState<Save>(freshSave);
  const [level, setLevelS] = useState(0); const levelRef = useRef(0);
  const [failed, setFailed] = useState('');
  const [hud, setHud] = useState<Hud | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  /** the +N over Enzo: how many, and which time (so it plays again) */
  const [pop, setPop] = useState({ n: 0, id: 0 });
  const held = useRef(new Set<string>());
  /** keys pressed since the last tick, so a quick tap released before the tick still moves (on a slow frame) */
  const pressed = useRef(new Set<string>());
  /** what she has done this round, so a tip goes once it has been followed */
  const did = useRef({ grab: 0, give: 0, long: 0, lostT: -999 });
  const ptrRef = useRef<HTMLDivElement | null>(null); const crowRef = useRef<HTMLDivElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);

  const setScreen = useCallback((s: Screen) => { screenRef.current = s; setScreenS(s); }, []);
  const setPaused = useCallback((p: boolean) => { pausedRef.current = p; setPausedS(p); }, []);
  const persist = useCallback((s: Save) => { saveRef.current = s; setSave(s); writeSave(s); }, []);
  const setMuted = useCallback((m: boolean) => { soundRef.current?.setMuted(m); persist({ ...saveRef.current, muted: m }); }, [persist]);
  const setAssist = useCallback((a: boolean) => { persist({ ...saveRef.current, assist: a }); }, [persist]);
  /** pick a stage on the start card (only an open one) */
  const setLevel = useCallback((l: number) => {
    if (l < 0 || l >= openStages(saveRef.current)) return;
    levelRef.current = l; setLevelS(l); persist({ ...saveRef.current, level: l });
  }, [persist]);
  const sfx = (k: string) => soundRef.current?.cue(k);

  const newRound = useCallback(() => {
    soundRef.current?.start(); sfx('button');
    const seed = new URLSearchParams(location.search).get('seed');
    gameRef.current = new SquallGame(seed ? Number(seed) || 1 : (Date.now() % 100000) + 1, { assist: saveRef.current.assist, level: levelRef.current });
    did.current = { grab: 0, give: 0, long: 0, lostT: -999 };
    setPop({ n: 0, id: 0 }); setHud(null); setPaused(false); setResult(null); setScreen('play');
    held.current.clear(); pressed.current.clear();
  }, [setPaused, setScreen]);

  // ---------------------------------------------------------------- set-up: the save, the scene, the sound
  useEffect(() => {
    const s = readSave(); saveRef.current = s; setSave(s); levelRef.current = s.level; setLevelS(s.level);
    gameRef.current = new SquallGame(1, { assist: s.assist, level: s.level });
    soundRef.current = new SquallSound(s.muted);
    let gone = false;
    void import('@/lib/squall-scene').then((m) => m.SquallScene.build(cvRef.current!, gameRef.current)).then((sc) => {
      if (gone) { sc.dispose(); return; }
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
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(c)) e.preventDefault();
      // a clicked button keeps focus, and Space or Enter would click it again: hand the keys back to the game
      if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
      if (e.repeat) { held.current.add(c); return; }
      soundRef.current?.start();
      held.current.add(c); pressed.current.add(c);
      const sc = screenRef.current, go = c === 'Space' || c === 'Enter';
      if (c === 'KeyM') { setMuted(!saveRef.current.muted); return; }
      if (sc === 'start') {
        if (go) newRound();
        else if (c === 'KeyT') setAssist(!saveRef.current.assist);
        else if (/^Digit[1-4]$/.test(c)) { sfx('button'); setLevel(Number(c[5]) - 1); }
        else if (DIR.left.includes(c)) { sfx('button'); setLevel(levelRef.current - 1); }
        else if (DIR.right.includes(c)) { sfx('button'); setLevel(levelRef.current + 1); }
        return;
      }
      if (sc === 'results') {
        if (c === 'KeyR') newRound();
        else if ((c === 'KeyN' || go) && gameRef.current.stars > 0 && levelRef.current + 1 < LEVELS.length) { setLevel(levelRef.current + 1); newRound(); }
        else if (go) newRound();
        else if (c === 'Escape') { sfx('button'); setScreen('start'); }
        return;
      }
      if (sc !== 'play') return;
      if (c === 'KeyP' || c === 'Escape') { sfx('button'); setPaused(!pausedRef.current); return; }
      if (pausedRef.current) {
        if (c === 'KeyR') newRound();
        else if (c === 'KeyQ') { sfx('button'); setPaused(false); setScreen('start'); }
      }
    };
    const up = (e: KeyboardEvent) => { held.current.delete(e.code); };
    const blur = () => held.current.clear();
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); };
  }, [newRound, setAssist, setLevel, setMuted, setPaused, setScreen]);

  // ---------------------------------------------------------------- the loop
  useEffect(() => {
    let raf = 0, last = performance.now(), acc = 0, hudAt = 0, endIn = 0;
    const dirs = (extra: boolean) => { const any = (ks: string[]) => ks.some((k) => held.current.has(k) || (extra && pressed.current.has(k))); return { left: any(DIR.left), right: any(DIR.right), up: any(DIR.up), down: any(DIR.down) }; };
    const onEvents = (evs: Ev[]) => {
      for (const e of evs) switch (e.k) {
        case 'grab': did.current.grab++; sfx('grab'); break;
        case 'catch': did.current.grab++; sfx('catch'); break;
        case 'give': did.current.give++; sfx('bank'); setPop((p) => ({ n: e.n, id: p.id + 1 })); break;
        case 'long': did.current.long++; sfx('jump'); break;
        case 'hop': sfx('jump'); break;
        case 'land': sfx('land'); break;
        case 'step': case 'climb': sfx('step'); break;
        case 'gust': sfx('gust'); break;
        case 'rain': sfx('thunder'); break;
        case 'lost': did.current.lostT = gameRef.current.tick; if (Math.abs(gameRef.current.pieces.find((p) => p.id === e.piece)!.b - gameRef.current.dora.x) < 4) sfx('soaked'); break;
        case 'crow': sfx('crow'); break;
        case 'crow-shoo': sfx('shoo'); break;
        case 'crow-peg': sfx('peg'); break;
        case 'full': sfx('refuse'); break;
        case 'over': sfx(gameRef.current.stars ? 'over' : 'miss'); break;
      }
    };
    const finish = (g: SquallGame) => {
      const t = g.tally, lv = g.opts.level, was = saveRef.current, next = withResult(was, lv, { saved: t.saved, total: t.total, stars: g.stars });
      persist(next);
      setResult({ early: g.front < g.lv.bays, saved: t.saved, total: t.total, carried: t.carried, stars: g.stars, need: g.need, best: !!was.best[lv] && next.best[lv] !== was.best[lv], opened: openStages(next) > openStages(was) });
      endIn = 1.6;
    };
    /** the one message: what matters most right now, and only about what is in the picture */
    const message = (g: SquallGame): string => {
      const d = g.dora, n = did.current;
      if (g.over) return '';
      const long = sceneRef.current?.marked?.how === 'long';
      if (long && !n.long) return d.carried.length >= CARRY_MAX ? 'Arms full! Press Space to jump across' : 'Press Space to jump across';
      // a crow can be shooed with full arms, so it comes before them
      const crow = g.crows.find((c) => c.state !== 'off' && g.inView(c.b, c.f));
      if (crow) { const x = crow.b - d.x, y = crow.f - d.y, way = Math.abs(x) >= Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'above' : 'below'; return `A crow ${way === 'above' || way === 'below' ? way : `on the ${way}`}! Get close to shoo it off`; }
      if (d.carried.length >= CARRY_MAX) return 'Arms full! Take it to Enzo';
      if (!g.piecesOut().length && d.carried.length) return 'That was the last of it! Take it to Enzo';
      if (g.pieces.some((p) => (p.state === 'loose' && g.inView(p.b, p.f)) || (p.state === 'falling' && g.inView(p.x, p.y)))) return 'Loose washing! Get under it';
      if (g.tick - n.lostT < 120 && g.piecesOut().length) return 'The rain is taking the washing on the left!';
      if (g.opts.level === 0 && !n.grab) return 'Arrow keys: climb to the washing';
      if (g.opts.level === 0 && !n.give) return 'Take it to Enzo';
      return '';
    };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const sc = sceneRef.current, g = gameRef.current, play = screenRef.current === 'play', playing = play && !pausedRef.current;
      if (playing && !g.over) {
        acc += dt; let n = 0;
        while (acc >= 1 / TPS && n < 8 && !g.over) {
          const pad: Pad = { ...dirs(true), jump: pressed.current.has('Space') };
          pressed.current.clear();
          g.step(pad); onEvents(g.events);
          if (g.over) finish(g);
          acc -= 1 / TPS; n++;
        }
        if (n === 8) acc = 0;
      } else {
        pressed.current.clear();
        // the last moment plays out before the results, and waits while paused
        if (playing && g.over) { g.step(idlePad()); if (endIn > 0 && (endIn -= dt) <= 0) setScreen('results'); }
      }
      if (sc) {
        const h = dirs(false);
        sc.aim = { x: (h.right ? 1 : 0) - (h.left ? 1 : 0), y: (h.up ? 1 : 0) - (h.down ? 1 : 0) };
        sc.showMarker = play;
        sc.update(g, play && pausedRef.current ? 0 : dt);
        // the pointer to Enzo: over his head while she carries any, pinned to the edge towards him when he is out of the picture
        const el = ptrRef.current, W = innerWidth, H = innerHeight, e = sc.enzoAt, off = e.x < 0 || e.x > W || e.y < 70 || e.y > H + 20;
        const mx = 92, top = 150, bot = H - (off ? 150 : 92), // clear of the message at the foot
           carry = g.dora.carried.length > 0;
        if (el) {
          el.style.display = play && !g.over && (off || carry) ? 'block' : 'none';
          const x = Math.max(mx, Math.min(W - mx, e.x)), y = Math.max(top, Math.min(bot, e.y - (off ? 0 : 36)));
          el.style.left = `${x}px`; el.style.top = `${y}px`;
          el.style.setProperty('--turn', `${off ? Math.atan2(e.y - y, e.x - x) : Math.PI / 2}rad`);
          el.dataset.off = String(off); el.dataset.carry = String(carry);
        }
        // and one for a crow: over the pole it is flying to until it lands (then it has its own bubble), or on the edge towards it
        const cel = crowRef.current, bird = g.crows.find((c) => c.state !== 'off' && g.inView(c.b, c.f));
        if (cel) {
          const q = bird ? sc.crowSpot(bird.b, bird.f) : null, out = !!q && (q.x < 40 || q.x > W - 40 || q.y < 100 || q.y > H - 40);
          cel.style.display = play && !g.over && q && (out || bird?.state === 'in') ? 'block' : 'none';
          if (q) { const x = Math.max(70, Math.min(W - 70, q.x)), y = Math.max(150, Math.min(H - 150, q.y - (out ? 0 : 60))); cel.style.left = `${x}px`; cel.style.top = `${y}px`; cel.style.setProperty('--turn', `${out ? Math.atan2(q.y - y, q.x - x) : Math.PI / 2}rad`); }
        }
        if (popRef.current) { popRef.current.style.left = `${Math.max(60, Math.min(W - 60, e.x))}px`; popRef.current.style.top = `${Math.max(110, Math.min(H - 60, e.y))}px`; }
        soundRef.current?.weather(Math.max(0, Math.min(1, (g.front - (g.dora.x - 4)) / 4)), g.tick - g.gustT < 90 ? 1 : 0, playing);
      }
      if (now - hudAt > 60 && play) { hudAt = now; setHud({ saved: g.tally.saved, need: g.need, stars: g.stars, carried: g.dora.carried.length, progress: g.frontProgress, secs: g.secondsLeft, msg: message(g) }); }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [persist, setScreen]);

  // ---------------------------------------------------------------- for the browser tests
  useEffect(() => {
    (window as unknown as { __squall: () => unknown }).__squall = () => {
      const sc = sceneRef.current;
      return {
        screen: screenRef.current, paused: pausedRef.current, muted: soundRef.current?.muted ?? false, game: gameRef.current, save: saveRef.current, level: levelRef.current,
        scene: sc ? { backend: sc.backend, px: sc.figurePx(), cloth: sc.clothShown(), marked: sc.marked, markerSpot: sc.markerSpot(), cam: sc.camAngle(), dora: sc.spot('dora'), enzo: sc.spot('enzo'), clips: sc.clips() } : null,
        view: sc,
      };
    };
  }, []);

  const h = hud, open = openStages(save);
  const stars = (n: number) => <span aria-label={`${n} of 3 stars`}>{'★'.repeat(n)}<span className="sq-dim">{'☆'.repeat(3 - n)}</span></span>;
  /** the results headline, by stars */
  const HEADLINE = ['Soaked through…', 'Some of it saved from the rain', 'Most of it in, just in time!', 'A dry haul: the block’s washing is in!'];
  const more = level + 1 < LEVELS.length;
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
              <p className="big">{h.saved} <span>saved</span></p>
              <p className="goal">{h.need.map((n, i) => <span key={i} className={h.stars > i ? 'on' : ''}>★ {n}</span>)}</p>
            </div>
          </div>
          <div className="sq-front">
            <img className="end" src={art('cloud')} alt="" />
            <div className="track">
              <img src={art('track')} alt="" />
              <div className="fill" style={{ width: `${(h.progress * 97).toFixed(1)}%` }} />
            </div>
            <p className="secs"><b>{h.secs}s</b> to full rain</p>
          </div>
          <div className={`sq-arms${h.carried >= CARRY_MAX ? ' full' : ''}`}>
            <p>Arms</p>
            {Array.from({ length: CARRY_MAX }, (_, i) => <i key={i} className={i < h.carried ? 'on' : ''} />)}
          </div>
          <div ref={ptrRef} className="sq-ptr" style={{ display: 'none' }}><svg viewBox="0 0 40 40" aria-hidden><path d="M4 8 L36 20 L4 32 Z" /></svg><img src={art('enzo')} alt="Enzo is this way" /></div>
          <div ref={crowRef} className="sq-ptr sq-crow" style={{ display: 'none' }}><svg viewBox="0 0 40 40" aria-hidden><path d="M4 8 L36 20 L4 32 Z" /></svg><b aria-label="A crow is this way">!</b></div>
          <div ref={popRef} className="sq-pop">{pop.id > 0 && <p key={pop.id}>+{pop.n}</p>}</div>
          {h.msg && !paused && <div className="sq-tip"><p>{h.msg}</p></div>}
        </div>
      )}

      {screen === 'play' && paused && (
        <div className="sq-veil"><div className="sq-card small">
          <h2>Paused</h2>
          <p>Arrow keys or WASD climb{LEVELS[level].layout[0].includes(' ') ? ' · Space is the long jump' : ''}</p>
          <div className="row">
            <button onClick={() => setPaused(false)}>Carry on (P)</button>
            <button onClick={() => newRound()}>Start again (R)</button>
            <button onClick={() => { setPaused(false); setScreen('start'); }}>Stages (Q)</button>
            <button onClick={() => setMuted(!save.muted)}>Sound {save.muted ? 'off' : 'on'} (M)</button>
          </div>
        </div></div>
      )}

      {screen === 'start' && (
        <div className="sq-veil art" style={{ backgroundImage: `url(${art('start')})` }}><div className="sq-card opening">
          <h1>Squall</h1>
          <p className="lede">Rain is coming! Climb the block, grab the washing and hand it to Enzo.</p>
          <div className="sq-stages" role="radiogroup" aria-label="stage">
            {LEVELS.map((l, i) => (
              <button key={i} role="radio" aria-checked={level === i} className={level === i ? 'on' : ''} disabled={i >= open} onClick={() => { sfx('button'); setLevel(i); }}>
                <b>{i + 1} {l.name}</b>
                <span>{i < open ? l.adds : `Earn a star on stage ${i}`}</span>
                {save.best[i] && <span className="b">{stars(save.best[i]!.stars)} {save.best[i]!.saved} of {save.best[i]!.total}</span>}
              </button>
            ))}
          </div>
          <p>Arrow keys or WASD climb{LEVELS[level].layout[0].includes(' ') ? ' · Space is the long jump' : ''} · P pauses</p>
          <div className="row">
            <button onClick={() => newRound()}>Play (Space)</button>
            <button onClick={() => setAssist(!save.assist)}>{save.assist ? 'Assist on: slower rain' : 'Assist off: faster rain'} (T)</button>
            <button onClick={() => setMuted(!save.muted)}>Sound {save.muted ? 'off' : 'on'} (M)</button>
          </div>
        </div></div>
      )}

      {screen === 'results' && result && (
        <div className={`sq-veil art${result.stars ? '' : ' rain'}`} style={{ backgroundImage: `url(${art(result.stars ? 'results' : 'sky2')})` }}><div className="sq-card">
          <h2>{HEADLINE[result.stars]}</h2>
          <p className="score">{stars(result.stars)} {result.saved} of {result.total} saved{result.best ? ' · a new best!' : ''}</p>
          <p>{result.stars < 3 ? `${result.need[result.stars]} earns ${result.stars ? 'the next star' : 'a star'}.` : 'Every star earned.'}{result.carried ? ` ${result.carried} never got to Enzo.` : result.early && result.saved < result.total ? level >= 2 ? ' The squall took the rest.' : ' The rain took the rest.' : ''}</p>
          {result.opened && <p className="opened">Stage {level + 2} is open: {LEVELS[level + 1].name}</p>}
          <div className="row">
            {result.stars > 0 && more && <button onClick={() => { setLevel(level + 1); newRound(); }}>Next: {LEVELS[level + 1].name} (Space)</button>}
            <button onClick={() => newRound()}>Play again ({result.stars > 0 && more ? 'R' : 'Space'})</button>
            <button onClick={() => { sfx('button'); setScreen('start'); }}>Stages (Esc)</button>
          </div>
        </div></div>
      )}
    </main>
  );
}
