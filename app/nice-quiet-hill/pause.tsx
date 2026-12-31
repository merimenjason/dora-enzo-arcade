// A Nice Quiet Hill: the rest. How it is played, this morning again, days that are won once more, and the question before all is lost.
import { useState } from 'react';
import { STREETS } from '@/lib/hill-town';
import { DAYS, LAST } from '@/lib/hill-days';
import { FLOOR_BEDS } from '@/lib/hill-beds';
import { built, type Game } from '@/lib/hill-game';

export function Pause({ g, on, quiet, sound, morning, visit, home, anew }: { g: Game; on: () => void; quiet: boolean; sound: () => void; morning?: () => void; visit: (day: number) => void; home: () => void; anew: () => void }) {
  const [ask, setAsk] = useState(false),
    streets = STREETS.filter((_, i) => (g.book[i] ?? 0) > 0).length,
    old = g.awake && !g.home ? Array.from({ length: Math.max(0, g.far - 2) }, (_, i) => i + 2).filter((d) => g.best[d] !== undefined && d < LAST) : [];
  if (ask)
    return (
      <div className="card-big">
        <h2>All of it from the start?</h2>
        <p>
          The town goes: <b>{built(g)} houses</b>, {streets === 1 ? 'one street' : `${streets} streets`} in the book, {g.awake ? `day ${g.day} of the road` : 'the first day'}.
        </p>
        <div className="row">
          <button data-first onClick={() => setAsk(false)}>Keep the town</button>
          <button className="plain tall" onClick={anew}>Start anew</button>
        </div>
      </div>
    );
  return (
    <div className="card-big">
      <h2>A short rest</h2>
      <ul>
        <li><b>Click a card, then a plot</b> to build. Dragging the card works too</li>
        <li><b>Three certain houses in a row</b> are a street. When all its lanterns are lit, <b>click it</b> to ring it</li>
        {g.awake && <li>Folk move in while a street has <b>beds free</b>. New beds: a new street, or one floor more</li>}
        <li><b>A card on the number of a house</b> swaps it. The same kind adds a floor: {FLOOR_BEDS} beds in each of its streets</li>
        {g.awake && <li><b>Click the nose 3 times</b> when its ring is gold. While the houses fly, drag them. <b>Space</b> lets them down</li>}
        <li><b>Esc</b> to rest, <b>1 to 6</b> for the cards</li>
      </ul>
      <div className="row">
        <button data-first onClick={on}>Go on</button>
        {morning && <button className="plain tall" onClick={morning}>This day again</button>}
        {g.home > 0 && <button className="plain tall" onClick={home}>Back to day {g.home}</button>}
        <button className="plain tall" onClick={sound}>Sound: {quiet ? 'off' : 'on'}</button>
        <button className="plain tall" onClick={() => setAsk(true)}>From the start</button>
      </div>
      {old.length > 0 && (
        <>
          <h3>Walk an old day once more. The town stays as it is</h3>
          <div className="row old">
            {old.map((d) => (
              <button key={d} className="plain" onClick={() => visit(d)}>
                <b>Day {d}</b> {DAYS[d].name}
                <small>best: {g.best[d]} folk</small>
              </button>
            ))}
          </div>
        </>
      )}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/">Back to the arcade</a>
    </div>
  );
}
