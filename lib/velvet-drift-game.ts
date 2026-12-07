/**
 * Velvet Drift — Pure deterministic zero-DOM 3D touge drift racing engine.
 * 4 mountain downhill circuits, slip-angle drift physics, Apex Clip bonus,
 * Drift Chain combos, Nitro Surge, Live Ghost recording/playback, and
 * Enzo's Touge Garage persistence (`velvet-drift-v1`).
 */

export const DT = 1 / 60;
export const SAVE_KEY = 'velvet-drift-v1';
export const STARTING_COINS = 80;
export const MAX_UPGRADE_LEVEL = 5;
export const GHOST_SAMPLE_INTERVAL = 0.1;
export const MAX_GHOST_SAMPLES = 700;

export type TrackId =
  | 'andes-pass'
  | 'marina-night'
  | 'bamboo-ridge'
  | 'cloud-summit';

export type LiveryId =
  | 'rose-chinchilla'
  | 'midnight-azure'
  | 'golden-gourd'
  | 'neon-sakura';

export type UpgradeStat = 'tires' | 'turbo' | 'suspension';

export type Medal = 'gold' | 'silver' | 'bronze' | 'none';

export type GamePhase =
  | 'title'
  | 'countdown'
  | 'racing'
  | 'paused'
  | 'finished';

export type SceneryStyle = 'pine' | 'palm' | 'bamboo' | 'alpine';

export interface TrackPalette {
  skyTop: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  roadColor: number;
  roadShoulder: number;
  curbA: number;
  curbB: number;
  stripeColor: number;
  railColor: number;
  mountainColor: number;
  mountainSnowColor: number;
  sunColor: number;
  sunElevation: number;
  sunAzimuth: number;
  ambientColor: number;
  ambientIntensity: number;
  dirLightColor: number;
  dirLightIntensity: number;
  accentColor: number;
  lampColor: number;
  isNight: boolean;
  sceneryStyle: SceneryStyle;
}

export interface TrackSegmentSpec {
  len: number;
  /** Signed curvature in rad/m: > 0 turns RIGHT, < 0 turns LEFT */
  curvature: number;
  /** Vertical slope dy/ds: < 0 is downhill */
  grade: number;
  /** Road banking in radians */
  banking: number;
}

export interface TrackDef {
  id: TrackId;
  name: string;
  subtitle: string;
  difficulty: 'Novice' | 'Club' | 'Pro' | 'Legend';
  length: number;
  roadHalfWidth: number;
  goldTime: number;
  silverTime: number;
  bronzeTime: number;
  baseCoins: number;
  palette: TrackPalette;
  segments: TrackSegmentSpec[];
}

export interface LiveryDef {
  id: LiveryId;
  name: string;
  tagline: string;
  cost: number;
  bodyHex: number;
  stripeHex: number;
  accentHex: number;
  rimHex: number;
  swatchCss: string;
}

export interface UpgradeDef {
  stat: UpgradeStat;
  name: string;
  shortDesc: string;
}

export const UPGRADE_COSTS: readonly number[] = [0, 50, 90, 140, 210];

export const UPGRADE_DEFS: readonly UpgradeDef[] = [
  {
    stat: 'tires',
    name: 'Grip Tires',
    shortDesc: 'Higher cornering bite & cleaner drift exit traction',
  },
  {
    stat: 'turbo',
    name: 'Twin Turbo',
    shortDesc: 'Higher top speed, stronger pull & hotter Nitro Surge',
  },
  {
    stat: 'suspension',
    name: 'Coilover Suspension',
    shortDesc: 'Snappier counter-steer poise & softer guardrail bounce',
  },
];

export const LIVERIES: readonly LiveryDef[] = [
  {
    id: 'rose-chinchilla',
    name: 'Rose Chinchilla',
    tagline: "Dora's signature blush-cream kei racer",
    cost: 0,
    bodyHex: 0xf472b6,
    stripeHex: 0xfff7ed,
    accentHex: 0xfde047,
    rimHex: 0xf8fafc,
    swatchCss: 'linear-gradient(135deg, #f472b6 0%, #fff7ed 55%, #fde047 100%)',
  },
  {
    id: 'midnight-azure',
    name: 'Midnight Azure',
    tagline: "Enzo's Wangan midnight cobalt special",
    cost: 60,
    bodyHex: 0x2563eb,
    stripeHex: 0x38bdf8,
    accentHex: 0xf43f5e,
    rimHex: 0xe2e8f0,
    swatchCss: 'linear-gradient(135deg, #1d4ed8 0%, #38bdf8 60%, #f43f5e 100%)',
  },
  {
    id: 'golden-gourd',
    name: 'Golden Gourd',
    tagline: 'Sunlit championship amber & obsidian trim',
    cost: 90,
    bodyHex: 0xf59e0b,
    stripeHex: 0x1e293b,
    accentHex: 0xfef08a,
    rimHex: 0xfbbf24,
    swatchCss: 'linear-gradient(135deg, #f59e0b 0%, #1e293b 58%, #fef08a 100%)',
  },
  {
    id: 'neon-sakura',
    name: 'Neon Sakura',
    tagline: 'Cyber-touge pearl white with magenta-cyan livery',
    cost: 120,
    bodyHex: 0xf8fafc,
    stripeHex: 0xec4899,
    accentHex: 0x22d3ee,
    rimHex: 0x22d3ee,
    swatchCss: 'linear-gradient(135deg, #f8fafc 0%, #ec4899 55%, #22d3ee 100%)',
  },
];

