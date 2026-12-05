// Skyline Guardians: Sentosa's own layout checks (packet D-sentosa). tests/skyline.mjs already runs the
// generic ones over every district; this file is for what only this one has (docs/skyline-chapters.md, "P0 contracts").
import assert from 'node:assert/strict';
import { districtById } from '../.checks/skyline-districts.js';
const d = districtById('sentosa');
assert.equal(d.id, 'sentosa');
console.log('skyline district sentosa: stub (packet D-sentosa fills this in)');
