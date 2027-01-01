'use client';

import { RouteScene } from './route-art';
import Link from 'next/link';
import type { PointerEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  ChevronRight,
  Compass,
  Flame,
  Gem,
  Heart,
  House,
  Layers,
  Map,
  Pause,
  Pickaxe,
  Play,
  Settings2,
  Shield,
  Star,
  Volume2,
  VolumeX,
  X,
  Swords,
  Skull,
  Clock,
  ShoppingBag,
  Diamond,
  Wind,
  Target,
  KeyRound,
  Sun,
  Info,
} from 'lucide-react';
import { SYNERGY_META, chassisById, relicById, dailyDigForDate, type ChamberNodeKind } from '@/lib/goldvein-data';
import {
  PATHS,
  ROOMS,
  combatWaves,
  WORLD_H,
  WORLD_W,
  buyShopOffer,
  continueEndlessFromVictory,
  depart,
  leaveShop,
  pickRoute,
  selectDraftRelic,
  repairAtShrine,
  type GoldveinState,
} from '@/lib/goldvein-game';
import { inRun } from '@/lib/goldvein-save';
import { ROLES, roleFor } from '@/lib/goldvein-camp';
import { useExpedition } from './expedition';
import { Journal, Camp, Loadout, Specimen, RelicCard, GuardianTip, tint } from './collection';
import './goldvein.css';

