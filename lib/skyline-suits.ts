// Skyline Guardians: the suit upgrades, as data and the Workshop's rules (no imports). The engine reads it in lib/skyline-game.ts and
// lib/skyline-free.ts; the design is in docs/skyline-suits.md.
// Upgrades are bought with stars in the Workshop and shared by both heroes (one suit design, each in their own trim).
// Stat tiers can be bought in any order (each tier after the one before); the four new verbs come one at a time, in
// VERB_ORDER, and each needs the one before it bought and its training run done.

export type SlotId = 'thrusters' | 'armour' | 'cells' | 'shield' | 'tractor' | 'pods' | 'dash';
export type VerbId = 'shield' | 'tractor' | 'pods' | 'dash';
export type PaintId = 'stock' | 'chilli' | 'peranakan' | 'safari' | 'lights';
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
  'pod-L': 'legL', 'pod-R': 'legR', 'fin-back': 'body', 'fin-calf-L': 'legL', 'fin-calf-R': 'legR',
};
/** effect anchors in the glbs (empties): where the scene starts each effect */
export const ANCHORS = { jets: ['anchor-jet-L', 'anchor-jet-R'], beam: 'anchor-beam', pods: ['anchor-pod-L', 'anchor-pod-R'], shield: ['anchor-shield-L', 'anchor-shield-R'] } as const;
/**
 * The code-built fan pack, in the hero model's frame (three.js: y up, the back is -z), riding the body bone: two upright
 * canisters on the shoulder blades either side of the tail, each on a pad on the back, with a fan in a lip ring on top
 * and the jet out of the bottom. The tail lies up the spine between them (it is |x| < 0.10 at rest and swings to 0.17),
 * the arms swing back beside them, and in flight the head tips back over the shoulders above them. The scene builds the
 * pack from this and tests/skyline-fit.mjs measures it; a box's size is its full width, height and depth, a cylinder's
 * its radius and height (upright).
 */
export const PACK = {
  pieces: [
    { name: 'can-L', kind: 'cyl', at: [0.143, 0.35, -0.143], size: [0.032, 0.12] }, { name: 'can-R', kind: 'cyl', at: [-0.143, 0.35, -0.143], size: [0.032, 0.12] },
    { name: 'pad-L', kind: 'box', at: [0.134, 0.35, -0.09], size: [0.02, 0.1, 0.04] }, { name: 'pad-R', kind: 'box', at: [-0.134, 0.35, -0.09], size: [0.02, 0.1, 0.04] },
    { name: 'ring-L', kind: 'cyl', at: [0.143, 0.417, -0.143], size: [0.036, 0.016] }, { name: 'ring-R', kind: 'cyl', at: [-0.143, 0.417, -0.143], size: [0.036, 0.016] },
  ] as { name: string; kind: 'box' | 'cyl'; at: number[]; size: number[] }[],
  /** the fans sit in the rings, the jets hang under the canisters */
  fanR: 0.031, jetY: 0.23,
};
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

/** the training run each verb unlocks in Free Flight: one new thing each, 20 to 25 s, 3 stars the first time. It must be
 *  done before the next verb can be bought. `need` is how many of the drill's targets it takes. */
export const TRAINING: Record<VerbId, { name: string; seconds: number; need: number; text: string }> = {
  shield: { name: 'Umbrella drill', seconds: 35, need: 5, text: 'Three practice drones fire slow foam pellets. When one flashes red, hold K. Block five.' },
  tractor: { name: 'Reel them in', seconds: 25, need: 3, text: 'Three sleepy drones hover ahead. Face one and hold I to reel it in. Reel in all three.' },
  pods: { name: 'Lock and launch', seconds: 20, need: 4, text: 'Four practice balloons hang in a row: palm blasts bounce off them. Face them and tap U.' },
  dash: { name: 'Through the gap', seconds: 25, need: 3, text: 'Three drones hang in a line ahead. Face them and tap X to dash through: stun all three.' },
};

