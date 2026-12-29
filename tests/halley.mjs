// Halley's Backhand: the rules. node tests/halley.mjs (npm run test:halley compiles first)
import assert from 'node:assert/strict';
import {
  BRACE,
  NONE,
  TICK,
  W,
  create,
  endTime,
  landing,
  step,
  weakAim,
} from '../.checks/halley-game.js';
import { LAST, RIVALS, SHOP } from '../.checks/halley-rivals.js';
import { AWAY, LAZY, SKILLS, bot } from '../.checks/halley-bot.js';
import { SAVE_KEY, freshSave, parseSave } from '../.checks/halley-save.js';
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
test('losing to somebody takes a little off the pace, and no more than a little', () => {
  const T = (lost) => {
    const g = create(7, 6, {}, lost);
    until(
      g,
      (q) => q.b.f?.by === 1 && q.hits > 1,
      (q) => ({
        ...NONE,
        hit: q.state === 'serve',
        l: q.b.f?.by === 1 && q.b.f.x1 < q.p.x - 0.3,
        r: q.b.f?.by === 1 && q.b.f.x1 > q.p.x + 0.3,
      }),
    );
    return create(7, 6, {}, lost).ease;
  };
  assert.equal(T(0), 0);
  assert.equal(T(2), 2 * (RIVALS[6].help ?? 1));
  assert.equal(create(7, 3, {}, 2).ease, 2);
  assert.equal(T(50), 8);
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
test('the boots throw her up once a point; the pan drives from the gold; a late Space with the pan is never a mistake', () => {
  let springs = 0,
    drives = 0;
  for (let s = 1; s <= 8; s++) {
    const g = create(s, 4, { boots: true, pan: true }),
      b = bot(s, SKILLS.casual);
    let n = 0,
      point = 0;
    for (let i = 0; i < 60 * 600 && g.state !== 'over'; i++) {
      step(g, b(g));
      if (g.points.length !== point) {
        point = g.points.length;
        n = 0;
      }
      for (const e of g.ev) {
        if (e.type === 'spring') {
          springs++;
          n++;
          assert.ok(n <= 1);
        }
        if (e.type === 'touch' && e.how === 'drive') drives++;
      }
      g.ev.length = 0;
    }
  }
  assert.ok(springs > 3 && drives > 3, `${springs} springs, ${drives} drives`);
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
