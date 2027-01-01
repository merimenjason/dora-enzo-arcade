import assert from 'node:assert/strict';
import {
  BIOMES,
  CHASSIS_LIST,
  RELICS,
  SYNERGY_META,
  DUO_EVOLUTIONS,
  LEGENDARIES,
  activeDuoEvolutions,
  dailyDigForDate,
  relicById,
} from '../.checks/goldvein-data.js';
import {
  MAX_RANK,
  LEGEND_THRESHOLD,
  DUO_SLOTS,
  freshBuild,
  giveRelic,
  draftRelics,
  familyRanks,
  eligibleLegendaries,
  equipLegendary,
  equipDuo,
  buildModifiers,
  relicDamage,
  procBuild,
  tickBuild,
} from '../.checks/goldvein-builds.js';
import {
  ROLES,
  BUILDINGS,
  FOSSILS,
  RESIDENTS,
  CONTRACTS,
  readCamp,
  roleFor,
  buildingLevel,
  chooseRole,
  buildingCost,
  buildBuilding,
  acceptHunt,
  claimHunt,
  huntProgress,
  logCamp,
} from '../.checks/goldvein-camp.js';
import {
  createGameState,
  startNewRun,
  stepGame,
  parseSave,
  serializeSave,
  nextRand,
  selectDraftRelic,
  pickRoute,
  buyShopOffer,
  buyChassisOrEquip,
  FIXED_DT,
  CELL_AMBER,
  CELL_SIZE,
  GRID_W,
} from '../.checks/goldvein-game.js';

const input = { steerX: 0, steerY: 0, boost: false, slam: false };
function run(opts = {}) {
  const state = createGameState(16200);
  startNewRun(state, { seed: 16200, ...opts });
  return state;
}

function unique(records, size) {
  assert.equal(records.length, size);
  assert.equal(new Set(records.map((r) => r.id)).size, size);
}
unique(RELICS, 72);
unique(CHASSIS_LIST, 6);
unique(BIOMES, 7);
unique(LEGENDARIES, 8);
unique(DUO_EVOLUTIONS, 20);
unique(ROLES, 6);
unique(BUILDINGS, 6);
unique(FOSSILS, 14);
unique(RESIDENTS, 6);
unique(CONTRACTS, 9);
assert.equal(new Set(DUO_EVOLUTIONS.map((d) => [...d.tags].sort().join('/'))).size, 20);
for (const tag in SYNERGY_META) {
  assert.equal(RELICS.filter((r) => r.tag === tag).length, 9, tag);
  assert.equal(LEGENDARIES.filter((r) => r.tag === tag).length, 1, tag);
  assert.equal(DUO_EVOLUTIONS.filter((r) => r.tags.includes(tag)).length, 5, tag);
}

// Every starter supports an in-family draft, an upgrade, and a fresh direction.
// The choice must come from this draft. Inserting an arbitrary ID earns nothing.
for (const chassis of CHASSIS_LIST) {
  const s = run({ chassis: chassis.id });
  assert.deepEqual(s.relics, [chassis.startRelic]);
  const picks = draftRelics(s, () => nextRand(s));
  assert.equal(picks[0].tag, relicById(chassis.startRelic).tag);
  assert.notEqual(picks[0].id, chassis.startRelic);
  assert.equal(picks[1].id, chassis.startRelic);
  assert.notEqual(picks[0].tag, picks[2].tag);
  s.phase = 'draft';
  s.draftChoices = picks;
  selectDraftRelic(s, 'unearned');
  assert.equal(s.phase, 'draft');
  selectDraftRelic(s, chassis.startRelic);
  assert.equal(s.build.ranks[chassis.startRelic], 2);
  assert.equal(s.phase, 'route');
  assert.equal(s.relics.length, 1);
  const rare = draftRelics(s, () => nextRand(s), 9, 'rare');
  assert(rare.every((r) => r.rarity !== 'common'));
  assert.equal(new Set(rare.map((r) => r.id)).size, 9);
  const mythic = draftRelics(s, () => nextRand(s), 3, 'mythic');
  assert(mythic.every((r) => r.rarity === 'mythic'));
  s.routeChoices = [{ kind: 'shop' }];
  pickRoute(s, 0);
  const offer = s.shopOffers.find((o) => o.relicId === chassis.startRelic);
  s.runJade = offer.price;
  assert.equal(buyShopOffer(s, offer.id), true);
  assert.equal(buyShopOffer(s, offer.id), false);
  assert.equal(s.build.ranks[chassis.startRelic], MAX_RANK);
  assert(!draftRelics(s, () => nextRand(s), 72).some((r) => r.id === chassis.startRelic));
}

