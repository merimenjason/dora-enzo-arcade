/* oxlint-disable next/no-img-element -- Hand-painted local WebP game sprites, pre-sized and pre-compressed. */
'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Clock3,
  Crown,
  Diamond,
  Hammer,
  LockKeyhole,
  Medal,
  Moon,
  Orbit,
  ReceiptText,
  Stamp,
  Sunrise,
  Wrench,
  X,
} from 'lucide-react';
import {
  available,
  careerFace,
  nextBout,
  prototype,
  switchCircuit,
  type CareerBout,
  type CareerSave,
} from '../../lib/gasing-career';
import { DISTRICTS, JOURNAL, MATERIALS, RULES, SPINNERS } from '../../lib/gasing-ledger';
import { computeLoadoutStats } from '../../lib/gasing-game';
import { ARENAS, BUILDS, buildKey, coreById, crownById, tipById, type Loadout } from '../../lib/gasing-data';
import './career.css';

interface Props {
  career: CareerSave;
  loadout: Loadout;
  shards: number;
  onChange: (c: CareerSave) => void;
  onFight: (b: CareerBout) => void;
  onForge: () => void;
  onBack: () => void;
}

const digits = (x: number) => String(x).padStart(2, '0');

function clock(index: number, season: 1 | 2) {
  if (season === 2)
    return ['12:12 AM', '12:55 AM', '1:35 AM', '2:20 AM', '3:00 AM', '4:20 AM', '5:55 AM'][index];
  return ARENAS[index].location.split(', ').at(-1);
}

function pick(c: CareerSave, district: number) {
  const start = district * 4;
  const first = c.wins.slice(start, start + 4).findIndex((w) => w === 0);
  return first < 0 ? start + 3 : start + first;
}

function Route({ c, select }: { c: CareerSave; select: (id: number) => void }) {
  const current = Math.floor(c.focus / 4);
  return (
    <nav className="gm-route" aria-label="District route">
      {DISTRICTS.map((name, i) => {
        const locked = !available(c, i * 4);
        const stamped = c.wins[i * 4 + 3] > 0;
        return (
          <button
            key={name}
            type="button"
            data-cleared={stamped}
            disabled={locked}
            aria-current={current === i ? 'step' : undefined}
            aria-label={name + (locked ? ' locked' : stamped ? ' stamped' : '')}
            title={
              locked
                ? 'Defeat ' + SPINNERS[i * 4 - 1].name + ' to visit'
                : DISTRICTS[i] + ' · ' + clock(i, c.season)
            }
            onClick={() => select(pick(c, i))}
          >
            <span>{locked ? <LockKeyhole /> : stamped ? <Stamp /> : digits(i + 1)}</span>
            {name}
          </button>
        );
      })}
    </nav>
  );
}

function Roster({ c, select }: { c: CareerSave; select: (id: number) => void }) {
  const district = Math.floor(c.focus / 4);
  const start = district * 4;
  return (
    <section className="gm-roster" aria-label="Local rivals">
      <div className="gm-stop">
        <span className="gm-cap">
          <Clock3 />
          {clock(district, c.season)}
        </span>
        <h2>{DISTRICTS[district]}</h2>
        <p>
          {available(c, start + 3)
            ? c.wins[start + 3]
              ? 'Master stamp collected'
              : 'Win the master’s stamp'
            : 'Beat all three to face the master'}
        </p>
      </div>
      {SPINNERS.slice(start, start + 4).map((r, i) => {
        const id = start + i;
        const locked = !available(c, id);
        const won = c.wins[id] > 0;
        const underway = c.you[id] + c.them[id] > 0;
        const master = i === 3;
        return (
          <button
            key={r.name}
            type="button"
            disabled={locked}
            data-master={master}
            aria-pressed={c.focus === id}
            onClick={() => select(id)}
          >
            <img src={careerFace(id)} width="60" height="60" alt="" />
            <span>
              <strong>{r.name}</strong>
              <small>
                {locked
                  ? 'Master locked'
                  : underway
                    ? 'Series ' + c.you[id] + ' – ' + c.them[id]
                    : won
                      ? c.contracts[id]
                        ? 'Contract sealed'
                        : 'Contract open'
                      : master
                        ? 'District master'
                        : r.style}
              </small>
            </span>
            {locked ? (
              <LockKeyhole />
            ) : c.contracts[id] ? (
              <Medal />
            ) : won ? (
              <CircleCheck />
            ) : master ? (
              <Crown />
            ) : (
              <ChevronRight />
            )}
          </button>
        );
      })}
    </section>
  );
}

