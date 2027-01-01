// Definitely Not Sheep: the small pictures on the screen.
import type { Stroke } from '@/lib/sheep-icons';

/** the counter's sheep, and every other number of sheep */
export const Head = () => (
  <svg viewBox="0 0 24 20" className="dns-head" aria-hidden>
    <path d="M4 9a4 4 0 0 1 4-5 5 5 0 0 1 8 0 4 4 0 0 1 4 5 4 4 0 0 1-3 5H7a4 4 0 0 1-3-5z" fill="#fff" />
    <ellipse cx="12" cy="12.5" rx="4" ry="5" fill="#1a1b20" />
    <circle cx="10.5" cy="11" r=".9" fill="#fff" />
    <circle cx="13.5" cy="11" r=".9" fill="#fff" />
  </svg>
);
/** a wolf: whoever hangs under this face has been carried off */
export const Wolf = () => (
  <svg viewBox="0 0 24 22" className="dns-wolf" aria-hidden>
    <path d="M4.500 2 8.500 6.500C10.500 5.600 13.500 5.600 15.500 6.500L19.500 2C21 6 21 10 19.500 12.500L12 21 4.500 12.500C3 10 3 6 4.500 2z" fill="#8d97ad" />
    <path d="M12 21 8.200 14.500C9.500 13 14.500 13 15.800 14.500z" fill="#e6e9f0" />
    <path d="M7.200 9.600 10.600 11.300 8.200 12.200zM16.800 9.600 13.400 11.300 15.800 12.200z" fill="#ffd23c" />
    <ellipse cx="12" cy="19" rx="1.9" ry="1.500" fill="#17181d" />
  </svg>
);
/** a ball of wool: the money */
export const Wool = () => (
  <svg viewBox="0 0 24 24" className="dns-ball" aria-hidden fill="none" stroke="#17181d" strokeWidth="1.5" strokeLinecap="round">
    <circle cx="11.5" cy="12" r="8.6" fill="#ffd98a" />
    <path d="M4.5 8.5c4 0 10 3 12.500 9M7 4.800c4 .8 10 5 11.800 9.500M3.400 13.500c3 .2 6 2.200 7.600 6.200M19 16.500c1.500 1 2.500 2.500 4 2" />
  </svg>
);
export const Pic = ({ of }: { of: Stroke[] }) => (
  <svg viewBox="0 0 100 64" aria-hidden fill="none" strokeLinecap="round" strokeLinejoin="round">
    {of.map((q, i) => (
      <path key={i} d={q.d} fill={q.w ? 'none' : 'currentColor'} stroke={q.w ? 'currentColor' : 'none'} strokeWidth={q.w} />
    ))}
  </svg>
);
/** what a wolf thinks: laughing, unsure, terrified, or nothing, for it sleeps. The page shows one of them */
export const Thought = () => (
  <svg viewBox="0 0 64 64" aria-hidden>
    <path className="b" d="M32 3 C50 3 61 14 61 28 C61 42 50 52 38 52 L32 62 L26 52 C14 52 3 42 3 28 C3 14 14 3 32 3 Z" />
    <g className="laugh">
      <path d="M13 24 Q19 15 25 24 M39 24 Q45 15 51 24" />
      <path className="f" d="M15 30 H49 C48 43 40 47 32 47 C24 47 16 43 15 30 Z" />
      <path className="w" d="M19 31 H45 V35 H19 Z" />
    </g>
    <g className="unsure">
      <circle className="f" cx="21" cy="25" r="4" />
      <circle className="f" cx="43" cy="25" r="4" />
      <path d="M13 17 L25 14 M39 12 L51 16 M20 40 Q26 34 32 40 T44 40" />
    </g>
    <g className="terror">
      <circle className="w o" cx="20" cy="22" r="9" />
      <circle className="w o" cx="44" cy="22" r="9" />
      <circle className="f" cx="20" cy="23" r="2.6" />
      <circle className="f" cx="44" cy="23" r="2.6" />
      <ellipse className="f" cx="32" cy="41" rx="7" ry="8" />
    </g>
    <g className="sleep">
      <path d="M12 17 H27 L12 35 H27 M33 15 H43 L33 27 H43 M46 28 H53 L46 37 H53" />
    </g>
  </svg>
);
export const Bell = ({ on }: { on: boolean }) => (
  <svg viewBox="0 0 24 24" className={on ? 'dns-bell on' : 'dns-bell'} aria-hidden>
    <path d="M12 2.5c-4 0-6 3-6 7 0 4-1.2 6-3 8h18c-1.8-2-3-4-3-8 0-4-2-7-6-7z" />
    <circle cx="12" cy="20" r="2.3" />
  </svg>
);
export const Gate = () => (
  <svg viewBox="0 0 24 24" className="dns-gate" aria-hidden>
    <path d="M3 22V4h18v18M7 21V9l4 2v12M17 21V9l-4 2v12" />
  </svg>
);
/** a fishing net between two posts: it has to go */
export const Net = () => (
  <svg viewBox="0 0 34 24" className="dns-net" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 3v19M31 3v19" strokeWidth="3.2" />
    <path d="M3 6h28M3 18h28M3 12 10 6l14 12 7-6M3 12l7 6L24 6l7 6M17 6v12" />
  </svg>
);
/** something for Dora alone */
export const Lever = () => (
  <svg viewBox="0 0 26 24" className="dns-lever" aria-hidden fill="none" stroke="#17181d" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 16 19 5" strokeWidth="4" />
    <circle cx="19.500" cy="4.800" r="3.200" fill="#ff2b3d" />
    <path d="M4 21c0-7 16-7 16 0z" fill="#d9a055" />
  </svg>
);
/** Enzo's horn: it opens to a voice */
export const Horn = () => (
  <svg viewBox="0 0 34 24" className="dns-horn" aria-hidden fill="none" stroke="#17181d" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 7.500 3.500 6C9 9.500 14 9 20 3.500L23.500 13C17 15.500 8 14 2 7.500z" fill="#d9a055" />
    <path d="M27 3.500c2 2 2.500 5 1.500 8M30.500 1.500c3 3.500 3 9 .5 12.500" />
  </svg>
);
