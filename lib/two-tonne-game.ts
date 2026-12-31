// Maritime Recovery Office. Metres, seconds, positive z south. Fixed 60 Hz.
export type P = { x: number; z: number };
type Moving = P & { u: number; v: number; a: number };
export const TAU = 2 * Math.PI;
export const names = [
  [
    'Pot Luck',
    'Changi Point',
    'A hawker roof',
    'Three lunch stalls and the entire tray return left at low tide.',
    'The curry is still hot. Port Authority declined to comment.',
    'Charges in a straight line. Pull sideways as the claws rise.',
  ],
  [
    'Grandstand',
    'Kallang Basin',
    'The stadium',
    'The crowd wants its seats back. The crab wants extra time.',
    'Attendance today: 23,000. Players on the field: one.',
    'A stomp sends out a ring. Boost through the foam with Shift.',
  ],
  [
    'Durianna',
    'Esplanade',
    'The concert hall',
    'It has perfect pitch and the temperament of a soloist.',
    'Two encores. One restraining order.',
    'The spikes fire in three directions. A buoy helps hold a side pull.',
  ],
  [
    'Wheel Deal',
    'Marina East',
    'The Flyer',
    'The queue is still moving. Unfortunately, so is the attraction.',
    'Complaints about the view have fallen by 40 percent.',
    'A spinning shell winds your cable. Feed slack or cut before it snaps.',
  ],
  [
    'Check Out',
    'Bayfront',
    'The sky park',
    'Twelve guests believe this is the complimentary harbour tour.',
    'Somebody gave us five stars for the infinity pool.',
    'A second charge follows the first. Keep moving until both are done.',
  ],
  [
    'The Landlord',
    'Fullerton',
    'The Merlion',
    'We found the missing statue. Enzo, why does it have a tenancy agreement?',
    'Singapore has its skyline back. We have been charged for parking.',
    'Water jets, spins and a wall of foam. Save your boost for the worst one.',
  ],
];
export const colors = [0xf34a34, 0xe85576, 0x9bca38, 0x9257c6, 0x1599ba, 0xf16931];
export const parts = [
  ['Twin diesels', 'More thrust and a shorter boost cooldown.'],
  ['Braided line', 'Stronger rope. Hold a hard pull for longer.'],
  ['Power winch', 'Reel in faster. More leverage per second.'],
  ['Harbour plates', 'Two extra hull points per level.'],
];
export const rigs = [
  ['Wharf rat', 'Standard tug. A little of everything.'],
  ['Sidewinder', 'Quick turns and stronger side pulls. Lower top speed.'],
  ['Doublewide', 'Auto-tension on the second line. Slower helm.'],
  ['Skipper', 'Boost more often. Chase salvage to repair your hull.'],
];
export const profile = () => ({
  records: Array.from({ length: 18 }, () => ({ time: 0, stars: 0 })),
  parts: [0, 0, 0, 0],
  scrap: 0,
  rig: 0,
  contracts: 0,
});
export type Profile = ReturnType<typeof profile>;
export function loadProfile(text: string | null) {
  try {
    const p = JSON.parse(text || 'null');
    if (p?.records?.length === 12) p.records.push(...profile().records.slice(12));
    if (
      p.records.length === 18 &&
      p.parts.length === 4 &&
      p.parts.every((x: number) => Number.isInteger(x) && x >= 0 && x <= 4) &&
      p.records.every(
        (r: { time: number; stars: number }) =>
          Number.isInteger(r.time) && r.time >= 0 && [0, 1, 2, 3].includes(r.stars),
      ) &&
      [0, 1, 2, 3].includes(p.rig) &&
      [p.scrap, p.contracts].every((n) => Number.isSafeInteger(n) && n >= 0)
    )
      return p as Profile;
  } catch {}
  return profile();
}
export const open = (f: Profile, n: number) =>
  n === 0 || (n < 6 ? !!f.records[n - 1]?.time : !!f.records[n - 6]?.time);
