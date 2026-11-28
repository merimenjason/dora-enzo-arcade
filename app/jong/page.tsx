'use client';
// Jong: the page. Keys, the fixed 60 Hz loop that steps the engine, the drum and cymbals on the engine's beat, the
// HUD (the beat bar with drum hits sliding into the ring, five lanterns of cheer, the two paws that show whether the
// head and tail pressed together, the key letters over the poles you can jump to), the start card, pause, the
// results card and the save. Rules in lib/jong-game.ts, drawing in lib/jong-scene.ts.
import { useCallback, useEffect, useRef, useState } from 'react';
import { CHEER, JongGame, STAGES, TPS, parseSave, record, type Dir, type Ev, type Flourish, type Input, type Save, SAVE_KEY } from '@/lib/jong-game';
import type { JongScene, Marker } from '@/lib/jong-scene';
import { JongSound } from './sound';
import './jong.css';

type Screen = 'start' | 'play' | 'results';
type Toast = { id: number; text: string; tone: 'gold' | 'good' | 'bad' | 'info' };
type Hud = {
  beats: { x: number; bang: number | null; n: number }[]; ring: number; win: number; lanterns: number; cheer: number;
  doraLit: boolean; enzoLit: boolean; sync: '' | 'in' | 'off' | 'wait'; markers: Marker[]; prompt: string; sub: string; phase: string; big: boolean;
  span: number; twoP: boolean; lionX: number; call: string;
  inset: { x: number; y: number; w: number; h: number; on: boolean }; pulse: number;
};
const art = (n: string) => `/art/jong/${n}`;
/** phases with nothing to press: the beat bar fades back so the lion shows */
const QUIET = new Set(['air', 'pluck', 'bow', 'done', 'stumble']);
const TOAST_MS = 1800; // matches the jg-pop animation in jong.css
/** each stage's results painting */
const RESULTS_ART: Record<string, string> = { shop: 'results-card.webp', voiddeck: 'results-voiddeck.webp', evening: 'results-evening.webp' };
const KEY_DIR: Record<string, Dir> = { KeyA: 'left', ArrowLeft: 'left', KeyW: 'ahead', ArrowUp: 'ahead', KeyD: 'right', ArrowRight: 'right' };
const KEY_FL: Record<string, Flourish> = { KeyQ: 'blink', KeyE: 'jaw', KeyS: 'shake' };
const DIR_KEY: Record<Dir, string> = { left: 'A', ahead: 'W', right: 'D' };
const WHY: Record<string, string> = { late: 'Late! Stumble', early: 'Early! Stumble', enzo: 'Enzo missed the lift', startle: 'Startled by the bangs', wobble: 'The pole wobbles' };
const FL_NAME: Record<Flourish, string> = { blink: 'Blink', jaw: 'Jaw snap', shake: 'Head shake' };
const FL_KEY: Record<Flourish, string> = { blink: 'Q', jaw: 'E', shake: 'S' };
const emptyHud = (): Hud => ({ beats: [], ring: 0, win: 0, lanterns: 1, cheer: 30, doraLit: false, enzoLit: false, sync: '', markers: [], prompt: '', sub: '', phase: '', big: false, span: 120, twoP: false, lionX: 0.5, call: '', inset: { x: 0, y: 0, w: 0, h: 0, on: false }, pulse: 0 });

