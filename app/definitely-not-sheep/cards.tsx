// Definitely Not Sheep: the cards: title, pause, the end of a place, and what wool buys.
import type { CSSProperties } from 'react';
import { TEN } from '@/lib/sheep-places';
import { WARES, beasts, hidden, late as notYet, nextDoor, took, type Save } from '@/lib/sheep-save';
import { Head, Wolf, Wool } from './pics';

export interface Out {
  id: number;
  /** so many came out */ n: number;
  /** new wool */ wool: number;
  left: { where: string; n: number; later: boolean }[];
  /** what a larger flock would have opened */ more: { need: number; what: string } | null;
}
/** what it changes, before and after, in the numbers that stand on the things themselves */
function change(id: string, at: number): [string, string] | null {
  if (id === 'horns') {
    const n = nextDoor(at);
    if (!n) return null;
    return [`Place ${n.id}: a door ${n.need}`, String(Math.round(n.need * 0.8))];
  }
  if (id === 'collar') return ['A baa: 40 steps', '60'];
  if (id === 'rattle') return ['A strike: 20 steps', '27'];
  if (id === 'wings') return ['A flight: 60 steps', '80'];
  if (id === 'shoes') return ['A charge: 1 thing', '3'];
  if (id === 'lantern') return ['As a snake: nobody comes', 'all near it'];
  if (id === 'bells') return ['A baa calls nobody', 'everybody'];
  return null;
}
/** what wool buys. One row each: name, what it does, price, and once it is hers, what has changed */
function Shop({ save, at, onBuy }: { save: Save; at: number; onBuy: (id: string) => void }) {
  return (
    <div className="dns-shop">
      <h3>
        <Wool /> {save.wool} wool
      </h3>
      {WARES.map((w) => {
        const got = save.got.includes(w.id),
          late = notYet(save, w),
          can = !got && !late && save.wool >= w.cost,
          c = got ? change(w.id, at) : null;
        return (
          <button key={w.id} className="dns-ware" data-state={late ? 'late' : got ? 'got' : can ? 'can' : 'more'} aria-disabled={late || (!got && !can) || (got && !w.hat)} onClick={() => onBuy(w.id)}>
            <span>
              <b>{w.name}</b>
              {c ? (
                <i className="dns-change">
                  {c[0]} <s /> <b>{c[1]}</b>
                </i>
              ) : late ? null : (
                w.what
              )}
            </span>
            <em>
              {late ? (
                `From place ${w.from}`
              ) : got ? (
                w.hat ? (
                  save.hat === w.hat ? 'Take off' : 'Wear'
                ) : (
                  'Yours'
                )
              ) : (
                <>
                  <Wool /> {w.cost}
                </>
              )}
            </em>
          </button>
        );
      })}
    </div>
  );
}
/** who is still hidden there, and which beast gets them, if she has it */
const Hid = ({ id, n, kinds }: { id: number; n: number; kinds: number }) => {
  const h = hidden(id);
  return h && n > 0 ? (
    <>
      {n} {h.where}
      {h.needs < kinds && <b>: bring the {['bull', 'snake', 'crane'][h.needs]}</b>}
    </>
  ) : null;
};
/** while a place is put up: as much of it as stands, so many have come. All of them hop, whatever the page is busy with */
export const March = () => (
  <div className="dns-march" aria-hidden>
    {Array.from({ length: 12 }, (_, i) => (
      <i key={i} style={{ '--i': i } as CSSProperties}>
        <Head />
      </i>
    ))}
  </div>
);
export function Title({ ready, failed, save, at, built, onStart, onPlace, onBuy }: { ready: boolean; failed: string; save: Save; at: number; built: number; onStart: () => void; onPlace: (i: number) => void; onBuy: (id: string) => void }) {
  const been = save.far > 1;
  return (
    <section className={been ? 'dns-title been' : 'dns-title'} data-menu>
      <h1>Definitely Not Sheep</h1>
      {failed ? (
        <p>This browser cannot draw the meadow. {failed}</p>
      ) : (
        <button data-first disabled={!ready} onClick={save.home ? () => onPlace(1) : onStart}>
          {!ready ? 'One moment' : save.home ? 'Go back to the stall, with everybody' : been && at ? `Go on: ${at} ${TEN[at - 1]}` : 'Start'}
        </button>
      )}
      {!ready && !failed && <March />}
      {been && ready && !failed && (
        <div className="dns-both">
          <div className="dns-road">
            {Array.from({ length: 10 }, (_, i) => {
              const n = i + 1,
                on = n <= save.far && n <= built;
              return (
                <button key={n} aria-disabled={!on} onClick={() => on && onPlace(n)}>
                  <b>{n}</b>
                  <span>
                    {n <= built ? TEN[i] : 'Not built yet'}
                    {on && save.hid[n] > 0 && (
                      <small>
                        <Hid id={n} n={save.hid[n]} kinds={beasts(save)} />
                      </small>
                    )}
                  </span>
                  {on && (
                    <em>
                      <Head /> {save.from[n]}
                    </em>
                  )}
                </button>
              );
            })}
          </div>
          <Shop save={save} at={at} onBuy={onBuy} />
        </div>
      )}
      {/* a plain link: the published build needs it */}
      <a href="/">Back to the arcade</a>
    </section>
  );
}
export function Pause({ save, kinds, all, voice, from, onResume, onAgain, onRoad, onSound, onShake }: { save: Save; kinds: number; all: boolean; voice: boolean; /** so many she came here with */ from: number; onResume: () => void; onAgain: () => void; /** home already: any other place */ onRoad: (() => void) | null; onSound: () => void; onShake: () => void }) {
  return (
    <section className="dns-panel" data-menu>
      <h2>Pause</h2>
      <ul className="dns-keys">
        <li>
          <b>Arrows</b> or <b>WASD</b> run
        </li>
        <li>
          <b>Space</b> hold: stand up as a beast. Let go: fall apart
        </li>
        {kinds > 1 && (
          <li>
            {['bull', 'snake', 'crane'].slice(0, kinds).map((n, i) => (
              <span key={n}>
                <b>{i + 1}</b> {n}{' '}
              </span>
            ))}
          </li>
        )}
        {all && (
          <li>
            <b>4</b> everybody. Run and hold X: it flies
          </li>
        )}
        <li>
          <b>X</b> running: {['charge', 'charge or strike', 'charge, strike or fly'][Math.min(kinds, 3) - 1]}
          {voice ? '. Standing still: baa!' : ''}
        </li>
      </ul>
      <button data-first onClick={onResume}>
        Resume
      </button>
      <button onClick={onAgain}>Restart this place{from ? ` with ${from} sheep` : ''}</button>
      {onRoad && <button onClick={onRoad}>Any other place</button>}
      <button onClick={onSound}>Sound: {save.sound ? 'on' : 'off'}</button>
      <button onClick={onShake}>Shaking picture: {save.shake ? 'on' : 'off'}</button>
      <a href="/">Back to the arcade</a>
    </section>
  );
}
/** the very last one: who came home, and what is still out there */
function Home({ out, save, onAgain, onRoad, onBuy }: { out: Out; save: Save; onAgain: () => void; onRoad: () => void; onBuy: (id: string) => void }) {
  const L = TEN.map((name, i) => ({ id: i + 1, name, n: save.hid[i + 1] ?? 0 })).filter((q) => q.n > 0),
    time = took(save);
  return (
    <section className="dns-panel dns-end" data-menu>
      <h2>{L.length ? 'Home, nearly all of them' : 'Home, all of them'}</h2>
      <div className="dns-both">
        <div>
          <p className="dns-big">
            <Head /> {out.n} sheep
          </p>
          <p className="dns-even">And 3000 who are definitely not</p>
          {time && <p>It took you {time}</p>}
          <button data-first className="dns-line" onClick={onRoad}>
            Anywhere, with everybody
          </button>
          <ul className="dns-left dns-still">
            {L.slice(0, L.length > 4 ? 3 : 4).map((q) => (
              <li key={q.id}>
                <Head /> <b>{q.id}</b> {q.name}: <Hid id={q.id} n={q.n} kinds={0} />
              </li>
            ))}
            {L.length > 4 && <li>and in {L.length - 3} more places</li>}
            {!L.length && <li>Nobody is hidden anywhere any more</li>}
          </ul>
          <p>
            <Wool /> {out.wool ? `+${out.wool} wool` : 'No new wool'}
          </p>
          <button onClick={onAgain}>This place again</button>
          <a href="/">Back to the arcade</a>
        </div>
        <Shop save={save} at={1} onBuy={onBuy} />
      </div>
    </section>
  );
}
export function End({ out, save, built, onNext, onAgain, onRoad, onBuy }: { out: Out; save: Save; built: number; onNext: () => void; onAgain: () => void; onRoad: () => void; onBuy: (id: string) => void }) {
  if (out.id === 10) return <Home out={out} save={save} onAgain={onAgain} onRoad={onRoad} onBuy={onBuy} />;
  // (who has been home is not sent up there again)
  const more = out.id < (save.home ? 9 : built),
    // the hidden ones first, then where there are most
    left = [...out.left].sort((a, b) => Number(b.later) - Number(a.later) || b.n - a.n),
    few = left.length > 5 ? 4 : 5;
  return (
    <section className="dns-panel dns-end" data-menu>
      <h2>
        {out.id} {TEN[out.id - 1]}: done
      </h2>
      <div className="dns-both">
        <div>
          <p className="dns-big">
            <Head /> {out.n} came with you
          </p>
          <ul className="dns-left">
            {left.slice(0, few).map((q) => (
              <li key={q.where + q.later}>
                {q.where === 'with the wolves' ? <Wolf /> : <Head />} {q.later && q.where === hidden(out.id)?.where ? <Hid id={out.id} n={q.n} kinds={beasts(save)} /> : `${q.n} still ${q.where}`}
              </li>
            ))}
            {left.length > few && (
              <li>
                <Head /> {left.slice(few).reduce((n, q) => n + q.n, 0)} more here and there
              </li>
            )}
            {!out.left.length && <li>Nobody was left behind</li>}
          </ul>
          {out.more && (
            <p className="dns-more">
              <Head /> {out.more.need} open {out.more.what}
            </p>
          )}
          <p>
            <Wool /> {out.wool ? `+${out.wool} wool` : 'No new wool'}
          </p>
          <button data-first onClick={more ? onNext : save.home ? onRoad : onAgain}>
            {more ? `Next: ${out.id + 1} ${TEN[out.id]}` : save.home ? 'Anywhere, with everybody' : 'Play this place again'}
          </button>
          {(more || save.home) && <button onClick={onAgain}>This place again</button>}
          {(more || !save.home) && <button onClick={onRoad}>Any other place</button>}
          <a href="/">Back to the arcade</a>
        </div>
        <Shop save={save} at={out.id + 1} onBuy={onBuy} />
      </div>
    </section>
  );
}
