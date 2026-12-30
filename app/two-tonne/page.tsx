'use client';
// Pre-compressed WebP sprites retain their exact transparency and aspect ratio.
/* oxlint-disable next/no-img-element */
import Link from 'next/link';
import { useRef, useEffect, useState } from 'react';
import { type Port } from '@/lib/two-tonne-scene';
import * as T from '@/lib/two-tonne-game';
import { overlay } from '@/lib/two-tonne-overlay';
import { ArcadeSound } from '@/components/indie-sound';
import './tango.css';
type Mode = 'title' | 'harbour' | 'brief' | 'playing' | 'guide' | 'paused' | 'won' | 'lost' | 'loading' | 'error';
const path = '/two-tonne/',
  save = 'two-tonne-salvage-v1';
const clock = (t: number) => Math.floor(t / 3600) + ':' + String(Math.floor(t / 60) % 60).padStart(2, '0');
const crew = (i: number) => path + 'crew' + i + '.webp';
const jokes = [
  'A red roof, four legs, eight legs… definitely a shellfish.',
  'The stadium wave is coming towards us. Literally.',
  'The spikes count as checked baggage.',
  'Enzo, did we bring the travel sickness pills?',
  'I am NOT paying for the minibar.',
  'The statue spat at me. I want that in writing.',
];
const crewNames = [
  'Captain Dora',
  'Enzo • First mate',
  'Mr. Peck • Harbourmaster',
  'Mr. Prawn • Claims',
  'Old Salt • Mechanic',
];
const guide = [
  [
    '01 / Helm',
    'WASD or arrows steer toward a point on the screen. Let go to coast. X brakes. Shift boosts through danger. A white arrow marks the bow.',
  ],
  [
    '02 / Hook',
    'Approach the gold clasp until its outline is mint. Tap Space to fire. Tap again to release all lines. C switches a single hook, F adds or removes a second towline.',
  ],
  [
    '03 / Haul',
    'Hold J to wind in. Steer across the crab for leverage. The first bar shows the pull, the red bar shows heat. Hold K to cool the rope. Half a second of slack also baits an early charge.',
  ],
  [
    '04 / Pivot',
    'Get the rope close to a yellow buoy. When Q appears, press it to loop the line around the post. This gives 60% more leverage. Q again frees it.',
  ],
  [
    '05 / Locks',
    'Each clasp has a lock. Complete the task on the radio to pass 70%. The radio turns green once open. Collect floating boxes to repair hull damage.',
  ],
  [
    '06 / Delivery',
    'When the building comes free, press Space within 30 m to reattach. The winch reels automatically. Tow the building itself through every green circle and home.',
  ],
];
const pad = [
  'Stick • helm',
  'A • hook',
  'B • boost',
  'X • wrap',
  'Y • second',
  'RT • reel',
  'LT • slack',
  'LB • brake',
  'RB • switch',
];
export default function Tango() {
  const canvas = useRef<HTMLCanvasElement>(null),
    front = useRef<HTMLCanvasElement>(null),
    act = useRef((_k: string, _n = 0) => {});
  const [v, set] = useState(() => ({
    mode: 'title' as Mode,
    profile: T.profile(),
    n: 0,
    s: T.launch(0),
    sound: true,
    ready: false,
    from: 'title' as Mode,
    tip: '',
    pad: false,
  }));
  useEffect(() => {
    let profile = T.profile(),
      sound = true;
    try {
      profile = T.loadProfile(localStorage.getItem(save));
      sound = localStorage.getItem(save + '-mute') !== '1';
    } catch {}
    let n = Math.max(
        0,
        profile.records.findIndex((r) => !r.time),
      ),
      s = T.launch(n, profile),
      mode: Mode = 'title',
      from: Mode = 'title',
      tip = '',
      frame = 0,
      port: Port | undefined,
      live = true,
      acc = 0,
      last = performance.now(),
      usingPad = false;
    const c = front.current!.getContext('2d')!,
      audio = new ArcadeSound(path + 'music.mp3', 0.34);
    audio.muted = !sound;
    const keys = new Set<string>(),
      edges = new Set<string>();
    const sync = () => set({ profile, s, n, mode, from, sound, tip, ready: true, pad: usingPad });
    const store = () => {
      try {
        localStorage.setItem(save, JSON.stringify(profile));
      } catch {
        tip = 'Progress cannot be saved in this browser.';
      }
    };
    function show(m: Mode) {
      mode = m;
      acc = 0;
      keys.clear();
      edges.clear();
      sync();
    }
    function leave() {
      port?.dispose();
      port = undefined;
      show('harbour');
    }
    async function start() {
      if (mode === 'loading') return;
      show('loading');
      audio.play();
      try {
        const mod = await import('@/lib/two-tonne-scene');
        if (!live) return;
        port?.dispose();
        s = T.launch(n, profile);
        port = mod.build(canvas.current!, s);
        port.draw(s);
        overlay(c, s, port);
        show('playing');
      } catch (e) {
        console.error(e);
        show('error');
      }
    }
    function doIt(k: string, x = 0) {
      if (k === 'sound') {
        sound = !sound;
        audio.mute(!sound);
        try {
          localStorage.setItem(save + '-mute', sound ? '0' : '1');
        } catch {}
        sync();
        return;
      }
      if (k === 'pause') {
        if (mode === 'playing') show('paused');
        else if (mode === 'paused') show('playing');
        else if (mode === 'guide') show(from);
        else if (mode === 'brief') show('harbour');
        return;
      }
      audio.effect(570, 230, 0.065, 'triangle');
      if (k === 'enter') {
        audio.play();
        leave();
      }
      if (k === 'guide') {
        from = mode;
        show('guide');
      }
      if (k === 'brief' && T.open(profile, x)) {
        n = x;
        show('brief');
      }
      if (k === 'night') {
        n = (n % 6) + 6 * x;
        sync();
      }
      if (k === 'play') void start();
      if (k === 'rig' && x <= profile.records.filter((r) => r.time).length) {
        profile.rig = x;
        store();
        sync();
      }
      if (k === 'buy') {
        if (T.buy(profile, x)) audio.effect(200, 940, 0.3);
        store();
        sync();
      }
      if (k === 'title') {
        port?.dispose();
        port = undefined;
        show('title');
      }
    }
    act.current = doIt;
    function down(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (!e.repeat) doIt('pause');
        return;
      }
      if (e.code === 'KeyM' && !e.repeat) {
        doIt('sound');
        return;
      }
      if (mode !== 'playing') return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) edges.add(e.code);
      keys.add(e.code);
    }
    const up = (e: KeyboardEvent) => keys.delete(e.code);
    const blur = () => {
      if (mode === 'playing') show('paused');
      audio.track?.pause();
    };
    const focus = () => {
      if (mode !== 'title') audio.play();
    };
    let prev: boolean[] = [];
    function loop(now: number) {
      acc += Math.min(95, now - last);
      last = now;
      let gamepad: Gamepad | null | undefined;
      try {
        gamepad = Array.from(navigator.getGamepads?.() || []).find(Boolean);
      } catch {}
      const buttons = gamepad?.buttons.map((b) => b.pressed) ?? [];
      if (!!gamepad !== usingPad) {
        usingPad = !!gamepad;
        sync();
      }
      if (buttons[9] && !prev[9]) doIt('pause');
      for (const [i, k] of ['Space', 'ShiftLeft', 'KeyQ', 'KeyF', '', 'KeyC'].entries())
        if (k && buttons[i] && !prev[i]) edges.add(k);
      prev = buttons;
      const held = (k: string, b: string) => Number(keys.has(k) || keys.has(b));
      if (mode === 'playing' && port) {
        while (acc >= 1000 / 60) {
          acc -= 1000 / 60;
          const axis = (i: number) => {
            const v = gamepad?.axes[i] ?? 0;
            return Math.abs(v) > 0.22 ? v : 0;
          };
          const hull = s.hull,
            count = s.removed,
            gate = s.gate,
            loot = s.loot,
            locks = s.latch,
            ropes = s.cables.length;
          T.step(s, {
            x: axis(0) || held('ArrowRight', 'KeyD') - held('ArrowLeft', 'KeyA'),
            z: axis(1) || held('ArrowDown', 'KeyS') - held('ArrowUp', 'KeyW'),
            brake: keys.has('KeyX') || buttons[4],
            tow: edges.has('Space'),
            wrap: edges.has('KeyQ'),
            second: edges.has('KeyF'),
            swap: edges.has('KeyC'),
            boost: edges.has('ShiftLeft') || edges.has('ShiftRight'),
            reel: keys.has('KeyJ') || buttons[7],
            slack: keys.has('KeyK') || buttons[6],
          });
          edges.clear();
          if (hull > s.hull) audio.effect(170, 24, 0.32, 'sawtooth');
          else if (count < s.removed || gate < s.gate) audio.effect(290, 980, 0.44);
          else if ((!locks && s.latch) || s.loot > loot) audio.effect(490, 1400, 0.18);
          else if (s.cables.length !== ropes) audio.effect(630, 123, 0.14, 'triangle');
          else if (s.boost === 31) audio.effect(80, 316, 0.36, 'triangle');
          else if (s.phase === 'aim' && s.timer === 55) audio.effect(540, 385, 0.46, 'triangle');
          if (s.mode === 'won' || s.mode === 'lost') {
            T.cash(s, profile);
            store();
            show(s.mode);
            break;
          }
          if (s.t % 5 === 0) sync();
        }
        port.draw(s);
        overlay(c, s, port);
      } else acc = 0;
      frame = requestAnimationFrame(loop);
    }
    sync();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    window.addEventListener('focus', focus);
    frame = requestAnimationFrame(loop);
    return () => {
      live = false;
      cancelAnimationFrame(frame);
      audio.dispose();
      port?.dispose();
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      window.removeEventListener('focus', focus);
    };
  }, []);
  const { s, n, mode, profile: f, sound } = v,
    go = (k: string, x?: number) => act.current(k, x),
    k = n % 6,
    rush = n >= 12,
    night = n >= 6 && !rush;
  const count = f.records.filter((r) => r.time > 0).length,
    w = mode === 'won';
  const instruction = T.task(s);
  return (
    <main className="tt" data-ready={v.ready} data-mode={mode}>
      <div className="tt-head">
        <Link href="/">← Arcade</Link>
        <b>⚓　STRAITS SALVAGE CO.</b>
        <div>
          {mode === 'playing' && <button onClick={() => go('pause')}>Pause</button>}
          <button onClick={() => go('sound')}>{sound ? 'Sound on' : 'Muted'}</button>
        </div>
      </div>
      <div className="tt-wrap">
        <div className="tt-live" hidden={mode !== 'playing'}>
          <div className="tt-line">
            <span>
              {T.names[k][1]}　 /　 {clock(s.rush ? Math.max(0, T.cutoff(s) * 60 - T.elapsed(s)) : s.t)}
            </span>
            <b>
              Hull {s.hull}/{s.max}
            </b>
            <span>⚡ {s.cool ? Math.ceil(s.cool / 60) + 's' : 'Ready'}</span>
            <span>
              {s.rush
                ? 'Gates ' + s.gate + '/' + s.gates.length
                : s.mode === 'tow'
                  ? 'Delivery'
                  : 'Clasp ' + (s.removed + 1) + ' of ' + s.plates}
            </span>
            <meter value={s.rush ? (100 * s.gate) / s.gates.length : s.grip} max="100" />
          </div>
          <div className="tt-view">
            <canvas ref={canvas} aria-label="3D salvage harbour" />
            <canvas ref={front} width="1440" height="900" aria-hidden="true" />
          </div>
          <div className="tt-line tt-radio">
            <img alt="Enzo" src={crew(s.inv ? 4 : s.latch || s.mode === 'tow' ? 5 : 3)} />
            <b className={s.latch ? 'safe' : ''}>{instruction}</b>
            <div>
              {s.cables.map((l, j) => (
                <div className="tt-tension" key={j}>
                  L{j + 1} <meter max="1.5" value={l.load} /> <progress value={l.heat} max="1" />
                </div>
              ))}
            </div>
          </div>
          <div className="tt-keys">
            {v.pad
              ? pad.join('　')
              : 'WASD steer　 X brake　 Space hook / cut　 J reel　 K slack　 Shift boost　 F second line　 Q wrap　 C switch'}
          </div>
        </div>
        {mode === 'title' && (
          <section className="tt-poster">
            <strong>MARINE RECOVERY　 /　 SINGAPORE</strong>
            <h1>
              Two Tonne
              <br />
              <em>Tango</em>
            </h1>
            <div>
              Six giant crabs. Eighteen contracts.
              <br />
              One very small towing company.
            </div>
            <div className="tt-actions">
              <button className="tt-red" onClick={() => go('enter')}>
                {count ? 'Back to port' : 'Start a shift'}　➜
              </button>
              <button onClick={() => go('guide')}>How to tow</button>
            </div>
          </section>
        )}
        {mode === 'harbour' && (
          <section className="tt-paper">
            <div className="tt-banner">
              <div>
                <strong>PORT DISPATCH　 /　 {count} OF 18</strong>
                <h2>Recovery board</h2>
              </div>
              <div className="tt-actions">
                <button onClick={() => go('guide')}>Manual</button>
                <button onClick={() => go('night', 0)} className={!night && !rush ? 'tt-red' : ''}>
                  Day
                </button>
                <button className={night ? 'tt-red' : ''} onClick={() => go('night', 1)}>
                  Night
                </button>
                <button className={rush ? 'tt-red' : ''} onClick={() => go('night', 2)}>
                  Rush
                </button>
              </div>
            </div>
            <div className="tt-contracts">
              {T.names.map(([who, where, what], j) => {
                const i = j + (rush ? 12 : night ? 6 : 0),
                  r = f.records[i];
                return (
                  <button key={who} disabled={!T.open(f, i)} onClick={() => go('brief', i)}>
                    <img alt="" className="tt-specimen" src={path + 'specimen' + j + '.webp'} />
                    <small>
                      {rush ? 'GP' : night ? 'PM' : 'AM'}　0{j + 1} / {where}
                    </small>
                    <b>{who}</b>
                    <div>{what}</div>
                    <small>
                      {!T.open(f, i)
                        ? rush
                          ? 'Clear the night job'
                          : night
                            ? 'Clear the day job'
                            : 'Complete previous port'
                        : r.time
                          ? '★'.repeat(r.stars) + ' ' + clock(r.time)
                          : 'View file →'}
                    </small>
                  </button>
                );
              })}
            </div>
            <div className="tt-banner">
              <h3>Dry dock　 /　 {f.scrap} salvage</h3>
              <small>{v.tip || 'Upgrades stay fitted on every tug.'}</small>
            </div>
            <div className="tt-dock">
              {T.parts.map(([name, details], i) => (
                <button
                  key={name}
                  disabled={f.parts[i] >= 4 || 4 + 4 * f.parts[i] > f.scrap}
                  onClick={() => go('buy', i)}
                >
                  <b>
                    {name}　{f.parts[i] === 4 ? 'MAX' : '+' + f.parts[i]}
                  </b>
                  {details}
                  <small>{f.parts[i] === 4 ? 'Fully fitted' : 'Fit for ' + (4 + 4 * f.parts[i])}</small>
                </button>
              ))}
            </div>
            <div className="tt-actions">
              {T.rigs.map(([name], i) => (
                <button
                  className={i === f.rig ? 'tt-red' : ''}
                  disabled={i > count}
                  key={i}
                  onClick={() => go('rig', i)}
                >
                  {name}
                </button>
              ))}
            </div>
            <div>{T.rigs[f.rig][1]}</div>
          </section>
        )}
        {mode === 'guide' && (
          <section className="tt-paper">
            <strong>STRAITS SALVAGE CO.　 /　 FIELD MANUAL</strong>
            <h2>Towing school</h2>
            <div className="tt-contracts">
              {guide.map(([k, t]) => (
                <div key={k}>
                  <b>{k}</b>
                  {t}
                </div>
              ))}
            </div>
            <div>{pad.join(' · ')}</div>
            <div className="tt-actions">
              <button className="tt-red" onClick={() => go('pause')}>
                ← Back
              </button>
            </div>
          </section>
        )}
        {mode === 'brief' && (
          <section className="tt-paper tt-brief">
            <img src={crew(6 + (k % 3))} alt="Dispatcher" />
            <strong>
              {crewNames[2 + (k % 3)]}　 /　 {T.names[k][1]}
            </strong>
            <h2>{T.names[k][0]}</h2>
            {rush ? (
              <>
                <blockquote>“The building’s free. The express delivery surcharge is not.”</blockquote>
                <div>
                  Hook it with Space. Tow the building through{' '}
                  {s.n === n ? s.gates.length : T.launch(n).gates.length} circles, then home. Dodge the ferries or
                  boost through them. Each collision adds two seconds.
                </div>
                <b>
                  Target {clock(T.par(T.launch(n)) * 60)} • Deadline {clock(T.cutoff(T.launch(n)) * 60)}
                </b>
              </>
            ) : (
              <>
                <blockquote>“{T.names[k][3]}”</blockquote>
                <div>
                  {T.names[k][5]} <b>{T.bolts[k]}</b>
                </div>
                {night && <div>Night order • shifting currents, extra spray and one more clasp.</div>}
              </>
            )}
            <div className="tt-stub">
              <img src={crew(3)} alt="Enzo" />
              <div>
                <b>ENZO</b>
                <br />
                {rush ? 'You did tick “fragile”, right?' : jokes[k]}
              </div>
            </div>
            <div className="tt-actions">
              <button className="tt-red" onClick={() => go('play')}>
                Cast off　➜
              </button>
              <button onClick={() => go('guide')}>Controls</button>
              <button onClick={() => go('enter')}>Back</button>
            </div>
          </section>
        )}
        {['won', 'lost', 'paused', 'loading', 'error'].includes(mode) && (
          <section className="tt-paper tt-brief">
            <img src={crew(w ? 2 : mode === 'lost' ? 4 : 0)} alt="Crew" />
            <strong>
              {T.names[k][1]}　 /　 {T.names[k][0]}
            </strong>
            <h2>
              {w
                ? count === 18
                  ? 'All clear!'
                  : 'Delivered!'
                : mode === 'lost'
                  ? s.hull
                    ? 'Time’s up'
                    : 'Hull breached'
                  : mode === 'loading'
                    ? 'Launching…'
                    : mode === 'error'
                      ? 'No WebGL'
                      : 'At anchor'}
            </h2>
            {mode === 'paused' && (
              <>
                <div>{instruction}</div>
                <div className="tt-actions">
                  <button className="tt-red" onClick={() => go('pause')}>
                    Resume
                  </button>
                  <button onClick={() => go('guide')}>Manual</button>
                </div>
              </>
            )}
            {(w || mode === 'lost') && (
              <>
                <blockquote>
                  {w
                    ? s.rush
                      ? 'The warehouse signed for it. That’s the first time a warehouse has signed for itself.'
                      : T.names[k][4]
                    : 'Enzo has submitted an insurance claim. The insurer has gone swimming.'}
                </blockquote>
                <div className="tt-grade">
                  {'★'.repeat(s.grade)}
                  {'☆'.repeat(3 - s.grade)}
                </div>
                <div>
                  {clock(T.elapsed(s))}　 /　 {s.rush ? s.strikes + ' ferry hits' : s.snaps + ' snaps'}　 /　 +
                  {s.pay} salvage
                </div>
                <small>
                  Earn extra stars for {s.rush ? 'avoiding every ferry' : 'no snapped lines'} and a time under{' '}
                  {clock(T.par(s) * 60)}.
                </small>
              </>
            )}
            {mode === 'error' && <div>Enable WebGL 2 and reload the harbour.</div>}
            {mode !== 'loading' && (
              <div className="tt-actions">
                <button className="tt-red" onClick={() => go('enter')}>
                  Recovery board
                </button>
                <button onClick={() => go('play')}>Retry</button>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
