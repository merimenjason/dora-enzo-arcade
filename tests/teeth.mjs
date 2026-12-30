// The Road Has Teeth: the rules, without a browser. sh scripts/teeth-compile.sh && node tests/teeth.mjs
import assert from 'node:assert/strict';
import {
  CAST,
  MAIN,
  PARTS,
  RACES,
  buy,
  create,
  fitOf,
  CART,
  fitPart,
  raceOf,
  freshSave,
  easeOf,
  parseSave,
  priceOf,
  settle,
  step,
} from '../.checks/teeth-game.js';
import { bot } from '../.checks/teeth-bot.js';
import { DS } from '../.checks/teeth-road.js';
let n = 0;
const ok = (v, m) => {
    assert.ok(v, m);
    n++;
  },
  eq = (a, b, m) => {
    assert.deepEqual(a, b, m);
    n++;
  };
const go = (g, x = 0, held = false, press = false) => {
  g.ev.length = 0;
  step(g, { x, held, press });
  return g.ev;
};
const start = (i, fit, seed = 1) => {
  const g = create(seed, i, fit);
  go(g, 0, true, true);
  while (g.h > 0 || g.time < 0.6) go(g);
  return g;
};

// ---- a damaged save starts fresh, and what can be read of it is kept
for (const bad of [
  null,
  '',
  '{',
  'null',
  '7',
  '"x"',
  '[]',
  '[1,2]',
  '{"coins":"many"}',
  '{"coins":-5}',
  '{"coins":null,"own":7,"fit":{},"best":"x","ghost":[],"set":9}',
  '{"open":1e99}',
  '{"ghost":{"0":["a"]}}',
  '{"fit":["bogus","burner"]}',
]) {
  const s = parseSave(bad);
  ok(
    s.coins === 0 &&
      Array.isArray(s.fit) &&
      !s.fit.length &&
      Array.isArray(s.best) &&
      s.set.sound === true &&
      s.open >= 0 &&
      s.open <= RACES.length,
    `a bad save: ${bad}`,
  );
  create(1, Math.min(s.open, RACES.length - 1), fitOf(s));
}
{
  const s = freshSave();
  s.coins = 222;
  s.own = { burner: 2, fan: 1 };
  s.fit = ['fan', 'burner'];
  s.open = 5;
  s.best = [71.2, 0, 90];
  s.ghost = { 5: [1, 2, 3, 4] };
  s.set = { sound: false, wild: true, steer: 'sharp' };
  eq(parseSave(JSON.stringify(s)), s, 'a good save comes back whole');
  const t = parseSave(JSON.stringify({ ...s, own: { burner: 99, keel: -3, x: 1 }, fit: ['burner', 'burner', 'keel', 'fan'] }));
  eq(t.own, { burner: 2 }, 'nonsense parts are dropped');
  eq(t.fit, ['burner'], 'and come off the car');
}

// ---- the shelf
{
  const s = freshSave();
  s.coins = 60;
  ok(buy(s, 'burner') && s.coins === 0 && s.fit[0] === 'burner', 'a part is bought and goes on');
  ok(!buy(s, 'burner'), 'not without the coins');
  s.coins = 1e4;
  ok(!buy(s, 'fan') && !s.own.fan, 'a champion’s part is never sold');
  ok(priceOf(s, 'burner') === 420 && buy(s, 'burner') && s.own.burner === 2 && !buy(s, 'burner'), 'twice, and no more');
  buy(s, 'nose');
  ok(buy(s, 'tyres') && s.own.tyres === 1, 'a third part is bought');
  eq(s.fit, ['burner', 'nose'], 'but nothing comes off for it by itself');
  ok(!fitPart(s, 'tyres'), 'nor when it is put on without saying where');
  eq(s.fit, ['burner', 'nose']);
  ok(fitPart(s, 'tyres', 'burner'), 'it goes in the place the player chose');
  eq(s.fit, ['tyres', 'nose']);
  fitPart(s, 'nose');
  eq(s.fit, ['tyres']);
  eq(['fan', 'keel', 'spurs', 'bell'].map(raceOf), [3, 6, 9, 12], 'the shelf names the race a part is won in');
  fitPart(s, 'keel');
  eq(s.fit, ['tyres'], 'what you do not own does not go on');
}

