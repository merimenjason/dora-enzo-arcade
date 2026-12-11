'use client';
// Haw Par Afterhours: the page. Wires keys, the fixed-step loop, saving and the HUD around the engine
// (lib/haw-par-game.ts) and the painter (lib/haw-par-scene.ts). Desktop game: keyboard (or a gamepad) only.
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ABILITY_TEXT, GAMEKEYS, INTRO, H, SAVE_KEY, W, createHawPar, parseSave, type HawPar } from '@/lib/haw-par-game';
import { AREAS, KEEPSAKES, ROOMS } from '@/lib/haw-par-world';
import type { Ability } from '@/lib/haw-par-types';
import { draw, frameOf, loadArt, sheetSize } from '@/lib/haw-par-scene';
import { HawParSound } from './sound';
import './haw-par.css';

type Panel = '' | 'pause' | 'settings' | 'map';
type UI = ReturnType<HawPar['snapshot']> & { name: string; abilityCard: Ability | '' };

const NAMES: Record<string, string> = { dora: 'Dora', enzo: 'Enzo', ahma: 'Ah Ma', mengpo: 'Meng Po', soul: 'A soul in the queue', statue: 'Statue', judge: 'Judge' };
const ABIL_ICON: Record<Ability, number> = { lantern: 2, pounce: 3, staff: 4, slither: 5, crane: 6 };
const ABIL_NAME: Record<Ability, string> = { lantern: 'Lantern', pounce: 'Tiger\'s pounce', staff: 'Monkey King\'s staff', slither: 'White Snake\'s slither', crane: 'Crane\'s second jump' };
const ABIL_KEYS: Record<Ability, string> = { lantern: 'Dora: hold ↑ standing still', pounce: '↓ + Space', staff: '↑ + Space', slither: 'walk into a crack', crane: 'Space in mid-air' };

/** one painted frame from an atlas, as a CSS background, h pixels tall */
function Sprite({ sheet, i, h, flip, className }: { sheet: string; i: number; h: number; flip?: boolean; className?: string }) {
  const f = frameOf(sheet, i);
  if (!f) return null;
  const s = h / f[3], z = sheetSize(sheet);
  return <span aria-hidden className={'hp-spr ' + (className ?? '')} style={{ width: Math.round(f[2] * s), height: h, backgroundImage: `url(/haw-par/${sheet}.webp)`, backgroundSize: `${z.w * s}px ${z.h * s}px`, backgroundPosition: `${-f[0] * s}px ${-f[1] * s}px`, transform: flip ? 'scaleX(-1)' : undefined }} />;
}
function Portrait({ who, name }: { who: string; name?: string }) {
  if (who === 'dora') return <Sprite sheet="doraA" i={0} h={96} />;
  if (who === 'enzo') return <Sprite sheet="enzoA" i={0} h={96} />;
  if (who === 'ahma') return <Sprite sheet="ahma" i={2} h={96} />;
  if (who === 'mengpo') return <Sprite sheet="mengpo" i={1} h={96} flip />;
  if (who === 'soul') return <Sprite sheet="souls" i={3} h={96} />;
  if (who === 'judge') {
    const j = name?.includes('Tenth') ? 'judge5' : name?.includes('Eighth') ? 'judge4' : name?.includes('Sixth') ? 'judge3' : name?.includes('Fourth') ? 'judge2' : 'judge1';
    return <Sprite sheet={j} i={0} h={96} />;
  }
  if (who === 'statue') {
    const m: Record<string, [string, number]> = { 'Lantern Boy': ['ab1', 1], Tiger: ['ab1', 3], 'Monkey King': ['ab2', 1], 'White Snake': ['ab2', 3], Crane: ['ab3', 1] };
    const [sh, i] = m[name ?? ''] ?? ['guard', 0];
    return <Sprite sheet={sh} i={i} h={96} />;
  }
  return null;
}
const Icon = ({ i, size = 34, dim = false }: { i: number; size?: number; dim?: boolean }) => <Sprite sheet="hud" i={i} h={size} className={dim ? 'hp-dim' : ''} />;
const fmtTime = (s: number) => `${Math.floor(s / 3600) ? Math.floor(s / 3600) + 'h ' : ''}${Math.floor(s / 60) % 60}m ${Math.floor(s % 60)}s`;