export const TRACKS: readonly TrackDef[] = [
  {
    id: 'andes-pass',
    name: 'Andes Pass',
    subtitle: 'Golden-hour twilight switchbacks',
    difficulty: 'Novice',
    length: 1480,
    roadHalfWidth: 7.8,
    goldTime: 30.5,
    silverTime: 35.5,
    bronzeTime: 43.0,
    baseCoins: 35,
    palette: {
      skyTop: 0x1b1448,
      skyHorizon: 0xf97316,
      fogColor: 0x7c2d5c,
      fogDensity: 0.0022,
      roadColor: 0x282936,
      roadShoulder: 0x5c3d4a,
      curbA: 0xef4444,
      curbB: 0xf8fafc,
      stripeColor: 0xfacc15,
      railColor: 0xe2e8f0,
      mountainColor: 0x3b2454,
      mountainSnowColor: 0xfdba74,
      sunColor: 0xfde047,
      sunElevation: 0.19,
      sunAzimuth: 0.25,
      ambientColor: 0xffb48a,
      ambientIntensity: 0.9,
      dirLightColor: 0xffd29d,
      dirLightIntensity: 1.55,
      accentColor: 0xf97316,
      lampColor: 0xffb74d,
      isNight: false,
      sceneryStyle: 'pine',
    },
    segments: [
      { len: 140, curvature: 0.0, grade: -0.04, banking: 0.0 },
      { len: 155, curvature: 0.0115, grade: -0.06, banking: 0.06 },
      { len: 115, curvature: 0.0, grade: -0.05, banking: 0.0 },
      { len: 165, curvature: -0.014, grade: -0.07, banking: -0.08 },
      { len: 120, curvature: 0.005, grade: -0.05, banking: 0.03 },
      { len: 150, curvature: 0.0165, grade: -0.08, banking: 0.1 },
      { len: 130, curvature: 0.0, grade: -0.05, banking: 0.0 },
      { len: 160, curvature: -0.0165, grade: -0.07, banking: -0.09 },
      { len: 145, curvature: 0.011, grade: -0.06, banking: 0.05 },
      { len: 200, curvature: 0.0, grade: -0.03, banking: 0.0 },
    ],
  },
  {
    id: 'marina-night',
    name: 'Marina Night',
    subtitle: 'Midnight neon viaduct & cliffside sweepers',
    difficulty: 'Club',
    length: 1680,
    roadHalfWidth: 7.6,
    goldTime: 34.5,
    silverTime: 40.0,
    bronzeTime: 48.0,
    baseCoins: 45,
    palette: {
      skyTop: 0x050818,
      skyHorizon: 0x1e1b4b,
      fogColor: 0x0f172a,
      fogDensity: 0.0025,
      roadColor: 0x1b2030,
      roadShoulder: 0x1e293b,
      curbA: 0x06b6d4,
      curbB: 0xf43f5e,
      stripeColor: 0x38bdf8,
      railColor: 0x94a3b8,
      mountainColor: 0x111834,
      mountainSnowColor: 0x38bdf8,
      sunColor: 0xe0f2fe,
      sunElevation: 0.34,
      sunAzimuth: -0.45,
      ambientColor: 0x60a5fa,
      ambientIntensity: 0.72,
      dirLightColor: 0x93c5fd,
      dirLightIntensity: 1.2,
      accentColor: 0x22d3ee,
      lampColor: 0x38bdf8,
      isNight: true,
      sceneryStyle: 'palm',
    },
    segments: [
      { len: 150, curvature: 0.0, grade: -0.03, banking: 0.0 },
      { len: 160, curvature: -0.013, grade: -0.05, banking: -0.07 },
      { len: 155, curvature: 0.0155, grade: -0.06, banking: 0.08 },
      { len: 130, curvature: 0.0, grade: -0.04, banking: 0.0 },
      { len: 140, curvature: 0.0185, grade: -0.07, banking: 0.11 },
      { len: 145, curvature: -0.0185, grade: -0.07, banking: -0.1 },
      { len: 130, curvature: 0.004, grade: -0.04, banking: 0.02 },
      { len: 165, curvature: -0.0145, grade: -0.06, banking: -0.08 },
      { len: 155, curvature: 0.0175, grade: -0.08, banking: 0.1 },
      { len: 140, curvature: -0.011, grade: -0.05, banking: -0.05 },
      { len: 210, curvature: 0.0, grade: -0.02, banking: 0.0 },
    ],
  },
  {
    id: 'bamboo-ridge',
    name: 'Bamboo Ridge',
    subtitle: 'Moonlit Akina-style rhythmic hairpins',
    difficulty: 'Pro',
    length: 1800,
    roadHalfWidth: 7.3,
    goldTime: 37.5,
    silverTime: 43.5,
    bronzeTime: 52.0,
    baseCoins: 55,
    palette: {
      skyTop: 0x041f1e,
      skyHorizon: 0x115e59,
      fogColor: 0x0d3b38,
      fogDensity: 0.0028,
      roadColor: 0x20272a,
      roadShoulder: 0x1b4332,
      curbA: 0xf43f5e,
      curbB: 0xfef3c7,
      stripeColor: 0xfde047,
      railColor: 0xd1fae5,
      mountainColor: 0x0f2f2b,
      mountainSnowColor: 0x5eead4,
      sunColor: 0xfef9c3,
      sunElevation: 0.42,
      sunAzimuth: 0.52,
      ambientColor: 0x6ee7b7,
      ambientIntensity: 0.78,
      dirLightColor: 0xd1fae5,
      dirLightIntensity: 1.25,
      accentColor: 0x34d399,
      lampColor: 0xfbbf24,
      isNight: true,
      sceneryStyle: 'bamboo',
    },
    segments: [
      { len: 130, curvature: 0.0, grade: -0.05, banking: 0.0 },
      { len: 130, curvature: 0.0175, grade: -0.08, banking: 0.09 },
      { len: 145, curvature: -0.0195, grade: -0.08, banking: -0.1 },
      { len: 120, curvature: 0.0, grade: -0.06, banking: 0.0 },
      { len: 135, curvature: 0.0205, grade: -0.09, banking: 0.11 },
      { len: 145, curvature: -0.016, grade: -0.06, banking: -0.08 },
      { len: 120, curvature: -0.011, grade: -0.08, banking: -0.06 },
      { len: 140, curvature: 0.0195, grade: -0.08, banking: 0.1 },
      { len: 145, curvature: -0.019, grade: -0.08, banking: -0.1 },
      { len: 150, curvature: 0.017, grade: -0.08, banking: 0.09 },
      { len: 150, curvature: -0.012, grade: -0.06, banking: -0.06 },
      { len: 140, curvature: 0.012, grade: -0.06, banking: 0.06 },
      { len: 150, curvature: 0.0, grade: -0.04, banking: 0.0 },
    ],
  },
  {
    id: 'cloud-summit',
    name: 'Cloud Summit',
    subtitle: 'Alpine sunrise above the sea of clouds',
    difficulty: 'Legend',
    length: 1980,
    roadHalfWidth: 7.2,
    goldTime: 41.0,
    silverTime: 47.5,
    bronzeTime: 56.5,
    baseCoins: 70,
    palette: {
      skyTop: 0x1e1b4b,
      skyHorizon: 0xf472b6,
      fogColor: 0x4c1d57,
      fogDensity: 0.0021,
      roadColor: 0x262638,
      roadShoulder: 0x475569,
      curbA: 0xf97316,
      curbB: 0xf8fafc,
      stripeColor: 0xfef08a,
      railColor: 0xf1f5f9,
      mountainColor: 0x312e59,
      mountainSnowColor: 0xfce7f3,
      sunColor: 0xffe4e6,
      sunElevation: 0.16,
      sunAzimuth: -0.22,
      ambientColor: 0xf9a8d4,
      ambientIntensity: 0.88,
      dirLightColor: 0xffedd5,
      dirLightIntensity: 1.5,
      accentColor: 0xf472b6,
      lampColor: 0xfda4af,
      isNight: false,
      sceneryStyle: 'alpine',
    },
    segments: [
      { len: 140, curvature: 0.0, grade: -0.06, banking: 0.0 },
      { len: 145, curvature: -0.0165, grade: -0.09, banking: -0.09 },
      { len: 150, curvature: 0.0205, grade: -0.1, banking: 0.11 },
      { len: 135, curvature: 0.0, grade: -0.07, banking: 0.0 },
      { len: 145, curvature: -0.0215, grade: -0.1, banking: -0.12 },
      { len: 155, curvature: 0.0195, grade: -0.09, banking: 0.1 },
      { len: 140, curvature: -0.011, grade: -0.06, banking: -0.05 },
      { len: 145, curvature: 0.0215, grade: -0.1, banking: 0.12 },
      { len: 155, curvature: -0.0205, grade: -0.09, banking: -0.11 },
      { len: 165, curvature: 0.0165, grade: -0.08, banking: 0.08 },
      { len: 165, curvature: -0.0155, grade: -0.08, banking: -0.08 },
      { len: 165, curvature: 0.015, grade: -0.07, banking: 0.08 },
      { len: 175, curvature: 0.0, grade: -0.04, banking: 0.0 },
    ],
  },
];

export function getTrackDef(id: TrackId): TrackDef {
  return TRACKS.find((t) => t.id === id) ?? TRACKS[0];
}

export function getLiveryDef(id: LiveryId): LiveryDef {
  return LIVERIES.find((l) => l.id === id) ?? LIVERIES[0];
}

