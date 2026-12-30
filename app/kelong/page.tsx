'use client';
// The same optimised WebP sprites are cached for Canvas and menu portraits.
/* oxlint-disable next/no-img-element */
import { useEffect, useState, useRef } from 'react';
import { menus, reserve, specials, plate, serve, available, recipes, type Supper } from '@/lib/kelong-supper';
import { type Passage, advancePassage, sail, build, projects } from '@/lib/kelong-passage';
import { coast, tides, weapons, islands, modifiers, prizes } from '@/lib/kelong-logbook';
import {
  type Hunt,
  type Keys,
  readSave,
  STORAGE,
  stamps,
  cleared,
  open,
  clock,
  improve,
  equip,
  upgradeCost,
  fresh,
  tick,
  create,
  begin,
  recommended,
  land,
} from '@/lib/kelong-game';
import { load, paint, paintPassage, asset, type Paint } from '@/lib/kelong-scene';
import { KelongSound } from '@/lib/kelong-sound';
import './kelong.css';

type Page =
  | 'orders'
  | 'menu'
  | 'bill'
  | 'village'
  | 'dock'
  | 'title'
  | 'chart'
  | 'forge'
  | 'journal'
  | 'pause'
  | 'sea'
  | 'victory'
  | 'return'
  | 'defeat'
  | 'letter'
  | 'guide'
  | 'options';
type Action =
  | 'orders'
  | 'reserve'
  | 'dish'
  | 'village'
  | 'build'
  | 'supply'
  | 'play'
  | 'chart'
  | 'forge'
  | 'journal'
  | 'guide'
  | 'options'
  | 'pause'
  | 'back'
  | 'sail'
  | 'retry'
  | 'title'
  | 'port'
  | 'tide'
  | 'tool'
  | 'fit'
  | 'oath'
  | 'upgrade'
  | 'read'
  | 'claim'
  | 'sound'
  | 'music'
  | 'easy'
  | 'quiet'
  | 'tutorial'
  | 'reload'
  | 'arcade';
const menuState = () => ({
  table: null as Supper | null,
  page: 'title' as Page,
  from: 'title' as Page,
  save: fresh(),
  hunt: null as Hunt | null,
  run: null as Passage | null,
  art: null as Paint | null,
  id: 0,
  leaf: 0,
  notice: '',
  audio: null as KelongSound | null,
  ready: false,
  error: false,
  private: false,
  gamepad: false,
});
type State = ReturnType<typeof menuState>;
const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);
function commit(u: State) {
  try {
    localStorage.setItem(STORAGE, JSON.stringify(u.save));
  } catch {
    u.private = true;
  }
}
function beginVoyage(u: State, id: number, supply = false) {
  u.table = null;
  u.run = supply || (id !== 0 && !u.save.seen[id]) ? sail(id) : null;
  u.hunt = create(u.save, id);
  u.id = u.hunt.id;
  u.save.chart = u.id;
  u.page = 'sea';
}
function pause(u: State) {
  if (u.page === 'sea') {
    u.page = 'pause';
    if (u.hunt) u.hunt.controls = {};
  }
}
function choose(u: State, action: Action, n: number) {
  const s = u.save,
    h = u.hunt;
  u.notice = '';
  if (action === 'play') {
    if (!u.art) return;
    u.page = 'chart';
    u.id = recommended(s);
  } else if (action === 'chart') {
    u.page = 'chart';
    u.id = s.chart;
    u.hunt = null;
    u.run = null;
    u.table = null;
  } else if (action === 'village' || action === 'orders') {
    u.page = action;
    u.table = null;
    u.hunt = null;
    u.run = null;
  } else if (action === 'reserve' || (action === 'retry' && u.table)) {
    const t = reserve(s, action === 'reserve' ? n : u.table!.order);
    if (t) {
      u.page = 'menu';
      u.table = t;
      u.run = null;
      u.hunt = null;
      u.id = menus[t.order].ids[0];
    }
  } else if (action === 'dish' && u.table && u.page === 'menu') {
    const hunt = create(s, u.id);
    if (plate(hunt, u.table, n)) {
      begin(hunt);
      u.hunt = hunt;
      u.page = 'sea';
    }
  } else if (action === 'build') {
    if (build(s, n)) {
      u.notice = projects[n].name + ' restored!';
      u.audio?.fx('coin');
    }
  } else if (action === 'supply' && u.art && open(s, u.id)) beginVoyage(u, u.id, true);
  else if (action === 'back' && u.page === 'dock') {
    u.run = null;
    u.page = 'sea';
  } else if (action === 'forge') u.page = 'forge';
  else if (action === 'journal') {
    u.leaf = u.id % 8;
    u.page = 'journal';
  } else if (action === 'guide' || action === 'options') {
    u.from = u.page;
    u.page = action;
  } else if (action === 'pause') {
    pause(u);
  } else if (action === 'title') {
    u.page = 'title';
  } else if (action === 'back') {
    if (u.page === 'pause' || u.page === 'letter') {
      u.page = 'sea';
      if (h) {
        h.notice = '';
        h.controls = {};
      }
    } else if (u.page === 'guide' || u.page === 'options') u.page = u.from;
    else if (u.page === 'chart') u.page = 'title';
    else if (u.page === 'menu' || u.page === 'bill' || (u.page === 'defeat' && u.table)) {
      u.page = 'orders';
      u.hunt = null;
      u.table = null;
      u.id = s.chart;
    } else if (u.page === 'sea') pause(u);
    else if (u.page !== 'victory' && u.page !== 'title') {
      u.page = 'chart';
      u.hunt = null;
      u.run = null;
      u.table = null;
    }
  } else if (action === 'port') {
    u.id = cleared(s, n) && !cleared(s, n + 8) ? n + 8 : n;
  } else if (action === 'tide') {
    u.id = (u.id % 8) + 8 * n;
  } else if (action === 'tool') s.weapon = n;
  else if (action === 'upgrade') {
    u.notice = improve(s, n) ? 'Improved! Another fine repair by Enzo.' : 'Bring more shell and brass.';
  } else if (action === 'fit' || action === 'oath') {
    equip(s, n, action === 'fit' ? 1 : 2);
  } else if (action === 'read') u.leaf = n;
  else if (action === 'claim' && h) {
    if (land(h, n === 1 ? 1 : 2)) {
      u.page = 'return';
      u.id = recommended(s);
    }
  } else if (action === 'sail' || action === 'retry') {
    if (!u.art || !open(s, u.id)) return;
    beginVoyage(u, action === 'retry' && h ? h.id : u.id);
  } else if (action === 'sound') s.muted = !s.muted;
  else if (action === 'music') s.music = !s.music;
  else if (action === 'easy') s.easy = !s.easy;
  else if (action === 'quiet') s.quiet = !s.quiet;
  else if (action === 'tutorial') s.tutorial = !s.tutorial;
  else if (action === 'reload') location.reload();
  else if (action === 'arcade') location.assign('/');
  commit(u);
}
function portrait(n: number) {
  return asset('monster' + n);
}
const seal = (n: number) => String(n + 1).padStart(2, '0');
function controls(pad: boolean) {
  return pad
    ? ['Left stick', 'X', 'LT', 'A', 'RB', 'B', 'Y', 'Start']
    : ['WASD / Arrows', 'J', 'K', 'Space', 'L', 'U', 'E', 'Esc'];
}

