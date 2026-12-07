import assert from 'node:assert/strict';
import {
  DT,
  PLAYER_RADIUS,
  STAGES,
  WORLD_H,
  WORLD_W,
  advanceFromReplay,
  computeDashPreview,
  distPointToSegment,
  emptyInput,
  loadStage,
  newGame,
  restartStage,
  step,
} from '../.checks/bullet-slice-game.js';

const QUICK = process.argv.includes('--quick');
const maxStage = QUICK ? 5 : STAGES.length;

function circleHitsWall(x, y, r, walls) {
  for (const w of walls) {
    const nx = Math.max(w.x, Math.min(x, w.x + w.w));
    const ny = Math.max(w.y, Math.min(y, w.y + w.h));
    if (Math.hypot(x - nx, y - ny) < r) return true;
  }
  return false;
}

function isPointSafeFromLasers(g, x, y, pad = 24) {
  for (const ls of g.lasers) {
    if (!ls.isOn && !ls.warning) continue;
    if (distPointToSegment(x, y, ls.x1, ls.y1, ls.x2, ls.y2) < pad) {
      return false;
    }
  }
  return true;
}

function findNextWaypoint(g, targetX, targetY) {
  const cell = 30;
  const cols = Math.floor(WORLD_W / cell);
  const rows = Math.floor(WORLD_H / cell);

  const toCol = (x) => Math.max(1, Math.min(cols - 2, Math.floor(x / cell)));
  const toRow = (y) => Math.max(1, Math.min(rows - 2, Math.floor(y / cell)));
  const cellCenter = (c, r) => ({
    x: c * cell + cell * 0.5,
    y: r * cell + cell * 0.5,
  });

  const sc = toCol(g.player.x);
  const sr = toRow(g.player.y);
  const tc = toCol(targetX);
  const tr = toRow(targetY);

  const visited = new Uint8Array(cols * rows);
  const parent = new Int32Array(cols * rows).fill(-1);
  const queue = [sr * cols + sc];
  visited[sr * cols + sc] = 1;

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ];

  let found = -1;
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const cc = cur % cols;
    const cr = Math.floor(cur / cols);
    if (cc === tc && cr === tr) {
      found = cur;
      break;
    }
    for (const [dc, dr] of dirs) {
      const nc = cc + dc;
      const nr = cr + dr;
      if (nc <= 0 || nc >= cols - 1 || nr <= 0 || nr >= rows - 1) continue;
      const idx = nr * cols + nc;
      if (visited[idx]) continue;
      const pt = cellCenter(nc, nr);
      if (circleHitsWall(pt.x, pt.y, PLAYER_RADIUS + 4, g.walls)) continue;
      visited[idx] = 1;
      parent[idx] = cur;
      queue.push(idx);
    }
  }

  if (found === -1) return { x: targetX, y: targetY };

  // Trace path back from target to start
  const path = [];
  let node = found;
  while (node !== -1 && node !== sr * cols + sc) {
    const c = node % cols;
    const r = Math.floor(node / cols);
    path.push(cellCenter(c, r));
    node = parent[node];
  }
  path.reverse();

  // Pick farthest reachable waypoint along path that dash preview can cleanly reach without wall block or active laser
  for (let i = Math.min(path.length - 1, 8); i >= 0; i--) {
    const pt = path[i];
    const prev = computeDashPreview(g, pt.x, pt.y);
    if (
      !prev.hitsActiveLaser &&
      !prev.blockedByWall &&
      Math.hypot(prev.x1 - pt.x, prev.y1 - pt.y) < 35
    ) {
      return pt;
    }
  }

  return path[0] ?? { x: targetX, y: targetY };
}