export default function JongPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<JongScene | null>(null);
  const soundRef = useRef<JongSound | null>(null);
  const gameRef = useRef<JongGame | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState('');
  const [screen, setScreenS] = useState<Screen>('start'); const screenRef = useRef<Screen>('start');
  const [paused, setPausedS] = useState(false); const pausedRef = useRef(false);
  const [save, setSaveS] = useState<Save>(() => parseSave(null)); const saveRef = useRef(save);
  const [hud, setHud] = useState<Hud>(emptyHud);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [result, setResult] = useState<{ cheer: number; stars: number; best: boolean; opened: boolean; stage: number; stats: JongGame['stats']; twoP: boolean; assist: boolean } | null>(null);
  const tap = useRef<Input>({});
  const pressT = useRef({ dora: -99, enzo: -99, sync: '' as Hud['sync'], syncT: -99 });
  const toastId = useRef(0);
  const doneAt = useRef(-1);
  const log = useRef<string[]>([]);

  const setScreen = (s: Screen) => { screenRef.current = s; setScreenS(s); };
  const setPaused = (p: boolean) => { pausedRef.current = p; setPausedS(p); if (p) soundRef.current?.suspend(); else soundRef.current?.resume(); };
  const setSave = (s: Save) => { saveRef.current = s; setSaveS(s); try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* private window */ } };
  const toast = (text: string, tone: Toast['tone']) => { // the popups: a dark pill each, on screen for TOAST_MS
    const id = ++toastId.current; setToasts((t) => t.some((x) => x.text === text) ? t : [...t.slice(-2), { id, text, tone }]); // the same message already up is not shown twice
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), TOAST_MS);
  };

  const start = useCallback((stage?: number) => {
    let s = saveRef.current;
    if (stage !== undefined && stage !== s.stage && stage < s.unlocked) { s = { ...s, stage }; setSave(s); }
    gameRef.current = new JongGame({ seed: (s.plays * 7 + 3) % 997 + 1, assist: s.assist, twoP: s.twoP, stage: s.stage });
    sceneRef.current?.setStage(gameRef.current.stage);
    tap.current = {}; pressT.current = { dora: -99, enzo: -99, sync: '', syncT: -99 }; doneAt.current = -1; log.current = [];
    setResult(null); setToasts([]); setPaused(false); setScreen('play');
    soundRef.current?.unlock();
  }, []);
  const toStart = useCallback(() => { gameRef.current = null; setPaused(false); setScreen('start'); }, []);

  // ---- events from the engine: sound, effects and the words that pop up
  const onEvent = useCallback((e: Ev, g: JongGame) => {
    const snd = soundRef.current; sceneRef.current?.event(e, g);
    if (e.type !== 'beat') log.current.push(e.type === 'stumble' ? `stumble:${e.why}` : e.type === 'jump' ? `jump:${e.kind}:${e.grade}` : e.type === 'flourish' ? `flourish:${e.move}:${e.gain}` : e.type === 'select' ? `select:${e.dir}` : e.type);
    if (log.current.length > 60) log.current.shift();
    switch (e.type) {
      case 'beat': snd?.beat(e.n, g.phase === 'intro' || e.n < 3, g.stage.drum, g.beatLen / TPS); break;
      case 'call': break; // the call banner over the lion says it; a toast as well only doubled it
      case 'answer': snd?.cheer(); toast(`The crowd roars! +${CHEER.call}`, 'gold'); break;
      case 'bang': snd?.bang(); break;
      case 'select': snd?.select(); break;
      case 'jump': snd?.good(e.grade === 'perfect'); toast(e.grade === 'perfect' ? (e.kind === 'leap' ? 'Perfect leap!' : 'Perfect!') : 'Good', e.grade === 'perfect' ? 'gold' : 'good');
        if (e.kind === 'leap') { pressT.current.sync = 'in'; pressT.current.syncT = g.t; } break;
      case 'land': snd?.land(); break;
      case 'stumble': snd?.stumble(); toast(WHY[e.why], 'bad'); if (e.why === 'enzo') { pressT.current.sync = 'off'; pressT.current.syncT = g.t; } break;
      case 'wait': toast('Wait for the drum to start', 'info'); break;
      case 'nochoice': toast('No pole that way', 'info'); break;
      case 'flourish': snd?.flourish(e.move); if (e.gain > 0) toast(`${FL_NAME[e.move]} +${e.gain}`, 'good'); else if (!e.onBeat) toast(`${FL_NAME[e.move]}: on the beat to score`, 'info'); else toast('Mix up your moves', 'info'); break;
      case 'fire': toast('Firecrackers! Shake the head (S)', 'info'); break;
      case 'scare': toast('Scared them off! +' + CHEER.scare, 'gold'); break;
      case 'restless': toast('The crowd is restless: jump!', 'info'); break;
      case 'pluck': snd?.gong(); toast('Got the lettuce!', 'gold'); break;
      case 'chew': toast('Snap the jaw (E) on the beat', 'info'); break;
      case 'bow': toast('Bow!', 'gold'); break;
      case 'done': snd?.cheer(); break;
    }
  }, []);

  // ---- the loop
  useEffect(() => {
    try { const s = parseSave(localStorage.getItem(SAVE_KEY)); saveRef.current = s; setSaveS(s); } catch { /* no storage */ }
    soundRef.current = new JongSound(saveRef.current.muted);
    let raf = 0, last = performance.now(), acc = 0, alive = true, hudAt = 0;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const frame = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const g = gameRef.current, sc = sceneRef.current;
      if (g && screenRef.current !== 'start' && !pausedRef.current) {
        acc += dt; let n = 0;
        while (acc >= 1 / TPS && n < 8) {
          acc -= 1 / TPS; n++;
          const inp = tap.current; tap.current = {};
          if (inp.jump) pressT.current.dora = g.t; if (inp.lift || (inp.jump && !g.twoP)) pressT.current.enzo = g.t;
          for (const e of g.step(inp)) onEvent(e, g);
          if (g.over && doneAt.current < 0) doneAt.current = g.t;
        }
        if (g.over && doneAt.current >= 0 && g.t - doneAt.current > TPS * 1.6 && screenRef.current === 'play') {
          const r = record(saveRef.current, g); setSave(r.save);
          setResult({ cheer: g.cheer, stars: g.stars, best: r.best, opened: r.opened, stage: g.stage.id, stats: { ...g.stats }, twoP: g.twoP, assist: g.assist }); setScreen('results');
        }
      } else acc = 0;
      if (sc) sc.render(screenRef.current === 'start' ? null : g, pausedRef.current ? 0 : dt, reduced);
      if (now - hudAt > 30 && sc && g && screenRef.current === 'play') { hudAt = now; setHud(makeHud(g, sc, pressT.current)); }
      raf = requestAnimationFrame(frame);
    };
    void import('@/lib/jong-scene').then((m) => m.JongScene.create(canvasRef.current!)).then((sc) => {
      if (!alive) { sc.dispose(); return; }
      sceneRef.current = sc; setReady(true);
    }).catch((e: unknown) => { console.error(e); setFailed(String(e)); });
    raf = requestAnimationFrame(frame);
    const onResize = () => sceneRef.current?.resize(); window.addEventListener('resize', onResize);
    const onBlur = () => { if (screenRef.current === 'play' && gameRef.current && !gameRef.current.over) setPaused(true); };
    window.addEventListener('blur', onBlur);
    return () => { alive = false; cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); window.removeEventListener('blur', onBlur); sceneRef.current?.dispose(); soundRef.current?.dispose(); };
  }, [onEvent]);

  // ---- keys
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const c = e.code, scr = screenRef.current;
      // the dance keys never scroll, press a focused button or follow a focused link
      if (['Space', 'Enter', 'NumpadEnter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(c)) e.preventDefault();
      soundRef.current?.unlock();
      if (c === 'KeyM') { const m = !saveRef.current.muted; soundRef.current?.setMuted(m); setSave({ ...saveRef.current, muted: m }); return; }
      if (e.repeat) return;
      if (scr === 'start') {
        if (!sceneRef.current) return;
        if (c === 'Space' || c === 'Enter' || c === 'NumpadEnter') start();
        else if (c === 'KeyT') setSave({ ...saveRef.current, assist: !saveRef.current.assist });
        else if (c === 'Digit2' || c === 'Digit1' || c === 'Numpad2' || c === 'Numpad1') setSave({ ...saveRef.current, twoP: c.endsWith('2') });
        else if (c === 'ArrowLeft' || c === 'ArrowRight' || c === 'KeyA' || c === 'KeyD') {
          const sv = saveRef.current, d = c === 'ArrowLeft' || c === 'KeyA' ? -1 : 1, st = Math.max(0, Math.min(sv.unlocked - 1, sv.stage + d));
          if (st !== sv.stage) setSave({ ...sv, stage: st });
        }
        return;
      }
      if (scr === 'results') {
        const g = gameRef.current, next = g && g.over && g.stage.id + 1 < saveRef.current.unlocked ? g.stage.id + 1 : -1;
        if (c === 'Space' || c === 'Enter') start(next >= 0 ? next : undefined); else if (c === 'KeyR') start(); else if (c === 'Escape') toStart();
        return;
      }
      // playing
      if (c === 'Escape' || c === 'KeyP') { setPaused(!pausedRef.current); return; }
      if (c === 'KeyR') { start(); return; }
      if (pausedRef.current) return;
      const t = tap.current;
      if (KEY_DIR[c]) t.dir = KEY_DIR[c];
      else if (c === 'Space') t.jump = true;
      else if (c === 'Enter' || c === 'NumpadEnter' || c === 'ArrowDown') t.lift = true;
      else if (KEY_FL[c]) t.flourish = KEY_FL[c];
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [start, toStart]);

  // ---- for the browser tests
  useEffect(() => {
    (window as unknown as { __jongCam: (c: JongScene['debugCam']) => void }).__jongCam = (c) => { if (sceneRef.current) sceneRef.current.debugCam = c; };
    (window as unknown as { __jongShow: (w: 'dora' | 'enzo' | 'lion', on: boolean) => void }).__jongShow = (w, on) => sceneRef.current?.show(w, on);
    (window as unknown as { __jong: () => unknown }).__jong = () => {
      const g = gameRef.current, sc = sceneRef.current;
      return {
        ready: !!sc, screen: screenRef.current, paused: pausedRef.current, save: saveRef.current, backend: sc?.backend ?? '',
        game: g && { t: g.t, phase: g.phase, at: g.at, sel: g.sel, choice: g.choice, choices: g.choices, cheer: g.cheer, lanterns: g.lanterns, stars: g.stars, assist: g.assist, twoP: g.twoP, win: g.win,
          beat: g.beatAt(), off: g.nearest().off, dora: g.dora, enzo: g.enzo, lion: g.lion, air: g.air, pend: g.pend, fire: g.fire, stats: g.stats, over: g.over, last: g.last, stage: g.stage.id, beatLen: g.beatLen, call: g.call },
        probe: sc?.probe(), stageKey: sc?.stageKey, lionBox: sc?.lionBox(), inset: sc && (() => { const r = sc.insetRect(); return { ...r, W: innerWidth, H: innerHeight }; })(), clips: sc?.clips(), playing: sc?.playing(), markers: sc?.markers(g ?? null), px: sc && { dora: sc.screenOf('dora').px, enzo: sc.screenOf('enzo').px, lion: sc.screenOf('lion').px }, log: [...log.current],
      };
    };
  }, []);

  const muted = save.muted;
  const lit = (i: number) => i < hud.lanterns;
  return (
    <main className={`jg-shell jg-on-${screen}`} data-ready={ready ? 'true' : 'false'}>
      <canvas ref={canvasRef} className="jg-canvas" />
      <a className="jg-home" href="/">‹ Arcade</a>
      <button className="jg-mute" onClick={() => { const m = !muted; soundRef.current?.setMuted(m); setSave({ ...saveRef.current, muted: m }); }} aria-label={muted ? 'Sound off' : 'Sound on'}>{muted ? 'Sound off (M)' : 'Sound on (M)'}</button>

      {screen === 'play' && (
        <div className="jg-hud" aria-hidden={paused}>
          <div className="jg-top">
            <div className="jg-lanterns" title={`Cheer ${hud.cheer}`}>
              {[0, 1, 2, 3, 4].map((i) => <img key={i} src={art(lit(i) ? 'hud-lantern-lit.webp' : 'hud-lantern-dim.webp')} alt="" className={lit(i) ? 'on' : ''} />)}
              <span className="jg-cheer">Cheer {hud.cheer}</span>
            </div>
            <div className={`jg-sync jg-sync-${hud.sync || 'none'}`}>
              <img src={art('hud-paw-dora.webp')} alt="" className={hud.doraLit ? 'on' : ''} />
              <span>{hud.sync === 'in' ? 'In sync!' : hud.sync === 'off' ? 'Out of sync' : hud.big ? (gameRef.current?.twoP ? 'Space + Enter together' : 'Enzo lifts you') : 'Head · Tail'}</span>
              <img src={art('hud-paw-enzo.webp')} alt="" className={hud.enzoLit ? 'on' : ''} />
            </div>
          </div>
          {hud.inset.on && <div className="jg-inset" style={{ left: hud.inset.x, top: hud.inset.y, width: hud.inset.w, height: hud.inset.h }}><span>Next poles</span></div>}
          {hud.markers.filter((m) => m.on).map((m) => (
            <div key={m.dir} className={`jg-key ${m.sel ? 'sel' : ''} ${m.kind}`} style={{ left: `${m.x * 100}%`, top: `${m.y * 100}%` }}>
              <b>{DIR_KEY[m.dir]}</b><small>{m.h.toFixed(1)} m{m.sel ? (m.kind === 'leap' ? ' · big leap' : m.kind === 'pluck' ? ' · lettuce' : ' · hop') : ''}</small>
            </div>
          ))}
          <div className="jg-prompt"><p className="jg-p1">{hud.prompt}</p>{hud.sub && <p className="jg-p2">{hud.sub}</p>}</div>
          <div className={`jg-beatbar ${hud.pulse > 0 ? 'pulse' : ''} ${hud.phase === 'intro' ? 'count' : ''} ${QUIET.has(hud.phase) ? 'quiet' : ''}`} style={{ ['--pulse' as string]: hud.pulse }}>
            <div className="jg-track">
              <div className="jg-window" style={{ width: `${(hud.win * 2 / hud.span) * 80}%`, left: `calc(12% - ${(hud.win / hud.span) * 80}%)` }} />
              <div className={`jg-target ${hud.ring > 0.6 ? 'hot' : ''}`} />
              {hud.beats.map((b, i) => <img key={b.n} className={`jg-hit ${i === 0 ? 'next' : ''}`} src={art('hud-hit.webp')} alt="" style={{ left: `${b.x}%` }} />)}
              {hud.big && hud.twoP && hud.beats.slice(0, 2).map((b) => (
                <span key={`p${b.n}`} className="jg-both" style={{ left: `${b.x}%` }}><img src={art('hud-paw-dora.webp')} alt="" /><img src={art('hud-paw-enzo.webp')} alt="" /></span>
              ))}
              {hud.beats.filter((b) => b.bang !== null).map((b) => <img key={`b${b.n}`} className="jg-bang" src={art('hud-cracker.webp')} alt="" style={{ left: `${b.bang}%` }} />)}
              <img className="jg-ring" src={art('hud-ring.webp')} alt="" style={{ transform: `translate(-50%,-50%) scale(${1 + hud.ring * 0.25})` }} />
            </div>
          </div>
          <div className={`jg-toasts ${hud.lionX < 0.5 ? 'right' : 'left'}`}>{toasts.map((t) => <p key={t.id} className={`jg-toast ${t.tone}`}>{t.text}</p>)}</div>
          {hud.call && <div className="jg-call"><p>{hud.call}</p></div>}
        </div>
      )}

      {screen === 'start' && (
        <section className="jg-card jg-startcard" aria-label="Start">
          <img className="jg-cardart" src={art('start-card.webp')} alt="" />
          <div className="jg-panel jg-panel-start">
            <h1>Jong</h1>
            <p className="jg-lede">A lion dance on the high poles. Dora is the head, Enzo the tail. Dance from pole to pole on the drum, shake off the firecrackers, answer the crowd and pluck the lettuce.</p>
            <div className="jg-stages" role="group" aria-label="Stage">
              {STAGES.map((st) => {
                const open = st.id < save.unlocked, b = save.stages[st.id];
                return (
                  <button key={st.id} className={`${save.stage === st.id ? 'on' : ''} ${open ? '' : 'locked'}`} disabled={!open} onClick={() => setSave({ ...saveRef.current, stage: st.id })}>
                    {st.id + 1}. {st.name} <small>{open ? (b.cleared ? `${st.place} · best ${b.best} · ${b.stars}/3` : st.place) : 'clear the one before to open'}</small>
                  </button>
                );
              })}
            </div>
            <ul className="jg-keys">
              <li><kbd>A</kbd><kbd>W</kbd><kbd>D</kbd> <span>pick the next pole (or arrows)</span></li>
              <li><kbd>Space</kbd> <span>jump on the drum beat (Dora)</span></li>
              <li><kbd>Enter</kbd> <span>lift for a big leap (Enzo, 2 players)</span></li>
              <li><kbd>Q</kbd><kbd>E</kbd><kbd>S</kbd> <span>blink, snap the jaw, shake the head</span></li>
              <li><kbd>Esc</kbd> <span>pause</span> <kbd>R</kbd> <span>restart</span> <kbd>M</kbd> <span>sound</span> <kbd>A</kbd><kbd>D</kbd> <span>stage, here</span></li>
            </ul>
            <div className="jg-opts">
              <button className={!save.twoP ? 'on' : ''} onClick={() => setSave({ ...saveRef.current, twoP: false })}>1 player <small>Enzo follows you</small></button>
              <button className={save.twoP ? 'on' : ''} onClick={() => setSave({ ...saveRef.current, twoP: true })}>2 players <small>one keyboard</small></button>
              <button className="jg-assist" onClick={() => setSave({ ...saveRef.current, assist: !saveRef.current.assist })}>Timing: {save.assist ? 'wide' : 'strict'} <small>T to change</small></button>
            </div>
            <div className="jg-row">
              <button className="jg-go" disabled={!ready} onClick={() => start()}>{ready ? 'Start the dance (Space)' : failed ? 'Could not start 3D' : 'Loading the lion…'}</button>
              {save.plays > 0 && <p className="jg-small">{save.plays} dances · {save.unlocked} of {STAGES.length} stages open</p>}
            </div>
            {failed && <p className="jg-small jg-red">{failed}</p>}
          </div>
        </section>
      )}

      {screen === 'results' && result && (
        <section className="jg-card jg-resultscard" aria-label="Results">
          <img className="jg-cardart" src={art(RESULTS_ART[STAGES[result.stage].key] ?? 'results-card.webp')} alt="" />
          <div className="jg-panel jg-panel-results">
            <h2>Huat ah!</h2>
            <p className="jg-stagename">{STAGES[result.stage].name}</p>
            <p className="jg-stars" aria-label={`${result.stars} of 3 lanterns`}>{[0, 1, 2].map((i) => <img key={i} className={i < result.stars ? 'on' : 'off'} src={art(i < result.stars ? 'hud-lantern-lit.webp' : 'hud-lantern-dim.webp')} alt="" />)}</p>
            <p className="jg-big">Cheer {result.cheer}</p>
            {result.best && <p className="jg-best">New best for this stage!</p>}
            {result.opened && <p className="jg-opened">Stage {result.stage + 2} is open: {STAGES[result.stage + 1].name}</p>}
            <dl className="jg-grades">
              <div><dt>Perfect</dt><dd>{result.stats.perfect}</dd></div>
              <div><dt>Good</dt><dd>{result.stats.good}</dd></div>
              <div><dt>Stumbles</dt><dd>{result.stats.stumbles}</dd></div>
              <div><dt>Big leaps</dt><dd>{result.stats.leaps}</dd></div>
              <div><dt>Flourishes</dt><dd>{result.stats.flourishes}</dd></div>
              <div><dt>Crowd calls answered</dt><dd>{result.stats.calls}</dd></div>
              <div><dt>Firecrackers scared</dt><dd>{result.stats.scares}</dd></div>
            </dl>
            <p className="jg-small">{result.twoP ? 'Two players' : 'One player'} · timing {result.assist ? 'wide' : 'strict'} · best {save.stages[result.stage].best}</p>
            <div className="jg-row">
              {result.stage + 1 < save.unlocked && result.stars > 0
                ? <><button className="jg-go" onClick={() => start(result.stage + 1)}>Next stage (Space)</button><button onClick={() => start()}>Again (R)</button></>
                : <button className="jg-go" onClick={() => start()}>Dance again (Space)</button>}
              <button onClick={toStart}>Start card (Esc)</button>
            </div>
          </div>
        </section>
      )}

      {screen === 'play' && paused && (
        <section className="jg-pause" aria-label="Paused">
          <div className="jg-panel">
            <h2>Paused</h2>
            <p>The drummer is waiting.</p>
            <div className="jg-row">
              <button className="jg-go" onClick={() => setPaused(false)}>Back to the dance (Esc)</button>
              <button onClick={() => start()}>Restart (R)</button>
              <button onClick={toStart}>Start card</button>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}

/** the HUD for this frame, from the game */
function makeHud(g: JongGame, sc: JongScene, pr: { dora: number; enzo: number; sync: Hud['sync']; syncT: number }): Hud {
  const SPAN = g.beatLen * 3, B = g.beatLen;
  const beats = g.upcoming(5).filter((b) => b.dt >= -g.win && b.dt <= SPAN && b.n >= 0).map((b) => ({
    n: b.n, x: 12 + (b.dt / SPAN) * 80, bang: b.bang && b.dt + B / 2 <= SPAN ? 12 + ((b.dt + B / 2) / SPAN) * 80 : null,
  }));
  const { off } = g.nearest(), ring = Math.max(0, 1 - Math.abs(off) / 8);
  const call = g.call && (g.phase === 'stand') ? `The crowd wants a ${FL_NAME[g.call.move].toLowerCase()}: ${FL_KEY[g.call.move]} on the beat` : '';
  const c = g.choice, big = !!c && (c.kind === 'leap' || c.kind === 'pluck');
  let prompt = '', sub = '';
  if (g.phase === 'intro') { prompt = `${g.stage.name}: count-in… ${Math.max(1, 3 - Math.floor(Math.max(0, g.beatAt())))}`; sub = 'Pick a pole with A W D while the drum counts in'; }
  else if (g.phase === 'stand') {
    if (g.fire && !g.fire.scared) { prompt = 'Firecrackers! Shake the head: S'; sub = 'The drum beat is still the one to jump on'; }
    else if (c?.kind === 'pluck') { prompt = 'The lettuce! Space on the beat to pluck it'; sub = g.twoP ? 'Enzo lifts with Enter on the same beat' : 'Enzo lifts you'; }
    else if (c?.kind === 'leap') { prompt = `Big leap: ${g.twoP ? 'Space + Enter' : 'Space'} on the beat`; sub = 'A W D to pick another pole'; }
    else { prompt = 'Space on the beat to hop'; sub = 'A W D to pick a pole · Q E S to show off'; }
  } else if (g.phase === 'stumble') prompt = 'Steady…';
  else if (g.phase === 'chew') prompt = 'Snap the jaw on the beat: E';
  else if (g.phase === 'bow' || g.phase === 'done') prompt = 'Take a bow!';
  const pending = !!g.pend;
  const sync: Hud['sync'] = g.t - pr.syncT < 40 ? pr.sync : pending ? 'wait' : '';
  return {
    beats, ring, win: g.win, lanterns: g.lanterns, cheer: g.cheer,
    doraLit: g.t - pr.dora < 18, enzoLit: g.t - pr.enzo < 18, sync, markers: sc.markers(g), prompt, sub, phase: g.phase, big,
    span: SPAN, twoP: g.twoP, lionX: (() => { const b = sc.lionBox(); return (b.x0 + b.x1) / 2; })(), call,
    // the bar flashes on every drum hit (harder in the count-in), so the beat can be felt coming and jumped on, not chased
    inset: sc.insetRect(), pulse: Math.max(0, 1 - ((g.beatAt() % 1) + 1) % 1 * 4),
  };
}
