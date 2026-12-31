// Open-water passages. A route is reproducible from the contract alone, so learning
// where to cast and when to take the risky channel pays on the next supply run.
import type { Keys, Save } from './kelong-game.js';
import { coast } from './kelong-logbook.js';

export const projects = [
  {
    name: 'Fish auction',
    owner: 'Tangerine',
    need: 8,
    cost: 4,
    desc: 'Cash in two extra shell for each completed passage.',
    line: 'Today the catch is fresh. Tomorrow it is fermented. This is what we call a sound business model.',
  },
  {
    name: 'Noodle counter',
    owner: 'Auntie Lay',
    need: 14,
    cost: 9,
    desc: 'Pack a third lunch before dressing for a hunt.',
    line: 'One plate for you. One for your brother. One for me to test the quality.',
  },
  {
    name: 'Sea post',
    owner: 'First Class',
    need: 20,
    cost: 14,
    desc: 'Start every hunt with 25 more technique.',
    line: 'An envelope with no address? At last, something I can deliver anywhere.',
  },
  {
    name: 'Diving school',
    owner: 'Uncle',
    need: 25,
    cost: 17,
    desc: 'Uncle takes a turn on rescues during storm hunts.',
    line: 'Lesson one. If you’ve got a diving bell and you’re not sure what the little plug does, leave it in.',
  },
];
export function build(s: Save, n: number) {
  const project = projects[n];
  if (!project || s.built[n] || s.catch < project.need || s.coins < project.cost || (n === 3 && !s.best[15].stars))
    return false;
  s.catch -= project.need;
  s.coins -= project.cost;
  s.built[n] = true;
  return true;
}
export type Marker = {
  x: number;
  y: number;
  kind: 'catch' | 'mine' | 'snag' | 'eddy' | 'buoy' | 'gold';
  taken: boolean;
  dy: number;
};
export interface Passage {
  id: number;
  frames: number;
  length: number;
  scroll: number;
  x: number;
  y: number;
  vy: number;
  boost: number;
  wait: number;
  fish: number;
  shell: number;
  chain: number;
  best: number;
  hits: number;
  net: boolean;
  damage: number;
  markers: Marker[];
  wake: { x: number; y: number; t: number }[];
  finished: boolean;
  log: string;
  life: number;
}
export function sail(id: number): Passage {
  let seed = (id + 43) * 7187;
  const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const tier = Math.floor(id / 8);
  const length = 13300 + 530 * (id % 8) + 1850 * tier;
  const markers: Marker[] = [];
  const add = (x: number, y: number, kind: Marker['kind'], dy = 0) =>
    markers.push({ x, y, kind, taken: false, dy });
  let lane = Math.floor(rng() * 4);
  for (let x = 1340; x < length - 570; x += 540) {
    const next = Math.max(0, Math.min(3, lane + Math.floor(rng() * 3) - 1));
    const safe = 238 + next * 105;
    const block = [0, 1, 2, 3].filter((l) => l !== next);
    for (let j = 0; j < 1 + tier; j++) {
      const island = coast[id % 8].island;
      const at = block.splice(Math.floor(rng() * block.length), 1)[0];
      const kind = rng() < 0.2 + island * 0.1 ? 'eddy' : rng() < 0.52 ? 'mine' : 'snag';
      add(x, 238 + at * 105, kind, tier && kind === 'mine' ? (rng() > 0.5 ? 1 : -1) * 26 : 0);
    }
    if (rng() < 0.88) add(x, safe, rng() < 0.17 ? 'gold' : 'catch');
    if (rng() < 0.27) add(x + 234, safe, 'buoy');
    lane = next;
  }
  return {
    id,
    frames: 0,
    length,
    markers,
    scroll: 0,
    x: 277,
    y: 410,
    vy: 0,
    boost: 0,
    wait: 0,
    fish: 0,
    shell: 0,
    chain: 0,
    best: 0,
    hits: 0,
    net: false,
    damage: 0,
    wake: [],
    finished: false,
    log: 'Steer for fish. Hold K to cast the net.',
    life: 260,
  };
}
export const buoyY = (m: Marker, t: number) => m.y + m.dy * Math.sin(m.x + t * 0.035);
export const seaKeys = 'Steer  •  K cast  •  Space vault  •  J brake';
export function advancePassage(p: Passage, k: Keys, s: Save, noise: string[]) {
  if (p.finished) return;
  if (p.frames === 0 && !k.use && !k.x && !k.y && !k.strike && !k.vault && !k.line) return;
  p.frames++;
  p.life = Math.max(0, p.life - 1);
  p.wait = Math.max(0, p.wait - 1);
  p.damage = Math.max(0, p.damage - 1);
  p.boost = Math.max(0, p.boost - 1);
  if (k.vault && p.wait === 0) {
    p.boost = 30;
    p.wait = 128;
    noise.push('vault');
  }
  p.net = !!k.line && !p.boost;
  const speed = (p.boost ? 9 : k.strike ? 2.25 : 4.3) + Math.floor(p.id / 8) * 0.24;
  p.scroll += speed;
  p.vy += ((k.y || 0) * (p.net ? 3.7 : 5.7) - p.vy) * 0.16;
  p.x = Math.max(153, Math.min(605, p.x + (k.x || 0) * 4.55));
  p.y = Math.max(167, Math.min(615, p.y + p.vy));
  if (p.frames % 3 === 0) p.wake.push({ x: p.x, y: p.y, t: 0 });
  for (const w of p.wake) {
    w.x -= speed;
    w.t++;
  }
  p.wake = p.wake.filter((w) => w.t < 60);
  for (const m of p.markers) {
    if (m.taken) continue;
    const x = m.x - p.scroll,
      dx = x - p.x,
      dy = buoyY(m, p.frames) - p.y;
    if (dx > 195 || dx < -195) continue;
    if (m.kind === 'eddy' && !p.boost && Math.hypot(dx, dy) < 150)
      p.y = Math.max(167, Math.min(615, p.y + dy * 0.028));
    const fish = m.kind === 'catch' || m.kind === 'gold';
    if (Math.abs(dx) > (fish ? 65 : 88) || Math.abs(dy) > (fish ? (p.net ? 88 : 38) : m.kind === 'snag' ? 35 : 49))
      continue;
    if (fish || m.kind === 'buoy') {
      m.taken = true;
      noise.push(m.kind === 'buoy' ? 'clean' : 'coin');
      p.life = 64;
      if (m.kind === 'buoy') {
        p.wait = 0;
        p.log = 'Fresh wind • vault ready';
      } else {
        p.chain++;
        p.best = Math.max(p.best, p.chain);
        const got = m.kind === 'gold' ? 3 : 1;
        p.fish += got;
        if (p.chain % 5 === 0) p.shell++;
        p.log = '+' + got + ' fish  •  ' + p.chain + ' in the net';
      }
    } else if (!p.boost && !p.damage) {
      m.taken = true;
      p.damage = 67;
      p.hits++;
      p.chain = 0;
      p.fish = Math.max(0, p.fish - 2);
      p.log = 'Catch spilled!  −2 fish';
      p.life = 93;
      noise.push('ouch');
    }
  }
  if (p.scroll >= p.length) {
    p.finished = true;
    p.shell += (s.built[0] ? 2 : 0) + (p.hits === 0 ? 3 : 0);
    s.catch += p.fish;
    s.coins += p.shell;
    s.seen[p.id] = true;
    s.records[p.id] = Math.max(p.fish, s.records[p.id]);
    noise.push('bell');
  }
}
