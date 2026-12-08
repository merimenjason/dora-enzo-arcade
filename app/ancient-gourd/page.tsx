'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DT,
  EMPTY_INPUT,
  HERO_DEFS,
  HERO_ORDER,
  ITEM_DEFS,
  ITEM_ORDER,
  MAX_ITEMS,
  SAVE_KEY,
  WORLD_SIZE,
  buyItem,
  createDefaultSave,
  createMatch,
  getPlayerHero,
  issueMoveOrder,
  parseSave,
  recordMatchResult,
  serializeSave,
  startMatch,
  stepMatch,
  activateItemSlot,
  type AncientGourdGame,
  type AncientGourdSave,
  type Difficulty,
  type GamePhase,
  type HeroId,
  type HeroUnit,
  type ItemId,
  type MatchSummary,
} from '@/lib/ancient-gourd-game';
import {
  AncientGourdScene,
  renderHeroPortrait,
} from '@/lib/ancient-gourd-scene';
import { AncientGourdSound } from './sound';
import './ancient-gourd.css';

const SOUND_KEY = 'ancient-gourd-sound-v1';

interface HudSnap {
  phase: GamePhase;
  time: number;
  radiantKills: number;
  direKills: number;
  runeLabel: string;
  bannerText: string | null;
  player: HeroUnit;
  allHeroes: HeroUnit[];
  summary: MatchSummary | null;
}

function makeHud(g: AncientGourdGame): HudSnap {
  const player = getPlayerHero(g);
  return {
    phase: g.phase,
    time: g.time,
    radiantKills: g.radiantKills,
    direKills: g.direKills,
    runeLabel: g.rune
      ? `Rune: ${g.rune.name}`
      : `Rune ${Math.max(0, Math.ceil(g.runeTimer))}s`,
    bannerText: g.bannerText,
    player: {
      ...player,
      cooldowns: [...player.cooldowns] as [number, number, number, number],
      items: [...player.items],
      itemCooldowns: { ...player.itemCooldowns },
    },
    allHeroes: g.heroes.map((h) => ({ ...h })),
    summary: g.summary,
  };
}

function readSave(): AncientGourdSave {
  try {
    return parseSave(localStorage.getItem(SAVE_KEY));
  } catch {
    return createDefaultSave();
  }
}

function writeSave(s: AncientGourdSave): void {
  try {
    localStorage.setItem(SAVE_KEY, serializeSave(s));
  } catch {
    // ignore
  }
}

