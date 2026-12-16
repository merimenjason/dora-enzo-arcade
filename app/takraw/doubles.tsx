// Takraw · doubles: its cards. The Doubles Cup (the four rounds, the next rival, the trophy), the one short card before a
// first match, the clubs for a quick one, and the result. The rules and the draw are in lib/takraw-doubles.ts; the page
// in ./page.tsx runs the match.
import { useState } from 'react';
import { ALL_CLUBS, seasonOf, type Club } from '@/lib/takraw-data';
import type { DuoResult, Save, Stats } from '@/lib/takraw-game';
import { CUP, DUO_OPENS, ROUNDS, cupRival, cupState, duoScouting, lossesOf, playedIn, roundOf, type Cup } from '@/lib/takraw-doubles';
import './doubles.css';

const club = (id: string): Club => ALL_CLUBS.find((c) => c.id === id)!;
const TROPHY = '/takraw/doubles-trophy.webp';
const Cap = ({ c }: { c: Club }) => <img src={c.capImg} style={c.capFilter ? { filter: c.capFilter } : undefined} alt="" />;
/** `round one`, `the final` */
const at = (r: number) => (r < 2 ? '' : 'the ') + ROUNDS[r].name.toLowerCase();
const chance = (c: Cup) => (lossesOf(c) ? 'You have used your second chance: lose again and the cup is over.' : 'Your first loss is forgiven: you play that round again. A second loss, in any round, ends the cup.');

/** the menu entry's second line */
export function duoMenuLine(P: Save): { open: boolean; txt: string; go: string } {
  if (!P.beaten[DUO_OPENS]) return { open: false, txt: 'Two against two. Win the national cup to open it.', go: 'Locked' };
  const c = P.doubles?.cur;
  return c && cupState(c) === 'on' ? { open: true, txt: `Doubles Cup · ${ROUNDS[roundOf(c)].name}: the ${cupRival(c).short}`, go: 'Continue' } : { open: true, txt: 'Just Dora and Enzo against two. Win the cup, or play one match.', go: 'Play' };
}

/** the cup's four rounds, left to right: won with the score, the next one marked */
function Rounds({ c }: { c: Cup }) {
  const cur = roundOf(c), on = cupState(c) === 'on';
  return <ol className="tk-dround" id="dRounds">{c.rivals.map((id, r) => { const k = club(id), ms = playedIn(c, r), last = ms[ms.length - 1], won = r < cur, out = !on && r === cur;
    return <li key={id} className={won ? 'tk-dw' : out ? 'tk-dl' : r === cur ? 'tk-dnext' : ''}><em>{ROUNDS[r].name}</em><Cap c={k} /><span>{k.short}</span><b>{won ? `Won ${last.us}–${last.them}` : last ? `Lost ${last.us}–${last.them}${on ? ', play again' : ''}` : r === cur && on ? 'Next' : 'To come'}</b></li>; })}</ol>;
}

export function DuoCard({ P, onDraw, onPlay, onQuick, onAbandon, onBack }: { P: Save; onDraw: () => void; onPlay: () => void; onQuick: () => void; onAbandon: () => void; onBack: () => void }) {
  const [arm, setArm] = useState(false), d = P.doubles, c = d?.cur, state = c ? cupState(c) : null, rival = c && state === 'on' ? cupRival(c) : null, know = rival ? duoScouting(rival) : null;
  const won = !!d?.won && <p className="tk-dwon" id="dWon"><img src={TROPHY} alt="" /><b>Doubles Cups won</b> {d.won}</p>;
  const tail = <><button type="button" id="dQuick" onClick={onQuick}>Quick doubles</button><button type="button" id="bk" onClick={onBack}>Menu</button></>;
  if (c && state === 'won') return <div className="tk-duo tk-dchamp"><img className="tk-dtrophy" id="dTrophy" src={TROPHY} alt="The Doubles Cup: two bronze shoes holding up one rattan ball" />
    <div><h2 id="dTitle">Doubles Cup champions!</h2><p>Two players, the whole court, and four clubs beaten. The trophy is yours, with {CUP.coins} coins.</p><Rounds c={c} />{won}
      <div className="tk-row"><button className="tk-go" type="button" id="dDraw" onClick={onDraw}>Draw a new cup</button>{tail}</div></div></div>;
  return <div className="tk-duo"><h2 id="dTitle">{rival ? `Doubles Cup · ${ROUNDS[roundOf(c!)].name}` : c ? `Out of the cup in ${at(roundOf(c))}` : 'Doubles'}</h2>
    {c ? <><Rounds c={c} />
      {rival && know ? <><div className="tk-dknow" id="dKnow"><Cap c={rival} /><div><h3>{rival.cap} and the {rival.short}</h3><p><b>{know[0]}</b> {know[1]}</p></div></div><p className="tk-dhow" id="dHow">{chance(c)}</p></> : <p id="dOut">That was your second loss. The next cup is a new draw, with two lives again.</p>}</>
      : <div className="tk-dintro"><img src={TROPHY} alt="The Doubles Cup trophy" /><ul id="dRules"><li><b>Two against two.</b> Just Dora and Enzo, on the full court. One game to 11, win by two.</li><li><b>The Doubles Cup.</b> Four rounds against clubs you have beaten, each harder than the last. {chance({ n: 0, rivals: [], res: [] })}</li><li><b>Quick doubles.</b> One match against any club you have beaten.</li></ul></div>}
    {won}
    <div className="tk-row">{rival ? <button className="tk-go" type="button" id="dPlay" onClick={onPlay}>Play the {rival.short}</button> : <button className="tk-go" type="button" id="dDraw" onClick={onDraw}>{c ? 'Draw a new cup' : 'Enter the Doubles Cup'}</button>}{tail}
      {rival && <button type="button" className="tk-oquit" id="dQuit" onClick={() => { if (arm) onAbandon(); else { setArm(true); setTimeout(() => setArm(false), 4000); } }}>{arm ? 'Press again to give up this cup' : 'Abandon cup'}</button>}</div></div>;
}

