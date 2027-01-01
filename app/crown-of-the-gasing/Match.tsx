/* oxlint-disable next/no-img-element -- prepacked sprites */
import { Pause, Play, StepBack, Star, Film, X } from 'lucide-react';
import { computeLoadoutStats, counterTarget, starCriteria, type TopEntity } from '@/lib/gasing-game';
import { careerFace } from '@/lib/gasing-career';
import { portrait, reaction, Stars, Settings, Drills } from './Menu';
import type { Room, View } from './room';

function Objectives({ s }: { s: View['s'] }) {
  return (
    <div className="cg-objectives">
      {starCriteria(s).map(([text, done]) => (
        <span key={text} data-done={done}>
          <Star size={14} fill={done ? 'currentColor' : 'none'} />
          {text}
        </span>
      ))}
    </div>
  );
}
export function Brief({ r, s }: View) {
  const { crown, core, tip } = computeLoadoutStats(s.activeLoadout);
  return (
    <div className="cg-veil">
      <article className="cg-paper cg-brief">
        <div>
          <img src={portrait(s.arenaIndex + 2)} alt="" />
          <small>{s.arena.bossTopName}</small>
          <h2>{s.arena.bossName}</h2>
          <p className="cg-quote">“{s.arena.introBossLine}”</p>
        </div>
        <section>
          <small>
            {s.dailyModifier
              ? 'Daily Gong · ' + s.dailyDateKey
              : s.mode === 'endless'
                ? 'Endless Dish · Wave ' + s.endless.wave
                : s.arena.location}
          </small>
          <h2>{s.arena.name}</h2>
          <p>{s.arena.hazardNote}</p>
          {s.mode === 'campaign' && <Objectives s={s} />}
          {s.dailyModifier && (
            <p>
              <b>{s.dailyModifier.name}</b> · {s.dailyModifier.desc} · Best {s.save.dailyBestScores[r.date] ?? 0}
            </p>
          )}
          <div className="cg-talk">
            <img src={portrait(1)} alt="Enzo" />
            {s.arena.introEnzoLine}
          </div>
          <small>
            {crown.name} / {core.name} / {tip.name}
          </small>
          <button className="cg-action" onClick={r.wind}>
            Wind the Silk Cord <Play size={16} />
          </button>
          <button onClick={r.exit}>Back</button>
        </section>
      </article>
    </div>
  );
}
function meter(n: number) {
  return { width: Math.min(100, Math.max(0, n * 100)) + '%' };
}
function Fighter({
  top: t,
  face,
  name,
  second = false,
  playing = true,
}: {
  top: TopEntity;
  face: string;
  name: string;
  second?: boolean;
  playing?: boolean;
}) {
  const live = t.alive && !t.ringOut && !t.spinOut;
  return (
    <div className={'cg-fighter' + (second ? ' cg-second' : '')}>
      <img alt="" src={face} />
      <div>
        <div>
          <b>{name}</b>
          <strong>
            {live ? Math.ceil(Math.max(0, t.rpm)) : 0} <small>RPM</small>
          </strong>
        </div>
        <div className="cg-meter">
          <i style={meter(live ? t.rpm / t.maxRpm : 0)} />
        </div>
        {playing ? (
          <div className="cg-power">
            <i>
              <u style={meter(t.momentum)} />
            </i>
            <span>{t.momentum >= 0.65 ? 'Charged' : t.lean > 0.4 ? 'Leaning' : 'Carve'}</span>
            <em>
              {t.precession > 0.55 ? 'Wobble' : t.whiffTimer > 0 ? 'Exposed' : t.rimShield ? 'Armoured' : ''}
            </em>
          </div>
        ) : (
          <div className="cg-enemy">
            <span>Phase {t.aiPhase}</span>
            {t.armor > 0 && <span>{t.armor} plates</span>}
            {t.heat > 0 && <span>Heat {Math.round(t.heat * 100)}%</span>}
            <em>{t.guardTimer > 0 ? 'Guard' : t.staggerTimer > 0 ? 'Stunned' : ''}</em>
          </div>
        )}
      </div>
    </div>
  );
}
function Bind({
  r,
  k,
  label,
  action,
  wait = 0,
}: {
  r: Room;
  k: string;
  label: string;
  action: string;
  wait?: number;
}) {
  return (
    <button
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        r.press(action);
      }}
      onLostPointerCapture={() => r.release(action)}
      className={wait > 0 ? 'cg-wait' : ''}
    >
      <kbd>{k}</kbd> {label} {wait > 0 && <b>{wait.toFixed(1)}</b>}
    </button>
  );
}
function Controls({ r, t, second = false }: { r: Room; t: TopEntity; second?: boolean }) {
  return (
    <div className="cg-controls" data-rim={t.rimTimer > 0}>
      <kbd data-pursuing={t.pursuing}>{t.pursuing ? 'Auto' : second ? '↑ ← ↓ →' : 'W A S D'}</kbd>
      <Bind r={r} k={second ? 'Shift' : 'Q'} label="Lean" action={second ? 'ShiftRight' : 'KeyQ'} />
      <Bind
        r={r}
        k={second ? 'Enter' : 'Space'}
        label="Dash"
        action={second ? 'Enter' : 'Space'}
        wait={t.dashCd}
      />
      <Bind r={r} k={second ? '/' : 'E'} label="Whip" action={second ? 'Slash' : 'KeyE'} wait={t.whipCd} />
    </div>
  );
}
export function Duel({ r, s }: View) {
  const two = s.mode === 'versus',
    b = s.mode === 'career' ? r.bout : null;
  const enemies = s.rivals.filter((t) => !t.isDecoy && t.alive && !t.ringOut && !t.spinOut);
  const foe = enemies[0] ?? s.rivals[0],
    counter = !!counterTarget(s);
  const name = two ? 'Enzo' : (b?.name ?? s.arena.bossName);
  const launch = s.phase === 'launch',
    time = Math.max(0, Math.ceil(s.clockLimit - s.elapsed));
  const line =
    s.mode === 'endless'
      ? 'Wave ' + s.endless.wave + ' · ' + s.endless.score
      : two
        ? 'Round ' + s.versusRound + ' · ' + s.versusP1Wins + ' – ' + s.versusP2Wins
        : b
          ? b.contract
            ? 'Contract'
            : 'Round ' + b.round + ' · ' + b.you + ' – ' + b.them
          : s.mode === 'practice'
            ? 'Practice'
            : s.mode === 'daily'
              ? 'Daily Gong'
              : 'Bowl 0' + (s.arenaIndex + 1);
  return (
    <>
      <div className="cg-hud">
        <Fighter top={s.player} face={portrait(0)} name="Dora" />
        <div className="cg-clock">
          <small>{line}</small>
          <b>
            {Math.floor(time / 60)}∶{String(time % 60).padStart(2, '0')}
          </b>
        </div>
        <Fighter
          top={foe}
          name={name}
          face={two ? portrait(1) : b ? careerFace(b.id) : portrait(s.arenaIndex + 2)}
          second
          playing={two}
        />
      </div>
      <div className="cg-hint" data-flash={counter}>
        {counter ? 'Counter · Dash now' : s.signature}
        {enemies.length > 1 && <b> · Twin B {Math.ceil(enemies[1].rpm)} RPM</b>}
        {b?.contract && <div>{b.condition}</div>}
      </div>
      {!two && !launch && !s.paused && (
        <div ref={r.scene?.dashCue} className="cg-dash-cue" aria-hidden="true" hidden>
          <b>Dash now</b>
        </div>
      )}
      <div className="cg-corner">
        <button aria-label="Pause" onClick={r.pause}>
          <Pause size={16} />
        </button>
        <button onClick={r.title}>Title</button>
        {s.mode === 'practice' && <button onClick={r.toggleSpeed}>{r.halfSpeed ? '½×' : '1×'} · T</button>}
      </div>
      {s.mode === 'practice' && r.practiceBack === 'school' && <Drills r={r} />}
      {launch ? (
        <div className="cg-launch">
          <small>{b?.top ?? s.arena.name}</small>
          <h3>{s.launchCharging ? 'Release in the gold' : 'Hold Space to wind'}</h3>
          <div className="cg-charge">
            <div style={meter(s.launchCharge)} />
            <i style={{ left: s.launchSweetMin * 100 + '%', ...meter(s.launchSweetMax - s.launchSweetMin) }} />
            <em style={{ left: 100 * s.launchCharge + '%' }} />
          </div>
          <p>WASD to aim · Release in the gold for a perfect launch</p>
          <Bind r={r} k="Space" label="Hold to wind" action="Space" />
        </div>
      ) : (
        <>
          {s.bannerTimer > 0 && s.bannerText && (
            <div className="cg-banner" key={s.bannerText}>
              <b>{s.bannerText}</b>
              <span>{s.bannerSubtext}</span>
            </div>
          )}
          {!two && s.comboStreak > 1 && s.comboTimer > 0 && (
            <div className="cg-combo">
              ×{s.comboStreak} <small>Combo</small>
            </div>
          )}
          <div className="cg-foot">
            <Controls r={r} t={s.player} />
            {two ? (
              <Controls r={r} t={foe} second />
            ) : s.enzoLineTimer > 0 ? (
              <div className="cg-talk">
                <img src={s.matchWhiffs >= 3 ? reaction(22) : portrait(1)} alt="Enzo" />
                {s.enzoLine}
              </div>
            ) : (
              <small>
                {s.matchCounters} counters · {s.matchCarveHits} charged hits · {s.matchWhiffs} misses
              </small>
            )}
          </div>
        </>
      )}
      {s.paused && (
        <div className="cg-veil">
          <section className="cg-paper cg-options">
            <small>{s.arena.name}</small>
            <h2>Duel Paused</h2>
            {s.mode === 'campaign' ? (
              <Objectives s={s} />
            ) : (
              <p>
                {two
                  ? 'Dora · WASD, Q, Space, E / Enzo · Arrows, Shift, Enter, /'
                  : (b?.tip ?? s.arena.hazardNote)}
              </p>
            )}
            <p>
              Steer with WASD. Hold Q on a curve to charge, aim and tap Space to strike. E pulls you off the rim.
            </p>
            <button className="cg-action" onClick={r.pause}>
              Resume Duel
            </button>
            <button onClick={r.retry}>
              Restart round <kbd>R</kbd>
            </button>
            <button onClick={r.toggleSettings}>Settings</button>
            <button onClick={r.exit}>Leave duel</button>
          </section>
        </div>
      )}
      {r.settings && <Settings r={r} s={s} />}
    </>
  );
}
export function Replay({ r }: View) {
  const reel = r.reel;
  return (
    <div className="cg-replay">
      <div>
        <small>
          <Film size={16} /> Finish replay · {reel.frames.length - reel.cursor < 65 ? '0.36' : '0.88'}×
        </small>
        <button onClick={r.closeReplay}>
          <X size={16} /> Close
        </button>
      </div>
      <div>
        <button
          aria-label="Rewind"
          onClick={() => {
            reel.start();
            r.sync();
          }}
        >
          <StepBack />
        </button>
        <button aria-label="Play or pause" onClick={r.toggleReplay}>
          {reel.playing ? <Pause /> : <Play />}
        </button>
        <input
          aria-label="Replay position"
          type="range"
          min={0}
          max={reel.frames.length - 1}
          value={Math.floor(reel.cursor)}
          onChange={(e) => {
            reel.seek(+e.target.value);
            r.sync();
          }}
        />
      </div>
    </div>
  );
}
export function Results({ r, s }: View) {
  const two = s.mode === 'versus',
    b = s.mode === 'career' ? r.bout : null,
    m = s.summary;
  if (s.phase === 'blessing')
    return (
      <div className="cg-veil">
        <section className="cg-paper cg-options">
          <small>Endless Dish · {s.endless.score} pts</small>
          <h2>Wave {s.endless.wave} clear</h2>
          <p>Choose a blessing for the next bowl.</p>
          {s.endless.choices.map((c) => (
            <button aria-label={c.name} key={c.id} onClick={() => r.nextWave(c.id)}>
              <div>
                <b>{c.name}</b>
                <p>{c.desc}</p>
              </div>
            </button>
          ))}
          <button onClick={r.replay}>Finish replay</button>
          <button onClick={r.title}>Title</button>
        </section>
      </div>
    );
  if (!m) return null;
  const won = m.won,
    over = Math.max(s.versusP1Wins, s.versusP2Wins) >= 2;
  const series = b && r.career.wins[b.id] > b.clears,
    done = b && (series || b.contract);
  const headline = two
    ? (won ? 'Dora' : 'Enzo') + ' wins' + (over ? ' the set' : '')
    : b?.contract
      ? m.newUnlockText?.startsWith('Contract open')
        ? 'Contract missed'
        : 'Contract sealed'
      : series
        ? 'Series won'
        : won
          ? 'Victory'
          : 'Defeat';
  const again = two
    ? over
      ? 'New series'
      : 'Next round'
    : s.mode === 'endless'
      ? 'New run'
      : done
        ? 'Return to career'
        : b
          ? 'Continue'
          : 'Rematch';
  const back = two
    ? 'Change bowl'
    : s.mode === 'campaign'
      ? 'Tournament'
      : s.mode === 'career'
        ? 'Career'
        : s.mode === 'practice'
          ? r.practiceBack === 'forge'
            ? 'Back to Forge'
            : 'Leave practice'
          : 'Title';
  const taunt = [
    'Same time tomorrow? Bring a cloth.',
    'Don’t stare at the copies, dear. They stare back.',
    'There’s a dry patch under the chair.',
    'Exactly where I predicted. More or less.',
    'That’s enough heat for a first firing.',
    'Best of ninety-nine? Mum’s not home yet.',
    'Come back when you can hear the space between strikes.',
  ][s.arenaIndex];
  const lesson =
    s.matchWhiffs >= 3
      ? 'Wait until you’re close. Aim first, then tap Dash.'
      : m.koMethod === 'ringout' && !won
        ? 'Pull the whip as you slide toward the edge.'
        : s.matchCarveHits === 0
          ? 'Lean around the slope, then aim a charged dash.'
          : s.matchCounters === 0
            ? 'Meet the flash head-on with a dash for a counter.'
            : s.arena.hazardNote;
  const score =
    b && !b.contract
      ? b.you + Number(won) + ' – ' + (b.them + Number(!won))
      : two
        ? s.versusP1Wins + ' – ' + s.versusP2Wins
        : '';
  return (
    <div className="cg-veil">
      <section className="cg-paper cg-result">
        <div className="cg-portrait">
          <img
            src={
              two ? portrait(won ? 0 : 1) : won ? reaction(23) : b ? careerFace(b.id) : portrait(s.arenaIndex + 2)
            }
            alt=""
          />
          <small>
            {b?.name ?? (two ? 'First to two' : s.arena.bossName)} {score}
          </small>
          <p className="cg-quote">
            “
            {two
              ? won
                ? 'That was a warm-up. Stop writing it down.'
                : 'Good news, Dora. I’ve promoted myself to pilot.'
              : b
                ? won
                  ? b.winLine
                  : b.lossLine
                : won
                  ? s.arena.winBossLine
                  : taunt}
            ”
          </p>
        </div>
        <div>
          <small>
            {m.koMethod === 'ringout' ? 'Ring out' : m.koMethod === 'spinout' ? 'Spin out' : 'Time'} ·{' '}
            {m.elapsed.toFixed(1)}s {s.mode === 'practice' ? '· Practice' : ''}{' '}
            {s.mode === 'endless' ? '· Wave ' + s.endless.wave : ''}
          </small>
          <h2>
            {headline} {s.mode === 'campaign' && <Stars n={m.starsEarned} />}
          </h2>
          {s.mode === 'campaign' && <Objectives s={s} />}
          {s.mode === 'practice' && <Drills r={r} />}
          <div className="cg-numbers">
            {(two
              ? [
                  [Math.ceil(Math.max(0, s.player.rpm)), 'Dora RPM'],
                  [Math.ceil(Math.max(0, s.rivals[0].rpm)), 'Enzo RPM'],
                  [m.clashes, 'Clashes'],
                ]
              : [
                  [m.counters, 'Counters'],
                  [s.matchCarveHits, 'Carve hits'],
                  [s.matchWhiffs, 'Misses'],
                  [m.whipSavesUsed, 'Saves'],
                ]
            ).map(([v, k]) => (
              <div key={k}>
                <b>{v}</b>
                <small>{k}</small>
              </div>
            ))}
          </div>
          {!two && (
            <div className="cg-talk">
              <img src={reaction(won ? 21 : 22)} alt="Enzo" />
              {!won && s.arenaIndex === 0 && m.koMethod === 'ringout'
                ? 'Congratulations. You’re a kopi float. '
                : ''}
              {won ? (b?.tip ?? s.arena.winEnzoLine) : (b?.tip ?? lesson)}
            </div>
          )}
          {s.mode !== 'practice' && (
            <p>
              {m.shardsEarned > 0 ? '+' + m.shardsEarned + ' shards · ' : ''}
              {s.mode === 'daily'
                ? 'Daily best ' + (s.save.dailyBestScores[s.dailyDateKey ?? ''] ?? 0)
                : s.mode === 'endless'
                  ? s.endless.score + ' points'
                  : !two
                    ? m.score + ' pts'
                    : ''}{' '}
              {m.newUnlockText}
            </p>
          )}
          <div className="cg-row">
            {s.mode === 'campaign' && won && s.arenaIndex < 6 ? (
              <button className="cg-action" onClick={() => r.arena(s.arenaIndex + 1)}>
                Next bowl
              </button>
            ) : null}
            <button className="cg-action" onClick={r.retry}>
              {again}
            </button>
            <button className="cg-btn" onClick={r.replay}>
              <Film size={16} /> Finish replay
            </button>
          </div>
          <div className="cg-row">
            {!done && <button onClick={r.exit}>{back}</button>}
            {s.mode === 'campaign' && <button onClick={() => r.openForge('map')}>Forge</button>}
            {back !== 'Title' && <button onClick={r.title}>Title</button>}
          </div>
        </div>
      </section>
    </div>
  );
}
