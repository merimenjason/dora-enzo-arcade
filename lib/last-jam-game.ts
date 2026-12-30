// Last Jam at Kallang. x is metres gained on the pack, y is across the boards
// (0.5 inside to 5.5 outside). No pixels, audio, input devices or wall time here.
import {
  advance,
  captain as squadCaptain,
  grudge,
  clamp,
  counters,
  lineup,
  opp,
  rating,
  scout,
  skaters,
  teams,
  zeros,
  type Club,
} from './last-jam-club.js';
export * from './last-jam-club.js';
export const Hz = 60;
export type Input = {
  up?: boolean;
  down?: boolean;
  push?: boolean;
  brake?: boolean;
  link?: boolean;
  check?: boolean;
  pass?: boolean;
};
export type Mode = 'league' | 'friendly' | 'drill';
export type Rule = 'attack' | 'guard';
export const drills = [
  {
    name: 'Fresh wheels',
    key: '↑ ↓',
    line: 'Move across all six lanes. Touch the open wood beyond two red walls.',
    tip: 'Your gold star is the skater you control. Hold → for speed.',
    goal: 2,
  },
  {
    name: 'Human catapult',
    key: 'Hold SPACE, let go',
    line: 'Wind the throw. Release on yellow just before the wall to smash through it.',
    tip: 'Watch the strip at the bottom. A charged throw protects you for just over a second.',
    goal: 1,
  },
  {
    name: 'Make a hole',
    key: 'X',
    line: 'Skate right at a blocker. Hit X when their feet light up.',
    tip: 'Checks buy you a clear path but cost speed.',
    goal: 1,
  },
  {
    name: 'Star pass',
    key: 'C',
    line: 'Hand off the scoring sash with a red wall almost on you.',
    tip: 'The other Volt must be ahead of the wall. Wait for the PASS! call.',
    goal: 1,
  },
  {
    name: 'The last line',
    key: 'Tap SPACE',
    line: 'Match the rival’s lane. Brace as their wheels reach your glowing strip.',
    tip: 'You control the skater with the gold star. A new skater takes each rush.',
    goal: 1,
  },
  {
    name: 'Sell the fake',
    key: '↑ then ↓, or reverse',
    line: 'Draw the wall to your lane. Cut away inside the last 1.2 seconds.',
    tip: 'Let them shadow you. As soon as CUT appears, dart the opposite way.',
    goal: 1,
  },
];
export type EventKind =
  'whip' | 'pass' | 'hit' | 'point' | 'stop' | 'fail' | 'cut' | 'buzzer' | 'warning' | 'check';
