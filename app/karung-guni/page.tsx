'use client';
// Karung Guni (game 136): the page. PROTOTYPE: placeholder shapes only, so the owner can judge stacking and the ride
// lean before anything is painted. Fixed side-on camera on a 1280×800 Canvas 2D stage scaled to the window: the HDB
// block on the left, the tricycle cart at its foot on the right, the tilt arc right above the pile. The goal line,
// HUD, haggle buttons and every card are DOM over the canvas. Rules: lib/karung-guni-game.ts. Docs: docs/karung-guni.md.
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ITEMS, NEIGHBOURS, MOOD_NAME, STAGE_DEFS, SLOTS, SLIDE_TICKS, TPS, SAVE_KEY,
  newGame, stageDef, setX, move, drop, offer, noThanks, house, dismiss, step, needle, baseTilt, preview, tiltOf, telegraph,
  redAt, amberAt, zoneOf, warnTicks, offerPrice, canAfford, canDropAt, landY, goalLine, parseSave, freshSave, record, KINDS,
  type Game, type Save, type OfferKind, type Placed,
} from '@/lib/karung-guni-game';
import { GuniSound } from './sound';
import './karung-guni.css';

const W = 1280, H = 800;
const SLOT_W = 64, ROW_H = 36, TRAY_CX = 1020, TRAY_Y = 600, GROUND = 690, ENZO_X = 800;
const TRAY_X = TRAY_CX - (SLOTS / 2) * SLOT_W;
const ROAD_SPEED = 1.6;     // px per tick that signs and road marks scroll by
type Screen = 'menu' | 'play';

