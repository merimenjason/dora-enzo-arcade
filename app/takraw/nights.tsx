// Takraw · Captain's nights: their cards. The list of twelve (locked, open, starred), the night's card before it starts,
// the one short card before the first night, the rule strip shown all match, and the result. The nights, the unlock and
// the star are in lib/takraw-nights.ts; the page in ./page.tsx runs the match.
import type { Save } from '@/lib/takraw-game';
import type { NightResult } from '@/lib/takraw-game';
import { seasonOf, type Club } from '@/lib/takraw-data';
import { NIGHT, NIGHTS, NIGHTS_OPEN, RULE_NAME, nightClubOf, nightOf, nightOpen, nightsOpen } from '@/lib/takraw-nights';
import './nights.css';

const Cap = ({ c }: { c: Club }) => <img src={c.capImg} style={c.capFilter ? { filter: c.capFilter } : undefined} alt="" />;
const starsOf = (P: Save) => P.nights?.stars ?? [];

/** the menu entry's second line */
export function nightsMenuLine(P: Save): { open: boolean; txt: string; go: string } {
  if (!nightsOpen(P.beaten)) return { open: false, txt: `One rule a night at the void deck. Beat ${nightClubOf(nightOf(NIGHTS_OPEN)!).cap} in the story to open it.`, go: 'Locked' };
  const s = starsOf(P).length, open = NIGHTS.filter((n) => nightOpen(P.beaten, n.id)).length;
  return { open: true, txt: `One rule a night, first to 7 · ${s} of ${NIGHTS.length} stars`, go: 'Play' };
}

/** the twelve: open ones to play, starred ones to replay, locked ones naming the captain who opens them */
export function NightsList({ P, onPick, onBack }: { P: Save; onPick: (id: string) => void; onBack: () => void }) {
  const stars = starsOf(P);
  return <div className="tk-nights"><h2 id="nTitle">Captain’s nights <span className="tk-nstars" id="nStars">★ {stars.length} of {NIGHTS.length}</span></h2>
    <p className="tk-nsub">Captains you have beaten come to the Block 92 void deck, each with one rule. Keep it and win to 7 for a star. Break it and the point is theirs.</p>
    <div className="tk-nlist" id="nList">{NIGHTS.map((n, i) => { const c = nightClubOf(n), open = nightOpen(P.beaten, n.id), got = stars.includes(n.id);
      return <button key={n.id} type="button" className={`tk-ncard${got ? ' tk-ngot' : ''}${open ? '' : ' tk-nlock'}`} data-night={n.id} data-first={i === 0 || undefined} disabled={!open} onClick={() => onPick(n.id)}>
        <Cap c={c} /><span className="tk-nnum">Night {i + 1}{got ? ' · ★' : ''}</span><strong>{RULE_NAME[n.rule]}</strong>
        <span className="tk-nwho">{open ? `${c.cap} · ${c.short}` : `Beat ${c.cap}’s ${c.short} to open${seasonOf(c.id) > 1 ? ` (season ${seasonOf(c.id)})` : ''}`}</span></button>; })}</div>
    <div className="tk-row"><button type="button" id="bk" onClick={onBack}>Menu</button></div></div>;
}

/** the night's card: the captain, the rule, and what wins the star */
export function NightCard({ P, id, onPlay, onBack }: { P: Save; id: string; onPlay: () => void; onBack: () => void }) {
  const n = nightOf(id)!, c = nightClubOf(n), i = NIGHTS.indexOf(n), got = starsOf(P).includes(id);
  return <div className="tk-nights"><h2 id="nTitle">Night {i + 1}: {RULE_NAME[n.rule]}</h2>
    <div className="tk-talk"><Cap c={c} /><div><p className="tk-who">{c.cap}, {c.name}</p><p className="tk-line" id="nWhy">{n.why}</p></div></div>
    <p className="tk-twist tk-nrule" id="nRule"><strong>The rule</strong> {n.txt}</p>
    <p className="tk-nwin" id="nWin">{got ? `Star won ★. Play it again any time, just for fun: a replay pays no coins.` : `Win to ${NIGHT.to} and the star is yours, with ${NIGHT.coins} coins the first time. Break the rule and the point goes to them.`}</p>
    <div className="tk-row"><button className="tk-go" type="button" id="nPlay" onClick={onPlay}>{got ? 'Play again' : 'Play the night'}</button><button type="button" id="bk" onClick={onBack}>Back</button></div></div>;
}

/** once, before the first night: where the rule is, and what happens when it bites */
export function NightHow({ onPlay, onBack }: { onPlay: () => void; onBack: () => void }) {
  return <div className="tk-nights"><h2 id="nTitle">How a captain’s night works</h2>
    <ul className="tk-nhow" id="nHow">
      <li><b>One rule.</b> It sits in the gold strip at the top of the court all match, so you never have to remember it.</li>
      <li><b>Break it, and the point is theirs.</b> The referee blows the whistle and the strip flashes red.</li>
      <li><b>First to {NIGHT.to}.</b> No deuce and no Sepak meter. Win, and the night’s star is yours.</li>
    </ul>
    <div className="tk-row"><button className="tk-go" type="button" id="nGo" onClick={onPlay}>Got it, play</button><button type="button" id="bk" onClick={onBack}>Back</button></div></div>;
}

/** the rule, on court, all match: with what was last used, where the rule is about repeats */
export function NightStrip({ night, bit }: { night: { id: string; txt: string; fouls: number; lastName?: string | number | null }; bit: boolean }) {
  const n = nightOf(night.id)!, rep = n.rule === 'sameLane' || n.rule === 'sameServe' || n.rule === 'sameSet';
  const last = rep && night.lastName != null ? `Last ${n.rule === 'sameLane' ? 'spike' : n.rule === 'sameServe' ? 'serve' : 'set'}: ${night.lastName}` : '';
  return <div className={`tk-nstrip${bit ? ' tk-nbit' : ''}`} id="nightStrip" role="status"><strong>Tonight’s rule</strong><span id="nightRule">{night.txt}</span>
    {(last || night.fouls > 0) && <em id="nightLast">{[last, night.fouls ? `Broken ${night.fouls}×` : ''].filter(Boolean).join(' · ')}</em>}</div>;
}

export function NightDone({ r, onAgain, onNext, next, onList }: { r: NightResult; onAgain: () => void; onNext: () => void; next: string | null; onList: () => void }) {
  const n = nightOf(r.id)!, c = nightClubOf(n);
  return <div className="tk-nights"><h2 id="nTitle">{r.star ? `Star won! ${r.us}–${r.them}` : `${c.cap} takes the night ${r.them}–${r.us}`}</h2>
    {r.star && <p className="tk-nbig" id="nStar">★</p>}
    <p className="tk-nwin" id="nCoins">{r.first ? `First star at this night: +${r.coins} coins.${r.all ? ' That is all twelve stars!' : ''}` : r.star ? 'You already had this star, so a replay pays no coins.' : r.fouls ? 'No star this time. The rule was the hard part: try it again.' : 'No star this time, but you kept the rule all night: try it again.'} {r.fouls ? `The rule bit ${r.fouls} time${r.fouls === 1 ? '' : 's'}.` : r.star ? 'You kept the rule all night.' : ''} Stars: {r.stars} of {NIGHTS.length}.</p>
    <div className="tk-row"><button className={r.star ? '' : 'tk-go'} type="button" id="nAgain" onClick={onAgain}>Replay this night</button>
      {r.star && next && <button className="tk-go" type="button" id="nNext" onClick={onNext}>Next night</button>}
      <button type="button" id="nBack" onClick={onList}>All nights</button></div></div>;
}
