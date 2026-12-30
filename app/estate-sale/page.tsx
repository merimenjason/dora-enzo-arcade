'use client';
// The game uses pre-compressed WebP sprites with transparent edges and exact pixel sizing.
/* oxlint-disable next/no-img-element */
import Link from 'next/link';
import { useEffect, useState, useRef, type ReactNode, type CSSProperties } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CircleHelp,
  Settings2,
  Hammer,
  Search,
  Moon,
  KeyRound,
  Gavel,
  Coins,
  RotateCcw,
  X,
  ChevronLeft,
  ChevronRight,
  Check,
  ArrowLeftRight,
  Ghost,
  LockKeyhole,
  Star,
  BadgeDollarSign,
  Volume2,
  Music,
  HandCoins,
  Undo2,
  Archive,
  Eye,
} from 'lucide-react';
import {
  barter,
  wants,
  canBid,
  create,
  step,
  valid,
  week,
  due,
  threshold,
  fee,
  live,
  maxSlots,
  at,
  auctionValue,
  offer,
  haggleChance,
  bluffPower,
  bidStep,
  tell,
  trayValue,
  sacrifice,
  value,
  rentFor,
  rivalNames,
  END,
  SAVE_KEY,
  TRAY,
  type Difficulty,
  type Action,
  type Data,
  type Piece,
  type Lot,
} from '@/lib/estate-sale-game';
import {
  houses,
  grades,
  names,
  rule,
  base,
  family,
  money,
  upgrades,
  rumours,
  provenance,
} from '@/lib/estate-sale-catalogue';
import { EstateSound } from './sound';
import './estate.css';

const art = '/estate-sale/';
const relic = (id: number) => art + 'relic-' + id + '.webp';
const guest = (id: number) => art + 'guest-' + id + '.webp';
const halls = ['auction', 'supper', 'bank', 'auction', 'glass', 'salty', 'veil'];
const digits = (n: number) => String(n).padStart(2, '0');
const collector = (id: number) => (id === 0 ? 'Felix Fox' : id === 8 ? 'Rev. Crumb' : houses[id - 1].buyer);
const row = (i: number) => (i >= TRAY ? 'Tray ' + (i - TRAY + 1) : 'ABCDE'[i % 5] + (Math.floor(i / 5) + 1));
const palette = (n: number) => ({ '--ink': houses[n].color }) as CSSProperties;
type Overlay = 'new' | 'book' | 'guide' | 'settings' | 'ledger' | 'close' | 'skip' | 'title' | null;
type Act = (a: Action) => void;
const modes: Record<Difficulty, [string, string]> = {
  story: ['Sunday sale', 'Gentle leases at 52%. Start with $230.'],
  trade: ['Shopkeeper', 'The full auction circuit. Start with $155.'],
  expert: ['High stakes', '127% rent. Rivals bid deeper.'],
};
type ArchiveData = { seen: number[]; wins: number; best: number };
type Preferences = { music: boolean; sound: boolean; still: boolean; study: boolean };
const defaults = { music: true, sound: true, still: false, study: false };
type Session = { game: Data; checkpoint: Data; book: ArchiveData };
function readSave(raw: string | null): Session | null {
  try {
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (valid(parsed.game) && valid(parsed.checkpoint) && Array.isArray(parsed.book?.seen)) return parsed;
  } catch {}
  return null;
}
function Picture({ id, caption = false }: { id: number; caption?: boolean }) {
  return (
    <span className="es-item">
      <img draggable={false} src={relic(id)} alt={names[id]} />
      {caption && <strong>{names[id]}</strong>}
    </span>
  );
}
function Doll({
  who,
  acting = false,
  mood = 'idle',
}: {
  who: 'dora' | 'enzo';
  acting?: boolean;
  mood?: 'idle' | 'joy' | 'doubt';
}) {
  return (
    <div className={'es-doll ' + who + (acting ? ' action' : '')} aria-hidden="true">
      <img src={art + who + (mood === 'idle' ? '' : '-' + mood) + '.webp'} alt="" />
      <img src={art + who + (who === 'dora' ? '-bid' : '-repair') + '.webp'} alt="" />
    </div>
  );
}
function Tag({ children }: { children: ReactNode }) {
  return <span className="es-tag">{children}</span>;
}

