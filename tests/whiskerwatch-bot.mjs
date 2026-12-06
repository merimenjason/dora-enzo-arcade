import assert from 'node:assert/strict';
import {
  BUILD_DEFS,
  DT,
  MAP_ORDER,
  callNextWave,
  commandMoveHeroes,
  computeFlowField,
  continueEndless,
  evolveStructure,
  getEvoCost,
  getUpgradeInfo,
  newGame,
  placeStructure,
  rollHayBale,
  selectHeroes,
  startMap,
  step,
  tileKey,
  triggerDoraVolley,
  triggerEnzoSlam,
  upgradeStructure,
} from '../.checks/whiskerwatch-game.js';

const QUICK = process.argv.includes('--quick');
const mapsToRun = QUICK ? ['courtyard', 'falls'] : [...MAP_ORDER];

function canPlace(g, c, r) {
  if (c <= 1 || c >= g.map.cols - 2 || r < 0 || r >= g.map.rows) return false;
  if (g.structures.has(tileKey(c, r))) return false;
  if (g.map.rocks.some((rk) => rk.c === c && rk.r === r)) return false;
  if (g.map.spawns.some((s) => s.c === c && s.r === r)) return false;
  if (g.map.goals.some((gl) => gl.c === c && gl.r === r)) return false;
  return true;
}

/**
 * Pick the legal tile that maximizes live BFS maze length delta (true RTS mazing!).
 */
function pickBestMazeTile(g, preferCenter = false) {
  let best = null;
  let bestScore = -1e9;
  for (let c = 2; c <= g.map.cols - 3; c++) {
    for (let r = 0; r < g.map.rows; r++) {
      if (!canPlace(g, c, r)) continue;
      const preview = computeFlowField(g.map, g.structures, { c, r }, g.foes);
      if (!preview.valid) continue;
      const delta = preview.pathLen - g.flow.pathLen;
      const centerBonus = preferCenter
        ? -Math.abs(c - g.map.cols * 0.5) * 0.35 -
          Math.abs(r - g.map.rows * 0.45) * 0.35
        : -Math.abs(c - g.map.cols * 0.48) * 0.12;
      const score = delta * 10 + centerBonus;
      if (score > bestScore) {
        bestScore = score;
        best = { c, r, delta };
      }
    }
  }
  return best;
}

/**
 * Pick a strong combat tile adjacent to the active flow path (and near existing Capybara if possible).
 */
function pickTowerTile(g, kind) {
  const pathCells = new Set();
  for (const route of g.flow.routes) {
    for (const pt of route) {
      const c = Math.floor((pt.x - g.map.gridX) / g.map.tileW);
      const r = Math.floor((pt.y - g.map.gridY) / g.map.tileH);
      pathCells.add(tileKey(c, r));
    }
  }

  let best = null;
  let bestScore = -1e9;
  for (let c = 2; c <= g.map.cols - 3; c++) {
    for (let r = 0; r < g.map.rows; r++) {
      if (!canPlace(g, c, r)) continue;
      const preview = computeFlowField(g.map, g.structures, { c, r }, g.foes);
      if (!preview.valid) continue;
      const delta = preview.pathLen - g.flow.pathLen;
      let pathAdj = 0;
      let capyAdj = 0;
      let towerAdj = 0;
      for (let dc = -1; dc <= 1; dc++) {
        for (let dr = -1; dr <= 1; dr++) {
          if (dc === 0 && dr === 0) continue;
          if (pathCells.has(tileKey(c + dc, r + dr))) pathAdj++;
          const st = g.structures.get(tileKey(c + dc, r + dr));
          if (st?.kind === 'capybara') capyAdj++;
          if (st && st.kind !== 'wall') towerAdj++;
        }
      }
      let score = delta * 5 + pathAdj * 3;
      if (kind === 'capybara') {
        score += towerAdj * 9;
      } else {
        score += capyAdj * 8;
      }
      if (kind === 'chinchilla' || kind === 'guineapig') {
        // Slightly favor central-east tiles so anti-air covers owls & condor
        score -= Math.abs(c - g.map.cols * 0.56) * 0.6;
      }
      if (score > bestScore) {
        bestScore = score;
        best = { c, r };
      }
    }
  }
  return best;
}

