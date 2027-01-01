import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { GasingCamera } from '../.checks/gasing-camera.js';
import { ARENAS } from '../.checks/gasing-data.js';
import { createGameState, startArenaMatch, bowlHeightAt } from '../.checks/gasing-game.js';

const director = new GasingCamera();
const state = createGameState();
const point = new Vector3();
let count = 0;
function shoot(replay, cut) {
  director.frame(state, 1 / 60, { time: 1, kick: 0, reduced: false, replay, cut });
  director.camera.updateMatrixWorld();
}

// Put the rivals against opposite lips. Circle the entire bowl, checking the
// tip, equator and crest with headroom for Dora's ears and Keng's crown.
for (const aspect of [5 / 4, 4 / 3, 16 / 10, 16 / 9, 21 / 9]) {
  director.resize(800 * aspect, 800);
  for (const arena of ARENAS) {
    startArenaMatch(state, arena.index, { mode: 'campaign', skipIntro: true });
    state.phase = 'duel';
    const tops = [state.player, ...state.rivals];
    for (const replay of [false, true]) {
      for (let i = 0; i < 162; i++) {
        tops.forEach((top, j) => {
          const angle = (Math.PI * 2 * i) / 162 + [0, Math.PI, 1.31][j];
          top.x = Math.cos(angle) * (arena.bowlRadius - 0.66);
          top.z = Math.sin(angle) * (arena.bowlRadius - 0.66);
          top.y = bowlHeightAt(arena, top.x, top.z);
        });
        shoot(replay, i === 0);
        if (!replay) {
          const cue = director.dashAnchor(state.rivals[0], state.player);
          const offset = { above: [0, -33], below: [0, 33], right: [90, 0], left: [-90, 0] }[cue.side];
          const x = cue.x + offset[0];
          const y = cue.y + offset[1];
          assert.ok(x > 80 && x < 800 * aspect - 80 && y > 95 && y < 740, arena.id + ' dash cue clipped');
        }
        for (const top of tops) {
          const h = top.isPlayer ? 2.806 : 2.334;
          for (const [height, radius] of [
            [0, 0.15],
            [0.55, 0.913],
            [1, 0.42],
          ]) {
            for (let a = 0; a < 7; a++) {
              point
                .set(top.x + radius * Math.cos(a), top.y + height * h * top.scale, top.z + radius * Math.sin(a))
                .project(director.camera);
              assert.ok(
                Math.abs(point.x) < 1 && Math.abs(point.y) < 0.8,
                arena.id + ' ' + (replay ? 'replay' : 'duel') + ' subject out of frame'
              );
              count++;
            }
          }
        }
      }
    }
  }
}

// Leaving the offset workbench must restore a centred lens.
for (const [w, h, x, y] of [
  [1280, 720, 0.3, 0.46],
  [620, 805, 0.5, 0.23],
]) {
  director.resize(w, h);
  state.phase = 'forge';
  shoot(false, true);
  point.set(0, 1.357, 0).project(director.camera);
  assert.ok(Math.abs(0.5 + point.x / 2 - x) < 0.001 && Math.abs(0.5 - point.y / 2 - y) < 0.001);
  state.phase = 'launch';
  shoot(false, true);
  assert.ok(!director.camera.view?.enabled);
}
console.log('Gasing framing passed for ' + count + ' projected points and both workbench layouts.');
