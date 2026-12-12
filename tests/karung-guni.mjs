// Karung Guni engine tests: stacking lands on the highest support, the tilt maths (centre of mass × height factor,
// overhang extra), the slide-off when a drop leaves the needle in the red, haggle outcomes and the gate shutting, the
// ride's bump schedule, its telegraph, the direct lean and falls, every stage's flow to a result, stars, the save, and
// that the same seed always replays the same game. Run after compiling the engine into .checks/ (see package.json).
import assert from 'node:assert/strict';
import {
  ITEMS, STAGE_DEFS, SLOTS, MAX_ROWS, LEAN, GRACE, WARN, KINDS, newGame, stageDef, heightAt, landY, rows, overhang, tiltOf, redAt, amberAt, zoneOf,
  baseTilt, needle, leanNeedle, preview, topItem, setX, move, drop, offer, noThanks, house, dismiss, step, schedule, envelope, telegraph, pushScale,
  canDropAt, mustTop, offerPrice, goalLine, HF0, HF1, TILT_K, parseSave, freshSave, record, canAfford, SAVE_KEY,
  SALE_TICKS, endSale, fallWhy, FALL_WHY, pileProfit, MOOD_NAME, SLIDE_TICKS,
} from '../.checks/karung-guni-game.js';

let n = 0;
const t = (name, fn) => { fn(); n++; };
const P = (id, x, y, uid = ++P.u) => ({ uid, id, x, y, paid: 0 }); P.u = 0;
const clear = (g) => { while (g.card && g.card.kind !== 'result') dismiss(g); };
/** put the hanging item at x and drop it */
const put = (g, x) => { clear(g); setX(g, x); return drop(g); };
/** leans against every push while it is on */
const perfect = (g) => { const r = g.ride; for (const e of r.evs) if (r.t >= e.at && r.t < e.at + e.dur) return -e.dir; return 0; };
/** ride on to a ride tick, leaning as told by lean(g); a fall card is read and closed like a player would */
const rideTo = (g, tick, lean = () => 0) => { while (g.phase === 'ride' && g.ride.t < tick) { if (g.card) { dismiss(g); continue; } step(g, lean(g)); } };

t('save key', () => assert.equal(SAVE_KEY, 'karung-guni-v1'));
t('six stages, each adds one new thing', () => { assert.equal(STAGE_DEFS.length, 6); assert.equal(new Set(STAGE_DEFS.map((d) => d.newThing)).size, 6); });
t('every item fits the tray and has sane numbers', () => {
  for (const d of Object.values(ITEMS)) {
    assert.ok(d.w >= 1 && d.w <= 3 && d.h >= 1 && d.h <= 2 && d.wt >= 1 && d.wt <= 5, d.id);
    assert.ok(d.sell > offerPrice(d.ask, 'fair'), `${d.id}: Fair still makes a profit`);
  }
});

// ---------------------------------------------------------------- stacking
t('an item lands on the highest thing under it (a column stack)', () => {
  const pile = [P('cooker', 0, 0), P('fan', 1, 0)];   // slot 0 is 1 high, slot 1 is 2 high
  assert.equal(heightAt(pile, 0), 1); assert.equal(heightAt(pile, 1), 2); assert.equal(heightAt(pile, 2), 0);
  assert.equal(landY(pile, 0, 2), 2, 'a 2-wide item over both lands on the taller one');
  assert.equal(landY(pile, 2, 3), 0); assert.equal(landY(pile, 1, 3), 2);
  assert.equal(rows(pile), 2);
});
t('dropping in the game stacks by column and moves are clamped to the tray', () => {
  const g = newGame(1, { seed: 5 }); clear(g);
  assert.equal(g.hand.id, 'papers');
  for (let i = 0; i < 9; i++) move(g, -1); assert.equal(g.hand.x, 0, 'clamped left');
  for (let i = 0; i < 9; i++) move(g, 1); assert.equal(g.hand.x, SLOTS - 2, 'clamped right (2 wide)');
  put(g, 1); assert.deepEqual(g.pile.map((p) => [p.id, p.x, p.y]), [['papers', 1, 0]]);
  put(g, 1); assert.deepEqual(g.pile.at(-1), { ...g.pile.at(-1), id: 'tv', x: 1, y: 1 });
  assert.equal(g.placedCount, 2);
});
t('the item cannot be moved or dropped while a card is up', () => {
  const g = newGame(1, { seed: 2 }); assert.equal(g.card.kind, 'intro');
  const x = g.hand.x; assert.equal(move(g, x ? -1 : 1), false); assert.equal(drop(g), null);
  dismiss(g); assert.equal(g.card, null);
});

