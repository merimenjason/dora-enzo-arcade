import { BIOMES, CHASSIS_LIST, relicById, activeDuoEvolutions, type DuoEvolutionSpec } from './goldvein-data.js';
import { GRID_H, GRID_W, PATHS, type SaveData, type GoldveinState } from './goldvein-game.js';
export const RUN_KEY = 'goldvein-run-v2';
export function inRun(s: GoldveinState) {
  return ['playing', 'route', 'shop', 'shrine', 'draft'].includes(s.phase);
}
export function suspend(s: GoldveinState) {
  if (!inRun(s)) return null;
  return JSON.stringify({
    version: 2,
    run: {
      ...s,
      save: undefined,
      terrain: Array.from(s.terrain),
      paused: false,
      events: [],
      carvedThisTick: [],
      popups: [],
      lightningArcs: [],
      shockwaves: [],
    },
  });
}
export function resume(raw: string | null, save: SaveData): GoldveinState | null {
  if (!raw) return null;
  try {
    const { version, run: s } = JSON.parse(raw);
    if (
      version !== 2 ||
      !inRun(s) ||
      !BIOMES[s.biomeIndex] ||
      !Number.isInteger(s.biomeIndex) ||
      !Object.hasOwn(PATHS, s.chamberKind) ||
      !['standard', 'daily', 'prospect', 'endless'].includes(s.mode) ||
      !Number.isFinite(s.elapsed) ||
      !s.player ||
      !Number.isFinite(s.player.x) ||
      s.player.hp <= 0 ||
      s.surface?.length !== GRID_W ||
      !Array.isArray(s.terrain) ||
      s.terrain.length !== GRID_W * GRID_H ||
      s.terrain.some((m: number) => !Number.isInteger(m) || m < 0 || m > 10) ||
      !CHASSIS_LIST.some((c) => c.id === s.chassis) ||
      !s.relics.every((id: string) => relicById(id)) ||
      !s.build?.ranks ||
      !s.build?.mastered ||
      !s.build.ready ||
      !Array.isArray(s.build.pending) ||
      s.activeDuos.length > 3 ||
      ![
        'secrets',
        'roots',
        'carvedCircles',
        'projectiles',
        'enemies',
        'emberMines',
        'activeDuos',
        'keyBiomes',
        'draftChoices',
        'routeChoices',
        'shopOffers',
      ].every((k) => Array.isArray(s[k])) ||
      (s.guardian &&
        (!['parts', 'fields', 'route', 'trail'].every((k) => Array.isArray(s.guardian[k])) ||
          s.guardian.kind !== s.biomeIndex)) ||
      (s.phase === 'draft' &&
        (!s.draftChoices.length || s.draftChoices.some((r: { id: string }) => !relicById(r.id)))) ||
      (s.phase === 'route' &&
        (!s.routeChoices.length || s.routeChoices.some((r: { kind: string }) => !Object.hasOwn(PATHS, r.kind))))
    )
      return null;
    const pairs = activeDuoEvolutions(s.relics);
    const activeDuos = s.activeDuos.map((d: DuoEvolutionSpec) => pairs.find((a) => a.id === d.id)).filter(Boolean);
    return {
      ...s,
      save,
      activeDuos,
      terrain: Uint8Array.from(s.terrain),
      biome: BIOMES[s.biomeIndex],
      terrainVersion: s.terrainVersion + 1,
    };
  } catch {
    return null;
  }
}
