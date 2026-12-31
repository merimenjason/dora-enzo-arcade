// A Nice Quiet Hill: ten days, ten skies. Every day has one strong colour overhead and a ground that goes with it, so that one
// glance says which day it is. All colours of the country are kept here and nowhere else.
import * as T from 'three/webgpu';
import { uniform } from 'three/tsl';

export interface Paint {
  /** the sky at the horizon and overhead */ low: string;
  top: string;
  /** the meadow, its darker fields, and what a road is made of */ grass: string;
  field: string;
  road: string;
  /** two greens of the trees, and their stems */ leaf: string;
  leaf2: string;
  stem: string;
  /** hills that never get up, clouds, the sea */ hill: string;
  cloud: string;
  sea: string;
  /** sun, and the light from everywhere */ sun: string;
  air: string;
  light: number;
}
const MORNING: Paint = {
  low: '#a5e6ee', top: '#38b6e6', grass: '#84b045', field: '#6e9c3a', road: '#f3dfae', leaf: '#38832c', leaf2: '#74a83a', stem: '#8a4b20',
  hill: '#569a40', cloud: '#fff6e6', sea: '#1a9fc4', sun: '#ffecc4', air: '#e9efff', light: 1,
};
/** by the number of the day; 0 is the title */
export const PAINTS: Paint[] = [
  MORNING,
  MORNING,
  // through the meadows: washing hung out under a sky of lemon
  { ...MORNING, low: '#fff0a0', top: '#ffd02e', grass: '#92b844', field: '#7aa43b', hill: '#5da34f', road: '#fbe9c4', leaf: '#379a3d' },
  // into the sea
  { ...MORNING, low: '#8fd4ff', top: '#1b6fe0', grass: '#e9d48c', field: '#d8bd6c', road: '#f7ebc6', leaf: '#3aa36a', leaf2: '#72c48a', hill: '#4aa36c', sea: '#0c8fb0' },
  // the pepper wood
  { ...MORNING, low: '#6fd6f2', top: '#14aee4', grass: '#779f40', field: '#648c38', road: '#ecd29a', leaf: '#2c7426', leaf2: '#5f9833', stem: '#6e3517', hill: '#4d8a3a' },
  // the long night: the blue of sleep
  { low: '#3f56c8', top: '#141c6e', grass: '#2f6f8c', field: '#28607f', road: '#6f8fc0', leaf: '#3485b4', leaf2: '#58abd0', stem: '#54468c', hill: '#274f8e', cloud: '#b9c6f5', sea: '#1a3f9a', sun: '#b9c8ff', air: '#8f9cf0', light: 0.62 },
  // over the snow
  { low: '#ffd0c4', top: '#f0648c', grass: '#fbf6f2', field: '#e7ebf6', road: '#cfd8ee', leaf: '#2f8f78', leaf2: '#57ae92', stem: '#7a3f2a', hill: '#f1eef4', cloud: '#fff8f2', sea: '#5aa6d0', sun: '#fff0dc', air: '#ffeef0', light: 0.92 },
  // the quarrel
  { ...MORNING, low: '#ffc766', top: '#f4681c', grass: '#d9a050', field: '#c68540', road: '#f6dba0', leaf: '#6e8f2c', leaf2: '#97ad3a', stem: '#6b3315', hill: '#b86a34', cloud: '#fff0d6', air: '#ffe6c4' },
  // somebody is looking: an evening of lights
  { low: '#ff7a8a', top: '#5a2490', grass: '#4f8a5c', field: '#407850', road: '#d9b0a8', leaf: '#2c6e58', leaf2: '#458c62', stem: '#55284a', hill: '#5a4a92', cloud: '#ffc4c8', sea: '#3a4fae', sun: '#ffc0b0', air: '#d8a8e8', light: 0.72 },
  // the great walk: bridges over the sea
  { ...MORNING, low: '#d6f7d0', top: '#17b89a', grass: '#e4cf86', field: '#d2b866', road: '#f7ebc6', leaf: '#2f9550', leaf2: '#6cbc62', hill: '#3f9a70', sea: '#1552c4' },
  // the blue mountains, in the mist
  { ...MORNING, low: '#cdeae6', top: '#5fb6cc', grass: '#a4c978', field: '#8cb766', road: '#f3e8cc', leaf: '#549c62', leaf2: '#86bd78', hill: '#7fb09a', cloud: '#ffffff', sea: '#4f9fc0', light: 0.95 },
];
/** she is there: from rose to saffron */
export const HERS: Paint = { ...PAINTS[10], low: '#ffa636', top: '#c93463', grass: '#8fae45', field: '#7b9c3b', road: '#f8dca0', leaf: '#3f8a34', leaf2: '#86b03e', hill: '#5f9440', cloud: '#ffe9d0', sun: '#ffe0b4', air: '#eadfff' };
/** the evening of any day lies over its own colours */
const EVE = { low: new T.Color('#ff9a3c'), top: new T.Color('#a8327a') },
  DARK = { low: new T.Color('#4a3f9c'), top: new T.Color('#1a1a5c') },
  /** and after hers comes a night of rose and violet */
  LATE = { low: new T.Color('#f2587c'), top: new T.Color('#2c1c78') };
type Tint = Exclude<keyof Paint, 'light'>;
const KEYS: Tint[] = ['low', 'top', 'grass', 'field', 'road', 'leaf', 'leaf2', 'stem', 'hill', 'cloud', 'sea', 'sun', 'air'];
const col = new T.Color();
/** what is in the picture just now; everything that grows or lies out there takes its colour from here */
export const NOW = Object.fromEntries(KEYS.map((k) => [k, uniform(new T.Color(PAINTS[0][k]))])) as unknown as Record<Tint, { value: T.Color } & ReturnType<typeof uniform>>;
let light = 1;
export const bright = () => light;
/** the sky and the fog, with the evening in them */
export const SKY = { low: uniform(new T.Color(PAINTS[0].low)), top: uniform(new T.Color(PAINTS[0].top)) };
/** goes over to the colours of a day; k: how far in this step, eve and dark from 0 to 1, hers: how much of the last evening */
export function tint(day: number, k: number, eve: number, dark: number, hers = 0) {
  const p = PAINTS[day] ?? PAINTS[0];
  // her evening is one of its own
  eve *= 1 - hers;
  for (const c of KEYS) {
    col.set(p[c]);
    if (hers) col.lerp(OWN[c], hers);
    (NOW[c].value as T.Color).lerp(col, k);
  }
  light += (p.light - light) * k;
  (SKY.low.value as T.Color).copy(NOW.low.value as T.Color).lerp(EVE.low, eve * 0.92).lerp(hers ? LATE.low : DARK.low, dark);
  (SKY.top.value as T.Color).copy(NOW.top.value as T.Color).lerp(EVE.top, eve * 0.88).lerp(hers ? LATE.top : DARK.top, dark);
}
const OWN = Object.fromEntries(KEYS.map((k) => [k, new T.Color(HERS[k])])) as Record<Tint, T.Color>;