// ---- paint jobs ---------------------------------------------------------------------------------------------------------
/** cosmetic, like the jet colours: unlocked by lifetime stars, never spent. Each recolours the suit's teal (the hero's
 *  painted texture, the part skins and the pack skin); fur, face and trim stay. Files are in /art/skyline/suit/. */
export const PAINTS: { id: PaintId; name: string; stars: number; show?: boolean }[] = [
  { id: 'stock', name: 'Hawker teal', stars: 0 },
  { id: 'chilli', name: 'Chilli crab', stars: 100 },
  { id: 'peranakan', name: 'Peranakan pink', stars: 250 },
  { id: 'safari', name: 'Night Safari', stars: 450 },
  // the night show's prize: midnight blue with light trails painted on (art/skyline_night_tex.py); opens with the first
  // show finished, not with stars
  { id: 'lights', name: 'Marina lights', stars: 0, show: true },
];
export const paintFiles = (p: PaintId, who: 'dora' | 'enzo') => p === 'stock' ? null : {
  hero: `paint-${p}-${who}.webp`, pack: `panel-${who}-${p}.webp`,
  skins: { 'suit-panel': `suit-panel-${p}.webp`, 'suit-fin': `suit-fin-${p}.webp`, 'suit-dish': `suit-dish-${p}.webp`, 'suit-cell': `suit-cell-${p}.webp` },
};

// ---- the save ---------------------------------------------------------------------------------------------------------
export const SUIT_KEY = 'skyline-suit-v1';
/** stars the story pays: this many for each stage the first time it is cleared, and a bonus for the first whole run */
export const STORY_STARS = 3, FULL_STARS = 5;
export interface SuitSave {
  v: 1; spent: number; owned: Partial<Record<SlotId, number>>; trained: VerbId[]; paint: PaintId;
  /** owned upgrades taken off in the Workshop (hidden, and their stat or verb off) */
  off: SlotId[];
  /** story stages cleared at least once, and whether a whole run has been */
  story: number[]; full: boolean;
  /** chapters 2 to 9 whose boss has been beaten (5 stars each, as `full` pays for chapter 1); added 05-12-2026, [] in older saves.
   *  `story` holds their stages too: chapter c's stage s (from 0) is c * 100 + s (lib/skyline-story-kit.ts, stageKey) */
  chapters: number[];
}
export const freshSuit = (): SuitSave => ({ v: 1, spent: 0, owned: {}, trained: [], paint: 'stock', off: [], story: [], full: false, chapters: [] });
const SLOT_IDS = SLOTS.map((x) => x.id);
/** a story stage's key: chapter 1's 0 to 4, or c * 100 + s for chapter c (2 to 99) and stage s (0 to 9) */
const storyKey = (i: number) => Number.isInteger(i) && ((i >= 0 && i < 5) || (i >= 200 && i < 10000 && i % 100 < 10));
export function parseSuit(raw: string | null): SuitSave {
  const f = freshSuit(); let s: Partial<SuitSave> | null = null; try { s = JSON.parse(raw ?? ''); } catch { /* a bad save */ }
  if (!s || typeof s !== 'object' || s.v !== 1) return f;
  const n = (v: unknown) => Math.max(0, Math.round(Number(v)) || 0);
  f.spent = n(s.spent);
  for (const x of SLOTS) { const t = Math.min(x.tiers.length, n((s.owned as Record<string, unknown> | undefined)?.[x.id])); if (t) f.owned[x.id] = t; }
  f.trained = Array.isArray(s.trained) ? VERB_ORDER.filter((v) => (s!.trained as unknown[]).includes(v)) : [];
  f.paint = PAINTS.some((p) => p.id === s!.paint) ? s.paint as PaintId : 'stock';
  f.off = Array.isArray(s.off) ? SLOT_IDS.filter((id) => (s!.off as unknown[]).includes(id) && f.owned[id]) : [];
  f.story = Array.isArray(s.story) ? [...new Set(s.story.map(Number).filter(storyKey))].sort((a, b) => a - b) : [];
  f.chapters = Array.isArray(s.chapters) ? [...new Set(s.chapters.map(Number).filter((c) => Number.isInteger(c) && c >= 2 && c <= 99))].sort((a, b) => a - b) : [];
  f.full = s.full === true;
  return f;
}
/** the stars the story has paid */
export const storyStars = (s: SuitSave) => s.story.length * STORY_STARS + (s.full ? FULL_STARS : 0) + s.chapters.length * FULL_STARS;
/** every star ever earned: Free Flight's lifetime total (FreeSave.stars, which the jet colours read) and the story's */
export const lifetime = (freeStars: number, s: SuitSave) => freeStars + storyStars(s);
/** stars left to spend: every star earned minus what the Workshop has taken */
export const wallet = (freeStars: number, s: SuitSave) => Math.max(0, lifetime(freeStars, s) - s.spent);
export const tierOf = (s: SuitSave, id: SlotId) => s.owned[id] ?? 0;
/** the tier in use: what is owned, unless it is taken off */
export const worn = (s: SuitSave | null | undefined, id: SlotId) => (!s || s.off.includes(id) ? 0 : tierOf(s, id));