// The rank ceiling must not duplicate health effects, force a fourth duo,
// silently replace an equipped legendary, or hang a saturated Endless draft.
{
  const s = run();
  const p = s.player;
  assert.equal(equipLegendary(s, 'vault'), false);
  assert.equal(equipDuo(s, 'spring', 0), false);
  assert.equal(giveRelic(s, 'unknown'), false);
  const hp = p.maxHp,
    shield = p.maxShield;
  for (const r of RELICS) {
    while ((s.build.ranks[r.id] ?? 0) < MAX_RANK) assert(giveRelic(s, r.id));
    assert.equal(giveRelic(s, r.id), false);
    assert(s.activeDuos.length <= DUO_SLOTS);
  }
  assert.equal(p.maxHp, hp + 2 + 9);
  assert.equal(p.maxShield, shield + 1);
  assert.equal(s.relics.length, 72);
  assert.equal(s.save.discoveredRelics.length, 72);
  assert.equal(s.build.upgrades, 144);
  assert.equal(s.build.legendary, LEGENDARIES[0].id);
  assert.equal(activeDuoEvolutions(s.relics).length, 20);
  assert.deepEqual(eligibleLegendaries(s), LEGENDARIES);
  for (const l of LEGENDARIES) {
    assert.equal(familyRanks(s, l.tag), 27);
    assert.equal(s.build.mastered[l.tag], 9);
    assert(equipLegendary(s, l.id));
    assert.equal(s.build.legendary, l.id);
  }
  for (const d of DUO_EVOLUTIONS) {
    assert(equipDuo(s, d.id, 1));
    assert.equal(s.activeDuos[1].id, d.id);
    assert.equal(new Set(s.activeDuos).size, DUO_SLOTS);
    assert.equal(equipDuo(s, d.id, 3), false);
  }
  assert.deepEqual(
    draftRelics(s, () => nextRand(s)),
    []
  );
  startNewRun(s, { seed: 16200 });
  assert.deepEqual(s.build, run().build);
  assert.equal(s.save.discoveredRelics.length, 72);
}

// Combat fixtures record calls made through the real engine's build interface.
// Tests isolate one effect from the other possible ways to activate the family.
function range(...relics) {
  const s = run();
  s.relics = [];
  s.build = freshBuild();
  const p = s.player,
    e = s.enemies[0];
  s.enemies = [e];
  Object.assign(p, { shield: 1, hp: 2, invulnTimer: 0, slamCd: 2, breachDepth: 240 });
  Object.assign(e, { x: p.x + 80, y: p.y, hp: 500, maxHp: 500, flies: true, armored: true });
  for (const id of relics) assert(giveRelic(s, id), id);
  s.build.legendary = null;
  const calls = { arcs: [], shots: [], damage: [], rings: [] };
  const hooks = {
    damage: (_, enemy, damage, _crit, source) => calls.damage.push({ enemy, damage, source }),
    arc: (_s, _x, _y, damage, jumps) => calls.arcs.push({ damage, jumps }),
    shots: (_s, _x, _y, count, kind, damage) => calls.shots.push({ count, kind, damage }),
    shock: (_s, _x, _y, radius) => calls.rings.push(radius),
    popup: () => {},
  };
  return {
    s,
    p,
    e,
    calls,
    fire: (event, count = 1, amount = 0) => {
      for (let i = 0; i < count; i++) procBuild(s, event, hooks, e, amount);
    },
    tick: (dt) => {
      s.elapsed += dt;
      tickBuild(s, dt, hooks);
    },
  };
}

