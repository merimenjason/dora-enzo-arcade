'use client';
// Whisker Smash: Pickleball Overdrive — Neo-Shonen Cel-Shaded Anime Pickleball
// 5-Chapter Story Mode ("Road to the Golden Gourd Cup"), 1P/2P Doubles & Local 1v1 Versus,
// Non-Volley Kitchen rules, Just-Frame Clash Parries, and Manga Cut-In Superpowers.

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { portraitSrc } from '@/lib/whisker-smash-art';
import {
  CHAPTERS,
  DT,
  GEAR_DEFS,
  GEAR_ORDER,
  MAX_GEAR_LEVEL,
  SAVE_KEY,
  advanceDialogue,
  buyGearInShop,
  computeMatchReward,
  emptyInput,
  equipGearInShop,
  freshSave,
  getChapter,
  getEffectiveGearStats,
  getGearLevel,
  getGearUpgradeCost,
  newGame,
  parseSave,
  recordSave,
  skipDialogue,
  startMatch,
  step,
  upgradeGearInShop,
  type GameMode,
  type GearId,
  type InputState,
  type MatchReward,
  type MatchState,
  type SmashGame,
  type SmashSave,
  type VenueId,
} from '@/lib/whisker-smash-game';
import { WhiskerSmashScene } from '@/lib/whisker-smash-scene';
import { WhiskerSmashSound } from './sound';
import './whisker-smash.css';

const SOUND_KEY = 'whisker-smash-sound-v1';

interface HudView {
  state: MatchState;
  paused: boolean;
  venue: VenueId;
  mode: GameMode;
  twoPlayerCoop: boolean;
  dialogueIdx: number;
  activeHero: 'dora' | 'enzo';
  scoreL: number;
  scoreR: number;
  targetScore: number;
  server: 'left' | 'right';
  spiritL: number;
  spiritR: number;
  rallyHits: number;
  longestRally: number;
  parryCount: number;
  pointBanner: string;
  pointSub: string;
  gear: GearId;
  gearLevel: number;
}

function readSave(): SmashSave {
  try {
    return parseSave(localStorage.getItem(SAVE_KEY)) ?? freshSave();
  } catch {
    return freshSave();
  }
}

function writeSave(s: SmashSave): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  } catch {
    // ignore storage errors
  }
}

function makeHud(g: SmashGame): HudView {
  return {
    state: g.state,
    paused: g.paused,
    venue: g.chapter.id,
    mode: g.mode,
    twoPlayerCoop: g.twoPlayerCoop,
    dialogueIdx: g.dialogueIdx,
    activeHero: g.activeHero,
    scoreL: g.scoreL,
    scoreR: g.scoreR,
    targetScore: g.targetScore,
    server: g.server,
    spiritL: Math.round(g.spiritL),
    spiritR: Math.round(g.spiritR),
    rallyHits: g.rallyHits,
    longestRally: g.longestRally,
    parryCount: g.parryCount,
    pointBanner: g.pointBanner,
    pointSub: g.pointSub,
    gear: g.gear,
    gearLevel: g.gearLevel,
  };
}

