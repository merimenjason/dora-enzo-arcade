'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  GLASSWORKS_UPGRADES,
  GLASS_SHARDS,
  LENS_LIST,
  ROSE_EVOLUTIONS,
  SANCTUMS,
  SPECTRUM_META,
  activeRoseEvolutions,
  dailySanctumForDate,
  lensById,
  shardById,
} from '@/lib/prismkeep-data';
import {
  FIXED_DT,
  InputState,
  PrismkeepState,
  SAVE_KEY,
  WORLD_H,
  WORLD_W,
  buyGlassworksUpgrade,
  buyLensOrEquip,
  buyShopOffer,
  continueEndlessFromVictory,
  createGameState,
  leaveShop,
  parseSave,
  pickRoute,
  selectDraftShard,
  serializeSave,
  startNewRun,
  stepGame,
  useShrineRestore,
} from '@/lib/prismkeep-game';
import { PrismkeepRenderer } from '@/lib/prismkeep-scene';
import { PrismkeepAudio } from '@/lib/prismkeep-sound';
import './prismkeep.css';

interface HudSnap {
  phase: PrismkeepState['phase'];
  mode: PrismkeepState['mode'];
  paused: boolean;
  sanctumIndex: number;
  endlessLoop: number;
  chamberInSanctum: number;
  lens: PrismkeepState['lens'];
  hp: number;
  maxHp: number;
  ward: number;
  timeMeter: number;
  timeSlowActive: boolean;
  sliceCd: number;
  pulseCd: number;
  combo: number;
  runLumina: number;
  runScore: number;
  bankLumina: number;
  shards: string[];
  activeRoses: PrismkeepState['activeRoses'];
  draftChoices: PrismkeepState['draftChoices'];
  routeChoices: PrismkeepState['routeChoices'];
  shopOffers: PrismkeepState['shopOffers'];
  boss: { name: string; emblem: string; hp: number; maxHp: number; phase: 1 | 2; spriteIndex: number } | null;
  enemiesLeft: number;
  bannerText: string;
  bannerSubtext: string;
  bannerTimer: number;
  enzoLine: string;
  enzoLineTimer: number;
  unlockedLenses: string[];
  upgrades: PrismkeepState['save']['upgrades'];
  discoveredShards: string[];
  defeatedBosses: number[];
  secretsFoundTotal: number;
  bestScore: number;
  bestEndlessSanctum: number;
  dailyBest: number;
  enemiesDefeatedRun: number;
  secretsFoundRun: number;
  bestComboRun: number;
  mirrorBanksRun: number;
  dominoSlamsRun: number;
  muted: boolean;
}

