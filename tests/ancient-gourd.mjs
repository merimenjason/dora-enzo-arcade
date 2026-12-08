import assert from 'node:assert/strict';
import {
  DT,
  EMPTY_INPUT,
  HERO_DEFS,
  HERO_ORDER,
  ITEM_DEFS,
  ITEM_ORDER,
  MAX_ITEMS,
  STARTING_GOLD,
  WORLD_SIZE,
  attemptDeny,
  buyItem,
  castHeroSkill,
  createDefaultSave,
  createMatch,
  getPlayerHero,
  isPointVisibleToRadiant,
  issueMoveOrder,
  parseSave,
  recordMatchResult,
  serializeSave,
  startMatch,
  stepMatch,
  activateItemSlot,
} from '../.checks/ancient-gourd-game.js';

let passed = 0;

function test(name, fn) {
  fn();
  passed++;
  console.log(`  ok ${passed} - ${name}`);
}

console.log('Running Defense of the Ancient Gourd unit tests (14 tests)...');

// 1. 3v3 setup with 6 unique heroes, 10 towers, jungle camps, and Roshan
test('3v3 match drafts all 6 unique heroes, 10 towers, creeps, jungle, and Roshan', () => {
  const g = createMatch('dora', 'classic', 12901, true);
  assert.equal(g.phase, 'playing');
  assert.equal(g.heroes.length, 6);
  const heroIds = new Set(g.heroes.map((h) => h.heroId));
  assert.equal(heroIds.size, 6);
  assert.equal(g.heroes.filter((h) => h.team === 'radiant').length, 3);
  assert.equal(g.heroes.filter((h) => h.team === 'dire').length, 3);
  assert.equal(g.towers.length, 10);
  assert.equal(g.towers.filter((t) => t.isAncient).length, 2);
  assert.ok(g.creeps.some((c) => c.team === 'radiant'));
  assert.ok(g.creeps.some((c) => c.team === 'dire'));
  assert.ok(g.creeps.some((c) => c.team === 'neutral'));
  assert.ok(g.roshan.hp > 1000);
  const p = getPlayerHero(g);
  assert.equal(p.heroId, 'dora');
  assert.equal(p.gold, STARTING_GOLD);
});

// 2. All 6 heroes can cast all 4 unique Dota skills (Q/W/E/R)
test('all 6 heroes cast all 4 skills (Q/W/E/R) with mana & cooldowns', () => {
  for (const heroId of HERO_ORDER) {
    const g = createMatch(heroId, 'classic', 5500, true);
    const p = getPlayerHero(g);
    const enemy = g.heroes.find((h) => h.team === 'dire');
    assert.ok(enemy);
    // Position enemy within range of all skills
    enemy.x = p.x + 95;
    enemy.y = p.y;

    for (let slot = 0; slot < 4; slot++) {
      p.mp = p.maxMp;
      p.cooldowns[slot] = 0;
      const beforeMp = p.mp;
      const ok = castHeroSkill(g, p, slot, enemy.x, enemy.y);
      assert.equal(
        ok,
        true,
        `${heroId} failed to cast skill slot ${slot} (${HERO_DEFS[heroId].skills[slot].name})`,
      );
      if (!(heroId === 'yuzu' && slot === 1)) {
        assert.ok(
          p.mp <= beforeMp - HERO_DEFS[heroId].skills[slot].manaCost + 0.01,
          `${heroId} slot ${slot} did not deduct mana`,
        );
      }
      assert.ok(
        p.cooldowns[slot] > 0,
        `${heroId} slot ${slot} did not enter cooldown`,
      );
    }
  }
});

