// Takraw · the Toa Payoh Open: its cards. The league (the table, the next match, and the trophy when it is over), the
// squad of five, the match card (the scouting report and the lineup) and the result. The rules, the draw and the table
// are in lib/takraw-open.ts; the page in ./page.tsx runs the match.
import { useState } from 'react';
import { ALL_CLUBS, MATES, type Club } from '@/lib/takraw-data';
import type { OpenResult, Save, Stats } from '@/lib/takraw-game';
import { DIVISIONS, OPEN, OPEN_ART, OPEN_OPENS, OPEN_TARGET, PAIRS, PERK, knownFor, knownLines, legOf, openMates, others, pairOf, placeOf, rivalAt, scouting, suggestLineup, suggestSquad, table, tired, type League, type OpenSave } from '@/lib/takraw-open';
import './open.css';

const club = (id: string): Club => ALL_CLUBS.find((c) => c.id === id)!;
const mate = (id: string) => MATES.find((m) => m.id === id)!;
const name = (id: string) => (id === 'us' ? 'Toa Payoh' : club(id).short);
export const nth = (n: number) => ['1st', '2nd', '3rd', '4th', '5th'][n - 1];
const num = (n: number) => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][n] ?? String(n);
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

/** the menu entry's second line */
export function openMenuLine(P: Save): { open: boolean; txt: string; go: string } {
  if (!P.beaten[OPEN_OPENS]) return { open: false, txt: 'A league against clubs you have beaten. Win the national cup to open it.', go: 'Locked' };
  const o = P.open, L = o?.cur;
  if (!L) return { open: true, txt: 'Four clubs you have beaten, each met twice. Top of the table lifts the trophy.', go: 'Play' };
  if (L.closed) return { open: true, txt: `${DIVISIONS[L.div].name} division: you finished ${nth(L.closed.place)}. A new draw is ready.`, go: 'Play' };
  return { open: true, txt: `${DIVISIONS[L.div].name} division · match ${L.res.length + 1} of ${OPEN.matches}${L.res.length ? ` · ${nth(placeOf(L))} of 5` : ''}`, go: 'Continue' };
}

/** the table, best first; our row is marked */
function Table({ L }: { L: League }) {
  return <table className="tk-otab" id="oTable"><thead><tr><th scope="col" colSpan={2}>Table</th><th scope="col">Played</th><th scope="col">Won</th><th scope="col" title="Points scored less points given away">+/−</th><th scope="col">Pts</th></tr></thead>
    <tbody>{table(L).map((r, i) => <tr key={r.id} className={r.id === 'us' ? 'tk-ous' : ''} data-row={r.id}><td>{i + 1}</td><th scope="row"><i style={{ background: r.id === 'us' ? 'var(--us)' : club(r.id).col }} />{name(r.id)}</th><td>{r.p}</td><td>{r.w}</td><td>{signed(r.d)}</td><td><b>{r.pts}</b></td></tr>)}</tbody></table>;
}
/** the eight matches, left to right: the result of those played, the next one marked */
function Nights({ L }: { L: League }) {
  return <ol className="tk-onights" id="oNights">{Array.from({ length: OPEN.matches }, (_, i) => { const r = L.res[i], c = rivalAt(L, i), won = r && r.us > r.them;
    return <li key={i} className={r ? (won ? 'tk-ow' : 'tk-ol') : i === L.res.length ? 'tk-onext' : ''}><img src={c.capImg} style={c.capFilter ? { filter: c.capFilter } : undefined} alt="" /><span>{c.short}</span><b>{r ? `${won ? 'Won' : 'Lost'} ${r.us}–${r.them}` : i === L.res.length ? 'Next' : i < 4 ? 'First leg' : 'Return'}</b></li>; })}</ol>;
}
const Banner = ({ small }: { small?: boolean }) => <img className={`tk-obanner${small ? ' tk-osmall' : ''}`} src={OPEN_ART.banner} alt="Toa Payoh Open" />;
const Cups = ({ o }: { o: OpenSave }) => { const t = DIVISIONS.map((d, i) => [d.name, o.cups[i]] as const).filter(([, n]) => n); return t.length ? <p className="tk-ocups" id="oCups"><b>Trophies</b> {t.map(([n, k]) => `${n} ${k}`).join(' · ')}</p> : null; };

