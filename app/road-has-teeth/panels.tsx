// The Road Has Teeth: what lies over the picture between races. The road map, the shelf of parts, and the card at the end of a race.
import { useRef, useState } from 'react';
import { CAST, MAIN, PARTS, RACES, priceOf, raceOf, tipOf, type Fit, type Save } from '@/lib/teeth-game';
import { SERPENTS, type PartId, type Who } from '@/lib/teeth-world';
import { nth } from './hud';

export const clock = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const FACES: Who[] = ['slipper', 'fandango', 'nib', 'clatter', 'wick', 'ballast', 'thunder', 'quicksilver'],
  PICS: PartId[] = ['burner', 'nose', 'tyres', 'horns', 'fan', 'keel', 'spurs', 'bell'],
  cell = (i: number) => ({ backgroundPosition: `${((i % 4) / 3) * 100}% ${i < 4 ? 0 : 100}%` });
/** a painted part, cut out of public/road-has-teeth/parts.webp */
export const Glyph = ({ id }: { id: PartId }) => <i className="rt-glyph" style={cell(PICS.indexOf(id))} aria-hidden="true" />;
/** a rival's portrait, cut out of public/road-has-teeth/faces.webp */
export const Face = ({ who }: { who: Who }) => <i className="rt-face" style={cell(FACES.indexOf(who))} aria-hidden="true" />;

