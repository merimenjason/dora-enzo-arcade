'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Input, Key, Run } from '@/lib/cabinet';
import { label, disk, loadCast, portrait, type Cast, type C } from '@/lib/cabinet-art';
import './cabinet.css';
type Game<S extends Run> = {
  title: string;
  accent: string;
  slug: string;
  genre: string;
  tip: string;
  goal: string;
  controls: string;
  levels: string[];
  create: (l: number, seed?: number) => S;
  step: (s: S, i: Input) => void;
  draw: (c: C, s: S, t: number, cast: Cast) => void;
};
type Mode = 'title' | 'play' | 'pause' | 'won' | 'lost';
type RecordBook = { score: number; stars: number }[];
const keys: Record<string, Key> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowUp: 'up',
  KeyW: 'up',
  Space: 'a',
  Enter: 'a',
  KeyX: 'b',
  Backspace: 'b',
};
const blank = (): Input => ({ held: {}, tap: {} });
export default function Cabinet<S extends Run>({ game: g }: { game: Game<S> }) {
  const canvas = useRef<HTMLCanvasElement>(null),
    command = useRef((_key: string, _release = false) => {}),
    point = useRef((_x: number, _y: number) => {});
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const [view, set] = useState({
    mode: 'title' as Mode,
    level: 0,
    score: 0,
    stars: 0,
    book: [] as RecordBook,
    sound: true,
    ready: false,
    daily: false,
    best: 0,
  });
  useEffect(() => {
    let active = true,
      ready = false;
    const cast = loadCast(g.slug);
    setFailed(false);
    const el = canvas.current!,
      c = el.getContext('2d')!;
    let mode: Mode = 'title',
      level = 0,
      book: RecordBook = [],
      sound = true;
    const save = g.slug + '-v1',
      dailyKey = g.slug + '-daily-v1';
    let daily = false,
      best = 0,
      day = 0;
    function refreshDay() {
      const today = Math.floor(Date.now() / 86400000);
      if (day === today) return;
      day = today;
      best = 0;
      try {
        const saved = JSON.parse(localStorage.getItem(dailyKey) || 'null');
        if (saved?.day === day && Number.isSafeInteger(saved.score)) best = saved.score;
      } catch {}
    }
    refreshDay();
    try {
      const data = JSON.parse(localStorage.getItem(save) || '[]');
      if (Array.isArray(data))
        for (const v of data.slice(0, g.levels.length)) {
          if (!v || ![1, 2, 3].includes(v.stars) || !Number.isSafeInteger(v.score)) break;
          book.push(v);
        }
      level = Math.min(book.length, g.levels.length - 1);
      sound = localStorage.getItem('cabinet-mute') !== '1';
    } catch {}
    let state = g.create(level),
      input = blank(),
      audio: AudioContext | undefined,
      frame = 0,
      last = performance.now(),
      carry = 0;
    let fx: (Run['events'][number] & { life: number })[] = [];
    const sync = () =>
      set({
        mode,
        level,
        score: state.score,
        stars: state.stars,
        book: [...book],
        sound,
        ready,
        daily,
        best,
      });
    sync();
    Promise.all(Object.values(cast).map((sprite) => sprite.decode()))
      .then(() => {
        if (active) {
          ready = true;
          sync();
        }
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    function beep(freq: number, end: number, duration = 0.14) {
      if (!sound || !window.AudioContext) return;
      try {
        audio ??= new AudioContext();
        if (audio.state === 'suspended') void audio.resume();
        const time = audio.currentTime,
          o = audio.createOscillator(),
          gain = audio.createGain();
        o.type = freq < 250 ? 'triangle' : 'sine';
        o.frequency.setValueAtTime(freq, time);
        o.frequency.exponentialRampToValueAtTime(end, time + duration);
        gain.gain.setValueAtTime(0.065, time);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
        o.connect(gain);
        gain.connect(audio.destination);
        o.start();
        o.stop(time + duration);
      } catch {}
    }
    const change = (m: Mode) => {
      input = blank();
      mode = m;
      if (m === 'title') {
        daily = false;
        refreshDay();
      }
      sync();
    };
    function start() {
      refreshDay();
      state = daily ? g.create(3, day) : g.create(level);
      fx = [];
      carry = 0;
      change('play');
      beep(360, 820);
    }
    function send(k: string, release = false) {
      const key = k as Key;
      if (release) {
        delete input.held[key];
        return;
      }
      if (k === 'sound') {
        sound = !sound;
        try {
          localStorage.setItem('cabinet-mute', sound ? '0' : '1');
        } catch {}
        beep(500, 780);
        sync();
        return;
      }
      if (!ready) return;
      if (mode === 'title' && (k === 'daily' || k === 'b')) {
        daily = true;
        start();
        return;
      }
      if (k === 'home') {
        change('title');
        return;
      }
      if (k === 'retry') {
        start();
        return;
      }
      if (k === 'pause') {
        if (mode === 'play') change('pause');
        else if (mode === 'pause') change('play');
        return;
      }
      if (mode === 'title' && (key === 'left' || key === 'right')) {
        const n = level + (key === 'left' ? -1 : 1);
        if (n >= 0 && n <= book.length && n < g.levels.length) {
          level = n;
          state = g.create(level);
          sync();
          beep(460, 560);
        }
        return;
      }
      if (mode !== 'play') {
        if (key === 'b') {
          change('title');
          return;
        }
        if (key !== 'a') return;
        if (mode === 'pause') {
          change('play');
          return;
        }
        if (mode === 'won') {
          if (daily || level === g.levels.length - 1) {
            change('title');
            return;
          }
          level++;
        }
        start();
        return;
      }
      input.tap[key] = true;
      input.held[key] = true;
    }
    command.current = send;
    point.current = (x, y) => {
      if (mode === 'play') input.point = { x, y };
    };
    function keyboard(e: KeyboardEvent) {
      if (e.altKey || e.metaKey || e.ctrlKey) return;
      const k =
        keys[e.code] ||
        ({ Escape: 'pause', KeyP: 'pause', KeyR: 'retry', KeyM: 'sound' } as Record<string, string>)[e.code];
      if (!k) return;
      if (e.code === 'Enter' && e.target instanceof HTMLElement && e.target.matches('a,button')) return;
      e.preventDefault();
      if (!e.repeat) send(k, e.type === 'keyup');
    }
    function blur() {
      if (mode === 'play') change('pause');
    }
    let prev: string[] = [];
    function pad() {
      let p;
      try {
        p = Array.from(navigator.getGamepads?.() ?? []).find(Boolean);
      } catch {
        return;
      }
      const pressed: string[] = [];
      if (p) {
        const buttons = p.buttons;
        for (const [j, k] of [
          'a',
          'b',
          '',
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
          'left',
          'right',
        ].entries())
          if (k && buttons[j]?.pressed) pressed.push(k);
        if (Math.abs(p.axes[0]) > 0.5) pressed.push(p.axes[0] > 0 ? 'right' : 'left');
        if (Math.abs(p.axes[1]) > 0.5) pressed.push(p.axes[1] > 0 ? 'down' : 'up');
      }
      for (const k of prev) if (!pressed.includes(k)) send(k, true);
      for (const k of new Set(pressed)) if (!prev.includes(k)) send(k);
      prev = pressed;
    }
    function loop(now: number) {
      pad();
      carry += Math.min(100, now - last);
      last = now;
      while (carry >= 1000 / 60) {
        carry -= 1000 / 60;
        if (mode !== 'play') continue;
        if (input.tap.a) beep(g.slug === 'copper-canyon' ? 220 : 320, g.slug === 'sunspoke' ? 1150 : 490, 0.11);
        else if (input.tap.left || input.tap.right) beep(260, 180, 0.055);
        g.step(state, input);
        input.tap = {};
        input.point = undefined;
        fx = fx.filter((e) => --e.life > 0);
        for (const e of state.events.splice(0)) {
          fx.push({ ...e, life: 40 });
          if (e.bad) beep(170, 50, 0.23);
          else if (g.slug === 'lotus-leap') beep(420, 960, 0.09);
          else if (g.slug === 'claw-current') beep(190, 1280, 0.36);
          else if (g.slug === 'bao-belt') beep(750, 610, 0.08);
          else beep(540, 1060);
        }
        if (state.status !== 'play') {
          if (state.status === 'won') {
            if (daily) {
              best = Math.max(best, state.score);
              try {
                localStorage.setItem(dailyKey, JSON.stringify({ day, score: best }));
              } catch {}
            } else {
              const old = book[level];
              book[level] = {
                score: Math.max(old?.score || 0, state.score),
                stars: Math.max(old?.stars || 0, state.stars),
              };
              try {
                localStorage.setItem(save, JSON.stringify(book));
              } catch {}
            }
            beep(440, 1540, 0.6);
          } else beep(178, 41, 0.5);
          change(state.status);
        }
      }
      if (mode === 'title' && el.dataset.tick === '0') {
        frame = requestAnimationFrame(loop);
        return;
      }
      c.clearRect(0, 0, 1200, 675);
      if (mode !== 'title') {
        c.save();
        c.lineCap = 'round';
        c.lineJoin = 'round';
        g.draw(c, state, state.t, cast);
        for (const e of fx) {
          c.globalAlpha = Math.min(1, e.life / 20);
          const d = 40 - e.life,
            col = e.bad ? '#ff9184' : '#ffec91';
          for (let j = 0; j < 11; j++)
            disk(
              c,
              e.x + Math.cos(j * 5.7) * d * 2,
              e.y + Math.sin(j * 5.7) * d * 2 + d * d * 0.018,
              e.life / 9,
              col,
            );
          label(c, e.text, e.x, e.y - d * 1.8, 29, col, '#271b35');
        }
        c.restore();
      }
      el.dataset.tick = String(mode === 'title' ? 0 : state.t);
      frame = requestAnimationFrame(loop);
    }
    window.addEventListener('keydown', keyboard);
    window.addEventListener('keyup', keyboard);
    window.addEventListener('blur', blur);
    frame = requestAnimationFrame(loop);
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', keyboard);
      window.removeEventListener('keyup', keyboard);
      window.removeEventListener('blur', blur);
      void audio?.close();
    };
  }, [g, attempt]);
  const { mode, level, book, stars, score, daily, best } = view,
    record = book[level],
    title = mode === 'title',
    playing = mode === 'play',
    won = mode === 'won',
    last = level === g.levels.length - 1;
  const controls: [Key, string][] = [
    ['left', '←'],
    ['right', '→'],
  ];
  if (g.slug === 'lotus-leap') controls.push(['up', '↑'], ['down', '↓']);
  if (g.slug === 'bao-belt') controls.push(['b', 'Brake']);
  if (g.slug === 'copper-canyon') controls.push(['down', 'Duck']);
  if (g.slug === 'lotus-leap' || g.slug === 'claw-current')
    controls.push(['b', g.slug === 'lotus-leap' ? 'Undo' : 'Swing']);
  controls.push([
    'a',
    (
      {
        sunspoke: 'Flare',
        'lotus-leap': 'Hint',
        'bao-belt': 'Pack',
        'copper-canyon': 'Jump',
        'claw-current': 'Drop',
      } as Record<string, string>
    )[g.slug],
  ]);
  const send = (k: string) => command.current(k);
  return (
    <main
      className="cab-play"
      data-ready={view.ready}
      data-mode={mode}
      data-game={g.slug}
      style={{ '--accent': g.accent } as CSSProperties}
    >
      <div className="cab-wrap">
        <div className="cab-bar">
          <a href="/">← Arcade</a>
          <strong>{playing ? (daily ? 'Daily' : g.levels[level]) : g.title}</strong>
          <div>
            <button onClick={() => send('sound')}>{view.sound ? 'Sound on' : 'Muted'}</button>
            {playing && <button onClick={() => send('pause')}>Pause</button>}
          </div>
        </div>
        <div className="cab-frame" style={{ backgroundImage: 'url(/cabinets/' + g.slug + '.webp)' }}>
          <canvas
            width="1200"
            height="675"
            aria-label={g.title}
            ref={canvas}
            onPointerDown={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              point.current(((e.clientX - r.left) * 1200) / r.width, ((e.clientY - r.top) * 675) / r.height);
            }}
          />
          {!playing && (
            <div className={'cab-sheet ' + (title ? 'cab-start' : '')}>
              {title && (
                <div className="cab-cast">
                  <img alt="Dora" src={portrait(g.slug, 'dora')} />
                  <img alt="Enzo" src={portrait(g.slug, 'enzo')} />
                </div>
              )}
              <div className="cab-copy">
                <div className="cab-kicker">
                  {title
                    ? g.genre
                    : daily
                      ? 'Daily challenge'
                      : 'Stage ' + (level + 1) + '  /  ' + g.levels[level]}
                </div>
                <h1>
                  {title
                    ? g.title
                    : won
                      ? daily
                        ? 'Daily clear'
                        : last
                          ? 'Journey complete'
                          : 'Stage clear'
                      : mode === 'pause'
                        ? 'Paused'
                        : 'Try again'}
                </h1>
                {title ? (
                  <div className="cab-level">
                    <button disabled={!level} aria-label="Previous stage" onClick={() => send('left')}>
                      ‹
                    </button>
                    <span>
                      {level + 1} / {g.levels.length}　{g.levels[level]}
                    </span>
                    <button
                      disabled={level >= book.length || last}
                      onClick={() => send('right')}
                      aria-label="Next stage"
                    >
                      ›
                    </button>
                  </div>
                ) : mode !== 'pause' ? (
                  <div className="cab-level">
                    {won && '★'.repeat(stars) + '☆'.repeat(3 - stars)}　{score} pts{' '}
                    {won && daily && ' · Best ' + best}
                    {won &&
                      !daily &&
                      last &&
                      ' · ' + book.reduce((sum, v) => sum + v.stars, 0) + ' / ' + g.levels.length * 3 + ' ★'}
                  </div>
                ) : null}
                <div className="cab-tip">
                  {won && !daily && last
                    ? (
                        {
                          sunspoke: 'The little sun opens its eyes. The night shift is over.',
                          'lotus-leap': 'Enzo has saved you the last flower. The pond is quiet again.',
                          'claw-current': 'The last pearl slots into the lighthouse lens. Boats turn for home.',
                          'bao-belt': 'Two buns left in the steamer. One for each of you.',
                          'copper-canyon': 'The last cart rolls into Dry Creek. Every window lights up.',
                        } as Record<string, string>
                      )[g.slug]
                    : title || mode === 'pause' || mode === 'lost'
                      ? g.tip
                      : g.goal}
                </div>
                <div className="cab-actions">
                  {failed ? (
                    <button onClick={() => retry(attempt + 1)}>Reload artwork</button>
                  ) : (
                    <button className="cab-primary" onClick={() => send('a')} disabled={!view.ready}>
                      {title
                        ? view.ready
                          ? 'Play'
                          : 'Loading…'
                        : won
                          ? last || daily
                            ? 'Stages'
                            : 'Next stage'
                          : mode === 'pause'
                            ? 'Resume'
                            : 'Retry'}
                      　▶
                    </button>
                  )}
                  {!title && (
                    <>
                      {mode !== 'lost' && <button onClick={() => send('retry')}>Restart</button>}
                      {!((last || daily) && won) && <button onClick={() => send('home')}>Stages</button>}
                    </>
                  )}
                  {title && (
                    <button
                      className="cab-daily"
                      disabled={!view.ready}
                      onClick={() => send('daily')}
                      title="Fresh every day at 00:00 UTC · X / B"
                    >
                      Daily {best > 0 ? '✓ ' + best : '✦'}
                    </button>
                  )}
                  {title && record && (
                    <span className="cab-record">
                      {'★'.repeat(record.stars)}　Best {record.score}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="cab-base">
          <span>{g.controls}</span>
          {playing ? (
            <div className="cab-buttons">
              {controls.map(([key, name]) => (
                <button
                  key={key}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    send(key);
                  }}
                  onLostPointerCapture={() => command.current(key, true)}
                  onClick={(e) => {
                    if (e.detail === 0) {
                      send(key);
                      command.current(key, true);
                    }
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
          ) : (
            <span>{g.goal}</span>
          )}
        </div>
      </div>
    </main>
  );
}
