'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  DT,
  EMPTY_INPUT,
  LIVERIES,
  MAX_UPGRADE_LEVEL,
  SAVE_KEY,
  TRACKS,
  UPGRADE_DEFS,
  buyOrEquipLivery,
  buyUpgrade,
  createDefaultSave,
  createGameState,
  getTrackDef,
  getUpgradeCost,
  parseSave,
  recordRunResult,
  serializeSave,
  startRace,
  stepGame,
  type DriftInput,
  type GamePhase,
  type LiveryId,
  type RunSummary,
  type TrackId,
  type TurnCallout,
  type UpgradeStat,
  type VelvetDriftSave,
  type VelvetDriftState,
} from '@/lib/velvet-drift-game';
import { VelvetDriftScene } from '@/lib/velvet-drift-scene';
import { VelvetDriftSound } from './sound';
import './velvet-drift.css';

interface HudSnapshot {
  phase: GamePhase;
  time: number;
  countdownTick: number;
  speedKmh: number;
  rpm: number;
  gear: number;
  progress: number;
  ghostProgress: number | null;
  ghostIsPersonal: boolean;
  driftTotal: number;
  driftBank: number;
  driftCombo: number;
  isDrifting: boolean;
  apexClipActive: boolean;
  nitroCharge: number;
  nitroActive: boolean;
  bannerText: string | null;
  upcomingTurn: TurnCallout | null;
  summary: RunSummary | null;
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  time: 0,
  countdownTick: 3,
  speedKmh: 0,
  rpm: 0.16,
  gear: 1,
  progress: 0,
  ghostProgress: null,
  ghostIsPersonal: false,
  driftTotal: 0,
  driftBank: 0,
  driftCombo: 1,
  isDrifting: false,
  apexClipActive: false,
  nitroCharge: 35,
  nitroActive: false,
  bannerText: null,
  upcomingTurn: null,
  summary: null,
};

function formatTime(sec: number): string {
  const clamped = Math.max(0, sec);
  const mins = Math.floor(clamped / 60);
  const rem = clamped - mins * 60;
  const whole = Math.floor(rem);
  const hundredths = Math.floor((rem - whole) * 100);
  const mStr = mins > 0 ? `${mins}:` : '';
  const sStr = mins > 0 ? String(whole).padStart(2, '0') : String(whole);
  return `${mStr}${sStr}.${String(hundredths).padStart(2, '0')}`;
}

function buildHudSnapshot(state: VelvetDriftState): HudSnapshot {
  const def = getTrackDef(state.trackId);
  return {
    phase: state.phase,
    time: state.time,
    countdownTick: Math.max(1, Math.ceil(state.countdownTimer / 0.75)),
    speedKmh: state.speedKmh,
    rpm: state.rpm,
    gear: state.gear,
    progress: Math.max(0, Math.min(1, state.s / def.length)),
    ghostProgress:
      state.ghostPose && !state.ghostPose.finished
        ? Math.max(0, Math.min(1, state.ghostPose.s / def.length))
        : null,
    ghostIsPersonal: state.opponentGhostIsPersonal,
    driftTotal: state.driftTotalPoints,
    driftBank: Math.round(state.driftBankPoints),
    driftCombo: state.driftCombo,
    isDrifting: state.isDrifting,
    apexClipActive: state.apexClipActive,
    nitroCharge: state.nitroCharge,
    nitroActive: state.nitroActive,
    bannerText: state.bannerText,
    upcomingTurn: state.upcomingTurn,
    summary: state.summary,
  };
}

const RPM_SEGMENTS = Array.from({ length: 16 }, (_, idx) => idx);

