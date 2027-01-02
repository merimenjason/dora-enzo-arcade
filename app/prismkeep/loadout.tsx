'use client';

import { useState, type CSSProperties } from 'react';
import {
  activeRoseEvolutions,
  ROSE_EVOLUTIONS,
  shardById,
  SPECTRUM_META,
  type PrismSpectrum,
  type RoseEvolutionSpec,
} from '@/lib/prismkeep-data';
import {
  canFuse,
  equipRose,
  fuse,
  LEGENDS,
  legendFor,
  paired,
  rankBonus,
  sacrifice,
  shardCost,
  upgradeShard,
} from '@/lib/prismkeep-builds';
import type { PrismkeepState } from '@/lib/prismkeep-game';
import './loadout.css';

interface Props {
  s: PrismkeepState;
  apply: (fn: (state: PrismkeepState) => void) => void;
}

const schools = Object.keys(SPECTRUM_META) as PrismSpectrum[];
const tint = (a: PrismSpectrum, b = a) =>
  ({
    '--load-a': SPECTRUM_META[a].color,
    '--load-b': SPECTRUM_META[b].color,
  }) as CSSProperties;
const rank = ['', 'I', 'II', 'III'];
const title = (name: string) => name.toLowerCase().replace(/(^|[ -])\w/g, (k) => k.toUpperCase());
const jewel = (a: PrismSpectrum, b?: PrismSpectrum) => <i aria-hidden className="pk-load-jewel" style={tint(a, b)} />;

function Pairing({ rose }: { rose: RoseEvolutionSpec }) {
  return (
    <span className="pk-load-pair">
      {jewel(...rose.spectrums)} {title(rose.name)}
    </span>
  );
}