function playMap(mapId, seed) {
  const g = newGame(mapId, seed);
  startMap(g, mapId, seed);

  // Build order: shape a switchback with Hay Walls + drop all 7 pet rodent species
  const plan = [
    'wall',
    'wall',
    'chinchilla',
    'hedgehog',
    'wall',
    'glider',
    'hamster',
    'capybara',
    'gerbil',
    'guineapig',
    'wall',
    'chinchilla',
    'hedgehog',
    'guineapig',
    'glider',
    'chinchilla',
    'gerbil',
    'capybara',
    'chinchilla',
    'guineapig',
    'hamster',
  ];
  let planIdx = 0;
  let tick = 0;

  while (g.state !== 'VICTORY' && g.state !== 'DEFEAT' && tick < 60 * 600) {
    // 1. Spend acorns on maze walls, rodent towers & master evolutions
    if (tick % 12 === 0) {
      // Build next planned unit if affordable
      let built = false;
      if (planIdx < plan.length) {
        const nextKind = plan[planIdx];
        if (g.acorns >= BUILD_DEFS[nextKind].cost) {
          const spot =
            nextKind === 'wall'
              ? pickBestMazeTile(g, false)
              : pickTowerTile(g, nextKind);
          if (spot && placeStructure(g, spot.c, spot.r, nextKind)) {
            planIdx++;
            built = true;
          }
        }
      }

      // Evolve & upgrade existing rodent towers + Bramble/Bastion walls once core squad is online
      if (!built && planIdx >= 6) {
        for (const st of g.structures.values()) {
          if (st.kind === 'wall') {
            const up = getUpgradeInfo(st);
            if (up && g.acorns >= up.cost + 70) {
              upgradeStructure(g, st.c, st.r);
              built = true;
              break;
            }
            continue;
          }
          if (!st.evo) {
            const branch =
              st.kind === 'capybara' ||
              st.kind === 'gerbil' ||
              st.kind === 'glider'
                ? 'A'
                : st.kind === 'chinchilla'
                  ? 'B'
                  : 'A';
            const cost = getEvoCost(st, branch);
            if (cost > 0 && g.acorns >= cost) {
              evolveStructure(g, st.c, st.r, branch);
              built = true;
              break;
            }
          } else if (st.tier === 3) {
            const up = getUpgradeInfo(st);
            if (up && g.acorns >= up.cost) {
              upgradeStructure(g, st.c, st.r);
              built = true;
              break;
            }
          }
        }
      }

      // Extra chinchilla snipers late game for the Iron-Winged Condor
      if (
        !built &&
        planIdx >= plan.length &&
        g.acorns >= BUILD_DEFS.chinchilla.cost
      ) {
        const spot = pickTowerTile(g, 'chinchilla');
        if (spot) placeStructure(g, spot.c, spot.r, 'chinchilla');
      }
    }

    // 2. Call next wave when READY and we've placed at least our opening setup
    if (g.state === 'READY' && (planIdx >= 4 || g.acorns < 20)) {
      callNextWave(g);
    }

    // 3. RTS Hero Micro: rally Dora to Boss/Air threat, Enzo to lead ground raider
    if (tick % 25 === 0 && g.foes.length > 0) {
      const airThreat =
        g.foes.find((f) => f.alive && f.kind === 'condor') ||
        g.foes.find((f) => f.alive && f.air) ||
        g.foes.find((f) => f.alive);
      if (airThreat) {
        selectHeroes(g, 'dora');
        commandMoveHeroes(g, airThreat.x + 70, airThreat.y);
      }
      const groundThreat = g.foes
        .filter((f) => f.alive && !f.air)
        .sort((a, b) => b.x - a.x)[0];
      if (groundThreat) {
        selectHeroes(g, 'enzo');
        commandMoveHeroes(g, groundThreat.x + 18, groundThreat.y);
      } else if (airThreat) {
        selectHeroes(g, 'enzo');
        commandMoveHeroes(g, airThreat.x, airThreat.y);
      }
    }

    // 4. Trigger Burning Hay-Bale Roller & Active RTS Hero Skills
    if (g.baleCd <= 0 && g.foes.filter((f) => f.alive && !f.air).length >= 3) {
      rollHayBale(g);
    }
    if (
      g.dora.skillCd <= 0 &&
      g.foes.some((f) => f.alive && (f.kind === 'condor' || f.air))
    ) {
      triggerDoraVolley(g);
    }
    if (
      g.enzo.skillCd <= 0 &&
      g.foes.filter(
        (f) => f.alive && Math.hypot(f.x - g.enzo.x, f.y - g.enzo.y) <= 130,
      ).length >= 2
    ) {
      triggerEnzoSlam(g);
    }

    step(g, DT);
    tick++;
  }

  return {
    mapId,
    state: g.state,
    lives: g.lives,
    koCount: g.koCount,
    maxMazeLen: g.maxMazeLen,
    knockbacks: g.knockbacks,
    structures: g.structures.size,
    timeSec: Math.round(g.timeSeconds),
  };
}

