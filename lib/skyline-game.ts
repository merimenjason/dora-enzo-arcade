// Skyline Guardians: the rules. Dora and Enzo fly home-made hover-suits over Marina Bay. Flight is direct: velocity is
// set from the keys each tick, so letting go means hovering in place (no inertia, no gravity in the air). Forward is
// where the camera looks, and only the player turns it. Buildings push the hero aside, never hurt. Five stages, one new
// thing each: fly through rings, land on rooftop pads, blast satay-stealing drones, catch a falling worker, beat the
// crane-mech. Deterministic, no DOM: a seed replays a run exactly, and the Node tests and the bots drive it directly.
// The city round the bay (the Singapore River, Chinatown, Kallang and the rest of Gardens by the Bay) is data in
// lib/skyline-districts.ts: its buildings are solid here too, so a hero can fly anywhere, but the stages stay in Marina Bay.
import { CORE, WORLD, districtAt, districtById, districtSolids, type Bounds, type DistrictId } from './skyline-districts.js';
import { EDGE, REGION, edgeOf, edgeWarning } from './skyline-world.js';
import { ARMOUR_HP, POWER_MAX, POWER_REFILL, REFILL_WAIT, SPEED_MUL, VERBS, VERB_ORDER, worn, type SuitSave, type VerbId } from './skyline-suits.js';
export const TPS = 60;
export const DT = 1 / TPS;
export const SAVE_KEY = 'skyline-run-v1';

/** the world, in metres-ish: x east, y up, z south. The bay is an ellipse round the origin. */
export const BAY = { rx: 90, rz: 70 };
/** WORLD (lib/skyline-districts.ts) is the box round every district; where a hero may fly is the region in lib/skyline-world.ts,
 *  the old world (CORE) plus whatever is ready, with a soft edge. BOUND is the old Marina Bay square, kept for the bay's own checks */
export const BOUND = 190, CEIL = 120, FLOOR = 0.6;
export { CORE, WORLD }; export type { DistrictId };
/** the hero's body for collisions: a ball this far above the feet, this big */
export const BODY_Y = 1.0, BODY_R = 1.1;
export const SPEED = 15, CLIMB = 11, TURN = 2.1;
/** the turn keys ease in over the first TURN_EASE ticks of a hold (about 120 ms, a smoothstep) and stop dead on release, so a
 *  tap nudges the view a degree or two and a hold turns at the full TURN; the page (and the eased bots) feed `Input.turn`
 *  through it, and the engine turns by whatever it is given, as before */
export const TURN_EASE = 7;
export class TurnEase {
  private dir = 0; private n = 0;
  step(dir: number) { const d = Math.sign(dir); if (d !== this.dir) { this.dir = d; this.n = 0; } if (!d) return 0; this.n++; const k = Math.min(1, this.n / TURN_EASE); return d * k * k * (3 - 2 * k); }
}
/** boost multiplies speed only; Dora's suit boosts harder, Enzo's blast is wider (the one difference between them) */
export const BOOST = { dora: 2.0, enzo: 1.7 } as const;
/** landing: how far past a pad's edge C still catches it (help on and off), and how fast the hero glides in (m/s) */
export const LAND_FUNNEL = { assist: 5, strict: 3 }, LAND_GLIDE = 14;
export const TAKEOFF_T = 24, LAND_T = 20, SWITCH_T = 22, SWITCH_CD = 30, HURT_T = 30, INVULN_T = 100, KO_T = 120;
export const BLAST_CD = 9, BLAST_SPEED = 70, BLAST_LIFE = 90, CHARGE_FROM = 14, CHARGE_T = 50, BEAM_T = 22, BEAM_RANGE = 90, BEAM_R = 3.2;
/** aim assist: half-angle of the cone in front (radians) that a blast will home in on, and how far it looks */
export const AIM = { assist: 0.85, strict: 0.6 } as const, AIM_ENZO = 0.25, AIM_RANGE = 95, SPLASH_ENZO = 5;
/** the chase camera's spot behind the hero (the scene places it here): the player aims with what it shows, so the aim assist
 *  also measures its cone from there. From the hero alone, a drone a few metres to the side or straight below looked dead
 *  ahead on screen yet sat far outside the cone (and anything steeper than 72° was refused outright), so a blast fired at
 *  point-blank range or from above flew off level and missed. Within AIM_NEAR any target the camera can see, at any height,
 *  can be locked. */
export const CAM_BACK = 9, CAM_UP = 3.2, AIM_NEAR = 40; // 40, not 24: a first-timer 25 m straight above a hijacker missed (the look-down camera shows that far)
export const HP = { assist: 7, strict: 5 } as const;

export type Who = 'dora' | 'enzo';
export type Shape =
  | { k: 'box'; x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }
  | { k: 'cyl'; x: number; z: number; r: number; y0: number; y1: number }
  | { k: 'dome'; x: number; z: number; rx: number; ry: number; rz: number }
  | { k: 'cap'; a: [number, number, number]; b: [number, number, number]; r: number }
  /** a hollow ellipsoid round (x, 0, z), `t` thick (Jewel): see DShape in lib/skyline-districts.ts */
  | { k: 'shell'; x: number; z: number; rx: number; ry: number; rz: number; t: number; hole: number; door?: { yaw: number; w: number; h: number } };
export interface Pad { id: string; name: string; x: number; y: number; z: number; r: number }

/** every pad a hero can land on; y is the top of the surface */
export const PADS: Pad[] = [
  { id: 'merlion', name: 'Merlion Park', x: -85, y: 1.2, z: 24, r: 6 },
  { id: 'skypark', name: 'Marina Bay Sands SkyPark', x: 106, y: 60, z: 30, r: 6 },
  { id: 'artscience', name: 'ArtScience Museum', x: 62, y: 19, z: 60, r: 6 },
  { id: 'esplanade', name: 'Esplanade roof terrace', x: -23, y: 10, z: -85, r: 5.5 },
  { id: 'site', name: 'Marina South site office', x: 30, y: 6, z: 86, r: 5.5 },
];
export const padById = (id: string) => PADS.find((p) => p.id === id)!;

/** the landmarks, as plain numbers the scene builds its models round */
export const MERLION = { x: -80, z: 12, face: Math.PI / 2 };
// the towers' solids stay the full 12 m wide to the SkyPark, though the HD block above 30 m is 8.6 m: a narrower solid
// leaves a pocket under the SkyPark's overhanging lip where a hero climbing the tower face wedges
export const MBS = { x0: 100, x1: 112, towers: [10, 30, 50], depth: 10, h: 56, park: { x0: 100, x1: 112, z0: -14, z1: 66, y0: 56, y1: 60 } };
export const ARTSCIENCE = { x: 62, z: 60, r: 13, h: 18 };
// the domes' solids hug the lower, narrower HD shell (docs/skyline-landmarks.md); `draw` is the scale the scene gives the unit dome model
export const ESPLANADE = {
  domes: [{ x: -2, z: -88, rx: 15, ry: 10.3, rz: 12.5 }, { x: 24, z: -94, rx: 12, ry: 7.9, rz: 10.6 }],
  draw: [[15, 13, 13], [12, 10, 11]] as [number, number, number][], terrace: { x0: -28, x1: -18, z0: -90, z1: -80, h: 9 },
};
export const GLUTTONS = { x0: -60, x1: -34, z0: -72, z1: -64, h: 4, name: 'Makansutra Gluttons Bay' };
// the HD bridge bows 0.9 m in plan at mid-span (away from its viewing pods), so its solid is four capsules along that bow
export const HELIX = { a: [86, 7, -14] as [number, number, number], b: [62, 7, -64] as [number, number, number], r: 3.5, bow: 0.9 };
/** the worker's catch column (see SkylineGame.underWorker): across, how far under them and how far over them */
export const WORKER_COL = { on: { r: 9, below: 14, above: 6 }, off: { r: 6, below: 9, above: 4 } };
export const CRANE = { x: 10, z: 94, h: 54, tip: [10, 54, 52] as [number, number, number] };
export const SITE = { x0: 24, x1: 36, z0: 80, z1: 92, h: 5 };
export const SUPERTREES: [number, number, number][] = [[140, 30, 26], [152, 50, 34], [166, 24, 22], [158, 78, 40], [176, 56, 28], [138, 70, 24]];
/** the CBD behind Merlion Park: [x, z, width, depth, height] */
export const CBD: [number, number, number, number, number][] = [
  [-120, -40, 14, 14, 78], [-122, -12, 12, 16, 96], [-124, 18, 16, 12, 70], [-120, 46, 14, 14, 58], [-142, -56, 16, 14, 64], [-146, -26, 14, 14, 104],
  [-144, 6, 18, 16, 88], [-140, 36, 14, 18, 72], [-162, -40, 16, 16, 84], [-166, -6, 14, 14, 66], [-164, 26, 16, 14, 92], [-160, 58, 14, 14, 54],
];
export const BOSS = { x: 0, z: 14, cab: 28, r: 8 };

const solidsOf = (): Shape[] => {
  const S: Shape[] = [];
  for (const [x, z, w, d, h] of CBD) S.push({ k: 'box', x0: x - w / 2, x1: x + w / 2, y0: 0, y1: h, z0: z - d / 2, z1: z + d / 2 });
  for (const z of MBS.towers) S.push({ k: 'box', x0: MBS.x0, x1: MBS.x1, y0: 0, y1: MBS.h, z0: z - MBS.depth / 2, z1: z + MBS.depth / 2 });
  const p = MBS.park; S.push({ k: 'box', ...p });
  S.push({ k: 'cyl', x: ARTSCIENCE.x, z: ARTSCIENCE.z, r: ARTSCIENCE.r, y0: 0, y1: ARTSCIENCE.h });
  for (const d of ESPLANADE.domes) S.push({ k: 'dome', ...d });
  const t = ESPLANADE.terrace; S.push({ k: 'box', x0: t.x0, x1: t.x1, y0: 0, y1: t.h, z0: t.z0, z1: t.z1 });
  S.push({ k: 'box', x0: GLUTTONS.x0, x1: GLUTTONS.x1, y0: 0, y1: GLUTTONS.h, z0: GLUTTONS.z0, z1: GLUTTONS.z1 });
  { const [ax, ay, az] = HELIX.a, [bx, , bz] = HELIX.b, L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L;
    const at = (u: number): [number, number, number] => { const w = HELIX.bow * (1 - (2 * u - 1) ** 2); return [ax + (bx - ax) * u + dz * w, ay, az + (bz - az) * u - dx * w]; };
    for (let k = 0; k < 4; k++) S.push({ k: 'cap', a: at(k / 4), b: at((k + 1) / 4), r: HELIX.r }); }
  S.push({ k: 'cyl', x: CRANE.x, z: CRANE.z, r: 2.2, y0: 0, y1: CRANE.h + 3 });
  S.push({ k: 'cap', a: [CRANE.x, CRANE.h + 1, CRANE.z + 12], b: CRANE.tip, r: 1.4 });
  S.push({ k: 'box', x0: SITE.x0, x1: SITE.x1, y0: 0, y1: SITE.h, z0: SITE.z0, z1: SITE.z1 });
  S.push({ k: 'cyl', x: MERLION.x, z: MERLION.z, r: 3, y0: 0, y1: 10 });
  for (const [x, z, h] of SUPERTREES) { S.push({ k: 'cyl', x, z, r: 2, y0: 0, y1: h }); S.push({ k: 'cyl', x, z, r: 8, y0: h - 3, y1: h + 1 }); }
  return S;
};
/** Marina Bay's solids first (their order is the story's), then every district's buildings */
export const SOLIDS: Shape[] = [...solidsOf(), ...(districtSolids() as Shape[])];

