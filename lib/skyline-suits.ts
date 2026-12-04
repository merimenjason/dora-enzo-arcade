// Skyline Guardians: the suit upgrades, as data only (no imports, not wired in yet). The design is in docs/skyline-suits.md.
// Upgrades are bought with stars in the Workshop and shared by both heroes (one suit design, each in their own trim).
// Stat tiers can be bought in any order (each tier after the one before); the four new verbs come one at a time, in
// VERB_ORDER, and each needs the one before it bought and its training run done.

export type SlotId = 'thrusters' | 'armour' | 'cells' | 'shield' | 'tractor' | 'pods' | 'dash';
export type VerbId = 'shield' | 'tractor' | 'pods' | 'dash';
export type PaintId = 'stock' | 'chilli' | 'peranakan' | 'safari';
export type BoneName = 'body' | 'armL' | 'armR' | 'legL' | 'legR';

export interface Tier {
  /** stars spent to buy this tier */
  cost: number;
  /** one line for the Workshop card */
  text: string;
  /** glb node names this tier adds (parts of lower tiers stay on) */
  parts: string[];
}
export interface Slot {
  id: SlotId; name: string; icon: string; kind: 'stat' | 'verb'; file: string; tiers: Tier[];
  /** another upgrade that must be owned first */
  needs?: SlotId;
}

export const SLOTS: Slot[] = [
  { id: 'thrusters', name: 'Thrusters', icon: 'icon-thrusters', kind: 'stat', file: 'suit-thrusters.glb', tiers: [
    { cost: 15, text: 'Bigger ducted fans: fly and boost 8% faster.', parts: ['thruster-1'] },
    { cost: 45, text: 'Twin jet nozzles: 16% faster.', parts: ['thruster-2'] },
    { cost: 90, text: 'Afterburner rings: 24% faster.', parts: ['thruster-3'] },
  ] },
  { id: 'armour', name: 'Armour', icon: 'icon-armour', kind: 'stat', file: 'suit-armour.glb', tiers: [
    { cost: 25, text: 'Chest plate: one more hit before a knock-out.', parts: ['armour-chest-1'] },
    { cost: 60, text: 'Pauldrons and shin guards: two more hits.', parts: ['armour-shoulder-2-L', 'armour-shoulder-2-R', 'armour-shin-2-L', 'armour-shin-2-R'] },
  ] },
  { id: 'shield', name: 'Bubble shield', icon: 'icon-shield', kind: 'verb', file: 'suit-shield.glb', tiers: [
    { cost: 30, text: 'Hold K: a bubble that blocks every hit while your power lasts.', parts: ['emitter-L', 'emitter-R'] },
  ] },
  { id: 'cells', name: 'Power cells', icon: 'icon-cells', kind: 'stat', file: 'suit-cells.glb', needs: 'shield', tiers: [
    { cost: 35, text: 'Belt cells: a bigger power bar that refills faster.', parts: ['cells-1'] },
    { cost: 70, text: 'Four glowing cells: bigger again, and faster again.', parts: ['cells-2'] },
  ] },
  { id: 'tractor', name: 'Tractor beam', icon: 'icon-tractor', kind: 'verb', file: 'suit-tractor.glb', needs: 'shield', tiers: [
    { cost: 60, text: 'Hold I: reel in a drone, a stuck cat or a heavy crate from range.', parts: ['winch-dish'] },
  ] },
  { id: 'pods', name: 'Rocket pods', icon: 'icon-pods', kind: 'verb', file: 'suit-pods.glb', needs: 'tractor', tiers: [
    { cost: 90, text: 'Tap U: four mini-rockets lock on to up to four targets.', parts: ['pod-L', 'pod-R'] },
  ] },
  { id: 'dash', name: 'Sonic dash', icon: 'icon-dash', kind: 'verb', file: 'suit-dash.glb', needs: 'pods', tiers: [
    { cost: 110, text: 'Tap X: a short burst that stuns every drone you pass through.', parts: ['fin-back', 'fin-calf-L', 'fin-calf-R'] },
  ] },
];
export const VERB_ORDER: VerbId[] = ['shield', 'tractor', 'pods', 'dash'];
export const TOTAL_COST = SLOTS.reduce((n, s) => n + s.tiers.reduce((m, t) => m + t.cost, 0), 0); // 630

