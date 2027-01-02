import assert from 'node:assert/strict';
import {
  GLASS_SHARDS,
  LENS_LIST,
  ROSE_EVOLUTIONS,
  SPECTRUM_META,
  activeRoseEvolutions,
  dailySanctumForDate,
  lensById,
} from '../.checks/prismkeep-data.js';
import * as B from '../.checks/prismkeep-builds.js';
import { createGameState, startNewRun, parseSave, serializeSave } from '../.checks/prismkeep-game.js';

const schools = Object.keys(SPECTRUM_META);
const ofSchool = (name) => GLASS_SHARDS.filter((x) => x.spectrum === name);
const first = (name) => ofSchool(name)[0].id;
const fresh = (seed = 165001) => {
  const s = createGameState(seed);
  startNewRun(s, { seed });
  s.phase = 'draft';
  s.runLumina = 400;
  return s;
};

assert.equal(new Set(GLASS_SHARDS.map((x) => x.id)).size, 60);
assert.equal(GLASS_SHARDS.filter((x) => x.cursed).length, 12);
assert.equal(schools.length, 8);
assert.deepEqual(Object.keys(B.LEGENDS).sort(), schools.slice().sort());
assert.equal(new Set(ROSE_EVOLUTIONS.map((r) => [...r.spectrums].sort().join('/'))).size, 20);
assert.equal(activeRoseEvolutions(schools.map(first)).length, 20);
assert.equal(LENS_LIST.filter((x) => x.recipe).length, 4);
for (const lens of LENS_LIST) {
  const s = fresh();
  if (lens.recipe) {
    assert(!B.craftLens(s.save, lens.id));
    const [a, b] = lens.recipe;
    s.save.parts[a] = 1;
    assert(!B.craftLens(s.save, lens.id));
    assert.equal(s.save.parts[a], 1);
    s.save.parts[b] = 2;
    assert(B.craftLens(s.save, lens.id));
    assert(!B.craftLens(s.save, lens.id));
    assert.equal(s.save.parts[b], 1);
    assert.equal(s.save.parts[a], 0);
    assert.equal(parseSave(serializeSave(s.save)).selectedLens, lens.id);
  }
  startNewRun(s, { lens: lens.id });
  assert.deepEqual(s.shards, [lens.startShard]);
}
for (let seed = 1; seed <= 100; seed++) {
  const day = dailySanctumForDate('2027-01-' + seed);
  assert.notEqual(day.bonusShardId, lensById(day.lens).startShard);
  const s = fresh(seed);
  s.chamberKind = 'boss';
  s.draftChoices = B.rollShardDraft(s);
  const original = s.draftChoices.slice();
  assert.equal(original[0].rarity, 'mythic');
  assert.equal(new Set(original.map((x) => x.spectrum)).size, 3);
  assert.equal(original[0].cursed ?? false, false);
  assert(!B.reroll(s, 'not-in-this-draft'));
  assert(B.reroll(s, original[1].id));
  assert(s.draftChoices.every((x) => !original.includes(x)));
  assert(B.reroll(s));
  assert(!s.draftChoices.includes(original[1]));
  assert(!B.reroll(s));
  assert(!B.grantShard(s, original[1].id));
}

