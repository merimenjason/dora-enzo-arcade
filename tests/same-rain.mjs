// Same Rain: the rules, played. Compile first (see docs/same-rain.md).
import assert from 'node:assert/strict';
import { SameRainGame, bough, L, STARTS, TPS, HANDS, CHANGE, BOAT_MAX, PUNT_DECK, PUNT_MIN, PUNT_MAX, INTRO, parseSave, surge, DECK_NOW } from '../.checks/same-rain-game.js';
import { BAYS, LANDMARKS, OPEN, BAY } from '../.checks/same-rain-town.js';
import { guided, blind } from './same-rain-bots.mjs';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; }, near = (a, b, m, e = 0.05) => ok(Math.abs(a - b) <= e, `${m} (${a} vs ${b})`);
const run = (g, i, k) => { const ev = []; for (let q = 0; q < k; q++) { g.step(i); ev.push(...g.events); } return ev; };
const tap = (g, key, k = 1) => { const ev = run(g, { [key]: true }, 1); ev.push(...run(g, {}, k)); return ev; };
const goTo = (g, x, max = 2400) => { const ev = []; for (let q = 0; q < max && Math.abs(g.x - x) > 0.08; q++) { g.step(x > g.x ? { right: true } : { left: true }); ev.push(...g.events); } assert.ok(Math.abs(g.x - x) <= 0.15, `walks to ${x}, got ${g.x.toFixed(2)}`); run(g, {}, 2); return ev; };
const has = (ev, type, id) => ev.some((e) => e.type === type && (id === undefined || e.id === id));