/** a coarse grid over a list of solids (32 m cells), so a ball only checks the few solids near it; one per list */
const CELL = 32, grids = new WeakMap<Shape[], Map<string, number[]>>();
const extent = (s: Shape): [number, number, number, number] => s.k === 'box' ? [s.x0, s.x1, s.z0, s.z1] : s.k === 'cyl' ? [s.x - s.r, s.x + s.r, s.z - s.r, s.z + s.r] : s.k === 'dome' ? [s.x - s.rx, s.x + s.rx, s.z - s.rz, s.z + s.rz]
  : s.k === 'shell' ? [s.x - s.rx - s.t, s.x + s.rx + s.t, s.z - s.rz - s.t, s.z + s.rz + s.t]
  : [Math.min(s.a[0], s.b[0]) - s.r, Math.max(s.a[0], s.b[0]) + s.r, Math.min(s.a[2], s.b[2]) - s.r, Math.max(s.a[2], s.b[2]) + s.r];
function gridOf(S: Shape[]) {
  let g = grids.get(S); if (g) return g; g = new Map();
  S.forEach((s, i) => { const [x0, x1, z0, z1] = extent(s); for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) { const k = `${cx},${cz}`; const l = g!.get(k); if (l) l.push(i); else g!.set(k, [i]); } });
  grids.set(S, g); return g;
}
/** the solids that might touch a ball of radius r at (x, z), in their order in the list (pushing out depends on it) */
export function solidsNear(S: Shape[], x: number, z: number, r: number): Shape[] {
  const g = gridOf(S), seen = new Set<number>();
  for (let cx = Math.floor((x - r) / CELL); cx <= Math.floor((x + r) / CELL); cx++) for (let cz = Math.floor((z - r) / CELL); cz <= Math.floor((z + r) / CELL); cz++) for (const i of g.get(`${cx},${cz}`) ?? []) seen.add(i);
  return [...seen].sort((a, b) => a - b).map((i) => S[i]);
}

/** stage 1's rings, in order, over the bay from Merlion Park towards Marina Bay Sands */
export const RINGS: [number, number, number][] = [[-62, 9, 8], [-34, 15, -8], [-4, 21, -4], [26, 16, 10], [54, 12, 22]];
export const RING_R = { assist: 7.5, strict: 5.5 } as const;
/** stage 2's pads, in order */
export const LAND_ORDER = ['skypark', 'artscience', 'esplanade'];

export interface StageDef { id: number; name: string; verb: string; news: string; keys: string; beacon: [number, number, number]; start: [number, number, number, number] }
/** beacon: where the marker that starts the stage floats; start: where a retry puts the hero (x, y, z, yaw) */
export const STAGES: StageDef[] = [
  { id: 0, name: 'Take off', verb: 'Fly', news: 'Take off from Merlion Park and fly through the five rings over the bay.', keys: 'WASD fly · Space up · C down · Q/E or ←/→ turn · Shift boost', beacon: [-85, 4, 24], start: [-85, 1.2, 24, -Math.PI / 2] },
  { id: 1, name: 'Rooftops', verb: 'Hover & land', news: 'Land on three rooftop pads: Marina Bay Sands SkyPark, ArtScience Museum and the Esplanade. Over a pad, hold C to land. Space takes off again.', keys: 'Over a pad: C lands · Space takes off', beacon: [78, 22, 22], start: [78, 22, 22, -Math.PI / 2] },
  { id: 2, name: 'Satay raid', verb: 'Blast', news: 'SwarmCo drones are stealing satay from Makansutra Gluttons Bay. Blast them before they get away!', keys: 'J or left click: blast (aims for you) · hold: charge a beam', beacon: [-30, 14, -46], start: [-30, 14, -46, 0.45] },
  { id: 3, name: 'Crane rescue', verb: 'Rescue', news: 'A worker is slipping off the crane at the Marina South site. Get under them in the column of light to catch them, then land on a pad.', keys: 'Fly into the worker, or under them in the light, to catch · land on a pad to drop them off', beacon: [6, 24, 20], start: [6, 24, 20, Math.PI] },
  { id: 4, name: 'Crane-mech', verb: 'Boss', news: 'SwarmCo\'s crane-mech has waded into the bay. Blast its glowing cab. Red means move!', keys: 'Blast the cab · a red column: fly sideways · a red band: go up or down', beacon: [-24, 18, -28], start: [-24, 18, -28, -Math.PI * 0.84] },
];

export type HeroState = 'stand' | 'takeoff' | 'fly' | 'land' | 'hurt' | 'ko' | 'recover' | 'switch' | 'cheer';
/** what the hero is doing this tick, for the animation; every one has its own clip */
export type Pose = 'hover' | 'stand' | 'fly' | 'boost' | 'back' | 'strafeL' | 'strafeR' | 'up' | 'down' | 'takeoff' | 'land' | 'blast' | 'charge' | 'beam' | 'carry' | 'hurt' | 'ko' | 'recover' | 'switch' | 'cheer'
  // the suit's four powers (lib/skyline-suits.ts): their clips are in public/art/skyline/suit/clips-<who>.glb
  | 'shield' | 'tractor' | 'rockets' | 'dash'
  // Free Flight's night show (lib/skyline-night.ts): the hero's pose for the photo after the finale (its own clip file too)
  | 'photo';
export const HERO_CLIPS: Record<Pose, string> = {
  hover: 'sk-hover', stand: 'sk-stand', fly: 'sk-fly', boost: 'sk-boost', back: 'sk-back', strafeL: 'sk-strafe-l', strafeR: 'sk-strafe-r', up: 'sk-up', down: 'sk-down',
  takeoff: 'sk-takeoff', land: 'sk-land', blast: 'sk-blast', charge: 'sk-charge', beam: 'sk-beam', carry: 'sk-carry', hurt: 'sk-hurt', ko: 'sk-ko', recover: 'sk-recover', switch: 'sk-switch', cheer: 'sk-cheer',
  shield: 'sk-shield', tractor: 'sk-tractor', rockets: 'sk-rockets', dash: 'sk-dash', photo: 'sk-photo',
};
/** the poses the suit's powers add (their clips live in the suit's own clip files, not the hero glbs) */
export const SUIT_POSES: Pose[] = ['shield', 'tractor', 'rockets', 'dash'];
/** poses only Free Flight's night show plays (their clip is in public/art/skyline/night/clips-<who>.glb) */
export const NIGHT_POSES: Pose[] = ['photo'];
export type DroneState = 'idle' | 'move' | 'windup' | 'attack' | 'hurt' | 'defeat';
export const DRONE_CLIPS: Record<DroneState, string> = { idle: 'idle', move: 'move', windup: 'windup', attack: 'attack', hurt: 'hurt', defeat: 'defeat' };
export type BossAttack = 'slam' | 'launch' | 'sweep';
export type BossState = 'rise' | 'idle' | 'move' | 'windup' | 'attack' | 'hurt' | 'defeat';
export const BOSS_CLIPS: Record<string, string> = {
  rise: 'rise', idle: 'idle', move: 'move', hurt: 'hurt', defeat: 'defeat',
  'windup-slam': 'windup-slam', 'attack-slam': 'slam', 'windup-launch': 'windup-launch', 'attack-launch': 'launch', 'windup-sweep': 'windup-sweep', 'attack-sweep': 'sweep',
};

export interface Hero { x: number; y: number; z: number; yaw: number; vx: number; vy: number; vz: number; state: HeroState; t: number; pad: string | null; padFrom: [number, number] | null; left: string | null }
export interface Drone {
  id: number; x: number; y: number; z: number; hp: number; state: DroneState; t: number; satay: boolean; ex: number; ez: number; ey: number; boss: boolean; face: number; prev: DroneState; parcel?: boolean;
  /** the suit's powers: stunned by a dash (ticks left), armoured (only rockets crack it), a Free Flight call's kind of drone, a training drill's */
  stun?: number; armour?: boolean; kind?: 'storm' | 'speedy' | 'drill' | 'balloon' | 'hijack';
  /** a storm drone's charged shell: blasts and rockets glance off it; only its own bolt, bounced back off the shield, breaks it */
  shell?: boolean;
  /** a chapter's own kind of drone (a carrier, a rider, a rig's weak spot ...): the chapter's rules tick and draw it by this */
  tag?: string;
}
/** a mini-rocket from the shoulder pods: homes in on its target (a drone's id, 0 the crane-mech's cab, null straight on) */
export interface Rocket { id: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; to: number | null; t: number }
/** what the tractor beam has hold of: a drone, or a Free Flight item (the stuck cat or kite, the heavy crate) */
export interface Tow { k: 'drone' | 'item' | 'crate'; id: number }
export interface Shot { id: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; to: number | null; t: number }
export interface Worker { x: number; y: number; z: number; state: 'hang' | 'fall' | 'held' | 'splash' | 'safe'; t: number }
export interface Boss { hp: number; max: number; phase: number; state: BossState; t: number; attack: BossAttack; tx: number; tz: number; ty: number; face: number; cd: number; n: number; hurtT: number; safeT: number; open: number }
export interface Input {
  mx: number; sx: number; up: boolean; down: boolean; boost: boolean; turn: number; look: number; fire: boolean; swap: boolean;
  /** the suit's powers: hold K for the shield and I for the tractor beam, tap U for the rockets and X to dash */
  shield?: boolean; tractor?: boolean; pods?: boolean; dash?: boolean;
}
export const NONE: Input = { mx: 0, sx: 0, up: false, down: false, boost: false, turn: 0, look: 0, fire: false, swap: false };
export type Ev =
  | { k: 'takeoff' } | { k: 'land'; pad: string } | { k: 'ring'; n: number; at?: [number, number, number] } | { k: 'bump' } | { k: 'blast'; to: number | null } | { k: 'miss'; x: number; y: number; z: number } | { k: 'charged' } | { k: 'beam'; hits: number }
  | { k: 'hit'; x: number; y: number; z: number; kill: boolean; boss: boolean } | { k: 'drone' } | { k: 'stolen'; left: number } | { k: 'slip' } | { k: 'catch' } | { k: 'splash' }
  | { k: 'deliver'; pad: string } | { k: 'hurt'; hp: number } | { k: 'ko' } | { k: 'switch'; who: Who } | { k: 'stage'; n: number } | { k: 'clear'; n: number }
  | { k: 'phase'; n: number } | { k: 'windup'; a: BossAttack } | { k: 'strike'; a: BossAttack } | { k: 'win' } | { k: 'fail'; why: string } | { k: 'armor'; x?: number; y?: number; z?: number }
  // Free Flight (lib/skyline-free.ts): a pop-up event called, done or missed, a pickup, a first rooftop landing, the ring courses, a token close by, a respawn
  | { k: 'call'; kind: string; text: string } | { k: 'done'; kind: string; stars: number; text: string } | { k: 'missed'; kind: string; text: string } | { k: 'pickup'; kind: string }
  | { k: 'token'; n: number; of: number } | { k: 'roof'; pad: string; n: number; of: number } | { k: 'near' } | { k: 'respawn' } | { k: 'escaped' }
  | { k: 'district'; id: DistrictId; name: string }
  // the suit's powers: the shield up or down (or popped, out of power), a hit it stopped, the beam taking hold and reeling a
  // drone all the way in, a rocket volley, a dash and each drone it stuns, an armoured shell cracked, a power with too little charge
  | { k: 'shield'; on: boolean; pop?: boolean } | { k: 'block' } | { k: 'tow'; what: Tow['k'] } | { k: 'reeled' } | { k: 'rockets'; n: number; locks: number }
  | { k: 'dash' } | { k: 'stun'; x: number; y: number; z: number } | { k: 'crack'; x: number; y: number; z: number } | { k: 'nopower'; verb: VerbId }
  // the drone storm: a blast glancing off a charged shell, a bolt bounced back off the shield, a shell broken by its own bolt
  | { k: 'deflect'; x: number; y: number; z: number } | { k: 'bounce' } | { k: 'shellbreak'; x: number; y: number; z: number }
  // Free Flight's training runs: a beacon put out, a run started, a target done, the run passed or run out of time
  | { k: 'trainbeacon'; verb: VerbId } | { k: 'train'; verb: VerbId } | { k: 'drill'; n: number; of: number } | { k: 'trained'; verb: VerbId; stars: number } | { k: 'trainfail'; verb: VerbId } | { k: 'splat' }
  // the night show: a step of it (the call, the barges, the light trail, the finale, the photo, done), a firework bursting
  // (an atlas cell and a radius in metres), a launch barge saved or lost to the hijackers
  | { k: 'show'; phase: string; text: string } | { k: 'burst'; x: number; y: number; z: number; kind: number; size: number } | { k: 'barge'; i: number; saved: boolean }
  | { k: 'showdone'; stars: number; first: boolean }
  | { k: 'course'; id: string } | { k: 'hoop'; n: number; of: number } | { k: 'finish'; id: string; ticks: number; best: boolean; stars: number } | { k: 'quit'; id: string } | { k: 'unlock'; name: string }
  // the chapters round (lib/skyline-story.ts, lib/skyline-mrt.ts): the page handles these four generically, whatever raised them.
  // A toast (Kaki's delivery-app notification, or a plain line), a chapter's meter changing (null hides it), a suit power
  // lent for the story from this stage on, and the MRT card: opened on a station, a ride begun, arrived, or cancelled
  | { k: 'toast'; text: string; from: 'kaki' | 'info' }
  | { k: 'meter'; id: string; label: string; v: number | null; max: number; warn: boolean }
  | { k: 'lend'; verb: VerbId }
  | { k: 'ride'; phase: 'open' | 'go' | 'arrive' | 'cancel'; at: string; to: string | null };

