// Karung Guni casual bot: plays like a first-timer, using only what the screen shows. Stacking: it slides the item
// along the tray one slot at a time and eyeballs the most level spot: with assist on it watches the ghost needle; with
// assist off (no ghost) it only sees where things sit and the weight badges, so it balances those by eye; and one drop
// in four goes a slot off. A red landing box (too tall, or not on top for the birdcage) is skipped. Haggling: it reads the face (Cheeky to a
// cheerful face, Fair otherwise, now and then a cheeky try at an okay face) and never sees the hidden floor. The ride:
// it sees the sign and the arrow through a human reaction delay of 12-15 ticks, leans against the push once it sees
// it land, lets go late, sometimes leans the wrong way first, sometimes fidgets on an empty road, and never reads the
// schedule. It must clear stages 1-3 with assist on; it reports clear rates, stars and falls for all six stages, with
// assist on and off. Run after compiling the engine into .checks/ (see package.json). --quick plays fewer seeds.
import assert from 'node:assert/strict';
import { ITEMS, SLOTS, STAGES, newGame, dismiss, setX, move, drop, offer, house, step, preview, telegraph, canDropAt, landY } from '../.checks/karung-guni-game.js';

/** with no ghost needle: how lopsided the pile looks with the item dropped at x, from where things sit and their
 *  weight badges (the centre of the weights off the middle, a little worse the taller it gets) */
function byEye(g, id, x) {
  const all = [...g.pile.map((p) => [p.id, p.x, p.y]), [id, x, landY(g.pile, x, ITEMS[id].w)]];
  let m = 0, mx = 0, top = 0;
  for (const [i, px, py] of all) { const d = ITEMS[i]; m += d.wt; mx += d.wt * (px + d.w / 2); top = Math.max(top, py + d.h); }
  return Math.abs(mx / m - SLOTS / 2) * (1 + top / 6);
}
const RUNS = process.argv.includes('--quick') ? 60 : 200;
/** the bot's own dice, separate from the game's seed */
const dice = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

function play(stage, seed, assist) {
  const g = newGame(stage, { seed, assist }), r = dice(seed * 31 + stage);
  const delay = 12 + Math.floor(r() * 4);                // 12-15 ticks
  const seen = [];                                       // what the screen showed each tick, for the delayed view
  let hold = 0, holdUntil = 0, wrongFor = 0, lastE = null, lateBy = 0, guard = 0;
  while (!g.result && guard++ < 20000) {
    if (g.card) { dismiss(g); continue; }
    if (g.phase === 'gate') {
      const h = house(g), m = h.mood;
      const k = h.frowns ? 'fair' : m === 2 ? 'cheeky' : m === 1 && r() < 0.3 ? 'cheeky' : r() < 0.1 ? 'full' : 'fair';
      offer(g, k); continue;
    }
    if (g.phase === 'stack') {
      const id = g.hand.id, w = ITEMS[id].w, ok = [];
      while (move(g, -1));                                 // slide to the left edge, then step right looking
      for (let x = 0; x <= SLOTS - w; x++) {
        if (x > 0) move(g, 1);
        if (!canDropAt(g, x)) continue;                    // the landing box is red
        ok.push([x, assist ? Math.abs(preview(g)) : byEye(g, id, x)]);
      }
      ok.sort((a, b) => a[1] - b[1]);
      let x = ok[0][0];
      if (r() < 0.25) { const near = ok.filter(([v]) => Math.abs(v - x) === 1); if (near.length) x = near[Math.floor(r() * near.length)][0]; }
      setX(g, x); drop(g); continue;
    }
    // the ride (and anything else ticking)
    const tg = telegraph(g);
    seen.push(tg ? { active: tg.active, dir: tg.e.dir, e: tg.e } : null);
    const view = seen[seen.length - 1 - delay] ?? null;
    let lean = 0;
    if (view?.active) {
      if (view.e !== lastE) { lastE = view.e; wrongFor = r() < 0.08 ? 10 : 0; lateBy = r() < 0.15 ? 8 + Math.floor(r() * 8) : 0; }
      if (lateBy > 0) lateBy--;
      else if (wrongFor > 0) { wrongFor--; lean = view.dir; }
      else lean = -view.dir;
      holdUntil = g.tick + 6 + Math.floor(r() * 10);       // lets go a little late after the push ends
      hold = lean;
    } else if (g.tick < holdUntil) lean = hold;
    else if (r() < 0.004) { hold = r() < 0.5 ? -1 : 1; holdUntil = g.tick + 8 + Math.floor(r() * 14); lean = hold; }   // a fidget on an empty road
    step(g, lean);
  }
  assert.ok(g.result, `stage ${stage} seed ${seed}: the game ended`);
  return g.result;
}

const rows = [];
for (const assist of [true, false]) {
  for (let s = 1; s <= STAGES; s++) {
    let clear = 0, stars = 0, lost = 0, slips = 0, profit = 0, three = 0;
    for (let seed = 1; seed <= RUNS; seed++) {
      const res = play(s, seed * 101 + 7, assist);
      if (res.cleared) clear++; stars += res.stars; lost += res.lost.length; slips += res.slips; profit += res.profit; if (res.stars === 3) three++;
    }
    rows.push({ assist, s, clear: clear / RUNS, stars: stars / RUNS, three: three / RUNS, lost: lost / RUNS, slips: slips / RUNS, profit: profit / RUNS });
  }
}
console.log(`karung-guni casual bot (${RUNS} seeds per stage, 12-15 tick reaction, lean noise)`);
console.log('assist stage  clear  avg stars  3-star  falls/run  slips/run  avg profit');
for (const x of rows) console.log(`${x.assist ? 'on ' : 'off'}    ${x.s}      ${(x.clear * 100).toFixed(0).padStart(3)}%   ${x.stars.toFixed(2)}       ${(x.three * 100).toFixed(0).padStart(3)}%    ${x.lost.toFixed(2)}       ${x.slips.toFixed(2)}       $${x.profit.toFixed(1)}`);
for (const x of rows.filter((x) => x.assist && x.s <= 3)) assert.ok(x.clear >= 0.9, `stage ${x.s} with assist: the casual bot clears at least 90% (got ${(x.clear * 100).toFixed(0)}%)`);
console.log('karung-guni bot: stages 1-3 cleared by the casual bot with assist on');
