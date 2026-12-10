// The Ship: every painted file the game loads, in one list. All of it is painted with Codex from sources in
// arcade-protos/the-ship and cut to webp by its tools/cut.py; tests/the-ship.mjs checks each file exists.
import type { AreaId, BossId } from './the-ship-world.js';
import type { FoeKind, Hero, Pose } from './the-ship-game.js';

export const ART = '/the-ship/';

/** hero frames, cut from the painted strips (anchor pose first in each strip) */
export const HERO_FRAMES: Record<Hero, string[]> = {
  dora: ['stand', 'idle1', 'idle2', 'hurt', 'revive', 'run1', 'run2', 'run3', 'run4', 'start', 'skid', 'turn', 'land', 'rise', 'apex', 'fall', 'ko',
    'climb1', 'climb2', 'wind', 'hit', 'climboff', 'trolley', 'gondola', 'swing', 'tread', 'swim1', 'swim2', 'dive', 'aim', 'hang', 'pull'],
  enzo: ['stand', 'idle1', 'idle2', 'hurt', 'revive', 'run1', 'run2', 'run3', 'run4', 'start', 'skid', 'turn', 'land', 'rise', 'apex', 'fall', 'ko',
    'climb1', 'climb2', 'wind', 'hit', 'climboff', 'trolley', 'gondola', 'swing', 'tread', 'swim1', 'swim2', 'dive', 'turn1', 'turn2', 'lever'],
};
/** which frames play for a pose, and how fast (frames per second; 0 holds the first) */
export const POSE_ANIM: Record<Pose, { f: string[]; fps: number } | { dora: string[]; enzo: string[]; fps: number }> = {
  idle: { f: ['stand', 'idle1', 'stand', 'idle2'], fps: 1.6 },
  run: { f: ['run1', 'run2', 'run3', 'run4'], fps: 11 },
  start: { f: ['start'], fps: 0 }, skid: { f: ['skid'], fps: 0 }, turn: { f: ['turn'], fps: 0 }, land: { f: ['land'], fps: 0 },
  rise: { f: ['rise'], fps: 0 }, apex: { f: ['apex'], fps: 0 }, fall: { f: ['fall'], fps: 0 },
  climb: { f: ['climb1', 'climb2'], fps: 6 }, climboff: { f: ['climboff'], fps: 0 },
  wind: { f: ['wind'], fps: 0 }, hit: { f: ['hit'], fps: 0 },
  work: { dora: ['wind', 'hit'], enzo: ['turn1', 'turn2'], fps: 5 },
  trolley: { f: ['trolley'], fps: 0 }, gondola: { f: ['gondola'], fps: 0 },
  swim: { f: ['swim1', 'swim2'], fps: 4 }, dive: { f: ['dive'], fps: 0 },
  hurt: { f: ['hurt'], fps: 0 }, ko: { f: ['ko'], fps: 0 }, revive: { f: ['revive'], fps: 0 },
  aim: { dora: ['aim'], enzo: ['lever'], fps: 0 }, hang: { dora: ['hang'], enzo: ['swing'], fps: 0 }, pull: { dora: ['pull'], enzo: ['swing'], fps: 0 },
  lever: { dora: ['hit'], enzo: ['lever'], fps: 0 },
};

export const FOE_FRAMES: Record<FoeKind, string[]> = {
  cart: ['stand', 'roll1', 'roll2', 'alert', 'broken'],
  drone: ['stand', 'walk1', 'walk2', 'lunge', 'broken'],
  gull: ['stand', 'fly1', 'fly2', 'dive', 'hit'],
  snake: ['stand', 'coil1', 'coil2', 'lunge', 'limp'],
};
export const BOSS_FRAMES: Record<BossId, string[]> = {
  keeper: ['stand', 'charge', 'stunned', 'broken'],
  crane: ['stand', 'sweep', 'open', 'broken'],
  motor: ['stand', 'spin', 'open', 'broken'],
  bridge: ['stand', 'scan', 'peer', 'broken'],
  winch: ['stand', 'haul', 'open', 'broken'],
};
/** single props, cut from the prop sheets */
export const PROPS = ['trolley', 'gondola', 'valve', 'valve-open', 'breaker', 'breaker-on', 'hatch', 'hatch-open', 'gate', 'bell-hotel', 'bell-ship', 'plaque',
  'toast', 'tiffin', 'key', 'harness', 'goggles', 'launcher', 'ring', 'heart', 'counterweight', 'anchor', 'heart-empty'] as const;
/** platform pieces: each is a left cap, a tileable middle and a right cap, 40 px tall in game (80 px in the file) */
export const PIECES = ['hotel-floor', 'ship-floor', 'hotel-ledge', 'ship-ledge', 'hotel-rail', 'ship-rail', 'hotel-hazard', 'ship-hazard', 'cable', 'ladder'] as const;
/** seamless 80×80 textures for solid fill */
export const TEX = ['hotel-wall', 'ship-wall', 'ship-navy', 'pool', 'bilge'] as const;

/** backgrounds: one hotel and one ship painting per area, plus rooms with their own painting */
export const BG_AREA: Record<AreaId, ('h' | 's')[]> = { shoppes: ['h', 's'], t1: ['h', 's'], t2: ['h', 's'], t3: ['h', 's'], sky: ['h', 's'], hull: ['s'], bow: ['s'] };
export const BG_ROOM: Record<string, ('h' | 's')[]> = {};
export function bgFor(room: string, area: AreaId, state: 'hotel' | 'ship') {
  const k = state === 'hotel' ? 'h' : 's';
  return BG_ROOM[room]?.includes(k) ? `bg/${room}-${k}` : `bg/${area}-${k}`;
}
export const CUTS = ['cut-intro', 'cut-liftoff', 'cut-home'] as const;


/** every file, relative to public/ (webp) */
export function allAssets(): string[] {
  const out: string[] = [];
  for (const h of ['dora', 'enzo'] as Hero[]) for (const f of HERO_FRAMES[h]) out.push(`hero/${h}-${f}`);
  for (const [k, fs] of Object.entries(FOE_FRAMES)) for (const f of fs) out.push(`foe/${k}-${f}`);
  for (const [k, fs] of Object.entries(BOSS_FRAMES)) for (const f of fs) out.push(`boss/${k}-${f}`);
  for (const p of PROPS) out.push(`prop/${p}`);
  for (const p of PIECES) for (const s of ['l', 'm', 'r']) out.push(`piece/${p}-${s}`);
  for (const t of TEX) out.push(`tex/${t}`);
  for (const [a, ks] of Object.entries(BG_AREA)) for (const k of ks) out.push(`bg/${a}-${k}`);
  for (const [r, ks] of Object.entries(BG_ROOM)) for (const k of ks) out.push(`bg/${r}-${k}`);
  for (const c of CUTS) out.push(`cut/${c}`);
  return out.map((p) => `${ART.slice(1)}${p}.webp`);
}
