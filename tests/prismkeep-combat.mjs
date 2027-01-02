import assert from 'node:assert/strict';
import {
  FIXED_DT,
  createGameState,
  defaultSave,
  startNewRun,
  stepGame,
  pickRoute,
  computeRicochetRay,
  recordKey,
  parseSave,
  serializeSave,
  printOf,
  bargain,
} from '../.checks/prismkeep-game.js';

const idle = { moveX: 0, moveY: 0, aimHold: false, pulseTap: false, sliceRelease: false };
const east = { aimX: 1000, aimY: 380 };
function run(options = {}, save = defaultSave()) {
  const s = createGameState(42, save);
  startNewRun(s, options);
  return s;
}
function step(s, n = 1, input = {}) {
  for (let i = 0; i < n; i++) stepGame(s, { ...idle, ...input });
}
function hold(s, count = 36, input = east) {
  step(s, count, { ...input, aimHold: true });
}
function release(s, input = east) {
  step(s, 1, { ...input, sliceRelease: true });
}
function room(kind) {
  const s = run();
  s.phase = 'route';
  s.routeChoices = [{ kind }];
  pickRoute(s, 0);
  return s;
}
function lane(kind = 'combat') {
  const s = room(kind);
  s.secrets = [];
  s.mirrors = [];
  s.enemies = [s.enemies[0]];
  const e = s.enemies[0];
  Object.assign(e, { x: 390, y: 380, vx: 0, vy: 0, stunTimer: 5, hp: 1000, maxHp: 1000, armored: false });
  // This stream starts with a non-critical hit. Forecasts show pre-crit damage.
  s.rngState = 42;
  return s;
}
const close = (a, b) => assert(Math.abs(a - b) < 1e-7, a + ' ≠ ' + b);

// Drive actual press, held aim and release rather than calling damage helpers.
for (const [frames, damage, reach, perfect] of [
  [6, 23, 350, false],
  [26, 54, 480, false],
  [36, 78, 600, true],
  [60, 54, 480, false],
]) {
  const s = lane(),
    p = s.player;
  hold(s, frames);
  assert.equal(p.aiming, true);
  assert.equal(p.powered, frames >= 26);
  assert.equal(s.slicesRun, 0);
  assert(p.timeMeter < 1);
  assert.equal(p.forecast.damage, damage);
  assert.equal(p.forecast.hits, 1);
  assert.equal(p.forecast.kills, 0);
  const preview = structuredClone(p.previewRay);
  close(preview.at(-1).x2, p.x + reach);
  release(s);
  assert.deepEqual(s.lastShot, preview);
  assert.equal(1000 - s.enemies[0].hp, damage);
  assert.equal(s.perfect, perfect);
  assert.equal(s.perfects, Number(perfect));
  assert.equal(s.slicesRun, 1);
  assert.equal(
    s.events.some((e) => e.type === 'perfect'),
    perfect,
  );
  assert.equal(p.charge, 0);
  assert(!p.aiming && !p.timeSlowActive && !p.powered);
  assert(s.hitStop > 0);
}

{
  const s = lane(),
    p = s.player;
  s.save.aim = 'precision';
  const e = s.enemies[0];
  e.hp = 80;
  hold(s);
  assert.equal(p.forecast.damage, 89);
  assert.equal(p.forecast.kills, 1);
  release(s);
  assert(!e.alive);
  assert.equal(s.replay.hits, 1);
  assert.deepEqual(s.replay.struck, [e.id]);
  assert.equal(s.replay.enemies[0].hp, 80);
  assert.equal(s.wave, 2);
  assert.equal(s.phase, 'playing');
  assert(s.enemies.every((x) => x.alive && x.id !== e.id));
  step(s, 6);
  for (const enemy of s.enemies) enemy.alive = false;
  step(s);
  assert.equal(s.phase, 'draft');
  assert.equal(s.draftChoices.length, 3);
}
{
  const s = lane();
  hold(s);
  const origin = { x: s.player.x, y: s.player.y };
  release(s);
  const { elapsed, runTime } = s;
  const before = s.enemies[0].hp;
  step(s, 1, { recall: true });
  assert.equal(s.elapsed, elapsed);
  close(s.runTime, runTime + FIXED_DT);
  assert.equal(s.recalls, 0);
  for (let i = 0; i < 10 && s.hitStop > 0; i++) step(s);
  step(s);
  assert.equal(s.recalls, 1);
  assert(s.events.some((e) => e.type === 'recall'));
  assert(s.enemies[0].hp < before);
  assert.equal(s.lastShot.length, 0);
  assert.equal(s.player.recallCd, 3);
  close(s.player.x, origin.x);
  close(s.player.y, origin.y);
  step(s, 2, { recall: true });
  assert.equal(s.recalls, 1);
  s.paused = true;
  const frozen = s.runTime,
    cooldown = s.player.recallCd;
  step(s, 90);
  assert.equal(s.runTime, frozen);
  assert.equal(s.player.recallCd, cooldown);
}

