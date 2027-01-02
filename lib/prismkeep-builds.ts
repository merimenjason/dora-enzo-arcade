// The inventory and its combat triggers are shared by the live game and the headless simulation.
import {
  GLASS_SHARDS,
  LENS_LIST,
  SPECTRUM_META,
  activeRoseEvolutions,
  type GlassShardSpec,
  type LensId,
  type PrismSpectrum,
  type RoseEvolutionSpec,
} from './prismkeep-data.js';
import {
  nextRand,
  type EnemyEntity as Enemy,
  type MirrorPillar as Mirror,
  type PreviewSegment,
  type PrismkeepState as Game,
  type SaveData,
} from './prismkeep-game.js';

type SpectrumMap<T> = Record<PrismSpectrum, T>;
type Source = 'slice' | 'domino' | 'beam' | 'echo' | 'bell' | 'prism' | 'reflect';
type Damage = (s: Game, e: Enemy, amount: number, crit: boolean, source: Source, depth: number) => void;
type Point = { x: number; y: number };
type Trace = { segments: PreviewSegment[]; damage: number };

export interface BuildState {
  shardRanks: Record<string, number>;
  banished: string[];
  rerolls: number;
  legend: PrismSpectrum | null;
  sacrificeRooms: number;
  // Cached extra ranks. The active loadout is rebuilt only when a card changes.
  schoolRanks: SpectrumMap<number>;
  overdrive: boolean;
  echoesKept: Trace[];
  miniMirrors: number[];
  fractures: number[];
  perfectBanks: number;
  perfectStrokes: number;
  shotNumber: number;
  firstBank: boolean;
  firstWound: boolean;
  reborn: boolean;
  infecting: boolean;
}

const lookup = new Map(GLASS_SHARDS.map((card) => [card.id, card]));
const blankRanks = (): SpectrumMap<number> => ({
  amber: 0,
  emerald: 0,
  sapphire: 0,
  ruby: 0,
  amethyst: 0,
  gilded: 0,
  ivory: 0,
  obsidian: 0,
});

export function createBuild(): BuildState {
  return {
    shardRanks: {},
    banished: [],
    rerolls: 2,
    legend: null,
    sacrificeRooms: 0,
    schoolRanks: blankRanks(),
    overdrive: false,
    echoesKept: [],
    miniMirrors: [],
    fractures: [],
    perfectBanks: 0,
    perfectStrokes: 0,
    shotNumber: 0,
    firstBank: true,
    firstWound: true,
    reborn: false,
    infecting: false,
  };
}

export const LEGENDS: SpectrumMap<{ name: string; desc: string }> = {
  amber: {
    name: 'Lion of Brass',
    desc: 'Double collision damage and deal double slice damage to ordinary foes below 25% health.',
  },
  emerald: { name: 'Thousand Eyes', desc: 'Every mirror bank launches two extra homing rays.' },
  sapphire: { name: 'Keeper of Hours', desc: 'Perfect releases refill half your time reserve and reset Pulse.' },
  ruby: { name: 'Phoenix Choir', desc: 'Once per chamber, survive a lethal hit on two hearts and clear all shots.' },
  amethyst: { name: 'Astral Crown', desc: 'Each Pulse smites every enemy within 145 px of a mirror.' },
  gilded: { name: 'Aureate Saint', desc: 'Enter each chamber with full Ward and gain eight Lumina per kill.' },
  ivory: { name: 'Angel of Echoes', desc: 'Banked strokes leave a second echo at 60% strength.' },
  obsidian: {
    name: 'Midnight Regent',
    desc: 'When Time-Still falls below half, slices deal 50% more damage and kills restore Ward.',
  },
};
const bonuses: SpectrumMap<string> = {
  amber: '+15% collision damage',
  emerald: '+8% ray damage',
  sapphire: '+5% time on perfect release',
  ruby: '+5% slice damage',
  amethyst: '+8% beam damage',
  gilded: '+2 Lumina per kill',
  ivory: '+10% echo damage',
  obsidian: '+6% damage below half time',
};

export function rankBonus(id: string) {
  const card = lookup.get(id);
  return card ? bonuses[card.spectrum] : '';
}