// 3. Last-hitting enemy creeps awards gold, XP, and levels up hero
test('last-hitting enemy creeps awards gold & XP and triggers level-up', () => {
  const g = createMatch('dora', 'classic', 12902, true);
  const p = getPlayerHero(g);
  const startGold = p.gold;
  const startMaxHp = p.maxHp;

  // Place 4 low-HP Dire creeps right next to Dora and kill them with Powershot (W)
  const direCreeps = g.creeps.filter((c) => c.team === 'dire').slice(0, 4);
  assert.ok(direCreeps.length >= 4);
  for (let i = 0; i < direCreeps.length; i++) {
    direCreeps[i].x = p.x + 80 + i * 22;
    direCreeps[i].y = p.y;
    direCreeps[i].hp = 15;
  }

  castHeroSkill(g, p, 1, p.x + 250, p.y); // Powershot Acorn pierces line
  let sawLastHit = false;
  let sawLevelUp = false;
  for (let i = 0; i < 40; i++) {
    stepMatch(g, EMPTY_INPUT, DT);
    if (g.events.some((e) => e.k === 'last-hit')) sawLastHit = true;
    if (g.events.some((e) => e.k === 'level-up')) sawLevelUp = true;
  }

  assert.ok(p.lastHits >= 4, `expected >=4 last hits, got ${p.lastHits}`);
  assert.ok(p.gold > startGold + 150, 'last hits must award gold');
  assert.ok(sawLastHit, 'expected last-hit event');
  assert.ok(p.level >= 2, `expected hero level >= 2, got ${p.level}`);
  assert.ok(p.maxHp > startMaxHp, 'level-up must raise maxHp');
  assert.ok(sawLevelUp, 'expected level-up event');
});

// 4. True Dota Denying works on <=50% HP allied creeps and ignores healthy allies
test('true Dota Denying kills <=50% HP allied creeps and refuses healthy ones', () => {
  const g = createMatch('dora', 'classic', 12903, true);
  const p = getPlayerHero(g);
  const allyCreep = g.creeps.find((c) => c.team === 'radiant');
  assert.ok(allyCreep);
  allyCreep.x = p.x + 70;
  allyCreep.y = p.y;

  // Full HP ally cannot be denied
  allyCreep.hp = allyCreep.maxHp;
  assert.equal(attemptDeny(g, p), false);
  assert.equal(p.denies, 0);

  // Low HP ally (<= 50% HP) can be denied!
  allyCreep.hp = 20;
  assert.equal(attemptDeny(g, p), true);
  assert.equal(p.denies, 1);
  assert.ok(g.events.some((e) => e.k === 'deny'));
});

// 5. Secret Shop purchasing & active items (Blink, BKB, Shiva, Ward, Treads, Aghs, Heart)
test('Secret Shop purchasing & active Dota items work with guards', () => {
  const g = createMatch('dora', 'classic', 12904, true);
  const p = getPlayerHero(g);
  assert.equal(ITEM_ORDER.length, 8);

  // Insufficient gold guard
  p.gold = 100;
  assert.equal(buyItem(g, p, 'blink'), false);

  // Buy 6 items up to MAX_ITEMS
  p.gold = 20000;
  const baseSpeed = p.speed;
  const baseHp = p.maxHp;
  assert.equal(buyItem(g, p, 'treads'), true);
  assert.equal(buyItem(g, p, 'treads'), false); // duplicate guard
  assert.ok(p.speed > baseSpeed);

  assert.equal(buyItem(g, p, 'blink'), true);
  assert.equal(buyItem(g, p, 'bkb'), true);
  assert.equal(buyItem(g, p, 'shiva'), true);
  assert.equal(buyItem(g, p, 'ward'), true);
  assert.equal(buyItem(g, p, 'heart'), true);
  assert.equal(p.items.length, MAX_ITEMS);
  assert.ok(p.maxHp > baseHp + 400);
  // 7th item rejected
  assert.equal(buyItem(g, p, 'crit'), false);

  // Activate Blink Acorn (slot 1) -> teleports hero toward aim point
  const prevX = p.x;
  assert.equal(activateItemSlot(g, p, 1, p.x + 300, p.y), true);
  assert.ok(p.x > prevX + 200, 'Blink Acorn must teleport hero');

  // Activate BKB (slot 2) -> grants spell immunity & cleanses slow
  p.slowTimer = 3;
  assert.equal(activateItemSlot(g, p, 2, p.x, p.y), true);
  assert.ok(p.bkbTimer >= 4.0);
  assert.equal(p.slowTimer, 0);

  // Activate Shiva's Frost-Bell (slot 3) -> damages & slows nearby Dire hero
  const enemy = g.heroes.find((h) => h.team === 'dire');
  assert.ok(enemy);
  enemy.x = p.x + 110;
  enemy.y = p.y;
  const ehp = enemy.hp;
  assert.equal(activateItemSlot(g, p, 3, p.x, p.y), true);
  assert.ok(enemy.hp < ehp);
  assert.ok(enemy.slowTimer > 0);

  // Activate Observer Ward (slot 4) -> places ward on map
  assert.equal(g.wards.length, 0);
  assert.equal(activateItemSlot(g, p, 4, p.x + 120, p.y), true);
  assert.equal(g.wards.length, 1);
  assert.ok(ITEM_DEFS.ward.active);
});

