'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BLUEPRINTS,
  CONTRAPTION_LIST,
  DIORAMAS,
  KIT_LIST,
  MASTERWORK_SYNERGIES,
  SCHOOL_META,
  WORLD_H,
  WORLD_W,
  blueprintById,
  dailyConfigFor,
  kitById,
  newlyUnlockedMasterworks,
  utcDateKey,
  type BlueprintSpec,
  type ContraptionId,
  type KitId,
  type MasterworkSpec,
} from '@/lib/tinkervale-data';
import {
  FIXED_DT,
  SAVE_KEY,
  WAVES_PER_DIORAMA,
  buyBenchUpgrade,
  buyOrSelectKit,
  continueEndless,
  contraptionBuildCost,
  createGameState,
  parseSave,
  pickBlueprint,
  placeOrUpgradeContraption,
  sellContraption,
  serializeSave,
  startNewRun,
  stepGame,
  switchActivePartner,
  upgradeCost,
  type BenchUpgrades,
  type GamePhase,
  type InputState,
  type PartnerId,
  type TinkervaleState,
} from '@/lib/tinkervale-game';
import { TinkervaleRenderer } from '@/lib/tinkervale-scene';
import { TinkervaleAudio } from '@/lib/tinkervale-sound';

interface HudSnap {
  phase: GamePhase;
  paused: boolean;
  mode: TinkervaleState['mode'];
  kit: KitId;
  dioramaIndex: number;
  endlessLoop: number;
  waveInDiorama: number;
  totalWaveNumber: number;
  cogs: number;
  bankMasterCogs: number;
  hearthHp: number;
  maxHearthHp: number;
  runScore: number;
  selectedContraption: ContraptionId;
  activePartner: PartnerId;
  partnerSpeaker: 'dora' | 'enzo' | 'duo';
  bashCd: number;
  pulseCd: number;
  combo: number;
  blueprints: string[];
  activeMasterworks: MasterworkSpec[];
  draftChoices: BlueprintSpec[];
  invadersLeft: number;
  contraptionsCount: number;
  boss: {
    name: string;
    emblem: string;
    hp: number;
    maxHp: number;
    phase: 1 | 2;
  } | null;
  bannerText: string;
  bannerSubtext: string;
  bannerTimer: number;
  enzoLine: string;
  enzoLineTimer: number;
  unlockedKits: KitId[];
  upgrades: BenchUpgrades;
  discoveredBlueprints: string[];
  defeatedBosses: number[];
  bestScore: number;
  bestEndlessWave: number;
  dailyBest: number;
  invadersDefeatedRun: number;
  bossesDefeatedRun: number;
  dominoBowlsRun: number;
  overclocksRun: number;
  bestComboRun: number;
  muted: boolean;
}

function snapOf(s: TinkervaleState, dk: string): HudSnap {
  const boss = s.invaders.find((e) => e.alive && e.isBoss);
  return {
    phase: s.phase,
    paused: s.paused,
    mode: s.mode,
    kit: s.kit,
    dioramaIndex: s.dioramaIndex,
    endlessLoop: s.endlessLoop,
    waveInDiorama: s.waveInDiorama,
    totalWaveNumber: s.totalWaveNumber,
    cogs: s.cogs,
    bankMasterCogs: s.save.bankMasterCogs,
    hearthHp: s.hearthHp,
    maxHearthHp: s.maxHearthHp,
    runScore: s.runScore,
    selectedContraption: s.selectedContraption,
    activePartner: s.activePartner,
    partnerSpeaker: s.partnerSpeaker,
    bashCd: s.player.bashCd,
    pulseCd: s.player.pulseCd,
    combo: s.player.combo,
    blueprints: [...s.blueprints],
    activeMasterworks: [...s.activeMasterworks],
    draftChoices: [...s.draftChoices],
    invadersLeft: s.invaders.filter((e) => e.alive).length + s.spawnQueue.length,
    contraptionsCount: s.contraptions.length,
    boss: boss
      ? {
          name: boss.name,
          emblem: s.diorama.bossEmblem,
          hp: Math.max(0, boss.hp),
          maxHp: boss.maxHp,
          phase: boss.bossPhase,
        }
      : null,
    bannerText: s.bannerText,
    bannerSubtext: s.bannerSubtext,
    bannerTimer: s.bannerTimer,
    enzoLine: s.enzoLine,
    enzoLineTimer: s.enzoLineTimer,
    unlockedKits: [...s.save.unlockedKits],
    upgrades: { ...s.save.upgrades },
    discoveredBlueprints: [...s.save.discoveredBlueprints],
    defeatedBosses: [...s.save.defeatedBosses],
    bestScore: s.save.bestScore,
    bestEndlessWave: s.save.bestEndlessWave,
    dailyBest: s.save.dailyBestScores[dk] ?? 0,
    invadersDefeatedRun: s.invadersDefeatedRun,
    bossesDefeatedRun: s.bossesDefeatedRun,
    dominoBowlsRun: s.dominoBowlsRun,
    overclocksRun: s.overclocksRun,
    bestComboRun: s.bestComboRun,
    muted: s.save.muted,
  };
}

const UPGRADE_INFO: { key: keyof BenchUpgrades; title: string; desc: string }[] = [
  { key: 'hearth', title: 'Reinforced Music-Box Hearth', desc: '+3 Max Hearth HP on every miniature diorama.' },
  { key: 'coffer', title: 'Glazier’s Brass Pouch', desc: '+25 Starting Brass Cogs at the beginning of each run.' },
  { key: 'mallet', title: 'Tempered Spanner & Key', desc: '+15% Dora Mallet & Enzo Key-Spark damage and launch force.' },
  { key: 'overclock', title: 'Tandem Master Mainspring', desc: '+18% Contraption Overclock duration for both Dora & Enzo.' },
];