function canEdit(s: Game) {
  return ['draft', 'route', 'shrine', 'shop', 'gamble'].includes(s.phase);
}
const equipped = (s: Game, id: string) => s.shards.includes(id);
const rose = (s: Game, id: string) => s.activeRoses.some((r) => r.id === id);

export function craftLens(save: SaveData, id: LensId): boolean {
  const recipe = LENS_LIST.find((l) => l.id === id)?.recipe;
  if (!recipe || save.unlockedLenses.includes(id) || !recipe.every((i) => save.parts[i] >= 1)) return false;
  for (const i of recipe) save.parts[i]--;
  save.unlockedLenses.push(id);
  save.selectedLens = id;
  return true;
}

export function paired(ids: string[], kept: RoseEvolutionSpec[]) {
  const choices = activeRoseEvolutions(ids);
  const keep = kept.filter((r) => choices.some((x) => x.id === r.id));
  return [...keep, ...choices.filter((r) => !keep.some((x) => x.id === r.id))].slice(0, 2);
}
export function equipRose(s: Game, id: string, replaceId?: string): boolean {
  if ((!canEdit(s) && !(s.phase === 'playing' && s.paused)) || rose(s, id)) return false;
  const option = activeRoseEvolutions(s.shards).find((r) => r.id === id);
  if (!option) return false;
  const slots = s.activeRoses.slice();
  if (slots.length === 2) {
    const index = replaceId ? slots.findIndex((r) => r.id === replaceId) : 0;
    if (index === -1) return false;
    slots.splice(index, 1);
  }
  s.activeRoses = [...slots, option];
  return true;
}

// Shared by the preview and the live inventory. With two quartets, keep the first.
export function legendFor(ids: string[]): PrismSpectrum | null {
  const count = blankRanks();
  for (const id of ids) {
    const spec = lookup.get(id);
    if (spec && ++count[spec.spectrum] === 4) return spec.spectrum;
  }
  return null;
}

function refresh(s: Game) {
  const ranks = blankRanks();
  for (const id of s.shards) {
    const card = lookup.get(id);
    if (card) ranks[card.spectrum] += (s.shardRanks[id] ?? 1) - 1;
  }
  s.schoolRanks = ranks;
  const prev = s.activeRoses;
  s.activeRoses = paired(s.shards, prev);
  for (const r of s.activeRoses)
    if (!prev.some((x) => x.id === r.id)) {
      s.bannerText = r.name;
      s.bannerSubtext = r.desc;
      s.bannerTimer = 2.5;
      s.events.push({ type: 'rose_unlock', x: s.player.x, y: s.player.y, intensity: 1.5, label: r.name });
    }
  const before = s.legend;
  s.legend = legendFor(s.shards);
  if (s.legend && before !== s.legend) {
    s.bannerText = LEGENDS[s.legend].name;
    s.bannerSubtext = LEGENDS[s.legend].desc;
    s.bannerTimer = 3;
    s.events.push({ type: 'rose_unlock', x: s.player.x, y: s.player.y, intensity: 1.8, label: s.bannerText });
  }
}

const health: Record<string, number> = { 'heart-rose': 2, 'hot-glass': -2, tithe: -1, singularity: -1, midnight: -1 };
function exchange(s: Game, retiring?: string, gaining?: string) {
  const next = s.player.maxHp + (gaining ? (health[gaining] ?? 0) : 0) - (retiring ? (health[retiring] ?? 0) : 0);
  if (next < 1) return false;
  if (retiring) {
    s.shards = s.shards.filter((id) => id !== retiring);
    delete s.shardRanks[retiring];
  }
  if (gaining) {
    s.shards.push(gaining);
    s.shardRanks[gaining] = 1;
    if (!s.save.discoveredShards.includes(gaining)) s.save.discoveredShards.push(gaining);
  }
  s.player.maxHp = next;
  s.player.hp = Math.min(next, s.player.hp + (gaining === 'heart-rose' ? 2 : 0));
  refresh(s);
  return true;
}

