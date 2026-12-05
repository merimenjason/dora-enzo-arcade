'use client';
// Iron Whisker Express — client page, brass-and-parchment HUD, Canyon Railyard Depot Workshop,
// 1P + smart partner AI + instant drop-in 2P co-op controls, and persistent synergy codex save.

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type CarKind,
  type DepotDraftCard,
  type Game,
  type GameState,
  type HeroId,
  type RunStats,
  type SaveData,
  type SynergyLink,
  type TrackFork,
  CAR_DEFS,
  DEPOT_REPAIR_COST,
  DT,
  MAX_CARS,
  NO_INPUT,
  SAVE_KEY,
  buyDraftCar,
  departDepot,
  freshSave,
  newGame,
  parseSave,
  pickTrackFork,
  recordRunSave,
  reorderCar,
  repairAllCarsAtDepot,
  startRun,
  step,
  uncoupleRearCar,
} from '@/lib/iron-whisker-game';
import { IronWhiskerScene } from '@/lib/iron-whisker-scene';
import {
  CarIcon,
  CrestIcon,
  FlameIcon,
  ScrapIcon,
  SoundIcon,
  SteamDial,
  WrenchIcon,
} from './icons';
import { IronWhiskerSound } from './sound';
import './iron-whisker.css';

const SOUND_KEY = 'iron-whisker-sound-v1';

function readSave(): SaveData {
  try {
    return parseSave(localStorage.getItem(SAVE_KEY)) ?? freshSave();
  } catch {
    return freshSave();
  }
}

function writeSave(s: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  } catch {
    // Private browsing mode
  }
}

function readMuted(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) === 'muted';
  } catch {
    return false;
  }
}

function writeMuted(m: boolean): void {
  try {
    localStorage.setItem(SOUND_KEY, m ? 'muted' : 'on');
  } catch {
    // Ignore storage errors
  }
}