const lumOf = (hex: string) => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
/** money as the cards show it: a loss reads −$3, not $-3 */
const money = (n: number) => (n < 0 ? `−$${-n}` : `$${n}`);
const floorOf = (unit: string) => { const m = unit.match(/#(\d+)-/); return m ? +m[1] : 3; };

export default function KarungGuniPage() {
  const gRef = useRef<Game | null>(null);
  const saveRef = useRef<Save>(freshSave());
  const sndRef = useRef<GuniSound | null>(null);
  const cvRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const keys = useRef({ left: false, right: false });
  const pausedRef = useRef(false), screenRef = useRef<Screen>('menu');
  const seenRef = useRef({ log: 0, warnE: null as unknown, recorded: false, rain: false });
  const fixedSeed = useRef<number | null>(null);
  const [ready, setReady] = useState(false);
  const [screen, setScreenState] = useState<Screen>('menu');
  const [paused, setPausedState] = useState(false);
  const [save, setSaveState] = useState<Save>(freshSave());
  const [scale, setScale] = useState(1);
  const [, setVer] = useState(0);
  const bump = useCallback(() => setVer((v) => v + 1), []);
  const setScreen = useCallback((s: Screen) => { screenRef.current = s; setScreenState(s); }, []);
  const setPaused = useCallback((p: boolean) => { pausedRef.current = p; setPausedState(p); }, []);
  const setSave = useCallback((sv: Save) => { saveRef.current = sv; setSaveState(sv); try { localStorage.setItem(SAVE_KEY, JSON.stringify(sv)); } catch { /* private mode */ } }, []);
  const snd = (n: Parameters<GuniSound['play']>[0]) => sndRef.current?.play(n);

  const start = useCallback((n: number) => {
    const seed = fixedSeed.current ?? ((Math.random() * 2 ** 31) >>> 0);
    gRef.current = newGame(n, { seed, assist: saveRef.current.assist });
    seenRef.current = { log: 0, warnE: null, recorded: false, rain: false };
    keys.current = { left: false, right: false };
    setPaused(false); setScreen('play'); bump();
  }, [bump, setPaused, setScreen]);

  /** a finished stage goes into the save at once (and the loop catches results that come from the ride) */
  const recordResult = useCallback(() => {
    const g = gRef.current; if (!g?.result || seenRef.current.recorded) return;
    seenRef.current.recorded = true; setSave(record(saveRef.current, g)); sndRef.current?.play(g.result.cleared ? 'win' : 'lose');
  }, [setSave]);

  // ---------------------------------------------------------------- actions (shared by keys, mouse and buttons)
  const act = {
    move: (dx: number) => { const g = gRef.current; if (g && !pausedRef.current && move(g, dx)) { snd('move'); bump(); } },
    drop: () => {
      const g = gRef.current; if (!g || pausedRef.current) return;
      const r = drop(g); if (!r) return;
      snd(r === 'placed' ? 'drop' : r === 'slid' ? 'slide' : r === 'broke' ? 'break' : 'frown'); recordResult(); bump();
    },
    offer: (k: OfferKind) => {
      const g = gRef.current; if (!g || pausedRef.current) return;
      const r = offer(g, k); if (!r) return;
      snd(r.kind === 'accept' ? 'coin' : r.kind === 'shut' ? 'gate' : 'frown'); recordResult(); bump();
    },
    noThanks: () => { const g = gRef.current; if (g && !pausedRef.current && noThanks(g)) { snd('click'); recordResult(); bump(); } },
    dismiss: () => { const g = gRef.current; if (g && !pausedRef.current && g.card && g.card.kind !== 'result' && dismiss(g)) { snd('click'); bump(); } },
    restart: () => { const g = gRef.current; if (g) { start(g.stage); snd('click'); } },
    next: () => { const g = gRef.current; if (!g) return; if (g.stage < STAGE_DEFS.length) start(g.stage + 1); else setScreen('menu'); snd('click'); },
    pause: (p?: boolean) => { if (screenRef.current !== 'play' || !gRef.current) return; setPaused(p ?? !pausedRef.current); keys.current = { left: false, right: false }; snd('click'); },
    mute: () => { setSave({ ...saveRef.current, sound: !saveRef.current.sound }); sndRef.current?.wake(); },
    assist: () => { const sv = { ...saveRef.current, assist: !saveRef.current.assist }; setSave(sv); if (gRef.current) gRef.current.assist = sv.assist; bump(); },
    menu: () => { setPaused(false); setScreen('menu'); keys.current = { left: false, right: false }; },
  };
  const actRef = useRef(act); actRef.current = act;

  // ---------------------------------------------------------------- load, loop, input
  useEffect(() => {
    let raw: string | null = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch { /* none */ }
    const sv = parseSave(raw); saveRef.current = sv; setSaveState(sv);
    const q = new URLSearchParams(location.search).get('seed'); if (q && /^\d+$/.test(q)) fixedSeed.current = +q;
    sndRef.current = new GuniSound(() => saveRef.current.sound);
    const fit = () => { const w = wrapRef.current?.clientWidth ?? W; setScale(Math.max(0.3, Math.min(w / W, (window.innerHeight - 80) / H))); };
    fit(); window.addEventListener('resize', fit);
    (window as unknown as { __guni: () => unknown }).__guni = () => {
      const g = gRef.current, tg = g ? telegraph(g) : null, h = g ? house(g) : null;
      return {
        screen: screenRef.current, paused: pausedRef.current, sound: saveRef.current.sound, assist: saveRef.current.assist, save: saveRef.current,
        stage: g?.stage ?? null, phase: g?.phase ?? null, card: g?.card ?? null, hand: g?.hand ?? null, wallet: g?.wallet ?? null,
        pile: g?.pile.map((p) => ({ id: p.id, x: p.x, y: p.y })) ?? [], lost: g?.lost ?? [], slips: g?.slips ?? 0, sliding: !!g?.sliding,
        needle: g ? needle(g) : 0, preview: g && g.hand && g.phase === 'stack' ? preview(g) : null, canDrop: g && g.hand ? canDropAt(g, g.hand.x) : false, base: g ? baseTilt(g) : 0, zone: g ? zoneOf(g, needle(g)) : 'green', red: g ? redAt(g) : 1,
        house: h ? { who: h.who, item: h.item, mood: h.mood, frowns: h.frowns, counter: h.counter } : null, hi: g?.hi ?? 0,
        ride: g?.ride ? { t: g.ride.t, len: g.ride.len, lean: g.ride.lean, push: g.ride.push, wet: g.ride.wet, short: g.ride.short } : null,
        telegraph: tg ? { kind: tg.e.kind, dir: tg.e.dir, level: tg.level, inT: tg.inT, active: tg.active } : null,
        log: g?.log.slice(-6) ?? [], result: g?.result ?? null, goal: g ? goalLine(g) : '', g,
      };
    };
    setReady(true);
    const onBlur = () => { keys.current = { left: false, right: false }; };
    window.addEventListener('blur', onBlur);
    return () => { window.removeEventListener('resize', fit); window.removeEventListener('blur', onBlur); };
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const a = actRef.current, g = gRef.current, k = e.key;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if ([' ', 'ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(k)) e.preventDefault();
      sndRef.current?.wake();
      if (k === 'm' || k === 'M') { a.mute(); return; }
      if (screenRef.current === 'menu') {
        if (/^[1-6]$/.test(k)) start(+k);
        else if ((k === 'Enter' || k === ' ') && gRef.current && !gRef.current.result) setScreen('play');
        else if (k === 'Enter' || k === ' ') start(1);
        return;
      }
      if (!g) return;
      if (e.repeat && !['ArrowLeft', 'ArrowRight', 'a', 'A', 'd', 'D'].includes(k)) return;
      if (k === 'p' || k === 'P' || k === 'Escape') { a.pause(); return; }
      if (k === 'l' || k === 'L') { a.menu(); return; }
      if (k === 'r' || k === 'R') { a.restart(); return; }
      if (pausedRef.current) { if (k === 'Enter' || k === ' ') a.pause(false); return; }
      const left = k === 'ArrowLeft' || k === 'a' || k === 'A', right = k === 'ArrowRight' || k === 'd' || k === 'D';
      if (left) keys.current.left = true;
      if (right) keys.current.right = true;
      // a held key repeats: only moving the item may repeat; drops, offers and card buttons need a fresh press
      if (e.repeat && !((left || right) && g.phase === 'stack' && !g.card)) return;
      if (g.card) {
        // the result card: Enter is its main button; Space does nothing, so a tap after the last drop can't wipe it
        if (g.card.kind === 'result') { if (k === 'Enter') { if (g.result?.cleared && g.stage < STAGE_DEFS.length) a.next(); else a.restart(); } }
        else if (k === 'Enter' || k === ' ') a.dismiss();
        return;
      }
      if (g.phase === 'stack') {
        if (left) a.move(-1);
        if (right) a.move(1);
        if (k === ' ' || k === 'ArrowDown' || k === 'Enter') a.drop();
      } else if (g.phase === 'gate') {
        if (k === '1') a.offer('cheeky'); if (k === '2') a.offer('fair'); if (k === '3') a.offer('full'); if (k === '4' || k === 'n' || k === 'N') a.noThanks();
      }
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.current.left = false;
      if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.current.right = false;
    };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [start, setScreen]);

  // the fixed-timestep loop: 60 ticks a second, no ticks while paused or in the menu, then draw
  useEffect(() => {
    let raf = 0, last = performance.now(), acc = 0, sig = '';
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const g = gRef.current, dt = Math.min(100, now - last); last = now;
      if (g && !pausedRef.current && screenRef.current === 'play') {
        acc += dt; let n = 0;
        while (acc >= 1000 / TPS && n++ < 6) {
          acc -= 1000 / TPS;
          const lean = g.phase === 'ride' ? (keys.current.right ? 1 : 0) - (keys.current.left ? 1 : 0) : 0;
          step(g, lean);
          const tg = telegraph(g);
          if (tg && tg.e !== seenRef.current.warnE) { seenRef.current.warnE = tg.e; snd('warn'); }
          if (tg?.active && tg.inT === 0 && g.ride && g.ride.t === tg.e.at) snd('bump');
        }
      } else acc = 0;
      if (g) {
        // sounds for what the engine logged
        for (let i = seenRef.current.log; i < g.log.length; i++) {
          const e = g.log[i];
          if (e.kind === 'fall') snd(/broke/.test(e.text) ? 'break' : 'fall');
          if (e.kind === 'rain') snd('rain');
        }
        seenRef.current.log = g.log.length;
        recordResult();
        const tg = telegraph(g);
        const s = [g.phase, g.card?.kind, g.log.length, g.hand?.x, g.hand?.id, g.wallet, pausedRef.current, g.ride ? Math.floor(g.ride.t / 6) : -1, tg ? `${tg.e.at}:${Math.ceil(tg.inT / 6)}` : '', g.ride?.lean, g.sliding ? 1 : 0].join('|');
        if (s !== sig) { sig = s; setVer((v) => v + 1); }
      }
      const cv = cvRef.current; if (cv) draw(cv, g, screenRef.current, saveRef.current);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [recordResult]); // eslint-disable-line react-hooks/exhaustive-deps

  // mouse: hover moves the hanging item, a click drops it
  const toStage = (e: React.MouseEvent) => { const r = cvRef.current!.getBoundingClientRect(); return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) }; };
  const onMove = (e: React.MouseEvent) => {
    const g = gRef.current; if (!g || g.phase !== 'stack' || !g.hand || g.card || pausedRef.current) return;
    const { x } = toStage(e); if (x < TRAY_X - 140 || x > TRAY_X + SLOTS * SLOT_W + 140) return;
    const w = ITEMS[g.hand.id].w, nx = Math.round((x - TRAY_X) / SLOT_W - w / 2);
    if (setX(g, nx)) { snd('move'); bump(); }
  };
  const onClick = (e: React.MouseEvent) => { sndRef.current?.wake(); const g = gRef.current; if (!g || g.phase !== 'stack' || g.card || pausedRef.current) return; onMove(e); act.drop(); };
  const blurAfter = (f: () => void) => (e: React.MouseEvent<HTMLButtonElement>) => { sndRef.current?.wake(); f(); e.currentTarget.blur(); };

  // ---------------------------------------------------------------- HUD
  const g = gRef.current;
  const d = g ? stageDef(g.stage) : null;
  const h = g ? house(g) : null;
  const tg = g ? telegraph(g) : null;
  const recent = g?.log.at(-1);
  const showRecent = g && recent && g.tick - recent.tick < 4 * TPS && ['fall', 'rain', 'bought', 'tooTall', 'notTop', 'arrive', 'noThanks', 'rideStart'].includes(recent.kind);
  const res = g?.result;
  const name = (id: string) => ITEMS[id].name;

  return (
    <main className="kg-root" data-ready={ready ? 'true' : 'false'}>
      <div className="kg-head">
        <Link className="kg-back" href="/">← Arcade</Link>
        <h1>Karung Guni</h1>
        <span className="kg-tagline">Prototype · placeholder art · judge the stacking and the lean</span>
      </div>
      <div className="kg-wrap" ref={wrapRef}>
        <div className="kg-frame" style={{ width: W * scale, height: H * scale }}>
          <div className="kg-stage" style={{ transform: `scale(${scale})` }}>
            <canvas ref={cvRef} width={W} height={H} className="kg-canvas" onMouseMove={onMove} onClick={onClick} aria-label="The cart and the pile" />
            {screen === 'play' && g && d && <>
              <div className="kg-goal" role="status"><b>Stage {d.n}</b> {goalLine(g)}</div>
              {tg && <div className={'kg-warn' + (tg.active ? ' kg-warn-on' : '')} role="alert">
                {tg.active ? 'NOW' : `${(tg.inT / TPS).toFixed(1)} s`}: {KINDS[tg.e.kind].name} pushes {tg.e.dir < 0 ? 'left' : 'right'} {'●'.repeat(tg.level)}{'○'.repeat(3 - tg.level)} · hold <kbd>{tg.e.dir < 0 ? '→' : '←'}</kbd>
              </div>}
              {showRecent && <div className={'kg-toast kg-toast-' + recent!.kind}>{recent!.text}</div>}
              <div className="kg-hud">
                <button type="button" className="kg-btn kg-small" onClick={blurAfter(() => act.menu())}>Stages <kbd>L</kbd></button>
                <button type="button" className="kg-btn kg-small" onClick={blurAfter(() => act.pause())}>Pause <kbd>P</kbd></button>
                <button type="button" className="kg-btn kg-small" onClick={blurAfter(() => act.restart())}>Restart <kbd>R</kbd></button>
                <button type="button" className="kg-btn kg-small" aria-pressed={!save.sound} onClick={blurAfter(() => act.mute())}>{save.sound ? 'Sound on' : 'Muted'} <kbd>M</kbd></button>
                <button type="button" className="kg-btn kg-small" aria-pressed={save.assist} onClick={blurAfter(() => act.assist())}>Assist {save.assist ? 'on' : 'off'}</button>
              </div>
              {g.phase === 'stack' && !g.card && <div className="kg-keys">
                <kbd>←</kbd><kbd>→</kbd> or mouse: move · <kbd>Space</kbd> <kbd>↓</kbd> or click: drop
              </div>}
              {g.phase === 'ride' && !g.card && <div className="kg-keys">Hold <kbd>←</kbd> / <kbd>→</kbd> (<kbd>A</kbd> / <kbd>D</kbd>) to lean against the push · let go to sit straight</div>}
              {h && !g.card && (() => {
                const it = ITEMS[h.item], nb = NEIGHBOURS[h.who];
                const last = g.log.at(-1);
                return (
                  <div className="kg-gate" role="dialog" aria-label={`${nb.name}'s gate`}>
                    <p className="kg-gate-who"><b>{nb.name}</b> <span>({nb.kind}) · {h.unit}</span></p>
                    <p className="kg-gate-item">Selling: <b>{it.name}</b> · asking <b>${it.ask}</b>{it.fragile ? ' · fragile' : ''}</p>
                    <p className={'kg-mood kg-mood-' + h.mood}>Face: {MOOD_NAME[h.mood]}{h.frowns ? ` · ${h.frowns} frown${h.frowns > 1 ? 's' : ''} (two shuts the gate)` : ''}</p>
                    {last?.kind === 'frown' && <p className="kg-say">{last.text}</p>}
                    {d.forecast && <p className="kg-forecast">{d.forecast}</p>}
                    <div className="kg-offers">
                      {(['cheeky', 'fair', 'full'] as OfferKind[]).map((k, i) => (
                        <button key={k} type="button" className={'kg-btn' + (k === 'fair' ? ' kg-main' : '')} disabled={!canAfford(g, k)} onClick={blurAfter(() => act.offer(k))}>
                          {k === 'cheeky' ? 'Cheeky' : k === 'fair' ? 'Fair' : 'Full price'} ${offerPrice(it.ask, k)} <kbd>{i + 1}</kbd>
                        </button>
                      ))}
                      <button type="button" className="kg-btn" onClick={blurAfter(() => act.noThanks())}>No thanks <kbd>4</kbd></button>
                    </div>
                    <p className="kg-small-line">Wallet ${g.wallet}. Cheeky is about 40%, Fair about 70%. Fair is always accepted.</p>
                  </div>
                );
              })()}
              {g.card && !paused && (
                <div className="kg-overlay">
                  <div className={'kg-card kg-card-' + g.card.kind} role="dialog" aria-label={g.card.title}>
                    <h2>{g.card.title}</h2>
                    <p className="kg-card-text">{g.card.text}</p>
                    {g.card.kind === 'intro' && <p className="kg-card-keys">{d.n === 1 ? 'Keys: ← → (or A D, or the mouse) move the item · Space, ↓ or a click drops it.' : d.n === 2 ? 'Keys: 1 Cheeky · 2 Fair · 3 Full price · 4 No thanks.' : 'Keys: hold ← → (or A D) to lean in the ride.'} P pauses, R restarts.</p>}
                    {g.card.kind === 'result' && res && <>
                      <p className="kg-stars" aria-label={`${res.stars} stars`}>{'★'.repeat(res.stars)}{'☆'.repeat(3 - res.stars)}</p>
                      {d.n > 1 && <table className="kg-sheet"><tbody>
                        <tr><th>Arrived</th><td>{res.arrived.length ? res.arrived.map(name).join(', ') : 'nothing'}</td></tr>
                        <tr><th>Fell off</th><td>{res.lost.length ? res.lost.map((l) => `${name(l.id)} (${l.how === 'broke' ? 'broke' : 'left behind'})`).join(', ') : 'nothing'}</td></tr>
                        <tr><th>Bought</th><td>${res.bought}</td></tr>
                        <tr><th>Sold</th><td>${res.sold}</td></tr>
                        <tr><th>Profit</th><td><b>{money(res.profit)}</b> (target ${res.target})</td></tr>
                      </tbody></table>}
                      <p className="kg-card-keys">{d.n === 1 ? '★ all six on · ★ needle green at the end · ★ nothing slid off' : '★ finished · ★ profit target · ★ nothing fell off'}</p>
                      <div className="kg-row">
                        {res.cleared && d.n < STAGE_DEFS.length && <button type="button" className="kg-btn kg-main" onClick={blurAfter(() => act.next())}>Next stage <kbd>Enter</kbd></button>}
                        <button type="button" className={'kg-btn' + (res.cleared && d.n < STAGE_DEFS.length ? '' : ' kg-main')} onClick={blurAfter(() => act.restart())}>Play again <kbd>{res.cleared && d.n < STAGE_DEFS.length ? 'R' : 'Enter'}</kbd></button>
                        <button type="button" className="kg-btn" onClick={blurAfter(() => act.menu())}>Stages <kbd>L</kbd></button>
                      </div>
                    </>}
                    {g.card.kind !== 'result' && <div className="kg-row"><button type="button" className="kg-btn kg-main" onClick={blurAfter(() => act.dismiss())}>{g.card.kind === 'ride' ? 'Ride!' : g.card.kind === 'intro' ? 'Start' : 'OK'} <kbd>Space</kbd></button></div>}
                  </div>
                </div>
              )}
              {paused && (
                <div className="kg-overlay">
                  <div className="kg-card" role="dialog" aria-label="Paused">
                    <h2>Paused</h2>
                    <p className="kg-card-text">The road waits for you.</p>
                    <div className="kg-row">
                      <button type="button" className="kg-btn kg-main" onClick={blurAfter(() => act.pause(false))}>Resume <kbd>P</kbd></button>
                      <button type="button" className="kg-btn" onClick={blurAfter(() => act.restart())}>Restart <kbd>R</kbd></button>
                      <button type="button" className="kg-btn" onClick={blurAfter(() => act.menu())}>Stages <kbd>L</kbd></button>
                    </div>
                  </div>
                </div>
              )}
            </>}
            {screen === 'menu' && (
              <div className="kg-overlay">
                <div className="kg-card kg-menu" role="dialog" aria-label="Stage select">
                  <h2>Karung Guni</h2>
                  <p className="kg-card-text">Saturday morning in an old HDB estate. Dora buys people&apos;s old things at the corridor gates, every buy goes on one wobbly pile on Enzo&apos;s tricycle cart, and the pile has to survive the ride to the scrap yard.</p>
                  <p className="kg-card-keys">Prototype: all six stages are open. Pick one.</p>
                  <div className="kg-stages">
                    {STAGE_DEFS.map((s) => (
                      <button key={s.n} type="button" className="kg-stagebtn" onClick={blurAfter(() => start(s.n))} aria-label={`Stage ${s.n}: ${s.title}, ${save.stars[s.n - 1]} stars`}>
                        <b><kbd>{s.n}</kbd> {s.title}</b>
                        <span className="kg-new">New: {s.newThing.toLowerCase()}</span>
                        <span className="kg-stagestars">{'★'.repeat(save.stars[s.n - 1])}{'☆'.repeat(3 - save.stars[s.n - 1])}{save.best[s.n - 1] != null ? ` · best ${money(save.best[s.n - 1]!)}` : ''}</span>
                      </button>
                    ))}
                  </div>
                  <div className="kg-row">
                    <button type="button" className="kg-btn" aria-pressed={save.assist} onClick={blurAfter(() => act.assist())}>Assist {save.assist ? 'on' : 'off'}</button>
                    <button type="button" className="kg-btn" aria-pressed={!save.sound} onClick={blurAfter(() => act.mute())}>{save.sound ? 'Sound on' : 'Muted'} <kbd>M</kbd></button>
                    {g && !g.result && <button type="button" className="kg-btn kg-main" onClick={blurAfter(() => setScreen('play'))}>Back to stage {g.stage}</button>}
                  </div>
                  <p className="kg-card-keys">Assist (on by default) widens the safe zone, warns of bumps earlier and shows a ghost needle for where a drop would leave the pile.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      <section className="kg-help">
        <h2>How to play</h2>
        <p><b>Stacking:</b> the item hangs over the cart. Move it with <kbd>←</kbd> <kbd>→</kbd> (or <kbd>A</kbd> <kbd>D</kbd>, or the mouse) and drop it with <kbd>Space</kbd>, <kbd>↓</kbd> or a click. It lands on the highest thing under it. The needle above the pile shows the lean: green, amber, red. A drop into the red slides the top item off.</p>
        <p><b>Haggling:</b> <kbd>1</kbd> Cheeky, <kbd>2</kbd> Fair, <kbd>3</kbd> Full price, <kbd>4</kbd> No thanks. Read the face: two frowns and the gate shuts. <b>The ride:</b> hold <kbd>←</kbd> or <kbd>→</kbd> against each push the sign warns about. <kbd>P</kbd> pause, <kbd>R</kbd> restart, <kbd>L</kbd> stages, <kbd>M</kbd> sound.</p>
      </section>
    </main>
  );
}

// ------------------------------------------------------------------------------------------------- drawing
function draw(cv: HTMLCanvasElement, g: Game | null, screen: Screen, save: Save) {
  const ctx = cv.getContext('2d'); if (!ctx) return;
  const scroll = g?.ride && g.phase !== 'gate' ? g.ride.t * ROAD_SPEED : 0;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND); sky.addColorStop(0, '#9fd3ef'); sky.addColorStop(1, '#e9f3f0');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  drawBlock(ctx, g, scroll);
  // road
  ctx.fillStyle = '#6f6a63'; ctx.fillRect(0, GROUND, W, H - GROUND);
  ctx.fillStyle = '#8a857c'; ctx.fillRect(0, GROUND, W, 8);
  ctx.fillStyle = '#e8e2c8';
  for (let x = -((scroll * 1) % 120); x < W; x += 120) ctx.fillRect(x, 750, 60, 6);
  if (g?.ride && (g.phase === 'ride' || g.phase === 'done' || g.phase === 'ready')) drawRoadThings(ctx, g);
  if (g) drawCart(ctx, g);
  if (g?.ride?.wet && g.phase === 'ride') {
    ctx.strokeStyle = 'rgba(70,110,170,.45)'; ctx.lineWidth = 2;
    for (let i = 0; i < 90; i++) { const x = ((i * 137 + g.tick * 7) % (W + 100)) - 50, y = ((i * 89 + g.tick * 13) % H); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 18); ctx.stroke(); }
  }
  if (screen === 'menu' || !g) { ctx.fillStyle = 'rgba(10,14,20,.35)'; ctx.fillRect(0, 0, W, H); }
  void save;
}

function drawBlock(ctx: CanvasRenderingContext2D, g: Game | null, scroll: number) {
  const bx = 30 - (scroll * 0.35) % 1500;
  for (const ox of [0, 1500]) {
    const x0 = bx + ox, x1 = x0 + 700;
    if (x1 < 0 || x0 > W) continue;
    ctx.fillStyle = '#e7c9bd'; ctx.fillRect(x0, 70, 700, GROUND - 70);
    ctx.fillStyle = '#cfe3d2'; ctx.fillRect(x0, 70, 700, 22);
    for (let f = 0; f < 4; f++) {
      const y = 120 + f * 140;
      ctx.fillStyle = '#b7d3c4'; ctx.fillRect(x0, y + 86, 700, 18);         // corridor parapet
      for (let k = 0; k < 5; k++) {
        const gx = x0 + 30 + k * 136;
        ctx.fillStyle = '#5c6b73'; ctx.fillRect(gx, y, 64, 86);              // gate
        ctx.strokeStyle = '#3d474d'; ctx.lineWidth = 2;
        for (let j = 1; j < 6; j++) { ctx.beginPath(); ctx.moveTo(gx + j * 11, y); ctx.lineTo(gx + j * 11, y + 86); ctx.stroke(); }
        ctx.fillStyle = '#8fb3c9'; ctx.fillRect(gx + 76, y + 14, 44, 46);    // window
      }
    }
    ctx.fillStyle = '#2b3440'; ctx.font = 'bold 22px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(g?.stage === 6 && (g.hi >= 2 || (g.ride && !g.ride.short)) ? 'BLK 43' : 'BLK 41', x0 + 16, 60);
  }
  // the gate Dora is at
  if (!g || g.phase !== 'gate') return;
  const h = g.houses[g.hi]; if (!h) return;
  const row = 2 - ((floorOf(h.unit) - 1) % 3), y = 120 + row * 140, k = g.hi % 5, gx = bx + 30 + k * 136;   // top three corridors: the gate panel covers the bottom one
  ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 5; ctx.strokeRect(gx - 6, y - 6, 76, 98);
  // the neighbour in the gate: a placeholder with a face
  const nb = NEIGHBOURS[h.who];
  const col: Record<string, string> = { siew: '#6c7d4a', ahhock: '#9a6a43', rosnah: '#8a6a4f', pillai: '#6b4f3a', twins: '#3b3a45' };
  ctx.fillStyle = col[h.who]; ctx.beginPath(); ctx.arc(gx + 32, y + 40, 26, 0, Math.PI * 2); ctx.fill();
  drawFace(ctx, gx + 32, y + 40, h.mood);
  ctx.fillStyle = '#1b1f24'; ctx.fillRect(gx - 24, y - 34, 118, 24);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(nb.name, gx + 35, y - 17);
  // Dora at the gate, and the item held out
  drawChin(ctx, gx + 100, y + 84, '#f4efe2', '#b8332f', 0);
  const it = ITEMS[h.item]; ctx.fillStyle = it.color; ctx.fillRect(gx + 4, y + 56, 56, 22); ctx.fillStyle = lumOf(it.color) > 0.5 ? '#1b1f24' : '#fff'; ctx.font = 'bold 11px system-ui'; ctx.fillText(it.name, gx + 32, y + 71);
}

function drawFace(ctx: CanvasRenderingContext2D, x: number, y: number, mood: number) {
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - 9, y - 6, 6, 0, 7); ctx.arc(x + 9, y - 6, 6, 0, 7); ctx.fill();
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x - 9, y - 5, 3, 0, 7); ctx.arc(x + 9, y - 5, 3, 0, 7); ctx.fill();
  ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.beginPath();
  if (mood === 2) ctx.arc(x, y + 4, 10, 0.15 * Math.PI, 0.85 * Math.PI);
  else if (mood === 1) { ctx.moveTo(x - 9, y + 12); ctx.lineTo(x + 9, y + 12); }
  else { ctx.arc(x, y + 20, 10, 1.15 * Math.PI, 1.85 * Math.PI); }
  ctx.stroke();
  if (mood === 0) { ctx.beginPath(); ctx.moveTo(x - 16, y - 16); ctx.lineTo(x - 4, y - 11); ctx.moveTo(x + 16, y - 16); ctx.lineTo(x + 4, y - 11); ctx.stroke(); }
}

/** a placeholder chinchilla: body, head, two round ears */
function drawChin(ctx: CanvasRenderingContext2D, x: number, y: number, fur: string, shirt: string, rot: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.fillStyle = shirt; ctx.beginPath(); ctx.ellipse(0, -26, 22, 26, 0, 0, 7); ctx.fill();
  ctx.fillStyle = fur; ctx.beginPath(); ctx.arc(0, -64, 20, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(-13, -84, 10, 0, 7); ctx.arc(13, -84, 10, 0, 7); ctx.fill();
  ctx.fillStyle = '#f2b6c0'; ctx.beginPath(); ctx.arc(-13, -84, 5, 0, 7); ctx.arc(13, -84, 5, 0, 7); ctx.fill();
  ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(7, -66, 2.5, 0, 7); ctx.fill();
  ctx.restore();
}

function drawRoadThings(ctx: CanvasRenderingContext2D, g: Game) {
  const r = g.ride!;
  for (const e of r.evs) {
    const x = TRAY_CX + (e.at - r.t) * ROAD_SPEED;
    if (x < -120 || x > W + 60) continue;
    // the thing on the road
    ctx.fillStyle = e.kind === 'bump' ? '#e2b93b' : e.kind === 'kerb' ? '#cfcfcf' : '#6f6a63';
    if (e.kind === 'bump') { ctx.beginPath(); ctx.ellipse(x, GROUND + 4, 40, 12, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#222'; for (let i = -30; i < 40; i += 20) ctx.fillRect(x + i, GROUND - 6, 8, 8); }
    else if (e.kind === 'kerb') { ctx.fillRect(x - 30, GROUND - 14, 60, 18); ctx.fillStyle = '#c33'; ctx.fillRect(x - 30, GROUND - 14, 15, 18); ctx.fillRect(x, GROUND - 14, 15, 18); }
    // the sign post, ahead of it
    const sx = x + 50;
    ctx.fillStyle = '#555'; ctx.fillRect(sx - 3, GROUND - 120, 6, 120);
    ctx.save(); ctx.translate(sx, GROUND - 140); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#ffcc2e'; ctx.fillRect(-26, -26, 52, 52); ctx.strokeStyle = '#222'; ctx.lineWidth = 3; ctx.strokeRect(-26, -26, 52, 52); ctx.restore();
    ctx.fillStyle = '#111'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(e.kind === 'bump' ? 'BUMP' : e.kind === 'kerb' ? 'KERB' : 'BEND', sx, GROUND - 145);
    ctx.font = 'bold 18px system-ui'; ctx.fillText(e.dir < 0 ? '◀' : '▶', sx, GROUND - 126);
  }
}

function itemRect(ctx: CanvasRenderingContext2D, p: { id: string; x: number; y: number }, alpha = 1, ghost = false, bad = false) {
  const d = ITEMS[p.id], x = (p.x - SLOTS / 2) * SLOT_W, y = -(p.y + d.h) * ROW_H, w = d.w * SLOT_W, h = d.h * ROW_H;
  ctx.globalAlpha = alpha;
  if (ghost) { ctx.setLineDash([6, 5]); ctx.strokeStyle = bad ? '#d22' : '#fff'; ctx.lineWidth = 3; ctx.strokeRect(x + 2, y + 2, w - 4, h - 4); ctx.setLineDash([]); ctx.globalAlpha = 1; return; }
  ctx.fillStyle = d.color; ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  ctx.strokeStyle = '#2a2018'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = lumOf(d.color) > 0.5 ? '#1b1f24' : '#ffffff';
  ctx.textAlign = 'center';
  const tag = `wt ${d.wt}${d.fragile ? ' · fragile' : ''}`;
  if (d.h === 2) {   // name in the middle, weight underneath
    const words = d.w === 1 ? d.name.split(' ') : [d.name];
    ctx.font = `bold ${d.w === 1 ? 11 : 14}px system-ui, sans-serif`;
    words.forEach((wd, i) => ctx.fillText(wd, x + w / 2, y + h / 2 - 2 + (i - (words.length - 1) / 2) * 13));
    ctx.font = 'bold 10px system-ui'; ctx.fillText(tag, x + w / 2, y + h - 5);
  } else if (d.w >= 2) {   // one row: name and weight on one line
    ctx.font = 'bold 13px system-ui, sans-serif'; ctx.fillText(d.name, x + w / 2, y + h / 2 - 1);
    ctx.font = 'bold 10px system-ui'; ctx.fillText(tag, x + w / 2, y + h / 2 + 12);
  } else {   // one slot: the name only, and the weight in the corner
    const words = d.name.split(' ');
    ctx.font = 'bold 10px system-ui, sans-serif';
    words.forEach((wd, i) => ctx.fillText(wd, x + w / 2, y + h / 2 + 4 + (i - (words.length - 1) / 2) * 11));
    ctx.font = 'bold 9px system-ui'; ctx.textAlign = 'left'; ctx.fillText(String(d.wt), x + 4, y + 11);
  }
  ctx.globalAlpha = 1;
}

function drawCart(ctx: CanvasRenderingContext2D, g: Game) {
  const r = g.ride, riding = g.phase === 'ride';
  const n = needle(g), red = redAt(g);
  const bob = riding ? Math.sin(g.tick * 0.4) * 1.5 + (r ? Math.abs(r.push) * Math.sin(g.tick * 1.3) * 4 : 0) : 0;
  // Enzo on the saddle, leaning with the key
  const lean = r && riding ? r.lean : 0;
  ctx.fillStyle = '#3c3c3c'; ctx.beginPath(); ctx.arc(ENZO_X - 10, GROUND - 26, 26, 0, 7); ctx.fill(); ctx.fillStyle = '#999'; ctx.beginPath(); ctx.arc(ENZO_X - 10, GROUND - 26, 8, 0, 7); ctx.fill();
  ctx.strokeStyle = '#7a4b2a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(ENZO_X - 10, GROUND - 26); ctx.lineTo(ENZO_X + 20, GROUND - 80); ctx.lineTo(TRAY_X, TRAY_Y + 10); ctx.stroke();
  drawChin(ctx, ENZO_X + 14, GROUND - 74 + bob, '#9a9a9f', '#f4f4ee', lean * 0.35);
  // the cart
  ctx.save(); ctx.translate(0, bob);
  ctx.fillStyle = '#8b4b2a'; ctx.fillRect(TRAY_X - 6, TRAY_Y, SLOTS * SLOT_W + 12, 22);
  ctx.fillStyle = '#a65d34'; for (let s = 0; s <= SLOTS; s++) ctx.fillRect(TRAY_X + s * SLOT_W - 2, TRAY_Y + 2, 3, 18);
  ctx.restore();
  for (const wx of [TRAY_X + 40, TRAY_X + SLOTS * SLOT_W - 40]) { ctx.fillStyle = '#2f2f2f'; ctx.beginPath(); ctx.arc(wx, GROUND - 32, 32, 0, 7); ctx.fill(); ctx.fillStyle = '#9b9b9b'; ctx.beginPath(); ctx.arc(wx, GROUND - 32, 10, 0, 7); ctx.fill(); }
  ctx.strokeStyle = '#5b3a22'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(TRAY_X + 40, GROUND - 32); ctx.lineTo(TRAY_X + 40, TRAY_Y + 22); ctx.moveTo(TRAY_X + SLOTS * SLOT_W - 40, GROUND - 32); ctx.lineTo(TRAY_X + SLOTS * SLOT_W - 40, TRAY_Y + 22); ctx.stroke();
  // slot numbers on the tray
  ctx.fillStyle = '#fbe9d0'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center';
  for (let s = 0; s < SLOTS; s++) ctx.fillText(String(s + 1), TRAY_X + s * SLOT_W + SLOT_W / 2, TRAY_Y + 16 + bob);
  // the pile, tipped a little by the needle
  ctx.save(); ctx.translate(TRAY_CX, TRAY_Y + bob); ctx.rotate(Math.max(-1.5, Math.min(1.5, n)) * 0.07);
  for (const p of g.pile) itemRect(ctx, p);
  const t = tiltOf(g.pile, !!g.ride?.wet);
  let topY = -(Math.max(0, ...g.pile.map((p) => p.y + ITEMS[p.id].h))) * ROW_H;
  if (g.hand && g.phase === 'stack') {
    const d = ITEMS[g.hand.id], ly = landY(g.pile, g.hand.x, d.w), ok = canDropAt(g, g.hand.x);
    itemRect(ctx, { id: g.hand.id, x: g.hand.x, y: ly }, 1, true, !ok);
    const hy = Math.max(ly + 1, ...g.pile.map((p) => p.y + ITEMS[p.id].h)) + 0.8;
    itemRect(ctx, { id: g.hand.id, x: g.hand.x, y: hy }, 0.95);
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.setLineDash([4, 6]); ctx.lineWidth = 2;
    const cx = (g.hand.x + d.w / 2 - SLOTS / 2) * SLOT_W; ctx.beginPath(); ctx.moveTo(cx, -hy * ROW_H); ctx.lineTo(cx, -(ly + d.h) * ROW_H); ctx.stroke(); ctx.setLineDash([]);
    topY = Math.min(topY, -(hy + d.h) * ROW_H);
  }
  // a slide-off or a fall, shown sliding away
  if (g.sliding) {
    const s = g.sliding, u = Math.min(1, (g.tick - s.t0) / SLIDE_TICKS), d = ITEMS[s.p.id];
    ctx.save(); ctx.translate(s.dir * u * 170, u * u * 300); ctx.rotate(s.dir * u * 1.3);
    if (s.how === 'break' && u > 0.6) { ctx.fillStyle = d.color; for (let i = 0; i < 7; i++) ctx.fillRect((s.p.x - SLOTS / 2) * SLOT_W + i * 12 - 20, -(s.p.y) * ROW_H + (i % 3) * 8, 10, 6); }
    else itemRect(ctx, s.p as Placed, 1 - u * 0.4);
    ctx.restore();
  }
  ctx.restore();
  // the tilt arc, right above whatever is on top
  const arcY = Math.max(180, TRAY_Y + topY - 22), R = 74, span = 1.4 * red, maxA = (80 * Math.PI) / 180;
  const ang = (v: number) => -Math.PI / 2 + Math.max(-1, Math.min(1, v / span)) * maxA;
  ctx.lineWidth = 16; ctx.lineCap = 'butt';
  const seg = (a: number, b: number, c: string) => { ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(TRAY_CX, arcY, R, ang(a), ang(b)); ctx.stroke(); };
  const am = amberAt(g);
  seg(-span, -red, '#d63a2f'); seg(-red, -am, '#f0a020'); seg(-am, am, '#3fb35a'); seg(am, red, '#f0a020'); seg(red, span, '#d63a2f');
  ctx.fillStyle = 'rgba(20,24,30,.8)'; ctx.beginPath(); ctx.arc(TRAY_CX, arcY, 9, 0, 7); ctx.fill();
  // overhang warning ticks on the arc
  for (const o of new Set(t.over)) { const a = ang(o * red * 0.75); ctx.fillStyle = '#ffef5a'; ctx.strokeStyle = '#222'; ctx.lineWidth = 2; ctx.beginPath(); const px = TRAY_CX + Math.cos(a) * (R + 16), py = arcY + Math.sin(a) * (R + 16); ctx.moveTo(px, py - 9); ctx.lineTo(px - 8, py + 6); ctx.lineTo(px + 8, py + 6); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#222'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center'; ctx.fillText('!', px, py + 4); }
  // assist: a ghost needle for where the drop would leave the pile
  const pv = g.assist && g.phase === 'stack' && !g.card ? preview(g) : null;
  const needleLine = (v: number, c: string, wdt: number, dash: number[]) => { const a = ang(v); ctx.strokeStyle = c; ctx.lineWidth = wdt; ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(TRAY_CX, arcY); ctx.lineTo(TRAY_CX + Math.cos(a) * (R + 10), arcY + Math.sin(a) * (R + 10)); ctx.stroke(); ctx.setLineDash([]); };
  if (pv != null) needleLine(pv, 'rgba(255,255,255,.9)', 3, [6, 5]);
  const z = zoneOf(g, n);
  needleLine(n, z === 'red' ? '#7a0000' : '#14181e', 6, []);
  // the telegraph: an arrow above the pile pointing the way the push will go, one chevron per strength
  const tg = telegraph(g);
  if (tg) {
    const dir = tg.e.dir, ay = arcY - R - 58, flash = tg.active || (tg.inT < 40 && Math.floor(g.tick / 6) % 2 === 0);
    ctx.fillStyle = flash ? '#d63a2f' : '#f08a20'; ctx.strokeStyle = '#1b1f24'; ctx.lineWidth = 3;
    for (let i = 0; i < tg.level; i++) {
      const x0 = TRAY_CX + dir * (10 + i * 30);
      ctx.beginPath(); ctx.moveTo(x0, ay - 16); ctx.lineTo(x0 + dir * 24, ay); ctx.lineTo(x0, ay + 16); ctx.lineTo(x0 + dir * 10, ay); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    if (!tg.active) { const w = 120, f = tg.inT / warnTicks(g); ctx.fillStyle = 'rgba(20,24,30,.7)'; ctx.fillRect(TRAY_CX - w / 2, ay + 24, w, 6); ctx.fillStyle = '#ffd34d'; ctx.fillRect(TRAY_CX - w / 2, ay + 24, w * f, 6); }
  }
  // Enzo's lean shown on the arc as a small marker
  if (riding && lean) { ctx.fillStyle = '#ffffff'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center'; ctx.fillText(lean < 0 ? '◀ leaning left' : 'leaning right ▶', TRAY_CX, arcY + 28); }
}
