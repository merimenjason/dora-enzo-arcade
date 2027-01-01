'use client';

import Link from 'next/link';
import Image from 'next/image';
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
  lightsRemaining,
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
  sealCost,
  sealBonus,
  upgradeSeal,
  skipDraft,
  equipRelic,
  reroll,
  inscribe,
  paired,
  isTrial,
  cutGrade,
} from '@/lib/silkspine-game';
import { SilkspineRenderer } from '@/lib/silkspine-scene';
import { SilkspineAudio } from '@/lib/silkspine-sound';
import { PARTS, ACT_HINTS } from '@/lib/silkspine-guardians';
import { Painting } from '@/lib/silkspine-painting';
import './silkspine.css';

const asset = (name: string) => '/art/silkspine/' + name + '.webp';
const modes = {
  standard: 'The Painted Pilgrimage',
  daily: 'Daily Seeded Scroll',
  hunt: 'Guardian Hunt',
  rush: 'The Black Scroll',
  ascension: 'Eclipse Ascension',
  trial: 'Brushstroke Trials',
  lanterns: 'Hundred Lanterns',
  endless: 'Endless Eclipse',
};
const controls = [
  ['Space / Left click', 'Hold to swing. Release on gold for a perfect cut.'],
  ['WASD / Arrows', 'Steer and pump the swing. W reels in, S extends. Press up and away at a wall to kick off.'],
  ['Mouse', 'Point at a lantern, enemy or lotus. Point again to direct the cut.'],
  ['Shift / Right click', 'Slow time to line up a cut. Strike orbs in focus to reflect them.'],
  ['E / Q', 'Dash through a target or transfer to a different anchor mid-swing.'],
  ['P / Esc', 'Pause and change aim assist or inspect your equipped seals.'],
];
function utcDateKey(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

function snapOf(s: SilkspineState) {
  const boss = s.enemies.find((e) => e.alive && e.isBoss);
  // Copy mutable entities so React sees one consistent frame.
  return {
    ...s,
    player: { ...s.player },
    save: { ...s.save },
    boss: boss && { ...boss },
    enemiesLeft: s.enemies.filter((e) => e.alive).length,
  };
}
export default function SilkspinePage() {
  const [gallery] = useState(() => new Painting());
  const printRef = useRef<HTMLCanvasElement>(null);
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

  const [hud, setHud] = useState(() => snapOf(createGameState()));
  const [printReady, setPrintReady] = useState(false);
  const [rank, setRank] = useState(0),
    [help, setHelp] = useState(false);
  const transferRef = useRef(false);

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
    if (s) setHud(snapOf(s));
  }, []);

  const unlockAudio = useCallback(() => {
    audioRef.current?.unlock();
  }, []);

  const play = (mode: SilkspineState['mode'] = 'standard', act = 0, difficulty = rank) => {
    unlockAudio();
    const s = stateRef.current;
    if (!s) return;
    pointerWorldRef.current = null;
    gallery.reset();
    setPrintReady(false);
    setSlot('');
    setReplace('');
    setHelp(false);
    const today = utcDateKey();
    setDateKey(today);
    dateKeyRef.current = today;
    startNewRun(s, {
      mode,
      dateKey: today,
      act,
      rank: difficulty,
      seed:
        mode === 'daily' || mode === 'trial' || mode === 'lanterns'
          ? undefined
          : window.crypto.getRandomValues(new Uint32Array(1))[0],
    });
    persist();
    syncHud();
  };

  const openPhase = useCallback(
    (ph: SilkspineState['phase']) => {
      unlockAudio();
      audioRef.current?.playUi(523.25);
      const s = stateRef.current;
      if (!s) return;
      if (ph === 'title') s.stance = s.save.selectedStance;
      s.phase = ph;
      s.paused = false;
      setAtelierMsg(null);
      syncHud();
    },
    [syncHud, unlockAudio],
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

    let rawSave = null;
    try {
      rawSave = window.localStorage.getItem(SAVE_KEY);
    } catch {
      /* Private browsing may block storage. */
    }
    const saved = parseSave(rawSave);
    const state = createGameState(164164, saved);
    stateRef.current = state;

    const audio = new SilkspineAudio();
    audio.setMuted(saved.muted);
    audioRef.current = audio;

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
          transfer: inp?.transfer ?? false,
          dashTap: inp?.dashTap ?? false,
          aimX: inp?.aimX ?? null,
          aimY: inp?.aimY ?? null,
        };
        for (let i = 0; i < n; i++) stepGame(state, input, FIXED_DT);
        persist();
        syncHud();
      },
    });

    const onReady = requestAnimationFrame(() => {
      setDateKey(dk);
      setIsTouch('ontouchstart' in window || navigator.maxTouchPoints > 0);
      syncHud();
      setReady(true);
    });

    const clearInput = () => {
      keysRef.current.clear();
      pointerDownRef.current =
        rightDownRef.current =
        touchTetherRef.current =
        touchFocusRef.current =
        queuedDashRef.current =
        transferRef.current =
          false;
      touchStickRef.current.active = false;
      pointerWorldRef.current = null;
    };
    window.addEventListener('blur', clearInput);
    const onVisibility = () => {
      if (document.hidden && state.phase === 'playing') {
        clearInput();
        state.paused = true;
        syncHud();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLSelectElement) return;
      audio.unlock();
      const k = e.key.toLowerCase();
      if (state.phase === 'playing' && !state.paused && ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k))
        e.preventDefault();
      if (e.repeat) return;
      if (k === 'escape' && state.phase === 'title') {
        setHelp(false);
        return;
      }
      if (k === 'q' && state.phase === 'playing' && !state.paused) transferRef.current = true;
      if (k === 'escape' && state.phase !== 'playing' && ['atelier', 'codex', 'hunts'].includes(state.phase)) {
        state.phase = 'title';
        syncHud();
        return;
      }
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k) && !pointerDownRef.current)
        pointerWorldRef.current = null;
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
      if (!keysRef.current.has(k) && k === 'e' && !state.paused && state.phase === 'playing') {
        queuedDashRef.current = true;
      }
      if (!state.paused && state.phase === 'playing') keysRef.current.add(k);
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

      const events: SilkspineState['events'] = [];
      while (acc >= FIXED_DT) {
        const input: InputState = {
          moveX: mx,
          moveY: my,
          tether,
          focus,
          transfer: transferRef.current,
          dashTap: queuedDashRef.current,
          aimX: pointerWorldRef.current ? pointerWorldRef.current.x : null,
          aimY: pointerWorldRef.current ? pointerWorldRef.current.y : null,
        };
        transferRef.current = false;
        queuedDashRef.current = false;
        stepGame(state, input, FIXED_DT);
        audio.update(state, FIXED_DT);
        gallery.record(state);
        events.push(...state.events);
        acc -= FIXED_DT;
      }

      if (events.length) state.events = events;
      if (events.some((e) => e.type === 'seal_shatter' || e.type === 'secret')) persist();
      if (state.phase !== prevPhase) {
        if (prevPhase === 'playing') {
          clearInput();
          if (['draft', 'victory', 'defeat'].includes(state.phase)) rendererRef.current?.render(state, rawDt);
        }
        prevPhase = state.phase;
        persist();
        syncHud();
      }

      if (state.phase === 'playing' && !state.paused) rendererRef.current?.render(state, rawDt);

      hudTimer += rawDt;
      if (state.phase === 'playing' && !state.paused && hudTimer >= 0.05) {
        hudTimer = 0;
        syncHud();
      }
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(onReady);
      cancelAnimationFrame(raf);
      delete (window as unknown as Record<string, unknown>).__silkspine;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInput);
      document.removeEventListener('visibilitychange', onVisibility);
      audio.dispose();
    };
  }, [gallery, persist, syncHud]);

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
    touchStickRef.current = {
      active: true,
      x: 0,
      y: 0,
      id: e.pointerId,
      cx: rect.left + rect.width / 2,
      cy: rect.top + rect.height / 2,
    };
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

  const { phase, act, player: p, save, boss, mode } = hud;
  const trial = isTrial(hud),
    paused = hud.paused,
    playing = phase === 'playing';
  const draft = phase === 'draft' || phase === 'shrine',
    fin = phase === 'victory' || phase === 'defeat';
  useEffect(() => {
    const canvas = printRef.current;
    if (fin && canvas)
      void gallery.draw(canvas, hud).then(() => {
        if (canvas.isConnected) setPrintReady(true);
      });
  }, [fin, gallery, hud]);
  const savePainting = () => {
    const canvas = printRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.download = 'Silkspine-' + hud.seed + '.png';
    a.href = canvas.toDataURL();
    a.click();
  };
  const daily = dailyScrollForDate(dateKey),
    dailyBonus = sealById(daily.bonusSealId);
  const apply = (f: (s: SilkspineState) => void) => {
    const s = stateRef.current;
    if (!s) return;
    unlockAudio();
    f(s);
    persist();
    syncHud();
    audioRef.current?.playUi(659.25);
  };
  const modal = phase !== 'title' && (!playing || paused);
  const aimControl = (
    <div className="ss-aim">
      <span>Aim</span>
      {(['classic', 'assisted', 'precision'] as const).map((a) => (
        <button
          key={a}
          aria-pressed={save.aim === a}
          onClick={() =>
            apply((s) => {
              s.save.aim = a;
            })
          }
        >
          {a}
        </button>
      ))}
    </div>
  );
  const instructions = (
    <>
      <div className="ss-help">
        {controls.map(([key, desc]) => (
          <div key={key}>
            <b>{key}</b>
            {desc}
          </div>
        ))}
      </div>
      {aimControl}
      <small>
        {save.aim === 'assisted'
          ? 'Aim near a foe for a gentle correction. With no input, Enzo picks the closest threat.'
          : save.aim === 'classic'
            ? 'Extra steering towards nearby targets. Aim away to override.'
            : 'Direct control. Point close to a target to latch, then guide your own release.'}
      </small>
    </>
  );
  const runHud = (
    <div className="ss-balance">
      {p.hp}/{p.maxHp} hearts　·　{p.ward} ward　·　{hud.runGold} gold
    </div>
  );
  const record = (id: string, i = 0, d = rank) => {
    const v = save.records[[id, i, d].join('-')];
    return v ? 'Best ' + (id === 'lanterns' ? v + ' lights' : (v / 100).toFixed(2) + 's') : '';
  };
  const back = (
    <button className="ss-back" onClick={() => openPhase('title')}>
      Title
    </button>
  );
  const menuTitle = (label: string, name: string) => (
    <div className="ss-heading">
      <small>{label}</small>
      <h2>{name}</h2>
    </div>
  );
  const [replace, setReplace] = useState(''),
    [slot, setSlot] = useState('');
  const retiring = hud.seals.length >= 8 ? (hud.seals.includes(replace) ? replace : hud.seals[0]) : undefined;
  const glyph = { gold: '金', silk: '絹', thunder: '雷', wave: '波', origami: '紙', ink: '墨' };
  const replacement = retiring && (
    <label>
      Replace　
      <select value={retiring} onChange={(e) => setReplace(e.target.value)}>
        {hud.seals.map((id) => (
          <option key={id} value={id}>
            {sealById(id)?.name}
          </option>
        ))}
      </select>
    </label>
  );
  const duos = activeDualScrolls(hud.seals);
  const loadout = (
    <details>
      <summary>
        {hud.seals.length}/8 seals　·　{hud.activeDuals.length}/2 dual scrolls　·　{paused ? 'Inspect build' : 'Upgrade & equip'}
      </summary>
      {duos.length > 2 && (
        <label>
          Switch out　
          <select
            value={hud.activeDuals.some((d) => d.id === slot) ? slot : hud.activeDuals[0]?.id}
            onChange={(e) => setSlot(e.target.value)}
          >
            {hud.activeDuals.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="ss-grid-3">
        {duos.map((d) => {
          const active = hud.activeDuals.some((x) => x.id === d.id);
          return (
            <button
              className="ss-card"
              key={d.id}
              aria-pressed={active}
              onClick={() => apply((s) => inscribe(s, d.id, hud.activeDuals.some((x) => x.id === slot) ? slot : undefined))}
            >
              <small>
                {active ? 'Equipped' : 'Switch in'} · {d.elements.join(' + ')}
              </small>
              <strong>{d.name}</strong>
              {d.desc}
            </button>
          );
        })}
      </div>
      <div className="ss-grid-4">
        {hud.seals.map((id) => {
          const k = sealById(id)!,
            cost = sealCost(hud, id);
          return (
            <div className="ss-card" key={id}>
              <small>
                Rank {hud.sealRanks[id] || 1} · {k.element}
              </small>
              <strong>{k.name}</strong>
              {k.shortDesc}
              <em>Per upgrade　{sealBonus(id)}</em>
              {!paused && cost > 0 && (
                <button disabled={cost > hud.runGold} onClick={() => apply((s) => upgradeSeal(s, id))}>
                  Upgrade · {cost} gold
                </button>
              )}
            </div>
          );
        })}
      </div>
    </details>
  );
  return (
    <main className="ss-root" data-ready={ready ? 'true' : 'false'} data-screen={phase}>
      <canvas
        ref={canvasRef}
        className="ss-canvas"
        onPointerDown={onCanvasDown}
        onPointerMove={onCanvasMove}
        onPointerUp={onCanvasUp}
        onPointerCancel={() => {
          pointerDownRef.current = rightDownRef.current = false;
        }}
        onPointerLeave={() => {
          pointerWorldRef.current = null;
          pointerDownRef.current = rightDownRef.current = false;
        }}
        onContextMenu={(e) => e.preventDefault()}
      />
      {!playing && !fin && phase !== 'draft' && (
        <div className="ss-ground">
          <Image
            width={1280}
            height={720}
            unoptimized
            loading="eager"
            alt=""
            src={asset(phase === 'title' ? 'title' : 'act-' + hud.actIndex)}
          />
          {phase === 'title' &&
            Array.from({ length: 23 }, (_, i) => (
              <i
                key={i}
                style={{
                  left: 20 + ((i * 23) % 77) + '%',
                  top: ((i * 67) % 98) + '%',
                  animationDelay: -i * 0.87 + 's',
                  animationDuration: 7 + (i % 6) + 's',
                }}
              />
            ))}
        </div>
      )}
      {!playing && (
        <nav className="ss-nav">
          <Link href="/">← Arcade</Link>
          {phase !== 'title' && back}
          <span />
          <b>◆　{draft || phase === 'route' || phase === 'shop' ? hud.runGold : save.bankGold} Gold Leaf</b>
          <button onClick={toggleMute} aria-pressed={!save.muted}>
            {save.muted ? 'Sound off' : 'Sound on'}
          </button>
        </nav>
      )}
      {phase === 'title' && !help && (
        <section className="ss-title">
          <div className="ss-kicker">
            <span>絹</span> Dora &amp; Enzo
          </div>
          <h1>Silkspine</h1>
          <div className="ss-brush" />
          <p>
            One thread. Four guardians.
            <br />
            Paint a path through the eclipse.
          </p>
          <button className="ss-play" onClick={() => play()} disabled={!ready}>
            <span>Unroll Scroll</span>
            <span>→</span>
          </button>
          <div className="ss-stance">
            {stanceById(save.selectedStance).name}　·　{save.equipped === -1 ? 'No relic' : PARTS[save.equipped][0]}
          </div>
          <div className="ss-home">
            <button onClick={() => openPhase('hunts')}>Hunts &amp; Trials</button>
            <button onClick={() => openPhase('atelier')}>Paper Atelier</button>
            <button title={stanceById(daily.stance).name + ' · ' + dailyBonus?.name} onClick={() => play('daily')}>
              Daily Seeded Scroll{!!save.dailyBestScores[dateKey] && <small>Best {save.dailyBestScores[dateKey]}</small>}
            </button>
            <button onClick={() => openPhase('codex')}>Scroll Codex</button>
          </div>
          <button className="ss-learn" onClick={() => setHelp(true)}>
            How to play　↗
          </button>
        </section>
      )}
      {playing && (
        <>
          <header className="ss-fight">
            <div className="ss-health">
              <div aria-label={p.hp + ' hearts, ' + p.ward + ' ward'}>
                {Array.from({ length: p.maxHp }, (_, i) => (
                  <i key={i} className={i < p.hp ? 'alive' : ''} />
                ))}
                {Array.from({ length: p.ward }, (_, i) => (
                  <i key={i} className="ward" />
                ))}
              </div>
              <div className="ss-meter">
                <i style={{ width: 100 * p.focusMeter + '%' }} />
              </div>
              <small>
                {p.focusActive ? 'Ink focus' : p.dashCd > 0 ? 'Dash · ' + p.dashCd.toFixed(1) + 's' : 'Dash ready'}　{' '}
                {p.combo >= 2 && '×' + p.combo}
              </small>
            </div>
            <div className="ss-objective">
              <small>
                {trial
                  ? modes[mode]
                  : boss
                    ? 'Guardian　/　' + ['I', 'II', 'III'][boss.phase - 1]
                    : 'Act ' + (hud.actIndex + 1) + '　·　' + hud.chamberInAct + ' / 4'}
              </small>
              <b>
                {trial
                  ? hud.trialStep +
                    (mode === 'trial' ? ' / 12' : ' lights') +
                    '　·　' +
                    (mode === 'lanterns' ? lightsRemaining(hud) : hud.runTime).toFixed(1) +
                    's'
                  : boss
                    ? boss.name
                    : act.name}
              </b>
              {boss ? (
                <div className="ss-meter">
                  <i style={{ width: (100 * boss.hp) / boss.maxHp + '%' }} />
                </div>
              ) : (
                !trial && (
                  <small>
                    {hud.waves > 1 ? 'Wave ' + hud.wave + '/' + hud.waves + '　·　' : ''}
                    {hud.enemiesLeft} remaining
                  </small>
                )
              )}
            </div>
            <div className="ss-actions">
              <b>{hud.runScore.toLocaleString('en-US')}</b>
              <button onClick={togglePause} aria-label="Pause">
                Ⅱ
              </button>
            </div>
          </header>
          <div className="ss-foot">
            <div>
              <small>{trial ? 'Trace the lights' : '◆ ' + hud.runGold + ' gold　·　' + hud.seals.length + '/8 seals'}</small>
              <strong>
                {p.tetherActive
                  ? ['Quick cut', 'Golden cleave', 'Perfect　·　release'][cutGrade(p.cleaveCharge)]
                  : 'Hold Space to swing'}
              </strong>
            </div>
            <div className="ss-talk">
              {trial ? (
                'Touch each marked lantern. Use Q mid-swing to change anchors.'
              ) : hud.enzoLineTimer > 0 ? (
                <>
                  <b>Enzo　</b>
                  {hud.enzoLine}
                </>
              ) : boss ? (
                'Shatter the seal with a charged cut. Upper and lower breaks yield different parts.'
              ) : (
                'Release on gold　·　Q transfer　·　E dash　·　Shift focus'
              )}
            </div>
            <div className="ss-active">
              {hud.activeDuals.map((d) => (
                <small key={d.id}>{d.name}</small>
              ))}
            </div>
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
                <button className="ss-touch-btn" onPointerDown={() => (queuedDashRef.current = true)}>
                  Dash
                </button>
                <button className="ss-touch-btn" onPointerDown={() => (transferRef.current = true)}>
                  Pass
                </button>
                <button
                  type="button"
                  className="ss-touch-btn focus"
                  onPointerDown={() => {
                    unlockAudio();
                    touchFocusRef.current = true;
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
        </>
      )}
      {(modal || help || paused) && (
        <div className={help ? 'ss-overlay ss-school' : 'ss-overlay'} key={phase + (paused ? 'pause' : '')}>
          <section className="ss-panel">
            {help && (
              <>
                {menuTitle('Brush school', 'How to play')}
                {instructions}
                <div className="ss-row">
                  <button onClick={() => setHelp(false)}>Back</button>
                  <button className="ss-primary" onClick={() => play('trial', 0)}>
                    Practice on lanterns
                  </button>
                </div>
              </>
            )}
            {paused && playing && (
              <>
                {menuTitle(modes[mode], 'Scroll Paused')}
                <div className="ss-row">
                  <button className="ss-primary" onClick={togglePause}>
                    Resume Scroll
                  </button>
                  <button onClick={toggleMute}>Sound {save.muted ? 'off' : 'on'}</button>
                  <button onClick={() => openPhase('title')}>Abandon run</button>
                </div>
                {instructions}
                {loadout}
              </>
            )}
            {phase === 'hunts' && (
              <>
                {menuTitle('Choose a challenge', 'Hunts & Trials')}
                <div className="ss-row">
                  Hunt rank{' '}
                  {[0, 1, 2, 3].map((n) => (
                    <button key={n} aria-pressed={n === rank} onClick={() => setRank(n)}>
                      {['Apprentice', 'Adept', 'Master', 'Eclipse'][n]}
                    </button>
                  ))}
                </div>
                <p>
                  {rank < 2
                    ? 'Hunts and the Black Scroll start with Gold Fracture and Kintsugi Mending. Break seals to restore Ward.'
                    : rank === 2
                      ? 'Master hunts start with New Lacquer. Perfect seal breaks restore Ward.'
                      : 'Eclipse hunts start with Gold Fracture alone. Bring your best stance and a relic.'}
                </p>
                <div className="ss-grid-4">
                  {ACTS.map((a, i) => (
                    <button className="ss-card" key={a.id} onClick={() => play('hunt', i)}>
                      <Image
                        width={384}
                        height={384}
                        unoptimized
                        loading="eager"
                        className="ss-mon"
                        alt=""
                        src={asset('boss-' + i)}
                      />
                      <strong>{a.bossName.split(',')[0]}</strong>
                      <small>
                        {PARTS[i * 2][1]}　/　{PARTS[i * 2 + 1][1]}
                      </small>
                      {ACT_HINTS[i]}
                      <em>{record('hunt', i) || 'Hunt guardian →'}</em>
                    </button>
                  ))}
                </div>
                <div className="ss-grid-3">
                  {(
                    [
                      ['rush', 'Face every guardian in order. Recover two hearts between duels.'],
                      ['ascension', 'A tougher campaign from rank one, with stronger monsters and faster attacks.'],
                      ['lanterns', 'Chase the glowing lanterns. Every catch buys a little more time.'],
                    ] as const
                  ).map(([id, info]) => (
                    <button key={id} className="ss-card" onClick={() => play(id)}>
                      <strong>{modes[id]}</strong>
                      {info}
                      <em>{record(id, 0, id === 'lanterns' ? 0 : id === 'ascension' ? Math.max(1, rank) : rank)}</em>
                    </button>
                  ))}
                </div>
                <h3>Brushstroke Trials</h3>
                <div className="ss-grid-4">
                  {ACTS.map((a, i) => (
                    <button key={i} onClick={() => play('trial', i)}>
                      {a.name}
                      <small>{record('trial', i, 0) || '12 lights'}</small>
                    </button>
                  ))}
                </div>
              </>
            )}
            {phase === 'atelier' && (
              <>
                {menuTitle('Bank · ' + save.bankGold + ' gold leaf', 'The Paper Atelier')}
                <div className="ss-row">
                  <button className="ss-primary" onClick={() => play()}>
                    Unroll Scroll →
                  </button>
                  {atelierMsg}
                </div>
                <h3>Choose a stance</h3>
                <div className="ss-grid-4">
                  {STANCE_LIST.map((st) => (
                    <button
                      className="ss-card"
                      key={st.id}
                      aria-pressed={save.selectedStance === st.id}
                      onClick={() => apply((s) => setAtelierMsg(buyStanceOrEquip(s, st.id).reason ?? null))}
                    >
                      <span className="ss-glyph" style={{ color: st.accent }}>
                        {st.kanji}
                      </span>
                      <strong>{st.name}</strong>
                      {st.desc}
                      <em>
                        {save.selectedStance === st.id
                          ? 'Equipped'
                          : save.unlockedStances.includes(st.id)
                            ? 'Equip'
                            : st.cost + ' gold'}
                      </em>
                    </button>
                  ))}
                </div>
                <h3>Guardian relics　·　Equip one</h3>
                <small>Break a seal above or below a guardian to collect a part. Spend one to craft a relic.</small>
                <div className="ss-grid-4">
                  {PARTS.map(([name, part, desc], i) => (
                    <button
                      className="ss-card"
                      key={name}
                      disabled={!save.parts[i] && !save.crafted.includes(i)}
                      aria-pressed={save.equipped === i}
                      onClick={() => apply((s) => equipRelic(s.save, i))}
                    >
                      <small>
                        {ACTS[i >> 1].bossName.split(',')[0]} · {i % 2 ? 'lower' : 'upper'} {part}
                      </small>
                      <strong>{name}</strong>
                      {desc}
                      <em>
                        {save.equipped === i
                          ? 'Remove'
                          : save.crafted.includes(i)
                            ? 'Equip'
                            : save.parts[i]
                              ? 'Craft & equip'
                              : 'Missing part'}
                      </em>
                    </button>
                  ))}
                </div>
                <h3>Permanent upgrades</h3>
                <div className="ss-grid-4">
                  {ATELIER_UPGRADES.map((u) => {
                    const n = save.upgrades[u.id];
                    return (
                      <button
                        key={u.id}
                        className="ss-card"
                        disabled={n >= u.maxRank}
                        onClick={() => apply((s) => setAtelierMsg(buyAtelierUpgrade(s, u.id).reason ?? null))}
                      >
                        <small>
                          Rank {n} / {u.maxRank}
                        </small>
                        <strong>{u.name}</strong>
                        {u.desc}
                        <em>{n >= u.maxRank ? 'Mastered' : u.baseCost + n * u.stepCost + ' gold'}</em>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
            {phase === 'codex' && (
              <>
                {menuTitle(
                  save.discoveredSeals.length +
                    ' / ' +
                    INK_SEALS.length +
                    ' seals　·　' +
                    save.secretsFoundTotal +
                    ' lotuses　·　Best ' +
                    save.bestScore,
                  'Scroll Codex',
                )}
                <div className="ss-grid-4">
                  {ACTS.map((a, i) => (
                    <button key={i} className="ss-card" onClick={() => play('hunt', i)}>
                      <Image
                        width={384}
                        height={384}
                        unoptimized
                        loading="eager"
                        src={asset('boss-' + i)}
                        className="ss-mon"
                        alt=""
                      />
                      <strong>{a.bossName}</strong>
                      {ACT_HINTS[i]}
                      <em>{save.defeatedBosses.includes(i) ? 'Hunt again' : 'Hunt guardian'}</em>
                    </button>
                  ))}
                </div>
                <h3>Dual scrolls　·　Choose two from your available pairs</h3>
                <div className="ss-grid-3">
                  {DUAL_SCROLLS.map((d) => (
                    <div className="ss-card" key={d.id}>
                      <small>{d.elements.join(' + ')}</small>
                      <strong>{d.name}</strong>
                      {d.desc}
                    </div>
                  ))}
                </div>
                <h3>Ink-seals</h3>
                <div className="ss-grid-3">
                  {INK_SEALS.map((k) => (
                    <div className="ss-card" key={k.id}>
                      <small style={{ color: ELEMENT_META[k.element].color }}>
                        {k.element}　·　{k.rarity}
                      </small>
                      <strong>
                        {save.discoveredSeals.includes(k.id) ? '◆ ' : ''}
                        {k.name}
                      </strong>
                      {k.shortDesc}
                    </div>
                  ))}
                </div>
              </>
            )}
            {draft && (
              <>
                {menuTitle(
                  phase === 'shrine'
                    ? 'The wayfarer shrine'
                    : hud.chamberKind === 'boss'
                      ? act.bossName + ' defeated'
                      : act.name + '　·　Room clear',
                  phase === 'shrine' ? 'Choose a blessing' : 'Choose an ink-seal',
                )}
                {runHud}
                {replacement}
                <div className="ss-grid-3">
                  {hud.draftChoices.map((k) => {
                    const next = [...hud.seals.filter((id) => id !== retiring), k.id];
                    const equipped = paired(next, hud.activeDuals);
                    const future = equipped.filter((d) => !hud.activeDuals.some((x) => x.id === d.id));
                    const lost = hud.activeDuals.filter((d) => !equipped.some((x) => x.id === d.id));
                    const available = activeDualScrolls(next).filter((d) => ![...duos, ...equipped].some((x) => x.id === d.id));
                    return (
                      <div key={k.id} className="ss-choice">
                        <button className="ss-card" onClick={() => apply((s) => selectDraftSeal(s, k.id, retiring))}>
                          <span style={{ color: ELEMENT_META[k.element].color }} className="ss-glyph">
                            {glyph[k.element]}
                          </span>
                          <small>
                            {k.rarity}　·　{ELEMENT_META[k.element].label}
                          </small>
                          <strong>{k.name}</strong>
                          {k.shortDesc}
                          {!!lost.length && <small className="ss-loss">Lose　{lost.map((d) => d.name).join(' · ')}</small>}
                          {!!available.length && <em>Available to equip　{available.map((d) => d.name).join(' · ')}</em>}
                          {future.map((d) => (
                            <em key={d.id}>
                              ◆ {d.name}
                              <br />
                              {d.desc}
                            </em>
                          ))}
                        </button>
                        {hud.rerolls > 0 && (
                          <button className="ss-banish" onClick={() => apply((s) => reroll(s, k.id))}>
                            Banish &amp; redraw
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="ss-row">
                  {phase === 'shrine' ? (
                    <button onClick={() => apply(useShrineMend)}>Restore all hearts + 1 ward</button>
                  ) : (
                    <button onClick={() => apply(skipDraft)}>Keep loadout　+20 gold</button>
                  )}
                  <button disabled={!hud.rerolls} onClick={() => apply((s) => reroll(s))}>
                    Redraw all　{hud.rerolls} left
                  </button>
                </div>
                {loadout}
              </>
            )}
            {phase === 'route' && (
              <>
                {menuTitle(act.name, 'Choose your path')}
                {runHud}
                <div className="ss-road">
                  {['I', 'II', 'III', 'IV'].map((label, i) => (
                    <span key={i} className={i === hud.chamberInAct ? 'next' : i < hud.chamberInAct ? 'passed' : ''}>
                      {label}
                    </span>
                  ))}
                </div>
                <div className={hud.routeChoices.length === 1 ? 'ss-grid-1' : 'ss-grid-2'}>
                  {hud.routeChoices.map((rc, i) => (
                    <button className="ss-card ss-route" key={i} onClick={() => apply((s) => pickRoute(s, i))}>
                      <Image
                        width={384}
                        height={384}
                        unoptimized
                        loading="eager"
                        src={asset(
                          rc.kind === 'boss'
                            ? 'boss-' + hud.actIndex
                            : 'cast-' + { shrine: 8, combat: 1, shop: 7, vault: 4, elite: 2, storm: 6, rescue: 7 }[rc.kind],
                        )}
                        alt=""
                      />
                      <strong>{rc.title.replace('Colossus Scroll: ', '')}</strong>
                      {rc.desc}
                      <em>{rc.kind === 'boss' && hud.actIndex === 3 ? 'Final guardian' : rc.rewardHint} →</em>
                    </button>
                  ))}
                </div>
                {loadout}
              </>
            )}
            {phase === 'shop' && (
              <>
                {menuTitle('Enzo’s travelling cart', 'The ink peddler')}
                {runHud}
                {replacement}
                <div className="ss-grid-3">
                  {hud.shopOffers.map((o) => (
                    <button
                      key={o.id}
                      className="ss-card"
                      disabled={
                        o.bought ||
                        hud.runGold < o.price ||
                        (o.kind === 'heal' && p.hp === p.maxHp) ||
                        (o.kind === 'ward' && p.ward === p.maxWard)
                      }
                      onClick={() => apply((s) => buyShopOffer(s, o.id, retiring))}
                    >
                      <small>{o.sealId ? sealById(o.sealId)?.element : o.kind}</small>
                      <strong>{o.name}</strong>
                      {o.desc}
                      <em>{o.bought ? 'Sold' : o.price + ' gold'}</em>
                    </button>
                  ))}
                  <button className="ss-card ss-primary" onClick={() => apply(leaveShop)}>
                    Continue Journey →
                  </button>
                </div>
                {loadout}
              </>
            )}
            {fin && (
              <>
                <button
                  className="ss-print"
                  disabled={!printReady}
                  onClick={savePainting}
                  aria-label="Download this run’s painting"
                >
                  <canvas ref={printRef} />
                </button>
                {menuTitle(
                  modes[mode],
                  phase === 'defeat'
                    ? mode === 'lanterns'
                      ? 'Lights gathered'
                      : 'The thread breaks'
                    : trial
                      ? 'A stroke of light'
                      : mode === 'hunt'
                        ? 'Guardian felled'
                        : 'Dawn over the pagoda',
                )}
                <p className="ss-quote">
                  <b>Enzo　</b>
                  {mode === 'lanterns'
                    ? hud.trialStep + ' lights. And I only dropped the matches twice.'
                    : trial
                      ? 'You know we could have taken the stairs.'
                      : phase === 'victory'
                        ? mode === 'hunt'
                          ? 'The receipt says “one lightly used guardian”.'
                          : 'I’m framing this one. You can explain the ceiling to the monks.'
                        : hud.perfects > 10
                          ? 'I counted ' + hud.perfects + ' perfect cuts. That last bit stays between us.'
                          : 'Good news. I brought another spool.'}
                </p>
                <div className="ss-result">
                  <div>
                    <small>Time</small>
                    {hud.runTime.toFixed(2)}s
                  </div>
                  {trial ? (
                    <div>
                      <small>Lanterns</small>
                      {hud.trialStep}
                    </div>
                  ) : (
                    <>
                      <div>
                        <small>Perfect cuts</small>
                        {hud.perfects}
                      </div>
                      <div>
                        <small>Seals broken</small>
                        {hud.sealsShatteredRun}
                      </div>
                      <div>
                        <small>Parries</small>
                        {hud.parries}
                      </div>
                    </>
                  )}
                  <div>
                    <small>Score</small>
                    {hud.runScore.toLocaleString('en-US')}
                  </div>
                </div>
                {record(mode, hud.startAct, hud.rank) && <small>{record(mode, hud.startAct, hud.rank)}</small>}
                {mode === 'daily' && <h3>Daily best　{save.dailyBestScores[dateKey] || 0}</h3>}
                {!!hud.broken.length && <p>Recovered　{hud.broken.map((i) => PARTS[i][0]).join(' · ')}</p>}
                {!trial && phase === 'defeat' && (
                  <p>
                    {hud.chamberKind === 'boss'
                      ? ACT_HINTS[hud.actIndex]
                      : 'Try slowing time with Shift. Release when the ring turns gold.'}
                  </p>
                )}
                <div className="ss-row">
                  <button
                    className="ss-primary"
                    onClick={() => play(mode === 'endless' ? 'standard' : mode, hud.startAct, hud.rank)}
                  >
                    {trial || mode === 'hunt' ? 'Try again' : 'New Scroll'}
                  </button>
                  {phase === 'victory' && ['standard', 'daily', 'ascension', 'endless'].includes(mode) && (
                    <button
                      onClick={() => {
                        setPrintReady(false);
                        apply(continueEndlessFromVictory);
                      }}
                    >
                      Endless Eclipse →
                    </button>
                  )}
                  <button onClick={() => openPhase('atelier')}>Paper Atelier</button>
                  <button onClick={() => openPhase('hunts')}>Hunts &amp; Trials</button>
                  <button disabled={!printReady} onClick={savePainting}>
                    Save painting ↓
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
