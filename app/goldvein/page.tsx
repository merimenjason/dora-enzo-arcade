'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BIOMES,
  CAMP_UPGRADES,
  CHASSIS_LIST,
  DUO_EVOLUTIONS,
  RELICS,
  SYNERGY_META,
  activeDuoEvolutions,
  chassisById,
  dailyDigForDate,
  relicById,
} from '@/lib/goldvein-data';
import {
  FIXED_DT,
  GoldveinState,
  InputState,
  SAVE_KEY,
  WORLD_H,
  WORLD_W,
  buyCampUpgrade,
  buyChassisOrEquip,
  buyShopOffer,
  continueEndlessFromVictory,
  createGameState,
  leaveShop,
  parseSave,
  pickRoute,
  selectDraftRelic,
  serializeSave,
  startNewRun,
  stepGame,
  useShrineHeal,
} from '@/lib/goldvein-game';
import { GoldveinRenderer } from '@/lib/goldvein-scene';
import { GoldveinAudio } from '@/lib/goldvein-sound';
import './goldvein.css';

interface HudSnap {
  phase: GoldveinState['phase'];
  mode: GoldveinState['mode'];
  paused: boolean;
  biomeIndex: number;
  endlessLoop: number;
  chamberInBiome: number;
  chassis: GoldveinState['chassis'];
  hp: number;
  maxHp: number;
  shield: number;
  inSoil: boolean;
  slamCd: number;
  overdriveHeat: number;
  combo: number;
  runJade: number;
  runScore: number;
  bankJade: number;
  relics: string[];
  activeDuos: GoldveinState['activeDuos'];
  draftChoices: GoldveinState['draftChoices'];
  routeChoices: GoldveinState['routeChoices'];
  shopOffers: GoldveinState['shopOffers'];
  boss: { name: string; hp: number; maxHp: number; phase: 1 | 2; spriteIndex: number } | null;
  enemiesLeft: number;
  nearestSecretDist: number;
  bannerText: string;
  bannerSubtext: string;
  bannerTimer: number;
  enzoLine: string;
  enzoLineTimer: number;
  unlockedChassis: string[];
  upgrades: GoldveinState['save']['upgrades'];
  discoveredRelics: string[];
  defeatedBosses: number[];
  secretsFoundTotal: number;
  bestScore: number;
  bestEndlessDepth: number;
  dailyBest: number;
  enemiesDefeatedRun: number;
  secretsFoundRun: number;
  bestComboRun: number;
  breachesRun: number;
  muted: boolean;
}