export default function VelvetDriftPage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<VelvetDriftScene | null>(null);
  const soundRef = useRef<VelvetDriftSound | null>(null);
  const stateRef = useRef<VelvetDriftState | null>(null);
  const saveRef = useRef<VelvetDriftSave>(createDefaultSave());
  const inputRef = useRef<DriftInput>({ ...EMPTY_INPUT });
  const touchGasRef = useRef<boolean>(false);

  const [save, setSave] = useState<VelvetDriftSave>(() => createDefaultSave());
  const [selectedTrack, setSelectedTrack] = useState<TrackId>('andes-pass');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [garageOpen, setGarageOpen] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);

  const persistSave = (next: VelvetDriftSave) => {
    saveRef.current = next;
    setSave(next);
    try {
      window.localStorage.setItem(SAVE_KEY, serializeSave(next));
    } catch {
      // ignore storage quota errors
    }
  };

  // Mount Three.js 3D Scene, Audio Synth, Save Hydration, Keyboard Controls, and 60fps Loop
  useEffect(() => {
    const hydrated = parseSave(
      typeof window !== 'undefined'
        ? window.localStorage.getItem(SAVE_KEY)
        : null,
    );
    saveRef.current = hydrated;
    let didSyncHydrated = false;

    const initialState = createGameState('andes-pass', hydrated, false);
    stateRef.current = initialState;

    const sound = new VelvetDriftSound();
    soundRef.current = sound;

    const canvas = canvasRef.current;
    let scene: VelvetDriftScene | null = null;
    if (canvas) {
      scene = new VelvetDriftScene(
        canvas,
        initialState.trackId,
        hydrated.livery,
      );
      scene.resize(window.innerWidth, window.innerHeight);
      sceneRef.current = scene;
    }

    const handleResize = () => {
      sceneRef.current?.resize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', handleResize);

    const handleKey = (e: KeyboardEvent, down: boolean) => {
      if (
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'Space'
      ) {
        if (
          stateRef.current?.phase === 'racing' ||
          stateRef.current?.phase === 'countdown'
        ) {
          e.preventDefault();
        }
      }

      if (down && (e.code === 'Escape' || e.code === 'KeyP')) {
        const st = stateRef.current;
        if (st && (st.phase === 'racing' || st.phase === 'paused')) {
          st.phase = st.phase === 'racing' ? 'paused' : 'racing';
          setHud(buildHudSnapshot(st));
          return;
        }
      }

      const inp = inputRef.current;
      switch (e.code) {
        case 'ArrowUp':
        case 'KeyW':
          inp.accel = down;
          break;
        case 'ArrowDown':
        case 'KeyS':
          inp.brake = down;
          break;
        case 'ArrowLeft':
        case 'KeyA':
          inp.steerLeft = down;
          break;
        case 'ArrowRight':
        case 'KeyD':
          inp.steerRight = down;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          inp.handbrake = down;
          break;
        case 'Space':
          inp.nitro = down;
          break;
        default:
          break;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => handleKey(e, true);
    const onKeyUp = (e: KeyboardEvent) => handleKey(e, false);
    const onBlur = () => {
      inputRef.current = { ...EMPTY_INPUT };
      touchGasRef.current = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    let rafId = 0;
    let lastTime = 0;
    let accum = 0;
    let hudTimer = 0;

    const frame = (now: number) => {
      if (!didSyncHydrated) {
        didSyncHydrated = true;
        setSave(saveRef.current);
      }
      const dt =
        lastTime === 0
          ? DT
          : Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const st = stateRef.current;
      if (st) {
        const prevPhase = st.phase;
        accum += dt;
        const activeInput: DriftInput = {
          ...inputRef.current,
          accel: inputRef.current.accel || touchGasRef.current,
        };

        while (accum >= DT) {
          accum -= DT;
          const prevBest = saveRef.current.bestTimes[st.trackId];
          stepGame(st, activeInput, DT, prevBest);
          if (st.events.length > 0) {
            soundRef.current?.playEvents(st.events);
          }
          if (prevPhase !== 'finished' && st.phase === 'finished') {
            const updatedSave = recordRunResult(saveRef.current, st);
            saveRef.current = updatedSave;
            setSave(updatedSave);
            try {
              window.localStorage.setItem(SAVE_KEY, serializeSave(updatedSave));
            } catch {
              // ignore quota errors
            }
            setHud(buildHudSnapshot(st));
          }
        }

        soundRef.current?.updateContinuous(st);
        sceneRef.current?.render(st, dt);

        hudTimer += dt;
        if (hudTimer >= 0.05 || st.phase !== prevPhase) {
          hudTimer = 0;
          setHud(buildHudSnapshot(st));
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      sceneRef.current?.dispose();
      sceneRef.current = null;
      soundRef.current?.dispose();
      soundRef.current = null;
    };
  }, []);

  const handleSelectTrack = (trackId: TrackId) => {
    soundRef.current?.playUiClick();
    setSelectedTrack(trackId);
    const nextState = createGameState(trackId, saveRef.current, false);
    stateRef.current = nextState;
    sceneRef.current?.setTrack(trackId);
    setHud(buildHudSnapshot(nextState));
  };

  const handleStartRace = (trackId?: TrackId) => {
    const tid = trackId ?? selectedTrack;
    soundRef.current?.unlock();
    soundRef.current?.playUiClick();
    setSelectedTrack(tid);
    setGarageOpen(false);
    const nextState = createGameState(tid, saveRef.current, false);
    startRace(nextState, false);
    stateRef.current = nextState;
    sceneRef.current?.setTrack(tid);
    sceneRef.current?.setLivery(saveRef.current.livery);
    setHud(buildHudSnapshot(nextState));
  };

  const handleReturnToTitle = () => {
    soundRef.current?.playUiClick();
    const nextState = createGameState(selectedTrack, saveRef.current, false);
    stateRef.current = nextState;
    setHud(buildHudSnapshot(nextState));
  };

  const handleTogglePause = () => {
    const st = stateRef.current;
    if (!st) return;
    if (st.phase === 'racing') {
      st.phase = 'paused';
      setHud(buildHudSnapshot(st));
    } else if (st.phase === 'paused') {
      st.phase = 'racing';
      setHud(buildHudSnapshot(st));
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (soundRef.current) {
      soundRef.current.muted = next;
    }
  };

  const handleBuyUpgrade = (stat: UpgradeStat) => {
    const res = buyUpgrade(saveRef.current, stat);
    if (!res.ok) return;
    soundRef.current?.playGaragePurchase();
    persistSave(res.save);
  };

  const handleLiveryClick = (liveryId: LiveryId) => {
    const res = buyOrEquipLivery(saveRef.current, liveryId);
    if (!res.ok) return;
    if (res.purchased) {
      soundRef.current?.playGaragePurchase();
    } else {
      soundRef.current?.playUiClick();
    }
    persistSave(res.save);
    sceneRef.current?.setLivery(res.save.livery);
    if (stateRef.current) {
      stateRef.current.livery = res.save.livery;
    }
  };

  const currentTrackDef = getTrackDef(selectedTrack);
  const currentTrackIdx = TRACKS.findIndex((t) => t.id === selectedTrack);
  const nextTrackDef = TRACKS[(currentTrackIdx + 1) % TRACKS.length];
  const inRun =
    hud.phase === 'countdown' ||
    hud.phase === 'racing' ||
    hud.phase === 'paused';

  const setTouchKey = (key: keyof DriftInput, active: boolean) => {
    inputRef.current[key] = active;
  };

  return (
    <main className="vd-root">
      <canvas
        ref={canvasRef}
        className="vd-canvas"
        aria-label="Velvet Drift 3D mountain racing canvas"
      />

      {/* TOP BAR */}
      <header className="vd-topbar">
        <div className="vd-top-left">
          <Link href="/" className="vd-pill-btn">
            ← Arcade
          </Link>
          <span className="vd-track-chip">{currentTrackDef.name}</span>
          <button
            type="button"
            className="vd-pill-btn"
            onClick={handleToggleMute}
          >
            {muted ? '🔇 Muted' : '🔊 Audio'}
          </button>
        </div>

        {inRun && (
          <div className="vd-top-center">
            <div className="vd-timer-box">
              <span className="vd-time-main">{formatTime(hud.time)}</span>
              <span className="vd-time-target">
                <span>GOLD</span>
                <span>{formatTime(currentTrackDef.goldTime)}</span>
              </span>
            </div>

            {hud.upcomingTurn && hud.phase === 'racing' && (
              <div
                className={`vd-turn-callout${hud.upcomingTurn.severity === 'hairpin' ? ' hairpin' : ''}`}
              >
                <span>{hud.upcomingTurn.dir === 'left' ? '<<<' : '>>>'}</span>
                <span>
                  {hud.upcomingTurn.severity.toUpperCase()}{' '}
                  {hud.upcomingTurn.dir.toUpperCase()}
                </span>
                <span>{Math.round(hud.upcomingTurn.distance)}m</span>
              </div>
            )}
          </div>
        )}

        <div className="vd-top-right">
          {inRun ? (
            <>
              <div className="vd-progress-card">
                <div className="vd-progress-head">
                  <span>{Math.round(hud.progress * 100)}%</span>
                  <span>
                    {hud.ghostIsPersonal ? 'VS PB GHOST' : 'VS ENZO PACE'}
                  </span>
                </div>
                <div className="vd-progress-rail">
                  <div
                    className="vd-progress-fill"
                    style={{ width: `${Math.round(hud.progress * 100)}%` }}
                  />
                  {hud.ghostProgress !== null && (
                    <div
                      className="vd-progress-dot ghost"
                      style={{
                        left: `${Math.round(hud.ghostProgress * 100)}%`,
                      }}
                    />
                  )}
                  <div
                    className="vd-progress-dot player"
                    style={{ left: `${Math.round(hud.progress * 100)}%` }}
                  />
                </div>
              </div>
              <button
                type="button"
                className="vd-pill-btn"
                onClick={handleTogglePause}
              >
                {hud.phase === 'paused' ? '▶ Resume' : '⏸ Pause'}
              </button>
            </>
          ) : (
            <div className="vd-coin-badge">🪙 {save.coins} Drift Coins</div>
          )}
        </div>
      </header>

      {/* COUNTDOWN & EVENT BANNERS */}
      {hud.phase === 'countdown' && (
        <div className="vd-countdown" aria-live="polite">
          {hud.countdownTick}
        </div>
      )}
      {hud.bannerText && hud.phase === 'racing' && (
        <div className="vd-banner" aria-live="polite">
          {hud.bannerText}
        </div>
      )}

      {/* ACTIVE RACE BOTTOM HUD */}
      {inRun && (
        <>
          <div className="vd-touch-bar">
            <div className="vd-touch-group">
              <button
                type="button"
                className="vd-touch-btn"
                onPointerDown={() => {
                  touchGasRef.current = true;
                  setTouchKey('steerLeft', true);
                }}
                onPointerUp={() => setTouchKey('steerLeft', false)}
                onPointerLeave={() => setTouchKey('steerLeft', false)}
              >
                ◀
              </button>
              <button
                type="button"
                className="vd-touch-btn"
                onPointerDown={() => {
                  touchGasRef.current = true;
                  setTouchKey('steerRight', true);
                }}
                onPointerUp={() => setTouchKey('steerRight', false)}
                onPointerLeave={() => setTouchKey('steerRight', false)}
              >
                ▶
              </button>
            </div>
            <div className="vd-touch-group">
              <button
                type="button"
                className="vd-touch-btn"
                onPointerDown={() => {
                  touchGasRef.current = true;
                  setTouchKey('handbrake', true);
                }}
                onPointerUp={() => setTouchKey('handbrake', false)}
                onPointerLeave={() => setTouchKey('handbrake', false)}
              >
                DRIFT
              </button>
              <button
                type="button"
                className="vd-touch-btn"
                onPointerDown={() => {
                  touchGasRef.current = true;
                  setTouchKey('nitro', true);
                }}
                onPointerUp={() => setTouchKey('nitro', false)}
                onPointerLeave={() => setTouchKey('nitro', false)}
              >
                NITRO
              </button>
            </div>
          </div>

          <section className="vd-hud-bottom" aria-label="Telemetry HUD">
            <div className="vd-drift-panel">
              <div className="vd-drift-top">
                <div>
                  <div className="vd-drift-label">
                    {hud.apexClipActive
                      ? '⚡ APEX CLIP 2x'
                      : hud.isDrifting
                        ? '🔥 DRIFTING'
                        : 'DRIFT SCORE'}
                  </div>
                  <div className="vd-drift-score">
                    {hud.driftTotal.toLocaleString()}
                  </div>
                  {hud.driftBank > 0 && (
                    <div className="vd-drift-bank">
                      +{hud.driftBank.toLocaleString()} LIVE
                    </div>
                  )}
                </div>
                <div className="vd-combo-badge">x{hud.driftCombo}</div>
              </div>

              <div className="vd-nitro-wrap">
                <div
                  className={`vd-nitro-head${hud.nitroCharge >= 25 || hud.nitroActive ? ' ready' : ''}`}
                >
                  <span>
                    {hud.nitroActive
                      ? 'BLUE FLAME SURGE!'
                      : hud.nitroCharge >= 25
                        ? 'NITRO READY [SPACE]'
                        : 'DRIFT TO CHARGE NITRO'}
                  </span>
                  <span>{Math.round(hud.nitroCharge)}%</span>
                </div>
                <div className="vd-nitro-track">
                  <div
                    className="vd-nitro-fill"
                    style={{ width: `${Math.round(hud.nitroCharge)}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="vd-tacho-panel">
              <div className="vd-speed-row">
                <div>
                  <span className="vd-speed-val">{hud.speedKmh}</span>
                  <span className="vd-speed-unit">KM/H</span>
                </div>
                <div className="vd-gear-box">
                  <span className="vd-gear-label">GEAR</span>
                  <span className="vd-gear-num">{hud.gear}</span>
                </div>
              </div>
              <div className="vd-rpm-bars" aria-hidden="true">
                {RPM_SEGMENTS.map((idx) => {
                  const thresh = (idx + 1) / RPM_SEGMENTS.length;
                  const lit = hud.rpm >= thresh - 0.03;
                  const cls = idx >= 13 ? 'red' : idx >= 10 ? 'warn' : '';
                  return (
                    <div
                      key={idx}
                      className={`vd-rpm-seg${lit ? ` on ${cls}` : ''}`}
                    />
                  );
                })}
              </div>
            </div>
          </section>
        </>
      )}

      {/* TITLE OVERLAY */}
      {hud.phase === 'title' && !garageOpen && (
        <section className="vd-title-overlay">
          <div className="vd-hero-head">
            <span className="vd-kicker">Game 125 · 3D Touge Downhill</span>
            <h1 className="vd-title">VELVET DRIFT</h1>
            <p className="vd-subtitle">
              Slide Dora &amp; Enzo&apos;s tuned Kei-Drift Truck down 4 glowing
              mountain passes. Clip inner curbs for 2x Apex Sparks, chain 5x
              drift combos, and fire Blue-Flame Nitro against your live 3D
              Ghost!
            </p>
          </div>

          <div className="vd-title-bottom">
            <div className="vd-track-grid">
              {TRACKS.map((track) => {
                const best = save.bestTimes[track.id];
                const medal = save.medals[track.id];
                const isSel = selectedTrack === track.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    className={`vd-track-card${isSel ? ' selected' : ''}`}
                    onClick={() => handleSelectTrack(track.id)}
                  >
                    <div className="vd-tc-top">
                      <span className="vd-tc-diff">{track.difficulty}</span>
                      {medal && medal !== 'none' && (
                        <span className={`vd-medal-pill ${medal}`}>
                          {medal}
                        </span>
                      )}
                    </div>
                    <span className="vd-tc-name">{track.name}</span>
                    <span className="vd-tc-sub">{track.subtitle}</span>
                    <div className="vd-tc-meta">
                      <span>Gold {formatTime(track.goldTime)}</span>
                      <span>
                        {best ? `PB ${formatTime(best)}` : `${track.length}m`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="vd-cta-row">
              <button
                type="button"
                className="vd-primary-btn"
                onClick={() => handleStartRace()}
              >
                Start Downhill · {currentTrackDef.name}
              </button>
              <button
                type="button"
                className="vd-secondary-btn"
                onClick={() => {
                  soundRef.current?.playUiClick();
                  setGarageOpen(true);
                }}
              >
                🔧 Enzo&apos;s Garage ({save.coins} Coins)
              </button>
            </div>

            <div className="vd-controls-bar">
              <span>
                <kbd>W</kbd>/<kbd>↑</kbd> Gas
              </span>
              <span>
                <kbd>S</kbd>/<kbd>↓</kbd> Brake
              </span>
              <span>
                <kbd>A</kbd>/<kbd>D</kbd> or <kbd>←</kbd>/<kbd>→</kbd> Steer
              </span>
              <span>
                <kbd>Shift</kbd> Handbrake Drift
              </span>
              <span>
                <kbd>Space</kbd> Nitro Surge
              </span>
              <span>
                <kbd>Esc</kbd> Pause
              </span>
            </div>
          </div>
        </section>
      )}

      {/* PAUSE MODAL */}
      {hud.phase === 'paused' && (
        <div className="vd-dialog-backdrop">
          <dialog open className="vd-dialog">
            <div className="vd-dialog-head">
              <h2 className="vd-dialog-title">
                PAUSED · {currentTrackDef.name}
              </h2>
            </div>
            <p className="vd-up-desc">
              Catch your breath before the next hairpin. Your tire temperature
              is holding steady!
            </p>
            <div className="vd-dialog-actions">
              <button
                type="button"
                className="vd-secondary-btn"
                onClick={handleReturnToTitle}
              >
                Track Select
              </button>
              <button
                type="button"
                className="vd-secondary-btn"
                onClick={() => handleStartRace()}
              >
                Restart Run
              </button>
              <button
                type="button"
                className="vd-primary-btn"
                onClick={handleTogglePause}
              >
                Resume Drift
              </button>
            </div>
          </dialog>
        </div>
      )}

      {/* FINISH SCREEN MODAL */}
      {hud.phase === 'finished' && hud.summary && !garageOpen && (
        <div className="vd-dialog-backdrop">
          <dialog open className="vd-dialog">
            <div className="vd-dialog-head">
              <div>
                <h2 className="vd-dialog-title">
                  {hud.summary.medal === 'gold'
                    ? '🏆 GOLD MEDAL FINISH!'
                    : hud.summary.medal === 'silver'
                      ? '🥈 SILVER MEDAL FINISH!'
                      : hud.summary.medal === 'bronze'
                        ? '🥉 BRONZE MEDAL FINISH!'
                        : '🏁 DOWNHILL COMPLETE!'}
                </h2>
                <div className="vd-up-desc">
                  {currentTrackDef.name} ·{' '}
                  {hud.summary.isNewBestTime
                    ? 'NEW PERSONAL BEST & 3D GHOST SAVED!'
                    : `Gold Target: ${formatTime(currentTrackDef.goldTime)}`}
                </div>
              </div>
              <div className="vd-coin-badge">
                +{hud.summary.coinsEarned} Coins
              </div>
            </div>

            <div className="vd-finish-stats">
              <div className="vd-stat-box">
                <span className="vd-stat-label">Finish Time</span>
                <span className="vd-stat-val">
                  {formatTime(hud.summary.finishTime)}
                </span>
              </div>
              <div className="vd-stat-box">
                <span className="vd-stat-label">Drift Score</span>
                <span className="vd-stat-val">
                  {hud.summary.driftScore.toLocaleString()}
                </span>
              </div>
              <div className="vd-stat-box">
                <span className="vd-stat-label">Apex Clips</span>
                <span className="vd-stat-val">{hud.summary.apexClips}</span>
              </div>
              <div className="vd-stat-box">
                <span className="vd-stat-label">Max Combo</span>
                <span className="vd-stat-val">x{hud.summary.maxCombo}</span>
              </div>
              <div className="vd-stat-box">
                <span className="vd-stat-label">Top Speed</span>
                <span className="vd-stat-val">
                  {hud.summary.topSpeedKmh} km/h
                </span>
              </div>
              <div className="vd-stat-box">
                <span className="vd-stat-label">Total Coins</span>
                <span className="vd-stat-val">🪙 {save.coins}</span>
              </div>
            </div>

            <div className="vd-dialog-actions">
              <button
                type="button"
                className="vd-secondary-btn"
                onClick={handleReturnToTitle}
              >
                Tracks
              </button>
              <button
                type="button"
                className="vd-secondary-btn"
                onClick={() => {
                  soundRef.current?.playUiClick();
                  setGarageOpen(true);
                }}
              >
                🔧 Garage
              </button>
              <button
                type="button"
                className="vd-secondary-btn"
                onClick={() => handleStartRace(nextTrackDef.id)}
              >
                Next: {nextTrackDef.name} →
              </button>
              <button
                type="button"
                className="vd-primary-btn"
                onClick={() => handleStartRace(selectedTrack)}
              >
                Race Your Ghost
              </button>
            </div>
          </dialog>
        </div>
      )}

      {/* ENZO'S TOUGE GARAGE MODAL */}
      {garageOpen && (
        <div className="vd-dialog-backdrop">
          <dialog open className="vd-dialog">
            <div className="vd-dialog-head">
              <h2 className="vd-dialog-title">🔧 ENZO&apos;S TOUGE GARAGE</h2>
              <div className="vd-coin-badge">🪙 {save.coins} Drift Coins</div>
            </div>

            <div className="vd-section-label">Performance Tuning (Lv.1–5)</div>
            <div className="vd-upgrade-list">
              {UPGRADE_DEFS.map((up) => {
                const lv = save.upgrades[up.stat];
                const cost = getUpgradeCost(lv);
                const canAfford = cost !== null && save.coins >= cost;
                return (
                  <div key={up.stat} className="vd-upgrade-row">
                    <div className="vd-up-info">
                      <span className="vd-up-name">
                        {up.name} · Lv.{lv}/{MAX_UPGRADE_LEVEL}
                      </span>
                      <span className="vd-up-desc">{up.shortDesc}</span>
                      <div className="vd-pips" aria-hidden="true">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <span
                            key={n}
                            className={`vd-pip${n <= lv ? ' on' : ''}`}
                          />
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="vd-buy-btn"
                      disabled={!canAfford}
                      onClick={() => handleBuyUpgrade(up.stat)}
                    >
                      {cost === null ? 'MAXED' : `Upgrade · ${cost} 🪙`}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="vd-section-label">Kei-Truck Paint Liveries</div>
            <div className="vd-livery-grid">
              {LIVERIES.map((liv) => {
                const unlocked = save.unlockedLiveries.includes(liv.id);
                const equipped = save.livery === liv.id;
                const canAfford = unlocked || save.coins >= liv.cost;
                return (
                  <button
                    key={liv.id}
                    type="button"
                    aria-label={`${liv.name} paint livery`}
                    className={`vd-livery-btn${equipped ? ' equipped' : ''}`}
                    disabled={!canAfford}
                    onClick={() => handleLiveryClick(liv.id)}
                  >
                    <span
                      className="vd-swatch"
                      style={{ background: liv.swatchCss }}
                    />
                    <span className="vd-livery-meta">
                      <span className="vd-livery-name">{liv.name}</span>
                      <span className="vd-livery-status">
                        {equipped
                          ? '✓ Equipped'
                          : unlocked
                            ? 'Tap to Equip'
                            : `Unlock · ${liv.cost} 🪙`}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="vd-dialog-actions">
              <button
                type="button"
                className="vd-primary-btn"
                onClick={() => {
                  soundRef.current?.playUiClick();
                  setGarageOpen(false);
                }}
              >
                Done Tuning
              </button>
            </div>
          </dialog>
        </div>
      )}
    </main>
  );
}
