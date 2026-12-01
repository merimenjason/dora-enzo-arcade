'use client';
// Jong: the page. Keys, the fixed 60 Hz loop that steps the engine, the drum and cymbals on the engine's beat, the HUD,
// the start card, pause, the results card and the save. The HUD has one place to look: the cue on the next pole, a ring
// that closes on the drum beat with the key to press in it, one line saying what to do and the verdict on the last press
// beside it. Along the top, the three lanterns filling and the line of poles up to the lettuce. Rules in
// lib/jong-game.ts, drawing in lib/jong-scene.ts.
import { useCallback, useEffect, useRef, useState } from 'react';
import { COUNT_IN, JongGame, OLD_SAVE_KEY, STAGES, STREAK, TPS, parseSave, record, type Ev, type Input, type Save, SAVE_KEY } from '@/lib/jong-game';
import type { JongScene } from '@/lib/jong-scene';
import { JongSound } from './sound';
import './jong.css';

type Screen = 'start' | 'play' | 'results';
type Verdict = { id: number; text: string; tone: 'gold' | 'good' | 'bad' | 'info'; off: number | null };
type Hud = { fills: number[]; score: number; streak: number; at: number; keys: string[]; prompt: string; order: string; side: boolean; fire: boolean; on: boolean };
const art = (n: string) => `/art/jong/${n}`;
/** how long a verdict stays up */
const VERDICT_MS = 1500;
/** each stage's results painting */
const RESULTS_ART: Record<string, string> = { shop: 'results-card.webp', voiddeck: 'results-voiddeck.webp', evening: 'results-evening.webp' };
const emptyHud = (): Hud => ({ fills: [0, 0, 0], score: 0, streak: 0, at: 0, keys: [], prompt: '', order: '', side: false, fire: false, on: false });
/** how far off a press was, in words */
const lean = (off: number, by = 1) => Math.abs(off) <= by ? '' : off < 0 ? 'a bit early' : 'a bit late';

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
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const cueRef = useRef<HTMLDivElement>(null); const ringRef = useRef<HTMLDivElement>(null);
  const [result, setResult] = useState<{ score: number; max: number; stars: number; best: boolean; opened: boolean; stage: number; stats: JongGame['stats']; twoP: boolean; assist: boolean } | null>(null);
  const tap = useRef<Input>({});
  const verdictId = useRef(0);
  const doneAt = useRef(-1);
  const log = useRef<string[]>([]);

  const setScreen = (s: Screen) => { screenRef.current = s; setScreenS(s); };
  const setPaused = (p: boolean) => { pausedRef.current = p; setPausedS(p); if (p) soundRef.current?.suspend(); else soundRef.current?.resume(); };
  const setSave = (s: Save) => { saveRef.current = s; setSaveS(s); try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* private window */ } };
  const say = (text: string, tone: Verdict['tone'], off: number | null = null) => { // the one place for a verdict: a new one replaces the last
    const id = ++verdictId.current; setVerdict({ id, text, tone, off });
    setTimeout(() => setVerdict((v) => v?.id === id ? null : v), VERDICT_MS);
  };

  const start = useCallback((stage?: number) => {
    let s = saveRef.current;
    if (stage !== undefined && stage !== s.stage && stage < s.unlocked) { s = { ...s, stage }; setSave(s); }
    gameRef.current = new JongGame({ seed: (s.plays * 7 + 3) % 997 + 1, assist: s.assist, twoP: s.twoP, stage: s.stage });
    sceneRef.current?.setStage(gameRef.current.stage);
    tap.current = {}; doneAt.current = -1; log.current = [];
    setResult(null); setVerdict(null); setHud(emptyHud()); setPaused(false); setScreen('play');
    soundRef.current?.unlock();
  }, []);
  const toStart = useCallback(() => { gameRef.current = null; setPaused(false); setScreen('start'); }, []);

  // ---- events from the engine: sound, effects and the words that pop up
  const onEvent = useCallback((e: Ev, g: JongGame) => {
    const snd = soundRef.current; sceneRef.current?.event(e, g);
    if (e.type !== 'beat') log.current.push(e.type === 'stumble' ? `stumble:${e.why}` : e.type === 'jump' ? `jump:${e.kind}:${e.grade}` : e.type === 'flourish' ? `flourish:${e.move}` : e.type === 'order' || e.type === 'answer' ? `${e.type}:${e.kind}` : e.type);
    if (log.current.length > 60) log.current.shift();
    switch (e.type) {
      case 'beat': snd?.beat(e.n, g.phase === 'intro' || e.n < 3, g.stage.drum, g.beatLen / TPS); break;
      case 'bang': snd?.bang(); break;
      case 'jump': snd?.good(e.grade === 'perfect'); say(hitText(e, e.kind === 'leap' ? 'Perfect leap!' : 'Perfect!', 'Good'), e.grade === 'perfect' ? 'gold' : 'good', e.off); break;
      case 'answer': snd?.cheer(); say(hitText(e, e.kind === 'fire' ? 'Scared them off!' : 'The crowd roars!', 'Good'), e.grade === 'perfect' ? 'gold' : 'good', e.off); break;
      case 'land': snd?.land(); break;
      case 'stumble': snd?.stumble(); if (e.why === 'enzo') say('Press both together', 'bad'); else say(e.why === 'early' ? 'Too early!' : 'Too late!', 'bad', e.off); break;
      case 'wait': say('Wait for 3, 2, 1', 'info'); break;
      case 'held': say('Press E first', 'info'); break;
      case 'flourish': snd?.flourish(e.move); break;
      case 'pluck': snd?.gong(); say(hitText(e, 'Got the lettuce!', 'Got the lettuce'), 'gold', e.off); break;
      case 'done': snd?.cheer(); break;
    }
  }, []);

  // ---- the loop
  useEffect(() => {
    try { const s = parseSave(localStorage.getItem(SAVE_KEY), localStorage.getItem(OLD_SAVE_KEY)); saveRef.current = s; setSaveS(s); } catch { /* no storage */ }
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
          for (const e of g.step(inp)) onEvent(e, g);
          if (g.over && doneAt.current < 0) doneAt.current = g.t;
        }
        if (g.over && doneAt.current >= 0 && g.t - doneAt.current > TPS * 1.6 && screenRef.current === 'play') {
          const r = record(saveRef.current, g); setSave(r.save);
          setResult({ score: g.score, max: g.max, stars: g.lanterns, best: r.best, opened: r.opened, stage: g.stage.id, stats: { ...g.stats }, twoP: g.twoP, assist: g.assist }); setScreen('results');
        }
      } else acc = 0;
      if (sc) sc.render(screenRef.current === 'start' ? null : g, pausedRef.current ? 0 : dt, reduced);
      if (sc && g && screenRef.current === 'play') {
        drawCue(g, sc, cueRef.current, ringRef.current);
        if (now - hudAt > 30) { hudAt = now; setHud(makeHud(g)); }
      }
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
      if (c === 'Space') t.jump = true;
      else if (c === 'Enter' || c === 'NumpadEnter') t.lift = true;
      else if (c === 'KeyE') t.show = true;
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
        game: g && { t: g.t, phase: g.phase, at: g.at, next: g.next, score: g.score, streak: g.streak, lanterns: g.lanterns, fills: g.fills, max: g.max, assist: g.assist, twoP: g.twoP, win: g.win,
          beat: g.beatAt(), off: g.nearest().off, dora: g.dora, enzo: g.enzo, lion: g.lion, lionT: g.lionT, air: g.air, pend: g.pend, order: g.order, stats: g.stats, over: g.over, last: g.last, stage: g.stage.id, beatLen: g.beatLen },
        probe: sc?.probe(), stageKey: sc?.stageKey, lionBox: sc?.lionBox(), lionHead: sc?.lionHead(), view: sc?.view(g ?? null), clips: sc?.clips(), playing: sc?.playing(), px: sc && { dora: sc.screenOf('dora').px, enzo: sc.screenOf('enzo').px, lion: sc.screenOf('lion').px }, log: [...log.current],
      };
    };
  }, []);

  const muted = save.muted;
  const poles = STAGES[gameRef.current?.stage.id ?? save.stage].poles;
  return (
    <main className={`jg-shell jg-on-${screen}`} data-ready={ready ? 'true' : 'false'}>
      <canvas ref={canvasRef} className="jg-canvas" />
      <a className="jg-home" href="/">‹ Arcade</a>
      <button className="jg-mute" onClick={() => { const m = !muted; soundRef.current?.setMuted(m); setSave({ ...saveRef.current, muted: m }); }} aria-label={muted ? 'Sound off' : 'Sound on'}>{muted ? 'Sound off (M)' : 'Sound on (M)'}</button>

      {screen === 'play' && (
        <div className="jg-hud" aria-hidden={paused}>
          <div className="jg-top">
            <div className="jg-lanterns" aria-label={`Score ${hud.score}`}>
              {hud.fills.map((f, i) => (
                <span key={i} className={`jg-lantern ${f >= 1 ? 'on' : ''}`}><img src={art('hud-lantern-dim.webp')} alt="" /><img className="lit" src={art('hud-lantern-lit.webp')} alt="" style={{ clipPath: `inset(${(1 - f) * 100}% 0 0 0)` }} /></span>
              ))}
              <span className="jg-score"><b>{hud.score}</b><small>{hud.streak >= STREAK ? `${hud.streak} in a row: +1` : 'points'}</small></span>
            </div>
            <div className="jg-route" aria-label={`Pole ${hud.at + 1} of ${poles.length}, then the lettuce`}>
              {poles.map((p) => <i key={p.id} className={p.id < hud.at ? 'done' : p.id === hud.at ? 'here' : ''} style={{ height: `${10 + p.h * 12}px` }}>{p.id === hud.at && <img src={art('hud-chevron.webp')} alt="" />}</i>)}
              <img className="jg-goal" src={art('hud-lettuce.webp')} alt="" />
            </div>
          </div>
          <div ref={cueRef} className={`jg-cue ${hud.on ? '' : 'off'} ${hud.side ? 'side' : ''} ${hud.order}`}>
            <div className="jg-target">{hud.keys.map((k) => <b key={k} className={k.length > 1 ? '' : 'big'}>{k}</b>)}</div>
            <div ref={ringRef} className="jg-closing" />
            <div className="jg-say">
              {hud.prompt && <p className="jg-prompt">{hud.fire && <img src={art('hud-cracker.webp')} alt="" />}{hud.prompt}</p>}
              {verdict && <p key={verdict.id} className={`jg-verdict ${verdict.tone}`}>{verdict.text}{verdict.off !== null && <span className="jg-lean" aria-hidden><i /><b style={{ left: `${50 + Math.max(-1, Math.min(1, verdict.off / 20)) * 46}%` }} /></span>}</p>}
            </div>
          </div>
        </div>
      )}

      {screen === 'start' && (
        <section className="jg-card jg-startcard" aria-label="Start">
          <img className="jg-cardart" src={art('start-card.webp')} alt="" />
          <div className="jg-panel jg-panel-start">
            <h1>Jong</h1>
            <p className="jg-lede">Dora is the lion's head, Enzo the tail. Jump from pole to pole on the drum beat and grab the lettuce at the end.</p>
            <div className="jg-stages" role="group" aria-label="Stage">
              {STAGES.map((st) => {
                const open = st.id < save.unlocked, b = save.stages[st.id];
                return (
                  <button key={st.id} className={`${save.stage === st.id ? 'on' : ''} ${open ? '' : 'locked'}`} disabled={!open} onClick={() => setSave({ ...saveRef.current, stage: st.id })}>
                    {st.id + 1}. {st.name} <small>{open ? (b.cleared ? `${st.place} · best ${b.best} · ${b.stars} of 3 lanterns` : st.place) : 'clear the one before to open'}</small>
                  </button>
                );
              })}
            </div>
            <ul className="jg-keys">
              <li><kbd>Space</kbd> <span>jump when the ring closes</span></li>
              {save.stage > 0 && <li><kbd>E</kbd> <span>show off when you are asked to</span></li>}
              {save.twoP && <li><kbd>Space</kbd><kbd>Enter</kbd> <span>together on a big leap</span></li>}
              <li className="jg-minor"><kbd>Esc</kbd> <span>pause</span> <kbd>R</kbd> <span>restart</span> <kbd>M</kbd> <span>sound</span></li>
            </ul>
            <div className="jg-opts">
              <button className={!save.twoP ? 'on' : ''} onClick={() => setSave({ ...saveRef.current, twoP: false })}>1 player <small>one key to jump</small></button>
              <button className={save.twoP ? 'on' : ''} onClick={() => setSave({ ...saveRef.current, twoP: true })}>2 players <small>Enzo too: Enter</small></button>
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
            <p className="jg-big">{result.score} of {result.max} points</p>
            {result.best && <p className="jg-best">New best for this stage!</p>}
            {result.opened && <p className="jg-opened">Stage {result.stage + 2} is open: {STAGES[result.stage + 1].name}</p>}
            <dl className="jg-grades">
              <div><dt>Perfect</dt><dd>{result.stats.perfect}</dd></div>
              <div><dt>Good</dt><dd>{result.stats.good}</dd></div>
              <div><dt>Stumbles</dt><dd>{result.stats.stumbles}</dd></div>
              <div><dt>Big leaps</dt><dd>{result.stats.leaps}</dd></div>
              <div><dt>Longest streak</dt><dd>{result.stats.bestStreak}</dd></div>
              {result.stage > 0 && <div><dt>Calls answered</dt><dd>{result.stats.calls}</dd></div>}
              {result.stage > 1 && <div><dt>Firecrackers scared</dt><dd>{result.stats.scares}</dd></div>}
            </dl>
            <p className="jg-small">{result.twoP ? 'Two players' : 'One player'} · timing {result.assist ? 'wide' : 'strict'} · best {save.stages[result.stage].best}</p>
            <div className="jg-row">
              {result.stage + 1 < save.unlocked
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

/** what a press on the beat says: the grade, which way it leaned and what it earned */
function hitText(e: { grade: 'perfect' | 'good'; off: number; gain: number }, perfect: string, good: string) {
  const l = e.grade === 'perfect' ? '' : lean(e.off);
  return `${e.grade === 'perfect' ? perfect : good}${l ? `, ${l}` : ''} +${e.gain}`;
}
/** the HUD for this frame, from the game */
function makeHud(g: JongGame): Hud {
  const c = g.next, h: Hud = { fills: g.fills, score: g.score, streak: g.streak, at: g.at, keys: [], prompt: '', order: '', side: g.pole().last ?? false, fire: false, on: true };
  if (g.phase === 'intro') { const n = COUNT_IN - 1 - Math.floor(Math.max(0, g.beatAt())); h.keys = [String(Math.max(1, n))]; h.prompt = 'Jump when the ring closes'; h.order = 'count'; }
  else if (g.phase === 'stand' || g.phase === 'stumble') {
    if (g.resting) h.order = 'wait'; // just answered: the jump is the next beat
    else if (g.order) { h.keys = ['E']; h.order = 'order'; h.fire = g.order.kind === 'fire'; h.prompt = g.order.kind === 'fire' ? 'Firecrackers! Shake them off' : 'The crowd calls: show off!'; }
    else if (c.kind === 'leap' && g.twoP) { h.keys = ['Space', 'Enter']; h.prompt = 'Big leap: both together'; }
    else { h.keys = ['Space']; h.prompt = c.kind === 'pluck' ? 'Grab the lettuce!' : c.kind === 'leap' ? 'Big leap!' : g.at < 2 ? 'Jump when the ring closes' : 'Jump!'; }
  } else if (g.phase === 'air') h.order = 'wait';
  else h.on = false;
  return h;
}
/** move the cue to the next pole and close its ring on the beat: every frame, straight onto the page, so it never lags the drum */
function drawCue(g: JongGame, sc: JongScene, cue: HTMLDivElement | null, ring: HTMLDivElement | null) {
  if (!cue || !ring) return;
  const c = sc.cue(g), b = g.beatAt(), k = b - Math.floor(b), { off } = g.nearest();
  cue.style.left = `${c.x * 100}%`; cue.style.top = `min(${c.y * 100}%, calc(100% - 185px))`; // a low pole: keep the words under it in the window
  ring.style.transform = `scale(${1.6 - 0.6 * k})`; ring.style.opacity = String(Math.min(1, k * 2.2));
  cue.classList.toggle('now', Math.abs(off) <= g.win && g.phase !== 'intro' && !g.resting); cue.classList.toggle('hit', Math.abs(off) <= g.perfect && g.phase !== 'intro');
}