function utcDateKey(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

function snapOf(s: GoldveinState, dk: string): HudSnap {
  const boss = s.enemies.find((e) => e.alive && e.isBoss);
  return {
    phase: s.phase,
    mode: s.mode,
    paused: s.paused,
    biomeIndex: s.biomeIndex,
    endlessLoop: s.endlessLoop,
    chamberInBiome: s.chamberInBiome,
    chassis: s.chassis,
    hp: s.player.hp,
    maxHp: s.player.maxHp,
    shield: s.player.shield,
    inSoil: s.player.inSoil,
    slamCd: s.player.slamCd,
    overdriveHeat: s.player.overdriveHeat,
    combo: s.player.combo,
    runJade: s.runJade,
    runScore: s.runScore,
    bankJade: s.save.bankJade,
    relics: [...s.relics],
    activeDuos: [...s.activeDuos],
    draftChoices: [...s.draftChoices],
    routeChoices: [...s.routeChoices],
    shopOffers: s.shopOffers.map((o) => ({ ...o })),
    boss: boss
      ? { name: boss.name, hp: Math.max(0, boss.hp), maxHp: boss.maxHp, phase: boss.phase, spriteIndex: boss.spriteIndex }
      : null,
    enemiesLeft: s.enemies.filter((e) => e.alive).length,
    nearestSecretDist: s.nearestSecretDist,
    bannerText: s.bannerText,
    bannerSubtext: s.bannerSubtext,
    bannerTimer: s.bannerTimer,
    enzoLine: s.enzoLine,
    enzoLineTimer: s.enzoLineTimer,
    unlockedChassis: [...s.save.unlockedChassis],
    upgrades: { ...s.save.upgrades },
    discoveredRelics: [...s.save.discoveredRelics],
    defeatedBosses: [...s.save.defeatedBosses],
    secretsFoundTotal: s.save.secretsFoundTotal,
    bestScore: s.save.bestScore,
    bestEndlessDepth: s.save.bestEndlessDepth,
    dailyBest: s.save.dailyBestScores[dk] ?? 0,
    enemiesDefeatedRun: s.enemiesDefeatedRun,
    secretsFoundRun: s.secretsFoundRun,
    bestComboRun: s.bestComboRun,
    breachesRun: s.breachesRun,
    muted: s.save.muted,
  };
}

export default function GoldveinPage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<GoldveinState | null>(null);
  const rendererRef = useRef<GoldveinRenderer | null>(null);
  const audioRef = useRef<GoldveinAudio | null>(null);

  const keysRef = useRef<Set<string>>(new Set());
  const pointerDownRef = useRef(false);
  const pointerWorldRef = useRef<{ x: number; y: number } | null>(null);
  const queuedSlamRef = useRef(false);
  const touchStickRef = useRef({ active: false, x: 0, y: 0, id: -1, cx: 0, cy: 0 });
  const touchBoostRef = useRef(false);

  const [stickUi, setStickUi] = useState({ x: 0, y: 0 });
  const [campMsg, setCampMsg] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [isTouch, setIsTouch] = useState(false);
  const [dateKey, setDateKey] = useState('2027-01-01');
  const dateKeyRef = useRef('2027-01-01');

  const [hud, setHud] = useState<HudSnap>(() => snapOf(createGameState(162162), '2027-01-01'));

  const persist = useCallback(() => {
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
    (ph: GoldveinState['phase']) => {
      unlockAudio();
      audioRef.current?.playUi(523.25);
      const s = stateRef.current;
      if (!s) return;
      s.phase = ph;
      s.paused = false;
      setCampMsg(null);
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
    const state = createGameState(162162, saved);
    stateRef.current = state;

    const audio = new GoldveinAudio();
    audio.setMuted(saved.muted);
    audioRef.current = audio;

    setIsTouch(typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0));

    if (canvasRef.current) {
      canvasRef.current.width = WORLD_W;
      canvasRef.current.height = WORLD_H;
      rendererRef.current = new GoldveinRenderer(canvasRef.current);
    }

    (window as unknown as Record<string, unknown>).__goldvein = () => ({
      state,
      spritesLoaded: () => rendererRef.current?.allSpritesLoaded() ?? false,
      startRun: (opts?: { mode?: 'standard' | 'daily' | 'endless'; seed?: number }) => {
        startNewRun(state, { mode: opts?.mode ?? 'standard', seed: opts?.seed, dateKey: dateKeyRef.current });
        persist();
        syncHud();
      },
      openCamp: () => {
        state.phase = 'camp';
        syncHud();
      },
      openJournal: () => {
        state.phase = 'journal';
        syncHud();
      },
      step: (n = 1, inp?: Partial<InputState>) => {
        const input: InputState = {
          steerX: inp?.steerX ?? 0,
          steerY: inp?.steerY ?? 0,
          boost: inp?.boost ?? false,
          slam: inp?.slam ?? false,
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
        queuedSlamRef.current = true;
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
      let sx = 0;
      let sy = 0;
      if (keys.has('a') || keys.has('arrowleft')) sx -= 1;
      if (keys.has('d') || keys.has('arrowright')) sx += 1;
      if (keys.has('w') || keys.has('arrowup')) sy -= 1;
      if (keys.has('s') || keys.has('arrowdown')) sy += 1;
      if (touchStickRef.current.active) {
        sx = touchStickRef.current.x;
        sy = touchStickRef.current.y;
      }

      const boost = keys.has(' ') || pointerDownRef.current || touchBoostRef.current;
      while (acc >= FIXED_DT) {
        const input: InputState = {
          steerX: sx,
          steerY: sy,
          boost,
          slam: queuedSlamRef.current,
          aimX: pointerDownRef.current && pointerWorldRef.current ? pointerWorldRef.current.x : null,
          aimY: pointerDownRef.current && pointerWorldRef.current ? pointerWorldRef.current.y : null,
        };
        queuedSlamRef.current = false;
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
    if (e.button === 2) {
      queuedSlamRef.current = true;
      return;
    }
    pointerDownRef.current = true;
    pointerWorldRef.current = toWorld(e);
  };

  const onCanvasMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pointerDownRef.current) {
      pointerWorldRef.current = toWorld(e);
    }
  };

  const onCanvasUp = () => {
    pointerDownRef.current = false;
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

  const biome = BIOMES[hud.biomeIndex] ?? BIOMES[0];
  const dailyInfo = dailyDigForDate(dateKey);
  const dailyChassis = chassisById(dailyInfo.chassis);
  const dailyBonusRelic = relicById(dailyInfo.bonusRelicId);

  const previewDuoForRelic = (relicId: string) => {
    const before = new Set(hud.activeDuos.map((d) => d.id));
    const after = activeDuoEvolutions([...hud.relics, relicId]);
    return after.find((d) => !before.has(d.id)) ?? null;
  };

  return (
    <main className="gv-root" data-ready={ready ? 'true' : 'false'}>
      <canvas
        ref={canvasRef}
        className="gv-canvas"
        onPointerDown={onCanvasDown}
        onPointerMove={onCanvasMove}
        onPointerUp={onCanvasUp}
        onPointerLeave={onCanvasUp}
        onContextMenu={(e) => e.preventDefault()}
      />

      {/* Persistent Top Chrome (z-index 30, pointer-events: none wrapper so modals stay clickable!) */}
      <div className="gv-chrome">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <header className="gv-topbar">
            <div className="gv-row gv-interactive">
              <Link href="/" className="gv-btn gv-btn-ghost">
                ← Arcade
              </Link>
              {hud.phase !== 'title' && (
                <button type="button" className="gv-btn gv-btn-ghost" onClick={() => openPhase('title')}>
                  Title
                </button>
              )}
              {hud.phase === 'playing' && (
                <button type="button" className="gv-btn gv-btn-ghost" onClick={togglePause}>
                  {hud.paused ? 'Resume' : 'Pause'}
                </button>
              )}
            </div>

            <div className="gv-row gv-interactive">
              <span className="gv-badge gv-badge-jade">
                💎 {hud.phase === 'playing' || hud.phase === 'shop' || hud.phase === 'route' || hud.phase === 'draft' ? `${hud.runJade} Run` : `${hud.bankJade} Bank`} Jade
              </span>
              <span className="gv-badge">★ Score {hud.phase === 'title' ? hud.bestScore : hud.runScore}</span>
              <button type="button" className="gv-btn gv-btn-ghost" onClick={toggleMute} aria-label="Toggle Sound">
                {hud.muted ? '🔇 Muted' : '🔊 Sound'}
              </button>
            </div>
          </header>

          {/* LIVE GAMEPLAY HUD */}
          {hud.phase === 'playing' && (
            <div className="gv-hud-row">
              {/* Left: Hull, Shield, Overdrive, Slam & Secret Compass */}
              <div className="gv-hud-card">
                <div className="gv-hearts">
                  {Array.from({ length: hud.maxHp }).map((_, i) => (
                    <span key={i}>{i < hud.hp ? '❤️' : '🖤'}</span>
                  ))}
                  {Array.from({ length: hud.shield }).map((_, i) => (
                    <span key={`s-${i}`}>🛡️</span>
                  ))}
                </div>
                <div className="gv-bar-track">
                  <div className="gv-bar-heat" style={{ width: `${Math.round(hud.overdriveHeat * 100)}%` }} />
                </div>
                <div className="gv-row" style={{ marginTop: 6 }}>
                  <span className={`gv-pill-mini ${hud.slamCd <= 0.05 ? 'hot' : ''}`}>
                    {hud.slamCd <= 0.05 ? (hud.inSoil ? 'SHIFT · LUNGE' : 'SHIFT · METEOR SLAM') : `SLAM ${hud.slamCd.toFixed(1)}s`}
                  </span>
                  {hud.nearestSecretDist < 320 && (
                    <span className="gv-pill-mini hot">🧭 SECRET NEAR!</span>
                  )}
                </div>
              </div>

              {/* Center: Biome Banner / Boss Health Bar / Combo */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                <div className="gv-row">
                  <span className="gv-badge">
                    Depth {hud.endlessLoop * 4 + hud.biomeIndex + 1} · {biome.name} ({hud.chamberInBiome}/4)
                  </span>
                  {hud.combo >= 2 && <span className="gv-duo-chip">🔥 ×{hud.combo} COMBO</span>}
                </div>

                {hud.boss && (
                  <div className="gv-hud-card" style={{ width: 'min(430px, 90%)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '0.88rem' }}>
                      <span>
                        👑 {hud.boss.name} {hud.boss.phase === 2 ? '⚡ PHASE II' : ''}
                      </span>
                      <span>{hud.boss.hp} / {hud.boss.maxHp}</span>
                    </div>
                    <div className="gv-bar-track" style={{ height: 12 }}>
                      <div className="gv-bar-boss" style={{ width: `${Math.round((hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100)}%` }} />
                    </div>
                  </div>
                )}

                {hud.bannerTimer > 0 && hud.bannerText && (
                  <div className="gv-banner">
                    <div className="gv-banner-title">{hud.bannerText}</div>
                    {hud.bannerSubtext && <div className="gv-banner-sub">{hud.bannerSubtext}</div>}
                  </div>
                )}
              </div>

              {/* Right: Enemies Remaining & Active Duo Evolutions */}
              <div className="gv-hud-card" style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#ffe394' }}>
                  {hud.boss ? 'Colossus Duel' : `${hud.enemiesLeft} Foes Remaining`}
                </div>
                <div className="gv-row" style={{ justifyContent: 'flex-end', marginTop: 6 }}>
                  {hud.activeDuos.map((d) => (
                    <span key={d.id} className="gv-duo-chip" title={d.desc}>
                      {d.icon} {d.name}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Dock: Relic Tray, Enzo Commentary & Touch Controls */}
        {hud.phase === 'playing' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <div className="gv-relic-tray">
                {hud.relics.map((id) => {
                  const r = relicById(id);
                  if (!r) return null;
                  return (
                    <span key={id} className="gv-relic-chip" title={`${r.name}: ${r.shortDesc}`}>
                      {r.icon} {r.name}
                    </span>
                  );
                })}
              </div>
              {hud.enzoLineTimer > 0 && hud.enzoLine && (
                <div className="gv-hud-card" style={{ maxWidth: 420, fontSize: '0.82rem', color: '#fff3d6' }}>
                  <strong style={{ color: '#62f5be' }}>Enzo:</strong> {hud.enzoLine}
                </div>
              )}
            </div>

            {isTouch && (
              <div className="gv-touch-bar gv-interactive">
                <div
                  className="gv-stick"
                  onPointerDown={onStickStart}
                  onPointerMove={onStickMove}
                  onPointerUp={onStickEnd}
                  onPointerCancel={onStickEnd}
                >
                  <div className="gv-stick-knob" style={{ transform: `translate(${stickUi.x}px, ${stickUi.y}px)` }} />
                </div>
                <div className="gv-row">
                  <button
                    type="button"
                    className="gv-touch-btn slam"
                    onPointerDown={() => {
                      unlockAudio();
                      queuedSlamRef.current = true;
                    }}
                  >
                    SLAM
                  </button>
                  <button
                    type="button"
                    className="gv-touch-btn"
                    onPointerDown={() => {
                      unlockAudio();
                      touchBoostRef.current = true;
                    }}
                    onPointerUp={() => {
                      touchBoostRef.current = false;
                    }}
                    onPointerLeave={() => {
                      touchBoostRef.current = false;
                    }}
                  >
                    BOOST
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* TITLE SCREEN */}
      {hud.phase === 'title' && (
        <div className="gv-overlay">
          <div className="gv-title-card">
            <div className="gv-title-art-wrap">
              <img src="/art/goldvein/title.webp" alt="Goldvein painted subterranean adventure" className="gv-title-art" />
            </div>
            <div className="gv-title-body">
              <div>
                <div className="gv-eyebrow">Game 162 · Painted Burrow-and-Breach Roguelite</div>
                <h1 className="gv-h1">Goldvein</h1>
                <p className="gv-copy">
                  Pilot Dora &amp; Enzo’s brass auger-pod through real-time destructible painted earth. Swim deep through
                  glowing jade and explosive amber veins, erupt skyward to breach monsters, slam down like a meteor, and
                  combine 24 Relics into 6 rule-breaking Duo Evolutions across four colossal painted bosses.
                </p>
              </div>

              <div style={{ display: 'grid', gap: 9 }}>
                <button type="button" className="gv-btn gv-btn-gold" onClick={startStandard}>
                  ⛏️ Embark Expedition ({chassisById(hud.chassis).name})
                </button>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9 }}>
                  <button type="button" className="gv-btn gv-btn-jade" onClick={() => openPhase('camp')}>
                    🏕️ Root Camp ({hud.bankJade} 💎)
                  </button>
                  <button type="button" className="gv-btn" onClick={() => openPhase('journal')}>
                    📖 Field Journal ({hud.discoveredRelics.length}/24)
                  </button>
                </div>
                <button type="button" className="gv-btn gv-btn-ghost" onClick={startDaily}>
                  🧭 Daily Seeded Dig · {dailyChassis.name} + {dailyBonusRelic?.name}{' '}
                  {hud.dailyBest > 0 ? `(Best ${hud.dailyBest})` : ''}
                </button>
              </div>

              <div className="gv-hud-card" style={{ fontSize: '0.78rem', color: '#dec9a6' }}>
                <strong>Controls:</strong> Steer <code>WASD</code> / Arrows (or Click-Drag) · Drill Boost &amp; Parry{' '}
                <code>Space</code> / Left-Click · Meteor Slam (air) / Drill Lunge (soil) <code>Shift</code> /{' '}
                <code>E</code> / Right-Click · Pause <code>P</code>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ROOT CAMP (4 AUGER CHASSIS + PERMANENT UPGRADES) */}
      {hud.phase === 'camp' && (
        <div className="gv-overlay">
          <div className="gv-panel">
            <div className="gv-panel-head">
              <div>
                <div className="gv-eyebrow">Persistent Expedition Base · Banked Jade: {hud.bankJade} 💎</div>
                <h2 style={{ margin: '2px 0 0', fontSize: '1.5rem' }}>The Root Camp</h2>
              </div>
              <div className="gv-row">
                <button type="button" className="gv-btn gv-btn-gold" onClick={startStandard}>
                  ⛏️ Embark Now →
                </button>
                <button type="button" className="gv-btn gv-btn-ghost" onClick={() => openPhase('title')}>
                  Back
                </button>
              </div>
            </div>

            {campMsg && <div style={{ color: '#ffae70', marginBottom: 10, fontFamily: 'system-ui, sans-serif' }}>{campMsg}</div>}

            <div className="gv-eyebrow" style={{ marginBottom: 8 }}>Playable Brass Auger Chassis</div>
            <div className="gv-grid-2" style={{ marginBottom: 18 }}>
              {CHASSIS_LIST.map((ch) => {
                const owned = hud.unlockedChassis.includes(ch.id);
                const selected = hud.chassis === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    className={`gv-card ${selected ? 'active' : ''}`}
                    onClick={() => {
                      const s = stateRef.current;
                      if (!s) return;
                      const res = buyChassisOrEquip(s, ch.id);
                      if (res.ok) {
                        audioRef.current?.playUi(783.99);
                        setCampMsg(null);
                        persist();
                      } else {
                        setCampMsg(res.reason ?? 'Locked');
                      }
                      syncHud();
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, fontWeight: 800 }}>
                      <span>{ch.name} · <em style={{ color: '#e6c281' }}>{ch.title}</em></span>
                      <span style={{ color: '#8affd4', fontFamily: 'system-ui, sans-serif', fontSize: '0.82rem', whiteSpace: 'nowrap', flexShrink: 0 }}>
                        {selected ? 'SELECTED' : owned ? 'SELECT' : `${ch.cost} 💎`}
                      </span>
                    </div>
                    <div className="gv-copy" style={{ fontSize: '0.82rem' }}>{ch.desc}</div>
                    <div style={{ fontSize: '0.76rem', color: '#ffd984', fontFamily: 'system-ui, sans-serif' }}>
                      HP {ch.maxHp} · Drill {Math.round(ch.drillSpeed * 100)}% · Breach {Math.round(ch.breachPower * 100)}%
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="gv-eyebrow" style={{ marginBottom: 8 }}>Permanent Camp Upgrades</div>
            <div className="gv-grid-2">
              {CAMP_UPGRADES.map((up) => {
                const rank = hud.upgrades[up.id];
                const maxed = rank >= up.maxRank;
                const cost = up.baseCost + rank * up.stepCost;
                return (
                  <button
                    key={up.id}
                    type="button"
                    className="gv-card"
                    disabled={maxed}
                    onClick={() => {
                      const s = stateRef.current;
                      if (!s) return;
                      const res = buyCampUpgrade(s, up.id);
                      if (res.ok) {
                        audioRef.current?.playUi(880);
                        setCampMsg(null);
                        persist();
                      } else {
                        setCampMsg(res.reason ?? 'Cannot upgrade');
                      }
                      syncHud();
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, fontWeight: 800 }}>
                      <span>{up.name} (Lv {rank}/{up.maxRank})</span>
                      <span style={{ color: '#8affd4', fontFamily: 'system-ui, sans-serif', fontSize: '0.82rem', whiteSpace: 'nowrap', flexShrink: 0 }}>
                        {maxed ? 'MAXED' : `${cost} 💎`}
                      </span>
                    </div>
                    <div className="gv-copy" style={{ fontSize: '0.82rem' }}>{up.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* RELIC SYNERGY DRAFT / SHRINE */}
      {(hud.phase === 'draft' || hud.phase === 'shrine') && (
        <div className="gv-overlay">
          <div className="gv-panel">
            <div className="gv-panel-head">
              <div>
                <div className="gv-eyebrow">
                  {hud.phase === 'shrine' ? 'Ancient Banyan Shrine · Free Blessing' : `${biome.name} · Relic Draft`}
                </div>
                <h2 style={{ margin: '2px 0 0', fontSize: '1.5rem' }}>
                  {hud.phase === 'shrine' ? 'Claim a Relic or Restore Full Hull' : 'Draft 1 Relic Synergy'}
                </h2>
              </div>
              {hud.phase === 'shrine' && (
                <button
                  type="button"
                  className="gv-btn gv-btn-jade"
                  onClick={() => {
                    const s = stateRef.current;
                    if (!s) return;
                    audioRef.current?.playUi(783.99);
                    useShrineHeal(s);
                    persist();
                    syncHud();
                  }}
                >
                  ❤️ Restore Full HP + 1 Shield
                </button>
              )}
            </div>

            <div className="gv-grid-3">
              {hud.draftChoices.map((r) => {
                const tag = SYNERGY_META[r.tag];
                const newDuo = previewDuoForRelic(r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    className="gv-card"
                    onClick={() => {
                      const s = stateRef.current;
                      if (!s) return;
                      audioRef.current?.playUi(880);
                      selectDraftRelic(s, r.id);
                      persist();
                      syncHud();
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '1.4rem' }}>{r.icon}</span>
                      <span
                        className="gv-pill-mini"
                        style={{ borderColor: tag.color, color: tag.color }}
                      >
                        {tag.icon} {tag.label} · {r.rarity.toUpperCase()}
                      </span>
                    </div>
                    <div style={{ fontWeight: 800, fontSize: '1.08rem' }}>{r.name}</div>
                    <div className="gv-copy" style={{ fontSize: '0.84rem' }}>{r.shortDesc}</div>
                    <div style={{ fontSize: '0.78rem', color: '#cab28c', fontFamily: 'system-ui, sans-serif' }}>
                      {r.detail}
                    </div>
                    {newDuo && (
                      <div className="gv-card-duo-hint">
                        {newDuo.icon} UNLOCKS DUO EVOLUTION: {newDuo.name}!
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* BRANCHING CHAMBER ROUTE MAP */}
      {hud.phase === 'route' && (
        <div className="gv-overlay">
          <div className="gv-panel" style={{ maxWidth: 740 }}>
            <div className="gv-panel-head">
              <div>
                <div className="gv-eyebrow">{biome.name} · Chamber {hud.chamberInBiome + 1} of 4</div>
                <h2 style={{ margin: '2px 0 0', fontSize: '1.5rem' }}>Choose Your Tunnel Path</h2>
              </div>
            </div>
            <div className="gv-grid-2">
              {hud.routeChoices.map((rc, idx) => (
                <button
                  key={`${rc.kind}-${idx}`}
                  type="button"
                  className="gv-card"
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
                  <div className="gv-copy" style={{ fontSize: '0.85rem' }}>{rc.desc}</div>
                  <div style={{ color: '#8affd4', fontFamily: 'system-ui, sans-serif', fontSize: '0.8rem', fontWeight: 700, marginTop: 'auto' }}>
                    {rc.rewardHint} →
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ENZO'S TINKER SHOP */}
      {hud.phase === 'shop' && (
        <div className="gv-overlay">
          <div className="gv-panel">
            <div className="gv-panel-head">
              <div>
                <div className="gv-eyebrow">Enzo’s Underground Tinker Outpost · Run Jade: {hud.runJade} 💎</div>
                <h2 style={{ margin: '2px 0 0', fontSize: '1.5rem' }}>Gear Up Before the Next Vein</h2>
              </div>
              <button
                type="button"
                className="gv-btn gv-btn-gold"
                onClick={() => {
                  const s = stateRef.current;
                  if (!s) return;
                  audioRef.current?.playUi(587.33);
                  leaveShop(s);
                  syncHud();
                }}
              >
                Continue Digging →
              </button>
            </div>
            <div className="gv-grid-3">
              {hud.shopOffers.map((o) => {
                const duoHint = o.relicId ? previewDuoForRelic(o.relicId) : null;
                return (
                  <button
                    key={o.id}
                    type="button"
                    className="gv-card"
                    disabled={o.bought || hud.runJade < o.price}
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
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                      <span>{o.icon} {o.name}</span>
                      <span style={{ color: '#8affd4', fontFamily: 'system-ui, sans-serif' }}>
                        {o.bought ? 'SOLD' : `${o.price} 💎`}
                      </span>
                    </div>
                    <div className="gv-copy" style={{ fontSize: '0.82rem' }}>{o.desc}</div>
                    {duoHint && !o.bought && (
                      <div className="gv-card-duo-hint">
                        {duoHint.icon} UNLOCKS DUO: {duoHint.name}!
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* FIELD JOURNAL (4 PAINTED BOSSES + 6 DUO EVOLUTIONS + 24 RELICS) */}
      {hud.phase === 'journal' && (
        <div className="gv-overlay">
          <div className="gv-panel">
            <div className="gv-panel-head">
              <div>
                <div className="gv-eyebrow">Illustrated Field Almanac · Best Score {hud.bestScore} · Secrets Found {hud.secretsFoundTotal}</div>
                <h2 style={{ margin: '2px 0 0', fontSize: '1.5rem' }}>Dora &amp; Enzo’s Field Journal</h2>
              </div>
              <button type="button" className="gv-btn gv-btn-ghost" onClick={() => openPhase('title')}>
                Back
              </button>
            </div>

            <div className="gv-eyebrow" style={{ marginBottom: 8 }}>Four Colossal Guardians ({hud.defeatedBosses.length}/4 Vanquished)</div>
            <div className="gv-grid-2" style={{ marginBottom: 16 }}>
              {BIOMES.map((b) => {
                const beaten = hud.defeatedBosses.includes(b.index);
                return (
                  <div key={b.id} className="gv-card" style={{ cursor: 'default', flexDirection: 'row', alignItems: 'center' }}>
                    <img
                      src={`/art/goldvein/boss-${b.bossSpriteIndex}.webp`}
                      alt={b.bossName}
                      style={{ width: 82, height: 82, objectFit: 'contain', background: 'rgba(255,244,218,0.1)', borderRadius: 12, padding: 4 }}
                    />
                    <div>
                      <div style={{ fontWeight: 800, color: '#ffe388' }}>
                        {b.bossName} {beaten ? '✓' : ''}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#8affd4', fontFamily: 'system-ui, sans-serif' }}>{b.name}</div>
                      <div className="gv-copy" style={{ fontSize: '0.78rem', marginTop: 4 }}>{b.bossTitle}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="gv-eyebrow" style={{ marginBottom: 8 }}>6 Named Duo Synergy Evolutions</div>
            <div className="gv-grid-3" style={{ marginBottom: 16 }}>
              {DUO_EVOLUTIONS.map((d) => (
                <div key={d.id} className="gv-card" style={{ cursor: 'default' }}>
                  <div style={{ fontWeight: 800, color: '#8affd4' }}>{d.icon} {d.name}</div>
                  <div className="gv-copy" style={{ fontSize: '0.78rem' }}>{d.desc}</div>
                </div>
              ))}
            </div>

            <div className="gv-eyebrow" style={{ marginBottom: 8 }}>24 Relics ({hud.discoveredRelics.length}/24 Discovered)</div>
            <div className="gv-grid-3">
              {RELICS.map((r) => {
                const seen = hud.discoveredRelics.includes(r.id);
                const tag = SYNERGY_META[r.tag];
                return (
                  <div key={r.id} className="gv-card" style={{ cursor: 'default', opacity: seen ? 1 : 0.55 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                      <span>{r.icon} {r.name}</span>
                      <span style={{ color: tag.color, fontSize: '0.72rem', fontFamily: 'system-ui, sans-serif' }}>{tag.label}</span>
                    </div>
                    <div className="gv-copy" style={{ fontSize: '0.76rem' }}>{r.shortDesc}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* VICTORY / DEFEAT RUN SUMMARY */}
      {(hud.phase === 'victory' || hud.phase === 'defeat') && (
        <div className="gv-overlay">
          <div className="gv-panel" style={{ maxWidth: 620 }}>
            <div className="gv-eyebrow">
              {hud.phase === 'victory' ? 'THE CLAY DRAGON BOWS · GOLDVEIN CLAIMED!' : `EXPEDITION ENDED · DEPTH ${hud.endlessLoop * 4 + hud.biomeIndex + 1}`}
            </div>
            <h2 style={{ margin: '4px 0 12px', fontSize: '1.75rem', color: '#ffe388' }}>
              {hud.phase === 'victory' ? '👑 Victory Beneath the Banyan!' : 'Hull Cracked — Back to Root Camp'}
            </h2>
            <p className="gv-copy" style={{ marginBottom: 14 }}>
              {hud.phase === 'victory'
                ? 'Dora and Enzo cracked open the heart of Bukit Timah! Push onward into Endless Deep-Vein or bank your Jade Shards at the Root Camp.'
                : 'Every expedition strengthens the Root Camp. Spend your banked Jade Shards on new Auger Chassis and upgrades!'}
            </p>

            <div className="gv-grid-3" style={{ marginBottom: 16 }}>
              <div className="gv-hud-card" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#ffe388' }}>{hud.runScore}</div>
                <div style={{ fontSize: '0.72rem', color: '#d8c2a0' }}>RUN SCORE</div>
              </div>
              <div className="gv-hud-card" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#8affd4' }}>{hud.enemiesDefeatedRun} / {hud.secretsFoundRun}</div>
                <div style={{ fontSize: '0.72rem', color: '#d8c2a0' }}>FOES / SECRETS</div>
              </div>
              <div className="gv-hud-card" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#ffae52' }}>×{hud.bestComboRun} / {hud.breachesRun}</div>
                <div style={{ fontSize: '0.72rem', color: '#d8c2a0' }}>BEST COMBO / BREACHES</div>
              </div>
            </div>

            <div className="gv-row" style={{ justifyContent: 'space-between' }}>
              <div className="gv-row">
                <button type="button" className="gv-btn gv-btn-jade" onClick={() => openPhase('camp')}>
                  🏕️ Root Camp ({hud.bankJade} 💎)
                </button>
                <button type="button" className="gv-btn" onClick={startStandard}>
                  ⛏️ New Run
                </button>
              </div>
              {hud.phase === 'victory' && (
                <button
                  type="button"
                  className="gv-btn gv-btn-gold"
                  onClick={() => {
                    const s = stateRef.current;
                    if (!s) return;
                    continueEndlessFromVictory(s);
                    syncHud();
                  }}
                >
                  🌀 Endless Deep-Vein →
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PAUSE OVERLAY */}
      {hud.paused && hud.phase === 'playing' && (
        <div className="gv-overlay">
          <div className="gv-panel" style={{ maxWidth: 420, textAlign: 'center' }}>
            <div className="gv-eyebrow">Expedition Paused</div>
            <h2 style={{ margin: '4px 0 10px' }}>Catch Your Breath</h2>
            <p className="gv-copy" style={{ marginBottom: 14 }}>
              Swim deep to build speed, erupt upward for Breach Surge, and hit Shift / Right-Click while airborne to
              unleash a Meteor Slam!
            </p>
            <div style={{ display: 'grid', gap: 9 }}>
              <button type="button" className="gv-btn gv-btn-gold" onClick={togglePause}>
                Resume Digging
              </button>
              <button type="button" className="gv-btn" onClick={() => openPhase('camp')}>
                Return to Root Camp
              </button>
              <button type="button" className="gv-btn gv-btn-ghost" onClick={() => openPhase('title')}>
                Title Screen
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