const icons = {
  combat: Swords,
  elite: Skull,
  boss: Skull,
  vault: KeyRound,
  shrine: Sun,
  shop: ShoppingBag,
  treasure: Gem,
  pursuit: Wind,
  survive: Clock,
  trial: Target,
  miniboss: Skull,
  merchant: ShoppingBag,
};
const art = '/art/goldvein/';
const time = (v: number) => Math.floor(v / 60) + ':' + String(Math.floor(v) % 60).padStart(2, '0');
type View = Omit<ReturnType<typeof useExpedition>, 'canvas'>;
type Props = { g: View; s: GoldveinState };
function Controls() {
  return (
    <div className="gv-controls">
      <div>
        <kbd>WASD</kbd> or arrows<p>Steer the drill into enemies. Dig deep and turn up for a higher breach.</p>
      </div>
      <div>
        <kbd>Space</kbd> Boost<p>Release to cool. Retrace tunnels for speed. A full gauge stalls your boost.</p>
      </div>
      <div>
        <kbd>E</kbd> or Shift
        <p>Lunge underground just as a hit lands to counter. In the air, slam from the apex.</p>
      </div>
      <div>
        <kbd>Q</kbd> Enzo<p>Use your co-pilot’s skill. The Prospector reveals secrets and bursts nearby ore.</p>
      </div>
      <div>
        <kbd>F</kbd> Depart<p>Explore after a clear. Take a relic, then pick a route with 1–3.</p>
      </div>
      <div>
        <kbd>B</kbd> Build<p>Swap pairings and legendary effects. P pauses, M toggles audio.</p>
      </div>
    </div>
  );
}
function Cover({ s, g }: Props) {
  const daily = dailyDigForDate(g.date);
  return (
    <div className="gv-cover">
      <div className="gv-sign">
        <small>
          <span />
          Dora &amp; Enzo
          <span />
        </small>
        <h1>Goldvein</h1>
        <div className="gv-insignia">
          <i />
          <Diamond />
          <i />
        </div>
      </div>
      {g.stored && (
        <button className="gv-gold" onClick={g.restore}>
          <Play />
          <span>
            Continue dig
            <em>
              {g.stored.biome.name} · Room {g.stored.chamberInBiome}
            </em>
          </span>
          <ChevronRight />
        </button>
      )}
      <button className={g.stored ? '' : 'gv-gold'} onClick={() => g.begin('standard')}>
        <Pickaxe />
        <span>
          {g.stored ? 'New expedition' : 'Embark expedition'}
          <em>
            {chassisById(s.save.selectedChassis).name} · {s.save.camp.role}
          </em>
        </span>
        <ChevronRight />
      </button>
      <div className="gv-pair">
        <button onClick={() => g.go('camp')}>
          <House />
          Root camp
        </button>
        <button onClick={() => g.go('journal')}>
          <BookOpen />
          Field journal
        </button>
      </div>
      <button onClick={() => g.begin('daily')} title={'Daily Seeded Dig · ' + g.date}>
        <CalendarDays />
        <span>
          Daily seeded dig
          <em>
            {chassisById(daily.chassis).name} · {relicById(daily.bonusRelicId)?.name}
          </em>
        </span>
        {s.save.dailyBestScores[g.date] || <ChevronRight />}
      </button>
      <button onClick={() => g.begin('prospect')}>
        <Map />
        <span>
          Treasure hunt<em>Three peaceful digs · No combat</em>
        </span>
        <ChevronRight />
      </button>
    </div>
  );
}
function Context({ s, g }: Props) {
  const { player: p, guardian, biome: b } = s;
  const boss = s.enemies.find((e) => e.isBoss && e.alive);
  const role = ROLES.find((r) => r.id === roleFor(s))!;
  const action = p.inSoil ? 'Lunge' : 'Slam';
  const cd = p.inSoil ? Math.max(p.lungeCooldown, p.overheated) : p.slamCd;
  const left = s.secrets.filter((a) => !a.found).length;
  const [enzo, dora, answer] = s.enzoLine.split('|');
  const tutorial = s.chamberElapsed < 7 && s.biomeIndex === 0 && s.chamberInBiome === 1 && s.mode !== 'prospect';
  const goal = s.exploring
    ? left
      ? left + ' hidden · Free dig'
      : 'Fully explored'
    : s.chamberKind === 'vault' && s.nextWave
      ? 'Dig up the pink seal'
      : s.chamberKind === 'merchant'
        ? s.secrets[0]?.found
          ? 'Clear the ambush'
          : 'Free the merchant'
        : s.chamberKind === 'survive'
          ? 'Survive · ' + Math.ceil(30 - s.chamberElapsed) + 's'
          : ['pursuit', 'treasure'].includes(s.chamberKind)
            ? 'Pumps · ' + s.seals + '/3  →'
            : s.chamberKind === 'trial'
              ? s.trialFailed
                ? 'Trial missed · Finish the pack'
                : 'Avoid all damage'
              : s.chamberKind === 'combat'
                ? 'Wave ' + s.wave + '/' + combatWaves(s)
                : PATHS[s.chamberKind][0];
  return (
    <>
      <header className="gv-hud">
        <div className="gv-vitals">
          <span className={p.hp < 3 ? 'gv-low' : ''}>
            <Heart fill="currentColor" /> {p.hp}/{p.maxHp}
          </span>
          <span>
            <Shield /> {p.shield}
          </span>
          <div>
            <Flame />
            <div className="gv-bar">
              <i
                style={{
                  width: p.overdriveHeat * 100 + '%',
                  background: p.overdriveHeat > 0.78 ? '#ff6b4c' : '#ffbf61',
                }}
              />
            </div>
            {p.overheated ? 'Vent' : Math.floor(p.overdriveHeat * 100) + '%'}
          </div>
        </div>
        {boss && guardian ? (
          <div className="gv-boss">
            <strong>
              {boss.name} · {boss.phase === 2 ? 'II' : 'I'}
            </strong>
            <div className="gv-bar">
              <i style={{ width: (100 * boss.hp) / boss.maxHp + '%' }} />
            </div>
            <b>
              {guardian.cue ||
                (guardian.vulnerable > 0
                  ? 'Exposed · strike'
                  : guardian.pressure > 3
                    ? 'Shell hardened'
                    : 'Break the gold marks')}
            </b>
          </div>
        ) : (
          <div className="gv-goal">
            <small>
              {b.name} · {s.chamberInBiome}/{s.mode === 'prospect' ? 3 : ROOMS}
            </small>
            <strong>{goal}</strong>
          </div>
        )}
        <div className="gv-row">
          <span className="gv-score">{p.combo > 1 ? <b>×{p.combo}</b> : s.runScore.toLocaleString()}</span>
          <span>
            <Gem /> {s.runJade}
          </span>
          <button aria-label="Build" onClick={() => g.panel('build')}>
            <Layers />
            {s.relics.length}
            <kbd>B</kbd>
          </button>
          <button aria-label="Pause" onClick={g.pause}>
            <Pause />
          </button>
        </div>
      </header>
      <div className="gv-stage">
        {s.bannerTimer > 0 && (s.exploring || p.y > 190) && (
          <div key={s.bannerText} className="gv-banner">
            <strong>{s.bannerText}</strong>
            <span>{s.bannerSubtext}</span>
          </div>
        )}
        {s.exploring && (
          <button className="gv-gold gv-depart" onClick={() => g.act(() => depart(s))}>
            <kbd>F</kbd>
            {s.chamberKind === 'boss' && s.biomeIndex >= 5
              ? s.biomeIndex === 5 && s.keys >= 3
                ? 'Enter the Heart'
                : 'Ascend'
              : 'Take reward'}
            <ArrowRight />
          </button>
        )}
      </div>
      <footer className="gv-foot">
        <button onPointerDown={() => g.command({ slam: true })} disabled={cd > 0}>
          <kbd>E</kbd>
          {action} {cd > 0 && cd.toFixed(1)}
        </button>
        <button
          onPointerDown={() => g.command({ skill: true })}
          title={role.active}
          disabled={s.skillCd > 0 || (s.exploring && role.id !== 'prospector')}
        >
          <kbd>Q</kbd>
          {s.skillCd > 0 ? Math.ceil(s.skillCd) + 's' : role.active.split(' ·')[0]}
        </button>
        <div className="gv-line">
          {tutorial && !s.exploring ? (
            <>
              <b>WASD</b> steer · <b>Space</b> boost · Dig down, then breach and hit <b>E</b> to slam.
            </>
          ) : g.prefs.dialogue && s.enzoLineTimer > 0 ? (
            <>
              <b>Enzo</b> {enzo}{' '}
              {dora && (
                <>
                  <b>Dora</b> {dora}
                </>
              )}{' '}
              {answer && (
                <>
                  <b>Enzo</b> {answer}
                </>
              )}
            </>
          ) : (
            <>
              <b>{role.name}</b> {role.active.split(' · ')[1]}
            </>
          )}
        </div>
        <span title="Heart seals">
          <KeyRound />
          {s.keys}/3
        </span>
        <span title="Map fragments">
          <Map />
          {s.mapPieces}/3
        </span>
      </footer>
    </>
  );
}
function Intermission({ s, g }: Props) {
  const k = s.phase;
  const shop = k === 'shop',
    route = k === 'route',
    shrine = k === 'shrine';
  return (
    <div className="gv-modal gv-rewards" key={k}>
      <small>
        {s.biome.name} · Room {s.chamberInBiome} / {s.mode === 'prospect' ? 3 : ROOMS}
      </small>
      <h2>
        {route ? 'Choose your descent' : shop ? 'Lantern bazaar' : shrine ? 'Banyan blessing' : 'Claim a relic'}
      </h2>
      {shop && <p>{s.enzoLine}</p>}
      <div className="gv-progress">
        {Array.from({ length: s.mode === 'prospect' ? 3 : ROOMS }, (_, i) => (
          <i className={i < s.chamberInBiome ? 'lit' : ''} key={i} />
        ))}
      </div>
      {route && s.bannerText.includes(' · ') && (
        <p>
          {s.bannerText} · {s.bannerSubtext}
        </p>
      )}
      {route ? (
        <div className="gv-cards">
          {s.routeChoices.map((c, i) => {
            const Icon = icons[c.kind as ChamberNodeKind];
            return (
              <button
                key={c.kind}
                className={'gv-card ' + (c.kind === 'boss' ? 'gv-guardian' : '')}
                onClick={() => g.act(() => pickRoute(s, i))}
              >
                <small>
                  <kbd>{i + 1}</kbd> <Icon /> {c.kind}
                </small>
                {c.kind === 'boss' ? (
                  <Specimen id={s.biomeIndex} still={s.reducedMotion} />
                ) : (
                  <RouteScene index={s.biomeIndex} still={s.reducedMotion} kind={c.kind} />
                )}
                <strong>{c.title}</strong>
                {c.kind === 'boss' ? <GuardianTip i={s.biomeIndex} /> : <p>{c.desc}</p>}
                <b>{c.rewardHint}</b>
              </button>
            );
          })}
        </div>
      ) : shop ? (
        <div className="gv-cards">
          {s.shopOffers.map((o) => {
            const r = o.relicId ? relicById(o.relicId) : null;
            return (
              <button
                className="gv-card"
                key={o.id}
                style={r ? tint(SYNERGY_META[r.tag].color) : undefined}
                disabled={
                  o.bought ||
                  o.price > s.runJade ||
                  (o.kind === 'heal' && s.player.hp >= s.player.maxHp) ||
                  (o.kind === 'shield' && s.player.shield >= s.player.maxShield)
                }
                onClick={() => g.act(() => buyShopOffer(s, o.id))}
              >
                {r ? (
                  <RelicCard s={s} r={r} />
                ) : (
                  <>
                    <small>Service</small>
                    <span className="gv-rune">{o.kind === 'heal' ? <Heart /> : <Shield />}</span>
                    <strong>{o.name}</strong>
                    <p>{o.desc}</p>
                  </>
                )}
                <b>{o.bought ? 'Sold' : o.price + ' jade'}</b>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="gv-cards">
          {s.draftChoices.map((r, i) => (
            <button
              key={r.id}
              style={tint(SYNERGY_META[r.tag].color)}
              className="gv-card"
              onClick={() => g.act(() => selectDraftRelic(s, r.id))}
            >
              <kbd>{i + 1}</kbd>
              <RelicCard s={s} r={r} />
            </button>
          ))}
        </div>
      )}
      <div className="gv-row">
        <span>
          <Heart /> {s.player.hp}/{s.player.maxHp}
        </span>
        <span>
          <Shield /> {s.player.shield}
        </span>
        <span>
          <Gem /> {s.runJade}
        </span>
        <button onClick={() => g.panel('build')}>
          <Layers />
          Build <kbd>B</kbd>
        </button>
        {shrine && (
          <button className="gv-gold" onClick={() => g.act(() => repairAtShrine(s))}>
            Full repair + shield <kbd>H</kbd>
          </button>
        )}
        {shop && (
          <button className="gv-gold" onClick={() => g.act(() => leaveShop(s))}>
            Leave <ArrowRight />
          </button>
        )}
        <button onClick={g.home}>Save & exit</button>
      </div>
    </div>
  );
}
function Finale({ s, g }: Props) {
  const won = s.phase === 'victory',
    survey = s.mode === 'prospect';
  return (
    <div className="gv-modal gv-final">
      <small>
        {s.biome.name} · {time(s.elapsed)} · {s.runScore.toLocaleString()} points
      </small>
      <Specimen id={s.chassis} still={s.reducedMotion} />
      <h2>
        {s.trueEnding
          ? 'The Heart answers'
          : won
            ? survey
              ? 'Survey complete'
              : 'Back in daylight'
            : 'Hull breached'}
      </h2>
      <p>
        {s.trueEnding
          ? 'Dora shut off the engine. The whole mountain kept humming. Far above, the first golden leaf unfurled at Root Camp.'
          : won
            ? survey
              ? 'Enzo kept the treasure. Dora kept the map.'
              : 'Three Heart seals from different strata will open the living seam beneath the city.'
            : 'Last hit · ' + s.lastDamage}
      </p>
      {!won && s.chamberKind === 'boss' && <GuardianTip i={s.biomeIndex} />}
      <div className="gv-wrap">
        <span>
          <Gem /> +{s.banked} banked
        </span>
        <span>{s.counters} counters</span>
        <span>{s.slams} slams</span>
        <span>{s.secretsFoundRun} finds</span>
      </div>
      <div className="gv-wrap">
        {won && !survey && (
          <button className="gv-gold" onClick={() => g.act(() => continueEndlessFromVictory(s))}>
            Endless deep vein
          </button>
        )}
        <button onClick={() => g.begin(s.mode === 'endless' ? 'standard' : s.mode)}>Dig again</button>
        <button onClick={() => g.go('camp')}>Root camp</button>
        <button onClick={g.home}>Title</button>
      </div>
    </div>
  );
}
function Overlay({ s, g }: Props) {
  const settings = g.page === 'settings',
    build = g.page === 'build',
    replace = g.page === 'replace',
    paused = s.paused && !g.page;
  return (
    <div className="gv-overlay">
      <div className={'gv-modal ' + (build ? 'gv-wide' : '')}>
        <div className="gv-row">
          <h2>
            {build
              ? 'Rig & relics'
              : replace
                ? 'Replace saved dig?'
                : paused
                  ? 'Expedition paused'
                  : settings
                    ? 'Preferences'
                    : 'How to dig'}
          </h2>
          <button aria-label="Close" onClick={g.pause}>
            <X />
          </button>
        </div>
        {build ? (
          <Loadout s={s} act={g.act} />
        ) : replace ? (
          <>
            <p>Starting a new expedition erases your suspended run. Banked jade and camp progress stay safe.</p>
            <div className="gv-wrap">
              <button onClick={g.pause}>Cancel</button>
              <button className="gv-gold" onClick={g.confirm}>
                Start fresh
              </button>
            </div>
          </>
        ) : (
          <>
            {paused && s.guardian && <GuardianTip i={s.biomeIndex} />}
            {!settings && <Controls />}
            {(paused || settings) && (
              <div className="gv-wrap">
                {(['assist', 'auto', 'motion', 'dialogue'] as const).map((k, i) => (
                  <button key={k} aria-pressed={g.prefs[k]} onClick={() => g.change(k)}>
                    {g.prefs[k] && <Check />}
                    {['Lunge assist', 'Auto-steer', 'Motion', 'Banter'][i]}
                  </button>
                ))}
                <button onClick={g.mute}>{s.save.muted ? 'Unmute' : 'Mute'}</button>
              </div>
            )}
            <p>
              {settings
                ? 'Lunge assist aims a neutral underground lunge at a nearby enemy. Auto-steer chases enemies. Your steering always takes priority.'
                : 'Drag to steer and boost. Right-click to lunge or slam. Gamepad uses the left stick, A to boost, B to strike and X for Enzo.'}
            </p>
            {paused && (
              <div className="gv-wrap">
                <button className="gv-gold" onClick={g.pause}>
                  <Play />
                  Resume digging
                </button>
                <button onClick={() => g.panel('build')}>Build</button>
                <button onClick={g.home}>Save & exit</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
export default function GoldveinPage() {
  const { canvas, ...g } = useExpedition(),
    s = g.s;
  const phase = s?.phase,
    playing = phase === 'playing',
    title = phase === 'title',
    camp = phase === 'camp',
    journal = phase === 'journal';
  function aim(e: PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    g.command({
      aimX: ((e.clientX - rect.left) * WORLD_W) / rect.width,
      aimY: ((e.clientY - rect.top) * WORLD_H) / rect.height,
    });
  }
  return (
    <main className={'gv-root' + (!g.prefs.motion ? ' gv-still' : '')} data-ready={!!s} data-phase={phase}>
      {!playing && (
        <div className="gv-bg">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="" src={art + 'title.webp'} draggable={false} />
          <div className="gv-motes">
            {Array.from({ length: 30 }, (_, i) => (
              <i
                key={i}
                style={{
                  left: ((i * 73) % 100) + '%',
                  bottom: ((i * 53) % 97) + '%',
                  animationDelay: -i * 1.23 + 's',
                  animationDuration: 6 + (i % 7) + 's',
                }}
              />
            ))}
          </div>
        </div>
      )}
      <div className="gv-game" hidden={!playing}>
        <canvas
          ref={canvas}
          className="gv-canvas"
          width={WORLD_W}
          height={WORLD_H}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            g.unlock();
            if (e.button === 2) {
              g.command({ slam: true });
              return;
            }
            e.currentTarget.setPointerCapture(e.pointerId);
            g.command({ boost: true });
            aim(e);
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) aim(e);
          }}
          onLostPointerCapture={() => {
            g.command({ boost: false, aimX: null, aimY: null });
          }}
        />
        {s && playing && <Context g={g} s={s} />}
      </div>
      {s && (
        <>
          {(title || camp || journal) && (
            <header className="gv-top">
              {title ? (
                <Link href="/">
                  <ArrowLeft />
                  Arcade
                </Link>
              ) : (
                <button onClick={g.home}>
                  <ArrowLeft />
                  Title
                </button>
              )}
              <div className="gv-row">
                <span>
                  <Gem />
                  {s.save.bankJade} jade
                </span>
                <span>
                  <Star />
                  {s.save.bestScore.toLocaleString()}
                </span>
                <button title="How to dig" aria-label="How to dig" onClick={() => g.panel('help')}>
                  <Info />
                </button>
                <button aria-label="Sound" onClick={g.mute}>
                  {s.save.muted ? <VolumeX /> : <Volume2 />}
                </button>
                <button aria-label="Preferences" onClick={() => g.panel('settings')}>
                  <Settings2 />
                </button>
              </div>
            </header>
          )}
          {title ? (
            <>
              <Cover s={s} g={g} />
              <div className="gv-edition">
                <Compass /> {s.save.defeatedBosses.includes(6) ? 'Keeper of the Heart' : 'The living seam'} <i />{' '}
                2.0
              </div>
            </>
          ) : camp || journal ? (
            <div className="gv-modal gv-wide">
              <small>{camp ? 'The settlement' : 'Natural history'}</small>
              <h2>{camp ? 'Root camp' : 'Field journal'}</h2>
              {camp ? <Camp s={s} act={g.act} /> : <Journal s={s} />}
            </div>
          ) : !playing && inRun(s) ? (
            <Intermission s={s} g={g} />
          ) : !playing ? (
            <Finale s={s} g={g} />
          ) : null}
          {(g.page || s.paused) && <Overlay s={s} g={g} />}
          {g.saveError && (
            <div role="alert" className="gv-error">
              Browser storage unavailable. Progress may be lost.
            </div>
          )}
        </>
      )}
    </main>
  );
}