// Exercise all eight new relic families, including cooldowns and once-per-run effects.
{
  const { s, p, e, calls, fire, tick } = range('fireglass', 'tailpipe', 'clinker', 'charcoal', 'blowoff');
  p.overdriveHeat = 0.8;
  assert.equal(buildModifiers(s).crit, 0.2);
  fire('lunge');
  fire('ko');
  fire('hurt');
  assert.deepEqual(
    s.emberMines.map((m) => m.damage),
    [30, 30, 30, 45]
  );
  assert.equal(relicDamage(s, e, 'drill'), 1.4);
  p.overheated = 1;
  tick(0.1);
  assert.equal(p.overheated, 0);
  assert.equal(calls.damage[0].damage, 90);
  p.overheated = 1;
  tick(4.2);
  assert.equal(p.overheated, 1);
  assert.equal(relicDamage(s, e, 'drill'), 1);
}
{
  const { s, e, calls, fire, tick } = range('lapidary', 'green-purse', 'jade-abacus', 'ransom', 'green-flash');
  fire('secret');
  assert.equal(s.runJade, 18);
  s.runJade = 550;
  assert.equal(relicDamage(s, e, 'drill'), 1.75);
  fire('drill', 3);
  assert.equal(calls.shots[0].count, 4);
  fire('jade');
  assert.equal(buildModifiers(s).crit, 0.5);
  tick(2.1);
  assert.equal(buildModifiers(s).crit, 0);
}
{
  const { s, p, calls, fire, tick } = range('fork', 'weathervane', 'spark-plug', 'stepdown', 'stratosphere');
  p.inSoil = false;
  p.boosting = true;
  assert.equal(buildModifiers(s).turn, 1.22);
  fire('counter');
  fire('lunge');
  fire('drill', 3);
  assert.equal(p.slamCd, 1);
  tick(0.1);
  tick(0.1);
  assert.deepEqual(
    calls.arcs.map((a) => a.damage),
    [32, 25, 25]
  );
}
{
  const { s, p, calls, fire, tick } = range('wristwatch', 'toffee', 'resin-net', 'moth', 'second-sun');
  p.breachSurgeTimer = 1;
  p.overdriveHeat = 0.35;
  s.projectiles.push({ x: p.x, y: p.y, age: 0, maxAge: 1, friendly: false });
  fire('ko');
  fire('amber');
  fire('counter');
  fire('lunge');
  fire('slam');
  assert.equal(p.breachSurgeTimer, 1.45);
  assert.equal(p.overdriveHeat, 0);
  assert(s.projectiles[0].age > 1);
  assert.equal(s.slowMoTimer, 0.55);
  tick(0.4);
  assert(!calls.damage.length);
  tick(0.06);
  assert.equal(calls.damage[0].damage, 65);
  fire('slam');
  fire('chamber');
  tick(1);
  assert.equal(calls.damage.length, 1, 'Aftershocks do not carry across chambers');
}
{
  const { s, p, e, calls, fire } = range('field-rations', 'fern', 'lotus', 'nettles', 'phoenix-orchid');
  p.shield = 0;
  fire('secret');
  assert.equal(p.hp, 3);
  assert.equal(relicDamage(s, e, 'drill'), 1.25);
  fire('jade', 5);
  p.hp = 0;
  fire('hurt');
  assert.equal(p.hp, 3);
  assert.deepEqual(
    calls.shots.map((a) => a.count),
    [2, 5]
  );
  fire('chamber');
  p.hp = 0;
  fire('hurt');
  assert.equal(p.hp, 0);
}
{
  const { s, p, calls, fire, tick } = range('metronome', 'pickup', 'harmony', 'refrain', 'downbeat');
  fire('breach', 4);
  assert.equal(p.combo, 8);
  assert.equal(buildModifiers(s).crit, 0.18);
  const previous = p.comboTimer;
  tick(1);
  assert.equal(p.comboTimer, previous + 0.3);
  fire('counter');
  fire('drill', 4);
  assert.equal(calls.shots[0].kind, 'echo');
  assert.equal(calls.rings[0], 210);
}
{
  const { s, p, e, fire, calls } = range(...RELICS.filter((r) => r.tag === 'tide').map((r) => r.id));
  p.inSoil = false;
  p.tunnelTime = 1;
  p.overdriveHeat = 0.24;
  const mods = buildModifiers(s);
  assert.deepEqual([mods.breach, mods.turn, mods.speed], [1.15, 1.15, 1.12]);
  assert.equal(relicDamage(s, e, 'slam'), 1.9);
  assert.equal(relicDamage(s, e, 'drill'), 1.9);
  fire('breach', 2);
  assert.equal(p.overdriveHeat, 0);
  assert.equal(p.shield, 2);
  assert.equal(calls.shots[0].count, 3);
  fire('slam');
  assert(e.x < p.x + 80 && e.stunTimer > 0);
}
{
  const { s, p, e, fire, calls } = range(...RELICS.filter((r) => r.tag === 'iron').map((r) => r.id));
  p.lungeTimer = 0.15;
  const mods = buildModifiers(s);
  assert(Math.abs(mods.heat - 0.82) < 1e-9);
  assert.equal(mods.slamCd, 0.82);
  assert(Math.abs(relicDamage(s, e, 'drill') - 2.13) < 1e-9);
  fire('chamber');
  assert.equal(p.shield, 3);
  fire('counter');
  assert.equal(p.slamCd, 0);
  fire('lunge', 3);
  assert.equal(calls.damage[0].damage, 85);
}

