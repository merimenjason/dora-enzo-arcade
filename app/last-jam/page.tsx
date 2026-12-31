'use client';

import Link from 'next/link';
import { useLayoutEffect, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import * as G from '@/lib/last-jam-game';
import { columns, manual } from '@/lib/last-jam-story';
import { prepare, render, sprite, type Art } from '@/lib/last-jam-scene';
import { Broadcast } from './sound';
import './rink.css';

type Screen =
  | 'title'
  | 'club'
  | 'squad'
  | 'table'
  | 'market'
  | 'warm'
  | 'open'
  | 'brief'
  | 'skate'
  | 'pause'
  | 'break'
  | 'news'
  | 'cup'
  | 'guide'
  | 'options'
  | 'story'
  | 'replay';
const tabs: [Screen, string][] = [
  ['club', 'Fixture'],
  ['squad', 'Squad'],
  ['market', 'Transfers'],
  ['table', 'Standings'],
];
const pairs: [keyof G.Input, string][] = [
  ['up', '↑'],
  ['down', '↓'],
  ['push', '→'],
  ['brake', '←'],
  ['link', 'Space'],
  ['check', 'X'],
  ['pass', 'C'],
];
const keymap: Record<string, keyof G.Input> = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowRight: 'push',
  KeyD: 'push',
  ArrowLeft: 'brake',
  KeyA: 'brake',
  KeyX: 'check',
  KeyC: 'pass',
  Space: 'link',
};
const bg = (file: string) => ({ backgroundImage: 'url(/last-jam/' + file + '.webp)' });
const color = (id: number) => ({ '--player': G.skaters[id].accent }) as CSSProperties;
const dollar = (n: number) => '$' + n;
const display = (n: number) => String(n).padStart(2, '0');
const settingsKey = 'kallang-fm-v1';

function Portrait({ who, frame = 0, alt = true }: { who: number; frame?: number; alt?: boolean }) {
  return (
    // Reuse the rink’s preloaded WebP sprites without a second transformed asset.
    // oxlint-disable-next-line next/no-img-element
    <img className="lj-face" alt={alt ? G.skaters[who].name : ''} draggable={false} src={sprite(who, frame)} />
  );
}
function Badge({ i }: { i: number }) {
  return (
    <div className="lj-badge" style={color(i)}>
      <Portrait who={i} frame={1} alt={false} />
    </div>
  );
}
function Formations({ selected, onChange }: { selected: number; onChange: (i: number) => void }) {
  return (
    <div className="lj-tactics">
      <div>
        {G.tactics.map((t, i) => (
          <button key={i} aria-pressed={selected === i} onClick={() => onChange(i)}>
            {t.name}
          </button>
        ))}
      </div>
      <p>{G.tactics[selected].detail}</p>
    </div>
  );
}
function Button({
  children,
  click,
  primary = false,
  disabled = false,
}: {
  children: ReactNode;
  click: () => void;
  primary?: boolean;
  disabled?: boolean;
}) {
  return (
    <button className={'lj-act' + (primary ? ' lj-primary' : '')} onClick={click} disabled={disabled}>
      {children}
    </button>
  );
}