// ---------------------------------------------------------------- tilt
t('tilt is centre of mass off the middle × height factor', () => {
  assert.equal(tiltOf([]).tilt, 0);
  const one = tiltOf([P('cooker', 2, 0)]); assert.equal(one.tilt, 0, 'centred single slot');
  const left = tiltOf([P('cooker', 0, 0)]);   // centre 0.5, off -0.8, rows 1
  assert.ok(Math.abs(left.com - 0.5) < 1e-9); assert.ok(Math.abs(left.hf - (HF0 + HF1)) < 1e-9); assert.ok(Math.abs(left.tilt - -0.8 * (HF0 + HF1) * TILT_K) < 1e-9);
  assert.notEqual(zoneOf({ assist: true }, left.tilt), 'red', 'one small thing on the edge of an empty tray is not a fall');
  assert.ok(Math.abs(tiltOf([P('cooker', 4, 0)]).tilt + left.tilt) < 1e-9, 'mirror image');
  // heavier things pull harder: the TV on the left and tins on the right lean left
  assert.ok(tiltOf([P('tv', 0, 0), P('tins', 4, 0)]).tilt < 0);
});
t('taller piles tip further for the same lean', () => {
  const low = tiltOf([P('cooker', 1, 0), P('cooker', 2, 0)]).tilt;
  const tall = tiltOf([P('cooker', 1, 0), P('cooker', 2, 0), P('cooker', 2, 1), P('cooker', 2, 2), P('tins', 1, 1), P('tins', 1, 2), P('tins', 1, 3)]);
  assert.ok(low < 0 && tall.tilt < 0);
  assert.ok(tall.hf > tiltOf([P('cooker', 1, 0)]).hf, 'height factor grows with rows');
});
t('an overhang counts extra on its side, and the arc gets a tick for it', () => {
  const base = [P('cooker', 2, 0)], oh = P('papers', 2, 1, 50);   // papers over slots 2-3; slot 3 is empty underneath
  assert.equal(overhang([...base, oh], oh), 1, 'hangs right');
  const flat = P('papers', 2, 0, 51);
  const withOver = tiltOf([...base, oh]), withoutExtra = (() => { const m = 2 + 3, com = (2 * 2.5 + 3 * 3) / m; return ((com - 2.5) / 2.5) * (HF0 + HF1 * 2) * TILT_K; })();
  assert.ok(withOver.tilt > withoutExtra + 0.1, 'extra on top of the centre-of-mass lean');
  assert.deepEqual(withOver.over, [1]);
  assert.equal(overhang([flat], flat), 0, 'on the tray floor never overhangs');
  const bridge = P('keyboard', 1, 1, 52); assert.equal(overhang([P('cooker', 1, 0), P('cooker', 3, 0), bridge], bridge), 0, 'held on both ends');
});
t('zones: assist widens the safe zone', () => {
  assert.equal(redAt({ assist: true }), 1); assert.equal(redAt({ assist: false }), 0.8);
  assert.equal(zoneOf({ assist: true }, 0.9), 'amber'); assert.equal(zoneOf({ assist: false }, 0.9), 'red');
  assert.equal(zoneOf({ assist: true }, 0.2), 'green'); assert.equal(zoneOf({ assist: true }, -1.2), 'red');
  assert.ok(amberAt({ assist: true }) > amberAt({ assist: false }));
});
t('the top item is the highest with nothing on it, ties go to the one placed last', () => {
  const a = P('cooker', 0, 0, 1), b = P('cooker', 4, 0, 2);
  assert.equal(topItem([a, b]).uid, 2);
  const c = P('fan', 2, 0, 3); assert.equal(topItem([a, b, c]).uid, 3);
  const d = P('papers', 0, 1, 4); assert.equal(topItem([a, b, d]).uid, 4);
});

// ---------------------------------------------------------------- slide-off
t('a drop that leaves the needle in the red slides the top item off; nothing else falls', () => {
  const g = newGame(1, { seed: 3, assist: false }); clear(g);
  g.pile = [P('tv', 3, 0, 90)]; g.hand = { id: 'papers', x: 3, paid: 0 };   // all the weight on the right
  const before = baseTilt(g); assert.notEqual(zoneOf(g, before), 'red');
  g.hand = { id: 'tv', x: 3, paid: 0 }; g.queue = ['tins'];
  assert.equal(drop(g), 'slid');
  assert.equal(g.pile.length, 1, 'only the dropped item left the pile'); assert.equal(g.pile[0].uid, 90);
  assert.equal(g.card.kind, 'slide'); assert.match(g.card.text, /right/); assert.match(g.card.text, /red/);
  assert.equal(g.sliding.dir, 1); assert.equal(g.slips, 1);
  assert.deepEqual(g.queue, ['tv'], 'stage 1: it goes back in the line'); assert.equal(g.hand.id, 'tins');
  assert.equal(g.log.at(-1).kind, 'slide');
});
t('assist shows where the needle would go before the drop', () => {
  const g = newGame(1, { seed: 3 }); clear(g);
  g.pile = [P('tv', 3, 0, 90)]; g.hand = { id: 'tv', x: 0, paid: 0 };
  const pv = preview(g); assert.ok(Math.abs(pv) < Math.abs(baseTilt(g)), 'balancing it on the left would straighten the pile');
});
t('the pile cannot go above the row limit', () => {
  const g = newGame(1, { seed: 3 }); clear(g);
  g.pile = Array.from({ length: MAX_ROWS }, (_, i) => P('cooker', 2, i)); g.hand = { id: 'fan', x: 2, paid: 0 };
  assert.equal(drop(g), 'tooTall'); assert.equal(g.hand.id, 'fan');
});
t('stage 1 clears when all six are on and out of the red, with stars', () => {
  const g = newGame(1, { seed: 11 }); clear(g);
  // a balanced build: papers 0-1, TV 3-4, chair over the middle of both, cooker, fan, tins
  for (const [id, x] of [['papers', 0], ['tv', 3], ['chair', 1], ['cooker', 2], ['fan', 2], ['tins', 2]]) {
    clear(g); assert.equal(g.hand.id, id); g.hand.x = x; assert.equal(drop(g), 'placed', `${id} at ${x}: ${baseTilt(g)}`);
  }
  assert.equal(g.phase, 'done'); assert.ok(g.result.cleared); assert.equal(g.result.slips, 0);
  assert.equal(g.result.stars, zoneOf(g, baseTilt(g)) === 'green' ? 3 : 2); assert.equal(g.card.kind, 'result');
});
t('every stage 1 queue is placeable from any start: a greedy stacker never jams', () => {
  for (let seed = 1; seed <= 40; seed++) for (const assist of [true, false]) {
    const g = newGame(1, { seed, assist }); let guard = 0;
    while (!g.result && guard++ < 60) {
      clear(g); if (g.result) break;
      const w = ITEMS[g.hand.id].w; let best = 0, bv = Infinity;
      for (let x = 0; x <= SLOTS - w; x++) { g.hand.x = x; const v = Math.abs(preview(g)); if (v < bv && landY(g.pile, x, w) + ITEMS[g.hand.id].h <= MAX_ROWS) { bv = v; best = x; } }
      g.hand.x = best; drop(g);
    }
    assert.ok(g.result?.cleared, `seed ${seed} assist ${assist}`);
  }
});