// Pick one non-generator from each family to catch dead combinations.
// Each recipe has a visible benefit even without the original starter.
const sample = {
  molten: 'fireglass',
  jade: 'ransom',
  storm: 'weathervane',
  amber: 'wristwatch',
  bloom: 'fern',
  bell: 'metronome',
  tide: 'jet-fin',
  iron: 'oilcan',
};
for (const d of DUO_EVOLUTIONS) {
  const { s, p, e, calls, fire, tick } = range(...d.tags.map((tag) => sample[tag]));
  assert.deepEqual(
    s.activeDuos.map((a) => a.id),
    [d.id]
  );
  p.overdriveHeat = 0.8;
  switch (d.id) {
    case 'lava-breach':
      fire('breach');
      assert.equal(calls.damage[0].source, 'lava');
      break;
    case 'storm-vein':
      fire('breach');
      assert.equal(calls.shots[0].kind, 'jade');
      break;
    case 'emerald-garden':
      fire('ko');
      assert.equal(calls.shots[0].kind, 'jade');
      break;
    case 'golden-typhoon':
      fire('counter');
      assert.equal(calls.arcs[0].jumps, 1);
      break;
    case 'tempered':
      fire('counter');
      assert.equal(p.overdriveHeat, 0);
      assert(calls.damage[0].damage > 90);
      break;
    case 'steam':
      fire('breach');
      assert.equal(p.overdriveHeat, 0);
      assert.equal(calls.damage[0].damage, 75);
      break;
    case 'fireweed':
      fire('lunge');
      assert.equal(calls.shots[0].count, 4);
      break;
    case 'flechettes':
      fire('counter');
      assert.equal(calls.shots[0].count, 5);
      break;
    case 'spring':
      fire('jade');
      assert.equal(buildModifiers(s).slamRadius, 1.25);
      assert.equal(relicDamage(s, e, 'slam'), 1.7);
      fire('slam');
      assert.equal(buildModifiers(s).slamRadius, 1);
      break;
    case 'crystal-song':
      fire('jade');
      assert.equal(p.combo, 3);
      assert.equal(calls.shots[0].kind, 'echo');
      break;
    case 'cloud':
      fire('breach');
      assert.deepEqual(calls.arcs, [{ damage: 60, jumps: 3 }]);
      break;
    case 'magnet':
      s.projectiles = [{ x: p.x, y: p.y, age: 0, maxAge: 2, vx: 10, vy: 0, friendly: false }];
      fire('lunge');
      assert.equal(s.projectiles[0].kind, 'reflected');
      assert(s.projectiles[0].homing && s.projectiles[0].friendly);
      break;
    case 'pollinator':
      fire('drill', 2);
      assert.equal(calls.shots[0].kind, 'pollen');
      assert.equal(calls.arcs.length, 1);
      break;
    case 'lacquer':
      fire('counter', 2);
      assert.equal(p.shield, 2);
      fire('hurt');
      assert.equal(p.invulnTimer, 0.5);
      break;
    case 'foam':
      fire('breach');
      tick(0.51);
      assert.equal(calls.damage[0].damage, 70);
      break;
    case 'pendulum':
      fire('lunge', 3);
      fire('slam', 2);
      fire('lunge');
      assert.equal(calls.shots.length, 2);
      break;
    case 'rose-mail':
      fire('drill');
      assert.equal(calls.shots[0].kind, 'pollen');
      fire('ko');
      assert.equal(p.shield, 2);
      break;
    case 'whale-song':
      p.combo = 8;
      fire('breach');
      assert(e.stunTimer > 0);
      break;
    // These two are triggered by physical interactions in the engine.
    case 'sun-grove': {
      const gx = Math.floor((p.x + 18) / CELL_SIZE),
        gy = Math.floor(p.y / CELL_SIZE);
      s.terrain[gy * GRID_W + gx] = CELL_AMBER;
      stepGame(s, { ...input, steerX: 1 }, FIXED_DT);
      assert(p.shield >= 2);
      break;
    }
    case 'bell-nova':
      Object.assign(p, { x: 540, y: 94, vx: 0, vy: 0, slamCd: 0, inSoil: false, wasInSoil: false });
      e.x = 540;
      e.y = 315;
      for (let i = 0; i < 36 && !s.slams; i++) stepGame(s, { ...input, steerY: 1, slam: i === 0 }, FIXED_DT);
      assert(s.slams === 1 && s.shockwaves.length >= 2);
      break;
    default:
      assert.fail('Please test duo ' + d.id);
  }
}

