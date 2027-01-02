import assert from 'node:assert/strict';
import { FIXED_DT, createGameState, startNewRun, computeRicochetRay, stepGame } from '../.checks/prismkeep-game.js';
import { ROSE_EVOLUTIONS } from '../.checks/prismkeep-data.js';
import {
  MATERIALS,
  archonArmor,
  contains,
  coreReady,
  cutArena,
  exposed,
  frozen,
  markGeometry,
  pendulum,
  prepareArena,
  reversed,
  unsafe,
  updateArena,
  well,
} from '../.checks/prismkeep-archons.js';

const seed = 16510;
const noop = () => {};
function hunt(act, rank = 0) {
  const s = createGameState(seed);
  startNewRun(s, { mode: 'hunt', act, rank, seed });
  return s;
}
function tick(s, count = 1) {
  for (let i = 0; i < count; i++) updateArena(s, FIXED_DT, noop, noop);
}
function until(s, ok) {
  for (let i = 0; i < 900 && !ok(); i++) tick(s);
  assert(ok(), 'Expected the next attack within 15 simulated seconds');
}
function cut(s, p) {
  cutArena(s, [{ x1: p.x - 1, y1: p.y, x2: p.x + 1, y2: p.y, bounced: !!s.shotBanks }]);
}

const first = ['sweep', 'charge', 'fist', 'orbit'];
for (let act = 0; act < 4; act++) {
  let previous = Infinity;
  for (let rank = 0; rank <= 3; rank++) {
    const s = hunt(act, rank),
      a = s.archon,
      b = s.enemies[0];
    until(s, () => a.threats.length);
    const h = a.threats[0];
    assert.equal(h.kind, first[act]);
    assert.equal(b.aiState, 'telegraph');
    assert(h.warn < previous && h.warn > 0.75);
    previous = h.warn;
    assert(!contains(h, s.player, h.warn - 0.001), 'Warnings may not inflict damage');
    until(s, () => h.fired);
    assert.equal(a.attacks, 1);
    assert(unsafe(s, s.player.x, s.player.y), 'Forecast must cover a stationary player on the targeted lane');
    if (act === 0) {
      // A distant point crossed only between the beginning and end of the forecast.
      const tip = markGeometry(h, h.age + 0.29);
      assert(unsafe(s, h.x1 + (tip.x2 - h.x1) * 0.44, h.y1 + (tip.y2 - h.y1) * 0.44));
    }
    until(s, () => a.attacks >= 3);
    assert(!a.threats.includes(h), 'Completed threats must retire');
  }

  const s = hunt(act),
    a = s.archon;
  const core = a.parts.at(-1);
  const mirrors = s.mirrors.length;
  assert(archonArmor(s, 'slice') > 0, 'All Archons take damage immediately');
  s.perfect = true;
  s.shotBanks = 1;
  cut(s, core);
  assert.equal(core.hp, core.max, 'Armoured core ignores even a perfect bank');
  for (let i = 0; i < (act === 2 ? 2 : 1); i++) {
    assert(!coreReady(s));
    for (let k = 0; k < 4; k++) cut(s, a.parts[i]);
    assert.equal(a.parts[i].hp, 0);
  }
  assert(coreReady(s));
  if (act === 0) assert.equal(s.mirrors.length, mirrors + 1);
  if (act === 1) assert(pendulum(s, 0).stop);
  s.perfect = false;
  s.shotBanks = 0;
  cut(s, core);
  assert.equal(core.hp, core.max, 'Exposed core still needs a bank or a perfect timing');
  s.perfect = true;
  for (let k = 0; k < 8; k++) cut(s, core);
  assert.equal(core.hp, 0);
  assert(exposed(s));
  for (const p of a.parts) for (let k = 0; k < 5; k++) cut(s, p);
  assert.deepEqual(s.broken, [2 * act, 2 * act + 1]);
  assert.equal(
    s.save.parts.reduce((a, b) => a + b, 0),
    2,
    'Two unique materials per Archon per run',
  );
}
assert.equal(new Set(MATERIALS).size, 8);

// Daily puzzles and ordinary puzzle rooms are independent of the surrounding sanctum.
for (const mode of ['puzzle', 'standard']) {
  const s = createGameState(seed);
  startNewRun(s, { mode: 'puzzle', seed });
  s.mode = mode;
  s.sanctumIndex = 3;
  const snapshot = structuredClone(s.mirrors);
  prepareArena(s);
  tick(s, 180);
  assert.deepEqual(s.mirrors, snapshot);
  assert.deepEqual(s.archon.threats, []);
  assert.equal(s.archon.clock, 0);
  assert(!unsafe(s, 640, 380));
}

// Panes break only once. Mirror motion preserves a player's manual offset.
{
  const s = hunt(0),
    p = s.archon.panes[0],
    cash = s.runLumina;
  s.player.timeMeter = 0.1;
  cut(s, p);
  cut(s, p);
  assert.equal(s.runLumina, cash + 12);
  assert(s.player.timeMeter > 0.35);
  const m = s.mirrors[1];
  m.twist = Math.PI / 12;
  tick(s, 110);
  assert(Math.abs(m.twist - s.archon.rotors[1].swing - Math.PI / 12) < 1e-6);
}

