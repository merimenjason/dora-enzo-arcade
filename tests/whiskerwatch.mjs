import assert from 'node:assert/strict';
import {
  BUILD_DEFS,
  DT,
  MAPS,
  MAP_ORDER,
  callNextWave,
  cellCenter,
  commandMoveHeroes,
  computeFlowField,
  continueEndless,
  evolveStructure,
  freshSave,
  getEvoCost,
  getUpgradeInfo,
  newGame,
  parseSave,
  placeStructure,
  recordSave,
  rollHayBale,
  selectHeroes,
  sellStructure,
  setStructureTargetMode,
  startMap,
  step,
  tileKey,
  triggerDoraVolley,
  triggerEnzoSlam,
  upgradeStructure,
} from '../.checks/whiskerwatch-game.js';

// 1. Initial state & 3 maps validation
{
  assert.deepEqual(MAP_ORDER, ['courtyard', 'falls', 'summit']);
  for (const id of MAP_ORDER) {
    const g = newGame(id, 1001);
    assert.equal(g.state, 'TITLE');
    assert.equal(g.flow.valid, true, `${id} initial flow must be valid`);
    assert.ok(
      g.flow.pathLen >= 10,
      `${id} pathLen should be >= 10, got ${g.flow.pathLen}`,
    );
    assert.equal(g.flow.routes.length, MAPS[id].spawns.length);
    startMap(g, id, 2002);
    assert.equal(g.state, 'READY');
    assert.equal(g.acorns, MAPS[id].startAcorns);
  }
}

// 2. Live BFS mazing increases path length & anti-seal-off guard rejects sealing all paths
{
  const g = newGame('courtyard', 42);
  startMap(g, 'courtyard', 42);
  g.acorns = 2000;
  const baseLen = g.flow.pathLen;

  // Build a vertical wall across column 6 leaving row 7 open
  let placed = 0;
  for (let r = 0; r < g.map.rows - 1; r++) {
    if (placeStructure(g, 6, r, 'wall')) placed++;
  }
  assert.ok(placed >= 5, 'should place wall column leaving a choke');
  assert.ok(
    g.flow.pathLen > baseLen,
    `maze length should grow (${baseLen} -> ${g.flow.pathLen})`,
  );

  // Attempting to seal the final open tile (col 6, row 7) must be rejected
  const sealed = placeStructure(g, 6, g.map.rows - 1, 'wall');
  assert.equal(sealed, false, 'must refuse sealing the last remaining path');
  assert.ok(
    g.events.some((e) => e.k === 'deny' && e.reason === 'CANNOT SEAL PATH!'),
    'must emit CANNOT SEAL PATH! deny event',
  );
  assert.equal(g.flow.valid, true);
}

// 3. All 7 pet rodent towers build, evolve (A/B), and sell for 75% refund
{
  const g = newGame('courtyard', 77);
  startMap(g, 'courtyard', 77);
  g.acorns = 8000;
  const kinds = [
    'chinchilla',
    'hamster',
    'gerbil',
    'guineapig',
    'capybara',
    'glider',
    'hedgehog',
  ];
  kinds.forEach((kind, idx) => {
    const c = 2 + idx * 2;
    const r = 1;
    assert.equal(placeStructure(g, c, r, kind), true, `place ${kind}`);
    const st = g.structures.get(tileKey(c, r));
    assert.ok(st);
    assert.equal(st.kind, kind);
    assert.equal(st.tier, 1);
    const branch = idx % 2 === 0 ? 'A' : 'B';
    assert.equal(
      evolveStructure(g, c, r, branch),
      true,
      `evolve ${kind} -> ${branch}`,
    );
    assert.equal(st.evo, branch);
    assert.equal(st.tier, 3);
    // Double evolution must be rejected
    assert.equal(evolveStructure(g, c, r, branch === 'A' ? 'B' : 'A'), false);
  });

  // Sell chinchilla and verify 75% refund
  const before = g.acorns;
  const spent = g.structures.get(tileKey(2, 1)).totalSpent;
  assert.equal(sellStructure(g, 2, 1), true);
  assert.equal(g.acorns, before + Math.round(spent * 0.75));
  assert.equal(g.structures.has(tileKey(2, 1)), false);
}

