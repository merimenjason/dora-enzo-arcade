// Deterministic tactical AI playtester & balance verification bot for PRISMKEEP (Game 165).
// Aims Prism-Slices through Mirror Pillars & foes, triggers Enzo's Astrolabe Mirror Pulse,
// drafts Rose-Window synergies, and verifies idle play loses while skilled play clears all 4 Sanctums.

import {
  FIXED_DT,
  InputState,
  PrismkeepState,
  buyShopOffer,
  createGameState,
  leaveShop,
  pickRoute,
  selectDraftShard,
  startNewRun,
  stepGame,
  useShrineRestore,
} from './prismkeep-game.js';

export function computeBotInput(state: PrismkeepState, idle = false): InputState {
  if (idle) {
    return { moveX: 0, moveY: 0, aimHold: false, sliceRelease: false, pulseTap: false };
  }
  const p = state.player;
  const target =
    state.enemies.find((e) => e.alive && e.isBoss) ??
    state.enemies
      .filter((e) => e.alive)
      .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0] ??
    null;

  if (!target) {
    return { moveX: 0, moveY: 0, aimHold: false, sliceRelease: false, pulseTap: false };
  }

  const dx = target.x - p.x;
  const dy = target.y - p.y;
  const dist = Math.hypot(dx, dy) || 1;

  // Prefer banking off a nearby Mirror Pillar when available to trigger Mirror Bank synergies!
  const nearMirror = state.mirrors.find((m) => {
    const md = Math.hypot(m.x - p.x, m.y - p.y);
    return md > 75 && md < 310;
  });
  const aimTarget = nearMirror && p.sliceCd <= 0 && dist > 260 ? nearMirror : target;

  // Drop Enzo's Astrolabe Mirror Pulse when ready!
  const wantPulse = p.pulseCd <= 0 && dist < 440;

  // Brief 1-frame Time-Still aim charge, then release surgical Prism-Slice!
  if (p.sliceCd <= 0) {
    if (!p.aiming && p.timeMeter > 0.3) {
      return {
        moveX: dx / dist,
        moveY: dy / dist,
        aimHold: true,
        sliceRelease: false,
        pulseTap: wantPulse,
        aimX: aimTarget.x,
        aimY: aimTarget.y,
      };
    }
    return {
      moveX: dx / dist,
      moveY: dy / dist,
      aimHold: false,
      sliceRelease: true,
      pulseTap: wantPulse,
      aimX: aimTarget.x,
      aimY: aimTarget.y,
    };
  }

  // Strafe cleanly away from close foes while slice recharges
  const strafeX = dist < 170 ? -dx / dist : -dy / dist;
  const strafeY = dist < 170 ? -dy / dist : dx / dist;
  return {
    moveX: strafeX,
    moveY: strafeY,
    aimHold: false,
    sliceRelease: false,
    pulseTap: wantPulse,
    aimX: target.x,
    aimY: target.y,
  };
}

export function runBotFullRun(options?: { seed?: number; idle?: boolean; maxSteps?: number; upgrades?: boolean }) {
  const state = createGameState(options?.seed ?? 16501);
  if (options?.upgrades) {
    state.save.upgrades = { vessel: 2, edge: 2, chrono: 1, coffer: 1 };
  }
  startNewRun(state, { mode: 'standard', seed: options?.seed ?? 16501 });

  const maxSteps = options?.maxSteps ?? 46000;
  let bossesCleared = 0;

  for (let step = 0; step < maxSteps; step++) {
    if (state.phase === 'victory' || state.phase === 'defeat') break;

    if (state.phase === 'draft') {
      const pick =
        state.draftChoices.find((s) => s.rarity === 'mythic') ??
        state.draftChoices.find((s) => s.rarity === 'rare') ??
        state.draftChoices[0];
      if (pick) selectDraftShard(state, pick.id);
      continue;
    }
    if (state.phase === 'shrine') {
      if (state.player.hp <= state.player.maxHp * 0.55) {
        useShrineRestore(state);
      } else if (state.draftChoices[0]) {
        selectDraftShard(state, state.draftChoices[0].id);
      } else {
        useShrineRestore(state);
      }
      continue;
    }
    if (state.phase === 'shop') {
      for (const offer of state.shopOffers) {
        if (offer.kind === 'heal' && state.player.hp < state.player.maxHp - 1) buyShopOffer(state, offer.id);
        if (offer.kind === 'shard') buyShopOffer(state, offer.id);
      }
      leaveShop(state);
      continue;
    }
    if (state.phase === 'route') {
      const idx =
        state.player.hp <= 2
          ? Math.max(0, state.routeChoices.findIndex((c) => c.kind === 'shrine' || c.kind === 'shop'))
          : 0;
      pickRoute(state, idx);
      continue;
    }

    stepGame(state, computeBotInput(state, options?.idle ?? false), FIXED_DT);
    for (const ev of state.events) {
      if (ev.type === 'boss_ko') bossesCleared += 1;
    }
  }

  return {
    won: state.phase === 'victory',
    phase: state.phase,
    sanctumReached: state.sanctumIndex + 1,
    bossesCleared,
    shards: state.shards.length,
    roses: state.activeRoses.map((r) => r.name),
    score: state.runScore,
    slices: state.slicesRun,
    mirrorBanks: state.mirrorBanksRun,
    dominoSlams: state.dominoSlamsRun,
  };
}
