// The Midnight Run is a separate save slot. Economy, equipment and relics
// travel between the two circuits and the single-bout tournament.
import { ARENAS, BUILDS, CORES, TIPS, type BossPatternKind, type Loadout } from './gasing-data.js';
import { startArenaMatch, type GasingState, type MatchSummary } from './gasing-game.js';
import {
  CONDITIONS,
  DISTRICTS,
  MATERIALS,
  SPINNERS,
  type Goal,
  type Rule,
  type Style,
} from './gasing-ledger.js';
export { MATERIALS } from './gasing-ledger.js';

export const CAREER_KEY = 'crown-of-the-gasing-career-v1';
const LAST = SPINNERS.length - 1;
const TARGET = [1, 2, 2, 3];
const MODIFIERS: Rule[] = ['spring', 'brass', 'thin-air', 'flux'];
type Read = 'ring' | 'rush' | 'guard' | 'lost' | '';

interface Run {
  focus: number;
  // Arrays are indexed by spinner. Wins count complete series, never rounds.
  wins: number[];
  losses: number[];
  you: number[];
  them: number[];
  played: number[];
  contracts: boolean[];
  last: Read[];
  borrow: boolean;
  signed: number; // -1 for a rotating prototype, otherwise a sealed contract
  ceremony: boolean;
}

export interface CareerSave extends Run {
  season: 1 | 2;
  archive?: Run;
}

export interface CareerBout {
  id: number;
  season: 1 | 2;
  played: number;
  round: number;
  toWin: number;
  you: number;
  them: number;
  clears: number;
  name: string;
  top: string;
  line: string;
  winLine: string;
  lossLine: string;
  tip: string;
  reaction: string;
  contract: boolean;
  condition: string;
  reward: number;
  loadout: Loadout;
  rivalLoadout: Loadout;
  openingDuel: boolean;
  difficulty: number;
  style: Style;
  modifier?: Rule;
}

function blankRun(): Run {
  const zeros = () => SPINNERS.map(() => 0);
  return {
    focus: 0,
    wins: zeros(),
    losses: zeros(),
    you: zeros(),
    them: zeros(),
    played: zeros(),
    contracts: SPINNERS.map(() => false),
    last: SPINNERS.map(() => ''),
    borrow: false,
    signed: -1,
    ceremony: false,
  };
}

export function freshCareer(): CareerSave {
  return { ...blankRun(), season: 1 };
}

export function careerFace(id: number): string {
  const d = Math.floor(id / 4);
  return '/art/gasing/' + (id % 4 === 3 ? 'portrait-' + (2 + d) : 'rival-' + (3 * d + (id % 4))) + '.webp';
}

export function available(c: Run, id: number): boolean {
  if (!Number.isInteger(id) || id < 0 || id > LAST) return false;
  const start = id - (id % 4);
  if (start > 0 && !c.wins[start - 1]) return false;
  return id % 4 < 3 || c.wins.slice(start, id).every((x) => x > 0);
}

function cleanRun(raw: unknown): Run {
  const run = blankRun();
  if (!raw || typeof raw !== 'object') return run;
  const obj = raw as Partial<Run>;
  function count(value: unknown, max = 99999999) {
    return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max ? value : 0;
  }
  // Walk in route order so corrupt / orphaned wins cannot skip the gates.
  for (let id = 0; id <= LAST; id++) {
    if (!available(run, id)) continue;
    const max = TARGET[id % 4] - 1;
    run.wins[id] = count(obj.wins?.[id]);
    run.losses[id] = count(obj.losses?.[id]);
    run.played[id] = count(obj.played?.[id]);
    run.you[id] = count(obj.you?.[id], max);
    run.them[id] = count(obj.them?.[id], max);
    run.contracts[id] = !!run.wins[id] && obj.contracts?.[id] === true;
    const read = obj.last?.[id];
    if (read && ['ring', 'rush', 'guard', 'lost'].includes(read)) run.last[id] = read;
  }
  run.focus = available(run, count(obj.focus)) ? count(obj.focus) : 0;
  run.borrow = obj.borrow === true;
  if (obj.signed !== undefined && Number.isInteger(obj.signed) && run.contracts[obj.signed])
    run.signed = obj.signed;
  run.ceremony = !!run.wins[LAST] && obj.ceremony === true;
  return run;
}

