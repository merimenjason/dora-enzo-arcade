'use client';
// Karung Guni (game 136): the page. Fixed side-on camera on a 1280×800 Canvas 2D stage scaled to the window: the HDB
// block on the left, the tricycle cart at its foot on the right, the tilt arc right above the pile. The painted scene is
// drawn by lib/karung-guni-scene.ts; the goal line, HUD, haggle buttons and every card are DOM over the canvas.
// Rules: lib/karung-guni-game.ts. Docs: docs/karung-guni.md.
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ITEMS, NEIGHBOURS, MOOD_NAME, STAGE_DEFS, SLOTS, TPS, SAVE_KEY,
  newGame, stageDef, setX, move, drop, offer, noThanks, house, dismiss, step, needle, baseTilt, preview, telegraph,
  redAt, zoneOf, offerPrice, canAfford, canDropAt, goalLine, parseSave, freshSave, record, KINDS, sgn,
  type Game, type Save, type OfferKind,
} from '@/lib/karung-guni-game';
import { W, H, SLOT_W, TRAY_X, drawScene, loadArt, newFx, type Art } from '@/lib/karung-guni-scene';
import { GuniSound } from './sound';
import './karung-guni.css';

type Screen = 'menu' | 'play';

/** money as the cards show it: a loss reads −$3, not $-3 */
const money = sgn;
/** a held arrow key moves the hanging item again after this delay, then this often (8 slots a second) */
const REPEAT_DELAY = 260, REPEAT_EVERY = 125;