export function buy(f: Profile, i: number) {
  const level = f.parts[i],
    cost = 4 + level * 4;
  if (level === undefined || level === 4 || f.scrap < cost) return false;
  f.parts[i]++;
  f.scrap -= cost;
  return true;
}
export const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);
export const angle = (a: P, b: P) => Math.atan2(b.z - a.z, b.x - a.x);
export const polar = (p: P, a: number, r: number) => ({ x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r });
export const clamp = (n: number, l: number, h: number) => Math.max(l, Math.min(h, n));
export const delta = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const dt = 1 / 60;
export const dock = { x: 0, z: 22 };
export type Cable = { hook: number; rest: number; around: number; load: number; heat: number };
export type Command = {
  x: number;
  z: number;
  tow?: boolean;
  second?: boolean;
  boost?: boolean;
  wrap?: boolean;
  reel?: boolean;
  slack?: boolean;
  brake?: boolean;
  swap?: boolean;
};
const body = (x: number, z: number, a: number): Moving => ({ x, z, a, u: 0, v: 0 });
export function launch(n: number, f = profile()) {
  const k = n % 6,
    rush = n >= 12,
    night = n >= 6 && !rush,
    hull = 10 + 2 * f.parts[3],
    i = k % 3;
  const moorings = [
    { x: -23 - i * 2, z: -12 + i },
    { x: 23 + i * 2, z: -10 - i },
    { x: -18 - i * 3, z: 10 + i },
    { x: 18 + i * 3, z: 12 - i },
  ];
  return {
    n,
    k,
    night,
    rush,
    penalty: 0,
    strikes: 0,
    parts: [...f.parts],
    rig: f.rig,
    t: 0,
    boat: body(-4, 17, -1.5),
    crab: body(rush ? 70 : 3, -6, 1.57),
    cargo: body(0, rush ? 7 : 0, 0),
    mode: (rush ? 'tow' : 'hunt') as 'hunt' | 'tow' | 'lost' | 'won',
    moorings,
    cables: [] as Cable[],
    focus: 0,
    plates: rush ? 0 : 3 + Math.floor(k / 2) + Number(night),
    removed: 0,
    grip: 0,
    latch: false,
    gate: 0,
    gates: rush ? race(k) : route(k, night),
    bait: 0,
    hull,
    max: hull,
    inv: 0,
    boost: 0,
    cool: 0,
    snaps: 0,
    loot: 0,
    best: 0,
    buoyUsed: false,
    turns: 0,
    phase: 'stalk' as 'stalk' | 'aim' | 'rush' | 'spin' | 'recover',
    timer: 235,
    dir: 1.7,
    wave: [] as (P & { r: number })[],
    shots: [] as Moving[],
    boxes: [] as (P & { life: number })[],
    wake: [] as (P & { life: number; r: number })[],
    events: [] as (P & { life: number; text: string; good: boolean })[],
    message: '',
    alert: 0,
    grade: 0,
    pay: 0,
  };
}
export type Tow = ReturnType<typeof launch>;
export function target(s: Tow, j: number) {
  if (s.mode === 'tow') return s.cargo;
  return polar(s.crab, s.crab.a + (j === 0 ? -0.88 : j === 1 ? 0.88 : Math.PI), j === 2 ? 4.9 : 6.1);
}
export function trigger(s: Tow, j: number) {
  const b = s.boat,
    t = target(s, j),
    d = dist(b, t);
  if (d > 30) {
    tell(s, b, 'Get closer • 30 m', false);
    return false;
  }
  s.cables.push({ hook: j, rest: Math.max(4, d - 0.9), around: -1, heat: 0, load: 0 });
  tell(s, t, 'Hooked!', true);
  return true;
}
// The pilot has to get the building itself through the survey rings.
function route(k: number, night: boolean) {
  const lanes = [
    [-1, 1],
    [1, -1],
    [-1, -1, 1],
    [1, 1, -1],
    [1, -1, 1],
    [-1, 1, -1],
  ];
  return [...lanes[k], ...(night ? [k % 2 ? 1 : -1] : [])].map((d, j) => ({
    x: d * (26 - (j % 2) * 6),
    z: [-15, 9, -8, 14][j],
  }));
}
// Each course has a different racing line, from a short oval to a harbour-wide weave.
function race(k: number) {
  const grid = [
    [-29, 16],
    [-29, 0],
    [-29, -16],
    [0, -16],
    [29, -16],
    [29, 0],
    [29, 16],
    [0, 0],
    [0, 16],
  ];
  const orders = [
    [0, 1, 2, 3, 4, 5, 6, 7],
    [6, 4, 7, 2, 0, 6, 3, 1, 7],
    [1, 3, 5, 8, 1, 4, 6, 0, 2, 7],
    [6, 1, 3, 5, 0, 2, 4, 6, 2, 1, 7],
    [4, 5, 2, 0, 7, 6, 1, 3, 5, 2, 1, 6],
    [1, 4, 6, 3, 0, 5, 2, 4, 8, 1, 3, 5, 0],
  ];
  return orders[k].map((i) => ({ x: grid[i][0], z: grid[i][1] }));
}
export const traffic = (s: Tow) =>
  Array.from({ length: s.rush ? 2 + Math.floor(s.k / 2) : 0 }, (_, j) => {
    const dx = (j % 2 ? -1 : 1) * (((s.t * (0.147 + 0.018 * s.k) + j * 35 + s.k * 7) % 98) - 49);
    return { x: dx, z: -12 + j * (s.k < 2 ? 24 : s.k < 4 ? 12 : 8), dir: j % 2 ? -1 : 1 };
  });