export function rng(seed: number) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** forward and right on the ground for a yaw: yaw 0 looks north (-z), positive yaw turns left */
export const fwdOf = (yaw: number): [number, number] => [-Math.sin(yaw), -Math.cos(yaw)];
export const rightOf = (yaw: number): [number, number] => [Math.cos(yaw), -Math.sin(yaw)];
export const inBay = (x: number, z: number) => (x / BAY.rx) ** 2 + (z / BAY.rz) ** 2 < 1;

/** push a ball at p (radius R) out of one solid; returns true if it moved */
export function pushOut(p: { x: number; y: number; z: number }, s: Shape, R: number): boolean {
  if (s.k === 'box') {
    const cx = clamp(p.x, s.x0, s.x1), cy = clamp(p.y, s.y0, s.y1), cz = clamp(p.z, s.z0, s.z1), dx = p.x - cx, dy = p.y - cy, dz = p.z - cz, d = Math.hypot(dx, dy, dz);
    if (d >= R) return false;
    if (d > 1e-6) { const k = (R - d) / d; p.x += dx * k; p.y += dy * k; p.z += dz * k; return true; }
    const pen = [p.x - s.x0 + R, s.x1 - p.x + R, p.y - s.y0 + R, s.y1 - p.y + R, p.z - s.z0 + R, s.z1 - p.z + R], m = pen.indexOf(Math.min(...pen));
    if (m === 0) p.x -= pen[0]; else if (m === 1) p.x += pen[1]; else if (m === 2) p.y -= pen[2]; else if (m === 3) p.y += pen[3]; else if (m === 4) p.z -= pen[4]; else p.z += pen[5];
    return true;
  }
  if (s.k === 'cyl') {
    if (p.y < s.y0 - R || p.y > s.y1 + R) return false;
    const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz);
    if (p.y > s.y1) { // over the top: round the edge
      const e = Math.max(0, d - s.r), dy = p.y - s.y1, q = Math.hypot(e, dy); if (q >= R) return false;
      if (e < 1e-6) { p.y = s.y1 + R; return true; } const k = (R - q) / q; p.y += dy * k; p.x += (dx / d) * e * k; p.z += (dz / d) * e * k; return true;
    }
    if (d >= s.r + R) return false;
    const side = s.r + R - d, top = s.y1 + R - p.y, bot = p.y - (s.y0 - R);
    if (top < side && top < bot) { p.y += top; return true; }
    if (bot < side && s.y0 > 0) { p.y -= bot; return true; }
    if (d < 1e-6) { p.x += side; return true; } p.x += (dx / d) * side; p.z += (dz / d) * side; return true;
  }
  if (s.k === 'dome') {
    const ux = (p.x - s.x) / (s.rx + R), uy = p.y / (s.ry + R), uz = (p.z - s.z) / (s.rz + R), d = Math.hypot(ux, uy, uz);
    if (d >= 1 || p.y < 0) return false;
    const k = d < 1e-6 ? 1 : 1 / d; p.x = s.x + ux * k * (s.rx + R); p.y = Math.max(p.y, uy * k * (s.ry + R)); p.z = s.z + uz * k * (s.rz + R); return true;
  }
  if (s.k === 'shell') return pushShell(p, s, R);
  const [ax, ay, az] = s.a, [bx, by, bz] = s.b, ex = bx - ax, ey = by - ay, ez = bz - az, L = ex * ex + ey * ey + ez * ez;
  const t = clamp(((p.x - ax) * ex + (p.y - ay) * ey + (p.z - az) * ez) / L, 0, 1), cx = ax + ex * t, cy = ay + ey * t, cz = az + ez * t, dx = p.x - cx, dy = p.y - cy, dz = p.z - cz, d = Math.hypot(dx, dy, dz);
  if (d >= s.r + R) return false; if (d < 1e-6) { p.y += s.r + R; return true; } const k = (s.r + R - d) / d; p.x += dx * k; p.y += dy * k; p.z += dz * k; return true;
}
/** a shell's wall, measured along the ray from its middle (near enough for a squat dome): a ball closer to the wall than
 * half its thickness plus R is pushed off it, out if it was outside and in if inside; nothing in the oculus or the door */
function pushShell(p: { x: number; y: number; z: number }, s: Extract<Shape, { k: 'shell' }>, R: number): boolean {
  if (p.y < -R) return false;
  const dx = p.x - s.x, dz = p.z - s.z, flat = Math.hypot(dx, dz);
  if (flat < s.hole && p.y > s.ry * 0.5) return false;
  if (s.door) { const fx = Math.sin(s.door.yaw), fz = Math.cos(s.door.yaw), along = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx); if (along > 0 && side < s.door.w / 2 && p.y < s.door.h) return false; }
  const ux = dx / s.rx, uy = Math.max(0, p.y) / s.ry, uz = dz / s.rz, q = Math.hypot(ux, uy, uz); if (q < 1e-6) return false;
  const wx = s.x + (ux / q) * s.rx, wy = (uy / q) * s.ry, wz = s.z + (uz / q) * s.rz, ox = p.x - wx, oy = p.y - wy, oz = p.z - wz, d = Math.hypot(ox, oy, oz), need = s.t / 2 + R;
  if (d >= need) return false;
  // the way off the wall: along the ray, outward from outside and inward from inside
  const rx = wx - s.x, ry = wy, rz = wz - s.z, L = Math.hypot(rx, ry, rz) || 1, sg = q >= 1 ? 1 : -1;
  p.x = wx + (rx / L) * need * sg; p.y = wy + (ry / L) * need * sg; p.z = wz + (rz / L) * need * sg; return true;
}
/** is a point inside any solid (for tests and for placing things) */
export const insideSolid = (x: number, y: number, z: number, R = 0.01, solids: Shape[] = SOLIDS) => solidsNear(solids, x, z, R + 1).some((s) => { const p = { x, y, z }; return pushOut(p, s, R); });

export type GoalKind = 'beacon' | 'ring' | 'pad' | 'drone' | 'worker' | 'boss' | 'item' | 'none';
export interface Goal { x: number; y: number; z: number; label: string; kind: GoalKind }
export interface Stats { rings: number; drones: number; hits: number; kos: number; misses: number; time: number }
/** a run carried over from the save: its totals so far, and whether it began at stage 1 (only those set a best time) */
export interface Run extends Stats { full: boolean }
export interface Opts { seed?: number; assist?: boolean; stage?: number; who?: Who; run?: Run | null; suit?: SuitSave | null }

export class SkylineGame {
  readonly seed: number; readonly assist: boolean; protected r: () => number;
  t = 0; who: Who = 'dora'; hp: number; maxHp: number; stage = 0; active = true; won = false; failed = ''; failT = 0;
  hero: Hero; rings = 0; landed: string[] = []; drones: Drone[] = []; shots: Shot[] = []; worker: Worker | null = null; carrying = false; boss: Boss | null = null;
  stolen = 0; spawned = 0; downed = 0; beam = 0; beamHits: number[] = []; hold = 0; cd = 0; swapCd = 0; invuln = 0; blastT = 0; charged = false;
  /** Free Flight (lib/skyline-free.ts) sets this; the story never does */
  readonly free: boolean = false;
  /** the district the hero is over (lib/skyline-districts.ts): the HUD names it on the way in */
  district: DistrictId = 'bay';
  pose: Pose = 'stand'; stageT = 0; stats: Stats = { rings: 0, drones: 0, hits: 0, kos: 0, misses: 0, time: 0 }; full = true;
  protected ids = 1; private last: Input = NONE; private prevFire = false; private prevSwap = false;
  // ---- the suit (lib/skyline-suits.ts): nothing here runs unless an upgrade is worn, so a plain run is the same tick for tick
  suit: SuitSave | null = null; thrust = 0; armour = 0; cells = 0; verbs: VerbId[] = [];
  /** the power bar the four verbs draw on, and how long since one last drew on it */
  power = 0; powerMax = 0; idle = 0;
  shieldOn = false; tow: Tow | null = null; rockets: Rocket[] = []; podCd = 0; podT = 0; dashT = 0; dashCd = 0; dashDir: [number, number, number] = [0, 0, -1];
  private prevPods = false; private prevDash = false; private shieldBlock = 0;