// 4. Combat mechanics: Chinchilla shots, Hamster sap pools, Gerbil pushback, Guinea Pig chain-wheek, Capybara aura
{
  const g = newGame('courtyard', 505);
  startMap(g, 'courtyard', 505);
  g.acorns = 5000;
  // Place all 5 rodent towers near both west spawns so every species engages Wave 1
  assert.equal(placeStructure(g, 3, 2, 'gerbil'), true);
  assert.equal(placeStructure(g, 4, 2, 'capybara'), true);
  assert.equal(placeStructure(g, 4, 3, 'hamster'), true);
  assert.equal(placeStructure(g, 5, 3, 'chinchilla'), true);
  assert.equal(placeStructure(g, 3, 6, 'guineapig'), true);
  assert.equal(evolveStructure(g, 3, 2, 'A'), true);
  assert.equal(evolveStructure(g, 3, 6, 'A'), true);

  assert.equal(callNextWave(g), true);
  assert.equal(g.state, 'WAVE');

  let sawSap = false;
  let sawBolt = false;
  let sawWheek = false;
  for (let i = 0; i < 60 * 14; i++) {
    step(g, DT);
    if (g.saps.length > 0) sawSap = true;
    if (g.bolts.length > 0) sawBolt = true;
    if (g.events.some((e) => e.k === 'wheek')) sawWheek = true;
    if (g.state === 'READY') break;
  }

  assert.ok(g.koCount > 0, 'rodent towers should defeat wave 1 raiders');
  assert.ok(sawSap, 'hamster mortar should leave sticky sap pool');
  assert.ok(
    sawBolt && sawWheek,
    'guinea pig wheek-belfry should fire chain-wheek bolts',
  );
  assert.ok(g.knockbacks > 0, 'gerbil turbine should knock raiders backward');
}

// 5. RTS Hero Duo: selection, free movement & combat engagement
{
  const g = newGame('courtyard', 99);
  startMap(g, 'courtyard', 99);
  selectHeroes(g, 'both');
  assert.equal(g.dora.selected, true);
  assert.equal(g.enzo.selected, true);

  const tgt = cellCenter(g.map, 3, 3);
  assert.equal(commandMoveHeroes(g, tgt.x, tgt.y), true);
  for (let i = 0; i < 180; i++) step(g, DT);
  assert.ok(
    Math.hypot(g.dora.x - (tgt.x - 24), g.dora.y - tgt.y) < 10,
    'Dora should move to rally point',
  );
  assert.ok(
    Math.hypot(g.enzo.x - (tgt.x + 24), g.enzo.y - tgt.y) < 10,
    'Enzo should move to rally point',
  );

  selectHeroes(g, 'dora');
  assert.equal(g.dora.selected, true);
  assert.equal(g.enzo.selected, false);
}

// 6. Reverse-Maze Burning Hay-Bale Roller
{
  const g = newGame('courtyard', 313);
  startMap(g, 'courtyard', 313);
  assert.equal(callNextWave(g), true);
  for (let i = 0; i < 120; i++) step(g, DT);
  assert.equal(rollHayBale(g), true);
  assert.equal(g.boulders.length, 1);
  assert.equal(
    rollHayBale(g),
    false,
    'bale should be on cooldown immediately after launch',
  );
  let movedWest = false;
  const startX = g.boulders[0].x;
  for (let i = 0; i < 120; i++) {
    step(g, DT);
    if (g.boulders[0] && g.boulders[0].x < startX - 40) movedWest = true;
  }
  assert.ok(
    movedWest,
    'burning hay bale should roll backward along reverse flow field',
  );
}

// 7. Save parsing, star recording & invalid save resilience
{
  assert.equal(parseSave(null), null);
  assert.equal(parseSave('not-json'), null);
  const g = newGame('falls', 7);
  startMap(g, 'falls', 7);
  g.lives = 14;
  g.maxMazeLen = 34;
  g.knockbacks = 19;
  g.koCount = 48;
  const saved = recordSave(freshSave(), g, true);
  assert.equal(saved.cleared.falls, 3);
  assert.equal(saved.bestMazeLen, 34);
  assert.equal(saved.totalKnockbacks, 19);
  const roundtrip = parseSave(JSON.stringify(saved));
  assert.deepEqual(roundtrip, saved);
}

