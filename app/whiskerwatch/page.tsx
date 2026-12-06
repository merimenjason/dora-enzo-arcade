'use client';
// Whiskerwatch: Rodent Bastion — Hand-Painted RTS Mazing Tower Defense
// Sculpted cedar-and-brass game HUD, illustrated rodent portrait deck, custom SVG game icons,
// full-bleed animated title screen, active RTS hero skills, target priority & Endless mode.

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
  getEvoCost,
  getUpgradeInfo,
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
  upgradeStructure,
  worldToCell,
  type BuildKind,
  type CellCoord,
  type EvoBranch,
  type FlowField,
  type Game,
  type GameState,
  type MapId,
  type SaveData,
  type StructureTier,
  type TargetMode,
  type UpgradeInfo,
} from '@/lib/whiskerwatch-game';
import { WhiskerwatchScene } from '@/lib/whiskerwatch-scene';
import { WhiskerwatchSound } from './sound';
import './whiskerwatch.css';

const SOUND_KEY = 'whiskerwatch-sound-v1';

/* ==================== BESPOKE GAME SVG ICONOGRAPHY ==================== */
function AcornIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
      <path
        d="M10 2.5c0.6 0 1.1 0.5 1.1 1.2v0.9c2.5 0.4 4.4 1.9 4.4 3.6H4.5c0-1.7 1.9-3.2 4.4-3.6v-0.9c0-0.7 0.5-1.2 1.1-1.2z"
        fill="#8c5424"
        stroke="#120b07"
        strokeWidth="1.4"
      />
      <path
        d="M5.4 8.2h9.2c0 4.6-2 8.2-4.6 9.3-2.6-1.1-4.6-4.7-4.6-9.3z"
        fill="#f2bc44"
        stroke="#120b07"
        strokeWidth="1.4"
      />
      <circle cx="8.2" cy="11.2" r="1.2" fill="#fff4c4" />
    </svg>
  );
}

function LanternIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
      <path
        d="M6.5 5h7l1.2 10.5H5.3L6.5 5z"
        fill="#ffcf54"
        stroke="#120b07"
        strokeWidth="1.4"
      />
      <rect
        x="6"
        y="3"
        width="8"
        height="2.4"
        rx="1"
        fill="#7c5024"
        stroke="#120b07"
        strokeWidth="1.2"
      />
      <rect
        x="5"
        y="15"
        width="10"
        height="2.4"
        rx="1"
        fill="#7c5024"
        stroke="#120b07"
        strokeWidth="1.2"
      />
      <ellipse cx="10" cy="10.2" rx="2.1" ry="3.2" fill="#fff7d2" />
    </svg>
  );
}

function WaveIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
      <path
        d="M4 3v14"
        stroke="#f0c869"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M5 4l11 3.5-11 3.8V4z"
        fill="#d94a36"
        stroke="#120b07"
        strokeWidth="1.3"
      />
    </svg>
  );
}

function PathIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
      <path
        d="M3 15h6V6h8"
        fill="none"
        stroke="#88f7bf"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14.5 3.5L18 6l-3.5 2.5"
        fill="none"
        stroke="#88f7bf"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function HornIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" aria-hidden="true">
      <path
        d="M3 12.5l11-4.8v6.6L3 12.5zm11-4.8c2.4-1.5 4.2-2.7 5-3.2v13c-.8-.5-2.6-1.7-5-3.2V7.7z"
        fill="#1c1006"
      />
      <path
        d="M7.5 14.2c.4 1.8 1.5 2.8 3 2.8 1 0 1.8-.4 2.3-1.2"
        fill="none"
        stroke="#1c1006"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function FlameIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
      <path
        d="M10.5 2.2c2.2 2.8 5.2 5.4 5.2 9.2A5.7 5.7 0 0110 17.5a5.7 5.7 0 01-5.7-5.8c0-2.5 1.4-4.7 3-6.2-.1 1.6.6 2.5 1.5 2.8-.4-2.2.3-4.6 1.7-6.1z"
        fill="#ffd25a"
        stroke="#120b07"
        strokeWidth="1.2"
      />
      <path
        d="M10 10.4c1.3 1.3 2.2 2.6 2.2 4a2.2 2.2 0 11-4.4 0c0-1.4.9-2.7 2.2-4z"
        fill="#fff6c8"
      />
    </svg>
  );
}

