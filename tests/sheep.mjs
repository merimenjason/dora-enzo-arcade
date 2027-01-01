// Definitely Not Sheep: the rules. node tests/sheep.mjs (npm run test:sheep compiles first)
import assert from 'node:assert/strict';
import { KINDS, seatsFor, seatsOf } from '../.checks/sheep-beast.js';
import { HX, HZ, keep, inGap, inRock, noLand } from '../.checks/sheep-field.js';
import { AIR, BELIEVE, CARRY, CHUTE, COME, FLOOR, HERD, LEAP, NONE, ROLL, SEAT, SHUT, TICK, WILD, addSheep, create, does, freed, join, landing, lose, random, seats, stay, step } from '../.checks/sheep-game.js';

// (the machines that test for others are slower than the one this was measured on)
const SLOW = process.env.CI ? 4 : 1;
const NAMES = ['bull', 'snake', 'crane'],
  ALL = NAMES.map((_, i) => i),
  run = { ...NONE, x: 1 };
let n = 0;
const test = (name, f) => {
  try {
    const note = f();
    n++;
    console.log(`ok ${name}${note ? ` (${note})` : ''}`);
  } catch (e) {
    process.exitCode = 1;
    console.log(`NOT ${name}: ${e.message}`);
  }
};
/** a flock that has run for a second and a half */
const flock = (start, kind, seed = 3) => {
  const g = create(seed, { start, empty: true });
  g.kind = kind;
  for (let i = 0; i < 90; i++) step(g, run);
  return g;
};
const stand = (g, dir = run) => {
  for (let i = 1; i < 90; i++) {
    g.ev = [];
    step(g, { ...dir, hold: true });
    if (g.ev.some((e) => e.type === 'stand')) return i * TICK;
  }
  return 9;
};
const low = (g) => Math.min(...Array.from(g.b.who.subarray(0, g.b.q.n), (i) => g.a.y[i]));