export function canGrant(s: Game, id: string, replaceId?: string): boolean {
  if (!lookup.has(id) || equipped(s, id) || s.banished.includes(id)) return false;
  const retire = s.shards.length >= 8 ? (replaceId ?? s.shards[0]) : undefined;
  if (retire !== undefined && !equipped(s, retire)) return false;
  return s.player.maxHp + (health[id] ?? 0) - (retire ? (health[retire] ?? 0) : 0) >= 1;
}
export function grantShard(s: Game, id: string, replaceId?: string): boolean {
  if (!canGrant(s, id, replaceId)) return false;
  const retire = s.shards.length >= 8 ? (replaceId ?? s.shards[0]) : undefined;
  return exchange(s, retire, id);
}

export function shardCost(s: Game, id: string) {
  const rank = s.shardRanks[id] ?? 1;
  return !equipped(s, id) || rank >= 3 ? 0 : rank * 45;
}

export function upgradeShard(s: Game, id: string): boolean {
  const cost = shardCost(s, id);
  if (!canEdit(s) || !cost || cost > s.runLumina) return false;
  s.runLumina -= cost;
  s.shardRanks[id] = (s.shardRanks[id] ?? 1) + 1;
  refresh(s);
  return true;
}

export function canFuse(s: Game, keep: string, consume: string): boolean {
  if (
    !canEdit(s) ||
    keep === consume ||
    !shardCost(s, keep) ||
    !equipped(s, consume) ||
    lookup.get(keep)?.spectrum !== lookup.get(consume)?.spectrum
  )
    return false;
  return s.player.maxHp - (health[consume] ?? 0) >= 1;
}
export function fuse(s: Game, keep: string, consume: string): boolean {
  if (!canFuse(s, keep, consume) || !exchange(s, consume)) return false;
  s.shardRanks[keep] = (s.shardRanks[keep] ?? 1) + 1;
  refresh(s);
  return true;
}

export function sacrifice(s: Game, id: string): boolean {
  if (!canEdit(s) || !equipped(s, id) || s.sacrificeRooms > 0 || !(s.shardRanks[id] >= 2)) return false;
  s.shardRanks[id]--;
  s.sacrificeRooms = 2;
  refresh(s);
  return true;
}

export function rollShardDraft(s: Game, count = 3): GlassShardSpec[] {
  const pool = GLASS_SHARDS.filter(
    (c) => !equipped(s, c.id) && !s.banished.includes(c.id) && s.player.maxHp + (health[c.id] ?? 0) >= 1,
  );
  const result: GlassShardSpec[] = [];
  // Offer a safe opening hand. Never force a curse or a duplicate on a player.
  for (let i = 0; i < count; i++) {
    const available = pool.filter((c) => !result.includes(c) && (!c.cursed || (i > 0 && !result.some((x) => x.cursed))));
    if (!available.length) break;
    const spread = available.filter((c) => !result.some((x) => x.spectrum === c.spectrum));
    let list = spread.length ? spread : available;
    if (i === 0 && s.chamberKind === 'boss') {
      const mythics = list.filter((c) => c.rarity === 'mythic');
      if (mythics.length) list = mythics;
    }
    const fresh = list.filter((c) => !s.draftChoices.some((x) => x.id === c.id));
    if (fresh.length) list = fresh;
    if (i === 1) {
      const offersNewSchool = list.filter((c) => !s.shards.some((id) => lookup.get(id)?.spectrum === c.spectrum));
      if (offersNewSchool.length) list = offersNewSchool;
    }
    // The final pane favours another piece of an existing school. Players can
    // pursue a four-piece legend or fuse a duplicate spectrum without rerolling.
    if (i === count - 1 && i > 1) {
      const matching = list.filter((card) => s.shards.some((id) => lookup.get(id)?.spectrum === card.spectrum));
      if (matching.length) list = matching;
    }
    result.push(list[Math.floor(nextRand(s) * list.length)]);
  }
  return result;
}
export function reroll(s: Game, banId?: string): boolean {
  if (!['draft', 'shrine'].includes(s.phase) || s.rerolls < 1) return false;
  if (banId && !s.draftChoices.some((c) => c.id === banId)) return false;
  if (banId) s.banished.push(banId);
  const hand = rollShardDraft(s);
  if (!hand.length) {
    if (banId) s.banished.pop();
    return false;
  }
  s.draftChoices = hand;
  s.rerolls--;
  return true;
}