/** the league: not entered yet, being played, or finished. `fresh`: just finished, so the trophy comes first */
export function OpenCard({ P, onStart, onNext, onAbandon, onBack }: { P: Save; onStart: () => void; onNext: () => void; onAbandon: () => void; onBack: () => void }) {
  const [arm, setArm] = useState(false), o = P.open, L = o?.cur;
  if (!L) return <div className="tk-open"><Banner />
    <h2 id="oTitle">{o?.n ? `${DIVISIONS[o.div].name} division` : 'The Toa Payoh Open'}</h2>
    <ul className="tk-orules" id="oRules"><li><b>Eight matches.</b> Four clubs you have beaten, each met twice. One game to {OPEN_TARGET}, win by two.</li><li><b>One trophy.</b> Three points a win. Top of the table lifts it, and moves up a division.</li><li><b>They remember you.</b> What you repeat the first time, they wait for the second time.</li></ul>
    {o && <Cups o={o} />}
    <div className="tk-row"><button className="tk-go" type="button" id="oStart" onClick={onStart}>{o?.n ? 'Make the next draw' : 'Enter the Open'}</button><button type="button" id="bk" onClick={onBack}>Back</button></div></div>;
  if (L.closed) return <OpenEnd o={o!} L={L} onStart={onStart} onBack={onBack} />;
  const i = L.res.length, c = rivalAt(L, i);
  return <div className="tk-open"><Banner small />
    <h2 id="oTitle">{DIVISIONS[L.div].name} division · {i ? `match ${i + 1} of ${OPEN.matches}` : 'the draw'}</h2>
    <Nights L={L} />
    <Table L={L} />
    <p className="tk-ohow" id="oHow">{L.div < 2 ? `1st lifts the trophy and goes up to the ${DIVISIONS[L.div + 1].name} division` : '1st lifts the trophy'}{L.div ? `; 4th and 5th drop to the ${DIVISIONS[L.div - 1].name} division` : ''}.</p>
    <Cups o={o!} />
    <div className="tk-row"><button className="tk-go" type="button" id="oNext" onClick={onNext}>{L.squad.length ? `Next: the ${c.short}` : 'Pick your squad'}</button><button type="button" id="bk" onClick={onBack}>Menu</button>
      <button type="button" className="tk-oquit" id="oQuit" onClick={() => { if (arm) onAbandon(); else { setArm(true); setTimeout(() => setArm(false), 4000); } }}>{arm ? 'Press again to give up this league' : 'Abandon league'}</button></div></div>;
}

function OpenEnd({ o, L, onStart, onBack }: { o: OpenSave; L: League; onStart: () => void; onBack: () => void }) {
  const c = L.closed!, won = c.place === 1, d = DIVISIONS[L.div].name, next = DIVISIONS[o.div].name;
  return <div className={`tk-open${won ? ' tk-ochamp' : ''}`}>{won ? <img className="tk-otrophy" id="oTrophy" src={OPEN_ART.trophy} alt="The Toa Payoh Open trophy: a silver cup with mosaic dragon playground handles and a rattan ball on the lid" /> : <Banner />}
    <div><h2 id="oTitle">{won ? `${d} division champions!` : `${nth(c.place)} in the ${d} division`}</h2>
      <p id="oMoved">{won ? `The trophy is yours, with ${c.cup} coins. ` : ''}{c.moved > 0 ? `You go up: the next league is in the ${next} division.` : c.moved < 0 ? `You drop to the ${next} division. Win it to come back up.` : won ? 'There is nowhere higher to go, so they are coming for it again.' : `You stay in the ${next} division.`}</p>
      <Table L={L} /><Cups o={o} />
      <div className="tk-row"><button className="tk-go" type="button" id="oStart" onClick={onStart}>Start the next league</button><button type="button" id="bk" onClick={onBack}>Menu</button></div></div></div>;
}