test('it stands in under 0.9 s, everybody in their place, nobody in the ground', () => {
  const out = [];
  for (const start of [24, 40, 120, 300, 1200])
    for (const kind of ALL) {
      const g = flock(start, kind),
        t = stand(g);
      assert.ok(t < 0.9, `${NAMES[kind]} of ${start}: ${t.toFixed(2)} s`);
      for (let i = 0; i < 30; i++) {
        step(g, { ...run, hold: true });
        assert.ok(low(g) > -0.15, `${NAMES[kind]} of ${start}: feet at ${low(g).toFixed(2)}`);
      }
      const { b, a } = g;
      assert.equal(b.q.n, start);
      let far = 0;
      for (let k = 0; k < start; k++) {
        const i = b.who[k];
        far = Math.max(far, Math.hypot(a.x[i] - b.now[k * 7], a.y[i] + 0.8 * a.size[i] - b.now[k * 7 + 1], a.z[i] - b.now[k * 7 + 2]));
      }
      assert.ok(far < 1.2 + b.q.s, `${NAMES[kind]} of ${start}: somebody ${far.toFixed(2)} off`);
      if (kind === 0) out.push(`${start}: ${t.toFixed(2)} s`);
    }
  return out.join(', ');
});
test('legs before body before head', () => {
  const g = flock(300, 0),
    { b, a } = g;
  let legs = 0,
    head = 0;
  for (let i = 1; i < 60; i++) {
    step(g, { ...run, hold: true });
    const at = (hi, lo) => {
      let on = 0,
        all = 0;
      for (let k = 0; k < b.q.n; k++) {
        if (b.q.when[k] < lo || b.q.when[k] > hi) continue;
        all++;
        const w = b.who[k];
        if (Math.hypot(a.x[w] - b.now[k * 7], a.y[w] + 0.8 * a.size[w] - b.now[k * 7 + 1], a.z[w] - b.now[k * 7 + 2]) < 1) on++;
      }
      return on / all;
    };
    if (!legs && at(0.2, 0) > 0.8) legs = i * TICK;
    if (!head && at(1, 0.84) > 0.8) head = i * TICK;
  }
  assert.ok(legs && head && legs + 0.1 < head, `${legs} ${head}`);
  return `legs ${legs.toFixed(2)} s, head ${head.toFixed(2)} s`;
});
test('whole at every number from 24 to 1,200', () => {
  let worst = 1;
  for (let N = 24; N <= 1200; N += N < 120 ? 1 : 37)
    for (const kind of ALL) {
      const q = seatsFor(kind, N);
      assert.equal(q.n, N);
      // all of them hang together: from one to the next over at most 2.2 sheep
      const seen = new Uint8Array(N),
        todo = [0];
      seen[0] = 1;
      let c = 1;
      while (todo.length) {
        const i = todo.pop();
        for (let j = 0; j < N; j++)
          if (!seen[j] && Math.hypot(q.p[i * 3] - q.p[j * 3], q.p[i * 3 + 1] - q.p[j * 3 + 1], q.p[i * 3 + 2] - q.p[j * 3 + 2]) < 2.2) {
            seen[j] = 1;
            c++;
            todo.push(j);
          }
      }
      worst = Math.min(worst, c / N);
      assert.ok(c / N > 0.95, `${NAMES[kind]} of ${N}: only ${c} hang together`);
    }
  return `at worst ${(worst * 100).toFixed(0)}% in one piece`;
});
test('they cross at most a third as often as in any order (seen from above; black ones look for horns and hooves)', () => {
  const out = [],
    side = (p, x, z) => (p[2] - p[0]) * (z - p[1]) - (p[3] - p[1]) * (x - p[0]),
    meet = (p, q) => side(p, q[0], q[1]) * side(p, q[2], q[3]) < 0 && side(q, p[0], p[1]) * side(q, p[2], p[3]) < 0,
    share = (P) => {
      let c = 0;
      for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) if (meet(P[i], P[j])) c++;
      return (2 * c) / P.length / (P.length - 1);
    };
  for (const kind of ALL) {
    const g = flock(300, kind),
      { a, b } = g;
    step(g, { ...run, hold: true });
    const P = [...Array(300).keys()].map((k) => [a.sx[b.who[k]], a.sz[b.who[k]], b.now[k * 7], b.now[k * 7 + 2]]),
      mine = share(P),
      any = share(P.map((p, i) => [p[0], p[1], ...P[(i * 7919 + 13) % 300].slice(2)]));
    out.push(`${NAMES[kind]} ${(mine * 100).toFixed(1)}% of ${(any * 100).toFixed(1)}%`);
    assert.ok(mine < any / 3, `${NAMES[kind]}: ${mine} of ${any}`);
  }
  return out.join(', ');
});
test('the seats of 1,200 take under 4 ms, the press as well', () => {
  const g = flock(1200, 0),
    press = [],
    t = [];
  for (let i = 0; i < 24; i++) {
    const a = performance.now();
    step(g, { ...run, hold: true });
    press.push(performance.now() - a);
    for (let k = 0; k < 50; k++) step(g, { ...run, hold: true });
    for (let k = 0; k < 60; k++) step(g, run);
  }
  step(g, { ...run, hold: true });
  for (let i = 0; i < 400; i++) {
    const a = performance.now();
    seats(g, TICK);
    t.push(performance.now() - a);
  }
  for (const l of [press, t]) l.sort((x, y) => x - y);
  assert.ok(t[396] < 4 * SLOW, `99% of the ticks: ${t[396].toFixed(2)} ms`);
  assert.ok(press[12] < 4 * SLOW, `the press: ${press[12].toFixed(2)} ms`);
  return `tick ${t[200].toFixed(2)} ms, 99% ${t[396].toFixed(2)}; press ${press[12].toFixed(1)} ms, worst ${press[23].toFixed(1)}`;
});
test('let go and they fall the way it went, and all run again', () => {
  const out = [];
  for (const start of [40, 300, 1200]) {
    const g = flock(start, 0);
    stand(g);
    for (let i = 0; i < 40; i++) step(g, { ...run, hold: true });
    const x0 = g.p.x;
    let t = 0,
      on = 0;
    for (let i = 1; i < 240 && !t; i++) {
      step(g, run);
      if (i === 24) for (let k = 0; k < start; k++) on += (g.a.x[k] - x0) / start;
      if (g.a.st.subarray(0, start).every((s) => s === HERD)) t = i * TICK;
    }
    assert.ok(on > 4, `${start}: ${on.toFixed(1)} forward`);
    assert.ok(t && t < 2.6, `${start}: all run after ${t}`);
    out.push(`${start}: ${t.toFixed(1)} s`);
  }
  return out.join(', ');
});
test('ten presses in a row at 40, 300 and 1,200: each one stands', () => {
  for (const start of [40, 300, 1200]) {
    const g = flock(start, 0);
    for (let k = 0; k < 10; k++) {
      const t = stand(g);
      assert.ok(t < 0.9, `${start}, press ${k + 1}: ${t}`);
      for (let i = 0; i < 12; i++) step(g, run);
    }
  }
});
test('any keys in any order for two minutes: nobody lost for ever, nothing that is no number', () => {
  for (let seed = 1; seed <= 4; seed++) {
    const g = create(seed),
      r = random(seed + 90);
    let inp = NONE;
    for (let i = 0; i < 7200; i++) {
      if (i % 9 === 0) inp = { x: Math.floor(r() * 3) - 1, z: Math.floor(r() * 3) - 1, hold: r() < 0.6, deed: r() < 0.3, pick: r() < 0.2 ? Math.floor(r() * KINDS) : -1 };
      step(g, { ...inp, deed: inp.deed && i % 9 === 0, pick: i % 9 ? -1 : inp.pick });
      g.ev = [];
    }
    for (let i = 0; i < 400; i++) step(g, NONE);
    const { a } = g;
    for (let i = 0; i < a.n; i++) {
      assert.ok(Number.isFinite(a.x[i] + a.y[i] + a.z[i] + a.vx[i]), `seed ${seed}, sheep ${i}`);
      assert.ok(![SEAT, AIR, ROLL, CHUTE].includes(a.st[i]), `seed ${seed}, sheep ${i} is stuck in ${a.st[i]}`);
      assert.ok(!inGap(g.f, a.x[i], a.z[i]), `seed ${seed}, sheep ${i} hangs over the gap`);
    }
    assert.ok(Number.isFinite(g.p.x + g.p.z));
  }
});
test('the bluff: laughed at below 240, believed from 240 on', () => {
  const said = (start) => {
    const g = create(2, { start });
    const k = g.packs[1];
    g.p.x = g.dora.x = k.home.x - 22;
    g.p.z = g.dora.z = k.home.z;
    for (let i = 0; i < start; i++) {
      g.a.x[i] = g.p.x - 4 + (i % 9);
      g.a.z[i] = g.p.z - 4 + ((i / 9) % 9);
    }
    const ev = {};
    for (let i = 0; i < 110; i++) {
      g.ev = [];
      step(g, { ...NONE, hold: true, deed: i === 80 });
      for (const e of g.ev) ev[e.type] = (ev[e.type] ?? 0) + 1;
    }
    assert.ok(ev.baa, 'no baa');
    return { fled: k.w.every((w) => w.st !== 'here'), laughs: ev.laugh ?? 0 };
  };
  const few = said(BELIEVE - 30),
    many = said(BELIEVE + 12);
  assert.ok(!few.fled && few.laughs, JSON.stringify(few));
  assert.ok(many.fled, JSON.stringify(many));
});
test('the door, the crack and the gap stop whoever is the wrong shape', () => {
  const { f } = create(1),
    w = f.rock.way[2];
  for (const [how, in_] of [
    [0, false],
    [1, true],
    [2, false],
    [9, false],
  ]) {
    const p = { ...w };
    keep(f, p, 1.2, how);
    assert.equal(inRock(f, p.x, p.z) === 1, in_, `rock, ${how}`);
    const q = { x: f.gap.x + 24, z: f.gap.z };
    keep(f, q, 1.2, how);
    assert.ok(!inGap(f, q.x, q.z), `gap, ${how}`);
    keep(f, Object.assign(q, { x: f.gap.x + 24, z: f.gap.z }), 1.2, how, true);
    assert.ok(inGap(f, q.x, q.z), 'flying over');
  }
  assert.ok(f.walls.some((x) => x.door && x.on));
});
/** a flock put down somewhere, looking somewhere */
const put = (g, x, z, yaw = 0) => {
  const { a, p } = g;
  Object.assign(p, { x, z, vx: 0, vz: 0, yaw });
  Object.assign(g.dora, { x, z });
  g.ax = x;
  g.az = z;
  g.safe = { x, z };
  for (let i = 0, k = 0; i < a.n; i++)
    if (a.mine[i]) {
      const d = 0.8 * Math.sqrt(k + 1),
        q = k++ * 2.4;
      a.x[i] = x + Math.cos(q) * d;
      a.z[i] = z + Math.sin(q) * d;
      a.st[i] = HERD;
    }
};
const DEED = { charge: 'charge', strike: 'strike', fly: 'flap', bend: 'bend', baa: 'baa' };
test('X does what the tile shows: every beast, at every place, standing and running, with wolves and without', () => {
  let c = 0;
  const seen = {};
  for (const [x, z] of [
    [6, 8],
    [-48, -4],
    [48, 0],
    [-12, 60],
    [36, 26],
    [4, -38],
    [50, 50],
    [100, 40],
  ])
    for (const kind of ALL)
      for (const mv of [0, 1])
        for (const start of [60, 200]) {
          const g = create(4, { start });
          g.kind = kind;
          put(g, x, z);
          const inp = { ...NONE, hold: true, x: mv };
          for (let i = 0; i < 62; i++) step(g, inp);
          const tile = does(g, !!mv);
          assert.notEqual(tile, 'none');
          g.ev = [];
          for (let i = 0; i < 40; i++) step(g, { ...inp, deed: i === 0 });
          const got = g.ev.map((e) => e.type).find((t) => Object.values(DEED).includes(t));
          assert.equal(got, DEED[tile], `${NAMES[kind]} at ${x},${z}, ${mv ? 'running' : 'standing'}: the tile says ${tile}, X did ${got}`);
          seen[tile] = 1 + (seen[tile] ?? 0);
          c++;
        }
  assert.ok(seen.baa > 5 && Object.keys(seen).length === KINDS + 1, JSON.stringify(seen));
  return `${c} times`;
});
test('X pressed while it is still being built is kept until it stands', () => {
  const g = flock(200, 0);
  for (let i = 0; i < 12; i++) step(g, { ...run, hold: true });
  g.ev = [];
  for (let i = 0; i < 60; i++) step(g, { ...run, hold: true, deed: i === 0 });
  assert.ok(g.ev.some((e) => e.type === 'charge'));
});
/** runs at something for some seconds; what it was told and where it got */
const drive = (kind, start, from, dir, secs, deeds) => {
  const g = create(5, { start }),
    told = {};
  g.packs = [];
  g.kind = Math.max(0, kind);
  put(g, from[0], from[1], Math.atan2(dir[1], dir[0]));
  let there = 0;
  for (let i = 0; i < secs * 60 && !(there && kind === 1); i++) {
    g.ev = [];
    step(g, { ...NONE, x: dir[0], z: dir[1], hold: kind >= 0, deed: deeds && i > 50 && i % 30 === 0 });
    for (const e of g.ev) if (e.type === 'shy') told[e.why] = 1 + (told[e.why] ?? 0);
    if (inRock(g.f, g.p.x, g.p.z) === 2) there = there || i / 60;
  }
  return { g, told, there };
};
test('the snake slips into its crack by itself, from all sides, and hears no "no"; the others hear a true one', () => {
  const ways = [];
  for (const dx of [-14, -9, -4, 0, 4])
    for (const dz of [-3, 3, 8, 14])
      for (const dir of [
        [1, 0],
        [1, -1],
        [0, -1],
      ]) {
        // only where the arrow points at the mouth at all
        const vx = 59 - 50 - dx,
          vz = -13 + 4 - dz,
          l = Math.hypot(...dir) * Math.hypot(vx, vz);
        if ((dir[0] * vx + dir[1] * vz) / l > 0.8) ways.push([[50 + dx, -4 + dz], dir]);
      }
  let slow = 0;
  for (const start of [60, 230, 600])
    for (const [from, dir] of ways) {
      const { told, there } = drive(1, start, from, dir, 9);
      assert.ok(there, `${start} from ${from} with ${dir}: did not get in, was told ${JSON.stringify(told)}`);
      assert.deepEqual(told, {}, `${start} from ${from} with ${dir}`);
      slow = Math.max(slow, there);
    }
  const said = (k, n) => Object.keys(drive(k, n, [46, 0], [1, -1], 4, k === 2).told);
  assert.deepEqual(said(-1, 100), ['one']);
  assert.deepEqual(said(0, 230), ['narrow']);
  // the bird crosses it
  assert.deepEqual(said(2, 230), []);
  // far from the crack the rock is only thorny
  assert.deepEqual(Object.keys(drive(0, 100, [84, 12], [0, -1], 3).told), ['thorns']);
  // the snake feels its way along the thorns to it
  const along = drive(1, 120, [84, 14], [0, -1], 12);
  assert.ok(along.there && !Object.keys(along.told).length, JSON.stringify(along.told));
  return `${ways.length * 3} ways in, the longest ${slow.toFixed(1)} s`;
});
test('out is as easy as in: from anywhere in the hollow, any arrow that is not away from the way out, also with a slow hand', () => {
  let slow = 0,
    c = 0;
  for (const start of [120, 230, 600])
    for (let i = 0; i < 8; i++)
      for (const dir of [
        [-1, 0],
        [-1, 1],
        [0, 1],
        [-1, -1],
      ]) {
        const g = create(5, { start }),
          q = (i * Math.PI) / 4,
          h = g.f.rock.hollow;
        g.packs = [];
        g.kind = 1;
        put(g, h.x + Math.cos(q) * 7, h.z + Math.sin(q) * 7, q);
        let t = 0;
        while (t < 720 && inRock(g.f, g.p.x, g.p.z)) {
          g.ev = [];
          step(g, { ...NONE, x: dir[0], z: dir[1], hold: true });
          for (const e of g.ev) assert.notEqual(e.type, 'shy', `${start} from ${i} with ${dir}: a no`);
          t++;
        }
        assert.ok(t < 720, `${start} from ${i} with ${dir}: still inside, at ${g.p.x.toFixed(0)}, ${g.p.z.toFixed(0)}`);
        slow = Math.max(slow, t / 60);
        c++;
      }
  return `${c} ways out, the longest ${slow.toFixed(1)} s`;
});
test('the fence is lower than the bird: over it, and the wind brings it back', () => {
  for (const [x, z, dx, dz] of [
    [100, 60, 1, 0],
    [-100, 0, -1, 0],
    [0, 74, 0, 1],
    [30, -74, 0, -1],
    [104, 74, 1, 1],
  ]) {
    const g = create(5, { start: 150 });
    g.packs = [];
    g.kind = 2;
    put(g, x, z, Math.atan2(dz, dx));
    let far = 0,
      gust = 0,
      down = 0;
    for (let i = 0; i < 420 && !down; i++) {
      g.ev = [];
      step(g, { ...NONE, x: i > 300 ? 0 : dx, z: i > 300 ? 0 : dz, hold: true, deed: i === 55 });
      far = Math.max(far, Math.abs(g.p.x) - HX, Math.abs(g.p.z) - HZ);
      for (const e of g.ev) {
        if (e.type === 'gust') gust++;
        if (e.type === 'touch') down = i;
        assert.notEqual(e.type, 'shy');
      }
    }
    assert.ok(far > 4 && gust, `from ${x},${z}: ${far.toFixed(1)} beyond, ${gust} gusts`);
    assert.ok(down && Math.abs(g.p.x) < HX && Math.abs(g.p.z) < HZ, `from ${x},${z}: down after ${down} at ${g.p.x.toFixed(0)}, ${g.p.z.toFixed(0)}`);
  }
});
test('directly after the number has changed: pressed and standing in at most 0.9 s, at 150, 300, 600 and 1,200', () => {
  const out = [];
  for (const start of [150, 300, 600, 1200]) {
    let slow = 0,
      cost = 0;
    for (const kind of ALL)
      for (const how of ['joined', 'lost', 'freed', 'poured']) {
        const g = flock(start, kind);
        g.packs = [];
        if (how === 'joined') for (let i = 0; i < 7; i++) join(g, addSheep(g, g.p.x + i, g.p.z + 5, HERD));
        if (how === 'lost') for (let i = 0; i < 5; i++) {
          lose(g, i * 9);
          g.a.st[i * 9] = SHUT;
        }
        if (how === 'freed') for (let i = 0; i < 40; i++) freed(g, addSheep(g, g.p.x + 30, g.p.z + i * 0.3, WILD));
        if (how === 'poured') {
          stand(g);
          step(g, run);
          join(g, addSheep(g, g.p.x + 3, g.p.z, HERD));
        }
        const a = performance.now();
        g.ev = [];
        step(g, { ...run, hold: true });
        cost = Math.max(cost, performance.now() - a);
        assert.ok(g.b.on, 'it begins in the tick of the press');
        const t = stand(g) + TICK;
        assert.ok(t <= 0.9, `${NAMES[kind]} of ${start}, ${how}: ${t.toFixed(2)} s`);
        slow = Math.max(slow, t);
      }
    out.push(`${start}: ${slow.toFixed(2)} s, press ${cost.toFixed(0)} ms`);
  }
  return out.join('; ');
});
test('the beast is made of everybody who is with her, and grows by those who come while it stands', () => {
  const g = flock(150, 0);
  stand(g);
  for (let i = 0; i < 40; i++) freed(g, addSheep(g, g.p.x - 25, g.p.z + 6 + (i % 7), WILD));
  let grew = 0;
  for (let i = 0; i < 300; i++) {
    g.ev = [];
    step(g, { ...NONE, hold: true });
    grew += g.ev.filter((e) => e.type === 'grow').length;
    assert.equal(g.b.n, g.count);
  }
  assert.ok(grew && g.count === 190, `${g.count}, grown ${grew} times`);
});
test('the wolves come back as a tower: a baa from 240 or any deed brings it down, and so does time', () => {
  const tower = (start, inp, ticks) => {
    const g = create(6, { start });
    g.packs = [];
    g.stood = 9;
    g.back = 23.99;
    put(g, 0, -20);
    const ev = {};
    for (let i = 0; i < ticks; i++) {
      g.ev = [];
      step(g, inp(g, i));
      for (const e of g.ev) ev[e.type] = (ev[e.type] ?? 0) + 1;
    }
    return { g, ev, here: g.packs[0].w.filter((w) => w.st === 'here').length };
  };
  const wait = tower(150, () => NONE, 1500);
  assert.ok(wait.ev.tower === 1 && wait.ev.topple === 1, JSON.stringify(wait.ev));
  assert.ok(wait.here, 'left alone they are still there');
  const baa = (n) => tower(n, (g, i) => ({ ...NONE, hold: true, deed: i > 300 && i % 60 === 0 }), 700);
  assert.equal(baa(260).here, 0);
  assert.equal(baa(150).ev.topple, undefined);
  for (const kind of ALL) {
    const o = tower(
      130,
      (g, i) => {
        const h = g.packs[0]?.home ?? g.p,
          dx = h.x - g.p.x,
          dz = h.z - g.p.z,
          m = Math.max(Math.abs(dx), Math.abs(dz)) || 1;
        return { x: Math.round(dx / m), z: Math.round(dz / m), hold: true, deed: i > 60 && i % 50 === 0, pick: i ? -1 : kind };
      },
      900,
    );
    assert.ok(o.ev.topple && !o.here, `${NAMES[kind]}: ${JSON.stringify(o.ev)}`);
  }
});
test('door and gap say no only to those who cannot', () => {
  const door = (k, deeds) => drive(k, 230, [-34, 12], [-1, -1], 4, deeds),
    b = door(0, true);
  assert.ok(b.g.f.door.open, 'a bull of 230 breaks it');
  for (const k of ALL.slice(1)) {
    const o = door(k, true);
    assert.ok(!o.g.f.door.open);
    assert.ok(['shut'].includes(Object.keys(o.told)[0]), `${NAMES[k]}: ${JSON.stringify(o.told)}`);
  }
  assert.deepEqual(Object.keys(door(-1).told), ['shut']);
  const gap = (k) => drive(k, 230, [4, 52], [-1, 0], 4, true);
  for (const k of [-1, 0, 1]) assert.deepEqual(Object.keys(gap(k).told), ['ground'], `gap ${k}`);
  const c = gap(2);
  assert.deepEqual(Object.keys(c.told).filter((w) => w !== 'x'), []);
  assert.ok(c.g.p.x < -30, `the crane is at ${c.g.p.x.toFixed(0)}, ${c.g.p.z.toFixed(0)}`);
});
test('no wall without a word: every wrong beast from every side of the barn, the rock and the gap', () => {
  let c = 0;
  const f0 = create(1, { empty: true }).f,
    // what may be said there, for whom
    say = (place, k) =>
      place === 'barn'
        ? k === 2
          ? // in the air, and on foot
            ['shut', 'wall']
          : k === 0
            ? ['x', 'wall']
            : ['shut', 'wall']
        : place === 'rock'
          ? k === 2
            ? ['thorns', 'narrow']
            : k === 1
              ? ['thorns']
              : ['thorns', 'narrow', 'one']
          : ['ground'],
    at = { barn: [f0.barn, 34], rock: [f0.rock, 48], gap: [f0.gap, 48] };
  for (const [place, [o, far]] of Object.entries(at)) {
    for (const k of [-1, ...ALL])
      for (const start of [60, 230])
        for (let i = 0; i < 16; i++) {
          const q = (i * Math.PI) / 8,
            x = o.x + Math.cos(q) * far,
            z = o.z + Math.sin(q) * far;
          // room to stand there, and to get there
          if (Math.abs(x) > HX - 8 || Math.abs(z) > HZ - 8 || noLand(f0, x, z)) continue;
          if (k === 2 && place === 'gap') continue;
          const g = create(5, { start }),
            told = [];
          g.packs = [];
          g.kind = Math.max(0, k);
          put(g, x, z, q + Math.PI);
          let was = [x, z],
            stands = 0,
            entered = false;
          for (let t = 0; t < 330; t++) {
            g.ev = [];
            step(g, { ...NONE, x: -Math.cos(q), z: -Math.sin(q), hold: k >= 0, deed: k === 2 && t % 40 === 39 });
            for (const e of g.ev) if (e.type === 'shy') told.push(e.why);
            if (place === 'rock' && k === 1 && inRock(g.f, g.p.x, g.p.z)) entered = true;
            stands = Math.hypot(g.p.x - was[0], g.p.z - was[1]) < 0.02 ? stands + 1 : 0;
            was = [g.p.x, g.p.z];
          }
          const who = `${k < 0 ? 'the flock' : NAMES[k]} of ${start} at the ${place}, from ${((q * 180) / Math.PI).toFixed(0)} degrees`;
          for (const w of told) if (!(k === 1 && place === 'rock' && entered)) assert.ok(say(place, k).includes(w), `${who}: "${w}"`);
          const past = Math.hypot(g.p.x - o.x, g.p.z - o.z) > far - 4 && (g.p.x - o.x) * Math.cos(q) + (g.p.z - o.z) * Math.sin(q) < 0;
          assert.ok(told.length || entered || past || stands < 60, `${who}: stands there and hears nothing, at ${g.p.x.toFixed(0)}, ${g.p.z.toFixed(0)}`);
          if (!told.length && !entered && !past) assert.ok(Math.hypot(g.p.x - o.x, g.p.z - o.z) < far - 3 || k === 0, `${who}: nothing said`);
          c++;
        }
  }
  return `${c} times`;
});
test('a snake never lies in a heap', () => {
  let worst = 1;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const g = create(seed, { start: 190 }),
      r = random(seed + 5);
    g.packs = [];
    g.kind = 1;
    put(g, 40 + r() * 20, 4 + r() * 10, r() * 6);
    let d = [1, 0],
      bad = 0;
    for (let i = 0; i < 1500; i++) {
      if (i % 25 === 0) d = [Math.floor(r() * 3) - 1, Math.floor(r() * 3) - 1];
      // back to the rock's edge again and again
      if (i % 200 > 120) d = [1, -1];
      step(g, { ...NONE, x: d[0], z: d[1], hold: i % 300 > 10 });
      if (!g.b.on || g.b.t < g.b.T) continue;
      let x0 = 1e9,
        x1 = -1e9,
        z0 = 1e9,
        z1 = -1e9;
      for (let k = 0; k < g.b.q.n; k++) {
        const w = g.b.now;
        x0 = Math.min(x0, w[k * 7]);
        x1 = Math.max(x1, w[k * 7]);
        z0 = Math.min(z0, w[k * 7 + 2]);
        z1 = Math.max(z1, w[k * 7 + 2]);
      }
      const s = Math.hypot(x1 - x0, z1 - z0) / g.b.q.len;
      worst = Math.min(worst, s);
      bad = s < 0.4 ? bad + 1 : 0;
      assert.ok(bad < 45, `seed ${seed}, tick ${i}: ${(s * 100).toFixed(0)}% of its length`);
    }
  }
  return `at worst ${(worst * 100).toFixed(0)}% of its length`;
});
test('let go over the gap: all of them come down by parachute where it is firm', () => {
  const g = create(3, { start: 230 });
  g.packs = [];
  g.kind = 2;
  put(g, 2, 52, Math.PI);
  let let_ = 0,
    ring = 0;
  for (let i = 0; i < 400; i++) {
    g.ev = [];
    const air = g.b.alt > 4 && noLand(g.f, g.p.x, g.p.z);
    if (air) let_ = let_ || i;
    if (landing(g)) ring++;
    step(g, { ...NONE, x: let_ ? 0 : -1, hold: !let_, deed: i === 60 });
  }
  assert.ok(let_ && ring, 'it never flew');
  assert.ok(!inGap(g.f, g.p.x, g.p.z));
  // (whoever grazes there comes along)
  assert.ok(g.count >= 230);
  for (let i = 0; i < 230; i++) assert.ok(g.a.st[i] === HERD && !inGap(g.f, g.a.x[i], g.a.z[i]), `sheep ${i}: ${g.a.st[i]}`);
});
test('wolves come only after she has stood, carry sheep to their pen, and let them go when they flee', () => {
  const g = create(6, { start: 60 }),
    k = g.packs[1];
  put(g, k.home.x - 24, k.home.z);
  for (let i = 0; i < 1200; i++) step(g, NONE);
  assert.equal(g.stats.lost, 0, 'too early');
  g.stood = 5;
  let carried = 0;
  for (let i = 0; i < 1500; i++) {
    step(g, NONE);
    carried = Math.max(carried, [...g.a.st].filter((s) => s === CARRY).length);
  }
  const shut = () => [...g.a.st].filter((s, i) => i < g.a.n && s === SHUT && Math.hypot(g.a.x[i] - k.home.x, g.a.z[i] - k.home.z) < 9).length;
  assert.ok(carried && shut() > 1, `${carried} carried, ${shut()} in the pen`);
  const had = shut();
  for (const w of k.w) w.st = 'gone';
  for (const w of k.w.slice(0, 1)) w.st = 'here';
  for (let i = 0; i < 30; i++) step(g, NONE);
  assert.equal(shut(), 0, 'the pen is open');
  assert.equal([...g.a.st].filter((s) => s === CARRY).length, 0);
  return `${had} in the pen after 25 s`;
});
test('the end waits at the gate; there all of them pour through, then the card; and she may stay', () => {
  const g = create(7, { start: 200 });
  g.packs = [];
  for (const b of g.bells.slice(0, 2)) b.rung = true;
  put(g, g.bells[2].x + 1, g.bells[2].z + 2);
  for (let i = 0; i < 600; i++) step(g, NONE);
  assert.ok(g.done > 5 && !g.at && g.f.gate.open);
  const log = [],
    walk = (x, n, hold = false) => {
      for (let i = 0; i < n; i++) {
        g.ev = [];
        step(g, { ...NONE, x, hold });
        for (const e of g.ev) if (e.type === 'leave' || e.type === 'gate') log.push([e.type, g.time]);
      }
    };
  const all = g.count;
  put(g, HX - 34, g.f.gate.z);
  // as a beast up to the gate
  walk(1, 200, true);
  walk(0, 360);
  assert.deepEqual(log.map((l) => l[0]), ['leave', 'gate']);
  const secs = log[1][1] - log[0][1];
  assert.ok(secs > 2.5 && secs < 7.5, `${secs}`);
  let out = 0;
  for (let i = 0; i < g.a.n; i++) if (g.a.mine[i] && g.a.x[i] > HX) out++;
  assert.ok(out === g.count && out >= all, `${out} of ${g.count} are through`);
  stay(g);
  walk(0, 300);
  assert.equal(log.length, 2, 'she stays, and nothing happens');
  for (let i = 0; i < g.a.n; i++) assert.ok(g.a.x[i] < HX, 'back in the meadow');
  assert.ok(g.count >= out, 'and nobody got lost');
  walk(-1, 60);
  walk(1, 600);
  assert.equal(log.length, 4, 'and again when she comes back');
  return `${secs.toFixed(1)} s for ${out}`;
});
test('one beast of 1,200 sheep and 3,000 small ones: no tick over 12 ms', () => {

  const g = create(3, { start: 1200, small: 3000, empty: true }),
    T = [],
    pre = [];
  // the seats for three beasts are worked out while they run, never in one go
  for (let i = 0; i < 200; i++) {
    const t = performance.now();
    step(g, run);
    pre.push(performance.now() - t);
  }
  pre.sort((x, y) => y - x);
  // (in one go it would be 70 ms; other programs on the machine may slow a bite down)
  assert.ok(pre[4] < 34 * SLOW, `getting ready takes ${pre.slice(0, 4)}`);
  let stood = 0;
  for (let k = 0; k < 10; k++)
    for (let i = 0; i < 150; i++) {
      g.ev = [];
      const t = performance.now();
      step(g, { ...run, x: k % 2 ? 1 : -1, hold: i < 80 });
      T.push([performance.now() - t, i]);
      if (g.ev.some((e) => e.type === 'stand')) stood = Math.max(stood, i / 60);
    }
  const q = seatsOf(0, 1200, 3000),
    small = q.size[4199];
  assert.equal(q.n, 4200);
  assert.equal(q.kin.reduce((x, y) => x + y, 0), 3000);
  assert.ok(small > 0.4 && small < 0.8, `the small ones are ${small.toFixed(2)} large`);
  assert.ok(stood && stood < 1, `stands after ${stood}`);
  // the same tick after each press, the middle one of ten: what the work costs, not what else the machine does
  const by = [...Array(150).keys()].map((i) => T.filter((t) => t[1] === i).map((t) => t[0]).sort((x, y) => x - y)[5]),
    most = Math.max(...by);
  assert.ok(most < 12 * SLOW, `tick ${by.indexOf(most)} after the press takes ${most}`);
  return `getting ready at most ${pre[0].toFixed(1)} ms a tick; stands after ${stood.toFixed(2)} s; the dearest tick takes ${most.toFixed(1)} ms (${by.indexOf(most)} after the press), half of them ${[...by].sort((x, y) => x - y)[75].toFixed(1)}; small ones ${small.toFixed(2)}`;
});
console.log(`${n} checks passed`);
