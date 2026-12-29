// The Road Has Teeth: what lies over the picture between races. The road map, the shelf of parts, and the card at the end of a race.
import { CAST, MAIN, PARTS, RACES, priceOf, type Fit, type Save } from '@/lib/teeth-game';
import { SERPENTS, type PartId } from '@/lib/teeth-world';

export const clock = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
export const nth = (n: number) => ['', '1st', '2nd', '3rd', '4th', '5th'][n] ?? `${n}th`;
/** the parts, drawn as plain outlines until they are painted */
const ICON: Record<PartId, string> = {
  burner: 'M4 13h12v14H4zM18 11h8v18h-8zM28 14l9 6-9 6z',
  nose: 'M4 13h10v14H4zM14 14l23 6-23 6z',
  tyres: 'M12 6a14 14 0 1 0 .1 0zM12 14a6 6 0 1 0 .1 0zM30 8a12 12 0 0 1 0 24',
  horns: 'M18 30C4 30 2 10 14 8c8-1 9 9 2 9M22 30c14 0 16-20 4-22-8-1-9 9-2 9',
  fan: 'M20 34L4 16M20 34L9 8M20 34L20 4M20 34L31 8M20 34L36 16M4 16Q20 -6 36 16',
  keel: 'M6 30h28M10 30L26 6l4 24',
  spurs: 'M20 4l4 10 11-4-6 10 7 9-11-2-5 10-5-10-11 2 7-9-6-10 11 4z',
  bell: 'M8 28c5-4 3-20 12-20s7 16 12 20zM17 32a3 3 0 0 0 6 0M20 8V4',
};
export const Glyph = ({ id }: { id: PartId }) => (
  <svg className="rt-glyph" viewBox="0 0 40 40" aria-hidden="true">
    <path d={ICON[id]} />
  </svg>
);

/** Twelve races down four serpents, and four more by day once she has let you go. */
export function RoadMap({ save, sel, pick, start }: { save: Save; sel: number; pick: (i: number) => void; start: (i: number) => void }) {
  const y = (i: number) => 46 + Math.sin(i * 1.15) * 20,
    n = save.ended ? RACES.length : MAIN,
    X = (i: number) => ((i + 0.5) / n) * 100;
  const pts = Array.from({ length: 121 }, (_, k) => {
    const i = (k / 120) * n - 0.5;
    return `${((i + 0.5) / n) * 1000},${y(i)}`;
  }).join(' ');
  return (
    <div className="rt-map">
      <svg viewBox="0 0 1000 92" preserveAspectRatio="none" aria-hidden="true">
        <polyline points={pts} />
      </svg>
      {RACES.slice(0, n).map((r, i) => {
        const shut = i > save.open,
          won = !!save.best[i];
        return (
          <button
            key={i}
            type="button"
            data-f
            data-node={i}
            disabled={shut}
            className={`rt-node${won ? ' won' : ''}${i === sel ? ' on' : ''}${i % 3 === 2 && i < MAIN ? ' big' : ''}`}
            style={{ left: `${X(i)}%`, top: y(i) }}
            onFocus={() => pick(i)}
            onMouseEnter={() => {
              if (!shut) pick(i);
            }}
            onClick={() => start(i)}
            aria-label={shut ? `Race ${i + 1}, locked` : `Race ${i + 1}: ${r.name}`}
          >
            {shut ? '·' : i + 1}
          </button>
        );
      })}
      {SERPENTS.map((s, k) => (
        <span key={s.name} className={`rt-serpent${save.open >= k * 3 ? '' : ' shut'}`} style={{ left: `${X(k * 3 + 1)}%` }}>
          {save.open >= k * 3 ? s.name : '? ? ?'}
        </span>
      ))}
      {save.ended && (
        <span className="rt-serpent" style={{ left: `${X(13.5)}%` }}>
          By day
        </span>
      )}
    </div>
  );
}