function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M3 7.5h3.5L11 3.8v12.4l-4.5-3.7H3v-5z" fill="currentColor" />
      {muted ? (
        <path
          d="M13.5 7l4 6m0-6l-4 6"
          stroke="#ff7a6e"
          strokeWidth="2"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M13.8 6.8a4.5 4.5 0 010 6.4M16 4.6a7.5 7.5 0 010 10.8"
          fill="none"
          stroke="#f5ce74"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 20 20" aria-hidden="true">
      <rect
        x="4.5"
        y="3.5"
        width="4"
        height="13"
        rx="1.2"
        fill="currentColor"
      />
      <rect
        x="11.5"
        y="3.5"
        width="4"
        height="13"
        rx="1.2"
        fill="currentColor"
      />
    </svg>
  );
}

function MapGridIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
      <path
        d="M2.5 4.5l5-1.5 5 1.8 5-1.6v12.3l-5 1.6-5-1.8-5 1.5V4.5z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M7.5 3v12.3M12.5 4.8v12.3"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  );
}

function HomeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
      <path
        d="M3 9.8L10 3.5l7 6.3v6.7h-4.8v-4.2H7.8v4.2H3V9.8z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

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
    tier: StructureTier;
    evo: EvoBranch | null;
    upgrade: UpgradeInfo | null;
    evoACost: number;
    evoBCost: number;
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
  whisper: string;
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
  // Only show brief event whispers during active waves/clears (no permanent tutorial bar!)
  const whisper =
    g.wave > 0 && g.bannerTimer > 0 && g.bannerTimer < 20 ? g.banner : '';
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
          tier: st.tier,
          evo: st.evo,
          upgrade: getUpgradeInfo(st),
          evoACost: getEvoCost(st, 'A'),
          evoBCost: getEvoCost(st, 'B'),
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
    whisper,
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
  const [hoveredKind, setHoveredKind] = useState<BuildKind | null>(null);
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
    whisper: '',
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

  const handleUpgrade = useCallback(() => {
    const sc = selectedCellRef.current;
    if (!sc) return;
    const g = gameRef.current;
    if (upgradeStructure(g, sc.c, sc.r)) {
      sceneRef.current.handleEvents(g.events);
      soundRef.current?.playEvents(g.events);
      syncHud();
    }
  }, [syncHud]);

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
      else if (ev.code === 'KeyU') handlePickTool('glider');
      else if (ev.code === 'KeyI') handlePickTool('hedgehog');
      else if (ev.code === 'KeyG' && !ev.repeat) handleUpgrade();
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
    handleUpgrade,
    syncHud,
    toggleMute,
  ]);

  // Fixed-step 60fps simulation & hand-painted Canvas loop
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
  const hoverDef = hoveredKind ? BUILD_DEFS[hoveredKind] : null;

  return (
    <main
      className="ww-shell"
      data-ready="true"
      style={{
        backgroundImage: `url(/art/whiskerwatch/${MAPS[hud.state === 'TITLE' ? selectedMap : hud.mapId].artKey}.webp)`,
        backgroundSize: 'contain',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      }}
    >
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

      {/* FULL-BLEED LIVING TITLE SCREEN */}
      {hud.state === 'TITLE' && (
        <div className="ww-title-stage">
          <div className="ww-title-crest">
            <h1 className="ww-title-main">WHISKERWATCH</h1>
            <div className="ww-title-sub">Rodent Bastion</div>
          </div>

          <div className="ww-title-bottom">
            <div className="ww-map-strip">
              {MAP_ORDER.map((id) => {
                const m = MAPS[id];
                const stars = save.cleared[id] ?? 0;
                const endlessBest = save.bestEndlessWave?.[id] ?? 0;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`ww-map-seal${selectedMap === id ? ' active' : ''}`}
                    onClick={() => {
                      setSelectedMap(id);
                      gameRef.current.mapId = id;
                      gameRef.current.map = MAPS[id];
                    }}
                  >
                    <Image
                      src={`/art/whiskerwatch/${m.artKey}.webp`}
                      alt={m.name}
                      width={240}
                      height={98}
                      unoptimized
                      className="ww-map-img"
                    />
                    <div className="ww-map-meta">
                      <span className="ww-map-name">{m.name}</span>
                      <span className="ww-map-stars">
                        {stars > 0
                          ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`
                          : '☆☆☆'}
                      </span>
                    </div>
                    <div className="ww-map-tag">
                      {endlessBest > 0
                        ? `Endless Wave ${endlessBest}`
                        : `${m.waves.length} Waves · ${m.spawns.length} Gates`}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="ww-title-cta-row">
              <button
                type="button"
                id="ww-start"
                className="ww-play-btn"
                onClick={() => handleStartMap(selectedMap)}
              >
                <HornIcon size={20} />
                <span>Play {MAPS[selectedMap].name}</span>
              </button>
              <button
                type="button"
                className="ww-icon-btn"
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                onClick={toggleMute}
              >
                <SoundIcon muted={muted} />
              </button>
              <Link className="ww-icon-btn" href="/" aria-label="Main Arcade">
                <HomeIcon />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* TOP COMPACT RESOURCE MEDALLIONS & BRASS CONTROLS */}
      {(hud.state === 'READY' || hud.state === 'WAVE') && (
        <div className="ww-top">
          <div className="ww-resources ww-wood">
            <div className="ww-stat-pill" title="Acorns">
              <AcornIcon />
              <span className="ww-stat-val">{hud.acorns}</span>
            </div>
            <div className="ww-stat-pill" title="Sanctuary Lanterns">
              <LanternIcon />
              <span className="ww-stat-val">{hud.lives}</span>
            </div>
            <div className="ww-stat-pill" title="Wave">
              <WaveIcon />
              <span className="ww-stat-val">
                {hud.endless
                  ? `∞ ${hud.wave}`
                  : `${hud.wave}/${hud.totalWaves}`}
              </span>
            </div>
            <div className="ww-stat-pill" title="Active Maze Length">
              <PathIcon />
              <span className="ww-stat-val">{hud.pathLen}</span>
              <span className="ww-stat-sub">tiles</span>
            </div>
            {hud.previewBlocked && (
              <span className="ww-delta-chip blocked">Sealed</span>
            )}
            {hud.previewDelta !== null && hud.previewDelta > 0 && (
              <span className="ww-delta-chip">+{hud.previewDelta}</span>
            )}
          </div>

          {hud.bossActive && (
            <div className="ww-boss-crest ww-wood">
              <div className="ww-boss-title">
                <span>Iron-Winged Condor</span>
              </div>
              <div className="ww-boss-track">
                <div
                  className="ww-boss-fill"
                  style={{
                    width: `${Math.max(0, (hud.bossHp / hud.bossMaxHp) * 100)}%`,
                  }}
                />
                <div className="ww-boss-notch" style={{ left: '30%' }} />
                <div className="ww-boss-notch" style={{ left: '65%' }} />
              </div>
            </div>
          )}

          <div className="ww-utils">
            <button
              type="button"
              className={`ww-icon-btn${hud.speedMul === 2 ? ' active' : ''}`}
              title="Toggle Speed [F]"
              onClick={handleToggleSpeed}
            >
              {hud.speedMul}×
            </button>
            <button
              type="button"
              className="ww-icon-btn"
              title="Sound [M]"
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              onClick={toggleMute}
            >
              <SoundIcon muted={muted} />
            </button>
            <button
              type="button"
              className="ww-icon-btn"
              title="Pause [P]"
              aria-label="Pause"
              onClick={handleTogglePause}
            >
              <PauseIcon />
            </button>
            <button
              type="button"
              className="ww-icon-btn"
              title="Sanctuary Maps"
              aria-label="Sanctuary Maps"
              onClick={handleBackToTitle}
            >
              <MapGridIcon />
            </button>
            <Link
              className="ww-icon-btn"
              href="/"
              title="Main Arcade"
              aria-label="Main Arcade"
            >
              <HomeIcon />
            </Link>
          </div>
        </div>
      )}

      {/* EPHEMERAL EVENT WHISPER (only during wave/boss callouts, never overlapping boss bar) */}
      {hud.whisper &&
        !hud.bossActive &&
        (hud.state === 'READY' || hud.state === 'WAVE') &&
        !hud.paused && <div className="ww-whisper">{hud.whisper}</div>}

      {/* SCULPTED TIMBER & BRASS TOWER INSPECTOR */}
      {hud.selectedCell && hud.selectedStruct && selDef && (
        <div className="ww-inspector ww-wood">
          <div className="ww-insp-head">
            <div className="ww-insp-alcove">
              <Image
                src={buildKindArtSrc(hud.selectedStruct.kind)}
                alt={selDef.name}
                width={44}
                height={44}
                unoptimized
                style={{ objectFit: 'contain' }}
              />
            </div>
            <div style={{ flex: 1 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  flexWrap: 'wrap',
                }}
              >
                <span
                  style={{ fontSize: 13.5, fontWeight: 700, color: '#ffe396' }}
                >
                  {selDef.name}
                </span>
                <span
                  className={`ww-rank-pill tier-${hud.selectedStruct.tier}`}
                >
                  {hud.selectedStruct.kind === 'wall'
                    ? hud.selectedStruct.tier === 3
                      ? 'Bastion III'
                      : hud.selectedStruct.tier === 2
                        ? 'Bramble II'
                        : 'Tier I'
                    : hud.selectedStruct.tier === 4
                      ? 'Apex ★★★'
                      : hud.selectedStruct.tier === 3
                        ? 'Master ★'
                        : hud.selectedStruct.tier === 2
                          ? 'Veteran II'
                          : 'Tier I'}
                </span>
              </div>
              <div style={{ fontSize: 11, color: '#cabaa0', marginTop: 2 }}>
                {selDef.rodentLabel} · {hud.selectedStruct.kills} KOs
              </div>
            </div>
            <button
              type="button"
              className="ww-icon-btn"
              style={{ minWidth: 28, height: 28, padding: 0 }}
              aria-label="Close inspector"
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
                    className={`ww-target-pill${hud.selectedStruct?.targetMode === mode ? ' active' : ''}`}
                    onClick={() => handleSetTargetMode(mode)}
                  >
                    {mode === 'first'
                      ? 'First'
                      : mode === 'strong'
                        ? 'Strong'
                        : 'Air'}
                  </button>
                ))}
              </div>
            )}

          {hud.selectedStruct.upgrade && (
            <button
              type="button"
              id="ww-upgrade-btn"
              disabled={hud.acorns < hud.selectedStruct.upgrade.cost}
              className={`ww-upgrade-card${hud.selectedStruct.upgrade.nextTier === 4 ? ' apex' : ''}`}
              onClick={handleUpgrade}
            >
              <div className="ww-evo-head">
                <span>
                  ▲ {hud.selectedStruct.upgrade.name}{' '}
                  <small style={{ opacity: 0.75 }}>[G]</small>
                </span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 3,
                  }}
                >
                  <AcornIcon size={13} />
                  {hud.selectedStruct.upgrade.cost}
                </span>
              </div>
              <div className="ww-evo-desc">
                {hud.selectedStruct.upgrade.desc}
              </div>
            </button>
          )}

          {!hud.selectedStruct.evo && selDef.evoA && selDef.evoB && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 7,
                marginBottom: 9,
              }}
            >
              {(['A', 'B'] as const).map((branch) => {
                const evo = branch === 'A' ? selDef.evoA! : selDef.evoB!;
                const cost =
                  branch === 'A'
                    ? hud.selectedStruct!.evoACost
                    : hud.selectedStruct!.evoBCost;
                const ok = hud.acorns >= cost;
                const discounted = hud.selectedStruct!.tier === 2;
                return (
                  <button
                    key={branch}
                    type="button"
                    disabled={!ok}
                    className={`ww-evo-card${branch === 'B' ? ' branch-b' : ''}`}
                    onClick={() => handleEvolve(branch)}
                  >
                    <div className="ww-evo-head">
                      <span>{evo.name}</span>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 3,
                        }}
                      >
                        <AcornIcon size={13} />
                        {cost}
                        {discounted && (
                          <small style={{ color: '#88f7bf', fontSize: 10 }}>
                            (-25%)
                          </small>
                        )}
                      </span>
                    </div>
                    <div className="ww-evo-desc">{evo.desc}</div>
                  </button>
                );
              })}
            </div>
          )}

          {hud.selectedStruct.evo && (
            <div
              style={{
                fontSize: 12,
                color: hud.selectedStruct.tier === 4 ? '#ffe878' : '#88f7bf',
                fontWeight: 700,
                marginBottom: 9,
              }}
            >
              {hud.selectedStruct.tier === 4 ? '★★★ ' : '★ '}
              {hud.selectedStruct.evo === 'A'
                ? selDef.evoA?.name
                : selDef.evoB?.name}
            </div>
          )}

          <button
            type="button"
            className="ww-demolish-btn"
            onClick={handleSell}
          >
            Demolish (+{Math.round(hud.selectedStruct.spent * 0.75)} Acorns)
          </button>
        </div>
      )}

      {/* BOTTOM HANDCRAFTED RTS COMMAND TRAY */}
      {(hud.state === 'READY' || hud.state === 'WAVE') && !hud.paused && (
        <div className="ww-tray-wrap">
          {/* Left: Hero Portraits & Active Skill Crests */}
          <div className="ww-hero-cluster ww-wood">
            <div className="ww-hero-pair">
              <button
                type="button"
                className={`ww-hero-orb${hud.doraSelected && !hud.buildTool ? ' selected' : ''}`}
                title="Dora [1] · Right-click map to move · Range aura"
                onClick={() => handleSelectHero('dora')}
              >
                <span className="ww-keycap">1</span>
                <Image
                  src="/art/iron-whisker/hero-dora-idle.webp"
                  alt="Dora"
                  width={36}
                  height={36}
                  unoptimized
                  style={{ objectFit: 'contain' }}
                />
              </button>
              <button
                type="button"
                id="ww-dora-skill"
                disabled={hud.doraSkillCd > 0}
                className="ww-skill-orb dora"
                title="Acorn Barrage [C]: 6 piercing bolts + nearby tower haste"
                onClick={handleDoraVolley}
              >
                {hud.doraSkillCd > 0 ? Math.ceil(hud.doraSkillCd) : 'C'}
              </button>
            </div>

            <div className="ww-hero-pair">
              <button
                type="button"
                className={`ww-hero-orb${hud.enzoSelected && !hud.buildTool ? ' selected' : ''}`}
                title="Enzo [2] · Right-click map to move · Melee choke-blocker"
                onClick={() => handleSelectHero('enzo')}
              >
                <span className="ww-keycap">2</span>
                <Image
                  src="/art/iron-whisker/hero-enzo-idle.webp"
                  alt="Enzo"
                  width={36}
                  height={36}
                  unoptimized
                  style={{ objectFit: 'contain' }}
                />
              </button>
              <button
                type="button"
                id="ww-enzo-skill"
                disabled={hud.enzoSkillCd > 0}
                className="ww-skill-orb enzo"
                title="Dust Slam [V]: AoE stun, blind, armor shred & barricade repair"
                onClick={handleEnzoSlam}
              >
                {hud.enzoSkillCd > 0 ? Math.ceil(hud.enzoSkillCd) : 'V'}
              </button>
            </div>
          </div>

          {/* Center: Illustrated Rodent Unit Portrait Deck */}
          <div className="ww-unit-deck ww-wood">
            {hoverDef && (
              <div className="ww-tooltip ww-wood">
                <div className="ww-tooltip-head">
                  <span className="ww-tooltip-name">{hoverDef.name}</span>
                  <span className="ww-tooltip-species">
                    {hoverDef.rodentLabel}
                  </span>
                </div>
                <div className="ww-tooltip-desc">{hoverDef.tagline}</div>
              </div>
            )}

            {BUILD_ORDER.map((kind) => {
              const def = BUILD_DEFS[kind];
              const active = hud.buildTool === kind;
              const ok = hud.acorns >= def.cost;
              return (
                <button
                  key={kind}
                  type="button"
                  aria-label={`${def.name} (${def.cost} acorns)`}
                  className={`ww-unit-card${active ? ' active' : ''}${ok ? '' : ' poor'}`}
                  onMouseEnter={() => setHoveredKind(kind)}
                  onMouseLeave={() => setHoveredKind(null)}
                  onFocus={() => setHoveredKind(kind)}
                  onBlur={() => setHoveredKind(null)}
                  onClick={() => handlePickTool(kind)}
                >
                  <span className="ww-keycap">{def.hotkey}</span>
                  <Image
                    src={buildKindArtSrc(kind)}
                    alt={def.name}
                    width={38}
                    height={40}
                    unoptimized
                    style={{ objectFit: 'contain' }}
                  />
                  <span className="ww-price-pill">
                    <AcornIcon size={11} />
                    {def.cost}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right: Blazing Hay Bale + Carved Brass Wave Horn */}
          <div className="ww-action-cluster ww-wood">
            <button
              type="button"
              disabled={hud.baleCd > 0}
              className="ww-bale-btn"
              title="Reverse-Maze Blazing Hay Bale [Space / B]"
              onClick={handleRollBale}
            >
              <FlameIcon size={20} />
              <span>
                {hud.baleCd > 0 ? `${Math.ceil(hud.baleCd)}s` : 'Bale'}
              </span>
            </button>

            <button
              type="button"
              id="ww-wave-btn"
              disabled={!hud.canCallWave}
              className="ww-wave-horn"
              title="Call Wave [Enter]"
              onClick={handleCallWave}
            >
              <HornIcon size={18} />
              <span>
                {hud.wave === 0
                  ? 'Start'
                  : hud.state === 'READY'
                    ? `Wave ${hud.wave + 1}`
                    : 'Next +20'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {hud.paused && (hud.state === 'READY' || hud.state === 'WAVE') && (
        <div className="ww-modal-backdrop">
          <div className="ww-modal-card ww-wood">
            <p className="ww-modal-kicker">Paused</p>
            <h2 className="ww-modal-title">Hold the Bastion</h2>
            <div className="ww-modal-stats">
              <div className="ww-modal-stat">
                <strong>{hud.pathLen}</strong>
                <span>Path Tiles</span>
              </div>
              <div className="ww-modal-stat">
                <strong>{hud.koCount}</strong>
                <span>Defeated</span>
              </div>
              <div className="ww-modal-stat">
                <strong>{hud.knockbacks}</strong>
                <span>Pushbacks</span>
              </div>
            </div>
            <div className="ww-modal-actions">
              <button
                type="button"
                className="ww-cta-sm brass"
                onClick={handleTogglePause}
              >
                Resume
              </button>
              <button
                type="button"
                className="ww-cta-sm"
                onClick={() => handleStartMap(hud.mapId)}
              >
                Restart
              </button>
              <button
                type="button"
                className="ww-cta-sm"
                onClick={handleBackToTitle}
              >
                Maps
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY / DEFEAT MODAL */}
      {(hud.state === 'VICTORY' || hud.state === 'DEFEAT') && (
        <div className="ww-modal-backdrop">
          <div className="ww-modal-card ww-wood">
            <p className="ww-modal-kicker">
              {hud.state === 'VICTORY' ? 'Sanctuary Saved' : 'Bastion Breached'}
            </p>
            <h2 className="ww-modal-title">
              {hud.state === 'VICTORY'
                ? MAPS[hud.mapId].name
                : 'Lanterns Extinguished'}
            </h2>
            <div className="ww-modal-stats">
              <div className="ww-modal-stat">
                <strong>{hud.pathLen}</strong>
                <span>Path Tiles</span>
              </div>
              <div className="ww-modal-stat">
                <strong>{hud.koCount}</strong>
                <span>Defeated</span>
              </div>
              <div className="ww-modal-stat">
                <strong>{hud.knockbacks}</strong>
                <span>Pushbacks</span>
              </div>
            </div>
            <div className="ww-modal-actions">
              {hud.state === 'VICTORY' && (
                <button
                  type="button"
                  id="ww-endless-btn"
                  className="ww-cta-sm jade"
                  onClick={handleContinueEndless}
                >
                  Endless Mode (+60)
                </button>
              )}
              <button
                type="button"
                className="ww-cta-sm brass"
                onClick={() => handleStartMap(hud.mapId)}
              >
                Play Again
              </button>
              <button
                type="button"
                className="ww-cta-sm"
                onClick={handleBackToTitle}
              >
                Maps
              </button>
              <Link className="ww-cta-sm" href="/">
                Arcade
              </Link>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
