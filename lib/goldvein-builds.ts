// Run-only buildcraft. The engine owns combat and presentation. Hooks feed
// effects back through its normal armor, kill-credit, scoring and FX paths.
import { RELICS, LEGENDARIES, SYNERGY_META, activeDuoEvolutions, relicById } from './goldvein-data.js';
import type { RelicSpec, SynergyTag, LegendarySpec } from './goldvein-data.js';
import type { GoldveinState, EnemyEntity } from './goldvein-game.js';
import { buildingLevel, roleFor } from './goldvein-camp.js';

export const LEGEND_THRESHOLD = 5;
export const MAX_RANK = 3;
export const DUO_SLOTS = 3;

const rankPerks: Record<SynergyTag, string> = {
  molten: '+10% damage while boosting',
  jade: '+10% Jade earned',
  storm: '+5% crit chance',
  amber: '−5% co-pilot cooldown',
  bloom: '+1 max HP and mend 1 HP',
  bell: '+10% slam damage',
  tide: '+5% turning speed',
  iron: '−5% heat buildup',
};
export function rankBonus(tag: SynergyTag): string {
  return rankPerks[tag];
}

type Echo = { at: number; x: number; y: number; damage: number; targetId?: number };

export interface BuildState {
  ranks: Record<string, number>;
  legendary: string | null;
  upgrades: number;
  mastered: Record<SynergyTag, number>;
  breaches: number;
  lunges: number;
  strikes: number;
  kills: number;
  clears: number;
  lastMove: 'lunge' | 'slam' | null;
  spentOrchid: boolean;
  springLoaded: boolean;
  angerUntil: number;
  flashUntil: number;
  ready: Record<string, number>;
  pending: Echo[];
}

export function freshBuild(): BuildState {
  return {
    ranks: {},
    legendary: null,
    upgrades: 0,
    mastered: { molten: 0, jade: 0, storm: 0, amber: 0, bloom: 0, bell: 0, tide: 0, iron: 0 },
    breaches: 0,
    lunges: 0,
    strikes: 0,
    kills: 0,
    clears: 0,
    lastMove: null,
    spentOrchid: false,
    springLoaded: false,
    angerUntil: 0,
    flashUntil: 0,
    ready: {},
    pending: [],
  };
}

export function familyRanks(s: GoldveinState, tag: SynergyTag): number {
  return s.relics.reduce((total, id) => total + (relicById(id)?.tag === tag ? (s.build.ranks[id] ?? 1) : 0), 0);
}

export function eligibleLegendaries(s: GoldveinState): LegendarySpec[] {
  return LEGENDARIES.filter((l) => familyRanks(s, l.tag) >= LEGEND_THRESHOLD);
}

export function equipLegendary(s: GoldveinState, id: string): boolean {
  if (!eligibleLegendaries(s).some((l) => l.id === id)) return false;
  s.build.legendary = id;
  return true;
}

export function equipDuo(s: GoldveinState, id: string, slot: number): boolean {
  if (!Number.isInteger(slot) || slot < 0 || slot >= DUO_SLOTS || slot > s.activeDuos.length) return false;
  const duo = activeDuoEvolutions(s.relics).find((d) => d.id === id);
  if (!duo) return false;
  const index = s.activeDuos.findIndex((d) => d.id === id);
  if (index >= 0) {
    if (slot === s.activeDuos.length) return false;
    s.activeDuos[index] = s.activeDuos[slot];
  }
  s.activeDuos[slot] = duo;
  if (!hasDuo(s, 'spring')) s.build.springLoaded = false;
  return true;
}

function announce(s: GoldveinState, title: string, name: string, desc: string) {
  s.bannerText = title + ' · ' + name;
  s.bannerSubtext = desc;
  s.bannerTimer = 3.2;
  s.events.push({ type: 'duo_unlock', x: s.player.x, y: s.player.y, intensity: 1.5, label: name });
}