export function parseCareer(raw: unknown): CareerSave {
  const obj = raw as Partial<CareerSave> | null;
  const active = cleanRun(raw);
  if (obj?.season === 2) {
    const archive = cleanRun(obj.archive);
    return archive.wins[LAST] ? { ...active, season: 2, archive } : { ...archive, season: 1 };
  }
  return obj?.archive && active.wins[LAST]
    ? { ...active, season: 1, archive: cleanRun(obj.archive) }
    : { ...active, season: 1 };
}

export function readCareer(): CareerSave {
  try {
    const raw = window.localStorage.getItem(CAREER_KEY);
    if (raw) return parseCareer(JSON.parse(raw));
  } catch {
    /* Private mode, blocked storage or malformed JSON. */
  }
  return freshCareer();
}

export function writeCareer(c: CareerSave): void {
  try {
    window.localStorage.setItem(CAREER_KEY, JSON.stringify(c));
  } catch {
    /* Session only. */
  }
}

// A circuit swap preserves every unfinished series and contract on both sides.
export function switchCircuit(c: CareerSave): CareerSave {
  const { season, archive, ...current } = c;
  if (season === 1 && !c.wins[LAST]) return c;
  return { ...(archive ?? blankRun()), season: season === 1 ? 2 : 1, archive: { ...current, ceremony: false } };
}

const SCOUTING: Record<BossPatternKind, string> = {
  mortar: 'Bait the charge. Dash head-on at the flash to counter.',
  squall: 'Dodge across the rush. A straight retreat can cost you the rim.',
  decoy: 'Break the mirror images for extra spin, then hit the real top.',
  magnet: 'Keep moving across the pull. Break away before the next lunge.',
  kilnwave: 'Dodge a charge to expose the core. Dash through fire rings.',
  twins: 'Dash through the tether to stun both. Then isolate one.',
  imperial: 'Stay close to centre. Wait for the charge before committing to a counter.',
};

function response(kit: Loadout): string {
  if (kit.tip === 'diamond') return 'A diamond tip? Keep that thing away from my floor.';
  if (kit.core === 'ember') return 'Ember core. I’ll be counting every clash.';
  if (kit.core === 'monsoon') return 'Copper in this weather? You came prepared.';
  if (kit.core === 'lodestone') return 'That lodestone is making my fillings hum.';
  if (kit.tip === 'twinedge') return 'Two edges on one pivot. Which one do I watch?';
  switch (kit.crown) {
    case 'porcelain':
      return 'Porcelain! Shall I fetch a dustpan?';
    case 'ironwood':
      return 'Ironwood. I see you came to move furniture.';
    case 'astrolabe':
      return 'Brass like that deserves a better polish.';
    case 'dragon':
      return 'All that gold, and you still take the bus?';
    default:
      return 'Still spinning teak? Just like your Ah Ma.';
  }
}

export function prototype(id: number, season: 1 | 2) {
  // Give a hands-on preview of five hidden Forge builds before purchase.
  const rotation = season === 1 ? [0, 1, 2, 3, 4, 1, 3] : [3, 2, 1, 4, 0, 3, 4];
  return BUILDS[rotation[Math.floor(id / 4)]];
}

export function loaner(c: CareerSave, id: number): Loadout {
  return { ...(c.contracts[c.signed] ? SPINNERS[c.signed] : prototype(id, c.season)).kit };
}

