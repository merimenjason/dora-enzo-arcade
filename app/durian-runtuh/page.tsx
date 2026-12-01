'use client';
// Durian Runtuh: the page. Keys, the fixed 60 Hz loop, a small HUD (time, points against the stars, what the pile is worth,
// one line that says the next thing to do), the cards and the save. Rules in lib/durian-game.ts, drawing in durian-scene.ts.
import { useCallback, useEffect, useRef, useState } from 'react';
import { DurianGame, MAX_PILE, NIGHTS, SAVE_KEY, TPS, parseSave, payFor, record, type Ev, type Save } from '@/lib/durian-game';
import type { DurianScene, Tags } from '@/lib/durian-scene';
import { DurianSound } from './sound';
import './durian.css';

type Screen = 'start' | 'play' | 'results';
type Pop = { id: number; text: string; tone: 'gold' | 'bad' | 'info'; x: number; y: number };
interface Hud { left: number; score: number; pile: number; worth: number; tip: string; warn: boolean; tags: Tags; ready: boolean; giving: boolean }
const art = (n: string) => `/art/durian/${n}`;
const KEYS: Record<string, [number, number]> = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const NEWS: Record<string, string> = { durian: 'hud-durian.webp', gold: 'hud-gold.webp', mac: 'facemac.webp', boar: 'faceboar.webp', coco: 'hud-coconut.webp' };
const NEWS_OF = ['durian', 'mac', 'boar', 'coco', 'gold'];

/** the one thing to do next: each line goes away once it has been done */
function tipFor(g: DurianGame): { tip: string; warn: boolean } {
  const n = g.pile.length;
  if (g.over) return { tip: '', warn: false };
  if (g.giving) return { tip: 'Enzo is loading the pile', warn: false };
  if (g.t - g.fullT < 120) return { tip: `The pile is full at ${MAX_PILE}: take it to Enzo`, warn: true };
  if (g.boars.some((b) => b.state === 'warn' && Math.abs(b.z - g.z) < 1)) return { tip: 'A boar! Step off the red path', warn: true };
  const m = g.macs.find((x) => x.state === 'peek' || x.state === 'chase');
  if (m && n) return { tip: 'Space: throw a durian at the macaque', warn: true };
  const left = g.night.secs - g.t / TPS;
  if (n && left < 14) return { tip: 'Time is nearly up: take the pile to Enzo', warn: true };
  if (g.stats.caught === 0) return { tip: 'Stand on a ring to catch the durian on your head', warn: false };
  if (g.boars.some((b) => b.state === 'warn')) return { tip: 'A boar is coming: keep off the red path', warn: false };
  if (g.drops.some((d) => d.kind === 'coconut') && g.t < 14 * TPS) return { tip: 'Red ring: a coconut. Keep out of it', warn: true };
  if (g.drops.some((d) => d.kind === 'gold')) return { tip: 'Golden ring: a Musang King, worth three', warn: false };
  if (n === MAX_PILE) return { tip: `The pile is full at ${MAX_PILE}: take it to Enzo`, warn: false };
  if (g.stats.trips === 0) return n < 3 ? { tip: `Catch ${3 - n} more: a taller pile pays much more`, warn: false } : { tip: `Take it to the blue ring, or keep going: ${n} pays ${payFor(n)}, ${n + 2} pays ${payFor(n + 2)}`, warn: false };
  if (g.night.id < 2 && g.stats.best < 6 && n >= 3) return { tip: `${n} pays ${payFor(n)}. ${n + 3} pays ${payFor(n + 3)}. Dare to go taller?`, warn: false };
  return { tip: '', warn: false };
}

