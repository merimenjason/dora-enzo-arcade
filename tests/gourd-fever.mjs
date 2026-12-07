import assert from 'node:assert/strict';
import {
  AIM_MAX,
  AIM_MIN,
  BOARD_TABLE,
  BUCKET_Y,
  DT,
  FLOOR_Y,
  LAUNCHER_X,
  LAUNCHER_Y,
  MAX_ANTE,
  MAX_RELICS,
  ORB_DEFS,
  ORB_ORDER,
  PEG_RADIUS,
  RELIC_DEFS,
  RELIC_ORDER,
  SAVE_KEY,
  buyShopOffer,
  computeTrajectoryPreview,
  cycleOrbType,
  enterEndlessMode,
  fireOrb,
  freshSave,
  getBoardMeta,
  newGame,
  openShop,
  parseSave,
  proceedFromShop,
  recordRunSave,
  rerollShop,
  selectOrbType,
  sellRelic,
  setAimAngle,
  setupAnte,
  startRun,
  step,
} from '../.checks/gourd-fever-game.js';

// 1. All 10 Boards, 6 Specialty Orbs, and 18 Relics sanity + non-overlapping pegs
{
  assert.equal(BOARD_TABLE.length, 10);
  assert.equal(ORB_ORDER.length, 6);
  assert.equal(RELIC_ORDER.length, 18);
  assert.equal(SAVE_KEY, 'gourd-fever-v1');

  for (const orbId of ORB_ORDER) {
    assert.ok(ORB_DEFS[orbId], `Orb ${orbId} must be defined`);
  }
  for (const relicId of RELIC_ORDER) {
    assert.ok(RELIC_DEFS[relicId], `Relic ${relicId} must be defined`);
  }

  const g = newGame(12701);
  for (let ante = 1; ante <= MAX_ANTE; ante++) {
    setupAnte(g, ante);
    assert.ok(
      g.pegs.length >= 25,
      `Ante ${ante} should have dense clockwork pegs`,
    );
    assert.ok(g.feverTotal >= 6, `Ante ${ante} should have Amber Fever Pegs`);
    assert.ok(
      g.gears.length >= 1,
      `Ante ${ante} should have spinning brass gears`,
    );
    for (let i = 0; i < g.pegs.length; i++) {
      for (let j = i + 1; j < g.pegs.length; j++) {
        const d = Math.hypot(
          g.pegs[i].x - g.pegs[j].x,
          g.pegs[i].y - g.pegs[j].y,
        );
        assert.ok(d >= PEG_RADIUS * 2, `Ante ${ante} pegs must not overlap`);
      }
    }
  }
  // Endless meta scales target score beyond Ante 10
  const endlessMeta = getBoardMeta(12);
  assert.ok(endlessMeta.targetScore > BOARD_TABLE[9].targetScore);
}

// 2. Trajectory preview, elastic bounce, and Balatro Chips x Mult shot banking
{
  const g = newGame(2026);
  startRun(g, 2026);
  assert.equal(g.state, 'AIMING');

  setAimAngle(g, Math.PI / 2);
  const preview = computeTrajectoryPreview(g, 30);
  assert.ok(preview.length >= 2, 'trajectory preview should produce points');

  // Place a target standard peg directly below launcher and an off-side fever peg
  g.pegs = [
    {
      id: 9001,
      x: LAUNCHER_X,
      y: LAUNCHER_Y + 140,
      r: PEG_RADIUS,
      kind: 'standard',
      hit: false,
      cleared: false,
      hitTime: -1,
      pulse: 0,
    },
    {
      id: 9002,
      x: 560,
      y: 220,
      r: PEG_RADIUS,
      kind: 'fever',
      hit: false,
      cleared: false,
      hitTime: -1,
      pulse: 0,
    },
  ];
  g.gears = [];
  g.portals = [];
  g.feverTotal = 1;
  g.feverRemaining = 1;

  assert.equal(fireOrb(g), true);
  assert.equal(g.state, 'FIRING');
  assert.equal(g.orbs.length, 1);

  for (let i = 0; i < 240 && g.state !== 'AIMING'; i++) {
    step(g, DT);
  }
  assert.equal(g.state, 'AIMING', 'shot should settle cleanly back to AIMING');
  assert.ok(
    g.score >= 25,
    'standard peg + brass acorn bonus should bank score',
  );
  assert.equal(
    g.pegs[0].cleared,
    true,
    'hit peg must clear after shot settles',
  );
}