function Poster({ b }: { b: CareerBout }) {
  return (
    <article className="gm-poster" aria-label="Rival portrait">
      <div className="gm-illustration">
        <img key={b.id} src={careerFace(b.id)} alt={b.name} width="480" height="480" />
        <span aria-hidden="true">{b.id % 4 === 3 ? <Crown /> : digits(b.id + 1)}</span>
      </div>
      <div className="gm-credit">
        <div className="gm-cap">{SPINNERS[b.id].title}</div>
        <h2>{b.name}</h2>
        <p>“{b.line}”</p>
      </div>
    </article>
  );
}

function Journal({
  c,
  pages,
  initial,
  close,
  swap,
}: {
  c: CareerSave;
  pages: number;
  initial: number;
  close: () => void;
  swap: () => void;
}) {
  const [page, setPage] = useState(initial);
  const dialog = useRef<HTMLDialogElement>(null);
  const final = page === 7;
  const plus = c.season === 2;
  const entry = JOURNAL[page];
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="gm-book"
      aria-labelledby="gm-chapter-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="gm-book-head">
        <span className="gm-cap">
          <BookOpen /> Workshop ledger · {plus ? 'After Hours' : 'The Midnight Run'}
        </span>
        <button type="button" aria-label="Close ledger" onClick={close}>
          <X />
        </button>
      </div>
      <div className="gm-book-art" data-finale={final}>
        <img
          alt=""
          src={'/art/gasing/rival-' + (final ? 23 : page % 2 ? 22 : 21) + '.webp'}
          width="116"
          height="116"
        />
        {final && <img alt="" src="/art/gasing/rival-21.webp" width="116" height="116" />}
      </div>
      <span className="gm-cap">
        {final ? 'Dora & Enzo · Champions' : 'Stop ' + digits(page + 1) + ' · ' + DISTRICTS[page]}
      </span>
      <h2 id="gm-chapter-title">
        {plus ? (final ? 'A city in tune' : 'Repair order ' + digits(page + 1)) : entry.title}
      </h2>
      <p>{plus ? entry.after : entry.entry}</p>
      {!plus && (
        <blockquote>
          “{entry.reply}” <strong>— Enzo</strong>
        </blockquote>
      )}
      <div className="gm-book-recap">
        <span>
          <Stamp />
          {pages} / 7 stamps
        </span>
        <span>
          <ReceiptText />
          {c.contracts.filter(Boolean).length} / 28 contracts
        </span>
      </div>
      {c.contracts.every(Boolean) && (
        <div className="gm-cap">
          <Medal />
          Guild of Master Makers
        </div>
      )}
      <div className="gm-book-nav">
        <button type="button" disabled={!page} aria-label="Previous chapter" onClick={() => setPage(page - 1)}>
          <ChevronLeft />
        </button>
        <div>
          {MATERIALS.map((material, i) => (
            <button
              type="button"
              key={material}
              disabled={i > pages}
              aria-label={DISTRICTS[i]}
              aria-current={page === i}
              title={i < pages ? material : DISTRICTS[i]}
              onClick={() => setPage(i)}
            >
              {i < pages ? <Stamp /> : i === pages ? <Orbit /> : <LockKeyhole />}
            </button>
          ))}
          <button
            type="button"
            disabled={pages < 7}
            aria-label="Finale"
            aria-current={final}
            onClick={() => setPage(7)}
          >
            <Crown />
          </button>
        </div>
        <button
          type="button"
          disabled={page >= pages}
          aria-label="Next chapter"
          onClick={() => setPage(page + 1)}
        >
          <ChevronRight />
        </button>
      </div>
      {(plus || final) && (
        <div className="gm-book-switch">
          <p>
            {plus
              ? 'Your After Hours progress stays saved.'
              : 'New Game+ brings experimental tops and changing rules. Keep all your parts and switch circuits anytime.'}
          </p>
          <button type="button" className="gm-go" onClick={swap}>
            {plus ? <Sunrise /> : <Moon />}
            {plus ? 'Return to The Midnight Run' : c.archive ? 'Resume After Hours' : 'Start After Hours'}
          </button>
        </div>
      )}
    </dialog>
  );
}