{
  const s = fresh();
  for (const school of schools.filter((k) => k !== 'emerald')) assert(B.grantShard(s, first(school)));
  assert.equal(s.shards.length, 8);
  assert.equal(s.activeRoses.length, 2);
  const spare = ROSE_EVOLUTIONS.find((r) => !s.activeRoses.includes(r));
  assert(!B.equipRose(s, spare.id, 'absent'));
  const [firstRose, secondRose] = s.activeRoses;
  assert(B.equipRose(s, spare.id, secondRose.id));
  assert.deepEqual(s.activeRoses, [firstRose, spare]);
  const old = s.shards[0],
    next = ofSchool('ruby')[2].id;
  assert(B.upgradeShard(s, old));
  assert(!B.grantShard(s, next, 'missing'));
  assert(B.grantShard(s, next, old));
  assert(!s.shards.includes(old));
  assert.equal(s.shards.length, 8);
  assert.equal(s.shardRanks[old], undefined);
  assert.equal(s.schoolRanks.emerald, 0);
  const valid = activeRoseEvolutions(s.shards);
  assert(s.activeRoses.every((r) => valid.includes(r)));
}
// A fourth shard transforms immediately. Isolate each effect from the cards' own bonuses.
for (const school of schools) {
  const s = fresh();
  const e = s.enemies[0];
  const p = s.player;
  const m = { ...s.mirrors[0], x: e.x, y: e.y, userPlaced: true };
  s.mirrors = [m];
  s.legend = school;
  s.perfect = true;
  p.timeMeter = 0;
  p.pulseCd = 2;
  p.ward = 0;
  const before = structuredClone(s);
  for (const source of ['slice', 'beam', 'domino', 'echo', 'bell', 'reflect', 'prism']) {
    assert.equal(B.power(s, e, source), B.power(s, e, source));
  }
  assert.deepEqual(s, before, 'reading damage in a forecast must leave the live run untouched');
  B.beginRoom(s);
  const hits = [];
  const hit = (_state, enemy, damage) => hits.push([enemy.id, damage]);
  B.afterSlice(s, [{ x1: 0, y1: 0, x2: m.x, y2: m.y }], [m], 50, hit);
  if (school === 'amber') assert.equal(B.power(s, e, 'domino'), 2);
  if (school === 'emerald') assert.equal(s.projectiles.filter((orb) => orb.homing && orb.friendly).length, 2);
  if (school === 'sapphire') {
    assert.equal(p.timeMeter, 0.5);
    assert.equal(p.pulseCd, 0);
  }
  if (school === 'ruby') {
    p.hp = 0;
    B.onHurt(s);
    assert.equal(p.hp, 2);
    p.hp = 0;
    B.onHurt(s);
    assert.equal(p.hp, 0);
  }
  if (school === 'amethyst') {
    B.afterPulse(s, hit);
    assert(hits.some(([id, damage]) => id === e.id && damage === 52));
  }
  if (school === 'gilded') {
    assert.equal(p.ward, p.maxWard);
    B.onKO(s, e, hit);
    assert.equal(s.runLumina, 408);
  }
  if (school === 'ivory') assert.equal(s.echoes[0].damage, 30);
  if (school === 'obsidian') {
    assert.equal(B.power(s, e, 'slice'), 1.5);
    B.onKO(s, e, hit);
    assert.equal(p.ward, 1);
  }
}
for (const school of schools) {
  const s = fresh();
  const cards = ofSchool(school).slice(0, 4);
  for (const c of cards) if (!s.shards.includes(c.id)) assert(B.grantShard(s, c.id));
  assert.equal(s.legend, school);
  const [a, b, c] = cards.map((x) => x.id);
  assert(B.rankBonus(a));
  assert.equal(B.shardCost(s, a), 45);
  s.runLumina = 44;
  assert(!B.upgradeShard(s, a));
  s.runLumina = 150;
  assert(B.upgradeShard(s, a));
  assert.equal(B.shardCost(s, a), 90);
  assert(!B.fuse(s, a, a));
  assert(B.fuse(s, a, b));
  assert.equal(s.legend, null);
  assert.equal(s.schoolRanks[school], 2);
  assert.equal(s.shardRanks[a], 3);
  assert(!B.upgradeShard(s, a));
  assert(!B.fuse(s, a, c));
  assert(s.shards.includes(c));
  assert(B.sacrifice(s, a));
  assert(!B.sacrifice(s, a));
  for (const hasBuff of [true, true, false]) {
    B.beginRoom(s);
    assert.equal(s.overdrive, hasBuff);
  }
  s.phase = 'playing';
  assert(!B.fuse(s, a, c));
  assert(!B.upgradeShard(s, a));
  assert(!B.sacrifice(s, a));
}
{
  const s = fresh(),
    hp = s.player.hp;
  s.player.hp = s.player.maxHp = 2;
  assert(!B.canGrant(s, 'hot-glass'));
  assert(!B.grantShard(s, 'hot-glass'));
  assert.equal(s.player.maxHp, 2);
  s.player.hp = s.player.maxHp = hp;
  assert(B.grantShard(s, 'heart-rose'));
  assert.equal(s.player.hp, hp + 2);
  assert(!B.grantShard(s, 'heart-rose'));
  assert.equal(s.player.hp, hp + 2);
  assert(B.grantShard(s, 'hot-glass'));
  assert.equal(s.player.maxHp, hp);
  const e = s.enemies[0];
  assert(B.power(s, e, 'slice') > 1);
  assert(B.fuse(s, 'heart-rose', 'hot-glass'));
  assert.equal(s.player.maxHp, hp + 2);
  assert.equal(s.player.hp, hp);
}
{
  const s = fresh();
  const [e, f] = s.enemies;
  const place = { x: 600, y: 350 };
  Object.assign(e, place);
  Object.assign(f, place);
  s.enemies = [e, f];
  s.mirrors = [
    { id: 1, x: 600, y: 300, age: 0, glow: 0, radius: 26 },
    { id: 2, x: 500, y: 400, age: 0, glow: 0, radius: 26 },
    { id: 3, x: 700, y: 400, userPlaced: true, age: 0, glow: 0, radius: 26 },
  ];
  const rose = (id) => {
    s.activeRoses = [ROSE_EVOLUTIONS.find((r) => r.id === id)];
  };
  const hits = [];
  const hit = (_s, e, damage) => hits.push([e.id, damage]);
  const stroke = [{ x1: 10, y1: 10, x2: 100, y2: 100, bounced: false }];
  rose('guillotine');
  B.afterPulse(s, hit);
  assert.equal(hits.length, 2);
  rose('horizon');
  s.player.timeSlowActive = true;
  s.player.timeMeter = 1;
  B.afterPulse(s, hit);
  assert.equal(s.player.timeMeter, 0);
  rose('black-hole');
  B.stepBuild(s, 1 / 60);
  assert(e.y < place.y);
  rose('plague');
  e.alive = false;
  B.onKO(s, e, hit);
  assert(B.power(s, f, 'slice') > 1);
  rose('hall');
  B.afterSlice(s, stroke, [s.mirrors[0]], 50, hit);
  assert.equal(s.miniMirrors.length, 1);
  s.mirrors.at(-1).age = 4.1;
  B.stepBuild(s, 1 / 60);
  assert.equal(s.mirrors.length, 3);
  rose('orchestra');
  for (let i = 1; i < 4; i++) B.afterSlice(s, stroke, [], 50, hit);
  assert.equal(s.echoes.length, 3);
}
console.log('Prismkeep builds passed (60 shards, 8 lenses, 8 transformations, 20 pairs, 100 drafts and combat hooks).');
