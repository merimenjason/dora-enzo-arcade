import assert from 'node:assert/strict';
import {
  DT,
  EMPTY_INPUT,
  HERO_DEFS,
  ITEM_DEFS,
  WORLD_SIZE,
  buyItem,
  createMatch,
  getPlayerHero,
  stepMatch,
} from '../.checks/ancient-gourd-game.js';

const quick = process.argv.includes('--quick');
const heroesToRun = quick ? ['dora'] : ['dora', 'enzo'];

const BUILD_ORDER = ['treads', 'crit', 'heart', 'aghs', 'bkb', 'shiva'];

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/**
 * Autonomous Radiant Mid-Lane MOBA Hero Controller:
 * - Purchases core Dota items in build order as gold accumulates
 * - Retreats safely to Radiant Fountain when HP drops low, heals up, and re-engages
 * - Last-hits creeps, denies <=50% HP allied creeps, casts Q/W/E/R in skirmishes,
 *   and pushes Mid Lane behind allied waves to shatter Dire T1 -> T2 -> Dire Ancient Gourd!
 */
function runAutonomousMatch(heroId, difficulty, seed) {
  const g = createMatch(heroId, difficulty, seed, true);
  const p = getPlayerHero(g);
  let retreating = false;

  const maxTicks = 60 * 320; // up to 320s simulated match clock
  for (let tick = 0; tick < maxTicks && g.phase === 'playing'; tick++) {
    // Buy next affordable item in build order
    for (const itemId of BUILD_ORDER) {
      if (!p.items.includes(itemId) && p.gold >= ITEM_DEFS[itemId].cost) {
        buyItem(g, p, itemId);
      }
    }

    const input = { ...EMPTY_INPUT };

    if (p.respawnTimer <= 0) {
      if (p.hp < p.maxHp * 0.28) retreating = true;
      if (p.hp > p.maxHp * 0.84) retreating = false;

      const fountainX = 180;
      const fountainY = WORLD_SIZE - 180;

      // Nearest living Dire Mid tower or Dire Ancient
      const midObjectives = g.towers
        .filter(
          (t) =>
            t.team === 'dire' && t.hp > 0 && (t.lane === 'mid' || t.isAncient),
        )
        .sort((a, b) => a.tier - b.tier);
      const targetTower = midObjectives[0] ?? null;

      // Nearest enemy hero, creep, and low-HP allied creep for denying
      const nearEnemyHero = g.heroes
        .filter(
          (h) =>
            h.team === 'dire' &&
            h.respawnTimer <= 0 &&
            dist(p.x, p.y, h.x, h.y) < 420,
        )
        .sort((a, b) => dist(p.x, p.y, a.x, a.y) - dist(p.x, p.y, b.x, b.y))[0];

      const nearEnemyCreep = g.creeps
        .filter(
          (c) =>
            c.team === 'dire' && c.hp > 0 && dist(p.x, p.y, c.x, c.y) < 420,
        )
        .sort((a, b) => a.hp - b.hp)[0];

      const deniableAlly = g.creeps.find(
        (c) =>
          c.team === 'radiant' &&
          c.hp > 0 &&
          c.hp <= c.maxHp * 0.5 &&
          dist(p.x, p.y, c.x, c.y) <= p.range + 50,
      );

      // Allied creeps currently tanking near target tower
      const alliesNearTower = targetTower
        ? g.creeps.filter(
            (c) =>
              c.team === 'radiant' &&
              c.hp > 0 &&
              dist(c.x, c.y, targetTower.x, targetTower.y) <
                targetTower.range + 20,
          ).length
        : 0;

      // Movement logic
      let gx = targetTower ? targetTower.x : WORLD_SIZE - 260;
      let gy = targetTower ? targetTower.y : 260;

      if (retreating) {
        gx = fountainX;
        gy = fountainY;
      } else if (
        nearEnemyHero &&
        dist(p.x, p.y, nearEnemyHero.x, nearEnemyHero.y) < 340
      ) {
        const d = dist(p.x, p.y, nearEnemyHero.x, nearEnemyHero.y);
        if (d > p.range * 0.85) {
          gx = nearEnemyHero.x;
          gy = nearEnemyHero.y;
        } else {
          gx = p.x;
          gy = p.y;
        }
      } else if (nearEnemyCreep) {
        const d = dist(p.x, p.y, nearEnemyCreep.x, nearEnemyCreep.y);
        if (d > p.range * 0.9) {
          gx = nearEnemyCreep.x;
          gy = nearEnemyCreep.y;
        } else {
          gx = p.x;
          gy = p.y;
        }
      } else if (targetTower) {
        const d = dist(p.x, p.y, targetTower.x, targetTower.y);
        // Wait just outside tower range unless allied creeps are tanking or hero is healthy+tanky
        const canSiege =
          alliesNearTower >= 1 ||
          (p.items.includes('heart') && p.hp > p.maxHp * 0.65);
        const desiredDist = canSiege
          ? Math.max(70, p.range - 15)
          : targetTower.range + 75;
        if (d < desiredDist - 25) {
          // Step back slightly toward Radiant base
          const dx = fountainX - targetTower.x;
          const dy = fountainY - targetTower.y;
          const len = Math.max(1, Math.hypot(dx, dy));
          gx = targetTower.x + (dx / len) * desiredDist;
          gy = targetTower.y + (dy / len) * desiredDist;
        } else if (d > desiredDist + 25) {
          gx = targetTower.x;
          gy = targetTower.y;
        } else {
          gx = p.x;
          gy = p.y;
        }
      }

      const mdx = gx - p.x;
      const mdy = gy - p.y;
      const md = Math.hypot(mdx, mdy);
      if (md > 12) {
        input.moveX = mdx / md;
        input.moveY = mdy / md;
      }

      // Deny opportunity
      if (deniableAlly && !retreating) {
        input.denyPressed = true;
      }

      // Aim & Combat spellcasting (Q / W / E / R) + active BKB / Shiva
      const focus = nearEnemyHero ?? nearEnemyCreep ?? targetTower;
      if (focus && !retreating) {
        input.aimX = focus.x;
        input.aimY = focus.y;
        const fd = dist(p.x, p.y, focus.x, focus.y);
        const def = HERO_DEFS[p.heroId];

        // Pop BKB or Shiva in hero fights
        if (
          nearEnemyHero &&
          dist(p.x, p.y, nearEnemyHero.x, nearEnemyHero.y) < 250
        ) {
          const bkbIdx = p.items.indexOf('bkb');
          const shivaIdx = p.items.indexOf('shiva');
          if (bkbIdx >= 0 && (p.itemCooldowns.bkb ?? 0) <= 0 && p.mp >= 40) {
            input.useItemSlot = bkbIdx;
          } else if (
            shivaIdx >= 0 &&
            (p.itemCooldowns.shiva ?? 0) <= 0 &&
            p.mp >= 75
          ) {
            input.useItemSlot = shivaIdx;
          }
        }

        // Prioritize Ultimate (R) on heroes or sieging towers, then Q, W, E
        const castOrder = [3, 1, 0, 2];
        for (const slot of castOrder) {
          const sk = def.skills[slot];
          if (p.cooldowns[slot] > 0 || p.mp < sk.manaCost) continue;
          const okRange = sk.range === 0 ? fd < 320 : fd <= sk.range;
          if (slot === 3 && !nearEnemyHero && !targetTower) continue;
          if (okRange) {
            input.castSlot = slot;
            break;
          }
        }
      }
    }

    stepMatch(g, input, DT);
  }

  assert.equal(
    g.phase,
    'ended',
    `Bot match for ${heroId} did not finish within time limit (t=${g.time.toFixed(1)}s, dire towers alive=${g.towers.filter((t) => t.team === 'dire' && t.hp > 0).length})`,
  );
  assert.equal(
    g.winner,
    'radiant',
    `Bot failed to win as ${heroId} (winner=${g.winner}, KDA=${p.kills}/${p.deaths}/${p.assists})`,
  );
  assert.ok(g.summary !== null);
  assert.ok(p.lastHits >= 5, `expected >=5 last hits, got ${p.lastHits}`);
  assert.ok(
    p.towerDamage > 200,
    `expected hero to damage Dire towers, got ${p.towerDamage}`,
  );
  assert.ok(
    p.items.length >= 2,
    `expected bot to buy Dota items, got ${p.items.length}`,
  );

  console.log(
    `  ok ${heroId.toUpperCase()} (${difficulty}) -> RADIANT VICTORY in ${Math.round(g.time)}s | KDA ${p.kills}/${p.deaths}/${p.assists} | CS ${p.lastHits}/${p.denies} | Items ${p.items.length} | GPM ${g.summary.gpm}`,
  );
}

console.log(
  `Running Defense of the Ancient Gourd 3v3 MOBA bot (${quick ? 'quick' : 'full'} mode)...`,
);
for (let i = 0; i < heroesToRun.length; i++) {
  runAutonomousMatch(heroesToRun[i], 'classic', 12950 + i * 17);
}
console.log('Defense of the Ancient Gourd MOBA bot passed!');
