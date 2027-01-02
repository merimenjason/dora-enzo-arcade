'use client';
import { useMemo, useState, useEffect, useRef, useCallback, type PointerEvent } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import * as G from '@/lib/prismkeep-game';
import {
  GLASS_SHARDS,
  GLASSWORKS_UPGRADES,
  SANCTUMS,
  SPECTRUM_META,
  LENS_LIST,
  ROSE_EVOLUTIONS,
  activeRoseEvolutions,
  lensById,
  shardById,
  dailySanctumForDate,
  type GlassShardSpec,
} from '@/lib/prismkeep-data';
import { LEGENDS, canGrant, paired, reroll, legendFor } from '@/lib/prismkeep-builds';
import { MATERIALS, HINTS } from '@/lib/prismkeep-archons';
import { drawWindow, replay, finishes } from '@/lib/prismkeep-window';
import { PrismkeepRenderer } from '@/lib/prismkeep-scene';
import { PrismkeepAudio } from '@/lib/prismkeep-sound';
import { Loadout } from './loadout';
import './prismkeep.css';

type Game = G.PrismkeepState;
const utc = () => new Date().toISOString().slice(0, 10);
const asset = (name: string) => '/art/prismkeep/' + name + '.webp';
const empty = (): G.InputState => ({ moveX: 0, moveY: 0, aimHold: false, sliceRelease: false, pulseTap: false });
const modes = {
  standard: 'The four sanctums',
  hunt: 'Archon hunt',
  daily: 'Daily seeded sanctum',
  puzzle: 'Daily geometry',
  rush: 'The shattered cathedral',
  endless: 'Endless observatory',
  ascension: 'Ascension',
};
const ranks = ['Apprentice', 'Knight', 'Master', 'Sovereign'];
const roman = ['I', 'II', 'III', 'IV'];
const fmt = (v: number) => v.toLocaleString('en-US');
const names = SANCTUMS.map((s) => s.name);
const controls = [
  ['Hold click / Shift', 'Slow time and line up a shot. Release on gold for a perfect slice.'],
  ['Space', 'Slice now. Tap for a quick cut, or use it while aiming.'],
  ['WASD / arrows', 'Move. With a mouse target, hold A or D while aiming to bend the ray.'],
  ['Q / wheel', 'Turn the mirror nearest your pointer by 15°. Scroll back to undo.'],
  ['E / right click', 'Place a mirror and fire Enzo’s beam web. Keep up to three.'],
  ['R', 'Retrace your last slice and hit enemies again.'],
  ['Bank chain', 'Land three bank shots in a row to restore one Ward. A red landing gem warns of danger.'],
  ['P / Esc', 'Pause to change aim and inspect your build. M toggles sound.'],
];
function snapshot(s: Game) {
  const boss = s.enemies.find((e) => e.isBoss && e.alive);
  return {
    ...s,
    player: { ...s.player },
    save: { ...s.save },
    archon: { ...s.archon },
    boss: boss && { ...boss },
    left: s.enemies.filter((e) => e.alive).length,
  };
}