// 6. Dynamic Fog of War visibility & Observer Ward reveal
test('Fog of War hides distant Dire territory until revealed by hero or Observer Ward', () => {
  const g = createMatch('dora', 'classic', 12905, true);
  const p = getPlayerHero(g);
  const deepDireX = WORLD_SIZE - 320;
  const deepDireY = 320;

  assert.equal(isPointVisibleToRadiant(g, p.x, p.y), true);
  assert.equal(isPointVisibleToRadiant(g, deepDireX, deepDireY), false);

  // Placing an Observer Ward reveals the area
  g.wards.push({
    id: 999,
    team: 'radiant',
    x: deepDireX,
    y: deepDireY,
    life: 60,
    maxLife: 60,
  });
  assert.equal(isPointVisibleToRadiant(g, deepDireX, deepDireY), true);
});

// 7. River Power Runes spawn and grant buffs on pickup
test('River Power Runes spawn and grant hero buff on pickup', () => {
  const g = createMatch('dora', 'classic', 12906, true);
  const p = getPlayerHero(g);
  g.runeTimer = 0.05;
  stepMatch(g, EMPTY_INPUT, 0.1);
  assert.ok(g.rune !== null, 'River rune must spawn when timer expires');

  // Move player onto the spawned rune
  p.x = g.rune.x;
  p.y = g.rune.y;
  p.hp = p.maxHp * 0.5;
  p.mp = p.maxMp * 0.5;
  p.cooldowns = [5, 5, 5, 5];
  const kind = g.rune.kind;
  stepMatch(g, EMPTY_INPUT, DT);

  assert.equal(g.rune, null, 'Rune should be consumed on pickup');
  assert.ok(g.events.some((e) => e.k === 'rune' && e.kind === kind));
  if (kind === 'dd') assert.ok(p.ddTimer > 0);
  if (kind === 'haste') assert.ok(p.hasteTimer > 0);
  if (kind === 'regen') assert.ok(p.hp > p.maxHp * 0.9);
  if (kind === 'arcane') assert.equal(p.cooldowns[0], 0);
});

// 8. Roshan Iron-Condor kill drops Aegis of the Golden Acorn which revives holder
test('slaying Roshan grants Aegis of the Golden Acorn and revives holder on death', () => {
  const g = createMatch('enzo', 'classic', 12907, true);
  const p = getPlayerHero(g);
  p.x = g.roshan.x - 50;
  p.y = g.roshan.y;
  g.roshan.hp = 40;

  // Cast Dust Aftershock (E) to finish Roshan
  assert.equal(castHeroSkill(g, p, 2, g.roshan.x, g.roshan.y), true);
  assert.equal(p.aegis, true, 'Killer of Roshan must receive Aegis');
  assert.ok(g.roshan.respawnTimer > 30);
  assert.ok(g.events.some((e) => e.k === 'roshan-down'));

  // Now take lethal damage from a Dire hero -> Aegis triggers revive instead of death!
  const direHero = g.heroes.find((h) => h.team === 'dire');
  assert.ok(direHero);
  p.hp = 5;
  p.armor = 0;
  direHero.x = p.x + 40;
  direHero.y = p.y;
  direHero.mp = direHero.maxMp;
  direHero.cooldowns = [0, 0, 0, 0];
  g.events = [];
  // Step until Dire hero or Roshan triggers lethal blow
  let revived = false;
  for (let i = 0; i < 120; i++) {
    stepMatch(g, EMPTY_INPUT, DT);
    if (g.events.some((e) => e.k === 'aegis-revive')) {
      revived = true;
      break;
    }
  }
  assert.equal(revived, true, 'Aegis must trigger revive on lethal damage');
  assert.equal(p.aegis, false, 'Aegis must be consumed after revive');
  assert.equal(p.deaths, 0, 'Aegis revive must prevent hero death');
  assert.ok(p.hp > p.maxHp * 0.6);
});

