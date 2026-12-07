'use client';
// Critter Cup: Rodent Rumble — Game 124
// Storybook-Anime Auto-Battler starring Dora, Enzo & 24 Pet Rodent Fighters
// 6 Shop Tiers, Duplicate Merging to Lv.3 ★★★ Golden Evolutions, 12 Snacks & Perks,
// 6 Team Synergies, 10-Round Championship Cup + Endless Mode & 60 FPS Canvas Arena.

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { critterStripSrc } from '@/lib/critter-cup-art';
import {
  FIGHTER_DEFS,
  MAX_SQUAD,
  ROLL_COST,
  SAVE_KEY,
  UNIT_COST,
  buySnackForSlot,
  buyUnitToSlot,
  computeSynergies,
  continueEndless,
  finishBattleRound,
  freshSave,
  getRivalWaveForRound,
  maxShopTierForRound,
  newGame,
  parseSave,
  recordSave,
  rerollShop,
  sellSquadUnit,
  startBattleRound,
  startRun,
  swapOrMergeSquadSlots,
  toggleFreezeSnack,
  toggleFreezeUnit,
  type CritterCupGame,
  type CritterCupSave,
  type FighterUnit,
  type GamePhase,
  type ShopSnackSlot,
  type ShopUnitSlot,
  type SynergyStatus,
} from '@/lib/critter-cup-game';
import { CritterCupScene } from '@/lib/critter-cup-scene';
import { CritterCupSound } from './sound';
import './critter-cup.css';

const SOUND_KEY = 'critter-cup-sound-v1';

interface ViewSnap {
  phase: GamePhase;
  endless: boolean;
  round: number;
  wins: number;
  targetWins: number;
  hearts: number;
  acorns: number;
  shopTier: number;
  waveName: string;
  squad: Array<FighterUnit | null>;
  shopUnits: ShopUnitSlot[];
  shopSnacks: ShopSnackSlot[];
  synergies: SynergyStatus[];
  statusMessage: string;
  mergesThisRun: number;
}

type PendingShop =
  | { kind: 'unit'; idx: number }
  | { kind: 'snack'; idx: number }
  | null;

function readSave(): CritterCupSave {
  try {
    return parseSave(localStorage.getItem(SAVE_KEY)) ?? freshSave();
  } catch {
    return freshSave();
  }
}

function writeSave(s: CritterCupSave): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  } catch {
    // ignore storage quota errors
  }
}

function snapshotGame(g: CritterCupGame): ViewSnap {
  const wave = getRivalWaveForRound(g.round);
  return {
    phase: g.phase,
    endless: g.endless,
    round: g.round,
    wins: g.wins,
    targetWins: g.targetWins,
    hearts: g.hearts,
    acorns: g.acorns,
    shopTier: maxShopTierForRound(g.round),
    waveName: wave.name,
    squad: g.squad.map((u) => (u ? { ...u } : null)),
    shopUnits: g.shopUnits.map((s) => ({
      unit: s.unit ? { ...s.unit } : null,
      frozen: s.frozen,
      bonus: s.bonus,
    })),
    shopSnacks: g.shopSnacks.map((s) => ({
      snack: s.snack ? { ...s.snack } : null,
      frozen: s.frozen,
    })),
    synergies: computeSynergies(g.squad),
    statusMessage: g.statusMessage,
    mergesThisRun: g.mergesThisRun,
  };
}