function CloseButton({ close }: { close: () => void }) {
  return (
    <button className="es-close" aria-label="Close" onClick={close}>
      <X />
    </button>
  );
}
export default function EstateSale() {
  const [session, setSession] = useState<Session | null>(null),
    [ready, setReady] = useState(false),
    [home, setHome] = useState(true),
    [overlay, setOverlay] = useState<Overlay>(null);
  const [settings, configure] = useState<Preferences>(defaults),
    [storageError, storage] = useState(false);
  const [mode, setMode] = useState<Difficulty>('trade'),
    [seed, setSeed] = useState('');
  const [undo, memo] = useState<Data | null>(null);
  const [motion, move] = useState(0);
  const [acting, animate] = useState(false);
  const sound = useRef(new EstateSound());
  const trigger = useRef<ReturnType<typeof setTimeout> | null>(null);
  const game = session?.game;
  useEffect(() => {
    const init = requestAnimationFrame(() => {
      try {
        setSession(readSave(localStorage.getItem(SAVE_KEY)));
        const prefs = localStorage.getItem(SAVE_KEY + '-prefs');
        configure(
          prefs
            ? { ...defaults, ...JSON.parse(prefs) }
            : { ...defaults, still: matchMedia('(prefers-reduced-motion:reduce)').matches },
        );
      } catch {
        storage(true);
      }
      setReady(true);
    });
    const audio = sound.current;
    const vis = () => {
      if (document.hidden) audio.pause();
    };
    document.addEventListener('visibilitychange', vis);
    return () => {
      cancelAnimationFrame(init);
      audio.stop();
      if (trigger.current) clearTimeout(trigger.current);
      document.removeEventListener('visibilitychange', vis);
    };
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      if (session) localStorage.setItem(SAVE_KEY, JSON.stringify(session));
      localStorage.setItem(SAVE_KEY + '-prefs', JSON.stringify(settings));
    } catch {
      queueMicrotask(() => storage(true));
    }
    sound.current.music = settings.music;
    sound.current.effects = settings.sound;
    if (!settings.music) sound.current.pause();
  }, [ready, session, settings]);
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (overlay) setOverlay(null);
        else if (!home) setOverlay('settings');
      }
      if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey || overlay) return;
      if (e.key === '?') setOverlay('guide');
      else if (e.key.toLowerCase() === 'b') setOverlay('book');
      else if (e.key.toLowerCase() === 'l' && !home) setOverlay('ledger');
    }
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, [overlay, home]);
  const show = (panel: Overlay) => {
    sound.current.play('switch');
    setOverlay(panel);
  };
  function start() {
    const fresh = create(seed.trim() ? Number(seed) >>> 0 : Date.now() >>> 0, mode);
    const old = session?.book ?? { wins: 0, seen: [], best: 0 };
    const book = { ...old, seen: Array.from(new Set([...old.seen, ...fresh.seen])) };
    setSession({ game: fresh, checkpoint: fresh, book });
    setHome(false);
    setOverlay(null);
    memo(null);
    setSeed('');
    sound.current.play('curtain');
  }
  function replay() {
    if (!session) return;
    setSession({ ...session, game: session.checkpoint });
    memo(null);
    show(null);
  }
  const dispatch: Act = (a) => {
    if (!game || !session) return;
    const next = step(game, a);
    if (next === game) return;
    const nextWeek = game.day !== next.day && week(game) !== week(next);
    const finished = next.phase === 'won' && game.phase !== 'won';
    const book = {
      wins: session.book.wins + Number(finished),
      best: Math.max(session.book.best, next.topSale),
      seen: [...new Set([...session.book.seen, ...next.seen])],
    };
    setSession({ game: next, book, checkpoint: nextWeek ? next : session.checkpoint });
    memo(a.type === 'swap' || a.type === 'repair' ? game : null);
    setOverlay(null);
    sound.current.play(
      next.phase === 'exorcist'
        ? 'ward'
        : next.phase === 'lost'
          ? 'alert'
          : a.type === 'sell' || finished
            ? 'sale'
            : a.type === 'repair'
              ? 'repair'
              : a.type === 'raise' || a.type === 'bluff'
                ? 'gavel'
                : game.phase !== next.phase
                  ? 'curtain'
                  : 'switch',
    );
    move((n) => n + 1);
    if (trigger.current) clearTimeout(trigger.current);
    animate(true);
    trigger.current = setTimeout(() => animate(false), 520);
  };
  const title = home || !game;
  const market = game?.phase === 'auction' || game?.phase === 'duel';
  const bg = title ? 'title' : market ? 'auction' : 'shop';
  const w = game ? week(game) : 0;
  const backdrop = market && !title ? halls[w] : bg;
  useEffect(() => {
    const urls = [
      'auction',
      'shop',
      'dora',
      'enzo',
      'dora-bid',
      'enzo-repair',
      'dora-doubt',
      'enzo-doubt',
      'dora-joy',
      'enzo-joy',
      halls[Math.min(6, w + 1)],
    ].map((n) => art + n + '.webp');
    urls.push(...Array.from({ length: 9 }, (_, id) => guest(id)));
    for (const src of urls) {
      const img = new Image();
      img.src = src;
    }
  }, [w]);
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (overlay && !modal.current?.open) modal.current?.showModal();
  }, [overlay]);
  return (
    <main
      className={'es-root es-' + bg + (settings.still ? ' es-still' : '')}
      data-ready={ready}
      data-phase={title ? 'title' : game?.phase}
      style={{ ...palette(w), backgroundImage: 'url(' + art + backdrop + '.webp)' }}
      onPointerDown={() => sound.current.start()}
    >
      <div className="es-room" inert={!!overlay}>
        <div className="es-bar">
          {title ? (
            <Link href="/">
              <ArrowLeft /> ARCADE
            </Link>
          ) : (
            <button aria-label="Main menu" onClick={() => show('title')}>
              <ArrowLeft /> Menu
            </button>
          )}
          {!title && (
            <div className="es-bar-stat">
              <button onClick={() => show('ledger')}>
                <BookOpen /> Day {digits(game.day)} <em>/ {END}</em>
              </button>
              <span className="es-purse">
                <Coins />
                {money(game.cash)}
              </span>
              <button className={due(game) && game.paid === 0 ? 'es-danger' : ''} onClick={() => show('ledger')}>
                <KeyRound />
                {money(game.rent)} {game.paid ? 'paid' : due(game) ? 'due tonight' : 'due day ' + (w + 1) * 5}
              </button>
              <button
                title="Ghosts call the exorcist at closing"
                onClick={() => show('ledger')}
                className={game.haunt >= threshold(game) ? 'es-danger' : ''}
              >
                <Ghost />
                {game.haunt} / {threshold(game)}
              </button>
            </div>
          )}
          <div className="es-bartools">
            {storageError && <small>Session only</small>}
            <button onClick={() => show('book')} title="Catalogue (B)">
              <Archive /> <span>Catalogue</span>
            </button>
            <button aria-label="How to play" title="How to play (?)" onClick={() => show('guide')}>
              <CircleHelp />
            </button>
            <button aria-label="Settings" title="Settings (Esc)" onClick={() => show('settings')}>
              <Settings2 />
            </button>
          </div>
        </div>
        {title ? (
          <div className="es-titlecopy">
            <div className="es-overline">Dora &amp; Enzo’s</div>
            <h1>
              <span>Estate</span>
              <strong>Sale</strong>
              <i>of the Century</i>
            </h1>
            <div className="es-tagline">
              Bid on the contents of a hundred years.
              <br />
              Buy the building in thirty-five days.
            </div>
            <div className="es-start">
              {game && (
                <button
                  className="es-go"
                  onClick={() => {
                    setHome(false);
                    sound.current.play('curtain');
                  }}
                >
                  {game.phase === 'won' || game.phase === 'lost' ? 'View result' : 'Continue'} · Day {game.day}
                </button>
              )}
              <button disabled={!ready} className={!game ? 'es-go' : ''} onClick={() => show('new')}>
                New game
              </button>
            </div>
            <button className="es-link" onClick={() => show('guide')}>
              How to play
            </button>
          </div>
        ) : market ? (
          <Auction
            key={game.day}
            s={game}
            act={dispatch}
            study={settings.study}
            paused={!!overlay}
            acting={acting}
            show={show}
            ding={() => sound.current.play('curtain')}
          />
        ) : game.phase === 'shop' ? (
          <Shop
            s={game}
            act={dispatch}
            show={show}
            paused={!!overlay}
            acting={acting}
            motion={motion}
            undo={
              undo
                ? () => {
                    setSession({ ...session!, game: undo });
                    memo(null);
                    move((n) => n + 1);
                    sound.current.play('switch');
                  }
                : undefined
            }
          />
        ) : (
          <Closing s={game} act={dispatch} replay={replay} show={show} />
        )}
      </div>
      {overlay && (
        <dialog ref={modal} aria-label={overlay} onCancel={() => show(null)} className="es-shade">
          <div className={'es-paper es-popup es-popup-' + overlay}>
            <CloseButton close={() => show(null)} />
            {overlay === 'new' && (
              <>
                <div className="es-overline">The Deed · 35 days</div>
                <h2>A shop of our own</h2>
                <p>
                  Pay the landlord every five days. After the seventh payment, the keys are yours. Come up short
                  and you can replay that week.
                </p>
                <div className="es-difficulties">
                  {(Object.keys(modes) as Difficulty[]).map((m) => (
                    <button key={m} aria-pressed={m === mode} onClick={() => setMode(m)}>
                      <strong>{modes[m][0]}</strong>
                      <small>{modes[m][1]}</small>
                      <span>First rent {money(rentFor(0, m))}</span>
                    </button>
                  ))}
                </div>
                <label className="es-seed">
                  Auction seed{' '}
                  <input
                    value={seed}
                    placeholder="Random"
                    inputMode="numeric"
                    onChange={(e) => setSeed(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  />
                </label>
                {game && <p className="es-red">Starting over replaces your current run. Your catalogue stays.</p>}
                <button className="es-go" onClick={start}>
                  <Gavel /> Start bidding
                </button>
              </>
            )}
            {overlay === 'book' && <Book archive={session?.book} />}
            {overlay === 'guide' && <Guide />}
            {overlay === 'ledger' && game && <Ledger s={game} />}
            {overlay === 'settings' && (
              <>
                <div className="es-overline">The back office</div>
                <h2>Settings</h2>
                {(['music', 'sound', 'still', 'study'] as const).map((k, j) => (
                  <button
                    key={k}
                    className="es-toggle"
                    aria-pressed={settings[k]}
                    onClick={() => {
                      configure({ ...settings, [k]: !settings[k] });
                      if (k === 'music') {
                        sound.current.music = !settings.music;
                        if (!settings.music) sound.current.start();
                      }
                    }}
                  >
                    {[<Music key="m" />, <Volume2 key="s" />, <Moon key="r" />, <Eye key="p" />][j]}
                    {['Music', 'Sound effects', 'Reduce motion', 'Unlimited locker preview'][j]}
                    <b>{settings[k] ? 'On' : 'Off'}</b>
                  </button>
                ))}
                <p>
                  {storageError
                    ? 'Local saving unavailable. Keep this tab open.'
                    : 'Your game saves in this browser after every action.'}
                </p>
                <button className="es-go" onClick={() => show(null)}>
                  Done
                </button>
              </>
            )}
            {overlay === 'title' && (
              <>
                <h2>Close the shutters?</h2>
                <p>
                  {storageError
                    ? 'Keep this tab open to continue later.'
                    : 'Your progress is saved in this browser.'}
                </p>
                <button
                  className="es-go"
                  onClick={() => {
                    setHome(true);
                    show(null);
                  }}
                >
                  Main menu
                </button>
                <Link className="es-link" href="/">
                  ← Arcade
                </Link>
              </>
            )}
            {overlay === 'skip' && game && (
              <>
                <h2>Go home empty-pawed?</h2>
                <p>You’ll earn $18 for polishing the gavel. You can still sell your own stock at the shop.</p>
                <button className="es-go" onClick={() => dispatch({ type: 'skip' })}>
                  Skip auction
                </button>
              </>
            )}
            {overlay === 'close' && game && <ClosePreview s={game} act={dispatch} />}
          </div>
          <button aria-label="Dismiss backdrop" className="es-dismiss" tabIndex={-1} onClick={() => show(null)} />
        </dialog>
      )}
    </main>
  );
}

type Board = { s: Data; act: Act; show: (p: Overlay) => void; paused: boolean; acting: boolean };
function Auction({ s, act, show, study, paused, acting, ding }: Board & { study: boolean; ding: () => void }) {
  const [clock, tick] = useState(50),
    [peeking, peek] = useState(false),
    [detail, select] = useState<Piece | null>(null);
  const duel = s.phase === 'duel',
    chosen = s.auction[s.duel],
    w = week(s);
  const closed = clock <= 0;
  const revealed = study || (peeking && !closed);
  useEffect(() => {
    if (!peeking || paused || study || duel || closed) return;
    const timer = setInterval(() => tick((v) => Math.max(0, v - 1)), 100);
    return () => clearInterval(timer);
  }, [peeking, paused, duel, study, closed]);
  const trade = duel ? barter(s, chosen) : null;
  const visible = (l: Lot) => l.known || revealed;
  function inspect(i: number) {
    const lot = s.auction[i];
    if (!lot.known && s.lenses) act({ type: 'inspect', index: i });
    if (lot.known || s.lenses) select(lot.items[0]);
  }
  return (
    <section className="es-auction">
      <div className="es-marquee">
        <div className="es-overline">{duel ? 'On the block' : 'Auction house ' + (w + 1) + ' of 7'}</div>
        <h2>{duel ? 'Lot ' + digits(s.duel + 1) + ' · ' + houses[chosen.theme].school : houses[w].name}</h2>
        <div>{duel ? s.message : rumours[s.day - 1]}</div>
      </div>
      {!duel ? (
        <div className="es-auction-body">
          <div className="es-peek">
            {!study && (
              <button
                className={!peeking ? 'es-go' : ''}
                disabled={peeking}
                onClick={() => {
                  peek(true);
                  ding();
                }}
              >
                <Eye />{' '}
                {!peeking
                  ? 'Peek inside · 5 sec'
                  : clock
                    ? 'Shutters close in ' + (clock / 10).toFixed(1) + 's'
                    : 'Shutters closed'}
              </button>
            )}
            <span>
              {study ? 'Full preview on. ' : ''}
              <strong>{s.lenses}</strong> appraisal{s.lenses === 1 ? '' : 's'} left · Inspect a lot to pin its
              contents and value.
            </span>
          </div>
          <div className="es-lots">
            {s.auction.map((l, i) => (
              <article key={i} className={'es-cabinet' + (l.out ? ' out' : '')} style={palette(l.theme)}>
                <div className="es-lottop">
                  <span>Lot {digits(i + 1)}</span>
                  <strong>{houses[l.theme].school}</strong>
                </div>
                <div className={'es-doors' + (visible(l) && !l.out ? ' open' : '')}>
                  <div className="es-cells">
                    {l.items.map((p, k) => (
                      <button
                        key={k}
                        disabled={!visible(l) || l.out}
                        onClick={() => select(p)}
                        title={names[p.id] + ' · ' + rule(p.id)}
                      >
                        <Picture id={p.id} caption />
                        {l.known && (
                          <Tag>
                            {p.grade === 2 ? '★ ' : p.grade === 0 ? '! ' : ''}
                            {money(value(s, p))}
                          </Tag>
                        )}
                      </button>
                    ))}
                  </div>
                  {(!visible(l) || l.out) && (
                    <span className="es-doorlabel">{l.out ? 'SOLD' : digits(i + 1)}</span>
                  )}
                </div>
                <div className="es-lotnote">
                  <span>{l.known ? 'Worth ' + money(auctionValue(s, l)) : 'Four pieces'}</span>
                  <b>{l.read ? 'Rival alert' : rivalNames[l.rival]}</b>
                </div>
                <div className="es-row">
                  <button disabled={l.out || !s.lenses || l.known} onClick={() => inspect(i)}>
                    <Search /> {l.known ? 'Valued' : 'Inspect'}
                  </button>
                  <button
                    className="es-go"
                    disabled={!canBid(s, l)}
                    onClick={() => {
                      select(null);
                      act({ type: 'challenge', index: i });
                    }}
                  >
                    Bid {money(l.bid)}
                  </button>
                </div>
              </article>
            ))}
          </div>
          <div className="es-auction-foot">
            {detail ? (
              <div className="es-relic-note">
                <Picture id={detail.id} />
                <div>
                  <strong>
                    {names[detail.id]}{' '}
                    {s.auction.some((l) => l.known && l.items.some((p) => p.serial === detail.serial))
                      ? '· ' + grades[detail.grade]
                      : ''}
                  </strong>
                  <small>{rule(detail.id)}</small>
                </div>
              </div>
            ) : (
              <div className="es-relic-note">
                <Doll who="dora" />
                <div>
                  <strong>{s.day === 1 ? 'Dora · first day' : 'House rule'}</strong>
                  <small>
                    {s.day === 1
                      ? 'Try inspecting Lot 01. Its wardrobe likes the things our copier makes.'
                      : houses[w].rule}
                  </small>
                </div>
              </div>
            )}
            <button onClick={() => show('skip')}>Skip · +$18</button>
          </div>
        </div>
      ) : (
        <div className="es-duel">
          <div className="es-puppet">
            <Doll who="dora" acting={acting} mood={s.opened ? 'doubt' : 'idle'} />
            <strong>Dora</strong>
            <span>Your purse · {money(s.cash)}</span>
          </div>
          <div className="es-paper es-bid">
            <div className="es-overline">The asking price</div>
            <h2>{money(chosen.bid)}</h2>
            <div className="es-duelitems">
              {chosen.items.map((p) => (
                <button key={p.serial} disabled={!chosen.known && !revealed} onClick={() => select(p)}>
                  {chosen.known || revealed ? <Picture id={p.id} /> : <LockKeyhole />}
                </button>
              ))}
            </div>
            <p>
              {detail
                ? names[detail.id] + ' · ' + rule(detail.id)
                : chosen.known
                  ? 'Ticket value ' + money(auctionValue(s, chosen)) + '. Tap a piece for its secret.'
                  : 'Unappraised lot. You’re bidding on all four.'}
            </p>
            <div className="es-row">
              <button className="es-go" disabled={chosen.bid > s.cash} onClick={() => act({ type: 'raise' })}>
                <Gavel /> Bid {money(chosen.bid)}
              </button>
              <button disabled={!s.bluff || chosen.bid > s.cash} onClick={() => act({ type: 'bluff' })}>
                Bluff +{money(bluffPower(s))}
              </button>
            </div>
            <small>
              A bluff adds pressure without spending more. If called, their limit rises $8. Lose a bid and the
              price rises {money(bidStep(s))}.
            </small>
            <button
              className="es-link"
              onClick={() => {
                select(null);
                act({ type: 'fold' });
              }}
            >
              Fold &amp; return to the other lots
            </button>
          </div>
          <div className="es-puppet">
            <img src={guest(chosen.rival)} alt="" />
            <strong>{rivalNames[chosen.rival]}</strong>
            <span>
              {tell(s, chosen)}
              {chosen.read ? ' · Knows your taste' : ''}
            </span>
            <small>Trades for {wants(chosen.rival)}</small>
            {trade && (
              <button disabled={s.cash < trade.price} className="es-trade" onClick={() => act({ type: 'trade' })}>
                <Picture id={s.shelf[trade.i]!.id} />
                <span>
                  Win now for {money(trade.price)}
                  <small>
                    Give up {names[s.shelf[trade.i]!.id]} · {row(trade.i)}
                  </small>
                </span>
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function Shop({ s, act, show, undo, motion, acting, paused }: Board & { undo?: () => void; motion: number }) {
  const [pick, choose] = useState(s.shelf[TRAY] ? TRAY : (live(s)[0] ?? -1));
  const [buyer, setBuyer] = useState(() => s.buyers.findIndex((b) => !b.used));
  const [held, hold] = useState(-1);
  const [trace, tracing] = useState(false);
  const [cheering, setCelebration] = useState(false);
  const celebrate = cheering && s.pulse.some((e) => e.line.endsWith(' sold'));
  const drag = useRef(-1);
  const selected = s.shelf[pick],
    b = s.buyers[buyer],
    q = offer(s, pick, buyer),
    w = week(s);
  const visitors = s.buyers.filter((c) => !c.used).length;
  const sold = q.amount ? step(s, { type: 'sell', index: pick, buyer }) : null;
  const gain = sold ? sold.cash - s.cash : 0;
  const inTray = pick >= TRAY;
  const teaching =
    s.day === 1 &&
    !s.sales &&
    s.shelf[2]?.id === 2 &&
    s.shelf[22]?.id === 9 &&
    s.shelf[1]?.id === 1 &&
    s.shelf[0]?.id === 9;
  function swap(a: number, to: number) {
    if (!s.shelf[a] || !at(s, to) || a === to) return;
    const tutorial =
      s.day === 1 && !s.sales && s.shelf[a]?.id === 2 && to === 2 && s.shelf[22]?.id === 9 && !s.shelf[to];
    act({ type: 'swap', a, b: to });
    hold(-1);
    choose(tutorial ? 22 : to);
  }
  function click(i: number) {
    if (held !== -1) {
      if (held === i) hold(-1);
      else swap(held, i);
      return;
    }
    if (!s.shelf[i] && selected) {
      swap(pick, i);
      return;
    }
    if (i === pick && selected) hold(i);
    else choose(i);
  }
  function sell() {
    if (!sold) return;
    act({ type: 'sell', index: pick, buyer });
    setCelebration(true);
    hold(-1);
    const available = sold.buyers.findIndex((c) => !c.used);
    setBuyer(available);
    const j = sold.shelf.findIndex((p, n) => !!p && n >= TRAY);
    choose(j >= 0 ? j : (live(sold)[0] ?? -1));
  }
  useEffect(() => {
    if (!celebrate) return;

    const id = setTimeout(() => setCelebration(false), 1250);
    return () => clearTimeout(id);
  }, [celebrate, motion]);
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (paused || e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === 'm' && selected) hold(held < 0 ? pick : -1);
      if (k === 'r' && selected) act({ type: 'repair', index: pick });
      if (k === 'z' && undo) {
        undo();
        hold(-1);
      }
      if (k === 'n') show('close');
      const j = Number(k) - 1;
      if (s.buyers[j] && !s.buyers[j].used) setBuyer(j);
    }
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  });
  function slot(i: number) {
    const p = s.shelf[i],
      open = at(s, i),
      active = i === pick;
    const fired = s.pulse.findIndex((e) => e.at === i);
    const resonant = sold?.pulse.some((e) => e.at === i);
    const classes = [
      'es-slot',
      p ? 'full' : '',
      open ? '' : 'locked',
      held === i ? 'held' : '',
      active ? 'selected' : '',
      resonant ? 'chimes' : '',
      i >= TRAY ? 'pending' : '',
    ].join(' ');
    return (
      <button
        key={i}
        className={classes}
        data-cell={i}
        aria-pressed={active}
        disabled={!open}
        onClick={() => click(i)}
        title={
          p
            ? names[p.id] + ' · ' + rule(p.id)
            : open
              ? row(i) + ' · Empty'
              : 'Expand with rent payments and the Hungry wardrobe'
        }
        aria-label={row(i) + (p ? ' ' + names[p.id] : open ? ' empty' : ' locked')}
        draggable={!!p}
        onDragStart={(e) => {
          drag.current = i;
          e.dataTransfer.setData('text/plain', String(i));
          e.dataTransfer.effectAllowed = 'move';
        }}
        onDragOver={(e) => {
          if (drag.current !== -1) e.preventDefault();
        }}
        onDragEnd={() => {
          drag.current = -1;
        }}
        onDrop={(e) => {
          e.preventDefault();
          swap(drag.current, i);
          drag.current = -1;
        }}
      >
        {!open ? (
          <LockKeyhole />
        ) : p ? (
          <>
            <Picture id={p.id} />
            <span className={'es-quality q' + p.grade}>
              {p.copy ? 'R' : p.grade === 0 ? '!' : p.grade === 2 ? '★' : ''}
            </span>
            <Tag>{money(value(s, p))}</Tag>
            {fired >= 0 && (
              <span className="es-ping" key={motion} style={{ animationDelay: Math.min(fired * 90, 750) + 'ms' }}>
                {s.pulse[fired].change > 0 ? '+' + money(s.pulse[fired].change) : '✦'}
              </span>
            )}
          </>
        ) : (
          <span>{held >= 0 ? '＋' : row(i)}</span>
        )}
      </button>
    );
  }
  return (
    <section className="es-shop">
      <div className="es-strip">
        <div>
          <strong>Enzo’s Emporium</strong>{' '}
          <span>
            {s.slots} / {maxSlots(s)} shelves
          </span>
        </div>
        <span>
          <Star /> {houses[w].school} guild · {s.job} / 3 mint originals
        </span>
        <button onClick={() => show('ledger')}>
          <BookOpen /> Ledger
        </button>
      </div>
      <div className="es-counter">
        <section className="es-left es-paper">
          <div className="es-header">
            <span>{selected ? row(pick) + ' · ' + houses[family(selected.id)].school : 'The workbench'}</span>
            <button
              disabled={!undo}
              title="Undo move or repair (Z)"
              aria-label="Undo"
              onClick={() => {
                if (undo) undo();
                hold(-1);
              }}
            >
              <Undo2 />
            </button>
          </div>
          {selected ? (
            <>
              <div className="es-display" key={selected.serial}>
                <img src={relic(selected.id)} alt={names[selected.id]} />
                <Tag>{money(value(s, selected))}</Tag>
              </div>
              <h3>{names[selected.id]}</h3>
              <div className="es-sub">
                {grades[selected.grade]} · {selected.copy ? 'Replica' : 'Original'}
                {selected.bonus ? ' · +' + money(selected.bonus) : ''}
              </div>
              <div className="es-rule">{rule(selected.id)}</div>
              <div className="es-actions">
                <button aria-pressed={held !== -1} onClick={() => hold(held === -1 ? pick : -1)}>
                  <ArrowLeftRight /> {held === -1 ? 'Move' : 'Cancel move'}
                </button>
                <button
                  disabled={!s.hammer || selected.grade === 2}
                  onClick={() => act({ type: 'repair', index: pick })}
                >
                  <Hammer /> Repair · {s.hammer}
                </button>
              </div>
            </>
          ) : (
            <div className="es-rule">
              Pick a piece to read its trick or repair it. Enzo has {s.hammer} repairs left.
            </div>
          )}
          <div className="es-assistant">
            <Doll
              who="enzo"
              acting={acting}
              mood={celebrate ? 'joy' : s.haunt >= threshold(s) ? 'doubt' : 'idle'}
            />
            <small>
              {held >= 0
                ? 'Choose a destination. Occupied slots swap.'
                : teaching && pick === 22
                  ? selected?.grade !== 2 && s.hammer
                    ? 'R repairs the tray duck. Sell it to Dr Bill to start the copier.'
                    : 'Sell this spare duck. The clock, copier and wardrobe do the rest.'
                  : inTray
                    ? s.day === 1 && selected?.id === 2
                      ? 'Click empty C1. Sell something else and watch the wardrobe eat a duck.'
                      : 'Click an empty slot to activate this. The tray clears every night.'
                    : selected
                      ? provenance[(selected.id + s.day) % provenance.length]
                      : 'Only the landlord knows what this room used to be.'}
            </small>
          </div>
        </section>
        <div className="es-middle">
          <div className="es-rack">{Array.from({ length: TRAY }, (_, i) => slot(i))}</div>
          <div className="es-traylabel">
            <span>Delivery tray</span>
            <span>At close · {money(trayValue(s))}</span>
          </div>
          <div className="es-tray">{Array.from({ length: 4 }, (_, i) => slot(TRAY + i))}</div>
        </div>
        <section className="es-right">
          <div className="es-header">
            <span>Offers · {visitors} left</span>
            <button onClick={() => show('guide')} title="Trading rules">
              <CircleHelp />
            </button>
          </div>
          <div className="es-visitors">
            {s.buyers.map((c, i) => (
              <button
                className="es-customer"
                key={i}
                aria-pressed={buyer === i}
                disabled={c.used}
                onClick={() => setBuyer(i)}
                title={c.guest === 0 ? 'Offers full price for everything.' : houses[c.guest - 1].motto}
              >
                <img alt="" src={guest(c.guest)} />
                <span>
                  <strong>{collector(c.guest)}</strong>
                  <small>
                    {c.likes === -1 ? 'Any piece' : houses[c.likes].school + ' +' + (c.rate - 100) + '%'}
                  </small>
                </span>
                <b>{c.used ? <Check /> : selected ? money(offer(s, pick, i).amount) : '—'}</b>
              </button>
            ))}
          </div>
          {b && selected ? (
            <div className="es-deal">
              <button
                className="es-haggle"
                disabled={b.haggle !== 'ready'}
                onClick={() => act({ type: 'haggle', index: buyer })}
              >
                <HandCoins />{' '}
                {b.haggle === 'ready'
                  ? 'Haggle · ' + haggleChance(s, b) + '% chance'
                  : b.haggle === 'yes'
                    ? 'Deal sweetened · +30%'
                    : 'Soured · −22%'}
              </button>
              <small>Risk −22% of the ticket to gain 30% with this buyer.</small>
              <div className="es-quote">
                <button className="es-breakdown" onClick={() => tracing(!trace)}>
                  <span>{trace ? 'Hide' : 'See'} breakdown</span>
                  <span>{gain > q.amount ? 'Chime +' + money(gain - q.amount) : 'Sale ' + money(q.amount)}</span>
                </button>
                {trace && (
                  <div className="es-parts">
                    {q.parts.map((e, i) => (
                      <div key={i}>
                        {e.line}
                        <b>{money(e.amount)}</b>
                      </div>
                    ))}
                    {sold && sold.circuit > s.circuit && (
                      <div>
                        Midnight<b>+{money(gain - q.amount)}</b>
                      </div>
                    )}
                  </div>
                )}
                <button className="es-go" onClick={sell} disabled={held !== -1}>
                  <BadgeDollarSign /> Sell · {money(gain)}
                </button>
                <small>
                  {sold && sold.circuit > s.circuit ? 'Midnight ×' + (sold.circuit - s.circuit) + ' · ' : ''}
                  {sold && sold.haunt > s.haunt
                    ? '+' + (sold.haunt - s.haunt) + ' ghosts'
                    : selected.copy
                      ? 'Replica sale'
                      : names[selected.id]}
                </small>
              </div>
            </div>
          ) : (
            <div className="es-after">
              {visitors
                ? 'Select stock to collect offers.'
                : 'The last customer has gone home. Arrange your shelves for midnight.'}
            </div>
          )}
          <button className="es-night" onClick={() => show('close')}>
            <Moon /> Close shop
          </button>
        </section>
      </div>
      <div className="es-receipt">
        <span key={motion} className={celebrate ? 'counted' : ''}>
          {celebrate ? '+' + money(s.pulse.reduce((t, e) => t + e.change, 0)) + '  ·  ' : ''}
          {held >= 0 ? 'Moving ' + names[s.shelf[held]!.id] + ' · choose another slot.' : s.message}
        </span>
        <span>
          {motion && s.pulse.length > 1
            ? s.pulse
                .slice(1, 4)
                .map((e) => e.line)
                .join(' · ')
            : 'Drag or select twice to move · R repair · N close'}
        </span>
      </div>
    </section>
  );
}

function ClosePreview({ s, act }: { s: Data; act: Act }) {
  const after = step(s, { type: 'close' });
  return (
    <>
      <div className="es-overline">Closing time · Day {s.day}</div>
      <h2>Ring midnight?</h2>
      <p>
        {s.buyers.filter((b) => !b.used).length} unserved buyers will leave. All remaining tray pieces go to
        clearance.
      </p>
      <div className="es-account">
        <div>
          Clearance<b>+{money(trayValue(s))}</b>
        </div>
        <div>
          Midnight &amp; bonuses<b>+{money(after.cash - s.cash + after.paid - trayValue(s))}</b>
        </div>
        {due(s) && (
          <div>
            Rent due<b>−{money(s.rent)}</b>
          </div>
        )}
        <div>
          Expected balance<b>{money(after.cash + after.paid - (due(s) ? s.rent : 0))}</b>
        </div>
      </div>
      {after.phase === 'lost' && (
        <p className="es-red">This closes the week short of rent. You can replay this lease.</p>
      )}
      {after.phase === 'exorcist' && (
        <p className="es-red">
          The exorcist is coming. Surrender your most valuable display piece or pay {money(fee(after))} extra.
        </p>
      )}
      <button className="es-go" onClick={() => act({ type: 'close' })}>
        Close for the night
      </button>
    </>
  );
}
function Closing({ s, act, replay, show }: { s: Data; act: Act; replay: () => void; show: (p: Overlay) => void }) {
  const won = s.phase === 'won',
    lost = s.phase === 'lost',
    visitor = s.phase === 'exorcist',
    promotion = due(s) && !won && !lost && !visitor;
  const taken = s.shelf[sacrifice(s)];
  return (
    <section className="es-end">
      {visitor ? (
        <img className="es-visitor" alt="Rev. Crumb" src={guest(8)} />
      ) : (
        <>
          <Doll who="dora" mood={lost ? 'doubt' : 'joy'} />
          <Doll who="enzo" mood={lost ? 'doubt' : 'joy'} />
        </>
      )}
      <section className="es-paper es-nightbook" key={s.day + s.phase}>
        <div className="es-overline">
          {visitor
            ? 'Rev. Crumb · ghost removal'
            : won
              ? 'The deed · Signed, sealed and slightly chewed'
              : lost
                ? 'Lease expired'
                : promotion
                  ? 'Rent paid · house ' + (week(s) + 1) + ' of 7'
                  : 'Day ' + s.day + ' · night ledger'}
        </div>
        <h2>
          {visitor
            ? 'A little possessed'
            : won
              ? 'Our very own shop'
              : lost
                ? 'The rent came due'
                : promotion
                  ? 'Choose a keepsake'
                  : money(s.cash - s.cashStart) + ' today'}
        </h2>
        {visitor ? (
          <>
            <p>“{s.message}”</p>
            <p>{s.haunt} ghosts in the shop. Either choice clears them all.</p>
            <div className="es-row">
              <button className="es-go" onClick={() => act({ type: 'fine' })}>
                Pay {money(fee(s))}
              </button>
              {taken && (
                <button onClick={() => act({ type: 'surrender' })}>
                  Give up {names[taken.id]} · {money(value(s, taken))}
                </button>
              )}
            </div>
          </>
        ) : won || lost ? (
          <>
            <p>
              {won
                ? 'The landlord hands Dora the keys. Enzo immediately puts a price tag on them.'
                : 'Short by ' +
                  money(s.rent - s.cash) +
                  '. Try a different locker this week. The catalogue remembers everything you found.'}
            </p>
            <div className="es-account">
              <div>
                Sales
                <b>
                  {s.total} · {money(s.turnover)}
                </b>
              </div>
              <div>
                Best deal<b>{money(s.topSale)}</b>
              </div>
              <div>
                Longest chain<b>{s.topChain} events</b>
              </div>
              <div>
                Guild badges<b>{s.marks.length} / 7</b>
              </div>
              <div>
                Seed<b>{s.seed}</b>
              </div>
            </div>
            <div className="es-row">
              {lost && (
                <button className="es-go" onClick={replay}>
                  <RotateCcw /> Replay week
                </button>
              )}
              <button onClick={() => show('new')}>New game</button>
              {won && <button onClick={() => show('book')}>Catalogue</button>}
            </div>
          </>
        ) : (
          <>
            <p>
              {s.sales} sales · {s.circuit} chimes · {money(s.cash)} in the till
            </p>
            {promotion ? (
              <>
                <p>
                  Next stop · {houses[week(s) + 1].name}. {money(rentFor(week(s) + 1, s.difficulty))} rent.
                </p>
                <div className="es-difficulties">
                  {s.choices.map((id) => (
                    <button key={id} onClick={() => act({ type: 'upgrade', index: id })}>
                      <strong>{upgrades[id].title}</strong>
                      <small>{upgrades[id].detail}</small>
                    </button>
                  ))}
                </div>
                <button className="es-link" onClick={() => act({ type: 'cash' })}>
                  Take $100 instead
                </button>
              </>
            ) : (
              <>
                <div className="es-summarylog">
                  {s.logs.slice(-7).map((entry, i) => (
                    <div key={i}>
                      {entry.piece >= 0 && <img src={relic(entry.piece)} alt="" />}
                      {entry.line}
                      <b>{entry.change ? money(entry.change) : '✦'}</b>
                    </div>
                  ))}
                  {!s.logs.length && 'Even the cuckoo took the night off.'}
                </div>
                <p>
                  {Math.max(0, 5 - (s.day % 5))} days until rent ·{' '}
                  {s.cash >= s.rent ? 'Covered' : money(s.rent - s.cash) + ' to go'}
                </p>
                <button className="es-go" onClick={() => act({ type: 'next' })}>
                  Open day {s.day + 1} <ChevronRight />
                </button>
              </>
            )}
          </>
        )}
      </section>
    </section>
  );
}

const lessons = [
  [
    'Auction',
    'Buy one of three lockers each morning. Peek opens all three shutters for five seconds. Inspect pins one lot, reveals the grades and adds all four pieces to your catalogue. Unlimited preview is available in Settings.',
    'Each bid offers the displayed price. If a rival counters you can raise, bluff once or fold. A lowered paddle is close to the limit. A sweating rival is within $20. A bluff wins if its pressure covers the gap. Otherwise their ceiling goes up $8.',
    'Trade an eligible shelf piece at 75% of ticket for an immediate win. Rivals remember which families you keep buying. Win other families or skip to throw them off. Folding loses only that lot. Skip an auction to earn $18 polishing the gavel.',
  ],
  [
    'Shelves',
    'Select anything to see what it does. Drag to swap, or click a piece twice and then its destination. Click an empty slot to put the selected piece there. Undo reverses the most recent move or repair.',
    'The delivery tray clears every night for 25% of each ticket. Place valuable pieces on the shelves to keep them and activate their powers. Orange ! means scuffed, ★ means mint, R means replica. Repair a piece to make it mint.',
    'Touching means up, down, left or right. “Left” means next door in the same row. Labels A1, B1, C1 run left to right. Extra shelf space comes from rent payments, upgrades and feeding your wardrobe.',
  ],
  [
    'Selling',
    'Each visitor buys one piece. Select a piece and a buyer, then sell. A specialist pays the shown premium for the right family and 16% less for others. Felix offers face value. Regulars are easier to persuade.',
    'Haggle once per customer for a chance at an extra 30% of the ticket or a penalty of 22%. You may switch offers afterward. The Sell button includes immediate midnight income. See breakdown to check your total.',
    'Each week, sell three mint originals of the current house family to matching buyers for an $80 bonus and a guild badge.',
  ],
  [
    'Midnight',
    'At close, and whenever a clock rings, shelf effects fire once from top left to bottom right. New pieces wait for the next chime. The tray never rings. Replicas sell for 55% but keep their powers.',
    'Try leaving the duck to the left of the copier. Any sale with a cuckoo clock on display rings midnight. A new duck appears. Put the wardrobe later in the row and it eats the duck to expand your shop.',
    'Haunted tills double other sales but attract ghosts. At five ghosts Rev. Crumb wants $30 plus $28 per ghost or your most valuable shelf piece. Then he clears the shop of spirits.',
  ],
  [
    'Rent & keys',
    'Pay rent every fifth night. Choose a permanent upgrade or $100. Finish seven leases to own the building. If a lease ends badly you can restart that week with the same lots.',
    'Your catalogue and best sale survive new games. Enter a seed to repeat a particular campaign.',
    'Controls · B catalogue · L ledger · ? guide · Esc options or close. In the shop use M to move, Z to undo, R to repair, 1–4 to choose a buyer, N to close.',
  ],
];
function Guide() {
  const [index, pick] = useState(0);
  return (
    <>
      <div className="es-overline">
        Field guide · {index + 1} of {lessons.length}
      </div>
      <h2>{lessons[index][0]}</h2>
      <div className="es-lessons">
        {lessons[index].slice(1).map((p, j) => (
          <p key={j}>{p}</p>
        ))}
      </div>
      <div className="es-row">
        <button disabled={!index} onClick={() => pick(index - 1)}>
          <ChevronLeft /> Previous
        </button>
        <button className="es-go" onClick={() => pick((index + 1) % lessons.length)}>
          {lessons[(index + 1) % lessons.length][0]} <ChevronRight />
        </button>
      </div>
    </>
  );
}
function Book({ archive }: { archive?: ArchiveData }) {
  const [id, select] = useState(0),
    seen = archive?.seen ?? [],
    school = family(id);
  return (
    <>
      <div className="es-overline">Collected across all games</div>
      <h2>
        Catalogue · {seen.length} / {names.length}
      </h2>
      <div className="es-booktabs">
        {houses.map((h, i) => (
          <button key={h.name} aria-pressed={school === i} onClick={() => select(i * 16)}>
            {h.school}
          </button>
        ))}
      </div>
      <div className="es-book">
        <div className="es-bookgrid">
          {Array.from({ length: 16 }, (_, n) => school * 16 + n).map((i) => (
            <button key={i} onClick={() => select(i)} aria-pressed={id === i}>
              {seen.includes(i) ? <Picture id={i} /> : <span>№ {i + 1}</span>}
            </button>
          ))}
        </div>
        <div className="es-bookpage">
          <div className="es-overline">№ {id + 1}</div>
          {seen.includes(id) ? (
            <>
              <Picture id={id} />
              <h3>{names[id]}</h3>
              <b>{money(base(id))} · Sound original</b>
              <p>{rule(id)}</p>
              <i>{provenance[id % provenance.length]}</i>
            </>
          ) : (
            <>
              <LockKeyhole />
              <h3>Unknown piece</h3>
              <p>Inspect or buy lockers at {houses[school].name} to fill this page.</p>
            </>
          )}
        </div>
      </div>
      <small>
        Best sale {money(archive?.best ?? 0)} · Shops owned {archive?.wins ?? 0}
      </small>
    </>
  );
}
function Ledger({ s }: { s: Data }) {
  const w = week(s);
  return (
    <>
      <div className="es-overline">
        {modes[s.difficulty][0]} · Seed {s.seed}
      </div>
      <h2>{houses[w].name}</h2>
      <p>{houses[w].rule}</p>
      <div className="es-account">
        <div>
          Door opens<b>{money(s.cashStart)}</b>
        </div>
        <div>
          Trading day {s.day}
          <b>{money(s.cash - s.cashStart)}</b>
        </div>
        <div>
          Cash now<b>{money(s.cash)}</b>
        </div>
        <div>
          Rent · Day {(w + 1) * 5}
          <b>{s.paid ? 'Paid' : money(s.rent)}</b>
        </div>
      </div>
      <p>
        Sell three mint {houses[w].school.toLowerCase()} originals to matching collectors by rent night for $80.
        Progress · {s.job} / 3.
      </p>
      {s.perks.map((i) => (
        <p key={i}>
          <b>{upgrades[i].title}</b> · {upgrades[i].detail}
        </p>
      ))}
      {!!s.logs.length && (
        <div className="es-summarylog">
          {s.logs.map((l, i) => (
            <div key={i}>
              {l.line}
              <b>{l.change ? money(l.change) : '✦'}</b>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