export function beginRoom(s: Game) {
  s.overdrive = s.sacrificeRooms > 0;
  if (s.overdrive) s.sacrificeRooms--;
  s.echoesKept = [];
  s.miniMirrors = [];
  s.fractures = [];
  s.shotNumber = 0;
  s.firstBank = true;
  s.firstWound = true;
  s.reborn = false;
  if (equipped(s, 'investment') && s.runLumina >= 100) ward(s);
  if (s.legend === 'gilded') s.player.ward = s.player.maxWard;
}

// Additive within a channel so new and legacy multipliers do not compound exponentially.
export function power(s: Game, enemy: Enemy, source: Source) {
  const p = s.player,
    school = s.schoolRanks;
  let mult = 1 + (s.overdrive ? 0.3 : 0);
  if (s.fractures.includes(enemy.id)) mult += 0.3;
  if (p.timeMeter < 0.5) {
    mult += 0.06 * school.obsidian;
    if (equipped(s, 'umbra')) mult += 0.18;
    if (source === 'slice' && s.legend === 'obsidian') mult += 0.5;
  }
  switch (source) {
    case 'slice':
      mult += 0.05 * school.ruby;
      if (equipped(s, 'blind-ram')) mult -= 0.2;
      if (equipped(s, 'tarnish')) mult += s.shotBanks > 0 ? 0.35 : -0.35;
      if (equipped(s, 'chisel') && enemy.hp < enemy.maxHp * 0.5) mult += 0.2;
      if (equipped(s, 'hot-glass')) mult += 0.32;
      if (equipped(s, 'silence') && s.perfect) mult += 0.4;
      if (equipped(s, 'midnight') && s.shotBanks >= 2) mult += 0.75;
      if (equipped(s, 'debt')) mult += 0.18;
      if (s.legend === 'amber' && !enemy.isBoss && enemy.hp < enemy.maxHp * 0.25) mult++;
      break;
    case 'domino':
      mult += 0.15 * school.amber;
      if (equipped(s, 'buttress')) mult += 0.45;
      if (equipped(s, 'blind-ram')) mult += 2;
      if (s.legend === 'amber') mult++;
      break;
    case 'prism':
      mult += 0.08 * school.emerald;
      if (equipped(s, 'malachite') && enemy.armored) mult += 0.25;
      break;
    case 'echo':
      mult += 0.1 * school.ivory;
      if (equipped(s, 'arrears')) mult += 0.75;
      break;
    case 'beam':
      mult += 0.08 * school.amethyst;
      if (equipped(s, 'black-star')) mult += 0.65;
      if (equipped(s, 'silence')) mult -= 0.5;
      break;
  }
  return Math.max(0.2, mult);
}

const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
function nearest<T extends Point>(from: Point, choices: T[]) {
  let best: T | undefined,
    distance = Infinity;
  for (const candidate of choices) {
    const d = gap(from, candidate);
    if (d < distance) {
      best = candidate;
      distance = d;
    }
  }
  return best;
}

function charge(s: Game, amount: number) {
  s.player.timeMeter = Math.max(0, Math.min(1, s.player.timeMeter + amount));
}
function ward(s: Game) {
  s.player.ward = Math.min(s.player.maxWard, s.player.ward + 1);
}
function mend(s: Game) {
  s.player.hp = Math.min(s.player.maxHp, s.player.hp + 1);
}
function flash(s: Game, at: Point, r: number, color: string) {
  if (s.shockRings.length >= 42) s.shockRings.shift();
  s.shockRings.push({ x: at.x, y: at.y, radius: 6, maxRadius: r, color, age: 0, maxAge: 0.38 });
}
function link(s: Game, a: Point, b: Point, color: string) {
  if (s.beams.length >= 72) s.beams.shift();
  s.beams.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, color, width: 6, age: 0, maxAge: 0.4 });
}
function volley(s: Game, at: Point, count: number, color: string) {
  const target = nearest(
    at,
    s.enemies.filter((e) => e.alive),
  );
  const start = target ? Math.atan2(target.y - at.y, target.x - at.x) : 0;
  for (let k = 0; k < count; k++) {
    if (s.projectiles.length >= 96) break;
    const theta = start + (k * 2 * Math.PI) / count;
    s.projectiles.push({
      id: s.nextId++,
      x: at.x,
      y: at.y,
      vx: 515 * Math.cos(theta),
      vy: 515 * Math.sin(theta),
      friendly: true,
      homing: true,
      kind: 'prism_ray',
      damage: 16,
      pierce: 0,
      radius: 7,
      color,
      age: 0,
      maxAge: 1.7,
    });
  }
}
function clearShots(s: Game, at: Point, r: number) {
  for (const orb of s.projectiles) if (!orb.friendly && gap(at, orb) < r) orb.age = orb.maxAge;
}