// ---------------------------------------------------------------- haggling
const atGate = (stage, seed = 1, assist = true) => { const g = newGame(stage, { seed, assist }); clear(g); return g; };
t('offer prices: Cheeky about 40%, Fair about 70%, Full', () => {
  assert.equal(offerPrice(10, 'cheeky'), 4); assert.equal(offerPrice(10, 'fair'), 7); assert.equal(offerPrice(10, 'full'), 10); assert.equal(offerPrice(1, 'cheeky'), 1);
});
t('Fair is always accepted, at every gate, for every seed', () => {
  for (const d of STAGE_DEFS) for (let seed = 1; seed <= 30; seed++) { const g = newGame(d.n, { seed }); for (const h of g.houses) assert.ok(h.floor <= offerPrice(ITEMS[h.item].ask, 'fair'), `stage ${d.n} ${h.who}`); }
});
t('cheerful faces have a lower floor than grumpy ones', () => {
  let ch = 0, gr = 0, nc = 0, ng = 0;
  for (let seed = 1; seed <= 50; seed++) for (const h of newGame(2, { seed }).houses) { const f = h.floor / ITEMS[h.item].ask; if (h.mood === 2) { ch += f; nc++; } if (h.mood === 0) { gr += f; ng++; } }
  assert.ok(ch / nc < gr / ng - 0.15);
});
t('the face is a reliable tell: a cheerful face always takes Cheeky, an okay or grumpy one never does', () => {
  let n = 0;
  for (const d of STAGE_DEFS) for (let seed = 1; seed <= 60; seed++) {
    const g = newGame(d.n, { seed });
    for (const h of g.houses) { const ok = h.floor <= offerPrice(ITEMS[h.item].ask, 'cheeky'); assert.equal(ok, h.mood === 2, `stage ${d.n} seed ${seed} ${h.who} (${MOOD_NAME[h.mood]})`); n++; }
  }
  assert.ok(n > 1000);
});
t('an accepted offer pays from the wallet and hangs the item over the cart', () => {
  const g = atGate(2); const h = house(g); assert.equal(h.who, 'siew');
  const r = offer(g, 'fair'); assert.equal(r.kind, 'accept'); assert.equal(g.wallet, 50 - r.price); assert.equal(g.phase, 'stack'); assert.equal(g.hand.id, 'radio'); assert.equal(g.hand.paid, r.price);
  assert.match(goalLine(g), /Wallet \$\d+ · profit target \$36/);
});
t('a cheeky offer below the floor: a frown, a counter-offer, the mood drops; two frowns shut the gate with a reason', () => {
  const g = atGate(2); offer(g, 'fair'); put(g, 2);
  noThanks(g);                       // skip Uncle Ah Hock
  const h = house(g); assert.equal(h.who, 'rosnah'); assert.equal(h.mood, 0);
  const r1 = offer(g, 'cheeky'); assert.equal(r1.kind, 'frown'); assert.equal(h.frowns, 1); assert.ok(h.counter >= h.floor); assert.match(r1.line, /\$\d+ can/);
  assert.equal(g.log.at(-1).kind, 'frown');
  const r2 = offer(g, 'cheeky'); assert.equal(r2.kind, 'shut'); assert.equal(r2.line, 'Mdm Rosnah shut the gate: two cheeky offers in a row.');
  assert.equal(g.card.kind, 'gate'); assert.match(g.card.text, /Mdm Rosnah shut the gate: two cheeky offers in a row/);
  assert.equal(g.hi, 3); assert.equal(g.phase, 'gate', 'on to the next household');
  assert.equal(g.boughtIds.length, 1);
});
t('mood drops one step per frown, and a frown then Fair still buys', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const g = atGate(2, seed); noThanks(g); const h = house(g); assert.equal(h.mood, 1);
    const r = offer(g, 'cheeky');
    if (r.kind === 'frown') { assert.equal(h.mood, 0); assert.equal(offer(g, 'fair').kind, 'accept'); }
  }
});
t('a different mix of low offers gives a different reason', () => {
  const g = atGate(2); noThanks(g); noThanks(g); const h = house(g);
  h.floor = offerPrice(ITEMS[h.item].ask, 'fair'); // pretend the floor is just Fair, so even "fair minus" frowns: use cheeky then a cheeky-ish fair
  offer(g, 'cheeky'); h.floor = 99; const r = offer(g, 'fair'); assert.equal(r.kind, 'shut'); assert.match(r.line, /two offers that were too low/);
});
t('a gate shut at the last gate is not lost under the result or the ride card', () => {
  // stage 2: the shut card, then the lorry's result card
  const g = atGate(2); offer(g, 'fair'); put(g, 2); noThanks(g); noThanks(g);
  const h = house(g); h.floor = 99; offer(g, 'cheeky'); offer(g, 'cheeky');
  assert.equal(g.card.kind, 'gate'); assert.match(g.card.text, /Mr Pillai shut the gate/); assert.ok(g.result, 'the stage is over underneath');
  dismiss(g); assert.equal(g.card, null, 'the lorry uncle buys the pile first');
  for (let i = 0; i < SALE_TICKS - 1; i++) step(g); assert.equal(g.card, null); assert.match(goalLine(g), /buying/);
  step(g); assert.equal(g.card.kind, 'result', 'then the result card, about 1.5 s later'); assert.equal(dismiss(g), false, 'the result card stays');
  // stage 3: Mdm Rosnah (grumpy) is the last gate; her shut card comes first, then the ride card, then the ride
  const r = newGame(3, { seed: 4 }); let guard = 0;
  while (r.hi < 3 && guard++ < 30) { clear(r); if (r.phase === 'gate') offer(r, 'fair'); else if (r.phase === 'stack') { r.hand.x = 0; for (let x = 0; x <= SLOTS - ITEMS[r.hand.id].w; x++) { r.hand.x = x; if (Math.abs(preview(r)) < 0.4) break; } drop(r); } }
  clear(r); assert.equal(house(r).who, 'rosnah'); offer(r, 'cheeky'); offer(r, 'cheeky');
  assert.equal(r.card.kind, 'gate'); assert.equal(r.phase, 'ready');
  dismiss(r); assert.equal(r.card.kind, 'ride'); assert.equal(r.phase, 'ready', 'the ride waits for its own card');
  const t0 = r.ride.t; step(r, 0); assert.equal(r.ride.t, t0);
  dismiss(r); assert.equal(r.card, null); assert.equal(r.phase, 'ride');
});
t('a fragile item that slides off at the last gate keeps its card before the ride card', () => {
  const g = newGame(5, { seed: 1 }); clear(g);
  g.hi = 3; g.phase = 'stack'; g.pile = [{ uid: 1, id: 'tv', x: 3, y: 0, paid: 0 }, { uid: 2, id: 'fan', x: 4, y: 2, paid: 0 }];
  g.hand = { id: 'birdcage', x: 4, paid: 24 };
  assert.equal(drop(g), 'broke'); assert.equal(g.card.kind, 'slide'); assert.match(g.card.title, /birdcage broke/);
  assert.deepEqual(g.lost, [{ id: 'birdcage', how: 'broke' }]);
  dismiss(g); assert.equal(g.card.kind, 'ride');
});
t('names read right in the cards, and the goal line explains profit', () => {
  const g = atGate(2); assert.match(goalLine(g), /profit target \$36, so far \$0 \(profit = yard pays − what you paid\)/);
  offer(g, 'fair'); assert.equal(pileProfit(g), ITEMS.radio.sell - g.spent, 'profit counts the item in Dora\'s hands at the yard price');
  assert.match(goalLine(g), /drop the radio$/);
  const r = newGame(3, { seed: 1 }); clear(r);
  const f = offer(r, 'cheeky'); if (f.kind === 'frown') assert.match(f.line, /^The Kopi Twins frown:/);
  assert.match(stageDef(2).intro, /profit = what the yard pays − what you paid/);
});
t('stage 6: Block 43 has its own neighbours and unit numbers', () => {
  const hs = stageDef(6).houses, b41 = hs.filter((h) => h.unit.startsWith('Blk 41')), b43 = hs.filter((h) => h.unit.startsWith('Blk 43'));
  for (const h of b43) assert.ok(!b41.some((o) => o.who === h.who), `${h.who} lives in one block`);
  const units = new Set(STAGE_DEFS.filter((d) => d.n < 6).flatMap((d) => d.houses.map((h) => h.unit)));
  for (const h of b43) assert.ok(![...units].includes(h.unit.replace('Blk 43 ', '')), `${h.unit} is not a Block 41 unit`);
});
t('stage 4 says "1 heavier" once', () => { const g = newGame(4); assert.equal(g.card.text.match(/1 heavier/g).length, 1); });
t('No thanks moves on without buying, and an empty wallet refuses the offer', () => {
  const g = atGate(2); assert.ok(noThanks(g)); assert.equal(g.hi, 1); assert.equal(g.log.at(-1).kind, 'noThanks'); assert.equal(g.wallet, 50);
  g.wallet = 2; assert.equal(canAfford(g, 'full'), false); assert.equal(offer(g, 'full').kind, 'broke'); assert.equal(g.hi, 1);
});
t('stage 2 ends when the lorry comes: sold where it stands, with bought, sold and profit', () => {
  const g = atGate(2);
  for (let i = 0; i < 4; i++) { clear(g); offer(g, 'fair'); clear(g); const w = ITEMS[g.hand.id].w; let best = 0, bv = 9; for (let x = 0; x <= SLOTS - w; x++) { if (!canDropAt(g, x)) continue; g.hand.x = x; const v = Math.abs(preview(g)); if (v < bv) { bv = v; best = x; } } g.hand.x = best; assert.equal(drop(g), 'placed'); }
  const r = g.result; assert.ok(r.cleared); assert.equal(r.arrived.length, 4);
  assert.equal(r.sold, r.arrived.reduce((s, id) => s + ITEMS[id].sell, 0)); assert.equal(r.profit, r.sold - r.bought); assert.equal(r.bought, 50 - (g.wallet - r.sold)); assert.equal(g.wallet, 50 + r.profit, 'the uncle pays the sale into the wallet');
  assert.ok(r.profit < r.target && r.profit > r.target - 6, `Fair everywhere comes just short: star 2 needs a cheeky win at a cheerful gate (${r.profit} vs ${r.target})`); assert.equal(r.stars, 2);
});
t('saying no thanks to everyone does not clear the haggle stage', () => {
  const g = atGate(2); for (let i = 0; i < 4; i++) noThanks(g); assert.equal(g.result.cleared, false); assert.equal(g.result.stars, 0); assert.match(g.result.reason, /Fair/);
});