export function giveRelic(s: GoldveinState, id: string): boolean {
  const relic = relicById(id);
  if (!relic) return false;
  const b = s.build,
    p = s.player;
  const rank = b.ranks[id] ?? (s.relics.includes(id) ? 1 : 0);
  if (rank >= MAX_RANK) return false;
  b.ranks[id] = rank + 1;
  if (s.mode !== 'daily' && !s.save.discoveredRelics.includes(id)) s.save.discoveredRelics.push(id);
  let hp = 0;
  if (!rank) {
    const before = activeDuoEvolutions(s.relics);
    s.relics.push(id);
    if (id === 'honey-armor') hp = 2;
    if (id === 'spare') {
      p.maxShield++;
      p.shield++;
    }
    for (const duo of activeDuoEvolutions(s.relics)) {
      if (before.includes(duo)) continue;
      const equip = s.activeDuos.length < DUO_SLOTS;
      if (equip) s.activeDuos.push(duo);
      announce(s, equip ? 'DUO EVOLUTION' : 'DUO AVAILABLE', duo.name, duo.desc);
    }
  } else {
    b.upgrades++;
    if (rank + 1 === MAX_RANK) {
      b.mastered[relic.tag]++;
      if (relic.tag === 'bloom') hp = 1;
      announce(s, 'RANK III', relic.name, rankBonus(relic.tag));
    }
  }
  p.maxHp += hp;
  p.hp = Math.min(p.maxHp, p.hp + hp);
  if (familyRanks(s, relic.tag) === LEGEND_THRESHOLD) {
    const l = LEGENDARIES.find((l) => l.tag === relic.tag)!;
    const equip = b.legendary === null;
    if (equip) b.legendary = l.id;
    announce(s, equip ? 'LEGENDARY' : 'LEGEND AVAILABLE', l.name, l.desc);
  }
  return true;
}

// Offer a new in-family piece, a rank-up and a wild card from another
// family whenever possible. Rarity floors take precedence over slot roles.
export function draftRelics(
  s: GoldveinState,
  random: () => number,
  count = 3,
  floor?: 'rare' | 'mythic'
): RelicSpec[] {
  const rarity = { common: 0, rare: 1, mythic: 2 };
  const owned = new Set(s.relics);
  const families = new Set(s.relics.map((id) => relicById(id)?.tag));
  const available = RELICS.filter((r) => (s.build.ranks[r.id] ?? 0) < MAX_RANK);
  const out: RelicSpec[] = [];
  while (out.length < count && available.length) {
    const pool = floor ? available.filter((r) => rarity[r.rarity] >= rarity[floor]) : available;
    const candidates = pool.length ? pool : available;
    const slot = out.length;
    const preferred = candidates.filter((r) => {
      if (slot === 1) return owned.has(r.id);
      if (owned.has(r.id)) return false;
      return slot === 0 ? families.has(r.tag) : !families.has(r.tag);
    });
    const choices = preferred.length ? preferred : candidates;
    const weights = choices.map((r) =>
      r.rarity === 'common' ? 6 : r.rarity === 'rare' ? 4 : 1 + Math.min(2, s.biomeIndex * 0.4)
    );
    let ticket = random() * weights.reduce((a, b) => a + b, 0);
    let index = 0;
    while (index < choices.length - 1 && ticket >= weights[index]) {
      ticket -= weights[index++];
    }
    out.push(choices[index]);
    available.splice(available.indexOf(choices[index]), 1);
  }
  return out;
}

function hasDuo(s: GoldveinState, id: string) {
  return s.activeDuos.some((d) => d.id === id);
}

export function buildModifiers(s: GoldveinState) {
  const b = s.build,
    p = s.player,
    r = b.ranks,
    m = b.mastered;
  const role = roleFor(s);
  const museum = buildingLevel(s, 'museum');
  let crit = 0.05 * m.storm;
  if (role === 'gambler') crit += p.hp * 2 <= p.maxHp ? 0.36 : 0.12;
  if (r.fireglass && p.overdriveHeat > 0.65 && !p.overheated) crit += 0.2;
  if (r.harmony && p.combo >= 8) crit += 0.18;
  if (b.flashUntil > s.elapsed) crit += 0.5;
  return {
    speed: r.rudder && p.tunnelTime >= 0.35 ? 1.12 : 1,
    turn: 1 + (r.weathervane && p.boosting ? 0.22 : 0) + (r['jet-fin'] && !p.inSoil ? 0.15 : 0) + m.tide * 0.05,
    heat:
      (1 - 0.06 * buildingLevel(s, 'lab')) *
      (role === 'engineer' ? 0.8 : 1) *
      (r.oilcan ? 0.82 : 1) *
      (1 - 0.05 * m.iron),
    slamRadius: (role === 'demolitionist' ? 1.15 : 1) * (b.springLoaded ? 1.25 : 1),
    slamCd: r.flywheel ? 0.82 : 1,
    breach: r['jet-fin'] ? 1.15 : 1,
    crit,
    jade: 1 + 0.07 * buildingLevel(s, 'office') + (role === 'prospector' ? 0.1 : 0) + m.jade * 0.1,
    sonar: (role === 'prospector' ? 40 : 0) + (museum ? museum * 25 + 5 * s.save.camp.fossils.length : 0),
    skillCd: 1 - 0.06 * buildingLevel(s, 'workshop') - m.amber * 0.05,
  };
}