function shock(s: Game, at: Point, r: number, dmg: number, color: string, hit: Damage) {
  flash(s, at, r, color);
  for (const e of s.enemies) if (e.alive && gap(at, e) <= r + e.radius) hit(s, e, dmg, false, 'bell', 1);
}
function echo(s: Game, path: Trace, scale: number, delay: number) {
  if (s.echoes.length >= 8 || !path.segments.length) return;
  s.echoes.push({
    id: s.nextId++,
    segments: path.segments.map((seg) => ({ ...seg })),
    damage: Math.round(path.damage * scale),
    delay,
    fired: false,
  });
}

function growMirror(s: Game, m: Mirror) {
  // Offset the new facet toward the arena centre so that it has its own target.
  const angle = Math.atan2(400 - m.y, 640 - m.x);
  const x = m.x + 78 * Math.cos(angle),
    y = m.y + 78 * Math.sin(angle);
  if (s.mirrors.some((a) => gap(a, { x, y }) < 45)) return;
  if (s.miniMirrors.length >= 3) {
    const oldest = s.miniMirrors.shift();
    s.mirrors = s.mirrors.filter((a) => a.id !== oldest);
  }
  const id = s.nextId++;
  s.miniMirrors.push(id);
  s.mirrors.push({ id, x, y, radius: 14, userPlaced: false, age: 0, glow: 1 });
}

export function afterSlice(s: Game, segments: PreviewSegment[], banks: Mirror[], damage: number, hit: Damage) {
  const p = s.player,
    current = { segments, damage };
  s.shotNumber++;
  const violet = SPECTRUM_META.amethyst.color;
  if (s.perfect) {
    s.perfectStrokes++;
    if (banks.length) s.perfectBanks++;
    charge(s, 0.05 * s.schoolRanks.sapphire + (equipped(s, 'second-hand') ? 0.12 : 0));
    if (s.legend === 'sapphire') {
      charge(s, 0.5);
      p.pulseCd = 0;
    }
    if (equipped(s, 'fulcrum')) p.pulseCd = Math.max(0, p.pulseCd - 0.5);
    if (equipped(s, 'fugue')) echo(s, current, 0.6, 0.53);
    if (equipped(s, 'metronome') && s.perfectStrokes % 3 === 0) mend(s);
    if (equipped(s, 'starfall')) {
      const last = s.mirrors.filter((m) => m.userPlaced).at(-1);
      if (last) shock(s, last, 120, 44, '#ff6278', hit);
    }
    if (rose(s, 'chorus') && s.perfectStrokes % 3 === 0) volley(s, p, 6, '#ff727c');
    if (rose(s, 'elegy') && !banks.length) ward(s);
    if (rose(s, 'indulgence') && banks.length && s.perfectBanks % 2 === 0) {
      s.runLumina += 12;
      ward(s);
    }
    if (s.lens === 'sunwing') shock(s, p, 145, 36, '#ffe17c', hit);
    if (s.lens === 'clockhorn') echo(s, current, 0.5, 0.44);
  } else if (equipped(s, 'fugue')) charge(s, -0.1);
  if (equipped(s, 'arrears')) charge(s, -0.12);
  if (equipped(s, 'debt')) s.runLumina = Math.max(0, s.runLumina - 5);
  if (equipped(s, 'refrain') && s.shotNumber === 3) echo(s, current, 0.5, 0.42);
  if (banks.length) {
    if (s.firstBank && equipped(s, 'daybreak')) ward(s);
    s.firstBank = false;
    if (banks.length >= 2) {
      if (equipped(s, 'fault')) shock(s, p, 135, 45, '#ffae3d', hit);
      if (equipped(s, 'equinox')) {
        clearShots(s, p, 220);
        flash(s, p, 220, violet);
      }
    }
    if (equipped(s, 'banked-coals')) shock(s, banks[banks.length - 1], 100, 24, '#ff6a54', hit);
    if (equipped(s, 'bough') && s.perfect) volley(s, p, 2, '#75ffc8');
    if (rose(s, 'pendulum')) {
      charge(s, 0.09);
      for (const e of s.enemies) if (e.alive && !e.isBoss && gap(p, e) < 180) e.stunTimer = Math.max(0.6, e.stunTimer);
    }
    for (const m of banks) {
      if (s.legend === 'emerald') volley(s, m, 2, '#45e6a4');
      if (s.lens === 'ecliptic') {
        const target = nearest(
          m,
          s.enemies.filter((e) => e.alive),
        );
        if (target) {
          link(s, m, target, violet);
          hit(s, target, 18, false, 'beam', 1);
        }
      }
      if (rose(s, 'hall') && !s.miniMirrors.includes(m.id)) growMirror(s, m);
    }
    if (s.legend === 'ivory') echo(s, current, 0.6, 0.62);
  }
  if (rose(s, 'orchestra') && s.shotNumber % 4 === 0) for (const path of s.echoesKept) echo(s, path, 0.38, 0.26);
  s.echoesKept.push(current);
  if (s.echoesKept.length > 3) s.echoesKept.shift();
}

