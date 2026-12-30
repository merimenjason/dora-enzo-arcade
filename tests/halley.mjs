// Halley's Backhand: the rules. node tests/halley.mjs (npm run test:halley compiles first)
import assert from 'node:assert/strict';
import {
  BRACE,
  BURST,
  NONE,
  PLANT,
  SPLIT,
  TICK,
  W,
  D,
  asks,
  opening,
  aimSpot,
  reachOf,
  ringOf,
  rivalLaunch,
  create,
  endTime,
  gated,
  has,
  landing,
  lesson,
  limit,
  shot,
  shows,
  step,
  weakAim,
  zone,
} from '../.checks/halley-game.js';
import { LAST, LEARNT, RIVALS, SHOP } from '../.checks/halley-rivals.js';
import { AWAY, LAZY, SKILLS, bot } from '../.checks/halley-bot.js';
import {
  SAVE_KEY,
  freshSave,
  nextYear,
  parseSave,
  reached,
  settle,
  gift,
  startAt,
} from '../.checks/halley-save.js';
const test = (name, f) => {
  f();
  console.log('ok ' + name);
};
const play = (g, b, each) => {
  for (let i = 0; i < 60 * 900 && g.state !== 'over'; i++) {
    step(g, b(g));
    each?.(g);
    g.ev.length = 0;
  }
  return g;
};
const until = (g, f, inp = () => NONE, n = 60 * 60) => {
  for (let i = 0; i < n; i++) {
    if (f(g)) return true;
    g.ev.length = 0;
    step(g, inp(g));
  }
  return false;
};

