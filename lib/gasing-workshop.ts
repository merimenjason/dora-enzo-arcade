import { BUILDS, CROWNS, CORES, TIPS, buildKey, type Loadout } from './gasing-data.js';
import {
  buyOrEquipPart,
  computeLoadoutStats,
  isBlueprintUnlocked,
  type GasingState,
  type SaveData,
} from './gasing-game.js';

export const slots = ['crown', 'core', 'tip'] as const;
export const parts = { crown: CROWNS, core: CORES, tip: TIPS };
export const recipe = (kit: Loadout) => BUILDS.find((b) => b.id === buildKey(kit.crown, kit.core, kit.tip));
export function readSlots(raw: unknown): (Loadout | null)[] {
  return [0, 1, 2].map((i) => {
    const k = Array.isArray(raw) ? raw[i] : null;
    return k && slots.every((slot) => parts[slot].some((p) => p.id === k[slot]))
      ? { crown: k.crown, core: k.core, tip: k.tip }
      : null;
  });
}
export function owned(save: SaveData, slot: keyof Loadout, id: string) {
  const list: readonly string[] = { crown: save.ownedCrowns, core: save.ownedCores, tip: save.ownedTips }[slot];
  return list.includes(id);
}
export function quote(save: SaveData, k: Loadout) {
  const missing = slots.flatMap((slot) =>
    owned(save, slot, k[slot]) ? [] : [parts[slot].find((p) => p.id === k[slot])!],
  );
  return {
    price: missing.reduce((n, p) => n + p.cost, 0),
    locked: missing.filter((p) => !isBlueprintUnlocked(save, p.unlockArena)),
    equipped: slots.every((slot) => save.loadout[slot] === k[slot]),
  };
}
// Validate the full price and every blueprint before changing any inventory.
export function assemble(s: GasingState, kit: Loadout) {
  const { price, locked } = quote(s.save, kit);
  if (locked.length || price > s.save.shards) return false;
  const draft = { ...s, save: structuredClone(s.save), activeLoadout: { ...kit } };
  if (!slots.every((slot) => buyOrEquipPart(draft, slot, kit[slot]).ok)) return false;
  s.save = draft.save;
  s.activeLoadout = { ...kit };
  return true;
}
export function preview(s: GasingState, k: Loadout) {
  const { crown, maxRpm } = computeLoadoutStats(k);
  s.activeLoadout = { ...k };
  Object.assign(s.player, k, {
    color: crown.primaryColor,
    trimColor: crown.trimColor,
    accentColor: crown.accentColor,
    build: buildKey(k.crown, k.core, k.tip),
    rpm: maxRpm,
    maxRpm,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    lean: 0,
    tiltX: 0,
    tiltZ: 0,
    precession: 0,
    wobble: 0,
    alive: true,
    ringOut: false,
    spinOut: false,
  });
}