function Workshop({
  c,
  owned,
  change,
  close,
}: {
  c: CareerSave;
  owned: Loadout;
  change: (next: CareerSave) => void;
  close: () => void;
}) {
  const trial = prototype(c.focus, c.season);
  const [id, setId] = useState(c.borrow ? c.signed : -1);
  const signed = SPINNERS[id];
  const kit = signed?.kit ?? trial.kit;
  const selected = computeLoadoutStats(kit);
  const mine = computeLoadoutStats(owned);
  const build = BUILDS.find((item) => item.id === buildKey(kit.crown, kit.core, kit.tip));
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  function equipKit(borrow: boolean) {
    change({ ...c, borrow, signed: borrow ? id : c.signed });
    close();
  }
  return (
    <dialog
      ref={dialog}
      className="gm-book gm-workshop"
      aria-labelledby="gm-cart-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="gm-book-head">
        <span className="gm-cap">
          <Wrench /> Dora &amp; Enzo · Travelling workshop
        </span>
        <button type="button" aria-label="Close workshop" onClick={close}>
          <X />
        </button>
      </div>
      <h2 id="gm-cart-title">The loaner rack</h2>
      <p>
        Each district lends you a prototype. Seal a contract to carry that rival’s top for the rest of the
        circuit.
      </p>
      <div className="gm-rack">
        <button
          type="button"
          aria-label="District prototype"
          aria-pressed={id === -1}
          title="District prototype"
          onClick={() => setId(-1)}
        >
          <Orbit />
        </button>
        {SPINNERS.map(
          (r, i) =>
            c.contracts[i] && (
              <button
                type="button"
                key={r.name}
                aria-label={r.top}
                title={r.name + ' · ' + r.top}
                aria-pressed={id === i}
                onClick={() => setId(i)}
              >
                <img src={careerFace(i)} alt="" width="48" height="48" />
              </button>
            ),
        )}
      </div>
      <span className="gm-cap">
        {signed ? signed.name + ' · Signed top' : DISTRICTS[Math.floor(c.focus / 4)] + ' · Prototype'}
      </span>
      <h3>{signed?.top ?? trial.name}</h3>
      <div className="gm-parts">
        {selected.crown.name} · {selected.core.name} · {selected.tip.name}
      </div>
      <p>{build?.effect ?? selected.core.desc}</p>
      <div className="gm-specs" aria-label="Your gasing compared with this loaner">
        <span>
          Max RPM
          <strong>
            {mine.maxRpm} → {selected.maxRpm}
          </strong>
        </span>
        <span>
          Mass
          <strong>
            {mine.mass.toFixed(2)} → {selected.mass.toFixed(2)}
          </strong>
        </span>
        <span>
          Dash wait
          <strong>
            {mine.dashCd.toFixed(2)}s → {selected.dashCd.toFixed(2)}s
          </strong>
        </span>
      </div>
      <div className="gm-cart-actions">
        <button type="button" onClick={() => equipKit(false)}>
          Use my gear
        </button>
        <button type="button" className="gm-go" onClick={() => equipKit(true)}>
          Borrow for free <ArrowRight />
        </button>
      </div>
    </dialog>
  );
}

function Docket({
  b,
  c,
  contract,
  borrow,
  fight,
}: {
  b: CareerBout;
  c: CareerSave;
  contract: (active: boolean) => void;
  borrow: () => void;
  fight: () => void;
}) {
  const r = SPINNERS[b.id];
  const item = crownById(b.loadout.crown);
  const core = coreById(b.loadout.core);
  const tip = tipById(b.loadout.tip);
  const sealed = b.contract && c.contracts[b.id];
  const rematch = b.clears > 0;
  const title = b.contract
    ? r.order
    : b.id === 27 && !rematch
      ? 'Championship'
      : rematch
        ? 'Grudge match'
        : b.id % 4 === 3
          ? 'Master series'
          : 'Rival series';
  return (
    <section className="gm-docket" aria-label="Bout details">
      <div className="gm-tabs">
        <button type="button" aria-pressed={!b.contract} onClick={() => contract(false)}>
          <Orbit />
          {rematch ? 'Rematch' : 'Series'}
        </button>
        <button
          type="button"
          aria-pressed={b.contract}
          onClick={() => contract(true)}
          disabled={!rematch}
          title={rematch ? 'One duel with a fixed kit' : 'Win this series to unlock'}
        >
          {rematch ? c.contracts[b.id] ? <CircleCheck /> : <ReceiptText /> : <LockKeyhole />} Contract
        </button>
      </div>
      <div className="gm-brief" aria-live="polite">
        <div className="gm-cap">
          {b.contract
            ? 'Single duel · Fixed kit'
            : b.toWin === 1
              ? 'Single duel'
              : 'Round ' + b.round + ' · First to ' + b.toWin}
        </div>
        <h3>{title}</h3>
        {b.contract ? (
          <strong>{b.condition}</strong>
        ) : b.toWin === 1 ? (
          <p>Win to {rematch ? 'settle the score' : 'unlock the contract'}.</p>
        ) : (
          <div className="gm-rounds">
            <span>Dora</span>
            <strong>
              {b.you} — {b.them}
            </strong>
            <span>{b.name}</span>
          </div>
        )}
        {b.modifier && <p className="gm-rule">{RULES[b.modifier]}</p>}
      </div>
      <div className="gm-intel">
        <span className="gm-cap">
          {b.style} · {b.top}
        </span>
        <p>{b.tip}</p>
        {b.reaction ? (
          <small>{b.reaction}</small>
        ) : b.clears > 0 && !b.contract ? (
          <small>
            Series record · {b.clears} won · {c.losses[b.id]} lost
          </small>
        ) : null}
      </div>
      <div className="gm-gear">
        <div>
          <span className="gm-cap">
            <Wrench />
            {b.contract
              ? 'Contract kit'
              : c.borrow
                ? c.signed < 0
                  ? prototype(c.focus, c.season).name
                  : 'Signed loaner'
                : 'Your gasing'}
          </span>
          {!b.contract && (
            <button
              type="button"
              onClick={borrow}
              title="Free prototype from the travelling workshop. Your own gear stays equipped in the Forge."
            >
              {c.borrow ? 'Change kit' : 'Workshop'}
            </button>
          )}
        </div>
        <p title={[item.desc, core.desc, tip.desc].join(' ')}>
          {item.name} · {core.name} · {tip.name}
        </p>
      </div>
      <div className="gm-cta">
        <div>
          {sealed ? (
            <>
              <CircleCheck /> Contract sealed
            </>
          ) : (
            <>
              <Diamond />
              {b.reward} shards {b.contract ? 'on fulfilment' : b.toWin > 1 ? 'on series win' : 'on victory'}
            </>
          )}
        </div>
        <button className="gm-go" type="button" onClick={fight}>
          {b.contract
            ? sealed
              ? 'Replay contract'
              : 'Take contract'
            : b.round > 1
              ? 'Continue series'
              : rematch
                ? 'Fight again'
                : 'Start duel'}{' '}
          <ArrowRight />
        </button>
      </div>
    </section>
  );
}