// ---------------------------------------------------------------- the ride
/** buy at Fair and stack each item in its most balanced spot, then dismiss the ride card */
const toRide = (stage, seed = 1, assist = true) => {
  const g = newGame(stage, { seed, assist });
  let guard = 0;
  while (g.phase !== 'ride' && !g.result && guard++ < 50) {
    clear(g);
    if (g.phase === 'gate') offer(g, 'fair');
    else if (g.phase === 'stack') { const w = ITEMS[g.hand.id].w; let best = 0, bv = 9; for (let x = 0; x <= SLOTS - w; x++) { if (!canDropAt(g, x)) continue; g.hand.x = x; const v = Math.abs(preview(g)); if (v < bv) { bv = v; best = x; } } g.hand.x = best; drop(g); }
    else if (g.phase === 'ready') { assert.equal(g.card.kind, 'ride'); dismiss(g); }
  }
  return g;
};
t('the schedule: quiet gaps, never two warnings at once, all inside the ride', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const evs = schedule({ rng: seed * 7919 }, 2400);
    assert.ok(evs.length >= 6 && evs.length <= 12, `seed ${seed}: ${evs.length} events in 40 s`);
    assert.ok(evs[0].at > WARN.assist, 'the first warning comes after the start');
    for (let i = 1; i < evs.length; i++) assert.ok(evs[i].at - (evs[i - 1].at + evs[i - 1].dur) >= WARN.assist + 20, 'a gap longer than a warning');
    assert.ok(evs.at(-1).at + evs.at(-1).dur < 2400);
    for (const e of evs) assert.ok(Math.abs(e.dir) === 1 && e.str >= KINDS[e.kind].lo && e.str <= KINDS[e.kind].hi);
  }
});
t('the same seed rides the same road', () => {
  assert.deepEqual(toRide(3, 9).ride.evs, toRide(3, 9).ride.evs);
  assert.notDeepEqual(toRide(3, 9).ride.evs, toRide(3, 10).ride.evs);
});
t('the telegraph shows each event about 2 s ahead (earlier with assist), with direction and strength', () => {
  const g = toRide(3, 4), e = g.ride.evs[0];
  rideTo(g, e.at - WARN.assist - 1); assert.equal(telegraph(g), null);
  rideTo(g, e.at - WARN.assist); const tg = telegraph(g); assert.ok(tg && tg.e === e && tg.inT === WARN.assist && !tg.active && tg.level >= 1 && tg.level <= 3);
  const h = toRide(3, 4, false); rideTo(h, e.at - WARN.normal - 1); assert.equal(telegraph(h), null, 'without assist the warning comes later');
  rideTo(h, e.at - WARN.normal); assert.ok(telegraph(h));
  assert.ok(WARN.normal >= 100 && WARN.normal <= 130, 'about 2 s');
  rideTo(g, e.at + 2); assert.ok(telegraph(g).active);
});
t('the lean is direct: held shifts the needle at once, released straightens at once', () => {
  const g = toRide(3, 4); const b = baseTilt(g);
  step(g, -1); assert.ok(Math.abs(needle(g) - (b - LEAN)) < 1e-9, 'left at once');
  step(g, 1); assert.ok(Math.abs(needle(g) - (b + LEAN)) < 1e-9, 'right at once, no inertia');
  step(g, 0); assert.ok(Math.abs(needle(g) - b) < 1e-9, 'straight at once');
});
t('holding a lean early on a green pile never tips it (pre-holding the telegraph is safe)', () => {
  for (const assist of [true, false]) {
    const g = toRide(3, 4, assist); assert.equal(zoneOf(g, baseTilt(g)), 'green');
    assert.ok(Math.abs(baseTilt(g)) + LEAN < redAt(g), `assist ${assist}: green + full lean stays out of the red`);
  }
  // even on a lopsided pile, the lean alone stops short of the red line; the road's push still counts in full
  assert.equal(leanNeedle(0.75, 0, 1, 1), 0.98); assert.equal(leanNeedle(0.75, 0, -1, 1), 0.75 - LEAN); assert.equal(leanNeedle(0.6, 0.5, 1, 1), 1.1);
  // leaning against a push soaks it all up, however hard it pushes
  assert.ok(Math.abs(leanNeedle(0.6, 1.4, -1, 1) - 0.6) < 1e-9); assert.ok(Math.abs(leanNeedle(-0.3, -0.2, 1, 1) - (-0.5 + LEAN)) < 1e-9);
  const g = toRide(3, 4); g.pile = [P('jars', 4, 0)]; let worst = 0; for (let i = 0; i < 100; i++) { step(g, 1); worst = Math.max(worst, Math.abs(needle(g))); }
  assert.equal(g.lost.length, 0); assert.ok(worst < redAt(g));
});
t('a bump pushes the needle for a moment, smoothly up and down', () => {
  const e = { kind: 'bump', at: 100, dur: 56, dir: 1, str: 0.8 };
  assert.equal(envelope(e, 99), 0); assert.equal(envelope(e, 156), 0); assert.equal(envelope(e, 128), 1);
  assert.ok(envelope(e, 105) < envelope(e, 112)); assert.ok(envelope(e, 150) < envelope(e, 140));
});
t('a strong push with no lean drops only the top item, then a grace stops a cascade', () => {
  const g = toRide(3, 4); const n0 = g.pile.length, top = topItem(g.pile);
  const e = g.ride.evs.find((x) => x.kind === 'kerb') ?? g.ride.evs[0];
  e.str = 1.6; rideTo(g, e.at + e.dur);
  assert.equal(g.pile.length, n0 - 1, 'exactly one item fell during this push'); assert.equal(g.lost[0].id, top.id); assert.equal(g.log.find((l) => l.kind === 'fall').kind, 'fall');
  assert.ok(GRACE >= 40);
});
t('leaning against a push — even 15 ticks late — keeps everything on', () => {
  for (let seed = 1; seed <= 15; seed++) for (const assist of [true, false]) {
    const g = toRide(3, seed, assist); const n0 = g.pile.length;
    const lean = (gg) => { const r = gg.ride; for (const e of r.evs) if (r.t >= e.at + 15 && r.t < e.at + e.dur + 10) return -e.dir; return 0; };
    rideTo(g, g.ride.len + 1, lean);
    assert.equal(g.pile.length + g.lost.length, n0); assert.equal(g.lost.length, 0, `seed ${seed} assist ${assist}: nothing fell (base ${baseTilt(g).toFixed(2)})`);
    endSale(g);
    assert.ok(g.result.cleared && g.result.stars >= 2, `seed ${seed}: ${JSON.stringify(g.result)}`);
  }
});
t('riding with no lean at all loses things on the way', () => {
  let lost = 0; for (let seed = 1; seed <= 10; seed++) { const g = toRide(3, seed); rideTo(g, g.ride.len + 1); lost += g.lost.length; }
  assert.ok(lost >= 5, `no-lean rides lose items (${lost})`);
});
t('a fragile item that falls breaks; others are left behind; the result lists both', () => {
  const g = toRide(5, 2); assert.equal(topItem(g.pile).id, 'birdcage', 'the birdcage rides on top');
  const e = g.ride.evs[0]; e.str = 1.6; rideTo(g, e.at + e.dur);
  assert.deepEqual(g.lost[0], { id: 'birdcage', how: 'broke' }); assert.match(g.log.find((l) => l.kind === 'fall').text, /broke/);
  const e2 = g.ride.evs[1]; e2.str = 1.2; rideTo(g, e2.at + e2.dur); assert.equal(g.lost[1].how, 'left');
  const lostBefore = g.lost.length; rideTo(g, g.ride.len + 1, perfect); assert.equal(g.result.lost.length, lostBefore, 'leaning against the rest keeps the rest');
  assert.deepEqual(g.result.lost.slice(0, 2).map((l) => l.how), ['broke', 'left']); assert.ok(g.result.arrived.length + g.result.lost.length === 4); assert.equal(g.result.stars <= 2, true);
});
t('stage 5: the birdcage only drops on the very top', () => {
  const g = newGame(5, { seed: 1 }); clear(g);
  g.phase = 'stack'; g.pile = [P('tv', 0, 0), P('cooker', 4, 0)]; g.hand = { id: 'birdcage', x: 4, paid: 24 };
  assert.ok(mustTop('birdcage')); assert.equal(canDropAt(g, 4), false); assert.equal(canDropAt(g, 0), true);
  assert.equal(drop(g), 'notTop'); assert.equal(g.hand.id, 'birdcage'); assert.match(g.log.at(-1).text, /very top/);
  g.hand.x = 0; assert.equal(drop(g), 'placed'); assert.equal(topItem(g.pile).id, 'birdcage');
});
t('taller piles are pushed harder', () => { assert.ok(pushScale([P('cooker', 2, 0)]) < pushScale(Array.from({ length: 6 }, (_, i) => P('cooker', 2, i)))); });
t('stage 4: the shower makes paper 1 heavier partway through the ride', () => {
  const g = toRide(4, 3); assert.ok(g.ride.rain); const papers = g.pile.filter((p) => ITEMS[p.id].paper).length; assert.ok(papers > 0);
  const before = baseTilt(g); rideTo(g, g.ride.rainAt + 1, () => 0);
  assert.ok(g.ride.wet); assert.ok(g.log.some((l) => l.kind === 'rain')); assert.ok(stageDef(4).forecast);
  if (g.pile.some((p) => ITEMS[p.id].paper && p.x + ITEMS[p.id].w / 2 !== SLOTS / 2)) assert.notEqual(baseTilt(g), before);
});
t('stage 6: buy, a short ride, buy on top, then the long ride', () => {
  const g = toRide(6, 2); assert.ok(g.ride.short); assert.equal(g.hi, 2);
  rideTo(g, g.ride.len + 1, () => 0); assert.equal(g.phase, 'gate'); assert.equal(house(g).unit.startsWith('Blk 43'), true); assert.equal(g.ride, null);
  const n = g.pile.length; const h = toRideFrom(g); assert.ok(!h.ride.short); assert.ok(h.pile.length > n);
});
function toRideFrom(g) { let guard = 0; while (g.phase !== 'ride' && guard++ < 40) { clear(g); if (g.phase === 'gate') offer(g, 'fair'); else if (g.phase === 'stack') { const w = ITEMS[g.hand.id].w; let best = 0, bv = 9; for (let x = 0; x <= SLOTS - w; x++) { if (!canDropAt(g, x)) continue; g.hand.x = x; const v = Math.abs(preview(g)); if (v < bv) { bv = v; best = x; } } g.hand.x = best; drop(g); } else if (g.phase === 'ready') dismiss(g); } return g; }
t('the ride stage is not cleared when more than half the pile falls', () => {
  const g = toRide(3, 1); for (const e of g.ride.evs) e.str = 2.5; rideTo(g, g.ride.len + 1);
  assert.ok(g.lost.length > g.boughtIds.length / 2); assert.equal(g.result.cleared, false); assert.equal(g.result.stars, 0); assert.match(g.result.reason, /half/);
});
t('the ride pauses under a card and never advances after the result', () => {
  const g = toRide(3, 1); const t0 = g.ride.t; g.card = { kind: 'slide', title: '', text: '' }; step(g, 1); assert.equal(g.ride.t, t0); g.card = null;
  rideTo(g, g.ride.len + 1); const tt = g.ride.t; step(g); assert.equal(g.ride.t, tt);
});