/** five teammates for the whole league */
export function OpenSquad({ P, bench, onPick, onBack }: { P: Save; bench: boolean; onPick: (ids: string[]) => void; onBack: () => void }) {
  const ids = openMates(P.beaten), [sel, setSel] = useState(() => suggestSquad(ids, P.mate, P.train)), left = OPEN.squad - sel.length;
  const pairs = PAIRS.filter((p) => sel.includes(p.a) && sel.includes(p.b));
  return <div className="tk-open"><h2>Pick five for the league</h2>
    <p id="oSquadHow">Each match, one of the five starts beside Dora and Enzo{bench ? ' and one waits on the bench' : ''}. Starting is tiring, so you will need them all. {left ? `Pick ${num(left)} more.` : 'To swap someone in, press one of the five to take them out first.'}</p>
    <div className="tk-osquad" role="group" aria-label="Teammates">{ids.map((id) => { const m = mate(id), on = sel.includes(id);
      return <button key={id} type="button" className={`tk-omate${on ? ' tk-osel' : ''}`} aria-pressed={on} data-m={id} disabled={!on && !left} onClick={() => setSel(on ? sel.filter((x) => x !== id) : [...sel, id])}><img src={m.img} style={m.filter ? { filter: m.filter } : undefined} alt="" /><span><strong>{m.name}</strong><small>{PERK[id]}</small>{P.train[id] ? <em>Trained to level {P.train[id]}</em> : null}</span></button>; })}</div>
    {bench && <p className="tk-opairs" id="oPairs"><b>Pairs</b> {pairs.length ? pairs.map((p) => `${mate(p.a).name} and ${mate(p.b).name}`).join(', ') : 'none in this five'}. <span>With one starting and the other on the bench, the one who comes on is sharper for {OPEN.pair} rallies.</span></p>}
    <div className="tk-row tk-dbtns"><button className="tk-go" type="button" id="oSquadGo" disabled={left !== 0} onClick={() => onPick(ids.filter((id) => sel.includes(id)))}>{left ? `Pick ${num(left)} more` : 'This is the squad'}</button><button type="button" id="bk" onClick={onBack}>Back</button></div></div>;
}

const Energy = ({ n }: { n: number }) => <span className="tk-oen" role="img" aria-label={`Energy ${n} of ${OPEN.full}`}>{[0, 1, 2].map((i) => <i key={i} className={i < n ? 'tk-f' : ''} />)}</span>;