for (let i = 0; i < mapsToRun.length; i++) {
  const mapId = mapsToRun[i];
  const res = playMap(mapId, 12201 + i * 37);
  console.log(
    `[bot:${mapId}] ${res.state} | lives=${res.lives}/15 | maxMaze=${res.maxMazeLen} | KOs=${res.koCount} | knockbacks=${res.knockbacks} | structs=${res.structures} | t=${res.timeSec}s`,
  );
  assert.equal(res.state, 'VICTORY', `RTS mazing bot should clear ${mapId}`);
  assert.ok(
    res.lives >= 5,
    `${mapId} should finish with healthy lives (${res.lives})`,
  );
  assert.ok(
    res.maxMazeLen >= 18,
    `${mapId} bot should meaningfully extend maze (${res.maxMazeLen})`,
  );
}

// Verify doing nothing loses (maze + rodent towers are genuinely required)
{
  const g = newGame('courtyard', 999);
  startMap(g, 'courtyard', 999);
  for (
    let i = 0;
    i < 60 * 180 && g.state !== 'DEFEAT' && g.state !== 'VICTORY';
    i++
  ) {
    if (g.state === 'READY') callNextWave(g);
    step(g, DT);
  }
  assert.equal(g.state, 'DEFEAT', 'standing idle with zero towers must lose');
}

// Verify Endless Sanctuary mode continues cleanly for at least 1 extra endless wave
{
  const g = newGame('courtyard', 5555);
  startMap(g, 'courtyard', 5555);
  g.acorns = 1200;
  placeStructure(g, 4, 2, 'chinchilla');
  placeStructure(g, 5, 3, 'guineapig');
  placeStructure(g, 4, 4, 'capybara');
  placeStructure(g, 5, 4, 'hamster');
  placeStructure(g, 3, 2, 'gerbil');
  evolveStructure(g, 4, 2, 'B');
  evolveStructure(g, 5, 3, 'A');
  g.wave = g.map.waves.length;
  g.state = 'VICTORY';
  assert.equal(continueEndless(g), true);
  assert.equal(callNextWave(g), true);
  assert.equal(g.wave, g.map.waves.length + 1);
  for (let i = 0; i < 60 * 60 && g.state === 'WAVE'; i++) {
    if (g.dora.skillCd <= 0) triggerDoraVolley(g);
    step(g, DT);
  }
  assert.equal(
    g.state,
    'READY',
    'Endless wave 1 should clear cleanly with a strong rodent bastion',
  );
}

console.log(
  `whiskerwatch-bot.mjs: cleared ${mapsToRun.length} maps (${QUICK ? 'quick' : 'full'} mode) + idle defeat & endless verified.`,
);
