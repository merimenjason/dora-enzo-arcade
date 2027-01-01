import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  Footprints,
  Heater,
  Eclipse,
  Sun,
  Drill,
  Magnet,
  Crown,
  Orbit,
  ShieldCheck,
  CloudLightning,
  Bomb,
  ScanEye,
  Shirt,
  Hourglass,
  Sprout,
  Droplet,
  Cloud,
  TreeDeciduous,
  Compass,
  Music2,
  Landmark,
  GlassWater,
  Wind,
  FlameKindling,
  Fuel,
  Fan,
  Pickaxe,
  Wallet,
  Calculator,
  Coins,
  Sparkle,
  GitFork,
  Navigation,
  Plug,
  Cable,
  CloudSun,
  Watch,
  Candy,
  Waypoints,
  Bug,
  SunMoon,
  Apple,
  Flower2,
  Wheat,
  Bird,
  Timer,
  Radio,
  AudioLines,
  Repeat2,
  Drum,
  Diamond,
  Sailboat,
  Snowflake,
  ShipWheel,
  Shell,
  Tornado,
  MountainSnow,
  Fish,
  Cog,
  Droplets,
  Wrench,
  Bolt,
  Settings,
  Castle,
  Hammer,
  Anvil,
  Flame,
  Gem,
  Zap,
  Leaf,
  Bell,
  Waves,
  Hexagon,
  Shield,
  ScrollText,
  Check,
  LockKeyhole,
  Star,
  ChevronRight,
} from 'lucide-react';
import {
  BIOMES,
  CAMP_UPGRADES,
  CHASSIS_LIST,
  SYNERGY_META,
  RELICS,
  DUO_EVOLUTIONS,
  LEGENDARIES,
  activeDuoEvolutions,
  relicById,
  type ChassisId,
  type SynergyTag,
  type RelicSpec,
} from '@/lib/goldvein-data';
import {
  BUILDINGS,
  ROLES,
  RESIDENTS,
  FOSSILS,
  CONTRACTS,
  buildingCost,
  buildBuilding,
  chooseRole,
  acceptHunt,
  claimHunt,
  huntProgress,
} from '@/lib/goldvein-camp';
import { buyChassisOrEquip, buyCampUpgrade, type GoldveinState as State } from '@/lib/goldvein-game';
import { eligibleLegendaries, equipLegendary, equipDuo, rankBonus, familyRanks } from '@/lib/goldvein-builds';
import { drawBuilding } from '@/lib/goldvein-art-camp';
import { drawAuger } from '@/lib/goldvein-art-pod';
import { drawGuardianPortrait } from '@/lib/goldvein-guardian-art';

