// Deterministic AI playtest & balance verification bot for GOLDVEIN (Game 162).
// Plays full 4-biome runs: carves soil, breaches upward, executes Meteor Slams, drafts synergistic relics,
// uses shops/shrines, and verifies idle play loses while skilled play clears all 4 bosses.

import {
  FIXED_DT,
  GoldveinState,
  InputState,
  SURFACE_Y,
  buyShopOffer,
  createGameState,
  leaveShop,
  pickRoute,
  selectDraftRelic,
  startNewRun,
  stepGame,
  useShrineHeal,
} from './goldvein-game.js';

export function computeBotInput(state: GoldveinState, idle = false): InputState {
  if (idle) {
    return { steerX: 0, steerY: 0, boost: false, slam: false };
  }
  const p = state.player;
  const target =
    state.enemies.find((e) => e.alive && e.isBoss) ??
    state.enemies
      .filter((e) => e.alive)
      .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0] ??
    null;

  if (!target) return { steerX: 0, steerY: 0, boost: false, slam: false };

  const dx = target.x - p.x;
  const dy = target.y - p.y;
  const dist = Math.hypot(dx, dy) || 1;

  // Airborne Meteor Slam right on top of enemy/boss!
  if (!p.inSoil && p.y < target.y - 45 && Math.abs(dx) < 95 && p.slamCd <= 0) {
    return { steerX: dx / dist, steerY: 1, boost: true, slam: true };
  }

  // If underground and enemy is above surface, curve upward to BREACH right through them!
  if (p.inSoil && target.y < SURFACE_Y + 10) {
    const aimX = Math.max(-1, Math.min(1, dx / 120));
    return { steerX: aimX, steerY: -1, boost: true, slam: dist < 170 && p.slamCd <= 0 };
  }

  // Dive directly through enemy with auger overdrive!
  return {
    steerX: dx / dist,
    steerY: dy / dist,
    boost: true,
    slam: p.inSoil && dist < 190 && p.slamCd <= 0,
  };
}

export function runBotFullRun(options?: { seed?: number; idle?: boolean; maxSteps?: number; upgrades?: boolean }) {
  const state = createGameState(options?.seed ?? 16201);
  if (options?.upgrades) {
    state.save.upgrades = { hull: 2, auger: 2, compass: 1, pouch: 1 };
  }
  startNewRun(state, { mode: 'standard', seed: options?.seed ?? 16201 });

  const maxSteps = options?.maxSteps ?? 42000;
  let bossesCleared = 0;

  for (let step = 0; step < maxSteps; step++) {
    if (state.phase === 'victory' || state.phase === 'defeat') break;

    if (state.phase === 'draft') {
      // Prefer relics that unlock Duo Evolutions or high rarity!
      const pick =
        state.draftChoices.find((r) => r.rarity === 'mythic') ??
        state.draftChoices.find((r) => r.rarity === 'rare') ??
        state.draftChoices[0];
      if (pick) selectDraftRelic(state, pick.id);
      continue;
    }
    if (state.phase === 'shrine') {
      if (state.player.hp <= state.player.maxHp * 0.55) {
        useShrineHeal(state);
      } else if (state.draftChoices[0]) {
        selectDraftRelic(state, state.draftChoices[0].id);
      } else {
        useShrineHeal(state);
      }
      continue;
    }
    if (state.phase === 'shop') {
      for (const offer of state.shopOffers) {
        if (offer.kind === 'heal' && state.player.hp < state.player.maxHp - 1) buyShopOffer(state, offer.id);
        if (offer.kind === 'relic') buyShopOffer(state, offer.id);
      }
      leaveShop(state);
      continue;
    }
    if (state.phase === 'route') {
      // Prefer shrine/shop when low HP, else combat/boss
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
    biomeReached: state.biomeIndex + 1,
    bossesCleared,
    relics: state.relics.length,
    duos: state.activeDuos.map((d) => d.name),
    score: state.runScore,
    elapsed: state.elapsed,
  };
}