/** which bone each part rides (three.js names; the glbs' extras carry Blender's arm.L etc.) */
export const PART_BONE: Record<string, BoneName> = {
  'thruster-1': 'body', 'thruster-2': 'body', 'thruster-3': 'body', 'armour-chest-1': 'body',
  'armour-shoulder-2-L': 'armL', 'armour-shoulder-2-R': 'armR', 'armour-shin-2-L': 'legL', 'armour-shin-2-R': 'legR',
  'cells-1': 'body', 'cells-2': 'body', 'emitter-L': 'armL', 'emitter-R': 'armR', 'winch-dish': 'body',
  'pod-L': 'body', 'pod-R': 'body', 'fin-back': 'body', 'fin-calf-L': 'legL', 'fin-calf-R': 'legR',
};
/** effect anchors in the glbs (empties): where the scene starts each effect */
export const ANCHORS = { jets: ['anchor-jet-L', 'anchor-jet-R'], beam: 'anchor-beam', pods: ['anchor-pod-L', 'anchor-pod-R'], shield: ['anchor-shield-L', 'anchor-shield-R'] } as const;
/** the trim material's colour per hero (the same as the plume colours in the scene) */
export const TRIM = { dora: 0xff9a3a, enzo: 0x9be84a } as const;

// ---- stats ------------------------------------------------------------------------------------------------------------
/** fly, climb and boost speed multiplier by Thrusters tier (0 to 3); the hero's own boost factor stays on top */
export const SPEED_MUL = [1, 1.08, 1.16, 1.24];
/** extra hits (energy cells) by Armour tier, on top of HP (7 with help on, 5 off) */
export const ARMOUR_HP = [0, 1, 2];
/** the power bar for the four verbs: size and refill per second by Power cells tier; it refills after REFILL_WAIT ticks unused */
export const POWER_MAX = [100, 130, 165];
export const POWER_REFILL = [14, 18, 24];
export const REFILL_WAIT = 45;

// ---- the verbs ----------------------------------------------------------------------------------------------------------
export const VERBS = {
  /** hold: blocks every hit (drone dashes, slams, sweeps), drains power; pops at 0 and needs 30% to raise again */
  shield: { key: 'KeyK', label: 'K', hold: true, drain: 30, minStart: 30, radius: 1.6 },
  /** hold: a beam from the dish to the nearest target in the aim cone; drones are reeled in at 14 m/s and downed on
   *  arrival, cats and kites are caught from range, heavy crates follow the hero at 0.6x speed while held */
  tractor: { key: 'KeyI', label: 'I', hold: true, drain: 16, range: 40, cone: 0.5, reel: 14, towSpeed: 0.6 },
  /** tap: up to four rockets, one per target (spread over fewer), 2 damage each, crack drone armour */
  pods: { key: 'KeyU', label: 'U', hold: false, cost: 40, cooldown: 120, targets: 4, damage: 2, range: 80, cone: 1.1 },
  /** tap: 12 m in the held move direction (forward if none) over 0.25 s, then the hero stops dead as always;
   *  no damage taken during it; drones within 3 m of the path are stunned for 3 s (they drop satay, take double damage) */
  dash: { key: 'KeyX', label: 'X', hold: false, cost: 30, cooldown: 60, dist: 12, ticks: 15, stunR: 3, stunT: 180 },
} as const;
/** the Workshop: from the start card and the pause card */
export const WORKSHOP_KEY = { key: 'KeyG', label: 'G' } as const;

