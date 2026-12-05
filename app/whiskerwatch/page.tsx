'use client';
// Whiskerwatch: Rodent Bastion — Hand-painted RTS Mazing Tower Defense
// 3 Andean Sanctuaries, 6 Pet Rodent & Hay-Wall Structures, 10 Master Evolutions,
// live BFS flow-field path preview, drag-box RTS hero control for Dora & Enzo, and persistent stars.

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { buildKindArtSrc } from '@/lib/whiskerwatch-art';
import {
  BUILD_DEFS,
  BUILD_ORDER,
  DT,
  MAPS,
  MAP_ORDER,
  SAVE_KEY,
  callNextWave,
  commandMoveHeroes,
  computeFlowField,
  continueEndless,
  evolveStructure,
  freshSave,
  inGrid,
  isReserved,
  isRock,
  newGame,
  parseSave,
  placeStructure,
  recordSave,
  rollHayBale,
  selectHeroes,
  sellStructure,
  setStructureTargetMode,
  startMap,
  step,
  tileKey,
  triggerDoraVolley,
  triggerEnzoSlam,
  worldToCell,
  type BuildKind,
  type CellCoord,
  type EvoBranch,
  type FlowField,
  type Game,
  type GameState,
  type MapId,
  type SaveData,
  type TargetMode,
} from '@/lib/whiskerwatch-game';
import { WhiskerwatchScene } from '@/lib/whiskerwatch-scene';
import { WhiskerwatchSound } from './sound';
import './whiskerwatch.css';

const SOUND_KEY = 'whiskerwatch-sound-v1';

interface HudSnapshot {
  state: GameState;
  paused: boolean;
  mapId: MapId;
  wave: number;
  totalWaves: number;
  endless: boolean;
  acorns: number;
  lives: number;
  maxLives: number;
  speedMul: 1 | 2;
  buildTool: BuildKind | null;
  selectedCell: CellCoord | null;
  selectedStruct: {
    kind: BuildKind;
    evo: EvoBranch | null;
    targetMode: TargetMode;
    spent: number;
    kills: number;
  } | null;
  doraSelected: boolean;
  enzoSelected: boolean;
  doraSkillCd: number;
  enzoSkillCd: number;
  pathLen: number;
  previewDelta: number | null;
  previewBlocked: boolean;
  baleCd: number;
  banner: string;
  bossHp: number;
  bossMaxHp: number;
  bossActive: boolean;
  canCallWave: boolean;
  koCount: number;
  knockbacks: number;
}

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
    // ignore storage quota errors
  }
}

function makeSnapshot(
  g: Game,
  buildTool: BuildKind | null,
  selectedCell: CellCoord | null,
  previewFlow: FlowField | null,
): HudSnapshot {
  const st = selectedCell
    ? (g.structures.get(tileKey(selectedCell.c, selectedCell.r)) ?? null)
    : null;
  const boss = g.foes.find((f) => f.alive && f.kind === 'condor');
  return {
    state: g.state,
    paused: g.paused,
    mapId: g.mapId,
    wave: g.wave,
    totalWaves: g.map.waves.length,
    endless: g.endless,
    acorns: g.acorns,
    lives: g.lives,
    maxLives: g.maxLives,
    speedMul: g.speedMul,
    buildTool,
    selectedCell,
    selectedStruct: st
      ? {
          kind: st.kind,
          evo: st.evo,
          targetMode: st.targetMode,
          spent: st.totalSpent,
          kills: st.kills,
        }
      : null,
    doraSelected: g.dora.selected,
    enzoSelected: g.enzo.selected,
    doraSkillCd: g.dora.skillCd,
    enzoSkillCd: g.enzo.skillCd,
    pathLen: g.flow.pathLen,
    previewDelta:
      previewFlow && previewFlow.valid
        ? previewFlow.pathLen - g.flow.pathLen
        : null,
    previewBlocked: Boolean(previewFlow && !previewFlow.valid),
    baleCd: g.baleCd,
    banner: g.bannerTimer > 0 ? g.banner : '',
    bossHp: boss?.hp ?? 0,
    bossMaxHp: boss?.maxHp ?? 1,
    bossActive: Boolean(boss),
    canCallWave:
      (g.endless || g.wave < g.map.waves.length) &&
      (g.state === 'READY' ||
        (g.state === 'WAVE' && g.spawnQueue.length === 0)),
    koCount: g.koCount,
    knockbacks: g.knockbacks,
  };
}