// Thresholds count copies as well as unique finds. Every legendary must
// contribute a different action, and delayed damage must follow its target.
for (const l of LEGENDARIES) {
  const { s, p, e, calls, fire, tick } = range();
  const family = RELICS.filter((r) => r.tag === l.tag);
  for (let i = 0; i < LEGEND_THRESHOLD; i++) {
    assert.equal(s.build.legendary, null);
    giveRelic(s, family[Math.floor(i / 3)].id);
  }
  assert.equal(s.build.legendary, l.id);
  switch (l.id) {
    case 'supernova':
      p.boosting = true;
      p.overdriveHeat = 0.9;
      tick(0.1);
      assert.equal(calls.damage[0].damage, 40);
      break;
    case 'vault':
      s.runJade = 2;
      fire('drill');
      assert.equal(s.runJade, 2);
      p.boosting = true;
      fire('drill');
      assert.equal(s.runJade, 0);
      assert.equal(calls.shots[0].count, 4);
      fire('ko');
      assert.equal(s.runJade, 6);
      break;
    case 'thunder':
      tick(0.1);
      tick(0.1);
      fire('counter');
      tick(0.1);
      assert.equal(calls.arcs.length, 2);
      break;
    case 'sundial':
      fire('drill', 1, 100);
      tick(0.1);
      assert(!calls.damage.length);
      e.x = 1220;
      tick(0.31);
      assert.equal(calls.damage[0].enemy, e);
      assert.equal(Math.round(calls.damage[0].damage * relicDamage(s, e, 'amber')), 70);
      break;
    case 'springtime':
      fire('drill', 4);
      assert.equal(p.shield, 2);
      assert.equal(calls.shots[0].count, 6);
      break;
    case 'orchestra':
      p.combo = 10;
      fire('drill', 2);
      assert.equal(calls.shots[0].kind, 'echo');
      break;
    case 'tsunami':
      fire('breach');
      assert.equal(p.slamCd, 0);
      assert.equal(calls.damage[0].damage, 65);
      break;
    case 'aegis': {
      const before = relicDamage(s, e, 'drill');
      fire('counter');
      assert.equal(p.invulnTimer, 2);
      assert.equal(relicDamage(s, e, 'drill'), 2 * before);
      break;
    }
    default:
      assert.fail('Please test legendary ' + l.id);
  }
}

