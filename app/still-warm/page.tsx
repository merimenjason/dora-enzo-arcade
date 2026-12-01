'use client';
// Still Warm: the page. Keys and mouse, the fixed 60 Hz loop, the instrument round the thermal picture (clock and dawn bar,
// temperature scale, crosshair reading, one short line beside Dora), the cards and the save. Rules in lib/still-warm-game.ts.
import { useCallback, useEffect, useRef, useState } from 'react';
import { H, RANGE, SAVE_KEY, STAGES, StillWarmGame, TPS, W, parseSave, record, type Ev, type Palette, type Pt, type Save } from '@/lib/still-warm-game';
import { PALETTES, scaleOf, type ThermalScene } from '@/lib/still-warm-scene';
import { StillWarmSound } from './sound';
import './still-warm.css';

type Screen = 'title' | 'play' | 'win' | 'lose' | 'album';
interface Box { x: number; y: number; w: number; h: number }
interface Hud { line: string; loud: boolean; temp: number; near: Box | null; warm: string; gone: Pt | null; below: boolean; box: Box | null; hint: Pt | null; hintWait: number; home: number; dawn: number; secs: number; jump: boolean }
const HALF: Record<string, [number, number]> = { tree: [30, 36], engine: [52, 26], lamp: [14, 30], log: [32, 21], stone: [23, 17] };
const KEYS: Record<string, [number, number]> = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const FACTS = ['Her big eyes drink in the dark. She will not hurry for anyone.', 'Climbs like a cat, loves fruit, and leaves the seeds wherever it goes.', 'No taller than a rabbit. When it is nervous it drums its feet.', 'Rattles its quills before it would ever use them.', 'They hunt, nap and argue as one family.', 'The best glider of any mammal: a hundred metres from one leap.', 'Dives for its dinner, and does not mind getting its ears wet.', 'Its scales hold no heat at all. It sleeps in its own armour.', 'Smells of warm popcorn, so the keepers always know it has been by.', 'Can walk down a tree head first. Thinks everything is a game.'];
const NAMES = ['Sunda slow loris', 'Common palm civet', 'Lesser mousedeer', 'Malayan porcupine', 'Small-clawed otters', 'Colugo', 'Fishing cat', 'Sunda pangolin', 'Binturong', 'Clouded leopard cub'];
const PALS: Palette[] = ['iron', 'white', 'sea'];
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const Stars = ({ n }: { n: number }) => <span className="sw-stars" aria-label={`${n} of 3 stars`}>{[0, 1, 2].map((i) => <i key={i} className={i < n ? 'on' : ''}>★</i>)}</span>;
const pos = (p: Pt) => ({ left: `${p.x / W * 100}%`, top: `${p.y / H * 100}%` });