// ---- what a race leaves behind
{
  const g = create(1, 11),
    s = freshSave();
  s.open = 11;
  g.won = true;
  settle(s, g);
  ok(s.open === 15 && s.ended, 'the last race opens all four by day');
}
{
  const g = create(1, 0),
    s = freshSave();
  for (let i = 0; i < 7; i++) settle(s, g);
  ok(
    easeOf(s, 0) === 7 &&
      easeOf(s, 1) === 0 &&
      create(1, 0, {}, 7).ease === 5 &&
      create(1, 0, {}, 5).rivals[0].pace < create(1, 0).rivals[0].pace,
    'losing in a row eases the others, up to a point',
  );
  g.won = true;
  settle(s, g);
  ok(easeOf(s, 0) === 0, 'and a win ends that');
}
{
  const g = create(1, 2),
    s = freshSave();
  s.open = 2;
  g.won = true;
  g.time = 90;
  g.coins = 100;
  g.trace = [1, 2];
  const r = settle(s, g);
  ok(
    r.part === 'fan' && r.opened && s.open === 3 && s.coins === 100 && s.best[2] === 90 && s.fit.includes('fan'),
    'a champion’s part, the next race, the coins, the time',
  );
  const r2 = settle(s, g);
  ok(!r2.part && !r2.opened && s.open === 3 && s.coins === 200, 'only once');
  g.won = false;
  g.time = 50;
  settle(s, g);
  ok(s.coins === 300 && s.best[2] === 90 && s.open === 3, 'losing keeps the coins and nothing else');
}
{
  const s = freshSave();
  for (let i = 0; i < RACES.length; i++) {
    const g = create(1, i);
    g.won = true;
    g.time = 100;
    settle(s, g);
  }
  ok(
    s.ended && s.open === RACES.length && PARTS.filter((p) => p.from).every((p) => s.own[p.id] === 1),
    'all four champions’ parts are won on the way',
  );
}

// ---- the roads
eq([MAIN, RACES.length], [12, 16]);
for (let i = 0; i < RACES.length; i++) {
  const g = create(1, i),
    { t } = g;
  ok(t.n < 2600 && t.len > 5000, `${i + 1} fits`);
  ok(t.tags.last && t.tags.head && t.bends.length >= 9, `${i + 1} has its bends`);
  ok([...g.b.P].every(Number.isFinite), `${i + 1} is a road`);
  for (const p of t.plates)
    ok(p.s1 < t.len - 100 && t.holes.every((h) => h.s1 < p.s1 || h.s0 > p.s1 + 40), `${i + 1}: a plate lands on road`);
  for (const r of g.race.foes) ok(CAST[r].says.pass.length && CAST[r].says.win, r);
}

// ---- the slide: a straight gives nothing, a bend fills it, held too long it costs you, let go in time it pays
{
  const g = start(1);
  let c = 0;
  go(g, 0.0001, true, true);
  while (g.time < 2 && g.S < g.t.bends[0][0] - 60) {
    go(g, 0, true);
    c = Math.max(c, g.charge);
  }
  ok(c === 0, 'no charge on a straight');
}
const slide = (fit, stop) => {
  const g = start(0, fit);
  g.S = g.t.bends[1][0] - 10;
  g.d = 0;
  g.psi = 0;
  g.c.r = 0;
  g.c.v = 0;
  const dir = g.t.bends[1][2];
  let ev = [],
    first = true;
  for (let i = 0; i < 400; i++) {
    const e = go(g, i < 14 ? dir : Math.sign(-g.d * 0.4 + (g.t.k[(g.S / DS) | 0] * 1.62 * g.c.u - g.c.r)), !stop(g), first);
    first = false;
    ev.push(...e.map((q) => q.type));
    if (ev.includes('spin') || ev.includes('letgo')) break;
  }
  return { g, ev };
};
{
  const a = slide({}, () => false);
  ok(a.ev.includes('spin') && a.g.stats.spins === 1, 'held too long, the tail steps out');
  const b = slide({ keel: 1 }, (g) => g.over > 0 && g.driftT > 3);
  ok(!b.ev.includes('spin'), 'never with Ballast’s keel');
  const s1 = slide({}, (g) => g.tier === 1).g.boost,
    s3 = slide({}, (g) => g.tier === 3).g.boost;
  ok(s3 > s1 * 2.5, `the late one is the big one ${s1} ${s3}`);
  const f = slide({ tyres: 1 }, (g) => g.tier === 3).g.driftT,
    f0 = slide({}, (g) => g.tier === 3).g.driftT;
  ok(f < f0 * 0.85, `fat tyres fill sooner ${f0} ${f}`);
  ok(slide({ burner: 1 }, (g) => g.tier === 3).g.boost > s3 * 1.3, 'the second burner lasts');
}

