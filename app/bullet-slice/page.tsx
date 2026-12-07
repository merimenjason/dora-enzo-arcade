'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DT,
  HERO_STATS,
  SAVE_KEY,
  STAGES,
  WORLD_H,
  WORLD_W,
  advanceFromReplay,
  emptyInput,
  freshSave,
  loadStage,
  newGame,
  parseSave,
  recordStageClear,
  restartStage,
  step,
  swapHero,
  type BulletSliceGame,
  type BulletSliceSave,
  type GamePhase,
  type HeroId,
  type Rank,
} from '@/lib/bullet-slice-game';
import { BulletSliceScene } from '@/lib/bullet-slice-scene';
import { BulletSliceSound } from './sound';
import './bullet-slice.css';

const SOUND_KEY = 'bullet-slice-sound-v1';

interface HudSnapshot {
  phase: GamePhase;
  stageNumber: number;
  actName: string;
  stageName: string;
  subtitle: string;
  parS: number;
  simTime: number;
  focus: number;
  hero: HeroId;
  enemyAliveFlags: boolean[];
  lastRank: Rank | null;
  deflectsThisStage: number;
  killsThisStage: number;
  deathCause: 'bullet' | 'laser' | 'boss' | null;
}

function readSave(): BulletSliceSave {
  try {
    return parseSave(localStorage.getItem(SAVE_KEY));
  } catch {
    return freshSave();
  }
}

function writeSave(save: BulletSliceSave): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // ignore storage errors
  }
}

function makeHud(g: BulletSliceGame): HudSnapshot {
  return {
    phase: g.phase,
    stageNumber: g.stage.number,
    actName: g.stage.actName,
    stageName: g.stage.name,
    subtitle: g.stage.subtitle,
    parS: g.stage.parS,
    simTime: g.simTime,
    focus: Math.round(g.player.focus),
    hero: g.player.hero,
    enemyAliveFlags: g.enemies.map((e) => e.alive),
    lastRank: g.lastRank,
    deflectsThisStage: g.deflectsThisStage,
    killsThisStage: g.killsThisStage,
    deathCause: g.deathCause,
  };
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'TITLE',
  stageNumber: STAGES[0].number,
  actName: STAGES[0].actName,
  stageName: STAGES[0].name,
  subtitle: STAGES[0].subtitle,
  parS: STAGES[0].parS,
  simTime: 0,
  focus: 100,
  hero: 'dora',
  enemyAliveFlags: STAGES[0].enemies.map(() => true),
  lastRank: null,
  deflectsThisStage: 0,
  killsThisStage: 0,
  deathCause: null,
};