// 3. Anti-stall protection auto-shatters trapping peg and frees orb after >0.6s
{
  const g = newGame(303);
  startRun(g, 303);
  g.gears = [];
  g.portals = [];
  g.pegs = [
    {
      id: 5001,
      x: 320,
      y: 325,
      r: PEG_RADIUS,
      kind: 'standard',
      hit: false,
      cleared: false,
      hitTime: -1,
      pulse: 0,
    },
  ];
  g.state = 'FIRING';
  g.orbs = [
    {
      id: 7001,
      type: 'brass-acorn',
      isMini: false,
      x: 320,
      y: 300,
      vx: 0,
      vy: 0,
      r: 11,
      spin: 0,
      angle: 0,
      hits: 0,
      splitUsed: false,
      ghostUsed: false,
      portalCd: 0,
      gearCd: 0,
      stallTimer: 0.58,
      lastCheckX: 320,
      lastCheckY: 300,
      trail: [{ x: 320, y: 300 }],
      alive: true,
    },
  ];
  // Step enough frames to exceed 0.6s stall threshold
  for (let i = 0; i < 6; i++) {
    if (g.orbs[0]) {
      g.orbs[0].vx = 0;
      g.orbs[0].vy = 0;
      g.orbs[0].x = 320;
      g.orbs[0].y = 300;
    }
    step(g, DT);
    if (g.pegs[0].cleared) break;
  }
  assert.equal(
    g.pegs[0].cleared,
    true,
    'anti-stall must auto-shatter trapping peg',
  );
  assert.ok(
    g.orbs.length === 0 || Math.hypot(g.orbs[0].vx, g.orbs[0].vy) > 100,
    'anti-stall must kick trapped orb free',
  );
}

// 4. Spinning Brass Gear imparts tangential impulse & +Mult (+3 with Overclock Gear)
{
  const g = newGame(404);
  startRun(g, 404);
  g.relics.push('overclock-gear');
  g.pegs = [];
  g.portals = [];
  g.gears = [
    {
      id: 6001,
      x: 320,
      y: 260,
      r: 34,
      angle: 0,
      omega: 2.4,
      teeth: 12,
      flash: 0,
    },
  ];
  setAimAngle(g, Math.PI / 2);
  fireOrb(g);

  let gearHit = false;
  for (let i = 0; i < 90; i++) {
    step(g, DT);
    if (g.events.some((e) => e.k === 'gear')) {
      gearHit = true;
      break;
    }
  }
  assert.equal(gearHit, true, 'orb must collide with spinning brass gear');
  assert.ok(g.shotMult >= 4, 'Overclock Gear should grant +3 Mult on gear hit');
  assert.ok(
    Math.abs(g.orbs[0].vx) > 25,
    'rotating brass gear must impart tangential velocity',
  );
}

// 5. Paired Warp Portal warps orb cleanly & triggers Portal Resonance relic
{
  const g = newGame(505);
  startRun(g, 505);
  g.relics.push('portal-resonance');
  g.pegs = [];
  g.gears = [];
  g.portals = [
    {
      id: 8001,
      ax: 320,
      ay: 240,
      bx: 150,
      by: 420,
      r: 22,
      color: '#4de4ff',
      pulse: 0,
    },
  ];
  setAimAngle(g, Math.PI / 2);
  fireOrb(g);

  let warped = false;
  for (let i = 0; i < 60; i++) {
    step(g, DT);
    if (g.events.some((e) => e.k === 'portal')) {
      warped = true;
      break;
    }
  }
  assert.equal(warped, true, 'orb entering portal A must warp to portal B');
  assert.ok(
    Math.hypot(g.orbs[0].x - 150, g.orbs[0].y - 420) < 90,
    'orb should emerge near exit portal B',
  );
  assert.ok(g.shotMult >= 4, 'Portal Resonance should grant +3 Mult');
  assert.ok(g.shotChips >= 60, 'Portal Resonance should grant +60 Chips');
}

