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
  useShrineRestore as restore,
  bargain,
  computeRicochetRay,
  skipDraft,
} from './prismkeep-game.js';

import { gap, unsafe } from './prismkeep-archons.js';
import { upgradeShard } from './prismkeep-builds.js';
export function computeBotInput(state: PrismkeepState, idle = false): InputState {
  if (idle) {
    return { moveX: 0, moveY: 0, aimHold: false, sliceRelease: false, pulseTap: false };
  }
  const p = state.player;
  const neutral = { moveX: 0, moveY: 0, aimHold: false, sliceRelease: false, pulseTap: false };
  if (state.hitStop > 0) return neutral;
  const live = state.enemies.filter((e) => e.alive);
  if (!live.length) return neutral;
  const nearest = live.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  const towards = Math.atan2(nearest.y - p.y, nearest.x - p.x);
  const distance = Math.hypot(nearest.x - p.x, nearest.y - p.y);
  if (!p.aiming && p.sliceCd > 0.25) {
    const a = distance > 380 ? towards : towards + 2.14;
    return { ...neutral, moveX: Math.cos(a), moveY: Math.sin(a), pulseTap: p.pulseCd <= 0 };
  }
  const charge = p.charge < 0.7;
  let best = -Infinity,
    dir = towards;
  if (!charge) {
    // Trace legal shots at six-degree intervals and directly through every visible target.
    const angles = Array.from({ length: 60 }, (_, i) => (i * Math.PI) / 30);
    for (const e of [...live, ...state.mirrors, ...state.archon.parts]) angles.push(Math.atan2(e.y - p.y, e.x - p.x));
    for (const a of angles) {
      const ray = computeRicochetRay(state, p.x, p.y, Math.cos(a), Math.sin(a));
      let value = ray.bankCount * 0.75 + ray.hitMirrors.length;
      if (unsafe(state, ray.endX, ray.endY)) value -= 10;
      if (state.chamberKind === 'storm' && Math.hypot(ray.endX - 640, ray.endY - 380) > 310 - state.storm * 200) value -= 12;
      for (const e of live) {
        const d = Math.hypot(ray.endX - e.x, ray.endY - e.y);
        if (d < e.radius + 75) value -= 3;
        value -= d / 1900;
        if (ray.segments.some((l) => gap(e, l) < e.radius + 27)) value += e.isBoss ? 11 : 5;
      }
      for (const part of state.archon.parts)
        if (part.hp > 0 && ray.segments.some((l) => gap(part, l) < part.radius + 18)) value += 3;
      if (value > best) {
        best = value;
        dir = a;
      }
    }
  }
  return {
    ...neutral,
    aimX: p.x + 300 * Math.cos(dir),
    aimY: p.y + 300 * Math.sin(dir),
    aimHold: charge,
    sliceRelease: !charge,
    pulseTap: p.pulseCd <= 0 && distance < 450,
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

    if (state.phase === 'gamble') {
      bargain(state, 0);
      continue;
    }
    if (state.phase === 'draft') {
      for (const id of state.shards) if (state.runLumina >= 110) upgradeShard(state, id);
      const pick =
        state.draftChoices.find((s) => s.rarity === 'mythic') ??
        state.draftChoices.find((s) => s.rarity === 'rare') ??
        state.draftChoices[0];
      if (pick && !pick.cursed) selectDraftShard(state, pick.id);
      if (state.phase === 'draft') skipDraft(state);
      continue;
    }
    if (state.phase === 'shrine') {
      if (state.player.hp <= state.player.maxHp * 0.55) {
        restore(state);
      } else if (state.draftChoices[0]) {
        selectDraftShard(state, state.draftChoices[0].id);
      } else {
        restore(state);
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
          ? Math.max(
              0,
              state.routeChoices.findIndex((c) => c.kind === 'shrine' || c.kind === 'shop'),
            )
          : 0;
      pickRoute(state, state.routeChoices[idx]?.kind === 'puzzle' ? 1 : idx);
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