export default function TinkervalePage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<TinkervaleState | null>(null);
  const rendererRef = useRef<TinkervaleRenderer | null>(null);
  const audioRef = useRef<TinkervaleAudio | null>(null);

  const keysRef = useRef<Set<string>>(new Set());
  const pointerWorldRef = useRef<{ x: number; y: number } | null>(null);
  const hoverPadRef = useRef<number | null>(null);
  const queuedBashRef = useRef(false);
  const queuedPulseRef = useRef(false);
  const queuedSwitchRef = useRef(false);
  const queuedPlacePadRef = useRef<number | null>(null);
  const queuedPlaceNearestRef = useRef(false);
  const queuedSellPadRef = useRef<number | null>(null);
  const queuedSelectRef = useRef<ContraptionId | null>(null);
  const touchStickRef = useRef({ active: false, x: 0, y: 0, id: -1, cx: 0, cy: 0 });

  const [stickUi, setStickUi] = useState({ x: 0, y: 0 });
  const [benchMsg, setBenchMsg] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [isTouch, setIsTouch] = useState(false);
  const [dateKey, setDateKey] = useState('2027-01-02');
  const dateKeyRef = useRef('2027-01-02');

  const [hud, setHud] = useState<HudSnap>(() => snapOf(createGameState(166166), '2027-01-02'));

  const persist = useCallback(() => {
    const s = stateRef.current;
    if (!s || typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(SAVE_KEY, serializeSave(s.save));
    } catch {
      // ignore storage errors
    }
  }, []);

  const syncHud = useCallback(() => {
    const s = stateRef.current;
    if (s) setHud(snapOf(s, dateKeyRef.current));
  }, []);

  const unlockAudio = useCallback(() => {
    audioRef.current?.unlock();
  }, []);

  const startStandard = useCallback(() => {
    unlockAudio();
    audioRef.current?.playUi(659.25);
    const s = stateRef.current;
    if (!s) return;
    startNewRun(s, { mode: 'standard' });
    persist();
    syncHud();
  }, [persist, syncHud, unlockAudio]);

  const startDaily = useCallback(() => {
    unlockAudio();
    audioRef.current?.playUi(783.99);
    const s = stateRef.current;
    if (!s) return;
    startNewRun(s, { mode: 'daily', dateKey: dateKeyRef.current });
    persist();
    syncHud();
  }, [persist, syncHud, unlockAudio]);

  const openPhase = useCallback(
    (ph: GamePhase) => {
      unlockAudio();
      audioRef.current?.playUi(523.25);
      const s = stateRef.current;
      if (!s) return;
      s.phase = ph;
      s.paused = false;
      setBenchMsg(null);
      syncHud();
    },
    [syncHud, unlockAudio]
  );

  const toggleMute = useCallback(() => {
    unlockAudio();
    const s = stateRef.current;
    if (!s) return;
    s.save.muted = !s.save.muted;
    audioRef.current?.setMuted(s.save.muted);
    persist();
    syncHud();
  }, [persist, syncHud, unlockAudio]);

  const togglePause = useCallback(() => {
    const s = stateRef.current;
    if (!s || s.phase !== 'playing') return;
    s.paused = !s.paused;
    syncHud();
  }, [syncHud]);

  const selectTool = useCallback(
    (id: ContraptionId) => {
      unlockAudio();
      audioRef.current?.playUi(587.33);
      const s = stateRef.current;
      if (!s) return;
      s.selectedContraption = id;
      syncHud();
    },
    [syncHud, unlockAudio]
  );

  const clientToWorld = useCallback((clientX: number, clientY: number): { x: number; y: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const aspect = WORLD_W / WORLD_H;
    let drawW = rect.width;
    let drawH = rect.height;
    let offX = 0;
    let offY = 0;
    if (rect.width / rect.height > aspect) {
      drawW = rect.height * aspect;
      offX = (rect.width - drawW) / 2;
    } else {
      drawH = rect.width / aspect;
      offY = (rect.height - drawH) / 2;
    }
    const nx = (clientX - rect.left - offX) / drawW;
    const ny = (clientY - rect.top - offY) / drawH;
    return {
      x: Math.max(0, Math.min(WORLD_W, nx * WORLD_W)),
      y: Math.max(0, Math.min(WORLD_H, ny * WORLD_H)),
    };
  }, []);

  const findSocketAt = useCallback((wx: number, wy: number): number | null => {
    const s = stateRef.current;
    if (!s) return null;
    let bestId: number | null = null;
    let bestD = 38;
    for (const sock of s.diorama.sockets) {
      const d = Math.hypot(sock.x - wx, sock.y - wy);
      if (d < bestD) {
        bestD = d;
        bestId = sock.id;
      }
    }
    return bestId;
  }, []);

  useEffect(() => {
    const dk = utcDateKey();
    dateKeyRef.current = dk;
    setDateKey(dk);

    const saved = parseSave(typeof window !== 'undefined' ? window.localStorage.getItem(SAVE_KEY) : null);
    const state = createGameState(166166, saved);
    stateRef.current = state;

    const audio = new TinkervaleAudio();
    audio.setMuted(saved.muted);
    audioRef.current = audio;

    setIsTouch(typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0));

    if (canvasRef.current) {
      canvasRef.current.width = WORLD_W;
      canvasRef.current.height = WORLD_H;
      rendererRef.current = new TinkervaleRenderer(canvasRef.current);
    }

    (window as unknown as Record<string, unknown>).__tinkervale = () => ({
      state,
      spritesLoaded: () => rendererRef.current?.allSpritesLoaded() ?? false,
      startRun: (opts?: { mode?: 'standard' | 'daily' | 'endless'; seed?: number }) => {
        startNewRun(state, { mode: opts?.mode ?? 'standard', seed: opts?.seed, dateKey: dateKeyRef.current });
        persist();
        syncHud();
      },
      place: (padId: number, kind?: ContraptionId) => {
        const ok = placeOrUpgradeContraption(state, padId, kind);
        syncHud();
        return ok;
      },
      sell: (padId: number) => {
        const ok = sellContraption(state, padId);
        syncHud();
        return ok;
      },
      switchPartner: () => {
        const next = switchActivePartner(state);
        syncHud();
        return next;
      },
      openWorkshop: () => {
        state.phase = 'workshop';
        syncHud();
      },
      openCodex: () => {
        state.phase = 'codex';
        syncHud();
      },
      step: (n = 1, inp?: Partial<InputState>) => {
        const input: InputState = {
          moveX: inp?.moveX ?? 0,
          moveY: inp?.moveY ?? 0,
          aimX: inp?.aimX ?? null,
          aimY: inp?.aimY ?? null,
          bashTap: inp?.bashTap ?? false,
          pulseTap: inp?.pulseTap ?? false,
          switchPartner: inp?.switchPartner ?? false,
          placePadId: inp?.placePadId ?? null,
          placeAtNearest: inp?.placeAtNearest ?? false,
          selectContraption: inp?.selectContraption ?? null,
          sellPadId: inp?.sellPadId ?? null,
        };
        for (let i = 0; i < n; i++) stepGame(state, input, FIXED_DT);
        persist();
        syncHud();
      },
    });

    syncHud();
    setReady(true);

    const onVisibility = () => {
      if (document.hidden && state.phase === 'playing') {
        state.paused = true;
        syncHud();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k)) e.preventDefault();
      keysRef.current.add(k);

      if (k === 'p' || k === 'escape') {
        if (state.phase === 'playing') {
          state.paused = !state.paused;
          syncHud();
        }
        return;
      }
      if (state.phase !== 'playing' || state.paused) return;

      if (k === ' ') queuedBashRef.current = true;
      if (k === 'e') queuedPulseRef.current = true;
      if (k === 'tab' || k === 'c') queuedSwitchRef.current = true;
      if (k === 'f') queuedPlaceNearestRef.current = true;
      if (k >= '1' && k <= '6') {
        const idx = Number(k) - 1;
        if (CONTRAPTION_LIST[idx]) queuedSelectRef.current = CONTRAPTION_LIST[idx].id;
      }
      if (k === 'q') {
        const curIdx = CONTRAPTION_LIST.findIndex((c) => c.id === state.selectedContraption);
        queuedSelectRef.current = CONTRAPTION_LIST[(curIdx + 1) % CONTRAPTION_LIST.length].id;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let hudTick = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      acc += dt;

      const s = stateRef.current;
      if (s) {
        const keys = keysRef.current;
        let moveX = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
        let moveY = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
        if (touchStickRef.current.active) {
          moveX = touchStickRef.current.x;
          moveY = touchStickRef.current.y;
        }

        let prevPhase = s.phase;
        while (acc >= FIXED_DT) {
          acc -= FIXED_DT;
          const inp: InputState = {
            moveX,
            moveY,
            aimX: pointerWorldRef.current?.x ?? null,
            aimY: pointerWorldRef.current?.y ?? null,
            bashTap: queuedBashRef.current,
            pulseTap: queuedPulseRef.current,
            switchPartner: queuedSwitchRef.current,
            placePadId: queuedPlacePadRef.current,
            placeAtNearest: queuedPlaceNearestRef.current,
            selectContraption: queuedSelectRef.current,
            sellPadId: queuedSellPadRef.current,
          };
          queuedBashRef.current = false;
          queuedPulseRef.current = false;
          queuedSwitchRef.current = false;
          queuedPlacePadRef.current = null;
          queuedPlaceNearestRef.current = false;
          queuedSelectRef.current = null;
          queuedSellPadRef.current = null;

          stepGame(s, inp, FIXED_DT);
          if (s.events.length > 0) audioRef.current?.playEvents(s.events);
          if (s.phase !== prevPhase) {
            persist();
            syncHud();
            prevPhase = s.phase;
          }
        }

        audioRef.current?.tickMusic(dt, s.phase === 'playing' && !s.paused);
        rendererRef.current?.render(s, dt, hoverPadRef.current);

        hudTick += dt;
        if (hudTick >= 0.08) {
          hudTick = 0;
          syncHud();
        }
      }

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [persist, syncHud]);

  const onCanvasMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = clientToWorld(e.clientX, e.clientY);
    if (!pt) return;
    pointerWorldRef.current = pt;
    hoverPadRef.current = findSocketAt(pt.x, pt.y);
  };

  const onCanvasDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    unlockAudio();
    const s = stateRef.current;
    if (!s || s.phase !== 'playing' || s.paused) return;
    const pt = clientToWorld(e.clientX, e.clientY);
    if (!pt) return;
    pointerWorldRef.current = pt;
    const padId = findSocketAt(pt.x, pt.y);

    if (e.button === 2) {
      if (padId !== null && s.contraptions.some((c) => c.padId === padId)) {
        queuedSellPadRef.current = padId;
      } else {
        queuedPulseRef.current = true;
      }
      return;
    }

    if (padId !== null) {
      if (e.shiftKey && s.contraptions.some((c) => c.padId === padId)) {
        queuedSellPadRef.current = padId;
      } else {
        // Click a Brass Socket Pad: build selected contraption OR upgrade existing; if unaffordable, bash!
        const existing = s.contraptions.find((c) => c.padId === padId);
        if (!existing || existing.tier < 3) {
          queuedPlacePadRef.current = padId;
        }
        // Also swing mallet if Dora is close so clicking an occupied pad near Dora Overclocks too!
        const sock = s.diorama.sockets.find((x) => x.id === padId);
        if (sock && Math.hypot(sock.x - s.player.x, sock.y - s.player.y) <= 115) {
          queuedBashRef.current = true;
        }
      }
    } else {
      queuedBashRef.current = true;
    }
  };

  // Touch Virtual Joystick
  const onStickStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const r = e.currentTarget.getBoundingClientRect();
    touchStickRef.current = { active: true, x: 0, y: 0, id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
  };
  const onStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = touchStickRef.current;
    if (!st.active || st.id !== e.pointerId) return;
    const dx = (e.clientX - st.cx) / 34;
    const dy = (e.clientY - st.cy) / 34;
    const len = Math.hypot(dx, dy);
    const clamped = len > 1 ? { x: dx / len, y: dy / len } : { x: dx, y: dy };
    st.x = clamped.x;
    st.y = clamped.y;
    setStickUi(clamped);
  };
  const onStickEnd = () => {
    touchStickRef.current.active = false;
    touchStickRef.current.x = 0;
    touchStickRef.current.y = 0;
    setStickUi({ x: 0, y: 0 });
  };

  const diorama = DIORAMAS[hud.dioramaIndex % DIORAMAS.length];
  const dailyCfg = dailyConfigFor(dateKey);
  const dailyKit = kitById(dailyCfg.kit);
  const dailyBonus = blueprintById(dailyCfg.bonusBlueprint);

  return (
    <main className="tv-root" data-ready={ready ? 'true' : 'false'}>
      <div className="tv-stage">
        <canvas
          ref={canvasRef}
          className="tv-canvas"
          onPointerMove={onCanvasMove}
          onPointerDown={onCanvasDown}
          onContextMenu={(e) => e.preventDefault()}
        />
      </div>

      {/* Persistent Top Chrome */}
      <header className="tv-chrome">
        <div className="tv-chrome-group">
          <Link href="/" className="tv-chip">
            ← Arcade
          </Link>
          {hud.phase !== 'title' && (
            <button type="button" className="tv-chip" onClick={() => openPhase('title')}>
              Title
            </button>
          )}
          {hud.phase === 'playing' && (
            <button type="button" className="tv-chip" onClick={togglePause}>
              {hud.paused ? 'Resume' : 'Pause'}
            </button>
          )}
        </div>
        <div className="tv-chrome-group">
          <span className="tv-chip tv-chip-emerald">
            ⚙️ {hud.phase === 'playing' || hud.phase === 'draft' ? `${hud.cogs} Cogs` : `${hud.bankMasterCogs} Master Cogs`}
          </span>
          <span className="tv-chip">⭐ Score {hud.runScore}</span>
          <button type="button" className="tv-chip" onClick={toggleMute}>
            {hud.muted ? '🔇 Muted' : '🔊 Sound'}
          </button>
        </div>
      </header>

      {/* Live Action-Contraption Defense HUD */}
      {hud.phase === 'playing' && (
        <div className="tv-hud">
          <div className="tv-hud-top">
            <div className="tv-hud-card" style={{ pointerEvents: 'auto' }}>
              <div className="tv-row" style={{ justifyContent: 'space-between', fontWeight: 800, fontSize: '0.84rem' }}>
                <span style={{ color: hud.hearthHp <= 4 ? '#ff7682' : '#ffe378' }}>
                  ❤️ Hearth {hud.hearthHp}/{hud.maxHearthHp}
                </span>
                <span style={{ color: '#52e69c' }}>⚙️ {hud.cogs} Cogs</span>
              </div>
              <div className="tv-partner-bar" style={{ marginTop: 6 }}>
                <button
                  type="button"
                  className={`tv-partner-pill ${hud.activePartner === 'dora' ? 'lead-dora' : ''}`}
                  onClick={() => {
                    const s = stateRef.current;
                    if (s && s.activePartner !== 'dora') {
                      switchActivePartner(s);
                      syncHud();
                    }
                  }}
                  title="Lead as Dora: Brass Spanner-Mallet knockback & Domino Bowls (Tab / C)"
                >
                  <img src="/art/tinkervale/dora.webp" alt="Dora" className="tv-partner-ava" />
                  <span>{hud.activePartner === 'dora' ? '★ Dora' : 'Dora · AI'}</span>
                </button>
                <button
                  type="button"
                  className={`tv-partner-pill ${hud.activePartner === 'enzo' ? 'lead-enzo' : ''}`}
                  onClick={() => {
                    const s = stateRef.current;
                    if (s && s.activePartner !== 'enzo') {
                      switchActivePartner(s);
                      syncHud();
                    }
                  }}
                  title="Lead as Enzo: Wind-Up Key-Spark bolt & Super-Overclock crank (Tab / C)"
                >
                  <img src="/art/tinkervale/enzo.webp" alt="Enzo" className="tv-partner-ava" />
                  <span>{hud.activePartner === 'enzo' ? '★ Enzo' : 'Enzo · AI'}</span>
                </button>
              </div>
              <div className="tv-row" style={{ marginTop: 6 }}>
                <span className={`tv-pill-mini ${hud.bashCd <= 0.04 ? 'hot' : ''}`}>
                  {hud.bashCd <= 0.04
                    ? hud.activePartner === 'dora'
                      ? 'SPACE · MALLET'
                      : 'SPACE · KEY-SPARK'
                    : `ACTION ${hud.bashCd.toFixed(1)}s`}
                </span>
                <span className={`tv-pill-mini ${hud.pulseCd <= 0.04 ? 'hot' : ''}`}>
                  {hud.pulseCd <= 0.04 ? 'E · TANDEM PULSE' : `PULSE ${hud.pulseCd.toFixed(1)}s`}
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
              <div className="tv-row">
                <span className="tv-badge">
                  Diorama {hud.endlessLoop * 4 + hud.dioramaIndex + 1} · {diorama.name} · Wave {hud.waveInDiorama}/{WAVES_PER_DIORAMA}
                </span>
                {hud.combo >= 2 && <span className="tv-mw-chip">✦ ×{hud.combo} COMBO</span>}
              </div>

              {hud.boss && (
                <div className="tv-hud-card" style={{ width: 'min(440px, 94%)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '0.86rem' }}>
                    <span>
                      👑 {hud.boss.name} {hud.boss.emblem} {hud.boss.phase === 2 ? '⚡ PHASE II' : ''}
                    </span>
                    <span>
                      {hud.boss.hp} / {hud.boss.maxHp}
                    </span>
                  </div>
                  <div className="tv-bar-track">
                    <div
                      className="tv-bar-boss"
                      style={{ width: `${Math.round((hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100)}%` }}
                    />
                  </div>
                </div>
              )}

              {hud.bannerTimer > 0 && hud.bannerText && (
                <div className="tv-banner">
                  <div className="tv-banner-title">{hud.bannerText}</div>
                  {hud.bannerSubtext && <div className="tv-banner-sub">{hud.bannerSubtext}</div>}
                </div>
              )}
            </div>

            <div className="tv-hud-card" style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#ffe378' }}>
                {hud.invadersLeft} Wind-Ups Left · {hud.contraptionsCount}/10 Pads
              </div>
              <div className="tv-row" style={{ justifyContent: 'flex-end', marginTop: 5 }}>
                {hud.activeMasterworks.map((mw) => (
                  <span key={mw.id} className="tv-mw-chip" title={mw.desc}>
                    {mw.icon} {mw.name}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div className="tv-bottom-row">
              {/* 6 Interactive Handcrafted Contraption Toolbelt Buttons */}
              <div className="tv-hotbar" aria-label="Contraption Toolbelt">
                {CONTRAPTION_LIST.map((c) => {
                  const s = stateRef.current;
                  const cost = s ? contraptionBuildCost(s, c.id) : c.cost;
                  const active = hud.selectedContraption === c.id;
                  const poor = hud.cogs < cost;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={`tv-tool-btn ${active ? 'active' : ''} ${poor ? 'poor' : ''}`}
                      title={`${c.name} (${cost} Cogs): ${c.shortDesc} ${c.comboHint}`}
                      onClick={() => selectTool(c.id)}
                    >
                      <span className="tv-tool-key">{c.hotkey}</span>
                      <img src={`/art/tinkervale/kit-${c.spriteIndex}.webp`} alt={c.name} className="tv-tool-img" />
                      <div>
                        <div className="tv-tool-name">{c.name}</div>
                        <div className="tv-tool-cost">⚙️ {cost}</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {hud.enzoLineTimer > 0 && hud.enzoLine && (
                <div className="tv-hud-card" style={{ maxWidth: 420, fontSize: '0.78rem', color: '#fff4e0' }}>
                  <strong
                    style={{
                      color:
                        hud.partnerSpeaker === 'dora'
                          ? '#ffe378'
                          : hud.partnerSpeaker === 'enzo'
                            ? '#52e69c'
                            : '#70f5b5',
                    }}
                  >
                    {hud.partnerSpeaker === 'dora'
                      ? 'Dora:'
                      : hud.partnerSpeaker === 'enzo'
                        ? 'Enzo:'
                        : 'Dora & Enzo:'}
                  </strong>{' '}
                  {hud.enzoLine}
                </div>
              )}
            </div>

            {isTouch && (
              <div className="tv-touch-bar">
                <div
                  className="tv-stick"
                  onPointerDown={onStickStart}
                  onPointerMove={onStickMove}
                  onPointerUp={onStickEnd}
                  onPointerCancel={onStickEnd}
                >
                  <div
                    className="tv-stick-knob"
                    style={{ transform: `translate(calc(-50% + ${stickUi.x * 24}px), calc(-50% + ${stickUi.y * 24}px))` }}
                  />
                </div>
                <div className="tv-row">
                  <button type="button" className="tv-btn tv-btn-ghost" onClick={() => { queuedSwitchRef.current = true; }}>
                    ⇄ TAG
                  </button>
                  <button type="button" className="tv-btn tv-btn-brass" onClick={() => { queuedPlaceNearestRef.current = true; }}>
                    🔨 BUILD
                  </button>
                  <button type="button" className="tv-btn tv-btn-emerald" onClick={() => { queuedBashRef.current = true; }}>
                    {hud.activePartner === 'dora' ? '🔧 BASH' : '🔑 SPARK'}
                  </button>
                  <button type="button" className="tv-btn" onClick={() => { queuedPulseRef.current = true; }}>
                    ✨ TANDEM
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TITLE OVERLAY */}
      {hud.phase === 'title' && (
        <div className="tv-overlay">
          <div className="tv-title-card">
            <div className="tv-title-art-wrap">
              <img
                src="/art/tinkervale/title.webp"
                alt="Tinkervale handcrafted miniature diorama workshop"
                className="tv-title-art"
              />
            </div>
            <div className="tv-title-body">
              <div>
                <div className="tv-eyebrow">Game 166 · Handcrafted Diorama Contraption Defense</div>
                <h1 className="tv-h1">Tinkervale</h1>
                <p className="tv-copy">
                  Team up as equal co-op partners <strong>Dora &amp; Enzo</strong> across four handcrafted stop-motion
                  miniature tabletops! Swap freely between <strong>Dora</strong> (Brass Spanner-Mallet knockbacks &amp;
                  Domino Bowls) and <strong>Enzo</strong> (piercing Wind-Up Key-Sparks &amp; Super-Overclocks) while
                  your partner fights autonomously beside you—then chime together for a{' '}
                  <strong>Tandem Carillon Pulse</strong> against four colossal Wind-Up Bosses!
                </p>
              </div>

              <div style={{ display: 'grid', gap: 9 }}>
                <button type="button" className="tv-btn tv-btn-emerald" onClick={startStandard}>
                  🔧 Enter Workshop ({kitById(hud.kit).name})
                </button>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9 }}>
                  <button
                    type="button"
                    className="tv-btn tv-btn-brass"
                    style={{ whiteSpace: 'nowrap', fontSize: '0.86rem' }}
                    onClick={() => openPhase('workshop')}
                  >
                    🛠️ Tinker Bench · {hud.bankMasterCogs} ⚙️
                  </button>
                  <button
                    type="button"
                    className="tv-btn"
                    style={{ whiteSpace: 'nowrap', fontSize: '0.86rem' }}
                    onClick={() => openPhase('codex')}
                  >
                    📖 Toy-Theater ({hud.discoveredBlueprints.length}/24)
                  </button>
                </div>
                <button type="button" className="tv-btn tv-btn-ghost" onClick={startDaily}>
                  ☀️ Daily Seeded Diorama · {dailyKit.name} + {dailyBonus?.name}{' '}
                  {hud.dailyBest > 0 ? `(Best ${hud.dailyBest})` : ''}
                </button>
              </div>

              <div className="tv-hud-card" style={{ fontSize: '0.76rem', color: '#e6d6c3' }}>
                <strong>Controls:</strong> Move <code>WASD</code>/Arrows · <code>Tab</code>/<code>C</code>{' '}
                <strong>Swap Dora ↔ Enzo</strong> · Click Brass Sockets (or <code>1–6</code>+<code>F</code>) to Build ·
                Click/<code>Space</code> Partner Strike · <code>E</code>/Right-Click <strong>Tandem Pulse</strong> ·{' '}
                Pause <code>P</code>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TINKER BENCH (WORKSHOP: 4 KITS + 4 PERMANENT UPGRADES) */}
      {hud.phase === 'workshop' && (
        <div className="tv-overlay">
          <div className="tv-panel">
            <div className="tv-panel-head">
              <div>
                <div className="tv-eyebrow">Persistent Miniature Workshop · Banked Master Cogs: {hud.bankMasterCogs} ⚙️</div>
                <h2 style={{ margin: '2px 0 0', fontSize: '1.48rem' }}>Dora &amp; Enzo’s Tinker Bench</h2>
              </div>
              <div className="tv-row">
                <button type="button" className="tv-btn tv-btn-emerald" onClick={startStandard}>
                  🔧 Enter Workshop →
                </button>
                <button type="button" className="tv-btn tv-btn-ghost" onClick={() => openPhase('title')}>
                  Back
                </button>
              </div>
            </div>

            {benchMsg && (
              <div style={{ color: '#ffe378', marginBottom: 10, fontFamily: 'system-ui, sans-serif', fontWeight: 700 }}>
                {benchMsg}
              </div>
            )}

            <div className="tv-eyebrow" style={{ marginBottom: 8 }}>
              Playable Tinker Kits
            </div>
            <div className="tv-grid-2" style={{ marginBottom: 16 }}>
              {KIT_LIST.map((k) => {
                const unlocked = hud.unlockedKits.includes(k.id);
                const selected = hud.kit === k.id;
                return (
                  <button
                    key={k.id}
                    type="button"
                    className={`tv-card tv-card-btn ${selected ? 'tv-card-selected' : ''}`}
                    onClick={() => {
                      const s = stateRef.current;
                      if (!s) return;
                      const res = buyOrSelectKit(s, k.id);
                      setBenchMsg(res.message);
                      persist();
                      syncHud();
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                      <strong style={{ fontSize: '0.96rem', color: '#fff5df' }}>
                        {k.emblem} {k.name} · <span style={{ color: '#ffe378', fontStyle: 'italic' }}>{k.title}</span>
                      </strong>
                      <span style={{ fontWeight: 800, color: selected ? '#52e69c' : '#ffe378', fontSize: '0.82rem' }}>
                        {selected ? 'EQUIPPED' : unlocked ? 'EQUIP' : `${k.cost} ⚙️`}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#e6d5c3' }}>{k.desc}</div>
                    <div style={{ fontSize: '0.74rem', color: '#f5d04c', fontWeight: 700 }}>
                      Start {k.startCogs} Cogs · +{k.hearthBonus} Hearth · Mallet ×{k.malletMult.toFixed(2)}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="tv-eyebrow" style={{ marginBottom: 8 }}>
              Permanent Bench Upgrades
            </div>
            <div className="tv-grid-2">
              {UPGRADE_INFO.map((u) => {
                const lvl = hud.upgrades[u.key];
                const cost = upgradeCost(u.key, lvl);
                return (
                  <button
                    key={u.key}
                    type="button"
                    className="tv-card tv-card-btn"
                    onClick={() => {
                      const s = stateRef.current;
                      if (!s) return;
                      const res = buyBenchUpgrade(s, u.key);
                      setBenchMsg(res.message);
                      persist();
                      syncHud();
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                      <strong>
                        {u.title} (Lv {lvl}/4)
                      </strong>
                      <span style={{ fontWeight: 800, color: lvl >= 4 ? '#52e69c' : '#ffe378' }}>
                        {lvl >= 4 ? 'MAX' : `${cost} ⚙️`}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#e6d5c3' }}>{u.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TOY-THEATER SHOWCASE (CODEX: 4 WIND-UP BOSSES + 6 MASTERWORKS + 24 BLUEPRINTS) */}
      {hud.phase === 'codex' && (
        <div className="tv-overlay">
          <div className="tv-panel">
            <div className="tv-panel-head">
              <div>
                <div className="tv-eyebrow">
                  Miniature Diorama Archive · Best Score {hud.bestScore} · Best Endless Wave {hud.bestEndlessWave}
                </div>
                <h2 style={{ margin: '2px 0 0', fontSize: '1.48rem' }}>Dora &amp; Enzo’s Toy-Theater Showcase</h2>
              </div>
              <button type="button" className="tv-btn tv-btn-ghost" onClick={() => openPhase('title')}>
                Back
              </button>
            </div>

            <div className="tv-eyebrow" style={{ marginBottom: 8 }}>
              Four Colossal Wind-Up Bosses ({hud.defeatedBosses.length}/4 Shattered)
            </div>
            <div className="tv-grid-2" style={{ marginBottom: 16 }}>
              {DIORAMAS.map((d) => {
                const beaten = hud.defeatedBosses.includes(d.index);
                return (
                  <div key={d.index} className={`tv-card ${beaten ? 'tv-card-selected' : ''}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <img src={`/art/tinkervale/boss-${d.bossSpriteIndex}.webp`} alt={d.bossName} className="tv-boss-portrait" />
                    <div>
                      <strong style={{ color: '#ffe378' }}>
                        {d.bossName} {beaten ? '✓' : ''}
                      </strong>
                      <div style={{ fontSize: '0.76rem', color: '#52e69c', fontWeight: 700 }}>
                        {d.bossEmblem} · {d.name}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#e6d5c3' }}>{d.bossTitle}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="tv-eyebrow" style={{ marginBottom: 8 }}>
              6 Masterwork Rube-Goldberg Synergies
            </div>
            <div className="tv-grid-3" style={{ marginBottom: 16 }}>
              {MASTERWORK_SYNERGIES.map((mw) => (
                <div key={mw.id} className="tv-card">
                  <strong style={{ color: '#ffe378', fontSize: '0.84rem' }}>
                    {mw.icon} {mw.name} {mw.emblem}
                  </strong>
                  <div style={{ fontSize: '0.75rem', color: '#e6d5c3' }}>{mw.desc}</div>
                </div>
              ))}
            </div>

            <div className="tv-eyebrow" style={{ marginBottom: 8 }}>
              24 Tinkering Blueprints ({hud.discoveredBlueprints.length}/24 Discovered)
            </div>
            <div className="tv-grid-3">
              {BLUEPRINTS.map((bp) => {
                const found = hud.discoveredBlueprints.includes(bp.id);
                const meta = SCHOOL_META[bp.school];
                return (
                  <div key={bp.id} className="tv-card" style={{ opacity: found ? 1 : 0.56 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: '0.82rem' }}>
                        {bp.icon} {bp.name}
                      </strong>
                      <span style={{ fontSize: '0.68rem', color: meta.color, fontWeight: 800 }}>{meta.label}</span>
                    </div>
                    <div style={{ fontSize: '0.74rem', color: '#e6d5c3' }}>{bp.shortDesc}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TINKERING BLUEPRINT DRAFT */}
      {hud.phase === 'draft' && (
        <div className="tv-overlay">
          <div className="tv-panel">
            <div className="tv-panel-head">
              <div>
                <div className="tv-eyebrow">
                  {diorama.name} · Wave {hud.waveInDiorama}/{WAVES_PER_DIORAMA} Cleared!
                </div>
                <h2 style={{ margin: '2px 0 0', fontSize: '1.46rem' }}>Draft 1 Tinkering Blueprint</h2>
              </div>
              <span className="tv-badge">⚙️ {hud.cogs} Cogs Ready</span>
            </div>

            <div className="tv-grid-3">
              {hud.draftChoices.map((bp) => {
                const meta = SCHOOL_META[bp.school];
                const unlocks = newlyUnlockedMasterworks(hud.blueprints, bp.id);
                return (
                  <button
                    key={bp.id}
                    type="button"
                    className="tv-card tv-card-btn"
                    onClick={() => {
                      const s = stateRef.current;
                      if (!s) return;
                      unlockAudio();
                      audioRef.current?.playUi(783.99);
                      pickBlueprint(s, bp.id);
                      persist();
                      syncHud();
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                      <span style={{ fontSize: '1.25rem' }}>{bp.icon}</span>
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: 999,
                          border: `1px solid ${meta.color}`,
                          color: meta.color,
                          fontSize: '0.7rem',
                          fontWeight: 800,
                        }}
                      >
                        {meta.icon} {meta.label} · {bp.rarity.toUpperCase()}
                      </span>
                    </div>
                    <strong style={{ fontSize: '1.05rem', color: '#fff5df' }}>{bp.name}</strong>
                    <div style={{ fontSize: '0.82rem', color: '#f2e2cf', lineHeight: 1.45 }}>{bp.shortDesc}</div>
                    <div style={{ fontSize: '0.74rem', color: '#bfa890', fontStyle: 'italic' }}>{bp.flavor}</div>
                    {unlocks.map((mw) => (
                      <div key={mw.id} className="tv-synergy-callout">
                        {mw.icon} FORGES MASTERWORK: {mw.name} {mw.emblem}!
                      </div>
                    ))}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {hud.phase === 'playing' && hud.paused && (
        <div className="tv-overlay">
          <div className="tv-panel" style={{ maxWidth: 460, textAlign: 'center' }}>
            <div className="tv-eyebrow">Clockwork Paused</div>
            <h2 style={{ margin: '6px 0 12px' }}>Workshop Intermission</h2>
            <p className="tv-copy" style={{ marginBottom: 16 }}>
              {diorama.name} · Wave {hud.waveInDiorama}/{WAVES_PER_DIORAMA} · Score {hud.runScore}
            </p>
            <div style={{ display: 'grid', gap: 10 }}>
              <button type="button" className="tv-btn tv-btn-emerald" onClick={togglePause}>
                ▶ Resume Defense
              </button>
              <button type="button" className="tv-btn tv-btn-brass" onClick={startStandard}>
                ↻ Restart Run
              </button>
              <button type="button" className="tv-btn tv-btn-ghost" onClick={() => openPhase('title')}>
                Return to Title
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY / ENDLESS TOYBOX MODAL */}
      {hud.phase === 'victory' && (
        <div className="tv-overlay">
          <div className="tv-panel" style={{ maxWidth: 560, textAlign: 'center' }}>
            <div className="tv-eyebrow">Standing Ovation · All 4 Dioramas Defended!</div>
            <h2 style={{ margin: '6px 0 10px', fontSize: '1.85rem', color: '#ffe378' }}>Masters of Tinkervale!</h2>
            <p className="tv-copy" style={{ marginBottom: 14 }}>
              Dora &amp; Enzo shattered all four Colossal Wind-Up Bosses and preserved every miniature tabletop!
            </p>
            <div className="tv-grid-2" style={{ marginBottom: 16 }}>
              <div className="tv-card">
                <strong>Final Score</strong>
                <span style={{ color: '#ffe378', fontSize: '1.2rem', fontWeight: 900 }}>{hud.runScore}</span>
              </div>
              <div className="tv-card">
                <strong>Wind-Ups Shattered</strong>
                <span style={{ color: '#52e69c', fontSize: '1.2rem', fontWeight: 900 }}>{hud.invadersDefeatedRun}</span>
              </div>
              <div className="tv-card">
                <strong>Domino Bowls / Overclocks</strong>
                <span>
                  {hud.dominoBowlsRun} 🎳 · {hud.overclocksRun} ⚡
                </span>
              </div>
              <div className="tv-card">
                <strong>Banked Master Cogs</strong>
                <span style={{ color: '#ffe378' }}>{hud.bankMasterCogs} ⚙️</span>
              </div>
            </div>
            <div className="tv-row" style={{ justifyContent: 'center' }}>
              <button
                type="button"
                className="tv-btn tv-btn-emerald"
                onClick={() => {
                  const s = stateRef.current;
                  if (!s) return;
                  continueEndless(s);
                  syncHud();
                }}
              >
                ♾️ Enter Endless Toybox
              </button>
              <button type="button" className="tv-btn tv-btn-brass" onClick={() => openPhase('workshop')}>
                🛠️ Tinker Bench
              </button>
              <button type="button" className="tv-btn tv-btn-ghost" onClick={startStandard}>
                ↻ New Campaign
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DEFEAT MODAL */}
      {hud.phase === 'defeat' && (
        <div className="tv-overlay">
          <div className="tv-panel" style={{ maxWidth: 520, textAlign: 'center' }}>
            <div className="tv-eyebrow" style={{ color: '#ff8a8a' }}>
              Hearth-Clock Unwound · Wave {hud.totalWaveNumber}
            </div>
            <h2 style={{ margin: '6px 0 10px', fontSize: '1.75rem' }}>Back to the Tinker Bench!</h2>
            <p className="tv-copy" style={{ marginBottom: 14 }}>
              Your Master Cogs were banked for permanent upgrades. Try pairing Spring-Flippers right ahead of Spin-Saws!
            </p>
            <div className="tv-grid-2" style={{ marginBottom: 16 }}>
              <div className="tv-card">
                <strong>Run Score</strong>
                <span style={{ color: '#ffe378', fontWeight: 900 }}>{hud.runScore}</span>
              </div>
              <div className="tv-card">
                <strong>Banked Master Cogs</strong>
                <span style={{ color: '#52e69c', fontWeight: 900 }}>{hud.bankMasterCogs} ⚙️</span>
              </div>
            </div>
            <div className="tv-row" style={{ justifyContent: 'center' }}>
              <button type="button" className="tv-btn tv-btn-emerald" onClick={startStandard}>
                ↻ Try Again
              </button>
              <button type="button" className="tv-btn tv-btn-brass" onClick={() => openPhase('workshop')}>
                🛠️ Spend Master Cogs
              </button>
              <button type="button" className="tv-btn tv-btn-ghost" onClick={() => openPhase('title')}>
                Title
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
