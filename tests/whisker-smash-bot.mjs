import assert from 'node:assert/strict';
import {
  COURT_BOT,
  COURT_LEFT,
  COURT_TOP,
  DT,
  GRAV,
  NET_X,
  VENUE_ORDER,
  emptyInput,
  newGame,
  skipDialogue,
  startMatch,
  step,
} from '../.checks/whisker-smash-game.js';

const QUICK = process.argv.includes('--quick');
const chaptersToTest = QUICK ? ['rooftop', 'skydome'] : [...VENUE_ORDER];

function playStoryChapter(venue, gear, seed) {
  const g = newGame(venue, 'story', seed, gear, false);
  startMatch(g, venue, 'story', gear, false, seed);
  skipDialogue(g);

  let ticks = 0;
  let supersUsed = 0;

  while (
    g.state !== 'MATCH_WIN' &&
    g.state !== 'MATCH_LOSE' &&
    ticks < 60 * 240
  ) {
    const inp = emptyInput();
    const leader = g.activeHero === 'dora' ? g.dora : g.enzo;
    const b = g.ball;

    if (g.state === 'SERVE' && g.server === 'left') {
      inp.drive = true;
      inp.down = ticks % 2 === 0;
      inp.up = ticks % 2 === 1;
    } else if (g.state === 'RALLY' && b.inPlay) {
      // Predict landing spot when ball approaches left side
      let tx = COURT_LEFT + 150;
      let ty = (COURT_TOP + COURT_BOT) * 0.5;
      if (b.vx < 0) {
        const disc = b.vz * b.vz + 2 * GRAV * Math.max(0, b.z - 8);
        const t = Math.max(0.05, (b.vz + Math.sqrt(disc)) / GRAV);
        tx = Math.max(COURT_LEFT + 20, Math.min(NET_X - 58, b.x + b.vx * t));
        ty = Math.max(
          COURT_TOP + 12,
          Math.min(COURT_BOT - 12, b.y + b.vy * t + 0.5 * b.spinVy * t * t),
        );
      }

      if (leader.x < tx - 10) inp.right = true;
      if (leader.x > tx + 10) inp.left = true;
      if (leader.y < ty - 10) inp.down = true;
      if (leader.y > ty + 10) inp.up = true;
      if (
        Math.hypot(tx - leader.x, ty - leader.y) > 130 &&
        leader.dashCd <= 0 &&
        b.vx < 0
      ) {
        inp.dash = true;
      }

      // Swing cleanly when ball enters strike zone!
      const dist = Math.hypot(b.x - leader.x, b.y - leader.y);
      if (
        b.lastHitter === 'right' &&
        dist <= 78 &&
        b.z <= 96 &&
        leader.swingTimer <= 0
      ) {
        // Aim away from rival!
        const aimUp = g.rival.y > (COURT_TOP + COURT_BOT) * 0.5;
        inp.up = aimUp;
        inp.down = !aimUp;

        if (g.spiritL >= 100) {
          inp.superDuo = true;
          supersUsed++;
        } else if (g.spiritL >= 50) {
          inp.superSolo = true;
          supersUsed++;
        } else if (leader.inKitchen) {
          inp.dink = true;
        } else {
          inp.drive = ticks % 3 !== 0;
          inp.dink = ticks % 3 === 0;
        }
      }
    }

    step(g, inp, null, DT);
    ticks++;
  }

  return {
    venue,
    state: g.state,
    scoreL: g.scoreL,
    scoreR: g.scoreR,
    longestRally: g.longestRally,
    parries: g.parryCount,
    supersUsed,
    timeSec: Math.round(g.timeSeconds),
  };
}

let gear = 'starter';
for (let i = 0; i < chaptersToTest.length; i++) {
  const venue = chaptersToTest[i];
  const res = playStoryChapter(venue, gear, 12301 + i * 41);
  console.log(
    `[bot:${venue}] ${res.state} | score=${res.scoreL}-${res.scoreR} | maxRally=${res.longestRally} | parries=${res.parries} | supers=${res.supersUsed} | t=${res.timeSec}s`,
  );
  assert.equal(res.state, 'MATCH_WIN', `Pickleball bot should win ${venue}`);
  assert.ok(
    res.supersUsed > 0,
    `${venue} bot should unleash anime superpowers`,
  );
  gear =
    venue === 'rooftop'
      ? 'cedar-spin'
      : venue === 'hawker'
        ? 'kopi-band'
        : venue === 'onsen'
          ? 'yuzu-grip'
          : 'volt-paddle';
}

// Verify standing completely idle loses the match
{
  const g = newGame('rooftop', 'arcade', 999);
  startMatch(g, 'rooftop', 'arcade', 'starter', false, 999);
  g.server = 'right';
  for (
    let i = 0;
    i < 60 * 140 && g.state !== 'MATCH_WIN' && g.state !== 'MATCH_LOSE';
    i++
  ) {
    step(g, emptyInput(), null, DT);
  }
  assert.equal(
    g.state,
    'MATCH_LOSE',
    'standing idle must lose against Rival AI',
  );
}

console.log(
  `whisker-smash-bot.mjs: cleared ${chaptersToTest.length} chapters (${QUICK ? 'quick' : 'full'} mode) + idle defeat verified.`,
);