export default function KarungGuniPage() {
  const gRef = useRef<Game | null>(null);
  const saveRef = useRef<Save>(freshSave());
  const sndRef = useRef<GuniSound | null>(null);
  const cvRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const keys = useRef({ left: false, right: false });
  const held = useRef<{ dir: number; next: number } | null>(null);   // the arrow key moving the item, and when it repeats
  const pausedRef = useRef(false), screenRef = useRef<Screen>('menu');
  const seenRef = useRef({ log: 0, warnE: null as unknown, recorded: false, rain: false });
  const fixedSeed = useRef<number | null>(null);
  const artRef = useRef<Art | null>(null);
  const fxRef = useRef(newFx());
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
    keys.current = { left: false, right: false }; held.current = null;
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
    // a finished stage has nothing to pause: P must not cover the scrap-yard sale or the result card
    pause: (p?: boolean) => { const g = gRef.current; if (screenRef.current !== 'play' || !g || (g.result && !pausedRef.current)) return; setPaused(p ?? !pausedRef.current); held.current = null; snd('click'); },
    mute: () => { setSave({ ...saveRef.current, sound: !saveRef.current.sound }); sndRef.current?.wake(); },
    assist: () => { const sv = { ...saveRef.current, assist: !saveRef.current.assist }; setSave(sv); if (gRef.current) gRef.current.assist = sv.assist; bump(); },
    menu: () => { setPaused(false); setScreen('menu'); keys.current = { left: false, right: false }; held.current = null; },
  };
  const actRef = useRef(act); actRef.current = act;

  // ---------------------------------------------------------------- load, loop, input
  useEffect(() => {
    let raw: string | null = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch { /* none */ }
    const sv = parseSave(raw); saveRef.current = sv; setSaveState(sv);
    const q = new URLSearchParams(location.search).get('seed'); if (q && /^\d+$/.test(q)) fixedSeed.current = +q;
    sndRef.current = new GuniSound(() => saveRef.current.sound);
    artRef.current = loadArt();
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
        log: g?.log.slice(-6) ?? [], result: g?.result ?? null, sale: g?.sale ?? 0, lastFall: g?.lastFall ?? null, goal: g ? goalLine(g) : '', g,
        art: artRef.current ? { total: artRef.current.total, loaded: artRef.current.loaded, failed: [...artRef.current.failed] } : null,
      };
    };
    setReady(true);
    const onBlur = () => { keys.current = { left: false, right: false }; held.current = null; };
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
      // the browser's own key repeat is ignored: a tap moves one slot, and the loop repeats a held arrow at a steady rate
      if (e.repeat) return;
      if (g.card) {
        // the result card: Enter is its main button; Space does nothing, so a tap after the last drop can't wipe it
        if (g.card.kind === 'result') { if (k === 'Enter') { if (g.result?.cleared && g.stage < STAGE_DEFS.length) a.next(); else a.restart(); } }
        else if (k === 'Enter' || k === ' ') a.dismiss();
        return;
      }
      if (g.phase === 'stack') {
        if (left || right) { const dir = left ? -1 : 1; a.move(dir); held.current = { dir, next: performance.now() + REPEAT_DELAY }; }
        if (k === ' ' || k === 'ArrowDown' || k === 'Enter') a.drop();
      } else if (g.phase === 'gate') {
        if (k === '1') a.offer('cheeky'); if (k === '2') a.offer('fair'); if (k === '3') a.offer('full'); if (k === '4' || k === 'n' || k === 'N') a.noThanks();
      }
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') { keys.current.left = false; if (held.current?.dir === -1) held.current = null; }
      if (k === 'ArrowRight' || k === 'd' || k === 'D') { keys.current.right = false; if (held.current?.dir === 1) held.current = null; }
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
        // a held arrow key moves the hanging item at a steady 8 slots a second after a short delay
        const hk = held.current;
        if (hk && g.phase === 'stack' && !g.card && g.hand) { while (now >= hk.next) { hk.next += REPEAT_EVERY; actRef.current.move(hk.dir); } }
        else if (hk && (g.phase !== 'stack' || !g.hand)) held.current = null;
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
      const cv = cvRef.current; if (cv) drawScene(cv, g, screenRef.current === 'menu', artRef.current, fxRef.current, now);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [recordResult]); // eslint-disable-line react-hooks/exhaustive-deps

  // mouse: hover moves the hanging item, a click drops it at the slot under the cursor
  const toStage = (e: React.MouseEvent) => { const r = cvRef.current!.getBoundingClientRect(); return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) }; };
  /** where the hanging item goes for a cursor at stage x: it covers the slot under the cursor, centred on it as near as fits */
  const slotFor = (x: number, w: number) => {
    const u = (x - TRAY_X) / SLOT_W, s = Math.max(0, Math.min(SLOTS - 1, Math.floor(u)));
    return Math.max(s - w + 1, Math.min(s, Math.round(u - w / 2)));
  };
  const overTray = (x: number) => x >= TRAY_X - SLOT_W / 2 && x <= TRAY_X + SLOTS * SLOT_W + SLOT_W / 2;
  const onMove = (e: React.MouseEvent) => {
    const g = gRef.current; if (!g || g.phase !== 'stack' || !g.hand || g.card || pausedRef.current) return;
    const { x } = toStage(e); if (!overTray(x)) return;
    if (setX(g, slotFor(x, ITEMS[g.hand.id].w))) { snd('move'); bump(); }
  };
  const onClick = (e: React.MouseEvent) => {
    sndRef.current?.wake(); const g = gRef.current; if (!g || g.phase !== 'stack' || !g.hand || g.card || pausedRef.current) return;
    const { x } = toStage(e); if (!overTray(x)) return;   // a click away from the cart doesn't drop
    setX(g, slotFor(x, ITEMS[g.hand.id].w)); act.drop();
  };
  const blurAfter = (f: () => void) => (e: React.MouseEvent<HTMLButtonElement>) => { sndRef.current?.wake(); f(); e.currentTarget.blur(); };

  // ---------------------------------------------------------------- HUD
  const g = gRef.current;
  const d = g ? stageDef(g.stage) : null;
  const h = g ? house(g) : null;
  const tg = g ? telegraph(g) : null;
  const recent = g?.log.at(-1);
  const showRecent = g && recent && g.tick - recent.tick < 4 * TPS && ['fall', 'rain', 'bought', 'tooTall', 'notTop', 'arrive', 'noThanks', 'rideStart', 'overhang'].includes(recent.kind);
  const res = g?.result;
  const name = (id: string) => ITEMS[id].name;

  return (
    <main className="kg-root" data-ready={ready ? 'true' : 'false'}>
      <div className="kg-head">
        <Link className="kg-back" href="/">← Arcade</Link>
        <h1>Karung Guni</h1>
        <span className="kg-tagline">Saturday rounds on a rag-and-bone tricycle</span>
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
                    <p className="kg-gate-item">Selling: <b>{it.name}</b> · asking <b>${it.ask}</b> · the yard pays <b>${it.sell}</b>{it.fragile ? ' · fragile' : ''}</p>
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
                    <p className="kg-small-line">Wallet ${g.wallet}. Cheeky offers 40% of the asking price, Fair 70%. A cheerful face always takes Cheeky; an okay or grumpy face never does. Fair is always accepted. Profit = what the yard pays − what you paid.</p>
                  </div>
                );
              })()}
              {g.card && !paused && (
                <div className="kg-overlay">
                  <div className={'kg-card kg-card-' + g.card.kind} role="dialog" aria-label={g.card.title}>
                    <h2>{g.card.title}</h2>
                    <p className="kg-card-text">{g.card.text}</p>
                    {g.card.kind === 'intro' && d.n === 1 && <ul className="kg-legend">
                      <li><b className="kg-leg-slot">1</b>–<b className="kg-leg-slot">5</b> on the cart: the five slots an item can go in.</li>
                      <li><b className="kg-leg-box">⬚</b> The dashed box: where the item will land (red: it can&apos;t go there).</li>
                      <li><b className="kg-leg-slot">3</b> is the middle (the dashed line). A 2-wide item can&apos;t sit exactly on it: centred, it covers slots 2–3, so it leans half a slot left. Balance it with something on the right.</li>
                      <li><b className="kg-leg-warn">⚠</b> By the needle: an item hangs off that side with nothing under it, so that side pushes the pile over.</li>
                    </ul>}
                    {g.card.kind === 'intro' && <p className="kg-card-keys">{d.n === 1 ? 'Keys: ← → (or A D, or the mouse) move the item · Space, ↓ or a click drops it.' : d.n === 2 ? 'Keys: 1 Cheeky · 2 Fair · 3 Full price · 4 No thanks.' : 'Keys: hold ← → (or A D) to lean in the ride.'} P pauses, R restarts.</p>}
                    {g.card.kind === 'result' && res && <>
                      <p className="kg-stars" aria-label={`${res.stars} stars`}>{res.goals.map((x) => (x.met ? '★' : '☆')).join('')}</p>
                      {d.n > 1 && <table className="kg-sheet"><tbody>
                        <tr><th>Arrived</th><td>{res.arrived.length ? res.arrived.map(name).join(', ') : 'nothing'}</td></tr>
                        <tr><th>Fell off</th><td>{res.lost.length ? res.lost.map((l) => `${name(l.id)} (${l.how === 'broke' ? 'broke' : 'left behind'})`).join(', ') : 'nothing'}</td></tr>
                        <tr><th>Bought</th><td>${res.bought}</td></tr>
                        <tr><th>Sold</th><td>${res.sold}</td></tr>
                        <tr><th>Profit</th><td><b>{money(res.profit)}</b> (target ${res.target})</td></tr>
                        <tr><th>Wallet</th><td>${g.wallet} now (the uncle paid ${res.sold} into it)</td></tr>
                      </tbody></table>}
                      <ul className="kg-goals">{res.goals.map((x) => <li key={x.label} className={x.met ? 'kg-goal-met' : 'kg-goal-miss'}><b>{x.met ? '★' : '☆'}</b> {x.label}: <span>{x.why}</span></li>)}</ul>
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
                  <p className="kg-card-keys">All six stages are open. Pick one.</p>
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
        <p><b>Stacking:</b> each item starts over the middle of the cart. Tap <kbd>←</kbd> <kbd>→</kbd> (or <kbd>A</kbd> <kbd>D</kbd>) to move it one slot, hold to keep moving, or point with the mouse; drop it with <kbd>Space</kbd>, <kbd>↓</kbd> or a click on the slot. It lands on the highest thing under it. The needle above the pile shows the lean: green, amber, red. A drop into the red slides it off. An item hanging off one side (⚠ by the needle) pushes the pile that way.</p>
        <p><b>Haggling:</b> <kbd>1</kbd> Cheeky, <kbd>2</kbd> Fair, <kbd>3</kbd> Full price, <kbd>4</kbd> No thanks. Read the face: two frowns and the gate shuts. Profit is what the scrap yard pays minus what you paid. <b>The ride:</b> when the line says NOW, hold the key it names (against the push) until the push has passed. Held in time, the lean soaks up the whole push. <kbd>P</kbd> pause, <kbd>R</kbd> restart, <kbd>L</kbd> stages, <kbd>M</kbd> sound.</p>
      </section>
    </main>
  );
}