{ // tonight's street: no shopfront comes round again for a hundred metres (a screen is 15 to 17 m, a stage about 45), and no two neighbours have the same words
  for (let i = 0; i < BAYS.length; i++) for (let j = i + 1; j < BAYS.length && BAYS[j].x - BAYS[i].x < 100; j++) ok(BAYS[i].shop !== BAYS[j].shop, `shop ${BAYS[i].shop} at ${BAYS[i].x} is not seen again at ${BAYS[j].x}`);
  for (const b of BAYS) { ok(!OPEN.some(([a, c]) => b.x > a && b.x < c) && !LANDMARKS.some((l) => Math.abs(b.x - l.x) < (l.w + BAY) / 2 - 1.6), `the front at ${b.x} has its own ground`); } ok(new Set(LANDMARKS.map((l) => l.name)).size === LANDMARKS.length && LANDMARKS.length >= 6, 'six buildings there is only one of');
}
{ // direct: one press, full speed, and a dead stop
  const g = new SameRainGame(); g.step({ right: true }); near(g.x - STARTS[0], 6.2 / 60, 'moves on the first tick', 1e-6); const x = g.x; g.step({}); near(g.x, x, 'and stops dead', 1e-9);
  const ev = run(g, { up: true }, 1); ok(ev.filter((e) => e.type === 'hop').length === 2, 'both hop on one press'); let top = 0; for (let q = 0; q < 60; q++) { g.step({}); top = Math.max(top, g.bodies.now.y); } ok(top > 1.8 && top < 2.3, `a hop clears about two metres (${top.toFixed(2)})`); ok(g.bodies.now.ground, 'and lands');
}
{ // the space bar: the thing here if there is one, or else a hop; what it means is settled when it goes down
  const g = new SameRainGame(); ok(has(run(g, { space: true }, 1), 'hop'), 'space hops where there is nothing to do'); run(g, { space: true }, 80); ok(g.bodies.now.ground, 'once a press'); goTo(g, L.tree1); ok(has(run(g, { space: true }, 2), 'hands', 'tree1'), 'and plants the tree where there is'); run(g, { space: true }, 200); ok(g.bodies.now.y > 5 && g.plants.tree1.state === 'planted', 'held, it does nothing more');
}
{ // the intro: skippable, the partner appears with the reveal
  const g = new SameRainGame({ intro: true }); ok(g.busy && g.reveal === 0, 'the intro holds the keys'); run(g, {}, INTRO.reveal + 90); ok(g.phase === 'play' && g.reveal === 1, 'then the water shows 1965');
  const s = new SameRainGame({ intro: true }); run(s, {}, 25); run(s, { right: true }, 60); ok(s.x > STARTS[0] + 0.5, 'a key skips the pan and she walks');
}
{ // 1: the first tree
  const g = new SameRainGame(); let ev = run(g, { right: true }, 400); near(g.x, L.hoarding[0] - 0.35, 'the hoarding stops her'); ok(has(ev, 'bump', 'hoarding'), 'with a bump'); ok(g.hint()?.id === 'tree1', 'and the seedling is right there');
  goTo(g, L.tree1 + 1.2); ev = tap(g, 'act', HANDS + 2); ok(has(ev, 'hands', 'tree1') && has(ev, 'change', 'tree1'), 'E plants it, and tonight answers'); near(g.x, L.tree1, 'they step to the spot', 0.1);
  let peak = 0; for (let q = 0; q < CHANGE; q++) { g.step({}); peak = Math.max(peak, g.bodies.now.y); } ok(peak > 6.2, `the tree runs past its height (${peak.toFixed(2)})`); near(g.bodies.now.y, 5.9, 'and she stands in the crown'); near(g.bodies.then.y, 0, 'Enzo stays on the ground');
  ev = run(g, { act: true }, 1); ok(!g.act, 'mashing E up there does not pull the tree down');
  ev = run(g, { right: true }, 200); ok(g.x > L.hoarding[1] + 1, 'over the hoarding'); ok(has(ev, 'float'), 'the umbrella opens on the way down');
  const h = new SameRainGame(); goTo(h, L.tree1); tap(h, 'act', HANDS + CHANGE + 5); run(h, { left: true }, 60); run(h, {}, 90); ok(h.bodies.now.y === 0, 'she can come down the near side'); goTo(h, L.tree1); run(h, { up: true }, 90); near(h.bodies.now.y, 5.9, 'up climbs it again');
  run(h, { left: true }, 60); run(h, {}, 90); goTo(h, L.tree1); run(h, {}, 60); ev = tap(h, 'act', HANDS + 80); ok(has(ev, 'change', 'tree1') && h.plants.tree1.state === 'tin' && h.plants.tree1.k === 0, 'E again takes it back');
}
{ // 2: the old fig, and which hole
  const g = new SameRainGame({ stage: 1 }); let ev = run(g, { right: true }, 120); near(g.x, L.fig - 1.2 - 0.35, 'a fig sixty years old fills the street'); ok(has(ev, 'bump', 'fig'), 'she bumps into it'); ok(g.hint()?.id === 'fig' && g.kind(g.hint()) === 'pull', 'and the seedling is right there under her');
  run(g, { up: true }, 90); ok(g.bodies.now.y < 2.5, 'it is not a tree to climb'); run(g, {}, 60); ev = tap(g, 'act', 80); ok(ev.some((e) => e.type === 'change' && e.id === 'fig' && !e.on) && g.carrying()?.id === 'fig', 'pulled up in 1965, it never was'); run(g, { right: true }, 60); ok(g.x > L.fig, 'and the way is open');
  goTo(g, L.gangway[0] + 2); near(g.bodies.now.y, 0.24, 'she walks over the gangway'); goTo(g, L.holeEdge); tap(g, 'act', 170); near(g.bodies.now.y, 5.9, 'the hole by the pit lifts her'); ok(g.crown(g.plants.fig).x1 < L.pit[1] - 13, 'but its branch is short there: the piles have cut its roots'); ok(g.cue().key === 'down', 'the way on is back down');
  ev = run(g, { right: true }, 400); ok(has(ev, 'float') && has(ev, 'sink') && has(ev, 'toss') && !has(ev, 'teeter', 'x'), 'she may try to glide it: she falls short, and is thrown back up'); ok(g.x < L.pit[0] && g.bodies.now.y === 0 && !g.busy, 'back on the street she left');
  { const far = []; for (const hop of [0, 1]) for (let d = 0; d < 60; d += 6) { const q = new SameRainGame({ stage: 1 }); q.plants.fig.mound = L.holeEdge; q.x = L.holeEdge; q.bodies.now.y = 5.9; q.step({}); let m = 0; for (let z = 0; z < 500; z++) { q.step({ right: true, up: !!hop && z >= d + 30 }); m = Math.max(m, q.x); if (q.toss) break; } far.push(m); ok(!!q.toss, 'from the edge tree the glide always ends in the water'); } ok(Math.max(...far) < L.pit[1] - 6, `and always hopelessly short of the far side (${Math.max(...far).toFixed(1)} of ${L.pit[1]})`); }
  goTo(g, L.holeEdge); ok(g.arrow() === null || g.arrow() === 'up', 'on the street the arrow is not down'); run(g, { up: true }, 1); run(g, {}, 90); near(g.bodies.now.y, 5.9, 'one press of up climbs the whole trunk'); goTo(g, L.holeEdge + 2.3); run(g, { down: true }, 2); ev = run(g, {}, 220); ok(has(ev, 'sink') && g.x < L.pit[0], 'down works out over the pit too');
  goTo(g, L.holeEdge); ok(g.bodies.now.y < 0.3 && g.hint()?.id === 'fig', 'at the foot of it, the key says take it back'); tap(g, 'act', 80); ok(g.carrying()?.id === 'fig', 'and he has the seedling again');
  goTo(g, L.holeBack); tap(g, 'act', 170); run(g, { right: true }, 90); run(g, {}, 90); ok(g.x < L.pit[0] && g.bodies.now.y < 1, 'the back hole does not even reach the pit'); goTo(g, L.holeBack); tap(g, 'act', 90);
  goTo(g, L.holeMid); tap(g, 'act', 170); ok(g.bridged && g.bodies.now.y > 5.8, 'under the gangway, the gangway comes up too'); run(g, { right: true }, 240); ok(g.x > L.pit[1], 'and bridges the pit'); ok(g.hint()?.id !== 'fig', 'nothing more is asked about it');
}
{ // every bough, in every hole: solid from tip to tip, and nothing past the tip
  const all = Object.values(new SameRainGame().plants); let n = 0;
  for (const p0 of all) for (const at of p0.holes) {
    const mk = () => { const q = new SameRainGame({ stage: 8 }); for (const o of Object.values(q.plants)) { o.state = 'tin'; o.k = 0; } const p = q.plants[p0.id]; p.state = 'planted'; p.mound = at; p.k = 1; return q; };
    const [l, r] = bough(mk().plants[p0.id]), c = mk().crown(mk().plants[p0.id]); near(c.x0, at + l, `${p0.id} at ${at}: solid to its left tip`); if (at === L.holeMid) near(c.x1, L.bridge, 'the gangway carries on to the far side'); else near(c.x1, at + r, `${p0.id} at ${at}: solid to its right tip`); if (at === L.holeMid) ok(at + r >= L.bridge - (L.gangway[1] - L.gangway[0]) - 0.4, 'no gap between the bough and the gangway');
    for (let x = c.x0; x <= c.x1; x += 0.1) { const q = mk(); q.x = x; q.bodies.now.y = p0.h; for (let z = 0; z < 20; z++) q.step({}); if (Math.abs(q.bodies.now.y - p0.h) > 1e-6) ok(false, `${p0.id} at ${at}: she sinks through at ${x.toFixed(1)}`); n++; }
    for (const x of [c.x0 - 0.5, c.x1 + 0.5]) { const q = mk(); q.x = x; q.bodies.now.y = p0.h; q.bodies.now.ground = false; for (let z = 0; z < 20; z++) q.step({}); ok(q.bodies.now.y < p0.h - 0.3, `${p0.id} at ${at}: nothing holds her past the tip`); }
  }
  ok(n > 900, 'all of them walked');
  // the trench: from either wrong hole, from any point of the bough, hopping or not, she falls short. The glide is the same everywhere
  const reach = (hole) => { let m = 0; for (const hop of [0, 1]) for (let d = -2; d < 3; d += 0.25) { const q = new SameRainGame({ stage: 1 }); q.plants.fig.mound = hole; q.x = hole; q.bodies.now.y = 5.9; q.step({}); for (let z = 0; z < 700; z++) { q.step({ right: true, up: !!hop && q.x > hole + d }); m = Math.max(m, q.x); if (q.toss || (q.bodies.now.ground && q.bodies.now.y < 0.1)) break; } } return m; };
  const e = reach(L.holeEdge); ok(e < L.pit[1] - 6, `the edge tree falls six metres short (${e.toFixed(1)} of ${L.pit[1]})`); ok(reach(L.holeBack) < e, 'the back hole falls shorter');
}
{ // she gives it to her face to face, wherever E is pressed; and nobody turns round by themselves
  let n = 0; for (let x = L.girl - 3.4; x < L.girl + 3.4; x += 0.2) for (const f of [1, -1]) { const g = new SameRainGame({ stage: 8 }); g.top = 'then'; g.x = x; g.face = f; g.step({}); if (g.hint()?.id !== 'girl') continue; n++; g.step({ act: true }); let bad = 0; for (let z = 0; z < 260 && g.act; z++) { g.step({}); if (Math.abs(L.girl - g.x) > 0.2 && Math.sign(L.girl - g.x) !== g.face) bad++; } ok(!bad && g.gift.on && Math.abs(Math.abs(L.girl - g.x) - 1.42) < 0.05, `from ${x.toFixed(1)}: facing her, at arm's length`); ok(Math.sign(L.girl - g.x) === g.face, 'and still facing her after'); }
  // and back tonight, from either side of the girl, she faces the bench the old woman gets up from
  for (const x of [L.girl - 1.42, L.girl + 1.42]) { const g = new SameRainGame({ stage: 8 }); g.phase = 'finale'; g.x = x; g.step({}); ok(Math.sign(L.stop + 0.7 - x) === g.face, `the finale from ${x.toFixed(1)}: Dora faces the old woman`); }
  ok(n > 50, 'and the key is offered well to both sides of her');
  for (const [stage, id] of [[0, 'tree1'], [3, 'bucket'], [4, 'drainC']]) for (const d of [-1.2, -0.5, 0.5, 1.2]) { const g = new SameRainGame({ stage }), th = g.things().find((q) => q.id === id); g.x = th.x + d; g.face = 1; g.step({}); tap(g, 'act', 260); ok(g.face === 1, `${id}: she still faces the way she was going`); }
}
{ // 2: the boat
  const g = new SameRainGame({ stage: 2 }); run(g, { right: true }, 200); ok(g.x < L.river[0], 'the river stops Enzo, so both stop'); goTo(g, L.boatPost); { const e = tap(g, 'act', 60); ok(has(e, 'peek') && g.busy && !g.boat.free, 'the first time they look across at the wall that is waiting'); run(g, {}, 150); ok(!g.busy, 'then the keys come back'); } tap(g, 'act', 170); ok(g.boat.free && g.onBoat(), 'E frees the boat and they are aboard'); near(g.bodies.now.y, DECK_NOW, 'Dora on the wreck');
  let ev = run(g, { right: true }, 300); ok(has(ev, 'shove') && has(ev, 'dock'), 'it shoves the cars and docks'); near(g.boat.x, BOAT_MAX, 'at the far bank'); run(g, { right: true }, 60); ok(g.x > L.river[1], 'and they step off');
  goTo(g, L.boatPost); ok(g.x < L.river[0], 'and it goes back'); { const t0 = g.t; const h = new SameRainGame({ stage: 2 }); h.boat.free = true; h.boat.back = true; h.x = L.river[1]; h.boat.x = BOAT_MAX; h.x = BOAT_MAX; let q = 0; while (h.boat.x > L.river[0] + 3.01 && q < 600) { h.step({ left: true }); q++; } ok(q < 130 && t0 > 0, `and the way back is quick (${(q / 60).toFixed(1)} s)`); }
  goTo(g, L.sapTin); tap(g, 'act', 20); ok(g.carrying()?.id === 'sap', 'the rain tree'); goTo(g, L.mound3); tap(g, 'act', 170); near(g.bodies.now.y, 5.3, 'is wide, not tall'); ev = run(g, { right: true, up: true }, 200); ok(g.x < L.tall[0] && has(ev, 'bump', 'tall'), 'the wall is still above her, hopping or not');
  run(g, { down: true }, 2); run(g, {}, 120); goTo(g, L.mound3); ok(g.hint()?.id === 'sap', 'it can be taken back'); tap(g, 'act', 80); goTo(g, L.palmTin); tap(g, 'act', 20); ok(g.carrying()?.id === 'palm' && g.plants.sap.state === 'tin', 'one tin down, the other up');
  goTo(g, L.mound3); tap(g, 'act', 170); near(g.bodies.now.y, 8.8, 'the coconut lifts her'); run(g, { right: true }, 260); ok(g.x > L.tall[1], 'over the tall wall');
  const h = new SameRainGame({ stage: 2 }); goTo(h, L.sapTin); tap(h, 'act', 20); goTo(h, L.boatPost); tap(h, 'act', 200); tap(h, 'act', 170); goTo(h, L.mound3); tap(h, 'act', 170); goTo(h, L.palmTin); tap(h, 'act', 20); goTo(h, L.mound3); tap(h, 'act', 170); ok(h.plants.sap.state === 'tin' && h.bodies.now.y > 8.7, 'or simply planted over the first');
}
{ // 3: the dry patches
  const g = new SameRainGame({ stage: 3 }); let ev = goTo(g, L.bucket); ok(has(ev, 'gone') && g.here === 0, 'over dry ground there is no Enzo'); ok(!g.things().some((t) => t.id === 'stall'), 'and nothing of 1965 to touch');
  ev = tap(g, 'act', 140); ok(has(ev, 'change', 'bucket') && has(ev, 'back') && g.here === 1, 'the bucket brings the water, and him'); goTo(g, L.stall); ev = tap(g, 'act', 90); ok(has(ev, 'bounce'), 'the canopy throws her');
  run(g, { right: true }, 240); ok(g.x > L.gate[1], 'and over the gate');
  const d = new SameRainGame({ stage: 4 }); ev = run(d, { right: true }, 200); ok(d.x < L.buffalo[0] && has(ev, 'bump', 'buffalo'), 'a buffalo in 1965 stops them both'); goTo(d, L.drainC); ev = tap(d, 'act', 150); ok(!d.wet(d.x) && d.here === 0, 'the drain sends the water away, and him'); ok(d.hint() === null, 'and the key goes with it');
  goTo(d, L.tin4); ok(!d.things().some((t) => t.id === 'tree4' && d.wet(d.x)) && !d.hint(), 'she walks past where the buffalo was, but the tin beyond it went with the water'); ok(d.cue().x === L.tap, 'the standpipe is this side of it'); goTo(d, L.tap); ev = tap(d, 'act', 150); ok(d.wet(L.tin4) && d.here === 1, 'the water comes back, with the buffalo behind them'); goTo(d, L.tin4); tap(d, 'act', 20); ok(d.carrying()?.id === 'tree4', 'and there is the tin');
  goTo(d, L.cord); ok(!d.wet(L.mound4), 'dry at the hole'); tap(d, 'act', 170); ok(d.wet(L.mound4), 'the canopy soaks it');
  goTo(d, L.drainB); tap(d, 'act', 150); ok(d.hint()?.id === 'drainB', 'drained too early, the key offers the water back'); run(d, {}, 60); tap(d, 'act', 150); ok(d.wet(L.mound4), 'and back it comes');
  goTo(d, L.mound4); tap(d, 'act', 170); goTo(d, L.drainB); ok(!d.hint() && !has(tap(d, 'act', 5), 'hands'), 'the drain cannot be worked from up a tree');
  ev = run(d, { right: true }, 120); ok(has(ev, 'bump', 'fence') && d.x < L.fence[0] && d.cue().key === 'down', 'the zinc fence in 1965 holds her on the branch; down is the way'); goTo(d, L.drainB); run(d, { down: true }, 2); run(d, {}, 120); ok(d.bodies.now.y === 0, 'down lets go of the branch'); tap(d, 'act', 150); ok(d.cue().key === 'up', 'then up again'); goTo(d, L.mound4); run(d, { up: true }, 100); near(d.bodies.now.y, 6.4, 'up the trunk'); run(d, { right: true }, 200); ok(d.x > L.wall[1], 'over the last wall');
}
{ // the bazaar: whenever she starts right after the canopy throws her, she gets over the gate; and a hop does it from under it
  let stuck = 0; for (const x of [167.9, 168.9, 170.3]) for (let d = 0; d < 120; d += 3) { const g = new SameRainGame({ stage: 3 }); g.bucket.on = true; g.zones.A.wet = true; g.zones.A.k = 1; g.x = x; g.step({ act: true }); while (g.bodies.now.state !== 'bounce') g.step({}); run(g, {}, d); run(g, { right: true }, 400); if (g.x < L.gate[1]) stuck++; } ok(stuck === 0, `never left under the gate (${stuck})`);
  const g = new SameRainGame({ stage: 3 }); g.stall = { on: true, k: 1 }; g.x = L.gate[0] - 0.35; run(g, { right: true }, 5); run(g, { up: true, right: true }, 200); ok(g.x > L.gate[1], 'a hop from under the canopy is enough');
}
{ // down, anywhere: a hand on the water, and never a lock
  const g = new SameRainGame(); let ev = tap(g, 'down', 3); ok(has(ev, 'touch') && g.bodies.now.state === 'touch' && g.bodies.then.state === 'touch', 'down crouches and Enzo reaches up'); g.step({ right: true }); g.step({ right: true }); ok(g.bodies.now.state === 'walk', 'an arrow ends it at once'); run(g, { down: true }, 90); ok(g.bodies.now.state === 'touch', 'held, she stays'); run(g, {}, 3); ok(g.bodies.now.state === 'stand', 'and lets go');
}
{ // 5: two walls, two tins. Only the coconut clears the second wall, so it has to come along, and the rain tree is spent on the first
  const plant = (g, x) => { goTo(g, x); tap(g, 'act', 175); }, pick = (g, x) => { goTo(g, x); tap(g, 'act', 20); };
  const g = new SameRainGame({ stage: 6 }); pick(g, L.sapTin2); plant(g, L.mound6); run(g, { down: true }, 2); run(g, {}, 120); pick(g, L.palmTin2); ok(g.carrying()?.id === 'palm2', 'the second tin comes along'); goTo(g, L.mound6); run(g, { up: true }, 1); run(g, {}, 90); run(g, { right: true }, 60); run(g, { right: true }, 90); ok(g.x > L.crates[1][1] && g.carrying()?.id === 'palm2', 'over the first wall with Enzo walking under it, his arms full'); run(g, {}, 90); plant(g, L.mound7); near(g.bodies.now.y, 8.8, 'the coconut'); run(g, { right: true }, 200); ok(g.x > L.wallB[1], 'and over the second');
  const h = new SameRainGame({ stage: 6 }); pick(h, L.palmTin2); plant(h, L.mound6); run(h, { down: true }, 2); run(h, {}, 120); pick(h, L.sapTin2); goTo(h, L.mound6); run(h, { up: true }, 1); run(h, {}, 120); run(h, { right: true }, 140); run(h, {}, 90); plant(h, L.mound7); let ev = run(h, { right: true, up: true }, 200); ok(h.x < L.wallB[0] && has(ev, 'bump', 'wallB'), 'spent the other way round, the second wall is too high'); ok(h.cue().x === L.mound7, 'the shimmer says take it back'); 
  run(h, { down: true }, 2); run(h, {}, 150); goTo(h, L.mound7); tap(h, 'act', 90); ok(h.carrying()?.id === 'sap2', 'he does'); for (let q = 0; q < 900 && h.x > L.wallA[0] - 1; q++) h.step({ left: true, up: q % 50 < 8 }); ok(h.x < L.wallA[0], 'and the crates lead back over the first wall'); run(h, {}, 120); plant(h, L.mound6); ok(h.plants.sap2.state === 'planted' && h.plants.palm2.state === 'tin', 'to change them over');
  for (const [a, b] of [['sap2', 'palm2'], ['palm2', 'sap2']]) for (const A of ['tin', 'carried', L.mound6, L.mound7]) for (const B of ['tin', L.mound6, L.mound7]) for (const x of [291.4, 307.4]) { if (A === B && A !== 'tin') continue; const q = new SameRainGame({ stage: 6 }); q.x = q.maxX = x; for (const [id, v] of [[a, A], [b, B]]) { const p = q.plants[id]; if (typeof v === 'number') { p.state = 'planted'; p.mound = v; p.k = 1; } else p.state = v; } const w = guided(3); let k = 0; for (; k < 9000 && q.x < L.wallB[1] + 1; k++) q.step(w(q)); ok(q.x >= L.wallB[1] + 1, `no way of leaving them shuts the street (${a} ${A}, ${b} ${B}, from ${x}: x ${q.x.toFixed(1)}, cue ${JSON.stringify(q.cue())})`); }
}
{ // the lock: one lot of water, a fence in the first dip and a cart in the second. He passes each only while it is dry, and what he carries goes with him
  const at = L.wheels, turn = (g, x) => { goTo(g, x); const e = tap(g, 'act', 170); ok(has(e, 'change', 'wheel'), `the wheel at ${x} turns`); };
  const g = new SameRainGame({ stage: 5 }); goTo(g, L.tin5); ok(!g.wet(L.tin5) && g.wet(L.mound5) && !g.hint(), 'the water starts in the second dip: nobody is under her, and the tin there cannot be seen'); let ev = run(g, { right: true }, 500); ok(!has(ev, 'bump', 'fence2') && has(ev, 'bump', 'cart') && g.x < L.cart[0], 'she walks past the fence as if it were not there, and then the cart stops him');
  turn(g, at[1]); ok(g.wet(L.tin5) && !g.wet(L.mound5), 'one turn sends it all back to the first'); run(g, { right: true }, 200); ok(g.x > L.cart[1], 'and lets her past the cart'); turn(g, at[2]); ok(g.here === 1 && !g.carrying(), 'and he is there again, by the hole, with nothing in his arms');
  const b = guided(4); let k = 0; for (; k < 12000 && g.x < L.wall2[1] + 1; k++) g.step(b(g)); ok(g.x > L.wall2[1], 'from there it can all still be put right');
  const h = new SameRainGame({ stage: 5 }); turn(h, at[0]); ev = run(h, { right: true }, 200); ok(has(ev, 'bump', 'fence2'), 'with the water in the first dip the fence is there after all'); goTo(h, L.tin5); tap(h, 'act', 20); ok(h.carrying()?.id === 'tree5', 'the tin, once there is water to see it in'); turn(h, at[0]); goTo(h, at[1]); ok(h.carrying()?.id === 'tree5' && h.here === 1, 'it comes through with him'); turn(h, at[1]); goTo(h, at[2]); turn(h, at[2]); goTo(h, L.mound5); tap(h, 'act', 175); near(h.bodies.now.y, 5.8, 'and grows'); run(h, { right: true }, 220); ok(h.x > L.wall2[1] + 1, 'over the wall');
  // every way the wheel, the tin and the two of them can stand leads on
  for (const w of [0, 1]) for (const tin of ['tin', 'carried', 'planted']) for (const x of [249, 258, 264, 267, 273.4, 281]) { const q = new SameRainGame({ stage: 5 }); q.x = q.maxX = x; if (!w) { q.wheel = { on: false, k: 0 }; Object.assign(q.zones.D, { wet: true, k: 1 }); Object.assign(q.zones.E, { wet: false, k: 0 }); } q.plants.tree5.state = tin; if (tin === 'planted') q.plants.tree5.k = 1; const c = guided(5); let z = 0; for (; z < 12000 && q.x < L.wall2[1] + 1; z++) q.step(c(q)); ok(q.x > L.wall2[1], `lock: water ${w}, ${tin}, from ${x} leads on (x ${q.x.toFixed(1)}, ${JSON.stringify(q.cue())})`); }
}
{ // the river that is still there: no hole on the far bank, but there is earth in the boat; and a flyover the tree cannot pass
  const g = new SameRainGame({ stage: 7 }); goTo(g, PUNT_MIN); ok(g.onPunt() && g.bodies.now.y === PUNT_DECK, 'aboard'); let ev = run(g, { right: true }, 500); ok(has(ev, 'sail') && has(ev, 'dock') && has(ev, 'bump', 'wallC'), 'the boat crosses, and the wall there is far too high'); ok(g.carrying() === null && !g.hint(), 'with nothing to do about it on that side');
  goTo(g, L.tin6); near(g.punt.x, PUNT_MIN, 'it comes back with them'); tap(g, 'act', 20); ok(g.carrying()?.id === 'palm3', 'the coconut'); goTo(g, g.punt.x); ok(g.hint()?.id === 'palm3', 'and the earth in the boat will take it'); tap(g, 'act', 175); near(g.bodies.now.y, 8.8, 'it grows out of the wreck');
  ev = run(g, { right: true }, 400); near(g.punt.x, L.flyover[0] - 0.9, 'and sails, with her on top, as far as the flyover'); ok(has(ev, 'bump', 'flyover'), 'which stops it'); near(g.plants.palm3.mound, g.punt.x, 'the tree is where the boat is'); ok(g.x < L.wallC[0] && g.cue().key === 'down', 'down is the way');
  goTo(g, g.punt.x); run(g, { down: true }, 2); run(g, {}, 160); near(g.bodies.now.y, PUNT_DECK, 'on the deck again'); ok(g.hint()?.id === 'palm3', 'the key says take it back'); tap(g, 'act', 90); ok(g.carrying()?.id === 'palm3', 'taken up'); ev = []; while (g.punt.x < L.flyover[0] + 2) { g.step({ right: true }); } ok(g.hint() === null, 'nothing grows under the flyover'); while (g.punt.x < PUNT_MAX) g.step({ right: true }); goTo(g, g.punt.x); tap(g, 'act', 175); near(g.bodies.now.y, 8.8, 'and grown again on the far side'); run(g, { right: true }, 300); ok(g.x > L.wallC[1], 'it reaches over the wall');
  for (const st of ['tin', 'carried', 'planted']) for (const px of [PUNT_MIN, L.flyover[0] - 0.9, 341, L.flyover[1] + 0.9, PUNT_MAX]) for (const side of [-1, 0, 1]) { if (st === 'planted' && px === 341) continue; const x = side ? (side < 0 ? 324 : 356) : px; if (side < 0 && px !== PUNT_MIN) continue; if (side > 0 && px !== PUNT_MAX) continue; const q = new SameRainGame({ stage: 7 }); q.punt.x = px; const p = q.plants.palm3; p.mound = px; p.holes = [px]; p.state = st; if (st === 'planted') p.k = 1; q.x = q.maxX = x; const c = guided(6); let z = 0; for (; z < 12000 && q.x < L.wallC[1] + 1; z++) q.step(c(q)); ok(q.x > L.wallC[1], `river: ${st}, boat at ${px.toFixed(1)}, from ${x} leads on (x ${q.x.toFixed(1)}, ${JSON.stringify(q.cue())})`); }
}
{ // a key cap means now: none while she is in the air, though a press just before she lands still counts
  for (const st of [0, 1, 3, 5, 7]) { const g = new SameRainGame({ stage: st }); for (const th of g.things()) { const q = new SameRainGame({ stage: st }); q.x = th.x; q.bodies[q.top].y = 3; q.bodies[q.top].ground = false; for (let z = 0; z < 200 && !q.bodies[q.top].ground; z++) { ok(!q.hint(), `${th.id}: no key while she is falling past it`); q.step({}); } } }
  const g = new SameRainGame(); g.x = L.mural; run(g, {}, 5); ok(g.hint()?.id === 'mural', 'the mural, standing by it'); run(g, { up: true }, 3); ok(!g.hint(), 'not in the middle of a hop'); while (g.bodies.now.vy > -9) g.step({}); let ev = []; for (let q = 0; q < 30; q++) ev.push(...run(g, { act: q === 0 || q > 6 }, 1)); ok(g.act?.id === 'mural' || has(ev, 'hands', 'mural'), 'E on the way down is remembered until her feet touch');
}
{ // a boat with earth in it says which way it goes, until they have sailed it once
  const g = new SameRainGame({ stage: 7 }); goTo(g, L.tin6); tap(g, 'act', 20); goTo(g, PUNT_MIN); tap(g, 'act', 175);
  ok(g.onPunt() && g.arrow() === 'right', 'planted and aboard: right'); run(g, { right: true }, 40); ok(g.punt.x > PUNT_MIN + 1 && g.arrow() !== 'right', 'once it has sailed nobody has to be told');
}
{ // at an empty hole with empty hands, the picture of what is missing, and which way it is
  const at = (stage, x) => { const g = new SameRainGame({ stage }); g.x = x; run(g, {}, 5); return g; }, ids = (g) => g.want().map((p) => p.id).join();
  const g = at(2, L.mound3); ok(ids(g) === 'sap,palm' && g.want().every((p) => p.tin < g.x), 'the boat came over empty: either of the two tins back there, and the choice is still theirs'); goTo(g, L.mound3 + 2.4); ok(!g.want().length, 'only at the hole itself');
  ok(ids(at(5, L.mound5)) === 'tree5' && ids(at(7, PUNT_MIN)) === 'palm3', 'the same at the lock and in the boat'); const h = new SameRainGame({ stage: 5 }); h.plants.tree5.state = 'carried'; h.x = L.mound5; run(h, {}, 5); ok(!h.want().length && h.hint()?.id === 'tree5', 'with the plant in his arms the key is E');
}
{ // the kitten calls as she comes near, and it is easier to stop for than to run past
  const g = new SameRainGame({ stage: 3 }); g.cat.on = false; g.x = L.cat - 7; let ev = run(g, {}, 240); ok(has(ev, 'mew'), 'it mews'); g.cat.on = true; ev = run(g, {}, 240); ok(!has(ev, 'mew'), 'and stops when it is looked after');
}
{ // 4: through the water
  const g = new SameRainGame({ stage: 8 }); ok(!g.canDive(), 'no diving in a film of water'); goTo(g, L.stop - 1); ok(tap(g, 'act', 5).some((e) => e.type === 'point'), 'the old woman points at the water');
  tap(g, 'down', 130); ok(g.top === 'then' && g.whoIn('now') === 'enzo', 'they swap'); let ev = tap(g, 'act', 260); ok(g.gift.on && has(ev, 'change', 'girl'), 'the umbrella is given'); ok(!g.act, 'and the keys come back');
  tap(g, 'down', 700); ok(g.top === 'now' && g.phase === 'finale', 'back up, years later'); run(g, {}, 800); ok(g.phase === 'done', 'and it ends');
  const h = new SameRainGame({ stage: 8 }); goTo(h, L.stop); tap(h, 'down', 130); tap(h, 'down', 130); ok(h.top === 'now' && h.phase === 'play', 'back up without giving it: nothing breaks'); 
}
{ // nothing that can be done, in any order, shuts the street: mash at random, then the guided bot still finishes
  let seed = 7; const r = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  for (let k = 0; k < 108; k++) { const g = new SameRainGame({ stage: k % 9 }); let i = {}; for (let q = 0; q < 3600 && g.phase === 'play'; q++) { if (q % 12 === 0) i = { left: r() < 0.35, right: r() < 0.5, up: r() < 0.3, act: r() < 0.4, down: r() < 0.1 }; g.step(i); assert.ok(g.bodies.now.y > -1 && g.bodies.then.y > -0.01 && g.bodies.now.y < 20 && Number.isFinite(g.x), 'never falls out of the world'); }
    const b = guided(k); for (let q = 0; q < 24000 && g.phase !== 'done'; q++) g.step(b(g)); assert.equal(g.phase, 'done', `finishes after mashing (stage ${k % 9}, x ${g.x.toFixed(1)}, cue ${JSON.stringify(g.cue())})`); n++; }
}
{ // nobody is ever shut in: from wherever the first-timer has got to, right or wrong, somebody who knows the way still finishes
  let tried = 0; for (let s = 1; s <= 60; s++) for (let u = 0; u < 5; u++) { const g = new SameRainGame(), b = blind(s), stop = 900 + ((s * 7919 + u * 6373) % 27000); for (let q = 0; q < stop && g.phase !== 'done'; q++) g.step(b(g)); if (g.phase === 'done') continue; const x = g.x, k = guided(s); for (let q = 0; q < 24000 && g.phase !== 'done'; q++) g.step(k(g)); assert.equal(g.phase, 'done', `finishes from where seed ${s} was at tick ${stop} (x ${x.toFixed(2)}, now ${g.x.toFixed(2)}, cue ${JSON.stringify(g.cue())})`); tried++; n++; }
  ok(tried > 150, `${tried} places tried`); const g = new SameRainGame(); g.x = L.hoarding[1] + 0.35; g.step({}); ok(g.cue().x > g.x, 'and right behind the first wall the way is on, not back'); const h = new SameRainGame({ stage: 3 }); h.x = L.gate[1] + 0.35; h.step({}); ok(h.cue().x > h.x, 'nor behind the gate');
}
{ // the same keys give the same game
  const play = () => { const g = new SameRainGame(), b = blind(3); for (let q = 0; q < 6000; q++) g.step(b(g)); return g.hash(); }; assert.equal(play(), play()); n++;
}
{ // the bots
  const stat = (make, N, cap) => { const ts = []; for (let s = 1; s <= N; s++) { const g = new SameRainGame(), b = make(s); let q = 0; for (; q < cap && g.phase !== 'done'; q++) g.step(b(g)); ts.push(g.phase === 'done' ? q / TPS : Infinity); if (g.phase !== 'done') console.log(`  seed ${s} stuck at x ${g.x.toFixed(1)}, cue ${JSON.stringify(g.cue())}`); } ts.sort((a, b) => a - b); return { done: ts.filter(Number.isFinite).length, N, median: ts[N >> 1], worst: ts[N - 1] }; };
  const a = stat(guided, 30, 60 * 600), b = stat(blind, 40, 60 * 1800); console.log('guided bot', a, '\nblind first-timer bot', b); ok(a.done === a.N, 'the guided bot always finishes'); ok(b.done >= b.N * 0.95, 'the blind first-timer finishes');
}
ok(parseSave('{"v":1,"stage":9,"muted":true}').stage === 8 && parseSave('junk').stage === 0 && parseSave(null).v === 1, 'saves are read safely'); ok(surge(0) === 0 && surge(1) === 1, 'the surge starts and ends true');
console.log(`same-rain: ${n} checks passed`);