/** the training run each verb unlocks in Free Flight (20 to 40 s; 3 stars the first time; it must be done before the next verb) */
export const TRAINING: Record<VerbId, { name: string; seconds: number; text: string }> = {
  shield: { name: 'Umbrella drill', seconds: 25, text: 'Three practice drones fire slow foam pellets. Hold K when the red flash shows. Block five.' },
  tractor: { name: 'Reel them in', seconds: 30, text: 'Reel in three sleepy drones from 30 m, then lift a kite off a shophouse roof without landing.' },
  pods: { name: 'Lock and launch', seconds: 25, text: 'Four balloon drones hang in a row: tap U once to pop them all, then crack two armoured drones.' },
  dash: { name: 'Through the gap', seconds: 25, text: 'Dash through a line of three drones (they wobble, stunned), then dash through a closing gate of hoops.' },
};

// ---- paint jobs ---------------------------------------------------------------------------------------------------------
/** cosmetic, like the jet colours: unlocked by lifetime stars, never spent. Each recolours the suit's teal (the hero's
 *  painted texture, the part skins and the pack skin); fur, face and trim stay. Files are in /art/skyline/suit/. */
export const PAINTS: { id: PaintId; name: string; stars: number }[] = [
  { id: 'stock', name: 'Hawker teal', stars: 0 },
  { id: 'chilli', name: 'Chilli crab', stars: 100 },
  { id: 'peranakan', name: 'Peranakan pink', stars: 250 },
  { id: 'safari', name: 'Night Safari', stars: 450 },
];
export const paintFiles = (p: PaintId, who: 'dora' | 'enzo') => p === 'stock' ? null : {
  hero: `paint-${p}-${who}.webp`, pack: `panel-${who}-${p}.webp`,
  skins: { 'suit-panel': `suit-panel-${p}.webp`, 'suit-fin': `suit-fin-${p}.webp`, 'suit-dish': `suit-dish-${p}.webp`, 'suit-cell': `suit-cell-${p}.webp` },
};

// ---- the save ---------------------------------------------------------------------------------------------------------
export const SUIT_KEY = 'skyline-suit-v1';
export interface SuitSave { v: 1; spent: number; owned: Partial<Record<SlotId, number>>; trained: VerbId[]; paint: PaintId }
export const freshSuit = (): SuitSave => ({ v: 1, spent: 0, owned: {}, trained: [], paint: 'stock' });
/** stars left to spend: lifetime stars (FreeSave.stars, which jets and paints read) minus what the Workshop has taken */
export const wallet = (lifetimeStars: number, s: SuitSave) => Math.max(0, lifetimeStars - s.spent);
export const tierOf = (s: SuitSave, id: SlotId) => s.owned[id] ?? 0;

/** why the next tier of a slot can't be bought, or null if it can */
export function blocked(s: SuitSave, id: SlotId, lifetimeStars: number): string | null {
  const slot = SLOTS.find((x) => x.id === id)!, t = tierOf(s, id);
  if (t >= slot.tiers.length) return 'Fully upgraded';
  if (slot.needs && !tierOf(s, slot.needs)) return `Needs ${SLOTS.find((x) => x.id === slot.needs)!.name}`;
  if (slot.kind === 'verb') {
    const i = VERB_ORDER.indexOf(id as VerbId);
    if (i > 0 && !s.trained.includes(VERB_ORDER[i - 1])) return `Finish the ${TRAINING[VERB_ORDER[i - 1]].name} training first`;
  }
  if (wallet(lifetimeStars, s) < slot.tiers[t].cost) return `${slot.tiers[t].cost} stars`;
  return null;
}
/** every part to show, given what is owned (tiers are cumulative) */
export const partsOn = (s: SuitSave) => SLOTS.flatMap((x) => x.tiers.slice(0, tierOf(s, x.id)).flatMap((t) => t.parts));
