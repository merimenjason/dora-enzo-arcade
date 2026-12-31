'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ARENAS,
  CORES,
  CROWNS,
  TIPS,
  dailyChallengeForDate,
} from '@/lib/gasing-data';
import {
  FIXED_DT,
  GasingState,
  InputState,
  SAVE_KEY,
  applyBlessingAndAdvanceWave,
  beginLaunchFromIntro,
  buyOrEquipPart,
  computeLoadoutStats,
  createGameState,
  isBlueprintUnlocked,
  parseSave,
  serializeSave,
  startArenaMatch,
  startEndlessRun,
  startVersusMatch,
  stepGame,
} from '@/lib/gasing-game';
import { GasingScene } from '@/lib/gasing-scene';
import { GasingAudio } from '@/lib/gasing-sound';
import './gasing.css';

interface HudSnapshot {
  phase: GasingState['phase'];
  mode: GasingState['mode'];
  paused: boolean;
  arenaIndex: number;
  shards: number;
  unlockedArenas: number;
  arenaStars: number[];
  loadout: GasingState['activeLoadout'];
  ownedCrowns: string[];
  ownedCores: string[];
  ownedTips: string[];
  playerRpm: number;
  playerMaxRpm: number;
  dashCd: number;
  whipCd: number;
  blazeTimer: number;
  whipBoostTimer: number;
  comboStreak: number;
  versusP1Wins: number;
  versusP2Wins: number;
  versusRound: number;
  rivals: {
    id: string;
    name: string;
    rpm: number;
    maxRpm: number;
    phase: 1 | 2;
    alive: boolean;
    isDecoy: boolean;
    dashCd: number;
    whipCd: number;
  }[];
  launchCharge: number;
  launchCharging: boolean;
  launchSweetMin: number;
  launchSweetMax: number;
  enzoLine: string;
  enzoLineTimer: number;
  bannerText: string;
  bannerSubtext: string;
  bannerTimer: number;
  endlessWave: number;
  endlessScore: number;
  endlessChoices: GasingState['endless']['choices'];
  dailyModifierName: string | null;
  dailyBest: number;
  bestEndlessWave: number;
  totalClashes: number;
  totalRingOuts: number;
  totalCounters: number;
  bestCombo: number;
  perfectLaunches: number;
  totalWins: number;
  summary: GasingState['summary'];
  muted: boolean;
}