// A straight-on hit reflects west. Assisted mode will correct a small error,
// classic can turn the entire shot, and precision never targets a sentinel.
{
  const s = lane();
  const m = { id: 110, x: 490, y: 380, radius: 26, age: 0, userPlaced: false, glow: 0 };
  const far = { ...m, id: 111, x: 860, y: 160 };
  s.mirrors = [far, m];
  const ray = () => computeRicochetRay(s, 190, 380, 1, 0);
  const slope = () => {
    const seg = ray().segments[1];
    return (seg.y2 - seg.y1) / (seg.x2 - seg.x1);
  };
  Object.assign(s.enemies[0], { x: 246, y: 430 });
  s.save.aim = 'classic';
  close(slope(), -0.25);
  s.save.aim = 'assisted';
  close(slope(), -0.25);
  s.save.aim = 'precision';
  close(slope(), 0);
  s.enemies[0].y = 580;
  s.save.aim = 'classic';
  close(slope(), -1);
  s.save.aim = 'assisted';
  close(slope(), 0);
  step(s, 1, { aimX: m.x, aimY: m.y, rotate: 1 });
  close(m.twist, Math.PI / 12);
  assert(!far.twist);
  close(slope(), Math.tan(Math.PI / 12));
  step(s, 1, { aimX: m.x, aimY: m.y, rotate: -1 });
  close(slope(), 0);
}
for (const [frames, west, expected] of [
  [26, true, 34],
  [36, false, 42],
  [36, true, 90],
]) {
  const s = lane('elite');
  assert.equal(s.enemies[0].sentinel, 'golem');
  const pointer = west ? { aimX: 0, aimY: 380 } : east;
  hold(s, frames, pointer);
  assert.equal(s.player.forecast.banks, Number(west));
  assert.equal(s.player.forecast.damage, expected);
  release(s, pointer);
  assert.equal(1000 - s.enemies[0].hp, expected);
}

// Keep D depressed on release. Moving even one pixel here misses the graze and
// sends the curved shot to the opposite edge of the room.
{
  const s = lane();
  s.save.aim = 'precision';
  s.mirrors = [{ id: 80, x: 628, y: 546, radius: 26, age: 0, userPlaced: false, glow: 0 }];
  hold(s, 36, { ...east, moveX: 1, spin: 1 });
  const preview = structuredClone(s.player.previewRay);
  assert(preview.length > 10 && preview.some((l) => l.bounced));
  release(s, { ...east, moveX: 1, spin: 0 });
  assert.deepEqual(s.lastShot, preview);
  close(s.player.x, preview.at(-1).x2);
  close(s.player.y, preview.at(-1).y2);
  assert.equal(s.player.spin, 0);
}

// A guided rebound must use the visible target's position, including movement
// made in the last simulation frame before release.
{
  const s = lane();
  s.save.aim = 'classic';
  s.mirrors = [{ id: 99, x: 490, y: 380, radius: 26, age: 0, userPlaced: false, glow: 0 }];
  Object.assign(s.enemies[0], { x: 250, y: 490, vy: 140 });
  hold(s);
  const preview = structuredClone(s.player.previewRay);
  release(s);
  assert.deepEqual(s.lastShot, preview);
}