export interface SplineSample {
  s: number;
  x: number;
  y: number;
  z: number;
  heading: number;
  pitch: number;
  curvature: number;
  banking: number;
  /** Unit right vector = forward x up = (-cos h, 0, sin h) */
  rightX: number;
  rightZ: number;
  /** Unit forward vector in XZ = (sin h, 0, cos h) */
  fwdX: number;
  fwdZ: number;
}

export interface CompiledTrack {
  def: TrackDef;
  step: number;
  samples: SplineSample[];
}

const compiledTrackCache = new Map<TrackId, CompiledTrack>();

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Evaluates raw piecewise-blended curvature, grade, and banking at arc-length `s`.
 * Uses smooth cosine/Hermite transitions at segment boundaries so corners feel lush and flowing.
 */
function evalSegmentProps(
  segments: TrackSegmentSpec[],
  s: number,
): { curvature: number; grade: number; banking: number } {
  let cursor = 0;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const nextCursor = cursor + seg.len;
    if (s <= nextCursor || i === segments.length - 1) {
      const localS = Math.max(0, Math.min(seg.len, s - cursor));
      const blendDist = Math.min(34, seg.len * 0.35);
      const prev = i > 0 ? segments[i - 1] : seg;
      const next = i < segments.length - 1 ? segments[i + 1] : seg;

      let curvature = seg.curvature;
      let grade = seg.grade;
      let banking = seg.banking;

      if (localS < blendDist && i > 0) {
        const t = smoothstep(0, blendDist, localS);
        const midCurv = (prev.curvature + seg.curvature) * 0.5;
        const midGrade = (prev.grade + seg.grade) * 0.5;
        const midBank = (prev.banking + seg.banking) * 0.5;
        curvature = midCurv + (seg.curvature - midCurv) * t;
        grade = midGrade + (seg.grade - midGrade) * t;
        banking = midBank + (seg.banking - midBank) * t;
      } else if (localS > seg.len - blendDist && i < segments.length - 1) {
        const t = smoothstep(seg.len - blendDist, seg.len, localS);
        const midCurv = (seg.curvature + next.curvature) * 0.5;
        const midGrade = (seg.grade + next.grade) * 0.5;
        const midBank = (seg.banking + next.banking) * 0.5;
        curvature = seg.curvature + (midCurv - seg.curvature) * t;
        grade = seg.grade + (midGrade - seg.grade) * t;
        banking = seg.banking + (midBank - seg.banking) * t;
      }

      return { curvature, grade, banking };
    }
    cursor = nextCursor;
  }
  return { curvature: 0, grade: -0.04, banking: 0 };
}

/**
 * Compiles a track's 3D parametric curve spline deterministically at 2m intervals
 * (extending 160m past the finish line for a graceful rollout).
 */
export function getCompiledTrack(id: TrackId): CompiledTrack {
  const existing = compiledTrackCache.get(id);
  if (existing) return existing;

  const def = getTrackDef(id);
  const step = 2.0;
  const totalLen = def.length + 180;
  const count = Math.ceil(totalLen / step) + 1;
  const samples: SplineSample[] = [];

  let x = 0;
  let y = 160;
  let z = 0;
  let heading = 0;

  for (let i = 0; i < count; i++) {
    const s = i * step;
    const props = evalSegmentProps(def.segments, Math.min(s, def.length));
    const fwdX = Math.sin(heading);
    const fwdZ = Math.cos(heading);
    const rightX = -Math.cos(heading);
    const rightZ = Math.sin(heading);
    const pitch = Math.atan(props.grade);

    samples.push({
      s,
      x,
      y,
      z,
      heading,
      pitch,
      curvature: props.curvature,
      banking: props.banking,
      rightX,
      rightZ,
      fwdX,
      fwdZ,
    });

    // Advance midpoint integration so curvature > 0 turns RIGHT (along +right)
    const halfHeading = heading - props.curvature * step * 0.5;
    x += Math.sin(halfHeading) * step;
    z += Math.cos(halfHeading) * step;
    y += props.grade * step;
    heading -= props.curvature * step;
  }

  const compiled: CompiledTrack = { def, step, samples };
  compiledTrackCache.set(id, compiled);
  return compiled;
}

export function sampleTrackAt(track: CompiledTrack, s: number): SplineSample {
  const maxS = (track.samples.length - 1) * track.step;
  const clamped = Math.max(0, Math.min(maxS, s));
  const fIdx = clamped / track.step;
  const i0 = Math.min(track.samples.length - 2, Math.floor(fIdx));
  const i1 = i0 + 1;
  const t = fIdx - i0;
  const a = track.samples[i0];
  const b = track.samples[i1];

  const heading = a.heading + (b.heading - a.heading) * t;
  return {
    s: clamped,
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
    heading,
    pitch: a.pitch + (b.pitch - a.pitch) * t,
    curvature: a.curvature + (b.curvature - a.curvature) * t,
    banking: a.banking + (b.banking - a.banking) * t,
    fwdX: Math.sin(heading),
    fwdZ: Math.cos(heading),
    rightX: -Math.cos(heading),
    rightZ: Math.sin(heading),
  };
}

export function trackToWorld(
  track: CompiledTrack,
  s: number,
  lateral: number,
  heightOffset = 0,
): { x: number; y: number; z: number; sample: SplineSample } {
  const sample = sampleTrackAt(track, s);
  // Inward-banked touge camber: outside of turn rises, inside dips
  const bankLift = -lateral * Math.sin(sample.banking) * 0.45;
  return {
    x: sample.x + sample.rightX * lateral,
    y: sample.y + bankLift + heightOffset,
    z: sample.z + sample.rightZ * lateral,
    sample,
  };
}

export interface TurnCallout {
  dir: 'left' | 'right';
  severity: 'sweep' | 'sharp' | 'hairpin';
  distance: number;
}

/** Scans ahead along the spline to provide rally/touge corner warnings. */
export function getUpcomingTurn(
  track: CompiledTrack,
  s: number,
): TurnCallout | null {
  let maxAbs = 0;
  let peakCurv = 0;
  let peakDist = 0;

  for (let d = 24; d <= 145; d += 12) {
    const sample = sampleTrackAt(track, s + d);
    const absC = Math.abs(sample.curvature);
    if (absC > maxAbs) {
      maxAbs = absC;
      peakCurv = sample.curvature;
      peakDist = d;
    }
  }

  if (maxAbs < 0.009) return null;
  const dir: 'left' | 'right' = peakCurv > 0 ? 'right' : 'left';
  const severity: TurnCallout['severity'] =
    maxAbs >= 0.02 ? 'hairpin' : maxAbs >= 0.0145 ? 'sharp' : 'sweep';

  return { dir, severity, distance: peakDist };
}

/** [s, lateral, driftAngle] sampled every 0.1s */
export type GhostSample = [number, number, number];

export interface GhostData {
  time: number;
  livery: LiveryId;
  samples: GhostSample[];
}

export interface GhostPose {
  s: number;
  lateral: number;
  driftAngle: number;
  finished: boolean;
}

export function sampleGhostAtTime(
  ghost: GhostData | null,
  time: number,
): GhostPose | null {
  if (!ghost || ghost.samples.length === 0) return null;
  if (time <= 0) {
    const first = ghost.samples[0];
    return {
      s: first[0],
      lateral: first[1],
      driftAngle: first[2],
      finished: false,
    };
  }
  const fIdx = time / GHOST_SAMPLE_INTERVAL;
  const maxIdx = ghost.samples.length - 1;
  if (fIdx >= maxIdx) {
    const last = ghost.samples[maxIdx];
    return {
      s: last[0],
      lateral: last[1],
      driftAngle: last[2],
      finished: true,
    };
  }
  const i0 = Math.floor(fIdx);
  const i1 = i0 + 1;
  const t = fIdx - i0;
  const a = ghost.samples[i0];
  const b = ghost.samples[i1];
  return {
    s: a[0] + (b[0] - a[0]) * t,
    lateral: a[1] + (b[1] - a[1]) * t,
    driftAngle: a[2] + (b[2] - a[2]) * t,
    finished: false,
  };
}

