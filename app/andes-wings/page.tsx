'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DT,
  EMPTY_INPUT,
  MAX_UPGRADE_LEVEL,
  SAVE_KEY,
  UPGRADE_DEFS,
  WING_STYLES,
  WORLDS,
  buyOrEquipWingStyle,
  buyUpgrade,
  createDefaultSave,
  createGameState,
  getUpgradeCost,
  parseSave,
  recordRunResult,
  serializeSave,
  startFlight,
  stepFlight,
  swapPilot,
  type AndesWingsSave,
  type AndesWingsState,
  type GamePhase,
  type PilotId,
  type PlayMode,
  type RunSummary,
  type UpgradeStat,
  type WingStyleId,
  type WorldId,
} from '@/lib/andes-wings-game';
import { AndesWingsScene } from '@/lib/andes-wings-scene';
import { AndesWingsSound } from './sound';
import './andes-wings.css';

const SOUND_KEY = 'andes-wings-sound-v1';

interface HudSnap {
  phase: GamePhase;
  mode: PlayMode;
  worldId: WorldId;
  pilot: PilotId;
  score: number;
  speedKmh: number;
  altitudeM: number;
  boostCharge: number;
  ringsPassed: number;
  totalRings: number;
  rosehipsCollected: number;
  grazeMult: number;
  grazing: boolean;
  inThermal: boolean;
  targetLabel: string;
  targetDistance: number;
  targetBearingDelta: number;
  bannerText: string | null;
  summary: RunSummary | null;
}

function makeHud(st: AndesWingsState): HudSnap {
  return {
    phase: st.phase,
    mode: st.mode,
    worldId: st.worldId,
    pilot: st.pilot,
    score: Math.round(st.score),
    speedKmh: st.speedKmh,
    altitudeM: st.altitudeM,
    boostCharge: Math.round(st.boostCharge),
    ringsPassed: st.ringsPassed,
    totalRings: st.rings.length,
    rosehipsCollected: st.rosehipsCollected,
    grazeMult: st.grazeMult,
    grazing: st.grazing,
    inThermal: st.inThermal,
    targetLabel: st.targetLabel,
    targetDistance: Math.round(st.targetDistance),
    targetBearingDelta: st.targetBearingDelta,
    bannerText: st.bannerText,
    summary: st.summary,
  };
}

function loadSave(): AndesWingsSave {
  try {
    return parseSave(localStorage.getItem(SAVE_KEY));
  } catch {
    return createDefaultSave();
  }
}

function persistSave(save: AndesWingsSave): void {
  try {
    localStorage.setItem(SAVE_KEY, serializeSave(save));
  } catch {
    // ignore storage errors
  }
}

const INITIAL_HUD: HudSnap = {
  phase: 'title',
  mode: 'expedition',
  worldId: 'sunlit-cloudspire',
  pilot: 'dora',
  score: 0,
  speedKmh: 126,
  altitudeM: 96,
  boostCharge: 80,
  ringsPassed: 0,
  totalRings: 12,
  rosehipsCollected: 0,
  grazeMult: 1,
  grazing: false,
  inThermal: false,
  targetLabel: 'SKY RING 1/12',
  targetDistance: 60,
  targetBearingDelta: 0,
  bannerText: null,
  summary: null,
};