// ---------------------------------------------------------------- leaning as told is enough
/** the told lean, held from 0.3 s (18 ticks) before each push (or from `early` ticks before) until it has passed */
const told = (early = 18) => (g) => { const r = g.ride, t1 = r.t + 1; for (const e of r.evs) if (t1 >= e.at - early && t1 < e.at + e.dur) return -e.dir; return 0; };
/** play a whole stage: buy at Fair, drop each item at a random spot the standing check accepts (the needle stays out
 *  of the red), and ride holding the told lean from `early` ticks before each push until it has passed */
const sloppy = (stage, seed, early = 18, assist = true) => {
  const g = newGame(stage, { seed, assist }); let k = seed * 7 + stage, guard = 0, pushes = 0;
  const roll = () => { k = (k * 16807) % 2147483647; return k / 2147483647; };
  while (!g.result && guard++ < 20000) {
    if (g.card) { if (g.card.kind === 'fall') break; dismiss(g); continue; }
    if (g.phase === 'gate') { offer(g, 'fair'); continue; }
    if (g.phase === 'stack') {
      const w = ITEMS[g.hand.id].w, ok = [];
      for (let x = 0; x <= SLOTS - w; x++) { if (!canDropAt(g, x)) continue; g.hand.x = x; if (zoneOf(g, preview(g)) !== 'red') ok.push(x); }
      if (ok.length) g.hand.x = ok[Math.floor(roll() * ok.length)];
      drop(g); continue;
    }
    if (g.ride.evs.some((e) => e.at === g.ride.t + 1)) pushes++;
    step(g, told(early)(g));
  }
  return { g, pushes };
};
t('holding the lean the line asks for, from 0.3 s before NOW until the push passes, never drops anything (assist on, stages 3-6)', () => {
  let rides = 0, pushes = 0;
  for (let stage = 3; stage <= 6; stage++) for (let seed = 1; seed <= 120; seed++) for (const early of [18, 0]) {
    const { g, pushes: p } = sloppy(stage, seed, early); pushes += p; rides++;
    assert.equal(g.lastFall, null, `stage ${stage} seed ${seed} (held from ${early} ticks early): ${g.lastFall?.text}`);
  }
  assert.ok(rides === 960 && pushes > 5000, `${rides} rides, ${pushes} pushes`);
});
t('the tester\'s stage 5 pile (birdcage on top) rides a strong kerb with the lean held', () => {
  const g = toRide(5, 1);
  g.pile = [P('tv', 1, 0), P('jars', 3, 0), P('fan', 4, 0), P('birdcage', 1, 2)];
  for (const dir of [-1, 1]) {
    const e = g.ride.evs.find((x) => x.at > g.ride.t + 20); Object.assign(e, { kind: 'kerb', dur: KINDS.kerb.dur, dir, str: KINDS.kerb.hi });
    rideTo(g, e.at + e.dur + 1, told());
    assert.equal(g.lost.length, 0, `kerb pushing ${dir}: ${g.lastFall?.text}`);
  }
});
t('a fall says why: not leaning, the wrong way, let go too early, or too lopsided even with the lean', () => {
  const at = (why, lean) => {
    const g = toRide(3, 4), e = g.ride.evs[0]; Object.assign(e, { kind: 'kerb', dur: KINDS.kerb.dur, str: 1.6 });
    rideTo(g, e.at + e.dur, (gg) => lean(gg, e));
    assert.equal(g.lost.length >= 1, true, why); assert.equal(g.lastFall.why, why); assert.equal(g.card?.kind ?? 'fall', 'fall');
    assert.ok(g.lastFall.text.startsWith(FALL_WHY[why]), g.lastFall.text);
    return g;
  };
  at('notLeaning', () => 0);
  at('wrongWay', (gg, e) => (gg.ride.t >= e.at ? e.dir : 0));
  at('letGo', (gg, e) => (gg.ride.t < e.at + 4 ? -e.dir : 0));
  // too lopsided: a pile pushed into the red by an overhang (as after a fall takes away its counterweight) tips with the lean held
  const g = toRide(3, 4); g.pile = [P('tv', 3, 0), P('cooker', 3, 2), P('sewing', 3, 3), P('radio', 4, 4)];
  assert.equal(zoneOf(g, baseTilt(g)), 'red');
  step(g, told()(g)); assert.equal(g.lastFall.why, 'lopsided');
  assert.equal(g.card, null, 'the card waits while the item tumbles onto the road');
  for (let i = 0; i <= SLIDE_TICKS + 1 && !g.card; i++) step(g, 0);
  assert.ok(g.card && !g.sliding, 'the fall card shows once the item has landed');
  assert.match(g.card.text, /^The pile was too lopsided even with the lean\. Overhanging items push it over/);
  assert.equal(g.card.kind, 'fall'); assert.match(g.card.title, /fell off/);
  const t0 = g.ride.t; step(g, 0); assert.equal(g.ride.t, t0, 'the ride waits while the card is up');
});
t('a drop that hangs off one side says so', () => {
  const g = newGame(1, { seed: 3 }); clear(g); g.pile = [P('cooker', 2, 0)]; g.hand = { id: 'papers', x: 2, paid: 0 };
  assert.equal(drop(g), 'placed'); assert.equal(g.log.at(-1).kind, 'overhang'); assert.match(g.log.at(-1).text, /right, so that side will push the pile/);
});
t('each new item starts centred over the cart', () => {
  for (let seed = 1; seed <= 20; seed++) { const g = newGame(1, { seed }); assert.equal(g.hand.x, Math.floor((SLOTS - ITEMS[g.hand.id].w) / 2)); }
  const g = atGate(3); offer(g, 'fair'); assert.equal(g.hand.x, Math.floor((SLOTS - ITEMS[g.hand.id].w) / 2));
});
t('the result card: "done" not "cleared", each star rule lit or not with its reason', () => {
  const g = toRide(3, 1); g.ride.evs[0].str = 2.5; rideTo(g, g.ride.len + 1, (gg) => (gg.ride.t < gg.ride.evs[0].at + 60 ? 0 : told()(gg)));
  assert.ok(g.result && g.sale > 0 && !g.card); endSale(g);
  assert.match(g.card.title, /^Stage 3 done$/); assert.equal(g.result.goals.length, 3);
  assert.deepEqual(g.result.goals.map((x) => x.met), [true, g.result.profit >= g.result.target, false]);
  assert.equal(g.result.stars, g.result.goals.filter((x) => x.met).length); assert.match(g.result.goals[2].why, /1 item fell off/);
  const last = toRide(6, 1); rideTo(last, last.ride.len + 1, told()); if (last.phase === 'gate') { toRideFrom(last); rideTo(last, last.ride.len + 1, told()); }
  endSale(last); assert.ok(last.result.cleared); assert.match(goalLine(last), /Enter to play it again/); assert.doesNotMatch(goalLine(last), /next stage/);
});