export function relicDamage(s: GoldveinState, e: EnemyEntity, source: string): number {
  const b = s.build,
    p = s.player,
    r = b.ranks;
  // Stack the percentages additively so mixed end-game builds don't explode.
  let bonus = b.upgrades * 0.04;
  if (e.isBoss) bonus += 0.05 * buildingLevel(s, 'lodge');
  if (p.boosting) bonus += b.mastered.molten * 0.1;
  if (r.ransom) bonus += 0.01 * Math.min(25, Math.floor(s.runJade / 10));
  if (r['rip-current'] && e.flies) bonus += 0.35;
  if (r.crowbar && e.armored) bonus += 0.3;
  if (b.angerUntil > s.elapsed) bonus += 0.4;
  if (source === 'amber' && roleFor(s) === 'demolitionist') bonus += 0.35;
  if (source === 'slam') {
    bonus += 0.1 * b.mastered.bell;
    if (r['ballast-pearl']) bonus += 0.55 * Math.min(1, p.breachDepth / 240);
    if (b.springLoaded) bonus += 0.7;
  }
  if (source === 'drill') {
    if (r.lapidary && e.hp >= e.maxHp) bonus += 0.5;
    if (r.fern && !p.shield) bonus += 0.25;
    if (r.whitecap && !p.inSoil) bonus += 0.55;
    if (r.buckler && p.shield) bonus += 0.18;
    if (r.spurs && p.lungeTimer > 0) bonus += 0.65;
    if (b.legendary === 'aegis' && p.invulnTimer > 0) return (1 + bonus) * 2;
  }
  return 1 + bonus;
}

type AreaSource = 'lava' | 'bell' | 'amber';
export interface BuildHooks {
  damage: (s: GoldveinState, e: EnemyEntity, raw: number, crit: boolean, source: AreaSource) => void;
  shots: (
    s: GoldveinState,
    x: number,
    y: number,
    count: number,
    kind: 'jade' | 'pollen' | 'echo',
    damage: number,
    color: string
  ) => void;
  shock: (s: GoldveinState, x: number, y: number, radius: number, color: string) => void;
  arc: (s: GoldveinState, x: number, y: number, damage: number, jumps: number) => void;
  popup: (s: GoldveinState, x: number, y: number, text: string, color: string) => void;
}
export type BuildEvent =
  | 'chamber'
  | 'breach'
  | 'slam'
  | 'lunge'
  | 'counter'
  | 'hurt'
  | 'ko'
  | 'drill'
  | 'jade'
  | 'amber'
  | 'secret'
  | 'clear';

const jade = SYNERGY_META.jade.color,
  leaf = SYNERGY_META.bloom.color,
  pink = SYNERGY_META.bell.color;
const flame = SYNERGY_META.molten.color,
  gold = SYNERGY_META.amber.color,
  blue = SYNERGY_META.tide.color;

function ready(s: GoldveinState, key: string, delay: number): boolean {
  if (s.build.ready[key] > s.elapsed) return false;
  s.build.ready[key] = s.elapsed + delay;
  return true;
}

function gainShield(s: GoldveinState, h: BuildHooks, label: string) {
  const p = s.player;
  if (p.shield >= p.maxShield) return;
  p.shield++;
  h.popup(s, p.x, p.y - 50, label + ' +1', blue);
}

function mend(s: GoldveinState, h: BuildHooks, label: string) {
  const p = s.player;
  if (p.hp <= 0 || p.hp >= p.maxHp) return;
  p.hp++;
  h.popup(s, p.x, p.y - 52, label + ' +1 HP', leaf);
}

