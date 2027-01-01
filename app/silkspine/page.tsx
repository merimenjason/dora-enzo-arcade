'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ACTS,
  ATELIER_UPGRADES,
  DUAL_SCROLLS,
  ELEMENT_META,
  INK_SEALS,
  STANCE_LIST,
  activeDualScrolls,
  dailyScrollForDate,
  sealById,
  stanceById,
} from '@/lib/silkspine-data';
import {
  FIXED_DT,
  InputState,
  SAVE_KEY,
  SilkspineState,
  WORLD_H,
  WORLD_W,
  buyAtelierUpgrade,
  buyShopOffer,
  buyStanceOrEquip,
  continueEndlessFromVictory,
  createGameState,
  leaveShop,
  parseSave,
  pickRoute,
  selectDraftSeal,
  serializeSave,
  startNewRun,
  stepGame,
  useShrineMend,
} from '@/lib/silkspine-game';
import { SilkspineRenderer } from '@/lib/silkspine-scene';
import { SilkspineAudio } from '@/lib/silkspine-sound';
import './silkspine.css';

interface HudSnap {
  phase: SilkspineState['phase'];
  mode: SilkspineState['mode'];
  paused: boolean;
  actIndex: number;
  endlessLoop: number;
  chamberInAct: number;
  stance: SilkspineState['stance'];
  hp: number;
  maxHp: number;
  ward: number;
  tetherActive: boolean;
  cleaveCharge: number;
  focusMeter: number;
  dashCd: number;
  combo: number;
  runGold: number;
  runScore: number;
  bankGold: number;
  seals: string[];
  activeDuals: SilkspineState['activeDuals'];
  draftChoices: SilkspineState['draftChoices'];
  routeChoices: SilkspineState['routeChoices'];
  shopOffers: SilkspineState['shopOffers'];
  boss: { name: string; kanji: string; hp: number; maxHp: number; phase: 1 | 2; spriteIndex: number } | null;
  enemiesLeft: number;
  bannerText: string;
  bannerSubtext: string;
  bannerTimer: number;
  enzoLine: string;
  enzoLineTimer: number;
  unlockedStances: string[];
  upgrades: SilkspineState['save']['upgrades'];
  discoveredSeals: string[];
  defeatedBosses: number[];
  secretsFoundTotal: number;
  bestScore: number;
  bestEndlessAct: number;
  dailyBest: number;
  enemiesDefeatedRun: number;
  secretsFoundRun: number;
  bestComboRun: number;
  cleavesRun: number;
  sealsShatteredRun: number;
  muted: boolean;
}