function Shards({ s, apply }: Props) {
  const [focus, setFocus] = useState('');
  const [consume, setConsume] = useState('');
  const card = shardById(s.shards.includes(focus) ? focus : s.shards[0]);
  if (!card) return null;
  const id = card.id,
    n = s.shardRanks[id] ?? 1,
    cost = shardCost(s, id);
  const fuseWith = s.shards.filter((key) => canFuse(s, id, key));
  const offering = fuseWith.includes(consume) ? shardById(consume) : undefined;
  const next = s.shards.filter((key) => key !== consume);
  const after = paired(next, s.activeRoses);
  const lost = s.activeRoses.filter((r) => !after.includes(r)).map((r) => title(r.name));
  if (s.legend && legendFor(next) !== s.legend) lost.push(LEGENDS[s.legend].name);
  return (
    <div className="pk-load-spread">
      <div className="pk-load-grid">
        {s.shards.map((key) => {
          const item = shardById(key)!;
          return (
            <button
              key={key}
              type="button"
              className="pk-load-tile"
              onClick={() => {
                setFocus(key);
                setConsume('');
              }}
              aria-pressed={id === key}
            >
              {jewel(item.spectrum)}
              <span>
                {item.name}
                {item.cursed && <small className="pk-load-cursed">Cursed</small>}
              </span>
              <em>{rank[s.shardRanks[key] ?? 1]}</em>
            </button>
          );
        })}
      </div>
      <div className="pk-load-inspect" style={tint(card.spectrum)}>
        <small>
          {SPECTRUM_META[card.spectrum].label} · {card.rarity} · Rank {rank[n]}
        </small>
        <strong>{card.name}</strong>
        <p>{card.shortDesc}</p>
        <p className="pk-load-perk">Per rank after I · {rankBonus(id)}</p>
        {s.paused ? (
          <p>Improve shards between fights.</p>
        ) : (
          <>
            <div className="pk-load-actions">
              {cost > 0 ? (
                <button
                  type="button"
                  disabled={cost > s.runLumina}
                  onClick={() => {
                    apply((g) => upgradeShard(g, id));
                    setConsume('');
                  }}
                >
                  Upgrade · {cost} Lumina
                </button>
              ) : (
                <b>Fully ranked</b>
              )}
              {n > 1 && !s.sacrificeRooms && (
                <button
                  type="button"
                  onClick={() => {
                    apply((g) => sacrifice(g, id));
                    setConsume('');
                  }}
                >
                  Sacrifice one rank
                </button>
              )}
            </div>
            {n > 1 && !s.sacrificeRooms && <p>Sacrifice grants +30% damage for the next two fights.</p>}
            {fuseWith.length > 0 && (
              <label className="pk-load-fuse">
                Fuse to gain one rank
                <select value={offering?.id ?? ''} onChange={(e) => setConsume(e.target.value)}>
                  <option value="">Choose a shard to consume…</option>
                  {fuseWith.map((key) => (
                    <option key={key} value={key}>
                      {shardById(key)?.name} · {rank[s.shardRanks[key] ?? 1]}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {offering && (
              <>
                <p className="pk-load-cursed">
                  This removes {offering.name} and all its ranks.{lost.length > 0 ? ' Lose ' + lost.join(' and ') + '.' : ''}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    apply((g) => fuse(g, id, offering.id));
                    setConsume('');
                  }}
                >
                  Consume {offering.name}
                </button>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Roses({ s, apply }: Props) {
  const [slot, setSlot] = useState('');
  const options = activeRoseEvolutions(s.shards);
  const replace = s.activeRoses.find((r) => r.id === slot) ?? s.activeRoses[0];
  const choices = options.filter((r) => !s.activeRoses.some((a) => a.id === r.id));
  const owned = new Set(s.shards.map((id) => shardById(id)?.spectrum));
  const targets = choices.length ? [] : ROSE_EVOLUTIONS.filter(({ spectrums: [a, b] }) => owned.has(a) !== owned.has(b));
  return (
    <>
      <p>
        {choices.length
          ? 'Select the equipped window to replace. Then choose a new pair below.'
          : 'Collect shards from two compatible schools to unlock a window. The first two pairs equip automatically.'}
      </p>
      <div className="pk-load-pairs">
        {s.activeRoses.map((r) => (
          <button
            key={r.id}
            type="button"
            className="pk-load-rose"
            disabled={!choices.length}
            aria-pressed={replace?.id === r.id && choices.length > 0}
            onClick={() => setSlot(r.id)}
          >
            <small>
              {choices.length && replace?.id === r.id ? 'Replace this window' : 'Equipped'} · {r.spectrums.join(' + ')}
            </small>
            <Pairing rose={r} />
            <span>{r.desc}</span>
          </button>
        ))}
      </div>
      {targets.length > 0 && (
        <>
          <div className="pk-load-caption">One school away</div>
          <div className="pk-load-pairs">
            {targets.map((r) => {
              const missing = r.spectrums.find((school) => !owned.has(school))!;
              return (
                <div key={r.id} className="pk-load-target" style={tint(missing)}>
                  <small>
                    Find {missing} · {r.spectrums.join(' + ')}
                  </small>
                  <Pairing rose={r} />
                  <span>{r.desc}</span>
                </div>
              );
            })}
          </div>
        </>
      )}
      {!!choices.length && (
        <>
          <div className="pk-load-caption">Available windows</div>
          <div className="pk-load-pairs">
            {choices.map((r) => (
              <button
                key={r.id}
                type="button"
                className="pk-load-rose"
                onClick={() => {
                  apply((g) => equipRose(g, r.id, replace.id));
                  setSlot(r.id);
                }}
              >
                <small>Equip · {r.spectrums.join(' + ')}</small>
                <Pairing rose={r} />
                <span>{r.desc}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
}

function Legends({ s }: { s: PrismkeepState }) {
  return (
    <>
      <p>Keep four shards from one school to transform. Only the first complete set is active.</p>
      <div className="pk-load-quartets">
        {schools.map((school) => {
          const count = s.shards.filter((id) => shardById(id)?.spectrum === school).length;
          return (
            <div key={school} style={tint(school)} aria-current={s.legend === school}>
              <small>
                {school} · {s.legend === school ? 'Transformed' : Math.min(count, 4) + ' / 4'}
              </small>
              <strong>{LEGENDS[school].name}</strong>
              <span>{LEGENDS[school].desc}</span>
            </div>
          );
        })}
      </div>
    </>
  );
}

export function Loadout({ s, apply }: Props) {
  const [tab, setTab] = useState('shards');
  const [open, setOpen] = useState(false);
  const options = activeRoseEvolutions(s.shards);
  return (
    <details
      className="pk-load"
      onToggle={(event) => {
        const node = event.currentTarget;
        setOpen(node.open);
        if (node.open) requestAnimationFrame(() => node.scrollIntoView({ block: 'nearest' }));
      }}
    >
      <summary>
        <span className="pk-load-title">Loadout</span>
        <span>
          {s.shards.length}/8 shards · {s.activeRoses.length}/2 windows
        </span>
        <span className="pk-load-worn">
          {s.activeRoses.map((r) => (
            <Pairing rose={r} key={r.id} />
          ))}
          {s.legend && (
            <span className="pk-load-pair">
              {jewel(s.legend)} {LEGENDS[s.legend].name}
            </span>
          )}
        </span>
        <span className="pk-load-open">{open ? 'Close' : s.paused ? 'Inspect' : 'Upgrade & equip'}</span>
      </summary>
      {open && (
        <div className="pk-load-interior">
          <div className="pk-load-tabs">
            {Object.entries({ shards: 'Shards', windows: 'Rose windows · ' + options.length, legends: 'Transformations' }).map(
              ([key, label]) => (
                <button type="button" key={key} onClick={() => setTab(key)} aria-pressed={tab === key}>
                  {label}
                </button>
              ),
            )}
            <b>{s.runLumina} Lumina</b>
          </div>
          {s.paused && s.overdrive ? (
            <p className="pk-load-perk">Sacrifice · +30% damage {s.sacrificeRooms ? 'this fight and the next' : 'this fight'}</p>
          ) : (
            s.sacrificeRooms > 0 && (
              <p className="pk-load-perk">
                Sacrifice · +30% damage for {s.sacrificeRooms} more {s.sacrificeRooms === 1 ? 'fight' : 'fights'}
              </p>
            )
          )}
          {tab === 'shards' ? (
            <Shards s={s} apply={apply} />
          ) : tab === 'windows' ? (
            <Roses s={s} apply={apply} />
          ) : (
            <Legends s={s} />
          )}
        </div>
      )}
    </details>
  );
}
