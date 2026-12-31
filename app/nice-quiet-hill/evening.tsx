// A Nice Quiet Hill: the card in the evening, and the small picture of what tomorrow brings.
import { KINDS, OWN, PLOTS, type Mark } from '@/lib/hill-town';
import { COME, buyUp, go, goal, lookAgain, why, type Game } from '@/lib/hill-game';
import { missed, seenAt, type Miss } from '@/lib/hill-miss';
import { DAYS, LAST } from '@/lib/hill-days';
import { useEffect, useMemo, useState } from 'react';

/** the small pictures of the cards, made by tests/hill-pics.mjs */
export const PICS = '/art/hill/pics/';
const SAY: Record<string, string> = { wave: 'waves', bough: 'fruit', dream: 'dreams', snow: 'snow', stone: 'stones', light: 'lights', mist: 'mist' };
/** the head from above, the marked plots in gold, and the houses that like it there */
export function Tomorrow({ marks, thumbs }: { marks: Mark[]; thumbs: string[] }) {
  const m = marks[0],
    // on day 8 she looks at all of him: the pictures say it better than a map
    all = marks.some((o) => o.on.length > 15);
  return (
    <div className="soon">
      <b>Tomorrow: {SAY[m.what]}</b>
      {!all && <svg viewBox="-12 -10.5 24 21" aria-hidden>
        {PLOTS.slice(1, OWN).map((p, i) => (
          <polygon
            key={i}
            points={[0, 1, 2, 3, 4, 5].map((n) => `${p.x + 2.3 * Math.sin((n * Math.PI) / 3)},${p.z + 2.3 * Math.cos((n * Math.PI) / 3)}`).join(' ')}
            className={marks.some((o) => o.on.includes(i + 1)) ? 'on' : ''}
          />
        ))}
      </svg>}
      <span>
        {m.like.slice(0, 3).map((k) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={k} src={thumbs[k]} alt={KINDS[k].name} />
        ))}
      </span>
    </div>
  );
}
/** the town from above, as it stood this evening, and the one move that was still there */
function Move({ g, m, thumbs }: { g: Game; m: Miss; thumbs: string[] }) {
  const at = (i: number): [number, number] => {
      const [x, z] = seenAt(i);
      return [x, z * 0.8];
    },
    [tx, ty] = at(m.to),
    [fx, fy] = m.from > 0 ? at(m.from) : [tx + 5, ty - 8],
    d = Math.hypot(tx - fx, ty - fy) || 1,
    // the arrow ends before the plot, not on it
    ex = tx - ((tx - fx) / d) * 1.7,
    ey = ty - ((ty - fy) / d) * 1.7,
    a = (Math.atan2(ty - fy, tx - fx) * 180) / Math.PI;
  return (
    <svg className="move" viewBox="-12.6 -10.4 25.2 20" aria-hidden>
      {PLOTS.slice(1, OWN).map((_, k) => {
        const i = k + 1,
          [x, y] = at(i),
          h = g.houses[i];
        return (
          <g key={i}>
            <ellipse cx={x} cy={y} rx={2.1} ry={1.7} className={i === m.to ? 'to' : m.at.includes(i) ? 'on' : ''} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {h && <image href={thumbs[h.kind]} x={x - 1.6} y={y - 2.1} width={3.2} height={3.2} opacity={i === m.from ? 1 : 0.75} />}
            {i === m.from && <ellipse cx={x} cy={y - 0.4} rx={2.2} ry={2.1} className="from" />}
          </g>
        );
      })}
      {m.from < 0 && <image href={thumbs[m.kind]} x={fx - 2} y={fy - 2} width={4} height={4} />}
      <path className="way" d={`M${fx} ${fy}L${ex} ${ey}`} />
      <path className="tip" d="M0 0l-1.6 -1v2z" transform={`translate(${ex + ((tx - fx) / d) * 0.9} ${ey + ((ty - fy) / d) * 0.9}) rotate(${a})`} />
    </svg>
  );
}
/** what has just come up takes no press that was meant for something else */
export function useCalm(key: unknown, ms = 400) {
  const [on, setOn] = useState<unknown>(null);
  useEffect(() => {
    const t = setTimeout(() => setOn(key), ms);
    return () => clearTimeout(t);
  }, [key, ms]);
  return on === key;
}
export interface Night {
  day: number;
  /** presents still to pick, may one look again, and the day to go back to after an old one */ gifts: number;
  again: boolean;
  home: number;
  best: number;
  won: boolean | null;
  folk: number;
  coins: number;
  price: number;
  offers: { id: string; name: string; line: string; step: string }[];
}
export function Evening({ s, g, taken, take, onward, thumbs }: { onward?: () => void; s: Night; g: Game; thumbs: string[]; taken: string[]; take: (id: string) => void }) {
  const d = DAYS[s.day],
    next = s.won ? DAYS[Math.min(LAST, s.day + 1)] : d,
    need = goal(g),
    miss = useMemo(() => (g.won === false ? missed(g) : null), [g]),
    foe = d.foe.replace('The ', 'the '),
    gift = s.gifts > 0,
    calm = useCalm(`${s.day} ${g.looked}`),
    // nothing is offered that cannot be had
    open = s.offers.filter((u) => gift || taken.includes(u.id) || s.coins >= s.price),
    more = open.some((u) => !taken.includes(u.id)),
    w = why(g),
    n = w.n,
    missing = {
      still: 'No sneeze all day, so the same streets stood all day. Tickle the nose when its ring is gold, and move houses.',
      full: `For ${n} seconds every street was full. Tickle the nose sooner, or build a floor.`,
      barred: `For ${n} seconds a street with beds free was shut by the day. Move it, or swap what stands there.`,
      beds: `${n} beds were still free. Ring more streets.`,
      flat: `${n} ${n === 1 ? 'house was' : 'houses were'} knocked flat. Scratch sooner, and put them up at once.`,
      few: n ? `Only ${n} new ${n === 1 ? 'street' : 'streets'} all day. Move a house in every sneeze.` : 'Not one new street all day. Move a house in every sneeze.',
    }[w.why];
  // one thing to choose from is no choice: it is simply there
  const only = calm && gift && open.length === 1 && !taken.includes(open[0].id) ? open[0].id : '';
  useEffect(() => {
    if (only && buyUp(g, only)) take(only);
  });
  if (s.home)
    return (
      <div className="card-big evening">
        <h2>{s.won ? 'Won once more' : 'Not this time'}</h2>
        <p className="num">
          <b>{s.folk}</b> folk today, best <b>{s.best}</b>
        </p>
        <button data-first onClick={() => calm && go(g)}>Back to day {s.home}</button>
      </div>
    );
  return (
    <div className="card-big evening">
      <h2>{s.won ? (s.day === 8 ? 'She has seen the lights' : d.foe ? `${s.folk > need ? 'More than' : 'As many as'} ${foe}!` : 'A good night') : d.foe ? `${d.foe} had more` : 'Not enough folk'}</h2>
      <p className="num">
        <b>{s.folk}</b> folk today, <b>{need}</b> {s.day === 8 ? 'wanted' : d.foe ? `with ${foe}` : 'wanted'}
      </p>
      {s.won ? (
        <p>{s.day === 8 ? `${Math.round(d.folk * COME)} of her folk would rather live here now. They brought ${d.gift} coins.` : d.foe ? `${Math.round(d.folk * COME)} of theirs moved in with you and brought ${d.gift} coins.` : `They left ${d.gift} coins under the pillow.`}</p>
      ) : (
        <>
          {miss && (
            <div className="miss">
              <Move g={g} m={miss} thumbs={thumbs} />
              <p className="why">{miss.say}</p>
            </div>
          )}
          {/* the move says it better than a sentence that is the same every evening */}
          {(!miss || w.why === 'still' || w.why === 'flat' || w.why === 'barred') && <p className={miss ? '' : 'why'}>{missing}</p>}
          <p>
            {d.foe ? <>{d.foe}: “Tomorrow only {goal(g, g.tries + 1)} of us. Good night!”</> : <>Tomorrow {goal(g, g.tries + 1)} are enough.</>} Your town stays as it is{s.folk > 3 ? `, and ${Math.floor(s.folk / 4)} folk with it` : ''}.
          </p>
        </>
      )}
      {open.length > 0 && <h3>
        {gift ? (s.gifts > 1 ? 'Two presents for the town: pick two' : open.length > 1 ? 'A present for the town: pick one' : 'A present for the town') : more ? (open.some((u) => taken.includes(u.id)) ? 'One more?' : 'Something for the town?') : 'For the town'}
        {(more && !gift) && <span className="have">
          You have <i className="coin" /> {s.coins}
        </span>}
      </h3>}
      <div className="row three">
        {open.map((u) => {
          const has = taken.includes(u.id),
            can = !has && s.coins >= s.price;
          return (
            <button
              key={u.id}
              className={'offer' + (can ? ' can' : '') + (has ? ' has' : '')}
              aria-disabled={!can}
              onClick={() => {
                if (calm && can && buyUp(g, u.id)) take(u.id);
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="work" src={`${PICS}${u.id}.webp`} alt="" draggable={false} />
              <b>
                {has && <i className="tick" />}
                {u.name} <small>{u.step}</small>
              </b>
              <span>{u.line}</span>
              <em>
                {has ? (
                  'Yours'
                ) : gift ? (
                  'A present'
                ) : (
                  <>
                    <i className="coin" />
                    {s.price}
                  </>
                )}
              </em>
            </button>
          );
        })}
      </div>
      {s.again && <button className="plain look" onClick={() => calm && lookAgain(g)}>Look at other presents, once</button>}
      <button data-first className={gift ? 'wait' : ''} aria-disabled={gift} onClick={() => calm && !gift && (onward ?? (() => go(g)))()}>
        {!gift && onward ? 'Where to next?' : gift ? (s.gifts > 1 ? 'Pick two presents first' : 'Pick a present first') : s.won ? `Day ${Math.min(LAST, s.day + 1)}: ${next.name}` : `Day ${s.day} again`}
      </button>
      {onward ? null : s.won && next.folk > 0 && next.folk > s.folk && next.hope ? (
        <p className="sign">Tomorrow it takes {next.folk}. {next.hope}</p>
      ) : (
        s.won && next.sign && <p className="sign">{next.sign}</p>
      )}
    </div>
  );
}