  constructor(o: Opts = {}) {
    this.seed = o.seed ?? 1; this.assist = o.assist !== false; this.r = rng(this.seed * 7919 + 13); this.who = o.who ?? 'dora';
    this.maxHp = this.assist ? HP.assist : HP.strict; this.hp = this.maxHp; this.wear(o.suit ?? null);
    const m = padById('merlion'); this.hero = { x: m.x, y: m.y, z: m.z, yaw: -Math.PI / 2, vx: 0, vy: 0, vz: 0, state: 'stand', t: 0, pad: 'merlion', padFrom: null, left: null };
    const s = clamp(Math.floor(o.stage ?? 0), 0, STAGES.length - 1); this.stage = s;
    if (s > 0) { const r = o.run; this.full = !!r?.full; if (r) this.stats = { rings: r.rings, drones: r.drones, hits: r.hits, kos: r.kos, misses: r.misses, time: r.time }; }
    if (s > 0) { this.active = false; const [x, y, z, yaw] = STAGES[s].start; Object.assign(this.hero, { x: x - 18 * Math.sin(yaw + Math.PI), y, z: z - 18 * Math.cos(yaw + Math.PI), yaw, state: 'fly', pad: null }); }
    else this.begin(0, false);
  }
  /** put the suit on (or a new one after the Workshop): its stat tiers, its verbs, the energy cells and the power bar */
  wear(s: SuitSave | null) {
    this.suit = s; const was = this.maxHp; this.thrust = worn(s, 'thrusters'); this.armour = worn(s, 'armour'); this.cells = worn(s, 'cells');
    this.verbs = VERB_ORDER.filter((v) => worn(s, v) > 0);
    this.maxHp = (this.assist ? HP.assist : HP.strict) + ARMOUR_HP[this.armour]; if (this.maxHp !== was) this.hp = Math.max(1, Math.min(this.maxHp, this.hp + this.maxHp - was));
    this.powerMax = this.verbs.length ? POWER_MAX[this.cells] : 0; this.power = Math.min(this.power || this.powerMax, this.powerMax);
    if (!this.verbs.includes('shield')) this.shieldOn = false; if (!this.verbs.includes('tractor')) this.tow = null;
  }
  has(v: VerbId) { return this.verbs.includes(v); }
  get ringR() { return this.assist ? RING_R.assist : RING_R.strict; }
  get catchR() { return this.assist ? 6.5 : 4.5; }
  get stageDef() { return STAGES[this.stage]; }
  get over() { return this.won; }

  /** start stage n where the hero is (from its beacon), or put the hero at its start (a retry) */
  begin(n: number, place: boolean) {
    this.stage = n; this.resetStage();
    if (place) { const [x, y, z, yaw] = STAGES[n].start; Object.assign(this.hero, { x, y, z, yaw, vx: 0, vy: 0, vz: 0, state: n === 0 ? 'stand' : 'fly', t: 0, pad: n === 0 ? 'merlion' : null, padFrom: null, left: null }); }
    if (n === 0) this.rings = 0;
    if (n === 1) this.landed = [];
    if (n === 2) { this.stolen = 0; this.spawned = 0; this.downed = 0; }
    if (n === 3) this.worker = { x: CRANE.tip[0], y: CRANE.tip[1] - 6, z: CRANE.tip[2], state: 'hang', t: 0 };
    if (n === 4) { const max = this.assist ? 18 : 32; this.boss = { hp: max, max, phase: 0, state: 'rise', t: 0, attack: 'slam', tx: 0, tz: 0, ty: 0, face: 0, cd: 120, n: 0, hurtT: 0, safeT: 0, open: 0 }; }
    // flying into a beacon opens the stage card; behind it the hero turns to face the stage's first goal, so no stage starts looking away
    if (!place && n > 0) { const q = this.goal(), dx = q.x - this.hero.x, dz = q.z - this.hero.z; if (Math.hypot(dx, dz) > 1) this.hero.yaw = Math.atan2(-dx, -dz); }
  }
  /** what every stage starts with, whichever it is: on, nothing in the air, full energy and power (ChapterGame shares it) */
  protected resetStage() {
    this.active = true; this.failed = ''; this.failT = 0; this.stageT = 0; this.drones = []; this.shots = []; this.worker = null; this.carrying = false; this.boss = null; this.beam = 0; this.hold = 0; this.charged = false;
    this.hp = this.maxHp; this.invuln = 0;
    if (this.verbs.length) { this.power = this.powerMax; this.shieldOn = false; this.tow = null; this.rockets = []; this.dashT = 0; }
  }
  /** a retry puts the hero back at the stage's start; after a knock-out they shake it off first */
  retry() { const ko = this.hero.state === 'ko'; this.begin(this.stage, true); if (ko) { this.hero.state = 'recover'; this.hero.t = 0; } }
  /** the stolen-satay limit in stage 3 */
  get satayLimit() { return this.assist ? 5 : 4; }
  get droneCount() { return this.assist ? 7 : 9; }

  /** the one thing to do next: where it is and what to say */
  goal(): Goal {
    const h = this.hero;
    if (this.won) return { x: h.x, y: h.y, z: h.z, label: 'Marina Bay is safe!', kind: 'none' };
    if (!this.active) { const [x, y, z] = this.stageDef.beacon; return { x, y, z, label: `Fly into the beacon to start Stage ${this.stage + 1}: ${this.stageDef.name}`, kind: 'beacon' }; }
    if (this.stage === 0) { if (h.state === 'stand') { const [x, y, z] = RINGS[0]; return { x, y, z, label: 'Press Space to take off', kind: 'ring' }; } const [x, y, z] = RINGS[this.rings]; return { x, y, z, label: `Fly through ring ${this.rings + 1} of ${RINGS.length}`, kind: 'ring' }; }
    if (this.stage === 1) {
      const p = padById(LAND_ORDER[this.landed.length]);
      if (h.state === 'stand' && h.pad === p.id) return { x: p.x, y: p.y, z: p.z, label: 'Landed!', kind: 'pad' };
      const over = this.padUnder(); if (over && over.id === p.id) return { x: p.x, y: p.y, z: p.z, label: `Hold C to land on the ${p.name} pad`, kind: 'pad' };
      if (h.state === 'stand') { const q = padById(LAND_ORDER[this.landed.length]); return { x: q.x, y: q.y, z: q.z, label: `Space to take off, then fly to the ${q.name} pad`, kind: 'pad' }; }
      return { x: p.x, y: p.y, z: p.z, label: `Fly over the ${p.name} pad (${this.landed.length + 1} of 3)`, kind: 'pad' };
    }
    if (this.stage === 2) {
      const d = this.nearestDrone(); const left = this.droneCount - this.downed - this.stolen;
      if (d) return { x: d.x, y: d.y, z: d.z, label: `Blast the drones: J or click (${left} left)`, kind: 'drone' };
      return { x: (GLUTTONS.x0 + GLUTTONS.x1) / 2, y: 10, z: (GLUTTONS.z0 + GLUTTONS.z1) / 2, label: 'Guard Gluttons Bay: more drones coming', kind: 'drone' };
    }
    if (this.stage === 3) {
      const w = this.worker!;
      if (this.carrying) { const p = this.nearestPad(); const over = this.padUnder(); return { x: p.x, y: p.y, z: p.z, label: over ? 'Hold C to land and drop the worker off' : `Carry the worker to a pad: ${p.name} is nearest`, kind: 'pad' }; }
      if (w.state === 'hang') return { x: w.x, y: w.y, z: w.z, label: 'A worker is slipping! Fly under the crane hook', kind: 'worker' };
      if (w.state === 'splash') return { x: w.x, y: w.y, z: w.z, label: 'Missed! The crane is lifting them back up: try again', kind: 'worker' };
      return { x: w.x, y: w.y, z: w.z, label: 'Catch the falling worker: get into their column of light!', kind: 'worker' };
    }
    const b = this.boss!;
    if (b.state === 'defeat') return { x: BOSS.x, y: BOSS.cab, z: BOSS.z, label: 'The crane-mech is going down!', kind: 'none' };
    if (b.state === 'windup' && b.attack !== 'launch') { const inside = this.inDanger; return { x: BOSS.x, y: BOSS.cab, z: BOSS.z, label: b.attack === 'slam' ? (inside ? 'Red column! You are in it: fly sideways (A or D)' : 'Red column: you are clear, stay out of it') : (inside ? 'Red band! You are in it: go up (Space) or down (C)' : 'Red band: you are clear, stay out of it'), kind: 'boss' }; }
    const dr = this.nearestDrone(); if (dr && b.phase > 0) return { x: dr.x, y: dr.y, z: dr.z, label: 'Drones! Blast them before they hit you', kind: 'drone' };
    if (b.state === 'rise' || b.state === 'hurt') return { x: BOSS.x, y: BOSS.cab, z: BOSS.z, label: b.state === 'rise' ? 'The crane-mech is rising out of the bay!' : 'It\'s angry! Get ready to dodge', kind: 'boss' };
    if (!this.bossOpen) return { x: BOSS.x, y: BOSS.cab, z: BOSS.z, label: 'Its cab is shut: dodge its attack, then it opens', kind: 'boss' };
    return { x: BOSS.x, y: BOSS.cab, z: BOSS.z, label: `The cab is open! Blast it: J, or hold J for a beam (phase ${b.phase + 1} of 3)`, kind: 'boss' };
  }
  /** the pads this mode can land on (Free Flight adds rooftops), and one of them by id */
  get pads(): Pad[] { return PADS; }
  padOf(id: string): Pad { return this.pads.find((p) => p.id === id)!; }
  /** the solids the hero bumps into (Free Flight adds hawker stalls) */
  get solids(): Shape[] { return SOLIDS; }
  nearestPad(): Pad { const h = this.hero; let best = this.pads[0], bd = Infinity; for (const p of this.pads) { const d = Math.hypot(p.x - h.x, p.y - h.y, p.z - h.z); if (d < bd) { bd = d; best = p; } } return best; }
  /** the pad under the hero that pressing down would land on */
  padUnder(): Pad | null { const h = this.hero; let best: Pad | null = null, bd = Infinity; for (const p of this.pads) { const up = h.y - p.y, d = Math.hypot(p.x - h.x, p.z - h.z); if (p.id !== h.left && d <= this.landReach(p) && up >= -0.5 && up <= 14 && d < bd) { bd = d; best = p; } } return best; }
  padReach(p: Pad) { return p.r + (this.assist ? 2 : 0); }
  /** how far from a pad's middle C still lands on it: past its edge by a few metres (5 with help on, 3 off), then the hero glides in */
  landReach(p: Pad) { return this.padReach(p) + (this.funnels(p) ? (this.assist ? LAND_FUNNEL.assist : LAND_FUNNEL.strict) : 0); }
  /** in the landing stage only the pad asked for gets the wider reach: a pad already landed on (the SkyPark, just after it)
   * must not catch a hero setting off for the next one */
  funnels(p: Pad) { return this.free || this.stage !== 1 || !this.active || this.won || p.id === LAND_ORDER[this.landed.length]; }
  nearestDrone(): Drone | null { const h = this.hero; let best: Drone | null = null, bd = Infinity; for (const d of this.drones) { if (d.state === 'defeat') continue; const q = Math.hypot(d.x - h.x, d.y - h.y, d.z - h.z); if (q < bd) { bd = q; best = d; } } return best; }