export const elapsed = (s: Tow) => s.t + s.penalty;
export const cutoff = (s: Tow) => par(s) + 45;
export const bolts = [
  'Pull on the gold hook during a charge warning or recovery.',
  'Boost through a foam ring with a line attached.',
  'Press Q with the towline near a yellow buoy, then pull.',
  'Pull two hooks at once during a spin.',
  'After the double charge, brake while pulling two lines.',
  'Switch tactics. Follow the gold lock instructions.',
];
export const rule = (s: Tow) => (s.k === 5 ? ([0, 1, 2, 3, 4, 2][s.removed] ?? 0) : s.k);
export const task = (s: Tow) => {
  if (s.rush && s.alert) return s.message;
  if (s.mode === 'tow')
    return s.cables.length
      ? s.gate < s.gates.length
        ? 'Tow the building inside marker ' + (s.gate + 1) + ' / ' + s.gates.length
        : 'Deliver the building to the green pier'
      : 'Get within 30 m of the building and hook it • Space';
  if (!s.cables.length) return 'Hook the gold clasp • Space within 30 m';
  if (s.cables.some((l) => l.heat > 0.46)) return 'Rope heating • pay out with K';
  if (!s.latch && rule(s) === 0 && s.grip < 69) return 'Hold J and steer sideways • pull gold as the claws rise';
  if (!s.latch)
    return [
      'Pull the gold hook during warning or recovery',
      'Boost through a foam ring • Shift',
      'Wrap a yellow buoy • Q near the line',
      'Two lines during a spin • F',
      'Brake + reel with two lines in recovery • X + J',
    ][rule(s)];
  return 'Open! Hold J and steer sideways • F adds a second line';
};
function tell(s: Tow, p: P, text: string, good = true) {
  s.message = text;
  s.alert = 100;
  s.events.push({ x: p.x, z: p.z, text, good, life: 78 });
}
export function pivot(s: Tow, line: Cable) {
  const t = target(s, line.hook),
    p = s.boat;
  let best = 9,
    idx = -1;
  for (const [j, b] of s.moorings.entries()) {
    const vx = t.x - p.x,
      vz = t.z - p.z;
    const k = clamp(((b.x - p.x) * vx + (b.z - p.z) * vz) / (vx * vx + vz * vz || 1), 0, 1);
    const d = dist(b, { x: p.x + k * vx, z: p.z + k * vz });
    if (d < best) {
      best = d;
      idx = j;
    }
  }
  return idx;
}
function wrap(s: Tow, line: Cable) {
  const at = line.around >= 0 ? -1 : pivot(s, line);
  if (at < 0 && line.around < 0) {
    tell(s, s.boat, 'Pass a buoy', false);
    return;
  }
  const t = target(s, line.hook);
  const p = s.moorings[at];
  line.around = at;
  line.rest = (p ? dist(p, t) + dist(s.boat, p) : dist(s.boat, t)) - 1;
  if (p) s.buoyUsed = true;
  tell(s, s.boat, p ? 'Pulley ×1.6' : 'Line clear');
}
function damage(s: Tow, n: number, msg: string) {
  if (s.inv > 0 || s.boost > 0) return;
  s.hull = Math.max(0, s.hull - n);
  s.inv = 96;
  tell(s, s.boat, msg, false);
}
const push = (p: Moving, a: number, v: number) => {
  p.u += Math.cos(a) * v;
  p.v += Math.sin(a) * v;
};
function move(p: Moving, drag: number, limit: number) {
  const scale = Math.min(drag, limit / (Math.hypot(p.u, p.v) || 1));
  p.u *= scale;
  p.v *= scale;
  p.x += p.u * dt;
  p.z += p.v * dt;
}
function constrain(p: Moving, w: number, h: number) {
  if (Math.abs(p.x) > w) {
    p.x = clamp(p.x, -w, w);
    p.u *= -0.37;
  }
  if (Math.abs(p.z) > h) {
    p.z = clamp(p.z, -h, h);
    p.v *= -0.37;
  }
}
function foam(s: Tow) {
  const m = s.crab;
  s.wave.push({ x: m.x, z: m.z, r: 4 });
}
function volley(s: Tow, n: number) {
  const c = s.crab;
  for (let j = 0; j < n; j++) {
    const a = s.dir + (j - (n - 1) / 2) * 0.36;
    const b = body(c.x, c.z, a);
    push(b, a, 14 + s.k);
    s.shots.push(b);
  }
}
function beast(s: Tow) {
  const c = s.crab,
    b = s.boat,
    k = s.k;
  const speed = s.night ? 1.24 : 1;
  s.timer--;
  if (s.phase === 'stalk') {
    const a = angle(c, b);
    c.a += clamp(delta(a, c.a), -0.019, 0.019);
    const d = dist(c, b);
    push(c, a, d > 17 ? 0.12 * speed : d < 11 ? -0.15 : 0);
    push(c, a + 1.57, 0.115 * Math.sin(0.016 * s.t + k));
    if (!s.timer) {
      s.phase = 'aim';
      s.timer = Math.round((106 - k * 5) / speed);
      s.turns++;
      s.dir = a;
    }
  } else if (s.phase === 'aim') {
    if (s.timer > 40) s.dir = angle(c, b);
    c.a += delta(s.dir, c.a) * 0.067;
    if (!s.timer) {
      const spin = (k === 3 || k === 5) && s.turns % 2 === 1;
      s.phase = spin ? 'spin' : 'rush';
      s.timer = spin ? 158 : 64;
      if (k === 1 || k === 5 || (s.night && s.turns % 3 === 0)) foam(s);
      if (k === 2 || k === 5 || s.night) volley(s, k === 5 ? 7 : 3);
    }
  } else if (s.phase === 'spin') {
    c.a += 0.078 * speed;
    if (s.timer % 40 === 0 && s.night) {
      s.dir = c.a;
      volley(s, 2);
    }
    if (!s.timer) {
      s.phase = 'recover';
      s.timer = 120;
    }
  } else if (s.phase === 'rush') {
    push(c, s.dir, 1.7 * speed);
    if (!s.timer) {
      if (k === 4 && s.turns % 2) {
        s.phase = 'aim';
        s.turns++;
        s.timer = 64;
        s.dir = angle(c, b);
      } else {
        s.phase = 'recover';
        s.timer = 142;
      }
    }
  } else if (!s.timer) {
    s.phase = 'stalk';
    s.timer = 144 - k * 8;
  }
  move(c, s.phase === 'rush' ? 0.985 : 0.971, 22 * speed);
  constrain(c, 34, 19);
  if (dist(c, b) < (s.phase === 'spin' ? 9 : 6.4)) {
    damage(s, s.phase === 'rush' ? 3 : 2, 'Claw strike');
    const a = angle(c, b);
    push(b, a, 1.8);
  }
  for (const w of s.wave) {
    w.r += 0.19;
    if (Math.abs(dist(w, b) - w.r) < 1.5) {
      if (s.boost && rule(s) === 1 && s.cables.length && !s.latch) {
        s.latch = true;
        tell(s, b, 'Wave rider!');
      } else damage(s, 1, 'Wake hit');
    }
  }
  s.wave = s.wave.filter((w) => w.r < 48);
  for (const p of s.shots) {
    move(p, 1, 32);
    if (dist(p, b) < 2.3) {
      damage(s, 1, 'Spray hit');
      p.x = 60;
    }
  }
  s.shots = s.shots.filter((p) => Math.abs(p.x) < 46 && Math.abs(p.z) < 33);
}
function ropes(s: Tow, i: Command) {
  const b = s.boat,
    returning = s.mode === 'tow',
    c = returning ? s.cargo : s.crab;
  let work = 0;
  for (const [j, l] of s.cables.entries()) {
    const t = target(s, l.hook),
      pivot = s.moorings[l.around];
    const length = pivot ? dist(t, pivot) + dist(b, pivot) : dist(t, b);
    if (i.slack) {
      l.rest = Math.min(95, l.rest + 0.42);
      l.heat = Math.max(0, l.heat - 0.027);
    } else if (i.reel || (j === 1 && s.rig === 2) || returning)
      l.rest = Math.max(returning ? 5 : 4, l.rest - (0.102 + 0.017 * s.parts[2]));
    else l.rest += clamp((length - 2 - l.rest) * 0.04, -0.03, 0.14);
    const tension = clamp((length - l.rest) / (6 + s.parts[1] * 0.6), 0, 1.5);
    l.load = tension;
    s.best = Math.max(s.best, tension);
    const pull = angle(t, pivot ?? b);
    push(b, angle(b, pivot ?? t), tension * (returning ? 0.16 : 0.32));
    push(c, pull, tension * (returning ? 0.65 : 0.115));
    if (returning) continue;
    if (tension > 1) l.heat += ((tension - 0.92) * 0.04) / (1 + 0.26 * s.parts[1]);
    else l.heat = Math.max(0, l.heat - 0.012);
    if (l.heat >= 1) {
      s.snaps++;
      tell(s, b, 'Rope snapped', false);
      damage(s, 1, 'Rope snapped');
      continue;
    }
    // Pull perpendicular to a claw for torque. A second line, a post or a recovery window
    // multiplies the work. A straight line also progresses a job for a new skipper.
    const side = Math.abs(Math.sin(pull - angle(c, t)));
    const leverage = 0.25 + side * (s.rig === 1 ? 1.35 : 1);
    const brace = pivot ? 1.6 : 1;
    const weak = s.phase === 'recover' ? 2 : s.phase === 'aim' ? 1.55 : 1;
    const correct = l.hook === s.removed % 3 ? 1.6 : 0.72;
    work += Math.min(tension, 0.94) * leverage * brace * weak * correct;
  }
  s.cables = s.cables.filter((l) => l.heat < 1);
  if (returning) return;
  const latch = rule(s);
  const holds = [
    s.cables.some((l) => l.hook === s.removed % 3) && (s.phase === 'aim' || s.phase === 'recover'),
    false,
    s.cables.some((l) => l.around >= 0),
    s.cables.length === 2 && s.phase === 'spin',
    s.cables.length === 2 && i.brake && i.reel && s.phase === 'recover',
  ];
  if (!s.latch && holds[latch] && work > 0.05) {
    s.latch = true;
    tell(s, b, 'Lock open');
  }
  s.grip += (work * dt * (2.95 + s.parts[2] * 0.28)) / (1 + s.k * 0.055 + (s.night ? 0.18 : 0));
  if (!s.latch) s.grip = Math.min(70, s.grip);
  if (s.grip >= 100) {
    s.latch = false;
    s.grip = 0;
    s.removed++;
    s.cables = [];
    s.focus = s.removed % 3;
    s.boxes.push({ ...polar(c, angle(c, b), 9), life: 760 });
    s.inv = Math.max(s.inv, 55);
    if (s.removed === s.plates) {
      s.mode = 'tow';
      s.cargo = body(c.x, c.z, c.a);
      s.shots = [];
      s.wave = [];
      s.focus = 0;
      tell(s, c, 'Free! Tow to the pier');
    } else {
      tell(s, c, 'Clasp released');
      s.timer = 140;
      s.phase = 'recover';
    }
  }
}
export function step(s: Tow, i: Command) {
  if (s.mode === 'lost' || s.mode === 'won') return;
  s.t++;
  for (const k of ['cool', 'boost', 'inv', 'alert'] as const) if (s[k]) s[k]--;
  s.events = s.events.filter((e) => --e.life > 0);
  s.wake = s.wake.filter((w) => --w.life > 0);
  const b = s.boat;
  if (i.x || i.z) {
    const a = Math.atan2(i.z, i.x),
      turn = s.rig === 1 ? 0.111 : s.rig === 2 ? 0.062 : 0.083;
    b.a += clamp(delta(a, b.a), -turn, turn);
    push(b, b.a, 0.49 + 0.045 * s.parts[0]);
  }
  if (i.boost && !s.cool) {
    s.cool = (s.rig === 3 ? 130 : 208) - s.parts[0] * 17;
    s.boost = 31;
    push(b, b.a, 11);
  }
  if (s.boost) push(b, b.a, 0.89);
  if (i.swap && s.mode === 'hunt' && s.cables.length < 2) {
    s.focus = (s.focus + 1) % 3;
    if (s.cables.length === 1) {
      s.cables = [];
      trigger(s, s.focus);
    }
  }
  if (i.tow) {
    if (s.cables.length) {
      s.cables = [];
      tell(s, b, 'Lines off');
    } else trigger(s, s.focus);
  }
  if (i.second && s.mode === 'hunt' && s.cables.length) {
    if (s.cables.length === 2) s.cables.pop();
    else trigger(s, (s.cables[0].hook + 1) % 3);
  }
  if (i.wrap && s.cables.length) wrap(s, s.cables[0]);
  // Show slack to provoke a charge. A useful shortcut when waiting for a lock window.
  if (s.phase === 'stalk' && s.cables.length && i.slack && s.mode === 'hunt') {
    if (++s.bait === 32 && s.timer > 28) {
      s.timer = 28;
      tell(s, b, 'Took the bait!');
    }
  } else s.bait = 0;
  if (s.mode === 'hunt') beast(s);
  else {
    s.crab.a += 0.02;
    s.crab.x += 0.13;
    move(s.cargo, 0.96, 13);
    for (const ship of traffic(s))
      if (!s.inv && !s.boost && (dist(ship, s.cargo) < 5.8 || dist(ship, s.boat) < 4.65)) {
        s.penalty += 120;
        s.strikes++;
        s.inv = 95;
        push(s.cargo, ship.dir === 1 ? 0 : Math.PI, 9);
        tell(s, s.cargo, 'Ferry crossing • +2 s', false);
      }
    constrain(s.cargo, 40, 24);
    s.cargo.a += 0.008;
  }
  ropes(s, i);
  if (s.night) push(b, Math.sin(s.t * 0.006) * 3, 0.07);
  move(b, i.brake ? 0.82 : 0.975, s.boost ? 33 : s.rig === 1 ? 14 : 17);
  if (Math.abs(b.x) > 43 || Math.abs(b.z) > 25) {
    if (Math.hypot(b.u, b.v) > 15) damage(s, 1, 'Pier scrape');
    constrain(b, 43, 25);
  }
  if (s.t % 3 === 0 && Math.hypot(b.u, b.v) > 3) s.wake.push({ ...polar(b, b.a, -2.2), life: 68, r: 0.45 });
  s.boxes = s.boxes.filter((q) => {
    if (dist(q, b) < 4) {
      s.loot++;
      s.hull = Math.min(s.max, s.hull + (s.rig === 3 ? 3 : 1));
      tell(s, b, 'Salvage +1');
      return false;
    }
    return --q.life > 0;
  });
  if (s.mode === 'tow' && s.gate < s.gates.length && dist(s.cargo, s.gates[s.gate]) < 9) {
    s.gate++;
    tell(s, b, 'Survey cleared');
    s.loot++;
  }
  if (s.hull <= 0 || (s.rush && elapsed(s) >= cutoff(s) * 60)) {
    s.mode = 'lost';
    s.pay = Math.min(3, s.removed);
  } else if (s.mode === 'tow' && s.gate === s.gates.length && dist(s.cargo, dock) < 8) {
    s.mode = 'won';
    s.grade = 1 + Number(s.rush ? s.strikes === 0 : s.snaps === 0) + Number(elapsed(s) < par(s) * 60);
    s.pay = 5 + s.loot + s.grade + (s.night ? 4 : 0);
  }
}
export const par = (s: Tow) => (s.rush ? 8 + Math.round(s.gates.length * 3.65) : 65 + s.plates * 24 + s.k * 7);
export function cash(s: Tow, f: Profile) {
  if (s.mode !== 'lost' && s.mode !== 'won') return;
  f.scrap += s.pay;
  f.contracts++;
  if (s.mode === 'won') {
    const r = f.records[s.n];
    r.time = Math.min(r.time || Infinity, elapsed(s));
    r.stars = Math.max(s.grade, r.stars);
  }
}