test('the same seed and the same keys play the same match', () => {
  const a = play(create(5, 3), bot(5, SKILLS.casual)),
    b = play(create(5, 3), bot(5, SKILLS.casual));
  assert.deepEqual(a, b);
});
test('a copy of the state plays on by itself: the replay depends on it', () => {
  const g = create(9, 5),
    b = bot(9, SKILLS.good);
  for (let i = 0; i < 900; i++) {
    step(g, b(g));
    g.ev.length = 0;
  }
  const c = structuredClone(g),
    keys = [];
  for (let i = 0; i < 600; i++) {
    const k = b(g);
    keys.push(k);
    step(g, k);
    g.ev.length = 0;
  }
  for (const k of keys) {
    step(c, k);
    c.ev.length = 0;
  }
  assert.deepEqual(c, g);
});
test('every match ends, with enough points to somebody, and pays the loser too', () => {
  for (let w = 0; w <= LAST; w++)
    for (const n of ['slow', 'good']) {
      const g = play(create(3 + w, w), bot(3, SKILLS[n]));
      assert.equal(g.state, 'over', RIVALS[w].name);
      assert.equal(Math.max(...g.score), g.need);
      assert.ok(g.won >= 12);
      assert.equal(g.points.length, g.score[0] + g.score[1]);
    }
});
test('nobody and nothing leaves the numbers', () => {
  for (let w = 0; w <= LAST; w++)
    play(
      create(11, w, { boots: true, enzo: true, wind: true }),
      bot(2, SKILLS.casual),
      (g) => {
        for (const v of [
          g.p.x,
          g.p.z,
          g.r.x,
          g.r.z,
          g.b.x,
          g.b.y,
          g.b.z,
          g.heat,
        ])
          assert.ok(Number.isFinite(v));
        assert.ok(g.p.z >= 0.9 && Math.abs(g.p.x) <= W + 1.31);
        assert.ok(Math.abs(g.r.x) < 9);
      },
    );
});
test('standing still, or one key all day, gets nobody past the third rival', () => {
  for (const [n, L] of Object.entries(LAZY))
    for (const w of [2, 5, 8]) {
      let wins = 0;
      for (let s = 1; s <= 6; s++) {
        const g = play(create(s, w), bot(s, L));
        if (g.score[0] >= g.need) wins++;
      }
      assert.ok(wins <= 3, `${n} won ${wins} of 6 against ${RIVALS[w].name}`);
    }
});
test('a point can be lost and won in at least eight ways', () => {
  const how = new Set();
  for (let w = 0; w <= LAST; w++)
    for (let s = 1; s < 10; s++)
      for (const p of play(
        create(s, w, w === LAST ? { boots: true, pan: true } : {}),
        bot(s, SKILLS[w === LAST ? 'good' : w < 3 ? 'person' : 'casual']),
      ).points)
        how.add(p.how);
  for (const k of [
    'squash',
    'drag',
    'fence',
    'bury',
    'pass',
    'skid',
    'burst',
    'sky',
    'home',
    'out',
    'hole',
  ])
    assert.ok(how.has(k), 'never seen: ' + k);
});
test('the first high ball comes inside 25 seconds of the first match', () => {
  for (let s = 1; s < 25; s++) {
    const g = play(create(s, 0), bot(s, SKILLS.casual));
    assert.ok(
      g.stats.firstHigh > 0 && g.stats.firstHigh < 25,
      String(g.stats.firstHigh),
    );
  }
});
test('a high ball smashed is quicker than one played, and a low one smashed goes up', () => {
  const g = create(4, 0),
    b = bot(4, SKILLS.good);
  assert.ok(
    until(
      g,
      (q) => q.b.f?.by === 1 && q.b.f.high,
      (q) => b(q),
    ),
  );
  const T = {};
  for (const hit of [true, false]) {
    const c = structuredClone(g);
    c.p.x = c.b.f.x1;
    c.p.z = c.b.f.z1;
    if (hit) step(c, { ...NONE, hit: true });
    until(c, (q) => q.b.f?.by === 0);
    T[hit] = c.b.f;
  }
  assert.equal(T.true.kind, 'smash');
  assert.ok(T.true.T < T.false.T * 0.7);
  const l = create(4, 1);
  assert.ok(
    until(
      l,
      (q) => q.b.f?.by === 1 && !q.b.f.high,
      (q) => ({ ...NONE, hit: q.state === 'serve' }),
    ),
  );
  l.p.x = l.b.f.x1;
  l.p.z = l.b.f.z1;
  step(l, { ...NONE, hit: true });
  until(l, (q) => q.b.f?.by === 0);
  assert.equal(l.b.f.kind, 'flub');
  assert.ok(l.b.f.high);
});
test('a dive reaches what running cannot', () => {
  const g = create(4, 1);
  until(
    g,
    (q) => q.b.f?.by === 1,
    (q) => ({ ...NONE, hit: q.state === 'serve' }),
  );
  const f = g.b.f;
  g.p.x = Math.max(-W, f.x1 - 3.1);
  if (Math.abs(g.p.x - f.x1) < 2) g.p.x = f.x1 + 3.1;
  g.p.z = f.z1;
  until(g, (q) => q.b.f.T - q.b.f.t < 0.2);
  const c = structuredClone(g);
  step(g, { ...NONE, hit: true });
  assert.equal(g.p.st, 'dive');
  until(g, (q) => !q.b.f || q.b.f.by === 0 || q.state !== 'rally');
  assert.equal(g.state, 'rally');
  until(c, (q) => q.state !== 'rally');
  assert.equal(c.state, 'boom');
});
test('a heavy one is held by a late press only', () => {
  const res = {};
  for (const [name, left] of [
    ['late', BRACE * 0.5],
    ['soon', BRACE + 0.3],
    ['never', -1],
  ]) {
    const g = create(2, LAST);
    until(
      g,
      (q) => q.b.f?.by === 1,
      (q) => ({ ...NONE, hit: q.state === 'serve' }),
    );
    const f = g.b.f;
    Object.assign(f, {
      kind: 'backhand',
      T: 1.2,
      bend: 0,
      high: false,
      out: false,
      dark: false,
    });
    g.p.x = f.x1;
    g.p.z = f.z1;
    let pressed = false;
    until(
      g,
      (q) => q.b.f?.by === 0 || q.state !== 'rally',
      (q) => {
        const h = !pressed && q.b.f && q.b.f.T - q.b.f.t <= left;
        if (h) pressed = true;
        return { ...NONE, hit: !!h };
      },
    );
    res[name] = g.state;
  }
  assert.deepEqual(res, { late: 'rally', soon: 'boom', never: 'boom' });
});
test('Halley only falls to three returned backhands', () => {
  let n = 0;
  for (let s = 1; s < 12; s++) {
    const g = play(
      create(s, LAST, Object.fromEntries(SHOP.map((i) => [i.id, true]))),
      bot(s, SKILLS.good),
    );
    if (g.score[0] >= g.need) {
      n++;
      assert.equal(g.points.at(-1).how, 'home');
    }
  }
  assert.ok(n > 5);
});
test('each match lost to him helps, the second more than the first, and each takes a shield off the board', () => {
  const pace = (lost) => {
    // the first serve he hits: the same place, the same heat, so any difference is the help
    const g = create(7, 6, {}, lost);
    until(
      g,
      (q) => q.b.f?.by === 1,
      (q) => ({ ...NONE, hit: q.state === 'serve' }),
    );
    return g.b.f.T;
  };
  assert.deepEqual(
    [0, 1, 2, 3, 4].map((l) => [
      create(7, 6, {}, l).show,
      create(7, 6, {}, l).ease,
    ]),
    [
      [0, 0],
      [1, 0],
      [2, 1],
      [2, 2],
      [2, 3],
    ],
  );
  // after one it heats a little less, which is all that shows in the first flight
  assert.ok(Math.abs(pace(1) / pace(0) - 1) < 0.03);
  assert.ok(pace(2) > pace(0) * 1.1);
  assert.ok(pace(3) > pace(2));
  assert.equal(create(7, 6, {}, 50).ease, 8);
  // the shields of the last serves of a match
  const shields = [0, 1, 2].map((lost) => {
    let most = 0;
    for (let s = 1; s < 5; s++)
      play(create(s, 6, {}, lost), bot(s, SKILLS.casual), (g) => {
        most = Math.max(most, g.guts0);
      });
    return most;
  });
  assert.deepEqual(shields, [2, 1, 0]);
});
test('no habit is shown with less than half a second to see it in before her feet set', () => {
  const showing = (g) => {
    const r = g.r;
    if (has(g, 'gap')) return r.split >= SPLIT;
    if (has(g, 'dents')) return !!g.dents[0];
    if (has(g, 'spin')) return !!r.lean;
    if (has(g, 'orbit')) return !!r.sweep;
    if (has(g, 'dark')) return !!r.ghost;
    return has(g, 'guess') && !!r.guess;
  };
  const told = new Set();
  for (const year of [1, 2])
    for (const w of [1, 2, 3, 4, 5, 7, 8]) {
      const g = create(4, w, {}, 0, year);
      let since = null,
        done = -1,
        n = 0;
      play(g, bot(4, SKILLS.good), (q) => {
        for (const e of q.ev) if (e.type === 'tell') told.add(e.trick);
        since = showing(q) ? (since ?? q.real) : null;
        const f = q.b.f;
        if (
          f?.by === 1 &&
          !f.high &&
          f.T - f.t < PLANT &&
          f.at !== done &&
          q.state === 'rally'
        ) {
          done = f.at;
          if (since === null || !gated(q)) return;
          n++;
          assert.ok(
            q.real - since >= 0.5,
            `${w + 1}, year ${year}: ${(q.real - since).toFixed(2)} s`,
          );
        }
      });
      if (gated(g)) assert.ok(n > 4, `${w + 1}, year ${year}: ${n} shown`);
    }
  assert.deepEqual([...told].sort(), [
    'dark',
    'dents',
    'gap',
    'guess',
    'orbit',
    'spin',
  ]);
});
test('in the second year everybody has two habits, and caught at one he goes over to the other', () => {
  for (let w = 0; w <= LAST; w++) {
    const g = create(3, w, {}, 0, 2),
      seen = new Set();
    let flips = 0;
    assert.ok(g.pool.includes(LEARNT[RIVALS[w].id]));
    assert.equal(create(3, w).pool.length, RIVALS[w].id === 'gulp2' ? 4 : 0);
    play(g, bot(3, SKILLS.good), (q) => {
      if (q.trick) seen.add(q.trick);
      for (const e of q.ev) if (e.type === 'trick' && q.hits > 2) flips++;
    });
    assert.ok(seen.size >= 2 && flips > 0, `${w + 1}: ${[...seen]}, ${flips}`);
  }
});
test('the row begins again after Halley, with a streak to keep', () => {
  const s = freshSave();
  nextYear(s);
  assert.equal(s.year, 1);
  s.beaten = LAST;
  s.kit.boots = true;
  settle(s, LAST, true, 100, 9);
  assert.ok(s.done && s.streak === 0);
  nextYear(s);
  assert.deepEqual([s.year, s.beaten, reached(s)], [2, 0, LAST + 1]);
  settle(s, 0, true, 10, 9);
  settle(s, 1, true, 10, 9);
  settle(s, 0, true, 10, 9); // an old one again does not count
  assert.deepEqual([s.streak, s.top], [2, 2]);
  assert.deepEqual(parseSave(JSON.stringify(s)), s);
  settle(s, 2, false, 10, 9);
  assert.deepEqual([s.streak, s.top, s.beaten], [0, 2, 2]);
});
test('the open shot is always one that can be aimed', () => {
  for (let w = 0; w <= LAST; w++)
    play(create(8, w), bot(8, SKILLS.casual), (g) => {
      const a = weakAim(g);
      assert.ok([-1, 0, 1].includes(a.x) && [-1, 0, 1].includes(a.z));
      if (g.b.f) assert.ok(Number.isFinite(landing(g.b.f).x));
    });
});
test('the wait after a point is under two seconds', () => {
  const g = play(create(3, 0), bot(3, SKILLS.casual));
  assert.ok(endTime(g) < 2);
  assert.equal(TICK, 1 / 60);
});
test('a rival of the later matches gets to anything that does not use his trick', () => {
  for (const w of [2, 3, 4, 5, 6, 7, 8]) {
    let opened = 0,
      free = 0;
    for (let s = 1; s <= 3; s++) {
      const g = create(s, w),
        b = bot(s, AWAY);
      for (let i = 0; i < 60 * 600 && g.state !== 'over'; i++) {
        step(g, b(g));
        for (const e of g.ev)
          if (e.type === 'high' && e.how !== 'mate' && e.who !== 0) {
            if (g.open) opened++;
            else free++;
          }
        g.ev.length = 0;
      }
    }
    assert.equal(
      free,
      0,
      `${w + 1}: ${free} openings came for nothing, ${opened} were earned`,
    );
  }
});
test('the boots throw her up from every dive and she aims it; the pan drives and the heron calls once a point', () => {
  let springs = 0,
    drives = 0,
    calls = 0,
    aimed = 0;
  for (let s = 1; s <= 8; s++) {
    const g = create(s, 5, { boots: true, pan: true, eye: true }),
      b = bot(s, SKILLS.casual);
    let d = 0,
      c = 0,
      point = 0,
      sprung = null;
    for (let i = 0; i < 60 * 600 && g.state !== 'over'; i++) {
      const k = b(g);
      step(g, k);
      if (g.points.length !== point) {
        point = g.points.length;
        d = c = 0;
      }
      for (const e of g.ev) {
        if (e.type === 'spring') {
          springs++;
          sprung = true;
        }
        if (e.type === 'hit' && e.who === 0 && sprung) {
          sprung = null;
          assert.notEqual(e.kind, 'dig');
          if (e.a?.x && Math.sign(g.b.f.x1) === e.a.x) aimed++;
        }
        if (e.type === 'touch' && e.how === 'drive') {
          drives++;
          assert.ok(++d <= 1);
        }
        if (e.type === 'heron') {
          calls++;
          assert.ok(++c <= 1 && shows(g));
        }
      }
      g.ev.length = 0;
    }
  }
  assert.ok(
    springs > 3 && aimed > 2 && drives > 3 && calls > 3,
    `${springs} springs, ${aimed} aimed, ${drives} drives, ${calls} calls`,
  );
});
const toRing = (g, away = 1.7, dir = [1, 0]) => {
  // a plain one on its way to her, and she is `away` from its ring
  assert.ok(
    until(
      g,
      (q) => q.b.f?.by === 1 && !q.b.f.high && !q.b.f.out,
      (q) => ({ ...NONE, hit: q.state === 'serve' }),
    ),
  );
  const f = g.b.f;
  Object.assign(f, { x1: 0, z1: 5, bend: 0, T: 1.2, t: 0, kind: 'plain' });
  g.p.x = f.x1 - dir[0] * away;
  g.p.z = f.z1 - dir[1] * away;
};
/** somebody who runs to the ring and does nothing else */
const runs = (g) => {
  const f = g.b.f;
  if (f?.by !== 1 || g.p.set || g.state !== 'rally') return NONE;
  const q = landing(f),
    x = q.x - g.p.x,
    z = q.z - g.p.z;
  return { ...NONE, l: x < -0.2, r: x > 0.2, u: z < -0.2, d: z > 0.2 };
};
test('near the ring she takes the last steps, and no arrow walks her out of it', () => {
  for (const w of [0, 4, 8])
    for (const [k, x, z] of [
      ['l', -1, 0],
      ['r', 1, 0],
      ['u', 0, -1],
      ['d', 0, 1],
    ])
      for (const from of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const g = create(6, w, {}, 0, 1),
          key = { ...NONE, [k]: true };
        toRing(g, 1.7, from);
        g.b.f.dark = false;
        const h = g.hits;
        until(
          g,
          (q) => q.b.hold?.who === 0 || q.state !== 'rally',
          () => key,
          120,
        );
        assert.equal(
          g.state,
          'rally',
          `${w} ${k}: a held arrow lost the point`,
        );
        assert.ok(g.b.hold?.who === 0 && g.hits === h + 1);
        const m = shot(g, key);
        until(
          g,
          (q) => q.b.f?.by === 0 || q.state !== 'rally',
          () => key,
          120,
        );
        const f = g.b.f;
        assert.ok(f, 'it went over');
        assert.deepEqual([f.ax, f.az], [x, z], 'and where the arrow says');
        // the mark on his side told the truth, give or take a hand's breadth
        assert.ok(
          Math.hypot(f.x1 - m.x, f.z1 - m.z) < 0.35,
          `mark ${m.x},${m.z} hit ${f.x1},${f.z1}`,
        );
      }
});
test('with nothing held the shot goes to the middle; a late arrival is a plain return', () => {
  const g = create(6, 2);
  toRing(g, 1.5);
  until(g, (q) => q.b.f?.by === 0);
  assert.deepEqual([g.b.f.ax, g.b.f.az], [0, 0]);
  const l = create(6, 2);
  toRing(l, 4.6);
  Object.assign(l.b.f, { T: 0.56 });
  until(
    l,
    (q) => q.b.f?.by === 0 || q.state !== 'rally',
    () => ({ ...NONE, r: true }),
  );
  assert.equal(l.state, 'rally');
});
test('called for a smash, or thrown into a dive, she goes to the comet whatever is held', () => {
  const g = create(6, 2);
  toRing(g, 3);
  g.b.f.high = true;
  g.b.f.T = 1.8;
  const key = { ...NONE, l: true };
  step(g, { ...key, hit: true });
  until(
    g,
    (q) => q.b.hold?.who === 0 || q.state !== 'rally',
    () => key,
  );
  assert.ok(g.b.hold?.sm && g.b.hold.high);
  const d = create(6, 2);
  toRing(d, 3.1);
  d.b.f.t = d.b.f.T - 0.2;
  step(d, { ...key, hit: true });
  assert.equal(d.p.st, 'dive');
  assert.ok(d.p.dx > 0.99);
});
test('an arrow held through the hit does not walk her off the middle, until a new comet comes', () => {
  const g = create(6, 2),
    key = { ...NONE, d: true };
  toRing(g, 1);
  until(
    g,
    (q) => q.b.f?.by === 0,
    () => key,
  );
  g.p.kz = 0;
  const z = g.p.z;
  for (let i = 0; i < 20; i++) step(g, key);
  assert.ok(g.p.z - z < 0.3, `${g.p.z - z}`);
  assert.ok(g.p.mute.d);
  until(
    g,
    (q) => q.b.f?.by === 1 || q.state !== 'rally',
    () => key,
  );
  assert.ok(!g.p.mute.d);
});
test('in the first match a miss costs nothing until she has won a point', () => {
  const g = create(5, 0);
  let again = 0;
  for (let i = 0; i < 60 * 40; i++) {
    // she serves, and then stands in the corner
    step(g, { ...NONE, hit: g.state === 'serve', l: true, d: true });
    for (const e of g.ev) if (e.type === 'again') again++;
    g.ev.length = 0;
  }
  assert.deepEqual(g.score, [0, 0]);
  assert.ok(again > 0);
  g.score[0] = 1;
  assert.ok(!lesson(g));
  until(
    g,
    (q) => q.score[1] > 0,
    (q) => ({
      ...NONE,
      hit: q.state === 'serve',
      l: true,
      d: true,
    }),
  );
  assert.equal(g.score[1], 1);
  assert.ok(!lesson(create(5, 1)) && !lesson(create(5, 0, {}, 0, 2)));
});
test('where it is taught, a short one makes him flop every time he is not at the net on purpose', () => {
  let n = 0;
  for (let s = 1; s <= 20; s++) {
    const g = create(s, 0),
      b = bot(s, SKILLS.casual);
    let ask = false;
    for (let i = 0; i < 60 * 200 && g.state !== 'over'; i++) {
      const wary = g.r.wary > 0 || g.r.st !== 'run';
      step(g, b(g));
      for (const e of g.ev)
        if (e.type === 'hit' && e.who === 0)
          ask = !wary && e.a?.z > 0 && g.b.f?.kind === 'plain';
        else if (ask && e.type === 'touch' && e.who === 1) {
          assert.equal(e.how, 'flop', `seed ${s}`);
          ask = false;
          n++;
        }
      g.ev.length = 0;
    }
  }
  assert.ok(n > 40, String(n));
});
test('a flop leaves him open: the smash after it always wins', () => {
  let n = 0;
  for (let s = 1; s <= 30; s++) {
    const g = create(s, 0);
    // deep into the match, when he has saves to spend on anything else
    g.score = [4, 4];
    g.guts = 3;
    const b = bot(s, SKILLS.good);
    if (
      !until(
        g,
        (q) => q.b.f?.by === 1 && q.b.f.high && q.flops > 0,
        (q) => b(q),
        60 * 20,
      )
    )
      continue;
    n++;
    const key = { ...NONE, [s % 2 ? 'l' : 'r']: true };
    g.p.x = g.b.f.x1 * 0.5;
    g.p.z = g.b.f.z1;
    step(g, { ...key, hit: true });
    until(
      g,
      (q) => q.state !== 'rally',
      () => key,
      60 * 4,
    );
    assert.equal(g.state, 'boom', `seed ${s}`);
    assert.equal(g.loser, 1);
  }
  assert.ok(n > 10, String(n));
});
test('a last-ditch save costs him the point after all: what comes back is slow, high and near her', () => {
  const n = [0, 0];
  for (const w of [1, 2, 3, 4, 5, 6, 7, 8])
    for (let s = 1; s <= 8; s++) {
      const g = create(s, w, s % 3 ? {} : { wind: true, furnace: true }),
        b = bot(s, SKILLS.good);
      g.score = [4, 3];
      if (
        !until(
          g,
          (q) => {
            // half of them close to bursting
            if (s % 2 && q.b.f?.kind === 'smash' && q.b.f.by === 0)
              q.heat = Math.max(q.heat, BURST - 0.6);
            return q.ev.some((e) => e.type === 'guts');
          },
          (q) => b(q),
          60 * 120,
        )
      )
        continue;
      assert.ok(g.ev.find((e) => e.type === 'guts').n < g.guts0);
      assert.ok(until(g, (q) => q.b.f?.by === 1 || q.state !== 'rally'));
      assert.equal(g.state, 'rally');
      const f = g.b.f;
      assert.ok(f.high && f.T > 1.1, `${f.T}`);
      assert.ok(
        Math.hypot(landing(f).x - g.p.x, landing(f).z - g.p.z) < 6.6 * f.T,
      );
      // whoever only stands there gets it as well, and nobody loses the point by the save alone
      n[0]++;
      const key = { ...NONE, [s % 2 ? 'l' : 'r']: true };
      for (let i = 0; i < 24; i++) step(g, NONE);
      step(g, { ...NONE, hit: true });
      until(
        g,
        (q) => q.state !== 'rally' || q.b.f?.by === 0,
        () => key,
        60 * 6,
      );
      until(g, (q) => q.state !== 'rally' || q.b.f?.by === 1);
      assert.equal(g.state, 'boom', `${RIVALS[w].name}, seed ${s}`);
      assert.equal(g.loser, 1, `${RIVALS[w].name}, seed ${s}`);
      n[1]++;
    }
  assert.ok(n[1] > 12, n.join());
});
test('a smash that comes back always says why', () => {
  let n = 0;
  for (const w of [1, 3, 5, 8])
    for (let s = 1; s <= 4; s++) {
      const g = create(s, w),
        b = bot(s, SKILLS.casual);
      let smashed = false,
        said = false;
      for (let i = 0; i < 60 * 200 && g.state !== 'over'; i++) {
        step(g, b(g));
        for (const e of g.ev) {
          if (e.type === 'hit' && e.who === 0) smashed = e.kind === 'smash';
          // one he only seems to hold is no smash that came back
          if (e.type === 'boom') assert.ok(e.side === 0 || !said);
          said = e.type === 'why' || (said && e.type !== 'hit');
          if (e.type === 'why') {
            n++;
            assert.ok(['at', 'soft', 'never'].includes(e.how));
          }
          if (e.type === 'guts' || e.type === 'why') smashed = false;
        }
        assert.ok(!(smashed && g.b.f?.by === 1 && g.b.f.t > 0.1));
        g.ev.length = 0;
      }
    }
  assert.ok(n > 5, String(n));
});
test('the aim mark stays where it was put; Up brings it back', () => {
  for (const [keys, x, z] of [
    [['l'], -1, 0],
    [['r'], 1, 0],
    [['d'], 0, 1],
    [['l', 'd'], -1, 1],
    [['l', 'r'], 1, 0],
    [['r', 'u'], 0, -1],
    [['d', 'u'], 0, -1],
  ]) {
    const g = create(6, 2);
    toRing(g, 1);
    until(g, (q) => q.p.set);
    // each one tapped, and let go
    for (const k of keys)
      for (let i = 0; i < 9; i++)
        step(g, i < 4 ? { ...NONE, [k]: true } : NONE);
    const m = shot(g, NONE);
    until(g, (q) => q.b.f?.by === 0 || q.state !== 'rally');
    assert.deepEqual([g.b.f?.ax, g.b.f?.az], [x, z], keys.join());
    assert.ok(Math.hypot(g.b.f.x1 - m.x, g.b.f.z1 - m.z) < 0.35);
  }
});
test('near the ring a press that leads away from it is an aim, however early', () => {
  for (const far of [1.2, 2.2, 3])
    for (const [from, k, x] of [
      [[-1, 0], 'r', 1],
      [[1, 0], 'l', -1],
    ]) {
      const g = create(6, 2);
      toRing(g, far, from);
      g.b.f.T = 1.7;
      for (let i = 0; i < 20; i++) step(g, { ...NONE, [k]: true });
      until(g, (q) => q.b.f?.by === 0 || q.state !== 'rally');
      assert.equal(g.state, 'rally', `${far} ${k}`);
      assert.equal(g.b.f.ax, x);
    }
});
test('whoever touches the ring hits it', () => {
  for (const a of [0, 1, 2, 3, 4, 5]) {
    const g = create(6, 2);
    toRing(g, 1.3, [Math.cos(a), Math.sin(a)]);
    g.b.f.t = g.b.f.T - 0.03;
    until(g, (q) => q.b.f?.by === 0 || q.state !== 'rally');
    assert.equal(g.state, 'rally', String(a));
  }
});
test('what only a dive reaches is known at his hit, with time for a person, and no arrow spoils it', () => {
  let n = 0;
  for (const w of [1, 3, 5, 6, 7, 8])
    for (let s = 1; s <= 5; s++) {
      const g = create(s, w),
        b = bot(s, SKILLS.person);
      g.teach = 0;
      for (let i = 0; i < 60 * 150 && g.state !== 'over'; i++) {
        step(g, b(g));
        const f = g.b.f,
          told = g.ev.some((e) => e.type === 'far');
        g.ev.length = 0;
        if (!told || f?.by !== 1 || f.t > 0.05) continue;
        assert.ok(f.far && f.T - f.t >= 0.7, `${f.T - f.t}`);
        for (const k of ['l', 'r', 'u', 'd']) {
          const c = structuredClone(g);
          for (let j = 0; j < 24; j++) step(c, NONE);
          step(c, { ...NONE, hit: true });
          until(
            c,
            (q) => q.b.f?.by === 0 || q.state !== 'rally',
            () => ({ ...NONE, [k]: true }),
            60 * 4,
          );
          assert.equal(c.state, 'rally', `${RIVALS[w].name} ${s} ${k}`);
        }
        n++;
      }
    }
  assert.ok(n > 10, String(n));
});
test('the first dive is taught without a punishment', () => {
  let n = 0;
  for (let s = 1; s <= 12; s++) {
    const g = create(s, 1),
      b = bot(s, SKILLS.casual);
    if (
      !until(
        g,
        (q) => q.b.f?.teach && q.b.f.by === 1,
        (q) => b(q),
        60 * 90,
      )
    )
      continue;
    n++;
    const lost = g.score[1],
      c = structuredClone(g);
    // she never presses Space
    until(c, (q) => !q.b.f?.teach);
    for (let i = 0; i < 30; i++) step(c, NONE);
    assert.equal(c.score[1], lost);
    step(g, { ...NONE, hit: true });
    until(g, (q) => q.b.f?.by === 0 || q.state !== 'rally');
    assert.equal(g.state, 'rally');
  }
  assert.ok(n > 6, String(n));
});
test("the mark snaps to Quarry's loose slab, and that shot hits it", () => {
  let n = 0;
  for (let s = 1; s <= 12; s++) {
    const g = create(s, 2),
      b = bot(s, SKILLS.good);
    if (
      !until(
        g,
        (q) => q.dents[0] && q.p.set && q.b.f?.by === 1 && !q.b.f.high,
        (q) => b(q),
        60 * 60,
      )
    )
      continue;
    const q = g.dents[0],
      a = zone(q.x, q.z);
    g.p.aim = a;
    const m = shot(g, NONE);
    if (!m.slab) continue;
    assert.ok(Math.hypot(m.x - q.x, m.z - q.z) < 0.01);
    n++;
    assert.ok(
      until(
        g,
        (v) => v.ev.some((e) => e.type === 'kick'),
        () => NONE,
        60 * 3,
      ),
      `seed ${s}`,
    );
  }
  assert.ok(n > 5, String(n));
});
test('winning pays clearly more than losing ever does', () => {
  for (let w = 0; w < 9; w++) {
    let worst = 1e9,
      best = 0;
    for (let s = 1; s <= 6; s++)
      for (const k of [SKILLS.good, SKILLS.casual, SKILLS.slow, LAZY]) {
        const g = play(create(s, w), bot(s, k));
        if (g.score[0] > g.score[1]) worst = Math.min(worst, g.won);
        else best = Math.max(best, g.won);
      }
    assert.ok(
      worst >= best * 1.4,
      `${RIVALS[w].name}: ${worst} against ${best}`,
    );
  }
});
test('from the third match on: whoever has used his habit wins with the next smash, wherever it goes. Only a shield on the board stops it', () => {
  for (let w = 2; w <= LAST; w++) {
    let won = 0,
      saved = 0;
    for (const n of ['person', 'slow', 'good'])
      for (let s = 1; s <= 9; s++) {
        const g = create(s * 7 + 1, w, { boots: true, pan: true }),
          b = bot(s, SKILLS[n]);
        let smash = false,
          shields = 0;
        for (let i = 0; i < 60 * 900 && g.state !== 'over'; i++) {
          const had = g.guts;
          step(g, b(g));
          for (const e of g.ev) {
            if (smash && e.type === 'guts') {
              assert.ok(shields > 0);
              saved++;
              smash = false;
            }
            if (smash && e.type === 'touch' && e.who === 1)
              assert.fail(`${RIVALS[w].name} got a smash back: ${n} ${s}`);
            if (e.type === 'boom') {
              if (smash) {
                assert.equal(e.side, 1, `${RIVALS[w].name} ${e.how}`);
                won++;
              }
              smash = false;
            }
            if (e.type === 'hit' && e.kind === 'smash') {
              smash = g.state === 'rally';
              shields = had;
              if (smash) assert.ok(g.r.out && g.r.st === 'down');
            }
          }
          g.ev.length = 0;
        }
      }
    assert.ok(won > 20, `${RIVALS[w].name} ${won} ${saved}`);
  }
});
test('he does not get up while the high one is still in the air, and a soft one gives him the time to', () => {
  const g = create(4, 3);
  g.score = [1, 0];
  toRing(g, 1);
  g.r.split = 1;
  until(
    g,
    (q) => q.b.f?.kind === 'lob' || q.state !== 'rally',
    () => NONE,
  );
  assert.equal(g.b.f?.kind, 'lob', 'down the gap in the middle');
  until(g, (q) => q.b.f?.by === 0, runs);
  assert.ok(g.r.out && g.r.st === 'down');
  let soft = false;
  until(
    g,
    (q) =>
      (soft ||= q.ev.some((e) => e.type === 'why' && e.how === 'soft')) ||
      q.state !== 'rally',
    runs,
  );
  assert.ok(soft);
  assert.equal(g.r.out, false);
});
test('never a dive after a dive, nor straight after a smash that came back', () => {
  let dives = 0;
  for (let w = 0; w <= LAST; w++)
    for (const n of ['person', 'casual'])
      for (let s = 1; s <= 5; s++) {
        let rest = false;
        play(
          create(s * 3 + 1, w, { boots: s % 2 > 0 }),
          bot(s, SKILLS[n]),
          (g) => {
            for (const e of g.ev) {
              if (e.type === 'touch' && e.who === 0)
                rest = g.p.st === 'hit' && g.rest;
              if (e.type === 'dive') dives++;
              if (e.type === 'touch' && e.who === 1 && e.sm) rest = true;
              if (e.type === 'far' && rest)
                assert.fail(`${RIVALS[w].name}: ${n} ${s}`);
              if (e.type === 'boom') rest = false;
            }
          },
        );
      }
  assert.ok(dives > 20, String(dives));
});
test('a comet too hot to hold goes off when she misses it, and never while she can still hit it', () => {
  const g = create(6, 4);
  g.score = [1, 0];
  toRing(g, 1);
  g.heat = BURST + 1;
  assert.equal(limit(g), 1);
  until(g, (q) => q.b.f?.by === 0);
  let back = 0;
  until(
    g,
    (q) =>
      q.state !== 'rally' ||
      (back += +(q.b.f?.by === 0 && q.b.f.t < TICK * 1.5)) > 1,
    runs,
  );
  assert.ok(back > 1 && g.state === 'rally', 'hit back once more');
  until(g, (q) => q.state !== 'rally');
  assert.equal(g.how, 'burst');
  assert.equal(g.loser, 0);
});
test('the big pan breaks a shield, or throws him back; the furnace burns through', () => {
  const seen = { crack: 0, thrown: 0, burn: 0 };
  for (let w = 3; w <= LAST; w++)
    for (let s = 1; s <= 6; s++)
      play(
        create(s, w, { pan: true, furnace: true }),
        bot(s, SKILLS.casual),
        (g) => {
          for (const e of g.ev) if (e.type in seen) seen[e.type]++;
        },
      );
  for (const k in seen) assert.ok(seen[k] > 2, `${k} ${seen[k]}`);
});
test('while the gap between the twins is open the comet is for her, and his own hits close nothing and open nothing', () => {
  let his = 0;
  for (let s = 1; s <= 10; s++) {
    const g = create(s, 3),
      b = bot(s, SKILLS.casual);
    for (let i = 0; i < 60 * 400 && g.state !== 'over'; i++) {
      const n = g.xs.length,
        open = g.r.split;
      step(g, b(g));
      for (const e of g.ev) {
        if (e.type === 'hit' && e.kind === 'mate') {
          his++;
          assert.equal(g.xs.length, n);
        }
        if (e.type === 'hit' && e.who === 1 && g.b.f?.mate)
          assert.ok(open < SPLIT + 0.1, String(open));
      }
      g.ev.length = 0;
    }
  }
  assert.ok(his > 20);
});
test('the first heavy one is a lesson: it waits, and costs nothing', () => {
  let n = 0;
  for (let s = 1; s <= 12; s++) {
    const g = create(s, 2),
      b = bot(s, { ...SKILLS.casual, brace: 0 });
    until(g, (q) => q.b.f?.kind === 'heavy' || q.state === 'over', b, 60 * 400);
    if (g.state === 'over') continue;
    assert.ok(g.b.f.teach, JSON.stringify([s, g.teach, g.b.f, g.score]));
    let touch = null;
    until(
      g,
      (q) =>
        (touch = q.ev.find((e) => e.type === 'touch' && e.who === 0)) ||
        q.state !== 'rally',
      (q) => ({ ...b(q), hit: false }),
    );
    if (!touch) continue;
    n++;
    assert.notEqual(touch.how, 'heavy');
  }
  assert.ok(n > 2, String(n));
});
test('an aim tapped too early is kept until she has the comet', () => {
  const g = create(3, 1);
  g.score = [1, 0];
  toRing(g, 1);
  g.p.set = false;
  g.p.x = g.b.f.x1 - 4;
  g.p.z = g.b.f.z1;
  const at = g.tick;
  until(
    g,
    (q) => q.b.f?.by === 0,
    (q) => ({ ...runs(q), u: q.tick - at < 4 }),
  );
  assert.equal(g.b.f.az, -1, JSON.stringify(g.b.f));
});