// Empty each wave to isolate the encounter rewards from per-kill drops.
for (const kind of ['storm', 'defence']) {
  const s = room(kind);
  assert.equal(s.waves, 2);
  if (kind === 'defence') {
    s.projectiles.push({ id: s.nextId++, x: 640, y: 380, vx: 0, vy: 0, radius: 5, age: 0, maxAge: 3, friendly: false });
    step(s);
    assert.equal(s.guard, 4);
  } else {
    s.chamberElapsed = 3;
    s.player.invulnTimer = 0;
    step(s);
    assert(s.storm > 0);
    assert.equal(s.player.ward, 0);
    step(s, 5); // Wait out the impact pause.
  }
  const { rerolls, runLumina } = s;
  for (let wave = 1; wave <= s.waves; wave++) {
    assert.equal(s.wave, wave);
    assert.equal(s.phase, 'playing');
    for (const enemy of s.enemies) enemy.alive = false;
    step(s);
  }
  assert.equal(s.phase, 'draft');
  assert.equal(s.rerolls, rerolls + Number(kind === 'storm'));
  assert.equal(s.runLumina, runLumina + (kind === 'defence' ? 100 : 0));
}
{
  const s = room('gamble');
  s.player.hp = 2;
  bargain(s, 2);
  assert.equal(s.phase, 'gamble');
  bargain(s, 1);
  assert.equal(s.player.hp, 1);
  assert.equal(s.phase, 'route');
  assert.equal(s.runLumina, 145);
  assert.equal(s.wager, true);
  assert(s.routeChoices.every((c) => !['shop', 'shrine', 'gamble', 'puzzle'].includes(c.kind)));
  const other = room('gamble');
  const rerolls = other.rerolls;
  bargain(other, 2);
  assert.equal(other.phase, 'draft');
  assert.equal(other.rerolls, rerolls + 1);
  assert(other.draftChoices.some((c) => c.rarity === 'mythic'));
}
// An abandoned hand must not bias the next seeded run's draft or route.
{
  const s = run();
  s.phase = 'draft';
  s.draftChoices = [{ id: 'heart-rose' }];
  s.routeChoices = [{ kind: 'gamble' }];
  s.shopOffers = [{ id: 'shop-ward' }];
  const opts = { mode: 'daily', dateKey: '2027-01-02' };
  startNewRun(s, opts);
  const fresh = run(opts);
  for (const g of [s, fresh]) {
    assert.deepEqual([g.draftChoices, g.routeChoices, g.shopOffers], [[], [], []]);
    for (const enemy of g.enemies) enemy.alive = false;
    step(g);
  }
  assert.equal(s.phase, 'draft');
  assert.deepEqual(s.draftChoices, fresh.draftChoices);
}
// A follow-up a few frames early fires once on recovery.
{
  const s = lane();
  s.player.sliceCd = 0.07;
  release(s);
  assert.equal(s.slicesRun, 0);
  step(s, 12);
  assert.equal(s.slicesRun, 1);
  assert.equal(s.lastShot[0].y2, 380);
}
// Keyboard alone can rotate a stationary puzzle preview until all targets line up.
{
  const s = run({ mode: 'puzzle', dateKey: '2027-01-04' });
  const moveX = Math.sign(s.puzzleHint);
  for (let i = 0; i < 120 && s.player.forecast.hits !== 3; i++) hold(s, 1, { moveX });
  release(s, {});
  assert.equal(s.phase, 'victory');
}
// Drive a full calendar year of generated puzzles using the player controls.
// An unsuccessful slice must never weaken targets for the next attempt.
function solve(s) {
  const point = { aimX: Math.round(190 + 300 * Math.cos(s.puzzleHint)), aimY: Math.round(380 + 300 * Math.sin(s.puzzleHint)) };
  hold(s, 2, point);
  assert.equal(s.player.forecast.hits, 3, s.dailyDateKey);
  assert.equal(s.player.forecast.banks, 2, s.dailyDateKey);
  const preview = structuredClone(s.player.previewRay);
  release(s, point);
  assert.deepEqual(s.strokes.at(-1).segments, preview);
  assert.equal(s.phase, 'victory', s.dailyDateKey);
}
function miss(s) {
  const targets = s.enemies.map(({ x, y, hp }) => ({ x, y, hp }));
  const mirrors = s.mirrors.map(({ x, y }) => ({ x, y }));
  const missAngle = s.puzzleHint - Math.sign(s.puzzleHint) * 0.15;
  const point = { aimX: 190 + 300 * Math.cos(missAngle), aimY: 380 + 300 * Math.sin(missAngle) };
  hold(s, 2, { ...point, moveX: 1, spin: 1, rotate: 1, pulseTap: true });
  assert.equal(s.player.forecast.hits, 1);
  release(s, point);
  step(s, 20);
  assert.equal(s.phase, 'playing');
  assert.equal(s.runScore, 0);
  assert.equal(s.runLumina, 0);
  assert.equal(s.puzzleTries, 1);
  assert.equal(s.player.timeMeter, 1);
  assert.equal(s.player.x, 190);
  assert.equal(s.player.y, 380);
  assert.deepEqual(
    s.enemies.map(({ x, y, hp }) => ({ x, y, hp })),
    targets,
  );
  assert.deepEqual(
    s.mirrors.map(({ x, y }) => ({ x, y })),
    mirrors,
  );
  assert(s.enemies.every((e) => e.alive));
  assert(s.mirrors.every((m) => !m.twist));
}
const date = (i) => new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10);
const seeds = new Set();
for (let i = 0; i < 365; i++) {
  const dateKey = date(i);
  const s = run({ mode: 'puzzle', dateKey });
  s.save.aim = ['classic', 'assisted', 'precision'][i % 3];
  const key = recordKey('puzzle', 0, 0, dateKey);
  seeds.add(s.seed);
  assert.equal(s.enemies.length, 3);
  assert.equal(s.mirrors.length, 2);
  if (i % 2) miss(s);
  assert.equal(s.save.records[key], undefined);
  solve(s);
  assert.equal(s.save.records[key], 1 + (i % 2));
  assert.equal(s.save.achievements.includes('line'), i % 2 === 0);
  assert.equal(s.save.bankLumina, 0);
}
assert.equal(seeds.size, 365);

