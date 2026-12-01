'use client';
// Chinchilla Cosmic Odyssey: The Great Hay-Heist — client page, input wiring, HUD,
// Hangar Ship Upgrade Workshop, 2D Data-Vault minigame, and save storage.
// Rules live in lib/cosmic-odyssey-game.ts; 3D rendering lives in lib/cosmic-odyssey-scene.ts; audio lives in ./sound.ts.

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type Game,
  type GameState,
  type MissionStats,
  type SaveData,
  type SectorId,
  type ShipUpgrades,
  type UpgradeId,
  type VaultHackState,
  BOSS_PELLET_QUOTA,
  DT,
  NO_INPUT,
  SAVE_KEY,
  SECTORS,
  UPGRADE_DEFS,
  buyUpgrade,
  canAffordAnyUpgrade,
  canBuyUpgrade,
  closeVaultHack,
  computeMissionRank,
  freshSave,
  getSectorDef,
  getUpgradeCost,
  hoverSector,
  isSectorUnlocked,
  newGame,
  openGalaxyMap,
  openVaultHack,
  parseSave,
  recordVictory,
  retryCurrentStage,
  selectSector,
  startGame,
  step,
  triggerVaultLock,
} from '@/lib/cosmic-odyssey-game';
import { CosmicOdysseyScene } from '@/lib/cosmic-odyssey-scene';
import { CosmicSound } from './sound';
import './cosmic-odyssey.css';

const SOUND_KEY = 'cosmic-odyssey-sound-v1';

function readSave(): SaveData {
  try {
    return parseSave(localStorage.getItem(SAVE_KEY)) ?? freshSave();
  } catch {
    return freshSave();
  }
}

function writeSave(data: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Private browsing mode: keep playing unsaved.
  }
}

function readMuted(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) === 'muted';
  } catch {
    return false;
  }
}

function writeMuted(muted: boolean): void {
  try {
    localStorage.setItem(SOUND_KEY, muted ? 'muted' : 'on');
  } catch {
    // Ignore storage errors.
  }
}