function maxCamp(s) {
  s.save.bankJade = 50000;
  for (const building of BUILDINGS) {
    for (let i = 0; i < 3; i++) {
      const price = buildingCost(s.save, building.id),
        bank = s.save.bankJade;
      assert(price > 0);
      assert(buildBuilding(s.save, building.id).ok);
      assert.equal(s.save.bankJade, bank - price);
    }
    assert(!buildBuilding(s.save, building.id).ok);
    assert.equal(buildingLevel(s, building.id), 3);
  }
}

// Legacy saves, malformed saves, discounted construction, all six roles,
// all collectible pair rewards, and every hunt across a save/load boundary.
{
  assert.deepEqual(parseSave('{"version":1,"bankJade":90}').camp, readCamp());
  const bad = readCamp({
    role: 'gambler',
    buildings: { office: -1, lab: Infinity, lodge: 10 },
    completed: ['star', 'star', 'bogus'],
    rescued: ['bad'],
    hunt: 'star',
    progress: { watch: -2 },
    fossils: [FOSSILS[0].id, FOSSILS[0].id, null],
  });
  assert.equal(bad.buildings.lab, 0);
  assert.equal(bad.buildings.lodge, 3);
  assert.equal(bad.progress.watch, 0);
  assert.equal(bad.role, 'prospector');
  assert.equal(bad.hunt, null);
  assert.deepEqual(bad.completed, ['star']);
  assert.deepEqual(bad.rescued, []);
  assert.equal(bad.fossils.length, 1);
  const s = run(),
    save = s.save;
  assert(!buildBuilding(save, 'garden').ok);
  for (const r of ROLES) assert.equal(chooseRole(save, r.id).ok, !r.building);
  for (const b of BIOMES) {
    s.biomeIndex = b.index;
    const resident = RESIDENTS.find((r) => r.biome === b.index);
    if (resident) {
      const cost = buildingCost(save, resident.building);
      logCamp(s, 'rescue');
      assert.equal(buildingCost(save, resident.building), Math.floor(cost * 0.75));
    }
    const jade = s.runJade;
    logCamp(s, 'fossil');
    logCamp(s, 'fossil');
    assert.equal(s.runJade, jade + 60);
    logCamp(s, 'fossil');
    assert.equal(s.runJade, jade + 78);
  }
  assert.equal(save.camp.fossils.length, FOSSILS.length);
  assert.equal(save.camp.rescued.length, RESIDENTS.length);
  const mods = buildModifiers(s);
  maxCamp(s);
  assert.equal(buildModifiers(s).sonar, mods.sonar + 75 + FOSSILS.length * 5);
  assert(buildModifiers(s).skillCd < mods.skillCd);
  assert(buildModifiers(s).heat < mods.heat);
  assert(buildModifiers(s).jade > mods.jade);
  assert(relicDamage(s, { isBoss: true }, 'drill') > 1);
  for (const c of CONTRACTS) {
    assert(acceptHunt(save, c.id).ok);
    assert(!claimHunt(save, c.id).ok);
    const bank = save.bankJade;
    logCamp(s, c.event);
    save.camp = parseSave(serializeSave(save)).camp;
    assert.equal(save.camp.hunt, c.id);
    assert.equal(huntProgress(save, c.id), 1);
    for (let n = 0; n < c.target; n++) logCamp(s, c.event);
    assert.equal(huntProgress(save, c.id), c.target);
    assert(claimHunt(save, c.id).ok);
    assert(!claimHunt(save, c.id).ok);
    assert(!acceptHunt(save, c.id).ok);
    assert.equal(save.bankJade, bank + c.reward);
    assert.equal(save.camp.hunt, null);
  }
  for (const ch of CHASSIS_LIST) assert(buyChassisOrEquip(s, ch.id).ok);
  assert.deepEqual(parseSave(serializeSave(save)).camp, save.camp);
  assert.deepEqual(parseSave(serializeSave(save)).unlockedChassis, save.unlockedChassis);
}