function playStage(stageNumber) {
  const stageDef = STAGES[stageNumber - 1];
  const hasShield = stageDef.enemies.some((e) => e.kind === 'shield');
  const startHero = hasShield ? 'enzo' : 'dora';

  const g = newGame(stageNumber, startHero, 5000 + stageNumber * 37);
  loadStage(g, stageNumber, startHero, 'PLAYING');

  let attempts = 0;
  let ticks = 0;
  const maxAttempts = 10;

  while (g.phase !== 'REPLAY' && attempts < maxAttempts) {
    if (g.phase === 'DEAD') {
      attempts += 1;
      restartStage(g);
      ticks = 0;
      continue;
    }

    ticks += 1;
    if (ticks > 60 * 35) {
      attempts += 1;
      restartStage(g);
      ticks = 0;
      continue;
    }

    const inp = emptyInput();
    const p = g.player;
    const aliveEnemies = g.enemies.filter((e) => e.alive);
    if (aliveEnemies.length === 0) {
      step(g, inp, DT);
      continue;
    }

    // Prefer vulnerable target closest to player
    aliveEnemies.sort(
      (a, b) =>
        Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
    );
    const target = aliveEnemies[0];

    // Swap to Enzo against Shielded Armadillos
    if (target.kind === 'shield' && !target.shieldBroken && p.hero !== 'enzo') {
      inp.swapHero = true;
    }

    // 1. Deflect threatening nearby enemy bullets!
    let threatBullet = null;
    let bestBulletDist = 110;
    for (const b of g.bullets) {
      if (b.team !== 'enemy') continue;
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d < bestBulletDist) {
        bestBulletDist = d;
        threatBullet = b;
      }
    }

    if (threatBullet && p.dashCd <= 0) {
      const prev = computeDashPreview(g, threatBullet.x, threatBullet.y);
      if (
        !prev.hitsActiveLaser &&
        isPointSafeFromLasers(g, prev.x1, prev.y1, 20)
      ) {
        inp.aimX = threatBullet.x;
        inp.aimY = threatBullet.y;
        inp.slashTap = true;
        step(g, inp, DT);
        continue;
      }
    }

    // 2. Evade Boss katana lunge!
    if (target.kind === 'boss' && target.bossAttackState === 'lunge') {
      const sideAng =
        Math.atan2(target.bossLungeVy, target.bossLungeVx) + Math.PI * 0.5;
      const dodgeX = p.x + Math.cos(sideAng) * 165;
      const dodgeY = p.y + Math.sin(sideAng) * 165;
      const prev = computeDashPreview(g, dodgeX, dodgeY);
      if (!prev.hitsActiveLaser && p.dashCd <= 0) {
        inp.aimX = dodgeX;
        inp.aimY = dodgeY;
        inp.slashTap = true;
        step(g, inp, DT);
        continue;
      }
    }

    // 3. Direct kill strike if target is cleanly reachable right now
    const directPrev = computeDashPreview(g, target.x, target.y);
    if (
      target.invulnTimer <= 0 &&
      directPrev.enemyIds.includes(target.id) &&
      !directPrev.hitsActiveLaser &&
      isPointSafeFromLasers(g, directPrev.x1, directPrev.y1, 18) &&
      p.dashCd <= 0
    ) {
      inp.aimX = target.x;
      inp.aimY = target.y;
      inp.slashTap = true;
      step(g, inp, DT);
      continue;
    }

    // 4. BFS route around walls, slicing through glass and waiting cleanly for lasers!
    const wp = findNextWaypoint(g, target.x, target.y);
    const wpPrev = computeDashPreview(g, wp.x, wp.y);
    const dx = wp.x - p.x;
    const dy = wp.y - p.y;
    const dist = Math.hypot(dx, dy);

    const crossesGlass = wpPrev.glassIds.length > 0;
    if (
      p.dashCd <= 0 &&
      !wpPrev.hitsActiveLaser &&
      isPointSafeFromLasers(g, wpPrev.x1, wpPrev.y1, 20) &&
      (crossesGlass || (dist > 60 && ticks % 10 === 0))
    ) {
      inp.aimX = wp.x;
      inp.aimY = wp.y;
      inp.slashTap = true;
    } else if (dist > 4) {
      const nx = p.x + (dx / dist) * 26;
      const ny = p.y + (dy / dist) * 26;
      if (isPointSafeFromLasers(g, nx, ny, 24)) {
        inp.moveX = dx / dist;
        inp.moveY = dy / dist;
      }
    }

    step(g, inp, DT);
  }

  assert.equal(
    g.phase,
    'REPLAY',
    `Bot failed to clear Stage ${stageNumber} (${stageDef.name}) within ${maxAttempts} attempts`,
  );
  assert.ok(
    g.replayFrames.length >= 2,
    `Stage ${stageNumber} replay must record frames`,
  );

  // Verify 1x real-time replay advances cleanly
  for (let i = 0; i < 15; i++) step(g, emptyInput(), DT);
  assert.ok(g.replayTime > 0, `Stage ${stageNumber} replay must play back`);

  if (stageNumber === STAGES.length) {
    advanceFromReplay(g);
    assert.equal(
      g.phase,
      'VICTORY',
      'Final boss stage must transition to VICTORY',
    );
  }

  return {
    stage: stageNumber,
    name: stageDef.name,
    simTime: g.simTime,
    rank: g.lastRank,
    deflects: g.deflectsThisStage,
    kills: g.killsThisStage,
    replayFrames: g.replayFrames.length,
    attempts: attempts + 1,
  };
}

// Verify 1-hit death & instant restart explicitly
{
  const g = newGame(1, 'dora', 777);
  loadStage(g, 1, 'dora', 'PLAYING');
  g.bullets.push({
    id: g.nextId++,
    x: g.player.x + 6,
    y: g.player.y,
    vx: -400,
    vy: 0,
    radius: 5,
    team: 'enemy',
    kind: 'pistol',
    deflected: false,
    shooterId: g.enemies[0].id,
    life: 2,
    trail: [],
  });
  step(g, emptyInput(), DT);
  assert.equal(g.phase, 'DEAD', '1-hit death verification failed');
  restartStage(g);
  assert.equal(g.phase, 'PLAYING', 'instant restart verification failed');
}

const results = [];
for (let s = 1; s <= maxStage; s++) {
  const res = playStage(s);
  results.push(res);
  console.log(
    `[Stage ${String(res.stage).padStart(2, '0')}] ${res.name.padEnd(20)} | ${res.simTime.toFixed(2)}s (${res.rank}) | kills=${res.kills} deflects=${res.deflects} | replay=${res.replayFrames}f | tries=${res.attempts}`,
  );
}

console.log(
  `bullet-slice-bot (${QUICK ? 'quick 5 stages' : 'full 15 stages + boss'}): ALL ${results.length} STAGES CLEARED!`,
);