{
  const dateKey = date(24);
  const s = run({ mode: 'puzzle', dateKey });
  solve(s);
  const key = recordKey('puzzle', 0, 0, dateKey);
  startNewRun(s, { mode: 'puzzle', dateKey });
  miss(s);
  solve(s);
  assert.equal(s.save.records[key], 1);
  s.save.aim = 'precision';
  s.save.reducedMotion = true;
  s.save.parts = [3, 2, 1, 0, 0, 1, 2, 3];
  s.save.windows = [printOf(s)];
  const saved = parseSave(serializeSave(s.save));
  assert.deepEqual(saved, s.save);
  const badPath = { ...saved.windows[0], paths: [{ segments: [{ x1: 0 }] }] };
  const cleaned = parseSave(
    JSON.stringify({ ...saved, aim: 'invalid', windows: [null, badPath, ...saved.windows], parts: [2.8, -2, 'x'] }),
  );
  assert.deepEqual(cleaned.windows, saved.windows);
  assert.equal(cleaned.aim, 'assisted');
  assert.deepEqual(cleaned.parts, [2, 0, 0, 0, 0, 0, 0, 0]);
  const old = parseSave('{"version":1,"bankLumina":180,"upgrades":{"edge":2}}');
  assert.equal(old.upgrades.edge, 2);
  assert.equal(old.bankLumina, 180);
  assert.deepEqual(old.windows, []);
  assert.deepEqual(old.parts, Array(8).fill(0));
}

// Permanent workshop progress cannot affect the daily seed, starting equipment,
// reserve drain, shot damage or rewards.
const veteran = {
  ...defaultSave(),
  unlockedLenses: ['sunfacet', 'starrefract'],
  selectedLens: 'starrefract',
  bankLumina: 9999,
  upgrades: { vessel: 4, edge: 4, chrono: 4, coffer: 3 },
};
for (let i = 0; i < 28; i++) {
  const options = { mode: 'daily', dateKey: date(i) };
  const a = run(options);
  const b = run(options, veteran);
  for (const s of [a, b]) {
    hold(s);
    release(s);
    step(s, 20);
  }
  for (const k of ['seed', 'rngState', 'lens', 'shards', 'player', 'enemies', 'runLumina', 'runScore', 'strokes'])
    assert.deepEqual(a[k], b[k], k);
}
{
  const s = run({ mode: 'standard' }, veteran);
  assert.equal(s.lens, 'starrefract');
  assert.equal(s.runLumina, 105);
  assert.equal(s.player.maxHp, 9);
}

// A hunt record is centiseconds of real gameplay including aim and hitstop.
// Force only the final KO here. Boss mechanics are covered in prismkeep-archons.
{
  const options = { mode: 'hunt', act: 2, rank: 2 };
  const key = recordKey('hunt', 2, 2);
  const s = run(options);
  function finish(ticks) {
    hold(s, ticks);
    s.enemies.forEach((e) => (e.alive = false));
    step(s);
    assert.equal(s.phase, 'victory');
    close(s.runTime, (ticks + 1) * FIXED_DT);
  }
  finish(59);
  assert.equal(s.save.records[key], 100);
  const paid = s.save.bankLumina;
  step(s, 45);
  assert.equal(s.save.bankLumina, paid);
  close(s.runTime, 1);
  startNewRun(s, options);
  finish(89);
  assert.equal(s.save.records[key], 100);
  startNewRun(s, options);
  finish(29);
  assert.equal(s.save.records[key], 50);
  assert.equal(s.save.records[recordKey('hunt', 2, 1)], undefined);
  assert.equal(parseSave(serializeSave(s.save)).records[key], 50);
}
console.log(
  'Prismkeep combat passed (live aim and release, recall, waves, elite guards, 365 puzzles, daily parity and save records).',
);