/** before each match: what we know of them, what they remember of us, and who plays */
export function OpenMatchCard({ P, bench, onPlay, onBack }: { P: Save; bench: boolean; onPlay: (start: string, bench: string) => void; onBack: () => void }) {
  const o = P.open!, L = o.cur!, i = L.res.length, c = rivalAt(L, i), k = knownFor(L, i, !!P.beaten.peacock), lines = k ? knownLines(k) : [], was = k ? L.res[i - 4] : null;
  const [[on, off], setUp] = useState<[string, string]>(() => suggestLineup(L, P.train)), pair = bench ? pairOf(on, off) : null;
  const start = (id: string) => setUp([id, id === off ? on : off]), sit = (id: string) => setUp([id === on ? off : on, id]);
  return <div className="tk-open"><h2 id="oTitle">{c.name}<small>Match {i + 1} of {OPEN.matches} · {legOf(i) ? 'return leg' : 'first leg'}{was ? ` · ${was.us > was.them ? `you won the first ${was.us}–${was.them}` : `they won the first ${was.them}–${was.us}`}` : ''}</small></h2>
    <div className="tk-ocols"><div>
      <div className="tk-oscout"><img src={c.capImg} style={c.capFilter ? { filter: c.capFilter } : undefined} alt={`${c.cap}, their captain`} /><div id="oKnow"><h3>What we know</h3>{scouting(c).map(([a, b]) => <p key={a}><b>{a}</b> {b}</p>)}</div></div>
      {k && <div className="tk-omem" id="oMem"><h3>What they remember</h3>
        {!o.told.memory && <p className="tk-ofirst" id="oMemHow">This is your second match against them. They studied the first one, so anything you did over and over is now the worst thing to do.</p>}
        {lines.length ? lines.map(([a, b, d]) => <p key={a}>{a} {b} <b>{d}</b></p>) : <p>You mixed everything up, so they have nothing to wait for. Do it again.</p>}</div>}
      {!k && !o.told.scout && <p className="tk-ofirst" id="oFirst">They will be watching too. Mix up your serves and spikes tonight (hold ←, → or no arrow as you press Space): what you repeat, they remember when you meet again.</p>}
    </div><div>
      <h3>Who plays</h3>
      <div className="tk-oline" role="group" aria-label="Lineup">{L.squad.map((id) => { const m = mate(id), e = L.energy[id], t = tired(L, id);
        return <div key={id} className={id === on ? 'tk-ostart' : bench && id === off ? 'tk-obench' : ''} data-m={id}><img src={m.img} style={m.filter ? { filter: m.filter } : undefined} alt="" /><span><strong>{m.name}{pair && (id === on || id === off) && <em className="tk-opair">Pair</em>}</strong><small>{PERK[id]}</small></span>
          <span className="tk-oenb"><Energy n={e} /><small className={t ? 'tk-otired' : ''}>{t ? 'Tired' : 'Energy'}</small></span>
          <button type="button" aria-pressed={id === on} data-start={id} onClick={() => start(id)}>{id === on ? 'Starts' : 'Start'}</button>{bench && <button type="button" aria-pressed={id === off} data-bench={id} onClick={() => sit(id)}>Bench</button>}</div>; })}</div>
      <p className="tk-ohow" id="oEnergy">{pair ? <><b>{pair.name}:</b> {mate(off).name} comes on a step sharper for {OPEN.pair} rallies. </> : null}{tired(L, on) ? `${mate(on).name} is tired: none of the training counts until a match off. ` : ''}Starting costs 2 energy{bench ? ', coming on costs 1' : ''}. A match off gives 1 back.</p>
    </div></div>
    <div className="tk-row tk-dbtns"><button className="tk-go" type="button" id="oPlay" onClick={() => onPlay(on, bench ? off : '')}>Play</button><button type="button" id="bk" onClick={onBack}>Back to the table</button></div></div>;
}

/** after a match: the score, what they will remember of it, tonight's other results and the table */
export function OpenDone({ r, st, onNext }: { r: OpenResult; st: Stats; onNext: () => void }) {
  const L = r.league, c = club(r.club), won = r.us > r.them, lines = r.noted ? knownLines(r.noted) : [];
  return <div className="tk-open"><h2 id="oTitle">{won ? `You win ${r.us}–${r.them}!` : `The ${c.short} win ${r.them}–${r.us}.`}</h2>
    <p id="oCoins">You earned {r.coins - r.cup} coins{r.cup ? `, and ${r.cup} more for the trophy` : ''}. {st.aces} ace{st.aces === 1 ? '' : 's'}, {st.kills + st.gunting + st.sunbacks + st.drops} winning spikes, {st.stuffs} stuff block{st.stuffs === 1 ? '' : 's'}, longest rally {st.longest} touches.</p>
    {r.noted && <div className="tk-omem" id="oNoted"><h3>What the {c.short} wrote down</h3>{lines.length ? <>{lines.map(([a]) => <p key={a}>{a}</p>)}<p><b>You meet again in match {r.i + 5}.</b></p></> : <p>Nothing. You never gave them the same thing often enough to notice.</p>}</div>}
    <p className="tk-ores" id="oOthers"><b>Also played</b> {others(L, r.i).map((x) => (x.sa > x.sb ? `${name(x.a)} ${x.sa}–${x.sb} ${name(x.b)}` : `${name(x.b)} ${x.sb}–${x.sa} ${name(x.a)}`)).join(' · ')}</p>
    <Table L={L} />
    <div className="tk-row"><button className="tk-go" type="button" id="oCont" onClick={onNext}>{L.closed ? (L.closed.place === 1 ? 'Lift the trophy' : 'See how it ended') : 'Continue'}</button></div></div>;
}