// 6. Free-Ball Catch Bucket restores +1 Orb & Golden Bucket adds +4 Mult + 3 Coins
{
  const g = newGame(606);
  startRun(g, 606);
  g.relics.push('golden-bucket');
  const startCoins = g.coins;
  g.pegs = [];
  g.gears = [];
  g.portals = [];
  g.orbsLeft = 5;
  g.bucketX = 320;
  g.bucketVx = 0;
  g.state = 'FIRING';
  g.shotChips = 100;
  g.shotMult = 1;
  g.orbs = [
    {
      id: 7101,
      type: 'brass-acorn',
      isMini: false,
      x: 320,
      y: BUCKET_Y - 12,
      vx: 0,
      vy: 300,
      r: 11,
      spin: 0,
      angle: 0,
      hits: 0,
      splitUsed: false,
      ghostUsed: false,
      portalCd: 0,
      gearCd: 0,
      stallTimer: 0,
      lastCheckX: 320,
      lastCheckY: BUCKET_Y - 12,
      trail: [],
      alive: true,
    },
  ];

  let caught = false;
  for (let i = 0; i < 15; i++) {
    step(g, DT);
    if (g.events.some((e) => e.k === 'bucket')) {
      caught = true;
      break;
    }
  }
  assert.equal(caught, true, 'descending orb in bucket mouth must be caught');
  assert.equal(g.orbsLeft, 6, 'catching orb must refund +1 Free Orb');
  assert.equal(
    g.shotMult,
    7,
    'bucket +2 + Golden Bucket +4 should equal 7 Mult',
  );
  assert.equal(g.coins, startCoins + 3, 'Golden Bucket must grant +3 Coins');
}

// 7. All 5 Peg Types: Mult (Glass Monocle x2.5), Coin (Midas), Bomb detonation
{
  const g = newGame(707);
  startRun(g, 707);
  g.relics.push('glass-monocle', 'midas-gourd', 'blast-powder');
  g.gears = [];
  g.portals = [];
  g.feverTotal = 10;
  g.feverRemaining = 10;
  const initCoins = g.coins;

  // Stack mult -> coin -> bomb with adjacent standard peg in blast radius
  g.pegs = [
    {
      id: 1,
      x: LAUNCHER_X,
      y: LAUNCHER_Y + 130,
      r: PEG_RADIUS,
      kind: 'bomb',
      hit: false,
      cleared: false,
      hitTime: -1,
      pulse: 0,
    },
    {
      id: 2,
      x: LAUNCHER_X + 55,
      y: LAUNCHER_Y + 130,
      r: PEG_RADIUS,
      kind: 'mult',
      hit: false,
      cleared: false,
      hitTime: -1,
      pulse: 0,
    },
    {
      id: 3,
      x: LAUNCHER_X - 55,
      y: LAUNCHER_Y + 130,
      r: PEG_RADIUS,
      kind: 'coin',
      hit: false,
      cleared: false,
      hitTime: -1,
      pulse: 0,
    },
    {
      id: 4,
      x: 560,
      y: 220,
      r: PEG_RADIUS,
      kind: 'fever',
      hit: false,
      cleared: false,
      hitTime: -1,
      pulse: 0,
    },
  ];

  setAimAngle(g, Math.PI / 2);
  fireOrb(g);

  for (let i = 0; i < 45; i++) {
    step(g, DT);
    if (g.pegs[0].cleared) break;
  }

  assert.equal(g.pegs[0].cleared, true, 'bomb peg should detonate');
  assert.equal(
    g.pegs[1].cleared,
    true,
    'bomb blast must trigger nearby mult peg',
  );
  assert.equal(
    g.pegs[2].cleared,
    true,
    'bomb blast must trigger nearby coin peg',
  );
  assert.equal(g.shotMult, 2.5, 'Glass Monocle must multiply Mult by x2.5');
  assert.equal(
    g.coins,
    initCoins + 4,
    'Midas Gourd Coin Peg must grant +4 Coins',
  );
}

