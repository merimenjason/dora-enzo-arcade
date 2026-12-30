// Halley's Backhand: the nine, and who makes which.
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import {
  fireIn,
  RAMPS,
  type Kiln,
  type Pose,
  type Rig,
} from './halley-figures.js';
import { armadillo } from './halley-armadillo.js';
import { crab } from './halley-crab.js';
import { fox } from './halley-fox.js';
import { heron } from './halley-heron.js';
import { mice } from './halley-mice.js';
import { moth } from './halley-moth.js';
import { gulp } from './halley-toad.js';
import { tortoise } from './halley-tortoise.js';

export const REST: Pose = {
  t: 0,
  dt: 0,
  run: 0,
  foot: 0,
  vx: 0,
  vz: 0,
  puff: 0,
  flop: 0,
  strain: 0,
  hit: 0,
  scared: 0,
  daze: 0,
  tangle: 0,
  topple: 0,
  dazzle: 0,
  wrap: 0,
  wind: 0,
  split: 0,
  lifted: 0,
  happy: 0,
  sad: 0,
  thrown: 0,
  lean: 0,
  guess: 0,
  lx: 0,
  ly: 0,
  face: 0,
  orbit: 0,
  bat: 0,
  cock: 0,
  thru: 0,
  side: 1,
  posed: 0,
  up: 0,
  away: 0,
};
const MAKE: Record<string, (k: Kiln) => Rig> = {
  gulp: (k) => gulp(k),
  stilts: heron,
  quarry: armadillo,
  twins: mice,
  eclipse: moth,
  champion: tortoise,
  tide: crab,
  gulp2: (k) => gulp(k, true),
  halley: fox,
};
/** one of the nine, with a kiln of his own. What he is made of must have been fetched */
export function rig(id: string): Rig & { kiln: Kiln } {
  const k: Kiln = {
    fire: uniform(0),
    wash: uniform(0),
    washC: uniform(new T.Color('#fff')),
    ramp: RAMPS[id] ?? RAMPS.gulp,
    gold: id === 'halley',
  };
  // whatever he holds is fired with him
  fireIn(k);
  const r = MAKE[id](k);
  fireIn(null);
  r.root.scale.setScalar(r.k);
  return { ...r, kiln: k };
}
