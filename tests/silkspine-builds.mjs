// Build rules are tested through the same draft, shop and simulation APIs as the browser.
import assert from 'node:assert/strict';
import { DUAL_SCROLLS, INK_SEALS, activeDualScrolls, sealById } from '../.checks/silkspine-data.js';
import {
  buyShopOffer,
  createGameState,
  inscribe,
  paired,
  reroll,
  sealBonus,
  sealCost,
  selectDraftSeal,
  skipDraft,
  startNewRun,
  stepGame,
  upgradeSeal,
} from '../.checks/silkspine-game.js';

const idle = { moveX: 0, moveY: 0, tether: false, focus: false };
function start(seed = 4632) {
  const s = createGameState(seed);
  startNewRun(s, { seed });
  return s;
}

function deal(s, id, replace) {
  s.phase = 'draft';
  s.draftChoices = [sealById(id)];
  return selectDraftSeal(s, id, replace);
}

assert.equal(new Set(INK_SEALS.map((x) => x.id)).size, 48);
assert.equal(new Set(DUAL_SCROLLS.map((x) => [...x.elements].sort().join())).size, 12);
for (const item of INK_SEALS) assert.ok(sealBonus(item.id));

for (let seed = 100; seed < 200; seed++) {
  const s = start(seed);
  s.chamberKind = 'boss';
  s.enemies.forEach((e) => (e.alive = false));
  stepGame(s, idle);
  const first = s.draftChoices.map((x) => x.id);
  assert.equal(first.length, 3);
  assert.ok(s.draftChoices.some((x) => x.rarity === 'mythic'));
  assert.equal(new Set(s.draftChoices.map((x) => x.element)).size, 3);
  assert.equal(reroll(s, 'unknown'), false);
  assert.equal(reroll(s, first[0]), true);
  assert.ok(s.draftChoices.every((x) => !first.includes(x.id)));
  assert.ok(s.draftChoices.some((x) => x.rarity === 'mythic'));
  assert.equal(reroll(s), true);
  assert.ok(s.draftChoices.every((x) => !s.banished.includes(x.id)));
  assert.equal(reroll(s), false);
  const gold = s.runGold;
  assert.equal(skipDraft(s), true);
  assert.equal(skipDraft(s), false);
  assert.equal(s.runGold, gold + 20);
  assert.equal(s.phase, 'playing');
  assert.equal(s.actIndex, 1);
}

{
  const s = start();
  s.runGold = 120;
  const starter = s.seals[0];
  assert.equal(upgradeSeal(s, starter), false);
  assert.equal(deal(s, 'gold-fracture'), true);
  assert.equal(sealCost(s, starter), 40);
  assert.equal(upgradeSeal(s, starter), true);
  assert.equal(s.runGold, 80);
  assert.equal(sealCost(s, starter), 80);
  assert.equal(upgradeSeal(s, starter), true);
  assert.equal(sealCost(s, starter), 0);
  assert.equal(upgradeSeal(s, starter), false);
  assert.equal(s.runGold, 0);
  assert.equal(s.sealRanks[starter], 3);
  assert.equal(upgradeSeal(s, 'gold-fracture'), false);
  assert.equal(upgradeSeal(s, 'not-equipped'), false);

  for (const id of ['sumi-afterimage', 'tidal-release', 'folded-flock', 'raijin-drum', 'lucky-lotus', 'pact'])
    assert.ok(deal(s, id));
  assert.equal(s.seals.length, 8);
  assert.equal(s.activeDuals.length, 2);
  assert.equal(activeDualScrolls(s.seals).length, 12);
  assert.ok(inscribe(s, 'kite', s.activeDuals[1].id));
  assert.equal(s.activeDuals[1].id, 'kite');
  assert.equal(inscribe(s, 'surge', 'not-active'), false);
  assert.equal(deal(s, 'frayed', 'missing'), false);
  assert.equal(s.phase, 'draft');
  assert.equal(s.seals.length, 8);
  assert.ok(deal(s, 'frayed', 'lucky-lotus'));
  assert.equal(s.player.maxHp, 4);
  assert.ok(s.player.hp <= s.player.maxHp);
  assert.ok(deal(s, 'tempest', 'pact'));
  assert.equal(s.player.maxHp, 6);
  assert.equal(s.sealRanks[starter], 3);
  assert.ok(deal(s, 'flood', starter));
  assert.equal(s.sealRanks[starter], undefined);
  const after = s.seals.filter((id) => id !== 'folded-flock').concat('phoenix');
  const preview = paired(after, s.activeDuals);
  s.phase = 'shop';
  s.runGold = 100;
  s.shopOffers = [{ id: 'shop-1', kind: 'seal', sealId: 'phoenix', price: 70, bought: false }];
  assert.equal(buyShopOffer(s, 'shop-1', 'missing'), false);
  assert.equal(s.runGold, 100);
  assert.equal(buyShopOffer(s, 'shop-1', 'folded-flock'), true);
  assert.equal(s.runGold, 30);
  assert.equal(buyShopOffer(s, 'shop-1'), false);
  assert.deepEqual(s.seals, after);
  assert.deepEqual(s.activeDuals, preview);
  startNewRun(s, { seed: 572 });
  assert.deepEqual(s.seals, [starter]);
  assert.deepEqual(s.sealRanks, { [starter]: 1 });
  assert.equal(s.rerolls, 2);
  assert.deepEqual(s.retired, []);
}