export default function Career({ career: c, loadout, shards, onChange, onFight, onForge, onBack }: Props) {
  const [contract, setContract] = useState(false);
  const [workshop, setWorkshop] = useState(false);
  const [journal, setJournal] = useState<number | null>(c.ceremony ? 7 : null);
  const b = nextBout(c, c.focus, contract && !!c.wins[c.focus], loadout);
  const district = Math.floor(c.focus / 4);
  const stamps = DISTRICTS.filter((_, i) => c.wins[4 * i + 3] > 0).length;
  const plus = c.season === 2;
  function select(id: number) {
    setContract(false);
    onChange({ ...c, focus: id });
  }
  function swap() {
    setContract(false);
    setJournal(null);
    onChange(switchCircuit(c));
  }
  function close() {
    setJournal(null);
    if (c.ceremony) onChange({ ...c, ceremony: false });
  }
  useEffect(() => {
    if (journal !== null || workshop) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.repeat) onBack();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [journal, workshop, onBack]);
  const note = plus
    ? JOURNAL[district].after
    : district === 0 && !c.played.some(Boolean)
      ? 'Seven master stamps for the key to Ah Ma’s cart. First stop, Uncle Teo’s!'
      : JOURNAL[district].reply;
  return (
    <div className="gm-career" data-plus={plus}>
      <div className="gm-board">
        <header className="gm-head">
          <button type="button" className="gm-back" onClick={onBack}>
            <ArrowLeft /> Back
          </button>
          <div>
            <span className="gm-cap">
              {plus ? 'New Game+' : 'Career'} · {stamps} / 7 stamps
            </span>
            <h1>{plus ? 'After Hours' : 'The Midnight Run'}</h1>
          </div>
          <span className="gm-balance">
            <Diamond /> {shards.toLocaleString('en-US')}
          </span>
          {(plus || stamps === 7) && (
            <button type="button" onClick={swap}>
              {plus ? <Sunrise /> : <Moon />}
              {plus ? 'Original' : 'New Game+'}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (c.borrow) onChange({ ...c, borrow: false });
              onForge();
            }}
            title="Return any loaner and equip your own parts"
          >
            <Hammer /> Forge
          </button>
          <button type="button" onClick={() => setJournal(stamps)}>
            <BookOpen /> Ledger
          </button>
        </header>
        <Route c={c} select={select} />
        <div className="gm-main">
          <Roster c={c} select={select} />
          <div className="gm-sheet">
            <Poster b={b} />
            <Docket
              b={b}
              c={c}
              contract={setContract}
              borrow={() => setWorkshop(true)}
              fight={() => onFight(b)}
            />
          </div>
        </div>
        <button className="gm-story" type="button" onClick={() => setJournal(district)}>
          <img alt="" src={'/art/gasing/rival-' + (district % 2 ? 22 : 21) + '.webp'} width="42" height="42" />
          <span>
            <strong>{plus ? 'Workshop order' : 'Enzo'}</strong> {plus ? note : '“' + note + '”'}
          </span>
          <span>
            Read story <ChevronRight />
          </span>
        </button>
      </div>
      {workshop && <Workshop c={c} owned={loadout} change={onChange} close={() => setWorkshop(false)} />}
      {journal !== null && <Journal c={c} pages={stamps} initial={journal} close={close} swap={swap} />}
    </div>
  );
}