function combo(s: GoldveinState, n: number) {
  const p = s.player;
  p.combo += n;
  p.comboTimer = Math.max(p.comboTimer, 3.5);
  s.bestComboRun = Math.max(s.bestComboRun, p.combo);
}

function mine(s: GoldveinState, x: number, y: number, damage: number, maxAge: number) {
  if (s.emberMines.length >= 16) s.emberMines.shift();
  s.emberMines.push({ id: s.nextId++, x, y, damage, maxAge, age: 0 });
}

function burst(
  s: GoldveinState,
  h: BuildHooks,
  radius: number,
  damage: number,
  source: AreaSource,
  x = s.player.x,
  y = s.player.y,
  stun = 0
) {
  h.shock(s, x, y, radius, source === 'bell' ? pink : source === 'lava' ? flame : gold);
  for (const e of s.enemies) {
    if (!e.alive || e.hp <= 0 || Math.hypot(e.x - x, e.y - y) > radius + e.radius) continue;
    if (stun > 0 && !e.isBoss) e.stunTimer = Math.max(stun, e.stunTimer);
    h.damage(s, e, damage, false, source);
  }
}

function sweep(s: GoldveinState, radius: number, reflect = false) {
  // May be called inside the main projectile iteration. Flag expired shots
  // instead of splicing the array. Reflections reuse the original entity.
  const p = s.player;
  for (const shot of s.projectiles) {
    if (shot.friendly || shot.age >= shot.maxAge || Math.hypot(shot.x - p.x, shot.y - p.y) > radius) continue;
    if (!reflect) {
      shot.age = shot.maxAge + 1;
      continue;
    }
    shot.kind = 'reflected';
    shot.friendly = true;
    shot.homing = true;
    shot.gravity = false;
    shot.color = blue;
    shot.vx *= -1.5;
    shot.vy *= -1.5;
    shot.damage = 42;
    shot.maxAge = shot.age + 1.8;
  }
}

export function tickBuild(s: GoldveinState, dt: number, h: BuildHooks) {
  const b = s.build,
    p = s.player,
    r = b.ranks;
  if (r.metronome && p.comboTimer > 0) p.comboTimer += dt * 0.3;
  for (let i = b.pending.length - 1; i >= 0; i--) {
    const hit = b.pending[i];
    if (s.elapsed < hit.at) continue;
    b.pending.splice(i, 1);
    if (hit.targetId === undefined) {
      burst(s, h, 165, hit.damage, 'amber', hit.x, hit.y);
    } else {
      const enemy = s.enemies.find((e) => e.id === hit.targetId && e.alive);
      if (enemy) {
        h.shock(s, enemy.x, enemy.y, 72, gold);
        // Echo a fraction of the *landed* strike without stacking bonuses twice.
        h.damage(s, enemy, hit.damage / relicDamage(s, enemy, 'amber'), false, 'amber');
      }
    }
  }
  if (r.blowoff && p.overheated > 0 && ready(s, 'valve', 8)) {
    p.overdriveHeat = 0;
    p.overheated = 0;
    h.popup(s, p.x, p.y - 48, 'VENT!', flame);
    burst(s, h, 230, 90, 'lava');
  }
  if (r.stratosphere && !p.inSoil && ready(s, 'air', 0.6)) h.arc(s, p.x, p.y, 25, 2);
  if (b.legendary === 'supernova' && p.boosting && p.overdriveHeat > 0.5 && ready(s, 'nova', 0.55))
    burst(s, h, 150, 40, 'lava');
  if (b.legendary === 'thunder' && ready(s, 'thunder', 1.1)) h.arc(s, p.x, p.y, 34, 3);
}

