// Skyline Guardians: Jewel Changi's own layout checks (packet D-changi). tests/skyline.mjs already runs the
// generic ones over every district; this file is for what only this one has (docs/skyline-chapters.md, "P0 contracts").
import assert from 'node:assert/strict';
import { districtById } from '../.checks/skyline-districts.js';
const d = districtById('changi');
assert.equal(d.id, 'changi');
console.log('skyline district changi: stub (packet D-changi fills this in)');