// 9. Enzo Fissure & Echo Slam + Master Yuzu Global Thunder Wrath
test('Enzo Fissure & Echo Slam and Master Yuzu global ultimate work properly', () => {
  const gEnzo = createMatch('enzo', 'classic', 12908, true);
  const enzo = getPlayerHero(gEnzo);
  const dire = gEnzo.heroes.find((h) => h.team === 'dire');
  assert.ok(dire);
  dire.x = enzo.x + 120;
  dire.y = enzo.y;
  const hpBeforeQ = dire.hp;
  assert.equal(castHeroSkill(gEnzo, enzo, 0, dire.x, dire.y), true);
  assert.ok(
    gEnzo.fissures.length >= 1,
    'Enzo Q must create a Fissure rock wall',
  );
  assert.ok(dire.hp < hpBeforeQ);
  assert.ok(dire.stunTimer > 1.0);

  // Echo Slam (R) deals heavy burst when surrounded by enemies
  dire.stunTimer = 0;
  const hpBeforeR = dire.hp;
  assert.equal(castHeroSkill(gEnzo, enzo, 3, dire.x, dire.y), true);
  assert.ok(
    dire.hp < hpBeforeR - 140,
    'Echo Slam must deal substantial burst damage',
  );

  // Master Yuzu Global R strikes every living Dire hero across the whole map!
  const gYuzu = createMatch('yuzu', 'classic', 12909, true);
  const yuzu = getPlayerHero(gYuzu);
  const direHeroes = gYuzu.heroes.filter((h) => h.team === 'dire');
  const prevHps = direHeroes.map((h) => h.hp);
  assert.equal(castHeroSkill(gYuzu, yuzu, 3, yuzu.x, yuzu.y), true);
  for (let i = 0; i < direHeroes.length; i++) {
    assert.ok(
      direHeroes[i].hp < prevHps[i] - 100,
      `Yuzu global ult must strike distant Dire hero ${direHeroes[i].name}`,
    );
  }
});

// 10. Tower destruction & Dire Ancient Gourd collapse end the match cleanly
test('Tower kill awards team gold and Ancient Gourd collapse ends match with summary', () => {
  const g = createMatch('dora', 'classic', 12910, true);
  const p = getPlayerHero(g);
  const t1 = g.towers.find((t) => t.id === 'dire-mid-t1');
  const anc = g.towers.find((t) => t.id === 'dire-ancient');
  assert.ok(t1 && anc);

  // Destroy Dire Mid T1
  const goldBefore = p.gold;
  p.x = t1.x - 100;
  p.y = t1.y;
  t1.hp = 20;
  issueMoveOrder(g, t1.x, t1.y);
  let sawTowerDown = false;
  for (let i = 0; i < 60; i++) {
    stepMatch(g, EMPTY_INPUT, DT);
    if (g.events.some((e) => e.k === 'tower-down')) {
      sawTowerDown = true;
      break;
    }
  }
  assert.equal(sawTowerDown, true, 'Expected tower-down event');
  assert.ok(p.gold > goldBefore + 150, 'Tower destruction must grant gold');

  // Now destroy Dire Ancient Gourd -> Radiant Victory!
  p.x = anc.x - 110;
  p.y = anc.y;
  anc.hp = 20;
  issueMoveOrder(g, anc.x, anc.y);
  let sawMatchEnd = false;
  for (let i = 0; i < 60; i++) {
    stepMatch(g, EMPTY_INPUT, DT);
    if (g.events.some((e) => e.k === 'match-end')) sawMatchEnd = true;
    if (g.phase === 'ended') break;
  }
  assert.equal(g.phase, 'ended');
  assert.equal(g.winner, 'radiant');
  assert.equal(sawMatchEnd, true);
  assert.ok(g.summary !== null);
  assert.equal(g.summary.winner, 'radiant');
  assert.equal(g.summary.playerHero, 'dora');
});