/** Twelve races down four serpents, and four more by day once she has let you go. */
export function RoadMap({ save, sel, pick, start }: { save: Save; sel: number; pick: (i: number) => void; start: (i: number) => void }) {
  const y = (i: number) => 46 + Math.sin(i * 1.15) * 20,
    n = save.ended ? RACES.length : MAIN,
    X = (i: number) => ((i + 0.5) / n) * 100;
  const line = (a: number, b: number) =>
    Array.from({ length: 41 }, (_, k) => {
      const i = a + ((b - a) * k) / 40;
      return `${((i + 0.5) / n) * 1000},${y(i)}`;
    }).join(' ');
  return (
    <div className="rt-map">
      <svg viewBox="0 0 1000 92" preserveAspectRatio="none" aria-hidden="true">
        <polyline className="pencil" points={line(-0.5, n - 0.5)} />
        {SERPENTS.map((q, k) => {
          if (save.open < k * 3) return null;
          const at = line(k * 3 - 0.42, k * 3 + 2.1);
          return (
            <g key={q.name} className={`her her-${k}`}>
              <polyline className="edge" points={at} />
              <polyline className="coat" points={at} />
              <polyline className="dots" points={at} />
            </g>
          );
        })}
        {save.ended && <polyline className="dawn" points={line(11.6, n - 0.6)} />}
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
            <span>{shut ? '' : i + 1}</span>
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

/** what pressing a part did. 'full': it is yours, but both places on the car are taken */
export type Act = (id: PartId, what: 'main' | 'bigger', out?: PartId) => 'on' | 'off' | 'full' | 'no';
const coinsOf = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;
export const Hint = () => (
  <span className="rt-hint">
    Parts: arrows and <kbd>Enter</kbd>, or the mouse
  </span>
);

/** The two places on the car, and the shelf. A part that is bought goes into a free place. If there is none it waits, and the player says which one comes off. */
export function Shelf({ save, act, race }: { save: Save; /** the race coming up */ race: number; act: Act }) {
  const [wait, setWait] = useState<PartId | null>(null),
    slots = useRef<HTMLDivElement>(null),
    good = tipOf({ ...save, fit: [] }, race),
    name = (id: PartId) => PARTS.find((p) => p.id === id)!.name,
    waits = wait && save.own[wait] && !save.fit.includes(wait) ? wait : null;
  const press = (id: PartId, what: 'main' | 'bigger') => {
    const full = act(id, what) === 'full' && what === 'main';
    setWait(full && waits !== id ? id : null);
    if (full) slots.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  };
  return (
    <>
      <div className={`rt-slots${waits ? ' ask' : ''}`} ref={slots}>
        <span>
          {waits ? (
            <>
              <b>{name(waits)}: yours.</b> Which one comes off for it?
            </>
          ) : (
            <>
              <b>On the car</b> Two parts fit at once
            </>
          )}
        </span>
        {[0, 1].map((i) => {
          const id = save.fit[i];
          if (!id)
            return (
              <div key={i} className="rt-slot empty">
                Free place
              </div>
            );
          return (
            <button
              key={i}
              type="button"
              data-f
              data-slot={i}
              className="rt-slot"
              onClick={() => {
                if (waits) act(waits, 'main', id);
                else act(id, 'main');
                setWait(null);
              }}
            >
              <Glyph id={id} />
              <span>
                <b>{name(id)}</b>
                {waits ? 'Swap this one' : 'Take off'}
              </span>
              {good === id && <em>Good here</em>}
            </button>
          );
        })}
      </div>
      <div className="rt-shelf">
        {PARTS.map((p) => {
          const n = save.own[p.id] ?? 0,
            on = save.fit.includes(p.id),
            cost = priceOf(save, p.id),
            won = !!p.from && !n,
            can = !won && !n && save.coins >= cost,
            near = !won && !n && !can && cost - save.coins <= 90,
            up = n === 1 && save.coins >= cost;
          return (
            <div
              key={p.id}
              className={`rt-part${on ? ' on' : ''}${can ? ' can' : ''}${won ? ' shut' : ''}${waits === p.id ? ' waits' : ''}`}
            >
              <button type="button" data-f data-part={p.id} aria-disabled={won || (!n && !can)} onClick={() => press(p.id, 'main')}>
                <Glyph id={p.id} />
                <b>
                  {p.name}
                  {n > 1 ? ' II' : ''}
                </b>
                <span className="rt-line">{n > 1 ? p.more : p.line}</span>
                <span className="rt-cost">
                  {n
                    ? on
                      ? 'On'
                      : waits === p.id
                        ? 'Swap?'
                        : 'Put on'
                    : won
                      ? `Win race ${raceOf(p.id)} to get it`
                      : can
                        ? `Buy for ${cost} coins`
                        : near
                          ? `${cost} coins, ${cost - save.coins} to go`
                          : `${cost} coins`}
                </span>
              </button>
              {good === p.id && <span className="rt-flag">Good here</span>}
              {n === 1 && (
                <button
                  type="button"
                  data-f
                  data-bigger={p.id}
                  className={`rt-bigger${up ? ' can' : ''}`}
                  aria-disabled={!up}
                  title={p.more}
                  onClick={() => press(p.id, 'bigger')}
                >
                  Upgrade: {cost}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
export interface Outcome {
  index: number;
  won: boolean;
  place: number;
  /** seconds behind the winner */ behind: number;
  /** lost, and the next race is still shut */ opens: boolean;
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
  act: Act;
  road: () => void;
}) {
  const r = RACES[o.index],
    nx = RACES[next],
    won = o.won ? PARTS.find((p) => p.id === o.part) : null;
  return (
    <div className="rt-result">
      <div className="rt-top">
        {o.says && <Face who={FACES.find((f) => CAST[f].name === o.says!.who) ?? r.foes[0]} />}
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
          {!o.won && (
            <span className="rt-why">
              {r.chase && o.place === 2
                ? 'Be in front of him before she turns.'
                : `${o.behind < 0.05 ? 'A hair' : `${o.behind.toFixed(1)} seconds`} behind ${o.says?.who ?? 'the winner'}.`}{' '}
              {o.opens ? 'Only 1st place opens the next race.' : ''}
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
          <i>
            {save.coins} <span className="rt-coin" />
          </i>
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
        <span className="rt-learn">
          {o.won ? nx.learn : r.learn}
          <Hint />
        </span>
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