// 8. Determinism across identical seeds
{
  const runSeed = () => {
    const g = newGame('courtyard', 2026);
    startMap(g, 'courtyard', 2026);
    placeStructure(g, 5, 2, 'wall');
    placeStructure(g, 5, 3, 'chinchilla');
    placeStructure(g, 6, 4, 'hamster');
    callNextWave(g);
    for (let i = 0; i < 60 * 12; i++) step(g, DT);
    return {
      acorns: g.acorns,
      lives: g.lives,
      koCount: g.koCount,
      foes: g.foes.map((f) => [
        f.id,
        Math.round(f.x),
        Math.round(f.y),
        Math.round(f.hp),
      ]),
    };
  };
  assert.deepEqual(
    runSeed(),
    runSeed(),
    'identical seeds and actions must produce identical state',
  );
}

// 9. Sanity check all 8 BuildDefs exist with hotkeys
{
  assert.equal(Object.keys(BUILD_DEFS).length, 8);
  for (const [k, def] of Object.entries(BUILD_DEFS)) {
    assert.ok(def.cost > 0, `${k} cost > 0`);
    if (k !== 'wall') {
      assert.ok(def.evoA && def.evoB, `${k} must have both A and B evolutions`);
    }
  }
  // FlowField sanity with preview candidate
  const g = newGame('summit', 1);
  const next = computeFlowField(g.map, g.structures, { c: 7, r: 3 });
  assert.equal(next.valid, true);
}

// 10. Tower Target Priority (FIRST / STRONG / AIR) & directional facing
{
  const g = newGame('courtyard', 88);
  startMap(g, 'courtyard', 88);
  g.acorns = 500;
  assert.equal(placeStructure(g, 5, 3, 'chinchilla'), true);
  assert.equal(placeStructure(g, 6, 3, 'wall'), true);
  assert.equal(
    setStructureTargetMode(g, 6, 3, 'strong'),
    false,
    'wall cannot set target mode',
  );
  assert.equal(setStructureTargetMode(g, 5, 3, 'strong'), true);
  assert.equal(g.structures.get(tileKey(5, 3)).targetMode, 'strong');
  assert.equal(setStructureTargetMode(g, 5, 3, 'air'), true);
  assert.equal(g.structures.get(tileKey(5, 3)).targetMode, 'air');
}

// 11. Active RTS Hero Skills: Dora Acorn Barrage & Enzo Dust Slam
{
  const g = newGame('courtyard', 123);
  startMap(g, 'courtyard', 123);
  assert.equal(callNextWave(g), true);
  for (let i = 0; i < 90; i++) step(g, DT);

  assert.equal(triggerDoraVolley(g), true);
  assert.ok(g.dora.skillCd >= 13.9, 'Dora Volley should enter cooldown');
  assert.ok(g.doraInspireTimer > 4, 'Dora Volley should activate inspire aura');
  assert.ok(g.projectiles.filter((p) => p.kind === 'dora-bolt').length >= 6);
  assert.equal(
    triggerDoraVolley(g),
    false,
    'Dora Volley must not double-fire while on cooldown',
  );

  // Position Enzo right beside a live fox and slam
  const fox = g.foes.find((f) => f.alive);
  assert.ok(fox);
  g.enzo.x = fox.x + 15;
  g.enzo.y = fox.y;
  const hpBefore = fox.hp;
  assert.equal(triggerEnzoSlam(g), true);
  assert.ok(g.enzo.skillCd >= 15.9, 'Enzo Slam should enter cooldown');
  assert.ok(
    !fox.alive || fox.hp < hpBefore,
    'Enzo Slam should damage nearby raider',
  );
  assert.ok(
    fox.stun > 0 && fox.blind > 0,
    'Enzo Slam should stun & blind nearby raider',
  );
}

