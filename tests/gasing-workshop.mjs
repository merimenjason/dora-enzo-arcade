import assert from 'node:assert/strict';
import { BUILDS } from '../.checks/gasing-data.js';
import { createGameState, parseSave, serializeSave } from '../.checks/gasing-game.js';
import { assemble, preview, quote, readSlots, recipe } from '../.checks/gasing-workshop.js';
import { FinishReel } from '../.checks/gasing-replay.js';

const s = createGameState();
const buffalo = BUILDS[0].kit;
s.save.shards = 115;
const starter = structuredClone(s.save);
preview(s, buffalo);
assert.equal(s.player.build, 'buffalo');
assert.deepEqual(s.save, starter);
assert.equal(quote(s.save, buffalo).locked.length, 2);
assert.equal(assemble(s, buffalo), false);
assert.deepEqual(s.save, starter);
s.save.relics[0] = 1;
s.save.shards = 114;
assert.equal(assemble(s, buffalo), false);
assert.deepEqual(s.save.ownedCrowns, ['teak']);
assert.equal(s.save.shards, 114);
s.save.shards++;
assert.ok(assemble(s, buffalo));
assert.equal(s.save.shards, 0);
assert.equal(quote(s.save, buffalo).price, 0);
assert.deepEqual(parseSave(serializeSave(s.save)).loadout, buffalo);
assert.deepEqual(readSlots([{ ...buffalo, core: 'x' }, buffalo, {}, buffalo]), [null, buffalo, null]);
assert.deepEqual(readSlots(null), [null, null, null]);
s.save.shards = 9999;
s.save.relics.fill(1);
for (const b of BUILDS) {
  const { price } = quote(s.save, b.kit);
  const before = s.save.shards;
  assert.ok(assemble(s, b.kit));
  assert.equal(recipe(s.save.loadout).id, b.id);
  assert.equal(s.save.shards, before - price);
  assert.equal(quote(s.save, b.kit).equipped, true);
}
const reel = new FinishReel();
for (let i = 0; i < 310; i++) {
  s.player.x = i;
  s.events = i === 100 ? [{ type: 'counter' }] : [];
  reel.record(s);
}
assert.equal(reel.frames.length, 240);
assert.equal(reel.frames[0].player.x, 70);
reel.start();
reel.renderFrame(0.53);
assert.equal(reel.renderFrame(0.12).events.length, 0);
assert.equal(reel.renderFrame(0).events[0].type, 'counter');
assert.equal(reel.renderFrame(0.1).events.length, 0);
reel.seek(30);
assert.equal(reel.playing, false);
assert.equal(reel.renderFrame(1).player.x, 100);
assert.equal(reel.renderFrame(1).events.length, 0);
assert.equal(s.player.x, 309);
console.log('Forge assembly, presets and replay tests passed.');