export type Wall = {
  x: number;
  id: number;
  lanes: number[];
  riders: number[];
  plan: number;
  base: number;
  direction: number;
  lock: number;
  bait: number;
  behaviour: number;
};
type Rush = {
  lane: number;
  intent: number;
  from: number;
  remaining: number;
  duration: number;
  shift: number;
  number: number;
};
export type Run = ReturnType<typeof create>;
export function create(c: Club, mode: Mode = 'league', id = opp(c), drill = 0, seed = 1) {
  const people = lineup(c);
  const vet = mode === 'league' ? (c.week >= 7 ? 1 : 0) + Math.min(c.season - 1, 3) * 0.65 : 0;
  const difficulty =
    mode === 'drill' ? 0 : clamp(id * 0.12 + vet * 0.17 + (c.week >= 14 && mode === 'league' ? 0.18 : 0), 0, 1.25);
  const teamStat = (key: 'pace' | 'guard' | 'link') => people.map((i) => rating(c, i, key));
  const roster = skaters.map((_, j) => j).filter((j) => j >= 2 && !people.includes(j));
  // A released captain's understudy takes the colours if the captain has transferred.
  const captain = squadCaptain(c, id);
  const rivals = roster
    .filter((j) => j !== captain && !c.owned.slice(5).includes(j))
    .sort((a, b) => Math.sin(a * 13 + id * 2) - Math.sin(b * 13 + id * 2));
  // There will always be a reserve starter. For a full market use visiting skaters in the back row.
  for (const j of roster) if (rivals.length < 2 && j !== captain && !rivals.includes(j)) rivals.push(j);
  const g = {
    mode,
    id,
    drill,
    seed: (seed + id * 200 + 13 * c.week + c.won * 53 + c.losses * 29) >>> 0,
    handicap: c.assisted && mode !== 'drill',
    difficulty,
    people,
    rivals,
    captain,
    formation: c.formation,
    pace: teamStat('pace'),
    guard: teamStat('guard'),
    link: teamStat('link'),
    counter: mode === 'league' && c.week > 0 ? scout(c) : -1,
    rivalry: mode === 'league' && grudge(c, id),
    stage: c.week,
    shift: 0,
    half: 1,
    kind: 'attack' as Rule,
    phase: 'skating' as 'skating' | 'break' | 'done',
    clock: 0,
    duration: 0,
    t: 0,
    tie: false,
    decider: false,
    win: false,
    settled: false,
    score: 0,
    them: 0,
    carrier: 0,
    lane: 3,
    side: 0,
    mate: 3,
    distance: 0,
    velocity: 8,
    elapsed: 0,
    energy: [100, 100],
    charge: 0,
    shield: 0,
    throwCd: 0,
    passCd: 0,
    hitCd: 0,
    heat: 0,
    flame: 0,
    knock: 0,
    brace: 0,
    reach: 0,
    pop: 0,
    streak: 0,
    nextWall: 25,
    serial: 0,
    walls: [] as Wall[],
    fallen: [] as { who: number; x: number; y: number; age: number }[],
    rush: { lane: 3, intent: 3, from: 3, remaining: 0, duration: 1, shift: 0, number: 0 } as Rush,
    stats: {
      cleared: 0,
      throws: 0,
      slings: 0,
      hits: 0,
      braced: 0,
      perfect: 0,
      steals: 0,
      checks: 0,
      swaps: 0,
      streak: 0,
      fakes: 0,
      jams: 0,
    },
    habits: zeros(5),
    progress: 0,
    events: [] as { text: string; kind: EventKind; at: number }[],
    box: [] as number[][],
    previous: {} as Input,
  };
  startShift(g);
  return g;
}
function rand(g: Run) {
  g.seed = (Math.imul(g.seed, 1664525) + 1013904223) >>> 0;
  return g.seed / 4294967296;
}
function emit(g: Run, kind: EventKind, text: string) {
  g.events.push({ text, kind, at: g.t });
  if (g.events.length > 18) g.events.shift();
}
export const lane = (x: number) => clamp(x, 0.5, 5.5);
const approach = (a: number, b: number, step: number) => a + clamp(b - a, -step, step);
const talent = (g: Run, id: number) => g.people.includes(id);
const weight = (g: Run, ratings: number[]) => ratings[g.carrier] * 0.5 + (ratings[2] + ratings[3]) * 0.25;
export const throwLength = (g: Run) => Math.round(39 - weight(g, g.link) * 1.6 - (g.handicap ? 6 : 0));
export const brakeRange = (g: Run) =>
  (g.counter === 4 ? 2.9 : 5.5) +
  (talent(g, 8) ? 1.55 : 0) +
  weight(g, g.guard) * 0.34 +
  (g.formation === 1 ? 1.8 : 0) +
  (g.handicap ? 2 : 0);
export const handRange = (g: Run) =>
  (g.counter === 3 ? 3.8 : g.formation === 2 ? 8.7 : 6.5) + (talent(g, 6) ? 1.6 : 0);
export const defWidth = (g: Run) =>
  0.55 +
  (talent(g, 10) ? 0.17 : 0) +
  weight(g, g.guard) * 0.085 +
  (g.formation === 1 ? 0.22 : 0) +
  (g.handicap ? 0.23 : 0);
export const braceWindow = (g: Run) =>
  Math.round(12 + (talent(g, 5) ? 4 : 0) + weight(g, g.guard) * 1.25 + (g.handicap || g.mode === 'drill' ? 8 : 0));