test('the last hit before it bursts is known before it is made', () => {
  const g = create(6, 0);
  g.score = [1, 0];
  toRing(g, 1);
  g.heat = 10;
  assert.equal(limit(g), 0);
  g.heat = BURST - 0.5;
  assert.equal(limit(g), 2);
  until(g, (q) => q.state !== 'rally');
  assert.equal(g.how, 'burst');
  assert.equal(g.loser, 1);
});
test('a save comes back as it was, and nonsense starts fresh', () => {
  assert.equal(SAVE_KEY, 'halleys-backhand-1');
  const s = freshSave();
  Object.assign(s, { coins: 321, beaten: 4, played: 9, sound: false });
  s.kit.boots = true;
  s.best[2] = 17;
  s.lost[4] = 2;
  assert.deepEqual(parseSave(JSON.stringify(s)), s);
  for (const bad of [null, '', '{', '[]', '7', '{"v":2,"coins":9}', '"x"'])
    assert.deepEqual(parseSave(bad), freshSave());
  const w = parseSave(
    JSON.stringify({
      v: 1,
      coins: -5,
      beaten: 99,
      kit: { boots: 1, pan: true, gun: true },
      best: 'no',
      done: true,
    }),
  );
  assert.equal(w.coins, 0);
  assert.equal(w.beaten, LAST + 1);
  assert.deepEqual(w.kit, { pan: true });
});
test('the first ball of the match with Enzo is hers, and far from him', () => {
  for (const n of ['person', 'casual', 'slow', 'good'])
    for (let s = 1; s <= 40; s++) {
      const g = create(s * 5 + 2, 3, { boots: true }),
        b = bot(s, SKILLS[n]);
      let f = null;
      for (let i = 0; i < 60 * 30 && !f; i++) {
        step(g, b(g));
        if (g.points.length) break;
        if (g.b.f?.by === 1) f = g.b.f;
      }
      if (!f) continue;
      assert.ok(!f.mate && Math.abs(f.x1) < 2 && f.z1 < 5.6, `${f.x1} ${f.z1}`);
    }
});
test('a dive nobody asked for says so when it goes soft', () => {
  let soft = 0;
  for (let s = 1; s <= 6; s++) {
    const g = create(s, 4, { boots: true }),
      b = bot(s, LAZY.mash);
    for (let i = 0; i < 60 * 200 && g.state !== 'over'; i++) {
      step(g, b(g));
      for (const e of g.ev) if (e.type === 'rash') soft++;
      if (g.ev.some((e) => e.type === 'rash'))
        assert.ok(!g.ev.some((e) => e.type === 'spring'));
      g.ev.length = 0;
    }
  }
  assert.ok(soft > 0);
});
test('the first defeat by somebody new fills the purse up to the next thing on the shelf, once', () => {
  const s = { ...freshSave(), beaten: 3, coins: 40, kit: { boots: true } };
  const next = Math.min(
    ...SHOP.filter((i) => !s.kit[i.id] && i.after < 3).map((i) => i.cost),
  );
  assert.equal(gift(s, 3, 25), next - 65);
  assert.equal(gift(s, 3, 9999), 0);
  assert.equal(gift(s, 1, 25), 0);
  assert.equal(gift({ ...s, lost: { 3: 1 } }, 3, 25), 0);
});
test('whoever starts at a later match has what a player has by then, and loses nothing of their own', () => {
  for (let m = 1; m <= LAST + 1; m++) {
    const s = startAt(freshSave(), m);
    assert.equal(s.beaten, m - 1);
    assert.ok(SHOP.every((i) => !s.kit[i.id] || i.after < m));
  }
  const own = { ...freshSave(), beaten: 6, coins: 7 };
  assert.equal(startAt(own, 4), own);
  assert.equal(startAt(freshSave(), 99).beaten, LAST);
});
/** a comet on its way to her from this rival: her place, its heat, its kind and the seed are given */
const sent = (who, heat, x, z, kind, seed, o = {}) => {
  const g = create(
    seed,
    who,
    { pan: true, boots: true, eye: true, ...o.kit },
    0,
    o.year ?? 1,
  );
  g.practised = true;
  Object.assign(g, {
    state: 'rally',
    hits: 9,
    heat,
    teach: 0,
    score: o.score ?? [2, 2],
    points: Array(4).fill({ w: 0, hits: 5, heat: 5, pay: 1, how: 'pass' }),
  });
  Object.assign(g.p, { x, z });
  Object.assign(g.b, {
    x: g.r.x,
    y: 1.2,
    z: g.r.z + 1,
    r: 0.4,
    f: null,
    hold: {
      who: 1,
      t: 0,
      d: 0,
      q: 1,
      how: kind === 'high' ? 'lunge' : 'clean',
      crush: false,
      sm: false,
      brace: false,
      high: false,
      from: kind === 'counter' ? 'dig' : 'plain',
      drive: false,
      trick: false,
    },
  });
  if (kind === 'counter') g.b.hold.high = true;
  g.r.plan =
    kind === 'high' || kind === 'counter'
      ? { kind: 'plain', x: 2, z: 5, bend: 0 }
      : {
          kind,
          x: (seed % 7) * 1.4 - 4.2,
          z: kind === 'drop' ? 2 : 4 + (seed % 3),
          bend: 0,
        };
  rivalLaunch(g);
  g.ev.length = 0;
  return g;
};
const KINDS = ['plain', 'puff', 'drop', 'heavy', 'counter', 'high'],
  SPOTS = [-4.9, 0, 4.9].flatMap((x) => [1.2, 4.8, 8].map((z) => [x, z]));