// 8. Specialty Orbs: Split-Seed, Meteor Smash, Ghost Phase, Volt Lightning, Gravity Plum
{
  // Split-Seed splits on Fever hit
  const g1 = newGame(801);
  startRun(g1, 801);
  g1.gears = [];
  g1.portals = [];
  g1.feverTotal = 5;
  g1.feverRemaining = 5;
  g1.pegs = [
    {
      id: 1,
      x: LAUNCHER_X,
      y: LAUNCHER_Y + 130,
      r: PEG_RADIUS,
      kind: 'fever',
      hit: false,
      cleared: false,
      hitTime: -1,
      pulse: 0,
    },
    {
      id: 2,
      x: 560,
      y: 220,
      r: PEG_RADIUS,
      kind: 'fever',
      hit: false,
      cleared: false,
      hitTime: -1,
      pulse: 0,
    },
  ];
  assert.equal(selectOrbType(g1, 'split-seed'), true);
  setAimAngle(g1, Math.PI / 2);
  fireOrb(g1);
  for (let i = 0; i < 40; i++) {
    step(g1, DT);
    if (g1.orbs.length === 2) break;
  }
  assert.equal(
    g1.orbs.length,
    2,
    'split-seed must split into 2 orbs on Fever hit',
  );

  // Meteor Orb smashes through standard peg without bouncing upward
  const g2 = newGame(802);
  startRun(g2, 802);
  g2.gears = [];
  g2.portals = [];
  g2.pegs = [
    {
      id: 1,
      x: LAUNCHER_X,
      y: LAUNCHER_Y + 130,
      r: PEG_RADIUS,
      kind: 'standard',
      hit: false,
      cleared: false,
      hitTime: -1,
      pulse: 0,
    },
    {
      id: 2,
      x: 560,
      y: 220,
      r: PEG_RADIUS,
      kind: 'fever',
      hit: false,
      cleared: false,
      hitTime: -1,
      pulse: 0,
    },
  ];
  assert.equal(selectOrbType(g2, 'meteor-orb'), true);
  setAimAngle(g2, Math.PI / 2);
  fireOrb(g2);
  for (let i = 0; i < 30; i++) {
    step(g2, DT);
    if (g2.pegs[0].cleared) break;
  }
  assert.equal(
    g2.pegs[0].cleared,
    true,
    'meteor orb must shatter standard peg',
  );
  assert.ok(
    g2.orbs[0].vy > 400,
    'meteor orb must smash straight through downward',
  );

  // Ghost Orb phases through bottom floor ONCE & re-drops from top with +2 Mult
  const g3 = newGame(803);
  startRun(g3, 803);
  g3.pegs = [];
  g3.gears = [];
  g3.portals = [];
  g3.bucketX = 90;
  g3.bucketVx = 0;
  g3.state = 'FIRING';
  g3.shotMult = 1;
  g3.orbs = [
    {
      id: 90,
      type: 'ghost-orb',
      isMini: false,
      x: 420,
      y: FLOOR_Y - 2,
      vx: 0,
      vy: 420,
      r: 11,
      spin: 0,
      angle: 0,
      hits: 0,
      splitUsed: false,
      ghostUsed: false,
      portalCd: 0,
      gearCd: 0,
      stallTimer: 0,
      lastCheckX: 420,
      lastCheckY: FLOOR_Y - 2,
      trail: [],
      alive: true,
    },
  ];
  for (let i = 0; i < 5; i++) {
    step(g3, DT);
    if (g3.orbs[0].ghostUsed) break;
  }
  assert.equal(
    g3.orbs[0].ghostUsed,
    true,
    'ghost orb must consume phase charge',
  );
  assert.ok(g3.orbs[0].y < 120, 'ghost orb must re-drop from top');
  assert.equal(g3.shotMult, 3, 'ghost orb phase must add +2 Mult');

  // Cycle orb helper works cleanly
  const g4 = newGame(804);
  startRun(g4, 804);
  const next = cycleOrbType(g4, 1);
  assert.equal(next, 'split-seed');
}

// 9. Dramatic Slow-Mo Fever Zoom activates when <= 2 Fever Pegs remain & orb approaches
{
  const g = newGame(909);
  startRun(g, 909);
  g.gears = [];
  g.portals = [];
  g.pegs = [
    {
      id: 1,
      x: 320,
      y: 350,
      r: PEG_RADIUS,
      kind: 'fever',
      hit: false,
      cleared: false,
      hitTime: -1,
      pulse: 0,
    },
  ];
  g.feverTotal = 10;
  g.feverRemaining = 1;
  g.state = 'FIRING';
  g.orbs = [
    {
      id: 99,
      type: 'brass-acorn',
      isMini: false,
      x: 320,
      y: 280,
      vx: 0,
      vy: 120,
      r: 11,
      spin: 0,
      angle: 0,
      hits: 0,
      splitUsed: false,
      ghostUsed: false,
      portalCd: 0,
      gearCd: 0,
      stallTimer: 0,
      lastCheckX: 320,
      lastCheckY: 280,
      trail: [],
      alive: true,
    },
  ];

  step(g, DT);
  assert.equal(
    g.feverSlowMo,
    true,
    'feverSlowMo must trigger near final Fever Peg',
  );
  assert.equal(g.zoomTarget.x, 320);
  assert.equal(g.zoomTarget.y, 350);
  assert.ok(g.zoomAmount > 0, 'zoomAmount should begin zooming in');
}