export default function HawParPage() {
  const cv = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const gRef = useRef<HawPar | null>(null);
  const sndRef = useRef<HawParSound | null>(null);
  const panelRef = useRef<Panel>('');
  const [ready, setReady] = useState(false);
  const [ui, setUi] = useState<UI | null>(null);
  const [panel, setPanelState] = useState<Panel>('');
  const [confirmNew, setConfirmNew] = useState(false);
  const [hasSave, setHasSave] = useState(false);

  const setPanel = useCallback((p: Panel) => {
    panelRef.current = p; setPanelState(p);
    const g = gRef.current; if (g) g.setPaused(p !== '');
    if (p === '') setTimeout(() => stage.current?.focus(), 0);
  }, []);
  const persist = useCallback(() => { const g = gRef.current; if (!g) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(g.P)); } catch { /* private mode */ } }, []);

  // the game, the loop, the keys
  useEffect(() => {
    let raw: string | null = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch { /* none */ }
    const save = parseSave(raw);
    const g = createHawPar({ seed: 7, save });
    gRef.current = g;
    setHasSave(save.started);
    const snd = new HawParSound(() => g.P.sound); sndRef.current = snd;
    const ctx = cv.current!.getContext('2d')!;
    let raf = 0, last = performance.now(), lastUi = '', saveT = 0, alive = true;
    const w = window as unknown as Record<string, unknown>;
    w.__hawpar = () => ({ ...g.snapshot(), panel: panelRef.current });
    w.__hawparDebug = {
      g,
      goto(room: string, x?: number, y?: number) {
        if (x === undefined) g.enterVia(room, (String(ROOMS[room].grid).match(/[1-9]/) ?? ['1'])[0]); // through its first doorway
        else { g.loadRoom(room); g.placeHeroes(x, y ?? 816, 1); }
        g.G.mode = 'play'; g.G.dialog = null; g.G.hearts = g.maxHearts();
      },
      give(a: Ability) { if (!g.P.abil.includes(a)) g.P.abil.push(a); },
      flag(f: string) { g.P.flags[f] = true; },
    };
    const extra = () => ({ flagDone: (f: string) => g.flag(f), has: (a: string) => g.has(a as Ability), lanternRadius: g.lanternRadius(), shrineId: g.P.shrine.id, shrineRoom: g.P.shrine.room, doorOpen: (id: string) => g.flag('door:' + id) });
    const frame = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      pollPad(g, () => setPanel(panelRef.current === '' ? 'pause' : ''));
      g.advanceTime(dt);
      for (const e of g.events.splice(0)) {
        if (e.t === 'sfx') snd.play(e.n);
        else if (e.t === 'save' || e.t === 'ending') persist();
      }
      saveT += dt; if (saveT > 10 && g.G.mode === 'play') { saveT = 0; persist(); }
      draw(ctx, g.G, extra());
      const s = g.snapshot();
      const D = g.G.dialog;
      const next: UI = { ...s, name: D ? D.lines[D.i].name ?? NAMES[D.lines[D.i].who] : '', abilityCard: D?.kind === 'ability' && D.ability ? D.ability : '' };
      const key = JSON.stringify([next.mode, next.paused, next.room, next.lead, next.hearts, next.maxHearts, next.abil, next.keep, next.goal, next.cap, next.toast, next.dialog, next.done, next.time]);
      if (key !== lastUi) { lastUi = key; setUi(next); }
      raf = requestAnimationFrame(frame);
    };
    loadArt().then(() => { if (!alive) return; setReady(true); raf = requestAnimationFrame(frame); });

    const onKey = (e: KeyboardEvent, down: boolean) => {
      const t = e.target as HTMLElement | null;
      const inPanel = panelRef.current !== '' || g.G.mode === 'title' || g.G.mode === 'ending';
      if (down) snd.audioOn();
      // a key let go is always let go, whatever is on screen: a release swallowed by a dialog or a menu left the hero walking on her own
      if (!down && GAMEKEYS.includes(e.code)) g.key(e.code, false);
      if (e.code === 'Escape' && down) {
        if (g.G.mode === 'play' || g.G.mode === 'dialog' || g.G.mode === 'ko') { e.preventDefault(); setPanel(panelRef.current === '' ? 'pause' : ''); }
        return;
      }
      if (inPanel && down) {
        // menus: the arrows move between the buttons (and never scroll the page); Enter or Space with no button focused presses the main one
        const btns = [...(stage.current?.querySelectorAll<HTMLButtonElement>('.hp-over button') ?? [])];
        const at = btns.indexOf(document.activeElement as HTMLButtonElement);
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
          e.preventDefault();
          if (btns.length) { const d = e.code === 'ArrowUp' || e.code === 'ArrowLeft' ? -1 : 1; btns[at < 0 ? (d > 0 ? 0 : btns.length - 1) : (at + d + btns.length) % btns.length].focus(); }
          return;
        }
        if ((e.code === 'Enter' || e.code === 'Space') && at < 0 && btns.length && !e.repeat) {
          e.preventDefault(); (btns.find((b) => b.classList.contains('hp-primary')) ?? btns[0]).click(); return;
        }
      }
      if (inPanel) return; // menus: let Tab and Space work the buttons
      if (t && (t.tagName === 'BUTTON' || t.tagName === 'A') && !stage.current?.contains(t)) return;
      if (g.G.mode === 'dialog') {
        if (['Space', 'Enter', 'KeyX', 'KeyJ', 'KeyK'].includes(e.code)) { e.preventDefault(); if (down && !e.repeat) g.advance(); }
        else if (e.code === 'Tab') e.preventDefault();
        return;
      }
      if (g.G.mode === 'ko') {
        if (['Space', 'Enter'].includes(e.code)) { e.preventDefault(); if (down && !e.repeat && g.G.koT > 0.8) g.revive(); }
        if (e.code === 'Tab') e.preventDefault();
        return;
      }
      if (GAMEKEYS.includes(e.code)) {
        e.preventDefault();
        if (e.repeat && down) return;
        g.key(e.code, down);
      }
    };
    const kd = (e: KeyboardEvent) => onKey(e, true), ku = (e: KeyboardEvent) => onKey(e, false);
    const blur = () => g.releaseAll();
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('blur', blur);
    return () => { alive = false; cancelAnimationFrame(raf); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', blur); snd.dispose(); persist(); };
  }, [persist, setPanel]);

  const g = gRef.current;
  const start = (fresh: boolean) => {
    if (!g) return;
    sndRef.current?.audioOn();
    if (fresh) g.newGame(); else g.continueGame();
    setConfirmNew(false); setPanel(''); persist(); setHasSave(true);
  };
  const toggle = (k: 'assist' | 'sound') => {
    if (!g) return;
    if (k === 'assist') g.setAssist(!g.P.assist); else { g.P.sound = !g.P.sound; if (g.P.sound) sndRef.current?.audioOn(); }
    persist(); setUi((u) => (u ? { ...u } : u));
  };
  const mode = ui?.mode ?? 'title';
  const showTitle = mode === 'title' && panel !== 'settings';

  return (
    <main className="hp-root" data-ready={ready ? 'true' : 'false'}>
      <div className="hp-wrap">
        <header>
          <Link href="/" className="hp-back">← Arcade</Link>
          <h1>Haw Par Afterhours</h1>
          <p>After closing, the painted statues wake. Go down the Ten Courts and bring Ah Ma home.</p>
        </header>
        <div className="hp-stage" ref={stage} tabIndex={0} aria-label="Haw Par Afterhours game">
          <canvas ref={cv} width={W} height={H} />
          {!ready && <div className="hp-loading">Lighting the floodlights…</div>}

          {ui && (mode === 'play' || mode === 'dialog' || mode === 'ko') && (
            <>
              <div className="hp-hud hp-hud-l" aria-label="Hearts and abilities">
                <div className="hp-hearts" data-hearts={ui.hearts}>{Array.from({ length: ui.maxHearts }, (_, i) => <span key={i} className="hp-heart" data-full={i < ui.hearts ? '1' : '0'}><Icon i={i < ui.hearts ? 0 : 1} size={30} /></span>)}</div>
                <div className="hp-abils">
                  <span className={'hp-lead hp-lead-' + ui.lead}>{ui.lead === 'dora' ? 'Dora · X knocks' : 'Enzo · X paints'}</span>
                  {ui.abil.map((a) => <span key={a} title={`${ABIL_NAME[a as Ability]}: ${ABIL_KEYS[a as Ability]}`}><Icon i={ABIL_ICON[a as Ability]} size={28} /></span>)}
                </div>
              </div>
              <div className="hp-hud hp-hud-r">
                <span className="hp-room">{ui.roomName}</span>
                <span className="hp-keeps" title="Ah Ma's keepsakes"><Sprite sheet="keep" i={1} h={26} /> {ui.keep.length}/{KEEPSAKES.length}</span>
              </div>
              {/* the objective, and any hint just under it: up top, off the floor where the play is */}
              <div className="hp-top">
                <div className="hp-goal" data-testid="goal">{ui.goal}</div>
                {ui.cap && mode === 'play' && <div className="hp-cap" data-testid="cap">{ui.cap}</div>}
              </div>
              {ui.toast && <div className="hp-toast">{ui.toast}</div>}
            </>
          )}

          {ui?.dialog && mode === 'dialog' && panel === '' && INTRO.some((l) => l.text === ui.dialog?.text) && <div className="hp-introart" aria-hidden />}
          {ui?.dialog && mode === 'dialog' && panel === '' && (
            <div className={'hp-dialog' + (ui.abilityCard ? ' hp-dialog-ab' : '')} role="dialog" aria-label="Dialogue">
              {ui.abilityCard && <div className="hp-abcard"><Icon i={ABIL_ICON[ui.abilityCard]} size={64} /><div><b>New: {ABIL_NAME[ui.abilityCard]}</b><p>{ABIL_KEYS[ui.abilityCard]}</p></div></div>}
              <div className="hp-line">
                <Portrait who={ui.dialog.who} name={ui.name} />
                <div>
                  <b className="hp-who">{ui.name}</b>
                  <p className="hp-say">{ui.dialog.text}</p>
                </div>
              </div>
              <button className="hp-btn hp-next" onClick={() => { g?.advance(); stage.current?.focus(); }}>{ui.dialog.i < ui.dialog.n - 1 ? 'Next ▸' : 'OK ▸'} <small>Space</small></button>
            </div>
          )}

          {mode === 'ko' && panel === '' && (
            <div className="hp-over hp-ko" role="dialog" aria-label="Knocked out">
              <div className="hp-card">
                <h2>Knocked flat!</h2>
                <p>You wake at the last joss-stick shrine you lit: <b>{ROOMS[g?.P.shrine.room ?? 'p1']?.name}</b>. Abilities and keepsakes you found stay yours.</p>
                <button className="hp-btn hp-primary" onClick={() => { g?.revive(); stage.current?.focus(); }}>Back to the shrine <small>Space</small></button>
              </div>
            </div>
          )}

          {showTitle && ready && (
            <div className="hp-over hp-title" role="dialog" aria-label="Title">
              <div className="hp-card hp-titlecard">
                <Sprite sheet="doraA" i={0} h={120} />
                <div>
                  <h2>Haw Par Afterhours</h2>
                  <p>The park closed hours ago, but the floodlights are on and the statues are stirring. Ah Ma has wandered down into the Ten Courts. Get her back before she drinks Meng Po&rsquo;s tea and forgets you.</p>
                  <div className="hp-row">
                    {hasSave && <button className="hp-btn hp-primary" onClick={() => start(false)}>Continue</button>}
                    {!confirmNew
                      ? <button className={'hp-btn' + (hasSave ? '' : ' hp-primary')} onClick={() => (hasSave ? setConfirmNew(true) : start(true))}>New game</button>
                      : <button className="hp-btn hp-warn" onClick={() => start(true)}>Start over: replace the save</button>}
                    <button className="hp-btn" onClick={() => setPanel('settings')}>Settings</button>
                  </div>
                  <p className="hp-keys">Arrows or WASD move · Space jumps · X acts · Tab swaps hero · Esc pauses</p>
                </div>
                <Sprite sheet="enzoA" i={0} h={120} flip />
              </div>
            </div>
          )}

          {panel === 'pause' && (
            <div className="hp-over" role="dialog" aria-label="Paused">
              <div className="hp-card hp-menu">
                <h2>Paused</h2>
                <p>{ui?.goal}</p>
                <button className="hp-btn hp-primary" onClick={() => setPanel('')}>Resume</button>
                <button className="hp-btn" onClick={() => setPanel('map')}>Map</button>
                <button className="hp-btn" onClick={() => setPanel('settings')}>Settings</button>
                <button className="hp-btn" onClick={() => { persist(); g?.toTitle(); setHasSave(true); setPanel(''); }}>Save and quit to title</button>
              </div>
            </div>
          )}

          {panel === 'settings' && g && (
            <div className="hp-over" role="dialog" aria-label="Settings">
              <div className="hp-card hp-menu">
                <h2>Settings</h2>
                <button className="hp-btn hp-toggle" aria-pressed={g.P.assist} onClick={() => toggle('assist')}>Assist: {g.P.assist ? 'on' : 'off'}</button>
                <p className="hp-note">Assist gives 8 hearts instead of 5, gentler judges, and a fall puts you back on the last ledge, not the doorway.</p>
                <button className="hp-btn hp-toggle" aria-pressed={g.P.sound} onClick={() => toggle('sound')}>Sound: {g.P.sound ? 'on' : 'off'}</button>
                <button className="hp-btn hp-primary" onClick={() => setPanel(mode === 'title' ? '' : 'pause')}>Back</button>
              </div>
            </div>
          )}

          {panel === 'map' && ui && (
            <div className="hp-over" role="dialog" aria-label="Map">
              <div className="hp-card hp-mapcard">
                <h2>Map</h2>
                <MapView here={ui.room} visited={g?.P.visited ?? []} shrine={g?.P.shrine.room ?? ''} />
                <p className="hp-note">Joss-stick shrines (gold) save the game. The mural is its own world: step in and out where Enzo can read it.</p>
                <button className="hp-btn hp-primary" onClick={() => setPanel('pause')}>Back</button>
              </div>
            </div>
          )}

          {mode === 'ending' && ui && (
            <div className="hp-over hp-end" role="dialog" aria-label="The end">
              <div className="hp-card hp-titlecard">
                <Sprite sheet="ahma" i={3} h={120} />
                <div>
                  <h2>Ah Ma is coming home</h2>
                  <p>Up through ten courts, past the stern kings and the polite queue, out through the red gate as the floodlights click off. Ah Ma holds both your paws the whole way.</p>
                  <p className="hp-stats">Time {fmtTime(ui.time)} · Knocked flat {ui.kos} {ui.kos === 1 ? 'time' : 'times'} · Keepsakes {ui.keep.length} of {KEEPSAKES.length}</p>
                  <div className="hp-row"><button className="hp-btn hp-primary" onClick={() => { g?.toTitle(); setPanel(''); }}>Back to the title</button></div>
                </div>
                <Sprite sheet="doraH" i={4} h={120} flip />
              </div>
            </div>
          )}
        </div>

        <section className="hp-help">
          <div>
            <h2>How to play</h2>
            <p><b>Dora</b> leads with her lantern and <b>knocks</b> (X) a waking statue&rsquo;s paint loose so it stands dazed. <b>Enzo</b> <b>paints</b> (X) a dazed statue still: it freezes where it stands and you can climb on it. Tab swaps who you play; the other follows.</p>
            <p>Each part of the park teaches one new thing. Locked doors say what they need, and the line at the top of the screen always says where to go next.</p>
          </div>
          <div>
            <h2>Keys</h2>
            <p>Arrows or WASD move and climb · Space jumps (hold for higher) · X or J acts · Tab or Q swaps · ↑ at a mural panel steps in (Enzo) · Esc pauses. Abilities: {AREAS.filter((a) => a.ability).map((a) => `${ABIL_NAME[a.ability!]} (${ABIL_KEYS[a.ability!]})`).join(' · ')}.</p>
          </div>
        </section>
      </div>
    </main>
  );
}