export type Act = (fn: () => unknown) => void;
export const tint = (color: string) => ({ '--tint': color }) as CSSProperties;
const relicIcons: Record<string, typeof Gem> = {
  'magma-wake': Footprints,
  'kiln-core': Heater,
  'cinder-breach': Eclipse,
  'solar-auger': Sun,
  'jade-splinter': Gem,
  'crystal-drill': Drill,
  'geode-magnet': Magnet,
  'imperial-jade': Crown,
  'breach-bolt': Zap,
  'static-coil': Orbit,
  'parry-spark': ShieldCheck,
  'monsoon-crown': CloudLightning,
  'amber-bomb': Bomb,
  'echo-afterimage': ScanEye,
  'honey-armor': Shirt,
  'chronos-sap': Hourglass,
  'banyan-thorn': Sprout,
  'nectar-dew': Droplet,
  'spore-cloud': Cloud,
  'world-root': TreeDeciduous,
  'bell-quake': Bell,
  'compass-fortune': Compass,
  'chime-combo': Music2,
  'grand-carillon': Landmark,
  fireglass: GlassWater,
  tailpipe: Wind,
  clinker: FlameKindling,
  charcoal: Fuel,
  blowoff: Fan,
  lapidary: Pickaxe,
  'green-purse': Wallet,
  'jade-abacus': Calculator,
  ransom: Coins,
  'green-flash': Sparkle,
  fork: GitFork,
  weathervane: Navigation,
  'spark-plug': Plug,
  stepdown: Cable,
  stratosphere: CloudSun,
  wristwatch: Watch,
  toffee: Candy,
  'resin-net': Waypoints,
  moth: Bug,
  'second-sun': SunMoon,
  'field-rations': Apple,
  fern: Leaf,
  lotus: Flower2,
  nettles: Wheat,
  'phoenix-orchid': Bird,
  metronome: Timer,
  pickup: Radio,
  harmony: AudioLines,
  refrain: Repeat2,
  downbeat: Drum,
  'ballast-pearl': Diamond,
  'jet-fin': Sailboat,
  'cold-spring': Snowflake,
  rudder: ShipWheel,
  'rip-current': Waves,
  'nautilus-shell': Shell,
  riptide: Tornado,
  whitecap: MountainSnow,
  leviathan: Fish,
  'ratchet-pawl': Cog,
  buckler: Shield,
  oilcan: Droplets,
  crowbar: Wrench,
  spurs: Star,
  spare: Bolt,
  flywheel: Settings,
  citadel: Castle,
  'pile-driver': Hammer,
};
const families = {
  jade: Gem,
  molten: Flame,
  storm: Zap,
  bloom: Leaf,
  bell: Bell,
  tide: Waves,
  amber: Hexagon,
  iron: Shield,
};
export function Rune({ tag, id }: { tag: SynergyTag; id: string }) {
  const Icon = relicIcons[id] ?? families[tag];
  return (
    <span className="gv-rune" style={tint(SYNERGY_META[tag].color)}>
      <Icon />
    </span>
  );
}
type Props = { s: State; act: Act };
export function Specimen({
  id,
  still = false,
  level,
}: {
  id: ChassisId | number;
  still?: boolean;
  level?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!.getContext('2d')!;
    let handle = 0,
      last = -1e3;
    const render = (t: number) => {
      if (t - last >= 1000 / 24) {
        last = t;
        c.clearRect(0, 0, 440, 440);
        c.save();
        c.scale(2, 2);
        if (typeof id === 'number' && level != null) {
          c.translate(110, 110);
          c.scale(1.22, 1.22);
          drawBuilding(c, id, level, still ? 0 : t * 0.001);
        } else if (typeof id === 'number') drawGuardianPortrait(c, id, still ? 0 : t * 0.001);
        else {
          c.translate(110, 110);
          c.scale(1.6, 1.6);
          drawAuger(c, id, still ? 0 : t * 0.001);
        }
        c.restore();
      }
      handle = requestAnimationFrame(render);
    };
    render(0);
    return () => cancelAnimationFrame(handle);
  }, [id, still, level]);
  return <canvas width="440" height="440" ref={ref} className="gv-specimen" />;
}
function Tabs({ items, index, on }: { items: string[]; index: number; on: (i: number) => void }) {
  return (
    <nav className="gv-tabs">
      {items.map((t, i) => (
        <button key={t} aria-pressed={i === index} onClick={() => on(i)}>
          {t}
        </button>
      ))}
    </nav>
  );
}
const counters = [
  'Dodge the charge. Breach through the belly while the antlers are buried. Break both to thin the roots.',
  'Drill through the plug at the bottom of a pool to drain the current and crack her scales.',
  'Crush the cocoons before they hatch. Clip both wings to ground her. Parry the sonar.',
  'Lead it down your old tunnels. Grind along the spine to strip the plates, then hit the head.',
  'Lunge through the lantern to stop its pull. Slip past the jaws as they snap.',
  'Parry the rolling shell to jam the gears. Break a gear to shorten its ricochet.',
  'Shatter the orbiting prisms to dim their rays. Parry the pulse to expose the core.',
];
export function GuardianTip({ i }: { i: number }) {
  return <p>{counters[i]}</p>;
}
export function Journal({ s }: { s: State }) {
  const [tab, setTab] = useState(0),
    [chosen, select] = useState(0);
  const b = BIOMES[chosen],
    camp = s.save.camp;
  return (
    <>
      <Tabs
        items={[
          'Guardians',
          'Relics · ' + s.save.discoveredRelics.length + '/72',
          'Evolutions',
          'Fossils · ' + camp.fossils.length + '/' + FOSSILS.length,
          'Residents',
          'Strata',
        ]}
        index={tab}
        on={setTab}
      />
      {tab === 0 && (
        <div className="gv-split">
          <div className="gv-portrait" style={tint(b.accent)}>
            <Specimen id={chosen} still={s.reducedMotion} />
            <small>{b.name}</small>
            <h3>{b.bossName}</h3>
            <GuardianTip i={chosen} />
            <p>Break a gold-marked part for a shield. Evade while the shell hardens, then strike the opening.</p>
          </div>
          <div className="gv-stack">
            {BIOMES.map((a, i) => (
              <button key={a.id} aria-pressed={chosen === i} onClick={() => select(i)}>
                <small>0{i + 1}</small>
                <strong>{a.bossName}</strong>
                {s.save.defeatedBosses.includes(i) ? <Check /> : <ChevronRight />}
              </button>
            ))}
          </div>
        </div>
      )}
      {tab === 1 && (
        <div className="gv-grid">
          {RELICS.map((r) => (
            <div key={r.id} className="gv-tile">
              <Rune tag={r.tag} id={r.id} />
              <small>
                {s.save.discoveredRelics.includes(r.id) ? r.rarity : 'Unseen'} · {r.tag}
              </small>
              <strong>{r.name}</strong>
              <p>{r.shortDesc}</p>
            </div>
          ))}
        </div>
      )}
      {tab === 2 && (
        <>
          <p>
            Two different families unlock a pairing. Equip up to three. Five ranks in one family unlock a
            legendary.
          </p>
          <div className="gv-grid">
            {[...LEGENDARIES, ...DUO_EVOLUTIONS].map((r) => (
              <div key={r.id} className="gv-tile">
                <small>{'tags' in r ? r.tags.join(' + ') : 'Legendary · ' + r.tag}</small>
                <strong>{r.name}</strong>
                <p>{r.desc}</p>
              </div>
            ))}
          </div>
        </>
      )}
      {(tab === 3 || tab === 4) && (
        <div className="gv-grid">
          {(tab === 3 ? FOSSILS : RESIDENTS).map((f) => {
            const found = (tab === 3 ? camp.fossils : camp.rescued).includes(f.id);
            return (
              <div className="gv-tile" key={f.id}>
                <small>{BIOMES[f.biome]?.name}</small>
                <strong>{found ? f.name : tab === 3 ? 'Buried fossil' : 'Missing resident'}</strong>
                <p>
                  {found
                    ? f.desc
                    : tab === 3
                      ? 'Follow the compass. Complete a local pair for more jade.'
                      : 'Find a rescue cache for a building discount.'}
                </p>
                {found && 'line' in f && <em>{String(f.line)}</em>}
              </div>
            );
          })}
        </div>
      )}
      {tab === 5 && (
        <div className="gv-grid">
          {[
            ['Soft soil', 'Steer through it. Your empty tunnels become fast, cool return routes.'],
            ['Granite', 'Lunge or hit it with the boost gauge over half full.'],
            ['Obsidian', 'Even a lunge bounces off this dark stone. Bank a turn off it.'],
            ['Jade', 'Green veins fill your pouch. Spend loose jade at a bazaar.'],
            ['Amber', 'Blast open a pocket near a pack to hit them all.'],
            ['Water', 'A swim cools the engine and slows the rig.'],
            ['Magma', 'Stay too long and it burns through the hull. Lunge across.'],
            ['Roots', 'Cut a path now. It will grow shut behind you.'],
            ['Crystal', 'Split violet shards into a volley of seeking echoes.'],
            ['Lost hoard', 'Find a map fragment in three opening chambers for a mythic relic.'],
            [
              'Heart seals',
              'Dig beneath three different guardians or raid their sealed vaults. Then defeat the sixth guardian.',
            ],
            ['Pumps', 'Drill the numbered pumps in order. A cave-in can cost you hull if you fall behind.'],
          ].map(([name, desc]) => (
            <div key={name} className="gv-tile">
              <strong>{name}</strong>
              <p>{desc}</p>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export function Camp({ s, act }: Props) {
  const [tab, setTab] = useState(0),
    [chosen, select] = useState(0);
  const { save } = s,
    { camp } = save;
  const site = BUILDINGS[chosen],
    level = camp.buildings[site.id],
    cost = buildingCost(save, site.id);
  const npc = RESIDENTS.find((n) => n.building === site.id && camp.rescued.includes(n.id));
  return (
    <>
      <Tabs items={['Settlement', 'Rigs', 'Workshop', 'Enzo’s roles', 'Hunts']} index={tab} on={setTab} />
      {tab === 0 && (
        <>
          <div className="gv-village">
            {BUILDINGS.map((a, i) => {
              const l = camp.buildings[a.id];
              return (
                <button key={a.id} aria-pressed={chosen === i} onClick={() => select(i)} data-level={l}>
                  <Specimen id={i} still={s.reducedMotion} level={l} />
                  <strong>{a.name}</strong>
                  <small>{l ? 'Level ' + l : 'Plot ' + (i + 1)}</small>
                </button>
              );
            })}
          </div>
          <div className="gv-row gv-site">
            <div>
              <small>{npc ? npc.name + ' · 25% off' : site.line}</small>
              <h3>{site.name}</h3>
              <p>
                {site.desc} {site.perk}
              </p>
            </div>
            <button
              className="gv-gold"
              disabled={!cost || save.bankJade < cost}
              onClick={() => act(() => buildBuilding(save, site.id))}
            >
              {!cost ? 'Fully built' : (level ? 'Improve' : 'Build') + ' · ' + cost + ' jade'}
            </button>
          </div>
        </>
      )}
      {tab === 1 && (
        <div className="gv-grid">
          {CHASSIS_LIST.map((c) => {
            const owned = save.unlockedChassis.includes(c.id);
            return (
              <button
                className="gv-tile"
                key={c.id}
                disabled={!owned && save.bankJade < c.cost}
                aria-pressed={save.selectedChassis === c.id}
                onClick={() => act(() => buyChassisOrEquip(s, c.id))}
              >
                <Specimen id={c.id} still={s.reducedMotion} />
                <small>
                  {save.selectedChassis === c.id ? 'Equipped' : owned ? 'Equip' : c.cost + ' jade'} · {c.maxHp}{' '}
                  hull
                </small>
                <strong>{c.name}</strong>
                <p>{c.desc}</p>
              </button>
            );
          })}
        </div>
      )}
      {tab === 2 && (
        <div className="gv-grid">
          {CAMP_UPGRADES.map((u) => {
            const n = save.upgrades[u.id],
              price = u.baseCost + n * u.stepCost;
            return (
              <button
                key={u.id}
                className="gv-tile"
                disabled={n >= u.maxRank || price > save.bankJade}
                onClick={() => act(() => buyCampUpgrade(s, u.id))}
              >
                <Anvil />
                <small>
                  {n} / {u.maxRank} · {n >= u.maxRank ? 'Max' : price + ' jade'}
                </small>
                <strong>{u.name}</strong>
                <p>{u.desc}</p>
              </button>
            );
          })}
        </div>
      )}
      {tab === 3 && (
        <div className="gv-grid">
          {ROLES.map((r) => {
            const locked = r.building && !camp.buildings[r.building];
            return (
              <button
                className="gv-tile"
                key={r.id}
                aria-pressed={camp.role === r.id}
                disabled={!!locked}
                onClick={() => act(() => chooseRole(save, r.id))}
              >
                <small>
                  {locked
                    ? 'Build ' + BUILDINGS.find((a) => a.id === r.building)?.name
                    : camp.role === r.id
                      ? 'Assigned'
                      : 'Assign'}
                </small>
                <strong>{r.name}</strong>
                <p>{r.passive}</p>
                <p>Q · {r.active}</p>
              </button>
            );
          })}
        </div>
      )}
      {tab === 4 && (
        <div className="gv-grid">
          {CONTRACTS.map((c) => {
            const n = huntProgress(save, c.id),
              done = camp.completed.includes(c.id),
              claim = n >= c.target;
            return (
              <button
                className="gv-tile"
                key={c.id}
                disabled={done}
                aria-pressed={camp.hunt === c.id}
                onClick={() => act(() => (claim ? claimHunt(save, c.id) : acceptHunt(save, c.id)))}
              >
                <ScrollText />
                <small>
                  {done ? 'Claimed' : claim ? 'Collect' : camp.hunt === c.id ? 'Tracking' : 'Pin hunt'} ·{' '}
                  {c.reward} jade
                </small>
                <strong>{c.name}</strong>
                <p>{c.desc}</p>
                <b>
                  {n} / {c.target}
                </b>
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

export function RelicCard({ s, r }: { s: State; r: RelicSpec }) {
  const rank = s.build.ranks[r.id] ?? 0;
  const evolution = activeDuoEvolutions([...s.relics, r.id]).find(
    (d) => !activeDuoEvolutions(s.relics).includes(d)
  );
  const level = familyRanks(s, r.tag) + 1;
  return (
    <>
      <small>
        {r.rarity} · {r.tag}
      </small>
      <Rune tag={r.tag} id={r.id} />
      <strong>{r.name}</strong>
      <p>{r.shortDesc}</p>
      <b>
        {rank === 2
          ? 'III · ' + rankBonus(r.tag)
          : rank
            ? 'II · +4% damage'
            : evolution
              ? 'Pair · ' + evolution.name
              : level === 5
                ? 'Unlock legendary'
                : SYNERGY_META[r.tag].label + ' · ' + level + '/5'}
      </b>
    </>
  );
}
export function Loadout({ s, act }: Props) {
  const [slot, select] = useState(0);
  const pairs = activeDuoEvolutions(s.relics);
  const legends = eligibleLegendaries(s);
  return (
    <>
      <p>Select a socket, then a pairing. Collect five ranks in a family to forge its legendary.</p>
      <div className="gv-grid">
        {[0, 1, 2].map((i) => (
          <button key={i} aria-pressed={slot === i} onClick={() => select(i)} className="gv-tile">
            <small>Socket 0{i + 1}</small>
            <strong>{s.activeDuos[i]?.name ?? 'Empty'}</strong>
            <p>{s.activeDuos[i]?.desc ?? 'Combine different relic families.'}</p>
          </button>
        ))}
      </div>
      {pairs.length > 0 && (
        <div className="gv-wrap">
          {pairs.map((d) => (
            <button
              key={d.id}
              title={d.desc}
              aria-pressed={s.activeDuos.includes(d)}
              onClick={() => act(() => equipDuo(s, d.id, Math.min(slot, s.activeDuos.length)))}
            >
              {d.name}
            </button>
          ))}
        </div>
      )}
      <h3>
        <Star /> Legendary
      </h3>
      <div className="gv-wrap">
        {legends.map((l) => (
          <button
            key={l.id}
            aria-pressed={l.id === s.build.legendary}
            onClick={() => act(() => equipLegendary(s, l.id))}
          >
            {l.name} · {l.desc}
          </button>
        ))}
        {!legends.length && (
          <span>
            <LockKeyhole /> No family has reached five ranks.
          </span>
        )}
      </div>
      <h3>Relics</h3>
      <div className="gv-grid">
        {s.relics.map((id) => {
          const r = relicById(id)!;
          return (
            <div className="gv-tile" key={id}>
              <Rune tag={r.tag} id={r.id} />
              <small>
                {r.tag} · {familyRanks(s, r.tag)}/5
              </small>
              <strong>
                {r.name} {['', 'I', 'II', 'III'][s.build.ranks[id]]}
              </strong>
              <p>{r.detail}</p>
              {s.build.ranks[id] === 3 && <b>{rankBonus(r.tag)}</b>}
            </div>
          );
        })}
      </div>
    </>
  );
}