function useCabinet() {
  const [help, showHelp] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null),
    game = useRef<Game | null>(null),
    sound = useRef<PrismkeepAudio | null>(null);
  const [view, update] = useState(() => snapshot(G.createGameState()));
  const [ready, setReady] = useState(false),
    [today, date] = useState(''),
    [touch, setTouch] = useState(false);
  const [storageWarning, warn] = useState(false);
  const pad = useRef({ x: 0, y: 0, aim: false });
  const resetInput = useRef(() => {});
  const act = useRef<(k: 'recall' | 'pulseTap' | 'sliceRelease') => void>(() => {});
  const persist = useCallback((s: Game) => {
    try {
      localStorage.setItem(G.SAVE_KEY, G.serializeSave(s.save));
    } catch {
      warn(true);
    }
  }, []);
  const apply = useCallback(
    (change: (s: Game) => void) => {
      const s = game.current;
      if (!s) return;
      sound.current?.unlock();
      const prior = s.phase,
        paused = s.paused;
      change(s);
      if (s.phase !== prior || paused !== s.paused) resetInput.current();
      sound.current?.setMuted(s.save.muted);
      sound.current?.playUi(554);
      persist(s);
      update(snapshot(s));
    },
    [persist],
  );
  const open = (phase: G.GamePhase) =>
    apply((s) => {
      s.phase = phase;
      s.paused = false;
      if (phase === 'title') {
        s.lens = s.save.selectedLens;
        date(utc());
      }
    });
  const start = (mode: G.RunMode = 'standard', act = 0, rank = 0) =>
    apply((s) => {
      const dateKey = utc();
      date(dateKey);
      G.startNewRun(s, {
        mode,
        act,
        rank,
        dateKey,
        seed: mode === 'daily' || mode === 'puzzle' ? undefined : window.crypto.getRandomValues(new Uint32Array(1))[0],
      });
    });
  useEffect(() => {
    const el = canvas.current!;
    let raw = null;
    try {
      raw = localStorage.getItem(G.SAVE_KEY);
    } catch {
      /* Private browsing */
    }
    const s = G.createGameState(165165, G.parseSave(raw));
    game.current = s;
    const renderer = new PrismkeepRenderer(el),
      audio = new PrismkeepAudio();
    sound.current = audio;
    audio.setMuted(s.save.muted);
    const keys = new Set<string>();
    let cursor: { x: number; y: number } | null = null,
      held = false,
      queued: Partial<G.InputState> = {};
    const clear = () => {
      cursor = null;
      held = false;
      keys.clear();
      queued = {};
      pad.current = { x: 0, y: 0, aim: false };
    };
    resetInput.current = clear;
    act.current = (k) => {
      queued[k] = true;
    };
    const playing = () => s.phase === 'playing' && !s.paused;
    const sync = () => update(snapshot(s));
    const togglePause = () => {
      if (s.phase === 'playing') {
        s.paused = !s.paused;
        clear();
        sync();
      }
    };
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (e.target instanceof HTMLSelectElement && k !== 'escape') return;
      if (playing() && (k.startsWith('arrow') || k === ' ')) e.preventDefault();
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      audio.unlock();
      if (k === 'm') {
        s.save.muted = !s.save.muted;
        audio.setMuted(s.save.muted);
        persist(s);
        sync();
        return;
      }
      if (k === 'escape' && s.phase === 'title') {
        showHelp(false);
        return;
      }
      if (k === 'p' || k === 'escape') {
        if (k === 'escape' && ['gallery', 'workshop', 'challenges'].includes(s.phase)) {
          s.phase = 'title';
          sync();
        } else togglePause();
        return;
      }
      if (!playing()) return;
      if (k === ' ') queued.sliceRelease = true;
      if (k === 'e') queued.pulseTap = true;
      if (k === 'r') queued.recall = true;
      if (k === 'q') queued.rotate = 1;
      if (
        (k.startsWith('arrow') || ['w', 'a', 's', 'd'].includes(k)) &&
        ((!held && !keys.has('shift')) || s.chamberKind === 'puzzle')
      )
        cursor = null;
      keys.add(k);
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (playing() && k === 'shift' && keys.has('shift') && !held) queued.sliceRelease = true;
      keys.delete(k);
    };
    const point = (e: { clientX: number; clientY: number }) => {
      const r = el.getBoundingClientRect();
      cursor = { x: ((e.clientX - r.left) * G.WORLD_W) / r.width, y: ((e.clientY - r.top) * G.WORLD_H) / r.height };
    };
    const press = (e: globalThis.PointerEvent) => {
      if (!playing()) return;
      audio.unlock();
      point(e);
      if (e.button === 2) queued.pulseTap = true;
      else {
        held = true;
        el.setPointerCapture(e.pointerId);
      }
    };
    const release = (e: globalThis.PointerEvent) => {
      if (e.button === 0 && held && playing()) {
        point(e);
        held = false;
        queued.sliceRelease = true;
      }
    };
    const wheel = (e: WheelEvent) => {
      if (playing()) {
        e.preventDefault();
        point(e);
        queued.rotate = -Math.sign(e.deltaY);
      }
    };
    const blur = () => {
      clear();
      if (playing()) togglePause();
    };
    const visibility = () => {
      if (document.hidden) blur();
    };
    el.addEventListener('pointermove', point);
    el.addEventListener('pointerdown', press);
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', clear);
    el.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    document.addEventListener('visibilitychange', visibility);
    const api = window as unknown as Record<string, unknown>;
    api.__prismkeep = () => ({
      state: s,
      spritesLoaded: () => renderer.allSpritesLoaded(),
      startRun: (options?: Parameters<typeof G.startNewRun>[1]) => {
        G.startNewRun(s, { dateKey: utc(), ...options });
        clear();
        sync();
      },
      openWorkshop: () => {
        s.phase = 'workshop';
        sync();
      },
      openGallery: () => {
        s.phase = 'gallery';
        sync();
      },
      step: (n = 1, input?: Partial<G.InputState>) => {
        for (let i = 0; i < n; i++) G.stepGame(s, { ...empty(), ...input });
        persist(s);
        sync();
      },
    });
    // Keep the geometry in world coordinates and spend extra pixels only
    // when the screen can display them. Cap fill cost on high-density Macs.
    let needsResize = true,
      maxScale = 1.6,
      slowFrames = 0;
    const resize = () => {
      needsResize = true;
    };
    window.addEventListener('resize', resize);
    let frame = 0,
      t = performance.now(),
      acc = 0,
      hud = 0,
      curtain = 0;
    const loop = (now: number) => {
      const dt = Math.max(0, Math.min(0.06, (now - t) / 1000));
      t = now;
      if (curtain > 0) {
        renderer.render(s, dt);
        curtain -= dt;
        if (curtain <= 0) sync();
      } else if (playing()) {
        if (dt > 0.026) slowFrames++;
        else slowFrames = Math.max(0, slowFrames - 1);
        if (slowFrames > 35 && maxScale > 1) {
          maxScale = 1;
          needsResize = true;
        }
        if (needsResize) {
          const scale = Math.min(maxScale, Math.max(1, (window.devicePixelRatio * el.clientWidth) / G.WORLD_W));
          el.width = Math.round(G.WORLD_W * scale);
          el.height = Math.round(G.WORLD_H * scale);
          needsResize = false;
        }
        acc += dt;
        hud += dt;
        const events: G.PrismEvent[] = [];
        const axis = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
        const mx = axis('d', 'arrowright') - axis('a', 'arrowleft'),
          my = axis('s', 'arrowdown') - axis('w', 'arrowup');
        const hold = held || keys.has('shift') || pad.current.aim;
        const before = s.broken.length,
          honours = s.save.achievements.length;
        while (acc >= G.FIXED_DT && playing()) {
          const input = {
            ...empty(),
            moveX: pad.current.x || mx,
            moveY: pad.current.y || my,
            aimHold: hold,
            aimX: cursor?.x,
            aimY: cursor?.y,
            spin: hold && cursor ? mx : 0,
            ...queued,
          };
          queued = {};
          G.stepGame(s, input);
          acc -= G.FIXED_DT;
          audio.update(s, G.FIXED_DT);
          events.push(...s.events);
        }
        if (events.length) s.events = events;
        if (before !== s.broken.length || honours !== s.save.achievements.length || events.some((e) => e.type === 'secret'))
          persist(s);
        renderer.render(s, dt);
        if (!playing()) {
          clear();
          acc = 0;
          persist(s);
          curtain = s.save.reducedMotion ? 0 : events.some((e) => e.type === 'boss_ko') ? 0.85 : s.phase === 'draft' ? 0.32 : 0;
          if (!curtain) sync();
        } else if (hud >= 0.05) {
          hud = 0;
          sync();
        }
      } else if (!s.paused && ['route', 'workshop'].includes(s.phase)) {
        s.events = [];
        audio.update(s, dt);
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame((now) => {
      setTouch(navigator.maxTouchPoints > 0);
      date(utc());
      setReady(true);
      sync();
      loop(now);
    });
    return () => {
      cancelAnimationFrame(frame);
      audio.dispose();
      delete api.__prismkeep;
      el.removeEventListener('pointermove', point);
      el.removeEventListener('pointerdown', press);
      el.removeEventListener('pointerup', release);
      el.removeEventListener('pointercancel', clear);
      el.removeEventListener('wheel', wheel);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('resize', resize);
      window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [persist]);
  const stick = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const r = e.currentTarget.getBoundingClientRect();
    pad.current.x = (e.clientX - r.x - r.width / 2) / (r.width / 2);
    pad.current.y = (e.clientY - r.y - r.height / 2) / (r.height / 2);
  };
  const stopStick = () => {
    pad.current.x = pad.current.y = 0;
  };
  const touchAim = (hold: boolean, fire = false) => {
    pad.current.aim = hold;
    if (fire) act.current('sliceRelease');
  };
  return {
    help,
    showHelp,
    canvas,
    apply,
    start,
    open,
    view,
    ready,
    today,
    storageWarning,
    touch,
    stick,
    stopStick,
    touchAim,
    act,
  };
}
function RoseWindow({ print, shot, honours }: { print: G.WindowPrint; shot?: G.Replay | null; honours: string[] }) {
  const [finish, select] = useState('classic');
  const ref = useRef<HTMLCanvasElement>(null);
  const [playing, play] = useState(false),
    [ready, setReady] = useState(false);
  useEffect(() => {
    const c = ref.current!,
      abort = new AbortController();
    if (shot && playing) void replay(c, shot, abort.signal);
    else
      void drawWindow(c, print, finish).then(() => {
        if (!abort.signal.aborted) setReady(true);
      });
    return () => abort.abort();
  }, [print, shot, playing, finish]);
  return (
    <div className="pk-art">
      <canvas
        key={String(playing) + finish}
        ref={ref}
        aria-label={playing ? 'Best shot replay' : 'Stained glass from your slices'}
      />
      <div className="pk-row">
        {!playing && honours.length > 0 && (
          <label>
            Frame　
            <select
              value={finish}
              onChange={(e) => {
                setReady(false);
                select(e.target.value);
              }}
            >
              {Object.entries(finishes)
                .filter(([id]) => id === 'classic' || honours.includes(id))
                .map(([id, [name]]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
            </select>
          </label>
        )}
        {shot && (
          <button
            onClick={() => {
              setReady(false);
              play(!playing);
            }}
          >
            {playing ? 'Show rose window' : 'Replay best shot　▷'}
          </button>
        )}
        {!playing && (
          <button
            disabled={!ready}
            onClick={() => {
              const a = document.createElement('a');
              a.href = ref.current!.toDataURL();
              a.download = 'Prismkeep-' + print.seed + '.png';
              a.click();
            }}
          >
            Save wallpaper ↓
          </button>
        )}
      </div>
    </div>
  );
}

const heading = (caption: string, name: string) => (
  <header className="pk-heading">
    <small>{caption}</small>
    <h2>{name}</h2>
  </header>
);
function ProgressWindow({ s }: { s: Game }) {
  const [show, toggle] = useState(false);
  const print = useMemo(() => (show ? G.printOf(s) : null), [show, s]);
  return (
    <details
      className="pk-print"
      onToggle={(e) => {
        const el = e.currentTarget;
        toggle(el.open);
        if (el.open) requestAnimationFrame(() => el.scrollIntoView({ block: 'start' }));
      }}
    >
      <summary>✧　View your rose window　·　{s.slicesRun} cuts</summary>
      {print && <RoseWindow print={print} honours={s.save.achievements} />}
    </details>
  );
}
function Glass({ k }: { k: GlassShardSpec }) {
  return <i className={'pk-gem ' + k.rarity} style={{ color: SPECTRUM_META[k.spectrum].color }} />;
}
function Coin({ n }: { n: number }) {
  return <span className="pk-coin">✧ {fmt(n)}</span>;
}
function Archon({ i }: { i: number }) {
  return <Image width={384} height={384} unoptimized loading="eager" className="pk-archon" alt="" src={asset('boss-' + i)} />;
}

export default function Prismkeep() {
  const {
    help,
    showHelp,
    canvas,
    apply,
    start,
    open,
    view: s,
    ready,
    today,
    storageWarning,
    touch,
    stick,
    stopStick,
    touchAim,
    act,
  } = useCabinet();
  const { phase, mode, player: p, save, boss, paused } = s;
  const [rank, setRank] = useState(0),
    [tab, setTab] = useState('Collection'),
    [windowIndex, indexWindow] = useState(0);
  const [replace, retire] = useState(''),
    [message, notify] = useState('');
  const title = phase === 'title',
    fight = phase === 'playing',
    won = phase === 'victory',
    fin = won || phase === 'defeat',
    draft = phase === 'draft' || phase === 'shrine',
    puzzle = s.chamberKind === 'puzzle';
  const session = draft || ['route', 'shop', 'gamble'].includes(phase);
  const current = useMemo(() => (fin ? G.printOf(s) : null), [fin, s]);
  const mute = () =>
    apply((g) => {
      g.save.muted = !g.save.muted;
    });
  const pause = () =>
    apply((g) => {
      if (g.phase === 'playing') g.paused = !g.paused;
    });
  const home = () => {
    notify('');
    showHelp(false);
    open('title');
  };
  const play = (m: G.RunMode = 'standard', act = 0, difficulty = rank) => {
    retire('');
    showHelp(false);
    notify('');
    start(m, act, difficulty);
  };
  const go = (ph: G.GamePhase) => {
    notify('');
    setTab('Collection');
    indexWindow(0);
    open(ph);
  };
  const best = (m: G.RunMode, i = 0, d = rank) => {
    const v = save.records[G.recordKey(m, i, d, fin ? s.dailyDateKey : today)];
    return v ? 'Best ' + (m === 'puzzle' ? v + (v === 1 ? ' try' : ' tries') : (v / 100).toFixed(2) + 's') : '';
  };
  const daily = dailySanctumForDate(today);
  const dated = mode === 'daily' || mode === 'puzzle';
  const aim = (
    <>
      <div className="pk-row">
        Mirror aim　
        {(['classic', 'assisted', 'precision'] as const).map((m) => (
          <button
            key={m}
            aria-pressed={save.aim === m}
            onClick={() =>
              apply((g) => {
                g.save.aim = m;
              })
            }
          >
            {m}
          </button>
        ))}
        <button
          onClick={() =>
            apply((g) => {
              g.save.reducedMotion = !g.save.reducedMotion;
            })
          }
        >
          Motion · {save.reducedMotion ? 'Reduced' : 'Full'}
        </button>
      </div>
      <p>
        {save.aim === 'classic'
          ? 'Mirrors seek the nearest enemy.'
          : save.aim === 'assisted'
            ? 'Mirrors gently correct near misses. Aim off centre to send the ray past the pillar.'
            : 'Exact reflections and 14% more slice damage.'}{' '}
        Geometry puzzles always use exact reflections.
      </p>
    </>
  );
  const guide = (
    <>
      <div className="pk-guide">
        {controls.map(([key, how]) => (
          <div key={key}>
            <strong>{key}</strong>
            {how}
          </div>
        ))}
      </div>
      {aim}
    </>
  );
  const loadout = <Loadout s={s} apply={apply} />;
  const discard = s.shards.length === 8 ? (s.shards.includes(replace) ? replace : s.shards[0]) : undefined;
  const inventory = (
    <div className="pk-row pk-stats">
      <span>
        {p.hp} / {p.maxHp} hearts　·　{p.ward} Ward
      </span>
      <Coin n={s.runLumina} />
      {discard && (
        <label>
          Replace　
          <select value={discard} onChange={(e) => retire(e.target.value)}>
            {s.shards.map((id) => (
              <option key={id} value={id}>
                {shardById(id)?.name} · {s.shardRanks[id]}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
  const preview = (id: string) => {
    const after = [...s.shards.filter((x) => x !== discard), id];
    const pairs = paired(after, s.activeRoses);
    const bonus = activeRoseEvolutions(after).filter((x) => !activeRoseEvolutions(s.shards).some((a) => a.id === x.id));
    const lost = s.activeRoses.filter((a) => !pairs.some((x) => x.id === a.id));
    const legend = legendFor(after);
    return (
      <>
        {!canGrant(s, id, discard) ? (
          <em className="pk-loss">Choose another shard to replace</em>
        ) : (
          <>
            {lost.map((x) => (
              <em className="pk-loss" key={x.id}>
                Lose {x.name}
              </em>
            ))}
            {legend !== s.legend && <em>{legend ? 'Transform · ' + LEGENDS[legend].name : 'Lose transformation'}</em>}
            {bonus.map((x) => (
              <em key={x.id}>
                {pairs.some((p) => p.id === x.id) ? '✧ ' : 'Unlock · '}
                {x.name}
                <br />
                {x.desc}
              </em>
            ))}
          </>
        )}
      </>
    );
  };
  const shard = (k: GlassShardSpec) => (
    <>
      <Glass k={k} />
      <small style={{ color: SPECTRUM_META[k.spectrum].color }}>
        {k.cursed ? 'Cursed' : k.rarity}　·　{SPECTRUM_META[k.spectrum].label}
      </small>
      <strong>{k.name}</strong>
      {k.shortDesc}
    </>
  );
  return (
    <main className="pk-root" data-screen={phase} data-ready={ready ? 'true' : 'false'} data-reduce={save.reducedMotion}>
      <canvas width={G.WORLD_W} height={G.WORLD_H} className="pk-canvas" ref={canvas} onContextMenu={(e) => e.preventDefault()} />
      {!fight && (
        <div className="pk-sky">
          <Image
            width={1280}
            height={720}
            alt=""
            src={asset(title ? 'title' : 'sanctum-' + s.sanctumIndex)}
            unoptimized
            loading="eager"
          />
          {title && (
            <>
              <i className="pk-flare" />
              {Array.from({ length: 38 }, (_, i) => (
                <b
                  key={i}
                  style={{
                    left: ((i * 47) % 91) + '%',
                    top: 16 + ((i * 29) % 84) + '%',
                    animationDelay: -i * 0.73 + 's',
                    animationDuration: 6 + (i % 7) + 's',
                  }}
                />
              ))}
            </>
          )}
        </div>
      )}
      {!fight && !help && (
        <nav className="pk-nav">
          <Link href="/">← Arcade</Link>
          {!title && <button onClick={home}>Title</button>}
          <span />
          {storageWarning ? (
            'Saving unavailable'
          ) : (
            <>
              <Coin n={session ? s.runLumina : save.bankLumina} />
              {session ? 'Lumina' : 'Bank'}
            </>
          )}
          <button onClick={mute} aria-pressed={!save.muted}>
            Sound {save.muted ? 'off' : 'on'}
          </button>
        </nav>
      )}
      {title && !help && (
        <section className="pk-title">
          <div className="pk-compass">
            <i />
            <i />
            <i />
            <b>✦</b>
          </div>
          <small>Dora　&amp;　Enzo</small>
          <h1>Prismkeep</h1>
          <div className="pk-line">◆</div>
          <p>
            Stop the clock. Bend the light.
            <br />
            Bring the cathedral back to life.
          </p>
          <button className="pk-enter" disabled={!ready} onClick={() => play()}>
            <span>Enter Sanctum</span>
            <b>→</b>
          </button>
          <small className="pk-lens">
            {lensById(save.selectedLens).name}　·　{save.discoveredShards.length} / 60 shards
          </small>
          <div className="pk-links">
            <button onClick={() => go('challenges')}>Hunts &amp; Trials</button>
            <button onClick={() => go('workshop')}>Glassworks</button>
            <button
              onClick={() => play('daily')}
              title={
                'Best ' +
                fmt(save.dailyBestScores[today] || 0) +
                ' · ' +
                lensById(daily.lens).name +
                ' · ' +
                shardById(daily.bonusShardId)?.name
              }
            >
              Daily Seeded Sanctum
            </button>
            <button onClick={() => go('gallery')}>Rose Gallery</button>
          </div>
          <button className="pk-help-link" onClick={() => showHelp(true)}>
            How to play　✧　Aim settings
          </button>
        </section>
      )}
      {fight && (
        <>
          <header className="pk-hud">
            <div className="pk-vessel">
              <div aria-label={p.hp + ' hearts and ' + p.ward + ' Ward'}>
                {Array.from({ length: p.maxHp }, (_, i) => (
                  <i key={i} className={i < p.hp ? 'pk-life' : ''} />
                ))}
                {Array.from({ length: p.ward }, (_, i) => (
                  <i className="pk-ward" key={i} />
                ))}
              </div>
              <div className="pk-meter">
                <i style={{ width: p.timeMeter * 100 + '%' }} />
              </div>
              <small>
                {p.exhausted
                  ? 'Release to recharge'
                  : p.timeSlowActive
                    ? 'Time-Still'
                    : s.lens === save.selectedLens
                      ? lensById(s.lens).name
                      : modes[mode]}
              </small>
            </div>
            <div className="pk-goal">
              <small>
                {puzzle
                  ? 'One shot　·　Three targets'
                  : boss
                    ? 'Archon ' + roman[s.sanctumIndex] + '　·　Phase ' + roman[boss.phase - 1]
                    : 'Sanctum ' + roman[s.sanctumIndex] + '　·　Room ' + s.chamberInSanctum + ' / 4　·　' + s.left + ' left'}
              </small>
              <strong>
                {puzzle
                  ? 'Attempt ' + (s.puzzleTries + 1)
                  : boss
                    ? boss.name
                    : s.chamberKind === 'storm'
                      ? 'Fracture storm'
                      : s.chamberKind === 'defence'
                        ? 'The last light'
                        : s.chamberKind === 'elite'
                          ? 'Bell tower duel'
                          : s.chamberKind === 'vault'
                            ? 'Vault　·　' + Math.max(0, 5 - s.treasureShots) + ' cuts left'
                            : s.sanctum.name}
              </strong>
              {boss ? (
                <>
                  <div className="pk-meter">
                    <i style={{ width: (100 * boss.hp) / boss.maxHp + '%' }} />
                  </div>
                  <small className="pk-alarm">
                    {boss.aiState === 'telegraph'
                      ? s.archon.attack
                      : s.archon.open > 0
                        ? 'Exposed　' + s.archon.open.toFixed(1) + 's'
                        : ''}
                  </small>
                </>
              ) : (
                s.waves > 1 && (
                  <small>
                    Wave {s.wave} of {s.waves}
                  </small>
                )
              )}
            </div>
            <div className="pk-score">
              <strong>{fmt(s.runScore)}</strong>
              <button aria-label="Pause" onClick={pause}>
                Ⅱ
              </button>
              <small>
                {s.chain ? (
                  'Ward ' + (s.chain % 3 || 3) + ' / 3' + (p.combo > 1 ? '　·　×' + p.combo : '')
                ) : p.combo >= 2 ? (
                  '× ' + p.combo + ' combo'
                ) : (
                  <Coin n={s.runLumina} />
                )}
              </small>
            </div>
          </header>
          <footer className="pk-footer">
            <div>
              {puzzle ? (
                '← → adjust　·　Space fire'
              ) : (
                <>
                  E　{p.pulseCd > 0 ? p.pulseCd.toFixed(1) + 's' : 'Pulse'}　·　R　
                  {p.recallCd > 0 ? p.recallCd.toFixed(1) + 's' : 'Recall'}
                </>
              )}
            </div>
            <span>
              {puzzle ? (
                s.puzzleTries >= 3 ? (
                  'Aim along the dotted guide to the star.'
                ) : s.puzzleTries ? (
                  s.enzoLine
                ) : (
                  'Aim at the gold mirror face. Hit all three in one cut.'
                )
              ) : boss && s.enzoLineTimer <= 0 ? (
                HINTS[s.sanctumIndex]
              ) : s.enzoLineTimer > 0 ? (
                <>
                  <b>Enzo　</b>
                  {s.enzoLine}
                </>
              ) : (
                'Hold to aim　·　A/D bend　·　Q turn mirror　·　Release on gold'
              )}
            </span>
            <div>
              {s.legend && <b>{LEGENDS[s.legend].name}　</b>}
              {s.shards.map((id) => (
                <Glass key={id} k={shardById(id)!} />
              ))}
            </div>
          </footer>
          {touch && (
            <div className="pk-touch">
              <div
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  stick(e);
                }}
                onPointerMove={stick}
                onLostPointerCapture={stopStick}
              >
                Move
              </div>
              <button onPointerDown={() => act.current('pulseTap')}>Pulse</button>
              <button onPointerDown={() => act.current('recall')}>Recall</button>
              <button
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  touchAim(true);
                }}
                onPointerUp={() => touchAim(false, true)}
                onPointerCancel={() => touchAim(false)}
              >
                Aim
              </button>
            </div>
          )}
        </>
      )}
      {(help || paused || (!title && !fight)) && (
        <div key={phase} className="pk-shade">
          <section className="pk-panel">
            {help && (
              <>
                {heading('The glazier’s handbook', 'How to play')}
                {guide}
                <div className="pk-row">
                  <button onClick={() => showHelp(false)}>Back</button>
                  <button className="pk-primary" onClick={() => play()}>
                    Enter Sanctum →
                  </button>
                </div>
              </>
            )}
            {paused && fight && (
              <>
                {heading(modes[mode], 'Sanctum Paused')}
                <div className="pk-row">
                  <button className="pk-primary" onClick={pause}>
                    Resume Sanctum
                  </button>
                  <button onClick={mute}>Sound {save.muted ? 'off' : 'on'}</button>
                  <button onClick={home}>Abandon run</button>
                </div>
                {guide}
                {loadout}
              </>
            )}
            {phase === 'challenges' && (
              <>
                {heading('Choose a challenge', 'Hunts & Trials')}
                <div className="pk-row">
                  Hunt rank　
                  {ranks.map((n, i) => (
                    <button key={n} aria-pressed={i === rank} onClick={() => setRank(i)}>
                      {n}
                    </button>
                  ))}
                </div>
                <div className="pk-grid four">
                  {SANCTUMS.map((a, i) => (
                    <button key={a.id} className="pk-card" onClick={() => play('hunt', i)}>
                      <Archon i={i} />
                      <small>{names[i]}</small>
                      <strong>{a.bossName.split(',')[0]}</strong>
                      {HINTS[i]}
                      <em>
                        {MATERIALS[i * 2]} · {MATERIALS[i * 2 + 1]}
                      </em>
                      <small>{best('hunt', i) || 'Hunt Archon →'}</small>
                    </button>
                  ))}
                </div>
                <div className="pk-grid">
                  {(['rush', 'ascension', 'puzzle'] as const).map((m, i) => (
                    <button className="pk-card" key={m} onClick={() => play(m)}>
                      <small>{['Boss rush', ranks[Math.max(1, rank)] + ' campaign', today][i]}</small>
                      <strong>{modes[m]}</strong>
                      {
                        [
                          'Fight all four Archons in order. Recover three hearts and choose a shard after each duel.',
                          'Stronger sentinels and tougher Archon patterns. Bring your favourite lens.',
                          'Three targets, one perfect line. Everyone gets the same mirrors and unlimited attempts.',
                        ][i]
                      }
                      <em>{best(m, 0, m === 'puzzle' ? 0 : m === 'ascension' ? Math.max(1, rank) : rank) || 'Begin →'}</em>
                    </button>
                  ))}
                </div>
              </>
            )}
            {phase === 'workshop' && (
              <>
                {heading('Bank　·　' + fmt(save.bankLumina) + ' Lumina', 'The Glassworks')}
                <div className="pk-row">
                  <button className="pk-primary" onClick={() => play()}>
                    Enter Sanctum →
                  </button>
                  <output>
                    {message || 'Break the outer parts, then bank through the exposed core to recover both materials.'}
                  </output>
                </div>
                <div className="pk-grid four">
                  {LENS_LIST.map((l, i) => {
                    const own = save.unlockedLenses.includes(l.id),
                      equipped = save.selectedLens === l.id;
                    return (
                      <button
                        key={l.id}
                        className="pk-card"
                        aria-pressed={equipped}
                        onClick={() =>
                          apply((g) => {
                            const pick = G.buyLensOrEquip(g, l.id);
                            notify(pick.ok ? l.name + ' equipped' : pick.reason || 'Missing materials');
                          })
                        }
                      >
                        {l.recipe ? (
                          <Archon i={i - 4} />
                        ) : (
                          <span className="pk-emblem" style={{ color: l.accent }}>
                            {l.emblem}
                          </span>
                        )}
                        <strong>{l.name}</strong>
                        {l.desc}
                        {l.recipe && !own && (
                          <small>
                            {l.recipe.map((n) => (
                              <span key={n}>
                                {save.parts[n] ? '✓' : '○'} {MATERIALS[n]}　
                              </span>
                            ))}
                          </small>
                        )}
                        <em>{equipped ? 'Equipped' : own ? 'Equip' : l.recipe ? 'Craft & equip' : l.cost + ' Lumina'}</em>
                      </button>
                    );
                  })}
                </div>
                <h3>Permanent upgrades</h3>
                <div className="pk-grid four">
                  {GLASSWORKS_UPGRADES.map((u) => {
                    const n = save.upgrades[u.id],
                      price = u.baseCost + u.stepCost * n;
                    return (
                      <button
                        key={u.id}
                        className="pk-card"
                        disabled={n === u.maxRank || save.bankLumina < price}
                        onClick={() =>
                          apply((g) => {
                            G.buyGlassworksUpgrade(g, u.id);
                            notify(u.name + ' upgraded');
                          })
                        }
                      >
                        <small>
                          Rank {n} / {u.maxRank}
                        </small>
                        <strong>{u.name}</strong>
                        {u.desc}
                        <em>{n === u.maxRank ? 'Complete' : price + ' Lumina'}</em>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
            {phase === 'gallery' && (
              <>
                {heading(
                  save.discoveredShards.length +
                    ' / 60 shards　·　Best ' +
                    fmt(save.bestScore) +
                    '　·　' +
                    save.runsCompleted +
                    ' clears',
                  'Rose Gallery',
                )}
                <div className="pk-row">
                  {['Collection', 'Windows', 'Rose evolutions', 'Shards'].map((n) => (
                    <button key={n} aria-pressed={tab === n} onClick={() => setTab(n)}>
                      {n}
                    </button>
                  ))}
                </div>
                {tab === 'Collection' && (
                  <>
                    <div className="pk-grid four">
                      {SANCTUMS.map((a, i) => (
                        <button key={a.id} className="pk-card" onClick={() => play('hunt', i, 0)}>
                          <Archon i={i} />
                          <strong>{a.bossName}</strong>
                          {a.bossTitle}
                          <em>{save.defeatedBosses.includes(i) ? 'Defeated · Hunt again' : 'Hunt →'}</em>
                        </button>
                      ))}
                    </div>
                    <h3>Workshop honours</h3>
                    <div className="pk-grid">
                      {G.awards.map(([id, name, desc]) => (
                        <div key={id} className="pk-card">
                          <small>{save.achievements.includes(id) ? '✦ Earned' : '◇ Locked'}</small>
                          <strong>{name}</strong>
                          {desc}
                          <em>{finishes[id][0]} window frame</em>
                        </div>
                      ))}
                    </div>
                    <p>
                      Best Endless sanctum　{save.bestEndlessSanctum}　·　Reliquaries opened　{save.secretsFoundTotal}
                    </p>
                  </>
                )}
                {tab === 'Windows' &&
                  (save.windows.length ? (
                    <>
                      <div className="pk-row">
                        {save.windows.map((w, i) => (
                          <button key={i} aria-pressed={windowIndex === i} onClick={() => indexWindow(i)}>
                            {w.label} · {fmt(w.score)}
                          </button>
                        ))}
                      </div>
                      <RoseWindow honours={save.achievements} key={windowIndex} print={save.windows[windowIndex]} />
                    </>
                  ) : (
                    <p>Each journey draws a new rose window. Frame a favourite on the result screen to hang it here.</p>
                  ))}
                {tab === 'Rose evolutions' && (
                  <>
                    <h3>Pair two colours</h3>
                    <div className="pk-grid">
                      {ROSE_EVOLUTIONS.map((r) => (
                        <div className="pk-card" key={r.id}>
                          <small>{r.spectrums.join(' + ')}</small>
                          <strong>{r.name}</strong>
                          {r.desc}
                        </div>
                      ))}
                    </div>
                    <h3>Transform with four matching shards</h3>
                    <div className="pk-grid four">
                      {Object.entries(LEGENDS).map(([k, l]) => (
                        <div key={k} className="pk-card">
                          <small>{k}</small>
                          <strong>{l.name}</strong>
                          {l.desc}
                        </div>
                      ))}
                    </div>
                  </>
                )}
                {tab === 'Shards' && (
                  <div className="pk-grid">
                    {GLASS_SHARDS.map((k) => (
                      <div key={k.id} className="pk-card">
                        {shard(k)}
                        {save.discoveredShards.includes(k.id) && <em>Collected</em>}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
            {draft && (
              <>
                {heading(
                  phase === 'shrine'
                    ? 'Rose-window altar'
                    : s.chamberKind === 'boss'
                      ? s.sanctum.bossName + ' defeated'
                      : s.chamberKind === 'gamble'
                        ? 'A very good bad idea'
                        : s.sanctum.name + '　·　Room clear',
                  phase === 'shrine' ? 'Choose a blessing' : 'Choose a glass shard',
                )}
                {inventory}
                <div className="pk-grid">
                  {s.draftChoices.map((k) => (
                    <div key={k.id} className="pk-offer">
                      <button
                        className="pk-card"
                        disabled={!canGrant(s, k.id, discard)}
                        onClick={() => apply((g) => G.selectDraftShard(g, k.id, discard))}
                      >
                        {shard(k)}
                        {preview(k.id)}
                      </button>
                      {s.rerolls > 0 && (
                        <button className="pk-minor" onClick={() => apply((g) => reroll(g, k.id))}>
                          Banish &amp; redraw
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <div className="pk-row">
                  {phase === 'shrine' ? (
                    <button onClick={() => apply(G.useShrineRestore)}>Restore all hearts + 1 Ward</button>
                  ) : (
                    <button onClick={() => apply(G.skipDraft)}>Skip · +25 Lumina</button>
                  )}
                  <button disabled={!s.rerolls} onClick={() => apply((g) => reroll(g))}>
                    Redraw all · {s.rerolls} left
                  </button>
                </div>
                {loadout}
              </>
            )}
            {phase === 'route' && (
              <>
                {heading(names[s.sanctumIndex] + '　·　Room ' + (s.chamberInSanctum + 1) + ' / 4', 'Choose a passage')}
                <div className="pk-row">
                  {p.hp} / {p.maxHp} hearts　·　{p.ward} Ward　·　
                  <Coin n={s.runLumina} />
                  {s.wager && 'Wager active'}
                </div>
                <div className={'pk-grid ' + (s.routeChoices.length === 1 ? 'one' : 'two')}>
                  {s.routeChoices.map((c, i) => (
                    <button key={i} className="pk-card pk-passage" onClick={() => apply((g) => G.pickRoute(g, i))}>
                      {c.kind === 'boss' ? (
                        <Archon i={s.sanctumIndex} />
                      ) : (
                        <Image
                          width={92}
                          height={92}
                          unoptimized
                          src={asset(
                            'cast-' +
                              { combat: 1, shrine: 7, shop: 8, vault: 8, storm: 3, elite: 6, defence: 4, puzzle: 7, gamble: 2 }[
                                c.kind
                              ],
                          )}
                          alt=""
                        />
                      )}
                      <strong>{c.title.replace('Sanctum Archon: ', '')}</strong>
                      {c.kind === 'boss' ? HINTS[s.sanctumIndex] : c.desc}
                      <em>{c.kind === 'boss' && s.sanctumIndex === 3 ? 'Final Archon' : c.rewardHint} →</em>
                    </button>
                  ))}
                </div>
                {loadout}
                <ProgressWindow s={s} />
              </>
            )}
            {phase === 'gamble' && (
              <>
                {heading('Gambler’s chapel　·　' + p.hp + ' hearts', '“Only slightly cursed.”')}
                <p>
                  Take a wager and the next enemy formation or Archon gains 40% more health. Enzo has already spent his share.
                </p>
                <div className="pk-grid">
                  {([0, 1, 2] as const).map((r) => (
                    <button key={r} className="pk-card" disabled={p.hp <= r} onClick={() => apply((g) => G.bargain(g, r))}>
                      <small>{['Walk away', 'Stake one heart', 'Stake two hearts'][r]}</small>
                      <strong>{['30 Lumina', '145 Lumina', 'Mythic draft + redraw'][r]}</strong>
                    </button>
                  ))}
                </div>
                {loadout}
              </>
            )}
            {phase === 'shop' && (
              <>
                {heading('Enzo’s cart', 'The travelling glazier')}
                {inventory}
                <div className="pk-grid">
                  {s.shopOffers.map((o) => (
                    <button
                      key={o.id}
                      className="pk-card"
                      disabled={
                        o.bought ||
                        s.runLumina < o.price ||
                        (o.kind === 'heal' && p.hp >= p.maxHp) ||
                        (o.kind === 'ward' && p.ward >= p.maxWard) ||
                        (!!o.shardId && !canGrant(s, o.shardId, discard))
                      }
                      onClick={() => apply((g) => G.buyShopOffer(g, o.id, discard))}
                    >
                      {o.shardId ? (
                        <>
                          {shard(shardById(o.shardId)!)}
                          {preview(o.shardId)}
                        </>
                      ) : (
                        <>
                          <strong>{o.name}</strong>
                          {o.desc}
                        </>
                      )}
                      <em>{o.bought ? 'Sold' : o.price + ' Lumina'}</em>
                    </button>
                  ))}
                  <button className="pk-primary" onClick={() => apply(G.leaveShop)}>
                    Continue →
                  </button>
                </div>
                {loadout}
              </>
            )}
            {fin && current && (
              <>
                {heading(
                  modes[mode] + '　·　' + (dated ? s.dailyDateKey : s.sanctum.name),
                  won
                    ? mode === 'hunt'
                      ? 'Archon shattered'
                      : mode === 'puzzle'
                        ? 'A single stroke'
                        : 'Light returns to the cathedral'
                    : 'The glass gives way',
                )}
                <div className="pk-result">
                  <RoseWindow honours={save.achievements} shot={s.replay} print={current} />
                  <div>
                    <strong>{fmt(s.runScore)} points</strong>
                    <p>
                      {mode === 'puzzle'
                        ? s.puzzleTries + (s.puzzleTries === 1 ? ' attempt' : ' attempts')
                        : s.perfects + ' perfect cuts　·　' + s.mirrorBanksRun + ' banks　·　' + s.dominoSlamsRun + ' collisions'}
                    </p>
                    <p>
                      {s.runTime.toFixed(2)}s　{' '}
                      {mode === 'daily'
                        ? 'Daily best ' + fmt(save.dailyBestScores[s.dailyDateKey || today] || 0)
                        : best(mode, s.startAct, s.rank)}
                    </p>
                    {!!s.payout && (
                      <p>
                        Banked　
                        <Coin n={s.payout} />
                      </p>
                    )}
                    {!!s.broken.length && <p>Recovered　{s.broken.map((i) => MATERIALS[i]).join(' · ')}</p>}
                    <p className="pk-quote">
                      {won
                        ? '“I call this one ‘The deposit we’re never getting back.’”'
                        : s.chamberKind === 'boss'
                          ? HINTS[s.sanctumIndex]
                          : '“Next time, let’s land somewhere with fewer teeth.”'}
                    </p>
                    <button
                      disabled={save.windows.some((w) => w.seed === s.seed && w.score === s.runScore)}
                      onClick={() =>
                        apply((g) => {
                          g.save.windows = [current, ...g.save.windows].slice(0, 8);
                        })
                      }
                    >
                      {save.windows.some((w) => w.seed === s.seed && w.score === s.runScore)
                        ? 'Framed in gallery'
                        : 'Frame in gallery · Keep last 8'}
                    </button>
                  </div>
                </div>
                <div className="pk-row">
                  <button className="pk-primary" onClick={() => play(mode === 'endless' ? 'standard' : mode, s.startAct, s.rank)}>
                    Try again →
                  </button>
                  {won && ['standard', 'ascension', 'endless', 'daily'].includes(mode) && (
                    <button onClick={() => apply(G.continueEndlessFromVictory)}>Endless Observatory →</button>
                  )}
                  <button onClick={() => go('challenges')}>Hunts &amp; Trials</button>
                  <button onClick={() => go('workshop')}>Glassworks</button>
                  <button onClick={() => go('gallery')}>Rose Gallery</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