function MapView({ here, visited, shrine }: { here: string; visited: string[]; shrine: string }) {
  const rooms = Object.values(ROOMS);
  const [hover, setHover] = useState('');
  const grid = (mural: boolean) => rooms.filter((r) => !!r.mural === mural);
  const cell = (mural: boolean) => {
    const rs = grid(mural), maxX = Math.max(...rs.map((r) => r.map[0])), maxY = Math.max(...rs.map((r) => r.map[1]));
    return (
      <div className="hp-map" style={{ gridTemplateColumns: `repeat(${maxX + 1}, 1fr)`, gridTemplateRows: `repeat(${maxY + 1}, 34px)` }}>
        {rs.map((r) => {
          const seen = visited.includes(r.id);
          const hasShrine = r.ents.some((e) => e.t === 'shrine');
          return <span key={r.id} title={seen ? r.name : 'Not visited'} onMouseEnter={() => setHover(seen ? r.name : '')} onMouseLeave={() => setHover('')} className={'hp-mc' + (seen ? ' hp-seen' : '') + (r.id === here ? ' hp-here' : '') + (seen && hasShrine ? ' hp-shr' : '') + (r.id === shrine ? ' hp-saved' : '')} style={{ gridColumn: r.map[0] + 1, gridRow: r.map[1] + 1 }}>{seen && <em>{r.name.replace(/^The /, '')}</em>}</span>;
        })}
      </div>
    );
  };
  const muralSeen = grid(true).some((r) => visited.includes(r.id));
  return (
    <>
    <p className="hp-mapname" data-testid="map-name">{hover || `You are here: ${ROOMS[here]?.name ?? ''}`}</p>
    <p className="hp-legend" data-testid="map-legend"><i className="hp-lg hp-lg-here" /> you are here <i className="hp-lg hp-lg-seen" /> visited <i className="hp-lg hp-lg-shr" /> shrine <i className="hp-lg hp-lg-saved" /> last save</p>
    <div className={'hp-maps' + (muralSeen ? '' : ' hp-maps-one')}>
      <div><h3>The park and the Ten Courts</h3>{cell(false)}</div>
      {muralSeen && <div><h3>Inside the mural</h3>{cell(true)}</div>}
    </div>
    </>
  );
}