/** the one thing that is new, once, before a first match */
export function DuoHow({ onPlay, onBack }: { onPlay: () => void; onBack: () => void }) {
  return <><h2 id="dTitle">Two of you, the whole court</h2>
    <div className="tk-talk"><img src="/takraw/coach.jpg" alt="" /><div><p className="tk-who">Cikgu Salleh</p><p className="tk-line">Same keys, one new job. After your kick goes over the net, you still have that player, so keep running: stand where your partner isn’t.</p></div></div>
    <p className="tk-twist" id="dHowTxt"><strong>How</strong> A green <b>COVER</b> ring shows the spot: the net for Dora, the back for Enzo. Once they set the ball up you are Dora, to block, and Enzo covers behind her.</p>
    <div className="tk-row"><button className="tk-go" type="button" id="dGo" onClick={onPlay}>Play</button><button type="button" id="bk" onClick={onBack}>Back</button></div></>;
}

/** the clubs already beaten, for one match */
export function DuoQuick({ P, onPick, onBack }: { P: Save; onPick: (id: string) => void; onBack: () => void }) {
  const cs = ALL_CLUBS.filter((c) => P.beaten[c.id] && seasonOf(c.id) !== 2);
  return <div className="tk-duo"><h2 id="dTitle">Quick doubles</h2><p>One game to 11 against two from any club you have beaten.</p>
    <div className={`tk-dclubs${cs.length > 24 ? ' tk-dmany' : ''}`} id="dClubs">{cs.map((c, i) => <button key={c.id} type="button" data-club={c.id} data-first={i === 0 || undefined} onClick={() => onPick(c.id)}><Cap c={c} /><span>{c.short}</span></button>)}</div>
    <div className="tk-row"><button type="button" id="bk" onClick={onBack}>Back</button></div></div>;
}

export function DuoDone({ r, st, onNext, onAgain, onBack }: { r: DuoResult; st: Stats; onNext: () => void; onAgain: () => void; onBack: () => void }) {
  const c = club(r.club), won = r.us > r.them, winners = st.kills + st.gunting + st.sunbacks + st.drops;
  const next = !r.cup ? '' : r.state === 'won' ? 'That was the final. The Doubles Cup is yours!' : r.state === 'lost' ? 'That was your second loss, so the cup ends here.' : won ? `Next up in ${at(r.round + 1)}: the ${cupRival(r.cup).short}.` : 'You get one second chance, and this is it: play the round again.';
  return <div className="tk-duo"><h2 id="dTitle">{won ? `You win ${r.us}–${r.them}!` : `The ${c.short} win ${r.them}–${r.us}.`}</h2>
    {r.cup && <><Rounds c={r.cup} /><p id="dNext"><b>{next}</b></p></>}
    <p id="dCoins">You earned {r.coins - r.trophy} coins{r.trophy ? `, and ${r.trophy} more for the trophy` : ''}. {st.aces} ace{st.aces === 1 ? '' : 's'}, {winners} winning spike{winners === 1 ? '' : 's'}, {st.stuffs} stuff block{st.stuffs === 1 ? '' : 's'}, longest rally {st.longest} touches.</p>
    <div className="tk-row">{r.cup ? <button className="tk-go" type="button" id="dCont" onClick={onNext}>{r.state === 'won' ? 'Lift the trophy' : 'Continue'}</button> : <><button className="tk-go" type="button" id="dAgain" onClick={onAgain}>Rematch</button><button type="button" id="bk" onClick={onBack}>Doubles</button></>}</div></div>;
}
