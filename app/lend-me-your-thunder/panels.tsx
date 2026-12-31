// Lend Me Your Thunder: the title, Pause, Settings, the card after a stage with its shelf, the longest chains, and the end.
import { useEffect, useState, type ReactNode } from 'react';
import { ISLES, LAST_WORDS, LOOKS, POWERS, STAGES, WARES, nameOf, type LookId, type PowerId, type WareId } from '@/lib/thunder-world';
import { costOf, done, owned, sailsTo, type Save } from '@/lib/thunder-save';
export interface Out {
  stage: number;
  hard: boolean;
  win: boolean;
  won: number;
  /** in the purse before it */ had: number;
  best: number;
  record: boolean;
  /** what is done when the next try begins, and how many there are: throws that reached their mark, or wounds */ did: number;
  of: number;
  power: string;
}
export interface Act {
  start: (hard?: boolean) => void;
  next: () => void;
  again: () => void;
  walk: (isle: number) => void;
  resume: () => void;
  restart: () => void;
  title: () => void;
  open: (s: 'settings' | 'board') => void;
  back: () => void;
  set: (k: 'sound' | 'shake' | 'gentle') => void;
  buy: (id: WareId) => void;
  dye: (id: LookId) => void;
  carry: (id: PowerId) => void;
}
export const Controls = () => (
  <dl className="ty-keys">
    <dt>Arrows</dt>
    <dd>run</dd>
    <dt>Hold Space</dt>
    <dd>call the bolt</dd>
    <dt>Let go</dt>
    <dd>throw it</dd>
    <dt>Shift</dt>
    <dd>dash</dd>
    <dt>Esc</dt>
    <dd>pause</dd>
    <dt>M</dt>
    <dd>sound</dd>
  </dl>
);
const Isles = ({ at, go }: { at: number; go: (isle: number) => void }) => (
  <ol className="ty-isles">
    {ISLES.map((l, i) => (
      <li key={l.id} className={at >= i * 2 + 2 ? 'sun' : at >= i * 2 ? 'now' : ''}>
        {at >= i * 2 + 2 ? (
          <button type="button" aria-label={`Walk on ${l.name}`} onClick={() => go(i)}>
            <i />
            {l.name}
          </button>
        ) : (
          <>
            <i />
            <span>{l.name}</span>
          </>
        )}
      </li>
    ))}
  </ol>
);
export function Title({ save, act, soon }: { save: Save; act: Act; soon: boolean }) {
  const end = done(save),
    fresh = !save.stage && !save.throws;
  return (
    <section className={`ty-title${end ? ' day' : ''}`} data-menu>
      <h1>
        Lend Me
        <br />
        Your Thunder
      </h1>
      <p>Catch it. Throw it. Watch it jump.</p>
      <Isles at={save.stage} go={act.walk} />
      <div className="ty-row">
        {end ? (
          <>
            <button type="button" className="main" onClick={() => act.start(true)}>
              {save.hard && save.hard < STAGES ? `Go on: ${nameOf(save.hard)}, harder` : 'The harder storm'}
              <em>All islands again, longer chains</em>
            </button>
            <button type="button" onClick={() => act.start(false)}>
              The road again
            </button>
            <button type="button" onClick={() => act.walk(4)}>
              Walk in the sun
            </button>
          </>
        ) : (
          <button type="button" className="main" onClick={() => act.start()}>
            {soon ? 'The storm is coming' : fresh ? 'Start' : `Go on: ${sailsTo(save, save.stage) ? ISLES[save.stage >> 1].boat!.name : nameOf(save.stage)}`}
          </button>
        )}
      </div>
      <div className="ty-row small">
        {!fresh && (
          <button type="button" onClick={() => act.open('board')}>
            Longest chains
          </button>
        )}
        <button type="button" onClick={() => act.open('settings')}>
          Settings
        </button>
        <a href="/">Back to the arcade</a>
      </div>
    </section>
  );
}
const Panel = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="ty-veil">
    <section className="ty-panel" data-menu role="dialog" aria-label={name}>
      <h2>{name}</h2>
      {children}
    </section>
  </div>
);
const Switch = ({ on, name, go }: { on: boolean; name: string; go: () => void }) => (
  <button type="button" className="ty-switch" role="switch" aria-checked={on} onClick={go}>
    <span>{name}</span>
    <b>{on ? 'On' : 'Off'}</b>
  </button>
);
export function Pause({ save, act }: { save: Save; act: Act }) {
  return (
    <Panel name="Pause">
      <button type="button" className="main" onClick={act.resume}>
        Resume
      </button>
      <button type="button" onClick={act.restart}>
        Restart
      </button>
      <Switch on={save.sound} name="Sound" go={() => act.set('sound')} />
      <button type="button" onClick={() => act.open('settings')}>
        Settings
      </button>
      <a href="/">Back to the arcade</a>
      <Controls />
    </Panel>
  );
}
export function Settings({ save, act }: { save: Save; act: Act }) {
  return (
    <Panel name="Settings">
      <Switch on={save.gentle} name="Gentle flashes" go={() => act.set('gentle')} />
      <Switch on={save.shake} name="Shaking" go={() => act.set('shake')} />
      <Switch on={save.sound} name="Sound" go={() => act.set('sound')} />
      <button type="button" className="main" onClick={act.back}>
        Done
      </button>
      <Controls />
    </Panel>
  );
}
export function Board({ save, act }: { save: Save; act: Act }) {
  return (
    <Panel name="Longest chains">
      <table className="ty-board">
        <thead>
          <tr>
            <th>Island</th>
            <th>Road</th>
            <th>Harder</th>
          </tr>
        </thead>
        <tbody>
          {ISLES.map((l, i) => (
            <tr key={l.id}>
              <td>{l.name}</td>
              <td>{save.best[i] || '·'}</td>
              <td>{save.top[i] || '·'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" className="main" onClick={act.back}>
        Done
      </button>
    </Panel>
  );
}
/** what the coins buy, and the two powers she carries */
export function Shelf({ save, act }: { save: Save; act: Act }) {
  const have = owned(save),
    next = POWERS.find((p) => !have.includes(p));
  return (
    <div className="ty-shelf">
      <h3>
        You have <b>{save.coins}</b> coins
      </h3>
      <div className="ty-wares four">
        {WARES.map((w) => {
          const n = save.wares[w.id] ?? 0,
            c = costOf(save, w.id);
          return (
            <button type="button" key={w.id} disabled={!c} aria-disabled={!c || save.coins < c} className={c && save.coins >= c ? 'can' : ''} onClick={() => act.buy(w.id)}>
              <b>{w.name}</b>
              <span>{w.line}</span>
              <span className="ty-dots">
                {w.cost.map((_, i) => (
                  <i key={i} className={i < n ? 'on' : ''} />
                ))}
              </span>
              <em>{!c ? 'All yours' : save.coins >= c ? `Buy: ${c}` : `${c}, ${c - save.coins} to go`}</em>
            </button>
          );
        })}
      </div>
      {(have.length > 0 || next) && (
        <>
          <h3>Powers. Carry two</h3>
          <div className="ty-wares five">
            {have.map((p) => (
              <button type="button" key={p.id} className={save.powers.includes(p.id) ? 'on' : ''} aria-pressed={save.powers.includes(p.id)} onClick={() => act.carry(p.id)}>
                <b>{p.name}</b>
                <span>{p.line}</span>
                <em>{save.powers.includes(p.id) ? 'Carried' : save.powers.length > 1 ? 'Put one down first' : 'Take it'}</em>
              </button>
            ))}
            {next && (
              <div className="ty-shut">
                <b>?</b>
                <span>{ISLES[next.from].beast} has it</span>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
export function Card({ o, save, act }: { o: Out; save: Save; act: Act }) {
  const beast = o.stage % 2,
    isle = ISLES[o.stage >> 1],
    left = Math.max(1, o.of - o.did),
    big = o.win ? (beast ? `${isle.beast} lies down` : 'The way is clear') : 'Knocked down';
  return (
    <div className={`ty-veil side${o.win ? ' win' : ''}`}>
      <section className="ty-panel wide" data-menu role="dialog" aria-label={big}>
        <h2>{big}</h2>
        <div className="ty-facts">
          <p>
            <b className="gold">+ {o.won}</b> coins
          </p>
          <p>
            Longest chain <b>{o.best}</b>
            {o.record && <em> best yet</em>}
          </p>
          {!o.win && <p>{beast ? `${left} more ${left > 1 ? 'hits' : 'hit'} and it falls` : `${left} more good ${left > 1 ? 'throws' : 'throw'} to the other side`}</p>}
          {o.power && (
            <p className="new">
              New power: <b>{o.power}</b>
            </p>
          )}
        </div>
        <button type="button" className="main" onClick={o.win ? act.next : act.again}>
          {o.win ? (beast ? 'Walk in the sun' : `On to ${isle.beast.replace('The', 'the')}`) : beast && o.did ? 'Again. It still limps' : o.did ? 'Again from the last mast' : 'Again'}
        </button>
        <Shelf save={save} act={act} />
        <div className="ty-row small">
          {save.looks.length > 1 && (
            <div className="ty-looks" role="group" aria-label="Colour of the bolt">
              <span>Colour of the bolt</span>
              {LOOKS.filter((l) => save.looks.includes(l.id)).map((l) => (
                <button type="button" key={l.id} aria-pressed={save.look === l.id} className={save.look === l.id ? 'on' : ''} onClick={() => act.dye(l.id)}>
                  <i style={{ background: l.hex }} />
                  {l.name}
                </button>
              ))}
            </div>
          )}
          <button type="button" onClick={act.title}>
            Title
          </button>
          <a href="/">Back to the arcade</a>
        </div>
      </section>
    </div>
  );
}
/** the last words of the road, one after the other, before anything else is written over the sky */
const LAST = LAST_WORDS.slice(1);
/** and the first of them, which Dora says herself, while one looks into her face */
export const Blue = () => <div className="ty-talk last blue">{LAST_WORDS[0]}</div>;
export function Ending({ save, act }: { save: Save; act: Act }) {
  const m = Math.round(save.time / 60),
    [at, setAt] = useState(0);
  useEffect(() => {
    if (at >= LAST.length) return;
    const t = window.setTimeout(() => setAt(at + 1), 3400);
    return () => window.clearTimeout(t);
  }, [at]);
  if (at < LAST.length)
    return (
      <div className="ty-talk last" key={at}>
        {LAST[at]}
      </div>
    );
  return (
    <div className="ty-end" data-menu>
      <h2>The sky is open</h2>
      <p>
        {save.throws} bolts, {m} {m === 1 ? 'minute' : 'minutes'}, longest chain {Math.max(...save.best)}
      </p>
      <div className="ty-row">
        <button type="button" className="main" onClick={() => act.walk(4)}>
          Walk in the sun
        </button>
        <button type="button" onClick={() => act.start(true)}>
          The harder storm
          <em>All islands again, longer chains</em>
        </button>
        <a href="/">Back to the arcade</a>
      </div>
    </div>
  );
}