/** Generates a built-in Silver-pace Enzo reference ghost when a track has no personal PB yet. */
export function buildPaceGhost(trackId: TrackId): GhostData {
  const track = getCompiledTrack(trackId);
  const targetTime = track.def.silverTime;
  const samples: GhostSample[] = [];
  const totalSteps = Math.min(
    MAX_GHOST_SAMPLES - 1,
    Math.ceil(targetTime / GHOST_SAMPLE_INTERVAL),
  );

  for (let i = 0; i <= totalSteps; i++) {
    const t = i * GHOST_SAMPLE_INTERVAL;
    const progress = Math.min(1, t / targetTime);
    // Slight launch ramp then steady touge pace
    const ease =
      progress < 0.08
        ? (progress / 0.08) * (progress / 0.08) * 0.08
        : 0.08 + ((progress - 0.08) / 0.92) * 0.92;
    const s = ease * track.def.length;
    const sp = sampleTrackAt(track, s);
    const lat = Math.max(
      -track.def.roadHalfWidth * 0.65,
      Math.min(track.def.roadHalfWidth * 0.65, sp.curvature * 195),
    );
    const driftAngle = Math.max(-0.5, Math.min(0.5, sp.curvature * 22));
    samples.push([
      Math.round(s * 10) / 10,
      Math.round(lat * 100) / 100,
      Math.round(driftAngle * 100) / 100,
    ]);
  }

  return {
    time: targetTime,
    livery: 'midnight-azure',
    samples,
  };
}

export interface GarageUpgrades {
  tires: number;
  turbo: number;
  suspension: number;
}

export interface VelvetDriftSave {
  version: 1;
  coins: number;
  upgrades: GarageUpgrades;
  livery: LiveryId;
  unlockedLiveries: LiveryId[];
  bestTimes: Partial<Record<TrackId, number>>;
  bestDriftScores: Partial<Record<TrackId, number>>;
  medals: Partial<Record<TrackId, Medal>>;
  ghosts: Partial<Record<TrackId, GhostData>>;
}

export function createDefaultSave(): VelvetDriftSave {
  return {
    version: 1,
    coins: STARTING_COINS,
    upgrades: { tires: 1, turbo: 1, suspension: 1 },
    livery: 'rose-chinchilla',
    unlockedLiveries: ['rose-chinchilla'],
    bestTimes: {},
    bestDriftScores: {},
    medals: {},
    ghosts: {},
  };
}

const VALID_TRACK_IDS = new Set<string>(TRACKS.map((t) => t.id));
const VALID_LIVERY_IDS = new Set<string>(LIVERIES.map((l) => l.id));
const VALID_MEDALS = new Set<string>(['gold', 'silver', 'bronze', 'none']);

function clampInt(
  v: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(v)));
}

export function parseSave(raw: string | null | undefined): VelvetDriftSave {
  const def = createDefaultSave();
  if (!raw) return def;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return def;
    const obj = parsed as Record<string, unknown>;

    const coins = clampInt(obj.coins, 0, 999_999, STARTING_COINS);
    const rawUp =
      obj.upgrades && typeof obj.upgrades === 'object'
        ? (obj.upgrades as Record<string, unknown>)
        : {};
    const upgrades: GarageUpgrades = {
      tires: clampInt(rawUp.tires, 1, MAX_UPGRADE_LEVEL, 1),
      turbo: clampInt(rawUp.turbo, 1, MAX_UPGRADE_LEVEL, 1),
      suspension: clampInt(rawUp.suspension, 1, MAX_UPGRADE_LEVEL, 1),
    };

    const unlockedSet = new Set<LiveryId>(['rose-chinchilla']);
    if (Array.isArray(obj.unlockedLiveries)) {
      for (const item of obj.unlockedLiveries) {
        if (typeof item === 'string' && VALID_LIVERY_IDS.has(item)) {
          unlockedSet.add(item as LiveryId);
        }
      }
    }
    const unlockedLiveries = Array.from(unlockedSet);

    const livery: LiveryId =
      typeof obj.livery === 'string' &&
      VALID_LIVERY_IDS.has(obj.livery) &&
      unlockedSet.has(obj.livery as LiveryId)
        ? (obj.livery as LiveryId)
        : 'rose-chinchilla';

    const bestTimes: Partial<Record<TrackId, number>> = {};
    if (obj.bestTimes && typeof obj.bestTimes === 'object') {
      for (const [k, v] of Object.entries(
        obj.bestTimes as Record<string, unknown>,
      )) {
        if (
          VALID_TRACK_IDS.has(k) &&
          typeof v === 'number' &&
          Number.isFinite(v) &&
          v > 5 &&
          v < 600
        ) {
          bestTimes[k as TrackId] = Math.round(v * 1000) / 1000;
        }
      }
    }

    const bestDriftScores: Partial<Record<TrackId, number>> = {};
    if (obj.bestDriftScores && typeof obj.bestDriftScores === 'object') {
      for (const [k, v] of Object.entries(
        obj.bestDriftScores as Record<string, unknown>,
      )) {
        if (
          VALID_TRACK_IDS.has(k) &&
          typeof v === 'number' &&
          Number.isFinite(v) &&
          v >= 0
        ) {
          bestDriftScores[k as TrackId] = Math.floor(v);
        }
      }
    }

    const medals: Partial<Record<TrackId, Medal>> = {};
    if (obj.medals && typeof obj.medals === 'object') {
      for (const [k, v] of Object.entries(
        obj.medals as Record<string, unknown>,
      )) {
        if (
          VALID_TRACK_IDS.has(k) &&
          typeof v === 'string' &&
          VALID_MEDALS.has(v)
        ) {
          medals[k as TrackId] = v as Medal;
        }
      }
    }

    const ghosts: Partial<Record<TrackId, GhostData>> = {};
    if (obj.ghosts && typeof obj.ghosts === 'object') {
      for (const [k, v] of Object.entries(
        obj.ghosts as Record<string, unknown>,
      )) {
        if (!VALID_TRACK_IDS.has(k) || !v || typeof v !== 'object') continue;
        const gObj = v as Record<string, unknown>;
        if (
          typeof gObj.time !== 'number' ||
          !Number.isFinite(gObj.time) ||
          gObj.time <= 5 ||
          !Array.isArray(gObj.samples)
        ) {
          continue;
        }
        const gLivery: LiveryId =
          typeof gObj.livery === 'string' && VALID_LIVERY_IDS.has(gObj.livery)
            ? (gObj.livery as LiveryId)
            : 'rose-chinchilla';
        const cleanSamples: GhostSample[] = [];
        for (
          let i = 0;
          i < Math.min(gObj.samples.length, MAX_GHOST_SAMPLES);
          i++
        ) {
          const sItem = gObj.samples[i];
          if (
            Array.isArray(sItem) &&
            sItem.length >= 3 &&
            typeof sItem[0] === 'number' &&
            typeof sItem[1] === 'number' &&
            typeof sItem[2] === 'number' &&
            Number.isFinite(sItem[0]) &&
            Number.isFinite(sItem[1]) &&
            Number.isFinite(sItem[2])
          ) {
            cleanSamples.push([
              Math.round(sItem[0] * 10) / 10,
              Math.round(sItem[1] * 100) / 100,
              Math.round(sItem[2] * 100) / 100,
            ]);
          }
        }
        if (cleanSamples.length >= 5) {
          ghosts[k as TrackId] = {
            time: Math.round(gObj.time * 1000) / 1000,
            livery: gLivery,
            samples: cleanSamples,
          };
        }
      }
    }

    return {
      version: 1,
      coins,
      upgrades,
      livery,
      unlockedLiveries,
      bestTimes,
      bestDriftScores,
      medals,
      ghosts,
    };
  } catch {
    return def;
  }
}

