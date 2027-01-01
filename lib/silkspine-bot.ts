// Deterministic AI playtester & balance verification bot for SILKSPINE (Game 164).
// Swings on temple lanterns, releases charged Kintsugi Slingshot-Cleaves into yokai and Colossus seals,
// drafts Dual-Scroll synergies, visits shops/shrines, and verifies idle play loses while skilled play clears all 4 Acts.

import {
  FIXED_DT,
  InputState,
  SilkspineState,
  bossSealWorldPos,
  buyShopOffer,
  createGameState,
  leaveShop,
  pickRoute,
  selectDraftSeal,
  startNewRun,
  stepGame,
  useShrineMend as mendAtShrine,
} from './silkspine-game.js';

export function computeBotInput(state: SilkspineState, idle = false): InputState {
  if (idle) {
    return { moveX: 0, moveY: 0, tether: false, focus: false, dashTap: false };
  }
  const p = state.player;
  const target =
    state.enemies.find((e) => e.alive && e.isBoss) ??
    state.enemies.filter((e) => e.alive).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0] ??
    null;

  if (!target) {
    return { moveX: 0, moveY: 0, tether: false, focus: false, dashTap: false };
  }

  const aimPos = target.isBoss && target.sealCd <= 0 ? bossSealWorldPos(target) : { x: target.x, y: target.y };
  const dx = aimPos.x - p.x;
  const dy = aimPos.y - p.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist;
  const ny = dy / dist;

  // If swinging on silk and charged enough, release to Slingshot-Cleave straight through target!
  if (p.tetherActive && p.cleaveCharge >= 0.76) {
    return { moveX: nx, moveY: ny, tether: false, focus: false, dashTap: false, aimX: aimPos.x, aimY: aimPos.y };
  }

  // If close and Dash-Cleave is off cooldown, lunge directly through the enemy/boss!
  if (!p.tetherActive && p.cleaveTimer <= 0 && p.dashCd <= 0 && dist < 245) {
    return { moveX: nx, moveY: ny, tether: false, focus: false, dashTap: true, aimX: aimPos.x, aimY: aimPos.y };
  }

  // Otherwise latch Enzo's Silk Tether to build momentum & trigger tether synergies!
  if (!p.tetherActive && p.cleaveTimer <= 0 && !p.prevTetherInput && p.tetherCooldown <= 0) {
    return { moveX: nx, moveY: ny, tether: true, focus: false, dashTap: false, aimX: aimPos.x, aimY: aimPos.y };
  }

  return {
    moveX: nx,
    moveY: ny,
    tether: p.tetherActive,
    focus: false,
    dashTap: false,
    aimX: aimPos.x,
    aimY: aimPos.y,
  };
}

export function runBotFullRun(options?: { seed?: number; idle?: boolean; maxSteps?: number; upgrades?: boolean }) {
  const state = createGameState(options?.seed ?? 16401);
  if (options?.upgrades) {
    state.save.upgrades = { vitality: 2, brush: 2, silk: 1, coin: 1 };
  }
  startNewRun(state, { mode: 'standard', seed: options?.seed ?? 16401 });

  const maxSteps = options?.maxSteps ?? 46000;
  let bossesCleared = 0;

  for (let step = 0; step < maxSteps; step++) {
    if (state.phase === 'victory' || state.phase === 'defeat') break;

    if (state.phase === 'draft') {
      const pick =
        state.draftChoices.find((s) => s.rarity === 'mythic') ??
        state.draftChoices.find((s) => s.rarity === 'rare') ??
        state.draftChoices[0];
      if (pick) selectDraftSeal(state, pick.id);
      continue;
    }
    if (state.phase === 'shrine') {
      if (state.player.hp <= state.player.maxHp * 0.55) {
        mendAtShrine(state);
      } else if (state.draftChoices[0]) {
        selectDraftSeal(state, state.draftChoices[0].id);
      } else {
        mendAtShrine(state);
      }
      continue;
    }
    if (state.phase === 'shop') {
      for (const offer of state.shopOffers) {
        if (offer.kind === 'heal' && state.player.hp < state.player.maxHp - 1) buyShopOffer(state, offer.id);
        if (offer.kind === 'seal') buyShopOffer(state, offer.id);
      }
      leaveShop(state);
      continue;
    }
    if (state.phase === 'route') {
      const idx =
        state.player.hp <= 2
          ? Math.max(
              0,
              state.routeChoices.findIndex((c) => c.kind === 'shrine' || c.kind === 'shop'),
            )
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
    actReached: state.actIndex + 1,
    bossesCleared,
    seals: state.seals.length,
    duals: state.activeDuals.map((d) => d.name),
    score: state.runScore,
    cleaves: state.cleavesRun,
    sealsShattered: state.sealsShatteredRun,
  };
}