// ---- the glowing crest: Space throws you off it, best close to the lip, and never without a press
{
  const over = (from, press, tap = false) => {
    const g = create(3, 2),
      c = g.t.crests[0];
    Object.assign(g, { state: 'play', S: c - 90, h: 0, vh: 0, time: 9, heat: 0.4, rearing: true });
    g.b.amp = 1;
    g.c.u = 30;
    for (const r of g.rivals) r.gone = true;
    let was = false,
      top = 0,
      sprung = null,
      warned = 0;
    for (let k = 0; k < 400 && g.S < c + 120; k++) {
      const held = press && g.S > c - from && g.h < 1.5 && !sprung && !(tap && g.S > c - from + 6);
      step(g, { x: 0, press: held && !was, held });
      was = held;
      for (const e of g.ev) {
        if (e.type === 'spring') sprung = e;
        if (e.type === 'early') warned++;
      }
      g.ev.length = 0;
      if (g.S > c) top = Math.max(top, g.h);
    }
    return { sprung, top, rings: g.stats.rings, slides: g.stats.slides, warned, boost: g.boostN };
  };
  const none = over(0, false),
    clean = over(25, true),
    early = over(70, true);
  // the same all over the gold, tapped or held; before it nothing, and it says so
  for (const at of [45, 30, 14, 3, -4]) {
    ok(over(at, true).sprung && over(at, true, true).sprung, `on the gold, ${at} m before the lip`);
    ok(over(at, true).slides === 0, 'and never a slide');
  }
  for (const at of [79, 60, 48]) {
    const q = over(at, true);
    ok(!q.sprung && !q.slides && q.warned === 1, `off the gold, ${at} m before the lip: nothing at all`);
  }
  ok(!none.sprung, 'no press, no spring');
  ok(clean.sprung && !early.sprung, 'the gold springs, the planks before it do not');
  ok(clean.top > none.top + 4 && clean.rings >= 2, `and it carries you up through the rings ${none.top} ${clean.top} ${clean.rings}`);
  ok(clean.slides === 0, 'without a slide');
  for (const i of [0, 1]) ok(create(1, i).t.crests.length === 0, 'none on the first two roads, where Space only slides');
  for (let i = 2; i < RACES.length; i++) {
    const { t } = create(1, i);
    for (const c of t.crests)
      ok(!t.bends.some((e) => e[1] > c - 80 && e[0] < c + 40), 'no bend asks for a slide while a crest asks for a spring');
  }
}

// ---- the thief: what he picks up is counted, his cart holds so much, and passing him gives it all back
{
  const g = create(4, 1),
    r = g.rivals.find((q) => q.who === 'clatter');
  Object.assign(g, { state: 'play', h: 0, time: 20 });
  for (const q of g.rivals) if (q !== r) q.gone = true;
  let stolen = 0,
    loot = 0;
  for (let k = 0; k < 3000 && !loot; k++) {
    if (r.purse > 8) {
      r.s = g.S - 6;
      r.gap = -6;
    }
    const had = g.coins,
      full = r.purse;
    step(g, { x: 0, press: false, held: false });
    for (const e of g.ev) {
      if (e.type === 'steal') stolen++;
      if (e.type === 'loot') {
        loot = e.n;
        ok(e.n === full && g.coins >= had + e.n + 5 && r.purse === 0, 'passing him pays out what he had');
      }
    }
    g.ev.length = 0;
  }
  ok(stolen >= 9 && loot >= 9 && loot <= CART, `he takes buttons and gives them back ${stolen} ${loot}`);
}
// ---- the second race: whoever leads down the last straight and drives cleanly is not passed there; a crash still costs the place
{
  const end = (crash) => {
    const g = create(4, 1);
    Object.assign(g, { state: 'play', S: g.t.tags.neck[0] + 5, h: 0, vh: 0, time: 80, heat: 0.8, rearing: true });
    g.c.u = 28;
    g.rivals.forEach((r, i) => Object.assign(r, { s: g.S - 9 - i * 9, gap: -9 - i * 9, ahead: false, v: 80 }));
    for (let k = 0; k < 900 && g.state === 'play'; k++) {
      if (crash && k === 20) Object.assign(g, { spin: 0.8 }, void (g.c.u = 9));
      step(g, { x: 0, press: false, held: false });
      g.ev.length = 0;
    }
    return g;
  };
  ok(end(false).won, 'led out of the last bend, and won');
  const lost = end(true);
  ok(!lost.won && lost.behind > 0 && lost.behind < 9, `spun, and lost by ${lost.behind.toFixed(1)} s`);
}

// ---- same seed, same keys, same race; and every race can be run from end to end
for (const i of [1, 10]) {
  const run = () => {
    const g = create(5, i),
      b = bot('casual', 5);
    for (let k = 0; k < 9000 && g.state !== 'over'; k++) {
      step(g, b(g));
      g.ev.length = 0;
    }
    return [g.time, g.coins, g.place, g.S, g.stats];
  };
  eq(run(), run(), `race ${i + 1} twice`);
}
{
  const g = create(2, 11),
    b = bot('good', 2);
  let ch = 0;
  g.state = 'play';
  g.h = 1;
  g.S = g.t.tags.chase[0] + 2;
  for (const r of g.rivals) {
    r.s = g.S - 40;
    r.gap = -40;
  }
  g.b.amp = 1;
  for (let k = 0; k < 9000 && g.state !== 'over'; k++) {
    step(g, k < 900 ? { x: 0, press: false, held: false } : b(g));
    if (g.ev.some((e) => e.type === 'gulp')) ch++;
    g.ev.length = 0;
  }
  ok(ch > 0 && g.chase.tries === ch, 'she catches a sleeper');
  ok(g.state === 'over' && g.won && g.chase.done, 'and spits them out to try again, until they are through her teeth');
}
console.log(`teeth: ${n} checks passed`);