// Verify that upgrades affect actual gameplay, even for support-only seals in the school.
function level(id, up) {
  const s = start();
  if (id !== s.seals[0]) assert.ok(deal(s, id));
  s.phase = 'route';
  s.runGold = 40;
  if (up) assert.ok(upgradeSeal(s, id));
  s.phase = 'playing';
  s.player.invulnTimer = 0;
  s.enemies = [s.enemies[0]];
  Object.assign(s.enemies[0], { x: 1040, y: 380, vx: 0, vy: 0, hp: 1000, maxHp: 1000 });
  return s;
}

function measure(up) {
  const silk = level('vermilion-thread', up);
  const anchorX = silk.player.x + 449;
  const anchorY = silk.player.y;
  silk.anchors = [{ ...silk.anchors[0], x: anchorX, y: anchorY, baseY: anchorY }];
  silk.secrets = [];
  stepGame(silk, { ...idle, aimX: anchorX, aimY: anchorY, tether: true });

  const gold = level('toll', up);
  Object.assign(gold.enemies[0], { x: gold.player.x, y: gold.player.y });
  stepGame(gold, { ...idle, dashTap: true });

  const ink = level('night', up);
  ink.player.focusMeter = 0;
  stepGame(ink, idle);

  const wave = level('foam', up);
  const p = wave.player;
  p.vx = p.vy = 0;
  p.cleaveTimer = 0.18;
  wave.projectiles = [
    { id: 800, kind: 'enemy_orb', friendly: false, age: 0, maxAge: 1, vx: 0, vy: 0, x: p.x + p.radius + 31, y: p.y, radius: 10 },
  ];
  stepGame(wave, idle);

  const paper = level('nest', up);
  Object.assign(paper.player, { tetherActive: true, prevTetherInput: true, cleaveCharge: 0.82 });
  stepGame(paper, idle);

  const thunder = level('fork', up);
  stepGame(thunder, { ...idle, dashTap: true });

  return {
    latched: silk.player.tetherActive,
    damage: 1000 - gold.enemies[0].hp,
    focus: ink.player.focusMeter,
    parries: wave.parries,
    cranes: paper.projectiles.filter((pr) => pr.kind === 'crane').length,
    cooldown: thunder.player.dashCd,
  };
}
const base = measure(false),
  enhanced = measure(true);
assert.ok(enhanced.latched && !base.latched);
assert.ok(enhanced.damage > base.damage);
assert.ok(enhanced.focus > base.focus);
assert.equal(enhanced.parries, base.parries + 1);
assert.equal(enhanced.cranes, base.cranes + 1);
assert.ok(enhanced.cooldown < base.cooldown);

console.log('Silkspine builds passed (100 boss drafts, retirement, shop, duo swaps, rerolls, ranks and six school bonuses).');