function useKelong() {
  const canvas = useRef<HTMLCanvasElement>(null),
    stage = useRef<HTMLElement>(null);
  const [view, setView] = useState(menuState);
  const run = useRef<(a: Action, n?: number) => void>(() => {});
  useEffect(() => {
    // The simulation runs locally to this effect. React receives snapshots only
    // when a menu or a control prompt changes, never on movement frames.
    const v = menuState();
    const refresh = () =>
      setView({
        ...v,
        save: structuredClone(v.save),
        hunt: structuredClone(v.hunt),
        run: structuredClone(v.run),
        table: structuredClone(v.table),
      });
    const screen = canvas.current!,
      ctx = screen.getContext('2d')!,
      root = stage.current!;
    try {
      v.save = readSave(localStorage.getItem(STORAGE));
    } catch {
      v.private = true;
    }
    v.id = v.save.chart;
    const music = (v.audio = new KelongSound(v.save));
    let disposed = false,
      raf = 0,
      last = performance.now(),
      acc = 0;
    const held = new Set<string>(),
      press = new Set<string>();
    function reset() {
      held.clear();
      press.clear();
    }
    load()
      .then((art) => {
        if (!disposed) {
          v.art = art;
          v.ready = true;
          refresh();
        }
      })
      .catch(() => {
        if (!disposed) {
          v.error = true;
          refresh();
        }
      });
    const buttons = () =>
      Array.from(root.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')).filter(
        (b) => b.offsetWidth && b.offsetHeight,
      );
    const prime = () =>
      requestAnimationFrame(() => {
        if (!disposed && v.page !== 'sea') {
          const available = buttons();
          (available.find((b) => b.dataset.prime) || available[0])?.focus({ preventScroll: true });
        }
      });
    function send(a: Action, n = 0) {
      if (disposed) return;
      music.unlock();
      const prior = v.page;
      choose(v, a, n);
      music.refresh();
      music.fx('ui');
      if (v.page !== prior) {
        reset();
        prime();
      }
      refresh();
    }
    run.current = send;
    function focus(d: number) {
      const els = buttons();
      if (!els.length) return;
      const index = els.indexOf(document.activeElement as HTMLButtonElement);
      const next =
        els[
          index < 0
            ? Math.max(
                0,
                els.findIndex((b) => b.dataset.prime),
              )
            : (index + d + els.length) % els.length
        ];
      next.focus();
    }
    function accept() {
      const els = buttons(),
        a = document.activeElement;
      const current = els.find((b) => b === a) ?? els.find((b) => b.dataset.prime) ?? els[0];
      current?.click();
    }
    function keyboard(ev: KeyboardEvent) {
      if (ev.ctrlKey || ev.altKey || ev.metaKey) return;
      const k = ev.code;
      if (ev.type === 'keyup') {
        held.delete(k);
        return;
      }
      if (ev.repeat && k !== 'ArrowRight' && k !== 'ArrowLeft' && k !== 'ArrowUp' && k !== 'ArrowDown') return;
      if (k === 'Escape' || k === 'KeyP') {
        ev.preventDefault();
        send('back');
        return;
      }
      if (k === 'KeyM') {
        ev.preventDefault();
        send('sound');
        return;
      }
      if (v.page === 'sea') {
        if (
          ![
            'ArrowRight',
            'ArrowLeft',
            'ArrowDown',
            'ArrowUp',
            'KeyA',
            'KeyW',
            'KeyS',
            'KeyD',
            'KeyJ',
            'KeyK',
            'KeyL',
            'KeyU',
            'KeyE',
            'Space',
          ].includes(k)
        )
          return;
        ev.preventDefault();
        if (!ev.repeat) {
          music.unlock();
          held.add(k);
          press.add(k);
        }
        if (v.gamepad) {
          v.gamepad = false;
          refresh();
        }
      } else if (k.startsWith('Arrow')) {
        ev.preventDefault();
        focus(k === 'ArrowLeft' || k === 'ArrowUp' ? -1 : 1);
      } else if (k === 'Enter' || k === 'Space' || k === 'KeyJ' || k === 'KeyE') {
        ev.preventDefault();
        accept();
      } else if (/^Digit[123]$/.test(k) && (v.page === 'chart' || v.page === 'forge'))
        send('tool', Number(k.slice(-1)) - 1);
    }
    function sleep() {
      reset();
      music.refresh();
      if (v.page === 'sea') {
        pause(v);
        refresh();
        prime();
      }
    }
    let oldPad = new Set<number>(),
      padKeys: Keys = {};
    function gamepad() {
      let pad: Gamepad | undefined;
      try {
        pad = Array.from(navigator.getGamepads?.() || []).find((p): p is Gamepad => !!p);
      } catch {}
      if (!pad) {
        oldPad.clear();
        padKeys = {};
        return;
      }
      const buttons = new Set<number>();
      pad.buttons.forEach((b, i) => {
        if (b.pressed) buttons.add(i);
      });
      const axis = (i: number) => (Math.abs(pad.axes[i]) > 0.32 ? Math.sign(pad.axes[i]) : 0);
      const x = axis(0) || +buttons.has(15) - +buttons.has(14),
        y = axis(1) || +buttons.has(13) - +buttons.has(12);
      if (x) buttons.add(x > 0 ? 15 : 14);
      if (y) buttons.add(y > 0 ? 13 : 12);
      if (buttons.size && !v.gamepad) {
        v.gamepad = true;
        refresh();
      }
      const hit = (i: number) => buttons.has(i) && !oldPad.has(i);
      padKeys = {};
      if (hit(9)) send('back');
      else if (v.page !== 'sea') {
        if (hit(1)) send('back');
        else if (hit(12) || hit(14)) focus(-1);
        else if (hit(13) || hit(15)) focus(1);
        else if (hit(0)) accept();
      } else
        padKeys = {
          x,
          y,
          strike: buttons.has(2),
          line: buttons.has(6),
          skill: buttons.has(5),
          vault: buttons.has(0),
          meal: buttons.has(1),
          use: buttons.has(3),
        };
      oldPad = buttons;
    }
    function step(h: Hunt) {
      const on = (...keys: string[]) => keys.some((k) => held.has(k) || press.has(k));
      const keys = {
        x: padKeys.x || +on('KeyD', 'ArrowRight') - +on('KeyA', 'ArrowLeft'),
        y: padKeys.y || +on('KeyS', 'ArrowDown') - +on('KeyW', 'ArrowUp'),
        strike: padKeys.strike || on('KeyJ'),
        vault: padKeys.vault || on('Space'),
        line: padKeys.line || on('KeyK'),
        meal: padKeys.meal || on('KeyU'),
        skill: padKeys.skill || on('KeyL'),
        use: padKeys.use || on('KeyE'),
      };
      if (v.run) {
        advancePassage(v.run, keys, v.save, h.sound);
        if (v.run.finished) {
          v.page = 'dock';
          commit(v);
          reset();
          refresh();
          prime();
        }
      } else tick(h, keys);
      if (!h.impact) press.clear();
      for (const fx of h.sound.splice(0)) music.fx(fx);
      if (h.gate === -2) {
        send('chart');
        return;
      }
      if (h.gate >= 0) {
        beginVoyage(v, h.gate);
        commit(v);
        reset();
        refresh();
        return;
      }
      if (v.table && h.mode === 'won' && serve(v.table, h)) {
        v.hunt = null;
        if (v.table.done) v.page = 'bill';
        else {
          v.id = menus[v.table.order].ids[v.table.index];
          v.page = 'menu';
        }
        reset();
        commit(v);
        refresh();
        prime();
        return;
      }
      if (h.notice || h.mode === 'won' || h.mode === 'lost') {
        v.page = h.notice ? 'letter' : h.mode === 'won' ? 'victory' : 'defeat';
        reset();
        commit(v);
        refresh();
        prime();
      }
    }
    function loop(now: number) {
      gamepad();
      acc += Math.max(0, Math.min(100, now - last));
      last = now;
      while (acc >= 1000 / 60) {
        acc -= 1000 / 60;
        if (v.hunt && v.page === 'sea') step(v.hunt);
      }
      if (v.page === 'sea' && v.hunt && v.art) {
        if (v.run) paintPassage(ctx, v.art, v.run, v.save, v.gamepad);
        else paint(ctx, v.hunt, v.art, v.gamepad);
        screen.dataset.tick = String(v.hunt.t);
        screen.dataset.hunter = String(Math.round(v.hunt.p.x));
        screen.dataset.health = String(v.hunt.b.hp);
        screen.dataset.mode = v.run ? 'sail' : v.hunt.mode;
        screen.dataset.rite = String(v.hunt.rite?.kind ?? -1);
      }
      raf = requestAnimationFrame(loop);
    }
    window.addEventListener('keydown', keyboard);
    window.addEventListener('keyup', keyboard);
    window.addEventListener('blur', sleep);
    document.addEventListener('visibilitychange', sleep);
    raf = requestAnimationFrame(loop);
    refresh();
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      music.stop();
      window.removeEventListener('keydown', keyboard);
      window.removeEventListener('keyup', keyboard);
      window.removeEventListener('blur', sleep);
      document.removeEventListener('visibilitychange', sleep);
    };
  }, []);
  return { v: view, stage, canvas, run };
}

