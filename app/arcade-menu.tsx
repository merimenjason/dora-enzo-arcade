'use client';
// The arcade menu: the marquee with search, the genre shelf down the side, "continue playing" and the recently
// played cabinets, and the grid of every game. The chosen genre and the search go in the address
// (?genre=puzzle&q=snow) so a filtered list can be bookmarked or shared. Every game stays one card in the grid, in
// arcade order, and keeps its arcade number whatever is showing; the grid is never paged, so search and the genre
// shelf are the way through a big collection.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GENRES, GENRE_OF, type GenreId } from './arcade-genres';
import { iconFor, inWords, slugOf } from './arcade-icons';

export type Game = { href: string; title: string; tag: string; blurb: string; color: string; art: string };
type Pick = GenreId | 'all';

// The last game picked, kept from the first menu, and the few picked before it (newest first).
const LAST = 'arcade-last-game-v1';
const RECENT = 'arcade-recent-v1';
const RECENT_MAX = 6;
// The newest cabinets, at the end of GAMES, wear a NEW sticker.
const NEWEST = 6;

const label = (tag: string) => tag.replace(/^NEW · /, '');
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, '');

function readRecent(games: Game[]): string[] {
 try {
  const list: unknown = JSON.parse(localStorage.getItem(RECENT) ?? '[]');
  const known = (h: unknown): h is string => typeof h === 'string' && games.some((g) => g.href === h);
  const recent = Array.isArray(list) ? list.filter(known) : [];
  const last = localStorage.getItem(LAST);
  if (known(last) && recent[0] !== last) return [last, ...recent.filter((h) => h !== last)].slice(0, RECENT_MAX);
  return recent.slice(0, RECENT_MAX);
 } catch { return []; }
}

function remember(href: string, games: Game[]) {
 if (!games.some((g) => g.href === href)) return;
 try {
  localStorage.setItem(LAST, href);
  localStorage.setItem(RECENT, JSON.stringify([href, ...readRecent(games).filter((h) => h !== href)].slice(0, RECENT_MAX)));
 } catch {}
}

/** A game's picture: its pixel-art icon, or the shared arcade cabinet showing its colour and emoji. */
export function GameArt({ game, size = 128 }: { game: Game; size?: number }) {
 const icon = iconFor(game.href);
 const [broken, setBroken] = useState(false);
 // An icon that failed before the page hydrated never fires onError, so look at it once when it mounts.
 const checkFailed = useCallback((img: HTMLImageElement | null) => { if (img?.complete && !img.naturalWidth) setBroken(true); }, []);
 if (icon && !broken) return <img ref={checkFailed} className="arcade-icon" src={icon} alt="" width={size} height={size} loading="lazy" decoding="async" draggable={false} onError={() => setBroken(true)}/>;
 return <span className="arcade-cabinet" style={{ width: size, height: size }}>
  <span className="arcade-cabinet-marquee"/>
  <span className="arcade-cabinet-screen"><span>{game.art}</span></span>
  <img src="/arcade/cabinet.png" alt="" width={size} height={size} draggable={false}/>
 </span>;
}

function GenreIcon({ id }: { id: string }) {
 return <img className="arcade-genre-icon" src={`/arcade/genres/${id}.png`} alt="" width={32} height={32} draggable={false}/>;
}

