// Halley's Backhand: the rules. node tests/halley.mjs (npm run test:halley compiles first)
import assert from 'node:assert/strict';
import {
  BRACE,
  NONE,
  PLANT,
  SPLIT,
  TICK,
  W,
  create,
  endTime,
  gated,
  has,
  landing,
  shows,
  step,
  weakAim,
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
      assert.ok(g.won >= 30);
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
        bot(s, SKILLS[w === LAST ? 'good' : 'casual']),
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
  const l = create(4, 0);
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
  const g = create(4, 0);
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
test('two matches lost help with the trick only; from the third on he slows down as well', () => {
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
      [2, 0],
      [2, 1],
      [2, 2],
    ],
  );
  assert.equal(pace(1), pace(0));
  assert.equal(pace(2), pace(0));
  assert.ok(pace(3) > pace(0));
  assert.equal(create(7, 6, {}, 50).ease, 8);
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
test('the boots throw her up, the pan drives and the heron calls, each once a point', () => {
  let springs = 0,
    drives = 0,
    calls = 0;
  for (let s = 1; s <= 8; s++) {
    const g = create(s, 4, { boots: true, pan: true, eye: true }),
      b = bot(s, SKILLS.casual);
    let n = 0,
      d = 0,
      c = 0,
      point = 0;
    for (let i = 0; i < 60 * 600 && g.state !== 'over'; i++) {
      step(g, b(g));
      if (g.points.length !== point) {
        point = g.points.length;
        n = d = c = 0;
      }
      for (const e of g.ev) {
        if (e.type === 'spring') {
          springs++;
          n++;
          assert.ok(n <= 1);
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
    springs > 3 && drives > 3 && calls > 3,
    `${springs} springs, ${drives} drives, ${calls} calls`,
  );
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
console.log('halley: all passed');