export default function AncientGourdPage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const portraitRef = useRef<HTMLCanvasElement | null>(null);

  const gameRef = useRef<AncientGourdGame | null>(null);
  const sceneRef = useRef<AncientGourdScene | null>(null);
  const soundRef = useRef<AncientGourdSound | null>(null);
  const saveRef = useRef<AncientGourdSave>(createDefaultSave());

  const keysRef = useRef<Set<string>>(new Set());
  const aimWorldRef = useRef<{ x: number; y: number }>({
    x: WORLD_SIZE * 0.5,
    y: WORLD_SIZE * 0.5,
  });
  const pendingCastRef = useRef<-1 | 0 | 1 | 2 | 3>(-1);
  const pendingItemRef = useRef<number>(-1);
  const pendingDenyRef = useRef(false);
  const pendingStopRef = useRef(false);
  const pendingSnapCamRef = useRef(false);
  const shopOpenRef = useRef(false);
  const endedRecordedRef = useRef(false);

  const [hud, setHud] = useState<HudSnap>(() =>
    makeHud(createMatch('dora', 'classic', 12901, false)),
  );
  const [save, setSave] = useState<AncientGourdSave>(() => createDefaultSave());
  const [draftHero, setDraftHero] = useState<HeroId>('dora');
  const [draftDiff, setDraftDiff] = useState<Difficulty>('classic');
  const [shopOpen, setShopOpen] = useState(false);
  const [muted, setMuted] = useState(false);

  const drawPortraitNow = useCallback((heroId: HeroId) => {
    const pc = portraitRef.current;
    if (!pc) return;
    const pctx = pc.getContext('2d');
    if (pctx) renderHeroPortrait(pctx, heroId, pc.width);
  }, []);

  useEffect(() => {
    const loaded = readSave();
    saveRef.current = loaded;

    const g = createMatch(
      loaded.preferredHero,
      loaded.difficulty,
      12901,
      false,
    );
    gameRef.current = g;
    const scene = new AncientGourdScene();
    sceneRef.current = scene;

    const snd = new AncientGourdSound();
    let savedMute = false;
    try {
      savedMute = localStorage.getItem(SOUND_KEY) === '1';
      snd.muted = savedMute;
    } catch {
      // ignore
    }
    soundRef.current = snd;

    const onKeyDown = (e: KeyboardEvent) => {
      if (shopOpenRef.current) {
        if (e.code === 'Escape' || e.code === 'KeyB') {
          shopOpenRef.current = false;
          setShopOpen(false);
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

      const cur = gameRef.current;
      if (!cur || cur.phase !== 'playing') return;

      if (e.code === 'KeyQ' && !e.repeat) pendingCastRef.current = 0;
      else if (e.code === 'KeyW' && !e.repeat) pendingCastRef.current = 1;
      else if (e.code === 'KeyE' && !e.repeat) pendingCastRef.current = 2;
      else if (e.code === 'KeyR' && !e.repeat) pendingCastRef.current = 3;
      else if ((e.code === 'KeyD' || e.code === 'KeyA') && !e.repeat)
        pendingDenyRef.current = true;
      else if (e.code === 'KeyS' && !e.repeat) pendingStopRef.current = true;
      else if (e.code === 'Space') pendingSnapCamRef.current = true;
      else if (e.code === 'KeyB' && !e.repeat) {
        shopOpenRef.current = true;
        setShopOpen(true);
      } else if (e.code === 'KeyP' && !e.repeat) {
        cur.phase = 'paused';
        setHud(makeHud(cur));
      } else if (e.code >= 'Digit1' && e.code <= 'Digit6' && !e.repeat) {
        pendingItemRef.current = Number(e.code.slice(5)) - 1;
      } else {
        keysRef.current.add(e.code);
      }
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
        setSave(loaded);
        setDraftHero(loaded.preferredHero);
        setDraftDiff(loaded.difficulty);
        setMuted(savedMute);
        setHud(makeHud(g));
        drawPortraitNow(loaded.preferredHero);
      }

      const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
      lastTs = ts;
      accum += dt;

      const cur = gameRef.current;
      const sc = sceneRef.current;
      const canvas = canvasRef.current;

      if (cur && sc && canvas) {
        while (accum >= DT) {
          accum -= DT;
          const k = keysRef.current;
          const inp = { ...EMPTY_INPUT };
          if (cur.phase === 'playing' && !shopOpenRef.current) {
            if (k.has('ArrowLeft')) inp.moveX -= 1;
            if (k.has('ArrowRight')) inp.moveX += 1;
            if (k.has('ArrowUp')) inp.moveY -= 1;
            if (k.has('ArrowDown')) inp.moveY += 1;
            inp.aimX = aimWorldRef.current.x;
            inp.aimY = aimWorldRef.current.y;
            inp.castSlot = pendingCastRef.current;
            inp.useItemSlot = pendingItemRef.current;
            inp.denyPressed = pendingDenyRef.current;
            inp.stopPressed = pendingStopRef.current;
            pendingCastRef.current = -1;
            pendingItemRef.current = -1;
            pendingDenyRef.current = false;
            pendingStopRef.current = false;
          }

          stepMatch(cur, inp, DT);
          if (cur.events.length > 0) {
            snd.playEvents(cur.events);
          }

          if (cur.phase === 'ended' && !endedRecordedRef.current) {
            endedRecordedRef.current = true;
            const updated = recordMatchResult(saveRef.current, cur);
            saveRef.current = updated;
            writeSave(updated);
            setSave(updated);
            setHud(makeHud(cur));
          }
        }

        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const tw = Math.max(1, Math.round(rect.width * dpr));
        const th = Math.max(1, Math.round(rect.height * dpr));
        if (canvas.width !== tw || canvas.height !== th) {
          canvas.width = tw;
          canvas.height = th;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          sc.render(
            ctx,
            cur,
            rect.width,
            rect.height,
            dt,
            pendingSnapCamRef.current,
          );
          pendingSnapCamRef.current = false;
        }

        const mm = minimapRef.current;
        if (mm) {
          const mmCtx = mm.getContext('2d');
          if (mmCtx) sc.renderMinimap(mmCtx, cur, mm.width);
        }

        tickCount++;
        if (tickCount % 4 === 0) {
          setHud(makeHud(cur));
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
      snd.dispose();
    };
  }, [drawPortraitNow]);

  const screenToWorld = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    const sc = sceneRef.current;
    if (!canvas || !sc) return { x: WORLD_SIZE * 0.5, y: WORLD_SIZE * 0.5 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: clientX - rect.left - rect.width * 0.5 + sc.camX,
      y: clientY - rect.top - rect.height * 0.5 + sc.camY,
    };
  };

  const handleCanvasMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    aimWorldRef.current = screenToWorld(e.clientX, e.clientY);
  };

  const handleCanvasDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cur = gameRef.current;
    if (!cur || cur.phase !== 'playing') return;
    const wpt = screenToWorld(e.clientX, e.clientY);
    aimWorldRef.current = wpt;
    issueMoveOrder(cur, wpt.x, wpt.y);
  };

  const handleMinimapDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const mm = minimapRef.current;
    const cur = gameRef.current;
    if (!mm || !cur || cur.phase !== 'playing') return;
    const r = mm.getBoundingClientRect();
    const wx = ((e.clientX - r.left) / r.width) * WORLD_SIZE;
    const wy = ((e.clientY - r.top) / r.height) * WORLD_SIZE;
    issueMoveOrder(cur, wx, wy);
  };

  const handleLaunchMatch = () => {
    const base =
      gameRef.current ?? createMatch(draftHero, draftDiff, 12901, false);
    const next = startMatch(base, draftHero, draftDiff);
    gameRef.current = next;
    endedRecordedRef.current = false;
    pendingSnapCamRef.current = true;
    const nextSave: AncientGourdSave = {
      ...saveRef.current,
      preferredHero: draftHero,
      difficulty: draftDiff,
    };
    saveRef.current = nextSave;
    writeSave(nextSave);
    setSave(nextSave);
    setHud(makeHud(next));
    drawPortraitNow(draftHero);
    soundRef.current?.playUiTick();
  };

  const handleBuyItem = (id: ItemId) => {
    const cur = gameRef.current;
    if (!cur) return;
    const p = getPlayerHero(cur);
    if (buyItem(cur, p, id)) {
      soundRef.current?.playEvents(cur.events);
      setHud(makeHud(cur));
    }
  };

  const handleUseSlot = (slotIdx: number) => {
    const cur = gameRef.current;
    if (!cur || cur.phase !== 'playing') return;
    const p = getPlayerHero(cur);
    if (
      activateItemSlot(
        cur,
        p,
        slotIdx,
        aimWorldRef.current.x,
        aimWorldRef.current.y,
      )
    ) {
      soundRef.current?.playEvents(cur.events);
      setHud(makeHud(cur));
    }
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

  const player = hud.player;
  const heroDef = HERO_DEFS[player.heroId];
  const mins = Math.floor(hud.time / 60);
  const secs = Math.floor(hud.time % 60);
  const clockStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  return (
    <main className="ag-root">
      <div className="ag-viewport">
        {/* Top Bar & Scoreboard */}
        <header className="ag-top-bar">
          <div className="ag-top-cluster">
            <Link href="/" className="ag-chip">
              ← Arcade
            </Link>
            <span className="ag-chip">
              LH/DN: {player.lastHits}/{player.denies}
            </span>
            <span className="ag-chip">
              K/D/A: {player.kills}/{player.deaths}/{player.assists}
            </span>
          </div>

          <div className="ag-top-cluster">
            <button
              type="button"
              className="ag-chip"
              onClick={() => {
                const cur = gameRef.current;
                if (
                  cur &&
                  (cur.phase === 'playing' || cur.phase === 'paused')
                ) {
                  cur.phase = cur.phase === 'playing' ? 'paused' : 'playing';
                  setHud(makeHud(cur));
                }
              }}
            >
              {hud.phase === 'paused' ? 'Resume [P]' : 'Pause [P]'}
            </button>
            <button
              type="button"
              className="ag-chip"
              onClick={() => {
                const cur = gameRef.current;
                if (cur) {
                  cur.phase = 'draft';
                  setHud(makeHud(cur));
                }
              }}
            >
              Hero Draft
            </button>
            <button
              type="button"
              className="ag-chip"
              onClick={handleToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            >
              {muted ? '🔇' : '🔊'}
            </button>
          </div>
        </header>

        <div className="ag-scoreboard">
          <div className="ag-team-score rad">
            <span>RADIANT</span>
            <span className="ag-score-num">{hud.radiantKills}</span>
          </div>
          <div className="ag-clock-box">
            <span className="ag-clock-time">{clockStr}</span>
            <span className="ag-clock-sub">{hud.runeLabel}</span>
          </div>
          <div className="ag-team-score dire">
            <span className="ag-score-num">{hud.direKills}</span>
            <span>DIRE</span>
          </div>
        </div>

        {hud.bannerText && <div className="ag-banner">{hud.bannerText}</div>}

        <canvas
          ref={canvasRef}
          className="ag-canvas"
          onPointerMove={handleCanvasMove}
          onPointerDown={handleCanvasDown}
          onContextMenu={(e) => e.preventDefault()}
        />
      </div>

      {/* Authentic Dota 2 Bottom Console HUD */}
      <footer className="ag-hud">
        <div className="ag-minimap-wrap">
          <canvas
            ref={minimapRef}
            width={148}
            height={148}
            className="ag-minimap"
            onPointerDown={handleMinimapDown}
          />
          <span style={{ fontSize: 10, color: '#94a3b8', fontWeight: 700 }}>
            Click minimap to march
          </span>
        </div>

        <div className="ag-center-hud">
          <div className="ag-hero-row">
            <div className="ag-portrait-wrap">
              <canvas
                ref={portraitRef}
                width={72}
                height={72}
                className="ag-portrait"
              />
              <span className="ag-lvl-badge">{player.level}</span>
            </div>

            <div className="ag-skills-col">
              <div className="ag-hero-meta">
                <div>
                  <span className="ag-hero-name">
                    {heroDef.name} · {heroDef.title}
                  </span>
                  {player.aegis && (
                    <span
                      style={{
                        marginLeft: 8,
                        fontSize: 11,
                        fontWeight: 900,
                        color: '#fde047',
                      }}
                    >
                      ✦ AEGIS
                    </span>
                  )}
                </div>
                <span className="ag-hero-stats">
                  ATK {player.atk} · ARM {player.armor.toFixed(1)} · SPD{' '}
                  {Math.round(player.speed)} · [D/A] Deny · [Arrows/Click] Move
                </span>
              </div>

              <div className="ag-skill-grid">
                {heroDef.skills.map((sk, idx) => {
                  const cd = player.cooldowns[idx];
                  return (
                    <button
                      key={sk.key}
                      type="button"
                      className={`ag-skill-btn${idx === 3 ? ' ult' : ''}`}
                      title={`${sk.name} (${sk.manaCost} MP, ${sk.cooldown}s CD): ${sk.description}`}
                      onClick={() => {
                        pendingCastRef.current = idx as 0 | 1 | 2 | 3;
                      }}
                    >
                      <div className="ag-skill-top">
                        <span className="ag-skill-key">{sk.key}</span>
                        <span className="ag-skill-mp">{sk.manaCost}</span>
                      </div>
                      <div className="ag-skill-name">{sk.name}</div>
                      {cd > 0.05 && (
                        <div className="ag-cd-overlay">{cd.toFixed(1)}</div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="ag-bars">
            <div className="ag-bar-track">
              <div
                className="ag-bar-fill hp"
                style={{
                  width: `${Math.max(0, (player.hp / Math.max(1, player.maxHp)) * 100)}%`,
                }}
              />
              <span className="ag-bar-text">
                {player.respawnTimer > 0
                  ? `RESPAWNING IN ${player.respawnTimer.toFixed(1)}s`
                  : `${Math.ceil(player.hp)} / ${player.maxHp}`}
              </span>
            </div>
            <div className="ag-bar-track mp">
              <div
                className="ag-bar-fill mp"
                style={{
                  width: `${Math.max(0, (player.mp / Math.max(1, player.maxMp)) * 100)}%`,
                }}
              />
              <span className="ag-bar-text">
                {Math.floor(player.mp)} / {player.maxMp}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Gold, 6-Slot Inventory, & Secret Shop Button */}
        <div className="ag-bag-panel">
          <div className="ag-bag-top">
            <span
              style={{
                fontSize: 11,
                fontWeight: 800,
                textTransform: 'uppercase',
                color: '#94a3b8',
              }}
            >
              Inventory [1–6]
            </span>
            <span className="ag-gold">🪙 {Math.floor(player.gold)}g</span>
          </div>

          <div className="ag-inv-grid">
            {Array.from({ length: MAX_ITEMS }).map((_, idx) => {
              const id = player.items[idx];
              const def = id ? ITEM_DEFS[id] : null;
              const cd = id ? (player.itemCooldowns[id] ?? 0) : 0;
              return (
                <button
                  key={idx}
                  type="button"
                  className={`ag-inv-slot${def ? ' filled' : ''}`}
                  title={def ? `${def.name}: ${def.description}` : 'Empty Slot'}
                  onClick={() => handleUseSlot(idx)}
                >
                  {def ? (
                    <>
                      <span>{def.glyph}</span>
                      <span>{def.shortName}</span>
                    </>
                  ) : (
                    <span style={{ opacity: 0.35 }}>{idx + 1}</span>
                  )}
                  {cd > 0.05 && (
                    <div className="ag-cd-overlay" style={{ fontSize: 12 }}>
                      {cd.toFixed(0)}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <div className="ag-bag-actions">
            <button
              type="button"
              className="ag-shop-btn"
              onClick={() => {
                shopOpenRef.current = true;
                setShopOpen(true);
              }}
            >
              Secret Shop [B]
            </button>
            <button
              type="button"
              className="ag-chip"
              onClick={() => {
                pendingDenyRef.current = true;
              }}
              title="Deny a low-HP allied creep (D or A)"
            >
              Deny [D]
            </button>
          </div>
        </div>
      </footer>

      {/* Hero Draft Screen */}
      {hud.phase === 'draft' && (
        <section className="ag-overlay">
          <div className="ag-modal-card">
            <div
              style={{
                fontSize: 11,
                fontWeight: 900,
                letterSpacing: '0.18em',
                color: '#4ade80',
                textTransform: 'uppercase',
              }}
            >
              GAME 129 · 3v3 DOTA 2 CHINCHILLA MOBA
            </div>
            <h1
              style={{
                margin: '4px 0 6px',
                fontSize: 32,
                fontWeight: 900,
                color: '#fef08a',
              }}
            >
              Defense of the Ancient Gourd
            </h1>
            <p
              style={{
                margin: 0,
                fontSize: 13,
                color: '#cbd5e1',
                lineHeight: 1.5,
              }}
            >
              Draft your hero for a 3v3 battle across the Andean River! Last-hit
              enemy creeps for gold, <strong>Deny [D/A]</strong> your own low-HP
              creeps, contest River Runes, slay{' '}
              <strong>Roshan Iron-Condor</strong> for the reviving Aegis, and
              shatter the Dire Ancient.
            </p>

            <div className="ag-draft-grid">
              {HERO_ORDER.map((hid) => {
                const d = HERO_DEFS[hid];
                const wins = save.heroWins[hid] ?? 0;
                return (
                  <button
                    key={hid}
                    type="button"
                    className={`ag-hero-card${draftHero === hid ? ' active' : ''}`}
                    onClick={() => {
                      setDraftHero(hid);
                      drawPortraitNow(hid);
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 2,
                      }}
                    >
                      <strong style={{ fontSize: 14, color: d.accentHex }}>
                        {d.name}
                      </strong>
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 900,
                          color: '#fde047',
                        }}
                      >
                        {d.attr} {wins > 0 ? `· ${wins}W` : ''}
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: 11.5,
                        fontWeight: 700,
                        color: '#e2e8f0',
                        marginBottom: 4,
                      }}
                    >
                      {d.title}
                    </div>
                    <div style={{ fontSize: 10.5, color: '#94a3b8' }}>
                      {d.skills.map((s) => `${s.key}: ${s.name}`).join(' · ')}
                    </div>
                  </button>
                );
              })}
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <span
                  style={{ fontSize: 12, color: '#94a3b8', fontWeight: 700 }}
                >
                  Bot Skill:
                </span>
                {(['breezy', 'classic', 'immortal'] as const).map((diff) => (
                  <button
                    key={diff}
                    type="button"
                    className="ag-chip"
                    style={{
                      borderColor:
                        draftDiff === diff
                          ? '#fde047'
                          : 'rgba(148,163,184,0.3)',
                      color: draftDiff === diff ? '#fef08a' : '#cbd5e1',
                    }}
                    onClick={() => setDraftDiff(diff)}
                  >
                    {diff.toUpperCase()}
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="ag-primary-btn"
                onClick={handleLaunchMatch}
              >
                Lock In {HERO_DEFS[draftHero].name} → Enter Battle
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Secret Shop Native <dialog> */}
      {shopOpen && (
        <dialog open className="ag-dialog" aria-label="Secret Shop">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingBottom: 10,
              borderBottom: '1px solid rgba(148,163,184,0.2)',
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: 19, color: '#fde047' }}>
                Enzo’s Secret Shop
              </h2>
              <span style={{ fontSize: 12, color: '#94a3b8' }}>
                Click any relic to buy instantly (Active items bind to Keys 1–6)
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="ag-gold">🪙 {Math.floor(player.gold)}g</span>
              <button
                type="button"
                className="ag-chip"
                onClick={() => {
                  shopOpenRef.current = false;
                  setShopOpen(false);
                }}
              >
                Close [Esc]
              </button>
            </div>
          </div>

          <div className="ag-shop-grid">
            {ITEM_ORDER.map((id) => {
              const it = ITEM_DEFS[id];
              const owned = player.items.includes(id);
              const canBuy =
                !owned &&
                player.gold >= it.cost &&
                player.items.length < MAX_ITEMS;
              return (
                <button
                  key={id}
                  type="button"
                  className="ag-hero-card"
                  disabled={!canBuy}
                  style={{
                    opacity: owned ? 0.65 : canBuy ? 1 : 0.45,
                    borderColor: owned
                      ? '#4ade80'
                      : canBuy
                        ? it.color
                        : 'rgba(148,163,184,0.2)',
                  }}
                  onClick={() => handleBuyItem(id)}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      marginBottom: 3,
                    }}
                  >
                    <strong style={{ color: it.color }}>
                      {it.glyph} {it.name}
                    </strong>
                    <span
                      style={{
                        fontFamily: 'monospace',
                        fontWeight: 900,
                        color: owned ? '#4ade80' : '#fde047',
                      }}
                    >
                      {owned ? 'OWNED' : `${it.cost}g`}
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: '#cbd5e1' }}>
                    {it.description}
                  </div>
                </button>
              );
            })}
          </div>
        </dialog>
      )}

      {/* Post-Match Dota 2 Scoreboard */}
      {hud.phase === 'ended' && hud.summary && (
        <section className="ag-overlay">
          <div className="ag-modal-card">
            <div
              style={{
                fontSize: 11,
                fontWeight: 900,
                letterSpacing: '0.16em',
                color: hud.summary.winner === 'radiant' ? '#4ade80' : '#fb7185',
              }}
            >
              MATCH COMPLETE · {Math.floor(hud.summary.durationSec / 60)}m{' '}
              {hud.summary.durationSec % 60}s · MVP: {hud.summary.mvpHeroName}
            </div>
            <h2
              style={{
                margin: '4px 0 8px',
                fontSize: 30,
                color: hud.summary.winner === 'radiant' ? '#fef08a' : '#fda4af',
              }}
            >
              {hud.summary.winner === 'radiant'
                ? 'RADIANT VICTORY!'
                : 'DIRE VICTORY!'}
            </h2>

            <table className="ag-table">
              <thead>
                <tr>
                  <th>Hero</th>
                  <th>Team</th>
                  <th>Lvl</th>
                  <th>K / D / A</th>
                  <th>LH / DN</th>
                  <th>Hero Dmg</th>
                  <th>Tower Dmg</th>
                </tr>
              </thead>
              <tbody>
                {hud.allHeroes.map((h) => (
                  <tr key={h.id}>
                    <td style={{ fontWeight: h.isPlayer ? 900 : 600 }}>
                      {h.name} {h.isPlayer ? '(YOU)' : ''}
                    </td>
                    <td
                      style={{
                        color: h.team === 'radiant' ? '#4ade80' : '#fb7185',
                        fontWeight: 800,
                      }}
                    >
                      {h.team.toUpperCase()}
                    </td>
                    <td>{h.level}</td>
                    <td>
                      {h.kills}/{h.deaths}/{h.assists}
                    </td>
                    <td>
                      {h.lastHits}/{h.denies}
                    </td>
                    <td>{Math.round(h.heroDamage)}</td>
                    <td>{Math.round(h.towerDamage)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="ag-primary-btn"
                onClick={handleLaunchMatch}
              >
                Play Rematch
              </button>
              <button
                type="button"
                className="ag-chip"
                onClick={() => {
                  const cur = gameRef.current;
                  if (cur) {
                    cur.phase = 'draft';
                    setHud(makeHud(cur));
                  }
                }}
              >
                Change Hero
              </button>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