export default function Kelong() {
  const { v, stage, canvas, run } = useKelong();
  const { page, save: s, id, leaf, hunt: h, art, table } = v;
  const i = id % 8,
    tier = Math.floor(id / 8),
    area = coast[i],
    lore = coast[leaf],
    row = s.best[id],
    done = stamps(s),
    canSail = open(s, id),
    k = controls(v.gamepad);
  const send = (a: Action, n = 0) => run.current(a, n);
  function button(a: Action, label: string, kind = '', n = 0, disabled = false, prime = false) {
    return (
      <button
        key={a + n}
        type="button"
        data-act={a}
        data-prime={prime ? 'yes' : undefined}
        className={kind}
        disabled={disabled}
        onClick={() => send(a, n)}
      >
        {label}
      </button>
    );
  }
  const stock = (
    <div className="kk-wallet">
      <img src={asset('item7')} alt="" />
      <b>{s.coins}</b> shell <b>{s.parts}</b> brass <b>{s.catch}</b> fish
    </div>
  );
  const rack = (
    <div className="kk-rack">
      {weapons.map((w, n) => (
        <button
          data-act="tool"
          data-num={n}
          key={w.name}
          aria-pressed={s.weapon === n}
          onClick={() => send('tool', n)}
        >
          <img src={asset('item' + n)} alt="" />
          <span>
            {w.short}
            <small>Lv. {1 + s.levels[n]}</small>
          </span>
        </button>
      ))}
    </div>
  );
  const nav = (
    <div className="kk-nav">
      {button('chart', 'Tide chart', page === 'chart' ? 'kk-on' : '')}
      {button('forge', 'Workshop', page === 'forge' ? 'kk-on' : '')}
      {button('journal', 'Logbook', page === 'journal' ? 'kk-on' : '')}
      {button('village', 'Village', page === 'village' ? 'kk-on' : '')}
      {button('orders', 'Supper Club', page === 'orders' ? 'kk-on' : '')}
      {stock}
    </div>
  );
  function toggle(a: Action, label: string, value: boolean) {
    return (
      <button key={a} data-act={a} className="kk-toggle" onClick={() => send(a)} aria-pressed={value}>
        <span>{label}</span>
        <b>{value ? 'On' : 'Off'}</b>
      </button>
    );
  }
  const guide =
    page === 'menu' ||
    page === 'bill' ||
    page === 'dock' ||
    page === 'guide' ||
    page === 'options' ||
    page === 'pause' ||
    page === 'letter' ||
    page === 'defeat' ||
    page === 'victory' ||
    page === 'return';
  const home =
    page === 'orders' || page === 'village' || page === 'chart' || page === 'forge' || page === 'journal';
  const artBack = home ? (page === 'chart' ? 'sea' + area.island : 'home') : page === 'title' ? 'title' : 'home';
  return (
    <main className="kk-page" ref={stage} data-page={page} data-ready={v.ready} data-still={s.quiet}>
      <div className="kk-cab">
        <div className="kk-bar">
          {button('arcade', '← ARCADE')}
          <span>
            {v.private
              ? 'Progress stays in this tab'
              : page === 'sea'
                ? (table
                    ? 'Supper Club    •    ' +
                      (table.index + 1) +
                      ' / ' +
                      menus[table.order].ids.length +
                      '     /     '
                    : '') +
                  tides[tier] +
                  '   /   ' +
                  area.ground
                : 'KING OF THE KELONG'}
          </span>
          <div>
            {page === 'sea'
              ? button('pause', 'Pause  ‖')
              : !guide && (
                  <>
                    {button('guide', 'How to play')}
                    {button('options', 'Settings')}
                  </>
                )}
            {button('sound', s.muted ? 'Muted' : 'Sound on')}
          </div>
        </div>
        <section className="kk-stage" style={{ backgroundImage: 'url(' + asset(artBack) + ')' }}>
          <canvas
            ref={canvas}
            width="1280"
            height="720"
            aria-label="King of the Kelong hunt"
            className={page === 'sea' || (guide && h) ? 'kk-visible' : ''}
          />
          {page === 'title' && (
            <div className="kk-title">
              <div className="kk-titlecopy">
                <div className="kk-label">
                  <span>●</span> THE SINGAPORE STRAITS
                </div>
                <h1>
                  King <em>of the</em>
                  <br />
                  <strong>Kelong</strong>
                </h1>
                <div className="kk-blurb">
                  Your uncle left you a fishing house, twenty unpaid bills and a note.
                </div>
                <blockquote>“If the crab comes back, don’t let it see the wok.”</blockquote>
                <div className="kk-cta">
                  {v.error
                    ? button('reload', 'Reload paintings', 'kk-red')
                    : button(
                        'play',
                        !art ? 'Loading…' : s.hunts ? 'Continue   ›' : 'Set sail   ›',
                        'kk-red',
                        0,
                        !art,
                        true,
                      )}
                  <span>{s.hunts ? done + ' / 16 tides cleared' : 'A solo sea hunt'}</span>
                </div>
              </div>
            </div>
          )}
          {home && (
            <div className={'kk-home kk-' + page}>
              {nav}
              {page === 'chart' && (
                <>
                  <div className="kk-species">
                    <div className="kk-label">
                      {seal(i)}　/　{islands[area.island]}
                    </div>
                    <h2>{area.name}</h2>
                    <div className="kk-sub">
                      {area.ground} · {tier === 2 ? area.storm : area.title}
                    </div>
                    <div className="kk-flavour">{area.rumour}</div>
                    <div className="kk-tabs">
                      {tides.map((t, j) => button('tide', t, tier === j ? 'kk-on' : '', j, !open(s, i + 8 * j)))}
                    </div>
                    <div className="kk-short">
                      {canSail
                        ? tier === 2
                          ? 'Lightning strikes. Lose a lunch. ' +
                            (s.built[3] ? 'Uncle can save you once.' : 'No rescues until the diving school opens.')
                          : modifiers[tier]
                        : 'Finish the two tides at the last fishing ground to open this route.'}
                    </div>
                    {rack}
                    <div className="kk-cta">
                      {button(
                        'sail',
                        row.stars ? 'Hunt again  ›' : id && !s.seen[id] ? 'Cross over  ›' : 'Go ashore  ›',
                        'kk-red',
                        0,
                        !canSail,
                        true,
                      )}
                      {canSail && (s.seen[id] || id === 0) && button('supply', 'Fish run')}
                      {row.stars ? (
                        <small>
                          {stars(row.stars)}　{clock(row.frames)}
                        </small>
                      ) : (
                        <small>{done} / 16 tides</small>
                      )}
                    </div>
                  </div>
                  <img
                    key={i}
                    className={'kk-beast ' + (tier === 2 ? 'kk-storm' : '')}
                    src={portrait(i)}
                    alt={area.name}
                  />
                  <div className="kk-ports">
                    {coast.map((m, n) => (
                      <button
                        key={m.name}
                        data-act="port"
                        className={i === n ? 'kk-on' : ''}
                        onClick={() => send('port', n)}
                        title={m.ground}
                      >
                        <img alt={m.name} src={portrait(n)} className={!open(s, n) ? 'kk-hidden' : ''} />
                        <span>
                          {!open(s, n)
                            ? 'Locked'
                            : (cleared(s, n) ? '★' : '☆') +
                              (cleared(s, n + 8) ? '★' : '☆') +
                              (cleared(s, n + 16) ? '★' : '☆')}
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}
              {page === 'forge' && (
                <>
                  <div className="kk-side">
                    <div className="kk-label">ENZO’S REPAIR SHOP</div>
                    <h2>Workshop</h2>
                    {rack}
                    <div className="kk-tool">{weapons[s.weapon].desc}</div>
                    {[s.weapon, 3].map((n) => {
                      const c = upgradeCost(s, n);
                      return (
                        <div className="kk-upgrade" key={n}>
                          <div>
                            <b>{n === 3 ? 'Life jacket' : 'Sharpen ' + weapons[n].short}</b>
                            <small>
                              {c.max
                                ? 'Fully repaired'
                                : (n === 3 ? '+14 HP' : '+10.5% damage') +
                                  '  ·  ' +
                                  c.coins +
                                  ' shell + ' +
                                  c.parts +
                                  ' brass'}
                            </small>
                          </div>
                          {button(
                            'upgrade',
                            c.max ? 'Max' : 'Forge',
                            'kk-red',
                            n,
                            c.max || s.coins < c.coins || s.parts < c.parts,
                            n !== 3,
                          )}
                        </div>
                      );
                    })}
                    <div className="kk-short">
                      {v.notice || 'Earn shell and brass on hunts and inside chests.'}
                    </div>
                    <img className="kk-smith" src={asset('crew9')} alt="Enzo at the workshop" />
                  </div>
                  <div className="kk-book">
                    <h3>Sets from the sea</h3>
                    <div className="kk-short">
                      Wear one trophy and call on one pact. Match a row for the set bonus.
                    </div>
                    <div className="kk-gear">
                      {coast.map((m, n) => (
                        <div key={n}>
                          <img src={asset('gear' + n)} alt={m.gear} />
                          {button('fit', m.gear, s.armour === n ? 'kk-on' : '', n, !(s.gifts[n] & 1))}
                          {button('oath', m.tag + ' pact', s.pact === n ? 'kk-on' : '', n, !(s.gifts[n] & 2))}
                        </div>
                      ))}
                    </div>
                    <div className="kk-summary">
                      {s.armour >= 0 && coast[s.armour].perk + ' '}
                      {s.pact >= 0 && coast[s.pact].favor + ' '}
                      {s.pact >= 0 && s.armour === s.pact && <strong>{coast[s.pact].pair}</strong>}
                      {s.armour < 0 && s.pact < 0 ? 'Win your first hunt to unlock gear.' : null}
                    </div>
                  </div>
                </>
              )}
              {page === 'village' && (
                <div className="kk-village-table">
                  <div className="kk-label">COMMUNITY FUND / {s.built.filter(Boolean).length} OF 4 SHOPS</div>
                  <h2>Make the kelong home</h2>
                  <div className="kk-short">
                    {v.notice ||
                      'Take a fish run from the tide chart. Bring in fish with ' +
                        k[2] +
                        '. Keep an eye out for golden ones.'}
                  </div>
                  <div className="kk-residents">
                    {projects.map((building, n) => {
                      const complete = s.built[n],
                        missing = n === 3 && !cleared(s, 15),
                        available = !missing && s.catch >= building.need && s.coins >= building.cost;
                      return (
                        <div key={n} className={complete ? 'kk-complete' : ''}>
                          <img src={asset('host' + n)} alt={building.owner} />
                          <small>{building.owner}</small>
                          <b>{building.name}</b>
                          <div>{building.desc}</div>
                          {complete ? (
                            <blockquote>{building.line}</blockquote>
                          ) : (
                            button(
                              'build',
                              missing ? 'Find Uncle first' : building.need + ' fish + ' + building.cost + ' shell',
                              '',
                              n,
                              !available,
                            )
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              {page === 'orders' && (
                <div className="kk-village-table">
                  <div className="kk-label">
                    SUPPER CLUB / {s.orders.filter(Boolean).length} OF 4 TABLES SERVED
                  </div>
                  <h2>One more helping</h2>
                  <div className="kk-short">
                    Choose a dish before each fight. Effects stack. Health, lunches and rescues carry over. Finish
                    the order in one sitting.
                  </div>
                  <div className="kk-residents kk-orders-list">
                    {menus.map((menu, n) => {
                      const canServe = available(s, n);
                      return (
                        <div key={n} className={s.orders[n] ? 'kk-complete' : ''}>
                          <img src={asset('host' + n)} alt={projects[n].owner} />
                          <small>
                            {menu.ids.length} courses / {s.orders[n] ? clock(s.orders[n]) : menu.tip + ' shell'}
                          </small>
                          <b>{menu.name}</b>
                          <div>“{menu.line}”</div>
                          {button(
                            'reserve',
                            canServe ? 'Take order   ›' : 'Clear ' + [4, 10, 14, 16][n] + ' tides',
                            'kk-red',
                            n,
                            !canServe,
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              {page === 'journal' && (
                <>
                  <div className="kk-side">
                    <div className="kk-label">FIELD NOTES / {s.bottles.filter(Boolean).length} OF 16 LOGS</div>
                    <h2>Logbook</h2>
                    <div className="kk-index">
                      {coast.map((m, n) => (
                        <button
                          data-act="read"
                          key={n}
                          onClick={() => send('read', n)}
                          className={leaf === n ? 'kk-on' : ''}
                        >
                          <img src={portrait(n)} alt="" />
                          <span>{m.name}</span>
                        </button>
                      ))}
                    </div>
                    <div className="kk-tool">
                      Stars reward a catch, a plate break, and a standard clear with a break in under two minutes
                      with 35 or less damage. Icons show winning weapons. + marks tide tests passed.
                    </div>
                  </div>
                  <div className="kk-book kk-lore">
                    <div className="kk-label">
                      {lore.ground}　/　{lore.tag}
                    </div>
                    <h3>{lore.name}</h3>
                    <div className="kk-hint">{lore.tip}</div>
                    <div className="kk-entry">
                      <b>{lore.gear}</b>　{lore.perk}
                    </div>
                    <div className="kk-entry">
                      <b>Pact</b>　{lore.favor}
                    </div>
                    <div className="kk-entry">
                      <b>Set bonus</b>　{lore.pair}
                    </div>
                    {lore.bottle.map((entry, n) => (
                      <div className="kk-letterline" key={n}>
                        <b>{tides[n]}</b>　{s.bottles[leaf + n * 8] ? entry : 'Look for a chest on the shore.'}
                      </div>
                    ))}
                    <div className="kk-records">
                      {tides.map((name, n) => {
                        const best = s.best[leaf + n * 8];
                        return (
                          <div key={name}>
                            {name}
                            <b>{stars(best.stars)}</b>
                            {best.frames ? clock(best.frames) : '—'}
                            <small>
                              {weapons.map((w, j) => (
                                <img
                                  key={w.short}
                                  src={asset('item' + j)}
                                  alt={w.short}
                                  className={best.weapons & (1 << j) ? '' : 'kk-untried'}
                                />
                              ))}
                              {s.trophies[leaf + n * 8] > 0 ? ' +' + s.trophies[leaf + n * 8] : ''}
                            </small>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {guide && (
            <div className="kk-scrim">
              <div className={'kk-modal kk-' + page}>
                {page === 'menu' && table && (
                  <>
                    <div className="kk-label">
                      {menus[table.order].name} / COURSE {table.index + 1} OF {menus[table.order].ids.length}　{' '}
                      {clock(table.frames)}
                    </div>
                    <h3>Choose a dish</h3>
                    <div className="kk-hint">
                      {area.name}　 •　 {tides[tier]}　 •　{' '}
                      {table.index ? table.hp + ' HP   /   ' + table.meals + ' lunches' : weapons[s.weapon].name}
                    </div>
                    <div className="kk-choice kk-dishes">
                      {specials(table).map((recipe, n) => (
                        <button
                          key={recipe}
                          data-act="dish"
                          data-prime={n === 0 ? 'yes' : undefined}
                          onClick={() => send('dish', recipe)}
                        >
                          <img src={asset(['item8', 'gear8', 'sail7'][n])} alt="" />
                          <b>{recipes[recipe][0]}</b>
                          <span>{recipes[recipe][1]}</span>
                        </button>
                      ))}
                    </div>
                    <div className="kk-short">
                      {table.recipes.length
                        ? 'On the table   •   ' + table.recipes.map((d) => recipes[d][0]).join('   /   ')
                        : 'Dishes last the entire order. Your fight starts as soon as you choose.'}
                    </div>
                    {button('back', 'Abandon order')}
                  </>
                )}
                {page === 'bill' && table && (
                  <>
                    <div className="kk-label">
                      {menus[table.order].name} / {clock(table.frames)} / +{menus[table.order].tip} SHELL / +
                      {Math.ceil(menus[table.order].tip / 2)} BRASS
                    </div>
                    <h3>{table.order === 3 ? 'King of the Kelong' : 'Order up!'}</h3>
                    <blockquote>{menus[table.order].ending}</blockquote>
                    <div className="kk-tabs">
                      {button('orders', 'Supper Club', 'kk-red', 0, false, true)}
                      {button('chart', 'Tide chart')}
                    </div>
                  </>
                )}
                {page === 'dock' && v.run && (
                  <>
                    <div className="kk-label">LANDED / {area.ground}</div>
                    <h3>{v.run.fish} fish for the village</h3>
                    <div className="kk-hint">
                      +{v.run.shell} shell　 •　 Best chain {v.run.best}　 •　 Spills {v.run.hits}
                    </div>
                    <div className="kk-short">
                      Best haul here: {s.records[id]}. You can now sail straight to this ground or return for a
                      fish run.
                    </div>
                    <div className="kk-tabs">
                      {button('back', 'Go ashore', 'kk-red', 0, false, true)}
                      {button('village', 'Village')}
                      {button('chart', 'Tide chart')}
                    </div>
                  </>
                )}
                {page === 'guide' && (
                  <>
                    <div className="kk-label">A DECKHAND’S GUIDE</div>
                    <h3>Bring in a giant</h3>
                    <div className="kk-rules">
                      {[
                        'Move. Get close to the quarry before swinging.',
                        'Attack. Hold for repeat hits. An anchor shines when charged.',
                        'Send Enzo to a post. Hold to reel, release to ease. Keep the gauge gold when the attack lands to tear the plate.',
                        'Vault through a red strike at the last moment.',
                        'Use 50 technique. Grapple, sky cut or set a net.',
                        'Eat a packed lunch to recover health.',
                        'Read a chest, sail home or ring the bell to start.',
                        'Pause and change settings.',
                      ].map((line, n) => (
                        <div key={line}>
                          <kbd>{k[n]}</kbd>
                          <span>{line}</span>
                        </div>
                      ))}
                    </div>
                    <div className="kk-short">
                      Clear both tides to travel east. Storm hunts are optional. Revisit a beast to collect both
                      rewards.
                    </div>
                    {button('back', 'Got it', 'kk-red', 0, false, true)}
                  </>
                )}
                {page === 'options' && (
                  <>
                    <div className="kk-label">DECK SETTINGS</div>
                    <h3>Make yourself at home</h3>
                    {toggle('sound', 'Sound', !s.muted)}
                    {toggle('music', 'Music', s.music)}
                    {toggle('quiet', 'Reduced shake & spray', s.quiet)}
                    {toggle('tutorial', 'Combat hints', s.tutorial)}
                    {toggle('easy', 'Gentle water', s.easy)}
                    <div className="kk-short">
                      Gentle water lowers enemy health and damage from your next launch. It caps awards at two
                      stars.
                    </div>
                    {button('back', 'Back', 'kk-red', 0, false, true)}
                  </>
                )}
                {page === 'pause' && h && (
                  <>
                    <div className="kk-label">
                      {area.ground} / {clock(h.frames)}
                    </div>
                    <h3>Catch your breath</h3>
                    <div className="kk-hint">
                      {v.run
                        ? 'Gold fish count for three. Vault over mines and sunken timber. Netting slows your turn. Five catches without a spill earns a shell.'
                        : h.mode === 'hunt'
                          ? area.tip
                          : 'Explore before ringing the bell. Press ' +
                            k[6] +
                            ' near the chest to keep a log. Ring from open water to start.'}
                    </div>
                    {table && (
                      <div className="kk-short">
                        On the table　 {table.recipes.map((d) => recipes[d][0]).join('   /   ')}
                      </div>
                    )}
                    {button('back', 'Resume', 'kk-red', 0, false, true)}
                    <div className="kk-tabs">
                      {button('guide', 'Controls')}
                      {button('options', 'Settings')}
                      {button('retry', table ? 'Restart order' : 'Restart')}
                      {button('chart', 'Leave hunt')}
                    </div>
                  </>
                )}
                {page === 'letter' && h && (
                  <>
                    <div className="kk-label">UNCLE’S LOG / {tides[tier]}</div>
                    <h3>{area.ground}</h3>
                    <blockquote>{h.notice}</blockquote>
                    <div className="kk-short">+3 shell　 +1 brass　 •　 Stored in your logbook</div>
                    {button('back', 'Fold the page', 'kk-red', 0, false, true)}
                  </>
                )}
                {page === 'victory' && h && (
                  <>
                    <div className="kk-label">
                      {h.clears > 0 ? h.clears + ' BREAKS  /  ' : ''}
                      {stars(h.reward.stars)}　 {clock(h.frames)}　 +{h.reward.coins} shell　 +{h.reward.parts}{' '}
                      brass
                    </div>
                    <h3>{area.name} yields!</h3>
                    <div className="kk-hint">
                      “{area.boast}”　“{area.reply}”
                    </div>
                    <div className="kk-choice">
                      {[1, 2].map((n) => (
                        <button
                          key={n}
                          data-act="claim"
                          data-prime={n === 1 ? 'yes' : undefined}
                          onClick={() => send('claim', n)}
                        >
                          <img src={n === 1 ? asset('gear' + i) : portrait(i)} alt="" />
                          <small>
                            {s.gifts[i] & n ? 'Equip again' : n === 1 ? 'Take the loose plate' : 'Leave the gear'}
                          </small>
                          <b>{n === 1 ? area.gear : area.tag + ' pact'}</b>
                          <span>{n === 1 ? area.perk : area.favor}</span>
                        </button>
                      ))}
                    </div>
                    <div className="kk-short">
                      Your pick equips immediately. Hunt again to win both and earn a set bonus.
                    </div>
                  </>
                )}
                {page === 'return' && h && (
                  <>
                    <div className="kk-label">
                      {done === 16 ? 'ALL BELLS SILENCED' : done + ' / 16 TIDES CLEARED'}
                    </div>
                    <h3>
                      {h.id === 15
                        ? 'Uncle’s last bill'
                        : h.tier === 2
                          ? 'After the squall'
                          : 'Back at the kelong'}
                    </h3>
                    <div className="kk-hint">
                      {h.id === 15
                        ? prizes[7]
                        : h.tier === 0
                          ? 'The water rises. ' + coast[h.i].name + ' returns with a new attack pattern.'
                          : h.tier === 2
                            ? 'Another storm chart signed by both hands.'
                            : prizes[h.i]}
                    </div>
                    <blockquote>{h.choice === 2 ? coast[h.i].oath : coast[h.i].relic}</blockquote>
                    <div className="kk-tabs">
                      {button('chart', 'Tide chart', 'kk-red', 0, false, true)}
                      {button('forge', 'Workshop')}
                      {button('retry', 'Hunt again')}
                    </div>
                  </>
                )}
                {page === 'defeat' && h && (
                  <>
                    <div className="kk-label">
                      {area.ground} / {clock(h.frames)}
                    </div>
                    <h3>Washed ashore</h3>
                    <div className="kk-hint">{area.tip}</div>
                    <div className="kk-short">
                      Your log and equipment are safe. Use Gentle water in settings for a softer fight.
                    </div>
                    <div className="kk-tabs">
                      {button('retry', table ? 'Restart order' : 'Try again', 'kk-red', 0, false, true)}
                      {button('options', 'Settings')}
                      {button('chart', 'Home')}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </section>
        <div className="kk-bar kk-foot">
          <span>
            {page === 'sea' && v.run
              ? k[2] + '  Cast net　 ' + k[3] + '  Vault　 ' + k[1] + '  Brake　 ' + k[7] + '  Pause'
              : page === 'sea'
                ? k[0] + '  Move　' + k[6] + '  Interact　' + k[7] + '  Pause'
                : v.gamepad
                  ? 'D-pad  Navigate　 A  Select　 B  Back'
                  : 'Arrows  Navigate　 Enter  Select　 Esc  Back'}
          </span>
          <span>
            {s.easy
              ? 'Gentle water'
              : v.private
                ? 'Saving unavailable'
                : done + ' / 16 tides　 •　 Saved on this device'}
          </span>
        </div>
      </div>
    </main>
  );
}