  step(inp: Input): Ev[] {
    const ev: Ev[] = []; this.t++; this.stats.time++; this.last = inp; const h = this.hero;
    if (this.won) { this.pose = 'cheer'; h.t++; this.tickShots(ev); return ev; }
    if (this.failed) { this.failT++; this.pose = 'ko'; return ev; }
    this.stageT++; if (this.cd > 0) this.cd--; if (this.swapCd > 0) this.swapCd--; if (this.invuln > 0) this.invuln--; if (this.blastT > 0) this.blastT--;
    // switching heroes: Tab, any time the hero is not knocked out
    const swap = inp.swap && !this.prevSwap; this.prevSwap = inp.swap;
    if (swap && this.swapCd === 0 && h.state !== 'ko' && h.state !== 'land' && h.state !== 'takeoff') { this.who = this.who === 'dora' ? 'enzo' : 'dora'; this.swapCd = SWITCH_CD; ev.push({ k: 'switch', who: this.who }); if (h.state !== 'stand') { h.state = 'switch'; h.t = 0; } }
    if (this.verbs.length) this.powers(inp, ev);
    this.moveHero(inp, ev);
    this.fire(inp, ev);
    this.tickShots(ev);
    if (this.rockets.length) this.tickRockets(ev);
    this.tickMode(ev);
    const dn = this.whereIs(h.x, h.z); if (dn !== this.district) { this.district = dn; ev.push({ k: 'district', id: dn, name: districtById(dn).name }); }
    this.pose = this.poseOf(inp);
    return ev;
  }
  /** the district a point is in, for the HUD's banner (a chapter also knows its own district before it is ready) */
  protected whereIs(x: number, z: number): DistrictId { return districtAt(x, z); }
  /** what the mode does each tick after the hero has moved and fired: the story's beacon and stages */
  protected tickMode(ev: Ev[]) {
    const h = this.hero;
    if (!this.active) { const [x, y, z] = this.stageDef.beacon; if (Math.hypot(h.x - x, h.y + BODY_Y - y, h.z - z) < 8) { this.begin(this.stage, false); ev.push({ k: 'stage', n: this.stage }); } }
    else if (this.stage === 0) this.tickRings(ev);
    else if (this.stage === 2) this.tickRaid(ev);
    else if (this.stage === 3) this.tickRescue(ev);
    else if (this.stage === 4) this.tickBoss(ev);
  }
  /** a knock-out has played out: the story fails the stage */
  protected knockedOut(ev: Ev[]) { this.failed = this.stage === 4 ? 'The crane-mech knocked you out of the sky.' : 'Knocked out.'; ev.push({ k: 'fail', why: this.failed }); }

  protected moveHero(inp: Input, ev: Ev[]) {
    const h = this.hero; h.t++;
    // turning is always the player's: keys or mouse, never anything else
    if (h.state !== 'ko') h.yaw = wrap(h.yaw - inp.turn * TURN * DT - inp.look);
    h.vx = h.vy = h.vz = 0;
    if (h.state === 'ko') { if (h.t >= KO_T) this.knockedOut(ev); return; }
    if (h.state === 'hurt') { const [fx, fz] = fwdOf(h.yaw); h.x -= fx * 8 * DT; h.z -= fz * 8 * DT; this.collide(ev); if (h.t >= HURT_T) { h.state = 'fly'; h.t = 0; } return; }
    if (h.state === 'recover') { if (h.t >= 26) { h.state = 'fly'; h.t = 0; } return; }
    if (h.state === 'switch' && h.t >= SWITCH_T) { h.state = 'fly'; h.t = 0; }
    if (h.state === 'stand') {
      const pad = h.pad ? this.padOf(h.pad) : null; if (pad) { h.x = clamp(h.x, pad.x - pad.r, pad.x + pad.r); h.y = pad.y; }
      if (inp.up || inp.mx || inp.sx) { h.state = 'takeoff'; h.t = 0; h.left = h.pad; h.pad = null; ev.push({ k: 'takeoff' }); }
      return;
    }
    if (h.state === 'takeoff') { h.vy = 7; h.y += h.vy * DT; if (h.t >= TAKEOFF_T) { h.state = 'fly'; h.t = 0; } return; }
    if (h.state === 'land') {
      // settle onto the pad: glide in to near where you came from (at most a third of the way out from its middle), staying
      // above the roof until over the pad, and down; then a squash
      const p = this.padOf(h.pad!), [sx, sz] = h.padFrom!, k = Math.min(1, h.t / LAND_T), ox = sx - p.x, oz = sz - p.z, o = Math.hypot(ox, oz), f = o > p.r * 0.3 ? (p.r * 0.3) / o : 1, tx = p.x + ox * f, tz = p.z + oz * f;
      const dx = tx - h.x, dz = tz - h.z, L = Math.hypot(dx, dz);
      if (L > 0.01 || h.y > p.y + 0.01) {
        const step = Math.min(L, LAND_GLIDE * DT); if (L > 0.01) { h.x += (dx / L) * step; h.z += (dz / L) * step; }
        const floor = L - step > p.r * 0.8 ? p.y + 0.6 : p.y, dy = h.y < floor ? Math.min(floor - h.y, 8 * DT) : -Math.min(h.y - floor, 16 * DT);
        h.vx = (dx / (L || 1)) * step / DT; h.vz = (dz / (L || 1)) * step / DT; h.vy = dy / DT; h.y += dy; h.t = 0; return;
      }
      h.y = p.y; h.vx = h.vy = h.vz = 0; if (k >= 1) { h.state = 'stand'; h.t = 0; this.onLanded(p, ev); } return;
    }
    // a sonic dash: a fixed hop along its direction, then a dead stop (no momentum, as all flight)
    if (this.dashT > 0) { this.dashT--; const k = VERBS.dash.dist / VERBS.dash.ticks, [dx, dy, dz] = this.dashDir; h.vx = dx * k * TPS; h.vy = dy * k * TPS; h.vz = dz * k * TPS; h.x += dx * k; h.y += dy * k; h.z += dz * k; this.collide(ev); this.dashStun(ev); if (!this.dashT) { h.vx = h.vy = h.vz = 0; } return; }
    // flying: velocity straight from the keys
    const [fx, fz] = fwdOf(h.yaw), [rx, rz] = rightOf(h.yaw); let mx = inp.mx, sx = inp.sx; const n = Math.hypot(mx, sx); if (n > 1) { mx /= n; sx /= n; }
    const boost = inp.boost && (n > 0 || inp.up || inp.down) ? BOOST[this.who] : 1, sp = SPEED * boost * (this.carrying ? 0.85 : 1) * (this.thrust ? SPEED_MUL[this.thrust] : 1) * this.load;
    h.vx = (fx * mx + rx * sx) * sp; h.vz = (fz * mx + rz * sx) * sp; h.vy = ((inp.up ? 1 : 0) - (inp.down ? 1 : 0)) * CLIMB * (boost > 1 ? 1.4 : 1) * (this.thrust ? SPEED_MUL[this.thrust] : 1);
    this.softEdge();
    // the pad just left can't catch the hero again until they have flown off it (pressing C to head down to the next one must not re-land)
    if (h.left) { const q = this.padOf(h.left); if (Math.hypot(q.x - h.x, q.z - h.z) > this.landReach(q) + 0.5) h.left = null; }
    // pressing down over a pad lands on it
    if (inp.down && !inp.up) { const p = this.padUnder(); if (p) { h.state = 'land'; h.t = 0; h.pad = p.id; h.padFrom = [h.x, h.z]; h.vx = h.vz = 0; return; } }
    h.x += h.vx * DT; h.y += h.vy * DT; h.z += h.vz * DT;
    this.collide(ev);
  }
  protected collide(ev: Ev[]) {
    const h = this.hero, c = { x: h.x, y: h.y + BODY_Y, z: h.z }; let hit = false;
    const S = solidsNear(this.solids, c.x, c.z, BODY_R + 8); for (let pass = 0; pass < 2; pass++) for (const s of S) if (pushOut(c, s, BODY_R)) hit = true;
    if (this.boss && this.boss.state !== 'defeat') { const s: Shape = { k: 'cap', a: [BOSS.x, 0, BOSS.z], b: [BOSS.x, BOSS.cab + 4, BOSS.z], r: BOSS.r }; if (pushOut(c, s, BODY_R)) hit = true; }
    // the backstop: only a dash pointed straight out gets this far past the soft edge
    const e = edgeOf(c.x, c.z, this.region); if (e.d > EDGE.back) { c.x += e.n[0] * (e.d - EDGE.back); c.z += e.n[1] * (e.d - EDGE.back); }
    h.x = c.x; h.z = c.z; h.y = clamp(c.y - BODY_Y, FLOOR, CEIL);
    if (hit && this.t % 20 === 0) ev.push({ k: 'bump' });
  }
  /** where a hero may fly (lib/skyline-world.ts): the old world plus whatever is ready */
  get region(): Bounds[] { return REGION; }
  /** the soft edge, on the key velocity just set: past the line, the part of it heading further out fades to nothing at
   * EDGE.stop, and with no key pushing out the hero drifts back in (a nudge on position, like the landing glide: no inertia,
   * and nothing turns the hero) */
  private softEdge() {
    const h = this.hero, e = edgeOf(h.x, h.z, this.region); if (e.d <= 0) return;
    const [nx, nz] = e.n, out = -(h.vx * nx + h.vz * nz);
    if (out > 0) { const k = Math.max(0, 1 - e.d / EDGE.stop); h.vx += nx * out * (1 - k); h.vz += nz * out * (1 - k); return; }
    // already heading in: the keys bring them back at full speed, with nothing added
    if (out < -1e-9) return;
    const back = Math.min(e.d, EDGE.drift * Math.min(1, (e.d + EDGE.slack) / EDGE.ramp) * DT); h.x += nx * back; h.z += nz * back;
  }
  /** the goal line's warning near the edge of the flyable world ("Open sea ahead: turn back"), or null: the page shows it
   * over the goal line, the scene thickens the fog */
  get edgeWarn(): string | null { return edgeWarning(this.hero.x, this.hero.z, this.region); }
  protected onLanded(p: Pad, ev: Ev[]) {
    ev.push({ k: 'land', pad: p.id });
    if (!this.active) return;
    if (this.stage === 1 && LAND_ORDER[this.landed.length] === p.id) { this.landed.push(p.id); if (this.landed.length === LAND_ORDER.length) this.clear(ev); }
    if (this.stage === 3 && this.carrying) { this.carrying = false; this.worker!.state = 'safe'; ev.push({ k: 'deliver', pad: p.id }); this.clear(ev); }
  }
  protected clear(ev: Ev[]) {
    ev.push({ k: 'clear', n: this.stage });
    if (this.stage === STAGES.length - 1) { this.won = true; this.hero.state = 'cheer'; this.hero.t = 0; ev.push({ k: 'win' }); return; }
    this.stage++; this.active = false; this.drones = this.drones.filter((d) => d.state === 'defeat');
  }