/** an optional gamepad: stick or d-pad, A jumps, X/B acts, Y/LB swaps */
const padHeld: Record<string, boolean> = {};
function pollPad(g: HawPar, onStart: () => void) {
  const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
  const p = pads && Array.from(pads).find((x) => x);
  if (!p) return;
  const ax = p.axes[0] ?? 0, ay = p.axes[1] ?? 0, b = (i: number) => !!p.buttons[i]?.pressed;
  const want: Record<string, boolean> = { ArrowLeft: ax < -0.4 || b(14), ArrowRight: ax > 0.4 || b(15), ArrowUp: ay < -0.5 || b(12), ArrowDown: ay > 0.5 || b(13), Space: b(0), KeyX: b(2) || b(1), Tab: b(3) || b(4) };
  const st = b(9); if (st && !padHeld.Start && ['play', 'dialog', 'ko'].includes(g.G.mode)) onStart(); padHeld.Start = st;
  if (g.G.paused) return;
  for (const [k, v] of Object.entries(want)) {
    if (!!padHeld[k] === v) continue;
    padHeld[k] = v;
    if (!v) g.key(k, false);
    if (g.G.mode === 'dialog') { if (v && (k === 'Space' || k === 'KeyX')) g.advance(); continue; }
    if (g.G.mode === 'ko') { if (v && k === 'Space') g.revive(); continue; }
    g.key(k, v);
  }
}