function triangle(s: Game, a: Mirror, hit: Damage) {
  const [b, c] = s.mirrors.filter((m) => m !== a).sort((u, v) => gap(a, u) - gap(a, v));
  if (!b || !c) return;
  const side = (u: Point, v: Point, w: Point) => (v.x - u.x) * (w.y - u.y) - (v.y - u.y) * (w.x - u.x);
  // A collapsed triangle has no interior.
  if (Math.abs(side(a, b, c)) < 1) return;
  link(s, a, b, '#fff4d1');
  link(s, b, c, '#fff4d1');
  link(s, c, a, '#fff4d1');
  for (const e of s.enemies) {
    if (!e.alive) continue;
    const x = side(a, b, e),
      y = side(b, c, e),
      z = side(c, a, e);
    if (Math.min(x, y, z) >= 0 || Math.max(x, y, z) <= 0) {
      flash(s, e, 84, '#fffceb');
      hit(s, e, 85, false, 'beam', 1);
    }
  }
}

export function afterPulse(s: Game, hit: Damage) {
  const p = s.player;
  const collapse = rose(s, 'horizon') && p.timeSlowActive && p.timeMeter >= 0.5;
  const mirrors = s.mirrors.filter((m) => m.userPlaced);
  const last = mirrors.at(-1);
  if (!last) return;
  if (equipped(s, 'black-star')) p.pulseCd += 1.5;
  if (equipped(s, 'third-eye')) charge(s, 0.18);
  if (equipped(s, 'lodestar')) for (const m of mirrors) volley(s, m, 1, '#dda4ff');
  if (equipped(s, 'gravity')) {
    charge(s, -0.2);
    flash(s, last, 300, '#ddbdff');
    for (const pr of s.projectiles) {
      if (pr.friendly || gap(pr, last) > 300) continue;
      const a = Math.atan2(pr.y - last.y, pr.x - last.x);
      pr.vx = 320 * Math.cos(a);
      pr.vy = 320 * Math.sin(a);
    }
  }
  const hole = equipped(s, 'singularity');
  const draw = hole || equipped(s, 'loadstone');
  for (const e of s.enemies) {
    if (!e.alive) continue;
    const distance = gap(last, e);
    if (!e.isBoss) {
      if (equipped(s, 'stasis') && distance <= 260) e.stunTimer = Math.max(1, e.stunTimer);
      if (draw && distance < 380) {
        e.vx = (last.x - e.x) * 1.45;
        e.vy = (last.y - e.y) * 1.45;
        e.knockbackTimer = Math.max(0.33, e.knockbackTimer);
      }
    }
    if (s.legend === 'amethyst' && s.mirrors.some((m) => gap(e, m) < 145)) {
      flash(s, e, 70, '#c48aff');
      hit(s, e, 52, false, 'beam', 1);
    }
  }
  if (hole) shock(s, last, 220, 60, '#b184e7', hit);
  if (rose(s, 'guillotine')) triangle(s, last, hit);
  const trace = s.echoesKept.at(-1);
  if (rose(s, 'canon') && trace) echo(s, trace, 0.65, 0.2);
  if (collapse) {
    // Fold the web into its newest mirror. Its damage scales with the reserve spent.
    const dmg = 70 + Math.round(75 * p.timeMeter);
    p.timeMeter = 0;
    for (const m of s.mirrors) if (m !== last) link(s, m, last, '#e1b6ff');
    clearShots(s, last, 340);
    shock(s, last, 340, dmg, '#c389ff', hit);
  }
}