  // ---- the suit's powers ----
  /** speed while towing (Free Flight's heavy crate slows the hero) */
  protected get load() { return 1; }
  private powers(inp: Input, ev: Ev[]) {
    const h = this.hero, can = h.state === 'fly' || h.state === 'switch' || h.state === 'hurt', used = this.shieldOn || !!this.tow;
    if (this.podCd > 0) this.podCd--; if (this.podT > 0) this.podT--; if (this.dashCd > 0) this.dashCd--; if (this.shieldBlock > 0) this.shieldBlock--;
    // the power bar refills once nothing has drawn on it for a moment
    if (used) this.idle = 0; else if (++this.idle > REFILL_WAIT) this.power = Math.min(this.powerMax, this.power + POWER_REFILL[this.cells] * DT);
    // the bubble shield: held up while K is down and there is power; at empty it pops and needs some charge back first
    if (this.has('shield')) {
      const S = VERBS.shield, want = !!inp.shield && (can || h.state === 'takeoff');
      if (want && !this.shieldOn) { if (this.power >= S.minStart) { this.shieldOn = true; ev.push({ k: 'shield', on: true }); } else if (!this.prevShield) ev.push({ k: 'nopower', verb: 'shield' }); }
      else if (!want && this.shieldOn) { this.shieldOn = false; ev.push({ k: 'shield', on: false }); }
      if (this.shieldOn) { this.power -= S.drain * DT; if (this.power <= 0) { this.power = 0; this.shieldOn = false; ev.push({ k: 'shield', on: false, pop: true }); } }
      this.prevShield = !!inp.shield;
    }
    // the tractor beam: held on the target in front while I is down
    if (this.has('tractor')) {
      const T = VERBS.tractor;
      if (!inp.tractor || !can || this.power <= 0 || this.dashT > 0) { if (inp.tractor && !this.prevTractor && this.power <= 0) ev.push({ k: 'nopower', verb: 'tractor' }); this.release(); }
      else {
        if (!this.tow) { const t = this.towTarget(); if (t) { this.tow = t; ev.push({ k: 'tow', what: t.k }); } }
        if (this.tow) { this.power = Math.max(0, this.power - T.drain * DT); if (!this.reel(this.tow, ev)) this.release(); }
      }
      this.prevTractor = !!inp.tractor;
    }
    // the rocket pods: a tap fires a volley at up to four targets
    const pods = !!inp.pods && !this.prevPods; this.prevPods = !!inp.pods;
    if (pods && this.has('pods') && can && !this.carrying) { if (this.podCd > 0) { /* still reloading */ } else if (this.power < VERBS.pods.cost) ev.push({ k: 'nopower', verb: 'pods' }); else this.volley(ev); }
    // the sonic dash: a tap hops the hero along the keys held (forward if none)
    const dash = !!inp.dash && !this.prevDash; this.prevDash = !!inp.dash;
    if (dash && this.has('dash') && (h.state === 'fly' || h.state === 'switch') && this.dashT === 0) {
      if (this.dashCd > 0) { /* cooling down */ } else if (this.power < VERBS.dash.cost) ev.push({ k: 'nopower', verb: 'dash' });
      else {
        const [fx, fz] = fwdOf(h.yaw), [rx, rz] = rightOf(h.yaw); let mx = inp.mx, sx = inp.sx, vy = (inp.up ? 1 : 0) - (inp.down ? 1 : 0); if (!mx && !sx && !vy) mx = 1;
        let dx = fx * mx + rx * sx, dz = fz * mx + rz * sx; const L = Math.hypot(dx, vy, dz); dx /= L; dz /= L; vy /= L;
        this.dashDir = [dx, vy, dz]; this.dashT = VERBS.dash.ticks; this.dashCd = VERBS.dash.cooldown; this.power -= VERBS.dash.cost; this.idle = 0; this.hold = 0; this.charged = false; ev.push({ k: 'dash' });
      }
    }
  }
  private prevShield = false; private prevTractor = false;
  /** every drone the dash passes close to is stunned */
  private dashStun(ev: Ev[]) {
    const h = this.hero; for (const d of this.drones) if (d.state !== 'defeat' && !d.stun && Math.hypot(d.x - h.x, d.y - h.y - BODY_Y, d.z - h.z) < VERBS.dash.stunR) { d.stun = VERBS.dash.stunT; this.onStun(d, ev); }
  }
  protected onStun(d: Drone, ev: Ev[]) { ev.push({ k: 'stun', x: d.x, y: d.y, z: d.z }); }
  /** is a point in the beam's cone in front, and in range */
  protected inCone(x: number, y: number, z: number, cone: number, range: number) {
    const h = this.hero, [fx, fz] = fwdOf(h.yaw), dx = x - h.x, dy = y - (h.y + BODY_Y), dz = z - h.z, flat = Math.hypot(dx, dz), d = Math.hypot(flat, dy);
    if (d > range || d < 0.5) return -1; const yaw = Math.acos(clamp((dx * fx + dz * fz) / Math.max(flat, 1e-6), -1, 1)); if (flat > 3 && yaw > cone) return -1; if (Math.atan2(Math.abs(dy), flat) > 1.1) return -1;
    return yaw * 40 + d;
  }
  /** what the tractor beam takes hold of: the drone nearest the middle of the view (Free Flight adds its items) */
  protected towTarget(): Tow | null {
    const T = VERBS.tractor, cone = T.cone + (this.assist ? 0.25 : 0); let best: Tow | null = null, bs = Infinity;
    for (const d of this.drones) { if (d.state === 'defeat' || d.shell) continue; const s = this.inCone(d.x, d.y, d.z, cone, T.range); if (s >= 0 && s < bs) { bs = s; best = { k: 'drone', id: d.id }; } }
    return best;
  }
  /** one tick of reeling in; false when the target is gone or out of reach */
  protected reel(t: Tow, ev: Ev[]): boolean {
    if (t.k !== 'drone') return false; const h = this.hero, d = this.drones.find((q) => q.id === t.id); if (!d || d.state === 'defeat') return false;
    const dx = h.x - d.x, dy = h.y + BODY_Y - d.y, dz = h.z - d.z, L = Math.hypot(dx, dy, dz); if (L > VERBS.tractor.range + 10) return false;
    if (L < 2.6) { this.damageDrone(d, d.hp + 4, ev); ev.push({ k: 'reeled' }); return false; }
    const sp = VERBS.tractor.reel * DT; d.x += dx / L * sp; d.y += dy / L * sp; d.z += dz / L * sp; d.face = Math.atan2(dx, dz); return true;
  }
  protected release() { this.tow = null; }
  /** the rocket volley: one rocket per target (spread over fewer), straight on if nothing is locked */
  private volley(ev: Ev[]) {
    const P = VERBS.pods, h = this.hero, cone = P.cone + (this.assist ? 0.2 : 0), cand: [number, number][] = [];
    for (const d of this.drones) { if (d.state === 'defeat') continue; const s = this.inCone(d.x, d.y, d.z, cone, P.range); if (s >= 0) cand.push([s, d.id]); }
    if (this.boss && this.boss.state !== 'defeat' && this.boss.state !== 'rise') { const s = this.inCone(BOSS.x, BOSS.cab, BOSS.z, cone, P.range + 30); if (s >= 0) cand.push([s, 0]); }
    const locks = cand.sort((a, b) => a[0] - b[0]).slice(0, P.targets).map((c) => c[1]), [fx, fz] = fwdOf(h.yaw), [rx, rz] = rightOf(h.yaw);
    for (let k = 0; k < P.targets; k++) {
      const s = k % 2 ? 1 : -1, up = k < 2 ? 0.9 : 0.6, to = locks.length ? locks[k % locks.length] : null;
      this.rockets.push({ id: this.ids++, x: h.x + rx * s * 0.75 - fx * 0.2, y: h.y + BODY_Y + up, z: h.z + rz * s * 0.75 - fz * 0.2, vx: (fx * 0.6 + rx * s * 0.5) * 20, vy: 12, vz: (fz * 0.6 + rz * s * 0.5) * 20, to, t: -k * 4 });
    }
    this.power -= P.cost; this.idle = 0; this.podCd = P.cooldown; this.podT = 24; ev.push({ k: 'rockets', n: P.targets, locks: locks.length });
  }
  private tickRockets(ev: Ev[]) {
    const SP = 46, TURN_K = 0.16;
    for (const s of this.rockets) {
      s.t++; if (s.t <= 0) { const h = this.hero; s.x = h.x; s.y = h.y + BODY_Y + 0.8; s.z = h.z; continue; }
      const tg = s.to === null ? null : s.to === 0 ? (this.boss && this.boss.state !== 'defeat' ? { x: BOSS.x, y: BOSS.cab, z: BOSS.z, r: BOSS.r - 2.5 } : null) : (() => { const d = this.drones.find((q) => q.id === s.to && q.state !== 'defeat'); return d ? { x: d.x, y: d.y, z: d.z, r: 1.7 } : null; })();
      if (s.t < 8) { s.vx *= 0.92; s.vz *= 0.92; s.vy *= 0.9; }
      else if (tg) { const dx = tg.x - s.x, dy = tg.y - s.y, dz = tg.z - s.z, d = Math.hypot(dx, dy, dz); if (d < tg.r + SP * DT) { s.t = 999; if (s.to === 0) this.damageBoss(VERBS.pods.damage, ev); else { const q = this.drones.find((x) => x.id === s.to); if (q) this.damageDrone(q, VERBS.pods.damage, ev, true); } continue; }
        s.vx += (dx / d * SP - s.vx) * TURN_K; s.vy += (dy / d * SP - s.vy) * TURN_K; s.vz += (dz / d * SP - s.vz) * TURN_K; }
      else { const [fx, fz] = fwdOf(this.hero.yaw); if (s.t < 12) { s.vx += (fx * SP - s.vx) * TURN_K; s.vz += (fz * SP - s.vz) * TURN_K; s.vy *= 0.8; } }
      s.x += s.vx * DT; s.y += s.vy * DT; s.z += s.vz * DT;
      if (!tg && s.t > 8) for (const d of this.drones) if (d.state !== 'defeat' && Math.hypot(d.x - s.x, d.y - s.y, d.z - s.z) < 2) { s.t = 999; this.damageDrone(d, VERBS.pods.damage, ev, true); break; }
      if (s.t < 999 && s.t > 8 && insideSolid(s.x, s.y, s.z, 0.01, this.solids)) s.t = 999;
    }
    this.rockets = this.rockets.filter((s) => s.t < 110);
  }