/** why the next tier of a slot can't be bought, or null if it can */
export function blocked(s: SuitSave, id: SlotId, freeStars: number): string | null {
  const slot = SLOTS.find((x) => x.id === id)!, t = tierOf(s, id);
  if (t >= slot.tiers.length) return 'Fully upgraded';
  if (slot.needs && !tierOf(s, slot.needs)) return `Needs ${SLOTS.find((x) => x.id === slot.needs)!.name}`;
  if (slot.kind === 'verb') {
    const i = VERB_ORDER.indexOf(id as VerbId);
    if (i > 0 && !s.trained.includes(VERB_ORDER[i - 1])) return `Do the ${TRAINING[VERB_ORDER[i - 1]].name} training in Free Flight first`;
  }
  if (wallet(freeStars, s) < slot.tiers[t].cost) return `Needs ${slot.tiers[t].cost} ★`;
  return null;
}
/** buy the next tier of a slot: the new save, or null if it can't be bought */
export function buy(s: SuitSave, id: SlotId, freeStars: number): SuitSave | null {
  if (blocked(s, id, freeStars)) return null; const slot = SLOTS.find((x) => x.id === id)!, t = tierOf(s, id);
  return { ...s, spent: s.spent + slot.tiers[t].cost, owned: { ...s.owned, [id]: t + 1 }, off: s.off.filter((x) => x !== id) };
}
/** put an owned upgrade on or take it off */
export const equip = (s: SuitSave, id: SlotId, on: boolean): SuitSave => ({ ...s, off: on ? s.off.filter((x) => x !== id) : tierOf(s, id) && !s.off.includes(id) ? [...s.off, id] : s.off });
/** the paint jobs open at this many stars ever earned; Marina lights opens with a night show finished (FreeSave.shows) */
export const paintOpen = (p: PaintId, freeStars: number, s: SuitSave, shows = 0) => { const x = PAINTS.find((q) => q.id === p)!; return x.show ? shows > 0 : lifetime(freeStars, s) >= x.stars; };
/** the next verb bought but not yet trained (Free Flight puts a training beacon out for it) */
export const untrained = (s: SuitSave | null | undefined): VerbId | null => (s ? VERB_ORDER.find((v) => worn(s, v) && !s.trained.includes(v)) ?? null : null);
/** every part to show, given what is worn (tiers are cumulative) */
export const partsOn = (s: SuitSave) => SLOTS.flatMap((x) => x.tiers.slice(0, worn(s, x.id)).flatMap((t) => t.parts));
/** the order the Workshop suggests ("Next up"): the curve in docs/skyline-suits.md */
export const PATH: [SlotId, number][] = [['thrusters', 1], ['shield', 1], ['armour', 1], ['tractor', 1], ['cells', 1], ['thrusters', 2], ['pods', 1], ['armour', 2], ['cells', 2], ['dash', 1], ['thrusters', 3]];
export const nextUp = (s: SuitSave): SlotId | null => PATH.find(([id, t]) => tierOf(s, id) < t)?.[0] ?? null;