export default function WhiskerwatchPage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<Game>(newGame('courtyard', 12201));
  const sceneRef = useRef<WhiskerwatchScene>(new WhiskerwatchScene());
  const soundRef = useRef<WhiskerwatchSound | null>(null);
  const saveRef = useRef<SaveData>(freshSave());

  const buildToolRef = useRef<BuildKind | null>('wall');
  const selectedCellRef = useRef<CellCoord | null>(null);
  const hoverCellRef = useRef<CellCoord | null>(null);
  const previewFlowRef = useRef<FlowField | null>(null);
  const dragBoxRef = useRef({
    active: false,
    x0: 0,
    y0: 0,
    x1: 0,
    y1: 0,
  });

  const [selectedMap, setSelectedMap] = useState<MapId>('courtyard');
  const [muted, setMuted] = useState(false);
  const [save, setSave] = useState<SaveData>(freshSave);
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    state: 'TITLE',
    paused: false,
    mapId: 'courtyard',
    wave: 0,
    totalWaves: MAPS.courtyard.waves.length,
    endless: false,
    acorns: MAPS.courtyard.startAcorns,
    lives: 15,
    maxLives: 15,
    speedMul: 1,
    buildTool: 'wall',
    selectedCell: null,
    selectedStruct: null,
    doraSelected: false,
    enzoSelected: true,
    doraSkillCd: 0,
    enzoSkillCd: 0,
    pathLen: 18,
    previewDelta: null,
    previewBlocked: false,
    baleCd: 0,
    banner: '',
    bossHp: 0,
    bossMaxHp: 1,
    bossActive: false,
    canCallWave: true,
    koCount: 0,
    knockbacks: 0,
  }));

  const refreshPreview = useCallback(() => {
    const tool = buildToolRef.current;
    const hc = hoverCellRef.current;
    const g = gameRef.current;
    if (
      !tool ||
      !hc ||
      !inGrid(g.map, hc.c, hc.r) ||
      isRock(g.map, hc.c, hc.r) ||
      isReserved(g.map, hc.c, hc.r) ||
      g.structures.has(tileKey(hc.c, hc.r))
    ) {
      previewFlowRef.current = null;
      return;
    }
    previewFlowRef.current = computeFlowField(g.map, g.structures, hc, g.foes);
  }, []);

  const syncHud = useCallback(() => {
    setHud(
      makeSnapshot(
        gameRef.current,
        buildToolRef.current,
        selectedCellRef.current,
        previewFlowRef.current,
      ),
    );
  }, []);

  useEffect(() => {
    const snd = new WhiskerwatchSound();
    let initialMuted = false;
    try {
      initialMuted = localStorage.getItem(SOUND_KEY) === 'muted';
    } catch {
      initialMuted = false;
    }
    snd.muted = initialMuted;
    soundRef.current = snd;
    const loaded = readSave();
    saveRef.current = loaded;
    queueMicrotask(() => {
      setMuted(initialMuted);
      setSave(loaded);
    });
    document.body.dataset.ready = 'true';
  }, []);

  const toggleMute = useCallback(() => {
    const snd = soundRef.current;
    if (!snd) return;
    snd.muted = !snd.muted;
    setMuted(snd.muted);
    try {
      localStorage.setItem(SOUND_KEY, snd.muted ? 'muted' : 'on');
    } catch {
      // ignore
    }
  }, []);

  const handleStartMap = useCallback(
    (mapId: MapId) => {
      setSelectedMap(mapId);
      sceneRef.current.reset();
      startMap(gameRef.current, mapId);
      buildToolRef.current = 'wall';
      selectedCellRef.current = null;
      previewFlowRef.current = null;
      syncHud();
    },
    [syncHud],
  );

  const handleBackToTitle = useCallback(() => {
    gameRef.current.state = 'TITLE';
    gameRef.current.paused = false;
    selectedCellRef.current = null;
    syncHud();
  }, [syncHud]);

  const handlePickTool = useCallback(
    (kind: BuildKind | null) => {
      buildToolRef.current = buildToolRef.current === kind ? null : kind;
      selectedCellRef.current = null;
      refreshPreview();
      syncHud();
    },
    [refreshPreview, syncHud],
  );

  const handleSelectHero = useCallback(
    (mode: 'dora' | 'enzo' | 'both') => {
      selectHeroes(gameRef.current, mode);
      buildToolRef.current = null;
      previewFlowRef.current = null;
      syncHud();
    },
    [syncHud],
  );

  const handleCallWave = useCallback(() => {
    const g = gameRef.current;
    if (callNextWave(g)) {
      sceneRef.current.handleEvents(g.events);
      soundRef.current?.playEvents(g.events);
      syncHud();
    }
  }, [syncHud]);

  const handleRollBale = useCallback(() => {
    const g = gameRef.current;
    if (rollHayBale(g)) {
      sceneRef.current.handleEvents(g.events);
      soundRef.current?.playEvents(g.events);
      syncHud();
    }
  }, [syncHud]);

  const handleDoraVolley = useCallback(() => {
    const g = gameRef.current;
    if (triggerDoraVolley(g)) {
      sceneRef.current.handleEvents(g.events);
      soundRef.current?.playEvents(g.events);
      syncHud();
    }
  }, [syncHud]);

  const handleEnzoSlam = useCallback(() => {
    const g = gameRef.current;
    if (triggerEnzoSlam(g)) {
      sceneRef.current.handleEvents(g.events);
      soundRef.current?.playEvents(g.events);
      syncHud();
    }
  }, [syncHud]);

  const handleContinueEndless = useCallback(() => {
    const g = gameRef.current;
    if (continueEndless(g)) {
      syncHud();
    }
  }, [syncHud]);

  const handleSetTargetMode = useCallback(
    (mode: TargetMode) => {
      const sc = selectedCellRef.current;
      if (!sc) return;
      if (setStructureTargetMode(gameRef.current, sc.c, sc.r, mode)) {
        syncHud();
      }
    },
    [syncHud],
  );

  const handleEvolve = useCallback(
    (branch: EvoBranch) => {
      const sc = selectedCellRef.current;
      if (!sc) return;
      const g = gameRef.current;
      if (evolveStructure(g, sc.c, sc.r, branch)) {
        sceneRef.current.handleEvents(g.events);
        soundRef.current?.playEvents(g.events);
        syncHud();
      }
    },
    [syncHud],
  );

  const handleSell = useCallback(() => {
    const sc = selectedCellRef.current;
    if (!sc) return;
    const g = gameRef.current;
    if (sellStructure(g, sc.c, sc.r)) {
      sceneRef.current.handleEvents(g.events);
      soundRef.current?.playEvents(g.events);
      selectedCellRef.current = null;
      syncHud();
    }
  }, [syncHud]);

  const handleToggleSpeed = useCallback(() => {
    gameRef.current.speedMul = gameRef.current.speedMul === 1 ? 2 : 1;
    syncHud();
  }, [syncHud]);

  const handleTogglePause = useCallback(() => {
    const g = gameRef.current;
    if (g.state !== 'READY' && g.state !== 'WAVE') return;
    g.paused = !g.paused;
    syncHud();
  }, [syncHud]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const g = gameRef.current;
      if (ev.code === 'KeyM' && !ev.repeat) {
        toggleMute();
        return;
      }
      if ((ev.code === 'KeyP' || ev.code === 'Escape') && !ev.repeat) {
        if (
          ev.code === 'Escape' &&
          (buildToolRef.current || selectedCellRef.current)
        ) {
          buildToolRef.current = null;
          selectedCellRef.current = null;
          previewFlowRef.current = null;
          syncHud();
          return;
        }
        handleTogglePause();
        return;
      }
      if (g.state !== 'READY' && g.state !== 'WAVE') return;
      if (ev.code === 'KeyQ') handlePickTool('wall');
      else if (ev.code === 'KeyW') handlePickTool('chinchilla');
      else if (ev.code === 'KeyE') handlePickTool('hamster');
      else if (ev.code === 'KeyR') handlePickTool('gerbil');
      else if (ev.code === 'KeyT') handlePickTool('guineapig');
      else if (ev.code === 'KeyY') handlePickTool('capybara');
      else if (ev.code === 'Digit1') handleSelectHero('dora');
      else if (ev.code === 'Digit2') handleSelectHero('enzo');
      else if (ev.code === 'Digit3') handleSelectHero('both');
      else if (ev.code === 'KeyF' && !ev.repeat) handleToggleSpeed();
      else if (ev.code === 'KeyC' && !ev.repeat) handleDoraVolley();
      else if (ev.code === 'KeyV' && !ev.repeat) handleEnzoSlam();
      else if (ev.code === 'Enter' && !ev.repeat) handleCallWave();
      else if ((ev.code === 'Space' || ev.code === 'KeyB') && !ev.repeat) {
        ev.preventDefault();
        handleRollBale();
      }
    };
    const onHide = () => {
      const g = gameRef.current;
      if (document.hidden && g.state === 'WAVE' && !g.paused) {
        g.paused = true;
        syncHud();
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [
    handleCallWave,
    handleDoraVolley,
    handleEnzoSlam,
    handlePickTool,
    handleRollBale,
    handleSelectHero,
    handleTogglePause,
    handleToggleSpeed,
    syncHud,
    toggleMute,
  ]);

  // Fixed-step 60fps simulation & painted Canvas render loop
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let elapsed = 0;
    let frames = 0;
    let savedEnd = false;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const rawDt = Math.min(0.08, (now - last) / 1000);
      last = now;
      elapsed += rawDt;

      const g = gameRef.current;
      if (g.state !== 'VICTORY' && g.state !== 'DEFEAT') savedEnd = false;

      acc += rawDt * g.speedMul;
      while (acc >= DT) {
        acc -= DT;
        step(g, DT);
        if (g.events.length > 0) {
          sceneRef.current.handleEvents(g.events);
          soundRef.current?.playEvents(g.events);
          const clearedEndless =
            g.endless && g.events.some((e) => e.k === 'wave-clear');
          if (
            clearedEndless ||
            (!savedEnd && (g.state === 'VICTORY' || g.state === 'DEFEAT'))
          ) {
            if (g.state === 'VICTORY' || g.state === 'DEFEAT') savedEnd = true;
            const next = recordSave(saveRef.current, g, g.state === 'VICTORY');
            saveRef.current = next;
            writeSave(next);
            setSave(next);
          }
        }
      }
      soundRef.current?.tickAmbient(rawDt, g.state === 'WAVE' && !g.paused);

      sceneRef.current.render(
        cv,
        g,
        {
          buildTool: buildToolRef.current,
          hoverCell: hoverCellRef.current,
          selectedCell: selectedCellRef.current,
          previewFlow: previewFlowRef.current,
          dragBox: dragBoxRef.current,
        },
        elapsed,
        rawDt,
      );

      if (++frames % 5 === 0) {
        setHud(
          makeSnapshot(
            g,
            buildToolRef.current,
            selectedCellRef.current,
            previewFlowRef.current,
          ),
        );
      }
    };

    raf = requestAnimationFrame(frame);
    (
      window as unknown as {
        __whiskerwatch?: () => Game;
      }
    ).__whiskerwatch = () => gameRef.current;

    return () => cancelAnimationFrame(raf);
  }, []);

  const onPointerMove = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const cv = canvasRef.current;
    if (!cv) return;
    const { x, y } = sceneRef.current.screenToWorld(cv, ev.clientX, ev.clientY);
    if (dragBoxRef.current.active) {
      dragBoxRef.current.x1 = x;
      dragBoxRef.current.y1 = y;
      return;
    }
    const cell = worldToCell(gameRef.current.map, x, y);
    const prev = hoverCellRef.current;
    if (!prev || prev.c !== cell.c || prev.r !== cell.r) {
      hoverCellRef.current = cell;
      refreshPreview();
      syncHud();
    }
  };

  const onPointerDown = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const cv = canvasRef.current;
    const g = gameRef.current;
    if (!cv || (g.state !== 'READY' && g.state !== 'WAVE') || g.paused) return;
    const { x, y } = sceneRef.current.screenToWorld(cv, ev.clientX, ev.clientY);

    if (ev.button === 2) {
      if (buildToolRef.current) {
        buildToolRef.current = null;
        previewFlowRef.current = null;
        syncHud();
      } else if (commandMoveHeroes(g, x, y)) {
        sceneRef.current.handleEvents(g.events);
        soundRef.current?.playEvents(g.events);
      }
      return;
    }

    const cell = worldToCell(g.map, x, y);
    const tool = buildToolRef.current;

    if (tool && inGrid(g.map, cell.c, cell.r)) {
      const k = tileKey(cell.c, cell.r);
      if (g.structures.has(k)) {
        selectedCellRef.current = cell;
        buildToolRef.current = null;
        previewFlowRef.current = null;
        syncHud();
      } else {
        placeStructure(g, cell.c, cell.r, tool);
        sceneRef.current.handleEvents(g.events);
        soundRef.current?.playEvents(g.events);
        refreshPreview();
        syncHud();
      }
      return;
    }

    if (
      inGrid(g.map, cell.c, cell.r) &&
      g.structures.has(tileKey(cell.c, cell.r))
    ) {
      selectedCellRef.current = cell;
      syncHud();
      return;
    }

    selectedCellRef.current = null;
    dragBoxRef.current = { active: true, x0: x, y0: y, x1: x, y1: y };
    syncHud();
  };

  const onPointerUp = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const db = dragBoxRef.current;
    const cv = canvasRef.current;
    if (!db.active || !cv) return;
    db.active = false;
    const { x, y } = sceneRef.current.screenToWorld(cv, ev.clientX, ev.clientY);
    const g = gameRef.current;

    if (Math.hypot(x - db.x0, y - db.y0) > 14) {
      const x0 = Math.min(db.x0, x);
      const x1 = Math.max(db.x0, x);
      const y0 = Math.min(db.y0, y);
      const y1 = Math.max(db.y0, y);
      for (const h of [g.dora, g.enzo]) {
        h.selected = h.x >= x0 && h.x <= x1 && h.y >= y0 && h.y <= y1;
      }
      syncHud();
    } else {
      const hitDora = Math.hypot(x - g.dora.x, y - g.dora.y) < 34;
      const hitEnzo = Math.hypot(x - g.enzo.x, y - g.enzo.y) < 34;
      if (hitDora) handleSelectHero('dora');
      else if (hitEnzo) handleSelectHero('enzo');
      else if (commandMoveHeroes(g, x, y)) {
        sceneRef.current.handleEvents(g.events);
        soundRef.current?.playEvents(g.events);
      }
    }
  };

  const selDef = hud.selectedStruct
    ? BUILD_DEFS[hud.selectedStruct.kind]
    : null;

  return (
    <main className="ww-shell" data-ready="true">
      <canvas
        ref={canvasRef}
        className="ww-canvas"
        aria-label="Whiskerwatch RTS Mazing Battlefield"
        onPointerMove={onPointerMove}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onContextMenu={(ev) => ev.preventDefault()}
        style={{ cursor: hud.buildTool ? 'crosshair' : 'default' }}
      />

      {/* TITLE & MAP SELECT BROADSHEET */}
      {hud.state === 'TITLE' && (
        <div className="ww-overlay">
          <div className="ww-broadsheet ww-parchment">
            <div className="ww-title-duo">
              <Image
                src="/art/iron-whisker/hero-dora-idle.webp"
                alt="Dora"
                width={60}
                height={58}
                unoptimized
                style={{ objectFit: 'contain' }}
              />
              <div>
                <p className="ww-kicker">Andean Sanctuary · Line No. 122</p>
                <h1 className="ww-title-h1">Whiskerwatch: Rodent Bastion</h1>
              </div>
              <Image
                src="/art/iron-whisker/hero-enzo-idle.webp"
                alt="Enzo"
                width={60}
                height={58}
                unoptimized
                style={{ objectFit: 'contain', transform: 'scaleX(-1)' }}
              />
            </div>

            <p className="ww-copy">
              An RTS mazing tower defense starring Dora, Enzo, and an all-star
              crew of pet rodents. Place Hay-Bale Barricades and 5 rodent towers
              to bend the enemy horde into twisting killboxes, command Dora
              &amp; Enzo directly across the courtyard, and stop the{' '}
              <strong>Iron-Winged Condor</strong>.
            </p>

            <div className="ww-map-grid">
              {MAP_ORDER.map((id) => {
                const m = MAPS[id];
                const stars = save.cleared[id] ?? 0;
                const endlessBest = save.bestEndlessWave?.[id] ?? 0;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`ww-map-card${selectedMap === id ? ' active' : ''}`}
                    onClick={() => {
                      setSelectedMap(id);
                      gameRef.current.mapId = id;
                      gameRef.current.map = MAPS[id];
                    }}
                  >
                    <Image
                      src={`/art/whiskerwatch/${m.artKey}.webp`}
                      alt={m.name}
                      width={220}
                      height={92}
                      unoptimized
                      className="ww-map-thumb"
                    />
                    <strong style={{ fontSize: 13.5 }}>{m.name}</strong>
                    <span style={{ fontSize: 11, color: '#5c4329' }}>
                      {m.subtitle}
                    </span>
                    <span
                      style={{
                        fontFamily: "'Courier New', monospace",
                        fontSize: 11,
                        fontWeight: 700,
                        color: stars > 0 ? '#8c5d12' : '#7a6850',
                      }}
                    >
                      {stars > 0
                        ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}${endlessBest > 0 ? ` · ENDLESS W${endlessBest}` : ''}`
                        : 'UNCONQUERED'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="ww-row">
              <button
                type="button"
                id="ww-start"
                className="ww-btn ww-btn-brass"
                onClick={() => handleStartMap(selectedMap)}
              >
                DEFEND {MAPS[selectedMap].name.toUpperCase()}
              </button>
              <button type="button" className="ww-btn" onClick={toggleMute}>
                {muted ? 'SFX OFF' : 'SFX ON'}
              </button>
              <Link className="ww-btn" href="/">
                MAIN ARCADE
              </Link>
            </div>

            <div className="ww-controls-hint">
              Build: [Q] Wall · [W] Chin · [E] Hamster · [R] Gerbil · [T] Guinea
              · [Y] Capy · Heroes: Drag-Select or [1]/[2]/[3] + Right-Click ·
              Skills: [C] Dora Volley · [V] Enzo Slam · [Space/B] Hay Bale ·
              [Enter] Next Wave
            </div>
          </div>
        </div>
      )}

      {/* TOP RTS INSTRUMENT BAR */}
      {(hud.state === 'READY' || hud.state === 'WAVE') && (
        <div className="ww-top">
          <div className="ww-left-col">
            <div className="ww-ledger ww-parchment">
              <div className="ww-ledger-sub">
                {MAPS[hud.mapId].name} · MAZE: {hud.pathLen} TILES
                {hud.previewBlocked && (
                  <span style={{ color: '#c42424', marginLeft: 8 }}>
                    [CANNOT SEAL PATH]
                  </span>
                )}
                {hud.previewDelta !== null && hud.previewDelta > 0 && (
                  <span style={{ color: '#1f6b47', marginLeft: 8 }}>
                    (+{hud.previewDelta} TILES!)
                  </span>
                )}
              </div>
              <div className="ww-ledger-main">
                {hud.endless
                  ? `Endless Wave ${hud.wave}`
                  : `Wave ${hud.wave}/${hud.totalWaves}`}{' '}
                · Acorns: {hud.acorns} · Lanterns: {hud.lives}/{hud.maxLives}
              </div>
            </div>

            <div className="ww-skill-row">
              <button
                type="button"
                id="ww-dora-skill"
                disabled={hud.doraSkillCd > 0}
                className={`ww-btn ${hud.doraSkillCd > 0 ? '' : 'ww-btn-verdigris'}`}
                title="Dora's Acorn Barrage: 6 piercing rose bolts + boosts nearby towers +35% speed"
                onClick={handleDoraVolley}
              >
                {hud.doraSkillCd > 0
                  ? `VOLLEY ${Math.ceil(hud.doraSkillCd)}S`
                  : '[C] DORA VOLLEY'}
              </button>
              <button
                type="button"
                id="ww-enzo-skill"
                disabled={hud.enzoSkillCd > 0}
                className={`ww-btn ${hud.enzoSkillCd > 0 ? '' : 'ww-btn-brass'}`}
                title="Enzo's Dust Slam: Stuns, blinds & strips armor in 145px + repairs nearby barricades"
                onClick={handleEnzoSlam}
              >
                {hud.enzoSkillCd > 0
                  ? `SLAM ${Math.ceil(hud.enzoSkillCd)}S`
                  : '[V] ENZO SLAM'}
              </button>
            </div>
          </div>

          {hud.bossActive && (
            <div className="ww-boss-box ww-parchment">
              <div style={{ fontSize: 12.5, fontWeight: 700 }}>
                BOSS WAVE · IRON-WINGED CONDOR
              </div>
              <div className="ww-boss-bar">
                <div
                  className="ww-boss-fill"
                  style={{
                    width: `${Math.max(0, (hud.bossHp / hud.bossMaxHp) * 100)}%`,
                  }}
                />
              </div>
            </div>
          )}

          <div className="ww-actions">
            <button
              type="button"
              className="ww-btn"
              onClick={handleToggleSpeed}
            >
              {hud.speedMul}×
            </button>
            <button type="button" className="ww-btn" onClick={toggleMute}>
              {muted ? 'SFX OFF' : 'SFX ON'}
            </button>
            <button
              type="button"
              className="ww-btn"
              onClick={handleTogglePause}
            >
              PAUSE
            </button>
            <button
              type="button"
              className="ww-btn"
              onClick={handleBackToTitle}
            >
              MAPS
            </button>
            <Link className="ww-btn" href="/">
              ARCADE
            </Link>
          </div>
        </div>
      )}

      {/* CONTEXT BANNER */}
      {hud.banner &&
        (hud.state === 'READY' || hud.state === 'WAVE') &&
        !hud.paused && (
          <div className="ww-banner ww-parchment">{hud.banner}</div>
        )}

      {/* SELECTED RODENT TOWER INSPECTOR & EVOLUTIONS */}
      {hud.selectedCell && hud.selectedStruct && selDef && (
        <div className="ww-inspector ww-parchment">
          <div className="ww-insp-head">
            <Image
              src={buildKindArtSrc(hud.selectedStruct.kind)}
              alt={selDef.name}
              width={52}
              height={52}
              unoptimized
              className="ww-insp-thumb"
            />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 700 }}>{selDef.name}</div>
              <div style={{ fontSize: 11, color: '#5e452a' }}>
                {selDef.rodentLabel} · {hud.selectedStruct.kills} KOs
              </div>
            </div>
            <button
              type="button"
              className="ww-btn"
              style={{ padding: '2px 7px' }}
              onClick={() => {
                selectedCellRef.current = null;
                syncHud();
              }}
            >
              ×
            </button>
          </div>

          {hud.selectedStruct.kind !== 'wall' &&
            hud.selectedStruct.kind !== 'capybara' && (
              <div className="ww-target-row">
                {(['first', 'strong', 'air'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={`ww-target-btn${hud.selectedStruct?.targetMode === mode ? ' active' : ''}`}
                    onClick={() => handleSetTargetMode(mode)}
                  >
                    {mode === 'first'
                      ? 'TARGET: FIRST'
                      : mode === 'strong'
                        ? 'STRONG'
                        : 'AIR FIRST'}
                  </button>
                ))}
              </div>
            )}

          {!hud.selectedStruct.evo && selDef.evoA && selDef.evoB && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                marginBottom: 8,
              }}
            >
              {(['A', 'B'] as const).map((branch) => {
                const evo = branch === 'A' ? selDef.evoA! : selDef.evoB!;
                const ok = hud.acorns >= evo.cost;
                return (
                  <button
                    key={branch}
                    type="button"
                    disabled={!ok}
                    className="ww-evo-btn"
                    style={{
                      borderColor: branch === 'A' ? '#b87f24' : '#2b6656',
                    }}
                    onClick={() => handleEvolve(branch)}
                  >
                    <div style={{ fontSize: 12, fontWeight: 700 }}>
                      {evo.name} ({evo.cost} Acorns)
                    </div>
                    <div
                      style={{ fontSize: 10.5, color: '#4d3620', marginTop: 2 }}
                    >
                      {evo.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {hud.selectedStruct.evo && (
            <div
              style={{
                fontSize: 12,
                color: '#2b6656',
                fontWeight: 700,
                marginBottom: 8,
              }}
            >
              Master Evolution Active:{' '}
              {hud.selectedStruct.evo === 'A'
                ? selDef.evoA?.name
                : selDef.evoB?.name}
            </div>
          )}

          <button
            type="button"
            className="ww-btn ww-btn-crimson"
            style={{ width: '100%' }}
            onClick={handleSell}
          >
            DEMOLISH (+{Math.round(hud.selectedStruct.spent * 0.75)} ACORNS)
          </button>
        </div>
      )}

      {/* BOTTOM RTS RODENT BUILD & HERO DOCK */}
      {(hud.state === 'READY' || hud.state === 'WAVE') && !hud.paused && (
        <div className="ww-dock ww-plate">
          <button
            type="button"
            className={`ww-btn ww-tool-btn ${hud.doraSelected && !hud.buildTool ? 'ww-btn-verdigris' : ''}`}
            onClick={() => handleSelectHero('dora')}
            title="Select Dora (Range aura + Crossbow Sniper)"
          >
            <Image
              src="/art/iron-whisker/hero-dora-idle.webp"
              alt="Dora"
              width={24}
              height={24}
              unoptimized
              style={{ objectFit: 'contain' }}
            />
            <span>[1] DORA</span>
          </button>

          <button
            type="button"
            className={`ww-btn ww-tool-btn ${hud.enzoSelected && !hud.buildTool ? 'ww-btn-verdigris' : ''}`}
            onClick={() => handleSelectHero('enzo')}
            title="Select Enzo (Melee choke-blocker + Smoke bomb + Repair)"
          >
            <Image
              src="/art/iron-whisker/hero-enzo-idle.webp"
              alt="Enzo"
              width={24}
              height={24}
              unoptimized
              style={{ objectFit: 'contain' }}
            />
            <span>[2] ENZO</span>
          </button>

          <div className="ww-sep" />

          {BUILD_ORDER.map((kind) => {
            const def = BUILD_DEFS[kind];
            const active = hud.buildTool === kind;
            const ok = hud.acorns >= def.cost;
            return (
              <button
                key={kind}
                type="button"
                className={`ww-btn ww-tool-btn ${active ? 'ww-btn-brass' : ''}`}
                style={{ opacity: ok ? 1 : 0.52 }}
                title={`${def.name} (${def.rodentLabel}, ${def.cost} Acorns): ${def.tagline}`}
                onClick={() => handlePickTool(kind)}
              >
                <Image
                  src={buildKindArtSrc(kind)}
                  alt={def.shortName}
                  width={22}
                  height={24}
                  unoptimized
                  style={{ objectFit: 'contain' }}
                />
                <span>
                  [{def.hotkey}] {def.shortName} {def.cost}
                </span>
              </button>
            );
          })}

          <div className="ww-sep" />

          <button
            type="button"
            disabled={hud.baleCd > 0}
            className={`ww-btn ${hud.baleCd > 0 ? '' : 'ww-btn-crimson'}`}
            onClick={handleRollBale}
          >
            {hud.baleCd > 0 ? `BALE ${Math.ceil(hud.baleCd)}S` : '[SPC] BALE'}
          </button>

          <button
            type="button"
            id="ww-wave-btn"
            disabled={!hud.canCallWave}
            className="ww-btn ww-btn-brass"
            onClick={handleCallWave}
          >
            {hud.wave === 0
              ? 'WAVE 1'
              : hud.state === 'READY'
                ? `WAVE ${hud.wave + 1}`
                : 'NEXT (+20)'}
          </button>
        </div>
      )}

      {/* PAUSE OVERLAY */}
      {hud.paused && (hud.state === 'READY' || hud.state === 'WAVE') && (
        <div className="ww-overlay">
          <div className="ww-broadsheet ww-parchment" style={{ maxWidth: 460 }}>
            <p className="ww-kicker">Bastion Paused</p>
            <h2 className="ww-title-h1" style={{ fontSize: 30 }}>
              Hold the Line
            </h2>
            <p className="ww-copy">
              Current Maze Length: <strong>{hud.pathLen} tiles</strong> ·
              Raiders Stopped: <strong>{hud.koCount}</strong>
            </p>
            <div className="ww-row">
              <button
                type="button"
                className="ww-btn ww-btn-brass"
                onClick={handleTogglePause}
              >
                RESUME
              </button>
              <button
                type="button"
                className="ww-btn"
                onClick={() => handleStartMap(hud.mapId)}
              >
                RESTART MAP
              </button>
              <button
                type="button"
                className="ww-btn"
                onClick={handleBackToTitle}
              >
                MAP SELECT
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY / DEFEAT OVERLAY */}
      {(hud.state === 'VICTORY' || hud.state === 'DEFEAT') && (
        <div className="ww-overlay">
          <div className="ww-broadsheet ww-parchment" style={{ maxWidth: 500 }}>
            <p className="ww-kicker">
              {hud.state === 'VICTORY'
                ? 'Sanctuary Dispatch · Victory'
                : 'Sanctuary Dispatch · Breached'}
            </p>
            <h2 className="ww-title-h1" style={{ fontSize: 32 }}>
              {hud.state === 'VICTORY'
                ? `${MAPS[hud.mapId].name} Saved!`
                : 'Lanterns Extinguished'}
            </h2>
            <p className="ww-copy">
              {hud.state === 'VICTORY'
                ? 'Dora, Enzo, and the entire rodent garrison drove off the Iron-Winged Condor!'
                : 'Snake a longer Hay-Bale switchback maze with Gerbil Fans pushing raiders back into Hamster sap!'}
            </p>
            <p
              style={{
                fontFamily: "'Courier New', monospace",
                fontSize: 12.5,
                fontWeight: 700,
                marginBottom: 16,
              }}
            >
              MAZE LENGTH: {hud.pathLen} TILES · KOs: {hud.koCount} · GERBIL
              PUSHBACKS: {hud.knockbacks}
            </p>
            <div className="ww-row">
              {hud.state === 'VICTORY' && (
                <button
                  type="button"
                  id="ww-endless-btn"
                  className="ww-btn ww-btn-verdigris"
                  onClick={handleContinueEndless}
                >
                  CONTINUE ENDLESS (+60)
                </button>
              )}
              <button
                type="button"
                className="ww-btn ww-btn-brass"
                onClick={() => handleStartMap(hud.mapId)}
              >
                PLAY AGAIN
              </button>
              <button
                type="button"
                className="ww-btn"
                onClick={handleBackToTitle}
              >
                OTHER MAPS
              </button>
              <Link className="ww-btn" href="/">
                MAIN ARCADE
              </Link>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
