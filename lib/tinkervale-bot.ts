// Deterministic Tactical Action-Contraption Defense AI Bot for Tinkervale (#166)

import {
  contraptionById,
  newlyUnlockedMasterworks,
  type ContraptionId,
} from './tinkervale-data.js';
import {
  FIXED_DT,
  contraptionBuildCost,
  contraptionUpgradeCost,
  createGameState,
  pickBlueprint,
  startNewRun,
  stepGame,
  type InputState,
  type InvaderEntity,
  type TinkervaleState,
} from './tinkervale-game.js';

const BUILD_ROSTER: ContraptionId[] = [
  'spring',
  'saw',
  'resin',
  'tesla',
  'mortar',
  'cannon',
  'saw',
  'tesla',
  'cannon',
  'mortar',
];

export function emptyInput(): InputState {
  return {
    moveX: 0,
    moveY: 0,
    aimX: null,
    aimY: null,
    bashTap: false,
    pulseTap: false,
    switchPartner: false,
    placePadId: null,
    placeAtNearest: false,
    selectContraption: null,
    sellPadId: null,
  };
}

export function computeBotInput(state: TinkervaleState): InputState {
  const inp = emptyInput();
  if (state.phase !== 'playing') return inp;

  // 1. Strategic Contraption Building & Upgrading
  const occupied = new Map(state.contraptions.map((c) => [c.padId, c]));
  const desiredCount = Math.min(state.diorama.sockets.length, 6 + state.dioramaIndex * 2);

  if (state.contraptions.length < desiredCount) {
    // Pick next contraption from balanced Rube-Goldberg combo roster
    const nextKind = BUILD_ROSTER[state.contraptions.length % BUILD_ROSTER.length];
    const cost = contraptionBuildCost(state, nextKind);
    if (state.cogs >= cost) {
      // Prefer 'path' sockets for spring/saw/resin, 'pad' sockets for mortar/tesla/cannon
      const wantsPath = nextKind === 'spring' || nextKind === 'saw' || nextKind === 'resin';
      const emptySockets = state.diorama.sockets.filter((s) => !occupied.has(s.id));
      const best =
        emptySockets.find((s) => (wantsPath ? s.kind === 'path' : s.kind === 'pad')) ?? emptySockets[0];
      if (best) {
        inp.selectContraption = nextKind;
        inp.placePadId = best.id;
      }
    }
  } else {
    // Upgrade existing contraptions starting with lowest tier highest-impact towers!
    const upgradable = state.contraptions
      .filter((c) => c.tier < 3)
      .sort((a, b) => a.tier - b.tier || contraptionById(b.kind).damage - contraptionById(a.kind).damage);
    for (const c of upgradable) {
      const upCost = contraptionUpgradeCost(state, c);
      if (state.cogs >= upCost) {
        inp.placePadId = c.padId;
        break;
      }
    }
  }

  // 2. Hero Piloting: sprint to most dangerous invader (furthest along lane or Boss!) & whack + Overclock!
  let lead: InvaderEntity | null = null;
  let bestThreat = -1;
  for (const inv of state.invaders) {
    if (!inv.alive) continue;
    const dHearth = Math.hypot(inv.x - state.diorama.hearthPos.x, inv.y - state.diorama.hearthPos.y);
    const threat = inv.waypointIndex * 400 + (1200 - dHearth) + (inv.isBoss ? 1400 : 0);
    if (threat > bestThreat) {
      bestThreat = threat;
      lead = inv;
    }
  }

  const p = state.player;
  // Swap cleanly between Dora (close-range knockback) and Enzo (Key-Spark + Super-Overclock) as equal partners!
  const needsSuperCrank = state.contraptions.some((c) => c.jamTimer > 0 || c.overclockTimer < 1.2);
  if (needsSuperCrank && state.activePartner === 'dora' && state.contraptions.length >= 2) {
    inp.switchPartner = true;
  } else if (!needsSuperCrank && lead && state.activePartner === 'enzo' && Math.hypot(lead.x - state.dora.x, lead.y - state.dora.y) < 220) {
    inp.switchPartner = true;
  }

  if (lead) {
    const dx = lead.x - p.x;
    const dy = lead.y - p.y;
    const dist = Math.hypot(dx, dy) || 1;
    inp.aimX = lead.x;
    inp.aimY = lead.y;
    const idealDist = state.activePartner === 'enzo' ? 165 : 62;
    if (dist > idealDist) {
      inp.moveX = dx / dist;
      inp.moveY = dy / dist;
    }
    const strikeRange = state.activePartner === 'enzo' ? 280 : 112;
    if (dist <= strikeRange && p.bashCd <= 0) {
      inp.bashTap = true;
    }
    // Trigger Dora & Enzo's Tandem Carillon Pulse whenever ready and enemies are present
    if (p.pulseCd <= 0 && state.invaders.length >= 2) {
      inp.pulseTap = true;
    }
  } else {
    // Between spawns, stand near an un-overclocked contraption and tap Mallet to pre-Overclock!
    const targetTower = state.contraptions.find((c) => c.overclockTimer < 1.5);
    if (targetTower) {
      const dx = targetTower.x - p.x;
      const dy = targetTower.y - p.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist > 65) {
        inp.moveX = dx / dist;
        inp.moveY = dy / dist;
      } else if (p.bashCd <= 0) {
        inp.bashTap = true;
      }
    }
  }

  return inp;
}

export function chooseBotBlueprint(state: TinkervaleState): string | null {
  if (state.draftChoices.length === 0) return null;
  let best = state.draftChoices[0];
  let bestScore = -1;
  for (const bp of state.draftChoices) {
    const unlocks = newlyUnlockedMasterworks(state.blueprints, bp.id).length;
    const rarityScore = bp.rarity === 'mythic' ? 3 : bp.rarity === 'rare' ? 2 : 1;
    const score = unlocks * 10 + rarityScore;
    if (score > bestScore) {
      bestScore = score;
      best = bp;
    }
  }
  return best.id;
}

export interface BotRunSummary {
  seed: number;
  won: boolean;
  phase: TinkervaleState['phase'];
  dioramaReached: number;
  waveReached: number;
  bossesDefeated: number;
  invadersDefeated: number;
  blueprints: number;
  masterworks: string[];
  dominoBowls: number;
  overclocks: number;
  hearthHp: number;
  score: number;
  ticks: number;
}

export function runBotFullRun(seed: number, idle = false, maxTicks = 60 * 600): BotRunSummary {
  const state = createGameState(seed);
  startNewRun(state, { mode: 'standard', seed });

  let ticks = 0;
  while (ticks < maxTicks && state.phase !== 'victory' && state.phase !== 'defeat') {
    if (state.phase === 'draft') {
      const pick = chooseBotBlueprint(state);
      if (pick) pickBlueprint(state, pick);
    } else if (state.phase === 'playing') {
      const inp = idle ? emptyInput() : computeBotInput(state);
      stepGame(state, inp, FIXED_DT);
      ticks++;
    } else {
      break;
    }
  }

  return {
    seed,
    won: state.phase === 'victory',
    phase: state.phase,
    dioramaReached: state.dioramaIndex + 1,
    waveReached: state.totalWaveNumber,
    bossesDefeated: state.bossesDefeatedRun,
    invadersDefeated: state.invadersDefeatedRun,
    blueprints: state.blueprints.length,
    masterworks: state.activeMasterworks.map((m) => m.name),
    dominoBowls: state.dominoBowlsRun,
    overclocks: state.overclocksRun,
    hearthHp: state.hearthHp,
    score: state.runScore,
    ticks,
  };
}