function formatTime(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

interface ProjectedTag {
  id: SectorId;
  x: number;
  y: number;
  on: boolean;
}

interface PlateView {
  id: number;
  slot: string;
  cracked: boolean;
  detached: boolean;
}

interface UpgradeView {
  id: UpgradeId;
  level: number;
  cost: number | null;
  canBuy: boolean;
}

interface HudSnapshot {
  state: GameState;
  paused: boolean;
  currentSector: SectorId;
  unlockedSectors: SectorId[];
  clearedSectors: SectorId[];
  sectorPellets: number;
  totalPellets: number;
  pelletCurrency: number;
  upgrades: ShipUpgrades;
  upgradeViews: UpgradeView[];
  hasAffordableUpgrade: boolean;
  score: number;
  banner: string;
  sectorComplete: boolean;
  nearVault: boolean;
  vaultHack: VaultHackState | null;
  shipHp: number;
  shipMaxHp: number;
  boostCd: number;
  beamActive: boolean;
  bossHp: number;
  bossMaxHp: number;
  bossPhase: 1 | 2;
  bossPlates: PlateView[];
  hasBoss: boolean;
  stats: MissionStats;
  aimActive: boolean;
  aimPx: number;
  aimPy: number;
}

function makeSnapshot(
  g: Game,
  aim: { active: boolean; px: number; py: number },
): HudSnapshot {
  return {
    state: g.state,
    paused: g.paused,
    currentSector: g.currentSector,
    unlockedSectors: [...g.unlockedSectors],
    clearedSectors: [...g.clearedSectors],
    sectorPellets: g.sectorPellets,
    totalPellets: g.totalPellets,
    pelletCurrency: g.pelletCurrency,
    upgrades: { ...g.upgrades },
    upgradeViews: UPGRADE_DEFS.map((u) => ({
      id: u.id,
      level: u.id === 'repair' ? 1 : g.upgrades[u.id],
      cost: getUpgradeCost(g, u.id),
      canBuy: canBuyUpgrade(g, u.id),
    })),
    hasAffordableUpgrade: canAffordAnyUpgrade(g),
    score: g.score,
    banner: g.banner,
    sectorComplete: g.sectorComplete,
    nearVault: g.nearVault,
    vaultHack: g.vaultHack ? { ...g.vaultHack } : null,
    shipHp: g.ship.hp,
    shipMaxHp: g.ship.maxHp,
    boostCd: g.ship.boostCd,
    beamActive: g.ship.beamActive,
    bossHp: g.boss ? g.boss.hp : 0,
    bossMaxHp: g.boss ? g.boss.maxHp : 1,
    bossPhase: g.boss ? g.boss.phase : 1,
    bossPlates: g.boss
      ? g.boss.plates.map((p) => ({
          id: p.id,
          slot: p.slot,
          cracked: p.cracked,
          detached: p.detached,
        }))
      : [],
    hasBoss: g.boss !== null,
    stats: {
      ...g.stats,
      sectorsCleared: [...g.stats.sectorsCleared],
    },
    aimActive: aim.active,
    aimPx: aim.px,
    aimPy: aim.py,
  };
}

export default function CosmicOdysseyPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<CosmicOdysseyScene | null>(null);
  const soundRef = useRef<CosmicSound | null>(null);
  const gameRef = useRef<Game>(newGame(2026));
  const saveRef = useRef<SaveData>(freshSave());

  const heldRef = useRef<Record<string, boolean>>({});
  const interactEdgeRef = useRef(false);
  const boostEdgeRef = useRef(false);
  const aimRef = useRef({ x: 0, y: 0, px: 0, py: 0, active: false });

  const [save, setSave] = useState<SaveData>(freshSave);
  const [muted, setMuted] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [showHangar, setShowHangar] = useState(false);
  const [focusedSector, setFocusedSector] = useState<SectorId>('hay-field');
  const [mapTags, setMapTags] = useState<ProjectedTag[]>([]);
  const [hud, setHud] = useState<HudSnapshot>(() =>
    makeSnapshot(newGame(2026), { active: false, px: 0, py: 0 }),
  );

  const showHangarRef = useRef(false);
  useEffect(() => {
    showHangarRef.current = showHangar;
  }, [showHangar]);

  const syncHud = useCallback(() => {
    setHud(makeSnapshot(gameRef.current, aimRef.current));
  }, []);

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  useEffect(() => {
    const loaded = readSave();
    saveRef.current = loaded;
    const isMuted = readMuted();

    const snd = new CosmicSound();
    snd.setMuted(isMuted);
    soundRef.current = snd;

    queueMicrotask(() => {
      setSave(loaded);
      setMuted(isMuted);
    });

    const unlockAudio = () => snd.start();
    window.addEventListener('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio);
    document.querySelector('main')?.setAttribute('data-ready', 'true');

    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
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

  const handleToggleHangar = useCallback(() => {
    const g = gameRef.current;
    if (
      g.state !== 'GALAXY_MAP' &&
      g.state !== 'EXPLORING' &&
      g.state !== 'BOSS_FIGHT'
    ) {
      return;
    }
    soundRef.current?.ui(true);
    setShowHangar((prev) => {
      const next = !prev;
      if (g.state === 'EXPLORING' || g.state === 'BOSS_FIGHT') {
        g.paused = next;
      }
      return next;
    });
    syncHud();
  }, [syncHud]);

  const handleBuyUpgrade = useCallback(
    (id: UpgradeId) => {
      const g = gameRef.current;
      soundRef.current?.start();
      const ok = buyUpgrade(g, id);
      if (ok) {
        soundRef.current?.fx(g.events);
      } else {
        soundRef.current?.ui(false);
      }
      syncHud();
    },
    [syncHud],
  );

  const handleStartGame = useCallback(() => {
    soundRef.current?.start();
    soundRef.current?.ui(true);
    const g = newGame(Date.now() & 0xffff || 2026);
    startGame(g);
    gameRef.current = g;
    setShowHangar(false);
    setFocusedSector('hay-field');
    syncHud();
  }, [syncHud]);

  const handleOpenMap = useCallback(() => {
    soundRef.current?.ui(true);
    const g = gameRef.current;
    openGalaxyMap(g);
    setShowHangar(false);
    setFocusedSector(g.currentSector);
    syncHud();
  }, [syncHud]);

  const handleSelectSector = useCallback(
    (id: SectorId) => {
      const g = gameRef.current;
      soundRef.current?.start();
      if (!isSectorUnlocked(g, id)) {
        soundRef.current?.ui(false);
        setFocusedSector(id);
        syncHud();
        return;
      }
      soundRef.current?.ui(true);
      selectSector(g, id);
      setShowHangar(false);
      heldRef.current = {};
      interactEdgeRef.current = false;
      boostEdgeRef.current = false;
      setFocusedSector(id);
      syncHud();
    },
    [syncHud],
  );

  const handleRetry = useCallback(() => {
    soundRef.current?.ui(true);
    retryCurrentStage(gameRef.current);
    setShowHangar(false);
    heldRef.current = {};
    syncHud();
  }, [syncHud]);

  const handleTogglePause = useCallback(() => {
    const g = gameRef.current;
    if (showHangarRef.current) {
      setShowHangar(false);
      if (g.state === 'EXPLORING' || g.state === 'BOSS_FIGHT') g.paused = false;
      syncHud();
      return;
    }
    if (g.state !== 'EXPLORING' && g.state !== 'BOSS_FIGHT') return;
    if (g.vaultHack) {
      closeVaultHack(g);
      syncHud();
      return;
    }
    g.paused = !g.paused;
    soundRef.current?.ui(true);
    syncHud();
  }, [syncHud]);

  const handleOpenVault = useCallback(() => {
    const g = gameRef.current;
    if (openVaultHack(g)) {
      soundRef.current?.fx(g.events);
      syncHud();
    }
  }, [syncHud]);

  const handleVaultLock = useCallback(() => {
    const g = gameRef.current;
    const outcome = triggerVaultLock(g);
    if (outcome !== 'none') {
      soundRef.current?.fx(g.events);
      if (outcome === 'hit') soundRef.current?.ui(true);
      syncHud();
    }
  }, [syncHud]);

  const handleCloseVault = useCallback(() => {
    closeVaultHack(gameRef.current);
    soundRef.current?.ui(true);
    syncHud();
  }, [syncHud]);

  // Main Three.js & fixed-timestep simulation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let sc: CosmicOdysseyScene;
    try {
      sc = new CosmicOdysseyScene(canvas);
    } catch {
      queueMicrotask(() => setWebglError(true));
      return;
    }
    sceneRef.current = sc;

    const handleResize = () =>
      sc.resize(canvas.clientWidth, canvas.clientHeight);
    handleResize();
    const ro = new ResizeObserver(handleResize);
    ro.observe(canvas);

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let elapsed = 0;
    let frameCount = 0;
    let recordedVictory = false;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      elapsed += dt;

      const g = gameRef.current;
      if (g.state !== 'VICTORY') recordedVictory = false;

      acc += dt;
      while (acc >= DT) {
        acc -= DT;
        const h = heldRef.current;
        const steerX = (h.right ? 1 : 0) - (h.left ? 1 : 0);
        const thrustZ = (h.fwd ? 1 : 0) - (h.back ? 1 : 0);
        const climbY = (h.up ? 1 : 0) - (h.down ? 1 : 0);

        const inBoss = g.state === 'BOSS_FIGHT';
        const beam = inBoss
          ? Boolean(h.beam || h.rmb)
          : Boolean(h.beam || h.lmb || h.space);
        const fire = inBoss
          ? Boolean(h.fire || h.lmb || h.space)
          : Boolean(h.fire || h.rmb);

        step(
          g,
          {
            ...NO_INPUT,
            steerX,
            thrustZ,
            climbY,
            aimX: aimRef.current.active ? aimRef.current.x : 0,
            aimY: aimRef.current.active ? aimRef.current.y : 0,
            beam,
            fire,
            interact: interactEdgeRef.current,
            boost: boostEdgeRef.current,
          },
          DT,
        );
        interactEdgeRef.current = false;
        boostEdgeRef.current = false;

        if (g.events.length > 0) {
          sc.handleEvents(g.events);
          soundRef.current?.fx(g.events);
          if (g.events.some((ev) => ev.k === 'victory') && !recordedVictory) {
            recordedVictory = true;
            const nextSave = recordVictory(saveRef.current, g);
            writeSave(nextSave);
            setSave(nextSave);
          }
        }
      }

      soundRef.current?.update(
        g.state,
        g.ship.beamActive,
        g.ship.beamTargetId !== null,
        g.ship.thrust,
        g.paused,
      );

      sc.render(g, elapsed, dt);

      if (++frameCount % 3 === 0) {
        if (g.state === 'GALAXY_MAP') {
          setMapTags(
            SECTORS.map((s) => {
              const p = sc.project(s.mapPos.x, s.mapPos.y + 3.0, s.mapPos.z);
              return { id: s.id, x: p.x, y: p.y, on: p.on };
            }),
          );
        }
        setHud(makeSnapshot(g, aimRef.current));
      }
    };

    raf = requestAnimationFrame(loop);

    (
      window as unknown as {
        __cosmicOdyssey?: () => Game;
      }
    ).__cosmicOdyssey = () => gameRef.current;

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      sc.dispose();
      sceneRef.current = null;
    };
  }, []);

  // Keyboard & visibility listeners
  useEffect(() => {
    const MAP: Record<string, string> = {
      KeyA: 'left',
      ArrowLeft: 'left',
      KeyD: 'right',
      ArrowRight: 'right',
      KeyW: 'fwd',
      ArrowUp: 'fwd',
      KeyS: 'back',
      ArrowDown: 'back',
      KeyQ: 'up',
      KeyC: 'down',
      KeyZ: 'down',
      KeyE: 'beam',
      KeyF: 'fire',
      KeyJ: 'fire',
      Space: 'space',
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      const code = ev.code;
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(
          code,
        )
      ) {
        ev.preventDefault();
      }
      const g = gameRef.current;

      if (code === 'KeyM' && !ev.repeat) {
        toggleMute();
        return;
      }

      if (code === 'KeyU' && !ev.repeat && !g.vaultHack) {
        handleToggleHangar();
        return;
      }

      if (g.vaultHack && !ev.repeat) {
        if (code === 'Space' || code === 'Enter') {
          if (g.vaultHack.completed || g.vaultHack.failed) handleCloseVault();
          else handleVaultLock();
        } else if (code === 'Escape') {
          handleCloseVault();
        }
        return;
      }

      if ((code === 'Escape' || code === 'KeyP') && !ev.repeat) {
        handleTogglePause();
        return;
      }

      if (
        code === 'KeyG' &&
        !ev.repeat &&
        g.state === 'EXPLORING' &&
        !g.paused
      ) {
        handleOpenMap();
        return;
      }

      if (
        code === 'KeyV' &&
        !ev.repeat &&
        g.state === 'EXPLORING' &&
        !g.paused
      ) {
        interactEdgeRef.current = true;
        return;
      }

      if (
        (code === 'KeyB' || code === 'ShiftLeft' || code === 'ShiftRight') &&
        !ev.repeat &&
        (g.state === 'EXPLORING' || g.state === 'BOSS_FIGHT') &&
        !g.paused
      ) {
        boostEdgeRef.current = true;
        return;
      }

      const mapped = MAP[code];
      if (mapped) heldRef.current[mapped] = true;
    };

    const onKeyUp = (ev: KeyboardEvent) => {
      const mapped = MAP[ev.code];
      if (mapped) heldRef.current[mapped] = false;
    };

    const onBlur = () => {
      heldRef.current = {};
      const g = gameRef.current;
      if (
        (g.state === 'EXPLORING' || g.state === 'BOSS_FIGHT') &&
        !g.paused &&
        !g.vaultHack
      ) {
        g.paused = true;
        syncHud();
      }
    };

    const onVisibility = () => {
      if (document.hidden) onBlur();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [
    syncHud,
    handleCloseVault,
    handleOpenMap,
    handleToggleHangar,
    handleTogglePause,
    handleVaultLock,
    toggleMute,
  ]);

  const handleCanvasPointerMove = useCallback(
    (ev: React.PointerEvent<HTMLCanvasElement>) => {
      const cv = canvasRef.current;
      if (!cv) return;
      const rect = cv.getBoundingClientRect();
      const nx = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      aimRef.current = {
        x: nx,
        y: ny,
        px: ev.clientX - rect.left,
        py: ev.clientY - rect.top,
        active: true,
      };

      const g = gameRef.current;
      if (
        g.state === 'GALAXY_MAP' &&
        !showHangarRef.current &&
        sceneRef.current
      ) {
        const picked = sceneRef.current.pickMapNode(nx, ny);
        hoverSector(g, picked);
        if (picked) setFocusedSector(picked);
      }
    },
    [],
  );

  const handleCanvasPointerDown = useCallback(
    (ev: React.PointerEvent<HTMLCanvasElement>) => {
      const cv = canvasRef.current;
      const g = gameRef.current;
      if (!cv || showHangarRef.current) return;
      soundRef.current?.start();

      if (g.state === 'GALAXY_MAP' && sceneRef.current) {
        const rect = cv.getBoundingClientRect();
        const nx = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
        const picked = sceneRef.current.pickMapNode(nx, ny);
        if (picked) {
          handleSelectSector(picked);
        }
        return;
      }

      if (g.state === 'EXPLORING' || g.state === 'BOSS_FIGHT') {
        if (ev.button === 2) heldRef.current.rmb = true;
        else heldRef.current.lmb = true;
      }
    },
    [handleSelectSector],
  );

  const handleCanvasPointerUp = useCallback(
    (ev: React.PointerEvent<HTMLCanvasElement>) => {
      if (ev.button === 2) heldRef.current.rmb = false;
      else heldRef.current.lmb = false;
    },
    [],
  );

  const handleCanvasPointerLeave = useCallback(() => {
    aimRef.current.active = false;
    heldRef.current.lmb = false;
    heldRef.current.rmb = false;
  }, []);

  const holdTouch = (key: string) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      heldRef.current[key] = true;
    },
    onPointerUp: () => {
      heldRef.current[key] = false;
    },
    onPointerLeave: () => {
      heldRef.current[key] = false;
    },
    onPointerCancel: () => {
      heldRef.current[key] = false;
    },
  });

  const activeSectorDef = getSectorDef(hud.currentSector);
  const previewSectorDef = getSectorDef(focusedSector);
  const previewUnlocked = hud.unlockedSectors.includes(focusedSector);
  const bossUnlocked = hud.unlockedSectors.includes('meowthra-hoard');
  const hpPct = Math.max(
    0,
    Math.min(100, (hud.shipHp / Math.max(1, hud.shipMaxHp)) * 100),
  );
  const quotaPct = Math.max(
    0,
    Math.min(
      100,
      (hud.sectorPellets / Math.max(1, activeSectorDef.pelletQuota)) * 100,
    ),
  );
  const bossHpPct = Math.max(
    0,
    Math.min(100, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100),
  );
  const anyCrackedPlate = hud.bossPlates.some((p) => p.cracked && !p.detached);
  const rank = computeMissionRank(hud.stats);

  return (
    <main className="co-shell">
      <canvas
        ref={canvasRef}
        className="co-canvas"
        aria-label="Chinchilla Cosmic Odyssey 3D viewport"
        onPointerMove={handleCanvasPointerMove}
        onPointerDown={handleCanvasPointerDown}
        onPointerUp={handleCanvasPointerUp}
        onPointerLeave={handleCanvasPointerLeave}
        onContextMenu={(e) => e.preventDefault()}
      />

      {hud.state === 'BOSS_FIGHT' && <div className="co-boss-vignette" />}

      {webglError && (
        <div className="co-overlay">
          <div className="co-card co-panel">
            <h2>WebGL unavailable</h2>
            <p className="co-copy">
              This browser could not create a WebGL 2 context for Chinchilla
              Cosmic Odyssey.
            </p>
            <div className="co-row">
              <Link className="co-btn co-btn-gold" href="/">
                MAIN ARCADE
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Reticle during active flight */}
      {(hud.state === 'EXPLORING' || hud.state === 'BOSS_FIGHT') &&
        !hud.paused &&
        !hud.vaultHack &&
        !showHangar &&
        hud.aimActive && (
          <div
            className={`co-reticle${hud.beamActive ? ' beaming' : ''}`}
            style={{ left: `${hud.aimPx}px`, top: `${hud.aimPy}px` }}
          />
        )}

      {/* TITLE SCREEN */}
      {hud.state === 'TITLE' && (
        <div className="co-overlay title-bg">
          <div className="co-card co-panel">
            <p className="co-title-kicker">Dora &amp; Enzo Present</p>
            <h1 className="co-title-main">Chinchilla Cosmic Odyssey</h1>
            <p className="co-title-sub">The Great Hay-Heist</p>
            <p className="co-copy">
              Meowthra, the Feline Hoarder, has scattered the Golden Timothy
              across the Chinchilla Constellation! Board{' '}
              <strong>The Sunflower Seed</strong>, reel in glowing green hay
              pellets with the Tractor Beam, upgrade your ship in the Hangar
              Workshop, crack Data-Vaults, and defeat Meowthra!
            </p>
            {save.achievementGalacticHayMaster && (
              <div className="co-achievement">
                <span className="co-achievement-badge">🏆</span>
                <div>
                  <strong>Galactic Hay-Master Unlocked</strong>
                  <div style={{ fontSize: 12, color: '#d7e7ff' }}>
                    Best Score: {save.bestScore.toLocaleString()}
                    {save.bestTimeSeconds !== null
                      ? ` · Best Time: ${formatTime(save.bestTimeSeconds)}`
                      : ''}
                  </div>
                </div>
              </div>
            )}
            <div className="co-row">
              <button
                type="button"
                id="co-start"
                className="co-btn co-btn-gold"
                onClick={handleStartGame}
              >
                START GAME
              </button>
              <button type="button" className="co-btn" onClick={toggleMute}>
                {muted ? '🔇 Muted' : '🔊 Sound On'}
              </button>
              <Link className="co-btn" href="/">
                MAIN ARCADE
              </Link>
            </div>
            <p
              className="co-copy"
              style={{
                marginTop: 14,
                marginBottom: 0,
                fontSize: 12,
                color: '#b4c9ec',
              }}
            >
              <span className="co-kbd">WASD</span> /{' '}
              <span className="co-kbd">Arrows</span> Fly ·{' '}
              <span className="co-kbd">Q</span>/
              <span className="co-kbd">C</span> Altitude ·{' '}
              <span className="co-kbd">B</span>/
              <span className="co-kbd">Shift</span> Boost ·{' '}
              <span className="co-kbd">U</span> Upgrades ·{' '}
              <span className="co-kbd">V</span> Hack Vault
            </p>
          </div>
        </div>
      )}

      {/* TOP HUD BAR */}
      {(hud.state === 'GALAXY_MAP' ||
        hud.state === 'EXPLORING' ||
        hud.state === 'BOSS_FIGHT') && (
        <div className="co-hud-top">
          <div className="co-stats-box co-panel">
            <div className="co-stat-row">
              <span>Shields</span>
              <span>
                {Math.ceil(hud.shipHp)} / {hud.shipMaxHp}
              </span>
            </div>
            <div className="co-bar">
              <div
                className={`co-bar-fill ${hpPct < 35 ? 'hp-low' : 'hp'}`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
            <div className="co-stat-row" style={{ marginBottom: 0 }}>
              <span>🌿 Bank: {hud.pelletCurrency}</span>
              <span>★ {hud.score.toLocaleString()}</span>
            </div>
            <div className="co-upgrade-pills">
              <span className="co-mini-badge">🧲 Lv{hud.upgrades.beam}</span>
              <span className="co-mini-badge">🌻 Lv{hud.upgrades.blaster}</span>
              <span className="co-mini-badge">🛡️ Lv{hud.upgrades.shields}</span>
              <span className="co-mini-badge">
                🚀 Lv{hud.upgrades.thrusters}
              </span>
              {(hud.state === 'EXPLORING' || hud.state === 'BOSS_FIGHT') && (
                <span
                  className="co-mini-badge"
                  style={{
                    color: hud.boostCd <= 0 ? '#7ef5a6' : '#9fb0d4',
                  }}
                >
                  {hud.boostCd <= 0
                    ? '⚡ BOOST READY [B]'
                    : `⚡ ${hud.boostCd.toFixed(1)}s`}
                </span>
              )}
            </div>
          </div>

          {hud.state === 'GALAXY_MAP' && (
            <div className="co-center-hud co-panel">
              <h2 className="co-sector-title">
                Chinchilla Constellation · Galaxy Map
              </h2>
              <div style={{ fontSize: 12, color: '#cde0ff' }}>
                Hoard Quota: {Math.min(hud.totalPellets, BOSS_PELLET_QUOTA)} /{' '}
                {BOSS_PELLET_QUOTA} Hay Pellets{' '}
                {bossUnlocked
                  ? '— BOSS NODE UNLOCKED!'
                  : 'to unlock Meowthra’s Hoard'}
              </div>
            </div>
          )}

          {hud.state === 'EXPLORING' && (
            <div className="co-center-hud co-panel">
              <h2 className="co-sector-title">{activeSectorDef.name}</h2>
              <div className="co-stat-row">
                <span>Sector Quota</span>
                <span>
                  {hud.sectorPellets} / {activeSectorDef.pelletQuota}
                  {hud.sectorComplete ? ' ✓' : ''}
                </span>
              </div>
              <div
                className="co-bar"
                style={{ marginBottom: hud.sectorComplete ? 6 : 0 }}
              >
                <div
                  className="co-bar-fill quota"
                  style={{ width: `${quotaPct}%` }}
                />
              </div>
              {hud.sectorComplete && (
                <button
                  type="button"
                  className="co-btn co-btn-emerald"
                  style={{ padding: '5px 12px', fontSize: 11 }}
                  onClick={handleOpenMap}
                >
                  Warp to Galaxy Map [G]
                </button>
              )}
            </div>
          )}

          {hud.state === 'BOSS_FIGHT' && hud.hasBoss && (
            <div
              className="co-center-hud co-panel"
              style={{ borderColor: 'rgba(255, 92, 108, 0.65)' }}
            >
              <h2 className="co-boss-title">
                MEOWTHRA, THE FELINE HOARDER · PHASE {hud.bossPhase}
              </h2>
              <div className="co-bar" style={{ marginBottom: 4 }}>
                <div
                  className="co-bar-fill boss"
                  style={{ width: `${bossHpPct}%` }}
                />
              </div>
              <div className="co-plate-pips">
                <span>CRATE ARMOR:</span>
                {hud.bossPlates.map((pl) => (
                  <span
                    key={pl.id}
                    className={`co-pip ${pl.detached ? '' : pl.cracked ? 'cracked' : 'intact'}`}
                    title={pl.slot}
                  />
                ))}
                {anyCrackedPlate && (
                  <span style={{ color: '#ffe066' }}>YANK [E / RMB]!</span>
                )}
              </div>
            </div>
          )}

          <div className="co-top-actions">
            <button
              type="button"
              id="co-hangar-btn"
              className={`co-btn ${hud.hasAffordableUpgrade ? 'co-btn-emerald' : ''}`}
              onClick={handleToggleHangar}
            >
              🔧 Upgrades [U]{hud.hasAffordableUpgrade ? ' •' : ''}
            </button>
            {hud.state === 'EXPLORING' && (
              <button type="button" className="co-btn" onClick={handleOpenMap}>
                Map [G]
              </button>
            )}
            <button type="button" className="co-btn" onClick={toggleMute}>
              {muted ? '🔇' : '🔊'}
            </button>
            {(hud.state === 'EXPLORING' || hud.state === 'BOSS_FIGHT') && (
              <button
                type="button"
                className="co-btn"
                onClick={handleTogglePause}
              >
                Pause
              </button>
            )}
            <Link className="co-btn" href="/">
              MAIN ARCADE
            </Link>
          </div>
        </div>
      )}

      {/* BANNER TOAST */}
      {hud.banner &&
        !showHangar &&
        (hud.state === 'GALAXY_MAP' ||
          hud.state === 'EXPLORING' ||
          hud.state === 'BOSS_FIGHT') && (
          <div className="co-banner co-panel">{hud.banner}</div>
        )}

      {/* 3D GALAXY MAP FLOATING LABELS & DOCK CARD */}
      {hud.state === 'GALAXY_MAP' && !showHangar && (
        <>
          {mapTags.map((tag) => {
            if (!tag.on) return null;
            const def = getSectorDef(tag.id);
            const unlocked = hud.unlockedSectors.includes(tag.id);
            const cleared = hud.clearedSectors.includes(tag.id);
            return (
              <button
                key={tag.id}
                type="button"
                className={`co-map-tag${!unlocked ? ' locked' : ''}${focusedSector === tag.id ? ' active' : ''}`}
                style={{ left: `${tag.x}px`, top: `${tag.y}px` }}
                onMouseEnter={() => {
                  hoverSector(gameRef.current, tag.id);
                  setFocusedSector(tag.id);
                }}
                onClick={() => handleSelectSector(tag.id)}
              >
                {!unlocked ? '🔒 ' : cleared ? '✓ ' : def.isBoss ? '🐱 ' : '★ '}
                {def.name}
              </button>
            );
          })}

          <div className="co-map-dock co-panel">
            <div className="co-map-sector-pills">
              {SECTORS.map((s) => {
                const unlocked = hud.unlockedSectors.includes(s.id);
                const cleared = hud.clearedSectors.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    className={`co-btn ${
                      focusedSector === s.id
                        ? s.isBoss
                          ? 'co-btn-danger'
                          : 'co-btn-gold'
                        : ''
                    }`}
                    onClick={() => {
                      setFocusedSector(s.id);
                      hoverSector(gameRef.current, s.id);
                    }}
                  >
                    {!unlocked ? '🔒 ' : cleared ? '✓ ' : ''}
                    {s.name}
                  </button>
                );
              })}
            </div>

            <div className="co-map-body">
              <div className="co-map-info">
                <h2>
                  {previewSectorDef.name}{' '}
                  <span
                    style={{ fontSize: 12, color: previewSectorDef.accent }}
                  >
                    ({previewSectorDef.subtitle})
                  </span>
                </h2>
                <p>{previewSectorDef.description}</p>
                <p style={{ marginTop: 4, fontSize: 12, color: '#9de8b2' }}>
                  Reward: {previewSectorDef.rewardText}
                </p>
              </div>
              <div className="co-row" style={{ marginTop: 0 }}>
                <button
                  type="button"
                  className={`co-btn ${hud.hasAffordableUpgrade ? 'co-btn-emerald' : ''}`}
                  onClick={handleToggleHangar}
                >
                  🔧 Hangar ({hud.pelletCurrency} 🌿)
                </button>
                <button
                  type="button"
                  id="co-warp"
                  disabled={!previewUnlocked}
                  className={`co-btn ${previewSectorDef.isBoss ? 'co-btn-danger' : 'co-btn-gold'}`}
                  onClick={() => handleSelectSector(focusedSector)}
                >
                  {previewUnlocked
                    ? previewSectorDef.isBoss
                      ? 'FACE MEOWTHRA'
                      : 'LAUNCH SECTOR'
                    : previewSectorDef.isBoss
                      ? `LOCKED (${hud.totalPellets}/${BOSS_PELLET_QUOTA} PELLETS)`
                      : 'LOCKED — CLEAR PREVIOUS SECTOR'}
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* HANGAR SHIP UPGRADE WORKSHOP MODAL */}
      {showHangar && (
        <div className="co-overlay">
          <div
            className="co-hangar-card co-panel"
            style={{ borderColor: 'rgba(255, 218, 102, 0.65)' }}
          >
            <div className="co-hangar-header">
              <div>
                <p className="co-title-kicker" style={{ marginBottom: 2 }}>
                  Enzo&apos;s Starfighter Workshop
                </p>
                <h2 style={{ margin: 0, fontSize: 23, color: '#ffe694' }}>
                  The Sunflower Seed — Ship Upgrades
                </h2>
              </div>
              <div className="co-currency-pill">
                🌿 {hud.pelletCurrency} Hay Pellets Available
              </div>
            </div>
            <p className="co-copy" style={{ marginBottom: 12, fontSize: 13 }}>
              Spend harvested pellets to bolt upgrades directly onto your 3D
              ship. Spending pellets here never lowers your Meowthra Boss Quota!
            </p>

            <div className="co-upgrade-grid">
              {UPGRADE_DEFS.map((def) => {
                const view = hud.upgradeViews.find((v) => v.id === def.id);
                const level = view?.level ?? 1;
                const cost = view?.cost ?? null;
                const affordable = view?.canBuy ?? false;
                const isMax = def.id !== 'repair' && level >= def.maxLevel;
                const nextNote =
                  def.id === 'repair'
                    ? def.tierNotes[0]
                    : isMax
                      ? `MAXED: ${def.tierNotes[def.maxLevel - 1]}`
                      : `Next → ${def.tierNotes[level]}`;
                return (
                  <div
                    key={def.id}
                    className={`co-upgrade-tile${affordable ? ' ready' : ''}`}
                  >
                    <div>
                      <div className="co-upgrade-head">
                        <strong>
                          {def.icon} {def.name}
                        </strong>
                        {def.id !== 'repair' && (
                          <div className="co-tier-pips">
                            {[1, 2, 3].map((t) => (
                              <span
                                key={t}
                                className={`co-tier-pip${level >= t ? ' on' : ''}`}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                      <p className="co-upgrade-desc" style={{ marginTop: 4 }}>
                        {def.description}
                      </p>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        marginTop: 4,
                      }}
                    >
                      <span className="co-upgrade-note">{nextNote}</span>
                      <button
                        type="button"
                        disabled={!affordable}
                        className={`co-btn ${affordable ? 'co-btn-emerald' : ''}`}
                        style={{ padding: '6px 12px', fontSize: 12 }}
                        onClick={() => handleBuyUpgrade(def.id)}
                      >
                        {isMax
                          ? 'MAX'
                          : def.id === 'repair' && hud.shipHp >= hud.shipMaxHp
                            ? 'FULL'
                            : `BUY · ${cost ?? 0} 🌿`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="co-row" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="co-btn co-btn-gold"
                onClick={handleToggleHangar}
              >
                DONE [U / ESC]
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM PROMPTS DURING FLIGHT */}
      {(hud.state === 'EXPLORING' || hud.state === 'BOSS_FIGHT') &&
        !hud.paused &&
        !hud.vaultHack &&
        !showHangar && (
          <div className="co-bottom-hud">
            {hud.state === 'EXPLORING' && hud.nearVault && (
              <button
                type="button"
                className="co-btn co-btn-emerald"
                onClick={handleOpenVault}
              >
                ⚡ HACK ANCIENT DATA-VAULT [V] (+6 PELLETS)
              </button>
            )}
            <div className="co-hint-pill co-panel">
              {hud.state === 'EXPLORING' ? (
                <>
                  Hold <span className="co-kbd">Click</span> /{' '}
                  <span className="co-kbd">E</span> /{' '}
                  <span className="co-kbd">Space</span> Tractor Beam ·{' '}
                  <span className="co-kbd">RMB</span> /{' '}
                  <span className="co-kbd">F</span> Blaster ·{' '}
                  <span className="co-kbd">B</span> Boost ·{' '}
                  <span className="co-kbd">U</span> Upgrades
                </>
              ) : (
                <>
                  Hold <span className="co-kbd">Click</span> /{' '}
                  <span className="co-kbd">Space</span> Seed-Blaster · Hold{' '}
                  <span className="co-kbd">RMB</span> /{' '}
                  <span className="co-kbd">E</span> Rip Cracked Armor ·{' '}
                  <span className="co-kbd">B</span> Dodge Boost
                </>
              )}
            </div>
          </div>
        )}

      {/* TOUCH CONTROLS */}
      {(hud.state === 'EXPLORING' || hud.state === 'BOSS_FIGHT') &&
        !hud.paused &&
        !hud.vaultHack &&
        !showHangar && (
          <div className="co-touch">
            <div className="co-touch-pad">
              <span />
              <button type="button" className="co-btn" {...holdTouch('fwd')}>
                ▲
              </button>
              <span />
              <button type="button" className="co-btn" {...holdTouch('left')}>
                ◀
              </button>
              <button type="button" className="co-btn" {...holdTouch('back')}>
                ▼
              </button>
              <button type="button" className="co-btn" {...holdTouch('right')}>
                ▶
              </button>
            </div>
            <div className="co-touch-actions">
              <button
                type="button"
                className="co-btn"
                onPointerDown={(e) => {
                  e.preventDefault();
                  boostEdgeRef.current = true;
                }}
              >
                BOOST
              </button>
              <button
                type="button"
                className="co-btn co-btn-emerald"
                {...holdTouch('beam')}
              >
                BEAM
              </button>
              <button
                type="button"
                className="co-btn co-btn-gold"
                {...holdTouch('fire')}
              >
                BLAST
              </button>
            </div>
          </div>
        )}

      {/* 2D DATA-VAULT HACKING MINIGAME OVERLAY */}
      {hud.state === 'EXPLORING' && hud.vaultHack && (
        <div className="co-overlay">
          <div
            className="co-card co-panel"
            style={{ borderColor: 'rgba(95, 245, 255, 0.7)' }}
          >
            <p className="co-title-kicker" style={{ color: '#64f5ff' }}>
              2D Sub-Routine · 3D Loop Paused
            </p>
            <h2 style={{ margin: '0 0 6px', fontSize: 22, color: '#fff3c4' }}>
              Ancient Hay-Vault Lockpick
            </h2>
            <p className="co-copy" style={{ marginBottom: 8 }}>
              {hud.vaultHack.feedback}
            </p>
            <div className="co-vault-track">
              <div
                className="co-vault-zone"
                style={{
                  left: `${hud.vaultHack.zoneStart * 100}%`,
                  width: `${(hud.vaultHack.zoneEnd - hud.vaultHack.zoneStart) * 100}%`,
                }}
              />
              <div
                className="co-vault-needle"
                style={{ left: `${hud.vaultHack.cursor * 100}%` }}
              />
            </div>
            <div className="co-stat-row" style={{ marginBottom: 12 }}>
              <span>
                Stage:{' '}
                {Math.min(
                  3,
                  hud.vaultHack.stage + (hud.vaultHack.completed ? 1 : 0),
                )}{' '}
                / 3
              </span>
              <span>Attempts Left: {hud.vaultHack.attemptsLeft}</span>
            </div>
            <div className="co-row">
              {!hud.vaultHack.completed && !hud.vaultHack.failed ? (
                <button
                  type="button"
                  className="co-btn co-btn-emerald"
                  onClick={handleVaultLock}
                >
                  LOCK FREQUENCY [SPACE]
                </button>
              ) : (
                <button
                  type="button"
                  className="co-btn co-btn-gold"
                  onClick={handleCloseVault}
                >
                  RETURN TO SHIP [SPACE]
                </button>
              )}
              <button
                type="button"
                className="co-btn"
                onClick={handleCloseVault}
              >
                CLOSE [ESC]
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE OVERLAY */}
      {hud.paused &&
        !showHangar &&
        (hud.state === 'EXPLORING' || hud.state === 'BOSS_FIGHT') && (
          <div className="co-overlay">
            <div className="co-card co-panel">
              <h2 style={{ margin: '0 0 8px', fontSize: 26, color: '#ffe484' }}>
                Mission Paused
              </h2>
              <p className="co-copy">
                The Sunflower Seed is holding steady in orbit. Dora is snacking
                on a sunflower seed while Enzo calibrates the Tractor Beam.
              </p>
              <div className="co-row">
                <button
                  type="button"
                  className="co-btn co-btn-gold"
                  onClick={handleTogglePause}
                >
                  RESUME
                </button>
                <button
                  type="button"
                  className="co-btn co-btn-emerald"
                  onClick={handleToggleHangar}
                >
                  🔧 SHIP UPGRADES
                </button>
                <button type="button" className="co-btn" onClick={toggleMute}>
                  {muted ? '🔇 Unmute' : '🔊 Mute'}
                </button>
                <button
                  type="button"
                  className="co-btn"
                  onClick={handleOpenMap}
                >
                  GALAXY MAP
                </button>
                <button type="button" className="co-btn" onClick={handleRetry}>
                  RESTART STAGE
                </button>
                <Link className="co-btn" href="/">
                  MAIN ARCADE
                </Link>
              </div>
            </div>
          </div>
        )}

      {/* GAME OVER OVERLAY */}
      {hud.state === 'GAME_OVER' && (
        <div className="co-overlay">
          <div
            className="co-card co-panel"
            style={{ borderColor: 'rgba(255, 92, 108, 0.7)' }}
          >
            <h2 style={{ margin: '0 0 8px', fontSize: 28, color: '#ff7084' }}>
              Shields Depleted!
            </h2>
            <p className="co-copy">
              The Sunflower Seed took a tumble, but Dora and Enzo&apos;s escape
              pod brought them safely back to the launch beacon. Spend your
              pellets on upgrades or jump right back in!
            </p>
            <div className="co-row">
              <button
                type="button"
                className="co-btn co-btn-gold"
                onClick={handleRetry}
              >
                {hud.currentSector === 'meowthra-hoard'
                  ? 'RETRY MEOWTHRA'
                  : 'RETRY SECTOR'}
              </button>
              <button type="button" className="co-btn" onClick={handleOpenMap}>
                GALAXY MAP &amp; HANGAR
              </button>
              <Link className="co-btn" href="/">
                MAIN ARCADE
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY & PROGRESSION SCREEN */}
      {hud.state === 'VICTORY' && (
        <div className="co-overlay victory-bg">
          <div
            className="co-card co-panel"
            style={{ width: 'min(94vw, 620px)' }}
          >
            <p className="co-title-kicker">Mission Accomplished!</p>
            <h2 className="co-title-main" style={{ fontSize: 30 }}>
              The Golden Timothy Is Home!
            </h2>
            <p className="co-copy" style={{ marginBottom: 8 }}>
              Meowthra blasted off in a cloud of cardboard boxes! Dora and Enzo
              are celebrating back at their home space station overflowing with
              glowing hay bales and sunflower seeds.
            </p>

            <div className="co-achievement">
              <span className="co-achievement-badge">🏆</span>
              <div>
                <strong style={{ color: '#ffe699', fontSize: 15 }}>
                  ACHIEVEMENT UNLOCKED: Galactic Hay-Master
                </strong>
                <div style={{ fontSize: 12, color: '#d7e7ff' }}>
                  Saved to browser storage · Victories: {save.victories}
                </div>
              </div>
            </div>

            <div className="co-stats-grid">
              <div className="co-stat-tile">
                <b>{hud.stats.pelletsCollected}</b>
                <span>Pellets</span>
              </div>
              <div className="co-stat-tile">
                <b>{hud.stats.totalScore.toLocaleString()}</b>
                <span>Score</span>
              </div>
              <div className="co-stat-tile">
                <b>{formatTime(hud.stats.timeSeconds)}</b>
                <span>Time</span>
              </div>
              <div className="co-stat-tile">
                <b>{hud.stats.damageTaken}</b>
                <span>Damage Taken</span>
              </div>
              <div className="co-stat-tile">
                <b>{hud.stats.upgradesBought}</b>
                <span>Upgrades</span>
              </div>
              <div className="co-stat-tile">
                <b>Rank {rank}</b>
                <span>Pilot Grade</span>
              </div>
            </div>

            <div className="co-row">
              <button
                type="button"
                className="co-btn co-btn-gold"
                onClick={handleStartGame}
              >
                PLAY AGAIN
              </button>
              <button type="button" className="co-btn" onClick={handleOpenMap}>
                GALAXY MAP
              </button>
              <Link className="co-btn" href="/">
                MAIN ARCADE
              </Link>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