export default function AndesWingsPage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<AndesWingsState | null>(null);
  const sceneRef = useRef<AndesWingsScene | null>(null);
  const soundRef = useRef<AndesWingsSound | null>(null);
  const saveRef = useRef<AndesWingsSave>(createDefaultSave());

  const keysRef = useRef<Set<string>>(new Set());
  const pendingSwapRef = useRef(false);
  const pendingRollRef = useRef(false);
  const workshopOpenRef = useRef(false);
  const landedRecordedRef = useRef(false);

  const [hud, setHud] = useState<HudSnap>(INITIAL_HUD);
  const [save, setSave] = useState<AndesWingsSave>(() => createDefaultSave());
  const [selectedWorld, setSelectedWorld] =
    useState<WorldId>('sunlit-cloudspire');
  const [workshopOpen, setWorkshopOpen] = useState(false);
  const [muted, setMuted] = useState(false);

  const commitSave = useCallback((next: AndesWingsSave) => {
    saveRef.current = next;
    setSave(next);
    persistSave(next);
    const st = stateRef.current;
    if (st) {
      st.upgrades = { ...next.upgrades };
      st.wingStyle = next.wingStyle;
      st.invertPitch = next.invertPitch;
    }
    sceneRef.current?.setWingStyle(next.wingStyle);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const loadedSave = loadSave();
    saveRef.current = loadedSave;

    const st = createGameState(
      'sunlit-cloudspire',
      loadedSave,
      'expedition',
      false,
    );
    stateRef.current = st;

    const scene = new AndesWingsScene(
      canvas,
      'sunlit-cloudspire',
      loadedSave.wingStyle,
    );
    sceneRef.current = scene;

    const snd = new AndesWingsSound();
    let savedMute = false;
    try {
      savedMute = localStorage.getItem(SOUND_KEY) === '1';
      snd.muted = savedMute;
    } catch {
      // ignore
    }
    soundRef.current = snd;

    const handleResize = () => {
      scene.resize(window.innerWidth, window.innerHeight);
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    const onKeyDown = (e: KeyboardEvent) => {
      if (workshopOpenRef.current) {
        if (e.code === 'Escape') {
          workshopOpenRef.current = false;
          setWorkshopOpen(false);
        }
        return;
      }

      if (
        e.code === 'Space' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
      }

      const cur = stateRef.current;
      if (!cur) return;

      if (e.code === 'KeyQ' && !e.repeat) {
        if (cur.phase === 'flying') {
          pendingSwapRef.current = true;
        } else {
          swapPilot(cur);
          soundRef.current?.playEvents(cur.events);
          setHud(makeHud(cur));
        }
        return;
      }

      if (e.code === 'KeyE' && !e.repeat && cur.phase === 'flying') {
        pendingRollRef.current = true;
        return;
      }

      if (e.code === 'KeyI' && !e.repeat) {
        const nextSave = {
          ...saveRef.current,
          invertPitch: !saveRef.current.invertPitch,
        };
        commitSave(nextSave);
        return;
      }

      if (e.code === 'KeyP' && !e.repeat) {
        if (cur.phase === 'flying') {
          cur.phase = 'paused';
          setHud(makeHud(cur));
        } else if (cur.phase === 'paused') {
          cur.phase = 'flying';
          setHud(makeHud(cur));
        }
        return;
      }

      if (e.code === 'KeyR' && !e.repeat && cur.phase !== 'title') {
        landedRecordedRef.current = false;
        startFlight(cur, cur.mode);
        setHud(makeHud(cur));
        return;
      }

      keysRef.current.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const onBlur = () => {
      keysRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    let rafId = 0;
    let lastTs = performance.now();
    let accum = 0;
    let tickCount = 0;
    let hydrated = false;

    const frame = (ts: number) => {
      if (!hydrated) {
        hydrated = true;
        setSave(loadedSave);
        setMuted(savedMute);
        setHud(makeHud(st));
      }

      const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
      lastTs = ts;
      accum += dt;

      const cur = stateRef.current;
      if (cur) {
        while (accum >= DT) {
          accum -= DT;
          const k = keysRef.current;
          const inp = { ...EMPTY_INPUT };
          if (!workshopOpenRef.current && cur.phase === 'flying') {
            inp.pitchUp = k.has('KeyW') || k.has('ArrowUp');
            inp.pitchDown = k.has('KeyS') || k.has('ArrowDown');
            inp.turnLeft = k.has('KeyA') || k.has('ArrowLeft');
            inp.turnRight = k.has('KeyD') || k.has('ArrowRight');
            inp.boost =
              k.has('Space') || k.has('ShiftLeft') || k.has('ShiftRight');
            inp.barrelRoll = pendingRollRef.current;
            inp.swapPilot = pendingSwapRef.current;
            pendingRollRef.current = false;
            pendingSwapRef.current = false;
          }

          stepFlight(cur, inp, DT, saveRef.current.bestScores[cur.worldId]);
          if (cur.events.length > 0) {
            snd.playEvents(cur.events);
          }

          if (cur.phase === 'landed' && !landedRecordedRef.current) {
            landedRecordedRef.current = true;
            const updated = recordRunResult(saveRef.current, cur);
            commitSave(updated);
            setHud(makeHud(cur));
          }
        }

        snd.updateWind(
          cur.speed,
          cur.phase === 'flying',
          cur.inThermal,
          cur.grazing,
        );
        scene.render(cur, dt);

        tickCount++;
        if (tickCount % 3 === 0) {
          setHud(makeHud(cur));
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
      snd.dispose();
      scene.dispose();
    };
  }, [commitSave]);

  const handleSelectWorld = (worldId: WorldId) => {
    setSelectedWorld(worldId);
    const cur = stateRef.current;
    if (cur) {
      const fresh = createGameState(worldId, saveRef.current, cur.mode, false);
      fresh.pilot = cur.pilot;
      stateRef.current = fresh;
      sceneRef.current?.setWorld(worldId);
      soundRef.current?.playUiTick();
      setHud(makeHud(fresh));
    }
  };

  const handleLaunch = (mode: PlayMode) => {
    const cur = stateRef.current;
    if (!cur) return;
    landedRecordedRef.current = false;
    workshopOpenRef.current = false;
    setWorkshopOpen(false);
    startFlight(cur, mode);
    soundRef.current?.playUiTick();
    setHud(makeHud(cur));
  };

  const handleReturnTitle = () => {
    const cur = stateRef.current;
    if (!cur) return;
    cur.phase = 'title';
    setHud(makeHud(cur));
  };

  const handleSwapPilot = () => {
    const cur = stateRef.current;
    if (!cur) return;
    swapPilot(cur);
    soundRef.current?.playEvents(cur.events);
    setHud(makeHud(cur));
  };

  const handleToggleInvert = () => {
    commitSave({
      ...saveRef.current,
      invertPitch: !saveRef.current.invertPitch,
    });
    soundRef.current?.playUiTick();
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (soundRef.current) soundRef.current.muted = next;
    try {
      localStorage.setItem(SOUND_KEY, next ? '1' : '0');
    } catch {
      // ignore
    }
  };

  const handleBuyUpgrade = (stat: UpgradeStat) => {
    const res = buyUpgrade(saveRef.current, stat);
    if (res.ok) {
      commitSave(res.save);
      soundRef.current?.playUiTick();
    }
  };

  const handleStyle = (styleId: WingStyleId) => {
    const res = buyOrEquipWingStyle(saveRef.current, styleId);
    if (res.ok) {
      commitSave(res.save);
      soundRef.current?.playUiTick();
    }
  };

  const arrowDeg = Math.round((-hud.targetBearingDelta * 180) / Math.PI);

  return (
    <main className="aw-root">
      <canvas ref={canvasRef} className="aw-canvas" />

      {/* Top Sky Bar */}
      <header className="aw-topbar">
        <div className="aw-topbar-group">
          <Link href="/" className="aw-pill">
            ← Arcade
          </Link>
          <button
            type="button"
            className={`aw-pill ${hud.pilot}`}
            onClick={handleSwapPilot}
            title="Swap Dora & Enzo mid-flight (Q)"
          >
            [Q] {hud.pilot === 'dora' ? '🌸 DORA LEAD' : '⚡ ENZO LEAD'}
          </button>
          <span className="aw-pill aw-feathers">
            🪶 {save.feathers} Feathers
          </span>
        </div>

        <div className="aw-topbar-group">
          <button
            type="button"
            className="aw-pill"
            onClick={handleToggleInvert}
            title="Toggle pitch controls (I)"
          >
            [I] Pitch: {save.invertPitch ? 'Flight-Sim' : 'Natural'}
          </button>
          <button
            type="button"
            className="aw-pill"
            onClick={() => {
              workshopOpenRef.current = true;
              setWorkshopOpen(true);
            }}
          >
            🛠 Sky-Loft Workshop
          </button>
          {hud.phase !== 'title' && (
            <button
              type="button"
              className="aw-pill"
              onClick={handleReturnTitle}
            >
              Worlds
            </button>
          )}
          <button
            type="button"
            className="aw-pill"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? '🔇' : '🔊'}
          </button>
        </div>
      </header>

      {/* Center Guiding Compass while Flying */}
      {hud.phase === 'flying' && (
        <div className="aw-compass">
          <div className="aw-compass-row">
            <span
              className="aw-compass-arrow"
              style={{ transform: `rotate(${arrowDeg}deg)` }}
            >
              ▲
            </span>
            <span>
              {hud.mode === 'zen' ? 'ZEN FREE-FLIGHT' : hud.targetLabel}
            </span>
          </div>
          <div className="aw-compass-sub">
            {hud.mode === 'zen'
              ? `Rings ${hud.ringsPassed}/${hud.totalRings} · Rosehips ${hud.rosehipsCollected}`
              : `${hud.targetDistance}m · Rings ${hud.ringsPassed}/${hud.totalRings}`}
          </div>
        </div>
      )}

      {/* Center Floating Event Banner */}
      {hud.phase === 'flying' && hud.bannerText && (
        <div className="aw-banner">{hud.bannerText}</div>
      )}

      {/* Bottom Telemetry Bar */}
      {hud.phase === 'flying' && (
        <footer className="aw-hud-bottom">
          <div className="aw-gauge-card">
            <div className="aw-metric">
              <span className="aw-metric-label">Score</span>
              <span className="aw-metric-val gold">
                {hud.score.toLocaleString()}
              </span>
            </div>
            <div className="aw-metric">
              <span className="aw-metric-label">Airspeed</span>
              <span className="aw-metric-val">{hud.speedKmh} km/h</span>
            </div>
            <div className="aw-metric">
              <span className="aw-metric-label">Alt</span>
              <span className="aw-metric-val">{hud.altitudeM}m</span>
            </div>
            <div className="aw-boost-wrap">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 10,
                  fontWeight: 800,
                  color: '#7dd3fc',
                }}
              >
                <span>JET-PUFF [SPACE]</span>
                <span>{hud.boostCharge}%</span>
              </div>
              <div className="aw-boost-track">
                <div
                  className="aw-boost-fill"
                  style={{ width: `${hud.boostCharge}%` }}
                />
              </div>
            </div>
            {(hud.grazing || hud.grazeMult > 1) && (
              <span className="aw-graze-badge">
                WHISKER GRAZE ×{hud.grazeMult}
              </span>
            )}
          </div>

          <div className="aw-controls-bar">
            <span className="aw-key-hint">
              <strong>W/S</strong>{' '}
              {save.invertPitch ? 'Dive/Climb' : 'Climb/Dive'}
            </span>
            <span className="aw-key-hint">
              <strong>A/D</strong> Carve
            </span>
            <span className="aw-key-hint">
              <strong>Space</strong> Jet-Puff
            </span>
            <span className="aw-key-hint">
              <strong>E</strong> Barrel Roll
            </span>
            <span className="aw-key-hint">
              <strong>Q</strong> Swap Dora/Enzo
            </span>
          </div>
        </footer>
      )}

      {/* Title World-Select Overlay */}
      {hud.phase === 'title' && (
        <section className="aw-overlay">
          <div className="aw-card">
            <div className="aw-kicker">
              GAME 128 · 3D ANDEAN CHINCHILLA FLIGHT ODYSSEY
            </div>
            <h1 className="aw-title">ANDES WINGS</h1>
            <p className="aw-sub">
              Spread Dora &amp; Enzo’s Andean silk wings together across four
              open-sky 3D valleys! Dive through canyons for speed, swoop up
              glowing updraft thermals, skim cliff faces for{' '}
              <strong>WHISKER GRAZE</strong> combos, and fly side-by-side with
              your live 3D AI wingman.
            </p>

            <div className="aw-world-grid">
              {WORLDS.map((w) => {
                const medal = save.medals[w.id];
                const best = save.bestScores[w.id];
                return (
                  <button
                    key={w.id}
                    type="button"
                    className={`aw-world-btn${selectedWorld === w.id ? ' active' : ''}`}
                    onClick={() => handleSelectWorld(w.id)}
                  >
                    <div className="aw-world-top">
                      <span className="aw-world-name">{w.name}</span>
                      <span
                        className={`aw-world-tag${medal === 'gold' ? ' gold' : ''}`}
                      >
                        {medal && medal !== 'none'
                          ? `${medal.toUpperCase()} · ${best}`
                          : w.difficulty}
                      </span>
                    </div>
                    <div className="aw-world-desc">{w.subtitle}</div>
                  </button>
                );
              })}
            </div>

            <div className="aw-cta-row">
              <button
                type="button"
                className="aw-btn-primary"
                onClick={() => handleLaunch('expedition')}
              >
                Launch Expedition (12 Rings)
              </button>
              <button
                type="button"
                className="aw-btn-secondary"
                onClick={() => handleLaunch('zen')}
              >
                Zen Free-Flight ∞
              </button>
              <button
                type="button"
                className="aw-btn-secondary"
                onClick={() => {
                  workshopOpenRef.current = true;
                  setWorkshopOpen(true);
                }}
              >
                Workshop
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Paused Modal */}
      {hud.phase === 'paused' && (
        <section className="aw-overlay">
          <div
            className="aw-card"
            style={{ maxWidth: 420, textAlign: 'center' }}
          >
            <h2 className="aw-title" style={{ fontSize: 30 }}>
              Flight Paused
            </h2>
            <p className="aw-sub">
              Dora &amp; Enzo are circling gently above the clouds.
            </p>
            <div className="aw-cta-row">
              <button
                type="button"
                className="aw-btn-primary"
                onClick={() => {
                  const cur = stateRef.current;
                  if (cur) {
                    cur.phase = 'flying';
                    setHud(makeHud(cur));
                  }
                }}
              >
                Resume [P]
              </button>
              <button
                type="button"
                className="aw-btn-secondary"
                onClick={() => handleLaunch(hud.mode)}
              >
                Restart [R]
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Summit Sanctuary Landed Summary */}
      {hud.phase === 'landed' && hud.summary && (
        <section className="aw-overlay">
          <div className="aw-card">
            <div className="aw-kicker">
              SUMMIT SANCTUARY TOUCHDOWN · {hud.summary.medal.toUpperCase()}{' '}
              MEDAL
            </div>
            <h2 className="aw-title">
              {hud.summary.score.toLocaleString()} PTS
            </h2>
            <p className="aw-sub">
              Dora &amp; Enzo touched down safely at the Summit Sanctuary! You
              earned <strong>+{hud.summary.feathersEarned} Sky Feathers</strong>{' '}
              for Enzo’s Sky-Loft Workshop.
            </p>

            <div className="aw-summary-grid">
              <div className="aw-stat-box">
                <span>Sky Rings</span>
                <strong>
                  {hud.summary.ringsPassed}/{hud.summary.totalRings}
                </strong>
              </div>
              <div className="aw-stat-box">
                <span>Rosehips</span>
                <strong>{hud.summary.rosehipsCollected}</strong>
              </div>
              <div className="aw-stat-box">
                <span>Max Graze</span>
                <strong>×{hud.summary.maxGrazeMult}</strong>
              </div>
              <div className="aw-stat-box">
                <span>Flight Time</span>
                <strong>{hud.summary.flightTime.toFixed(1)}s</strong>
              </div>
            </div>

            <div className="aw-cta-row">
              <button
                type="button"
                className="aw-btn-primary"
                onClick={() => handleLaunch('expedition')}
              >
                Fly Again
              </button>
              <button
                type="button"
                className="aw-btn-secondary"
                onClick={() => {
                  workshopOpenRef.current = true;
                  setWorkshopOpen(true);
                }}
              >
                Sky-Loft Workshop
              </button>
              <button
                type="button"
                className="aw-btn-secondary"
                onClick={handleReturnTitle}
              >
                All 4 Worlds
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Semantic Native <dialog> Enzo's Sky-Loft Workshop */}
      {workshopOpen && (
        <dialog open className="aw-dialog" aria-label="Enzo Sky-Loft Workshop">
          <div className="aw-dialog-head">
            <div>
              <h2 className="aw-dialog-title">Enzo’s Sky-Loft Workshop</h2>
              <span style={{ fontSize: 12, color: '#94a3b8' }}>
                Spend Sky Feathers on silk wing tuning &amp; custom wing styles
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="aw-pill aw-feathers">
                🪶 {save.feathers} Feathers
              </span>
              <button
                type="button"
                className="aw-pill"
                onClick={() => {
                  workshopOpenRef.current = false;
                  setWorkshopOpen(false);
                }}
              >
                Close [Esc]
              </button>
            </div>
          </div>

          <div className="aw-shop-list">
            {UPGRADE_DEFS.map((u) => {
              const lvl = save.upgrades[u.stat];
              const cost = getUpgradeCost(lvl);
              const canBuy = cost !== null && save.feathers >= cost;
              return (
                <div key={u.stat} className="aw-upgrade-row">
                  <div>
                    <div className="aw-upgrade-name">
                      {u.name} · Lv. {lvl}/{MAX_UPGRADE_LEVEL}
                    </div>
                    <div className="aw-upgrade-desc">{u.shortDesc}</div>
                  </div>
                  <button
                    type="button"
                    className="aw-btn-secondary"
                    disabled={!canBuy}
                    onClick={() => handleBuyUpgrade(u.stat)}
                  >
                    {cost === null ? 'MAXED' : `Upgrade · 🪶${cost}`}
                  </button>
                </div>
              );
            })}
          </div>

          <h3
            style={{
              margin: '0 0 8px',
              fontSize: 13,
              fontWeight: 900,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              color: '#7dd3fc',
            }}
          >
            Silk Wing Styles
          </h3>
          <div className="aw-style-grid">
            {WING_STYLES.map((st) => {
              const unlocked = save.unlockedStyles.includes(st.id);
              const equipped = save.wingStyle === st.id;
              const canUnlock = !unlocked && save.feathers >= st.cost;
              return (
                <div
                  key={st.id}
                  className={`aw-style-card${equipped ? ' active' : ''}`}
                >
                  <div
                    style={{ display: 'flex', alignItems: 'center', gap: 10 }}
                  >
                    <span
                      className="aw-swatch"
                      style={{ background: st.swatchCss }}
                    />
                    <div>
                      <div className="aw-upgrade-name">{st.name}</div>
                      <div className="aw-upgrade-desc">{st.tagline}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="aw-pill"
                    disabled={!unlocked && !canUnlock}
                    onClick={() => handleStyle(st.id)}
                  >
                    {equipped
                      ? 'Equipped'
                      : unlocked
                        ? 'Equip'
                        : `🪶${st.cost}`}
                  </button>
                </div>
              );
            })}
          </div>
        </dialog>
      )}
    </main>
  );
}