export default function WhiskerSmashPage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<SmashGame>(newGame('rooftop', 'story', 12301));
  const sceneRef = useRef<WhiskerSmashScene>(new WhiskerSmashScene());
  const soundRef = useRef<WhiskerSmashSound | null>(null);
  const saveRef = useRef<SmashSave>(freshSave());

  const keysRef = useRef<Set<string>>(new Set());
  const pulseP1Ref = useRef({
    dink: false,
    drive: false,
    lob: false,
    dash: false,
    superSolo: false,
    superDuo: false,
    swap: false,
  });
  const pulseP2Ref = useRef({
    dink: false,
    drive: false,
    lob: false,
    dash: false,
    superSolo: false,
    superDuo: false,
    swap: false,
  });

  const [selectedVenue, setSelectedVenue] = useState<VenueId>('rooftop');
  const [selectedMode, setSelectedMode] = useState<GameMode>('story');
  const [coop2p, setCoop2p] = useState(false);
  const [equippedGear, setEquippedGear] = useState<GearId>('starter');
  const [muted, setMuted] = useState(false);
  const [save, setSave] = useState<SmashSave>(freshSave);
  const [shopOpen, setShopOpen] = useState(false);
  const [lastReward, setLastReward] = useState<MatchReward | null>(null);
  const [hud, setHud] = useState<HudView>(() => ({
    state: 'TITLE',
    paused: false,
    venue: 'rooftop',
    mode: 'story',
    twoPlayerCoop: false,
    dialogueIdx: 0,
    activeHero: 'dora',
    scoreL: 0,
    scoreR: 0,
    targetScore: 7,
    server: 'left',
    spiritL: 35,
    spiritR: 20,
    rallyHits: 0,
    longestRally: 0,
    parryCount: 0,
    pointBanner: '',
    pointSub: '',
    gear: 'starter',
    gearLevel: 1,
  }));

  const syncHud = useCallback(() => {
    setHud(makeHud(gameRef.current));
  }, []);

  useEffect(() => {
    const snd = new WhiskerSmashSound();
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
      setEquippedGear(loaded.equippedGear);
    });
    document.body.dataset.ready = 'true';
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

  const applyShopSave = useCallback((next: SmashSave, isMax = false) => {
    saveRef.current = next;
    writeSave(next);
    setSave(next);
    setEquippedGear(next.equippedGear);
    gameRef.current.gear = next.equippedGear;
    gameRef.current.gearLevel = getGearLevel(next, next.equippedGear);
    soundRef.current?.playShopChime(isMax);
  }, []);

  const handleShopBuy = useCallback(
    (gid: GearId) => {
      const next = buyGearInShop(saveRef.current, gid);
      if (next) applyShopSave(next, false);
    },
    [applyShopSave],
  );

  const handleShopUpgrade = useCallback(
    (gid: GearId) => {
      const next = upgradeGearInShop(saveRef.current, gid);
      if (next) {
        const newLv = getGearLevel(next, gid);
        applyShopSave(next, newLv >= MAX_GEAR_LEVEL);
      }
    },
    [applyShopSave],
  );

  const handleShopEquip = useCallback((gid: GearId) => {
    const next = equipGearInShop(saveRef.current, gid);
    if (next) {
      saveRef.current = next;
      writeSave(next);
      setSave(next);
      setEquippedGear(next.equippedGear);
      gameRef.current.gear = next.equippedGear;
      gameRef.current.gearLevel = getGearLevel(next, next.equippedGear);
    }
  }, []);

  const handleLaunch = useCallback(
    (venue: VenueId, mode: GameMode, isCoop: boolean, gear: GearId) => {
      setSelectedVenue(venue);
      setSelectedMode(mode);
      setCoop2p(isCoop);
      setShopOpen(false);
      setLastReward(null);
      sceneRef.current.reset();
      const lv = getGearLevel(saveRef.current, gear);
      startMatch(gameRef.current, venue, mode, gear, isCoop, undefined, lv);
      syncHud();
    },
    [syncHud],
  );

  const handleBackTitle = useCallback(() => {
    gameRef.current.state = 'TITLE';
    gameRef.current.paused = false;
    syncHud();
  }, [syncHud]);

  const handleTogglePause = useCallback(() => {
    const g = gameRef.current;
    if (g.state === 'SERVE' || g.state === 'RALLY' || g.state === 'POINT_END') {
      g.paused = !g.paused;
      syncHud();
    }
  }, [syncHud]);

  const handleAdvanceStory = useCallback(() => {
    if (advanceDialogue(gameRef.current)) {
      syncHud();
    }
  }, [syncHud]);

  const handleSkipStory = useCallback(() => {
    skipDialogue(gameRef.current);
    syncHud();
  }, [syncHud]);

  useEffect(() => {
    const onDown = (ev: KeyboardEvent) => {
      const g = gameRef.current;
      if (ev.code === 'KeyM' && !ev.repeat) {
        toggleMute();
        return;
      }
      if ((ev.code === 'KeyP' || ev.code === 'Escape') && !ev.repeat) {
        if (shopOpen) {
          setShopOpen(false);
          return;
        }
        handleTogglePause();
        return;
      }
      if (g.state === 'STORY_INTRO' && !ev.repeat) {
        if (
          ev.code === 'Space' ||
          ev.code === 'Enter' ||
          ev.code === 'KeyJ' ||
          ev.code === 'KeyK'
        ) {
          ev.preventDefault();
          handleAdvanceStory();
        }
        return;
      }

      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(
          ev.code,
        )
      ) {
        ev.preventDefault();
      }
      keysRef.current.add(ev.code);

      if (!ev.repeat) {
        // Player 1 action pulses
        if (ev.code === 'KeyJ') pulseP1Ref.current.dink = true;
        if (ev.code === 'KeyK') pulseP1Ref.current.drive = true;
        if (ev.code === 'KeyL') pulseP1Ref.current.lob = true;
        if (ev.code === 'Space' || ev.code === 'ShiftLeft')
          pulseP1Ref.current.dash = true;
        if (ev.code === 'KeyU') pulseP1Ref.current.superSolo = true;
        if (ev.code === 'KeyI') pulseP1Ref.current.superDuo = true;
        if (ev.code === 'KeyQ' || ev.code === 'Tab') {
          ev.preventDefault();
          pulseP1Ref.current.swap = true;
        }

        // Player 2 action pulses (2P Co-op Doubles or Local 1v1 Versus)
        if (ev.code === 'KeyN' || ev.code === 'Numpad1')
          pulseP2Ref.current.dink = true;
        if (ev.code === 'KeyM' || ev.code === 'Comma' || ev.code === 'Numpad2')
          pulseP2Ref.current.drive = true;
        if (ev.code === 'Period' || ev.code === 'Numpad3')
          pulseP2Ref.current.lob = true;
        if (ev.code === 'ShiftRight' || ev.code === 'Slash')
          pulseP2Ref.current.dash = true;
        if (ev.code === 'Semicolon' || ev.code === 'Enter')
          pulseP2Ref.current.superSolo = true;
      }
    };
    const onUp = (ev: KeyboardEvent) => {
      keysRef.current.delete(ev.code);
    };
    const onBlur = () => {
      keysRef.current.clear();
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handleAdvanceStory, handleTogglePause, shopOpen, toggleMute]);

  // Fixed-step 60fps simulation & anime Canvas render loop
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let elapsed = 0;
    let frameCount = 0;
    let savedMatchEnd = false;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const rawDt = Math.min(0.06, (now - last) / 1000);
      last = now;
      elapsed += rawDt;

      const g = gameRef.current;
      if (g.state !== 'MATCH_WIN' && g.state !== 'MATCH_LOSE') {
        savedMatchEnd = false;
      }

      acc += rawDt;
      while (acc >= DT) {
        acc -= DT;
        const keys = keysRef.current;
        const singlePlayerArrows = g.mode !== 'versus' && !g.twoPlayerCoop;

        const p1: InputState = {
          up: keys.has('KeyW') || (singlePlayerArrows && keys.has('ArrowUp')),
          down:
            keys.has('KeyS') || (singlePlayerArrows && keys.has('ArrowDown')),
          left:
            keys.has('KeyA') || (singlePlayerArrows && keys.has('ArrowLeft')),
          right:
            keys.has('KeyD') || (singlePlayerArrows && keys.has('ArrowRight')),
          dink: pulseP1Ref.current.dink,
          drive: pulseP1Ref.current.drive,
          lob: pulseP1Ref.current.lob,
          dash: pulseP1Ref.current.dash,
          superSolo: pulseP1Ref.current.superSolo,
          superDuo: pulseP1Ref.current.superDuo,
          swap: pulseP1Ref.current.swap,
        };
        pulseP1Ref.current = {
          dink: false,
          drive: false,
          lob: false,
          dash: false,
          superSolo: false,
          superDuo: false,
          swap: false,
        };

        let p2: InputState | null = null;
        if (g.mode === 'versus' || g.twoPlayerCoop) {
          p2 = {
            ...emptyInput(),
            up: keys.has('ArrowUp'),
            down: keys.has('ArrowDown'),
            left: keys.has('ArrowLeft'),
            right: keys.has('ArrowRight'),
            dink: pulseP2Ref.current.dink,
            drive: pulseP2Ref.current.drive,
            lob: pulseP2Ref.current.lob,
            dash: pulseP2Ref.current.dash,
            superSolo: pulseP2Ref.current.superSolo,
          };
          pulseP2Ref.current = {
            dink: false,
            drive: false,
            lob: false,
            dash: false,
            superSolo: false,
            superDuo: false,
            swap: false,
          };
        }

        step(g, p1, p2, DT);
        if (g.events.length > 0) {
          sceneRef.current.handleEvents(g.events);
          soundRef.current?.playEvents(g.events);
          if (
            !savedMatchEnd &&
            (g.state === 'MATCH_WIN' || g.state === 'MATCH_LOSE')
          ) {
            savedMatchEnd = true;
            const won = g.state === 'MATCH_WIN';
            setLastReward(computeMatchReward(g, won));
            const next = recordSave(saveRef.current, g, won);
            saveRef.current = next;
            writeSave(next);
            setSave(next);
            setEquippedGear(next.equippedGear);
          }
        }
      }

      sceneRef.current.render(cv, g, elapsed, rawDt);
      if (++frameCount % 4 === 0) {
        setHud(makeHud(g));
      }
    };

    raf = requestAnimationFrame(frame);
    (
      window as unknown as {
        __whiskerSmash?: () => SmashGame;
      }
    ).__whiskerSmash = () => gameRef.current;

    return () => cancelAnimationFrame(raf);
  }, []);

  const activeChapter = getChapter(
    hud.state === 'TITLE' ? selectedVenue : hud.venue,
  );
  const nextChapter =
    activeChapter.index + 1 < CHAPTERS.length
      ? CHAPTERS[activeChapter.index + 1]
      : null;
  const currentLine =
    activeChapter.introLines[hud.dialogueIdx] ?? activeChapter.introLines[0];
  const canAffordShopAction = GEAR_ORDER.some((gid) => {
    const owned = save.unlockedGear.includes(gid);
    if (!owned) return save.acorns >= GEAR_DEFS[gid].buyCost;
    const cost = getGearUpgradeCost(gid, getGearLevel(save, gid));
    return cost !== null && save.acorns >= cost;
  });

  return (
    <main className="ws-shell" data-ready="true">
      <canvas
        ref={canvasRef}
        className="ws-canvas"
        aria-label="Whisker Smash Anime Pickleball Arena"
      />

      {/* ==================== FULL-BLEED ANIME TITLE SCREEN ==================== */}
      {hud.state === 'TITLE' && (
        <div className="ws-title-overlay">
          <div className="ws-logo-plate">
            <h1 className="ws-logo-title">WHISKER SMASH</h1>
            <div className="ws-logo-sub">
              Pickleball Overdrive · Road to the Golden Gourd
            </div>
          </div>

          <div className="ws-title-deck">
            {/* 5-Chapter Story Bracket Strip */}
            <div className="ws-chapter-row">
              {CHAPTERS.map((ch) => {
                const cleared = save.clearedChapters.includes(ch.id);
                const active = selectedVenue === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    className={`ws-chapter-card${active ? ' active' : ''}`}
                    onClick={() => {
                      setSelectedVenue(ch.id);
                      gameRef.current.chapter = ch;
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        width: '100%',
                        justifyContent: 'space-between',
                        fontSize: 11,
                        fontWeight: 900,
                        color: cleared ? '#88f7bf' : '#ffe066',
                      }}
                    >
                      <span>{ch.numLabel}</span>
                      <span>
                        {cleared ? '★ CLEAR' : ch.targetScore + ' PTS'}
                      </span>
                    </div>
                    <div
                      style={{ fontSize: 13.5, fontWeight: 900, marginTop: 4 }}
                    >
                      {ch.venue}
                    </div>
                    <div
                      style={{ fontSize: 11.5, color: '#b4bed6', marginTop: 2 }}
                    >
                      vs {ch.rivalName}
                    </div>
                    <div
                      style={{
                        fontSize: 10.5,
                        color: ch.palette.rivalAccent,
                        marginTop: 4,
                        fontWeight: 700,
                      }}
                    >
                      {ch.rivalPowerName}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Mode Selector, Unlocked Gear Picker & Play CTA */}
            <div className="ws-mode-bar">
              <div className="ws-mode-pills">
                <button
                  type="button"
                  className={`ws-pill${selectedMode === 'story' && !coop2p ? ' active' : ''}`}
                  onClick={() => {
                    setSelectedMode('story');
                    setCoop2p(false);
                  }}
                >
                  1P Story Mode
                </button>
                <button
                  type="button"
                  className={`ws-pill${selectedMode === 'arcade' && !coop2p ? ' active' : ''}`}
                  onClick={() => {
                    setSelectedMode('arcade');
                    setCoop2p(false);
                  }}
                >
                  1P Quick Match
                </button>
                <button
                  type="button"
                  className={`ws-pill${coop2p ? ' active' : ''}`}
                  onClick={() => {
                    setSelectedMode('arcade');
                    setCoop2p(true);
                  }}
                >
                  2P Co-op Doubles
                </button>
                <button
                  type="button"
                  className={`ws-pill${selectedMode === 'versus' ? ' active' : ''}`}
                  onClick={() => {
                    setSelectedMode('versus');
                    setCoop2p(false);
                  }}
                >
                  Local 1v1 Versus
                </button>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                <select
                  aria-label="Equipped Paddle Gear"
                  value={equippedGear}
                  onChange={(e) => {
                    const nextG = e.target.value as GearId;
                    setEquippedGear(nextG);
                    const updated = { ...saveRef.current, equippedGear: nextG };
                    saveRef.current = updated;
                    writeSave(updated);
                    setSave(updated);
                  }}
                  style={{
                    height: 38,
                    padding: '0 10px',
                    borderRadius: 8,
                    background: '#11162a',
                    color: '#ffe066',
                    border: '1.5px solid rgba(255, 224, 102, 0.45)',
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  {save.unlockedGear.map((gid) => (
                    <option key={gid} value={gid}>
                      {GEAR_DEFS[gid].name} (Lv. {getGearLevel(save, gid)})
                    </option>
                  ))}
                </select>

                <div className="ws-acorn-pill" title="Golden Acorns">
                  <span>✦</span>
                  <span>{save.acorns} Acorns</span>
                </div>

                <button
                  type="button"
                  id="ws-shop-btn"
                  className="ws-shop-trigger"
                  onClick={() => setShopOpen(true)}
                >
                  Pro Shop
                  {canAffordShopAction && <span className="ws-shop-dot" />}
                </button>

                <button
                  type="button"
                  id="ws-play-btn"
                  className="ws-play-cta"
                  onClick={() =>
                    handleLaunch(
                      selectedVenue,
                      selectedMode,
                      coop2p,
                      equippedGear,
                    )
                  }
                >
                  Play {activeChapter.venue}
                </button>

                <button
                  type="button"
                  className="ws-btn-sm"
                  onClick={toggleMute}
                  aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                >
                  {muted ? 'Muted' : 'SFX On'}
                </button>
                <Link href="/" className="ws-btn-sm">
                  Arcade
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== STORY MODE VISUAL-NOVEL INTRO ==================== */}
      {hud.state === 'STORY_INTRO' && currentLine && (
        <div className="ws-story-wrap">
          <div className="ws-story-stage">
            <div className="ws-story-portraits">
              <Image
                src={portraitSrc(
                  currentLine.speaker === 'Enzo'
                    ? 'portrait-enzo'
                    : 'portrait-dora',
                )}
                alt="Dora and Enzo"
                width={190}
                height={140}
                unoptimized
                style={{
                  objectFit: 'contain',
                  opacity: currentLine.side === 'left' ? 1 : 0.45,
                  transform:
                    currentLine.side === 'left' ? 'scale(1.04)' : 'scale(0.94)',
                  transition: 'all 0.16s ease',
                }}
              />
              <Image
                src={portraitSrc(`portrait-${activeChapter.id}`)}
                alt={activeChapter.rivalName}
                width={195}
                height={145}
                unoptimized
                style={{
                  objectFit: 'contain',
                  opacity: currentLine.side === 'right' ? 1 : 0.45,
                  transform:
                    currentLine.side === 'right'
                      ? 'scale(1.04)'
                      : 'scale(0.94)',
                  transition: 'all 0.16s ease',
                }}
              />
            </div>

            <div className="ws-story-box">
              <div
                className={`ws-speaker-tag${currentLine.side === 'right' ? ' right' : ''}`}
              >
                {currentLine.speaker}
              </div>
              <p
                style={{
                  margin: '0 0 14px',
                  fontSize: 16,
                  lineHeight: 1.45,
                  color: '#f8f3e8',
                }}
              >
                {currentLine.text}
              </p>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span style={{ fontSize: 12, color: '#b4bed6' }}>
                  {activeChapter.numLabel} · {activeChapter.venue} · First to{' '}
                  {activeChapter.targetScore} (Win by 2)
                </span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="ws-btn-sm"
                    onClick={handleSkipStory}
                  >
                    Skip
                  </button>
                  <button
                    type="button"
                    id="ws-story-next"
                    className="ws-play-cta"
                    style={{ padding: '8px 18px', fontSize: 13 }}
                    onClick={handleAdvanceStory}
                  >
                    {hud.dialogueIdx + 1 < activeChapter.introLines.length
                      ? 'Next ▸'
                      : 'Serve! ▸'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== LIVE MATCH BROADCAST HUD ==================== */}
      {(hud.state === 'SERVE' ||
        hud.state === 'RALLY' ||
        hud.state === 'CUT_IN' ||
        hud.state === 'POINT_END') && (
        <>
          <div className="ws-hud-top">
            {/* Left Overdrive Spirit Bar */}
            <div className="ws-spirit-box">
              <div className="ws-spirit-head">
                <span
                  style={{
                    color: hud.activeHero === 'dora' ? '#ff96be' : '#7cf3ff',
                  }}
                >
                  {hud.twoPlayerCoop
                    ? 'Dora & Enzo'
                    : hud.activeHero === 'dora'
                      ? 'Dora (Active)'
                      : 'Enzo (Active)'}
                </span>
                <span style={{ color: '#ffe066' }}>{hud.spiritL}%</span>
              </div>
              <div className="ws-bar-track">
                <div
                  className="ws-bar-fill left"
                  style={{ width: `${hud.spiritL}%` }}
                />
                <div className="ws-bar-mid" />
              </div>
              <div className="ws-skill-tags">
                <button
                  type="button"
                  className={`ws-skill-pill${hud.spiritL >= 50 ? ' ready' : ''}`}
                  onClick={() => {
                    pulseP1Ref.current.superSolo = true;
                  }}
                >
                  [U] 50% Solo
                </button>
                <button
                  type="button"
                  className={`ws-skill-pill${hud.spiritL >= 100 ? ' ready' : ''}`}
                  onClick={() => {
                    pulseP1Ref.current.superDuo = true;
                  }}
                >
                  [I] 100% Duo
                </button>
              </div>
            </div>

            {/* Center Scoreboard */}
            <div className="ws-scoreboard">
              <div className="ws-score-names">
                <span style={{ color: '#ff96be' }}>Dora &amp; Enzo</span>
                <span style={{ color: activeChapter.palette.rivalAccent }}>
                  {activeChapter.rivalName}
                </span>
              </div>
              <div className="ws-score-nums">
                <span>{hud.scoreL}</span>
                <span style={{ fontSize: 16, color: '#ffe066' }}>—</span>
                <span>{hud.scoreR}</span>
              </div>
              <div className="ws-score-meta">
                {activeChapter.venue} · First to {hud.targetScore}
                {hud.rallyHits > 1 ? ` · ${hud.rallyHits} Hit Rally!` : ''}
              </div>
            </div>

            {/* Right Boss Gauge + Utility Buttons */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-end',
                gap: 6,
              }}
            >
              <div className="ws-spirit-box">
                <div className="ws-spirit-head">
                  <span style={{ color: activeChapter.palette.rivalAccent }}>
                    {activeChapter.rivalName}
                  </span>
                  <span>{hud.spiritR}%</span>
                </div>
                <div className="ws-bar-track">
                  <div
                    className="ws-bar-fill right"
                    style={{ width: `${hud.spiritR}%` }}
                  />
                </div>
              </div>
              <div className="ws-utils">
                {!hud.twoPlayerCoop && (
                  <button
                    type="button"
                    className="ws-btn-sm"
                    title="Swap Dora / Enzo [Q]"
                    onClick={() => {
                      pulseP1Ref.current.swap = true;
                    }}
                  >
                    Swap [Q]
                  </button>
                )}
                <button
                  type="button"
                  className="ws-btn-sm"
                  onClick={toggleMute}
                >
                  {muted ? 'Muted' : 'SFX'}
                </button>
                <button
                  type="button"
                  className="ws-btn-sm"
                  onClick={handleTogglePause}
                >
                  Pause
                </button>
                <button
                  type="button"
                  className="ws-btn-sm"
                  onClick={handleBackTitle}
                >
                  Maps
                </button>
              </div>
            </div>
          </div>

          {/* Serve Prompt or Point Banner */}
          {hud.state === 'SERVE' && (
            <div className="ws-center-banner">
              <div style={{ fontSize: 15, fontWeight: 900 }}>
                {hud.server === 'left'
                  ? 'YOUR SERVE! Press [J] Dink, [K] Drive, or [L] Lob!'
                  : `${activeChapter.rivalName.toUpperCase()} SERVING...`}
              </div>
            </div>
          )}
          {hud.state === 'POINT_END' && hud.pointBanner && (
            <div className="ws-center-banner">
              <div style={{ fontSize: 17, fontWeight: 900 }}>
                {hud.pointBanner}
              </div>
              <div style={{ fontSize: 12, fontWeight: 700 }}>
                {hud.pointSub}
              </div>
            </div>
          )}

          {/* Compact Key Legend Strip */}
          <div className="ws-controls-bar">
            <span>
              <strong>WASD</strong> Move
            </span>
            <span>
              <strong>J</strong> Dink · <strong>K</strong> Drive ·{' '}
              <strong>L</strong> Lob
            </span>
            <span>
              <strong>Space</strong> Velvet Hop
            </span>
            <span>
              <strong>U</strong> Super · <strong>I</strong> Duo Nova
            </span>
            {!hud.twoPlayerCoop && (
              <span>
                <strong>Q</strong> Swap Dora/Enzo
              </span>
            )}
          </div>
        </>
      )}

      {/* ==================== PAUSE MODAL ==================== */}
      {hud.paused && (
        <div className="ws-modal-bg">
          <div className="ws-modal-card">
            <div
              style={{
                fontSize: 12,
                fontWeight: 800,
                color: '#66f2ff',
                letterSpacing: '0.12em',
              }}
            >
              TIMEOUT
            </div>
            <h2 style={{ margin: '4px 0 8px', fontSize: 26, fontWeight: 900 }}>
              Match Paused
            </h2>
            <p style={{ margin: '0 0 14px', fontSize: 13, color: '#b4bed6' }}>
              Gear: {GEAR_DEFS[hud.gear].name} (Lv. {hud.gearLevel}) —{' '}
              {GEAR_DEFS[hud.gear].tagline}
            </p>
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
                className="ws-play-cta"
                onClick={handleTogglePause}
              >
                Resume
              </button>
              <button
                type="button"
                className="ws-btn-sm"
                style={{ height: 42, padding: '0 16px' }}
                onClick={() =>
                  handleLaunch(hud.venue, hud.mode, hud.twoPlayerCoop, hud.gear)
                }
              >
                Restart
              </button>
              <button
                type="button"
                className="ws-btn-sm"
                style={{ height: 42, padding: '0 16px' }}
                onClick={handleBackTitle}
              >
                Title
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MATCH VICTORY / DEFEAT MODAL ==================== */}
      {(hud.state === 'MATCH_WIN' || hud.state === 'MATCH_LOSE') && (
        <div className="ws-modal-bg">
          <div className="ws-modal-card">
            <div
              style={{
                fontSize: 12,
                fontWeight: 900,
                letterSpacing: '0.14em',
                color: hud.state === 'MATCH_WIN' ? '#88f7bf' : '#ff7b72',
              }}
            >
              {hud.state === 'MATCH_WIN'
                ? 'GAME, SET & OVERDRIVE!'
                : 'DEFEATED'}
            </div>
            <h2 style={{ margin: '4px 0 6px', fontSize: 28, fontWeight: 900 }}>
              {hud.scoreL} — {hud.scoreR}
            </h2>
            <p
              style={{
                margin: '0 0 10px',
                fontSize: 13,
                color: '#e2e8f8',
                lineHeight: 1.4,
              }}
            >
              {hud.state === 'MATCH_WIN'
                ? activeChapter.winQuote
                : `${activeChapter.rivalName} took the court! Time [J] Dinks & Clash Parries to turn the tide!`}
            </p>

            {hud.state === 'MATCH_WIN' && (
              <div
                style={{
                  padding: '8px 12px',
                  borderRadius: 9,
                  background: 'rgba(255, 224, 102, 0.14)',
                  border: '1px solid rgba(255, 224, 102, 0.5)',
                  fontSize: 12.5,
                  fontWeight: 800,
                  color: '#ffe066',
                }}
              >
                Unlocked Gear: {GEAR_DEFS[activeChapter.unlockGear].name}
              </div>
            )}

            {lastReward && (
              <div className="ws-reward-box">
                <div className="ws-reward-head">
                  <span>✦ +{lastReward.total} Golden Acorns Earned!</span>
                  <span>Wallet: {save.acorns}</span>
                </div>
                <div className="ws-reward-sub">
                  <span>Match: +{lastReward.base}</span>
                  <span>Parries: +{lastReward.parryBonus}</span>
                  <span>Rally Bonus: +{lastReward.rallyBonus}</span>
                </div>
              </div>
            )}

            <div className="ws-stat-grid">
              <div className="ws-stat-tile">
                <div style={{ fontSize: 20, fontWeight: 900 }}>
                  {hud.longestRally}
                </div>
                <div style={{ fontSize: 11, color: '#b4bed6' }}>
                  Longest Rally
                </div>
              </div>
              <div className="ws-stat-tile">
                <div style={{ fontSize: 20, fontWeight: 900 }}>
                  {hud.parryCount}
                </div>
                <div style={{ fontSize: 11, color: '#b4bed6' }}>
                  Clash Parries
                </div>
              </div>
              <div className="ws-stat-tile">
                <div style={{ fontSize: 20, fontWeight: 900 }}>
                  {save.clearedChapters.length}/5
                </div>
                <div style={{ fontSize: 11, color: '#b4bed6' }}>
                  Cup Progress
                </div>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              {hud.state === 'MATCH_WIN' &&
                nextChapter &&
                hud.mode === 'story' && (
                  <button
                    type="button"
                    className="ws-play-cta"
                    onClick={() =>
                      handleLaunch(
                        nextChapter.id,
                        'story',
                        hud.twoPlayerCoop,
                        equippedGear,
                      )
                    }
                  >
                    Next: {nextChapter.venue} ▸
                  </button>
                )}
              <button
                type="button"
                className="ws-shop-trigger"
                style={{ height: 42 }}
                onClick={() => setShopOpen(true)}
              >
                Pro Shop ({save.acorns}✦)
                {canAffordShopAction && <span className="ws-shop-dot" />}
              </button>
              <button
                type="button"
                className="ws-btn-sm"
                style={{ height: 42, padding: '0 16px' }}
                onClick={() =>
                  handleLaunch(
                    hud.venue,
                    hud.mode,
                    hud.twoPlayerCoop,
                    equippedGear,
                  )
                }
              >
                Rematch
              </button>
              <button
                type="button"
                className="ws-btn-sm"
                style={{ height: 42, padding: '0 16px' }}
                onClick={handleBackTitle}
              >
                Story Map
              </button>
              <Link
                href="/"
                className="ws-btn-sm"
                style={{ height: 42, padding: '0 16px' }}
              >
                Arcade
              </Link>
            </div>
          </div>
        </div>
      )}
      {/* ==================== ENZO'S COURT PRO SHOP MODAL ==================== */}
      {shopOpen && (
        <div className="ws-shop-overlay">
          <dialog
            open
            aria-label="Enzo's Court Pro Shop"
            className="ws-shop-card"
          >
            <div className="ws-shop-head">
              <div className="ws-shop-brand">
                <Image
                  src={portraitSrc('portrait-enzo')}
                  alt="Enzo Pro Shop Keeper"
                  width={56}
                  height={56}
                  unoptimized
                  className="ws-shop-portrait"
                />
                <div>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 900,
                      letterSpacing: '0.14em',
                      color: '#66f2ff',
                      textTransform: 'uppercase',
                    }}
                  >
                    Gear Forge &amp; Locker
                  </div>
                  <h2
                    style={{
                      margin: '2px 0 0',
                      fontSize: 22,
                      fontWeight: 900,
                      color: '#ffe066',
                    }}
                  >
                    Enzo&apos;s Court Pro Shop
                  </h2>
                  <div style={{ fontSize: 12, color: '#b4bed6' }}>
                    Upgrade paddles up to Lv. {MAX_GEAR_LEVEL} or unlock rival
                    gear early with Golden Acorns!
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div className="ws-acorn-pill">
                  <span>✦</span>
                  <span>{save.acorns} Acorns</span>
                </div>
                <button
                  type="button"
                  className="ws-btn-sm"
                  onClick={() => setShopOpen(false)}
                >
                  Close
                </button>
              </div>
            </div>

            <div className="ws-shop-grid">
              {GEAR_ORDER.map((gid) => {
                const def = GEAR_DEFS[gid];
                const owned = save.unlockedGear.includes(gid);
                const equipped = save.equippedGear === gid;
                const lv = getGearLevel(save, gid);
                const stats = getEffectiveGearStats(gid, lv);
                const nextStats =
                  lv < MAX_GEAR_LEVEL
                    ? getEffectiveGearStats(gid, lv + 1)
                    : null;
                const upgCost = getGearUpgradeCost(gid, lv);
                const isMax = lv >= MAX_GEAR_LEVEL;
                const unlockCh = CHAPTERS.find((c) => c.unlockGear === gid);

                const spdPct = Math.min(
                  100,
                  Math.round((stats.speedMul - 0.9) * 230),
                );
                const pwrPct = Math.min(
                  100,
                  Math.round((stats.powerMul - 0.9) * 200),
                );
                const pryPct = Math.min(
                  100,
                  Math.round((stats.parryBonus / 0.14) * 100),
                );
                const sprPct = Math.min(
                  100,
                  Math.round((stats.spiritBonus / 13) * 100),
                );

                return (
                  <div
                    key={gid}
                    className={`ws-gear-tile${equipped ? ' equipped' : ''}${!owned ? ' locked' : ''}`}
                  >
                    <div>
                      <div className="ws-gear-top">
                        <div
                          style={{
                            fontSize: 14,
                            fontWeight: 900,
                            color: equipped ? '#ffe066' : '#f8f3e8',
                          }}
                        >
                          {def.name}
                        </div>
                        <span
                          className={`ws-gear-lv${!owned ? ' locked' : isMax ? ' max' : ''}`}
                        >
                          {!owned
                            ? 'LOCKED'
                            : isMax
                              ? `Lv. ${lv} ★ MAX`
                              : `Lv. ${lv} / ${MAX_GEAR_LEVEL}`}
                        </span>
                      </div>
                      <p
                        style={{
                          margin: '5px 0 8px',
                          fontSize: 11.5,
                          lineHeight: 1.35,
                          color: '#b4bed6',
                        }}
                      >
                        {def.tagline}
                        {!owned && unlockCh && (
                          <span
                            style={{
                              display: 'block',
                              color: '#88f7bf',
                              marginTop: 2,
                            }}
                          >
                            Free on {unlockCh.numLabel} Clear · or Buy Early
                          </span>
                        )}
                      </p>

                      <div className="ws-gear-stats">
                        <div className="ws-stat-row">
                          <span>Speed</span>
                          <div className="ws-stat-bar">
                            <div
                              className="ws-stat-fill"
                              style={{ width: `${spdPct}%` }}
                            />
                          </div>
                          <span
                            style={{ textAlign: 'right', color: '#f8f3e8' }}
                          >
                            {Math.round(stats.speedMul * 100)}%
                            {owned && nextStats && (
                              <span style={{ color: '#88f7bf' }}>
                                +
                                {Math.round(
                                  (nextStats.speedMul - stats.speedMul) * 100,
                                )}
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="ws-stat-row">
                          <span>Power</span>
                          <div className="ws-stat-bar">
                            <div
                              className="ws-stat-fill"
                              style={{ width: `${pwrPct}%` }}
                            />
                          </div>
                          <span
                            style={{ textAlign: 'right', color: '#f8f3e8' }}
                          >
                            {Math.round(stats.powerMul * 100)}%
                            {owned && nextStats && (
                              <span style={{ color: '#88f7bf' }}>
                                +
                                {Math.round(
                                  (nextStats.powerMul - stats.powerMul) * 100,
                                )}
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="ws-stat-row">
                          <span>Parry</span>
                          <div className="ws-stat-bar">
                            <div
                              className="ws-stat-fill"
                              style={{ width: `${pryPct}%` }}
                            />
                          </div>
                          <span
                            style={{ textAlign: 'right', color: '#f8f3e8' }}
                          >
                            +{Math.round(stats.parryBonus * 1000)}ms
                          </span>
                        </div>
                        <div className="ws-stat-row">
                          <span>Spirit</span>
                          <div className="ws-stat-bar">
                            <div
                              className="ws-stat-fill"
                              style={{ width: `${sprPct}%` }}
                            />
                          </div>
                          <span
                            style={{ textAlign: 'right', color: '#f8f3e8' }}
                          >
                            +{stats.spiritBonus}
                            {owned &&
                              nextStats &&
                              nextStats.spiritBonus > stats.spiritBonus && (
                                <span style={{ color: '#88f7bf' }}>
                                  +{nextStats.spiritBonus - stats.spiritBonus}
                                </span>
                              )}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="ws-gear-actions">
                      {!owned ? (
                        <button
                          type="button"
                          className="ws-gear-btn buy"
                          disabled={save.acorns < def.buyCost}
                          onClick={() => handleShopBuy(gid)}
                        >
                          Unlock · {def.buyCost}✦
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            className={`ws-gear-btn ${equipped ? 'equipped' : 'equip'}`}
                            disabled={equipped}
                            onClick={() => handleShopEquip(gid)}
                          >
                            {equipped ? 'Equipped ✓' : 'Equip'}
                          </button>
                          <button
                            type="button"
                            className="ws-gear-btn upgrade"
                            disabled={upgCost === null || save.acorns < upgCost}
                            onClick={() => handleShopUpgrade(gid)}
                          >
                            {upgCost === null
                              ? 'MAX ★'
                              : `Upgrade · ${upgCost}✦`}
                          </button>
                        </>
                      )}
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
