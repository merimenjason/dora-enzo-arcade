// Persistent Root Camp. No rendering, RNG or localStorage here. Each excavation
// hands us an event and can surface the returned discovery in its own UI.
import type { GoldveinState, SaveData } from './goldvein-game.js';

export type RoleId = 'prospector' | 'engineer' | 'stormcaller' | 'naturalist' | 'demolitionist' | 'gambler';
export type BuildingId = 'workshop' | 'lab' | 'museum' | 'lodge' | 'garden' | 'office';
export type CampEvent =
  'boss' | 'secret' | 'rescue' | 'fossil' | 'counter' | 'slam' | 'elite' | 'win' | 'mole' | 'chamber';

export interface RoleSpec {
  id: RoleId;
  name: string;
  building: BuildingId | null;
  passive: string;
  active: string;
}

export const ROLES: RoleSpec[] = [
  {
    id: 'prospector',
    name: 'Prospector',
    building: null,
    passive: '+40 sonar range and +10% Jade.',
    active: 'Ore Rush · Light the caches and burst nearby ore.',
  },
  {
    id: 'engineer',
    name: 'Engineer',
    building: 'workshop',
    passive: 'Build heat 20% slower. Counters cut Q cooldown by 2s.',
    active: 'Patch Up · Mend 1 HP and restore 1 shield.',
  },
  {
    id: 'stormcaller',
    name: 'Stormcaller',
    building: 'lab',
    passive: 'Every third breach strikes 3 targets for 30.',
    active: 'Cloudburst · Chain lightning across the room.',
  },
  {
    id: 'naturalist',
    name: 'Naturalist',
    building: 'garden',
    passive: 'Mend 1 HP every 8 KOs.',
    active: 'Briar Snare · Bind enemies in place.',
  },
  {
    id: 'demolitionist',
    name: 'Demolitionist',
    building: 'lodge',
    passive: '+15% slam radius and +35% amber damage.',
    active: 'Powder Keg · Blast a crater around Dora.',
  },
  {
    id: 'gambler',
    name: 'Gambler',
    building: 'office',
    passive: '+12% crit. Triple that bonus at half hull or less.',
    active: 'Double Down · Guaranteed crits on eligible hits for 4s.',
  },
];

export interface BuildingSpec {
  id: BuildingId;
  name: string;
  desc: string;
  perk: string;
  line: string;
}

export const BUILDINGS: BuildingSpec[] = [
  {
    id: 'workshop',
    name: 'Auger Shed',
    desc: 'Train Engineer Enzo.',
    perk: '−6% Q cooldown per level.',
    line: '“One spare bolt. That’s a record.”',
  },
  {
    id: 'lab',
    name: 'Storm Lab',
    desc: 'Train Stormcaller Enzo.',
    perk: '−6% heat buildup per level.',
    line: '“Yes, I meant to singe both eyebrows.”',
  },
  {
    id: 'museum',
    name: 'Fossil Hall',
    desc: 'Wire your finds into the sonar array.',
    perk: '+25 sonar per level and +5 per fossil when open.',
    line: '“Please stop licking the exhibits, Dora.”',
  },
  {
    id: 'lodge',
    name: 'Hunters’ Lodge',
    desc: 'Train Demolitionist Enzo.',
    perk: '+5% guardian damage per level.',
    line: '“The antlers were donated. Eventually.”',
  },
  {
    id: 'garden',
    name: 'Orchid House',
    desc: 'Train Naturalist Enzo.',
    perk: 'Mend 1 HP every 5 / 4 / 3 clears.',
    line: '“Some of the cuttings cut back.”',
  },
  {
    id: 'office',
    name: 'Assay Office',
    desc: 'Train Gambler Enzo.',
    perk: '+7% Jade per level.',
    line: '“All bets are final. Except mine.”',
  },
];

interface FindSpec {
  id: string;
  name: string;
  desc: string;
  biome: number;
}
export type FossilSpec = FindSpec;
export interface ResidentSpec extends FindSpec {
  building: BuildingId;
  line: string;
}

export const RESIDENTS: ResidentSpec[] = [
  {
    id: 'tock',
    name: 'Tock the Tinker',
    biome: 0,
    building: 'workshop',
    desc: 'A sunbird with a spanner twice his height.',
    line: '“That rattle? It’s in your lunchbox.”',
  },
  {
    id: 'nia',
    name: 'Dr Nia',
    biome: 1,
    building: 'lab',
    desc: 'An otter who stores electricity in porcelain jars.',
    line: '“Dry paws before you touch that lid.”',
  },
  {
    id: 'fern',
    name: 'Auntie Fern',
    biome: 2,
    building: 'garden',
    desc: 'A durian farmer tracking a runaway orchid.',
    line: '“If it bites you, it likes you.”',
  },
  {
    id: 'hock',
    name: 'Uncle Hock',
    biome: 3,
    building: 'lodge',
    desc: 'A pangolin with a talent for knocking down walls.',
    line: '“Mind the ceiling. And the floor.”',
  },
  {
    id: 'pip',
    name: 'Captain Pip',
    biome: 4,
    building: 'museum',
    desc: 'A hermit crab who collects prehistoric homes.',
    line: '“Good bones. Shame about the view.”',
  },
  {
    id: 'mei',
    name: 'Madam Mei',
    biome: 5,
    building: 'office',
    desc: 'A civet who can smell counterfeit Jade.',
    line: '“I can smell your lunch money too.”',
  },
];

