/* oxlint-disable next/no-img-element -- local game textures are already compressed */
import Link from 'next/link';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  Gem,
  Hammer,
  Infinity as Loop,
  Music2,
  Settings2,
  Star,
  Sunrise,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  LockKeyhole,
} from 'lucide-react';
import { useState } from 'react';
import { ARENAS, dailyChallengeForDate } from '@/lib/gasing-data';
import { recipe } from '@/lib/gasing-workshop';
import type { View } from './room';
export const portrait = (n: number) => '/art/gasing/portrait-' + n + '.webp';
export const reaction = (n: number) => '/art/gasing/rival-' + n + '.webp';
export function Stars({ n }: { n: number }) {
  return (
    <span className="cg-stars" aria-label={n + ' stars'}>
      {[1, 2, 3].map((i) => (
        <Star key={i} size={15} fill={i <= n ? 'currentColor' : 'none'} />
      ))}
    </span>
  );
}
export function Header({ r, s }: View) {
  const title = s.phase === 'title';
  return (
    <header className="cg-nav">
      {title ? (
        <Link href="/">
          <ChevronLeft size={16} /> Arcade
        </Link>
      ) : (
        <button onClick={r.exit}>
          <ChevronLeft size={16} />
          {s.phase === 'forge' && r.forgeBack !== 'title' ? 'Back' : 'Title'}
        </button>
      )}
      <span className="cg-spacer" />
      <span>
        <Star size={15} fill="currentColor" />
        {s.save.arenaStars.reduce((x, y) => x + y, 0)} / 21
      </span>
      <span>
        <Gem size={16} />
        {s.save.shards}
      </span>
      <button onClick={r.mute} aria-label={s.save.muted ? 'Unmute' : 'Mute'}>
        {s.save.muted ? <VolumeX /> : <Volume2 />}
      </button>
      <button onClick={r.toggleSettings} aria-label="Settings">
        <Settings2 />
      </button>
    </header>
  );
}
export function Settings({ r, s }: View) {
  return (
    <div className="cg-veil">
      <section className="cg-paper cg-options" aria-label="Settings">
        <small>Game settings</small>
        <h2>At the table</h2>
        <button onClick={r.mute} aria-pressed={!s.save.muted}>
          All sound <b>{s.save.muted ? 'Off' : 'On'}</b>
        </button>
        <button onClick={r.toggleMusic} aria-pressed={r.audio.music}>
          Music <Music2 size={16} />
          <b>{r.audio.music ? 'On' : 'Off'}</b>
        </button>
        <button onClick={r.toggleMotion} aria-pressed={r.reduced}>
          Reduced motion <b>{r.reduced ? 'On' : 'Off'}</b>
        </button>
        <div className="cg-steering">
          <button onClick={r.toggleAutoSteer} aria-pressed={s.autoSteer}>
            Auto-steering <b>{s.autoSteer ? 'On' : 'Off'}</b>
          </button>
          <p>
            Chase the nearest rival. Steer to take over, then release to resume pursuit. Each player can take over
            independently.
          </p>
        </div>
        <fieldset className="cg-aim">
          <legend>Dash auto-aim</legend>
          <div>
            {(['off', 'nearby', 'classic'] as const).map((mode) => (
              <button key={mode} aria-pressed={s.dashAim === mode} onClick={() => r.setDashAim(mode)}>
                {mode === 'off' ? 'Off' : mode === 'nearby' ? 'Nearby' : 'Classic'}
              </button>
            ))}
          </div>
          <p aria-live="polite">
            {s.dashAim === 'classic'
              ? 'Release the direction keys to dash toward the nearest rival at any distance.'
              : s.dashAim === 'nearby'
                ? 'Release the direction keys to aim at a rival within dash range. Otherwise, follow your momentum.'
                : 'Release the direction keys to dash along your current path.'}{' '}
            Steer to aim manually.
          </p>
        </fieldset>
        <button className="cg-action" onClick={r.toggleSettings}>
          Done
        </button>
      </section>
    </div>
  );
}
export function Title({ r, s }: View) {
  const daily = dailyChallengeForDate(r.date);
  const progress = r.career.wins.filter(Boolean).length;
  return (
    <section className="cg-title">
      <div className="cg-brand">
        <small>
          Dora & Enzo <i /> Singapore
        </small>
        <h1>
          Crown <em>of the</em>
          <strong>Gasing</strong>
        </h1>
      </div>
      <nav aria-label="Play">
        <button className="cg-main" onClick={() => r.go('career')}>
          <Compass />
          <div>
            <small>
              Career {r.career.season === 2 ? ' +' : ''} ·{' '}
              {progress ? progress + ' / 28 beaten' : 'Seven districts'}
            </small>
            The Midnight Run
          </div>
          <ChevronRight />
        </button>
        <button onClick={() => r.go('map')}>
          <Trophy />
          Grand Tournament
        </button>
        <button onClick={() => r.openForge()}>
          <Hammer />
          3D Top Forge
        </button>
        <button onClick={r.endless} title={'Best wave ' + s.save.bestEndlessWave}>
          <Loop />
          Endless Dish
        </button>
        <button
          onClick={() => r.daily()}
          title={daily.modifier.name + ' · Best ' + (s.save.dailyBestScores[r.date] ?? 0)}
        >
          <Sunrise />
          Daily Seeded Gong
        </button>
        <button onClick={() => r.go('versus-setup')}>
          <Users />
          2P Versus Duel
        </button>
        <button onClick={() => r.go('codex')}>
          <BookOpen />
          Master Codex
        </button>
      </nav>
      <button className="cg-school-link" onClick={() => r.go('school')}>
        <Swords size={18} /> How to play & practice <ChevronRight size={15} />
      </button>
    </section>
  );
}
export function Tournament({ r, s }: View) {
  const two = s.phase === 'versus-setup';
  return (
    <section className="cg-screen">
      <div className="cg-heading">
        <small>{two ? 'One keyboard · First to two' : 'Seven masters · Three stars each'}</small>
        <h2>{two ? 'Dora vs Enzo' : 'Grand Tournament'}</h2>
        {two ? (
          <p>Dora · WASD, Space, Q, E 　/　Enzo · Arrows, Enter, Shift, / 　·　Identical gear</p>
        ) : (
          <p>Beat each master to open the next bowl and take their material to the Forge.</p>
        )}
      </div>
      <div className="cg-lineup">
        {ARENAS.map((a, i) => {
          const locked = !two && i >= s.save.unlockedArenas;
          return (
            <button
              className="gasing-arena-card"
              key={a.id}
              disabled={locked}
              onClick={() => (two ? r.versus(i) : r.arena(i))}
            >
              <img src={portrait(i + 2)} alt="" />
              <small>
                0{i + 1} {locked ? <LockKeyhole size={14} /> : !two && <Stars n={s.save.arenaStars[i]} />}
              </small>
              <h3>{a.bossName}</h3>
              <p>{a.name}</p>
            </button>
          );
        })}
      </div>
      <button className="cg-btn" onClick={() => r.openForge(s.phase)}>
        <Hammer size={16} /> {recipe(s.save.loadout)?.name ?? 'Change gear'}
      </button>
    </section>
  );
}
export function Book({ r, s }: View) {
  const [i, select] = useState(0);
  const a = ARENAS[i - 2];
  const names = ['Dora', 'Enzo', ...ARENAS.map((a) => a.bossName)];
  return (
    <section className="cg-screen">
      <div className="cg-heading">
        <small>Master Codex · Select a portrait</small>
        <h2>The spindle club</h2>
      </div>
      <div className="cg-book">
        <div>
          {names.map((name, n) => (
            <button
              key={name}
              className="gasing-codex-card"
              aria-label={name}
              aria-pressed={n === i}
              onClick={() => select(n)}
            >
              <img alt="" src={portrait(n)} />
            </button>
          ))}
        </div>
        <article className="cg-paper">
          <small>{a?.bossTitle ?? (i === 0 ? 'The pilot' : 'The cord keeper')}</small>
          <h2>{names[i]}</h2>
          <p className="cg-quote">
            “
            {a?.introBossLine ??
              (i === 0
                ? 'I can see the whole island from here. Every half second.'
                : 'I had my doubts about tying myself to a spinning top. I still do.')}
            ”
          </p>
          {a ? (
            <>
              <small>
                {a.bossTopName} <Stars n={s.save.arenaStars[i - 2]} />
              </small>
              <p>{a.hazardNote}</p>
              <button className="cg-btn" onClick={() => r.practice(i - 2, 'codex')}>
                Spar with {a.bossName}
              </button>
            </>
          ) : (
            <>
              <p>
                {i === 0
                  ? 'Hold a curve to build momentum. Lean in for a faster charge and let go before the wobble takes over.'
                  : 'A silk cord, two quick paws and very little regard for personal safety. Pull near the rim to save Dora.'}
              </p>
              <b>
                {i === 0 ? s.save.perfectLaunches + ' perfect launches' : s.save.totalCounters + ' counters'} ·{' '}
                {s.save.totalWins} victories
              </b>
            </>
          )}
        </article>
      </div>
    </section>
  );
}
export function Drills({ r }: { r: View['r'] }) {
  const goals = ['Perfect launch', 'Bank a carve', 'Charged hit', 'Counter'];
  const lesson = r.drills.indexOf(false);
  return (
    <div className="cg-drills">
      <small>Spin school · {r.drills.filter(Boolean).length}/4</small>
      <div>
        {goals.map((g, i) => (
          <span key={g} data-earned={r.drills[i]}>
            {r.drills[i] ? '✓' : '○'} {g}
          </span>
        ))}
      </div>
      {lesson >= 0 && (
        <p>
          {
            [
              'Release in gold. R retries.',
              'Hold Q and steer around the slope.',
              'With the bar full, aim and tap Space.',
              'Dash into a lunge at the flash.',
            ][lesson]
          }
        </p>
      )}
    </div>
  );
}
export function School({ r, s }: View) {
  const [i, select] = useState(0);
  return (
    <section className="cg-screen">
      <div className="cg-heading">
        <small>Enzo’s field guide</small>
        <h2>Spin school</h2>
        <p>
          Empty their RPM or knock them out of the dish. At time, lead on spin percentage. Keng must reach phase
          three.
        </p>
      </div>
      <div className="cg-lessons">
        {[
          [
            '01',
            'Wind',
            'Hold Space. Release in the gold for a fast start with half a charge. Aim with WASD or the arrow keys.',
          ],
          [
            '02',
            'Carve',
            'Steer around the slope. Hold Q or Shift to lean. The blue meter fills faster, but too much wobble hurts control.',
          ],
          [
            '03',
            'Strike',
            'Aim and tap Space. Bank a charged hit to break guard. A miss costs 130 RPM and leaves you exposed.',
          ],
          [
            '04',
            'Counter',
            'Watch the wind-up. Dash into the attack just as the counter cue appears. Or sidestep and hit during recovery.',
          ],
          [
            '05',
            'Rescue',
            'Tap E to boost and recover 90 RPM. If you’re flying out, E pulls you back and restores 210 instead.',
          ],
          [
            '06',
            'Regroup',
            'Master rim guards break at awakening. Ride downhill for spin. P pauses, R restarts. M toggles sound.',
          ],
        ].map(([n, title, body]) => (
          <div key={n}>
            <small>{n}</small>
            <h3>{title}</h3>
            <p>{body}</p>
          </div>
        ))}
      </div>
      <div className="cg-row">
        <select aria-label="Practice opponent" value={i} onChange={(e) => select(+e.target.value)}>
          {ARENAS.map((a, i) => (
            <option key={a.id} value={i}>
              {a.bossName}
            </option>
          ))}
        </select>
        <button className="cg-action" onClick={() => r.practice(i)}>
          Practice duel
        </button>
      </div>
      <Drills r={r} />
      <p>
        Half speed · T for full speed · No shard rewards.{' '}
        {s.autoSteer && 'Auto-steering is on. Steer to take over. '}
        {s.dashAim === 'classic'
          ? 'Neutral dashes aim at the nearest rival at any distance.'
          : s.dashAim === 'nearby'
            ? 'Neutral dashes aim at nearby rivals.'
            : 'Neutral dashes follow your movement.'}
      </p>
    </section>
  );
}
