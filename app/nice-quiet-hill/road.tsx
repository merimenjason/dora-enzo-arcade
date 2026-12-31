// A Nice Quiet Hill: when the road is done. The evening on her head, and the board with all the ways one may go once more.
import { useState } from 'react';
import { KINDS, STREETS } from '@/lib/hill-town';
import { DAYS, LAST } from '@/lib/hill-days';
import { built, crowd, stroll, type Game } from '@/lib/hill-game';

const found = (g: Game) => STREETS.filter((_, i) => (g.book[i] ?? 0) > 0).length;
export function Road({ g, back }: { g: Game; back?: () => void }) {
  return (
    <div className="card-big">
      <h2>Go on walking</h2>
      <p>Any road, with the town as it is. Every present and every coin stays.</p>
      <div className="row old">
        {Array.from({ length: LAST - 1 }, (_, i) => i + 2).map((d) => (
          <button key={d} className="plain" onClick={() => stroll(g, d)}>
            <b>Day {d}</b> {DAYS[d].name}
            <small>{g.best[d] === undefined ? (d === LAST ? 'to the Grandmother' : 'not won yet') : `best: ${g.best[d]} folk`}</small>
          </button>
        ))}
      </div>
      <h3>Streets found: {found(g)} of {STREETS.length}</h3>
      <ul className="book">
        {STREETS.map((s, i) =>
          (g.book[i] ?? 0) > 0 ? <li key={s.name}><b>{s.name}</b></li> : <li key={s.name}>{KINDS[s.kinds[0]].name}, {KINDS[s.kinds[1]].name.toLowerCase()} and one more</li>,
        )}
      </ul>
      {back && <button className="plain look" onClick={back}>Back to the evening</button>}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/">Back to the arcade</a>
    </div>
  );
}
/** a small bar under the last picture, so that the picture stays free */
export function Rest({ g }: { g: Game }) {
  const [road, setRoad] = useState(false);
  if (road) return <Road g={g} back={() => setRoad(false)} />;
  return (
    <div className="lastbar">
      <p>
        <b>{Math.round(crowd(g) + g.folk0)}</b> folk, <b>{built(g)}</b> houses, <b>{found(g)}</b> of {STREETS.length} streets found
      </p>
      <button data-first onClick={() => setRoad(true)}>Go on walking</button>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/">Back to the arcade</a>
    </div>
  );
}
