'use client';

import Link from 'next/link';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  BOARD_H,
  BOARD_W,
  DT,
  MAX_ANTE,
  MAX_RELICS,
  ORB_DEFS,
  ORB_ORDER,
  RELIC_DEFS,
  SAVE_KEY,
  buyShopOffer,
  cycleOrbType,
  enterEndlessMode,
  fireOrb,
  freshSave,
  newGame,
  parseSave,
  proceedFromShop,
  recordRunSave,
  rerollShop,
  selectOrbType,
  sellRelic,
  setAimToward,
  startRun,
  step,
  type GameState,
  type GourdFeverGame,
  type GourdFeverSave,
  type OrbTypeId,
  type RelicId,
  type ShopOffer,
} from '@/lib/gourd-fever-game';
import { GourdFeverScene } from '@/lib/gourd-fever-scene';
import { GourdFeverSound } from './sound';
import './gourd-fever.css';

const SOUND_KEY = 'gourd-fever-sound-v1';

interface HudSnapshot {
  state: GameState;
  paused: boolean;
  endless: boolean;
  ante: number;
  boardName: string;
  boardSubtitle: string;
  score: number;
  totalRunScore: number;
  targetScore: number;
  coins: number;
  orbsLeft: number;
  selectedOrb: OrbTypeId;
  orbCharges: Record<OrbTypeId, number>;
  shotChips: number;
  shotMult: number;
  lastShotChips: number;
  lastShotMult: number;
  lastShotTotal: number;
  bestShotTotal: number;
  feverRemaining: number;
  feverTotal: number;
  feverTimeActive: boolean;
  relics: RelicId[];
  lastTriggeredRelic: RelicId | null;
  shopOffers: ShopOffer[];
  rerollCost: number;
}

function makeHud(g: GourdFeverGame): HudSnapshot {
  return {
    state: g.state,
    paused: g.paused,
    endless: g.endless,
    ante: g.ante,
    boardName: g.boardName,
    boardSubtitle: g.boardSubtitle,
    score: g.score,
    totalRunScore: g.totalRunScore,
    targetScore: g.targetScore,
    coins: g.coins,
    orbsLeft: g.orbsLeft,
    selectedOrb: g.selectedOrb,
    orbCharges: { ...g.orbCharges },
    shotChips: g.shotChips,
    shotMult: g.shotMult,
    lastShotChips: g.lastShotChips,
    lastShotMult: g.lastShotMult,
    lastShotTotal: g.lastShotTotal,
    bestShotTotal: g.bestShotTotal,
    feverRemaining: g.feverRemaining,
    feverTotal: g.feverTotal,
    feverTimeActive: g.feverTimeActive,
    relics: [...g.relics],
    lastTriggeredRelic: g.lastTriggeredRelic,
    shopOffers: g.shopOffers.map((o) => ({ ...o })),
    rerollCost: g.rerollCost,
  };
}

function readSave(): GourdFeverSave {
  try {
    return parseSave(localStorage.getItem(SAVE_KEY)) ?? freshSave();
  } catch {
    return freshSave();
  }
}

function writeSave(s: GourdFeverSave): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  } catch {
    // ignore storage errors
  }
}