export function serializeSave(save: VelvetDriftSave): string {
  return JSON.stringify(save);
}

export function getUpgradeCost(currentLevel: number): number | null {
  if (currentLevel >= MAX_UPGRADE_LEVEL) return null;
  return UPGRADE_COSTS[currentLevel] ?? null;
}

export function buyUpgrade(
  save: VelvetDriftSave,
  stat: UpgradeStat,
): { ok: boolean; save: VelvetDriftSave; reason?: string } {
  const cur = save.upgrades[stat];
  const cost = getUpgradeCost(cur);
  if (cost === null) {
    return { ok: false, save, reason: 'Already at max level' };
  }
  if (save.coins < cost) {
    return { ok: false, save, reason: 'Not enough Drift Coins' };
  }
  const next: VelvetDriftSave = {
    ...save,
    coins: save.coins - cost,
    upgrades: {
      ...save.upgrades,
      [stat]: cur + 1,
    },
  };
  return { ok: true, save: next };
}

export function buyOrEquipLivery(
  save: VelvetDriftSave,
  liveryId: LiveryId,
): { ok: boolean; purchased: boolean; save: VelvetDriftSave; reason?: string } {
  const def = getLiveryDef(liveryId);
  if (save.unlockedLiveries.includes(def.id)) {
    return {
      ok: true,
      purchased: false,
      save: { ...save, livery: def.id },
    };
  }
  if (save.coins < def.cost) {
    return {
      ok: false,
      purchased: false,
      save,
      reason: 'Not enough Drift Coins',
    };
  }
  return {
    ok: true,
    purchased: true,
    save: {
      ...save,
      coins: save.coins - def.cost,
      livery: def.id,
      unlockedLiveries: [...save.unlockedLiveries, def.id],
    },
  };
}

export interface CarSpecs {
  maxSpeed: number;
  accel: number;
  brakeForce: number;
  steerRate: number;
  lateralGrip: number;
  driftGrip: number;
  counterSteerAssist: number;
  nitroSpeedBonus: number;
  nitroAccelBonus: number;
  nitroDrainRate: number;
  wallSpeedKeep: number;
}

export function computeCarSpecs(upgrades: GarageUpgrades): CarSpecs {
  const t = Math.max(0, Math.min(4, upgrades.tires - 1));
  const u = Math.max(0, Math.min(4, upgrades.turbo - 1));
  const s = Math.max(0, Math.min(4, upgrades.suspension - 1));

  return {
    maxSpeed: 50.0 + u * 2.4, // 50 m/s (180 km/h) -> 59.6 m/s (215 km/h)
    accel: 25.5 + u * 1.9,
    brakeForce: 34.0 + t * 2.0,
    steerRate: 2.85 + s * 0.16,
    lateralGrip: 11.2 + t * 0.95,
    driftGrip: 5.4 + t * 0.45,
    counterSteerAssist: 3.1 + s * 0.32,
    nitroSpeedBonus: 15.5 + u * 1.4,
    nitroAccelBonus: 20.0 + u * 2.2,
    nitroDrainRate: 35.0 - u * 1.8,
    wallSpeedKeep: 0.84 + s * 0.02,
  };
}

export interface DriftInput {
  accel: boolean;
  brake: boolean;
  steerLeft: boolean;
  steerRight: boolean;
  handbrake: boolean;
  nitro: boolean;
}

export const EMPTY_INPUT: DriftInput = {
  accel: false,
  brake: false,
  steerLeft: false,
  steerRight: false,
  handbrake: false,
  nitro: false,
};

export type DriftEvent =
  | { k: 'countdown'; value: 3 | 2 | 1 | 'GO' }
  | { k: 'checkpoint'; sector: 1 | 2 | 3; time: number }
  | { k: 'apex'; combo: number }
  | { k: 'combo-up'; combo: number }
  | { k: 'nitro-start' }
  | { k: 'wall-hit'; side: -1 | 1; intensity: number }
  | {
      k: 'finish';
      time: number;
      medal: Medal;
      coinsEarned: number;
      isNewBest: boolean;
    };

export interface RunSummary {
  trackId: TrackId;
  finishTime: number;
  driftScore: number;
  apexClips: number;
  maxCombo: number;
  topSpeedKmh: number;
  wallHits: number;
  medal: Medal;
  coinsEarned: number;
  isNewBestTime: boolean;
}

export interface VelvetDriftState {
  phase: GamePhase;
  trackId: TrackId;
  livery: LiveryId;
  upgrades: GarageUpgrades;
  specs: CarSpecs;

  /** Countdown timer before race start (2.4s -> 0) */
  countdownTimer: number;
  lastCountdownTick: number;

  /** Elapsed race time in seconds */
  time: number;
  /** Arc-length distance along track centerline (m) */
  s: number;
  /** Lateral offset from centerline (+ right, - left) in meters */
  lateral: number;
  /** Forward speed along track (m/s) */
  speed: number;
  /** Lateral slip velocity (m/s) */
  vLat: number;
  /** Drift yaw angle in radians (> 0 means nose pointed right / tail left) */
  driftAngle: number;
  /** Smoothed steering [-1..1] */
  steerSmooth: number;

  /** Visual / telemetry gauges */
  speedKmh: number;
  topSpeedKmh: number;
  rpm: number;
  gear: number;
  wheelSpin: number;
  suspensionRoll: number;
  brakeLights: number;

  /** Drift scoring & chaining */
  isDrifting: boolean;
  driftDir: -1 | 0 | 1;
  driftDuration: number;
  driftBankPoints: number;
  driftTotalPoints: number;
  driftCombo: number;
  maxCombo: number;
  driftChainTimer: number;
  apexClipActive: boolean;
  apexClipTimer: number;
  apexClips: number;

  /** Nitro boost */
  nitroCharge: number;
  nitroActive: boolean;

  /** Guardrail feedback */
  wallScrapeTimer: number;
  sparkSide: -1 | 0 | 1;
  wallHits: number;
  cameraShake: number;

  /** Sector checkpoints (25%, 50%, 75%) */
  checkpointsPassed: number;
  sectorSplits: number[];
  bannerText: string | null;
  bannerTimer: number;

  /** Ghost recording & playback */
  recordedGhost: GhostSample[];
  nextGhostSampleTime: number;
  opponentGhost: GhostData | null;
  opponentGhostIsPersonal: boolean;
  ghostPose: GhostPose | null;

  /** Upcoming turn hint */
  upcomingTurn: TurnCallout | null;

  /** Run summary once finished */
  summary: RunSummary | null;

  /** Events emitted on the last step */
  events: DriftEvent[];
}

export function evaluateMedal(track: TrackDef, time: number): Medal {
  if (time <= track.goldTime) return 'gold';
  if (time <= track.silverTime) return 'silver';
  if (time <= track.bronzeTime) return 'bronze';
  return 'none';
}