/** the ways she may be running while the prompt is up */
const RUNS = [
  NONE,
  { ...NONE, l: true },
  { ...NONE, r: true, d: true },
  { ...NONE, u: true },
];
test('a prompt is a promise: pressed in its first moment, its last or just after it, the comet always comes back', () => {
  const count = {},
    bad = [];
  for (let who = 0; who <= LAST; who++)
    for (const heat of [0, 4, 9, 13, 17.5, 19.5])
      for (const kind of KINDS)
        SPOTS.forEach(([x, z], i) => {
          const seed = 1 + who * 131 + i * 17 + ((heat * 3) | 0),
            keys = RUNS[(i + who + (heat | 0)) % RUNS.length],
            g = sent(who, heat, x, z, kind, seed);
          let was = '',
            first = null,
            last = null;
          const tries = [];
          for (let t = 0; t < 400 && g.b.f?.by === 1; t++) {
            const now = asks(g);
            if (now !== was) {
              if (last && was !== 'wait')
                tries.push([was, first, 0], [was, last, 0], [was, last, 3]);
              first = structuredClone(g);
              was = now;
            }
            last = now ? structuredClone(g) : null;
            step(g, keys);
            g.ev.length = 0;
          }
          for (const [what, from, more] of tries) {
            const h = structuredClone(from);
            for (let t = 0; t < more; t++) step(h, keys);
            h.ev.length = 0;
            step(h, { ...keys, hit: true });
            const name = what + (more ? '+' : '');
            count[name] = (count[name] ?? 0) + 1;
            let back = false;
            for (let t = 0; t < 600 && !back; t++) {
              back = h.ev.some((e) => e.type === 'hit' && e.who === 0);
              if (h.state !== 'rally') break;
              h.ev.length = 0;
              step(h, keys);
            }
            if (!back) bad.push([what, more, who, heat, kind, x, z, keys]);
          }
        });
  assert.deepEqual(bad.slice(0, 5), [], `${bad.length} broken`);
  for (const k of ['dive', 'smash', 'pan', 'brace'])
    assert.ok(count[k] > 20, JSON.stringify(count));
});
test('an orange ring has its word from his hit on', () => {
  let n = 0;
  for (let who = 1; who < LAST; who++)
    for (let seed = 1; seed <= 4; seed++) {
      const g = sent(who, 6, -4.5, 5, 'plain', seed);
      Object.assign(g.b.f, { x1: 3.6, z1: 5.4, T: 1.4, t: 0, far: true });
      assert.equal(asks(g), 'dive', `rival ${who}`);
      g.b.f.far = false;
      assert.equal(asks(g), '', 'and a white one has none');
      n++;
    }
  assert.ok(n > 20);
});
test('and the word is kept in real matches too', () => {
  let n = 0;
  for (let who = 0; who <= LAST; who++)
    for (const s of [3, 4]) {
      const g = create(s + who, who, { pan: true, eye: true, boots: s > 3 }),
        b = bot(s, SKILLS.first ?? SKILLS.casual);
      for (let i = 0; i < 60 * 150 && g.state !== 'over'; i++) {
        const now = asks(g),
          keys = b(g);
        if (now && now !== 'wait' && (g.tick * 7 + s) % 5 === 0) {
          const h = structuredClone(g);
          h.ev = [];
          step(h, { ...keys, hit: true });
          let back = false;
          for (let t = 0; t < 600 && !back; t++) {
            back = h.ev.some((e) => e.type === 'hit' && e.who === 0);
            if (h.state !== 'rally') break;
            h.ev.length = 0;
            step(h, { ...NONE, l: keys.l, r: keys.r, u: keys.u, d: keys.d });
          }
          assert.ok(back, `${now} at ${who + 1}, tick ${g.tick}, seed ${s}`);
          n++;
        }
        step(g, keys);
        g.ev.length = 0;
      }
    }
  assert.ok(n > 300, `${n}`);
});
test('no press of Space in a rally goes without an answer', () => {
  const A = new Set(['word', 'go', 'call', 'brace', 'early', 'heron']),
    words = new Set();
  for (let who = 0; who <= LAST; who++)
    for (const kit of [{}, { pan: true, eye: true, boots: true }]) {
      const g = create(11 + who, who, kit),
        b = bot(11, SKILLS.casual);
      for (let i = 0; i < 60 * 120 && g.state !== 'over'; i++) {
        const inp = { ...b(g), hit: i % 23 === 0 || (i % 61 === 0 && who > 3) },
          was = g.state;
        g.ev.length = 0;
        step(g, inp);
        if (inp.hit && was === 'rally') {
          assert.ok(
            g.ev.some((e) => A.has(e.type)),
            `nothing at ${who + 1}, tick ${g.tick}`,
          );
          assert.ok(g.ev.filter((e) => e.type === 'word').length < 2);
        }
        for (const e of g.ev) if (e.type === 'word') words.add(e.how);
      }
    }
  for (const w of ['late', 'early', 'low', 'on'])
    assert.ok(words.has(w), [...words].join());
});
test('a late pan never turns into the heron call', () => {
  const g = sent(3, 6, 0, 5, 'plain', 5);
  assert.ok(until(g, (q) => q.b.f?.by === 0));
  g.ev.length = 0;
  until(g, (q) => q.b.f.t > 0.2);
  step(g, { ...NONE, hit: true });
  assert.ok(g.ev.some((e) => e.type === 'word' && e.how === 'late'));
  assert.equal(g.call, 0);
});
test('SHOW ME always shows: every rival opens a side at once, holds it till her next one, and it opens him', () => {
  for (let who = 1; who <= LAST; who++)
    for (const year of who === 4 ? [1] : [1, 2]) {
      let shown = 0,
        no = 0;
      for (let s = 1; s <= 14; s++) {
        const g = create(s * 7 + who, who, { eye: true, boots: true }, 0, year),
          b = bot(s, SKILLS.good);
        g.teach = 0;
        let asked = false,
          sign = null,
          t = 0;
        for (let i = 0; i < 60 * 200 && g.state !== 'over'; i++) {
          let inp = b(g);
          if (g.state === 'rally' && g.b.f?.by === 0) inp.hit = false;
          const f = g.b.f;
          if (f?.by === 0 && f.t > 0.4 && f.kind !== 'mate' && !g.call) {
            inp = { ...inp, hit: true };
            const h = structuredClone(g);
            g.ev.length = 0;
            step(g, inp);
            const e = g.ev.find((q) => q.type === 'heron' || q.type === 'word');
            assert.ok(e, `no answer at ${who + 1}`);
            if (e.type === 'word') {
              no++;
              assert.equal(g.call, h.call, 'used up for nothing');
              assert.ok(['never', 'falls'].includes(e.how), e.how);
            } else {
              asked = true;
              assert.ok(opening(g), `nothing lit at ${who + 1}`);
            }
            continue;
          }
          // she hits what he shows, and nothing else, from where she stands
          if (g.call === 2 && f?.by === 1) {
            if (!sign) {
              sign = opening(g);
              t = 0;
              assert.ok(sign, `nothing shown by ${who + 1}`);
              assert.ok(f.T >= 0.83, `too quick to see: ${f.T}`);
              assert.ok(!f.mate);
            }
            t += TICK;
            assert.deepEqual(opening(g), sign);
            Object.assign(g.p, { x: f.x1, z: f.z1, st: 'run', aim: sign });
            g.p.set = true;
            inp = { ...NONE };
          }
          const mine = sign && g.b.hold?.who === 0;
          if (mine) {
            g.p.aim = sign;
            inp = { ...NONE };
          }
          g.ev.length = 0;
          step(g, inp);
          if (sign && g.b.f?.by === 0) {
            const F = g.b.f;
            assert.ok(t > 0.7, `seen for ${t}`);
            if (F.kind === 'plain') {
              shown++;
              assert.ok(
                F.trick || RIVALS[who].tricks.includes('dents') || g.dents[0],
                `${who + 1} year ${year} seed ${s}: ${JSON.stringify(sign)} did not open him, x ${g.r.x.toFixed(1)}`,
              );
            }
            sign = null;
          }
          if (g.state !== 'rally') sign = null;
        }
        assert.ok(asked, `never asked at ${who + 1}`);
      }
      assert.ok(shown > 5, `${who + 1}: ${shown} shown, ${no} refused`);
    }
});
test('no point is won over a shield that is still lit, and those that were left go out in sight', () => {
  let gone = 0;
  for (let who = 1; who <= LAST; who++)
    for (let s = 1; s <= 6; s++) {
      let lit = 0;
      play(
        create(s * 5 + who, who, { boots: true, pan: true, hammer: true }),
        bot(s, SKILLS.good),
        (g) => {
          for (const e of g.ev) if (e.type === 'gone') gone += e.n;
          if (g.ev.some((e) => e.type === 'boom' && e.side === 1)) {
            assert.equal(g.guts, 0);
            assert.equal(
              lit > 0,
              g.ev.some((e) => e.type === 'gone' || e.type === 'crack'),
            );
          }
          lit = g.guts;
        },
      );
    }
  assert.ok(gone > 20, `${gone}`);
});
test('Halley: whatever lands on the side she has left opens her, and at match point no side is shown', () => {
  let on = 0;
  for (let s = 1; s <= 40; s++) {
    const g = create(s, LAST, { boots: true, pan: true, eye: s % 2 > 0 }),
      b = bot(s, s % 3 ? SKILLS.casual : SKILLS.good);
    let sweep = 0;
    play(g, b, (q) => {
      const h = q.ev.find((e) => e.type === 'hit' && e.who === 0);
      if (h && sweep && q.b.f?.by === 0) {
        const f = q.b.f;
        if (f.x1 * -sweep > 1.6) {
          on++;
          assert.ok(f.trick, `seed ${s}: ${f.kind} at ${f.x1.toFixed(1)}`);
        }
      }
      if (q.stage === 3) assert.equal(q.r.sweep, 0);
      sweep = q.r.sweep;
    });
  }
  assert.ok(on > 60, `${on}`);
});
test('an arrow still held a moment after she stands in the ring is an aim and stays; let go at once, the mark is in the middle', () => {
  for (const hold of [0.05, 0.3]) {
    const g = sent(3, 0, 0, 5, 'plain', 5);
    g.b.f = { ...g.b.f, x1: 3, z1: 5, bend: 0, T: 1.6, t: 0, far: false };
    let here = 0;
    until(
      g,
      (q) => {
        if (q.p.here < 1e9) here += TICK;
        return here > hold + 0.02;
      },
      () => ({ ...NONE, r: true }),
    );
    until(g, (q) => q.b.f?.by === 0);
    assert.equal(g.b.f.ax, hold > 0.2 ? 1 : 0);
  }
});
test('two quick taps count, a side and a depth, before she has it and across the moment she gets it', () => {
  for (const at of [0.35, 0.45, 0.5, 0.55, 0.6, 0.7, 0.9])
    for (const gap of [0, 1, 4]) {
      const g = sent(3, 0, 0, 5, 'plain', 5);
      g.b.f = { ...g.b.f, x1: -2.6, z1: 5, bend: 0, T: 1.5, t: 0, far: false };
      // she runs left for it; the taps say right, then short
      until(
        g,
        (q) => q.b.f?.by === 0,
        (q) => {
          const t = q.b.f ? q.b.f.t : 9,
            n = Math.round((t - at) / TICK);
          return {
            ...NONE,
            l: t < 0.33,
            r: n >= 0 && n < 4,
            d: n >= 4 + gap && n < 8 + gap,
          };
        },
      );
      assert.deepEqual([g.b.f.ax, g.b.f.az], [1, 1], `${at} ${gap}`);
    }
});
test('the ring of a dark one is there for half a second, and from the first moment if it takes a dive', () => {
  let n = 0;
  for (const who of [2, 7, 8])
    for (let s = 1; s <= 8; s++)
      play(create(s, who, {}), bot(s, SKILLS.casual), (g) => {
        const f = g.b.f;
        if (!f?.dark || f.by !== 1) return;
        n++;
        if (f.T - f.t <= 0.45 && f.T > 0.45) assert.equal(ringOf(f), 1);
        if (asks(g) === 'dive') assert.equal(ringOf(f), 1);
        // and the shadow on the floor runs straight to it
        const u = f.t / f.T;
        if (!f.bend)
          assert.ok(Math.abs(g.b.x - (f.x0 + (f.x1 - f.x0) * u)) < 1e-6);
      });
  assert.ok(n > 2000);
});
test('a clean match pays as much as a messy one, on the whole', () => {
  for (let who = 3; who <= LAST; who++) {
    const pay = [[], []];
    for (let s = 1; s <= 40; s++) {
      const g = play(
        create(s * 7, who, { boots: true, pan: true }),
        bot(s, SKILLS.good),
      );
      if (g.score[0] >= g.need) pay[+(g.score[1] > 1)].push(g.won);
    }
    const [a, b] = pay.map((v) => v.reduce((x, y) => x + y, 0) / v.length);
    if (pay[0].length > 5 && pay[1].length > 5)
      assert.ok(a >= b, `${who + 1}: ${a | 0} against ${b | 0}`);
  }
});
console.log('halley: all passed');