export function onKO(s: Game, e: Enemy, hit: Damage) {
  s.runLumina +=
    s.schoolRanks.gilded * 2 + (equipped(s, 'folio') ? 4 : 0) + (equipped(s, 'tithe') ? 12 : 0) + (s.legend === 'gilded' ? 8 : 0);
  if (e.isBoss) {
    if (equipped(s, 'writ')) {
      s.rerolls++;
      s.runLumina += 65;
    }
    if (rose(s, 'choir')) {
      mend(s);
      s.runLumina += 80;
    }
  }
  if (s.legend === 'obsidian' && s.player.timeMeter < 0.5) ward(s);
  if (equipped(s, 'chorister')) charge(s, 0.08);
  if (equipped(s, 'requiem')) {
    for (const other of s.enemies)
      if (other.alive && !other.isBoss && gap(other, e) < 210) other.stunTimer = Math.max(other.stunTimer, 0.5);
  }
  if (rose(s, 'plague') && !s.infecting) {
    // Re-entering on a burst kill must award rewards without recursively firing more bursts.
    s.infecting = true;
    flash(s, e, 190, '#8dffa7');
    for (const other of s.enemies) {
      if (!other.alive || other === e || gap(e, other) > 190) continue;
      hit(s, other, 25, false, 'bell', 1);
      if (other.alive && !s.fractures.includes(other.id)) s.fractures.push(other.id);
    }
    s.infecting = false;
  }
}
export function onHurt(s: Game) {
  const p = s.player;
  if (s.lens === 'rosefire') {
    clearShots(s, p, 220);
    flash(s, p, 220, '#ff8c96');
  }
  if (s.firstWound) {
    if (equipped(s, 'hourglass')) {
      p.timeMeter = 1;
      p.pulseCd = 0;
    }
    if (rose(s, 'abyss')) {
      clearShots(s, p, Infinity);
      volley(s, p, 8, '#ff8c96');
    }
    s.firstWound = false;
  }
  if (s.legend === 'ruby' && !s.reborn && p.hp <= 0) {
    s.reborn = true;
    p.hp = Math.min(2, p.maxHp);
    p.invulnTimer = 1.7;
    clearShots(s, p, Infinity);
    flash(s, p, 320, '#ff7185');
    s.enzoLine = 'Back from the ashes! I am keeping the receipt.';
    s.enzoLineTimer = 2.6;
  }
}

export function stepBuild(s: Game, dt: number) {
  if (s.miniMirrors.length) {
    s.mirrors = s.mirrors.filter((m) => m.age < 4 || !s.miniMirrors.includes(m.id));
    s.miniMirrors = s.miniMirrors.filter((id) => s.mirrors.some((m) => m.id === id));
  }
  if (rose(s, 'void')) {
    for (const orb of s.projectiles) {
      if (!orb.friendly && orb.age < orb.maxAge && s.mirrors.some((m) => m.userPlaced && gap(orb, m) < 60)) {
        orb.age = orb.maxAge;
        flash(s, orb, 32, '#af94ff');
      }
    }
  }
  if (s.player.timeSlowActive && rose(s, 'black-hole')) {
    const pull = (target: Point, force: number) => {
      const m = nearest(target, s.mirrors);
      if (!m) return;
      const d = gap(m, target);
      if (d > 260 || d < 1) return;
      const f = Math.min(1, (dt * force) / d);
      target.x += (m.x - target.x) * f;
      target.y += (m.y - target.y) * f;
      m.glow = 1;
    };
    for (const e of s.enemies) if (e.alive && !e.isBoss) pull(e, 360);
    for (const shot of s.projectiles) if (!shot.friendly) pull(shot, 580);
  }
}