// 10. Clearing final Fever Peg triggers FEVER TIME! x3 Mult & clears Ante into SHOP
{
  const g = newGame(1010);
  startRun(g, 1010);
  g.gears = [];
  g.portals = [];
  g.pegs = [
    {
      id: 1,
      x: LAUNCHER_X,
      y: LAUNCHER_Y + 120,
      r: PEG_RADIUS,
      kind: 'fever',
      hit: false,
      cleared: false,
      hitTime: -1,
      pulse: 0,
    },
  ];
  g.feverTotal = 1;
  g.feverRemaining = 1;
  setAimAngle(g, Math.PI / 2);
  fireOrb(g);

  let sawFeverEvent = false;
  for (let i = 0; i < 360 && g.state !== 'SHOP'; i++) {
    step(g, DT);
    if (g.events.some((e) => e.k === 'fever-time')) sawFeverEvent = true;
  }
  assert.equal(
    sawFeverEvent,
    true,
    'clearing final Fever Peg must emit fever-time',
  );
  assert.equal(g.feverTimeActive, true);
  assert.equal(
    g.state,
    'SHOP',
    'clearing all Fever Pegs must clear Ante into Shop',
  );
}

// 11. Enzo's Relic Vault Shop: buy, reroll, sell, max 6 slots, Endless Fever Mode
{
  const g = newGame(1111);
  startRun(g, 1111);
  g.coins = 80;
  openShop(g);
  assert.equal(g.state, 'SHOP');
  assert.equal(g.shopOffers.length, 3);

  assert.equal(buyShopOffer(g, 0), true);
  assert.equal(g.relics.length, 1);
  const boughtId = g.relics[0];

  assert.equal(rerollShop(g), true);
  assert.equal(g.shopOffers.length, 3);

  assert.equal(sellRelic(g, boughtId), true);
  assert.equal(g.relics.length, 0);

  // Fill to MAX_RELICS and verify 7th buy is blocked
  while (g.relics.length < MAX_RELICS) {
    rerollShop(g);
    for (
      let i = 0;
      i < g.shopOffers.length && g.relics.length < MAX_RELICS;
      i++
    ) {
      buyShopOffer(g, i);
    }
  }
  assert.equal(g.relics.length, MAX_RELICS);
  rerollShop(g);
  assert.equal(buyShopOffer(g, 0), false, 'cannot exceed MAX_RELICS slots');

  assert.equal(proceedFromShop(g), true);
  assert.equal(g.ante, 2);
  assert.equal(g.state, 'AIMING');

  // Enter Endless Fever Mode from VICTORY
  g.ante = MAX_ANTE;
  g.state = 'VICTORY';
  assert.equal(enterEndlessMode(g), true);
  assert.equal(g.endless, true);
  assert.equal(g.state, 'SHOP');
  proceedFromShop(g);
  assert.equal(g.ante, 11);
}

// 12. Save parsing, malformed input resilience, and recordRunSave
{
  assert.equal(parseSave(null), null);
  assert.equal(parseSave('{broken json'), null);

  const parsed = parseSave(
    JSON.stringify({
      version: 1,
      bestScore: 42000,
      bestAnte: 8,
      runsWon: 2,
      totalRuns: 5,
      unlockedRelics: ['twin-launcher', 'bogus-relic', 'glass-monocle'],
    }),
  );
  assert.ok(parsed);
  assert.equal(parsed.bestScore, 42000);
  assert.equal(parsed.bestAnte, 8);
  assert.deepEqual(parsed.unlockedRelics, ['twin-launcher', 'glass-monocle']);

  const g = newGame(1212);
  startRun(g, 1212);
  g.ante = 10;
  g.totalRunScore = 95000;
  g.relics = ['fever-crown', 'acorn-storm'];

  const updated = recordRunSave(freshSave(), g, true);
  assert.equal(updated.bestScore, 95000);
  assert.equal(updated.bestAnte, 10);
  assert.equal(updated.runsWon, 1);
  assert.equal(updated.totalRuns, 1);
  assert.deepEqual(updated.unlockedRelics, ['fever-crown', 'acorn-storm']);

  // Aim clamping sanity
  setAimAngle(g, -5);
  assert.equal(g.aimAngle, AIM_MIN);
  setAimAngle(g, 10);
  assert.equal(g.aimAngle, AIM_MAX);
}

console.log('gourd-fever: all 12 deterministic unit tests passed!');