export default function DurianPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null), sceneRef = useRef<DurianScene | null>(null), soundRef = useRef<DurianSound | null>(null), gameRef = useRef<DurianGame | null>(null), demoRef = useRef(new DurianGame({ seed: 3 }));
  const [ready, setReady] = useState(false), [failed, setFailed] = useState('');
  const [screen, setScreenS] = useState<Screen>('start'), screenRef = useRef<Screen>('start'), [intro, setIntroS] = useState(false), introRef = useRef(false), [paused, setPausedS] = useState(false), pausedRef = useRef(false);
  const [save, setSaveS] = useState<Save>(() => parseSave(null)), saveRef = useRef(save), [hud, setHud] = useState<Hud | null>(null), [pops, setPops] = useState<Pop[]>([]);
  const [result, setResult] = useState<{ score: number; stars: number; night: number; best: boolean; opened: boolean; left: number; stats: DurianGame['stats'] } | null>(null);
  const held = useRef(new Set<string>()), act = useRef(false), ids = useRef(0), overT = useRef(-1), plays = useRef(0), log = useRef<string[]>([]), manual = useRef(false);
  const setScreen = (s: Screen) => { screenRef.current = s; setScreenS(s); };
  const setIntro = (v: boolean) => { introRef.current = v; setIntroS(v); held.current.clear(); act.current = false; };
  const setPaused = (p: boolean) => { pausedRef.current = p; setPausedS(p); held.current.clear(); if (p) soundRef.current?.suspend(); else soundRef.current?.resume(); };
  const setSave = (s: Save) => { saveRef.current = s; setSaveS(s); try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* private window */ } };
  const mute = () => { const m = !saveRef.current.muted; soundRef.current?.setMuted(m); setSave({ ...saveRef.current, muted: m }); };
  const pop = (text: string, tone: Pop['tone'], at: [number, number]) => { const id = ++ids.current; setPops((p) => [...p.slice(-3), { id, text, tone, x: at[0], y: at[1] }]); setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 1300); };
  const start = useCallback((night?: number, card = false) => {
    const s = saveRef.current, n = night !== undefined && night < s.open ? night : s.night; if (n !== s.night) setSave({ ...s, night: n });
    gameRef.current = new DurianGame({ seed: 11 + n * 17 + plays.current++ * 5, night: n, assist: s.assist }); sceneRef.current?.newNight(); overT.current = -1; act.current = false; log.current = []; setPops([]); setResult(null); setPaused(false); setIntro(card); setScreen('play'); soundRef.current?.unlock();
    (document.activeElement as HTMLElement | null)?.blur?.();
  }, []);
  const toStart = useCallback(() => { setIntro(false); gameRef.current = null; sceneRef.current?.newNight(); setPaused(false); setScreen('start'); }, []);

  const onEvent = useCallback((e: Ev, g: DurianGame) => {
    soundRef.current?.event(e); sceneRef.current?.event(e, g); log.current.push(e.k); if (log.current.length > 200) log.current.shift();
    const t = sceneRef.current?.tags(g); if (!t) return;
    if (e.k === 'paid') pop(`+${e.pts}`, 'gold', t.lorry);
    else if (e.k === 'catch' && e.gold) pop('Musang King! Counts as 3', 'gold', t.dora);
    else if (e.k === 'steal') pop('Stolen!', 'bad', t.dora);
    else if (e.k === 'bonk') pop(e.lost ? `Bonk! Lost ${e.lost}` : 'Bonk!', 'bad', t.dora);
    else if (e.k === 'hit') pop(`Got it! +${e.pts}`, 'gold', [t.dora[0], t.dora[1] - 0.06]);
    else if (e.k === 'empty') pop('No durian to throw', 'info', t.dora);
    else if (e.k === 'notarget') pop('Nothing to throw at', 'info', t.dora);
  }, []);

  useEffect(() => {
    try { const s = parseSave(localStorage.getItem(SAVE_KEY)); saveRef.current = s; setSaveS(s); } catch { /* no storage */ }
    soundRef.current = new DurianSound(saveRef.current.muted); let raf = 0, last = performance.now(), acc = 0, alive = true, hudAt = 0;
    const frame = (now: number) => {
      if (!alive) return; const dt = Math.min(0.1, (now - last) / 1000); last = now; const g = gameRef.current, sc = sceneRef.current;
      if (g && screenRef.current !== 'start' && !pausedRef.current && !introRef.current && !manual.current) {
        acc += dt; let n = 0;
        while (acc >= 1 / TPS && n++ < 8) {
          acc -= 1 / TPS; let x = 0, z = 0; for (const k of held.current) { x += KEYS[k][0]; z += KEYS[k][1]; }
          const a = act.current; act.current = false; for (const e of g.step({ x: Math.sign(x), z: Math.sign(z), act: a })) onEvent(e, g); soundRef.current?.tick(); if (g.over && overT.current < 0) overT.current = now;
        }
        if (g.over && screenRef.current === 'play' && now - overT.current > 1700) { const r = record(saveRef.current, g); setSave(r.save); setResult({ score: g.score, stars: g.stars, night: g.night.id, best: r.best, opened: r.opened, left: g.pile.length, stats: { ...g.stats } }); setScreen('results'); }
      } else acc = 0;
      if (sc) sc.render(g ?? demoRef.current, pausedRef.current ? 0 : dt);
      if (sc && g && screenRef.current === 'play' && now - hudAt > 33) { hudAt = now; const t = tipFor(g); setHud({ left: g.secondsLeft, score: g.score, pile: g.pile.length, worth: payFor(g.weight), tip: t.tip, warn: t.warn, tags: sc.tags(g), ready: g.pile.length >= 3 && !g.giving && !g.atLorry, giving: !!g.giving }); }
      raf = requestAnimationFrame(frame);
    };
    void import('@/lib/durian-scene').then((m) => m.DurianScene.create(canvasRef.current!)).then((sc) => { if (!alive) { sc.dispose(); return; } sceneRef.current = sc; setReady(true); }).catch((e: unknown) => { console.error(e); setFailed(String(e)); });
    raf = requestAnimationFrame(frame); const rs = () => sceneRef.current?.resize(), bl = () => { held.current.clear(); if (screenRef.current === 'play' && !introRef.current && gameRef.current && !gameRef.current.over) setPaused(true); };
    window.addEventListener('resize', rs); window.addEventListener('blur', bl);
    return () => { alive = false; cancelAnimationFrame(raf); window.removeEventListener('resize', rs); window.removeEventListener('blur', bl); sceneRef.current?.dispose(); soundRef.current?.dispose(); };
  }, [onEvent]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const c = e.code, scr = screenRef.current; if (c === 'Space' || c.startsWith('Arrow') || c === 'Enter') e.preventDefault(); soundRef.current?.unlock(); if (e.repeat) return;
      if (c === 'KeyM') { mute(); return; }
      if (scr === 'start') {
        const s = saveRef.current, d = KEYS[c]; if (c === 'Space' || c === 'Enter') { if (sceneRef.current) start(); } else if (c === 'KeyT') setSave({ ...s, assist: !s.assist }); else if (d) setSave({ ...s, night: Math.max(0, Math.min(s.open - 1, s.night + d[0] + d[1])) }); return;
      }
      if (scr === 'results') { const g = gameRef.current!; if (c === 'Space' || c === 'Enter') { if (g.stars && g.night.id + 1 < saveRef.current.open) start(g.night.id + 1, true); else start(g.night.id); } else if (c === 'KeyR') start(g.night.id); else if (c === 'Escape') toStart(); return; }
      if (introRef.current) { if (c === 'Space' || c === 'Enter') setIntro(false); else if (c === 'Escape') toStart(); return; }
      if (c === 'Escape' || c === 'KeyP') { if (!gameRef.current?.over) setPaused(!pausedRef.current); return; } if (c === 'KeyR') { start(); return; } if (pausedRef.current) return;
      if (KEYS[c]) held.current.add(c); else if (c === 'Space') act.current = true;
    };
    const up = (e: KeyboardEvent) => held.current.delete(e.code); window.addEventListener('keydown', down); window.addEventListener('keyup', up); return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [start, toStart]);

  useEffect(() => { (window as unknown as { __durian: () => unknown }).__durian = () => ({ screen: screenRef.current, paused: pausedRef.current, game: gameRef.current, save: saveRef.current, log: log.current, backend: sceneRef.current?.backend, clips: sceneRef.current?.clips(), playing: sceneRef.current?.playing(), counts: sceneRef.current?.counts(), manual: (on: boolean) => { manual.current = on; }, step: (x: number, z: number, a = false) => { const g = gameRef.current!; for (const e of g.step({ x, z, act: a })) onEvent(e, g); if (g.over && overT.current < 0) overT.current = performance.now(); } }); }, [onEvent]);

  const night = NIGHTS[save.night], gn = gameRef.current?.night ?? night, pct = (v: number) => `${Math.min(100, v / gn.stars[2] * 100)}%`;
  return (
    <main className="dr-shell" data-ready={ready ? 'true' : 'false'}>
      <canvas ref={canvasRef} className="dr-canvas" /><a className="dr-home" href="/">‹ Arcade</a><button className="dr-mute" onClick={mute}>{save.muted ? 'Sound off (M)' : 'Sound on (M)'}</button>
      {screen === 'play' && hud && !intro && <div className="dr-hud">
        <div className="dr-top"><div className={`dr-time ${hud.left <= 10 ? 'low' : ''}`}>{hud.left}</div>
          <div className="dr-score"><b>{hud.score}</b><div className="dr-bar"><i style={{ width: pct(hud.score) }} />{gn.stars.map((s) => <img key={s} src={art('fx-star.webp')} alt="" className={hud.score >= s ? 'on' : ''} style={{ left: pct(s) }} />)}</div></div></div>
        {hud.pile > 0 && !paused && !hud.giving && !pops.some((q) => Math.abs(q.x - hud.tags.dora[0]) < 0.16) && <div className="dr-worth" style={{ left: `${Math.min(89, Math.max(11, hud.tags.dora[0] * 100))}%`, top: `${Math.max(24, hud.tags.dora[1] * 100)}%` }}><b>Worth {hud.worth}</b><small>{hud.pile}/{MAX_PILE}</small></div>}
        {hud.ready && !paused && !hud.giving && <div className="dr-bring" style={{ left: `${Math.max(9, hud.tags.lorry[0] * 100)}%`, top: `${Math.max(16, hud.tags.lorry[1] * 100)}%` }}>Bring it here ▼</div>}
        {hud.tags.target && hud.pile > 0 && !paused && <div className="dr-aim" style={{ left: `${Math.min(95, Math.max(5, hud.tags.target[0] * 100))}%`, top: `${hud.tags.target[1] * 100}%` }}><kbd>Space</kbd></div>}
        {hud.tip && !paused && <div className={`dr-tip ${hud.warn ? 'warn' : ''}`}><p>{hud.tip}</p></div>}
        {pops.map((p, i) => <p key={p.id} className={`dr-pop ${p.tone}`} style={{ left: `${Math.min(88, Math.max(12, p.x * 100))}%`, top: `${Math.max(29 + i * 7, p.y * 100 - (pops.length - 1 - i) * 7)}%` }}>{p.text}</p>)}
      </div>}
      {screen === 'start' && <section className="dr-card"><img className="dr-cardart" src={art('start.webp')} alt="" />
        <div className="dr-panel dr-panel-start"><h1>Durian Runtuh</h1><p>Durians are falling on Pulau Ubin. Catch them on Dora&rsquo;s head, and carry the pile to Enzo. <b>The taller the pile, the more each one pays.</b></p>
          <div className="dr-keys"><span><kbd>WASD</kbd> or arrows: run</span><span><kbd>Space</kbd>: throw</span><span><kbd>Esc</kbd>: pause</span></div>
          <div className="dr-nights" role="group" aria-label="Night">{NIGHTS.map((n) => <button key={n.id} className={n.id === save.night ? 'on' : ''} disabled={n.id >= save.open} onClick={() => setSave({ ...save, night: n.id })}><span>{n.id + 1}. {n.name}</span><small>{n.id >= save.open ? `Earn a star on night ${n.id} to open` : save.best[n.id].stars ? `${'★'.repeat(save.best[n.id].stars)} best ${save.best[n.id].score}` : 'New'}</small></button>)}</div>
          <div className="dr-news"><img src={art(NEWS[NEWS_OF[save.night]])} alt="" /><p>{night.news} Stars at {night.stars.join(', ')}.</p></div>
          <div className="dr-row"><button className="dr-go" disabled={!ready} onClick={() => start()}>{ready ? 'Play (Space)' : failed ? 'Could not start 3D' : 'Loading…'}</button><button onClick={() => setSave({ ...save, assist: !save.assist })}>Help: {save.assist ? 'on' : 'off'} (T)</button></div></div></section>}
      {screen === 'results' && result && <section className="dr-card"><img className="dr-cardart" src={art(result.stars ? 'results.webp' : 'nostar.webp')} alt="" />
        <div className="dr-panel dr-panel-results"><h2>{result.stars === 3 ? 'Durian king!' : result.stars ? 'Shiok!' : result.score >= NIGHTS[result.night].stars[0] * 0.75 ? 'So close' : result.score ? 'Not yet' : 'Too late!'}</h2><p>Night {result.night + 1}: {NIGHTS[result.night].name}</p>
          <p className="dr-stars">{[0, 1, 2].map((i) => <img key={i} className={i < result.stars ? 'on' : ''} src={art('fx-star.webp')} alt="" />)}</p><p className="dr-big">{result.score}</p>{result.best && <p className="dr-best">New best!</p>}
          {result.stars === 0 ? <p>One star needs {NIGHTS[result.night].stars[0]}. Try taking bigger piles: five pays {payFor(5)}, ten pays {payFor(10)}.</p> : result.stars < 3 ? <p>Next star at {NIGHTS[result.night].stars[result.stars]}.</p> : null}
          {result.left > 0 && <p>{result.left === 1 ? 'One durian was' : `${result.left} durians were`} still on Dora&rsquo;s head: take the pile to Enzo before the time runs out.</p>}
          <p>Tallest pile {result.stats.best} · caught {result.stats.caught} · stolen {result.stats.stolen} · bumped {result.stats.bonks}</p>
          <div className="dr-row">{result.stars > 0 && result.night + 1 < NIGHTS.length ? <><button className="dr-go" onClick={() => start(result.night + 1, true)}>Next night (Space)</button><button onClick={() => start(result.night)}>Again (R)</button></> : <button className="dr-go" onClick={() => start(result.night)}>Again (Space)</button>}<button onClick={toStart}>Nights (Esc)</button></div></div></section>}
      {screen === 'play' && intro && <section className="dr-pause dr-intro"><div className="dr-panel"><h2>Night {gn.id + 1}: {gn.name}</h2><div className="dr-news"><img src={art(NEWS[NEWS_OF[gn.id]])} alt="" /><p>{gn.news}</p></div><p>Stars at {gn.stars.join(', ')}.</p><div className="dr-row"><button className="dr-go" onClick={() => setIntro(false)}>Start (Space)</button><button onClick={toStart}>Nights (Esc)</button></div></div></section>}
      {screen === 'play' && paused && <section className="dr-pause"><div className="dr-panel"><h2>Paused</h2><p>The durians can wait.</p><div className="dr-row"><button className="dr-go" onClick={() => setPaused(false)}>Carry on (Esc)</button><button onClick={() => start()}>Restart (R)</button><button onClick={toStart}>Nights</button></div></div></section>}
    </main>
  );
}