export const FOSSILS: FossilSpec[] = [
  { id: 'staghorn', name: 'Root Antler', biome: 0, desc: 'Count the rings and the stag is older than the tree.' },
  {
    id: 'leafboot',
    name: 'Leaf Print',
    biome: 0,
    desc: 'A single leaf with six beetle tracks and one very big paw.',
  },
  {
    id: 'cup',
    name: 'Willow Cup',
    biome: 1,
    desc: 'A school of painted koi circles the rim. One fish has escaped.',
  },
  {
    id: 'fin',
    name: 'Porcelain Fin',
    biome: 1,
    desc: 'The missing fish. Seams of soft gold hold the tiny scales together.',
  },
  { id: 'cicada', name: 'Glassy Moult', biome: 2, desc: 'A perfect cicada shell. Its owner left in a hurry.' },
  { id: 'bee', name: 'The Last Bee', biome: 2, desc: 'Her last delivery of pollen still clings to both ankles.' },
  {
    id: 'slip',
    name: 'Potter’s Thumb',
    biome: 3,
    desc: 'A thumbprint in the dragon’s tail. The potter had paws.',
  },
  { id: 'tongue', name: 'Ember Tongue', biome: 3, desc: 'Too hot to touch. Our label printer is still sulking.' },
  {
    id: 'eye',
    name: 'Nightlight',
    biome: 4,
    desc: 'A small lanternfish has kept its light on for a million years.',
  },
  { id: 'wave', name: 'Stone Wave', biome: 4, desc: 'A ripple in a vanished sea, fixed forever in sand.' },
  { id: 'tooth', name: 'Milk Tooth', biome: 5, desc: 'The oldest cog in the city fits a very small jaw.' },
  { id: 'key', name: 'Winding Key', biome: 5, desc: 'Someone tried to stop the city. The key snapped first.' },
  { id: 'pulse', name: 'First Heartbeat', biome: 6, desc: 'Tiny veins of gold grow a little longer each night.' },
  { id: 'seed', name: 'Second Spring', biome: 6, desc: 'The seed remembers everything. Even the way home.' },
];

export interface ContractSpec {
  id: string;
  name: string;
  desc: string;
  event: CampEvent;
  target: number;
  reward: number;
}

export const CONTRACTS: ContractSpec[] = [
  { id: 'post', name: 'Parcel Service', desc: 'Unearth 3 secrets.', event: 'secret', target: 3, reward: 65 },
  { id: 'return', name: 'Return to Sender', desc: 'Land 6 counters.', event: 'counter', target: 6, reward: 90 },
  { id: 'drums', name: 'Rain Dance', desc: 'Land 12 Meteor Slams.', event: 'slam', target: 12, reward: 70 },
  { id: 'watch', name: 'Night Watch', desc: 'Clear 8 chambers.', event: 'chamber', target: 8, reward: 95 },
  { id: 'keeper', name: 'Big Game', desc: 'Hunt down 3 guardians.', event: 'boss', target: 3, reward: 180 },
  {
    id: 'specimen',
    name: 'Handle With Care',
    desc: 'Recover 3 fossil samples.',
    event: 'fossil',
    target: 3,
    reward: 120,
  },
  { id: 'star', name: 'Danger Pay', desc: 'Defeat 4 elites.', event: 'elite', target: 4, reward: 145 },
  {
    id: 'burrow',
    name: 'Catch That Mole',
    desc: 'Catch 2 treasure moles.',
    event: 'mole',
    target: 2,
    reward: 125,
  },
  { id: 'home', name: 'The Long Way Home', desc: 'Win an expedition.', event: 'win', target: 1, reward: 350 },
];

export interface CampSave {
  role: RoleId;
  buildings: Record<BuildingId, number>;
  fossils: string[];
  rescued: string[];
  completed: string[];
  hunt: string | null;
  progress: Record<string, number>;
}

export const MAX_BUILDING_LEVEL = 3;
const prices = [65, 125, 210];

function level(value: unknown, max: number) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(0, Math.floor(value))) : 0;
}

function knownIds(value: unknown, list: { id: string }[]): string[] {
  return Array.isArray(value) ? list.filter((item) => value.includes(item.id)).map((item) => item.id) : [];
}