export default function BulletSlicePage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<BulletSliceGame | null>(null);
  const sceneRef = useRef<BulletSliceScene | null>(null);
  const soundRef = useRef<BulletSliceSound | null>(null);
  const saveRef = useRef<BulletSliceSave>(freshSave());

  const keysRef = useRef<Set<string>>(new Set());
  const pointerAimRef = useRef<{ x: number; y: number; down: boolean }>({
    x: WORLD_W * 0.65,
    y: WORLD_H * 0.5,
    down: false,
  });
  const pendingSwapRef = useRef(false);
  const pendingRestartRef = useRef(false);
  const modalOpenRef = useRef(false);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [save, setSave] = useState<BulletSliceSave>(() => freshSave());
  const [muted, setMuted] = useState(false);
  const [stageSelectOpen, setStageSelectOpen] = useState(false);
  const [practiceAll, setPracticeAll] = useState(false);

  const syncHudNow = useCallback(() => {
    const g = gameRef.current;
    if (g) setHud(makeHud(g));
  }, []);

  const persistSave = useCallback((next: BulletSliceSave) => {
    saveRef.current = next;
    setSave(next);
    writeSave(next);
  }, []);

  // Initialize game, save, audio, keyboard, and 60 FPS loop
  useEffect(() => {
    const loadedSave = readSave();
    saveRef.current = loadedSave;

    const g = newGame(
      loadedSave.unlockedStage,
      loadedSave.preferredHero,
      12601,
    );
    gameRef.current = g;
    sceneRef.current = new BulletSliceScene();
    const snd = new BulletSliceSound();
    let savedMute = false;
    try {
      savedMute = localStorage.getItem(SOUND_KEY) === '1';
      snd.muted = savedMute;
    } catch {
      // ignore storage errors
    }
    soundRef.current = snd;
    let initialSynced = false;

    const onKeyDown = (e: KeyboardEvent) => {
      if (modalOpenRef.current) {
        if (e.code === 'Escape') {
          modalOpenRef.current = false;
          setStageSelectOpen(false);
        }
        return;
      }

      if (
        e.code === 'Space' ||
        e.code === 'Tab' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
      }

      const game = gameRef.current;
      if (!game) return;

      if (e.code === 'KeyQ' || e.code === 'Tab') {
        if (!e.repeat) {
          if (game.phase === 'TITLE') {
            swapHero(game);
            soundRef.current?.playEvents(game.events);
            setHud(makeHud(game));
          } else {
            pendingSwapRef.current = true;
          }
        }
        return;
      }

      if (e.code === 'KeyR') {
        if (!e.repeat) {
          if (game.phase === 'DEAD' || game.phase === 'REPLAY') {
            restartStage(game);
            setHud(makeHud(game));
          } else if (game.phase === 'PLAYING') {
            pendingRestartRef.current = true;
          }
        }
        return;
      }

      if (
        (e.code === 'Space' || e.code === 'Enter') &&
        !e.repeat &&
        game.phase === 'REPLAY'
      ) {
        advanceFromReplay(game);
        setHud(makeHud(game));
        return;
      }

      if (e.code === 'Enter' && !e.repeat && game.phase === 'TITLE') {
        loadStage(game, game.stage.number, game.player.hero, 'PLAYING');
        setHud(makeHud(game));
        return;
      }

      keysRef.current.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const onBlur = () => {
      keysRef.current.clear();
      pointerAimRef.current.down = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    let rafId = 0;
    let lastTs = performance.now();
    let accum = 0;
    let hudTick = 0;

    const frame = (ts: number) => {
      if (!initialSynced) {
        initialSynced = true;
        setSave(loadedSave);
        setMuted(savedMute);
        setHud(makeHud(g));
      }
      const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
      lastTs = ts;
      accum += dt;

      const game = gameRef.current;
      const scene = sceneRef.current;
      const canvas = canvasRef.current;

      if (game && scene && canvas) {
        while (accum >= DT) {
          accum -= DT;
          const keys = keysRef.current;
          const inp = emptyInput();
          if (!modalOpenRef.current) {
            if (keys.has('KeyA') || keys.has('ArrowLeft')) inp.moveX -= 1;
            if (keys.has('KeyD') || keys.has('ArrowRight')) inp.moveX += 1;
            if (keys.has('KeyW') || keys.has('ArrowUp')) inp.moveY -= 1;
            if (keys.has('KeyS') || keys.has('ArrowDown')) inp.moveY += 1;
            inp.aimX = pointerAimRef.current.x;
            inp.aimY = pointerAimRef.current.y;
            inp.aimHold =
              pointerAimRef.current.down ||
              keys.has('Space') ||
              keys.has('ShiftLeft') ||
              keys.has('ShiftRight');
            inp.swapHero = pendingSwapRef.current;
            inp.restart = pendingRestartRef.current;
            pendingSwapRef.current = false;
            pendingRestartRef.current = false;
          }

          const events = step(game, inp, DT);
          if (events.length > 0) {
            soundRef.current?.playEvents(events);
            for (const ev of events) {
              if (ev.k === 'stage_clear') {
                const updated = recordStageClear(
                  saveRef.current,
                  ev.stageNumber,
                  game.simTime,
                  ev.rank,
                  game.deflectsThisStage,
                  game.killsThisStage,
                  game.player.hero,
                );
                persistSave(updated);
              }
            }
            setHud(makeHud(game));
          }
        }

        // Crisp DPR canvas rendering
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.round(WORLD_W * dpr);
        const targetH = Math.round(WORLD_H * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          scene.render(ctx, game, dt);
        }

        hudTick += 1;
        if (hudTick % 4 === 0) {
          setHud(makeHud(game));
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [persistSave]);

  const mapPointerToWorld = useCallback(
    (clientX: number, clientY: number): { x: number; y: number } => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: WORLD_W * 0.5, y: WORLD_H * 0.5 };
      const rect = canvas.getBoundingClientRect();
      const x = ((clientX - rect.left) / Math.max(1, rect.width)) * WORLD_W;
      const y = ((clientY - rect.top) / Math.max(1, rect.height)) * WORLD_H;
      return {
        x: Math.max(0, Math.min(WORLD_W, x)),
        y: Math.max(0, Math.min(WORLD_H, y)),
      };
    },
    [],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const pt = mapPointerToWorld(e.clientX, e.clientY);
      pointerAimRef.current.x = pt.x;
      pointerAimRef.current.y = pt.y;
    },
    [mapPointerToWorld],
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const pt = mapPointerToWorld(e.clientX, e.clientY);
      pointerAimRef.current.x = pt.x;
      pointerAimRef.current.y = pt.y;

      const game = gameRef.current;
      if (!game) return;
      if (game.phase === 'DEAD' && game.deathTimer >= 0.08) {
        restartStage(game);
        syncHudNow();
        return;
      }
      if (game.phase === 'PLAYING') {
        e.currentTarget.setPointerCapture(e.pointerId);
        pointerAimRef.current.down = true;
      }
    },
    [mapPointerToWorld, syncHudNow],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const pt = mapPointerToWorld(e.clientX, e.clientY);
      pointerAimRef.current.x = pt.x;
      pointerAimRef.current.y = pt.y;
      pointerAimRef.current.down = false;
    },
    [mapPointerToWorld],
  );

  const handleStartStage = useCallback(
    (stageNum: number) => {
      const game = gameRef.current;
      if (!game) return;
      loadStage(game, stageNum, game.player.hero, 'PLAYING');
      modalOpenRef.current = false;
      setStageSelectOpen(false);
      syncHudNow();
    },
    [syncHudNow],
  );

  const handleChooseHero = useCallback(
    (hero: HeroId) => {
      const game = gameRef.current;
      if (!game) return;
      if (game.player.hero !== hero) {
        swapHero(game);
        soundRef.current?.playEvents(game.events);
        persistSave({ ...saveRef.current, preferredHero: hero });
        syncHudNow();
      }
    },
    [persistSave, syncHudNow],
  );

  const handleSwapButton = useCallback(() => {
    const game = gameRef.current;
    if (!game) return;
    swapHero(game);
    soundRef.current?.playEvents(game.events);
    persistSave({ ...saveRef.current, preferredHero: game.player.hero });
    syncHudNow();
  }, [persistSave, syncHudNow]);

  const handleRestartButton = useCallback(() => {
    const game = gameRef.current;
    if (!game) return;
    restartStage(game);
    syncHudNow();
  }, [syncHudNow]);

  const handleNextFromReplay = useCallback(() => {
    const game = gameRef.current;
    if (!game) return;
    advanceFromReplay(game);
    syncHudNow();
  }, [syncHudNow]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (soundRef.current) soundRef.current.muted = next;
      try {
        localStorage.setItem(SOUND_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const openStageSelect = useCallback(() => {
    modalOpenRef.current = true;
    pointerAimRef.current.down = false;
    setStageSelectOpen(true);
  }, []);

  const closeStageSelect = useCallback(() => {
    modalOpenRef.current = false;
    setStageSelectOpen(false);
  }, []);

  const activeHeroStats = HERO_STATS[hud.hero];
  const sRankCount = Object.values(save.stages).filter(
    (s) => s.bestRank === 'S',
  ).length;
  const clearedCount = Object.values(save.stages).filter(
    (s) => s.cleared,
  ).length;

  return (
    <main className="bs-root">
      <header className="bs-topbar">
        <div className="bs-group">
          <Link href="/" className="bs-back">
            ← Arcade
          </Link>
          <div className="bs-stage-meta">
            <span className="bs-act-tag">{hud.actName}</span>
            <span className="bs-stage-title">
              {String(hud.stageNumber).padStart(2, '0')} · {hud.stageName}
            </span>
          </div>
          <div
            className="bs-pips"
            aria-label={`Targets remaining: ${hud.enemyAliveFlags.filter(Boolean).length}`}
          >
            {hud.enemyAliveFlags.map((alive, idx) => (
              <span key={idx} className={`bs-pip${alive ? '' : ' is-dead'}`} />
            ))}
          </div>
        </div>

        <div className="bs-center-hud">
          <div className="bs-focus-wrap">
            <div className="bs-focus-label">
              <span>FOCUS</span>
              <span>{hud.focus}%</span>
            </div>
            <div className="bs-focus-track">
              <div
                className={`bs-focus-fill ${hud.hero}`}
                style={{ width: `${hud.focus}%` }}
              />
            </div>
          </div>

          <div className="bs-timer-box">
            <span className="bs-timer-val">{hud.simTime.toFixed(2)}s</span>
            <span className="bs-timer-par">S-PAR {hud.parS.toFixed(1)}s</span>
          </div>
        </div>

        <div className="bs-group">
          <button
            type="button"
            className={`bs-btn bs-hero-pill ${hud.hero}`}
            onClick={handleSwapButton}
            title="Swap Hero (Q or Tab)"
          >
            [Q] {activeHeroStats.name.toUpperCase()} ·{' '}
            {hud.hero === 'dora' ? 'KATANA' : 'TWIN-BLADE'}
          </button>
          <button
            type="button"
            className="bs-btn"
            onClick={handleRestartButton}
            title="Instant Restart (R)"
          >
            [R] Retry
          </button>
          <button type="button" className="bs-btn" onClick={openStageSelect}>
            Stages ({clearedCount}/15)
          </button>
          <button
            type="button"
            className="bs-btn"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? '🔇' : '🔊'}
          </button>
        </div>
      </header>

      <section className="bs-stage-wrap">
        <div className="bs-canvas-frame">
          <canvas
            ref={canvasRef}
            className="bs-canvas"
            width={WORLD_W}
            height={WORLD_H}
            onPointerMove={handlePointerMove}
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          />

          {hud.phase === 'PLAYING' && (
            <div className="bs-subtitle-toast">{hud.subtitle}</div>
          )}

          {hud.phase === 'TITLE' && (
            <div className="bs-overlay">
              <div className="bs-title-badge">
                GAME 126 · SYNTH-NOIR KATANA ACTION
              </div>
              <h1 className="bs-title">BULLET SLICE</h1>
              <p className="bs-tagline">
                One hit kills everything — including you. Bend time to 12%,
                shatter neon glass, parry enemy gunfire straight back, and watch
                every clear play back in full 1× real-time cinema speed.
              </p>

              <div className="bs-hero-cards">
                <button
                  type="button"
                  className={`bs-hero-card dora${hud.hero === 'dora' ? ' active' : ''}`}
                  onClick={() => handleChooseHero('dora')}
                >
                  <div className="bs-hero-card-name">
                    🌸 Dora · Rose-Silk Katana
                  </div>
                  <div className="bs-hero-card-desc">
                    Longest dash reach (340px) &amp; widest bullet-deflection
                    parry arc.
                  </div>
                </button>
                <button
                  type="button"
                  className={`bs-hero-card enzo${hud.hero === 'enzo' ? ' active' : ''}`}
                  onClick={() => handleChooseHero('enzo')}
                >
                  <div className="bs-hero-card-name">
                    ⚡ Enzo · Azure Twin-Blade
                  </div>
                  <div className="bs-hero-card-desc">
                    Dual-arc shockwave, rapid Focus recharge &amp; shatters
                    armored shields directly.
                  </div>
                </button>
              </div>

              <div className="bs-controls-strip">
                <span className="bs-key-chip">
                  <strong>WASD / Arrows</strong> Move
                </span>
                <span className="bs-key-chip">
                  <strong>Hold Click / Space / Shift</strong> 12% Slow-Mo Aim
                </span>
                <span className="bs-key-chip">
                  <strong>Release</strong> Dash-Slash &amp; Parry
                </span>
                <span className="bs-key-chip">
                  <strong>Q / Tab</strong> Swap Dora &amp; Enzo
                </span>
                <span className="bs-key-chip">
                  <strong>R</strong> 0.1s Instant Retry
                </span>
              </div>

              <div className="bs-cta-row">
                <button
                  type="button"
                  className="bs-cta-primary"
                  onClick={() => handleStartStage(hud.stageNumber)}
                >
                  Enter Room {String(hud.stageNumber).padStart(2, '0')}
                </button>
                <button
                  type="button"
                  className="bs-cta-secondary"
                  onClick={openStageSelect}
                >
                  Stage Select (15 Rooms)
                </button>
              </div>
            </div>
          )}

          {hud.phase === 'DEAD' && (
            <div className="bs-dead-banner">
              <h2 className="bs-dead-title">
                {hud.deathCause === 'laser'
                  ? 'LASER VAPORIZED'
                  : hud.deathCause === 'boss'
                    ? 'IRON-BEAK STRIKE'
                    : 'SLICED DOWN'}
              </h2>
              <p className="bs-dead-sub">
                Press <strong>[R]</strong> or click anywhere for instant retry
              </p>
              <button
                type="button"
                className="bs-cta-primary"
                onClick={handleRestartButton}
              >
                Retry Room [R]
              </button>
            </div>
          )}

          {hud.phase === 'REPLAY' && (
            <div className="bs-replay-bar">
              <button
                type="button"
                className="bs-cta-secondary"
                onClick={handleRestartButton}
              >
                Retry [R]
              </button>
              <button
                type="button"
                className="bs-cta-primary"
                onClick={handleNextFromReplay}
              >
                {hud.stageNumber < STAGES.length
                  ? `Next Room ${String(hud.stageNumber + 1).padStart(2, '0')} [Space]`
                  : 'Finish Run [Space]'}
              </button>
            </div>
          )}

          {hud.phase === 'VICTORY' && (
            <div className="bs-overlay">
              <div className="bs-title-badge">
                PENTHOUSE CLEARED · SAMURAI IRON-BEAK DEFEATED
              </div>
              <h1 className="bs-title">ROOFTOP LEGEND</h1>
              <p className="bs-tagline">
                Dora &amp; Enzo cut through all 15 neon rooms and broke
                Iron-Beak&apos;s syndicate before the rain even hit the ground.
              </p>

              <div className="bs-stats-grid">
                <div className="bs-stat-card">
                  <div className="bs-stat-val">{sRankCount}/15</div>
                  <div className="bs-stat-lbl">S-Ranks</div>
                </div>
                <div className="bs-stat-card">
                  <div className="bs-stat-val">{save.totalDeflects}</div>
                  <div className="bs-stat-lbl">Bullets Parried</div>
                </div>
                <div className="bs-stat-card">
                  <div className="bs-stat-val">{save.totalKills}</div>
                  <div className="bs-stat-lbl">Total Slices</div>
                </div>
              </div>

              <div className="bs-cta-row">
                <button
                  type="button"
                  className="bs-cta-primary"
                  onClick={() => handleStartStage(1)}
                >
                  Replay From Room 01
                </button>
                <button
                  type="button"
                  className="bs-cta-secondary"
                  onClick={openStageSelect}
                >
                  Hunt S-Ranks (Stage Select)
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {stageSelectOpen && (
        <dialog open className="bs-dialog" aria-label="Select Stage">
          <div className="bs-dialog-head">
            <h2 className="bs-dialog-title">Select Neon Room (15 Stages)</h2>
            <div className="bs-group">
              <button
                type="button"
                className="bs-btn"
                onClick={() => setPracticeAll((p) => !p)}
              >
                {practiceAll ? '✓ All Rooms Unlocked' : 'Unlock Practice'}
              </button>
              <button
                type="button"
                className="bs-btn"
                onClick={closeStageSelect}
              >
                Close [Esc]
              </button>
            </div>
          </div>

          {([1, 2, 3] as const).map((act) => {
            const actStages = STAGES.filter((s) => s.act === act);
            return (
              <div key={act} className="bs-act-section">
                <h3 className="bs-act-heading">{actStages[0].actName}</h3>
                <div className="bs-stage-grid">
                  {actStages.map((st) => {
                    const rec = save.stages[st.number];
                    const unlocked =
                      practiceAll || st.number <= save.unlockedStage;
                    return (
                      <button
                        key={st.number}
                        type="button"
                        disabled={!unlocked}
                        className={`bs-stage-cell${hud.stageNumber === st.number ? ' is-current' : ''}`}
                        onClick={() => handleStartStage(st.number)}
                      >
                        <div className="bs-cell-top">
                          <span>ROOM {String(st.number).padStart(2, '0')}</span>
                          {rec && (
                            <span className={`bs-rank-badge ${rec.bestRank}`}>
                              {rec.bestRank}
                            </span>
                          )}
                        </div>
                        <span className="bs-cell-name">{st.name}</span>
                        <span className="bs-cell-time">
                          {rec
                            ? `Best ${rec.bestTime.toFixed(2)}s`
                            : `S-Par ${st.parS.toFixed(1)}s`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </dialog>
      )}
    </main>
  );
}