/** The shelf: click to buy, click again to put on or take off. Two fit at once. */
export function Shelf({
  save,
  act,
  race,
}: {
  save: Save;
  /** the race coming up */ race: number;
  act: (id: PartId, what: 'main' | 'bigger') => void;
}) {
  return (
    <div className="rt-shelf">
      {PARTS.map((p) => {
        const n = save.own[p.id] ?? 0,
          on = save.fit.includes(p.id),
          cost = priceOf(save, p.id),
          won = !!p.from && !n,
          can = !won && !n && save.coins >= cost,
          near = !won && !n && !can && cost - save.coins <= 90,
          up = n === 1 && save.coins >= cost;
        const tip = RACES[race].tip === p.id && !won && !on;
        return (
          <div key={p.id} className={`rt-part${on ? ' on' : ''}${can ? ' can' : ''}${won ? ' shut' : ''}`}>
            <button type="button" data-f data-part={p.id} aria-disabled={won || (!n && !can)} onClick={() => act(p.id, 'main')}>
              <Glyph id={p.id} />
              <b>
                {p.name}
                {n > 1 ? ' II' : ''}
              </b>
              <span className="rt-line">{n > 1 ? p.more : p.line}</span>
              <span className="rt-cost">
                {n
                  ? on
                    ? 'On the car'
                    : 'Put it on'
                  : won
                    ? `Win it from ${CAST[p.from!].name.replace('Old ', '')}`
                    : can
                      ? `Buy: ${cost}`
                      : near
                        ? `${cost - save.coins} coins to go`
                        : `${cost}`}
              </span>
            </button>
            {tip && <span className="rt-flag">Good here</span>}
            {n === 1 && (
              <button
                type="button"
                data-f
                data-bigger={p.id}
                className={`rt-bigger${up ? ' can' : ''}`}
                aria-disabled={!up}
                title={p.more}
                onClick={() => act(p.id, 'bigger')}
              >
                Bigger: {cost}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
export interface Outcome {
  index: number;
  won: boolean;
  place: number;
  time: number;
  coins: number;
  prize: number;
  part: PartId | null;
  record: boolean;
  best: number;
  caught: number;
  dist: number;
  ended: boolean;
  says: { who: string; text: string } | null;
  passed: number;
}
export function Result({
  o,
  save,
  next,
  go,
  act,
  road,
}: {
  o: Outcome;
  save: Save;
  next: number;
  go: () => void;
  act: (id: PartId, what: 'main' | 'bigger') => void;
  road: () => void;
}) {
  const r = RACES[o.index],
    nx = RACES[next],
    won = o.won ? PARTS.find((p) => p.id === o.part) : null;
  return (
    <div className="rt-result">
      <div className="rt-top">
        <div>
          <h2>
            {o.ended
              ? 'She lets you go'
              : o.won
                ? r.foes.length > 1
                  ? 'First off the head!'
                  : `You beat ${CAST[r.foes[0]].name}!`
                : r.chase && o.place === 2
                  ? 'Thunder was ahead when she turned'
                  : `${nth(o.place)} of ${r.foes.length + 1}`}
          </h2>
          {o.says && (
            <span className="rt-quote">
              <b>{o.says.who}</b> “{o.says.text}”
            </span>
          )}
          <span className="rt-facts">
            {clock(o.time)}
            {o.record ? ' · your best yet' : o.best && o.won ? ` · best ${clock(o.best)}` : ''}
          </span>
        </div>
        <div className="rt-purse">
          <b>+{o.coins}</b>
          <span>
            {o.coins - o.prize} picked up, {o.prize} {o.won ? 'for the win' : 'for trying'}
          </span>
          <i>{save.coins} coins</i>
        </div>
      </div>
      {won && (
        <div className="rt-won">
          <Glyph id={won.id} />
          <span>
            <b>{won.name}: yours.</b> {won.line}.
          </span>
        </div>
      )}
      {o.ended && (
        <div className="rt-won">
          <span>
            <b>Four roads by day are open.</b> Quicksilver has been watching you, and would like a word.
          </span>
        </div>
      )}
      <Shelf save={save} act={act} race={o.won ? next : o.index} />
      <div className="rt-row">
        <button type="button" data-f data-main className="rt-go" onClick={go}>
          {o.won ? `Next: ${nx.name}` : 'Again'} <kbd>Space</kbd>
        </button>
        <span className="rt-learn">{o.won ? nx.learn : r.learn}</span>
        <button type="button" data-f className="rt-plain" onClick={road}>
          Road map
        </button>
      </div>
    </div>
  );
}
export type { Fit };

type Set = (f: (s: Save['set']) => void) => void;
function Sound({ save, set }: { save: Save; set: Set }) {
  return (
    <button
      type="button"
      data-f
      onClick={() =>
        set((s) => {
          s.sound = !s.sound;
        })
      }
    >
      Sound: <b>{save.set.sound ? 'on' : 'off'}</b>
    </button>
  );
}
export function Settings({ save, set, done }: { save: Save; set: Set; done: () => void }) {
  return (
    <div className="rt-card">
      <h2>Settings</h2>
      <div className="rt-list">
        <Sound save={save} set={set} />
        <button
          type="button"
          data-f
          onClick={() =>
            set((s) => {
              s.wild = !s.wild;
            })
          }
        >
          Camera: <b>{save.set.wild ? 'wild' : 'calm'}</b>
        </button>
        <button
          type="button"
          data-f
          onClick={() =>
            set((s) => {
              s.steer = s.steer === 'smooth' ? 'sharp' : 'smooth';
            })
          }
        >
          Steering: <b>{save.set.steer}</b>
        </button>
        <button type="button" data-f data-main className="rt-go" onClick={done}>
          Done
        </button>
      </div>
    </div>
  );
}
export function Paused(p: { save: Save; set: Set; resume: () => void; again: () => void; settings: () => void; road: () => void }) {
  return (
    <div className="rt-card">
      <h2>Paused</h2>
      <div className="rt-list">
        <button type="button" data-f data-main className="rt-go" onClick={p.resume}>
          Resume
        </button>
        <button type="button" data-f onClick={p.again}>
          Restart
        </button>
        <Sound save={p.save} set={p.set} />
        <button type="button" data-f onClick={p.settings}>
          Settings
        </button>
        <button type="button" data-f onClick={p.road}>
          Road map
        </button>
        <a href="/" data-f>
          Back to the arcade
        </a>
      </div>
    </div>
  );
}