// Feathers are advertised first and then become distinct parryable projectiles.
{
  const s = hunt(0);
  until(s, () => s.archon.threats.some((h) => h.kind === 'bolt'));
  const bolts = s.archon.threats.filter((h) => h.kind === 'bolt');
  assert.equal(s.projectiles.length, 0);
  until(s, () => s.projectiles.length);
  tick(s, 12);
  assert.equal(s.projectiles.length, bolts.length);
  assert(s.projectiles.every((o) => !o.friendly && o.kind === 'enemy_orb'));
}
// A rewind must preserve the exact path last fired, including subsequent banks.
{
  const s = hunt(1);
  Object.assign(s.player, well(s, 0), { timeMeter: 0 });
  tick(s, 25);
  assert(s.player.timeMeter > 0.1);
  const line = { x1: 151, y1: 283, x2: 390, y2: 272, bounced: false };
  cutArena(s, [line, { x1: 390, y1: 272, x2: 693, y2: 574, bounced: true }]);
  until(s, () => s.archon.threats.some((h) => h.kind === 'rewind'));
  const echoes = s.archon.threats.filter((h) => h.kind === 'echo');
  assert.deepEqual(
    echoes.map((h) => h.x2),
    [390, 693],
  );
  const rewind = s.archon.threats.find((h) => h.kind === 'rewind');
  s.player.x = 120;
  until(s, () => rewind.fired);
  assert.equal(s.player.x, rewind.x1);
  assert(s.player.invulnTimer > 0);
  until(s, () => s.archon.rotors.some((m) => m.lock > 0));
  const m = s.mirrors.find((m) => frozen(s, m.id));
  const x = m.x;
  tick(s, 30);
  assert.equal(m.x, x);
  tick(s, 200);
  assert(!frozen(s, m.id));
  assert.notEqual(m.x, x);
}

// Real shots off the same mirror cause an overload, then cool down.
{
  const s = hunt(2);
  const m = s.mirrors[0];
  const fire = () => {
    Object.assign(s.player, { x: m.x - 130, y: m.y, sliceCd: 0 });
    stepGame(s, { moveX: 0, moveY: 0, aimHold: false, sliceRelease: true, pulseTap: false, aimX: m.x, aimY: m.y });
  };
  fire();
  assert.equal(s.archon.rotors[0].heat, 1);
  s.hitStop = 0;
  fire();
  assert(frozen(s, m.id));
  assert(!computeRicochetRay(s, m.x - 130, m.y, 1, 0).hitMirrors.includes(m));
  assert(s.archon.threats.some((h) => h.kind === 'burst'));
  tick(s, 210);
  assert(!frozen(s, m.id));
}

// An early return attempt fails. A timed cut cancels the impact and damages the plate.
{
  const s = hunt(2);
  until(s, () => s.archon.threats.length);
  const fist = s.archon.threats[0];
  cut(s, s.player);
  assert.equal(s.archon.counter, 0);
  until(s, () => fist.age >= fist.warn - 0.45);
  cut(s, s.player);
  assert.equal(s.archon.counter, 1);
  let damage = 0;
  updateArena(s, FIXED_DT, assert.fail, (_, amount) => {
    damage += amount;
  });
  assert(damage > 0);
  assert(exposed(s));
  assert(!s.archon.threats.includes(fist));
  until(s, () => s.archon.threats.some((h) => h.kind === 'fissure'));
  const seam = s.archon.threats.find((h) => h.kind === 'fissure');
  const far = { x: seam.x2, y: seam.y2 };
  assert(!contains(seam, far, seam.warn + 0.2));
  assert(contains(seam, far, seam.warn + 0.8));
}

// Eclipse mirrors invert the outgoing direction. Final phase removes floor in warned cells.
{
  const s = hunt(3);
  s.enemies[0].phase = 3;
  until(s, () => reversed(s));
  const m = s.mirrors[0];
  const fire = () => computeRicochetRay(s, m.x - 130, m.y, 1, 0).segments[1];
  const back = fire(),
    remaining = s.archon.reverse;
  s.archon.reverse = 0;
  const forward = fire();
  assert((back.x2 - back.x1) * (forward.x2 - forward.x1) + (back.y2 - back.y1) * (forward.y2 - forward.y1) < 0);
  s.archon.reverse = remaining;
  const tiles = s.archon.threats.filter((h) => h.kind === 'fallen');
  assert.equal(tiles.length, 3);
  const h = tiles[0],
    point = { x: h.x1, y: h.y1 };
  assert(!contains(h, point));
  assert(contains(h, point, h.warn + 0.2));
  assert(!contains(h, point, h.warn + h.life));
  s.activeRoses = [ROSE_EVOLUTIONS.find((r) => r.id === 'chrono-mirage')];
  cut(s, s.player);
  until(s, () => s.archon.attack.startsWith('Mimic'));
  assert(s.archon.attack.includes(s.activeRoses[0].name));
  assert(s.archon.threats.some((h) => h.kind === 'echo'));
  assert(!reversed(s));
}
console.log('Prismkeep Archons passed all four hunts at every rank, eight material drops and sanctum hazards.');