  /** the blast: a tap fires a homing palm blast at once; holding charges, and letting go when charged fires a beam */
  protected fire(inp: Input, ev: Ev[]) {
    const h = this.hero, can = h.state === 'fly' || h.state === 'switch', press = inp.fire && !this.prevFire; this.prevFire = inp.fire;
    if (this.beam > 0) { this.beam--; return; }
    if (!can || this.carrying) { this.hold = 0; this.charged = false; return; }
    if (press && this.cd === 0) this.blast(ev);
    if (inp.fire) { this.hold++; if (this.hold === CHARGE_T) { this.charged = true; ev.push({ k: 'charged' }); } }
    else { if (this.charged) this.fireBeam(ev); this.hold = 0; this.charged = false; }
  }
  /** targets the aim assist can lock on to, nearest the middle of the view first */
  target(): number | null {
    const h = this.hero, [fx, fz] = fwdOf(h.yaw), cone = (this.assist ? AIM.assist : AIM.strict) + (this.who === 'enzo' ? AIM_ENZO : 0); let best: number | null = null, bs = Infinity;
    const cand: [number, number, number, number][] = this.drones.filter((d) => d.state !== 'defeat').map((d) => [d.id, d.x, d.y, d.z]);
    if (this.boss && this.boss.state !== 'defeat' && this.boss.state !== 'rise') cand.push([0, BOSS.x, BOSS.cab, BOSS.z]);
    // the camera's eye, CAM_BACK behind the hero and CAM_UP above the body
    const ex = h.x - fx * CAM_BACK, ez = h.z - fz * CAM_BACK;
    for (const [id, x, y, z] of cand) {
      const dx = x - h.x, dy = y - (h.y + BODY_Y), dz = z - h.z, flat = Math.hypot(dx, dz), d = Math.hypot(flat, dy); if (d > AIM_RANGE + (id === 0 ? 30 : 0)) continue;
      const yawH = Math.acos(clamp((dx * fx + dz * fz) / Math.max(flat, 1e-6), -1, 1)), cx = x - ex, cz = z - ez, cf = Math.hypot(cx, cz);
      const yawE = Math.acos(clamp((cx * fx + cz * fz) / Math.max(cf, 1e-6), -1, 1)), yaw = Math.min(yawH, yawE);
      if (flat > 3 && yaw > cone) continue; if (d > AIM_NEAR && Math.atan2(Math.abs(dy), flat) > 1.25) continue;
      const s = yaw * 40 + d; if (s < bs) { bs = s; best = id; }
    }
    return best;
  }
  private blast(ev: Ev[]) {
    const h = this.hero, [fx, fz] = fwdOf(h.yaw), to = this.target(); this.cd = BLAST_CD; this.blastT = 14;
    this.shots.push({ id: this.ids++, x: h.x + fx * 1.2, y: h.y + BODY_Y + 0.2, z: h.z + fz * 1.2, vx: fx * BLAST_SPEED, vy: 0, vz: fz * BLAST_SPEED, to, t: 0 }); ev.push({ k: 'blast', to });
  }
  private fireBeam(ev: Ev[]) {
    const h = this.hero; this.beam = BEAM_T; this.cd = BLAST_CD; const to = this.target(); let dx: number, dy: number, dz: number;
    const tp = to === null ? null : to === 0 ? [BOSS.x, BOSS.cab, BOSS.z] : (() => { const d = this.drones.find((q) => q.id === to)!; return [d.x, d.y, d.z]; })();
    if (tp) { dx = tp[0] - h.x; dy = tp[1] - h.y - BODY_Y; dz = tp[2] - h.z; } else { [dx, dz] = fwdOf(h.yaw); dy = 0; }
    const L = Math.hypot(dx, dy, dz); dx /= L; dy /= L; dz /= L; this.beamDir = [dx, dy, dz]; let hits = 0; this.beamHits = [];
    const along = (x: number, y: number, z: number, r: number) => { const px = x - h.x, py = y - h.y - BODY_Y, pz = z - h.z, t = px * dx + py * dy + pz * dz; if (t < 0 || t > BEAM_RANGE) return false; return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) < BEAM_R + r; };
    for (const d of this.drones) if (d.state !== 'defeat' && along(d.x, d.y, d.z, 1.5)) { this.damageDrone(d, 5, ev); hits++; this.beamHits.push(d.id); }
    if (this.boss && along(BOSS.x, BOSS.cab, BOSS.z, BOSS.r - 2)) { this.damageBoss(5, ev); hits++; this.beamHits.push(0); }
    ev.push({ k: 'beam', hits });
  }
  beamDir: [number, number, number] = [0, 0, -1];
  private tickShots(ev: Ev[]) {
    for (const s of this.shots) {
      s.t++; const tg = s.to === null ? null : s.to === 0 ? (this.boss && this.boss.state !== 'defeat' ? { x: BOSS.x, y: BOSS.cab, z: BOSS.z, r: BOSS.r - 2.5 } : null) : (() => { const d = this.drones.find((q) => q.id === s.to && q.state !== 'defeat'); return d ? { x: d.x, y: d.y, z: d.z, r: 1.6 } : null; })();
      if (tg) { const dx = tg.x - s.x, dy = tg.y - s.y, dz = tg.z - s.z, d = Math.hypot(dx, dy, dz); if (d < tg.r + BLAST_SPEED * DT) { s.t = BLAST_LIFE + 1; this.hitTarget(s.to!, s, ev); continue; } s.vx = dx / d * BLAST_SPEED; s.vy = dy / d * BLAST_SPEED; s.vz = dz / d * BLAST_SPEED; }
      s.x += s.vx * DT; s.y += s.vy * DT; s.z += s.vz * DT;
      if (!tg) { for (const d of this.drones) if (d.state !== 'defeat' && Math.hypot(d.x - s.x, d.y - s.y, d.z - s.z) < 2) { s.t = BLAST_LIFE + 1; this.hitTarget(d.id, s, ev); break; } if (s.t < BLAST_LIFE && insideSolid(s.x, s.y, s.z, 0.01, this.solids)) s.t = BLAST_LIFE; }
      // a blast that ends without hitting anything (into a wall, or out of range) says so: a puff and a tick where it ends
      if (s.t === BLAST_LIFE) ev.push({ k: 'miss', x: s.x, y: s.y, z: s.z });
    }
    this.shots = this.shots.filter((s) => s.t < BLAST_LIFE);
  }
  private hitTarget(id: number, s: Shot, ev: Ev[]) {
    if (id === 0) { this.damageBoss(1, ev); return; }
    const d = this.drones.find((q) => q.id === id); if (!d) return; this.damageDrone(d, 1, ev);
    if (this.who === 'enzo') for (const o of this.drones) if (o !== d && o.state !== 'defeat' && Math.hypot(o.x - s.x, o.y - s.y, o.z - s.z) < SPLASH_ENZO) this.damageDrone(o, 1, ev);
  }
  protected damageDrone(d: Drone, n: number, ev: Ev[], rocket = false) {
    if (d.state === 'defeat') return;
    if (d.shell) { ev.push({ k: 'deflect', x: d.x, y: d.y, z: d.z }); return; }
    if (d.armour) { if (!rocket) { ev.push({ k: 'armor', x: d.x, y: d.y, z: d.z }); return; } d.armour = false; ev.push({ k: 'crack', x: d.x, y: d.y, z: d.z }); }
    if (d.stun) n *= 2; d.hp -= n;
    if (d.hp <= 0) { d.prev = d.state; d.state = 'defeat'; d.t = 0; this.stats.drones++; if (!d.boss) this.downed++; ev.push({ k: 'hit', x: d.x, y: d.y, z: d.z, kill: true, boss: false }); }
    else { d.prev = d.state === 'hurt' ? d.prev : d.state; d.state = 'hurt'; d.t = 0; ev.push({ k: 'hit', x: d.x, y: d.y, z: d.z, kill: false, boss: false }); }
  }
  protected damageBoss(n: number, ev: Ev[]) {
    const b = this.boss; if (!b || b.state === 'defeat' || b.state === 'rise' || b.safeT > 0) return;
    if (!this.bossOpen) { ev.push({ k: 'armor' }); return; }
    b.hp = Math.max(0, b.hp - n); b.hurtT = 16; ev.push({ k: 'hit', x: BOSS.x, y: BOSS.cab, z: BOSS.z, kill: b.hp === 0, boss: true });
    if (b.hp === 0) { b.state = 'defeat'; b.t = 0; for (const d of this.drones) if (d.state !== 'defeat') { d.state = 'defeat'; d.t = 0; } return; }
    const ph = b.hp <= b.max / 3 ? 2 : b.hp <= (b.max * 2) / 3 ? 1 : 0;
    if (ph > b.phase) { b.phase = ph; b.state = 'hurt'; b.t = 0; b.safeT = 80; b.cd = 140; b.open = 0; b.n = 0; ev.push({ k: 'phase', n: ph }); }
  }
  hurtHero(ev: Ev[]) {
    const h = this.hero; if (this.invuln > 0 || h.state === 'ko' || h.state === 'stand' || h.state === 'land') return;
    if (this.shieldOn || this.dashT > 0) { if (this.shieldBlock <= 0) { this.shieldBlock = 20; ev.push({ k: 'block' }); } return; }
    this.hp--; this.stats.hits++; this.invuln = INVULN_T; this.hold = 0; this.charged = false; ev.push({ k: 'hurt', hp: this.hp });
    if (this.hp <= 0) { h.state = 'ko'; h.t = 0; this.stats.kos++; ev.push({ k: 'ko' }); if (this.carrying) { this.carrying = false; } } else { h.state = 'hurt'; h.t = 0; }
  }

  private tickRings(ev: Ev[]) {
    const h = this.hero; if (this.rings >= RINGS.length) return; const [x, y, z] = RINGS[this.rings];
    if (Math.hypot(h.x - x, h.y + BODY_Y - y, h.z - z) < this.ringR) { this.rings++; this.stats.rings++; ev.push({ k: 'ring', n: this.rings }); if (this.rings === RINGS.length) this.clear(ev); }
  }
  protected spawnDrone(boss: boolean): Drone {
    const r = this.r;
    if (boss) { const a = r() * Math.PI * 2; return { id: this.ids++, x: BOSS.x + Math.cos(a) * 6, y: BOSS.cab + 4, z: BOSS.z + Math.sin(a) * 6, hp: 2, state: 'windup', t: 0, satay: false, ex: 0, ey: 0, ez: 0, boss: true, face: 0, prev: 'windup' }; }
    const gx = GLUTTONS.x0 + r() * (GLUTTONS.x1 - GLUTTONS.x0), gz = (GLUTTONS.z0 + GLUTTONS.z1) / 2, a = Math.PI * (1.1 + r() * 0.8), far = 95;
    return { id: this.ids++, x: gx, y: GLUTTONS.h + 3 + r() * 2, z: gz, hp: 2, state: 'idle', t: 0, satay: true, ex: gx + Math.cos(a) * far, ey: 26 + r() * 14, ez: gz + Math.sin(a) * far * 0.8, boss: false, face: 0, prev: 'idle' };
  }
  protected tickDrone(d: Drone, ev: Ev[]) {
    d.t++;
    if (d.state === 'defeat') return;
    if (d.state === 'hurt') { if (d.t >= 14) { d.state = d.prev === 'hurt' ? 'move' : d.prev; d.t = 0; } return; }
    if (d.stun) { d.stun--; return; }
    const h = this.hero;
    if (!d.boss) {
      if (d.state === 'idle') { if (d.t >= (this.assist ? 110 : 80)) { d.state = 'move'; d.t = 0; } return; }
      const dx = d.ex - d.x, dy = d.ey - d.y, dz = d.ez - d.z, L = Math.hypot(dx, dy, dz), sp = (this.assist ? 4.2 : 5.5) * DT; d.face = Math.atan2(dx, dz);
      if (L < sp) { d.state = 'defeat'; d.t = 999; this.stolen++; ev.push({ k: 'stolen', left: this.satayLimit - this.stolen }); return; }
      d.x += dx / L * sp; d.y += dy / L * sp; d.z += dz / L * sp; return;
    }
    // the crane-mech's drones: wind up (a shake and a glow), then dash at where the hero was, then drift and go again
    const wind = this.assist ? 70 : 50;
    if (d.state === 'windup') { if (d.t === 1) { d.ex = h.x; d.ey = h.y + BODY_Y; d.ez = h.z; } if (d.t >= wind) { d.state = 'attack'; d.t = 0; } return; }
    if (d.state === 'attack') {
      const dx = d.ex - d.x, dy = d.ey - d.y, dz = d.ez - d.z, L = Math.hypot(dx, dy, dz), sp = (this.assist ? 15 : 19) * DT; d.face = Math.atan2(dx, dz);
      if (Math.hypot(h.x - d.x, h.y + BODY_Y - d.y, h.z - d.z) < (this.assist ? 2.2 : 2.6)) { this.hurtHero(ev); d.state = 'move'; d.t = 0; return; }
      if (L < sp || d.t > 150) { d.state = 'move'; d.t = 0; return; } d.x += dx / L * sp; d.y += dy / L * sp; d.z += dz / L * sp; return;
    }
    if (d.state === 'move' || d.state === 'idle') { const a = d.id * 1.7 + d.t * 0.02, tx = h.x + Math.cos(a) * 14, tz = h.z + Math.sin(a) * 14, ty = h.y + 4; d.x += (tx - d.x) * 0.012; d.y += (ty - d.y) * 0.012; d.z += (tz - d.z) * 0.012; d.face = Math.atan2(h.x - d.x, h.z - d.z); if (d.t >= (this.assist ? 150 : 110)) { d.state = 'windup'; d.t = 0; } }
  }
  private tickRaid(ev: Ev[]) {
    const live = this.drones.filter((d) => d.state !== 'defeat').length, wave = this.assist ? 2 : 3;
    if (this.spawned < this.droneCount && (live === 0 || (this.stageT % 300 === 0 && live < wave + 1)) && this.stageT > 40) {
      for (let k = 0; k < wave && this.spawned < this.droneCount; k++) { this.drones.push(this.spawnDrone(false)); this.spawned++; } ev.push({ k: 'drone' });
    }
    for (const d of this.drones) this.tickDrone(d, ev);
    this.drones = this.drones.filter((d) => d.state !== 'defeat' || d.t < 50);
    if (this.stolen >= this.satayLimit) { this.failed = `The drones got away with ${this.stolen} lots of satay. Gluttons Bay is closed for the night!`; ev.push({ k: 'fail', why: this.failed }); return; }
    if (this.spawned >= this.droneCount && this.drones.every((d) => d.state === 'defeat')) this.clear(ev);
  }
  // The worker's catch (stage 4). First-timers lost the worker out of the picture as they came close and overshot, so it
  // is kinder than the shared catch radius: the worker falls slower (3 m/s with help on, was 4.2; 4.5 off, was 5.5), and
  // being under them counts: a column WORKER_COL.r across, from WORKER_COL.below under them to WORKER_COL.above over them,
  // as well as the usual catch sphere. The scene draws that column as a ring of light under the worker.
  get workerFall() { return this.assist ? 3 : 4.5; }
  get workerCol() { return this.assist ? WORKER_COL.on : WORKER_COL.off; }
  underWorker(): boolean {
    const w = this.worker, h = this.hero; if (!w) return false;
    const c = this.workerCol, up = w.y - (h.y + BODY_Y);
    return Math.hypot(h.x - w.x, h.y + BODY_Y - w.y, h.z - w.z) < this.catchR || (Math.hypot(h.x - w.x, h.z - w.z) < c.r && up < c.below && up > -c.above);
  }
  private tickRescue(ev: Ev[]) {
    const w = this.worker!, h = this.hero; w.t++;
    if (w.state === 'hang') { const near = Math.hypot(h.x - w.x, h.z - w.z) < 26; if ((near && w.t > 60) || w.t > (this.assist ? 900 : 600)) { w.state = 'fall'; w.t = 0; ev.push({ k: 'slip' }); } return; }
    if (w.state === 'fall') {
      w.y -= this.workerFall * DT;
      if (this.underWorker() && h.state !== 'ko') { w.state = 'held'; w.t = 0; this.carrying = true; ev.push({ k: 'catch' }); return; }
      if (w.y <= 0.4) { w.y = 0.4; w.state = 'splash'; w.t = 0; this.stats.misses++; ev.push({ k: 'splash' }); }
      return;
    }
    if (w.state === 'splash') { if (w.t > 90) { w.y = Math.min(CRANE.tip[1] - 6, w.y + 14 * DT); if (w.y >= CRANE.tip[1] - 6) { w.state = 'hang'; w.t = 0; } } return; }
    if (w.state === 'held') { w.x = h.x; w.y = h.y + 0.6; w.z = h.z; if (!this.carrying) { w.state = 'fall'; w.t = 0; } }
  }
  private tickBoss(ev: Ev[]) {
    const b = this.boss!, h = this.hero; b.t++; if (b.hurtT > 0) b.hurtT--; if (b.safeT > 0) b.safeT--; if (b.open > 0 && b.state !== 'attack') b.open--;
    for (const d of this.drones) this.tickDrone(d, ev); this.drones = this.drones.filter((d) => d.state !== 'defeat' || d.t < 50);
    const want = Math.atan2(h.x - BOSS.x, h.z - BOSS.z); b.face += wrap(want - b.face) * (b.state === 'windup' || b.state === 'attack' ? 0.01 : 0.03);
    if (b.state === 'defeat') { if (b.t >= 150) this.clear(ev); return; }
    if (b.state === 'rise') { if (b.t >= 120) { b.state = 'idle'; b.t = 0; } return; }
    if (b.state === 'hurt') { if (b.t >= 50) { b.state = 'idle'; b.t = 0; } return; }
    const wind = this.windT, gap = this.assist ? 150 : 110;
    if (b.state === 'idle' || b.state === 'move') {
      b.cd--; if (b.t % 200 === 100) { b.state = b.state === 'idle' ? 'move' : 'idle'; }
      if (b.cd <= 0) {
        const menu: BossAttack[] = b.phase === 0 ? ['slam'] : b.phase === 1 ? ['launch', 'slam'] : ['sweep', 'launch', 'slam'];
        b.attack = menu[b.n++ % menu.length]; b.state = 'windup'; b.t = 0; b.tx = h.x; b.tz = h.z; b.ty = clamp(h.y + BODY_Y, 4, 70); ev.push({ k: 'windup', a: b.attack });
      }
      return;
    }
    if (b.state === 'windup') { if (b.t >= (b.attack === 'launch' ? 60 : wind)) { b.state = 'attack'; b.t = 0; ev.push({ k: 'strike', a: b.attack }); this.strike(b, ev); } return; }
    if (b.state === 'attack') { if (b.t >= 40) { b.state = 'idle'; b.t = 0; b.cd = gap; b.open = this.assist ? 220 : 120; } }
  }
  /** an attack lands now: the hero is hit if still inside the red shape */
  private strike(b: Boss, ev: Ev[]) {
    if (b.attack === 'slam' || b.attack === 'sweep') { if (this.inRed(b)) this.hurtHero(ev); }
    else { const n = this.assist ? 2 : 3; for (let k = 0; k < n; k++) this.drones.push(this.spawnDrone(true)); }
  }
  get slamR() { return 7; }
  /** how long the slam and the sweep wind up (the red warning shows): 2.5 s with help on, 1.4 s off */
  get windT() { return this.assist ? 150 : 84; }
  /** whether the hero is inside the red column or band the crane-mech is winding up (where its strike would hit) */
  get inDanger() { const b = this.boss; return !!b && b.state === 'windup' && this.inRed(b); }
  private inRed(b: Boss) {
    const h = this.hero;
    if (b.attack === 'slam') return Math.hypot(h.x - b.tx, h.z - b.tz) < this.slamR + BODY_R * 0.5;
    if (b.attack === 'sweep') return Math.abs(h.y + BODY_Y - b.ty) < this.sweepH && Math.hypot(h.x - BOSS.x, h.z - BOSS.z) < 80;
    return false;
  }
  /** the cab opens (glows) while it attacks and for a while after: that is when blasts hurt it */
  get bossOpen() { const b = this.boss; return !!b && (b.state === 'attack' || b.open > 0); }
  get sweepH() { return 3.6; }

  private poseOf(inp: Input): Pose {
    const h = this.hero;
    if (h.state === 'ko') return 'ko'; if (h.state === 'hurt') return 'hurt'; if (h.state === 'recover') return 'recover'; if (h.state === 'switch') return 'switch'; if (h.state === 'cheer') return 'cheer';
    if (h.state === 'land') return 'land'; if (h.state === 'takeoff') return 'takeoff'; if (h.state === 'stand') return 'stand';
    if (this.dashT > 0) return 'dash'; if (this.podT > 0) return 'rockets'; if (this.tow) return 'tractor'; if (this.shieldOn) return 'shield';
    if (this.beam > 0) return 'beam'; if (this.hold >= CHARGE_FROM) return 'charge'; if (this.blastT > 0) return 'blast'; if (this.carrying) return 'carry';
    const moving = inp.mx || inp.sx;
    if (inp.boost && (moving || inp.up || inp.down)) return 'boost';
    if (inp.up && !inp.down) return 'up'; if (inp.down && !inp.up) return 'down';
    if (inp.mx > 0) return 'fly'; if (inp.mx < 0) return 'back'; if (inp.sx < 0) return 'strafeL'; if (inp.sx > 0) return 'strafeR';
    return 'hover';
  }
  /** the last input, for the scene's tilt */
  get input() { return this.last; }
}