export const rushSize = (g: Run) => (g.tie ? 3 : g.mode === 'drill' ? 8 : g.mode === 'friendly' ? 6 : 10);
export const rushTime = (g: Run) => Math.round((3.35 - g.difficulty * 0.71 + (g.mode === 'drill' ? 0.4 : 0)) * Hz);
export const opponentName = (g: Run) => skaters[g.captain].name;
export const planName = (g: Run) => (g.counter < 0 ? teams[g.id].twist : counters[g.counter]);
function nextRush(g: Run, n: number) {
  // Paired changes of pace keep a grudge match fair on the clock.
  const style =
    g.rivalry && n < rushSize(g) - (rushSize(g) % 2)
      ? (n % 2 === 0 ? 1 : -1) * (Math.floor(n / 2) % 2 === 0 ? -1 : 1)
      : 0;
  const duration = rushTime(g) + style * (22 + Math.round(g.difficulty * 12)),
    move =
      g.mode !== 'drill' &&
      (g.id === 1 || g.id === 4 || g.id === 6 || g.stage >= 7) &&
      rand(g) < 0.55 + g.difficulty * 0.25;
  const from = 0.6 + Math.floor(rand(g) * 6) * 0.96;
  const intent = move ? lane(from + (from > 3 ? -1 : 1) * (1.45 + rand(g) * 1.22)) : from;
  const shift = Math.floor(duration * (g.id === 4 ? 0.67 : g.rivalry ? 0.56 : 0.48));
  g.rush = { from, intent, lane: from, number: n, remaining: duration, duration, shift };
  g.carrier = g.mode === 'drill' ? 0 : (n + g.shift) % 4;
  g.brace = 0;
  g.throwCd = 0;
}
function startShift(g: Run) {
  g.phase = 'skating';
  g.kind =
    g.mode === 'drill'
      ? g.drill === 4
        ? 'guard'
        : 'attack'
      : g.shift === 1 || g.shift === 2
        ? 'guard'
        : 'attack';
  g.half = g.shift >= 2 ? 2 : 1;
  g.carrier = g.mode === 'drill' ? 0 : g.shift === 3 ? 1 : 0;
  g.distance = 0;
  g.velocity = 8;
  g.lane = 3;
  g.mate = 3;
  g.side = 0;
  g.elapsed = 0;
  g.energy = [100, 100];
  g.heat = g.flame = 0;
  g.charge = g.shield = g.throwCd = g.passCd = g.hitCd = g.knock = g.brace = g.reach = g.pop = g.streak = 0;
  g.walls = [];
  g.nextWall = 26;
  g.serial = 0;
  g.fallen = [];
  g.previous = {};
  g.events = [];
  if (g.kind === 'guard') nextRush(g, 0);
  else fill(g);
  g.duration = g.clock =
    g.kind === 'guard'
      ? rushSize(g) * rushTime(g)
      : (g.tie ? 11 : g.mode === 'drill' ? 28 : g.mode === 'friendly' ? 24 : 42) * Hz;
}
export function resume(g: Run, formation: number = g.formation) {
  if (g.phase !== 'break') return;
  g.shift++;
  if ([0, 1, 2].includes(formation)) g.formation = formation;
  startShift(g);
}
function closeShift(g: Run) {
  g.box.push([g.score, g.them]);
  const over = g.mode === 'drill' || g.shift === 3 || (g.mode === 'friendly' && g.shift === 1);
  if (over && g.mode !== 'drill' && g.score === g.them && !g.tie) {
    // A tied game is decided by three defensive rushes and one eleven-second reply.
    g.tie = true;
    g.shift = 1;
    g.phase = 'break';
  } else {
    if (over && g.mode !== 'drill' && g.tie && g.them === g.score) {
      // A tied extra-time score goes to the defending side (Voltage) on a majority of clean stops.
      if (g.stats.perfect * 2 >= g.stats.jams) g.score++;
      else g.them++;
      g.decider = true;
    }
    g.phase = over ? 'done' : 'break';
    g.win = g.mode === 'drill' ? g.progress >= drills[g.drill].goal : g.score > g.them;
  }
  emit(g, 'buzzer', g.phase === 'done' ? 'Full time' : 'Shift over');
}
function fill(g: Run) {
  while (g.nextWall < g.distance + 64) {
    const j = g.serial++,
      drill = g.mode === 'drill';
    const effective = drill ? (g.drill === 5 ? 1 : 0) : g.id === 6 ? Math.floor(rand(g) * 6) : g.id;
    const n = effective === 3 || (!drill && g.difficulty > 0.8 && j % 3 === 1) ? 3 : 2;
    const base = drill ? 3 : g.counter === 0 ? 1.5 : g.counter === 1 ? 4.5 : 1.15 + rand(g) * 3.7;
    const w: Wall = {
      x: g.nextWall,
      id: j,
      base,
      lanes: [],
      riders: [g.captain, g.rivals[j % g.rivals.length], g.rivals[(j + 1) % g.rivals.length]].slice(0, n),
      plan: base,
      direction: base >= 3 ? -1 : 1,
      lock: 0,
      bait: 0,
      behaviour: effective,
    };
    place(g, w);
    g.walls.push(w);
    // Rematches test a second line arriving on the heels of the first.
    const double = g.mode === 'league' && g.stage >= 7 && j % 4 === 1;
    g.nextWall += drill ? 33 : double ? 19 : 37 + rand(g) * 7 + 2 * g.difficulty;
  }
}
function place(g: Run, w: Wall) {
  const distance = w.x - g.distance;
  if (distance < 15 && !w.lock) {
    w.bait = g.lane;
    w.lock = 1;
  }
  let centre = w.base,
    spacing = 1.09;
  if (w.behaviour === 1) centre = w.lock ? w.bait : g.lane;
  if (w.behaviour === 2) spacing = 1.1 + clamp((22 - distance) * 0.16, 0, 2.8);
  if (w.behaviour === 4) centre = w.lock ? w.bait : w.base;
  if (w.behaviour === 5) centre = w.base + Math.sin(distance * 0.11 + w.id) * 0.95;
  if (w.behaviour === 3) centre = w.base + Math.sin(distance * 0.16 + w.id) * 0.45;
  if (g.counter === 3 && distance < 17) centre += clamp(g.mate - centre, -0.6, 0.6);
  const mid = (w.riders.length - 1) * 0.5;
  centre = clamp(centre, 0.5 + spacing * mid, 5.5 - spacing * mid);
  w.plan = approach(
    w.plan,
    centre,
    w.lanes.length ? (0.036 + g.difficulty * 0.02) * (w.behaviour === 4 && w.lock ? 2 : 1) : 10,
  );
  w.lanes = w.riders.map((_, j) => lane(w.plan + (j - mid) * spacing));
}
export function occupied(g: Run, w: Wall, pos = g.lane) {
  const limit = 0.69 + 0.12 * g.difficulty - (g.handicap ? 0.14 : 0);
  return w.lanes.findIndex((n) => Math.abs(n - pos) < limit);
}
function score(g: Run, w: Wall, reason: 'sash' | 'check' | 'throw' | 'cut' | 'clear' | 'hit') {
  const s = g.stats;
  const collided = reason === 'hit';
  if (collided) {
    g.knock = talent(g, 12) ? 16 : 33;
    g.velocity = 3;
    g.energy[g.carrier] = Math.max(0, g.energy[g.carrier] - 14);
    g.streak = 0;
    g.heat = 0;
    g.charge = 0;
    s.hits++;
    emit(g, 'hit', 'Caught by ' + skaters[w.riders[0]].name);
  } else {
    const bonus = ++g.streak % 3 === 0 ? 1 : 0;
    const pts = 2 + bonus + Number(reason === 'cut' && talent(g, 3));
    g.score += pts;
    s.cleared++;
    s.streak = Math.max(g.streak, s.streak);
    g.habits[g.lane < 3 ? 0 : 1]++;
    const desc = {
      sash: 'Sash steal',
      check: 'Through the wall',
      throw: 'Slingshot',
      cut: 'Sold the fake',
      clear: 'Clean pass',
    }[reason];
    if (reason === 'check') {
      s.checks++;
      g.habits[4] += 2;
      g.progress += Number(g.drill === 2);
    }
    if (reason === 'sash') {
      s.steals++;
      g.progress += Number(g.drill === 3);
    }
    if (reason === 'throw') {
      s.slings++;
      g.progress += Number(g.drill === 1);
    }
    if (reason === 'cut') {
      s.fakes++;
      g.progress += Number(g.drill === 5);
    }
    if (g.drill === 0) g.progress++;
    const spark = g.mode !== 'drill' && reason !== 'clear' && g.flame === 0;
    if (spark) {
      g.heat++;
      if (g.heat === 3) {
        g.flame = talent(g, 11) ? 300 : 240;
        g.heat = 0;
      }
    }
    emit(
      g,
      reason === 'check' ? 'check' : reason === 'cut' ? 'cut' : 'point',
      (spark && g.flame ? 'THUNDER LAP' : desc) + ' +' + pts + (bonus ? '  ★' : ''),
    );
  }
  w.riders.forEach((who, i) =>
    g.fallen.push({ who, x: w.x, y: w.lanes[i], age: reason === 'check' || reason === 'throw' ? 1 : -60 }),
  );
  g.walls.shift();
}
function drive(g: Run, i: Input, check: boolean, pass: boolean) {
  const energy = g.energy[g.carrier],
    skill = weight(g, g.pace);
  const push = i.push && !i.brake && energy > 2 && !g.charge;
  const target = g.knock
    ? 4
    : g.flame
      ? 19
      : i.brake
        ? 6
        : 8.6 +
          skill * 0.3 +
          (push ? (g.formation === 0 ? 3.2 : g.formation === 1 ? 2.45 : 2.8) : 0) +
          (g.shield ? 5.5 : 0) +
          (g.reach ? 1 : 0);
  g.velocity = approach(g.velocity, target, 0.09 + 0.012 * skill);
  g.distance += g.velocity / Hz;
  g.mate = lane(approach(g.mate, g.lane + (g.lane < 3 ? 1.25 : -1.25), 0.055));
  g.energy[g.carrier] = clamp(
    energy + (push ? (talent(g, 9) ? -0.19 : -0.265) : g.charge ? -0.09 : i.brake ? 0.48 : 0.109),
    0,
    100,
  );
  g.energy[1 - g.carrier] = clamp(g.energy[1 - g.carrier] + 0.22, 0, 100);
  fill(g);
  for (const w of g.walls) place(g, w);
  const w = g.walls[0],
    d = w.x - g.distance;
  if (g.t > 1 && g.knock === 0) {
    if (i.link && !g.flame && !g.throwCd && !g.charge && energy > 12) g.charge = 1;
    if (g.charge && i.link) g.charge++;
    if (g.charge && !i.link) {
      const clean = g.charge >= throwLength(g) && g.charge <= throwLength(g) + 36;
      g.throwCd = clean ? (talent(g, 7) ? 153 : 200) : 72;
      g.charge = 0;
      if (clean) {
        g.shield = Math.round(
          63 + 3 * weight(g, g.link) + (g.formation === 0 ? 14 : 0) - (g.counter === 2 ? 29 : 0),
        );
        g.velocity = 16.8;
        g.stats.throws++;
        g.habits[2] += 2;
        g.energy[g.carrier] = Math.max(0, energy - 17);
        emit(g, 'whip', 'Let it fly!');
      } else emit(g, 'warning', 'Release in yellow');
    }
    if (g.charge > throwLength(g) + 36) {
      g.charge = 0;
      g.throwCd = 90;
      emit(g, 'warning', 'Grip slipped');
    }
    if (pass && !g.flame && !g.passCd && !g.charge && g.shield === 0) {
      g.carrier = 1 - g.carrier;
      g.stats.swaps++;
      g.habits[3] += 2;
      const p = g.lane;
      g.lane = g.mate;
      g.mate = p;
      g.side = 0;
      g.reach = 37;
      g.passCd = (g.formation === 2 ? 220 : 330) - (talent(g, 13) ? 70 : 0);
      if (talent(g, 4)) g.energy = g.energy.map((e) => Math.min(100, e + 12));
      emit(g, 'pass', 'Sash to ' + skaters[g.carrier].name);
      if (d <= handRange(g)) {
        g.distance += handRange(g);
        score(g, w, 'sash');
        return;
      }
    }
    if (check && !g.flame && !g.hitCd && !g.shield && !g.charge) {
      g.hitCd = 126;
      g.pop = 23;
      if (d <= brakeRange(g) && occupied(g, w) >= 0) {
        g.velocity = Math.max(4, g.velocity - (g.carrier === 1 ? 2 : 4));
        score(g, w, 'check');
        return;
      }
      g.velocity = Math.max(3, g.velocity - 4);
      emit(g, 'warning', 'Missed check');
    }
  }
  if (d <= 0) {
    const gap = occupied(g, w) < 0;
    score(
      g,
      w,
      g.flame
        ? 'clear'
        : g.shield
          ? 'throw'
          : !gap
            ? 'hit'
            : Math.abs(g.lane - w.bait) > 1.65 && w.lock && Math.abs(w.bait - w.plan) < 1
              ? 'cut'
              : 'clear',
    );
  }
}
function defend(g: Run, i: Input) {
  const r = g.rush;
  const time = --r.remaining;
  g.distance += 9 / Hz;
  g.velocity = 9;
  if (r.duration - time >= r.shift) r.lane = approach(r.lane, r.intent, 0.067 + g.difficulty * 0.03);
  if (i.link && !g.previous.link && !g.throwCd) {
    g.brace = braceWindow(g);
    g.throwCd = 59;
  }
  if (time > 0) return;
  const gap = Math.abs(g.lane - r.lane),
    width = defWidth(g);
  const heavy = g.rivalry || g.id === 5 || g.difficulty >= 1 || (g.id === 6 && r.number % 2 === 1);
  const perfect = g.brace > 0 && gap <= width + 0.55;
  const tight = gap <= width * 0.69;
  const points = perfect ? 0 : tight && !heavy ? 1 : gap <= width ? 2 : 3;
  if (perfect) {
    g.stats.perfect++;
    g.progress++;
    emit(g, 'stop', 'Stuffed!  +0');
  } else if (points === 3) emit(g, 'fail', opponentName(g) + ' slips by +3');
  else emit(g, 'warning', 'Glancing hit +' + points);
  if (points < 3) g.stats.braced++;
  g.them += points;
  g.stats.jams++;
  nextRush(g, r.number + 1);
}
export function step(g: Run, i: Input = {}) {
  if (g.phase !== 'skating') return;
  g.t++;
  g.elapsed++;
  g.clock--;
  for (const key of ['passCd', 'hitCd', 'throwCd', 'pop', 'reach', 'knock', 'shield', 'brace', 'flame'] as const)
    g[key] = Math.max(0, g[key] - 1);
  const dir = Number(!!i.down) - Number(!!i.up);
  const traction =
    (3.65 +
      (g.kind === 'attack' && g.carrier === 0 ? 0.33 : 0) +
      weight(g, g.pace) * 0.28 +
      (g.formation === 2 ? 0.69 : 0)) *
    (g.knock ? 0.47 : g.brace ? 0.52 : g.charge ? 0.71 : 1);
  g.side = approach(g.side, dir * traction, (dir ? 0.42 : 0.63) * (g.mode === 'drill' ? 1.25 : 1));
  g.lane = lane(g.lane + g.side / Hz);
  if (g.lane === 0.5 || g.lane === 5.5) g.side = 0;
  g.fallen = g.fallen.filter((b) => {
    b.age++;
    return b.age !== 0 && b.age < 60 && b.x > g.distance - 19;
  });
  if (g.kind === 'attack') drive(g, i, !!i.check && !g.previous.check, !!i.pass && !g.previous.pass);
  else defend(g, i);
  g.previous = { ...i };
  if (g.clock <= 0 || (g.mode === 'drill' && g.progress >= drills[g.drill].goal)) closeShift(g);
}
export function prompt(g: Run) {
  const w = g.walls[0],
    d = w ? w.x - g.distance : 100;
  if (g.kind === 'guard') {
    if (g.brace) return 'HOLD THE LINE';
    if (g.rush.remaining <= braceWindow(g)) return 'SPACE  •  BRACE!';
    return Math.abs(g.rush.lane - g.lane) < defWidth(g) ? 'WATCH FOR THE CUT' : 'MATCH THE PINK LANE';
  }
  if (g.knock) return 'GET UP!';
  if (!g.charge && !g.throwCd && g.energy[g.carrier] <= 12) return 'REST OR SWAP';
  if (g.flame) return 'THUNDER LAP!';
  if (g.charge >= throwLength(g)) return 'RELEASE!';
  if (g.charge) return 'WIND UP…';
  if (g.shield) return 'WHIP!';
  if (g.drill === 1 && d < 20 && g.mode === 'drill') return 'HOLD SPACE';
  if (!g.hitCd && d <= brakeRange(g) && occupied(g, w) >= 0 && !(g.mode === 'drill' && g.drill === 3))
    return 'X  •  CHECK!';
  if (!g.passCd && d <= handRange(g)) return 'C  •  PASS!';
  if ((w?.behaviour === 4 || w?.behaviour === 1) && w?.lock) return 'CUT!';
  return '';
}
export function challenge(g: Run) {
  const s = g.stats;
  return [
    s.slings > 0,
    s.checks >= 3,
    s.steals >= 2,
    s.perfect > 0,
    s.streak >= 4,
    s.fakes > 0,
    g.score - g.them >= 5,
  ][g.id];
}
export type Report = { headline: string; copy: string; cash: number; exhausted: string; medal: boolean };
export function settle(c: Club, g: Run): Report | null {
  if (g.phase !== 'done' || g.settled) return null;
  g.settled = true;
  if (g.mode === 'drill') {
    const first = g.win && (c.course & (1 << g.drill)) === 0;
    if (first) {
      c.course |= 1 << g.drill;
      c.money += 12;
    }
    return {
      headline: g.win ? 'DRILL PASSED' : 'GO AGAIN',
      copy: drills[g.drill].tip,
      cash: first ? 12 : 0,
      exhausted: '',
      medal: false,
    };
  }
  const headline = g.win ? teams[g.id].headline : teams[g.id].code + ' STEAL THE SHOW';
  const copy = g.win
    ? g.stats.streak >= 5
      ? 'Five clean breaks in a row. The crowd has stopped pretending to sit down.'
      : 'The price of a front-row ticket just doubled. Mr Goh insists this is temporary.'
    : g.stats.hits > 4
      ? 'The medical staff report a sudden shortage of ice packs. Try passing the sash at the wall.'
      : 'Ah Ma has asked for all complaints in writing. Bring a pencil.';
  const result = { headline, copy, cash: 0, exhausted: '', medal: challenge(g) };
  if (g.mode !== 'league' || c.ending) return result;
  const bank =
    35 +
    (talent(g, 2) ? Math.min(18, 3 * g.stats.checks) : 0) +
    Number(g.win) * (g.rivalry ? 55 : 35) +
    Math.min(17, g.stats.perfect) +
    15 * Number(result.medal);
  c.money += bank;
  result.cash = bank;
  c.best = Math.max(c.best, g.stats.streak);
  c.won += Number(g.win);
  c.losses += Number(!g.win);
  c.rivals[g.id] += g.win ? 1 : 2;
  c.habits = c.habits.map((v, k) => Math.floor(v * 0.38) + g.habits[k]);
  if (c.week < 14) c.medals[c.week] = Number(result.medal);
  c.stats[g.id] = Math.max(c.stats[g.id], g.score);
  for (const i of c.owned) {
    c.strain[i] = Math.max(0, c.strain[i] - 1);
    if (g.people.includes(i)) c.xp[i]++;
  }
  if (g.stats.hits >= 3 || (g.stats.perfect < 3 && g.stats.braced <= 6)) {
    const who = g.people[(g.stats.hits + g.stats.jams + c.week) % 4];
    c.strain[who] = 2;
    result.exhausted = skaters[who].name;
  }
  c.history.unshift((g.rivalry ? '★ ' : '') + headline + ' • ' + g.score + '–' + g.them + ' / ' + stageLabel(g));
  c.history.length = Math.min(24, c.history.length);
  advance(c, g.win);
  return result;
}
const stageLabel = (g: Run) => (g.stage >= 14 ? 'PLAYOFFS' : 'WEEK ' + (g.stage + 1));