function fmtTime(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

interface CarChipView {
  id: number;
  kind: CarKind;
  hp: number;
  maxHp: number;
  fire: number;
  hasSynergy: boolean;
}

interface HudSnapshot {
  state: GameState;
  paused: boolean;
  act: 1 | 2 | 3;
  biomeName: string;
  distance: number;
  targetDistance: number;
  steam: number;
  speed: number;
  scrap: number;
  activeHero: HeroId;
  coopActive: boolean;
  cars: CarChipView[];
  synergies: SynergyLink[];
  fork: TrackFork | null;
  draftCards: DepotDraftCard[];
  needsRepair: boolean;
  canUncouple: boolean;
  bossHp: number;
  bossMaxHp: number;
  bossPhase: 1 | 2;
  hasBoss: boolean;
  banner: string;
  stats: RunStats;
}

function snapshotOf(g: Game): HudSnapshot {
  return {
    state: g.state,
    paused: g.paused,
    act: g.act,
    biomeName: g.biomeName,
    distance: g.distance,
    targetDistance: g.targetDistance,
    steam: g.steam,
    speed: g.speed,
    scrap: g.scrap,
    activeHero: g.activeHero,
    coopActive: g.coopActive,
    cars: g.cars.map((c) => ({
      id: c.id,
      kind: c.kind,
      hp: c.hp,
      maxHp: c.maxHp,
      fire: c.fire,
      hasSynergy: c.synergies.length > 0,
    })),
    synergies: g.synergies.map((s) => ({ ...s })),
    fork: g.fork ? { ...g.fork } : null,
    draftCards: g.draftCards.map((d) => ({ ...d })),
    needsRepair: g.cars.some((c) => c.hp < c.maxHp || c.fire > 0),
    canUncouple: g.cars.length > 2,
    bossHp: g.boss ? g.boss.hp : 0,
    bossMaxHp: g.boss ? g.boss.maxHp : 1,
    bossPhase: g.boss ? g.boss.phase : 1,
    hasBoss: g.boss !== null && !g.boss.defeated,
    banner: g.banner,
    stats: {
      ...g.stats,
      synergiesTriggered: [...g.stats.synergiesTriggered],
    },
  };
}

export default function IronWhiskerPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<IronWhiskerScene>(new IronWhiskerScene());
  const soundRef = useRef<IronWhiskerSound | null>(null);
  const gameRef = useRef<Game>(newGame(2026));
  const saveRef = useRef<SaveData>(freshSave());

  const heldRef = useRef<Record<string, boolean>>({});
  const edgeRef = useRef({
    swapHero: false,
    pingPartner: false,
    uncouple: false,
    forkLeft: false,
    forkRight: false,
  });
  const aimRef = useRef({ active: false, x: 0, y: -80 });

  const [save, setSave] = useState<SaveData>(freshSave);
  const [muted, setMuted] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>(() => snapshotOf(newGame(2026)));

  const syncHud = useCallback(() => {
    setHud(snapshotOf(gameRef.current));
  }, []);

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  useEffect(() => {
    const loaded = readSave();
    saveRef.current = loaded;
    const isMuted = readMuted();

    const snd = new IronWhiskerSound();
    snd.setMuted(isMuted);
    soundRef.current = snd;

    queueMicrotask(() => {
      setSave(loaded);
      setMuted(isMuted);
    });

    const unlock = () => snd.start();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    document.querySelector('main')?.setAttribute('data-ready', 'true');

    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      snd.stop();
      soundRef.current = null;
    };
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundRef.current?.setMuted(next);
      writeMuted(next);
      return next;
    });
  }, []);

  const handleStart = useCallback(() => {
    soundRef.current?.start();
    soundRef.current?.whistle();
    const g = newGame(Date.now() & 0xffff || 2026);
    startRun(g);
    gameRef.current = g;
    heldRef.current = {};
    syncHud();
  }, [syncHud]);

  const handleTogglePause = useCallback(() => {
    const g = gameRef.current;
    if (g.state !== 'RIDING' && g.state !== 'BOSS') return;
    g.paused = !g.paused;
    soundRef.current?.ui(true);
    syncHud();
  }, [syncHud]);

  const handleUncouple = useCallback(() => {
    const g = gameRef.current;
    if (uncoupleRearCar(g)) {
      sceneRef.current.handleEvents(g, g.events);
      soundRef.current?.fx(g.events);
      syncHud();
    } else {
      soundRef.current?.ui(false);
    }
  }, [syncHud]);

  const handleFork = useCallback(
    (choice: 'left' | 'right') => {
      if (pickTrackFork(gameRef.current, choice)) {
        soundRef.current?.ui(true);
        syncHud();
      }
    },
    [syncHud],
  );

  const handleSwapOrder = useCallback(
    (idxA: number, idxB: number) => {
      const g = gameRef.current;
      if (reorderCar(g, idxA, idxB)) {
        soundRef.current?.fx(g.events);
        soundRef.current?.ui(true);
        syncHud();
      }
    },
    [syncHud],
  );

  const handleBuyCard = useCallback(
    (cardId: number) => {
      const g = gameRef.current;
      if (buyDraftCar(g, cardId)) {
        soundRef.current?.fx(g.events);
        soundRef.current?.ui(true);
        syncHud();
      } else {
        soundRef.current?.ui(false);
      }
    },
    [syncHud],
  );

  const handleRepairDepot = useCallback(() => {
    if (repairAllCarsAtDepot(gameRef.current)) {
      soundRef.current?.ui(true);
      syncHud();
    } else {
      soundRef.current?.ui(false);
    }
  }, [syncHud]);

  const handleDepart = useCallback(() => {
    soundRef.current?.whistle();
    departDepot(gameRef.current);
    syncHud();
  }, [syncHud]);

  const handlePingCar = useCallback(
    (carIdx: number) => {
      const g = gameRef.current;
      if (g.state !== 'RIDING' && g.state !== 'BOSS') return;
      const partner = g.activeHero === 'dora' ? g.enzo : g.dora;
      partner.aiTargetCar = carIdx;
      partner.aiTargetRoof = g.cars[carIdx]?.kind === 'mortar';
      soundRef.current?.ui(true);
      syncHud();
    },
    [syncHud],
  );

  // Main fixed-step simulation + 60fps Canvas 2D render loop
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let elapsed = 0;
    let frames = 0;
    let savedRunEnd = false;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      elapsed += dt;

      const g = gameRef.current;
      if (g.state !== 'VICTORY' && g.state !== 'GAME_OVER') savedRunEnd = false;

      acc += dt;
      while (acc >= DT) {
        acc -= DT;
        const h = heldRef.current;
        const e = edgeRef.current;
        const moveX = (h.p1R ? 1 : 0) - (h.p1L ? 1 : 0);
        const moveY = (h.p1U ? 1 : 0) - (h.p1D ? 1 : 0);
        const p2MoveX = (h.p2R ? 1 : 0) - (h.p2L ? 1 : 0);
        const p2MoveY = (h.p2U ? 1 : 0) - (h.p2D ? 1 : 0);

        step(
          g,
          {
            ...NO_INPUT,
            moveX,
            moveY,
            act: Boolean(h.p1Act || h.lmb),
            aimX: aimRef.current.x,
            aimY: aimRef.current.active && Boolean(h.lmb),
            aimWorldY: aimRef.current.y,
            swapHero: e.swapHero,
            pingPartner: e.pingPartner,
            uncouple: e.uncouple,
            forkLeft: e.forkLeft,
            forkRight: e.forkRight,
            p2MoveX,
            p2MoveY,
            p2Act: Boolean(h.p2Act),
          },
          DT,
        );
        e.swapHero = false;
        e.pingPartner = false;
        e.uncouple = false;
        e.forkLeft = false;
        e.forkRight = false;

        if (g.events.length > 0) {
          sceneRef.current.handleEvents(g, g.events);
          soundRef.current?.fx(g.events);
          if (
            !savedRunEnd &&
            (g.state === 'VICTORY' || g.state === 'GAME_OVER')
          ) {
            savedRunEnd = true;
            const next = recordRunSave(
              saveRef.current,
              g,
              g.state === 'VICTORY',
            );
            writeSave(next);
            setSave(next);
          }
        }
      }

      soundRef.current?.update(g.state, g.speed, g.paused);
      sceneRef.current.render(cv, g, elapsed, dt);

      if (++frames % 4 === 0) {
        setHud(snapshotOf(g));
      }
    };

    raf = requestAnimationFrame(frame);

    (
      window as unknown as {
        __ironWhisker?: () => Game;
      }
    ).__ironWhisker = () => gameRef.current;

    return () => cancelAnimationFrame(raf);
  }, []);

  // Keyboard bindings (1P WASD + Space + Tab + E + X; drop-in 2P Arrows + Enter)
  useEffect(() => {
    const HOLD: Record<string, string> = {
      KeyA: 'p1L',
      KeyD: 'p1R',
      KeyW: 'p1U',
      KeyS: 'p1D',
      Space: 'p1Act',
      KeyF: 'p1Act',
      ArrowLeft: 'p2L',
      ArrowRight: 'p2R',
      ArrowUp: 'p2U',
      ArrowDown: 'p2D',
      Enter: 'p2Act',
    };

    const onDown = (ev: KeyboardEvent) => {
      const c = ev.code;
      if (
        [
          'ArrowLeft',
          'ArrowRight',
          'ArrowUp',
          'ArrowDown',
          'Space',
          'Tab',
        ].includes(c)
      ) {
        ev.preventDefault();
      }
      if (c === 'KeyM' && !ev.repeat) {
        toggleMute();
        return;
      }
      if ((c === 'Escape' || c === 'KeyP') && !ev.repeat) {
        handleTogglePause();
        return;
      }
      if (!ev.repeat) {
        if (c === 'Tab') edgeRef.current.swapHero = true;
        else if (c === 'KeyQ' || c === 'KeyE')
          edgeRef.current.pingPartner = true;
        else if (c === 'KeyX') edgeRef.current.uncouple = true;
        else if (c === 'Digit1' || c === 'KeyL')
          edgeRef.current.forkLeft = true;
        else if (c === 'Digit2' || c === 'KeyR')
          edgeRef.current.forkRight = true;
      }
      const m = HOLD[c];
      if (m) heldRef.current[m] = true;
    };

    const onUp = (ev: KeyboardEvent) => {
      const m = HOLD[ev.code];
      if (m) heldRef.current[m] = false;
    };

    const onBlur = () => {
      heldRef.current = {};
      const g = gameRef.current;
      if ((g.state === 'RIDING' || g.state === 'BOSS') && !g.paused) {
        g.paused = true;
        syncHud();
      }
    };

    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handleTogglePause, syncHud, toggleMute]);

  const onCanvasMove = useCallback(
    (ev: React.PointerEvent<HTMLCanvasElement>) => {
      const cv = canvasRef.current;
      if (!cv) return;
      const pt = sceneRef.current.screenToWorld(cv, ev.clientX, ev.clientY);
      aimRef.current = { active: true, x: pt.x, y: pt.y };
    },
    [],
  );

  const onCanvasDown = useCallback(
    (ev: React.PointerEvent<HTMLCanvasElement>) => {
      soundRef.current?.start();
      const cv = canvasRef.current;
      if (cv) {
        const pt = sceneRef.current.screenToWorld(cv, ev.clientX, ev.clientY);
        aimRef.current = { active: true, x: pt.x, y: pt.y };
      }
      heldRef.current.lmb = true;
    },
    [],
  );

  const onCanvasUp = useCallback(() => {
    heldRef.current.lmb = false;
  }, []);

  const steamPct = Math.max(0, Math.min(100, hud.steam));
  const distPct = Math.max(
    0,
    Math.min(100, (hud.distance / Math.max(1, hud.targetDistance)) * 100),
  );
  const bossPct = Math.max(
    0,
    Math.min(100, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100),
  );

  return (
    <main className="iw-shell">
      <canvas
        ref={canvasRef}
        className="iw-canvas"
        aria-label="Iron Whisker Express viewport"
        onPointerMove={onCanvasMove}
        onPointerDown={onCanvasDown}
        onPointerUp={onCanvasUp}
        onPointerLeave={onCanvasUp}
      />

      {/* TITLE OVERLAY — Vintage Railway Broadsheet */}
      {hud.state === 'TITLE' && (
        <div className="iw-overlay">
          <div className="iw-broadsheet iw-parchment">
            <div className="iw-title-duo">
              <Image
                src="/art/iron-whisker/hero-dora-idle.webp"
                alt="Dora"
                width={64}
                height={62}
                unoptimized
                className="iw-title-portrait"
              />
              <div>
                <div className="iw-crest-row">
                  <span className="iw-rule" />
                  <CrestIcon size={26} />
                  <span className="iw-rule" />
                </div>
                <p className="iw-kicker">Andean Narrow-Gauge · Line No. 121</p>
              </div>
              <Image
                src="/art/iron-whisker/hero-enzo-idle.webp"
                alt="Enzo"
                width={64}
                height={62}
                unoptimized
                className="iw-title-portrait"
                style={{ transform: 'scaleX(-1)' }}
              />
            </div>
            <h1 className="iw-title-main">Iron Whisker Express</h1>
            <p className="iw-copy">
              Full steam across predator country. Scramble inside and atop a
              modular brass steam train — shovel coal with Enzo, aim rooftop
              Seed-Mortars with Dora, reorder cars at Railyard Depots to wire
              synergies, uncouple burning cabooses into pursuers, and derail the{' '}
              <strong>Iron Cougar Dreadnought</strong>.
            </p>
            {save.victories > 0 && (
              <div className="iw-stamp-record">
                VICTORIES: {save.victories} · BEST SCORE:{' '}
                {save.bestScore.toLocaleString()} · SYNERGIES:{' '}
                {save.discoveredSynergies.length}/6
              </div>
            )}
            <div className="iw-row">
              <button
                type="button"
                id="iw-start"
                className="iw-btn iw-btn-brass"
                onClick={handleStart}
              >
                ALL ABOARD — DEPART
              </button>
              <button type="button" className="iw-btn" onClick={toggleMute}>
                <SoundIcon muted={muted} />
                {muted ? 'SOUND OFF' : 'SOUND ON'}
              </button>
              <Link className="iw-btn" href="/">
                MAIN ARCADE
              </Link>
            </div>
            <div className="iw-controls-strip">
              <span className="iw-kbd">A/D</span> Run Cars ·{' '}
              <span className="iw-kbd">W/S</span> Roof / Inside ·{' '}
              <span className="iw-kbd">Space</span> /{' '}
              <span className="iw-kbd">Click</span> Work / Fire ·{' '}
              <span className="iw-kbd">Tab</span> Swap Hero ·{' '}
              <span className="iw-kbd">E</span> Ping ·{' '}
              <span className="iw-kbd">X</span> Uncouple · 2P:{' '}
              <span className="iw-kbd">Arrows + Enter</span>
            </div>
          </div>
        </div>
      )}

      {/* TOP INSTRUMENT CLUSTER (RIDING, DEPOT, BOSS) */}
      {(hud.state === 'RIDING' ||
        hud.state === 'DEPOT' ||
        hud.state === 'BOSS') && (
        <div className="iw-top">
          <div className="iw-gauge-cluster iw-plate">
            <SteamDial steamPct={steamPct} speed={hud.speed} />
            <div className="iw-gauge-readout">
              <div className="iw-mono-row">
                <span>STEAM · {Math.round(steamPct)}%</span>
                <span>{Math.round(hud.speed)} SM/H</span>
              </div>
              {hud.state === 'RIDING' && (
                <>
                  <div className="iw-mono-row" style={{ marginBottom: 3 }}>
                    <span>{hud.biomeName}</span>
                    <span>{Math.round(distPct)}%</span>
                  </div>
                  <div className="iw-rail-track">
                    <div
                      className="iw-rail-fill"
                      style={{ width: `${distPct}%` }}
                    />
                  </div>
                </>
              )}
              <div className="iw-mono-row" style={{ marginBottom: 0 }}>
                <span className="iw-inline-stat">
                  <ScrapIcon size={13} />
                  SCRAP {hud.scrap}
                </span>
                <span>
                  {hud.coopActive
                    ? '2P CO-OP'
                    : `CREW: ${hud.activeHero.toUpperCase()}`}
                </span>
              </div>
            </div>
          </div>

          {hud.state === 'BOSS' && hud.hasBoss && (
            <div className="iw-boss-plate iw-plate">
              <h2 className="iw-boss-title">
                IRON COUGAR DREADNOUGHT · PHASE {hud.bossPhase}
              </h2>
              <div className="iw-boss-bar">
                <div
                  className="iw-boss-bar-fill"
                  style={{ width: `${bossPct}%` }}
                />
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: '#e5d4b0',
                  fontFamily: "'Courier New', monospace",
                }}
              >
                SHATTER BOILER VENTS · KEEP STEAM ABOVE 60%
              </div>
            </div>
          )}

          {hud.state === 'RIDING' && hud.fork && hud.fork.active && (
            <div className="iw-fork-box iw-plate">
              <div className="iw-mono-row" style={{ marginBottom: 2 }}>
                <span>JUNCTION SWITCH</span>
                <span>{Math.max(0, Math.round(hud.fork.distanceLeft))}M</span>
              </div>
              <div className="iw-fork-row">
                <button
                  type="button"
                  className={`iw-btn ${hud.fork.choice === 'left' ? 'iw-btn-brass' : ''}`}
                  style={{ padding: '5px 8px', fontSize: 11 }}
                  onClick={() => handleFork('left')}
                >
                  [1] {hud.fork.leftLabel}
                </button>
                <button
                  type="button"
                  className={`iw-btn ${hud.fork.choice === 'right' ? 'iw-btn-verdigris' : ''}`}
                  style={{ padding: '5px 8px', fontSize: 11 }}
                  onClick={() => handleFork('right')}
                >
                  [2] {hud.fork.rightLabel}
                </button>
              </div>
            </div>
          )}

          <div className="iw-actions">
            <button
              type="button"
              className="iw-btn"
              onClick={toggleMute}
              title={muted ? 'Unmute sound (M)' : 'Mute sound (M)'}
            >
              <SoundIcon muted={muted} />
              {muted ? 'OFF' : 'ON'}
            </button>
            {(hud.state === 'RIDING' || hud.state === 'BOSS') && (
              <button
                type="button"
                className="iw-btn"
                onClick={handleTogglePause}
              >
                PAUSE
              </button>
            )}
            <Link className="iw-btn" href="/">
              MAIN ARCADE
            </Link>
          </div>
        </div>
      )}

      {/* TELEGRAPH BANNER */}
      {hud.banner && (hud.state === 'RIDING' || hud.state === 'BOSS') && (
        <div className="iw-banner iw-parchment">{hud.banner}</div>
      )}

      {/* BOTTOM CAR SWITCHBOARD + CLUTCH UNCOUPLE LEVER */}
      {(hud.state === 'RIDING' || hud.state === 'BOSS') && !hud.paused && (
        <div className="iw-bottom">
          <div className="iw-car-strip iw-plate">
            {hud.cars
              .slice()
              .reverse()
              .map((c, revIdx) => {
                const idx = hud.cars.length - 1 - revIdx;
                const def = CAR_DEFS[c.kind];
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`iw-car-chip${c.fire > 0 ? ' fire' : c.hasSynergy ? ' syn' : ''}`}
                    title={`Click to send partner to ${def.name}`}
                    onClick={() => handlePingCar(idx)}
                  >
                    <span className="iw-car-chip-label">
                      {c.fire > 0 ? (
                        <FlameIcon size={14} />
                      ) : (
                        <CarIcon kind={c.kind} size={14} />
                      )}
                      {def.shortName}
                    </span>
                    <div className="iw-mini-hp">
                      <i
                        style={{
                          width: `${Math.max(0, (c.hp / c.maxHp) * 100)}%`,
                          background:
                            c.hp < c.maxHp * 0.35 ? '#d9413b' : '#4fa874',
                        }}
                      />
                    </div>
                  </button>
                );
              })}

            <button
              type="button"
              id="iw-uncouple"
              disabled={!hud.canUncouple}
              className="iw-btn iw-btn-crimson"
              onClick={handleUncouple}
            >
              [X] UNCOUPLE REAR
            </button>
          </div>
          <div className="iw-hint iw-plate">
            <span className="iw-kbd">A/D</span> Move ·{' '}
            <span className="iw-kbd">W/S</span> Roof/Inside ·{' '}
            <span className="iw-kbd">Space</span>/
            <span className="iw-kbd">Click</span> Work/Fire ·{' '}
            <span className="iw-kbd">Tab</span> Swap Hero · Click car to ping
            partner
          </div>
        </div>
      )}

      {/* CANYON RAILYARD DEPOT — CAR REORDER & TICKET-STUB WORKSHOP */}
      {hud.state === 'DEPOT' && (
        <div className="iw-depot-dock iw-plate">
          <div className="iw-depot-top">
            <div>
              <div className="iw-depot-heading">
                Canyon Railyard Depot · {hud.synergies.length} Active{' '}
                {hud.synergies.length === 1 ? 'Synergy' : 'Synergies'}
              </div>
              <div className="iw-depot-sub">
                Reorder train cars (rear to front) to wire adjacent synergies,
                then couple a new car ({hud.cars.length}/{MAX_CARS} cars).
              </div>
            </div>
            <div className="iw-row" style={{ marginTop: 0 }}>
              <button
                type="button"
                disabled={!hud.needsRepair || hud.scrap < DEPOT_REPAIR_COST}
                className="iw-btn iw-btn-verdigris"
                onClick={handleRepairDepot}
              >
                <WrenchIcon size={13} />
                REPAIR ALL ({DEPOT_REPAIR_COST})
              </button>
              <button
                type="button"
                id="iw-depart"
                className="iw-btn iw-btn-brass"
                onClick={handleDepart}
              >
                {hud.act === 1
                  ? 'DEPART ACT II: STORM CANYON'
                  : 'DEPART ACT III: IRON COUGAR'}
              </button>
            </div>
          </div>

          {/* Symmetric Car Coupling Order Bar */}
          <div className="iw-reorder-row">
            <span className="iw-reorder-label">
              COUPLE ORDER (REAR → FRONT):
            </span>
            {hud.cars
              .slice()
              .reverse()
              .map((c, revIdx) => {
                const idx = hud.cars.length - 1 - revIdx;
                const def = CAR_DEFS[c.kind];
                return (
                  <div key={c.id} className="iw-order-slot">
                    {idx >= 1 && (
                      <button
                        type="button"
                        className="iw-order-arrow"
                        title="Move toward rear"
                        onClick={() => handleSwapOrder(idx, idx + 1)}
                        disabled={idx >= hud.cars.length - 1}
                      >
                        &lsaquo;
                      </button>
                    )}
                    <span className="iw-car-chip-label">
                      <CarIcon kind={c.kind} size={14} />
                      {def.shortName}
                    </span>
                    {idx >= 1 && (
                      <button
                        type="button"
                        className="iw-order-arrow"
                        title="Move toward engine"
                        onClick={() => handleSwapOrder(idx, idx - 1)}
                        disabled={idx <= 1}
                      >
                        &rsaquo;
                      </button>
                    )}
                  </div>
                );
              })}
          </div>

          {/* 3 Vintage Railway Ticket-Stub Draft Cards */}
          <div className="iw-draft-grid">
            {hud.draftCards.map((card, i) => {
              const def = CAR_DEFS[card.kind];
              const canBuy =
                !card.bought &&
                hud.scrap >= card.cost &&
                hud.cars.length < MAX_CARS;
              const tierLabel =
                def.rarity === 'rare'
                  ? 'SPECIAL CLASS'
                  : def.rarity === 'uncommon'
                    ? 'CLASS II'
                    : 'CLASS I';
              return (
                <div key={card.id} className={`iw-ticket-card ${def.rarity}`}>
                  <div>
                    <div className="iw-ticket-stub">
                      <span>CAR TICKET · NO. 0{i + 1}</span>
                      <span>{tierLabel}</span>
                    </div>
                    <div className="iw-ticket-head">
                      <Image
                        src={`/art/iron-whisker/car-${card.kind}.webp`}
                        alt={def.name}
                        width={78}
                        height={52}
                        unoptimized
                        className="iw-ticket-thumb"
                      />
                      <div>
                        <div className="iw-ticket-title">{def.name}</div>
                        <p className="iw-ticket-desc" style={{ marginTop: 3 }}>
                          {def.description}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="iw-ticket-syn">{def.synergyHint}</div>
                  <div className="iw-ticket-foot">
                    <span className="iw-ticket-price">
                      <ScrapIcon size={13} />
                      {card.cost} SCRAP
                    </span>
                    <button
                      type="button"
                      disabled={!canBuy}
                      className={`iw-btn ${canBuy ? 'iw-btn-brass' : ''}`}
                      style={{ padding: '4px 10px', fontSize: 11 }}
                      onClick={() => handleBuyCard(card.id)}
                    >
                      {card.bought
                        ? 'COUPLED'
                        : hud.cars.length >= MAX_CARS
                          ? 'TRAIN FULL'
                          : 'COUPLE CAR'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* PAUSE OVERLAY */}
      {hud.paused && (hud.state === 'RIDING' || hud.state === 'BOSS') && (
        <div className="iw-overlay">
          <div className="iw-broadsheet iw-parchment">
            <p className="iw-kicker">Emergency Brake Pulled</p>
            <h2 className="iw-title-main" style={{ fontSize: 30 }}>
              Train Halted
            </h2>
            <p className="iw-copy">
              Active Synergies:{' '}
              {hud.synergies.length > 0
                ? hud.synergies.map((s) => s.name).join(' · ')
                : 'None linked yet — visit the Depot to reorder cars.'}
            </p>
            <div className="iw-row">
              <button
                type="button"
                className="iw-btn iw-btn-brass"
                onClick={handleTogglePause}
              >
                RELEASE BRAKES
              </button>
              <button type="button" className="iw-btn" onClick={toggleMute}>
                <SoundIcon muted={muted} />
                {muted ? 'UNMUTE' : 'MUTE'}
              </button>
              <button type="button" className="iw-btn" onClick={handleStart}>
                RESTART RUN
              </button>
              <Link className="iw-btn" href="/">
                MAIN ARCADE
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY / GAME OVER DISPATCH */}
      {(hud.state === 'VICTORY' || hud.state === 'GAME_OVER') && (
        <div className="iw-overlay">
          <div className="iw-broadsheet iw-parchment">
            <div className="iw-crest-row">
              <span className="iw-rule" />
              <CrestIcon size={28} />
              <span className="iw-rule" />
            </div>
            <p className="iw-kicker">
              {hud.state === 'VICTORY'
                ? 'Terminus Dispatch · Line Cleared'
                : 'Line Dispatch · Derailment Report'}
            </p>
            <h2 className="iw-title-main" style={{ fontSize: 32 }}>
              {hud.state === 'VICTORY'
                ? 'Golden Burrow Terminus!'
                : 'Boiler Down'}
            </h2>
            <p className="iw-copy">
              {hud.state === 'VICTORY'
                ? 'The Iron Cougar Dreadnought plunged into the storm gorge! Dora and Enzo pull into Golden Burrow Terminus with brass whistle blazing.'
                : 'The Brass Locomotive took too much damage. Reorder your cars for stronger synergies and steam out again.'}
            </p>
            <div className="iw-stats-grid">
              <div className="iw-stat-cell">
                <strong>{hud.stats.score.toLocaleString()}</strong>
                <span>Final Score</span>
              </div>
              <div className="iw-stat-cell">
                <strong>{fmtTime(hud.stats.timeSeconds)}</strong>
                <span>Run Time</span>
              </div>
              <div className="iw-stat-cell">
                <strong>{hud.stats.raidersDefeated}</strong>
                <span>Raiders Cleared</span>
              </div>
            </div>
            <div className="iw-row">
              <button
                type="button"
                className="iw-btn iw-btn-brass"
                onClick={handleStart}
              >
                RIDE AGAIN
              </button>
              <Link className="iw-btn" href="/">
                MAIN ARCADE
              </Link>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