// ---- the save: which stage is open, the assist, the hero, sound, and the best clear time ----
export interface Save { v: 1; stage: number; assist: boolean; who: Who; muted: boolean; best: number; clears: number; run: Run | null }
export const freshSave = (): Save => ({ v: 1, stage: 0, assist: true, who: 'dora', muted: false, best: 0, clears: 0, run: null });
export function parseSave(raw: string | null): Save {
  const f = freshSave(); let s: Partial<Save> | null = null; try { s = JSON.parse(raw ?? ''); } catch { /* a bad save */ }
  if (!s || typeof s !== 'object' || s.v !== 1) return f;
  f.stage = clamp(Math.round(Number(s.stage)) || 0, 0, STAGES.length - 1); f.assist = s.assist !== false; f.who = s.who === 'enzo' ? 'enzo' : 'dora'; f.muted = !!s.muted;
  f.best = Math.max(0, Math.round(Number(s.best)) || 0); f.clears = Math.max(0, Math.round(Number(s.clears)) || 0);
  const r = s.run as Partial<Run> | null | undefined, n = (v: unknown) => Math.max(0, Math.round(Number(v)) || 0);
  if (f.stage > 0 && r && typeof r === 'object') f.run = { rings: n(r.rings), drones: n(r.drones), hits: n(r.hits), kos: n(r.kos), misses: n(r.misses), time: n(r.time), full: r.full === true };
  return f;
}
/** what to save after a stage clears or the run ends */
export function record(s: Save, g: SkylineGame): Save {
  const out = { ...s, who: g.who };
  if (g.won) { out.stage = 0; out.clears = s.clears + 1; out.run = null; if (g.full) { const secs = Math.round(g.stats.time / TPS); out.best = s.best ? Math.min(s.best, secs) : secs; } }
  else { out.stage = Math.max(0, Math.min(STAGES.length - 1, g.stage)); out.run = out.stage > 0 ? { ...g.stats, full: g.full } : null; }
  return out;
}