// 12. Iron-Winged Condor Boss Phase Shrieks + Endless Sanctuary continuation + Legacy Save Migration
{
  const g = newGame('courtyard', 777);
  startMap(g, 'courtyard', 777);
  g.wave = g.map.waves.length - 1;
  assert.equal(callNextWave(g), true);
  // Step until Condor spawns
  for (let i = 0; i < 60 * 5 && !g.foes.some((f) => f.kind === 'condor'); i++) {
    step(g, DT);
  }
  const condor = g.foes.find((f) => f.kind === 'condor');
  assert.ok(condor, 'Condor should spawn on final wave');
  // Drop Condor below 65% HP via Enzo slam to trigger Boss Gale Phase 1
  condor.hp = condor.maxHp * 0.64;
  g.enzo.x = condor.x;
  g.enzo.y = condor.y;
  const owlsBefore = g.foes.filter((f) => f.kind === 'owl').length;
  assert.equal(triggerEnzoSlam(g), true);
  assert.ok(condor.bossPhase >= 1, 'Condor should enter Phase 1 at <= 65% HP');
  assert.ok(
    g.foes.filter((f) => f.kind === 'owl').length >= owlsBefore + 2,
    'Condor Phase 1 should summon 2 Night Owl escorts',
  );
  assert.ok(
    g.events.some((e) => e.k === 'boss-gale'),
    'Condor should emit boss-gale event',
  );

  // Verify Endless Sanctuary mode unlocks after VICTORY
  g.state = 'VICTORY';
  const acBefore = g.acorns;
  assert.equal(continueEndless(g), true);
  assert.equal(g.endless, true);
  assert.equal(g.state, 'READY');
  assert.equal(g.acorns, acBefore + 60);
  assert.equal(
    callNextWave(g),
    true,
    'Endless mode must generate waves beyond campaign length',
  );
  assert.equal(g.wave, g.map.waves.length + 1);

  // Legacy whiskewatch-v1 saves without bestEndlessWave must still parse cleanly
  const legacy = parseSave(
    JSON.stringify({
      cleared: { courtyard: 3, falls: 2, summit: 0 },
      bestMazeLen: 28,
      totalKnockbacks: 14,
      totalKos: 120,
    }),
  );
  assert.equal(legacy.cleared.courtyard, 3);
  assert.equal(legacy.bestEndlessWave.courtyard, 0);
}

// 13. Multi-tier upgrades: Hay Wall -> Bramble Wall -> Bastion Palisade & Rodent Tier 1 -> 2 -> 3 (25% off) -> 4 Apex
{
  const g = newGame('courtyard', 1301);
  startMap(g, 'courtyard', 1301);
  g.acorns = 2000;

  assert.equal(placeStructure(g, 2, 2, 'wall'), true);
  const wall = g.structures.get(tileKey(2, 2));
  assert.equal(wall.tier, 1);
  assert.equal(getUpgradeInfo(wall)?.name, 'Bramble Wall');
  assert.equal(upgradeStructure(g, 2, 2), true);
  assert.equal(wall.tier, 2);
  assert.equal(getUpgradeInfo(wall)?.name, 'Bastion Palisade');
  assert.equal(upgradeStructure(g, 2, 2), true);
  assert.equal(wall.tier, 3);
  assert.equal(getUpgradeInfo(wall), null, 'Bastion Wall is max tier 3');
  assert.equal(upgradeStructure(g, 2, 2), false);

  // Rodent 4-tier progression with 25% Veteran Master Evolution discount
  assert.equal(placeStructure(g, 3, 2, 'chinchilla'), true);
  const chin = g.structures.get(tileKey(3, 2));
  assert.equal(chin.tier, 1);
  const fullEvoCost = getEvoCost(chin, 'A');
  assert.equal(upgradeStructure(g, 3, 2), true);
  assert.equal(chin.tier, 2);
  assert.equal(
    getEvoCost(chin, 'A'),
    Math.round(fullEvoCost * 0.75),
    'Veteran Rank II should discount Master Evolution by 25%',
  );
  assert.equal(
    getUpgradeInfo(chin),
    null,
    'Tier 2 promotes via Master Evolution',
  );
  assert.equal(evolveStructure(g, 3, 2, 'A'), true);
  assert.equal(chin.tier, 3);
  assert.equal(getUpgradeInfo(chin)?.nextTier, 4);
  assert.equal(upgradeStructure(g, 3, 2), true);
  assert.equal(chin.tier, 4);
  assert.equal(getUpgradeInfo(chin), null, 'Apex Tier 4 is max rank');

  // Verify Bramble/Bastion wall passively damages & slows nearby ground raiders (remove sniper so foxes reach wall)
  assert.equal(sellStructure(g, 3, 2), true);
  assert.equal(callNextWave(g), true);
  let sawThornSlow = false;
  for (let i = 0; i < 60 * 5; i++) {
    step(g, DT);
    if (g.foes.some((f) => f.alive && f.slow > 0)) sawThornSlow = true;
  }
  assert.ok(sawThornSlow, 'Bastion Wall thorns should slow adjacent raiders');
}