export function nextBout(c: CareerSave, id: number, contract: boolean, owned: Loadout): CareerBout {
  if (!available(c, id) || (contract && !c.wins[id])) throw new Error('Locked career bout');
  const spinner = SPINNERS[id];
  const district = Math.floor(id / 4);
  const rank = id % 4;
  const plus = c.season === 2;
  const clears = c.wins[id];
  const you = contract ? 0 : c.you[id];
  const them = contract ? 0 : c.them[id];
  const toWin = contract ? 1 : TARGET[rank];
  const loadout = contract ? { ...spinner.kit } : c.borrow ? loaner(c, id) : { ...owned };
  const rivalLoadout = { ...spinner.kit };
  let style = spinner.style;
  let reaction = '';
  if (plus) {
    // The prototypes have mismatched cores and a changing house rule.
    const core = CORES.findIndex((part) => part.id === spinner.kit.core);
    const tip = TIPS.findIndex((part) => part.id === spinner.kit.tip);
    rivalLoadout.core = CORES[(core + 1 + rank) % CORES.length].id;
    rivalLoadout.tip = TIPS[(tip + 1 + (district % 4)) % TIPS.length].id;
  }
  if (!contract) {
    // A rival that lost a round studies how it ended. Masters keep their
    // signature movement but can re-fit their kit between rounds.
    switch (c.last[id]) {
      case 'ring':
        if (style !== 'master') style = 'sentinel';
        if (spinner.kit.crown === 'ironwood') {
          rivalLoadout.crown = 'astrolabe';
          reaction = 'Last ring-out → brass stabiliser';
        } else {
          rivalLoadout.crown = 'ironwood';
          reaction = 'Last ring-out → heavier crown';
        }
        break;
      case 'guard':
        if (style !== 'master') style = 'trickster';
        rivalLoadout.core = spinner.kit.core === 'lotus' ? 'lodestone' : 'lotus';
        reaction = 'Last counter → ' + (rivalLoadout.core === 'lotus' ? 'Lotus' : 'Lodestone') + ' core';
        break;
      case 'rush':
        if (style !== 'master') style = 'hunter';
        rivalLoadout.core = spinner.kit.core === 'ember' ? 'lodestone' : 'ember';
        reaction = 'Last win → ' + (rivalLoadout.core === 'ember' ? 'Ember' : 'Lodestone') + ' core';
        break;
    }
  }
  const modifier = contract
    ? spinner.rule
    : plus
      ? MODIFIERS[(district + rank + you + them + clears) % MODIFIERS.length]
      : clears
        ? spinner.rule
        : undefined;
  // Retries keep the introductory rules until the player actually beats Pip.
  const openingDuel = id === 0 && !plus && !contract && clears === 0;
  const base = (rank === 3 ? 1 : [0.76, 0.84, 0.91][rank]) + (plus ? 0.16 : 0);
  const difficulty = openingDuel
    ? 0.68
    : Math.min(1.38, base + (contract ? 0.08 : Math.min(0.16, clears * 0.06) + you * 0.035));
  const reward = contract
    ? c.contracts[id]
      ? 0
      : 34 + district * 4 + rank * 3
    : clears
      ? 8 + rank * 2
      : 10 + district * 2 + rank * 4 + (rank === 3 ? 28 : 0);
  const knowsYou = clears || you || plus;
  const line =
    contract || (knowsYou && !them) ? spinner.grudge : c.played[id] > 0 ? response(loadout) : spinner.line;
  return {
    id,
    season: c.season,
    played: c.played[id],
    round: you + them + 1,
    toWin,
    you,
    them,
    clears,
    name: spinner.name,
    top: spinner.top + (plus ? ' Mk II' : ''),
    line,
    winLine: spinner.winLine,
    lossLine: spinner.lossLine,
    tip: openingDuel
      ? 'Aim at Pip. When his red line turns gold, tap Dash to counter.'
      : SCOUTING[spinner.pattern],
    contract,
    reaction,
    condition: contract ? CONDITIONS[spinner.goal] : '',
    reward,
    loadout,
    rivalLoadout,
    style,
    openingDuel,
    difficulty,
    modifier,
  };
}

export function beginBout(s: GasingState, b: CareerBout): void {
  const district = Math.floor(b.id / 4);
  const master = b.id % 4 === 3;
  const a = ARENAS[district];
  const spinner = SPINNERS[b.id];
  startArenaMatch(s, district, {
    mode: 'career',
    skipIntro: true,
    loadout: b.loadout,
    seed: (0xceda + 70001 * b.season + 2309 * b.id + 137 * b.played + (b.contract ? 151 : 0)) >>> 0,
    arena: {
      ...a,
      bossName: b.name,
      bossTitle: spinner.title,
      bossTopName: b.top,
      bossPattern: spinner.pattern,
      bossScale: master ? a.bossScale : 1,
      // Each Block 88 master starts with roughly half a solo top’s spin.
      bossMaxRpm: !master && a.bossPattern === 'twins' ? 2100 : a.bossMaxRpm,
      introBossLine: b.line,
      introEnzoLine: b.condition || b.tip,
      phase2Line: master ? a.phase2Line : spinner.grudge,
      winBossLine: b.winLine,
      winEnzoLine: 'Another entry in the ledger, Dora!',
    },
    bout: {
      name: b.name,
      style: b.style,
      openingDuel: b.openingDuel,
      difficulty: b.difficulty,
      modifier: b.modifier,
      rivalLoadout: master && !b.reaction && b.season === 1 ? undefined : b.rivalLoadout,
      plus: b.season === 2,
    },
  });
}