function todayDateKey(): string {
  const d = new Date();
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function snapshotOf(s: GasingState, dateKey: string): HudSnapshot {
  return {
    phase: s.phase,
    mode: s.mode,
    paused: s.paused,
    arenaIndex: s.arenaIndex,
    shards: s.save.shards,
    unlockedArenas: s.save.unlockedArenas,
    arenaStars: [...s.save.arenaStars],
    loadout: { ...s.activeLoadout },
    ownedCrowns: [...s.save.ownedCrowns],
    ownedCores: [...s.save.ownedCores],
    ownedTips: [...s.save.ownedTips],
    playerRpm: Math.round(s.player.rpm),
    playerMaxRpm: Math.round(s.player.maxRpm),
    dashCd: s.player.dashCd,
    whipCd: s.player.whipCd,
    blazeTimer: s.player.blazeTimer,
    whipBoostTimer: s.player.whipBoostTimer,
    comboStreak: s.comboStreak,
    versusP1Wins: s.versusP1Wins,
    versusP2Wins: s.versusP2Wins,
    versusRound: s.versusRound,
    rivals: s.rivals
      .filter((r) => !r.isDecoy)
      .map((r) => ({
        id: r.id,
        name: r.name,
        rpm: Math.round(r.rpm),
        maxRpm: Math.round(r.maxRpm),
        phase: r.aiPhase,
        alive: r.alive && !r.ringOut && !r.spinOut,
        isDecoy: r.isDecoy,
        dashCd: r.dashCd,
        whipCd: r.whipCd,
      })),
    launchCharge: s.launchCharge,
    launchCharging: s.launchCharging,
    launchSweetMin: s.launchSweetMin,
    launchSweetMax: s.launchSweetMax,
    enzoLine: s.enzoLine,
    enzoLineTimer: s.enzoLineTimer,
    bannerText: s.bannerText,
    bannerSubtext: s.bannerSubtext,
    bannerTimer: s.bannerTimer,
    endlessWave: s.endless.wave,
    endlessScore: s.endless.score,
    endlessChoices: s.endless.choices,
    dailyModifierName: s.dailyModifier?.name ?? null,
    dailyBest: s.save.dailyBestScores[dateKey] ?? 0,
    bestEndlessWave: s.save.bestEndlessWave,
    totalClashes: s.save.totalClashes,
    totalRingOuts: s.save.totalRingOuts,
    totalCounters: s.save.totalCounters,
    bestCombo: s.save.bestCombo,
    perfectLaunches: s.save.perfectLaunches,
    totalWins: s.save.totalWins,
    summary: s.summary ? { ...s.summary } : null,
    muted: s.save.muted,
  };
}

export default function CrownOfTheGasingPage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<GasingState | null>(null);
  const sceneRef = useRef<GasingScene | null>(null);
  const audioRef = useRef<GasingAudio | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const queuedDashRef = useRef(false);
  const queuedWhipRef = useRef(false);
  const queuedP2DashRef = useRef(false);
  const queuedP2WhipRef = useRef(false);
  const pointerHoldRef = useRef(false);
  const launchReleasedRef = useRef(false);
  const touchStickRef = useRef({ active: false, x: 0, z: 0, id: -1, cx: 0, cy: 0 });
  const [stickUi, setStickUi] = useState({ x: 0, y: 0 });
  const [forgeTab, setForgeTab] = useState<'crown' | 'core' | 'tip'>('crown');
  const [forgeMsg, setForgeMsg] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [isTouch, setIsTouch] = useState(false);
  const [dateKey, setDateKey] = useState<string>('2027-01-01');
  const dateKeyRef = useRef<string>('2027-01-01');

  const [hud, setHud] = useState<HudSnapshot>(() => snapshotOf(createGameState(160160), '2027-01-01'));

  const persistSave = useCallback(() => {
    const s = stateRef.current;
    if (!s || typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(SAVE_KEY, serializeSave(s.save));
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const syncHud = useCallback(() => {
    const s = stateRef.current;
    if (s) setHud(snapshotOf(s, dateKeyRef.current));
  }, []);

  const unlockAudio = useCallback(() => {
    audioRef.current?.unlock();
  }, []);

  // Actions
  const openTitle = useCallback(() => {
    unlockAudio();
    audioRef.current?.playUiClick(440);
    const s = stateRef.current;
    if (!s) return;
    s.phase = 'title';
    s.paused = false;
    syncHud();
  }, [syncHud, unlockAudio]);

  const openMap = useCallback(() => {
    unlockAudio();
    audioRef.current?.playUiClick(523.25);
    const s = stateRef.current;
    if (!s) return;
    s.phase = 'map';
    s.paused = false;
    syncHud();
  }, [syncHud, unlockAudio]);

  const openCodex = useCallback(() => {
    unlockAudio();
    audioRef.current?.playUiClick(554.37);
    const s = stateRef.current;
    if (!s) return;
    s.phase = 'codex';
    s.paused = false;
    syncHud();
  }, [syncHud, unlockAudio]);

  const openVersusSetup = useCallback(() => {
    unlockAudio();
    audioRef.current?.playUiClick(622.25);
    const s = stateRef.current;
    if (!s) return;
    s.phase = 'versus-setup';
    s.paused = false;
    syncHud();
  }, [syncHud, unlockAudio]);

  const launchVersus = useCallback(
    (idx: number, resetSeries = true) => {
      unlockAudio();
      audioRef.current?.playUiClick(783.99);
      const s = stateRef.current;
      if (!s) return;
      startVersusMatch(s, idx, { resetSeries });
      syncHud();
    },
    [syncHud, unlockAudio]
  );

  const openForge = useCallback(() => {
    unlockAudio();
    audioRef.current?.playUiClick(587.33);
    const s = stateRef.current;
    if (!s) return;
    s.phase = 'forge';
    s.paused = false;
    s.activeLoadout = { ...s.save.loadout };
    // Position Dora's top cleanly at center of bowl for the sunlit 3D turntable!
    s.player.x = 0;
    s.player.z = 0;
    s.player.y = 0;
    s.player.vx = 0;
    s.player.vz = 0;
    s.player.tiltX = 0;
    s.player.tiltZ = 0;
    s.player.crown = s.save.loadout.crown;
    s.player.core = s.save.loadout.core;
    s.player.tip = s.save.loadout.tip;
    const stats = computeLoadoutStats(s.save.loadout);
    s.player.color = stats.crown.primaryColor;
    s.player.trimColor = stats.crown.trimColor;
    s.player.accentColor = stats.crown.accentColor;
    s.player.alive = true;
    s.player.ringOut = false;
    s.player.spinOut = false;
    setForgeMsg(null);
    syncHud();
  }, [syncHud, unlockAudio]);

  const launchArena = useCallback(
    (idx: number) => {
      unlockAudio();
      audioRef.current?.playUiClick(659.25);
      const s = stateRef.current;
      if (!s) return;
      startArenaMatch(s, idx, { mode: 'campaign' });
      syncHud();
    },
    [syncHud, unlockAudio]
  );

  const launchEndless = useCallback(() => {
    unlockAudio();
    audioRef.current?.playUiClick(659.25);
    const s = stateRef.current;
    if (!s) return;
    startEndlessRun(s);
    syncHud();
  }, [syncHud, unlockAudio]);

  const launchDaily = useCallback(() => {
    unlockAudio();
    audioRef.current?.playUiClick(783.99);
    const s = stateRef.current;
    if (!s) return;
    startArenaMatch(s, 0, { mode: 'daily', dateKey: dateKeyRef.current, skipIntro: false });
    syncHud();
  }, [syncHud, unlockAudio]);

  const startLaunchPhase = useCallback(() => {
    unlockAudio();
    audioRef.current?.playUiClick(659.25);
    const s = stateRef.current;
    if (!s) return;
    beginLaunchFromIntro(s);
    syncHud();
  }, [syncHud, unlockAudio]);

  const toggleMute = useCallback(() => {
    unlockAudio();
    const s = stateRef.current;
    if (!s) return;
    s.save.muted = !s.save.muted;
    audioRef.current?.setMuted(s.save.muted);
    persistSave();
    syncHud();
  }, [persistSave, syncHud, unlockAudio]);

  const togglePause = useCallback(() => {
    const s = stateRef.current;
    if (!s || (s.phase !== 'duel' && s.phase !== 'launch')) return;
    s.paused = !s.paused;
    syncHud();
  }, [syncHud]);

  const handleBuyOrEquip = useCallback(
    (slot: 'crown' | 'core' | 'tip', id: string) => {
      unlockAudio();
      const s = stateRef.current;
      if (!s) return;
      const res = buyOrEquipPart(s, slot, id);
      if (res.ok) {
        audioRef.current?.playUiClick(783.99);
        s.player.crown = s.save.loadout.crown;
        s.player.core = s.save.loadout.core;
        s.player.tip = s.save.loadout.tip;
        const stats = computeLoadoutStats(s.save.loadout);
        s.player.color = stats.crown.primaryColor;
        s.player.trimColor = stats.crown.trimColor;
        s.player.accentColor = stats.crown.accentColor;
        setForgeMsg(null);
        persistSave();
      } else {
        audioRef.current?.playUiClick(240);
        setForgeMsg(res.reason ?? 'Locked');
      }
      syncHud();
    },
    [persistSave, syncHud, unlockAudio]
  );

  const pickBlessing = useCallback(
    (id: string) => {
      unlockAudio();
      audioRef.current?.playUiClick(783.99);
      const s = stateRef.current;
      if (!s) return;
      applyBlessingAndAdvanceWave(s, id);
      persistSave();
      syncHud();
    },
    [persistSave, syncHud, unlockAudio]
  );

  // Main boot, 3D scene init, input listeners & fixed-step RAF loop
  useEffect(() => {
    const dk = todayDateKey();
    dateKeyRef.current = dk;
    setDateKey(dk);
    const saved = parseSave(typeof window !== 'undefined' ? window.localStorage.getItem(SAVE_KEY) : null);
    const state = createGameState(160160, saved);
    stateRef.current = state;

    const audio = new GasingAudio();
    audio.setMuted(saved.muted);
    audioRef.current = audio;

    setIsTouch(typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0));

    let scene: GasingScene | null = null;
    if (canvasRef.current) {
      try {
        scene = new GasingScene(canvasRef.current);
        sceneRef.current = scene;
      } catch {
        scene = null;
      }
    }

    // Expose deterministic hook for Playwright E2E tests
    (window as unknown as Record<string, unknown>).__gasing = () => ({
      state,
      startArena: (i: number, skipIntro = false) => {
        startArenaMatch(state, i, { mode: 'campaign', skipIntro });
        syncHud();
      },
      openForge: () => {
        openForge();
      },
      startEndless: () => {
        startEndlessRun(state);
        syncHud();
      },
      startDaily: (dk?: string) => {
        startArenaMatch(state, 0, { mode: 'daily', dateKey: dk ?? dateKeyRef.current, skipIntro: false });
        syncHud();
      },
      startVersus: (arenaIdx = 0) => {
        startVersusMatch(state, arenaIdx, { resetSeries: true });
        syncHud();
      },
      openCodex: () => {
        openCodex();
      },
      buyPart: (slot: 'crown' | 'core' | 'tip', id: string) => {
        const r = buyOrEquipPart(state, slot, id);
        persistSave();
        syncHud();
        return r;
      },
      launchNow: () => {
        if (state.phase === 'intro') beginLaunchFromIntro(state);
        if (state.phase === 'launch') {
          state.launchCharging = true;
          state.launchCharge = (state.launchSweetMin + state.launchSweetMax) * 0.5;
          stepGame(
            state,
            { steerX: 1, steerZ: 0, dash: false, whip: false, launchHold: false, launchRelease: true },
            FIXED_DT
          );
          syncHud();
        }
      },
      step: (n = 1, inp?: Partial<InputState>) => {
        const input: InputState = {
          steerX: inp?.steerX ?? 0,
          steerZ: inp?.steerZ ?? 0,
          dash: inp?.dash ?? false,
          whip: inp?.whip ?? false,
          launchHold: inp?.launchHold ?? false,
          launchRelease: inp?.launchRelease ?? false,
        };
        for (let k = 0; k < n; k++) stepGame(state, input, FIXED_DT);
        persistSave();
        syncHud();
      },
    });

    syncHud();
    setReady(true);

    const onResize = () => sceneRef.current?.resize();
    window.addEventListener('resize', onResize);

    const onVisibility = () => {
      if (document.hidden && (state.phase === 'duel' || state.phase === 'launch')) {
        state.paused = true;
        syncHud();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    const onKeyDown = (e: KeyboardEvent) => {
      audio.unlock();
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
      if (k === 'escape' || k === 'p') {
        if (state.phase === 'duel' || state.phase === 'launch') {
          state.paused = !state.paused;
          syncHud();
        }
        return;
      }
      if (k === 'm') {
        state.save.muted = !state.save.muted;
        audio.setMuted(state.save.muted);
        persistSave();
        syncHud();
        return;
      }
      if (k === 'r' && (state.phase === 'duel' || state.phase === 'defeat' || state.phase === 'victory')) {
        startArenaMatch(state, state.arenaIndex, {
          mode: state.mode,
          dateKey: state.dailyDateKey ?? dateKeyRef.current,
          skipIntro: true,
        });
        syncHud();
        return;
      }
      if (state.phase === 'intro' && (k === ' ' || k === 'enter')) {
        beginLaunchFromIntro(state);
        syncHud();
        return;
      }
      if (!keysRef.current.has(k)) {
        if (k === ' ' && state.phase === 'duel') queuedDashRef.current = true;
        if ((k === 'e' || (k === 'shift' && e.location !== 2)) && state.phase === 'duel') queuedWhipRef.current = true;
        if (k === 'enter' && state.phase === 'duel' && state.mode === 'versus') queuedP2DashRef.current = true;
        if ((k === '/' || (k === 'shift' && e.location === 2)) && state.phase === 'duel' && state.mode === 'versus') {
          queuedP2WhipRef.current = true;
        }
      }
      keysRef.current.add(k);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === ' ' && state.phase === 'launch' && state.launchCharging) {
        launchReleasedRef.current = true;
      }
      keysRef.current.delete(k);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let rafId = 0;
    let lastTs = performance.now();
    let acc = 0;
    let hudTimer = 0;
    let prevPhase = state.phase;

    const frame = (ts: number) => {
      const rawDt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      acc += rawDt;

      const keys = keysRef.current;
      let steerX = 0;
      let steerZ = 0;
      let p2SteerX = 0;
      let p2SteerZ = 0;
      if (state.mode === 'versus') {
        if (keys.has('a')) steerX -= 1;
        if (keys.has('d')) steerX += 1;
        if (keys.has('w')) steerZ -= 1;
        if (keys.has('s')) steerZ += 1;
        if (keys.has('arrowleft')) p2SteerX -= 1;
        if (keys.has('arrowright')) p2SteerX += 1;
        if (keys.has('arrowup')) p2SteerZ -= 1;
        if (keys.has('arrowdown')) p2SteerZ += 1;
      } else {
        if (keys.has('a') || keys.has('arrowleft')) steerX -= 1;
        if (keys.has('d') || keys.has('arrowright')) steerX += 1;
        if (keys.has('w') || keys.has('arrowup')) steerZ -= 1;
        if (keys.has('s') || keys.has('arrowdown')) steerZ += 1;
      }
      if (touchStickRef.current.active) {
        steerX = touchStickRef.current.x;
        steerZ = touchStickRef.current.z;
      }

      const spaceHeld = keys.has(' ');
      while (acc >= FIXED_DT) {
        const input: InputState = {
          steerX,
          steerZ,
          dash: queuedDashRef.current,
          whip: queuedWhipRef.current,
          launchHold: state.phase === 'launch' && (spaceHeld || pointerHoldRef.current),
          launchRelease: launchReleasedRef.current,
          p2SteerX,
          p2SteerZ,
          p2Dash: queuedP2DashRef.current,
          p2Whip: queuedP2WhipRef.current,
        };
        queuedDashRef.current = false;
        queuedWhipRef.current = false;
        queuedP2DashRef.current = false;
        queuedP2WhipRef.current = false;
        launchReleasedRef.current = false;

        stepGame(state, input, FIXED_DT);
        audio.update(state, FIXED_DT);
        acc -= FIXED_DT;
      }

      if (state.phase !== prevPhase) {
        prevPhase = state.phase;
        if (state.phase === 'victory' || state.phase === 'defeat' || state.phase === 'blessing') {
          persistSave();
        }
        syncHud();
      }

      sceneRef.current?.render(state, rawDt);

      hudTimer += rawDt;
      if (hudTimer >= 0.065) {
        hudTimer = 0;
        syncHud();
      }
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('visibilitychange', onVisibility);
      audio.dispose();
      scene?.dispose();
    };
  }, [openCodex, openForge, persistSave, syncHud]);

  // Pointer interactions on canvas (Left-click = Dash / Launch wind-up, Right-click = Enzo Silk Whip, Forge drag-spin)
  const onCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    unlockAudio();
    const s = stateRef.current;
    if (!s) return;
    if (s.phase === 'forge') {
      pointerHoldRef.current = true;
      return;
    }
    if (s.phase === 'launch') {
      pointerHoldRef.current = true;
      return;
    }
    if (s.phase === 'duel' && !s.paused) {
      if (e.button === 2) {
        queuedWhipRef.current = true;
      } else {
        queuedDashRef.current = true;
      }
    }
  };

  const onCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (!s) return;
    if (s.phase === 'forge' && pointerHoldRef.current) {
      sceneRef.current?.spinForgePreview(e.movementX * 0.012);
    }
  };

  const onCanvasPointerUp = () => {
    const s = stateRef.current;
    if (s && s.phase === 'launch' && pointerHoldRef.current) {
      launchReleasedRef.current = true;
    }
    pointerHoldRef.current = false;
  };

  // Virtual touch joystick handlers
  const onStickStart = (e: React.PointerEvent<HTMLDivElement>) => {
    unlockAudio();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    touchStickRef.current = { active: true, x: 0, z: 0, id: e.pointerId, cx, cy };
  };

  const onStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!touchStickRef.current.active || e.pointerId !== touchStickRef.current.id) return;
    const maxR = 42;
    const dx = e.clientX - touchStickRef.current.cx;
    const dy = e.clientY - touchStickRef.current.cy;
    const d = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, d);
    const nx = d > 1 ? (dx / d) * (clamped / maxR) : 0;
    const ny = d > 1 ? (dy / d) * (clamped / maxR) : 0;
    touchStickRef.current.x = nx;
    touchStickRef.current.z = ny;
    setStickUi({ x: nx * maxR, y: ny * maxR });
  };

  const onStickEnd = () => {
    touchStickRef.current.active = false;
    touchStickRef.current.x = 0;
    touchStickRef.current.z = 0;
    setStickUi({ x: 0, y: 0 });
  };

  const arena = ARENAS[hud.arenaIndex] ?? ARENAS[0];
  const dailyInfo = dailyChallengeForDate(dateKey);
  const loadoutStats = computeLoadoutStats(hud.loadout);
  const totalStars = hud.arenaStars.reduce((a, b) => a + b, 0);

  return (
    <main className="gasing-root" data-ready={ready ? 'true' : 'false'}>
      <canvas
        ref={canvasRef}
        className="gasing-canvas"
        onPointerDown={onCanvasPointerDown}
        onPointerMove={onCanvasPointerMove}
        onPointerUp={onCanvasPointerUp}
        onContextMenu={(e) => e.preventDefault()}
      />

      {/* Persistent Top Chrome */}
      <div className="gasing-layer">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <header className="gasing-topbar">
            <div className="gasing-pill-row gasing-interactive">
              <Link href="/" className="gasing-btn gasing-btn-ghost">
                ← Arcade
              </Link>
              {hud.phase !== 'title' && (
                <button type="button" className="gasing-btn gasing-btn-ghost" onClick={openTitle}>
                  Title
                </button>
              )}
              {(hud.phase === 'duel' || hud.phase === 'launch') && (
                <button type="button" className="gasing-btn gasing-btn-ghost" onClick={togglePause}>
                  {hud.paused ? 'Resume' : 'Pause'}
                </button>
              )}
            </div>

            <div className="gasing-pill-row gasing-interactive">
              <span className="gasing-shard-badge" title="Brass Shards for forging new 3D parts">
                ✦ {hud.shards} Shards
              </span>
              <span className="gasing-shard-badge" title="Tournament Stars">
                ★ {totalStars} / 21
              </span>
              <button type="button" className="gasing-btn gasing-btn-ghost" onClick={toggleMute} aria-label="Toggle Sound">
                {hud.muted ? '🔇 Muted' : '🔊 Sound'}
              </button>
            </div>
          </header>

          {/* DUEL & LAUNCH TOP METERS (pinned right under top bar so the 3D bowl stays 100% clear!) */}
          {(hud.phase === 'duel' || hud.phase === 'launch') && (
            <div className="gasing-duel-hud">
              {/* Dora Player Meter */}
              <div className="gasing-meter-card">
                <img src="/art/gasing/portrait-0.webp" alt="Dora" className="gasing-portrait" />
                <div className="gasing-meter-body">
                  <div className="gasing-meter-name">
                    <span>Dora’s Gasing</span>
                    <span>{hud.playerRpm} RPM</span>
                  </div>
                  <div className="gasing-rpm-track">
                    <div
                      className="gasing-rpm-fill-player"
                      style={{ width: `${Math.min(100, (hud.playerRpm / Math.max(1, hud.playerMaxRpm)) * 100)}%` }}
                    />
                  </div>
                  <div className="gasing-ability-row">
                    <span className={`gasing-cd-pill ${hud.dashCd <= 0.05 ? 'ready' : ''}`}>
                      {hud.dashCd <= 0.05 ? 'SPACE · DASH READY' : `DASH ${hud.dashCd.toFixed(1)}s`}
                    </span>
                    <span className={`gasing-cd-pill ${hud.whipCd <= 0.05 ? 'ready' : ''}`}>
                      {hud.whipCd <= 0.05 ? 'SHIFT · WHIP READY' : `WHIP ${hud.whipCd.toFixed(1)}s`}
                    </span>
                    {hud.blazeTimer > 0 && <span className="gasing-cd-pill ready">🔥 BLAZE</span>}
                  </div>
                </div>
              </div>

              {/* Center Callout Banner & Live Combo Streak */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                {hud.mode === 'versus' && (
                  <div className="gasing-shard-badge">
                    Dora {hud.versusP1Wins} – {hud.versusP2Wins} Enzo · Round {hud.versusRound}
                  </div>
                )}
                {hud.comboStreak >= 2 && (
                  <div className="gasing-combo-pill">🔥 ×{hud.comboStreak} CLASH STREAK!</div>
                )}
                {hud.bannerTimer > 0 && hud.bannerText && (
                  <div className="gasing-banner">
                    <div className="gasing-banner-title">{hud.bannerText}</div>
                    {hud.bannerSubtext && <div className="gasing-banner-sub">{hud.bannerSubtext}</div>}
                  </div>
                )}
              </div>

              {/* Boss or Player 2 Meter(s) */}
              <div className="gasing-meter-card">
                <div className="gasing-meter-body">
                  {hud.rivals.map((rv) => (
                    <div key={rv.id} style={{ marginBottom: hud.rivals.length > 1 ? 6 : 0 }}>
                      <div className="gasing-meter-name">
                        <span>
                          {rv.name} {rv.phase === 2 ? '⚡' : ''}
                        </span>
                        <span>{rv.alive ? `${rv.rpm} RPM` : 'KO!'}</span>
                      </div>
                      <div className="gasing-rpm-track">
                        <div
                          className="gasing-rpm-fill-boss"
                          style={{ width: `${rv.alive ? Math.min(100, (rv.rpm / Math.max(1, rv.maxRpm)) * 100) : 0}%` }}
                        />
                      </div>
                    </div>
                  ))}
                  <div className="gasing-ability-row" style={{ justifyContent: 'flex-end' }}>
                    {hud.mode === 'versus' && hud.rivals[0] ? (
                      <>
                        <span className={`gasing-cd-pill ${hud.rivals[0].dashCd <= 0.05 ? 'ready' : ''}`}>
                          {hud.rivals[0].dashCd <= 0.05 ? 'ENTER · DASH' : `DASH ${hud.rivals[0].dashCd.toFixed(1)}s`}
                        </span>
                        <span className={`gasing-cd-pill ${hud.rivals[0].whipCd <= 0.05 ? 'ready' : ''}`}>
                          {hud.rivals[0].whipCd <= 0.05 ? '/ · WHIP' : `WHIP ${hud.rivals[0].whipCd.toFixed(1)}s`}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="gasing-cd-pill">{arena.bossName}</span>
                        {hud.mode === 'endless' && <span className="gasing-cd-pill ready">WAVE {hud.endlessWave}</span>}
                        {hud.dailyModifierName && <span className="gasing-cd-pill ready">{hud.dailyModifierName}</span>}
                      </>
                    )}
                  </div>
                </div>
                <img
                  src={`/art/gasing/portrait-${hud.mode === 'versus' ? 1 : arena.portraitIndex}.webp`}
                  alt={hud.mode === 'versus' ? 'Enzo (P2)' : arena.bossName}
                  className="gasing-portrait"
                />
              </div>
            </div>
          )}
        </div>

        {/* Bottom Dock: Launch Gauge OR Enzo Commentary + Touch Controls */}
        {(hud.phase === 'duel' || hud.phase === 'launch') && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {hud.phase === 'launch' && (
                <div className="gasing-launch-dock gasing-interactive">
                  <div className="gasing-eyebrow">Enzo’s Silk Whip-Launch</div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 700, marginTop: 2 }}>
                    Hold & Release in the Gold Arc for Perfect Spin!
                  </div>
                  <div className="gasing-launch-track">
                    <div
                      className="gasing-launch-sweet"
                      style={{
                        left: `${hud.launchSweetMin * 100}%`,
                        width: `${(hud.launchSweetMax - hud.launchSweetMin) * 100}%`,
                      }}
                    />
                    <div className="gasing-launch-fill" style={{ width: `${hud.launchCharge * 100}%` }} />
                  </div>
                  <button
                    type="button"
                    className="gasing-btn gasing-btn-gold"
                    onPointerDown={() => {
                      unlockAudio();
                      pointerHoldRef.current = true;
                    }}
                    onPointerUp={() => {
                      pointerHoldRef.current = false;
                      launchReleasedRef.current = true;
                    }}
                    onClick={() => {
                      if (!hud.launchCharging) {
                        const s = stateRef.current;
                        if (s) {
                          s.launchCharging = true;
                          launchReleasedRef.current = true;
                        }
                      }
                    }}
                  >
                    {hud.launchCharging ? 'RELEASE TO WHIP!' : 'HOLD SPACE OR PRESS & RELEASE TO LAUNCH'}
                  </button>
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
                {hud.enzoLineTimer > 0 && hud.enzoLine && (
                  <div className="gasing-enzo-toast">
                    <img src="/art/gasing/portrait-1.webp" alt="Enzo" className="gasing-portrait" style={{ width: 46, height: 46 }} />
                    <div>
                      <div className="gasing-eyebrow" style={{ fontSize: '0.68rem' }}>Enzo · Rim Cornerman</div>
                      <div>{hud.enzoLine}</div>
                    </div>
                  </div>
                )}
              </div>

              {hud.phase === 'duel' && isTouch && (
                <div className="gasing-touch-bar gasing-interactive">
                  <div
                    className="gasing-stick-base"
                    onPointerDown={onStickStart}
                    onPointerMove={onStickMove}
                    onPointerUp={onStickEnd}
                    onPointerCancel={onStickEnd}
                  >
                    <div
                      className="gasing-stick-knob"
                      style={{ transform: `translate(${stickUi.x}px, ${stickUi.y}px)` }}
                    />
                  </div>
                  <div className="gasing-touch-actions">
                    <button
                      type="button"
                      className="gasing-touch-btn whip"
                      onPointerDown={() => {
                        unlockAudio();
                        queuedWhipRef.current = true;
                      }}
                    >
                      WHIP
                    </button>
                    <button
                      type="button"
                      className="gasing-touch-btn"
                      onPointerDown={() => {
                        unlockAudio();
                        queuedDashRef.current = true;
                      }}
                    >
                      DASH
                    </button>
                  </div>
                </div>
              )}
            </div>
        )}
      </div>

      {/* TITLE SCREEN */}
      {hud.phase === 'title' && (
        <div className="gasing-overlay-center">
          <div className="gasing-title-card">
            <div className="gasing-title-art-wrap">
              <img src="/art/gasing/title.webp" alt="Crown of the Gasing painted diorama" className="gasing-title-art" />
              <span className="gasing-title-art-badge">Game 160 · 3D Diorama Arena</span>
            </div>
            <div className="gasing-title-body">
              <div>
                <div className="gasing-eyebrow">Dora & Enzo’s Arcade · Singapore Craft</div>
                <h1 className="gasing-title-h1">Crown of the Gasing</h1>
                <p className="gasing-subtitle">
                  Dora rides the brass saddle while Enzo works the silk whip-cord from the rim. Carve concave 3D
                  diorama bowls, smash seven eccentric Master Spinners into ring-outs, and forge modular teak,
                  porcelain & dragon-kiln tops.
                </p>
              </div>

              <div className="gasing-menu-stack">
                <button type="button" className="gasing-btn gasing-btn-gold" onClick={openMap}>
                  ⚔️ Grand Tournament ({hud.unlockedArenas}/7 Bowls)
                </button>
                <div className="gasing-menu-subrow">
                  <button type="button" className="gasing-btn" onClick={openForge}>
                    🛠️ 3D Top Forge
                  </button>
                  <button type="button" className="gasing-btn" onClick={launchEndless}>
                    🌀 Endless Dish {hud.bestEndlessWave > 0 ? `(W${hud.bestEndlessWave})` : ''}
                  </button>
                </div>
                <div className="gasing-menu-subrow">
                  <button type="button" className="gasing-btn" onClick={openVersusSetup}>
                    👥 2P Versus Duel
                  </button>
                  <button type="button" className="gasing-btn" onClick={openCodex}>
                    📖 Master Codex
                  </button>
                </div>
                <button type="button" className="gasing-btn gasing-btn-ghost" onClick={launchDaily}>
                  🔔 Daily Seeded Gong · {dailyInfo.modifier.name}{' '}
                  {hud.dailyBest > 0 ? `(Best ${hud.dailyBest})` : ''}
                </button>
              </div>

              <div className="gasing-controls-hint">
                <strong>Controls:</strong> Move/Carve <code>WASD</code> or Arrows · Burst Dash &amp; Clang Counter{' '}
                <code>Space</code> / Click · Enzo Silk Whip-Tether <code>Shift</code> / <code>E</code> / Right-Click ·
                Pause <code>P</code>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* GRAND TOURNAMENT 7-ARENA MAP */}
      {hud.phase === 'map' && (
        <div className="gasing-overlay-center">
          <div className="gasing-panel">
            <div className="gasing-panel-head">
              <div>
                <div className="gasing-eyebrow">Grand Tournament · 7 Handcrafted Dioramas</div>
                <h2 style={{ margin: '2px 0 0', fontSize: '1.5rem' }}>Choose Your Spinning Bowl</h2>
              </div>
              <div className="gasing-pill-row">
                <button type="button" className="gasing-btn" onClick={openForge}>
                  🛠️ Open 3D Forge
                </button>
                <button type="button" className="gasing-btn gasing-btn-ghost" onClick={openTitle}>
                  Back
                </button>
              </div>
            </div>

            <div className="gasing-arena-grid">
              {ARENAS.map((a) => {
                const unlocked = a.index < hud.unlockedArenas;
                const stars = hud.arenaStars[a.index] ?? 0;
                return (
                  <button
                    key={a.id}
                    type="button"
                    disabled={!unlocked}
                    className="gasing-arena-card"
                    onClick={() => launchArena(a.index)}
                  >
                    <div className="gasing-arena-top">
                      <img src={`/art/gasing/portrait-${a.portraitIndex}.webp`} alt={a.bossName} className="gasing-portrait" />
                      <div>
                        <div className="gasing-eyebrow" style={{ fontSize: '0.68rem' }}>{a.subtitle}</div>
                        <div style={{ fontWeight: 800, fontSize: '1.02rem' }}>{a.name}</div>
                        <div style={{ fontSize: '0.82rem', color: '#e6cfaa', fontFamily: 'system-ui, sans-serif' }}>
                          {a.bossName} · <em>{a.bossTopName}</em>
                        </div>
                      </div>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#dbc4a2', fontFamily: 'system-ui, sans-serif', lineHeight: 1.4 }}>
                      {unlocked ? a.hazardNote : `Clear Arena ${a.index} to unlock this diorama bowl.`}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' }}>
                      <span className="gasing-stars">
                        {'★'.repeat(stars)}
                        {'☆'.repeat(3 - stars)}
                      </span>
                      <span style={{ fontSize: '0.78rem', color: '#ffd97a', fontFamily: 'system-ui, sans-serif', fontWeight: 700 }}>
                        {unlocked ? `+${a.rewardShards} Shards →` : '🔒 Locked'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 3D TOP FORGE WORKSHOP */}
      {hud.phase === 'forge' && (
        <div className="gasing-forge-layout">
          <div className="gasing-forge-drawer">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div className="gasing-eyebrow">3D Craft Turntable · Drag Canvas to Rotate</div>
                <h2 style={{ margin: '2px 0 0', fontSize: '1.4rem' }}>The Gasing Forge</h2>
              </div>
              <button type="button" className="gasing-btn gasing-btn-gold" onClick={openMap}>
                To Bowls →
              </button>
            </div>

            {/* Live Stat Bars */}
            <div className="gasing-stat-bars">
              <div className="gasing-stat-row">
                <span>Max RPM</span>
                <div className="gasing-bar-track">
                  <div className="gasing-bar-fill" style={{ width: `${Math.min(100, (loadoutStats.maxRpm / 2250) * 100)}%` }} />
                </div>
                <strong>{loadoutStats.maxRpm}</strong>
              </div>
              <div className="gasing-stat-row">
                <span>Knockback</span>
                <div className="gasing-bar-track">
                  <div className="gasing-bar-fill" style={{ width: `${Math.min(100, (loadoutStats.knockback / 1.45) * 100)}%` }} />
                </div>
                <strong>{Math.round(loadoutStats.knockback * 100)}%</strong>
              </div>
              <div className="gasing-stat-row">
                <span>Agility</span>
                <div className="gasing-bar-track">
                  <div className="gasing-bar-fill" style={{ width: `${Math.min(100, (loadoutStats.steer / 1.3) * 100)}%` }} />
                </div>
                <strong>{Math.round(loadoutStats.steer * 100)}%</strong>
              </div>
              <div className="gasing-stat-row">
                <span>Stability</span>
                <div className="gasing-bar-track">
                  <div className="gasing-bar-fill" style={{ width: `${Math.min(100, (loadoutStats.stability / 1.5) * 100)}%` }} />
                </div>
                <strong>{Math.round(loadoutStats.stability * 100)}%</strong>
              </div>
            </div>

            <div className="gasing-forge-tabs">
              {(['crown', 'core', 'tip'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  className={`gasing-btn ${forgeTab === tab ? 'gasing-btn-gold' : 'gasing-btn-ghost'}`}
                  onClick={() => {
                    setForgeTab(tab);
                    setForgeMsg(null);
                  }}
                >
                  {tab === 'crown' ? '👑 Crowns' : tab === 'core' ? '✨ Cores' : '📍 Tips'}
                </button>
              ))}
            </div>

            {forgeMsg && (
              <div style={{ color: '#ffae70', fontSize: '0.84rem', fontFamily: 'system-ui, sans-serif' }}>{forgeMsg}</div>
            )}

            <div className="gasing-part-list">
              {(forgeTab === 'crown' ? CROWNS : forgeTab === 'core' ? CORES : TIPS).map((part) => {
                const owned =
                  forgeTab === 'crown'
                    ? hud.ownedCrowns.includes(part.id)
                    : forgeTab === 'core'
                      ? hud.ownedCores.includes(part.id)
                      : hud.ownedTips.includes(part.id);
                const equipped = hud.loadout[forgeTab] === part.id;
                const bpOpen = isBlueprintUnlocked(
                  stateRef.current?.save ?? createGameState().save,
                  part.unlockArena
                );
                return (
                  <button
                    key={part.id}
                    type="button"
                    className={`gasing-part-item ${equipped ? 'active' : ''}`}
                    onClick={() => handleBuyOrEquip(forgeTab, part.id)}
                  >
                    <div className="gasing-part-head">
                      <span>
                        {part.name} · <span style={{ color: '#e6c281', fontWeight: 500 }}>{part.title}</span>
                      </span>
                      <span style={{ fontSize: '0.78rem', fontFamily: 'system-ui, sans-serif', color: '#ffe082' }}>
                        {equipped ? 'EQUIPPED' : owned ? 'EQUIP' : bpOpen ? `✦ ${part.cost}` : `🔒 Arena ${part.unlockArena}`}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#dcc5a2', fontFamily: 'system-ui, sans-serif', lineHeight: 1.38 }}>
                      {part.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 2-PLAYER LOCAL VERSUS ARENA PICKER */}
      {hud.phase === 'versus-setup' && (
        <div className="gasing-overlay-center">
          <div className="gasing-panel">
            <div className="gasing-panel-head">
              <div>
                <div className="gasing-eyebrow">Local 2-Player Couch Duel · First to 2 Rounds</div>
                <h2 style={{ margin: '2px 0 0', fontSize: '1.5rem' }}>Dora vs Enzo · Pick Any Bowl</h2>
              </div>
              <button type="button" className="gasing-btn gasing-btn-ghost" onClick={openTitle}>
                Back
              </button>
            </div>

            <div className="gasing-quote-box" style={{ marginBottom: 14, justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <img src="/art/gasing/portrait-0.webp" alt="Dora P1" className="gasing-portrait" />
                <div style={{ fontFamily: 'system-ui, sans-serif', fontSize: '0.84rem' }}>
                  <strong style={{ color: '#ffe082' }}>P1 · Dora</strong>
                  <div><code>WASD</code> Carve · <code>Space</code> Dash · <code>E</code> / <code>L-Shift</code> Whip</div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <img src="/art/gasing/portrait-1.webp" alt="Enzo P2" className="gasing-portrait" />
                <div style={{ fontFamily: 'system-ui, sans-serif', fontSize: '0.84rem' }}>
                  <strong style={{ color: '#78e6ff' }}>P2 · Enzo</strong>
                  <div><code>Arrows</code> Carve · <code>Enter</code> Dash · <code>/</code> / <code>R-Shift</code> Whip</div>
                </div>
              </div>
            </div>

            <div className="gasing-arena-grid">
              {ARENAS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className="gasing-arena-card"
                  onClick={() => launchVersus(a.index, true)}
                >
                  <div className="gasing-arena-top">
                    <img src={`/art/gasing/portrait-${a.portraitIndex}.webp`} alt={a.bossName} className="gasing-portrait" />
                    <div>
                      <div className="gasing-eyebrow" style={{ fontSize: '0.68rem' }}>{a.subtitle}</div>
                      <div style={{ fontWeight: 800, fontSize: '1.02rem' }}>{a.name}</div>
                    </div>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#dbc4a2', fontFamily: 'system-ui, sans-serif', lineHeight: 1.4 }}>
                    {a.hazardNote}
                  </div>
                  <div style={{ color: '#ffd97a', fontFamily: 'system-ui, sans-serif', fontSize: '0.8rem', fontWeight: 700 }}>
                    Launch 2P Duel →
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MASTER CODEX & TROPHY SHELF */}
      {hud.phase === 'codex' && (
        <div className="gasing-overlay-center">
          <div className="gasing-panel">
            <div className="gasing-panel-head">
              <div>
                <div className="gasing-eyebrow">Illustrated Almanac &amp; Personal Spin Ledger</div>
                <h2 style={{ margin: '2px 0 0', fontSize: '1.5rem' }}>
                  Master Spinners Codex {hud.arenaStars[6] > 0 ? '· 👑 Champion' : ''}
                </h2>
              </div>
              <button type="button" className="gasing-btn gasing-btn-ghost" onClick={openTitle}>
                Back
              </button>
            </div>

            <div className="gasing-ledger-strip">
              <div className="gasing-summary-stat">
                <div className="gasing-summary-val">{hud.totalWins}</div>
                <div className="gasing-summary-lbl">Victories</div>
              </div>
              <div className="gasing-summary-stat">
                <div className="gasing-summary-val">{hud.totalClashes}</div>
                <div className="gasing-summary-lbl">Clashes</div>
              </div>
              <div className="gasing-summary-stat">
                <div className="gasing-summary-val">{hud.totalCounters}</div>
                <div className="gasing-summary-lbl">Clang Counters</div>
              </div>
              <div className="gasing-summary-stat">
                <div className="gasing-summary-val">{hud.totalRingOuts}</div>
                <div className="gasing-summary-lbl">Ring-Outs</div>
              </div>
              <div className="gasing-summary-stat">
                <div className="gasing-summary-val">×{hud.bestCombo}</div>
                <div className="gasing-summary-lbl">Best Streak</div>
              </div>
              <div className="gasing-summary-stat">
                <div className="gasing-summary-val">{hud.perfectLaunches}</div>
                <div className="gasing-summary-lbl">Perfect Whips</div>
              </div>
            </div>

            <div className="gasing-codex-grid">
              <div className="gasing-codex-card">
                <img src="/art/gasing/portrait-0.webp" alt="Dora" className="gasing-portrait" />
                <div style={{ fontFamily: 'system-ui, sans-serif', fontSize: '0.82rem' }}>
                  <strong style={{ color: '#ffe082', fontSize: '0.94rem' }}>Dora · Saddle Pilot</strong>
                  <div style={{ color: '#e6d2b4', marginTop: 2 }}>Fearless ivory chinchilla who leans into bowl slopes and turns every clash into sparks.</div>
                </div>
              </div>
              <div className="gasing-codex-card">
                <img src="/art/gasing/portrait-1.webp" alt="Enzo" className="gasing-portrait" />
                <div style={{ fontFamily: 'system-ui, sans-serif', fontSize: '0.82rem' }}>
                  <strong style={{ color: '#ffe082', fontSize: '0.94rem' }}>Enzo · Rim Whip-Master</strong>
                  <div style={{ color: '#e6d2b4', marginTop: 2 }}>Quick-pawed silk cord specialist who rescues Dora from rims and calls every boss tell.</div>
                </div>
              </div>
              {ARENAS.map((a) => (
                <div key={a.id} className="gasing-codex-card">
                  <img src={`/art/gasing/portrait-${a.portraitIndex}.webp`} alt={a.bossName} className="gasing-portrait" />
                  <div style={{ fontFamily: 'system-ui, sans-serif', fontSize: '0.8rem' }}>
                    <strong style={{ color: '#ffe082', fontSize: '0.92rem' }}>{a.bossName}</strong>
                    <div style={{ color: '#d8be98' }}>{a.bossTitle} · <em>{a.bossTopName}</em></div>
                    <div className="gasing-stars" style={{ marginTop: 3 }}>
                      {'★'.repeat(hud.arenaStars[a.index] ?? 0)}
                      {'☆'.repeat(3 - (hud.arenaStars[a.index] ?? 0))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PRE-DUEL BOSS INTRO */}
      {hud.phase === 'intro' && (
        <div className="gasing-overlay-center">
          <div className="gasing-dialog-card">
            <div>
              <div className="gasing-eyebrow">{arena.subtitle} · {arena.location}</div>
              <h2 style={{ margin: '4px 0 0', fontSize: '1.6rem' }}>{arena.name}</h2>
            </div>

            <div className="gasing-quote-box">
              <img src={`/art/gasing/portrait-${arena.portraitIndex}.webp`} alt={arena.bossName} className="gasing-portrait-lg" />
              <div>
                <div style={{ fontWeight: 800, color: '#ffe08a' }}>
                  {arena.bossName} · <em>{arena.bossTitle}</em>
                </div>
                <div style={{ marginTop: 4, fontSize: '0.95rem', lineHeight: 1.45 }}>{arena.introBossLine}</div>
              </div>
            </div>

            <div className="gasing-quote-box">
              <img src="/art/gasing/portrait-1.webp" alt="Enzo" className="gasing-portrait" />
              <div style={{ fontFamily: 'system-ui, sans-serif', fontSize: '0.86rem', color: '#f3dec0', lineHeight: 1.45 }}>
                <strong style={{ color: '#ffd978' }}>Enzo’s Tip:</strong> {arena.introEnzoLine}
                <div style={{ marginTop: 4, color: '#d8be98' }}>
                  <strong>Bowl Craft:</strong> {arena.hazardNote}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="gasing-btn gasing-btn-ghost" onClick={openMap}>
                ← Bowls
              </button>
              <button type="button" className="gasing-btn gasing-btn-gold" onClick={startLaunchPhase}>
                🧵 Wind the Silk Cord! (Space)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ENDLESS WORKSHOP BLESSING PICKER */}
      {hud.phase === 'blessing' && (
        <div className="gasing-overlay-center">
          <div className="gasing-dialog-card">
            <div>
              <div className="gasing-eyebrow">Endless Dish · Wave {hud.endlessWave} Conquered</div>
              <h2 style={{ margin: '4px 0 0', fontSize: '1.5rem' }}>Choose a Workshop Blessing</h2>
            </div>
            <div style={{ display: 'grid', gap: 10 }}>
              {hud.endlessChoices.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className="gasing-part-item"
                  onClick={() => pickBlessing(b.id)}
                >
                  <div className="gasing-part-head">
                    <span>
                      {b.icon} {b.name}
                    </span>
                    <span style={{ color: '#ffe082', fontSize: '0.8rem' }}>CHOOSE →</span>
                  </div>
                  <div style={{ fontSize: '0.84rem', color: '#e6d0ae', fontFamily: 'system-ui, sans-serif' }}>{b.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* VICTORY / DEFEAT SUMMARY */}
      {(hud.phase === 'victory' || hud.phase === 'defeat') && hud.summary && (
        <div className="gasing-overlay-center">
          <div className="gasing-dialog-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <div>
                <div className="gasing-eyebrow">
                  {hud.summary.won
                    ? hud.summary.koMethod === 'ringout'
                      ? 'RING-OUT VICTORY!'
                      : 'SPIN-OUT VICTORY!'
                    : 'OUT-SPUN THIS ROUND'}
                </div>
                <h2 style={{ margin: '4px 0 0', fontSize: '1.65rem' }}>
                  {hud.summary.won
                    ? hud.arenaIndex === 6 && hud.mode === 'campaign'
                      ? '👑 Crown of the Gasing Claimed!'
                      : `${arena.bossName} Defeated!`
                    : `${arena.bossName} Held the Dish`}
                </h2>
              </div>
              {hud.summary.won && (
                <div className="gasing-stars" style={{ fontSize: '1.5rem' }}>
                  {'★'.repeat(hud.summary.starsEarned)}
                  {'☆'.repeat(3 - hud.summary.starsEarned)}
                </div>
              )}
            </div>

            <div className="gasing-quote-box">
              <img
                src={`/art/gasing/portrait-${hud.summary.won ? arena.portraitIndex : 1}.webp`}
                alt={hud.summary.won ? arena.bossName : 'Enzo'}
                className="gasing-portrait"
              />
              <div style={{ fontSize: '0.92rem', lineHeight: 1.45 }}>
                {hud.summary.won ? arena.winBossLine : hud.enzoLine}
              </div>
            </div>

            <div className="gasing-summary-grid">
              <div className="gasing-summary-stat">
                <div className="gasing-summary-val">+{hud.summary.shardsEarned}</div>
                <div className="gasing-summary-lbl">Brass Shards</div>
              </div>
              <div className="gasing-summary-stat">
                <div className="gasing-summary-val">{hud.summary.clashes} / {hud.summary.counters}</div>
                <div className="gasing-summary-lbl">Clashes / Counters</div>
              </div>
              <div className="gasing-summary-stat">
                <div className="gasing-summary-val">{hud.summary.score}</div>
                <div className="gasing-summary-lbl">Duel Score</div>
              </div>
            </div>

            {hud.summary.newUnlockText && (
              <div
                style={{
                  padding: '9px 12px',
                  borderRadius: 10,
                  background: 'rgba(232, 168, 52, 0.2)',
                  border: '1px solid #ffd970',
                  color: '#ffea9f',
                  fontFamily: 'system-ui, sans-serif',
                  fontSize: '0.86rem',
                  fontWeight: 700,
                }}
              >
                🛠️ {hud.summary.newUnlockText}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <div className="gasing-pill-row">
                <button type="button" className="gasing-btn gasing-btn-ghost" onClick={openMap}>
                  Bowls Map
                </button>
                <button type="button" className="gasing-btn" onClick={openForge}>
                  🛠️ Forge
                </button>
              </div>
              <div className="gasing-pill-row">
                <button
                  type="button"
                  className="gasing-btn"
                  onClick={() => {
                    const s = stateRef.current;
                    if (!s) return;
                    if (hud.mode === 'endless') {
                      startEndlessRun(s);
                    } else if (hud.mode === 'versus') {
                      const seriesOver = hud.versusP1Wins >= 2 || hud.versusP2Wins >= 2;
                      startVersusMatch(s, hud.arenaIndex, { resetSeries: seriesOver });
                    } else {
                      startArenaMatch(s, hud.arenaIndex, {
                        mode: hud.mode,
                        dateKey: dateKeyRef.current,
                        skipIntro: true,
                      });
                    }
                    syncHud();
                  }}
                >
                  {hud.mode === 'versus'
                    ? hud.versusP1Wins >= 2 || hud.versusP2Wins >= 2
                      ? 'New 2P Series'
                      : `Next Round (R${hud.versusRound}) →`
                    : 'Rematch (R)'}
                </button>
                {hud.summary.won && hud.mode === 'campaign' && hud.arenaIndex + 1 < ARENAS.length && (
                  <button
                    type="button"
                    className="gasing-btn gasing-btn-gold"
                    onClick={() => launchArena(hud.arenaIndex + 1)}
                  >
                    Next Arena →
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE OVERLAY */}
      {hud.paused && (hud.phase === 'duel' || hud.phase === 'launch') && (
        <div className="gasing-overlay-center">
          <div className="gasing-dialog-card" style={{ maxWidth: 420, textAlign: 'center' }}>
            <div className="gasing-eyebrow">Duel Paused</div>
            <h2 style={{ margin: 0 }}>Take a Breather</h2>
            <p className="gasing-subtitle">
              Carve downhill slopes to gain RPM, dash into red boss wind-ups for a Clang Counter, and snap Shift/E for
              Enzo’s Silk Whip!
            </p>
            <div className="gasing-menu-stack">
              <button type="button" className="gasing-btn gasing-btn-gold" onClick={togglePause}>
                Resume Duel
              </button>
              <button
                type="button"
                className="gasing-btn"
                onClick={() => {
                  const s = stateRef.current;
                  if (!s) return;
                  startArenaMatch(s, hud.arenaIndex, {
                    mode: hud.mode,
                    dateKey: dateKeyRef.current,
                    skipIntro: true,
                  });
                  syncHud();
                }}
              >
                Restart Bowl
              </button>
              <button type="button" className="gasing-btn gasing-btn-ghost" onClick={openMap}>
                Exit to Map
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