export function computeCoinsEarned(
  track: TrackDef,
  medal: Medal,
  driftScore: number,
  apexClips: number,
): number {
  const medalBonus =
    medal === 'gold'
      ? 45
      : medal === 'silver'
        ? 25
        : medal === 'bronze'
          ? 12
          : 0;
  const driftBonus = Math.min(60, Math.floor(driftScore / 180));
  const apexBonus = Math.min(24, apexClips * 3);
  return track.baseCoins + medalBonus + driftBonus + apexBonus;
}

export function createGameState(
  trackId: TrackId,
  save: VelvetDriftSave,
  startImmediate = false,
): VelvetDriftState {
  const track = getCompiledTrack(trackId);
  const personalGhost = save.ghosts[trackId] ?? null;
  const opponentGhost = personalGhost ?? buildPaceGhost(trackId);

  return {
    phase: startImmediate ? 'racing' : 'title',
    trackId,
    livery: save.livery,
    upgrades: { ...save.upgrades },
    specs: computeCarSpecs(save.upgrades),
    countdownTimer: startImmediate ? 0 : 2.4,
    lastCountdownTick: startImmediate ? 0 : 4,
    time: 0,
    s: 0,
    lateral: 0,
    speed: 0,
    vLat: 0,
    driftAngle: 0,
    steerSmooth: 0,
    speedKmh: 0,
    topSpeedKmh: 0,
    rpm: 0.14,
    gear: 1,
    wheelSpin: 0,
    suspensionRoll: 0,
    brakeLights: 0,
    isDrifting: false,
    driftDir: 0,
    driftDuration: 0,
    driftBankPoints: 0,
    driftTotalPoints: 0,
    driftCombo: 1,
    maxCombo: 1,
    driftChainTimer: 0,
    apexClipActive: false,
    apexClipTimer: 0,
    apexClips: 0,
    nitroCharge: 35, // Give players a taste of Nitro early!
    nitroActive: false,
    wallScrapeTimer: 0,
    sparkSide: 0,
    wallHits: 0,
    cameraShake: 0,
    checkpointsPassed: 0,
    sectorSplits: [],
    bannerText: null,
    bannerTimer: 0,
    recordedGhost: [[0, 0, 0]],
    nextGhostSampleTime: GHOST_SAMPLE_INTERVAL,
    opponentGhost,
    opponentGhostIsPersonal: personalGhost !== null,
    ghostPose: sampleGhostAtTime(opponentGhost, 0),
    upcomingTurn: getUpcomingTurn(track, 0),
    summary: null,
    events: [],
  };
}

export function startRace(
  state: VelvetDriftState,
  skipCountdown = false,
): void {
  const track = getCompiledTrack(state.trackId);
  state.phase = skipCountdown ? 'racing' : 'countdown';
  state.countdownTimer = skipCountdown ? 0 : 2.25;
  state.lastCountdownTick = skipCountdown ? 0 : 4;
  state.time = 0;
  state.s = 0;
  state.lateral = 0;
  state.speed = 0;
  state.vLat = 0;
  state.driftAngle = 0;
  state.steerSmooth = 0;
  state.speedKmh = 0;
  state.topSpeedKmh = 0;
  state.rpm = 0.16;
  state.gear = 1;
  state.wheelSpin = 0;
  state.suspensionRoll = 0;
  state.brakeLights = 0;
  state.isDrifting = false;
  state.driftDir = 0;
  state.driftDuration = 0;
  state.driftBankPoints = 0;
  state.driftTotalPoints = 0;
  state.driftCombo = 1;
  state.maxCombo = 1;
  state.driftChainTimer = 0;
  state.apexClipActive = false;
  state.apexClipTimer = 0;
  state.apexClips = 0;
  state.nitroCharge = 35;
  state.nitroActive = false;
  state.wallScrapeTimer = 0;
  state.sparkSide = 0;
  state.wallHits = 0;
  state.cameraShake = 0;
  state.checkpointsPassed = 0;
  state.sectorSplits = [];
  state.bannerText = skipCountdown ? 'GO!' : null;
  state.bannerTimer = skipCountdown ? 0.9 : 0;
  state.recordedGhost = [[0, 0, 0]];
  state.nextGhostSampleTime = GHOST_SAMPLE_INTERVAL;
  state.ghostPose = sampleGhostAtTime(state.opponentGhost, 0);
  state.upcomingTurn = getUpcomingTurn(track, 0);
  state.summary = null;
  state.events = [];
}

function updateGearAndRpm(state: VelvetDriftState): void {
  const maxRef = state.specs.maxSpeed * 1.25;
  const norm = Math.max(0, Math.min(1.15, state.speed / maxRef));
  const gearBounds = [0, 0.17, 0.34, 0.52, 0.72, 0.9, 1.2];
  let gear = 1;
  for (let g = 1; g <= 6; g++) {
    if (norm >= gearBounds[g - 1]) gear = g;
  }
  state.gear = gear;
  const lo = gearBounds[gear - 1];
  const hi = gearBounds[gear];
  const inGear = (norm - lo) / Math.max(0.05, hi - lo);
  const baseRpm = 0.24 + Math.max(0, Math.min(1, inGear)) * 0.72;
  const driftRev = state.isDrifting ? 0.08 : 0;
  const nitroRev = state.nitroActive ? 0.1 : 0;
  state.rpm = Math.max(0.14, Math.min(1, baseRpm + driftRev + nitroRev));
}

function bankActiveDrift(state: VelvetDriftState): void {
  if (state.driftBankPoints > 0) {
    state.driftTotalPoints += Math.round(state.driftBankPoints);
    state.driftBankPoints = 0;
    state.driftChainTimer = 2.6;
  }
}