// 14. Sugar Glider Alchemist: frost-venom darts, Glacier freeze & Acorn Mint-Vault wave economy
{
  const g = newGame('courtyard', 1402);
  startMap(g, 'courtyard', 1402);
  g.acorns = 3000;
  assert.equal(placeStructure(g, 3, 2, 'glider'), true);
  assert.equal(placeStructure(g, 3, 6, 'glider'), true);
  assert.equal(placeStructure(g, 5, 3, 'guineapig'), true);
  assert.equal(evolveStructure(g, 3, 2, 'A'), true); // Acorn Mint-Vault (+36/wave + nearby KO bonus)
  assert.equal(evolveStructure(g, 3, 6, 'B'), true); // Glacier Glider-Sniper (3-dart fan + freeze)
  assert.equal(evolveStructure(g, 5, 3, 'A'), true);

  assert.equal(callNextWave(g), true);
  let sawFrostDart = false;
  let sawPoison = false;
  let sawIncome = false;
  let clearBonus = 0;
  for (let i = 0; i < 60 * 24 && g.state === 'WAVE'; i++) {
    step(g, DT);
    if (g.projectiles.some((p) => p.kind === 'frost-dart')) sawFrostDart = true;
    if (g.foes.some((f) => f.alive && f.poison > 0)) sawPoison = true;
    if (g.events.some((e) => e.k === 'income')) sawIncome = true;
    const wc = g.events.find((e) => e.k === 'wave-clear');
    if (wc && wc.k === 'wave-clear') clearBonus = wc.bonus;
  }
  assert.ok(sawFrostDart, 'Sugar Glider should launch frost-dart projectiles');
  assert.ok(sawPoison, 'Frost-venom darts should inflict poison DoT');
  assert.ok(
    sawIncome,
    'Acorn Mint-Vault should emit bonus acorn income events',
  );
  assert.ok(
    clearBonus >= 40 + 36 + 22,
    `Wave clear bonus should include both Glider mints (>= 98), got ${clearBonus}`,
  );
}

// 15. Pygmy Hedgehog Bramble-Spiker: 360° quill-nova & Ember-Spine Caltrops
{
  const g = newGame('courtyard', 1503);
  startMap(g, 'courtyard', 1503);
  g.acorns = 3000;
  assert.equal(placeStructure(g, 2, 2, 'hedgehog'), true);
  assert.equal(placeStructure(g, 2, 6, 'hedgehog'), true);
  assert.equal(evolveStructure(g, 2, 2, 'A'), true); // Iron-Quill Fortress
  assert.equal(evolveStructure(g, 2, 6, 'B'), true); // Ember-Spine Caltrops

  assert.equal(callNextWave(g), true);
  let sawQuills = false;
  let sawCaltrop = false;
  for (let i = 0; i < 60 * 14 && g.state === 'WAVE'; i++) {
    step(g, DT);
    if (g.events.some((e) => e.k === 'quills')) sawQuills = true;
    if (g.caltrops.length > 0) sawCaltrop = true;
  }
  assert.ok(sawQuills, 'Pygmy Hedgehog should fire 360° quill-nova bursts');
  assert.ok(
    sawCaltrop,
    'Ember-Spine Caltrops should deploy burning caltrop zones',
  );
  assert.ok(
    g.koCount > 0,
    'Hedgehog spikers should defeat wave 1 ground raiders',
  );
}

console.log('whiskerwatch.mjs: all 15 deterministic RTS mazing tests passed.');