function Choice({ label, on, toggle }: { label: string; on: boolean; toggle: () => void }) {
  return (
    <button className="lj-toggle" onClick={toggle} aria-pressed={on}>
      {label}
      <b>{on ? 'ON' : 'OFF'}</b>
    </button>
  );
}
export default function LastJam() {
  // The rink runs at 60 Hz outside React. Menus consume immutable snapshots
  // at the whistle, while live play renders the simulation straight to canvas.
  const state = useRef<G.Run | null>(null);
  const [c, setClub] = useState(G.fresh);
  const [g, setMatch] = useState<G.Run | null>(null);
  const [rec, setReport] = useState<G.Report | null>(null);
  const [canReplay, setCanReplay] = useState(false);
  const [prefs, setPrefs] = useState({ music: true, effects: true, motion: true });
  const [screen, setScreen] = useState<Screen>('title'),
    [ready, setReady] = useState(false),
    [loading, setLoading] = useState('Lacing skates…');
  const [selected, setSelected] = useState(0),
    [home, setHome] = useState<Screen>('title'),
    [rival, setRival] = useState(0),
    [story, setStory] = useState(0);
  const [saveIssue, setSaveIssue] = useState(false),
    [confirm, setConfirm] = useState(false);
  const [notice, setNotice] = useState(''),
    [count, setCount] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null),
    shell = useRef<HTMLDivElement>(null);
  const art = useRef<Art | null>(null),
    sfx = useRef(new Broadcast()),
    motion = useRef(true);
  const held = useRef<G.Input>({}),
    tap = useRef<G.Input>({}),
    pad = useRef<G.Input>({});
  const breakFrom = useRef<Screen>('break'),
    reel = useRef<G.Run[]>([]),
    replayAt = useRef(0);
  const where = useRef<Screen>('title'),
    api = useRef({ pause: () => {}, back: () => {}, next: () => {}, finish: () => {} });
  const teamId = G.opp(c),
    team = G.teams[teamId];
  const screenLabel = G.stage(c);
  const lineup = G.lineup(c);
  function save(nextClub = c) {
    const settings = { music: sfx.current.music, effects: sfx.current.effects, motion: motion.current };
    setClub(nextClub);
    setPrefs(settings);
    try {
      localStorage.setItem(G.SAVE, JSON.stringify(nextClub));
      localStorage.setItem(settingsKey, JSON.stringify(settings));
      setSaveIssue(false);
    } catch {
      setSaveIssue(true);
    }
  }
  function go(next: Screen) {
    where.current = next;
    held.current = {};
    pad.current = {};
    tap.current = {};
    setScreen(next);
    setNotice('');
    setConfirm(false);
    sfx.current.duck(next === 'pause');
  }
  const openGuide = () => {
    setHome(screen);
    go('guide');
  };
  const setForm = (n: number) => {
    save({ ...c, formation: n });
  };
  const mutate = (action: (draft: G.Club) => boolean, ok: string) => {
    const draft = structuredClone(c);
    if (action(draft)) {
      save(draft);
      setNotice(ok);
      sfx.current.fx('point');
    }
  };
  function roster() {
    setSelected(0);
    go('squad');
  }
  function back() {
    if (screen === 'skate') {
      pause();
      return;
    }
    if (screen === 'pause') {
      returnToRink();
      return;
    }
    if (screen === 'replay') {
      go(breakFrom.current);
      return;
    }
    if (screen === 'guide') {
      go(home);
      return;
    }
    if (screen === 'brief') {
      go(g?.mode === 'league' ? 'club' : g?.mode === 'drill' ? 'warm' : 'open');
      return;
    }
    if (screen === 'break' || screen === 'news' || screen === 'cup') return;
    if (['squad', 'table', 'market', 'story'].includes(screen)) go('club');
    else go('title');
  }
  function pause() {
    if (where.current === 'skate') go('pause');
  }
  function returnToRink() {
    if (!state.current) return;
    sfx.current.open();
    setCount(0);
    go('skate');
  }
  function start(mode: G.Mode, id = teamId, drill = 0) {
    state.current = G.create(c, mode, id, drill, c.season * 101 + c.history.length);
    setReport(null);
    setMatch(structuredClone(state.current));
    reel.current = [];
    go('brief');
  }
  function begin() {
    const r = state.current;
    if (!r || !art.current) return;
    if (r.phase === 'break') G.resume(r, c.formation);
    setMatch(structuredClone(r));
    reel.current = [];
    setCount(3);
    go('skate');
    sfx.current.fx('ready');
  }
  function replay() {
    if (reel.current.length < 2) return;
    breakFrom.current = screen;
    replayAt.current = 0;
    go('replay');
  }
  function finish() {
    const r = state.current!;
    setMatch(structuredClone(r));
    setCanReplay(reel.current.length >= 2);
    if (r.phase === 'done') {
      const draft = structuredClone(c);
      setReport(G.settle(draft, r));
      save(draft);
      go('news');
    } else go('break');
  }
  function after() {
    const r = state.current!;
    if (r.mode === 'drill') go('warm');
    else if (r.mode === 'friendly') go('open');
    else go(c.ending ? 'cup' : 'club');
  }
  function newSeason() {
    const next = structuredClone(c);
    G.nextSeason(next);
    save(next);
    go('club');
  }
  function keepWatching() {
    if (c.ending) go('cup');
    else go('club');
  }
  function beginStory() {
    setStory(0);
    go('story');
  }
  function advance() {
    if (screen === 'brief' || screen === 'break') begin();
    else if (screen === 'news') after();
    else if (screen === 'title') keepWatching();
    else if (screen === 'club') {
      if (c.ending) go('cup');
      else beginStory();
    } else if (screen === 'story') nextStory();
    else if (screen === 'pause') returnToRink();
    else if (screen === 'replay') go(breakFrom.current);
    else if (screen === 'open') start('friendly', rival);
    else if (screen === 'guide') back();
    else shell.current?.querySelector<HTMLButtonElement>('.lj-main button:not(:disabled)')?.focus();
  }
  function nextStory() {
    if (story < 2) setStory(story + 1);
    else start('league');
  }
  useLayoutEffect(() => {
    api.current = { pause, back, next: advance, finish };
  });

  useEffect(() => {
    let active = true;
    const music = sfx.current;
    // Read persisted state after hydration, before the first frame of play.
    queueMicrotask(() => {
      if (!active) return;
      try {
        setClub(G.load(localStorage.getItem(G.SAVE)));
        const stored = JSON.parse(localStorage.getItem(settingsKey) || 'null');
        music.music = stored?.music !== false;
        music.effects = stored?.effects !== false;
        motion.current = stored?.motion ?? !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        setPrefs({ music: music.music, effects: music.effects, motion: motion.current });
      } catch {
        setSaveIssue(true);
      }
      setReady(true);
    });
    prepare()
      .then((a) => {
        if (active) {
          art.current = a;
          setLoading('');
        }
      })
      .catch(() => {
        if (active) setLoading('Load failed');
      });
    let frame = 0,
      then = 0,
      carry = 0,
      prevPad: string[] = [],
      mode: Screen = 'title',
      timer = 0,
      lastCount = -1;
    function focus(delta: number) {
      if (where.current === 'guide') {
        const guide = shell.current?.querySelector<HTMLElement>('.lj-pages');
        if (guide) {
          const before = guide.scrollTop;
          guide.scrollTop += delta * guide.offsetHeight * 0.52;
          if (before !== guide.scrollTop) return;
        }
      }
      const links = Array.from(
        shell.current?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href]') || [],
      ).filter((x) => x.offsetWidth > 0);
      const index = links.indexOf(document.activeElement as HTMLElement);
      const next =
        index < 0
          ? links.find((e) => e.classList.contains('lj-primary')) || links[0]
          : links[(index + delta + links.length) % links.length];
      next?.focus();
    }
    function key(e: KeyboardEvent) {
      if (e.altKey || e.metaKey || e.ctrlKey) return;
      const down = e.type === 'keydown',
        k = keymap[e.code],
        view = where.current;
      if (!down) {
        if (k) held.current[k] = false;
        return;
      }
      if (e.repeat) {
        if (k) e.preventDefault();
        return;
      }
      if (e.code === 'Escape' || (e.code === 'KeyP' && (view === 'skate' || view === 'pause'))) {
        e.preventDefault();
        api.current.back();
        return;
      }
      if (view === 'skate') {
        if (k) {
          e.preventDefault();
          held.current[k] = true;
          tap.current[k] = true;
        }
        return;
      }
      if (e.code.startsWith('Arrow')) {
        e.preventDefault();
        focus(['ArrowDown', 'ArrowRight'].includes(e.code) ? 1 : -1);
        return;
      }
      if (e.target instanceof HTMLElement && e.target.closest('button,a')) return;
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        music.open();
        api.current.next();
      }
    }
    function gamepad() {
      let p;
      try {
        p = Array.from(navigator.getGamepads?.() ?? []).find(Boolean);
      } catch {
        return;
      }
      const pressed: string[] = [];
      if (p) {
        for (const [j, k] of [
          'link',
          'pass',
          'check',
          '',
          '',
          '',
          '',
          '',
          '',
          'pause',
          '',
          '',
          'up',
          'down',
          'brake',
          'push',
        ].entries())
          if (k && p.buttons[j]?.pressed) pressed.push(k);
        if (Math.abs(p.axes[0]) > 0.45) pressed.push(p.axes[0] < 0 ? 'brake' : 'push');
        if (Math.abs(p.axes[1]) > 0.45) pressed.push(p.axes[1] < 0 ? 'up' : 'down');
      }
      const playing = where.current === 'skate';
      pad.current = {};
      for (const k of new Set(pressed)) {
        if (playing && k !== 'pause') pad.current[k as keyof G.Input] = true;
        if (prevPad.includes(k)) continue;
        if (k === 'pause') {
          api.current.back();
          continue;
        }
        if (playing) {
          tap.current[k as keyof G.Input] = true;
          continue;
        }
        if (k === 'link') {
          music.open();
          const el = document.activeElement;
          if (el instanceof HTMLElement && el.matches('button,a') && shell.current?.contains(el)) el.click();
          else api.current.next();
        } else if (k === 'pass') api.current.back();
        else if (k !== 'check') focus(k === 'up' || k === 'brake' ? -1 : 1);
      }
      prevPad = pressed;
    }
    function blur() {
      if (where.current === 'skate') api.current.pause();
      music.suspend();
      held.current = {};
      tap.current = {};
    }
    function loop(now: number) {
      frame = requestAnimationFrame(loop);
      gamepad();
      const r = state.current,
        ctx = canvas.current?.getContext('2d');
      const elapsed = Math.max(0, Math.min(100, now - then));
      then = now;
      const changed = mode !== where.current;
      if (changed) {
        mode = where.current;
        carry = 0;
        timer = mode === 'skate' && r?.elapsed === 0 ? 1650 : 0;
        lastCount = -1;
      }
      if (!r || !ctx || !art.current) return;
      if (mode === 'replay') {
        const old = reel.current[Math.floor(replayAt.current)];
        if (old) render(ctx, old, art.current, motion.current);
        replayAt.current += elapsed / 100;
        if (replayAt.current >= reel.current.length) api.current.back();
        return;
      }
      if (changed && mode === 'pause') render(ctx, r, art.current, motion.current);
      if (mode !== 'skate') return;
      if (timer > 0) {
        timer = Math.max(0, timer - elapsed);
        const num = Math.ceil(timer / 550);
        if (num !== lastCount) {
          setCount(num);
          lastCount = num;
          if (num) music.fx('nav');
        }
        if (!timer) tap.current = {};
      } else {
        carry += elapsed;
        while (carry >= 1000 / G.Hz && r.phase === 'skating') {
          carry -= 1000 / G.Hz;
          const input = { ...held.current, ...pad.current, ...tap.current };
          tap.current = {};
          G.step(r, input);
          for (const ev of r.events) if (ev.at === r.t) music.fx(ev.kind);
          if (r.t % 17 === 0) music.fx('wheel');
          if (r.elapsed % 4 === 0) {
            reel.current.push(structuredClone(r));
            if (reel.current.length > 70) reel.current.shift();
          }
        }
      }
      render(ctx, r, art.current, motion.current);
      if (r.phase !== 'skating') api.current.finish();
    }
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    window.addEventListener('blur', blur);
    frame = requestAnimationFrame(loop);
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      music.close();
      window.removeEventListener('keydown', key);
      window.removeEventListener('keyup', key);
      window.removeEventListener('blur', blur);
    };
  }, []);
  useEffect(() => {
    if (document.activeElement instanceof HTMLButtonElement && shell.current?.contains(document.activeElement))
      document.activeElement.blur();
  }, [screen]);

  const pane = screen === 'skate' || screen === 'replay' || screen === 'pause';
  const isClub = tabs.some(([n]) => n === screen);
  const flag = (s: string) => (
    <div className="lj-flag">
      <i />
      {s}
    </div>
  );
  const slot = G.skaters[selected],
    available = G.market(c);
  const status =
    screen === 'skate'
      ? 'Pause II'
      : screen === 'pause'
        ? 'Resume'
        : screen === 'replay'
          ? 'Return'
          : screen === 'title'
            ? 'Settings'
            : isClub
              ? 'Title'
              : 'Back';
  const acts = (k: Screen) => (k === 'squad' ? roster() : go(k));
  const replayButton = (
    <Button click={replay} disabled={!canReplay}>
      Replay
    </Button>
  );
  const form = <Formations selected={c.formation} onChange={setForm} />;
  const heading = (small: string, big: string) => (
    <>
      {flag(small)}
      <h2>{big}</h2>
    </>
  );
  const swap = c.pair.includes(selected) ? null : (
    <div className="lj-row">
      {c.pair.map((who, i) => (
        <Button
          key={i}
          click={() => {
            const draft = structuredClone(c);
            G.lineupChange(draft, selected, i);
            setNotice(G.skaters[selected].name + ' starts next match.');
            save(draft);
          }}
        >
          Replace {G.skaters[who].name}
        </Button>
      ))}
    </div>
  );
  const activeGoal = g?.mode === 'drill' ? G.drills[g.drill] : null;
  const briefing = g ? G.teams[g.id] : team;
  const tactic = G.scout(c);
  const freeze = loading !== '';
  const lost = loading === 'Load failed';
  const rivalChoice = G.captain(c, rival);
  const close = screensBack(screen);
  function screensBack(s: Screen) {
    return !['news', 'cup', 'break'].includes(s);
  }
  const storyRow = columns[c.week];
  const selectMarket = () => {
    setSelected(available[0] ?? 0);
    go('market');
  };
  const starter = screen === 'squad' && c.owned.includes(selected);
  const welcome = c.history.length === 0 && c.season === 1 && !c.course;
  return (
    <main
      className="lj"
      ref={shell}
      data-ready={ready && !freeze}
      data-scene={screen}
      data-motion={prefs.motion}
      onClickCapture={(e) => {
        if ((e.target as HTMLElement).closest('button')) {
          sfx.current.open();
          sfx.current.fx('nav');
        }
      }}
    >
      <div className="lj-wrap">
        <div className="lj-nav">
          <Link href="/">← ARCADE</Link>
          <span>
            VOLTAGE TV　/　
            {screen === 'title'
              ? 'SINGAPORE　1988'
              : isClub
                ? 'S$ ' + c.money + '　•　' + screenLabel
                : 'CHANNEL 08'}
          </span>
          <div>
            {screen !== 'guide' && !pane && <button onClick={openGuide}>Guide</button>}
            <button
              aria-label="Toggle music"
              onClick={() => {
                sfx.current.music = !sfx.current.music;
                sfx.current.open();
                save();
              }}
            >
              Music {prefs.music ? 'on' : 'off'}
            </button>
            {close && <button onClick={() => (screen === 'title' ? go('options') : back())}>{status}</button>}
          </div>
        </div>
        <div className={'lj-main view-' + screen + (pane ? ' lj-live' : '')}>
          {screen === 'title' && (
            <div className="lj-splash" style={bg('poster')}>
              <div className="lj-poster">
                {flag('NATIONAL ROLLER DERBY LEAGUE')}
                <h1>
                  <span>LAST</span>
                  <span>JAM</span>
                  <em>AT KALLANG</em>
                </h1>
                <div className="lj-title-buttons">
                  <Button primary click={keepWatching} disabled={!ready}>
                    {welcome ? 'Start career' : 'Continue'}　▶
                  </Button>
                  <Button click={() => go('warm')}>
                    Drills　{G.drills.filter((_, i) => c.course & (1 << i)).length}/6
                  </Button>
                  <Button click={() => go('open')}>Quick jam</Button>
                </div>
              </div>
            </div>
          )}

          {isClub && (
            <div className="lj-tabs">
              {tabs.map(([nav, label]) => (
                <button
                  key={nav}
                  aria-pressed={nav === screen}
                  onClick={() => (nav === 'market' ? selectMarket() : acts(nav))}
                >
                  {label}
                </button>
              ))}
              <span>
                {c.won} W　{c.losses} L　 •　 {c.crowns} CUPS
              </span>
            </div>
          )}

          {screen === 'club' && (
            <div className="lj-board">
              <section className="lj-fixture">
                {heading('KALLANG VOLTAGE　/　' + screenLabel, team.name)}
                <div className="lj-scout">
                  <Portrait who={G.captain(c, teamId)} frame={1} />
                  <div>
                    <h3>{team.twist}</h3>
                    <p>{G.scoutNote(c, teamId)}</p>
                    <p className="lj-strong">
                      {c.week >= 14 ? 'Series ' + c.series.join(' – ') : 'Bonus $15　/　' + G.goals[teamId]}
                    </p>
                  </div>
                </div>
                <h4>Tonight’s formation</h4>
                {form}
                {tactic >= 0 && <p className="lj-scouting">Scouting report　/　{G.counters[tactic]}</p>}
                <div className="lj-row">
                  <Button primary click={c.ending ? () => go('cup') : beginStory}>
                    {c.ending ? 'Season report' : 'Match night　▶'}
                  </Button>
                  <Button click={() => go('warm')}>Training rink</Button>
                </div>
              </section>
              <section className="lj-locker" style={bg('office')}>
                <div className="lj-lineup">
                  {G.grudge(c) && <p className="lj-feud">★ RIVALRY　 /　 $20 to win • Watch for sudden sprints</p>}
                  <h3>Tonight’s four</h3>
                  <div>
                    {lineup.map((i) => (
                      <button
                        key={i}
                        onClick={() => {
                          setSelected(i);
                          go('squad');
                        }}
                      >
                        <Badge i={i} />
                        {G.skaters[i].name}
                        <b>{c.strain[i] ? 'HURT' : 'Lv ' + (1 + c.level[i])}</b>
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            </div>
          )}
          {screen === 'squad' && starter && (
            <div className="lj-board lj-manage">
              <section>
                {heading('TEAM SHEET　/　' + c.owned.length + ' SIGNED', 'Squad')}
                <div className="lj-roster">
                  {c.owned.map((n) => (
                    <button
                      key={n}
                      aria-pressed={n === selected}
                      onClick={() => {
                        setNotice('');
                        setSelected(n);
                      }}
                    >
                      <Badge i={n} />
                      <span>
                        {G.skaters[n].name}
                        <small>
                          {c.strain[n] ? 'Knock • ' + c.strain[n] : lineup.includes(n) ? 'Starting' : 'Reserve'}
                        </small>
                      </span>
                    </button>
                  ))}
                </div>
                <p>
                  Starters lend the team their specialities and earn a training point per fixture. A knock lowers
                  ratings for two nights.
                </p>
              </section>
              <section className="lj-card">
                <div className="lj-player">
                  <Portrait who={selected} frame={1} />
                  <div>
                    {flag(slot.tag)}
                    <h2>{slot.name}</h2>
                    <p>{slot.bio}</p>
                  </div>
                </div>
                <p className="lj-strong">{G.traits[selected]}</p>
                <div className="lj-ratings">
                  {(['pace', 'guard', 'link'] as const).map((key, j) => (
                    <div key={key}>
                      <b>
                        {key}　{G.rating(c, selected, key).toFixed(1)}
                      </b>
                      <span>
                        <i style={{ width: Math.min(100, G.rating(c, selected, key) * 10) + '%' }} />
                      </span>
                      <button
                        aria-label={'Train ' + key}
                        disabled={!c.xp[selected] || c.money < G.trainCost(c, selected) || c.level[selected] >= 5}
                        onClick={() =>
                          mutate((draft) => G.train(draft, selected, j), slot.name + ' trained ' + key + '.')
                        }
                      >
                        + Train
                      </button>
                    </div>
                  ))}
                </div>
                <p>
                  {c.level[selected] >= 5
                    ? 'At the top of their game.'
                    : 'Level ' +
                      (c.level[selected] + 1) +
                      ' • ' +
                      c.xp[selected] +
                      ' points • ' +
                      dollar(G.trainCost(c, selected)) +
                      ' per session. All ratings rise. Latest speciality gets +1.'}
                </p>
                <div className="lj-row">
                  {selected >= 2 && swap}
                  {c.strain[selected] > 0 && (
                    <Button
                      click={() => mutate((draft) => G.treat(draft, selected), 'Back on wheels.')}
                      disabled={c.money < 25}
                    >
                      Treatment $25
                    </Button>
                  )}
                </div>
              </section>
            </div>
          )}

          {screen === 'market' && (
            <div className="lj-hall">
              {heading('TRANSFER WINDOW　/　S$ ' + c.money, 'The short list')}
              <p>
                Two free agents and your former rivals. The scout refreshes the list after each match. Select your
                signings in Squad.
              </p>
              <div className="lj-market">
                {available.map((i) => (
                  <article key={i} style={color(i)}>
                    <Portrait who={i} />
                    <h3>{G.skaters[i].name}</h3>
                    <p>{G.traits[i]}</p>
                    <b>
                      PACE {G.skaters[i].pace}　GUARD {G.skaters[i].guard}　LINK {G.skaters[i].link}
                    </b>
                    <Button
                      primary
                      click={() => mutate((draft) => G.sign(draft, i), G.skaters[i].name + ' signed.')}
                      disabled={c.money < G.skaters[i].fee || !!c.ending}
                    >
                      Sign • {dollar(G.skaters[i].fee)}
                    </Button>
                  </article>
                ))}
                {!available.length && (
                  <div>
                    <h3>No new offers tonight.</h3>
                    <Button click={roster}>See squad</Button>
                  </div>
                )}
              </div>
            </div>
          )}

          {screen === 'table' && (
            <div className="lj-board lj-manage">
              <section>
                {heading('SEASON ' + c.season + '　/　TOP SIX QUALIFY', 'Standings')}
                <div className="lj-standing">
                  <div>
                    <span>POS.</span>
                    <b>CLUB</b>
                    <b>W</b>
                    <b>L</b>
                  </div>
                  {G.ladder(c).map((id, j) => (
                    <div key={id} className={id === 7 ? 'lj-us' : ''}>
                      <span>{display(j + 1)}</span>
                      <b>{id === 7 ? G.clubName : G.teams[id].name}</b>
                      <b>{c.table[id]}</b>
                      <b>{Math.min(14, c.week) - c.table[id]}</b>
                    </div>
                  ))}
                </div>
              </section>
              <section>
                {heading(
                  'BEST CHAIN　/　' + c.best + '　 ★　 ' + c.medals.reduce((a, b) => a + b, 0) + ' / 14 BONUSES',
                  'Back pages',
                )}
                <p>Top two skip the quarter-final. Every playoff is best of three. The losing club goes home.</p>
                <div className="lj-history">
                  {c.history.length ? (
                    c.history.map((row, n) => <div key={n}>{row}</div>)
                  ) : (
                    <p>No match reports yet.</p>
                  )}
                </div>
              </section>
            </div>
          )}

          {screen === 'story' && (
            <div className="lj-film" style={bg('office')}>
              <div className="lj-bubble">
                <Portrait who={story === 1 ? 0 : storyRow[1]} frame={1} />
                <div>
                  {flag(G.skaters[story === 1 ? 0 : storyRow[1]].name + '　/　' + storyRow[0])}
                  <p>{storyRow[story + 2]}</p>
                  <div className="lj-row">
                    <Button primary click={nextStory}>
                      {story === 2 ? 'To the rink' : 'Next　▶'}
                    </Button>
                    <Button click={() => start('league')}>Skip</Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {screen === 'open' && (
            <div className="lj-side">
              <section>
                {heading('EXHIBITION　/　NO CLUB FINANCES', 'Quick jam')}
                <p>One attack, one defence. Face any club with your current line-up.</p>
                <div className="lj-picks">
                  {G.teams.map((t, j) => (
                    <button key={j} aria-pressed={rival === j} onClick={() => setRival(j)}>
                      {display(j + 1)}　{t.name}
                    </button>
                  ))}
                </div>
              </section>
              <section className="lj-card">
                <Portrait who={rivalChoice} />
                <h3>{G.teams[rival].twist}</h3>
                <p>{G.scoutNote(c, rival)}</p>
                <Button primary click={() => start('friendly', rival)}>
                  Challenge　▶
                </Button>
              </section>
            </div>
          )}
          {screen === 'warm' && (
            <div className="lj-hall">
              {heading('TRAINING RINK　/　$12 FOR EACH FIRST CLEAR', 'Learn the ropes')}
              <div className="lj-tiles">
                {G.drills.map((d, j) => (
                  <button key={j} onClick={() => start('drill', 0, j)}>
                    <strong>{c.course & (1 << j) ? '✓' : display(j + 1)}</strong>
                    <h3>{d.name}</h3>
                    <p>{d.line}</p>
                    <b>{d.key}</b>
                  </button>
                ))}
              </div>
            </div>
          )}

          {screen === 'brief' && g && (
            <div className="lj-film lj-versus" style={bg(g.id === 4 || g.id === 1 ? 'seaside' : 'stadium')}>
              <div className="lj-faces">
                <Portrait who={0} />
                <span>VS</span>
                <Portrait who={g.captain} frame={1} />
              </div>
              <div className="lj-brief">
                {flag(
                  activeGoal
                    ? 'TRAINING　/　' + activeGoal.key
                    : briefing.rink + '　•　' + (g.mode === 'league' ? screenLabel : 'Friendly'),
                )}
                <h2>{activeGoal ? activeGoal.name : 'Voltage v ' + briefing.name}</h2>
                <p>
                  {activeGoal
                    ? activeGoal.line
                    : '“' +
                      briefing.quip +
                      '”　— ' +
                      G.opponentName(g) +
                      (g.rivalry ? '　　 “' + briefing.reply + '”　— Voltage' : '')}
                </p>
                <p>
                  {activeGoal
                    ? activeGoal.tip
                    : g.rivalry
                      ? '★ Rivalry bonus $20. Watch for changes of pace and heavy hits on defence.'
                      : '↑ ↓ Find open lanes. Pass red walls for two points. Hold Space, release on yellow to smash through.'}
                </p>
                <div className="lj-row">
                  <Button primary click={lost ? () => location.reload() : begin} disabled={freeze && !lost}>
                    {loading || 'Roll out　▶'}
                  </Button>
                  <Button click={openGuide}>Guide</Button>
                </div>
              </div>
            </div>
          )}

          {pane && g && (
            <>
              <canvas aria-label="Roller derby rink" ref={canvas} width={1440} height={810} />
              {screen === 'pause' && (
                <div className="lj-shade">
                  <div className="lj-brief">
                    {heading('MATCH PAUSED', g.kind === 'attack' ? 'Attack' : 'Defend')}
                    <p>
                      {g.kind === 'attack'
                        ? '↑ ↓ Move   •   → Sprint   •   ← Recover   •   Hold Space and release on yellow   •   X Check   •   C Pass'
                        : 'Match the pink lane. Tap Space just before the rival reaches you.'}
                    </p>
                    <div className="lj-row">
                      <Button primary click={returnToRink}>
                        Resume
                      </Button>
                      <Button click={openGuide}>Guide</Button>
                      <Button
                        click={() =>
                          confirm
                            ? go(g.mode === 'drill' ? 'warm' : g.mode === 'friendly' ? 'open' : 'club')
                            : setConfirm(true)
                        }
                      >
                        {confirm ? 'Leave this match?' : 'Quit match'}
                      </Button>
                    </div>
                  </div>
                </div>
              )}
              {count > 0 && screen === 'skate' && <div className="lj-count">{count}</div>}
              {screen === 'replay' && <div className="lj-replay">▶ SLOW MOTION</div>}
            </>
          )}

          {screen === 'break' && g && (
            <div className="lj-side">
              <section>
                {heading(
                  g.tie ? 'EXTRA TIME' : g.shift === 1 ? 'HALF TIME' : 'CHANGEOVER',
                  'Voltage ' + g.score + ' – ' + g.them + ' ' + briefing.code,
                )}
                <p>
                  {g.shift === 0
                    ? 'Time to defend. Your active skater switches on every rush.'
                    : g.shift === 1
                      ? 'Stay on the wall for the next shift. The last attack is yours.'
                      : 'Last jam. Put Enzo in front. Bring it home.'}
                </p>
                {form}
                <div className="lj-row">
                  <Button primary click={begin}>
                    Next shift　▶
                  </Button>
                  {replayButton}
                </div>
              </section>
              <section className="lj-card">
                <Portrait who={g.shift < 2 ? c.pair[0] : 1} frame={1} />
                <h3>{g.shift < 2 ? 'Defend' : 'Attack'}</h3>
                <p>
                  {g.shift < 2
                    ? 'Line up with the pink trail. Tap Space when the wheels enter your strip. A perfect brace stops all three points.'
                    : 'Find a gap. Time X as you meet a wall, or pass with C when your partner is ahead.'}
                </p>
              </section>
            </div>
          )}

          {screen === 'news' && g && rec && (
            <div className="lj-paper">
              <div className="lj-mast">
                <b>The Kallang Echo</b>
                <span>
                  SPORTS　•　{g.mode === 'league' ? G.stage({ ...c, week: g.stage }) : 'SPECIAL EDITION'}　•　30¢
                </span>
              </div>
              <h2>{rec.headline}</h2>
              <div className="lj-columns">
                <section>
                  <div className="lj-result-art" style={bg('stadium')}>
                    <Portrait who={g.win ? 1 : g.captain} />
                    <Portrait who={g.win ? 0 : 1} frame={g.win ? 4 : 5} />
                  </div>
                  <p>{rec.copy}</p>
                </section>
                <section>
                  <h3>
                    {activeGoal ? activeGoal.name : 'Voltage ' + g.score + ' – ' + g.them + ' ' + briefing.code}
                  </h3>
                  <p>
                    {g.decider ? 'Decided on perfect blocks. ' : ''}
                    {rec.exhausted ? rec.exhausted + ' picked up a knock. ' : ''}
                    {rec.cash
                      ? 'Earned ' + dollar(rec.cash) + (g.rivalry && g.win ? ' with rivalry bonus. ' : '. ')
                      : ''}
                    {rec.medal && !activeGoal ? 'Coach’s challenge cleared.' : ''}
                  </p>
                  <div className="lj-numbers">
                    {[
                      ['Passes', g.stats.cleared],
                      ['Checks', g.stats.checks],
                      ['Whips', g.stats.slings],
                      ['Steals', g.stats.steals],
                      ['Stops', g.stats.perfect],
                      ['Chain', g.stats.streak],
                    ].map(([k, v]) => (
                      <span key={k}>
                        {k}
                        <b>{v}</b>
                      </span>
                    ))}
                  </div>
                </section>
              </div>
              <div className="lj-row">
                <Button primary click={after}>
                  {g.mode === 'league' ? 'Continue' : activeGoal ? 'Training rink' : 'Opponents'}　▶
                </Button>
                {g.mode !== 'league' && <Button click={() => start(g.mode, g.id, g.drill)}>Rematch</Button>}
                {replayButton}
              </div>
            </div>
          )}

          {screen === 'cup' && (
            <div className="lj-film lj-end" style={bg(c.ending === 'champion' ? 'cup' : 'office')}>
              <div className="lj-brief">
                {heading(
                  'SEASON ' + c.season + '　•　' + c.won + ' W / ' + c.losses + ' L',
                  c.ending === 'champion' ? 'Champions!' : c.ending === 'cut' ? 'Below the cut' : 'Out of the cup',
                )}
                <p>
                  {c.ending === 'champion'
                    ? 'For once, nobody can hear Mr Goh reading the accounts over the roar of Kallang.'
                    : 'Ah Ma has booked tomorrow’s rink. “A little practice,” she says. “Before breakfast.”'}{' '}
                  Keep your squad, training and funds next season.
                </p>
                <div className="lj-row">
                  <Button primary click={newSeason}>
                    Next season
                  </Button>
                  <Button click={() => go('title')}>Title</Button>
                </div>
              </div>
            </div>
          )}

          {screen === 'guide' && (
            <div className="lj-hall lj-guide">
              {heading('THE VOLTAGE PLAYBOOK', 'How to play')}
              <div className="lj-pages">
                {manual.map(([title, copy]) => (
                  <section key={title}>
                    <h3>{title}</h3>
                    <p>{copy}</p>
                  </section>
                ))}
              </div>
              <Button primary click={back}>
                Return
              </Button>
            </div>
          )}
          {screen === 'options' && (
            <div className="lj-side">
              <section>
                {heading('BROADCAST BOOTH　/　CH. 08', 'Settings')}
                <Choice
                  label="Music"
                  on={prefs.music}
                  toggle={() => {
                    sfx.current.music = !sfx.current.music;
                    sfx.current.open();
                    save();
                  }}
                />
                <Choice
                  label="Sound effects"
                  on={prefs.effects}
                  toggle={() => {
                    sfx.current.effects = !sfx.current.effects;
                    save();
                  }}
                />
                <Choice
                  label="Motion effects"
                  on={prefs.motion}
                  toggle={() => {
                    motion.current = !motion.current;
                    save();
                  }}
                />
                <Choice
                  label="Assist on next match"
                  on={c.assisted}
                  toggle={() => {
                    save({ ...c, assisted: !c.assisted });
                  }}
                />
                <p>
                  Assist widens brace and check timing, opens more space around rivals and shortens the whip
                  wind-up. Your results still count.
                </p>
                <Button primary click={back}>
                  Done
                </Button>
              </section>
              <section className="lj-card">
                <Portrait who={1} frame={4} />
                <h3>Roll with us</h3>
                <p>Club and settings autosave in this browser. Leaving a fixture restarts it.</p>
              </section>
            </div>
          )}
          {notice && <output className="lj-toast">{notice}</output>}
        </div>
        <div className="lj-foot">
          {saveIssue ? (
            <span>Saving unavailable • This session only</span>
          ) : pane ? (
            <span>
              {pairs.map(([key, label]) => (
                <i key={key}>{label}</i>
              ))}
              　
              {g?.kind === 'guard'
                ? 'Match the lane. Tap Space to brace.'
                : 'Steer　Sprint　Recover　Whip　Check　Pass'}
            </span>
          ) : (
            <span>
              {screen === 'guide'
                ? '↑ ↓　Scroll　　 Esc　Return'
                : '↑ ↓　Navigate　　 Enter　Select　　 Esc　Back'}
            </span>
          )}
          <span>
            {screen === 'title' ? 'KALLANG VOLTAGE　/　EST. 1988' : isClub ? 'CLUB OFFICE' : 'LAST JAM AT KALLANG'}
          </span>
        </div>
      </div>
    </main>
  );
}