function meetsGoal(goal: Goal, m: MatchSummary, s: GasingState): boolean {
  switch (goal) {
    case 'launch':
      return m.perfectLaunch;
    case 'counter':
      return m.counters > 0;
    case 'carve':
      return s.matchCarves > 0;
    case 'dry':
      return m.whipSavesUsed + s.matchWhipBoosts === 0;
    case 'clean':
      return s.matchWhiffs === 0;
    case 'edge':
      return m.koMethod === 'ringout';
    case 'quick':
      return m.elapsed < 45;
    case 'grind':
      return m.clashes >= 3;
    case 'spin':
      return m.koMethod === 'spinout';
    case 'reserve':
      return m.finalRpm >= 600;
    case 'swing':
      return s.matchWhipBoosts > 0;
    case 'perfect':
      return m.perfectLaunch && m.counters > 0;
  }
}

const settled = new WeakSet<MatchSummary>();

export function finishBout(s: GasingState, c: CareerSave, b: CareerBout): CareerSave {
  const m = s.summary;
  const id = b.id;
  if (
    !m ||
    s.mode !== 'career' ||
    settled.has(m) ||
    b.season !== c.season ||
    b.played !== c.played[id] ||
    !available(c, id) ||
    (b.contract && !c.wins[id]) ||
    s.arena.bossName !== SPINNERS[id].name
  )
    return c;
  settled.add(m);
  const next = {
    ...c,
    focus: id,
    played: [...c.played],
    you: [...c.you],
    them: [...c.them],
    wins: [...c.wins],
    losses: [...c.losses],
    contracts: [...c.contracts],
    last: [...c.last],
  };
  next.played[id]++;
  let shards = 0;
  let notice: string;
  const district = Math.floor(id / 4);
  if (b.contract) {
    const met = m.won && meetsGoal(SPINNERS[id].goal, m, s);
    if (met) {
      next.contracts[id] = true;
      shards = b.reward;
    }
    notice = !met
      ? 'Contract open · ' + b.condition
      : c.contracts[id]
        ? 'Contract repeated'
        : next.contracts.every(Boolean)
          ? 'All 28 contracts · Guild of Master Makers'
          : 'Cart loaner unlocked · ' + SPINNERS[id].top;
  } else {
    next.last[id] = !m.won ? 'lost' : m.koMethod === 'ringout' ? 'ring' : m.counters > 0 ? 'guard' : 'rush';
    if (m.won) next.you[id]++;
    else next.them[id]++;
    const you = next.you[id],
      them = next.them[id];
    const score = you + '–' + them;
    notice = 'Series ' + score + ' · First to ' + b.toWin;
    if (you === b.toWin || them === b.toWin) {
      next.you[id] = next.them[id] = 0;
      if (!m.won) {
        next.losses[id]++;
        notice = 'Series lost ' + score + ' · Try again';
      } else {
        shards = b.reward;
        next.wins[id]++;
        notice = b.clears ? 'Rematch won ' + score : 'Series won ' + score + ' · Contract open';
        if (id % 4 === 3) {
          const { save } = s;
          save.relics[district] = 1;
          save.arenaStars[district] = Math.max(1, save.arenaStars[district]);
          save.unlockedArenas = Math.max(save.unlockedArenas, Math.min(district + 2, ARENAS.length));
          if (!b.clears) {
            next.ceremony = id === LAST;
            notice = next.ceremony
              ? 'Champion · ' + MATERIALS[district]
              : MATERIALS[district] + ' · Next stop, ' + DISTRICTS[district + 1];
          }
        }
        if (!b.clears) {
          const target = next.wins.findIndex((w) => !w);
          next.focus = target === -1 ? id : target;
          if (target !== -1 && target % 4 === 3) notice = 'Master unlocked · ' + SPINNERS[target].name;
        }
      }
    }
  }
  m.newUnlockText = notice;
  m.shardsEarned = shards;
  s.save.shards += shards;
  return next;
}
