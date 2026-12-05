// Skyline Guardians: Little India and Kampong Glam's own layout checks (packet D-rochor). tests/skyline.mjs already runs the
// generic ones over every district; this file is for what only this one has (docs/skyline-chapters.md, "P0 contracts").
import assert from 'node:assert/strict';
import { districtById } from '../.checks/skyline-districts.js';
const d = districtById('rochor');
assert.equal(d.id, 'rochor');
console.log('skyline district rochor: stub (packet D-rochor fills this in)');