export function stepGame(
  state: VelvetDriftState,
  input: DriftInput,
  dt = DT,
  prevBestTime?: number,
): void {
  state.events = [];
  const track = getCompiledTrack(state.trackId);

  if (state.bannerTimer > 0) {
    state.bannerTimer = Math.max(0, state.bannerTimer - dt);
    if (state.bannerTimer === 0) state.bannerText = null;
  }

  if (state.phase === 'title' || state.phase === 'paused') {
    state.rpm = 0.16;
    return;
  }

  if (state.phase === 'finished') {
    // Graceful post-finish coasting rollout
    state.speed = Math.max(0, state.speed * (1 - dt * 1.45));
    state.driftAngle *= Math.max(0, 1 - dt * 4.5);
    state.vLat *= Math.max(0, 1 - dt * 5.0);
    state.s = Math.min(track.def.length + 140, state.s + state.speed * dt);
    state.lateral += state.vLat * dt;
    const limit = track.def.roadHalfWidth - 0.8;
    state.lateral = Math.max(-limit, Math.min(limit, state.lateral));
    state.speedKmh = Math.round(state.speed * 3.6);
    state.wheelSpin += state.speed * dt * 2.4;
    state.nitroActive = false;
    state.cameraShake = Math.max(0, state.cameraShake - dt * 2.5);
    updateGearAndRpm(state);
    return;
  }

  if (state.phase === 'countdown') {
    state.countdownTimer = Math.max(0, state.countdownTimer - dt);
    const tick = Math.ceil(state.countdownTimer / 0.75);
    if (tick < state.lastCountdownTick && tick >= 1 && tick <= 3) {
      state.lastCountdownTick = tick;
      state.events.push({ k: 'countdown', value: tick as 1 | 2 | 3 });
    }
    // Let player rev engine on grid!
    state.rpm = input.accel
      ? Math.min(0.88, state.rpm + dt * 1.8)
      : Math.max(0.18, state.rpm - dt * 1.4);
    if (state.countdownTimer <= 0) {
      state.phase = 'racing';
      state.bannerText = 'DRIFT ON!';
      state.bannerTimer = 1.0;
      state.events.push({ k: 'countdown', value: 'GO' });
    }
    return;
  }

  // --- RACING PHASE ---
  state.time += dt;
  const sp = sampleTrackAt(track, state.s);
  const specs = state.specs;

  // Steering input smoothing
  const rawSteer = (input.steerRight ? 1 : 0) - (input.steerLeft ? 1 : 0);
  const steerLerp = Math.min(
    1,
    dt * (9.5 + (state.upgrades.suspension - 1) * 0.9),
  );
  state.steerSmooth += (rawSteer - state.steerSmooth) * steerLerp;

  // Nitro activation & drain
  if (input.nitro && !state.nitroActive && state.nitroCharge >= 25) {
    state.nitroActive = true;
    state.events.push({ k: 'nitro-start' });
  }
  if (state.nitroActive) {
    state.nitroCharge = Math.max(
      0,
      state.nitroCharge - specs.nitroDrainRate * dt,
    );
    if (state.nitroCharge <= 0) {
      state.nitroActive = false;
    }
  }

  // Longitudinal speed & downhill gravity assist
  const downhillBoost = -sp.pitch * 15.0; // pitch < 0 downhill -> positive acceleration
  const effectiveMaxSpeed =
    specs.maxSpeed + (state.nitroActive ? specs.nitroSpeedBonus : 0);
  let longAccel = downhillBoost;

  if (input.accel) {
    const speedRatio = state.speed / Math.max(1, effectiveMaxSpeed);
    const torqueCurve = Math.max(0.18, 1.15 - speedRatio * 0.88);
    longAccel += specs.accel * torqueCurve;
  } else {
    // Engine braking
    longAccel -= 5.5;
  }

  if (state.nitroActive) {
    longAccel += specs.nitroAccelBonus;
  }

  if (input.brake) {
    longAccel -= specs.brakeForce;
  }

  // Aerodynamic drag + subtle drift scrub (minimal so drifting stays fast & thrilling!)
  const driftDrag = state.isDrifting
    ? Math.abs(state.driftAngle) * 3.8 * (input.handbrake ? 1.45 : 1.0)
    : 0;
  const aeroDrag = 0.0028 * state.speed * state.speed;
  longAccel -= aeroDrag + driftDrag;

  state.speed = Math.max(0, state.speed + longAccel * dt);
  if (state.speed > effectiveMaxSpeed) {
    state.speed += (effectiveMaxSpeed - state.speed) * Math.min(1, dt * 3.4);
  }

  // Brake light brightness
  state.brakeLights = input.brake
    ? 1
    : input.handbrake
      ? 0.85
      : state.isDrifting
        ? 0.55
        : 0.2;

  // Drift Initiation & Slip-Angle Physics
  const speedNorm = Math.min(1, state.speed / 30);
  const cornerLoad = Math.abs(sp.curvature) * state.speed * state.speed;
  const wantsHandbrakeDrift =
    input.handbrake && state.speed > 14 && Math.abs(rawSteer) > 0.1;
  const naturalSlipDrift =
    state.speed > 25 &&
    Math.abs(state.steerSmooth) > 0.5 &&
    cornerLoad > 14 &&
    Math.sign(state.steerSmooth) === Math.sign(sp.curvature);

  if (!state.isDrifting) {
    if (wantsHandbrakeDrift || naturalSlipDrift) {
      state.isDrifting = true;
      state.driftDir =
        rawSteer !== 0 ? (rawSteer > 0 ? 1 : -1) : sp.curvature >= 0 ? 1 : -1;
      state.driftDuration = 0;
      // Chain combo!
      if (state.driftChainTimer > 0 && state.driftCombo < 5) {
        state.driftCombo += 1;
        state.maxCombo = Math.max(state.maxCombo, state.driftCombo);
        state.events.push({ k: 'combo-up', combo: state.driftCombo });
      }
    }
  }

  if (state.isDrifting) {
    state.driftDuration += dt;
    // Target drift angle responds to steering into vs counter-steering out of drift
    const steerAligned = state.steerSmooth * state.driftDir; // >0 deeper into turn, <0 counter-steering
    const baseAngle = input.handbrake ? 0.56 : 0.42;
    const targetAngle =
      state.driftDir *
      Math.max(0.08, Math.min(0.68, baseAngle + steerAligned * 0.24));

    const angleRate =
      steerAligned < 0
        ? specs.counterSteerAssist * 1.45
        : specs.steerRate * 1.55;
    state.driftAngle +=
      (targetAngle - state.driftAngle) * Math.min(1, dt * angleRate);

    // Exit drift if speed drops too low, or player holds straight/counter-steer cleanly after grace period
    const straightening =
      state.driftDuration > 0.32 &&
      !input.handbrake &&
      (steerAligned < -0.55 ||
        (Math.abs(rawSteer) < 0.05 && Math.abs(sp.curvature) < 0.005));

    if (state.speed < 12 || straightening) {
      state.isDrifting = false;
      state.driftDir = 0;
      bankActiveDrift(state);
    }
  } else {
    // Grip driving: subtle slip angle matching steering
    const targetGripAngle = state.steerSmooth * 0.09 * speedNorm;
    state.driftAngle +=
      (targetGripAngle - state.driftAngle) * Math.min(1, dt * 8.0);

    // Decay drift chain timer when not drifting
    if (state.driftChainTimer > 0) {
      state.driftChainTimer = Math.max(0, state.driftChainTimer - dt);
      if (state.driftChainTimer === 0) {
        state.driftCombo = 1;
      }
    }
  }

  // Lateral Forces: Steering + Drift Bite - Centrifugal Push + Road Banking
  // Centrifugal force pushes to OUTSIDE of turn (-sign(curvature))
  const centrifugalAccel = -sp.curvature * state.speed * state.speed * 0.64;
  const bankingAssist = sp.banking * 10.5;
  const steerAuthority =
    state.steerSmooth *
    (state.isDrifting ? 25.5 : 22.5) *
    (0.35 + 0.65 * speedNorm) *
    (1 + (state.upgrades.tires - 1) * 0.055);
  const driftCarve = state.isDrifting
    ? state.driftAngle * (16.5 + (state.upgrades.tires - 1) * 1.3)
    : 0;
  const lateralDamping =
    -(state.isDrifting ? specs.driftGrip : specs.lateralGrip) * state.vLat;

  const aLat =
    steerAuthority +
    driftCarve +
    centrifugalAccel +
    bankingAssist +
    lateralDamping;
  state.vLat += aLat * dt;
  state.lateral += state.vLat * dt;

  // Advance along track centerline (account for slight cos(driftAngle) forward projection)
  const forwardProj = Math.max(0.84, Math.cos(state.driftAngle * 0.65));
  const ds = state.speed * forwardProj * dt;
  state.s += ds;

  // Suspension body roll visual
  const targetRoll = Math.max(
    -0.14,
    Math.min(0.14, -state.steerSmooth * 0.07 - state.driftAngle * 0.11),
  );
  state.suspensionRoll +=
    (targetRoll - state.suspensionRoll) * Math.min(1, dt * 10);

  // Guardrail Collision & Sparks (never gets stuck, keeps full drifted chassis inside rails!)
  const wallLimit = track.def.roadHalfWidth - 0.95;
  if (state.wallScrapeTimer > 0) {
    state.wallScrapeTimer = Math.max(0, state.wallScrapeTimer - dt);
    if (state.wallScrapeTimer === 0) state.sparkSide = 0;
  }

  if (Math.abs(state.lateral) > wallLimit) {
    const side: -1 | 1 = state.lateral > 0 ? 1 : -1;
    const impactSpeed = Math.abs(state.vLat);
    state.lateral = side * wallLimit;
    // Bounce smoothly inward away from rail
    state.vLat = -side * Math.max(2.6, impactSpeed * 0.45);
    state.driftAngle *= 0.45;
    state.speed *= impactSpeed > 5 ? specs.wallSpeedKeep : 0.94;
    state.wallScrapeTimer = 0.28;
    state.sparkSide = side;
    state.cameraShake = Math.min(
      1,
      state.cameraShake + 0.45 + impactSpeed * 0.05,
    );

    if (impactSpeed > 3.2) {
      state.wallHits += 1;
      state.events.push({
        k: 'wall-hit',
        side,
        intensity: Math.min(1, impactSpeed / 12),
      });
      // Hard wall slam breaks unbanked drift streak
      if (impactSpeed > 5.8) {
        state.driftBankPoints = 0;
        state.driftCombo = 1;
        state.driftChainTimer = 0;
      }
    }
  }

  // Apex Clip Detection & Drift Scoring
  const absDrift = Math.abs(state.driftAngle);
  let clippedApex = false;

  if (state.isDrifting && absDrift >= 0.14 && state.speed >= 15) {
    const turnSign = sp.curvature > 0.006 ? 1 : sp.curvature < -0.006 ? -1 : 0;
    const nearInnerCurb =
      turnSign !== 0 &&
      Math.sign(state.lateral) === turnSign &&
      Math.abs(state.lateral) >= track.def.roadHalfWidth * 0.38 &&
      Math.abs(state.lateral) <= wallLimit - 0.08;

    clippedApex = nearInnerCurb;

    const baseRate = absDrift * state.speed * 13.5 * state.driftCombo;
    const apexMult = nearInnerCurb ? 2.1 : 1.0;
    state.driftBankPoints += baseRate * apexMult * dt;

    // Charge Nitro from drifting (faster on Apex Clips!)
    if (!state.nitroActive) {
      const chargeRate = (9.5 + absDrift * 24) * (nearInnerCurb ? 1.75 : 1.0);
      state.nitroCharge = Math.min(100, state.nitroCharge + chargeRate * dt);
    }

    if (nearInnerCurb) {
      if (!state.apexClipActive && state.apexClipTimer <= 0) {
        state.apexClips += 1;
        state.apexClipTimer = 0.85;
        state.bannerText = `APEX CLIP! x${state.driftCombo}`;
        state.bannerTimer = 0.85;
        state.events.push({ k: 'apex', combo: state.driftCombo });
      }
    }
  }
  state.apexClipActive = clippedApex;
  if (state.apexClipTimer > 0) {
    state.apexClipTimer = Math.max(0, state.apexClipTimer - dt);
  }

  // Telemetry & Visuals
  state.speedKmh = Math.round(state.speed * 3.6);
  if (state.speedKmh > state.topSpeedKmh) state.topSpeedKmh = state.speedKmh;
  state.wheelSpin += state.speed * dt * 2.5;
  state.cameraShake = Math.max(0, state.cameraShake - dt * 2.8);
  updateGearAndRpm(state);

  // Sector Checkpoints (25%, 50%, 75%)
  const progress = state.s / track.def.length;
  const nextSector = state.checkpointsPassed + 1;
  if (nextSector <= 3 && progress >= nextSector * 0.25) {
    state.checkpointsPassed = nextSector;
    const splitTime = Math.round(state.time * 100) / 100;
    state.sectorSplits.push(splitTime);
    state.bannerText = `SECTOR ${nextSector} · ${splitTime.toFixed(2)}s`;
    state.bannerTimer = 1.1;
    state.events.push({
      k: 'checkpoint',
      sector: nextSector as 1 | 2 | 3,
      time: splitTime,
    });
  }

  // Record Ghost sample every 0.1s
  if (
    state.time >= state.nextGhostSampleTime &&
    state.recordedGhost.length < MAX_GHOST_SAMPLES
  ) {
    state.recordedGhost.push([
      Math.round(state.s * 10) / 10,
      Math.round(state.lateral * 100) / 100,
      Math.round(state.driftAngle * 100) / 100,
    ]);
    state.nextGhostSampleTime += GHOST_SAMPLE_INTERVAL;
  }

  // Update opponent ghost pose & upcoming corner callout
  state.ghostPose = sampleGhostAtTime(state.opponentGhost, state.time);
  state.upcomingTurn = getUpcomingTurn(track, state.s);

  // Finish Line Check!
  if (state.s >= track.def.length) {
    bankActiveDrift(state);
    state.phase = 'finished';
    state.nitroActive = false;
    state.isDrifting = false;

    const finishTime = Math.round(state.time * 1000) / 1000;
    // Append final exact finish sample to recorded ghost
    if (state.recordedGhost.length < MAX_GHOST_SAMPLES) {
      state.recordedGhost.push([
        Math.round(track.def.length * 10) / 10,
        Math.round(state.lateral * 100) / 100,
        Math.round(state.driftAngle * 100) / 100,
      ]);
    }

    const medal = evaluateMedal(track.def, finishTime);
    const coinsEarned = computeCoinsEarned(
      track.def,
      medal,
      state.driftTotalPoints,
      state.apexClips,
    );
    const isNewBestTime =
      prevBestTime === undefined || finishTime < prevBestTime;

    state.summary = {
      trackId: state.trackId,
      finishTime,
      driftScore: state.driftTotalPoints,
      apexClips: state.apexClips,
      maxCombo: state.maxCombo,
      topSpeedKmh: state.topSpeedKmh,
      wallHits: state.wallHits,
      medal,
      coinsEarned,
      isNewBestTime,
    };

    state.events.push({
      k: 'finish',
      time: finishTime,
      medal,
      coinsEarned,
      isNewBest: isNewBestTime,
    });
  }
}