export function readCamp(raw?: unknown): CampSave {
  const input = raw && typeof raw === 'object' ? (raw as Partial<CampSave>) : {};
  const buildings = { workshop: 0, lab: 0, museum: 0, lodge: 0, garden: 0, office: 0 };
  for (const { id } of BUILDINGS) buildings[id] = level(input.buildings?.[id], MAX_BUILDING_LEVEL);
  const role = ROLES.find((r) => r.id === input.role);
  const completed = knownIds(input.completed, CONTRACTS);
  const hunt = CONTRACTS.find((c) => c.id === input.hunt && !completed.includes(c.id));
  const progress: Record<string, number> = {};
  for (const c of CONTRACTS)
    progress[c.id] = completed.includes(c.id) ? c.target : level(input.progress?.[c.id], c.target);
  return {
    role: role && (!role.building || buildings[role.building]) ? role.id : 'prospector',
    buildings,
    fossils: knownIds(input.fossils, FOSSILS),
    rescued: knownIds(input.rescued, RESIDENTS),
    completed,
    hunt: hunt?.id ?? null,
    progress,
  };
}

export function roleFor(s: GoldveinState): RoleId {
  return s.mode === 'daily' ? 'prospector' : s.save.camp.role;
}

export function buildingLevel(s: GoldveinState, id: BuildingId): number {
  return s.mode === 'daily' ? 0 : s.save.camp.buildings[id];
}

export function buildingCost(save: SaveData, id: BuildingId): number {
  const helper = RESIDENTS.find((n) => n.building === id);
  const discount = helper && save.camp.rescued.includes(helper.id) ? 0.75 : 1;
  return Math.floor((prices[save.camp.buildings[id]] ?? 0) * discount);
}

export type CampResult = { ok: boolean; reason?: string };

export function buildBuilding(save: SaveData, id: BuildingId): CampResult {
  const cost = buildingCost(save, id);
  if (!cost) return { ok: false, reason: 'Fully built.' };
  if (save.bankJade < cost) return { ok: false, reason: 'Need more banked Jade.' };
  save.bankJade -= cost;
  save.camp.buildings[id]++;
  return { ok: true };
}

export function chooseRole(save: SaveData, id: RoleId): CampResult {
  const role = ROLES.find((r) => r.id === id);
  if (!role) return { ok: false, reason: 'Unknown role.' };
  if (role.building && !save.camp.buildings[role.building])
    return { ok: false, reason: 'Build the ' + BUILDINGS.find((b) => b.id === role.building)?.name + ' first.' };
  save.camp.role = role.id;
  return { ok: true };
}

// Only the pinned hunt advances. Switching preserves the old counter so a
// player can change their mind between runs without losing earlier work.
export function acceptHunt(save: SaveData, id: string): CampResult {
  if (!CONTRACTS.some((c) => c.id === id)) return { ok: false, reason: 'Unknown hunt.' };
  if (save.camp.completed.includes(id)) return { ok: false, reason: 'Already claimed.' };
  save.camp.hunt = id;
  return { ok: true };
}

export function huntProgress(save: SaveData, id: string): number {
  return CONTRACTS.some((c) => c.id === id) ? save.camp.progress[id] : 0;
}

export function claimHunt(save: SaveData, id: string): CampResult {
  const c = CONTRACTS.find((c) => c.id === id);
  if (!c || save.camp.completed.includes(id) || huntProgress(save, id) < c.target)
    return { ok: false, reason: 'No reward waiting.' };
  save.camp.completed.push(c.id);
  save.bankJade += c.reward;
  if (save.camp.hunt === id) save.camp.hunt = null;
  return { ok: true };
}

export function logCamp(s: GoldveinState, kind: CampEvent): string | null {
  if (s.mode === 'daily') return null;
  const camp = s.save.camp;
  const contract = CONTRACTS.find((c) => c.id === camp.hunt && c.event === kind);
  let message: string | null = null;
  if (contract && camp.progress[contract.id] < contract.target) {
    camp.progress[contract.id]++;
    if (camp.progress[contract.id] === contract.target)
      message = contract.name + ' · Claim ' + contract.reward + ' at camp';
  }
  if (kind === 'rescue') {
    // Rescue signals may lead to stragglers from earlier depths.
    const available = RESIDENTS.filter((n) => n.biome <= s.biomeIndex && !camp.rescued.includes(n.id));
    const npc = available[available.length - 1];
    if (npc) {
      camp.rescued.push(npc.id);
      const building = BUILDINGS.find((b) => b.id === npc.building)!;
      if (camp.buildings[npc.building] === MAX_BUILDING_LEVEL) {
        s.runJade += 50;
        return npc.name + ' · +50 Jade';
      }
      return npc.name + ' · −25% at ' + building.name;
    }
  }
  if (kind === 'fossil') {
    const fossil = FOSSILS.find((f) => f.biome === s.biomeIndex && !camp.fossils.includes(f.id));
    if (fossil) {
      camp.fossils.push(fossil.id);
      const pair = FOSSILS.every((f) => f.biome !== s.biomeIndex || camp.fossils.includes(f.id));
      const payout = pair ? 45 : 15;
      s.runJade += payout;
      return fossil.name + (pair ? ' · Set complete' : '') + ' · +' + payout + ' Jade';
    }
  }
  if (kind === 'rescue' || kind === 'fossil') {
    s.runJade += 18;
    return message ?? 'Camp supplies · +18 Jade';
  }
  return message;
}