export default function ArcadeMenu({ games }: { games: Game[] }) {
 const [pick, setPick] = useState<Pick>('all');
 const [query, setQuery] = useState('');
 const [recent, setRecent] = useState<string[]>([]);
 const [peek, setPeek] = useState<Game | null>(null);
 const [about, setAbout] = useState<Game | null>(null);
 const search = useRef<HTMLInputElement>(null);
 const dialog = useRef<HTMLDialogElement>(null);

 const index = useMemo(() => new Map(games.map((g, i) => [g.href, i])), [games]);
 const haystack = useMemo(() => new Map(games.map((g) => [g.href, fold([g.title, g.tag, g.blurb,
  ...(GENRE_OF[g.href] ?? []).map((id) => GENRES.find((x) => x.id === id)?.label ?? '')].join(' '))])), [games]);

 // Read the address and this device's history once the page is in the browser.
 useEffect(() => {
  const params = new URLSearchParams(location.search);
  const g = params.get('genre');
  if (GENRES.some((x) => x.id === g)) setPick(g as GenreId);
  setQuery(params.get('q') ?? '');
  // Coming back through a game's arcade link also counts, in case its card was tapped before this page woke up.
  const from = (() => { try { const r = new URL(document.referrer); return r.origin === location.origin ? r.pathname : ''; } catch { return ''; } })();
  remember(from, games);
  setRecent(readRecent(games));
  const onClick = (e: MouseEvent) => {
   const link = (e.target as Element | null)?.closest?.('a[data-game]');
   if (link) remember(link.getAttribute('href') ?? '', games);
  };
  document.addEventListener('click', onClick);
  return () => document.removeEventListener('click', onClick);
 }, [games]);

 // "/" jumps to the search box from anywhere on the menu.
 useEffect(() => {
  const onKey = (e: KeyboardEvent) => {
   const t = e.target as HTMLElement | null;
   if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !(t && (t.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(t.tagName)))) {
    e.preventDefault();
    search.current?.focus();
   }
  };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
 }, []);

 const writeAddress = useCallback((p: Pick, q: string) => {
  const u = new URL(location.href);
  if (p === 'all') u.searchParams.delete('genre'); else u.searchParams.set('genre', p);
  if (q.trim()) u.searchParams.set('q', q.trim()); else u.searchParams.delete('q');
  history.replaceState(null, '', u);
 }, []);
 const choose = (p: Pick) => { setPick(p); writeAddress(p, query); };
 const type = (q: string) => { setQuery(q); writeAddress(pick, q); };
 const reset = () => { setPick('all'); setQuery(''); writeAddress('all', ''); search.current?.focus(); };

 const words = fold(query).split(/\s+/).filter(Boolean);
 const matches = (g: Game) => words.every((w) => haystack.get(g.href)!.includes(w));
 const inGenre = (g: Game, p: Pick) => p === 'all' || (GENRE_OF[g.href]?.includes(p) ?? false);
 const shown = games.filter((g) => inGenre(g, pick) && matches(g));
 const count = (p: Pick) => games.filter((g) => inGenre(g, p) && matches(g)).length;
 const filtered = pick !== 'all' || words.length > 0;
 const pickLabel = pick === 'all' ? 'All games' : GENRES.find((g) => g.id === pick)!.label;

 const last = games.find((g) => g.href === recent[0]);
 const earlier = recent.slice(1).map((h) => games.find((g) => g.href === h)).filter((g): g is Game => !!g);
 const played = new Set(recent);
 const newest = new Set(games.slice(-NEWEST).map((g) => g.href));

 const open = (g: Game) => { setAbout(g); requestAnimationFrame(() => dialog.current?.showModal()); };
 const total = inWords(games.length);

 return <>
  <header className="arcade-marquee">
   <div className="arcade-lights" aria-hidden="true">{Array.from({ length: 22 }, (_, i) => {
    const t = (i % 11) / 10; // two swags of wire, eleven bulbs on each
    return <i key={i} style={{ '--sag': 4 * t * (1 - t) } as React.CSSProperties}/>;
   })}</div>
   <div className="arcade-decor" aria-hidden="true">
    <span className="arcade-cabinet arcade-decor-cab" style={{ width: 128, height: 128, '--game-color': '#f6b94f' } as React.CSSProperties}>
     <span className="arcade-cabinet-marquee"/><span className="arcade-cabinet-screen"><span>🐾</span></span>
     <img src="/arcade/cabinet.png" alt="" width={128} height={128} draggable={false}/>
    </span>
    <img src="/arcade/plant.png" alt="" width={64} height={80} draggable={false}/>
   </div>
   <div className="arcade-sign">
    <img className="arcade-mascot arcade-mascot-dora" src="/arcade/dora.png" alt="" width={62} height={84} draggable={false}/>
    <h1 className="arcade-logo"><img src="/arcade/logo.png" alt="Dora & Enzo's Arcade" width={336} height={102} draggable={false}/></h1>
    <img className="arcade-mascot arcade-mascot-enzo" src="/arcade/enzo.png" alt="" width={62} height={84} draggable={false}/>
   </div>
   <p className="arcade-hero">{total[0].toUpperCase() + total.slice(1)} ways to play. <span>Original browser games starring Dora, a white chinchilla, and Enzo, a grey one. No install, no sign-in.</span></p>
   <div className="arcade-search" role="search">
    <label htmlFor="arcade-search" className="arcade-sr">Search games</label>
    <img src="/arcade/genres/search.png" alt="" width={32} height={32} draggable={false}/>
    <input ref={search} id="arcade-search" type="search" value={query} placeholder={`Search ${games.length} games…`} autoComplete="off" spellCheck={false}
     onChange={(e) => type(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape' && query) { e.preventDefault(); type(''); } }}/>
    <kbd aria-hidden="true">/</kbd>
   </div>
  </header>

  <div className="arcade-floor">
   <aside className="arcade-side">
    <div className="arcade-filter" role="group" aria-label="Filter games by genre">
     <button type="button" aria-pressed={pick === 'all'} onClick={() => choose('all')}><GenreIcon id="all"/><b>All Games</b> <span>{count('all')}</span></button>
     {GENRES.map((g) => <button key={g.id} type="button" data-genre={g.id} aria-pressed={pick === g.id} onClick={() => choose(g.id)}><GenreIcon id={g.id}/><b>{g.label}</b> <span>{count(g.id)}</span></button>)}
    </div>
    <div className="arcade-peek" aria-hidden="true">
     {peek ? <>
      <div className="arcade-peek-art" style={{ '--game-color': peek.color } as React.CSSProperties}><GameArt game={peek} size={128}/></div>
      <strong>{peek.title}</strong>
      <small>No. {String(index.get(peek.href)! + 1).padStart(2, '0')} · {label(peek.tag)}</small>
      <p>{peek.blurb}</p>
     </> : <>
      <div className="arcade-peek-art arcade-peek-pair"><img src="/arcade/dora.png" alt="" width={62} height={84}/><img src="/arcade/enzo.png" alt="" width={62} height={84}/></div>
      <strong>Pick a cabinet</strong>
      <p>Point at a game, or move to it with Tab, to read about it here. Every card opens its game.</p>
     </>}
    </div>
   </aside>

   <main className="arcade-main" id="games">
    {last && !words.length && <section className="arcade-recent" aria-label="Your games">
     <a href={last.href} data-game className="arcade-continue" style={{ '--game-color': last.color } as React.CSSProperties}>
      <span className="arcade-continue-art" aria-hidden="true"><GameArt game={last} size={128}/></span>
      <span className="arcade-continue-text"><small>CONTINUE PLAYING</small><strong>{last.title}</strong><em>{label(last.tag)}</em></span>
      <span className="arcade-play">PLAY ▸</span>
     </a>
     {earlier.length > 0 && <div className="arcade-earlier">
      <h2>Recently played</h2>
      <ul>{earlier.map((g) => <li key={g.href}><a href={g.href} data-game style={{ '--game-color': g.color } as React.CSSProperties}>
       <span aria-hidden="true"><GameArt game={g} size={64}/></span>{g.title}</a></li>)}</ul>
     </div>}
    </section>}

    <div className="arcade-status">
     <h2>{words.length ? <>Results for “{query.trim()}”</> : pickLabel}</h2>
     <p aria-live="polite">{shown.length === games.length ? `${games.length} games` : `Showing ${shown.length} of ${games.length} games`}{words.length > 0 && pick !== 'all' ? ` in ${pickLabel}` : ''}</p>
     {filtered && <button type="button" className="arcade-reset" onClick={reset}>Clear filters ✕</button>}
    </div>

    {shown.length === 0 && <div className="arcade-empty">
     <div aria-hidden="true"><img src="/arcade/dora.png" alt="" width={62} height={84}/><img src="/arcade/enzo.png" alt="" width={62} height={84}/></div>
     <strong>No cabinets match{words.length ? <> “{query.trim()}”</> : ''}{pick !== 'all' ? <> in {pickLabel}</> : ''}.</strong>
     <p>Dora and Enzo looked behind every machine. Try another word, or see the whole arcade.</p>
     <button type="button" className="arcade-reset" onClick={reset}>Show all {games.length} games</button>
    </div>}

    <ul className="arcade-grid" aria-label="Games">
     {shown.map((game) => {
      const n = String(index.get(game.href)! + 1).padStart(2, '0');
      const slug = slugOf(game.href);
      return <li key={game.href} className="arcade-cab" style={{ '--game-color': game.color } as React.CSSProperties}
       onMouseEnter={() => setPeek(game)}>
       <a href={game.href} data-game className="arcade-card" aria-describedby={`about-${slug}`} onFocus={() => setPeek(game)}>
        <span className="arcade-art" aria-hidden="true"><GameArt game={game}/></span>
        <span className="arcade-number" aria-hidden="true">{n}</span>
        {newest.has(game.href) ? <span className="arcade-badge">New</span> : played.has(game.href) ? <span className="arcade-badge arcade-badge-played">Played</span> : null}
        <strong>{game.title}</strong>
        <small>{label(game.tag)}</small>
       </a>
       <button type="button" className="arcade-info" aria-label={`About ${game.title}`} aria-haspopup="dialog" onClick={() => open(game)}>i</button>
       <p id={`about-${slug}`} hidden>{game.blurb}</p>
      </li>;
     })}
    </ul>
   </main>
  </div>

  <dialog ref={dialog} className="arcade-about" aria-labelledby="arcade-about-title" onClose={() => setAbout(null)}
   onClick={(e) => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
   {about && <div style={{ '--game-color': about.color } as React.CSSProperties}>
    <div className="arcade-about-art" aria-hidden="true"><GameArt game={about} size={128}/></div>
    <small>No. {String(index.get(about.href)! + 1).padStart(2, '0')} · {label(about.tag)}</small>
    <h2 id="arcade-about-title">{about.title}</h2>
    <p>{about.blurb}</p>
    <div className="arcade-about-actions">
     <a href={about.href} data-game className="arcade-about-play">Play {about.title} ▸</a>
     <button type="button" onClick={() => dialog.current?.close()}>Close</button>
    </div>
   </div>}
  </dialog>
 </>;
}