function utcDateKey(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

function snapOf(s: PrismkeepState, dk: string): HudSnap {
  const boss = s.enemies.find((e) => e.alive && e.isBoss);
  return {
    phase: s.phase,
    mode: s.mode,
    paused: s.paused,
    sanctumIndex: s.sanctumIndex,
    endlessLoop: s.endlessLoop,
    chamberInSanctum: s.chamberInSanctum,
    lens: s.lens,
    hp: s.player.hp,
    maxHp: s.player.maxHp,
    ward: s.player.ward,
    timeMeter: s.player.timeMeter,
    timeSlowActive: s.player.timeSlowActive,
    sliceCd: s.player.sliceCd,
    pulseCd: s.player.pulseCd,
    combo: s.player.combo,
    runLumina: s.runLumina,
    runScore: s.runScore,
    bankLumina: s.save.bankLumina,
    shards: [...s.shards],
    activeRoses: [...s.activeRoses],
    draftChoices: [...s.draftChoices],
    routeChoices: [...s.routeChoices],
    shopOffers: s.shopOffers.map((o) => ({ ...o })),
    boss: boss
      ? {
          name: boss.name,
          emblem: s.sanctum.bossEmblem,
          hp: Math.max(0, boss.hp),
          maxHp: boss.maxHp,
          phase: boss.phase,
          spriteIndex: boss.spriteIndex,
        }
      : null,
    enemiesLeft: s.enemies.filter((e) => e.alive).length,
    bannerText: s.bannerText,
    bannerSubtext: s.bannerSubtext,
    bannerTimer: s.bannerTimer,
    enzoLine: s.enzoLine,
    enzoLineTimer: s.enzoLineTimer,
    unlockedLenses: [...s.save.unlockedLenses],
    upgrades: { ...s.save.upgrades },
    discoveredShards: [...s.save.discoveredShards],
    defeatedBosses: [...s.save.defeatedBosses],
    secretsFoundTotal: s.save.secretsFoundTotal,
    bestScore: s.save.bestScore,
    bestEndlessSanctum: s.save.bestEndlessSanctum,
    dailyBest: s.save.dailyBestScores[dk] ?? 0,
    enemiesDefeatedRun: s.enemiesDefeatedRun,
    secretsFoundRun: s.secretsFoundRun,
    bestComboRun: s.bestComboRun,
    mirrorBanksRun: s.mirrorBanksRun,
    dominoSlamsRun: s.dominoSlamsRun,
    muted: s.save.muted,
  };
}

export default function PrismkeepPage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<PrismkeepState | null>(null);
  const rendererRef = useRef<PrismkeepRenderer | null>(null);
  const audioRef = useRef<PrismkeepAudio | null>(null);

  const keysRef = useRef<Set<string>>(new Set());
  const pointerAimRef = useRef(false);
  const pointerWorldRef = useRef<{ x: number; y: number } | null>(null);
  const queuedSliceRef = useRef(false);
  const queuedPulseRef = useRef(false);
  const touchStickRef = useRef({ active: false, x: 0, y: 0, id: -1, cx: 0, cy: 0 });
  const touchAimRef = useRef(false);

  const [stickUi, setStickUi] = useState({ x: 0, y: 0 });
  const [workshopMsg, setWorkshopMsg] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [isTouch, setIsTouch] = useState(false);
  const [dateKey, setDateKey] = useState('2027-01-02');
  const dateKeyRef = useRef('2027-01-02');

  const [hud, setHud] = useState<HudSnap>(() => snapOf(createGameState(165165), '2027-01-02'));

  const persist = useCallback(() => {
    const s = stateRef.current;
    if (!s || typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(SAVE_KEY, serializeSave(s.save));
    } catch {
      // ignore quota errors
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
    (ph: PrismkeepState['phase']) => {
      unlockAudio();
      audioRef.current?.playUi(523.25);
      const s = stateRef.current;
      if (!s) return;
      s.phase = ph;
      s.paused = false;
      setWorkshopMsg(null);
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

  useEffect(() => {
    const dk = utcDateKey();
    dateKeyRef.current = dk;
    setDateKey(dk);

    const saved = parseSave(typeof window !== 'undefined' ? window.localStorage.getItem(SAVE_KEY) : null);
    const state = createGameState(165165, saved);
    stateRef.current = state;

    const audio = new PrismkeepAudio();
    audio.setMuted(saved.muted);
    audioRef.current = audio;

    setIsTouch(typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0));

    if (canvasRef.current) {
      canvasRef.current.width = WORLD_W;
      canvasRef.current.height = WORLD_H;
      rendererRef.current = new PrismkeepRenderer(canvasRef.current);
    }

    (window as unknown as Record<string, unknown>).__prismkeep = () => ({
      state,
      spritesLoaded: () => rendererRef.current?.allSpritesLoaded() ?? false,
      startRun: (opts?: { mode?: 'standard' | 'daily' | 'endless'; seed?: number }) => {
        startNewRun(state, { mode: opts?.mode ?? 'standard', seed: opts?.seed, dateKey: dateKeyRef.current });
        persist();
        syncHud();
      },
      openWorkshop: () => {
        state.phase = 'workshop';
        syncHud();
      },
      openGallery: () => {
        state.phase = 'gallery';
        syncHud();
      },
      step: (n = 1, inp?: Partial<InputState>) => {
        const input: InputState = {
          moveX: inp?.moveX ?? 0,
          moveY: inp?.moveY ?? 0,
          aimHold: inp?.aimHold ?? false,
          sliceRelease: inp?.sliceRelease ?? false,
          pulseTap: inp?.pulseTap ?? false,
          aimX: inp?.aimX ?? null,
          aimY: inp?.aimY ?? null,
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
      audio.unlock();
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (k === 'escape' || k === 'p') {
        if (state.phase === 'playing') {
          state.paused = !state.paused;
          syncHud();
        }
        return;
      }
      if (k === 'm') {
        state.save.muted = !state.save.muted;
        audio.setMuted(state.save.muted);
        persist();
        syncHud();
        return;
      }
      if (!keysRef.current.has(k) && k === ' ' && state.phase === 'playing') {
        queuedSliceRef.current = true;
      }
      if (!keysRef.current.has(k) && (k === 'e' || k === 'q') && state.phase === 'playing') {
        queuedPulseRef.current = true;
      }
      keysRef.current.add(k);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'shift' && state.phase === 'playing' && keysRef.current.has('shift')) {
        queuedSliceRef.current = true;
      }
      keysRef.current.delete(k);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let raf = 0;
    let lastTs = performance.now();
    let acc = 0;
    let hudTimer = 0;
    let prevPhase = state.phase;

    const loop = (ts: number) => {
      const rawDt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      acc += rawDt;

      const keys = keysRef.current;
      let mx = 0;
      let my = 0;
      if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
      if (keys.has('d') || keys.has('arrowright')) mx += 1;
      if (keys.has('w') || keys.has('arrowup')) my -= 1;
      if (keys.has('s') || keys.has('arrowdown')) my += 1;
      if (touchStickRef.current.active) {
        mx = touchStickRef.current.x;
        my = touchStickRef.current.y;
      }

      const aimHold = keys.has('shift') || pointerAimRef.current || touchAimRef.current;

      while (acc >= FIXED_DT) {
        const input: InputState = {
          moveX: mx,
          moveY: my,
          aimHold,
          sliceRelease: queuedSliceRef.current,
          pulseTap: queuedPulseRef.current,
          aimX: pointerWorldRef.current ? pointerWorldRef.current.x : null,
          aimY: pointerWorldRef.current ? pointerWorldRef.current.y : null,
        };
        queuedSliceRef.current = false;
        queuedPulseRef.current = false;
        stepGame(state, input, FIXED_DT);
        audio.update(state, FIXED_DT);
        acc -= FIXED_DT;
      }

      if (state.phase !== prevPhase) {
        prevPhase = state.phase;
        persist();
        syncHud();
      }

      rendererRef.current?.render(state, rawDt);

      hudTimer += rawDt;
      if (hudTimer >= 0.065) {
        hudTimer = 0;
        syncHud();
      }
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('visibilitychange', onVisibility);
      audio.dispose();
    };
  }, [persist, syncHud]);

  const toWorld = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * WORLD_W,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * WORLD_H,
    };
  };

  const onCanvasDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    unlockAudio();
    pointerWorldRef.current = toWorld(e);
    if (e.button === 2) {
      queuedPulseRef.current = true;
      return;
    }
    pointerAimRef.current = true;
  };

  const onCanvasMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointerWorldRef.current = toWorld(e);
  };

  const onCanvasUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 2 && pointerAimRef.current) {
      pointerAimRef.current = false;
      queuedSliceRef.current = true;
    }
  };

  const onStickStart = (e: React.PointerEvent<HTMLDivElement>) => {
    unlockAudio();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    touchStickRef.current = { active: true, x: 0, y: 0, id: e.pointerId, cx: rect.left + rect.width / 2, cy: rect.top + rect.height / 2 };
  };

  const onStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!touchStickRef.current.active || e.pointerId !== touchStickRef.current.id) return;
    const maxR = 40;
    const dx = e.clientX - touchStickRef.current.cx;
    const dy = e.clientY - touchStickRef.current.cy;
    const d = Math.hypot(dx, dy);
    const c = Math.min(maxR, d);
    const nx = d > 1 ? (dx / d) * (c / maxR) : 0;
    const ny = d > 1 ? (dy / d) * (c / maxR) : 0;
    touchStickRef.current.x = nx;
    touchStickRef.current.y = ny;
    setStickUi({ x: nx * maxR, y: ny * maxR });
  };

  const onStickEnd = () => {
    touchStickRef.current.active = false;
    touchStickRef.current.x = 0;
    touchStickRef.current.y = 0;
    setStickUi({ x: 0, y: 0 });
  };

  const sanctum = SANCTUMS[hud.sanctumIndex] ?? SANCTUMS[0];
  const dailyInfo = dailySanctumForDate(dateKey);
  const dailyLens = lensById(dailyInfo.lens);
  const dailyBonus = shardById(dailyInfo.bonusShardId);

  const previewRoseForShard = (shardId: string) => {
    const before = new Set(hud.activeRoses.map((r) => r.id));
    const after = activeRoseEvolutions([...hud.shards, shardId]);
    return after.find((r) => !before.has(r.id)) ?? null;
  };

  return (
    <main className="pk-root" data-ready={ready ? 'true' : 'false'}>
      <canvas
        ref={canvasRef}
        className="pk-canvas"
        onPointerDown={onCanvasDown}
        onPointerMove={onCanvasMove}
        onPointerUp={onCanvasUp}
        onPointerLeave={() => {
          pointerAimRef.current = false;
        }}
        onContextMenu={(e) => e.preventDefault()}
      />

      {/* Persistent Top Chrome (z-index 30) */}
      <div className="pk-chrome">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <header className="pk-topbar">
            <div className="pk-row pk-interactive">
              <Link href="/" className="pk-btn pk-btn-ghost">
                ← Arcade
              </Link>
              {hud.phase !== 'title' && (
                <button type="button" className="pk-btn pk-btn-ghost" onClick={() => openPhase('title')}>
                  Title
                </button>
              )}
              {hud.phase === 'playing' && (
                <button type="button" className="pk-btn pk-btn-ghost" onClick={togglePause}>
                  {hud.paused ? 'Resume' : 'Pause'}
                </button>
              )}
            </div>

            <div className="pk-row pk-interactive">
              <span className="pk-badge pk-badge-emerald">
                💠 {hud.phase === 'playing' || hud.phase === 'shop' || hud.phase === 'route' || hud.phase === 'draft' ? `${hud.runLumina} Run` : `${hud.bankLumina} Bank`} Lumina
              </span>
              <span className="pk-badge">★ Score {hud.phase === 'title' ? hud.bestScore : hud.runScore}</span>
              <button type="button" className="pk-btn pk-btn-ghost" onClick={toggleMute} aria-label="Toggle Sound">
                {hud.muted ? '🔇 Muted' : '🔊 Sound'}
              </button>
            </div>
          </header>

          {/* LIVE GAMEPLAY HUD */}
          {hud.phase === 'playing' && (
            <div className="pk-hud-row">
              <div className="pk-hud-card">
                <div className="pk-hearts">
                  {Array.from({ length: hud.maxHp }).map((_, i) => (
                    <span key={i}>{i < hud.hp ? '❤️' : '🖤'}</span>
                  ))}
                  {Array.from({ length: hud.ward }).map((_, i) => (
                    <span key={`w-${i}`}>🛡️</span>
                  ))}
                </div>
                <div className="pk-bar-track" title="Clockwork Time-Still Reserve">
                  <div className="pk-bar-time" style={{ width: `${Math.round(hud.timeMeter * 100)}%` }} />
                </div>
                <div className="pk-row" style={{ marginTop: 6 }}>
                  <span className={`pk-pill-mini ${hud.sliceCd <= 0.05 ? 'hot' : ''}`}>
                    {hud.timeSlowActive ? 'RELEASE · PRISM-SLICE!' : hud.sliceCd <= 0.05 ? 'CLICK/SPACE · SLICE' : `SLICE ${hud.sliceCd.toFixed(1)}s`}
                  </span>
                  <span className={`pk-pill-mini ${hud.pulseCd <= 0.05 ? 'hot' : ''}`}>
                    {hud.pulseCd <= 0.05 ? 'E / R-CLICK · ASTROLABE' : `PULSE ${hud.pulseCd.toFixed(1)}s`}
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                <div className="pk-row">
                  <span className="pk-badge">
                    Sanctum {hud.endlessLoop * 4 + hud.sanctumIndex + 1} · {sanctum.name} ({hud.chamberInSanctum}/4)
                  </span>
                  {hud.combo >= 2 && <span className="pk-rose-chip">✦ ×{hud.combo} COMBO</span>}
                </div>

                {hud.boss && (
                  <div className="pk-hud-card" style={{ width: 'min(440px, 92%)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '0.88rem' }}>
                      <span>
                        👑 {hud.boss.name} {hud.boss.emblem} {hud.boss.phase === 2 ? '⚡ PHASE II' : ''}
                      </span>
                      <span>
                        {hud.boss.hp} / {hud.boss.maxHp}
                      </span>
                    </div>
                    <div className="pk-bar-track" style={{ height: 12 }}>
                      <div className="pk-bar-boss" style={{ width: `${Math.round((hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100)}%` }} />
                    </div>
                  </div>
                )}

                {hud.bannerTimer > 0 && hud.bannerText && (
                  <div className="pk-banner">
                    <div className="pk-banner-title">{hud.bannerText}</div>
                    {hud.bannerSubtext && <div className="pk-banner-sub">{hud.bannerSubtext}</div>}
                  </div>
                )}
              </div>

              <div className="pk-hud-card" style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#ffe394' }}>
                  {hud.boss ? 'Archon Sanctum · Bank Off Mirrors!' : `${hud.enemiesLeft} Sentinels Remaining`}
                </div>
                <div className="pk-row" style={{ justifyContent: 'flex-end', marginTop: 6 }}>
                  {hud.activeRoses.map((r) => (
                    <span key={r.id} className="pk-rose-chip" title={r.desc}>
                      {r.icon} {r.name}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Dock: Glass Shards & Enzo Commentary */}
        {hud.phase === 'playing' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <div className="pk-shard-tray">
                {hud.shards.map((id) => {
                  const s = shardById(id);
                  if (!s) return null;
                  return (
                    <span key={id} className="pk-shard-chip" title={`${s.name}: ${s.shortDesc}`}>
                      {s.icon} {s.name}
                    </span>
                  );
                })}
              </div>
              {hud.enzoLineTimer > 0 && hud.enzoLine && (
                <div className="pk-hud-card" style={{ maxWidth: 440, fontSize: '0.82rem', color: '#fff3d6' }}>
                  <strong style={{ color: '#62f5be' }}>Enzo:</strong> {hud.enzoLine}
                </div>
              )}
            </div>

            {isTouch && (
              <div className="pk-touch-bar pk-interactive">
                <div
                  className="pk-stick"
                  onPointerDown={onStickStart}
                  onPointerMove={onStickMove}
                  onPointerUp={onStickEnd}
                  onPointerCancel={onStickEnd}
                >
                  <div className="pk-stick-knob" style={{ transform: `translate(${stickUi.x}px, ${stickUi.y}px)` }} />
                </div>
                <div className="pk-row">
                  <button
                    type="button"
                    className="pk-touch-btn pulse"
                    onPointerDown={() => {
                      unlockAudio();
                      queuedPulseRef.current = true;
                    }}
                  >
                    MIRROR
                  </button>
                  <button
                    type="button"
                    className="pk-touch-btn"
                    onPointerDown={() => {
                      unlockAudio();
                      touchAimRef.current = true;
                    }}
                    onPointerUp={() => {
                      touchAimRef.current = false;
                      queuedSliceRef.current = true;
                    }}
                    onPointerLeave={() => {
                      touchAimRef.current = false;
                    }}
                  >
                    SLICE
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* TITLE SCREEN */}
      {hud.phase === 'title' && (
        <div className="pk-overlay">
          <div className="pk-title-card">
            <div className="pk-title-art-wrap">
              <img src="/art/prismkeep/title.webp" alt="Prismkeep Art-Nouveau stained-glass cathedral adventure" className="pk-title-art" />
            </div>
            <div className="pk-title-body">
              <div>
                <div className="pk-eyebrow">Game 165 · Stained-Glass Time-Slice Ricochet Roguelite</div>
                <h1 className="pk-h1">Prismkeep</h1>
                <p className="pk-copy">
                  Slow the cathedral clockwork to a gilded standstill, line up multi-bounce geometric Prism-Slices off
                  Brass Mirror Pillars, and release to flash through sentinels, shatter domino chains, and topple four
                  colossal Art-Nouveau Archons. Combine 24 Glass Shards into 6 Rose-Window Evolutions.
                </p>
              </div>

              <div style={{ display: 'grid', gap: 9 }}>
                <button type="button" className="pk-btn pk-btn-prism" onClick={startStandard}>
                  💠 Enter Sanctum ({lensById(hud.lens).name})
                </button>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9 }}>
                  <button
                    type="button"
                    className="pk-btn pk-btn-gold"
                    style={{ whiteSpace: 'nowrap', fontSize: '0.88rem' }}
                    onClick={() => openPhase('workshop')}
                  >
                    🪟 Glassworks · {hud.bankLumina} 💠
                  </button>
                  <button
                    type="button"
                    className="pk-btn"
                    style={{ whiteSpace: 'nowrap', fontSize: '0.88rem' }}
                    onClick={() => openPhase('gallery')}
                  >
                    📖 Rose Gallery ({hud.discoveredShards.length}/24)
                  </button>
                </div>
                <button type="button" className="pk-btn pk-btn-ghost" onClick={startDaily}>
                  ☀️ Daily Seeded Sanctum · {dailyLens.name} + {dailyBonus?.name}{' '}
                  {hud.dailyBest > 0 ? `(Best ${hud.dailyBest})` : ''}
                </button>
              </div>

              <div className="pk-hud-card" style={{ fontSize: '0.78rem', color: '#dcd2c8' }}>
                <strong>Controls:</strong> Move <code>WASD</code> / Arrows · Hold Left-Click or <code>Shift</code> for{' '}
                <strong>Time-Still Aim</strong> &amp; Release (or <code>Space</code>) to <strong>Prism-Slice</strong> ·{' '}
                <code>E</code> / Right-Click for Enzo’s Astrolabe Mirror Web · Pause <code>P</code>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* THE GLASSWORKS WORKSHOP (4 LENSES + 4 PERMANENT UPGRADES) */}
      {hud.phase === 'workshop' && (
        <div className="pk-overlay">
          <div className="pk-panel">
            <div className="pk-panel-head">
              <div>
                <div className="pk-eyebrow">Persistent Cathedral Glazier · Banked Lumina: {hud.bankLumina} 💠</div>
                <h2 style={{ margin: '2px 0 0', fontSize: '1.5rem' }}>The Glassworks</h2>
              </div>
              <div className="pk-row">
                <button type="button" className="pk-btn pk-btn-prism" onClick={startStandard}>
                  💠 Enter Sanctum →
                </button>
                <button type="button" className="pk-btn pk-btn-ghost" onClick={() => openPhase('title')}>
                  Back
                </button>
              </div>
            </div>

            {workshopMsg && <div style={{ color: '#ff96a6', marginBottom: 10, fontFamily: 'system-ui, sans-serif' }}>{workshopMsg}</div>}

            <div className="pk-eyebrow" style={{ marginBottom: 8 }}>Playable Prism Lenses</div>
            <div className="pk-grid-2" style={{ marginBottom: 18 }}>
              {LENS_LIST.map((ln) => {
                const owned = hud.unlockedLenses.includes(ln.id);
                const selected = hud.lens === ln.id;
                return (
                  <button
                    key={ln.id}
                    type="button"
                    className={`pk-card ${selected ? 'active' : ''}`}
                    onClick={() => {
                      const s = stateRef.current;
                      if (!s) return;
                      const res = buyLensOrEquip(s, ln.id);
                      if (res.ok) {
                        audioRef.current?.playUi(783.99);
                        setWorkshopMsg(null);
                        persist();
                      } else {
                        setWorkshopMsg(res.reason ?? 'Locked');
                      }
                      syncHud();
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, fontWeight: 800 }}>
                      <span>
                        {ln.emblem} {ln.name} · <em style={{ color: '#f2cc80' }}>{ln.title}</em>
                      </span>
                      <span style={{ color: '#9effdc', fontFamily: 'system-ui, sans-serif', fontSize: '0.82rem', whiteSpace: 'nowrap', flexShrink: 0 }}>
                        {selected ? 'SELECTED' : owned ? 'SELECT' : `${ln.cost} 💠`}
                      </span>
                    </div>
                    <div className="pk-copy" style={{ fontSize: '0.82rem' }}>{ln.desc}</div>
                    <div style={{ fontSize: '0.76rem', color: '#ffe58f', fontFamily: 'system-ui, sans-serif' }}>
                      HP {ln.maxHp} · {ln.maxBounces} Mirror Banks · Time-Still {Math.round(ln.timeReserve * 100)}%
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="pk-eyebrow" style={{ marginBottom: 8 }}>Permanent Glassworks Upgrades</div>
            <div className="pk-grid-2">
              {GLASSWORKS_UPGRADES.map((up) => {
                const rank = hud.upgrades[up.id];
                const maxed = rank >= up.maxRank;
                const cost = up.baseCost + rank * up.stepCost;
                return (
                  <button
                    key={up.id}
                    type="button"
                    className="pk-card"
                    disabled={maxed}
                    onClick={() => {
                      const s = stateRef.current;
                      if (!s) return;
                      const res = buyGlassworksUpgrade(s, up.id);
                      if (res.ok) {
                        audioRef.current?.playUi(880);
                        setWorkshopMsg(null);
                        persist();
                      } else {
                        setWorkshopMsg(res.reason ?? 'Cannot upgrade');
                      }
                      syncHud();
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, fontWeight: 800 }}>
                      <span>
                        {up.name} (Lv {rank}/{up.maxRank})
                      </span>
                      <span style={{ color: '#9effdc', fontFamily: 'system-ui, sans-serif', fontSize: '0.82rem', whiteSpace: 'nowrap', flexShrink: 0 }}>
                        {maxed ? 'MAXED' : `${cost} 💠`}
                      </span>
                    </div>
                    <div className="pk-copy" style={{ fontSize: '0.82rem' }}>{up.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* STAINED-GLASS SHARD DRAFT / ROSE ALTAR */}
      {(hud.phase === 'draft' || hud.phase === 'shrine') && (
        <div className="pk-overlay">
          <div className="pk-panel">
            <div className="pk-panel-head">
              <div>
                <div className="pk-eyebrow">
                  {hud.phase === 'shrine' ? 'Rose-Window Altar · Free Blessing' : `${sanctum.name} · Glass Shard Draft`}
                </div>
                <h2 style={{ margin: '2px 0 0', fontSize: '1.5rem' }}>
                  {hud.phase === 'shrine' ? 'Claim a Glass Shard or Restore Full Vessel' : 'Set 1 Stained-Glass Shard'}
                </h2>
              </div>
              {hud.phase === 'shrine' && (
                <button
                  type="button"
                  className="pk-btn pk-btn-gold"
                  onClick={() => {
                    const s = stateRef.current;
                    if (!s) return;
                    audioRef.current?.playUi(783.99);
                    useShrineRestore(s);
                    persist();
                    syncHud();
                  }}
                >
                  ❤️ Restore Full HP + 1 Ward
                </button>
              )}
            </div>

            <div className="pk-grid-3">
              {hud.draftChoices.map((sh) => {
                const sp = SPECTRUM_META[sh.spectrum];
                const newRose = previewRoseForShard(sh.id);
                return (
                  <button
                    key={sh.id}
                    type="button"
                    className="pk-card"
                    onClick={() => {
                      const s = stateRef.current;
                      if (!s) return;
                      audioRef.current?.playUi(880);
                      selectDraftShard(s, sh.id);
                      persist();
                      syncHud();
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '1.4rem' }}>{sh.icon}</span>
                      <span className="pk-pill-mini" style={{ borderColor: sp.color, color: sp.color }}>
                        {sp.icon} {sp.label} · {sh.rarity.toUpperCase()}
                      </span>
                    </div>
                    <div style={{ fontWeight: 800, fontSize: '1.08rem' }}>{sh.name}</div>
                    <div className="pk-copy" style={{ fontSize: '0.84rem' }}>{sh.shortDesc}</div>
                    <div style={{ fontSize: '0.78rem', color: '#c4b8cc', fontFamily: 'system-ui, sans-serif' }}>{sh.detail}</div>
                    {newRose && (
                      <div className="pk-card-rose-hint">
                        {newRose.icon} AWAKENS ROSE-WINDOW: {newRose.name} {newRose.emblem}!
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* BRANCHING SANCTUM ROUTE MAP */}
      {hud.phase === 'route' && (
        <div className="pk-overlay">
          <div className="pk-panel" style={{ maxWidth: 740 }}>
            <div className="pk-panel-head">
              <div>
                <div className="pk-eyebrow">
                  {sanctum.name} · Chamber {hud.chamberInSanctum + 1} of 4
                </div>
                <h2 style={{ margin: '2px 0 0', fontSize: '1.5rem' }}>Choose Your Next Cloister</h2>
              </div>
            </div>
            <div className="pk-grid-2">
              {hud.routeChoices.map((rc, idx) => (
                <button
                  key={`${rc.kind}-${idx}`}
                  type="button"
                  className="pk-card"
                  onClick={() => {
                    const s = stateRef.current;
                    if (!s) return;
                    audioRef.current?.playUi(659.25);
                    pickRoute(s, idx);
                    syncHud();
                  }}
                >
                  <div style={{ fontSize: '1.6rem' }}>{rc.icon}</div>
                  <div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{rc.title}</div>
                  <div className="pk-copy" style={{ fontSize: '0.85rem' }}>{rc.desc}</div>
                  <div style={{ color: '#9effdc', fontFamily: 'system-ui, sans-serif', fontSize: '0.8rem', fontWeight: 700, marginTop: 'auto' }}>
                    {rc.rewardHint} →
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ENZO'S GLAZIER CART (SHOP) */}
      {hud.phase === 'shop' && (
        <div className="pk-overlay">
          <div className="pk-panel">
            <div className="pk-panel-head">
              <div>
                <div className="pk-eyebrow">Enzo’s Glazier Cart · Run Lumina: {hud.runLumina} 💠</div>
                <h2 style={{ margin: '2px 0 0', fontSize: '1.5rem' }}>Polish Your Spectrum</h2>
              </div>
              <button
                type="button"
                className="pk-btn pk-btn-prism"
                onClick={() => {
                  const s = stateRef.current;
                  if (!s) return;
                  audioRef.current?.playUi(587.33);
                  leaveShop(s);
                  syncHud();
                }}
              >
                Continue Ascent →
              </button>
            </div>
            <div className="pk-grid-3">
              {hud.shopOffers.map((o) => {
                const roseHint = o.shardId ? previewRoseForShard(o.shardId) : null;
                return (
                  <button
                    key={o.id}
                    type="button"
                    className="pk-card"
                    disabled={o.bought || hud.runLumina < o.price}
                    onClick={() => {
                      const s = stateRef.current;
                      if (!s) return;
                      if (buyShopOffer(s, o.id)) {
                        audioRef.current?.playUi(880);
                        persist();
                        syncHud();
                      }
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, fontWeight: 800 }}>
                      <span>
                        {o.icon} {o.name}
                      </span>
                      <span style={{ color: '#9effdc', fontFamily: 'system-ui, sans-serif', whiteSpace: 'nowrap', flexShrink: 0 }}>
                        {o.bought ? 'SOLD' : `${o.price} 💠`}
                      </span>
                    </div>
                    <div className="pk-copy" style={{ fontSize: '0.82rem' }}>{o.desc}</div>
                    {roseHint && !o.bought && (
                      <div className="pk-card-rose-hint">
                        {roseHint.icon} AWAKENS ROSE: {roseHint.name}!
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ROSE GALLERY (4 PAINTED ARCHONS + 6 ROSE-WINDOW EVOLUTIONS + 24 SHARDS) */}
      {hud.phase === 'gallery' && (
        <div className="pk-overlay">
          <div className="pk-panel">
            <div className="pk-panel-head">
              <div>
                <div className="pk-eyebrow">
                  Illuminated Cathedral Codex · Best Score {hud.bestScore} · Reliquaries {hud.secretsFoundTotal}
                </div>
                <h2 style={{ margin: '2px 0 0', fontSize: '1.5rem' }}>Dora &amp; Enzo’s Rose Gallery</h2>
              </div>
              <button type="button" className="pk-btn pk-btn-ghost" onClick={() => openPhase('title')}>
                Back
              </button>
            </div>

            <div className="pk-eyebrow" style={{ marginBottom: 8 }}>Four Cathedral Archons ({hud.defeatedBosses.length}/4 Shattered)</div>
            <div className="pk-grid-2" style={{ marginBottom: 16 }}>
              {SANCTUMS.map((sn) => {
                const beaten = hud.defeatedBosses.includes(sn.index);
                return (
                  <div key={sn.id} className="pk-card" style={{ cursor: 'default', flexDirection: 'row', alignItems: 'center' }}>
                    <img
                      src={`/art/prismkeep/boss-${sn.bossSpriteIndex}.webp`}
                      alt={sn.bossName}
                      style={{ width: 84, height: 84, objectFit: 'contain', background: 'rgba(255,244,218,0.1)', borderRadius: 12, padding: 4 }}
                    />
                    <div>
                      <div style={{ fontWeight: 800, color: '#ffe388' }}>
                        {sn.bossName} {beaten ? '✓' : ''}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#62f5be', fontFamily: 'system-ui, sans-serif' }}>
                        {sn.bossEmblem} · {sn.name}
                      </div>
                      <div className="pk-copy" style={{ fontSize: '0.78rem', marginTop: 4 }}>{sn.bossTitle}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pk-eyebrow" style={{ marginBottom: 8 }}>6 Rose-Window Evolutions</div>
            <div className="pk-grid-3" style={{ marginBottom: 16 }}>
              {ROSE_EVOLUTIONS.map((r) => (
                <div key={r.id} className="pk-card" style={{ cursor: 'default' }}>
                  <div style={{ fontWeight: 800, color: '#ffe58f' }}>
                    {r.icon} {r.name} {r.emblem}
                  </div>
                  <div className="pk-copy" style={{ fontSize: '0.78rem' }}>{r.desc}</div>
                </div>
              ))}
            </div>

            <div className="pk-eyebrow" style={{ marginBottom: 8 }}>24 Stained-Glass Shards ({hud.discoveredShards.length}/24 Discovered)</div>
            <div className="pk-grid-3">
              {GLASS_SHARDS.map((sh) => {
                const seen = hud.discoveredShards.includes(sh.id);
                const sp = SPECTRUM_META[sh.spectrum];
                return (
                  <div key={sh.id} className="pk-card" style={{ cursor: 'default', opacity: seen ? 1 : 0.55 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, gap: 6 }}>
                      <span>
                        {sh.icon} {sh.name}
                      </span>
                      <span style={{ color: sp.color, fontSize: '0.72rem', fontFamily: 'system-ui, sans-serif', whiteSpace: 'nowrap' }}>
                        {sp.label}
                      </span>
                    </div>
                    <div className="pk-copy" style={{ fontSize: '0.76rem' }}>{sh.shortDesc}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* VICTORY / DEFEAT RUN SUMMARY */}
      {(hud.phase === 'victory' || hud.phase === 'defeat') && (
        <div className="pk-overlay">
          <div className="pk-panel" style={{ maxWidth: 640 }}>
            <div className="pk-eyebrow">
              {hud.phase === 'victory'
                ? 'THE ASTROLABE BOWS IN RAINBOW LIGHT · PRISMKEEP CLAIMED!'
                : `RUN ENDED · SANCTUM ${hud.endlessLoop * 4 + hud.sanctumIndex + 1}`}
            </div>
            <h2 style={{ margin: '4px 0 12px', fontSize: '1.75rem', color: '#ffe388' }}>
              {hud.phase === 'victory' ? '👑 Radiance Across the Prismkeep!' : 'Vessel Cracked — Return to Glassworks'}
            </h2>
            <p className="pk-copy" style={{ marginBottom: 14 }}>
              {hud.phase === 'victory'
                ? 'Dora and Enzo shattered Sol-Astrum’s zodiac crown! Push onward into Endless Observatory or forge new Lenses in the Glassworks.'
                : 'Every prism bank refines your craft. Spend your banked Lumina at the Glassworks to unlock new Lenses and upgrades!'}
            </p>

            <div className="pk-grid-3" style={{ marginBottom: 16 }}>
              <div className="pk-hud-card" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#ffe388' }}>{hud.runScore}</div>
                <div style={{ fontSize: '0.72rem', color: '#d8cee0' }}>RUN SCORE</div>
              </div>
              <div className="pk-hud-card" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#62f5be' }}>
                  {hud.mirrorBanksRun} / {hud.dominoSlamsRun}
                </div>
                <div style={{ fontSize: '0.72rem', color: '#d8cee0' }}>MIRROR BANKS / DOMINOS</div>
              </div>
              <div className="pk-hud-card" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#c48aff' }}>
                  ×{hud.bestComboRun} / {hud.enemiesDefeatedRun}
                </div>
                <div style={{ fontSize: '0.72rem', color: '#d8cee0' }}>BEST COMBO / FOES</div>
              </div>
            </div>

            <div className="pk-row" style={{ justifyContent: 'space-between' }}>
              <div className="pk-row">
                <button type="button" className="pk-btn pk-btn-gold" onClick={() => openPhase('workshop')}>
                  🪟 Glassworks ({hud.bankLumina} 💠)
                </button>
                <button type="button" className="pk-btn" onClick={startStandard}>
                  💠 New Sanctum
                </button>
              </div>
              {hud.phase === 'victory' && (
                <button
                  type="button"
                  className="pk-btn pk-btn-prism"
                  onClick={() => {
                    const s = stateRef.current;
                    if (!s) return;
                    continueEndlessFromVictory(s);
                    syncHud();
                  }}
                >
                  🌀 Endless Observatory →
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PAUSE OVERLAY */}
      {hud.paused && hud.phase === 'playing' && (
        <div className="pk-overlay">
          <div className="pk-panel" style={{ maxWidth: 420, textAlign: 'center' }}>
            <div className="pk-eyebrow">Sanctum Paused</div>
            <h2 style={{ margin: '4px 0 10px' }}>Clockwork Halted</h2>
            <p className="pk-copy" style={{ marginBottom: 14 }}>
              Hold Left-Click or Shift for Time-Still aim, bounce your Prism-Slice off glowing Brass Mirror Pillars, and
              press E or Right-Click to link Enzo’s Astrolabe Mirror Web!
            </p>
            <div style={{ display: 'grid', gap: 9 }}>
              <button type="button" className="pk-btn pk-btn-prism" onClick={togglePause}>
                Resume Sanctum
              </button>
              <button type="button" className="pk-btn" onClick={() => openPhase('workshop')}>
                Return to Glassworks
              </button>
              <button type="button" className="pk-btn pk-btn-ghost" onClick={() => openPhase('title')}>
                Title Screen
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