// ---------------------------------------------------------------- determinism, goal line, save
const script = (stage, seed) => {
  const g = newGame(stage, { seed }); let k = 0, guard = 0;
  while (!g.result && guard++ < 6000) {
    if (g.card) { dismiss(g); continue; }
    if (g.phase === 'gate') { const ks = ['cheeky', 'fair', 'full']; offer(g, ks[k++ % 3]); }
    else if (g.phase === 'stack') { setX(g, (k++ * 3) % SLOTS); drop(g); }
    else step(g, ((g.tick >> 6) % 3) - 1);
  }
  return JSON.stringify({ pile: g.pile, lost: g.lost, result: g.result, log: g.log, wallet: g.wallet });
};
t('the same seed always replays the same game', () => {
  for (let s = 1; s <= 6; s++) { assert.equal(script(s, 77), script(s, 77)); }
  assert.notEqual(script(3, 77), script(3, 78));
});
t('there is always a one-line goal', () => {
  for (const d of STAGE_DEFS) { const g = toRide(d.n, 1); assert.ok(goalLine(g).length > 10 && !goalLine(g).includes('\n')); assert.doesNotMatch(goalLine(g), /\b1 items\b/); }
  const one = toRide(3, 1); one.pile = one.pile.slice(0, 1); assert.match(goalLine(one), /· 1 item on$/);
  const g = newGame(1, { seed: 1 }); assert.match(goalLine(g), /^Stack all 6 on the cart — keep the needle out of the red/);
});
t('the save: stars per stage, best profit, assist and sound; junk is ignored', () => {
  assert.deepEqual(parseSave(null), freshSave()); assert.deepEqual(parseSave('nope'), freshSave()); assert.deepEqual(parseSave('{"v":0}'), freshSave());
  const g = atGate(2); for (let i = 0; i < 4; i++) noThanks(g);
  let s = record(freshSave(), g); assert.equal(s.stars[1], 0);
  const h = toRide(3, 2); rideTo(h, h.ride.len + 1, (gg) => { const r = gg.ride; for (const e of r.evs) if (r.t >= e.at && r.t < e.at + e.dur) return -e.dir; return 0; });
  s = record(s, h); assert.ok(s.stars[2] >= 2); assert.equal(s.best[2], h.result.profit);
  const back = parseSave(JSON.stringify({ ...s, assist: false, sound: false })); assert.deepEqual(back.stars, s.stars); assert.equal(back.assist, false); assert.equal(back.sound, false);
  assert.equal(parseSave(JSON.stringify({ v: 1, stars: [9, -1, 'x'] })).stars[0], 3);
});
console.log(`karung-guni: ${n} engine tests passed`);