function ChinchillaPortrait({
  who,
  size = 54,
}: {
  who: 'dora' | 'enzo';
  size?: number;
}) {
  const isDora = who === 'dora';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={`gf-portrait gf-portrait-${who}`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`gf-bg-${who}`} cx="50%" cy="40%" r="55%">
          <stop offset="0%" stopColor={isDora ? '#7a2048' : '#2a2252'} />
          <stop offset="100%" stopColor="#1b091c" />
        </radialGradient>
        <radialGradient id={`gf-fur-${who}`} cx="38%" cy="35%" r="62%">
          <stop offset="0%" stopColor={isDora ? '#fffdf8' : '#d5dae4'} />
          <stop offset="65%" stopColor={isDora ? '#efe1ce' : '#83899a'} />
          <stop offset="100%" stopColor={isDora ? '#c2ab93' : '#4a4f5e'} />
        </radialGradient>
      </defs>
      <circle
        cx="32"
        cy="32"
        r="30"
        fill={`url(#gf-bg-${who})`}
        stroke="#e8b954"
        strokeWidth="2.5"
      />
      {/* Big velvety round chinchilla ears */}
      <ellipse
        cx="16"
        cy="20"
        rx="10"
        ry="12"
        transform="rotate(-22 16 20)"
        fill={isDora ? '#f4eadc' : '#73798a'}
        stroke="#2c1718"
        strokeWidth="1.8"
      />
      <ellipse
        cx="16"
        cy="21"
        rx="6"
        ry="7.5"
        transform="rotate(-22 16 21)"
        fill={isDora ? '#f7a6ba' : '#b797a8'}
      />
      <ellipse
        cx="48"
        cy="20"
        rx="10"
        ry="12"
        transform="rotate(22 48 20)"
        fill={isDora ? '#f4eadc' : '#73798a'}
        stroke="#2c1718"
        strokeWidth="1.8"
      />
      <ellipse
        cx="48"
        cy="21"
        rx="6"
        ry="7.5"
        transform="rotate(22 48 21)"
        fill={isDora ? '#f7a6ba' : '#b797a8'}
      />
      {/* Fluffy head */}
      <ellipse
        cx="32"
        cy="36"
        rx="20"
        ry="17"
        fill={`url(#gf-fur-${who})`}
        stroke="#2c1718"
        strokeWidth="2"
      />
      {/* Muzzle & rosy cheeks */}
      <ellipse
        cx="32"
        cy="42"
        rx="11"
        ry="7"
        fill={isDora ? '#fffaf3' : '#e6e8f0'}
      />
      <ellipse cx="21" cy="40" rx="4" ry="2.4" fill="rgba(255,126,162,0.45)" />
      <ellipse cx="43" cy="40" rx="4" ry="2.4" fill="rgba(255,126,162,0.45)" />
      <ellipse cx="32" cy="39.5" rx="3.2" ry="2.1" fill="#ec839e" />
      {/* Glossy eyes */}
      <circle cx="24.5" cy="34.5" r="3.4" fill="#180d18" />
      <circle cx="23.5" cy="33.3" r="1.3" fill="#ffffff" />
      <circle cx="39.5" cy="34.5" r="3.4" fill="#180d18" />
      <circle cx="38.5" cy="33.3" r="1.3" fill="#ffffff" />
      {isDora ? (
        <>
          {/* Dora's brass steampunk aviator goggles */}
          <line
            x1="15"
            y1="24"
            x2="49"
            y2="24"
            stroke="#73430e"
            strokeWidth="3"
          />
          <circle
            cx="24.5"
            cy="23.5"
            r="6.2"
            fill="#4de4ff"
            stroke="#f5cf72"
            strokeWidth="2.4"
          />
          <circle
            cx="39.5"
            cy="23.5"
            r="6.2"
            fill="#4de4ff"
            stroke="#f5cf72"
            strokeWidth="2.4"
          />
          <circle cx="22.8" cy="21.8" r="1.8" fill="rgba(255,255,255,0.8)" />
          <circle cx="37.8" cy="21.8" r="1.8" fill="rgba(255,255,255,0.8)" />
        </>
      ) : (
        <>
          {/* Enzo's brass monocle & ruby velvet bowtie */}
          <circle
            cx="39.5"
            cy="34.5"
            r="6"
            fill="rgba(125,249,255,0.22)"
            stroke="#ffd970"
            strokeWidth="2"
          />
          <polygon
            points="32,52 22,47 22,57"
            fill="#d92662"
            stroke="#ffd970"
            strokeWidth="1.2"
          />
          <polygon
            points="32,52 42,47 42,57"
            fill="#d92662"
            stroke="#ffd970"
            strokeWidth="1.2"
          />
          <circle cx="32" cy="52" r="2.6" fill="#ffd970" />
        </>
      )}
    </svg>
  );
}