const MEDAL_RANK: Record<Medal, number> = {
  none: 0,
  bronze: 1,
  silver: 2,
  gold: 3,
};

export function recordRunResult(
  save: VelvetDriftSave,
  state: VelvetDriftState,
): VelvetDriftSave {
  const sum = state.summary;
  if (!sum) return save;

  const tid = sum.trackId;
  const prevBest = save.bestTimes[tid];
  const isFaster = prevBest === undefined || sum.finishTime < prevBest;
  const prevDrift = save.bestDriftScores[tid] ?? 0;
  const prevMedal = save.medals[tid] ?? 'none';

  const nextBestTimes = { ...save.bestTimes };
  const nextGhosts = { ...save.ghosts };
  if (isFaster) {
    nextBestTimes[tid] = sum.finishTime;
    nextGhosts[tid] = {
      time: sum.finishTime,
      livery: state.livery,
      samples: state.recordedGhost.slice(0, MAX_GHOST_SAMPLES),
    };
  }

  const nextBestDrift = { ...save.bestDriftScores };
  if (sum.driftScore > prevDrift) {
    nextBestDrift[tid] = sum.driftScore;
  }

  const nextMedals = { ...save.medals };
  if (MEDAL_RANK[sum.medal] > MEDAL_RANK[prevMedal]) {
    nextMedals[tid] = sum.medal;
  }

  return {
    ...save,
    coins: save.coins + sum.coinsEarned,
    bestTimes: nextBestTimes,
    bestDriftScores: nextBestDrift,
    medals: nextMedals,
    ghosts: nextGhosts,
  };
}