// 11. Keyboard Arrow movement, click-to-move, and Stop (S) obey world bounds
test('Arrow movement, click-to-move, and Stop command stay within world bounds', () => {
  const g = createMatch('dora', 'classic', 12911, true);
  const p = getPlayerHero(g);
  const x0 = p.x;
  const y0 = p.y;

  // Arrow movement right-up
  for (let i = 0; i < 20; i++) {
    stepMatch(g, { ...EMPTY_INPUT, moveX: 1, moveY: -1 }, DT);
  }
  assert.ok(p.x > x0 + 30 && p.y < y0 - 30);

  // Click-to-move & Stop cancels target
  issueMoveOrder(g, 1500, 900);
  assert.ok(p.moveTarget !== null);
  stepMatch(g, { ...EMPTY_INPUT, stopPressed: true }, DT);
  assert.equal(p.moveTarget, null);
  assert.equal(p.attackTargetId, null);

  // Clamp near map edge
  p.x = 20;
  p.y = 20;
  stepMatch(g, { ...EMPTY_INPUT, moveX: -1, moveY: -1 }, DT);
  assert.ok(
    p.x >= 50 && p.y >= 50 && p.x <= WORLD_SIZE - 50 && p.y <= WORLD_SIZE - 50,
  );
});

// 12. Difficulty presets scale Dire opponents properly
test('breezy / classic / immortal difficulties scale Dire hero stats cleanly', () => {
  const gB = createMatch('dora', 'breezy', 100, true);
  const gC = createMatch('dora', 'classic', 100, true);
  const gI = createMatch('dora', 'immortal', 100, true);
  const dB = gB.heroes.find((h) => h.team === 'dire');
  const dC = gC.heroes.find((h) => h.team === 'dire');
  const dI = gI.heroes.find((h) => h.team === 'dire');
  assert.ok(dB && dC && dI);
  assert.ok(dB.maxHp < dC.maxHp && dC.maxHp < dI.maxHp);
  assert.ok(dB.atk < dC.atk && dC.atk < dI.atk);
});

// 13. Save persistence round-trips and sanitizes corrupt data
test('save persistence round-trips recordMatchResult and handles corrupt JSON', () => {
  const def = createDefaultSave();
  assert.equal(def.version, 1);
  assert.deepEqual(parseSave('not valid json {{'), def);
  assert.deepEqual(parseSave(null), def);

  const g = startMatch(
    createMatch('enzo', 'classic', 12913, false),
    'enzo',
    'classic',
  );
  g.summary = {
    winner: 'radiant',
    durationSec: 180,
    playerHero: 'enzo',
    kills: 5,
    deaths: 1,
    assists: 4,
    lastHits: 32,
    denies: 6,
    heroDamage: 4200,
    towerDamage: 1850,
    gpm: 540,
    mvpHeroName: 'Enzo',
  };

  const next = recordMatchResult(def, g);
  const parsed = parseSave(serializeSave(next));
  assert.equal(parsed.matchesPlayed, 1);
  assert.equal(parsed.wins, 1);
  assert.equal(parsed.totalKills, 5);
  assert.equal(parsed.totalLastHits, 32);
  assert.equal(parsed.totalDenies, 6);
  assert.equal(parsed.bestGpm, 540);
  assert.equal(parsed.preferredHero, 'enzo');
  assert.equal(parsed.heroWins.enzo, 1);
});

// 14. Strict determinism check
test('simulation is strictly deterministic for identical seeds and inputs', () => {
  const g1 = createMatch('dora', 'classic', 77777, true);
  const g2 = createMatch('dora', 'classic', 77777, true);
  for (let tick = 0; tick < 240; tick++) {
    const inp = {
      ...EMPTY_INPUT,
      moveX: tick < 90 ? 1 : 0,
      moveY: tick < 90 ? -1 : 0,
      aimX: 1200,
      aimY: 1200,
      castSlot: tick === 120 ? 1 : -1,
    };
    stepMatch(g1, inp, DT);
    stepMatch(g2, inp, DT);
  }
  const p1 = getPlayerHero(g1);
  const p2 = getPlayerHero(g2);
  assert.equal(p1.x, p2.x);
  assert.equal(p1.y, p2.y);
  assert.equal(p1.hp, p2.hp);
  assert.equal(p1.gold, p2.gold);
  assert.equal(g1.creeps.length, g2.creeps.length);
  assert.equal(g1.time, g2.time);
});

console.log(`All ${passed} Defense of the Ancient Gourd unit tests passed!`);