// Pinned hunts and finds must work when uncovered with the drill too.
{
  const s = run({ mode: 'prospect' });
  assert(acceptHunt(s.save, 'post').ok);
  for (const kind of ['fossil', 'rescue']) {
    const item = s.secrets.find((a) => a.kind === kind);
    Object.assign(s.player, { x: item.x, y: item.y, vx: 0, vy: 0 });
    stepGame(s, input, FIXED_DT);
    assert(item.found, kind);
  }
  assert.equal(s.save.camp.rescued.length, 1);
  assert.equal(s.save.camp.fossils.length, 1);
  assert.equal(huntProgress(s.save, 'post'), 2);
  acceptHunt(s.save, 'return');
  logCamp(s, 'secret');
  assert.equal(huntProgress(s.save, 'post'), 2);
  acceptHunt(s.save, 'post');
  logCamp(s, 'secret');
  assert(claimHunt(s.save, 'post').ok);
}

// Active co-pilot powers are exercised through actual frame input.
for (const role of ROLES) {
  const s = run();
  maxCamp(s);
  assert(chooseRole(s.save, role.id).ok);
  startNewRun(s, { seed: 16200 });
  assert.equal(roleFor(s), role.id);
  const p = s.player,
    e = s.enemies[0];
  Object.assign(p, { hp: 2, shield: 0 });
  Object.assign(e, { x: p.x + 150, y: p.y, hp: 500, maxHp: 500 });
  stepGame(s, { ...input, skill: true }, FIXED_DT);
  assert(s.skillCd > 0, role.name);
  switch (role.id) {
    case 'prospector':
      assert(s.sonarTime > 0);
      break;
    case 'engineer':
      assert.equal(p.hp, 3);
      assert.equal(p.shield, 1);
      break;
    case 'naturalist':
      assert(e.stunTimer > 1);
      break;
    case 'stormcaller':
      assert(s.lightningArcs.length > 0);
      break;
    case 'gambler':
      assert(s.critTime > 0);
      break;
    case 'demolitionist':
      assert(e.hp < 500);
      break;
    default:
      assert.fail('Please test role ' + role.id);
  }
}

// Same Daily date and input must yield the same simulation despite every
// possible camp bonus, another co-pilot, a different chassis, and fossils.
{
  for (let day = 1; day <= 365; day++) {
    const daily = dailyDigForDate(new Date(Date.UTC(2028, 0, day)).toISOString().slice(0, 10));
    assert.notEqual(daily.bonusRelicId, CHASSIS_LIST.find((c) => c.id === daily.chassis).startRelic);
  }
  const a = run(),
    b = run();
  maxCamp(b);
  b.save.camp.fossils = FOSSILS.map((r) => r.id);
  b.save.upgrades = { auger: 4, hull: 4, pouch: 3, compass: 4 };
  buyChassisOrEquip(b, 'pangolin');
  chooseRole(b.save, 'gambler');
  acceptHunt(b.save, 'post');
  const prior = structuredClone(b.save.camp);
  for (const s of [a, b]) {
    startNewRun(s, { mode: 'daily', dateKey: '2028-01-27' });
    assert.equal(roleFor(s), 'prospector');
    for (const building of BUILDINGS) assert.equal(buildingLevel(s, building.id), 0);
    for (const kind of ['secret', 'fossil', 'rescue']) assert.equal(logCamp(s, kind), null);
    for (let i = 0; i < 300; i++)
      stepGame(
        s,
        {
          steerX: Math.cos(i * 0.05),
          steerY: Math.sin(i * 0.05),
          boost: i % 3 !== 0,
          slam: i % 69 === 0,
          skill: i === 5,
        },
        FIXED_DT
      );
  }
  assert.deepEqual(b.save.camp, prior);
  assert.deepEqual(buildModifiers(a), buildModifiers(b));
  for (const k of [
    'build',
    'relics',
    'enemies',
    'player',
    'terrain',
    'rngState',
    'runJade',
    'runScore',
    'projectiles',
  ])
    assert.deepEqual(a[k], b[k], k);
}

console.log('Goldvein buildcraft, camp progression and Daily isolation passed.');
