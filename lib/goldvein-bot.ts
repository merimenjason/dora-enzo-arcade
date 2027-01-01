// Deterministic AI playtest & balance verification bot for GOLDVEIN (Game 162).

import {
  FIXED_DT,
  GoldveinState,
  InputState,
  buyShopOffer,
  createGameState,
  leaveShop,
  pickRoute,
  selectDraftRelic,
  startNewRun,
  stepGame,
  repairAtShrine,
} from './goldvein-game.js';

export function computeBotInput(state: GoldveinState, idle = false): InputState {
  if (idle) {
    return { steerX: 0, steerY: 0, boost: false, slam: false };
  }
  const p = state.player;
  if (state.exploring) return { steerX: 0, steerY: 0, boost: false, slam: false, depart: true };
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

  const slam = !p.inSoil && p.y < target.y - 45 && Math.abs(dx - p.vx * 0.16) < 130 && p.slamCd <= 0;
  const lunge = p.inSoil && dist < 210 && p.lungeCooldown <= 0;
  const dive = target.y < 320 && p.inSoil && p.y < 420 && Math.abs(dx) > 165;
  const boost = p.overdriveHeat < 0.7 && dist > 90;
  return {
    steerX: dx / dist,
    steerY: dive ? 0.75 : dy / dist,
    boost,
    slam: slam || lunge,
    skill: dist < 280 && state.skillCd <= 0,
  };
}

export function runBotFullRun(options?: {
  seed?: number;
  idle?: boolean;
  maxSteps?: number;
  upgrades?: boolean;
  heart?: boolean;
}) {
  const state = createGameState(options?.seed ?? 16201);
  if (options?.upgrades) {
    state.save.upgrades = { hull: 2, auger: 2, compass: 1, pouch: 1 };
  }
  startNewRun(state, { mode: 'standard', seed: options?.seed ?? 16201 });

  const maxSteps = options?.maxSteps ?? 96000;
  let bossesCleared = 0,
    attacks = 0;
  const splits: { boss: number; seconds: number; attacks: number; hp: number }[] = [];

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
        repairAtShrine(state);
      } else if (state.draftChoices[0]) {
        selectDraftRelic(state, state.draftChoices[0].id);
      } else {
        repairAtShrine(state);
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
          ? Math.max(
              0,
              state.routeChoices.findIndex((c) => c.kind === 'shrine' || c.kind === 'shop')
            )
          : 0;
      pickRoute(state, idx);
      continue;
    }

    const attacking = state.enemies[0]?.aiState === 'attack';
    const before = !!state.guardian;
    const gate =
      options?.heart && state.exploring && state.keys < 3
        ? state.secrets.find((a) => !a.found && a.kind === 'gate')
        : undefined;
    stepGame(
      state,
      gate
        ? {
            ...computeBotInput(state, true),
            aimX: gate.x,
            aimY: gate.y,
            boost: true,
            slam: state.player.lungeCooldown <= 0,
          }
        : computeBotInput(state, options?.idle ?? false),
      FIXED_DT
    );
    if (before && !attacking && state.enemies[0]?.aiState === 'attack') attacks++;
    if (before && !state.guardian) {
      splits.push({
        boss: state.biomeIndex,
        seconds: Math.round(state.chamberElapsed),
        attacks,
        hp: state.player.hp,
      });
      attacks = 0;
    }
    for (const ev of state.events) {
      if (ev.type === 'boss_ko') bossesCleared++;
    }
  }

  return {
    splits,
    trueEnding: state.trueEnding,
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