function utcDateKey(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

function snapOf(s: SilkspineState, dk: string): HudSnap {
  const boss = s.enemies.find((e) => e.alive && e.isBoss);
  return {
    phase: s.phase,
    mode: s.mode,
    paused: s.paused,
    actIndex: s.actIndex,
    endlessLoop: s.endlessLoop,
    chamberInAct: s.chamberInAct,
    stance: s.stance,
    hp: s.player.hp,
    maxHp: s.player.maxHp,
    ward: s.player.ward,
    tetherActive: s.player.tetherActive,
    cleaveCharge: s.player.cleaveCharge,
    focusMeter: s.player.focusMeter,
    dashCd: s.player.dashCd,
    combo: s.player.combo,
    runGold: s.runGold,
    runScore: s.runScore,
    bankGold: s.save.bankGold,
    seals: [...s.seals],
    activeDuals: [...s.activeDuals],
    draftChoices: [...s.draftChoices],
    routeChoices: [...s.routeChoices],
    shopOffers: s.shopOffers.map((o) => ({ ...o })),
    boss: boss
      ? {
          name: boss.name,
          kanji: s.act.bossKanji,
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
    unlockedStances: [...s.save.unlockedStances],
    upgrades: { ...s.save.upgrades },
    discoveredSeals: [...s.save.discoveredSeals],
    defeatedBosses: [...s.save.defeatedBosses],
    secretsFoundTotal: s.save.secretsFoundTotal,
    bestScore: s.save.bestScore,
    bestEndlessAct: s.save.bestEndlessAct,
    dailyBest: s.save.dailyBestScores[dk] ?? 0,
    enemiesDefeatedRun: s.enemiesDefeatedRun,
    secretsFoundRun: s.secretsFoundRun,
    bestComboRun: s.bestComboRun,
    cleavesRun: s.cleavesRun,
    sealsShatteredRun: s.sealsShatteredRun,
    muted: s.save.muted,
  };
}

export default function SilkspinePage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<SilkspineState | null>(null);
  const rendererRef = useRef<SilkspineRenderer | null>(null);
  const audioRef = useRef<SilkspineAudio | null>(null);

  const keysRef = useRef<Set<string>>(new Set());
  const pointerDownRef = useRef(false);
  const rightDownRef = useRef(false);
  const pointerWorldRef = useRef<{ x: number; y: number } | null>(null);
  const queuedDashRef = useRef(false);
  const touchStickRef = useRef({ active: false, x: 0, y: 0, id: -1, cx: 0, cy: 0 });
  const touchTetherRef = useRef(false);
  const touchFocusRef = useRef(false);

  const [stickUi, setStickUi] = useState({ x: 0, y: 0 });
  const [atelierMsg, setAtelierMsg] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [isTouch, setIsTouch] = useState(false);
  const [dateKey, setDateKey] = useState('2027-01-01');
  const dateKeyRef = useRef('2027-01-01');

  const [hud, setHud] = useState<HudSnap>(() => snapOf(createGameState(164164), '2027-01-01'));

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
    (ph: SilkspineState['phase']) => {
      unlockAudio();
      audioRef.current?.playUi(523.25);
      const s = stateRef.current;
      if (!s) return;
      s.phase = ph;
      s.paused = false;
      setAtelierMsg(null);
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
    const state = createGameState(164164, saved);
    stateRef.current = state;

    const audio = new SilkspineAudio();
    audio.setMuted(saved.muted);
    audioRef.current = audio;

    setIsTouch(typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0));

    if (canvasRef.current) {
      canvasRef.current.width = WORLD_W;
      canvasRef.current.height = WORLD_H;
      rendererRef.current = new SilkspineRenderer(canvasRef.current);
    }

    (window as unknown as Record<string, unknown>).__silkspine = () => ({
      state,
      spritesLoaded: () => rendererRef.current?.allSpritesLoaded() ?? false,
      startRun: (opts?: { mode?: 'standard' | 'daily' | 'endless'; seed?: number }) => {
        startNewRun(state, { mode: opts?.mode ?? 'standard', seed: opts?.seed, dateKey: dateKeyRef.current });
        persist();
        syncHud();
      },
      openAtelier: () => {
        state.phase = 'atelier';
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
          tether: inp?.tether ?? false,
          focus: inp?.focus ?? false,
          dashTap: inp?.dashTap ?? false,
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
      if (!keysRef.current.has(k) && (k === 'shift' || k === 'e') && state.phase === 'playing') {
        queuedDashRef.current = true;
      }
      keysRef.current.add(k);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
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

      const tether = keys.has(' ') || pointerDownRef.current || touchTetherRef.current;
      const focus = keys.has('shift') || rightDownRef.current || touchFocusRef.current;

      while (acc >= FIXED_DT) {
        const input: InputState = {
          moveX: mx,
          moveY: my,
          tether,
          focus,
          dashTap: queuedDashRef.current,
          aimX: pointerWorldRef.current ? pointerWorldRef.current.x : null,
          aimY: pointerWorldRef.current ? pointerWorldRef.current.y : null,
        };
        queuedDashRef.current = false;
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
      rightDownRef.current = true;
      queuedDashRef.current = true;
      return;
    }
    pointerDownRef.current = true;
  };

  const onCanvasMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointerWorldRef.current = toWorld(e);
  };

  const onCanvasUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button === 2) {
      rightDownRef.current = false;
    } else {
      pointerDownRef.current = false;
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

  const act = ACTS[hud.actIndex] ?? ACTS[0];
  const dailyInfo = dailyScrollForDate(dateKey);
  const dailyStance = stanceById(dailyInfo.stance);
  const dailyBonus = sealById(dailyInfo.bonusSealId);

  const previewDualForSeal = (sealId: string) => {
    const before = new Set(hud.activeDuals.map((d) => d.id));
    const after = activeDualScrolls([...hud.seals, sealId]);
    return after.find((d) => !before.has(d.id)) ?? null;
  };

  return (
    <main className="ss-root" data-ready={ready ? 'true' : 'false'}>
      <canvas
        ref={canvasRef}
        className="ss-canvas"
        onPointerDown={onCanvasDown}
        onPointerMove={onCanvasMove}
        onPointerUp={onCanvasUp}
        onPointerLeave={() => {
          pointerDownRef.current = false;
          rightDownRef.current = false;
        }}
        onContextMenu={(e) => e.preventDefault()}
      />

      {/* Persistent Top Chrome (z-index 30) */}
      <div className="ss-chrome">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <header className="ss-topbar">
            <div className="ss-row ss-interactive">
              <Link href="/" className="ss-btn ss-btn-ghost">
                ← Arcade
              </Link>
              {hud.phase !== 'title' && (
                <button type="button" className="ss-btn ss-btn-ghost" onClick={() => openPhase('title')}>
                  Title
                </button>
              )}
              {hud.phase === 'playing' && (
                <button type="button" className="ss-btn ss-btn-ghost" onClick={togglePause}>
                  {hud.paused ? 'Resume' : 'Pause'}
                </button>
              )}
            </div>

            <div className="ss-row ss-interactive">
              <span className="ss-badge">
                ✨ {hud.phase === 'playing' || hud.phase === 'shop' || hud.phase === 'route' || hud.phase === 'draft' ? `${hud.runGold} Run` : `${hud.bankGold} Bank`} Gold Leaf
              </span>
              <span className="ss-badge ss-badge-crimson">★ Score {hud.phase === 'title' ? hud.bestScore : hud.runScore}</span>
              <button type="button" className="ss-btn ss-btn-ghost" onClick={toggleMute} aria-label="Toggle Sound">
                {hud.muted ? '🔇 Muted' : '🔊 Sound'}
              </button>
            </div>
          </header>

          {/* LIVE GAMEPLAY HUD */}
          {hud.phase === 'playing' && (
            <div className="ss-hud-row">
              <div className="ss-hud-card">
                <div className="ss-hearts">
                  {Array.from({ length: hud.maxHp }).map((_, i) => (
                    <span key={i}>{i < hud.hp ? '❤️' : '🖤'}</span>
                  ))}
                  {Array.from({ length: hud.ward }).map((_, i) => (
                    <span key={`w-${i}`}>🛡️</span>
                  ))}
                </div>
                <div className="ss-bar-track" title="Silk Swing Cleave Charge">
                  <div className="ss-bar-charge" style={{ width: `${Math.round(hud.cleaveCharge * 100)}%` }} />
                </div>
                <div className="ss-bar-track" style={{ height: 6 }} title="Ink-Focus Bullet-Time">
                  <div className="ss-bar-focus" style={{ width: `${Math.round(hud.focusMeter * 100)}%` }} />
                </div>
                <div className="ss-row" style={{ marginTop: 6 }}>
                  <span className={`ss-pill-mini ${hud.tetherActive ? 'hot' : ''}`}>
                    {hud.tetherActive ? 'RELEASE · CLEAVE!' : 'SPACE/CLICK · SILK TETHER'}
                  </span>
                  <span className={`ss-pill-mini ${hud.dashCd <= 0.05 ? 'hot' : ''}`}>
                    {hud.dashCd <= 0.05 ? 'SHIFT · DASH-FOCUS' : `DASH ${hud.dashCd.toFixed(1)}s`}
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                <div className="ss-row">
                  <span className="ss-badge">
                    Act {hud.endlessLoop * 4 + hud.actIndex + 1} · {act.name} ({hud.chamberInAct}/4)
                  </span>
                  {hud.combo >= 2 && <span className="ss-dual-chip">斬 ×{hud.combo} COMBO</span>}
                </div>

                {hud.boss && (
                  <div className="ss-hud-card" style={{ width: 'min(440px, 92%)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '0.88rem' }}>
                      <span>
                        👑 {hud.boss.name} ({hud.boss.kanji}) {hud.boss.phase === 2 ? '⚡ PHASE II' : ''}
                      </span>
                      <span>
                        {hud.boss.hp} / {hud.boss.maxHp}
                      </span>
                    </div>
                    <div className="ss-bar-track" style={{ height: 12 }}>
                      <div className="ss-bar-boss" style={{ width: `${Math.round((hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100)}%` }} />
                    </div>
                  </div>
                )}

                {hud.bannerTimer > 0 && hud.bannerText && (
                  <div className="ss-banner">
                    <div className="ss-banner-title">{hud.bannerText}</div>
                    {hud.bannerSubtext && <div className="ss-banner-sub">{hud.bannerSubtext}</div>}
                  </div>
                )}
              </div>

              <div className="ss-hud-card" style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#ffe394' }}>
                  {hud.boss ? 'Colossus Scroll · Shatter 破 Seal!' : `${hud.enemiesLeft} Yokai Remaining`}
                </div>
                <div className="ss-row" style={{ justifyContent: 'flex-end', marginTop: 6 }}>
                  {hud.activeDuals.map((d) => (
                    <span key={d.id} className="ss-dual-chip" title={d.desc}>
                      {d.icon} {d.name}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Dock: Ink-Seal Tray & Enzo Commentary */}
        {hud.phase === 'playing' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <div className="ss-seal-tray">
                {hud.seals.map((id) => {
                  const s = sealById(id);
                  if (!s) return null;
                  return (
                    <span key={id} className="ss-seal-chip" title={`${s.name}: ${s.shortDesc}`}>
                      {s.icon} {s.name}
                    </span>
                  );
                })}
              </div>
              {hud.enzoLineTimer > 0 && hud.enzoLine && (
                <div className="ss-hud-card" style={{ maxWidth: 430, fontSize: '0.82rem', color: '#fff3d6' }}>
                  <strong style={{ color: '#ff8773' }}>Enzo:</strong> {hud.enzoLine}
                </div>
              )}
            </div>

            {isTouch && (
              <div className="ss-touch-bar ss-interactive">
                <div
                  className="ss-stick"
                  onPointerDown={onStickStart}
                  onPointerMove={onStickMove}
                  onPointerUp={onStickEnd}
                  onPointerCancel={onStickEnd}
                >
                  <div className="ss-stick-knob" style={{ transform: `translate(${stickUi.x}px, ${stickUi.y}px)` }} />
                </div>
                <div className="ss-row">
                  <button
                    type="button"
                    className="ss-touch-btn focus"
                    onPointerDown={() => {
                      unlockAudio();
                      touchFocusRef.current = true;
                      queuedDashRef.current = true;
                    }}
                    onPointerUp={() => {
                      touchFocusRef.current = false;
                    }}
                    onPointerLeave={() => {
                      touchFocusRef.current = false;
                    }}
                  >
                    FOCUS
                  </button>
                  <button
                    type="button"
                    className="ss-touch-btn"
                    onPointerDown={() => {
                      unlockAudio();
                      touchTetherRef.current = true;
                    }}
                    onPointerUp={() => {
                      touchTetherRef.current = false;
                    }}
                    onPointerLeave={() => {
                      touchTetherRef.current = false;
                    }}
                  >
                    TETHER
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* TITLE SCREEN */}
      {hud.phase === 'title' && (
        <div className="ss-overlay">
          <div className="ss-title-card">
            <div className="ss-title-art-wrap">
              <img src="/art/silkspine/title.webp" alt="Silkspine ukiyo-e painted grapple adventure" className="ss-title-art" />
            </div>
            <div className="ss-title-body">
              <div>
                <div className="ss-eyebrow">Game 164 · Ukiyo-e Grapple-Slingshot Roguelite</div>
                <h1 className="ss-h1">Silkspine</h1>
                <p className="ss-copy">
                  Swing across moonlit temple lanterns on Enzo’s vermilion silk tether, charge Kintsugi gold-leaf momentum,
                  and slingshot-cleave straight through yokai volleys and four colossal hand-painted guardians. Combine 24
                  Ink-Seals into 6 rule-breaking Dual-Scroll Evolutions.
                </p>
              </div>

              <div style={{ display: 'grid', gap: 9 }}>
                <button type="button" className="ss-btn ss-btn-vermilion" onClick={startStandard}>
                  🖌️ Unroll Scroll ({stanceById(hud.stance).name})
                </button>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9 }}>
                  <button type="button" className="ss-btn ss-btn-gold" onClick={() => openPhase('atelier')}>
                    🏮 Paper Atelier ({hud.bankGold} ✨)
                  </button>
                  <button type="button" className="ss-btn" onClick={() => openPhase('codex')}>
                    📜 Scroll Codex ({hud.discoveredSeals.length}/24)
                  </button>
                </div>
                <button type="button" className="ss-btn ss-btn-ghost" onClick={startDaily}>
                  🌙 Daily Seeded Scroll · {dailyStance.name} + {dailyBonus?.name}{' '}
                  {hud.dailyBest > 0 ? `(Best ${hud.dailyBest})` : ''}
                </button>
              </div>

              <div className="ss-hud-card" style={{ fontSize: '0.78rem', color: '#dec9b0' }}>
                <strong>Controls:</strong> Move/Aim <code>WASD</code> / Arrows / Mouse · Hold <code>Space</code> or Left-Click
                to Silk-Tether &amp; Release to <strong>Kintsugi Cleave</strong> · <code>Shift</code> / <code>E</code> /
                Right-Click for Ink-Focus Dash-Cleave · Pause <code>P</code>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PAPER ATELIER (4 SILK-STANCES + 4 PERMANENT UPGRADES) */}
      {hud.phase === 'atelier' && (
        <div className="ss-overlay">
          <div className="ss-panel">
            <div className="ss-panel-head">
              <div>
                <div className="ss-eyebrow">Persistent Calligraphy Workshop · Banked Gold Leaf: {hud.bankGold} ✨</div>
                <h2 style={{ margin: '2px 0 0', fontSize: '1.5rem' }}>The Paper Atelier</h2>
              </div>
              <div className="ss-row">
                <button type="button" className="ss-btn ss-btn-vermilion" onClick={startStandard}>
                  🖌️ Unroll Scroll →
                </button>
                <button type="button" className="ss-btn ss-btn-ghost" onClick={() => openPhase('title')}>
                  Back
                </button>
              </div>
            </div>

            {atelierMsg && <div style={{ color: '#ff9c7a', marginBottom: 10, fontFamily: 'system-ui, sans-serif' }}>{atelierMsg}</div>}

            <div className="ss-eyebrow" style={{ marginBottom: 8 }}>Playable Silk-Stances</div>
            <div className="ss-grid-2" style={{ marginBottom: 18 }}>
              {STANCE_LIST.map((st) => {
                const owned = hud.unlockedStances.includes(st.id);
                const selected = hud.stance === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    className={`ss-card ${selected ? 'active' : ''}`}
                    onClick={() => {
                      const s = stateRef.current;
                      if (!s) return;
                      const res = buyStanceOrEquip(s, st.id);
                      if (res.ok) {
                        audioRef.current?.playUi(783.99);
                        setAtelierMsg(null);
                        persist();
                      } else {
                        setAtelierMsg(res.reason ?? 'Locked');
                      }
                      syncHud();
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, fontWeight: 800 }}>
                      <span>
                        {st.kanji} {st.name} · <em style={{ color: '#f2c880' }}>{st.title}</em>
                      </span>
                      <span style={{ color: '#ffe58f', fontFamily: 'system-ui, sans-serif', fontSize: '0.82rem', whiteSpace: 'nowrap', flexShrink: 0 }}>
                        {selected ? 'SELECTED' : owned ? 'SELECT' : `${st.cost} ✨`}
                      </span>
                    </div>
                    <div className="ss-copy" style={{ fontSize: '0.82rem' }}>{st.desc}</div>
                    <div style={{ fontSize: '0.76rem', color: '#ffbb99', fontFamily: 'system-ui, sans-serif' }}>
                      HP {st.maxHp} · Tether {st.tetherRange}px · Cleave {Math.round(st.cleavePower * 100)}%
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="ss-eyebrow" style={{ marginBottom: 8 }}>Permanent Ink Upgrades</div>
            <div className="ss-grid-2">
              {ATELIER_UPGRADES.map((up) => {
                const rank = hud.upgrades[up.id];
                const maxed = rank >= up.maxRank;
                const cost = up.baseCost + rank * up.stepCost;
                return (
                  <button
                    key={up.id}
                    type="button"
                    className="ss-card"
                    disabled={maxed}
                    onClick={() => {
                      const s = stateRef.current;
                      if (!s) return;
                      const res = buyAtelierUpgrade(s, up.id);
                      if (res.ok) {
                        audioRef.current?.playUi(880);
                        setAtelierMsg(null);
                        persist();
                      } else {
                        setAtelierMsg(res.reason ?? 'Cannot upgrade');
                      }
                      syncHud();
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, fontWeight: 800 }}>
                      <span>
                        {up.name} (Lv {rank}/{up.maxRank})
                      </span>
                      <span style={{ color: '#ffe58f', fontFamily: 'system-ui, sans-serif', fontSize: '0.82rem', whiteSpace: 'nowrap', flexShrink: 0 }}>
                        {maxed ? 'MAXED' : `${cost} ✨`}
                      </span>
                    </div>
                    <div className="ss-copy" style={{ fontSize: '0.82rem' }}>{up.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* INK-SEAL DRAFT / KINTSUGI SHRINE */}
      {(hud.phase === 'draft' || hud.phase === 'shrine') && (
        <div className="ss-overlay">
          <div className="ss-panel">
            <div className="ss-panel-head">
              <div>
                <div className="ss-eyebrow">
                  {hud.phase === 'shrine' ? 'Kintsugi Wayfarer Shrine · Free Blessing' : `${act.name} · Ink-Seal Draft`}
                </div>
                <h2 style={{ margin: '2px 0 0', fontSize: '1.5rem' }}>
                  {hud.phase === 'shrine' ? 'Claim an Ink-Seal or Mend Your Haori' : 'Inscribe 1 Ink-Seal Synergy'}
                </h2>
              </div>
              {hud.phase === 'shrine' && (
                <button
                  type="button"
                  className="ss-btn ss-btn-gold"
                  onClick={() => {
                    const s = stateRef.current;
                    if (!s) return;
                    audioRef.current?.playUi(783.99);
                    useShrineMend(s);
                    persist();
                    syncHud();
                  }}
                >
                  ❤️ Restore Full HP + 1 Ward
                </button>
              )}
            </div>

            <div className="ss-grid-3">
              {hud.draftChoices.map((seal) => {
                const el = ELEMENT_META[seal.element];
                const newDual = previewDualForSeal(seal.id);
                return (
                  <button
                    key={seal.id}
                    type="button"
                    className="ss-card"
                    onClick={() => {
                      const s = stateRef.current;
                      if (!s) return;
                      audioRef.current?.playUi(880);
                      selectDraftSeal(s, seal.id);
                      persist();
                      syncHud();
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '1.4rem' }}>{seal.icon}</span>
                      <span className="ss-pill-mini" style={{ borderColor: el.color, color: el.color }}>
                        {el.icon} {el.label} · {seal.rarity.toUpperCase()}
                      </span>
                    </div>
                    <div style={{ fontWeight: 800, fontSize: '1.08rem' }}>{seal.name}</div>
                    <div className="ss-copy" style={{ fontSize: '0.84rem' }}>{seal.shortDesc}</div>
                    <div style={{ fontSize: '0.78rem', color: '#cab298', fontFamily: 'system-ui, sans-serif' }}>{seal.detail}</div>
                    {newDual && (
                      <div className="ss-card-dual-hint">
                        {newDual.icon} AWAKENS DUAL-SCROLL: {newDual.name} ({newDual.kanji})!
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* BRANCHING SCROLL ROUTE MAP */}
      {hud.phase === 'route' && (
        <div className="ss-overlay">
          <div className="ss-panel" style={{ maxWidth: 740 }}>
            <div className="ss-panel-head">
              <div>
                <div className="ss-eyebrow">
                  {act.name} · Scroll {hud.chamberInAct + 1} of 4
                </div>
                <h2 style={{ margin: '2px 0 0', fontSize: '1.5rem' }}>Choose Your Next Scroll</h2>
              </div>
            </div>
            <div className="ss-grid-2">
              {hud.routeChoices.map((rc, idx) => (
                <button
                  key={`${rc.kind}-${idx}`}
                  type="button"
                  className="ss-card"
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
                  <div className="ss-copy" style={{ fontSize: '0.85rem' }}>{rc.desc}</div>
                  <div style={{ color: '#ffe58f', fontFamily: 'system-ui, sans-serif', fontSize: '0.8rem', fontWeight: 700, marginTop: 'auto' }}>
                    {rc.rewardHint} →
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ENZO'S INK-PEDDLER CART (SHOP) */}
      {hud.phase === 'shop' && (
        <div className="ss-overlay">
          <div className="ss-panel">
            <div className="ss-panel-head">
              <div>
                <div className="ss-eyebrow">Enzo’s Ink-Peddler Cart · Run Gold Leaf: {hud.runGold} ✨</div>
                <h2 style={{ margin: '2px 0 0', fontSize: '1.5rem' }}>Prepare Before the Next Scroll</h2>
              </div>
              <button
                type="button"
                className="ss-btn ss-btn-vermilion"
                onClick={() => {
                  const s = stateRef.current;
                  if (!s) return;
                  audioRef.current?.playUi(587.33);
                  leaveShop(s);
                  syncHud();
                }}
              >
                Continue Journey →
              </button>
            </div>
            <div className="ss-grid-3">
              {hud.shopOffers.map((o) => {
                const dualHint = o.sealId ? previewDualForSeal(o.sealId) : null;
                return (
                  <button
                    key={o.id}
                    type="button"
                    className="ss-card"
                    disabled={o.bought || hud.runGold < o.price}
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
                      <span style={{ color: '#ffe58f', fontFamily: 'system-ui, sans-serif', whiteSpace: 'nowrap', flexShrink: 0 }}>
                        {o.bought ? 'SOLD' : `${o.price} ✨`}
                      </span>
                    </div>
                    <div className="ss-copy" style={{ fontSize: '0.82rem' }}>{o.desc}</div>
                    {dualHint && !o.bought && (
                      <div className="ss-card-dual-hint">
                        {dualHint.icon} AWAKENS DUAL: {dualHint.name}!
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ILLUSTRATED SCROLL CODEX (4 PAINTED COLOSSI + 6 DUAL-SCROLLS + 24 INK-SEALS) */}
      {hud.phase === 'codex' && (
        <div className="ss-overlay">
          <div className="ss-panel">
            <div className="ss-panel-head">
              <div>
                <div className="ss-eyebrow">
                  Illustrated Ukiyo-e Bestiary · Best Score {hud.bestScore} · Reliquaries {hud.secretsFoundTotal}
                </div>
                <h2 style={{ margin: '2px 0 0', fontSize: '1.5rem' }}>Dora &amp; Enzo’s Scroll Codex</h2>
              </div>
              <button type="button" className="ss-btn ss-btn-ghost" onClick={() => openPhase('title')}>
                Back
              </button>
            </div>

            <div className="ss-eyebrow" style={{ marginBottom: 8 }}>Four Colossal Guardians ({hud.defeatedBosses.length}/4 Vanquished)</div>
            <div className="ss-grid-2" style={{ marginBottom: 16 }}>
              {ACTS.map((a) => {
                const beaten = hud.defeatedBosses.includes(a.index);
                return (
                  <div key={a.id} className="ss-card" style={{ cursor: 'default', flexDirection: 'row', alignItems: 'center' }}>
                    <img
                      src={`/art/silkspine/boss-${a.bossSpriteIndex}.webp`}
                      alt={a.bossName}
                      style={{ width: 84, height: 84, objectFit: 'contain', background: 'rgba(255,244,218,0.1)', borderRadius: 12, padding: 4 }}
                    />
                    <div>
                      <div style={{ fontWeight: 800, color: '#ffe388' }}>
                        {a.bossName} {beaten ? '✓' : ''}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#ff9c87', fontFamily: 'system-ui, sans-serif' }}>
                        {a.bossKanji} · {a.name}
                      </div>
                      <div className="ss-copy" style={{ fontSize: '0.78rem', marginTop: 4 }}>{a.bossTitle}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="ss-eyebrow" style={{ marginBottom: 8 }}>6 Dual-Scroll Evolutions</div>
            <div className="ss-grid-3" style={{ marginBottom: 16 }}>
              {DUAL_SCROLLS.map((d) => (
                <div key={d.id} className="ss-card" style={{ cursor: 'default' }}>
                  <div style={{ fontWeight: 800, color: '#ffe58f' }}>
                    {d.icon} {d.name} ({d.kanji})
                  </div>
                  <div className="ss-copy" style={{ fontSize: '0.78rem' }}>{d.desc}</div>
                </div>
              ))}
            </div>

            <div className="ss-eyebrow" style={{ marginBottom: 8 }}>24 Ink-Seals ({hud.discoveredSeals.length}/24 Discovered)</div>
            <div className="ss-grid-3">
              {INK_SEALS.map((s) => {
                const seen = hud.discoveredSeals.includes(s.id);
                const el = ELEMENT_META[s.element];
                return (
                  <div key={s.id} className="ss-card" style={{ cursor: 'default', opacity: seen ? 1 : 0.55 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, gap: 6 }}>
                      <span>
                        {s.icon} {s.name}
                      </span>
                      <span style={{ color: el.color, fontSize: '0.72rem', fontFamily: 'system-ui, sans-serif', whiteSpace: 'nowrap' }}>
                        {el.label}
                      </span>
                    </div>
                    <div className="ss-copy" style={{ fontSize: '0.76rem' }}>{s.shortDesc}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* VICTORY / DEFEAT RUN SUMMARY */}
      {(hud.phase === 'victory' || hud.phase === 'defeat') && (
        <div className="ss-overlay">
          <div className="ss-panel" style={{ maxWidth: 640 }}>
            <div className="ss-eyebrow">
              {hud.phase === 'victory'
                ? 'THE BLACK SUN PARTS · SILKSPINE SIGNED IN GOLD!'
                : `SCROLL ENDED · ACT ${hud.endlessLoop * 4 + hud.actIndex + 1}`}
            </div>
            <h2 style={{ margin: '4px 0 12px', fontSize: '1.75rem', color: '#ffe388' }}>
              {hud.phase === 'victory' ? '👑 Dawn Over the Eclipse Pagoda!' : 'Ink Faded — Return to the Atelier'}
            </h2>
            <p className="ss-copy" style={{ marginBottom: 14 }}>
              {hud.phase === 'victory'
                ? 'Dora and Enzo shattered the Kintsugi Shogun’s jade mask! Push onward into Endless Eclipse or unlock new Silk-Stances in the Atelier.'
                : 'Every brushstroke sharpens your craft. Spend your banked Gold Leaf at the Paper Atelier to unlock new Stances and upgrades!'}
            </p>

            <div className="ss-grid-3" style={{ marginBottom: 16 }}>
              <div className="ss-hud-card" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#ffe388' }}>{hud.runScore}</div>
                <div style={{ fontSize: '0.72rem', color: '#d8c2a8' }}>RUN SCORE</div>
              </div>
              <div className="ss-hud-card" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#ff9c87' }}>
                  {hud.enemiesDefeatedRun} / {hud.sealsShatteredRun}
                </div>
                <div style={{ fontSize: '0.72rem', color: '#d8c2a8' }}>YOKAI / SEALS SHATTERED</div>
              </div>
              <div className="ss-hud-card" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#c4b8ff' }}>
                  ×{hud.bestComboRun} / {hud.cleavesRun}
                </div>
                <div style={{ fontSize: '0.72rem', color: '#d8c2a8' }}>BEST COMBO / CLEAVES</div>
              </div>
            </div>

            <div className="ss-row" style={{ justifyContent: 'space-between' }}>
              <div className="ss-row">
                <button type="button" className="ss-btn ss-btn-gold" onClick={() => openPhase('atelier')}>
                  🏮 Paper Atelier ({hud.bankGold} ✨)
                </button>
                <button type="button" className="ss-btn" onClick={startStandard}>
                  🖌️ New Scroll
                </button>
              </div>
              {hud.phase === 'victory' && (
                <button
                  type="button"
                  className="ss-btn ss-btn-vermilion"
                  onClick={() => {
                    const s = stateRef.current;
                    if (!s) return;
                    continueEndlessFromVictory(s);
                    syncHud();
                  }}
                >
                  🌀 Endless Eclipse →
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PAUSE OVERLAY */}
      {hud.paused && hud.phase === 'playing' && (
        <div className="ss-overlay">
          <div className="ss-panel" style={{ maxWidth: 420, textAlign: 'center' }}>
            <div className="ss-eyebrow">Scroll Paused</div>
            <h2 style={{ margin: '4px 0 10px' }}>Steady Your Brush</h2>
            <p className="ss-copy" style={{ marginBottom: 14 }}>
              Hold Space/Left-Click to swing on glowing lanterns, release to Kintsugi Cleave straight through Boss Seals
              (破), and hold Shift/Right-Click for Ink-Focus bullet-time!
            </p>
            <div style={{ display: 'grid', gap: 9 }}>
              <button type="button" className="ss-btn ss-btn-vermilion" onClick={togglePause}>
                Resume Scroll
              </button>
              <button type="button" className="ss-btn" onClick={() => openPhase('atelier')}>
                Return to Paper Atelier
              </button>
              <button type="button" className="ss-btn ss-btn-ghost" onClick={() => openPhase('title')}>
                Title Screen
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