export default function StillWarmPage() {
  const cv = useRef<HTMLCanvasElement>(null), scene = useRef<ThermalScene | null>(null), sound = useRef<StillWarmSound | null>(null), game = useRef<StillWarmGame | null>(null);
  const [ready, setReady] = useState(false), [failed, setFailed] = useState('');
  const [screen, setScreenS] = useState<Screen>('title'), scr = useRef<Screen>('title'), [paused, setPausedS] = useState(false), pausedR = useRef(false), [how, setHowS] = useState(false), howR = useRef(false), [intro, setIntroS] = useState(false), introR = useRef(false), [zoom, setZoom] = useState(-1);
  const [save, setSaveS] = useState<Save>(() => parseSave(null)), saveR = useRef(save), [hud, setHud] = useState<Hud | null>(null), [res, setRes] = useState<{ stars: number; secs: number; best: boolean; opened: boolean; fresh: boolean; wrong: number; hints: number; home: number; of: number } | null>(null);
  const held = useRef(new Set<string>()), act = useRef(false), ask = useRef(false), mouse = useRef<Pt | null>(null), route = useRef<Pt[]>([]), say = useRef<{ text: string; until: number } | null>(null), wrong = useRef(''), jumpAt = useRef(-1e9), plays = useRef(0), log = useRef<string[]>([]), manual = useRef(false), overAt = useRef(-1);
  const setScreen = (s: Screen) => { scr.current = s; setScreenS(s); };
  const still = () => { held.current.clear(); act.current = ask.current = false; mouse.current = null; route.current = []; };
  const setPaused = (p: boolean) => { pausedR.current = p; setPausedS(p); still(); if (p) sound.current?.suspend(); else sound.current?.resume(); };
  const setHow = (v: boolean) => { howR.current = v; setHowS(v); still(); };
  const setIntro = (v: boolean) => { introR.current = v; setIntroS(v); still(); };
  const setSave = (s: Save) => { saveR.current = s; setSaveS(s); scene.current?.palette(s.palette); try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* private window */ } };
  const mute = () => { const m = !saveR.current.muted; sound.current?.setMuted(m); setSave({ ...saveR.current, muted: m }); };
  const nextPal = () => setSave({ ...saveR.current, palette: PALS[(PALS.indexOf(saveR.current.palette) + 1) % 3] });
  const start = useCallback((n?: number) => {
    const s = saveR.current, i = n !== undefined && n < s.open ? n : s.stage; if (i !== s.stage) setSave({ ...s, stage: i }); game.current = new StillWarmGame({ stage: i, seed: 5 + plays.current++ * 3, assist: s.assist }); scene.current?.newNight(); say.current = null; log.current = []; overAt.current = -1; jumpAt.current = -1e9; setHud(null); setRes(null); setHow(false); setPaused(false); setIntro(i > 0); setScreen('play'); sound.current?.unlock(); (document.activeElement as HTMLElement | null)?.blur?.();
  }, []);
  const toTitle = useCallback(() => { game.current = null; setPaused(false); setIntro(false); setHow(false); setZoom(-1); setScreen('title'); }, []);

  const onEvent = useCallback((e: Ev, g: StillWarmGame) => {
    sound.current?.event(e, g.home); scene.current?.event(e, g); log.current.push(e.k === 'empty' ? `empty:${e.why}` : e.k); if (log.current.length > 300) log.current.shift();
    if (e.k === 'empty' && e.cost) jumpAt.current = performance.now(); const tell = (text: string, secs = 2) => { say.current = { text, until: g.t + secs * TPS }; }, one = g.stage.one, kind = (k?: string) => (g.stage.warmTrees && k === 'tree' ? 'No paw prints on this bark: nobody climbed it' : g.stage.cold && k === 'stone' ? 'Only a stone: the ground round it is not chilled' : '');
    wrong.current = e.k === 'empty' ? (e.cost ? `Nothing here, ${e.cost} seconds lost. ` : 'Nothing here. ') : e.k === 'scare' ? wrong.current : '';
    if (e.k === 'empty') tell((e.why === 'decoy' ? { engine: 'Only a warm engine: no prints end here', lamp: 'Only a lamp', compost: 'Only warm compost', generator: 'Only a warm generator', stone: 'Only a cold stone: the ground round it is not chilled' }[e.kind as string] ?? 'Nothing here' : e.why === 'left' ? 'A warm bed, but it went on. Follow the prints that lead away' : kind(e.kind) || 'Stone cold. Nothing here') + (e.cost ? `. ${e.cost} seconds lost` : ''), 2.6);
    else if (e.k === 'scare') tell(g.stage.one === 'clouded leopard cub' ? `${wrong.current}Your knock scared the cub nearby!` : `${wrong.current}Your knock scared one nearby!`, 2); else if (e.k === 'gathered') tell('Nobody left to find. Lead them to Enzo'); else if (e.k === 'nospot') tell('Walk up to a hiding place, then press Space'); else if (e.k === 'spent') tell('You have already emptied this one');
    else if (e.k === 'nohint') tell(e.why === 'running' ? 'Enzo: wait, it is still on the move' : `Enzo’s lamp needs ${e.secs} more seconds`); else if (e.k === 'hint') { if (e.cost) jumpAt.current = performance.now(); tell(g.following.length + g.home === g.animals.length ? 'Enzo: over here, Dora!' : `Enzo’s lamp: one is hiding here${e.cost ? `. Dawn came ${e.cost} seconds nearer` : ''}`, 3); }
    else if (e.k === 'slip') tell(`It wants to play! Coax it ${g.animals[0].slips > 1 ? 'twice' : 'once'} more`, 2.4); else if (e.k === 'follow') tell(one === 'otter' ? 'An otter follows Dora!' : `The ${one} follows Dora!`, 1.4); else if (e.k === 'move') tell(g.stage.glide ? 'One glides to another tree. Look where it lands' : g.animals[e.a].slips < (g.stage.slips ?? 0) && e.bolt ? 'Off it goes! Follow the new prints' : e.bolt ? 'It ran! Follow the new prints' : 'One has moved on and left new prints', 2);
    else if (e.k === 'home' && g.home < g.animals.length) tell(`${g.animals.length - g.home} more to find`, 2);
  }, []);

  useEffect(() => {
    try { const s = parseSave(localStorage.getItem(SAVE_KEY)); saveR.current = s; setSaveS(s); } catch { /* no storage */ }
    sound.current = new StillWarmSound(saveR.current.muted); let raf = 0, last = performance.now(), acc = 0, alive = true, hudAt = 0;
    const steer = (g: StillWarmGame): Pt => {
      let x = 0, y = 0; for (const k of held.current) { x += KEYS[k][0]; y += KEYS[k][1]; } if (x || y) { mouse.current = null; route.current = []; return { x: Math.sign(x), y: Math.sign(y) }; }
      const m = mouse.current; if (m && Math.hypot(m.x - g.x, m.y - g.y) > 10) { if (g.t % 12 === 0 || !route.current.length) route.current = g.path(g, m); }
      while (route.current.length && Math.hypot(route.current[0].x - g.x, route.current[0].y - g.y) < 3) route.current.shift(); const p = route.current[0]; if (!p) return { x: 0, y: 0 }; return { x: p.x - g.x, y: p.y - g.y };
    };
    const tick = (g: StillWarmGame) => { const d = steer(g), q = Math.hypot(d.x, d.y) || 1, a = act.current, h = ask.current; act.current = ask.current = false; for (const e of g.step({ x: d.x / q, y: d.y / q, act: a, hint: h })) onEvent(e, g); const s = g.near(); sound.current?.tick(s ? g.glow(s) : g.seen(g.x, g.y + 4, 10), g.dawn, !!g.stage.rain); };
    const frame = (now: number) => {
      if (!alive) return; const dt = Math.min(0.1, (now - last) / 1000); last = now; const g = game.current, sc = scene.current, playing = g && scr.current === 'play' && !pausedR.current && !introR.current && !howR.current;
      if (playing && !manual.current) { acc += dt; let n = 0; while (acc >= 1 / TPS && n++ < 8) { acc -= 1 / TPS; tick(g); } if (g.over && overAt.current < 0) overAt.current = now; } else acc = 0;
      if (g && scr.current === 'play' && g.over && overAt.current >= 0 && now - overAt.current > 2300) { const r = record(saveR.current, g); if (g.over === 'win') setSave(r.save); setRes({ stars: g.stars, secs: g.seconds, best: r.best, opened: r.opened, fresh: r.newAnimal, wrong: g.stats.wrong, hints: g.stats.hints, home: g.home, of: g.animals.length }); setScreen(g.over === 'win' ? 'win' : 'lose'); }
      if (sc) { const s = scr.current; if (g && s === 'play') sc.render(g, playing ? dt : 0); else sc.picture(howR.current || s === 'album' ? 'howto' : s === 'win' ? 'win' : s === 'lose' ? 'lose' : 'title', now / 1000, g && s === 'win' ? { who: g.stage.id, n: g.animals.length } : undefined); }
      if (g && scr.current === 'play' && now - hudAt > 30) {
        hudAt = now; const n = g.animals.some((a) => a.state === 'out') ? null : g.near(), sy = say.current && say.current.until > g.t ? say.current.text : '', b = g.box, [w, h] = n ? HALF[n.kind] ?? [29, 22] : [0, 0], box = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, w: b.x1 - b.x0, h: b.y1 - b.y0 };
        setHud({ line: g.over === 'win' ? 'All aboard!' : g.over ? 'The sun is up' : g.tip().startsWith('Still warm!') && (sy ?? '').endsWith('more to find') ? g.tip() : sy || g.tip() || g.goal(), loud: !!sy || !!g.tip(), temp: n ? g.tempAt(n.x, n.y) : 0, near: n && !g.over ? { x: n.x, y: n.y + 15 - h, w: w * 2, h: h * 2 } : null, warm: n?.decoy && n.kind !== 'stone' ? (n.kind === 'compost' ? 'compost' : n.kind) : '', gone: !n && !g.over && !g.animals.some((a) => a.state === 'out') ? (g.near(true) ?? null) : null, below: n ? n.y < 70 || (n.decoy && n.y < H - 60) || (g.y < n.y && n.y < H - 60) : false, box: g.following.length && !g.over ? box : null, hint: g.hint, hintWait: g.hintWait, home: g.home, dawn: g.dawn, secs: g.seconds, jump: now - jumpAt.current < 1200 });
      }
      raf = requestAnimationFrame(frame);
    };
    const flat = new URLSearchParams(location.search).has('flat');
    void import('@/lib/still-warm-scene').then((m) => m.ThermalScene.create(cv.current!, flat)).then((sc) => { if (!alive) return; scene.current = sc; sc.palette(saveR.current.palette); sc.still = matchMedia('(prefers-reduced-motion: reduce)').matches; setReady(true); }).catch((e: unknown) => { console.error(e); setFailed(String(e)); });
    raf = requestAnimationFrame(frame); const bl = () => { still(); if (scr.current === 'play' && !introR.current && !howR.current && game.current && !game.current.over) setPaused(true); }; window.addEventListener('blur', bl);
    return () => { alive = false; cancelAnimationFrame(raf); window.removeEventListener('blur', bl); scene.current?.dispose(); sound.current?.dispose(); };
  }, [onEvent]);

  const advance = useCallback(() => { const g = game.current!; if (scr.current === 'win' && g.stage.id + 1 < STAGES.length) start(g.stage.id + 1); else if (scr.current === 'win') { game.current = null; setScreen('album'); } else start(g.stage.id); }, [start]);
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const c = e.code, s = scr.current, el = e.target as HTMLElement; if (((c === 'Space' || c === 'Enter') && el.tagName === 'A') || (c === 'Enter' && el.tagName === 'BUTTON')) return; if (c === 'Space' || c.startsWith('Arrow') || c === 'Enter') e.preventDefault(); sound.current?.unlock(); if (e.repeat) return;
      if (c === 'KeyM') { mute(); return; } if (c === 'KeyC') { nextPal(); return; }
      if (howR.current) { if (c === 'Space' || c === 'Enter' || c === 'Escape') setHow(false); return; }
      if (s === 'title') { const v = saveR.current, d = KEYS[c]; if (c === 'Space' || c === 'Enter') { if (scene.current) start(); } else if (c === 'KeyT') setSave({ ...v, assist: !v.assist }); else if (d) setSave({ ...v, stage: Math.max(0, Math.min(v.open - 1, v.stage + d[0] + d[1] * 5)) }); return; }
      if (s === 'album') { if (c === 'Escape') setZoom((z) => { if (z < 0) toTitle(); return -1; }); else if (c === 'Space' || c === 'Enter') setZoom(-1); return; }
      if (s === 'win' || s === 'lose') { if (c === 'Space' || c === 'Enter') advance(); else if (c === 'KeyR') start(game.current!.stage.id); else if (c === 'Escape') toTitle(); return; }
      if (introR.current) { if (c === 'Space' || c === 'Enter') setIntro(false); else if (c === 'Escape') toTitle(); return; }
      if (c === 'Escape' || c === 'KeyP') { if (!game.current?.over) setPaused(!pausedR.current); return; } if (c === 'KeyR') { start(); return; } if (pausedR.current) return;
      if (KEYS[c]) held.current.add(c); else if (c === 'Space' || c === 'Enter') act.current = true; else if (c === 'KeyH') ask.current = true;
    };
    const up = (e: KeyboardEvent) => held.current.delete(e.code); window.addEventListener('keydown', down); window.addEventListener('keyup', up); return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [start, toTitle, advance]);
  useEffect(() => { (window as unknown as { __stillwarm: () => unknown }).__stillwarm = () => ({ screen: scr.current, paused: pausedR.current, how: howR.current, intro: introR.current, game: game.current, save: saveR.current, log: log.current, backend: scene.current?.backend, playing: scene.current?.playing, drawn: scene.current?.drawn, manual: (on: boolean) => { manual.current = on; }, step: (i: { x?: number; y?: number; act?: boolean; hint?: boolean }) => { const g = game.current!; for (const e of g.step(i)) onEvent(e, g); if (g.over && overAt.current < 0) overAt.current = performance.now(); } }); }, [onEvent]);

  const size = (b: Box) => ({ ...pos(b), width: `${b.w / W * 100}%`, height: `${b.h / H * 100}%` });
  const at = (e: React.PointerEvent): Pt => { const r = cv.current!.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
  const pDown = (e: React.PointerEvent) => { const g = game.current; sound.current?.unlock(); if (!g || scr.current !== 'play' || pausedR.current || introR.current || howR.current) return; const p = at(e), n = g.animals.some((a) => a.state === 'out') ? null : g.near(); if (n && Math.hypot(n.x - p.x, n.y - 6 - p.y) < 26) { act.current = true; return; } mouse.current = p; route.current = g.path(g, p); try { (e.target as Element).setPointerCapture(e.pointerId); } catch { /* synthetic */ } };
  const pMove = (e: React.PointerEvent) => { if (mouse.current) mouse.current = at(e); }, pUp = () => { mouse.current = null; };

  const st = STAGES[save.stage], gs = game.current?.stage ?? st, [lo, hi] = scaleOf(hud && screen === 'play' ? hud.dawn : 0), total = game.current?.animals.length ?? 1;
  const grad = `linear-gradient(to top, ${PALETTES[save.palette].stops.map(([p, c]) => `rgb(${c.join(',')}) ${Math.round(p * 100)}%`).join(', ')})`;
  const ended = game.current?.over;
  return (
    <main className="sw-shell" data-ready={ready ? 'true' : 'false'}>
      <div className="sw-unit">
        <div className="sw-top"><a className="sw-btn" href="/">‹ Arcade</a>
          {screen === 'play' && hud ? <><b className="sw-clock">{mmss(hud.secs)}</b><div className={`sw-dawn ${hud.jump || (gs.id === 1 && hud.secs < 7) ? 'jump' : ''}`} title="The ground warms until dawn"><i style={{ width: `${hud.dawn * 100}%` }} />{gs.stars.map((s, i) => <span key={s} className={hud.secs > s ? 'off' : ''} style={{ left: `${s / gs.dawn * 100}%` }}>{i ? '★★' : '★★★'}</span>)}<em>dawn {mmss(gs.dawn)}</em></div>
            <span className="sw-goal">Home <b>{hud.home}/{total}</b></span>
            <button className="sw-btn sw-lamp" onClick={() => { ask.current = true; }}>{hud.hintWait ? `Lamp ${hud.hintWait}s` : gs.id ? 'Lamp (H), costs 8s' : 'Lamp (H)'}</button><button className="sw-btn" onClick={() => setPaused(true)}>Pause (Esc)</button></>
            : <span className="sw-goal sw-grow" />}
          <button className="sw-btn sw-mute" onClick={mute}>{save.muted ? 'Sound off (M)' : 'Sound on (M)'}</button></div>
        <p className={`sw-line ${hud?.loud && screen === 'play' ? 'loud' : ''}`}>{screen === 'play' && hud && !intro && !paused && !how ? hud.line : 'NIGHT SAFARI · MANDAI · THERMAL UNIT 2'}</p>
        <div className="sw-view" onPointerDown={pDown} onPointerMove={pMove} onPointerUp={pUp} onPointerCancel={pUp}>
          <canvas ref={cv} className="sw-canvas" />
          {screen === 'play' && hud && !intro && !paused && !how && <div className="sw-hud">
            {hud.box && !ended && <div className="sw-box go" style={size(hud.box)}><span>Enzo</span></div>}
            {hud.near && <div className={`sw-box ${hud.below ? 'below' : ''} ${hud.warm ? 'warm' : ''}`} style={size(hud.near)}><b>{hud.warm || `${hud.temp.toFixed(0)}°`}</b></div>}
            {hud.gone && <span className="sw-gone" style={pos({ x: hud.gone.x, y: hud.gone.y + 4 })}>empty</span>}
            {hud.hint && <div className="sw-box ring" style={pos({ x: hud.hint.x, y: hud.hint.y - 2 })} />}
          </div>}
          {screen === 'title' && !how && <section className="sw-title"><div className="sw-panel sw-menu"><p className="sw-lead">4 a.m. at the Night Safari. <b>Follow the paw prints while they are still warm.</b></p>
            <div className="sw-stages" role="group" aria-label="Stage">{STAGES.map((s) => <button key={s.id} className={s.id === save.stage ? 'on' : ''} disabled={s.id >= save.open} title={s.id >= save.open ? `Finish stage ${s.id} to open` : s.place} onClick={() => setSave({ ...save, stage: s.id })}><b>{s.id + 1}</b><span>{s.id >= save.open ? `Opens after ${s.id}` : s.place}</span>{s.id < save.open && <Stars n={save.best[s.id].stars} />}</button>)}</div>
            <div className="sw-row"><button className="sw-go" disabled={!ready} onClick={() => start()}>{ready ? `Play stage ${save.stage + 1} (Space)` : failed ? 'Could not load' : 'Warming up…'}</button><button onClick={() => setScreen('album')}>Album {save.best.filter((b) => b.stars).length}/10</button><button onClick={() => setHow(true)}>How to play</button><button onClick={() => setSave({ ...save, assist: !save.assist })}>Help: {save.assist ? 'on' : 'off'} (T)</button></div></div></section>}
          {how && <section className="sw-over"><div className="sw-panel"><h2>How to play</h2><p><b>White and yellow</b> prints are just now. <b>Orange</b>, then <b>magenta</b>, then <b>purple</b> are older. Go where it gets brighter.</p><p>Toes point the way it went. Where the trail ends, <kbd>Space</kbd> coaxes out whatever is in the white brackets. Several can follow Dora at once. Lead them into the green box round Enzo.</p><p>Your camera only reads the ground inside the lit circle. At dawn the ground warms and the trails fade.</p><p>From stage 2 a bed may be warm but empty: newer prints lead away from it. A wrong knock costs 5 seconds and may scare one near it. Enzo’s lamp costs 8.</p><p className="sw-keys"><kbd>WASD</kbd> or arrows, or hold the mouse: walk · <kbd>Space</kbd> coax · <kbd>H</kbd> Enzo’s lamp · <kbd>R</kbd> restart · <kbd>C</kbd> colours · <kbd>Esc</kbd> pause</p><div className="sw-row"><button className="sw-go" onClick={() => setHow(false)}>Got it (Space)</button></div></div></section>}
          {screen === 'album' && <section className="sw-album"><div className="sw-head"><h2>Keeper’s album</h2><button onClick={toTitle}>Back (Esc)</button></div><div className="sw-plates">{STAGES.map((s) => (save.best[s.id].stars ? <button key={s.id} className="sw-plate" onClick={() => setZoom(s.id)}><img src={`/art/still-warm/album-${s.animal}.webp`} alt="" /><span>{NAMES[s.id]}</span></button> : <div key={s.id} className="sw-plate none"><em>?</em><span>{s.id < save.open ? `Find it in stage ${s.id + 1}` : `Stage ${s.id + 1}: opens after ${s.id}`}</span></div>))}</div>
            {zoom >= 0 && <button className="sw-zoom" onClick={() => setZoom(-1)}><img src={`/art/still-warm/album-${STAGES[zoom].animal}.webp`} alt="" /><span><b>{NAMES[zoom]}</b> {FACTS[zoom]}</span></button>}</section>}
          {screen === 'win' && res && <section className="sw-result"><div className="sw-panel"><h2>{res.of > 1 ? 'All home' : 'Safe home'}</h2><div className="sw-photo"><img src={`/art/still-warm/album-${gs.animal}.webp`} alt="" /></div><p>{res.fresh ? 'New in the album: ' : ''}<b>{NAMES[gs.id]}</b></p><p className="sw-big"><Stars n={res.stars} /> {mmss(res.secs)}{res.best ? ' · best yet' : ''}</p><p>{res.stars === 3 ? 'Every star.' : res.stars === 2 ? `Three stars under ${mmss(gs.stars[0])}.` : `Two stars under ${mmss(gs.stars[1])}.`}{gs.id === 9 ? ' Every animal is home before the sun.' : ''}</p><div className="sw-row">{gs.id + 1 < STAGES.length ? <button className="sw-go" onClick={advance}>Next: {STAGES[gs.id + 1].place} (Space)</button> : <button className="sw-go" onClick={advance}>See the album (Space)</button>}<button onClick={() => start(gs.id)}>Again (R)</button><button onClick={toTitle}>Stages (Esc)</button></div></div></section>}
          {screen === 'lose' && res && <section className="sw-result"><div className="sw-panel"><h2>The sun is up</h2><p>The ground is as warm as a paw now, and the trail has melted into it.</p><p>{res.home ? `${res.home} of ${res.of} came home. ` : ''}The day keepers will keep an eye out. Try again tomorrow night.</p><div className="sw-row"><button className="sw-go" onClick={advance}>Try again (Space)</button><button onClick={toTitle}>Stages (Esc)</button></div></div></section>}
          {screen === 'play' && intro && <section className="sw-over"><div className="sw-panel"><h2><small>Stage {gs.id + 1}</small> {gs.place}</h2><p>{gs.news}</p><p className="sw-dim">{total > 1 ? `${total} ${gs.many} to find` : `One ${gs.one} to find`}. Three stars under {mmss(gs.stars[0])}, two under {mmss(gs.stars[1])}.</p><div className="sw-row"><button className="sw-go" onClick={() => setIntro(false)}>Start (Space)</button><button onClick={toTitle}>Stages (Esc)</button></div></div></section>}
          {screen === 'play' && paused && !how && <section className="sw-over"><div className="sw-panel"><h2>Paused</h2><p>{gs.news}</p><div className="sw-row"><button className="sw-go" onClick={() => setPaused(false)}>Carry on (Esc)</button><button onClick={() => start()}>Restart (R)</button><button onClick={() => setHow(true)}>How to play</button><button onClick={toTitle}>Stages</button></div></div></section>}
        </div>
        <div className="sw-side"><b>{hi}°</b><div className="sw-scale" style={{ background: grad }}>{[0.82, 0.62, 0.42].map((v, i) => <i key={v} style={{ bottom: `${v * 100}%` }}>{['new', 'recent', 'old'][i]}</i>)}</div><b>{lo}°</b><button className="sw-btn" onClick={nextPal} title="Change the colours (C)">{PALETTES[save.palette].name}<br />(C)</button></div>
      </div>
    </main>
  );
}