export function procBuild(s: GoldveinState, event: BuildEvent, h: BuildHooks, target?: EnemyEntity, amount = 0) {
  const b = s.build,
    p = s.player,
    r = b.ranks,
    l = b.legendary;
  const role = roleFor(s);
  const x = p.x,
    y = p.y;
  const duo = (id: string) => hasDuo(s, id);
  if (event === 'slam' || event === 'lunge') {
    if (duo('pendulum') && b.lastMove && b.lastMove !== event) h.shots(s, x, y, 3, 'echo', 21, pink);
    b.lastMove = event;
  }
  switch (event) {
    case 'chamber':
      b.pending.length = 0;
      b.springLoaded = false;
      b.lastMove = null;
      b.flashUntil = 0;
      b.angerUntil = 0;
      if (r.citadel) gainShield(s, h, 'CITADEL');
      break;
    case 'clear': {
      b.clears++;
      const garden = buildingLevel(s, 'garden');
      if (garden && b.clears % (6 - garden) === 0) mend(s, h, 'ORCHID');
      break;
    }
    case 'secret':
      if (r['green-purse']) {
        s.runJade += 18;
        h.popup(s, x, y - 70, 'PURSE +18', jade);
      }
      if (r['field-rations']) mend(s, h, 'RAMBUTAN');
      break;
    case 'amber':
      if (r.toffee) p.overdriveHeat = Math.max(0, p.overdriveHeat - 0.35);
      break;
    case 'jade':
      if (r['green-flash']) b.flashUntil = s.elapsed + 2;
      if (duo('spring') && !b.springLoaded) {
        b.springLoaded = true;
        h.popup(s, x, y - 48, 'SLAM CHARGED', jade);
      }
      if (!ready(s, 'ore', 0.65)) break;
      if (r.lotus) h.shots(s, x, y, 2, 'pollen', 24, leaf);
      if (duo('crystal-song')) {
        h.shots(s, x, y, 1, 'echo', 26, pink);
        combo(s, 3);
      }
      break;
    case 'lunge':
      b.lunges++;
      if (r.tailpipe) {
        const direction = Math.atan2(p.vy, p.vx);
        for (let i = 0; i < 3; i++)
          mine(s, x - 38 * i * Math.cos(direction), y - 38 * i * Math.sin(direction), 30, 4);
      }
      if (duo('magnet')) {
        h.shock(s, x, y, 190, blue);
        sweep(s, 190, true);
      } else if (r['resin-net']) {
        h.shock(s, x, y, 165, gold);
        sweep(s, 165);
      }
      if (r['spark-plug']) h.arc(s, x, y, 25, 2);
      if (r['pile-driver'] && b.lunges % 3 === 0) burst(s, h, 180, 85, 'bell');
      if (duo('fireweed') && p.overdriveHeat > 0.45) h.shots(s, x, y, 4, 'pollen', 25, flame);
      break;
    case 'slam':
      b.springLoaded = false;
      if (r['second-sun']) b.pending.push({ x, y, damage: 65, at: s.elapsed + 0.45 });
      if (r.riptide) {
        h.shock(s, x, y, 310, blue);
        for (const e of s.enemies) {
          if (!e.alive || e.isBoss || Math.hypot(x - e.x, y - e.y) > 310) continue;
          e.x += (x - e.x) * 0.65;
          e.y += (y - e.y) * 0.65;
          e.stunTimer = Math.max(e.stunTimer, 0.6);
        }
      }
      break;
    case 'breach': {
      b.breaches++;
      const depth = p.breachDepth;
      if (r.pickup) combo(s, 2);
      if (r['nautilus-shell'] && depth >= 180 && p.shield < p.maxShield && ready(s, 'dive', 9))
        gainShield(s, h, 'DIVER');
      if (r.leviathan && depth >= 160) h.shots(s, x, y, 3, 'echo', 32, blue);
      if (role === 'stormcaller' && b.breaches % 3 === 0) h.arc(s, x, y, 30, 3);
      if (duo('cloud')) h.arc(s, x, y, Math.round(20 + Math.min(40, depth / 6)), 3);
      if (duo('foam') && depth >= 130) b.pending.push({ x, y, damage: 70, at: s.elapsed + 0.5 });
      if (duo('steam') && p.overdriveHeat > 0.4) {
        p.overdriveHeat = 0;
        burst(s, h, 195, 75, 'lava');
      }
      if (r['cold-spring']) p.overdriveHeat = Math.max(0, p.overdriveHeat - 0.24);
      if (duo('whale-song') && p.combo >= 8) {
        sweep(s, 260);
        burst(s, h, 260, 25, 'bell', x, y, 1);
      }
      // Legacy duos still work with new members of their families even
      // when the original mine or crystal generator hasn't been drafted.
      if (duo('lava-breach') && !r['magma-wake']) burst(s, h, 155, 45, 'lava');
      if (duo('storm-vein') && !r['jade-splinter'] && !r['imperial-jade'] && !r['jade-abacus'])
        h.shots(s, x, y, 2, 'jade', 18, jade);
      if (l === 'tsunami' && depth >= 150) {
        p.slamCd = 0;
        burst(s, h, 1600, 65, 'amber');
      }
      break;
    }
    case 'counter':
      if (duo('tempered')) {
        burst(s, h, 195, Math.round(25 + 85 * p.overdriveHeat), 'lava');
        p.overdriveHeat = 0;
      }
      if (role === 'engineer') s.skillCd = Math.max(0, s.skillCd - 2);
      if (r.fork || duo('golden-typhoon')) h.arc(s, x, y, 32, r.fork ? 3 : 1);
      if (r['ratchet-pawl']) p.slamCd = 0;
      if (r.refrain) h.shots(s, x, y, 2, 'echo', 22, pink);
      if (r.moth) s.slowMoTimer = Math.max(s.slowMoTimer, 0.55);
      if (duo('flechettes')) h.shots(s, x, y, 5, 'jade', 19, jade);
      if (duo('lacquer') && p.shield < p.maxShield && ready(s, 'lacquer', 8)) gainShield(s, h, 'KINTSUGI');
      if (l === 'thunder') b.ready.thunder = 0;
      if (l === 'aegis') p.invulnTimer = Math.max(p.invulnTimer, 2);
      break;
    case 'hurt':
      if (r['phoenix-orchid'] && p.hp <= 0 && !b.spentOrchid) {
        b.spentOrchid = true;
        p.hp = Math.min(3, p.maxHp);
        p.invulnTimer = Math.max(p.invulnTimer, 2.5);
        h.shock(s, x, y, 240, leaf);
        h.popup(s, x, y - 68, 'PHOENIX ORCHID!', leaf);
      }
      if (r.charcoal) b.angerUntil = s.elapsed + 4;
      if (r.nettles) h.shots(s, x, y, 5, 'pollen', 22, leaf);
      if (duo('flechettes') && amount > 0 && !p.shield) h.shots(s, x, y, 5, 'jade', 19, jade);
      if (duo('lacquer')) p.invulnTimer += 0.5;
      break;
    case 'ko':
      b.kills++;
      if (role === 'naturalist' && b.kills % 8 === 0) mend(s, h, 'NATURE');
      if (r.clinker && target) mine(s, target.x, target.y, 45, 6);
      if (r.wristwatch && p.breachSurgeTimer > 0) p.breachSurgeTimer = Math.min(4, p.breachSurgeTimer + 0.45);
      if (duo('emerald-garden') && !r['banyan-thorn'] && !r['spore-cloud']) h.shots(s, x, y, 2, 'jade', 20, jade);
      if (duo('rose-mail') && p.shield < p.maxShield && ready(s, 'rose', 8)) gainShield(s, h, 'ROSE');
      if (l === 'vault') s.runJade += 6;
      break;
    case 'drill': {
      b.strikes++;
      if (b.strikes % 3 === 0) {
        if (r['jade-abacus']) h.shots(s, x, y, 4, 'jade', 18, jade);
        if (r.stepdown) p.slamCd = Math.max(0, p.slamCd - 1);
      }
      if (r.downbeat && b.strikes % 4 === 0) {
        sweep(s, 210);
        burst(s, h, 210, 42, 'bell');
      }
      if (duo('pollinator') && b.strikes % 2 === 0) {
        h.arc(s, x, y, 20, 2);
        h.shots(s, x, y, 1, 'pollen', 20, leaf);
      }
      if (duo('rose-mail') && p.shield) h.shots(s, x, y, 2, 'pollen', 16, leaf);
      if (l === 'sundial' && target?.alive && amount > 0)
        b.pending.push({ x, y, targetId: target.id, damage: amount * 0.7, at: s.elapsed + 0.4 });
      if (l === 'vault' && p.boosting && s.runJade >= 2) {
        s.runJade -= 2;
        h.shots(s, x, y, 4, 'jade', 25, jade);
      }
      if (l === 'springtime' && b.strikes % 4 === 0) {
        h.shots(s, x, y, 6, 'pollen', 18, leaf);
        gainShield(s, h, 'SPRING');
      }
      if (l === 'orchestra' && p.combo >= 10 && b.strikes % 2 === 0) h.shots(s, x, y, 3, 'echo', 22, pink);
      break;
    }
  }
}
