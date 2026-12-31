'use client';
// Pre-compressed WebP sprites retain their exact transparency and aspect ratio.
/* oxlint-disable next/no-img-element */
import Link from 'next/link';
import { useState, useRef, useEffect, type CSSProperties } from 'react';
import * as G from '@/lib/borrowed-trouble-game';
import { assets, paint } from '@/lib/borrowed-trouble-scene';
import { ArcadeSound } from '@/components/indie-sound';
import './trouble.css';
type Page = 'title' | 'office' | 'terms' | 'play' | 'edit' | 'shop' | 'pause' | 'lost' | 'won';
const key = 'borrowed-trouble-v1';
const dir = '/borrowed-trouble/';
const jokes = [
  'Our next client has requested a paperless beating.',
  'Mind the small print. It bit me twice.',
  'Only three signatures. I promise this one isn’t a mortgage.',
  'We’ve made the papers. Specifically, the wanted section.',
  'They’ve requested an itemised receipt. Get creative.',
  'Another satisfied customer. I could tell by the screaming.',
  'Boss downstairs. I think you should do the talking.',
];
function num(i: number) {
  return String(i).padStart(2, '0');
}
export default function Trouble() {
  const el = useRef<HTMLCanvasElement>(null),
    act = useRef((_k: string, _v = 0) => {}),
    mouse = useRef<G.Vec | undefined>(undefined);
  const [kit, setKit] = useState(0);
  const [state, render] = useState(() => ({
    page: 'title' as Page,
    f: G.blank(),
    s: G.create(),
    ready: false,
    muted: false,
    sel: -1,
    area: 0,
    hard: false,
    msg: '',
    saved: false,
    quiet: false,
  }));
  useEffect(() => {
    let f = G.blank(),
      saved: G.Run | undefined,
      muted = false,
      quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
    try {
      f = G.read(localStorage.getItem(key));
      saved = G.checkpoint(localStorage.getItem(key + '-job'));
      muted = localStorage.getItem(key + '-sound') === 'off';
    } catch {}
    const a = assets(),
      audio = new ArcadeSound(dir + 'music.mp3', 0.28),
      c = el.current!.getContext('2d')!;
    audio.muted = muted;
    let s = G.create(),
      area = Math.min(f.cleared, 4),
      hard = false,
      sel = -1,
      msg = '',
      page: Page = 'title',
      ready = false,
      live = true,
      frame = 0;
    const keys = new Set<string>(),
      tap = new Set<string>();
    const sync = () => render({ page, f, s, ready, muted, sel, area, hard, msg, saved: !!saved, quiet });
    const persist = () => {
      try {
        localStorage.setItem(key, JSON.stringify(f));
        if (saved) localStorage.setItem(key + '-job', JSON.stringify(saved));
        else localStorage.removeItem(key + '-job');
      } catch {
        msg = 'Storage unavailable • keep this tab open';
      }
    };
    const show = (p: Page) => {
      page = p;
      sel = -1;
      keys.clear();
      tap.clear();
      mouse.current = undefined;
      msg = '';
      sync();
    };
    const click = () => audio.effect(740, 390, 0.065);
    function doIt(k: string, v = 0) {
      if (k === 'sound') {
        muted = !muted;
        audio.mute(muted);
        try {
          localStorage.setItem(key + '-sound', muted ? 'off' : 'on');
        } catch {}
        sync();
        return;
      }
      if (!ready) return;
      if (k === 'quiet') {
        quiet = !quiet;
        sync();
        return;
      }
      if (k === 'start') {
        audio.play();
        show('office');
        return;
      }
      if (k === 'resume' && saved) {
        audio.play();
        s = structuredClone(saved);
        area = s.area;
        hard = s.hard;
        show('shop');
        return;
      }
      click();
      if (k === 'pick' && v <= f.cleared) {
        area = v;
        hard = false;
        sync();
      }
      if (k === 'hard' && area < f.cleared) {
        hard = !hard;
        sync();
      }
      if (k === 'upgrade') {
        const cost = 6 + f.training[v] * 7;
        if (f.coin >= cost && f.training[v] < 4) {
          f.coin -= cost;
          f.training[v]++;
          persist();
          sync();
        }
      }
      if (k === 'launch') {
        audio.play();
        s = G.create(area, f, Date.now() >>> 0, hard, v);
        saved = undefined;
        persist();
        show('play');
      }
      if (k === 'office' || k === 'title' || k === 'terms') show(k);
      if (k === 'pause') {
        if (page === 'play') show('pause');
        else if (page === 'pause' || page === 'edit') show('play');
        else if (page === 'terms') show('office');
      }
      if (k === 'edit') {
        if (page === 'play') show('edit');
        else if (page === 'edit') show('play');
      }
      if (k === 'stamp' && (page === 'edit' || page === 'shop')) {
        if (s.lock) msg = 'The Auditor has locked your receipt.';
        else if (sel === -1) sel = v;
        else {
          G.swap(s, sel, v);
          sel = -1;
        }
        if (page === 'shop') {
          saved = structuredClone(s);
          persist();
        }
        sync();
      }
      if (k === 'rival' && page === 'shop' && G.offer(s) >= 0) {
        s.accept = !s.accept;
        saved = structuredClone(s);
        persist();
        sync();
      }
      if (k === 'sign' && page === 'shop') {
        G.shop(s, v);
        if (s.mode === 'shop') {
          saved = structuredClone(s);
          persist();
          sync();
        } else show('play');
      }
      if (k === 'leave') {
        if (page === 'play' || page === 'pause' || page === 'edit') {
          if (saved) {
            s = structuredClone(saved);
            show('shop');
          } else show('office');
        }
      }
    }
    act.current = doIt;
    function down(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (
        ['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) &&
        ['play', 'edit'].includes(page)
      )
        e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'Escape' || e.code === 'KeyP') doIt('pause');
      else if (e.code === 'Tab' || e.code === 'KeyE') doIt('edit');
      else if (e.code === 'KeyM') doIt('sound');
      else if (e.code === 'Enter' && page === 'title') doIt('start');
      else if (
        e.code.startsWith('Digit') &&
        ['edit', 'shop'].includes(page) &&
        +e.key > 0 &&
        +e.key <= 3 + s.bag.length
      )
        doIt('stamp', +e.key - 1);
      else {
        keys.add(e.code);
        tap.add(e.code);
      }
    }
    const up = (e: KeyboardEvent) => keys.delete(e.code);
    const blur = () => {
      keys.clear();
      tap.clear();
      if (page === 'play') show('pause');
      audio.track?.pause();
    };
    const focus = () => {
      if (page !== 'title') audio.play();
    };
    const right = (e: MouseEvent) => {
      if (page === 'play') {
        e.preventDefault();
        tap.add('Space');
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    window.addEventListener('focus', focus);
    el.current!.addEventListener('contextmenu', right);
    let last = performance.now(),
      acc = 0;
    const held = (k: string, j: string) => Number(keys.has(k) || keys.has(j));
    function loop(t: number) {
      acc += Math.min(t - last, 90);
      last = t;
      while (acc >= 1000 / 60) {
        acc -= 1000 / 60;
        if (page !== 'play') continue;
        const catches = s.catches,
          hp = s.hp,
          kills = s.kills;
        G.step(s, {
          x: held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft'),
          y: held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp'),
          catch: tap.has('Space'),
          dash: tap.has('ShiftLeft') || tap.has('ShiftRight'),
          aim: mouse.current,
        });
        tap.clear();
        if (s.catches !== catches) audio.effect(520, 1550, 0.23);
        else if (s.hp !== hp) audio.effect(158, 35, 0.32, 'sawtooth');
        else if (s.kills !== kills) audio.effect(280, 54, 0.18, 'triangle');
        else if (s.dash === 12) audio.effect(360, 90, 0.12);
        else if (s.grip === 22) audio.effect(260, 430, 0.1);
        if (s.mode !== 'play') {
          if (s.mode === 'shop') {
            saved = structuredClone(s);
            audio.effect(340, 1360, 0.36);
          } else {
            G.settle(s, f);
            saved = undefined;
            audio.effect(440, s.mode === 'won' ? 1800 : 45, 0.64);
          }
          persist();
          show(s.mode);
        } else if (s.t % 5 === 0 || s.catches !== catches || hp !== s.hp) sync();
      }
      if (page === 'play') paint(c, s, a, quiet);
      frame = requestAnimationFrame(loop);
    }
    sync();
    Promise.all(Object.values(a).map((m) => m.decode()))
      .then(() => {
        if (live) {
          ready = true;
          sync();
        }
      })
      .catch(() => {
        if (live) {
          msg = 'Artwork failed to load • refresh to retry';
          sync();
        }
      });
    const canvas = el.current!;
    frame = requestAnimationFrame(loop);
    return () => {
      live = false;
      cancelAnimationFrame(frame);
      audio.dispose();
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      window.removeEventListener('focus', focus);
      canvas.removeEventListener('contextmenu', right);
    };
  }, []);
  const { page, s, f, ready, muted, sel, area, hard, msg, saved, quiet } = state;
  const go = (k: string, v = 0) => act.current(k, v);
  const rival = G.offer(s),
    district = G.districts[area],
    cards = [...s.receipt, ...s.bag],
    editing = page === 'edit' || page === 'shop';
  function stamp(v: number, i: number) {
    return (
      <button
        key={i}
        disabled={!editing && page !== 'play'}
        onClick={() => (editing ? go('stamp', i) : go('edit'))}
        className={'bt-stamp ' + (sel === i ? 'picked' : '')}
        style={{ '--ink': G.ink[v] || '#ab9db4' } as CSSProperties}
      >
        <small>
          {i < 3 ? 'PRINT' : 'SPARE'} {i + 1}
        </small>
        {i === 1 && s.lock ? 'Locked' : G.verbs[v] || 'Empty'}
      </button>
    );
  }
  return (
    <main className="bt" data-page={page} data-ready={ready}>
      <div className="bt-bar">
        <Link href="/">← Arcade</Link>
        <b>夜收社　 /　 NIGHT LEDGER</b>
        <div>
          <button onClick={() => go('sound')}>{muted ? 'Sound off' : 'Sound on'}</button>
          <button onClick={() => go('quiet')}>{quiet ? 'Low motion' : 'Full motion'}</button>
        </div>
      </div>
      <section className="bt-case">
        <div className="bt-arena" hidden={!['play', 'pause', 'edit'].includes(page)}>
          <div className="bt-hud">
            <strong>
              {district[0]}　/　{num(s.stage + 1)}
            </strong>
            <span>
              {'♥'.repeat(s.hp)}
              {'♡'.repeat(s.max - s.hp)}
            </span>
            <b>
              {s.score.toLocaleString()}　×{s.combo}
            </b>
            <button onClick={() => go('pause')}>Ⅱ Pause</button>
          </div>
          <canvas
            width={1200}
            height={680}
            ref={el}
            onPointerDown={(e) => {
              if (e.button === 0) {
                e.currentTarget.setPointerCapture(e.pointerId);
                mouse.current = where(e);
              }
            }}
            onPointerMove={(e) => {
              if (e.buttons & 1) mouse.current = where(e);
            }}
            onLostPointerCapture={() => (mouse.current = undefined)}
          />
          <div className="bt-hud">
            <div>
              <b>SPACE</b> {s.catchCd ? '…' : 'Catch'}　 <b>⇧</b> {s.dashCd ? '…' : 'Dash'}
            </div>
            <button onClick={() => go('edit')}>E · Receipt</button>
            {s.receipt.map(stamp)}
            <strong>{s.stage === 7 ? 'BOSS' : 'Wave ' + s.batch + '/' + G.total(s)}</strong>
          </div>
        </div>
        {page === 'title' && (
          <div className="bt-title">
            <div className="bt-eyebrow">九龍　•　 KOWLOON　 /　 02:17 AM</div>
            <h1>
              Borrowed
              <br />
              <em>Trouble</em>
            </h1>
            <div className="bt-tag">
              Catch their attacks. Rewrite the receipt.
              <br />
              Collect what’s owed.
            </div>
            <div className="bt-buttons">
              {saved && <button onClick={() => go('resume')}>Resume job</button>}
              <button className="bt-yellow" disabled={!ready} onClick={() => go('start')}>
                {ready ? 'Open agency　↗' : 'Filing…'}
              </button>
            </div>
          </div>
        )}
        {page === 'office' && (
          <div className="bt-panel">
            <div className="bt-eyebrow">REPOSSESSION DEPT.　 /　 ${f.coin} IN THE TILL</div>
            <h2>Pick a debtor.</h2>
            <div className="bt-districts">
              {G.districts.map(([place, name], i) => (
                <button
                  key={name}
                  disabled={i > f.cleared}
                  className={i === area ? 'bt-chosen' : ''}
                  onClick={() => go('pick', i)}
                >
                  <img src={dir + 'mob' + (8 + i) + '.webp'} alt="" />
                  <small>
                    {num(i + 1)} • {place}
                  </small>
                  <b>{i > f.cleared ? 'Locked' : name}</b>
                  <small>
                    {f.records[i] ? f.records[i].toLocaleString() + ' pts' : '—'} {f.night & (1 << i) ? '★' : ''}
                  </small>
                </button>
              ))}
            </div>
            <div className="bt-row">
              <div>
                <h3>{district[1]}</h3>
                {district[2]}
              </div>
              <div className="bt-buttons">
                {saved && <button onClick={() => go('resume')}>Resume</button>}
                {area < f.cleared && <button onClick={() => go('hard')}>{hard ? 'Overtime ★' : 'Regular'}</button>}
                <button onClick={() => go('terms')}>How to play</button>
                <button className="bt-yellow" onClick={() => go('launch', kit)}>
                  {saved ? 'Replace job' : 'Take job'} ↗
                </button>
              </div>
            </div>
            <div className="bt-kits">
              <label>
                Starting receipt　
                <select value={kit} onChange={(e) => setKit(Number(e.target.value))}>
                  {G.kits.map(({ name }, j) => (
                    <option key={name} value={j} disabled={f.cleared < j}>
                      {name}
                      {f.cleared < j ? ' • clear ' + G.districts[j - 1][0] : ''}
                    </option>
                  ))}
                </select>
              </label>
              <span>
                {G.kits[kit].slots
                  .filter((i) => i >= 0)
                  .map((i) => G.verbs[i])
                  .join(' → ')}
                　{kit ? '+' + G.riders[G.kits[kit].perk][0] + ' / −' + G.kits[kit].fee + ' max ♥' : 'Full hearts'}
              </span>
            </div>
            <div className="bt-eyebrow">PERMANENT UPGRADES　 /　 EARN CASH BY FINISHING OR LOSING A JOB</div>
            <div className="bt-districts">
              {G.desks.map(([name, desc], j) => (
                <button
                  key={name}
                  disabled={f.training[j] === 4 || 6 + 7 * f.training[j] > f.coin}
                  onClick={() => go('upgrade', j)}
                >
                  <small>
                    {name} {f.training[j] === 4 ? 'MAX' : '$' + (6 + 7 * f.training[j])}
                  </small>
                  {desc}
                  <small>
                    {'◆'.repeat(f.training[j])}
                    {'◇'.repeat(4 - f.training[j])}
                  </small>
                </button>
              ))}
            </div>
          </div>
        )}
        {page === 'terms' && (
          <div className="bt-panel">
            <div className="bt-eyebrow">ENZO’S TRAINING MANUAL</div>
            <h2>Small print.</h2>
            <div className="bt-tip">
              Move with <b>WASD or arrows</b>. Dora fires at the closest target. Hold the left mouse button for
              manual aim. <b>Shift</b> dashes through danger. Tap <b>Space or right click</b> as a coloured shot
              enters your ring. Catching hurts its owner and adds its stamp to your receipt. Every sixth catch
              restores a heart.
            </div>
            <div className="bt-tip">
              <b>E</b> freezes time. Pick two stamps to swap them. Every volley runs the first three stamps from
              left to right. Clear eight rooms per district to unlock a new starting receipt. Optional duels
              replace the last wave with a rival who copies your stamps. The shop is your checkpoint. Overtime adds
              corner strikes, extra waves and tougher foes.
            </div>
            <div className="bt-gloss">
              {G.verbs.map((name, i) => (
                <div key={i}>
                  <b style={{ color: G.ink[i] }}>
                    {name} {f.seen & (1 << i) ? '✓' : ''}
                  </b>
                  <br />
                  {G.definitions[i]}
                </div>
              ))}
            </div>
            <button className="bt-yellow" onClick={() => go('office')}>
              Understood
            </button>
          </div>
        )}
        {editing && (
          <div className="bt-panel bt-editor">
            <div className="bt-eyebrow">
              ENZO　 /　 {page === 'shop' ? jokes[s.stage] : 'Select two stamps to swap their position.'}
            </div>
            <h2>{page === 'shop' ? 'Room cleared.' : 'Rewrite the receipt.'}</h2>
            <div className="bt-strip">{cards.map(stamp)}</div>
            <div className="bt-tip">
              {msg ||
                (sel >= 0
                  ? G.definitions[cards[sel]] || 'Select a spare stamp to fill this space.'
                  : 'Click any two stamps or use 1–9. Read from left to right. Spares replace the oldest when full.')}
            </div>
            <div className="bt-tip">
              <b>Current perks　</b>
              {[
                ...s.perks.map((i) => G.riders[i][0]),
                ...G.rivals.filter((_, j) => s.medals & (1 << j)).map((r) => r[2]),
              ].join(' · ') || 'None yet'}
            </div>
            {page === 'shop' ? (
              <>
                {rival >= 0 && (
                  <button className="bt-rival" aria-pressed={!!s.accept} onClick={() => go('rival')}>
                    <img src={dir + 'mob' + (13 + rival) + '.webp'} alt="" />
                    <span>
                      <b>
                        {s.accept ? 'Detour signed' : 'Optional detour'}　/　{G.rivals[rival][0]} copies your
                        stamps
                      </b>
                      <br />
                      Win $8, a reroll and a job perk • {G.rivals[rival][2]}
                    </span>
                    <strong>{s.accept ? 'Cancel duel' : 'Add duel'} →</strong>
                  </button>
                )}
                <h3>
                  Sign one perk to continue　 /　 ♥ {s.hp} of {s.max}
                </h3>
                <div className="bt-gloss">
                  {s.choices.map((i) => (
                    <button key={i} onClick={() => go('sign', i)}>
                      <b>{G.riders[i][0]}</b>
                      <br />
                      {G.riders[i][1]}
                    </button>
                  ))}
                </div>
                <div className="bt-buttons">
                  <button onClick={() => go('sign', -2)} disabled={!s.rerolls}>
                    Reroll ×{s.rerolls}
                  </button>
                  <button onClick={() => go('sign', -1)}>Skip for +5 ♥</button>
                  <button onClick={() => go('office')}>Save & exit</button>
                </div>
                <div className="bt-tip">Next　/　{G.clauses[s.stage + 1][1]}</div>
              </>
            ) : (
              <>
                <div className="bt-gloss">
                  {G.print(s.receipt).map((j, i) => (
                    <div key={i}>
                      <b style={{ color: G.ink[j] }}>{G.verbs[j]}</b>
                      <br />
                      {G.definitions[j]}
                    </div>
                  ))}
                </div>
                <button className="bt-yellow" onClick={() => go('edit')}>
                  Back to the street　E
                </button>
              </>
            )}
          </div>
        )}
        {['won', 'lost', 'pause'].includes(page) && (
          <div className="bt-panel bt-result">
            <img
              alt=""
              src={dir + (page === 'won' ? 'crew15' : page === 'pause' ? 'crew12' : 'crew7') + '.webp'}
            />
            <div className="bt-eyebrow">
              {district[0]}　 /　 ROOM {num(s.stage + 1)}
            </div>
            <h2>{page === 'won' ? 'Paid in full.' : page === 'pause' ? 'Out to lunch.' : 'Write-off.'}</h2>
            <div className="bt-tip">
              {page === 'won'
                ? district[3] +
                  (f.night === 31
                    ? ' All five overtime files closed. Enzo is finally going to bed.'
                    : ' New receipt available at the agency.')
                : page === 'lost'
                  ? 'Enzo has itemised the damages. He ran out of paper.'
                  : 'WASD move · Shift dash · Space catch · E reorders stamps. Shots aim automatically.'}
            </div>
            <h3>
              {s.score.toLocaleString()} pts　 /　 {s.catches} caught　 /　 {s.kills} collected
            </h3>
            <div className="bt-buttons">
              {page === 'pause' ? (
                <>
                  <button className="bt-yellow" onClick={() => go('pause')}>
                    Resume
                  </button>
                  <button onClick={() => go('leave')}>{saved ? 'Last checkpoint' : 'Leave job'}</button>
                </>
              ) : (
                <>
                  <button className="bt-yellow" onClick={() => go('office')}>
                    Agency　+{s.notes + (page === 'won' ? 12 : 0)} cash
                  </button>
                  <button onClick={() => go('launch', kit)}>Run again</button>
                </>
              )}
            </div>
          </div>
        )}
        {msg && page === 'title' && <div role="alert">{msg}</div>}
      </section>
    </main>
  );
}
function where(e: React.PointerEvent<HTMLCanvasElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  return { x: (1200 * (e.clientX - r.left)) / r.width, y: (680 * (e.clientY - r.top)) / r.height };
}