export default function GourdFeverPage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<GourdFeverGame | null>(null);
  const sceneRef = useRef<GourdFeverScene | null>(null);
  const soundRef = useRef<GourdFeverSound | null>(null);
  const saveRef = useRef<GourdFeverSave>(freshSave());
  const recordedOutcomeRef = useRef<boolean>(false);

  const [hud, setHud] = useState<HudSnapshot>(() => makeHud(newGame(12701)));
  const [save, setSave] = useState<GourdFeverSave>(() => freshSave());
  const [muted, setMuted] = useState<boolean>(false);

  const syncHud = useCallback(() => {
    const g = gameRef.current;
    if (!g) return;
    setHud(makeHud(g));
  }, []);

  const persistOutcomeIfNeeded = useCallback((g: GourdFeverGame) => {
    if (recordedOutcomeRef.current) return;
    if (g.state === 'VICTORY' || g.state === 'RUN_OVER') {
      recordedOutcomeRef.current = true;
      const updated = recordRunSave(saveRef.current, g, g.state === 'VICTORY');
      saveRef.current = updated;
      writeSave(updated);
      setSave(updated);
    }
  }, []);

  useEffect(() => {
    const g = newGame(12701);
    const scene = new GourdFeverScene();
    const snd = new GourdFeverSound();
    gameRef.current = g;
    sceneRef.current = scene;
    soundRef.current = snd;

    const loadedSave = readSave();
    saveRef.current = loadedSave;

    let savedMute = false;
    try {
      savedMute = localStorage.getItem(SOUND_KEY) === 'muted';
      snd.muted = savedMute;
    } catch {
      // ignore
    }

    let rafId = 0;
    let lastTs = performance.now();
    let acc = 0;
    let hudTick = 0;
    let hydrated = false;

    const loop = (now: number) => {
      if (!hydrated) {
        hydrated = true;
        setSave(loadedSave);
        setMuted(savedMute);
        setHud(makeHud(g));
      }
      const elapsed = Math.min(0.08, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      acc += elapsed;

      let stepped = false;
      while (acc >= DT) {
        step(g, DT);
        acc -= DT;
        stepped = true;
        if (g.events.length > 0) {
          snd.playEvents(g.events);
        }
        persistOutcomeIfNeeded(g);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          scene.render(ctx, g);
        }
      }

      hudTick++;
      if (stepped && (hudTick % 3 === 0 || g.events.length > 0)) {
        setHud(makeHud(g));
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [persistOutcomeIfNeeded]);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const g = gameRef.current;
      if (!g) return;

      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        g.aimDir = 1;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        g.aimDir = -1;
      } else if (e.key === ' ' || e.key === 'Enter') {
        if (g.state === 'AIMING' && !g.paused) {
          e.preventDefault();
          fireOrb(g);
          soundRef.current?.playEvents(g.events);
          setHud(makeHud(g));
        }
      } else if (e.key === 'p' || e.key === 'P') {
        if (g.state === 'AIMING' || g.state === 'FIRING') {
          g.paused = !g.paused;
          setHud(makeHud(g));
        }
      } else if (e.key === 'q' || e.key === 'Q') {
        cycleOrbType(g, -1);
        soundRef.current?.playUiTick();
        setHud(makeHud(g));
      } else if (e.key === 'e' || e.key === 'E') {
        cycleOrbType(g, 1);
        soundRef.current?.playUiTick();
        setHud(makeHud(g));
      } else if (e.key >= '1' && e.key <= '6') {
        const idx = Number(e.key) - 1;
        const orbId = ORB_ORDER[idx];
        if (orbId && selectOrbType(g, orbId)) {
          soundRef.current?.playUiTick();
          setHud(makeHud(g));
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const g = gameRef.current;
      if (!g) return;
      if (
        e.key === 'ArrowLeft' ||
        e.key === 'a' ||
        e.key === 'A' ||
        e.key === 'ArrowRight' ||
        e.key === 'd' ||
        e.key === 'D'
      ) {
        g.aimDir = 0;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const pointerToBoard = (
    e: ReactPointerEvent<HTMLCanvasElement>,
  ): { x: number; y: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((e.clientX - rect.left) / rect.width) * BOARD_W,
      y: ((e.clientY - rect.top) / rect.height) * BOARD_H,
    };
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const g = gameRef.current;
    if (!g || g.state !== 'AIMING' || g.paused) return;
    const pt = pointerToBoard(e);
    if (pt) setAimToward(g, pt.x, pt.y);
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const g = gameRef.current;
    if (!g || g.state !== 'AIMING' || g.paused) return;
    const pt = pointerToBoard(e);
    if (pt) {
      setAimToward(g, pt.x, pt.y);
      fireOrb(g);
      soundRef.current?.playEvents(g.events);
      syncHud();
    }
  };

  const handleStartNewRun = () => {
    const g = gameRef.current;
    if (!g) return;
    recordedOutcomeRef.current = false;
    const seed = Math.floor(Date.now() % 1000000) || 12701;
    startRun(g, seed);
    soundRef.current?.playUiTick();
    syncHud();
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (soundRef.current) soundRef.current.muted = next;
    try {
      localStorage.setItem(SOUND_KEY, next ? 'muted' : 'on');
    } catch {
      // ignore
    }
  };

  const handleTogglePause = () => {
    const g = gameRef.current;
    if (!g) return;
    if (g.state === 'AIMING' || g.state === 'FIRING') {
      g.paused = !g.paused;
      syncHud();
    }
  };

  const handleSelectOrb = (id: OrbTypeId) => {
    const g = gameRef.current;
    if (!g) return;
    if (selectOrbType(g, id)) {
      soundRef.current?.playUiTick();
      syncHud();
    }
  };

  const handleBuyOffer = (idx: number) => {
    const g = gameRef.current;
    if (!g) return;
    if (buyShopOffer(g, idx)) {
      soundRef.current?.playEvents(g.events);
      syncHud();
    }
  };

  const handleSellRelic = (id: RelicId) => {
    const g = gameRef.current;
    if (!g) return;
    if (sellRelic(g, id)) {
      soundRef.current?.playUiTick();
      syncHud();
    }
  };

  const handleReroll = () => {
    const g = gameRef.current;
    if (!g) return;
    if (rerollShop(g)) {
      soundRef.current?.playEvents(g.events);
      syncHud();
    }
  };

  const handleProceedAnte = () => {
    const g = gameRef.current;
    if (!g) return;
    if (proceedFromShop(g)) {
      soundRef.current?.playUiTick();
      syncHud();
    }
  };

  const handleEnterEndless = () => {
    const g = gameRef.current;
    if (!g) return;
    recordedOutcomeRef.current = false;
    if (enterEndlessMode(g)) {
      soundRef.current?.playUiTick();
      syncHud();
    }
  };

  const progressPct = Math.min(
    100,
    hud.targetScore > 0 ? Math.round((hud.score / hud.targetScore) * 100) : 0,
  );
  const liveEstimate = Math.round(hud.shotChips * hud.shotMult);
  const activeOrbDef = ORB_DEFS[hud.selectedOrb];

  return (
    <main className="gf-root">
      <div className="gf-cabinet">
        {/* Left Balatro-Style Telemetry Panel */}
        <aside className="gf-panel" aria-label="Gourd Fever Telemetry">
          <div className="gf-topbar">
            <Link href="/" className="gf-back-link">
              ← Arcade
            </Link>
            <div className="gf-top-actions">
              <button
                type="button"
                className="gf-icon-btn"
                onClick={handleToggleMute}
              >
                {muted ? 'Sound Off' : 'Sound On'}
              </button>
              <button
                type="button"
                className="gf-icon-btn"
                onClick={handleTogglePause}
              >
                {hud.paused ? 'Resume' : 'Pause'}
              </button>
              <button
                type="button"
                className="gf-icon-btn"
                onClick={handleStartNewRun}
              >
                Restart
              </button>
            </div>
          </div>

          <section className="gf-ante-card">
            <div className="gf-ante-row">
              <span className="gf-ante-badge">
                {hud.endless
                  ? `Endless · Ante ${hud.ante}`
                  : `Ante ${hud.ante} / ${MAX_ANTE}`}
              </span>
              <span className="gf-fever-pill">
                Fever {hud.feverRemaining} / {hud.feverTotal}
              </span>
            </div>
            <h1 className="gf-board-title">{hud.boardName}</h1>
            <p className="gf-board-sub">{hud.boardSubtitle}</p>
          </section>

          <section className="gf-score-box">
            <div className="gf-score-labels">
              <span className="gf-score-val">{hud.score.toLocaleString()}</span>
              <span className="gf-score-target">
                Target {hud.targetScore.toLocaleString()}
              </span>
            </div>
            <div
              className="gf-progress-track"
              aria-label={`Score progress ${progressPct}%`}
            >
              <div
                className="gf-progress-fill"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </section>

          <section className="gf-formula-box">
            <div className="gf-formula-row">
              <div className="gf-plate gf-plate-chips">
                <span className="gf-plate-label">CHIPS</span>
                <span className="gf-plate-num">
                  {hud.shotChips.toLocaleString()}
                </span>
              </div>
              <span className="gf-formula-x">×</span>
              <div className="gf-plate gf-plate-mult">
                <span className="gf-plate-label">MULT</span>
                <span className="gf-plate-num">{hud.shotMult}</span>
              </div>
            </div>
            <div className="gf-formula-foot">
              <span>Shot: +{liveEstimate.toLocaleString()}</span>
              <span>Last: +{hud.lastShotTotal.toLocaleString()}</span>
            </div>
          </section>

          <div className="gf-meta-strip">
            <div className="gf-stat-pill">
              <span>Orbs</span>
              <strong>{hud.orbsLeft}</strong>
            </div>
            <div className="gf-stat-pill">
              <span>Coins</span>
              <strong>${hud.coins}</strong>
            </div>
          </div>

          <section>
            <div className="gf-section-head">
              <span>Specialty Orb Pouch</span>
              <span>Keys 1–6</span>
            </div>
            <div className="gf-orb-grid">
              {ORB_ORDER.map((id, idx) => {
                const def = ORB_DEFS[id];
                const charges = hud.orbCharges[id];
                const disabled = charges === 0 || hud.state !== 'AIMING';
                const active = hud.selectedOrb === id;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`gf-orb-btn${active ? ' active' : ''}`}
                    disabled={disabled}
                    onClick={() => handleSelectOrb(id)}
                    title={`${def.name} (${idx + 1}): ${def.description}`}
                  >
                    <span
                      className="gf-orb-dot"
                      style={{ background: def.color }}
                    />
                    <span className="gf-orb-name">{def.shortName}</span>
                    <span className="gf-orb-charges">
                      {charges < 0 ? '∞' : `×${charges}`}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="gf-orb-desc">
              <strong>{activeOrbDef.name}:</strong> {activeOrbDef.description}
            </p>
          </section>

          <section>
            <div className="gf-section-head">
              <span>Enzo’s Relic Shelf</span>
              <span>
                {hud.relics.length} / {MAX_RELICS}
              </span>
            </div>
            <div className="gf-relic-shelf">
              {Array.from({ length: MAX_RELICS }).map((_, idx) => {
                const relicId = hud.relics[idx];
                const def = relicId ? RELIC_DEFS[relicId] : null;
                const isTriggered =
                  relicId != null && hud.lastTriggeredRelic === relicId;
                return (
                  <div
                    key={idx}
                    className={`gf-relic-slot${def ? ' filled' : ''}${isTriggered ? ' triggered' : ''}`}
                    title={
                      def
                        ? `${def.name}: ${def.description}`
                        : 'Empty Relic Slot'
                    }
                  >
                    {def ? def.glyph : '·'}
                  </div>
                );
              })}
            </div>
            <div className="gf-relic-toast">
              {hud.lastTriggeredRelic
                ? `✦ ${RELIC_DEFS[hud.lastTriggeredRelic].name} triggered!`
                : 'Clear Fever Pegs or beat Target Score to reach the Vault.'}
            </div>
          </section>
        </aside>

        {/* Centerpiece Clockwork Canvas Cabinet */}
        <div className="gf-stage-wrap">
          <div className="gf-canvas-frame">
            <canvas
              ref={canvasRef}
              width={BOARD_W}
              height={BOARD_H}
              className="gf-canvas"
              onPointerMove={handlePointerMove}
              onPointerDown={handlePointerDown}
            />

            {/* Title Modal */}
            {hud.state === 'TITLE' && (
              <dialog open className="gf-dialog" aria-label="Gourd Fever Title">
                <div className="gf-title-hero">
                  <div className="gf-duo-portraits">
                    <ChinchillaPortrait who="dora" size={56} />
                    <ChinchillaPortrait who="enzo" size={56} />
                  </div>
                  <div>
                    <span className="gf-duo-kicker">
                      Dora &amp; Enzo’s Clockwork Cabinet
                    </span>
                    <h2>Gourd Fever</h2>
                  </div>
                </div>
                <p className="gf-dialog-sub">
                  Aim Dora’s brass chinchilla cannon across 10 spinning-gear
                  boards, catch Free Orbs in Enzo’s gliding cart, stack 18
                  Relics in Enzo’s Vault, and clear all Glowing Acorn Fever Pegs
                  for slow-mo <strong>FEVER TIME! ×3</strong>.
                </p>
                <div className="gf-legend-grid">
                  <div className="gf-legend-item">
                    <strong>Amber Acorn Fever Pegs</strong>
                    +50 Chips · Clear all for ×3 Fever Clear!
                  </div>
                  <div className="gf-legend-item">
                    <strong>Cyan ×2 Mult Pegs</strong>
                    Doubles live shot Multiplier!
                  </div>
                  <div className="gf-legend-item">
                    <strong>Paw-Coins &amp; Gears</strong>
                    Spend at Enzo’s Vault · Spinning +Mult cogs!
                  </div>
                  <div className="gf-legend-item">
                    <strong>Enzo’s Catch Cart</strong>
                    Catch orbs for +1 Free Orb &amp; +2 Mult!
                  </div>
                </div>
                <div className="gf-save-strip">
                  <div className="gf-save-cell">
                    <span>Best Score</span>
                    <strong>{save.bestScore.toLocaleString()}</strong>
                  </div>
                  <div className="gf-save-cell">
                    <span>Best Ante</span>
                    <strong>{save.bestAnte}</strong>
                  </div>
                  <div className="gf-save-cell">
                    <span>Runs Won</span>
                    <strong>{save.runsWon}</strong>
                  </div>
                </div>
                <button
                  type="button"
                  className="gf-primary-btn"
                  onClick={handleStartNewRun}
                >
                  Launch Run
                </button>
              </dialog>
            )}

            {/* Enzo's Relic Vault Shop Modal */}
            {hud.state === 'SHOP' && (
              <dialog
                open
                className="gf-dialog"
                aria-label="Enzo's Relic Vault Shop"
              >
                <div className="gf-shop-header">
                  <div className="gf-shop-keeper">
                    <ChinchillaPortrait who="enzo" size={50} />
                    <div>
                      <h2>Enzo’s Relic Vault</h2>
                      <p className="gf-dialog-sub" style={{ marginBottom: 0 }}>
                        Ante {hud.ante} Cleared! Pick rule-breaking Relics
                        before Ante {hud.ante + 1}.
                      </p>
                    </div>
                  </div>
                  <span className="gf-shop-coins">${hud.coins}</span>
                </div>

                <div className="gf-shop-grid">
                  {hud.shopOffers.map((offer, idx) => {
                    const def = RELIC_DEFS[offer.relicId];
                    const canBuy =
                      !offer.sold &&
                      hud.coins >= offer.cost &&
                      hud.relics.length < MAX_RELICS;
                    return (
                      <div
                        key={offer.relicId}
                        className={`gf-offer-card rarity-${def.rarity}`}
                      >
                        <div>
                          <div className="gf-offer-top">
                            <span className="gf-offer-glyph">{def.glyph}</span>
                            <span className="gf-rarity-tag">{def.rarity}</span>
                          </div>
                          <h3 className="gf-offer-name">{def.name}</h3>
                          <p className="gf-offer-desc">{def.description}</p>
                        </div>
                        <button
                          type="button"
                          className="gf-secondary-btn"
                          disabled={!canBuy}
                          onClick={() => handleBuyOffer(idx)}
                        >
                          {offer.sold
                            ? 'EQUIPPED'
                            : hud.relics.length >= MAX_RELICS
                              ? 'SLOTS FULL'
                              : `BUY · $${offer.cost}`}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {hud.relics.length > 0 && (
                  <div>
                    <div className="gf-section-head">
                      <span>Equipped Relics (click to sell for 50%)</span>
                      <span>
                        {hud.relics.length} / {MAX_RELICS}
                      </span>
                    </div>
                    <div className="gf-owned-row">
                      {hud.relics.map((rid) => {
                        const def = RELIC_DEFS[rid];
                        const refund = Math.max(2, Math.floor(def.cost / 2));
                        return (
                          <button
                            key={rid}
                            type="button"
                            className="gf-sell-chip"
                            onClick={() => handleSellRelic(rid)}
                            title={def.description}
                          >
                            {def.glyph} {def.name} (Sell +${refund})
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="gf-shop-actions">
                  <button
                    type="button"
                    className="gf-secondary-btn"
                    disabled={hud.coins < hud.rerollCost}
                    onClick={handleReroll}
                  >
                    Reroll · ${hud.rerollCost}
                  </button>
                  <button
                    type="button"
                    className="gf-primary-btn"
                    onClick={handleProceedAnte}
                  >
                    Start Ante {hud.ante + 1} →
                  </button>
                </div>
              </dialog>
            )}

            {/* Victory Modal after Ante 10 */}
            {hud.state === 'VICTORY' && (
              <dialog
                open
                className="gf-dialog"
                aria-label="Golden Gourd Trophy Victory"
              >
                <h2>Golden Gourd Trophy!</h2>
                <p className="gf-dialog-sub">
                  You conquered all 10 Clockwork Antes! Lift Dora &amp; Enzo’s
                  Golden Gourd Trophy or push your build into Endless Fever
                  Mode.
                </p>
                <div className="gf-save-strip">
                  <div className="gf-save-cell">
                    <span>Run Score</span>
                    <strong>{hud.totalRunScore.toLocaleString()}</strong>
                  </div>
                  <div className="gf-save-cell">
                    <span>Best Shot</span>
                    <strong>{hud.bestShotTotal.toLocaleString()}</strong>
                  </div>
                  <div className="gf-save-cell">
                    <span>Relics</span>
                    <strong>{hud.relics.length}</strong>
                  </div>
                </div>
                <div className="gf-shop-actions">
                  <button
                    type="button"
                    className="gf-secondary-btn"
                    onClick={handleStartNewRun}
                  >
                    New Run
                  </button>
                  <button
                    type="button"
                    className="gf-primary-btn"
                    onClick={handleEnterEndless}
                  >
                    Endless Fever ∞
                  </button>
                </div>
              </dialog>
            )}

            {/* Run Over Modal */}
            {hud.state === 'RUN_OVER' && (
              <dialog open className="gf-dialog" aria-label="Run Over">
                <h2>Clockwork Stalled!</h2>
                <p className="gf-dialog-sub">
                  Out of orbs on Ante {hud.ante} ({hud.boardName}). Score{' '}
                  {hud.score.toLocaleString()} /{' '}
                  {hud.targetScore.toLocaleString()}.
                </p>
                <div className="gf-save-strip">
                  <div className="gf-save-cell">
                    <span>Ante Reached</span>
                    <strong>{hud.ante}</strong>
                  </div>
                  <div className="gf-save-cell">
                    <span>Run Score</span>
                    <strong>{hud.totalRunScore.toLocaleString()}</strong>
                  </div>
                  <div className="gf-save-cell">
                    <span>Best Shot</span>
                    <strong>{hud.bestShotTotal.toLocaleString()}</strong>
                  </div>
                </div>
                <button
                  type="button"
                  className="gf-primary-btn"
                  onClick={handleStartNewRun}
                >
                  Try Again
                </button>
              </dialog>
            )}
          </div>

          <p className="gf-controls-hint">
            Move pointer or A/D to aim · Click or Space to launch · Keys 1–6 or
            Q/E to switch Specialty Orbs · P to pause
          </p>
        </div>
      </div>
    </main>
  );
}