export default function CritterCupPage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<CritterCupGame>(newGame(12401));
  const sceneRef = useRef<CritterCupScene>(new CritterCupScene());
  const soundRef = useRef<CritterCupSound | null>(null);
  const saveRef = useRef<CritterCupSave>(freshSave());

  const [save, setSave] = useState<CritterCupSave>(freshSave);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [pendingShop, setPendingShop] = useState<PendingShop>(null);
  const [liveFeed, setLiveFeed] = useState<string>(
    'Draft Dora, Enzo & rodent teammates, merge duplicates to ★★★, then hit Fight!',
  );
  const [codexOpen, setCodexOpen] = useState(false);
  const [view, setView] = useState<ViewSnap>(() => ({
    phase: 'TITLE',
    endless: false,
    round: 1,
    wins: 0,
    targetWins: 10,
    hearts: 5,
    acorns: 10,
    shopTier: 1,
    waveName: 'Cedar Courtyard Rookies',
    squad: [null, null, null, null, null],
    shopUnits: [],
    shopSnacks: [],
    synergies: [],
    statusMessage: 'Welcome to the Critter Cup!',
    mergesThisRun: 0,
  }));

  const syncView = useCallback(() => {
    const snap = snapshotGame(gameRef.current);
    setView(snap);
    setLiveFeed(snap.statusMessage);
  }, []);

  useEffect(() => {
    const snd = new CritterCupSound();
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
      syncView();
    });
    document.body.dataset.ready = 'true';
  }, [syncView]);

  // Keep scene pedestal highlights in sync with current Prep selection
  useEffect(() => {
    const sc = sceneRef.current;
    const g = gameRef.current;
    sc.selectedSlot = selectedSlot;
    const hi: number[] = [];
    const mg: number[] = [];
    if (g.phase === 'PREP' && pendingShop) {
      if (pendingShop.kind === 'unit') {
        const incoming = g.shopUnits[pendingShop.idx]?.unit;
        if (incoming) {
          for (let i = 0; i < MAX_SQUAD; i++) {
            const cur = g.squad[i];
            if (!cur) hi.push(i);
            else if (cur.defId === incoming.defId && cur.lv < 3) mg.push(i);
          }
        }
      } else if (pendingShop.kind === 'snack') {
        const sn = g.shopSnacks[pendingShop.idx]?.snack;
        if (sn) {
          for (let i = 0; i < MAX_SQUAD; i++) {
            if (g.squad[i]) hi.push(i);
          }
        }
      }
    }
    sc.highlightSlots = hi;
    sc.mergeSlots = mg;
  }, [pendingShop, selectedSlot, view]);

  // 60 FPS Canvas Animation Loop
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    let raf = 0;
    let last = performance.now();
    let elapsed = 0;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;
      sceneRef.current.render(cv, gameRef.current, elapsed, dt);
    };
    raf = requestAnimationFrame(frame);

    (
      window as unknown as { __critterCup?: () => CritterCupGame }
    ).__critterCup = () => gameRef.current;

    return () => cancelAnimationFrame(raf);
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

  const toggleSpeed = useCallback(() => {
    setSpeed((prev) => {
      const next: 1 | 2 = prev === 1 ? 2 : 1;
      sceneRef.current.setSpeed(next);
      return next;
    });
  }, []);

  const handleStartRun = useCallback(() => {
    sceneRef.current.reset();
    sceneRef.current.setSpeed(speed);
    startRun(gameRef.current);
    setSelectedSlot(null);
    setPendingShop(null);
    setCodexOpen(false);
    soundRef.current?.playSynergy();
    syncView();
  }, [speed, syncView]);

  const handleReroll = useCallback(() => {
    if (rerollShop(gameRef.current)) {
      setPendingShop(null);
      soundRef.current?.playRoll();
      syncView();
    }
  }, [syncView]);

  const handleSellSelected = useCallback(() => {
    if (selectedSlot === null) return;
    if (sellSquadUnit(gameRef.current, selectedSlot)) {
      sceneRef.current.triggerPrepBurst(selectedSlot, 'SOLD!', '#ffe066');
      setSelectedSlot(null);
      soundRef.current?.playSell();
      syncView();
    }
  }, [selectedSlot, syncView]);

  const handleSlotClick = useCallback(
    (slotIdx: number) => {
      const g = gameRef.current;
      if (g.phase !== 'PREP') return;

      if (pendingShop) {
        if (pendingShop.kind === 'unit') {
          const res = buyUnitToSlot(g, pendingShop.idx, slotIdx);
          if (res.ok) {
            setPendingShop(null);
            if (res.merged) {
              soundRef.current?.playMerge(Boolean(res.leveledUp));
              sceneRef.current.triggerPrepBurst(
                slotIdx,
                res.leveledUp ? 'EVOLVED ★!' : 'MERGED +1/+1!',
                res.leveledUp ? '#ffe066' : '#88f7bf',
                Boolean(res.leveledUp),
              );
              const u = g.squad[slotIdx];
              if (u && u.lv >= 3) {
                const nextS = recordSave(saveRef.current, g, false);
                saveRef.current = nextS;
                writeSave(nextS);
                setSave(nextS);
              }
            } else {
              soundRef.current?.playBuy();
              sceneRef.current.triggerPrepBurst(slotIdx, 'JOINED!', '#66e8ff');
            }
            syncView();
            return;
          }
          setLiveFeed(
            'Pick an empty medallion or a matching teammate to merge!',
          );
          return;
        }
        if (pendingShop.kind === 'snack') {
          const sn = g.shopSnacks[pendingShop.idx]?.snack;
          if (buySnackForSlot(g, pendingShop.idx, slotIdx)) {
            setPendingShop(null);
            soundRef.current?.playBuy();
            sceneRef.current.triggerPrepBurst(
              slotIdx,
              sn ? `${sn.icon} ${sn.name}` : 'YUM!',
              '#ffe066',
              sn?.kind === 'xp' || sn?.kind === 'team-stat',
            );
            syncView();
            return;
          }
          return;
        }
      }

      if (selectedSlot === null) {
        if (g.squad[slotIdx]) {
          setSelectedSlot(slotIdx);
          setLiveFeed(
            `Selected ${g.squad[slotIdx]!.name} — click another slot to swap/merge, or click Sell.`,
          );
        }
      } else if (selectedSlot === slotIdx) {
        setSelectedSlot(null);
        setLiveFeed(g.statusMessage);
      } else {
        const res = swapOrMergeSquadSlots(g, selectedSlot, slotIdx);
        if (res.ok) {
          setSelectedSlot(null);
          if (res.merged) {
            soundRef.current?.playMerge(Boolean(res.leveledUp));
            sceneRef.current.triggerPrepBurst(
              slotIdx,
              res.leveledUp ? 'EVOLVED ★!' : 'MERGED!',
              '#88f7bf',
              Boolean(res.leveledUp),
            );
          } else {
            soundRef.current?.playBuy();
          }
          syncView();
        }
      }
    },
    [pendingShop, selectedSlot, syncView],
  );

  const handleFight = useCallback(() => {
    const g = gameRef.current;
    if (g.phase === 'BATTLE') {
      sceneRef.current.skipPlayback();
      return;
    }
    const rec = startBattleRound(g);
    if (!rec) return;
    setSelectedSlot(null);
    setPendingShop(null);
    syncView();

    sceneRef.current.startPlayback(rec, {
      onStepLabel: (lbl) => setLiveFeed(lbl),
      onStepSound: (st) => {
        const snd = soundRef.current;
        if (!snd) return;
        if (st.kind === 'synergy') snd.playSynergy();
        else if (st.kind === 'skill') snd.playSkill();
        else if (st.kind === 'projectile') snd.playProjectile();
        else if (st.kind === 'clash') {
          snd.playClash();
          if (st.blockedEnemy || st.blockedPlayer) snd.playShieldBlock();
          if (st.dodgedEnemy || st.dodgedPlayer) snd.playDodge();
        } else if (st.kind === 'outcome' && st.winner) {
          snd.playOutcome(st.winner);
        }
      },
      onBattleComplete: () => {
        const res = finishBattleRound(gameRef.current);
        const nextS = recordSave(
          saveRef.current,
          gameRef.current,
          res.cupCleared,
        );
        saveRef.current = nextS;
        writeSave(nextS);
        setSave(nextS);
        syncView();
      },
    });
  }, [syncView]);

  const handleContinueEndless = useCallback(() => {
    if (continueEndless(gameRef.current)) {
      soundRef.current?.playSynergy();
      syncView();
    }
  }, [syncView]);

  // Keyboard shortcuts for snappy play
  useEffect(() => {
    const onDown = (ev: KeyboardEvent) => {
      if (ev.repeat) return;
      if (ev.code === 'Escape') {
        if (codexOpen) setCodexOpen(false);
        else {
          setPendingShop(null);
          setSelectedSlot(null);
        }
        return;
      }
      if (ev.code === 'KeyM') {
        toggleMute();
        return;
      }
      if (ev.code === 'KeyF') {
        toggleSpeed();
        return;
      }
      if (gameRef.current.phase === 'PREP') {
        if (ev.code === 'KeyR') handleReroll();
        else if (ev.code === 'KeyS') handleSellSelected();
        else if (ev.code === 'Space' || ev.code === 'Enter') {
          ev.preventDefault();
          handleFight();
        }
      } else if (
        gameRef.current.phase === 'BATTLE' &&
        (ev.code === 'Space' || ev.code === 'Enter')
      ) {
        ev.preventDefault();
        sceneRef.current.skipPlayback();
      }
    };
    window.addEventListener('keydown', onDown);
    return () => window.removeEventListener('keydown', onDown);
  }, [
    codexOpen,
    handleFight,
    handleReroll,
    handleSellSelected,
    toggleMute,
    toggleSpeed,
  ]);

  const inPrep = view.phase === 'PREP';
  const inBattle = view.phase === 'BATTLE';
  const hasAnyUnit = view.squad.some((u) => u !== null);

  // Display order in bottom mini-bar matches Canvas: Backline (4) -> Frontline (0)
  const slotDisplayOrder = [4, 3, 2, 1, 0];

  return (
    <main className="cc-shell" data-ready="true">
      {/* ==================== TOP BROADCAST HEADER ==================== */}
      <header className="cc-topbar">
        <div className="cc-brand">
          <span className="cc-title-sm">CRITTER CUP</span>
          <span className="cc-tier-chip">
            {view.endless
              ? `Endless R${view.round} · Tier 6`
              : `Shop Tier ${view.shopTier}`}
          </span>
        </div>

        <div className="cc-stats-row">
          <div className="cc-pill-stat">
            <span style={{ color: '#b4bed6' }}>RND</span>
            <span>{view.endless ? view.round : `${view.round}/10`}</span>
          </div>
          <div className="cc-pill-stat">
            <span>🏆</span>
            <span>
              {view.wins}/{view.targetWins}
            </span>
          </div>
          <div className="cc-pill-stat">
            <span>❤️</span>
            <span>{view.hearts}</span>
          </div>
          <div className="cc-pill-stat gold">
            <span>✦</span>
            <span>{view.acorns} Acorns</span>
          </div>
          <button
            type="button"
            className="cc-btn"
            onClick={() => setCodexOpen(true)}
          >
            Codex ({save.championCodex.length}/{FIGHTER_DEFS.length})
          </button>
          <button type="button" className="cc-btn" onClick={toggleSpeed}>
            {speed}×
          </button>
          <button type="button" className="cc-btn" onClick={toggleMute}>
            {muted ? 'Muted' : 'SFX'}
          </button>
          <Link href="/" className="cc-btn">
            Arcade
          </Link>
        </div>
      </header>

      {/* ==================== 60 FPS PAINTED CANVAS ARENA ==================== */}
      <div className="cc-stage-wrap">
        <canvas
          ref={canvasRef}
          className="cc-canvas"
          aria-label="Critter Cup 60fps Animated Battle Coliseum"
          onClick={(e) => {
            if (!canvasRef.current || gameRef.current.phase !== 'PREP') return;
            const hit = sceneRef.current.hitTestPlayerSlot(
              canvasRef.current,
              e.clientX,
              e.clientY,
            );
            if (hit !== null) handleSlotClick(hit);
          }}
        />
      </div>

      {/* ==================== SYNERGY PILLS & LIVE FEED ==================== */}
      <div className="cc-synergy-strip">
        <div className="cc-syn-pills">
          {view.synergies
            .filter((s) => s.count > 0)
            .map((s) => (
              <span
                key={s.id}
                title={s.desc}
                className={`cc-syn-pill${s.tier2 ? ' tier2' : s.active ? ' active' : ''}`}
              >
                {s.name} ({s.count}/{s.threshold})
              </span>
            ))}
          {view.synergies.every((s) => s.count === 0) && (
            <span className="cc-syn-pill">
              Pair matching synergies for team buffs!
            </span>
          )}
        </div>
        <div className="cc-feed-msg">{liveFeed}</div>
      </div>

      {/* ==================== PREP SHOP & SQUAD FORMATION DECK ==================== */}
      <section className="cc-deck">
        {/* LEFT PANEL: SQUAD QUICK SLOTS + RODENT RECRUITS */}
        <div className="cc-panel">
          <div className="cc-panel-head">
            <span className="cc-panel-title">
              Rodent Recruits ({UNIT_COST}✦ · Merge duplicates into ★★ / ★★★)
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                id="cc-roll-btn"
                className="cc-btn"
                disabled={!inPrep || view.acorns < ROLL_COST}
                onClick={handleReroll}
              >
                🎲 Reroll ({ROLL_COST}✦) [R]
              </button>
              <button
                type="button"
                className="cc-btn danger"
                disabled={!inPrep || selectedSlot === null}
                onClick={handleSellSelected}
              >
                Sell [S]
              </button>
            </div>
          </div>

          <div className="cc-shop-units">
            {view.shopUnits.map((slot, idx) => {
              const u = slot.unit;
              const isSel =
                pendingShop?.kind === 'unit' && pendingShop.idx === idx;
              const canMerge =
                Boolean(u) &&
                view.squad.some((s) => s && s.defId === u!.defId && s.lv < 3);

              if (!u) {
                return (
                  <div key={idx} className="cc-card sold">
                    <span style={{ fontSize: 11, fontWeight: 800 }}>Sold</span>
                  </div>
                );
              }

              return (
                <div key={u.uid} className="cc-card-wrap">
                  <button
                    type="button"
                    className={`cc-card${isSel ? ' selected' : ''}${slot.frozen ? ' frozen' : ''}${slot.bonus ? ' bonus' : ''}`}
                    disabled={!inPrep || view.acorns < UNIT_COST}
                    onClick={() => {
                      if (!inPrep || view.acorns < UNIT_COST) return;
                      setSelectedSlot(null);
                      setPendingShop(isSel ? null : { kind: 'unit', idx });
                      setLiveFeed(
                        isSel
                          ? gameRef.current.statusMessage
                          : `Selected ${u.name} (${UNIT_COST}✦) — click an arena medallion to recruit or merge!`,
                      );
                    }}
                  >
                    <div
                      style={{
                        fontSize: 11.5,
                        fontWeight: 900,
                        paddingRight: 22,
                      }}
                    >
                      {u.name}
                      {slot.bonus && (
                        <span style={{ color: '#88f7bf', marginLeft: 4 }}>
                          ★T{u.tier}
                        </span>
                      )}
                    </div>
                    <div
                      className="cc-thumb"
                      style={{
                        backgroundImage: `url(${critterStripSrc(u.art)})`,
                      }}
                      aria-hidden="true"
                    />
                    <div className="cc-card-stats">
                      <span className="cc-atk-tag">⚔{u.atk}</span>
                      {canMerge ? (
                        <span className="cc-merge-tag">MERGE</span>
                      ) : (
                        <span style={{ fontSize: 10, color: '#b4bed6' }}>
                          T{u.tier}
                        </span>
                      )}
                      <span className="cc-hp-tag">❤{u.hp}</span>
                    </div>
                    <div
                      style={{
                        fontSize: 10.5,
                        lineHeight: 1.25,
                        color: '#b4bed6',
                      }}
                    >
                      {u.desc}
                    </div>
                  </button>
                  <button
                    type="button"
                    className={`cc-freeze-btn${slot.frozen ? ' active' : ''}`}
                    title={
                      slot.frozen ? 'Unfreeze slot' : 'Freeze for next round'
                    }
                    onClick={() => {
                      if (toggleFreezeUnit(gameRef.current, idx)) syncView();
                    }}
                  >
                    ❄️
                  </button>
                </div>
              );
            })}
          </div>

          {/* Clickable Squad Quick-Bar synced with Canvas Medallions */}
          <div className="cc-squad-strip">
            {slotDisplayOrder.map((idx) => {
              const u = view.squad[idx];
              const isSel = selectedSlot === idx;
              const isMerge =
                pendingShop?.kind === 'unit' &&
                Boolean(u) &&
                view.shopUnits[pendingShop.idx]?.unit?.defId === u?.defId &&
                (u?.lv ?? 3) < 3;
              return (
                <button
                  key={idx}
                  type="button"
                  className={`cc-slot-mini${isSel ? ' selected' : ''}${isMerge ? ' merge' : ''}`}
                  disabled={!inPrep}
                  onClick={() => handleSlotClick(idx)}
                  title={u ? `${u.name} — ${u.desc}` : `Squad Slot ${idx + 1}`}
                >
                  {u
                    ? `${idx === 0 ? '★F ' : ''}${u.name} Lv.${u.lv}`
                    : idx === 0
                      ? 'Front (Empty)'
                      : `Slot ${idx + 1}`}
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT PANEL: SNACKS/GEAR + FIGHT CTA */}
        <div className="cc-panel" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="cc-panel-head">
              <span className="cc-panel-title">Snacks &amp; Battle Gear</span>
              <span style={{ fontSize: 11, color: '#b4bed6' }}>
                Next: {view.waveName}
              </span>
            </div>

            <div className="cc-shop-snacks">
              {view.shopSnacks.map((slot, idx) => {
                const sn = slot.snack;
                const isSel =
                  pendingShop?.kind === 'snack' && pendingShop.idx === idx;
                if (!sn) {
                  return (
                    <div key={idx} className="cc-card sold">
                      <span style={{ fontSize: 11, fontWeight: 800 }}>
                        Sold
                      </span>
                    </div>
                  );
                }
                return (
                  <div key={`${sn.id}-${idx}`} className="cc-card-wrap">
                    <button
                      type="button"
                      className={`cc-card${isSel ? ' selected' : ''}${slot.frozen ? ' frozen' : ''}`}
                      disabled={!inPrep || view.acorns < sn.cost}
                      onClick={() => {
                        if (!inPrep || view.acorns < sn.cost) return;
                        if (sn.kind === 'team-stat') {
                          if (buySnackForSlot(gameRef.current, idx, 0)) {
                            soundRef.current?.playSynergy();
                            sceneRef.current.triggerPrepBurst(
                              0,
                              `${sn.icon} SQUAD +${sn.atk}/+${sn.hp}!`,
                              '#ffe066',
                              true,
                            );
                            syncView();
                          }
                          return;
                        }
                        setSelectedSlot(null);
                        setPendingShop(isSel ? null : { kind: 'snack', idx });
                        setLiveFeed(
                          isSel
                            ? gameRef.current.statusMessage
                            : `Selected ${sn.icon} ${sn.name} (${sn.cost}✦) — click any teammate on the arena!`,
                        );
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          paddingRight: 24,
                          fontSize: 12.5,
                          fontWeight: 900,
                          width: '100%',
                        }}
                      >
                        <span>
                          {sn.icon} {sn.name}
                        </span>
                        <span style={{ color: '#ffe066' }}>{sn.cost}✦</span>
                      </div>
                      <p
                        style={{
                          margin: 0,
                          fontSize: 11,
                          lineHeight: 1.35,
                          color: '#b4bed6',
                        }}
                      >
                        {sn.desc}
                      </p>
                    </button>
                    <button
                      type="button"
                      className={`cc-freeze-btn${slot.frozen ? ' active' : ''}`}
                      title={
                        slot.frozen ? 'Unfreeze snack' : 'Freeze for next round'
                      }
                      onClick={() => {
                        if (toggleFreezeSnack(gameRef.current, idx)) syncView();
                      }}
                    >
                      ❄️
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              paddingTop: 6,
              borderTop: '1px solid rgba(255,255,255,0.1)',
            }}
          >
            <span style={{ fontSize: 11, color: '#b4bed6' }}>
              Click critters on the arena to swap/merge · <strong>Space</strong>{' '}
              Fight
            </span>
            <button
              type="button"
              id="cc-fight-btn"
              className="cc-btn cta"
              disabled={inPrep && !hasAnyUnit}
              onClick={handleFight}
            >
              {inBattle ? '⏭ Skip Clash' : '⚔️ Fight Round!'}
            </button>
          </div>
        </div>
      </section>

      {/* ==================== TITLE SCREEN OVERLAY ==================== */}
      {view.phase === 'TITLE' && (
        <div className="cc-overlay">
          <dialog
            open
            aria-label="Critter Cup Title Screen"
            className="cc-modal"
          >
            <div
              style={{
                fontSize: 11.5,
                fontWeight: 900,
                letterSpacing: '0.16em',
                color: '#66e8ff',
                textTransform: 'uppercase',
              }}
            >
              Dora &amp; Enzo Present · Game 124
            </div>
            <h1
              style={{
                margin: '6px 0 4px',
                fontSize: 34,
                fontWeight: 900,
                fontStyle: 'italic',
                color: '#ffe066',
              }}
            >
              CRITTER CUP
            </h1>
            <div
              style={{
                fontSize: 13,
                fontWeight: 800,
                letterSpacing: '0.14em',
                color: '#ff8ec0',
                textTransform: 'uppercase',
                marginBottom: 12,
              }}
            >
              Rodent Rumble Auto-Battler
            </div>
            <p
              style={{
                margin: '0 0 16px',
                fontSize: 13.5,
                lineHeight: 1.48,
                color: '#dbe4f8',
              }}
            >
              Draft a 5-critter squad across <strong>6 Shop Tiers</strong>,
              merge duplicates into <strong>★★★ Golden Evolutions</strong>,
              equip Cedar Shields &amp; Velvet Dust, trigger 6 team synergies,
              and conquer 10 tournament rounds to lift the Golden Critter Cup!
            </p>
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                gap: 10,
                fontSize: 12,
                color: '#ffe066',
                fontWeight: 800,
                marginBottom: 16,
              }}
            >
              <span>🏆 Cups Won: {save.cupsWon}</span>
              <span>•</span>
              <span>Best Trophies: {save.bestWins}/10</span>
              <span>•</span>
              <span>
                Codex: {save.championCodex.length}/{FIGHTER_DEFS.length}
              </span>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              <button
                type="button"
                id="cc-play-btn"
                className="cc-btn cta"
                onClick={handleStartRun}
              >
                Enter the Critter Cup ▸
              </button>
              <button
                type="button"
                className="cc-btn"
                style={{ height: 38 }}
                onClick={() => setCodexOpen(true)}
              >
                Trophy Codex
              </button>
              <Link href="/" className="cc-btn" style={{ height: 38 }}>
                Arcade
              </Link>
            </div>
          </dialog>
        </div>
      )}

      {/* ==================== CUP VICTORY / RUN OVER MODAL ==================== */}
      {(view.phase === 'CUP_WIN' || view.phase === 'RUN_OVER') && (
        <div className="cc-overlay">
          <dialog open aria-label="Critter Cup Run Result" className="cc-modal">
            <div
              style={{
                fontSize: 12,
                fontWeight: 900,
                letterSpacing: '0.15em',
                color: view.phase === 'CUP_WIN' ? '#88f7bf' : '#ff7b72',
                textTransform: 'uppercase',
              }}
            >
              {view.phase === 'CUP_WIN'
                ? 'GOLDEN CRITTER CUP CHAMPIONS!'
                : 'TOURNAMENT RUN COMPLETE'}
            </div>
            <h2 style={{ margin: '6px 0 10px', fontSize: 28, fontWeight: 900 }}>
              🏆 {view.wins} Trophies · Round {view.round}
            </h2>
            <p
              style={{
                margin: '0 0 16px',
                fontSize: 13.5,
                color: '#dbe4f8',
                lineHeight: 1.45,
              }}
            >
              {view.phase === 'CUP_WIN'
                ? 'Dora, Enzo & your champion rodent squad conquered the Grand Andes Sky-Dome! All surviving teammates earned Champion Ribbons in your Trophy Codex.'
                : 'Great fight! Experiment with Chinchilla Duo, Spiky Vanguard shields, and Lv. 3 merges to crush the 10-round bracket.'}
            </p>
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              {view.phase === 'CUP_WIN' && (
                <button
                  type="button"
                  className="cc-btn cta"
                  onClick={handleContinueEndless}
                >
                  Endless Champion Mode ▸
                </button>
              )}
              <button
                type="button"
                className={view.phase === 'CUP_WIN' ? 'cc-btn' : 'cc-btn cta'}
                style={{ height: 38 }}
                onClick={handleStartRun}
              >
                New Cup Run
              </button>
              <Link href="/" className="cc-btn" style={{ height: 38 }}>
                Arcade
              </Link>
            </div>
          </dialog>
        </div>
      )}

      {/* ==================== TROPHY CODEX MODAL ==================== */}
      {codexOpen && (
        <div className="cc-overlay">
          <dialog
            open
            aria-label="Critter Cup Trophy Codex"
            className="cc-modal wide"
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                paddingBottom: 10,
                borderBottom: '1px solid rgba(255,255,255,0.14)',
              }}
            >
              <div>
                <h2
                  style={{
                    margin: 0,
                    fontSize: 20,
                    fontWeight: 900,
                    color: '#ffe066',
                  }}
                >
                  🏆 Critter Cup Trophy Codex
                </h2>
                <div style={{ fontSize: 12, color: '#b4bed6' }}>
                  Cups Won: {save.cupsWon} · Best Endless Round:{' '}
                  {save.bestEndlessRound || '—'} · Golden ★★★ Evolutions:{' '}
                  {save.goldenCodex.length}/{FIGHTER_DEFS.length}
                </div>
              </div>
              <button
                type="button"
                className="cc-btn"
                onClick={() => setCodexOpen(false)}
              >
                Close
              </button>
            </div>

            <div className="cc-codex-grid">
              {FIGHTER_DEFS.map((f) => {
                const isChamp = save.championCodex.includes(f.id);
                const isGold = save.goldenCodex.includes(f.id);
                return (
                  <div
                    key={f.id}
                    className={`cc-codex-tile${isChamp ? ' champ' : ''}`}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 11.5,
                        fontWeight: 900,
                      }}
                    >
                      <span>{f.name}</span>
                      <span style={{ color: '#66e8ff' }}>T{f.tier}</span>
                    </div>
                    <div
                      className="cc-thumb"
                      style={{
                        height: 48,
                        backgroundImage: `url(${critterStripSrc(f.art)})`,
                      }}
                    />
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 10.5,
                        fontWeight: 800,
                        marginTop: 4,
                      }}
                    >
                      <span style={{ color: isChamp ? '#ffe066' : '#6c7794' }}>
                        {isChamp ? '🏆 Cup Win' : '— Cup'}
                      </span>
                      <span style={{ color: isGold ? '#88f7bf' : '#6c7794' }}>
                        {isGold ? '★★★ Gold' : '— ★★★'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </dialog>
        </div>
      )}
    </main>
  );
}
