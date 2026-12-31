// Lend Me Your Thunder: the rules, without a browser. sh scripts/thunder-compile.sh && node tests/thunder.mjs
import assert from 'node:assert/strict';
import { CATCH, FIRST, create, goalR, mothy, promised, step, under } from '../.checks/thunder-game.js';
import { gapOf, meets } from '../.checks/thunder-path.js';
import { ISLES } from '../.checks/thunder-world.js';
import { bot } from '../.checks/thunder-bot.js';
import { buy, carry, costOf, dye, freshSave, gift, owned, parseSave, sailed, sailsTo, saveAt, settle } from '../.checks/thunder-save.js';
let n = 0;
const ok = (v, m) => {
    assert.ok(v, m);
    n++;
  },
  kit = (o = {}) => ({ wares: {}, powers: [], ...o });

// ---- 1. what is lit is what is thrown, link for link, in every stage, with every power
let throws = 0,
  falls = 0,
  holds = 0,
  held = 0,
  quick = 0,
  fair = 0,
  twice = 0;
/** stages 10 to 13 of these checks are the four nights on the boat */
const at = (seed, stage, k) => (stage < 10 ? create(seed, stage, k) : create(seed, (stage - 9) * 2, k, { boat: 0 }));
const POWERS = [[], ['fork'], ['home', 'anchor'], ['ride', 'home'], ['fork', 'anchor']];
for (let stage = 0; stage < 14; stage++)
  for (let s = 0; s < 3; s++) {
    const g = at(5 + s, stage, kit({ powers: POWERS[(stage + s) % 5] })),
      b = bot(s ? 'casual' : 'slow', 9 + s);
    let was = 0,
      since = 0,
      ended = false;
    for (let i = 0; i < 60 * 90 && g.state === 'play'; i++) {
      const see = g.path.links.slice(0, g.path.lit).map((l) => l.e.id),
        num = promised(g),
        ready = !!g.hit,
        // where she stood when it was shown: in a dash she is half a step on by the time it leaves
        stood = { x: g.p.x, z: g.p.z };
      const inp = b(g);
      step(g, inp);
      const T = g.ev.find((e) => e.type === 'throw');
      if (T && num) {
        const t = g.throws.at(-1);
        // it may have grown by a link in the very tick of letting go, never shrunk and never gone another way
        ok(T.n >= num, `stage ${stage}: ${num} was shown, ${T.n} thrown`);
        const ids = t.links.map((l) => l.e.id);
        ok(see.every((id) => ids.includes(id)), `stage ${stage}: another path was thrown than the one shown`);
        // the one rule a person believes: long enough, and it touches the goal
        const G = g.goal;
        if (G && !g.beads.length) {
          const on = G.spots.filter((q) => q.live && t.links.some((_, k) => meets(g, t.links, k, q, t) || (ready && meets(g, t.links, k, q, stood)))).length,
            should = T.n >= G.need && (G.all ? on === G.spots.length : on > 0);
          ok(!!T.hit === should, `stage ${stage}: ${T.n} of ${G.need}, ${on} goals touched, and it ${T.hit ? 'counted' : 'did not count'}`);
          fair++;
        }
        if (t.hit?.times > 1) twice++;
        if (t.hit && g.p.calm > 5) ended = true;
        if (ready) ok(T.hit, `stage ${stage}: it was ready, and then it was not`);
        throws++;
      }
      if (ended && g.L.rooms[g.room]?.job !== 'glass') ok(!g.ev.some((e) => e.type === 'hurt'), `stage ${stage}: hurt after the throw that ended it`);
      if (g.ev.some((e) => e.type === 'mast' || e.type === 'room')) ended = false;
      if (g.p.lit) {
        held++;
        const now = promised(g);
        since++;
        if (now < was) {
          falls++;
          if (since < 15) quick++;
          since = 0;
        }
        was = now;
      } else (was = 0), (since = 99);
      if (g.ev.some((e) => e.type === 'catch' && e.lv === 1)) holds++;
      g.ev.length = 0;
    }
  }
console.log(`${throws} throws, ${holds} catches; the number fell ${falls} times in ${(held / 60).toFixed(0)} s of holding, ${quick} of them within a quarter of a second of another; ${fair} throws judged by the one rule, ${twice} counted twice or more`);
ok(twice > 10, 'big chains never pay');

// ---- 2. stand still and hold: nothing that was lit goes out, and the number never falls
for (let s = 0; s < 12; s++) {
  const g = create(40 + s, 2 * (s % 2) + (s % 3 ? 0 : 1), kit());
  g.biteT = 1e9;
  for (let i = 0; i < 100; i++) step(g, {});
  let was = [],
    top = 0;
  step(g, { press: true, held: true });
  for (let i = 0; i < 60 * 4; i++) {
    g.b.next = 9;
    step(g, { held: true });
    g.ev.length = 0;
    if (!g.p.lit) continue;
    const ids = g.path.links.slice(0, g.path.lit).map((l) => l.e.id);
    ok(was.every((id) => ids.includes(id)), 'a link went out while she stood still');
    ok(promised(g) >= top, 'the number fell while she stood still');
    top = promised(g);
    was = ids;
  }
  ok(top > 0, 'nothing was reached at all');
}

// ---- 3. arrows do the same with the rod up as without
for (const k of ['l', 'r', 'u', 'd']) {
  const go = (held) => {
    const g = create(3, 0, kit());
    g.foes = [];
    for (let i = 0; i < 40; i++) step(g, { held, press: held && !i });
    const x = g.p.x,
      z = g.p.z;
    for (let i = 0; i < 20; i++) step(g, { held, [k]: true });
    return [(g.p.x - x).toFixed(3), (g.p.z - z).toFixed(3)];
  };
  assert.deepEqual(go(true), go(false), `holding changes what the arrow ${k} does`);
  n++;
}

// ---- 4. whatever can knock the bolt out of her hand is on the ground a full second before
let blows = 0;
for (let stage = 0; stage < 14; stage++)
  for (let s = 0; s < 3; s++) {
    const g = at(70 + s, stage, kit()),
      b = bot(s ? 'still' : 'casual', s),
      seen = new Map();
    for (let i = 0; i < 60 * 40 && g.state === 'play'; i++) {
      for (const m of g.marks) if (!seen.has(m)) seen.set(m, i);
      const ms = [...g.marks];
      step(g, b(g));
      const h = g.ev.find((e) => e.type === 'hurt');
      if (h && h.how !== 'fall' && h.how !== 'shock') {
        const m = ms.find((q) => !g.marks.includes(q) && Math.hypot(q.x - g.p.x, q.z - g.p.z) < q.r + 1.5);
        ok(m && i - seen.get(m) >= 60, `stage ${stage}: a blow out of nowhere (${h.how}, ${m ? i - seen.get(m) : 'no mark'})`);
        blows++;
      }
      g.ev.length = 0;
    }
  }
console.log(`${blows} blows, every one marked a second or more ahead`);

// ---- 4b. what the eye sees touch, counts: a chain that is long enough and goes past the ring of its goal at any moment until the thunder is
// a hit; and nothing begins under her while her own bolt is in the picture, or in the colour of the bolt does her harm
{
  let long = 0,
    met = 0,
    under = 0,
    ruled = 0;
  for (const stage of [1, 3, 5, 6, 7, 8, 9, 11, 12])
    for (let s = 0; s < 4; s++) {
      const g = at(170 + s, stage, kit({ powers: ['fork'] })),
        b = bot(s % 2 ? 'casual' : 'slow', 20 + s),
        old = new Set();
      for (let i = 0; i < 60 * 70 && g.state === 'play'; i++) {
        const was = g.throws.filter((T) => T.n >= T.need && g.goal?.key === T.goalKey),
          quiet = g.lull > 0.05;
        step(g, b(g));
        for (const T of was) {
          if (T.hit || !g.throws.includes(T) || g.goal?.all || g.goal?.key !== T.goalKey) continue;
          ruled++;
          // the same with a plain ruler: any point of the drawn chain within the drawn ring
          const spot = g.goal.spots.find((q) => q.live && !g.beads.length && T.links.some((l, k) => {
            const a = l.from < 0 ? T : T.links[l.from].e;
            if (['dud', 'iron', 'bead', 'giant'].includes(l.e.kind) || (l.from >= 0 && T.links[l.from].e.kind === 'iron')) return false;
            return [0, 0.25, 0.5, 0.75, 1].some((u) => Math.hypot(a.x + (l.e.x - a.x) * u - q.x, a.z + (l.e.z - a.z) * u - q.z) < goalR(g));
          }));
          ok(!spot, `stage ${stage}: the bolt lay in the ring, and it did not count`);
        }
        for (const e of g.ev) {
          if (e.type === 'met') met++;
          if (e.type === 'throw' && e.n >= (g.goal?.need ?? 99)) long++;
          if (e.type === 'hurt') ok(e.how !== 'bolt', 'the bright circle hurt her');
        }
        for (const m of g.marks) {
          if (old.has(m)) continue;
          old.add(m);
          if (quiet && m.kind !== 'bolt' && Math.hypot(m.x - g.p.x, m.z - g.p.z) < m.r) under++;
        }
        g.ev.length = 0;
      }
    }
  ok(!under, `${under} blows began under her while she looked at her own bolt`);
  ok(ruled > 40, `only ${ruled} moments to judge`);
  console.log(`${long} chains were long enough, ${met} were run into by their goal; ${ruled} times one lay there and had not hit, and rightly`);
}

// ---- 5. the first twenty seconds: hold, let go, and the whole ring goes up
{
  const g = create(1, 0, kit());
  for (let i = 0; i < 60 * 3; i++) step(g, {});
  step(g, { press: true, held: true });
  let t = 0;
  while (!g.hit && t++ < 600) step(g, { held: true });
  ok(t < 60 * 2.5, `the first mast was not reached by just holding (${t})`);
  const N = promised(g);
  ok(N >= 5, 'too few');
  step(g, {});
  for (let i = 0; i < 200; i++) step(g, {});
  ok(g.stats.first > 0 && g.stats.first < 8 && g.beat === 1, 'the first mast did not light');
  ok(CATCH < 0.35, 'slow to catch');
}
// ---- 6. standing still, going at the nearest and mashing lose, from the third stage on and with every power: at most one try
// in three is won, and never more than half as many as by playing it. All of them carry what a person has bought by that round
const QUICK = process.argv.includes('--quick'),
  TRY = QUICK ? 6 : 12;
const wins = (kind, stage, powers, N, wares = saveAt(stage + 1).wares) => {
  let won = 0;
  for (let k = 0; k < N; k++) {
    const g = create(11 + k * 7, stage, kit({ wares, powers })),
      b = bot(kind, 4 + k);
    // who gets nowhere for a minute and a half has lost: standing still can go on for ever
    for (let i = 0, was = -1, since = 0; i < 60 * 300 && i - since < 60 * 90 && g.state !== 'over'; i++) {
      step(g, b(g));
      const at = g.room * 100 + g.beat + g.b.i;
      if (at !== was) (was = at), (since = i);
      g.ev.length = 0;
    }
    if (g.state === 'over' && g.p.hp > 0) won++;
  }
  return won;
};
let tries = 0,
  lazy = 0;
// --quick: the bare hand and the strongest pair only
for (const powers of QUICK ? [[], ['fork', 'home']] : [[], ['fork'], ['fork', 'home'], ['fork', 'anchor'], ['fork', 'ride']])
  for (const stage of QUICK ? [2, 9] : [2, 3, 5, 8, 9]) {
    // twelve tries in the quick run too: of six, a round that is won six times in ten is lost four times often enough
    const fair = (wins('casual', stage, powers, 12) * TRY) / 12;
    ok(fair > TRY / 3, `stage ${stage} with ${powers}: the casual bot won only ${fair} of ${TRY}`);
    for (const kind of ['still', 'near', 'mash', 'walkmash']) {
      const q = wins(kind, stage, powers, TRY);
      tries += TRY;
      lazy += q;
      if (q > 1) console.log(`  ${kind} won stage ${stage} with ${powers.join('+') || 'nothing'} ${q} of ${TRY}, casual ${fair}`);
      ok(q <= TRY / 3 && q <= fair / 2, `${kind} is good enough on stage ${stage} with ${powers}: ${q} of ${TRY}`);
    }
  }
// everything the shelf has, on the last two islands: what can be bought must not play the game
if (!QUICK)
  for (const powers of [['fork', 'home'], ['fork', 'ride'], ['home', 'anchor']])
    for (const stage of [6, 7, 8, 9])
      for (const kind of ['still', 'near']) {
        const q = wins(kind, stage, powers, 20, { reach: 2, quick: 2, grip: 2, heart: 1 });
        tries += 20;
        lazy += q;
        if (q > 1) console.log(`  ${kind} won stage ${stage} with everything and ${powers.join('+')} ${q} of 20`);
        ok(q <= 6, `${kind} is good enough on stage ${stage} with everything and ${powers}: ${q} of 20`);
      }
// every round from the third on with the goods and powers one has by then: running to the ring and throwing from there is no answer.
// It once was, on the fifth: its rings lay at the ends of the line, and the checks above leave that round out
for (const round of QUICK ? [5] : [3, 4, 5, 6, 7, 8, 9, 10])
  for (const kind of ['still', 'near']) {
    const v = saveAt(round),
      N = QUICK ? 12 : 20,
      q = wins(kind, round - 1, v.powers, N);
    tries += N;
    lazy += q;
    ok(q <= N / 6, `${kind} is good enough on round ${round} with what one has by then: ${q} of ${N}`);
  }
console.log(`lazy play won ${lazy} of ${tries} tries`);

// ---- 6b. where she makes the line herself, standing at the goal is no answer: at most one in twenty
for (const stage of [6, 8])
  for (const kind of ['near', 'still']) {
    // twenty tries, in the quick run too: with ten, one lucky win would already be more than one in twenty
    const N = 20,
      q = wins(kind, stage, ['fork', 'home'], N);
    ok(q <= N / 20, `${kind} won stage ${stage} ${q} of ${N}`);
  }
// ---- 6c. the end of a line is the best place to begin, with Leap more than ever: from every shape the end gives more than the middle.
// A spiral gives everything from anywhere, that is what it is for; and from the middle nothing leaps
{
  const { muster, placeOf, formOf } = await import('../.checks/thunder-foes.js');
  for (const shape of ['line', 'wave', 'zig', 'hook', 'stairs', 'horns', 'gate', 'arrow', 'snake', 'two'])
    for (const powers of [[], ['fork']]) {
      const from = (u) => {
        const g = create(3, 1, kit({ powers }));
        g.biteT = 1e9;
        g.foes = [];
        muster(g, formOf(g, shape, 28));
        const f = g.form,
          // of the first line, if there are two
          len = f.run.filter((r) => r === f.run[0]).length,
          at = () => placeOf(g, Math.round((len - 1) * u));
        for (let i = 0; i < 100; i++) ((g.b.next = 9), step(g, {}));
        Object.assign(g.p, at());
        for (let i = 0; i < 6; i++) ((g.b.next = 9), step(g, {}));
        step(g, { press: true, held: true });
        for (let i = 0; i < 60 * 3; i++) ((g.b.next = 9), step(g, { held: true }));
        return { n: g.path.lit, leap: g.path.links.some((l) => l.leap) };
      };
      const end = Math.max(from(0).n, from(1).n),
        mid = from(0.5);
      ok(end >= mid.n * (shape === 'two' && !powers.length ? 1 : 1.2), `${shape} with ${powers}: ${end} from the end, ${mid.n} from the middle`);
      ok(!mid.leap, `${shape}: it leapt from the middle`);
    }
}
// ---- 6d. what counts twice on the last crowd of a floor goes ahead to the next floor, and while her own bolt flies nothing hurts her
{
  const g = create(4, 0, kit());
  g.beat = g.pick = g.L.rooms[0].beats.length - 1;
  for (let i = 0; i < 60; i++) step(g, {});
  const b = bot('good', 2);
  g.goal.steps = [1, 2, 3];
  g.goal.need = 1;
  for (let i = 0; i < 60 * 60 && g.room === 0; i++) step(g, b(g));
  ok(g.room === 1 && g.beat > 0, `three times on the last crowd was swallowed: beat ${g.beat}`);
  let struck = 0,
    seen = 0;
  for (let s = 0; s < 6; s++) {
    const q = create(60 + s, 3 + 2 * (s % 4), kit()),
      c = bot('slow', s);
    for (let i = 0; i < 60 * 60 && q.state === 'play'; i++) {
      const air = q.throws.some((t) => t.links.length > 3);
      q.ev.length = 0;
      step(q, c(q));
      if (air) seen++;
      if (air && q.ev.some((e) => e.type === 'hurt' && e.how !== 'fall' && e.how !== 'shock')) struck++;
    }
  }
  ok(seen > 600 && !struck, `${struck} blows while her own bolt flew`);
}

// ---- 7. the way of glass: whoever falls in may try again, and the second way holds like the first
{
  const g = create(2, 2, kit({ wares: { heart: 2 } }), { room: 1 }),
    b = bot('good', 2);
  let falls2 = 0,
    ways = 0;
  for (let i = 0; i < 60 * 200 && g.room < 2 && g.state === 'play'; i++) {
    const inp = b(g);
    // the first way she only looks at
    if (g.glass && !falls2 && ways === 1) {
      const q = g.glass.p[Math.floor(g.glass.p.length / 2)];
      if (g.glass.wait > 0.1 && g.glass.gone === 0) ((g.p.x = q.x), (g.p.z = q.z));
      step(g, {});
    } else step(g, inp);
    for (const e of g.ev) {
      if (e.type === 'glass') ways++;
      if (e.type === 'splash') falls2++;
    }
    g.ev.length = 0;
  }
  ok(falls2 === 1 && ways === 2 && g.room === 2, `glass: fell ${falls2} times, ${ways} ways, now in room ${g.room}`);
}

// ---- 7a. the bolt begins at whoever is nearest to her, also while she holds it and walks along the row; what it has gathered it keeps
let moved = 0;
for (let stage = 0; stage < 14; stage++) {
  let worst = 0,
    lostPlus = 0,
    fewer = 0;
  for (let s = 1; s <= 4; s++) {
    const g = at(s * 17, stage, kit({ wares: { quick: 2, grip: 2 } }));
    g.safe = true;
    for (let i = 0; i < 60 * 20 && !(g.goal && g.beatT > 2.5); i++) step(g, {});
    if (mothy(g) || !g.goal) continue;
    let off = 0,
      plus = 0;
    step(g, { press: true, held: true });
    for (let i = 0; i < 60 * 5 && g.p.hold; i++) {
      // to and fro over the whole floor
      const k = Math.floor(i / 50) % 4,
        lit = g.path.lit,
        from = g.path.links[0]?.e;
      step(g, { held: true, r: k < 2, l: k > 1, u: k === 1, d: k === 3 });
      g.p.inv = 9;
      if (!g.p.lit || !g.path.links.length || g.state !== 'play') continue;
      const d = (e) => Math.hypot(e.x - g.p.x, e.z - g.p.z),
        first = g.path.links[0].e,
        near = g.foes.filter((e) => ['murk', 'brute'].includes(e.kind) && e.st === 'walk' && !(e.fly > 0) && !under(g, e) && d(e) < FIRST).sort((a, b) => d(a) - d(b))[0];
      off = near && d(near) < d(first) - 0.15 ? off + 1 : 0;
      worst = Math.max(worst, off);
      if (from && first !== from) {
        moved++;
        if (g.path.lit < Math.min(lit, g.path.links.length)) fewer++;
      }
      if (g.path.plus < plus) lostPlus++;
      plus = g.path.plus;
    }
  }
  ok(worst <= 10, `stage ${stage}: the bolt hangs on to somebody farther off for ${(worst / 60).toFixed(2)} s`);
  ok(!lostPlus, `stage ${stage}: what the bolt had gathered is gone when its start moves`);
  ok(!fewer, `stage ${stage}: the start moves and the bolt runs back`);
}
ok(moved > 60, `the start moved only ${moved} times`);
// ---- 7b. the nights on the boat: standing still and mashing never get there, and a hand that is slow does; it never lasts for ever
for (let isle = 1; isle < 5; isle++) {
  const go = (kind, s) => {
    const g = create(s * 31, isle * 2, kit({ powers: ['fork'] }), { boat: 0 }),
      b = bot(kind, s);
    let i = 0;
    for (; g.state !== 'over' && i < 60 * 260; i++) {
      step(g, b(g));
      if (g.sail.at > 16) ok(false, `boat ${isle}: a goal went by and nobody said so`);
      g.ev.length = 0;
    }
    return g.state === 'over' && g.p.hp > 0 ? i / 60 : 0;
  };
  for (const k of ['still', 'mash']) ok([1, 2, 3].every((s) => !go(k, s)), `boat ${isle}: ${k} gets there`);
  const t = [1, 2, 3, 4, 5, 6].map((s) => go('casual', s)).filter(Boolean),
    m = t.reduce((a, b) => a + b, 0) / t.length;
  ok(t.length >= 4, `boat ${isle}: casual gets there ${t.length} of 6`);
  ok(m > 40 && m < 130, `boat ${isle}: ${m.toFixed(0)} s`);
}

// ---- 7c. what is new on each night, and what a stranger stumbled over
{
  // the wave: it is heard two seconds before, comes over the side where she is, once for every street, and spares the other side
  let dry = 0,
    wet = 0,
    streets = 0;
  for (let s = 1; s <= 6; s++) {
    const g = create(s * 13, 4, kit(), { boat: 0 });
    g.safe = true;
    let tolls = 0,
      n0 = 0,
      flee = s % 2;
    for (let i = 0; i < 60 * 60 && g.state === 'play'; i++) {
      const m = g.marks.find((q) => q.kind === 'surge'),
        away = m ? -Math.sign(m.x) : 0;
      g.biteT = 9;
      step(g, flee && m ? { l: away < 0, r: away > 0 } : {});
      if (g.sail.n !== n0) ((n0 = g.sail.n), (tolls = 0), streets++);
      for (const e of g.ev) {
        if (e.type === 'toll') {
          ok(++tolls === 1, 'the bell tolls twice for one street');
          ok(g.sail.n > 0, 'the first street has nothing new but itself');
          const q = g.marks.find((v) => v.kind === 'surge');
          ok(q && q.d >= 1.9 && (Math.abs(g.p.x) < 1 || Math.sign(q.x) === Math.sign(g.p.x)), 'the wave says when and where');
        }
        if (e.type === 'hurt' && e.how === 'surge') wet++;
        if (e.type === 'strike' && e.kind === 'surge' && flee) dry += Math.hypot(g.p.x - e.x, g.p.z - e.z) > e.r ? 1 : 0;
      }
      g.ev.length = 0;
    }
  }
  ok(streets > 12 && dry > 5 && wet > 3, `waves: ${streets} streets, ${dry} times out of it, ${wet} times in it`);
}
{
  // a bolt out of the sky that strikes her always counts, also with her hands empty
  const g = create(5, 8, kit(), { boat: 0 });
  let got = 0;
  for (let i = 0; i < 60 * 40 && !got; i++) {
    const m = g.marks.find((q) => q.kind === 'bolt');
    g.biteT = 9;
    step(g, m ? { l: g.p.x > m.x + 0.3, r: g.p.x < m.x - 0.3, u: g.p.z > m.z + 0.3, d: g.p.z < m.z - 0.3 } : {});
    got = g.ev.some((e) => e.type === 'spoil' && e.sky) ? g.p.spoils : 0;
    g.ev.length = 0;
  }
  ok(got === 8, `caught with empty hands: ${got}`);
  for (let i = 0; i < 60 * 3 && !g.p.lit; i++) step(g, { press: !i, held: true });
  ok(g.path.plus >= 8, 'and it is not in the next chain');
}
{
  // Bolt Ride: wherever a road is to be seen and no bolt is in her hand, Shift takes her on it, also right after a dash, and it stands long enough
  let roads = 0,
    rides = 0,
    short = 0;
  for (let s = 1; s <= 10; s++) {
    const g = create(s * 7, 6 + (s % 2), kit({ powers: ['ride'] }), { room: 2 }),
      b = bot('casual', s);
    let since = 0;
    for (let i = 0; i < 60 * 60 && g.state === 'play'; i++) {
      const had = !!g.glow;
      const inp = b(g);
      if (had && g.p.flat <= 0) {
        since++;
        const near = Math.min(...g.glow.p.map((q) => Math.hypot(q.x - g.p.x, q.z - g.p.z))) < 4.8;
        if (near && since >= 60 && !g.p.hold) {
          // one second after the thunder, with the last dash just over
          g.p.dcd = 0.4;
          g.ev.length = 0;
          for (let k = 0; k < 8 && !g.p.ride; k++) step(g, k ? {} : { dash: true });
          ok(g.p.ride || g.state !== 'play', 'the road is there, and does not take her');
          rides++;
          since = -1e9;
          g.ev.length = 0;
          continue;
        }
      }
      step(g, inp);
      if (!had && g.glow) (roads++, (since = 0));
      if (had && !g.glow && since >= 0 && since < 90 && g.state === 'play' && !g.p.ride && !g.ev.some((e) => ['boom', 'ride', 'room'].includes(e.type))) short++;
      g.ev.length = 0;
    }
  }
  ok(roads > 30 && rides > 15 && !short, `${roads} roads, ${rides} ridden, ${short} gone too soon`);
  const g = create(3, 6, kit({ powers: ['ride'] }), { boat: 0 }),
    b = bot('casual', 3);
  let sea = 0;
  for (let i = 0; i < 60 * 30; i++) (step(g, b(g)), (sea += g.glow ? 1 : 0), (g.ev.length = 0));
  ok(!sea, 'a road that leads into the sea');
}
{
  // pink that is drawn hurts, in the light and in the dark: whatever comes down on her takes a heart, or a dash or Firm Paws saves her
  let blows = 0,
    dud = 0,
    trap = 0;
  const danger = (m) => m.kind !== 'bolt' && m.kind !== 'gaze' && m.kind !== 'surge';
  for (const stage of [5, 8, 9])
    for (let s = 1; s <= 8; s++) {
      const kitted = saveAt(stage + 1),
        g = create(s * 13, stage, { wares: kitted.wares, powers: kitted.powers }),
        b = bot('casual', s);
      for (let i = 0; i < 60 * 200 && g.state === 'play'; i++) {
        const was = new Set(g.marks),
          up = g.p.hold,
          hp = g.p.hp,
          dash = g.p.dash > 0 || g.p.dcd > 0;
        step(g, b(g));
        for (const m of was)
          if (m.done && m.t >= m.d && danger(m) && Math.hypot(m.x - g.p.x, m.z - g.p.z) < m.r - 0.05) {
            blows++;
            if (g.p.hp >= hp && !dash && !g.ev.some((e) => e.type === 'guard' || e.type === 'dash')) dud++;
          }
        // with the rod up nothing new comes down on her that a dash does not take her out of
        for (const m of g.marks)
          if (up && g.p.hold && !was.has(m) && danger(m) && m.kind !== 'coil' && Math.hypot(m.x - g.p.x, m.z - g.p.z) < m.r) {
            const pink = g.marks.filter(danger),
              out = Array.from({ length: 16 }, (_, k) => [g.p.x + Math.cos((k * Math.PI) / 8) * 5.1, g.p.z + Math.sin((k * Math.PI) / 8) * 5.1]);
            if (!out.some(([x, z]) => pink.every((q) => Math.hypot(q.x - x, q.z - z) > q.r))) trap++;
          }
        g.ev.length = 0;
      }
    }
  ok(blows > 40 && !dud, `${dud} of ${blows} blows did nothing`);
  ok(!trap, `${trap} times no dash led out`);
  // a dash with a bolt in her hand: the bolt stays, and so does the beginning of her chain
  for (const stage of [1, 5, 7, 9]) {
    const g = create(4, stage, kit());
    let dashes = 0;
    for (let i = 0; i < 60 * 12 && dashes < 3; i++) {
      g.biteT = g.b.next = 9;
      g.marks.length = 0;
      const lit = g.p.lit > 0 && g.path.lit > 2,
        first = g.path.links[0]?.e.id,
        n = g.path.lit;
      step(g, { press: i === 100, held: i >= 100, dash: lit, r: lit && !(dashes % 2), l: lit && !!(dashes % 2) });
      if (lit && g.ev.some((e) => e.type === 'dash')) {
        ok(g.ev.find((e) => e.type === 'dash').lit, 'the dash knows of the bolt');
        for (let k = 0; k < 20; k++) step(g, { held: true });
        ok(g.p.lit && g.path.links[0]?.e.id === first && g.path.lit >= n, `stage ${stage}: the dash broke the chain (${n} to ${g.path.lit})`);
        dashes++;
      }
      g.ev.length = 0;
    }
    ok(dashes > 0, `stage ${stage}: no dash with a bolt`);
  }
  // and in the dark, where the crowd comes to her: the bolt stays, and the number does not fall
  {
    const g = create(4, 9, kit(), { wounds: ISLES[4].fight.beats.findIndex((b) => b.moth) });
    let dashes = 0;
    for (let i = 0; i < 60 * 20 && dashes < 3; i++) {
      ((g.biteT = g.b.next = 9), (g.marks.length = 0));
      const can = mothy(g) && g.p.lit > 0 && promised(g) > 4 && g.p.dcd <= 0,
        n = promised(g);
      step(g, { press: i === 200, held: i >= 200, dash: can, r: i % 240 < 120, l: i % 240 >= 120 });
      if (can && g.ev.some((e) => e.type === 'dash')) {
        for (let k = 0; k < 25; k++) ((g.biteT = g.b.next = 9), step(g, { held: true }));
        ok(!g.p.lit || promised(g) >= n, `in the dark the dash cost her ${n - promised(g)}`);
        ok(g.p.lit || g.throws.length, 'in the dark the dash cost her the bolt');
        dashes++;
      }
      g.ev.length = 0;
    }
    ok(dashes > 0, 'no dash in the dark');
  }
  // as hands do it: pink comes, first the arrow, then Shift, whichever way. Not one link goes out, then or a second later
  for (const way of ['l', 'r', 'd']) {
    const g = create(4, 5, kit());
    for (let i = 0; i < 60 * 9 && !(g.p.lit && g.path.lit > 4); i++) ((g.biteT = g.b.next = 9), (g.marks.length = 0), step(g, { press: i === 200, held: i >= 200 }));
    const ids = g.path.links.slice(0, g.path.lit).map((l) => l.e.id);
    g.marks.push({ x: g.p.x, z: g.p.z, r: 1.9, t: 0, d: 1.2, kind: 'leap' });
    for (let i = 0; i < 70; i++) ((g.biteT = g.b.next = 9), step(g, { held: true, dash: i === 8, [way]: i < 20 }));
    const now = g.path.links.slice(0, g.path.lit).map((l) => l.e.id);
    ok(g.p.lit && ids.length > 4 && ids.every((id) => now.includes(id)), `fleeing ${way} turned the chain: ${ids} to ${now}`);
  }
}
{
  // the dark of the Storm: three throws, no two alike
  const legs = ISLES[4].fight.beats.filter((b) => b.moth).map((b) => b.leg);
  assert.deepEqual(legs, ['near', 'other', 'guard']);
  n++;
  for (const [i, leg] of legs.entries()) {
    const g = create(6, 9, kit(), { wounds: ISLES[4].fight.beats.findIndex((b) => b.moth) + i });
    const far = (s) => Math.hypot(s.x - g.p.x, s.z - g.p.z);
    for (let k = 0; k < 600 && !(g.goal && mothy(g)); k++) step(g, {});
    ok(g.goal?.spots.length === 1, `${leg}: ${g.goal?.spots.length} legs to go for`);
    const d = g.b.spots.map(far);
    ok(leg === 'other' ? far(g.goal.spots[0]) >= Math.max(...d) - 1.5 : far(g.goal.spots[0]) <= Math.min(...d) + 1.5, `${leg}: the wrong leg`);
  }
}
{
  // too short because of a gap in the row says so, and says where
  const g = create(5, 1, kit());
  let e = null;
  for (let i = 0; i < 60 * 20 && !g.goal; i++) step(g, {});
  for (let i = 0; i < 60 * 9 && !e; i++) {
    g.biteT = g.b.next = 9;
    // everybody beyond the fourth is taken a long jump away
    const row = g.path.links;
    if (g.p.lit && g.path.lit === 4 && !e) {
      const on = new Set(row.slice(0, 4).map((l) => l.e.id)),
        end = row[3].e;
      g.foes = g.foes.filter((f) => on.has(f.id));
      row.length = 4;
      g.foes.push({ ...end, id: 9999, x: end.x + 7, z: end.z });
      const gap = gapOf(g);
      ok(gap && Math.abs(gap.at.x - end.x - 3.5) < 0.6, 'the gap is not seen');
      g.foes.at(-1).x = end.x + 1.5;
      ok(!gapOf(g), 'whoever lets go too early has no gap');
      e = 1;
      break;
    }
    step(g, { press: !i, held: true });
  }
  ok(e, 'no chain of four');
}
{
  // whoever comes off the boat has three quiet seconds; and a thief who was hunted for long is out of breath
  for (const stage of [2, 4, 6, 8]) {
    const g = create(9, stage, kit(), { room: 0 });
    let first = 0;
    for (let i = 0; i < 60 * 9 && !first; i++) {
      step(g, {});
      if (g.foes.length || g.marks.length) first = i / 60;
      g.ev.length = 0;
    }
    ok(first >= 2.9 && first < 3.5, `stage ${stage}: quiet for ${first.toFixed(1)} s`);
  }
  const run = (late) => {
    const g = create(4, 0, kit(), { room: 1 });
    for (let i = 0; i < 60 * 3; i++) step(g, {});
    g.beatT += late;
    g.safe = true;
    let way = 0;
    for (let i = 0; i < 60 * 8; i++) {
      const { x, z } = g.thief;
      g.biteT = 9;
      step(g, {});
      way += Math.hypot(g.thief.x - x, g.thief.z - z);
    }
    return way / 8;
  };
  const [fresh, tired] = [run(0), run(60)];
  ok(tired < fresh * 0.75 && tired > 0.5, `the thief: ${fresh.toFixed(1)} a second, and tired ${tired.toFixed(1)}`);
}
{
  // Firm Paws: the rod takes one blow in a fight, and from the second step on the bolt stays with her, though the blow counts;
  // Long Arm: two more from the second step on
  const g = create(6, 5, kit({ wares: { grip: 2, reach: 3 } }));
  g.p.hp = 6;
  for (let i = 0; i < 60 * 4; i++) ((g.p.inv = 1), step(g, {}));
  let kept = 0;
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i < 90 && !g.p.lit; i++) ((g.p.inv = 1), step(g, { press: !i, held: true }));
    ok(g.path.plus >= 4, 'what Long Arm adds is not in the chain');
    g.p.inv = g.p.calm = 0;
    const hp = g.p.hp;
    g.marks.push({ x: g.p.x, z: g.p.z, r: 3, t: 1, d: 1, kind: 'stamp' });
    g.ev.length = 0;
    for (let i = 0; i < 9 && !g.ev.some((e) => e.type === 'guard' || e.type === 'hurt'); i++) step(g, { held: true });
    ok(g.ev.some((e) => e.type === (k ? 'hurt' : 'guard')) && g.p.hp === hp - (k ? 1 : 0), 'the rod takes the first blow, and only that one');
    kept += g.p.lit > 0 ? 1 : 0;
    for (let i = 0; i < 90; i++) ((g.p.inv = 1), step(g, {}));
  }
  ok(kept === 3, `Firm Paws kept ${kept} bolts of 3`);
}
{
  // the stall: from the fifth round on every visit has something one can pay for, and at least two of them a choice.
  // The coins are what the casual bot has after each round on the whole road (tests/thunder-road.mjs)
  const purse = [0, 285, 400, 690, 900, 850, 1050, 1200, 1500, 1580],
    can = purse.map((coins, i) => (i ? ['reach', 'heart', 'quick', 'grip'].filter((w) => ((s) => costOf(s, w) && costOf(s, w) <= coins)(saveAt(i))).length : 0));
  ok(can.slice(5).every((n) => n > 0) && can.slice(5).filter((n) => n > 1).length >= 2, `what the stall offers after each round: ${can.slice(1)}`);
}

// ---- 8. the save
{
  for (const raw of [null, '', '{', '[]', '7', '{"v":2}', '{"v":1,"coins":"x","stage":-4,"powers":[3,"fork"],"wares":{"reach":99},"best":7}']) {
    const s = parseSave(raw);
    ok(s.coins === 0 && s.stage === 0 && !s.powers.length && s.look === 'lime' && s.best.length === 5, `a damaged save came through: ${raw}`);
    ok((s.wares.reach ?? 0) <= 3, 'more of a ware than there is');
  }
  const s = freshSave(),
    end = (o) => settle(s, { stage: 0, hard: false, win: true, won: 0, best: 0, from: 0, time: 60, throws: 9, ...o });
  end({ win: false, won: 100, from: 2 });
  ok(s.lost === 1 && s.from === 2 && s.stage === 0 && s.coins === 100, 'a loss keeps the coins and the room');
  end({ won: 400 });
  ok(s.stage === 1 && !s.lost && !s.from, 'a win goes on');
  const c = costOf(s, 'reach');
  ok(buy(s, 'reach') && s.coins === 500 - c && s.wares.reach === 1, 'buying');
  s.coins = 0;
  ok(!buy(s, 'heart') && !s.wares.heart, 'nothing is had for nothing');
  for (let i = 1; i < 10; i++) end({ stage: i });
  ok(owned(s).length >= 4 && s.powers.length === 2, 'powers come with the beasts, two are carried');
  const third = owned(s).find((p) => !s.powers.includes(p.id)).id,
    was = [...s.powers];
  const looks = s.looks.length;
  ok(!dye(s, 'ember'), 'a colour is a present, not to be had before');
  ok(gift(s, 0) && !gift(s, 0) && s.look === 'ice' && s.looks.length === looks + 1, 'the stall gives once');
  for (let i = 1; i < 11; i++) {
    const q = saveAt(i);
    ok(q.stage === i - 1 && q.powers.length === Math.min(2, (i - 1) >> 1), `round ${i} begins with what is there by then`);
    assert.deepEqual(parseSave(JSON.stringify(q)).stage, q.stage);
  }
  ok(!carry(s, third), 'a third is not taken');
  assert.deepEqual(s.powers, was, 'and nothing was taken off');
  assert.deepEqual(parseSave(JSON.stringify(s)), s, 'the save comes back as it went');
  n += 2;
}
{
  // the night on the boat comes once, before the island, and a lost one goes on from where it was
  const s = freshSave();
  s.stage = 2;
  ok(sailsTo(s, 2) && !sailsTo(s, 2, true) && !sailsTo(s, 3) && !sailsTo(freshSave(), 0), 'the boat comes at the wrong time');
  sailed(s, { isle: 1, win: false, won: 40, best: 9, from: 3, time: 30, throws: 5 });
  ok(sailsTo(s, 2) && s.from === 3 && s.lost === 1 && s.coins === 40, 'a lost night is not gone on with');
  sailed(s, { isle: 1, win: true, won: 10, best: 19, from: 0, time: 30, throws: 5 });
  ok(!sailsTo(s, 2) && !s.from && !s.lost && s.coins === 50 && s.stage === 2, 'a night that is over comes again');
  ok(!sailsTo(parseSave(JSON.stringify(s)), 2), 'the save forgets the boat');
  const old = JSON.parse(JSON.stringify(s));
  delete old.sea;
  old.from = 1;
  ok(!sailsTo(parseSave(JSON.stringify(old)), 2) && parseSave(JSON.stringify(old)).from === 1, 'an old save loses its place');
  for (let r = 1; r < 11; r++) ok(sailsTo(saveAt(r), r - 1) === (r > 1 && r % 2 === 1), `round ${r} and the boat`);
}
// ---- Bolt Ride never takes the bolt away: with one in hand Shift stays the dash that keeps it, and a ride ends with a moment of calm
{
  const at = (held) => {
    const g = create(3, 9, kit({ powers: ['fork', 'ride'] }));
    for (let i = 0; i < 60; i++) step(g, {});
    if (held) {
      step(g, { press: true, held: true });
      for (let i = 0; i < 30; i++) step(g, { held: true });
    }
    g.glow = { t: 3, p: Array.from({ length: 8 }, (_, k) => ({ x: g.p.x + k * 1.2, z: g.p.z })) };
    step(g, { held, dash: true });
    return g;
  };
  const a = at(true);
  ok(!a.p.ride && a.p.hold && a.p.dash > 0, 'with a bolt in hand Shift became a ride');
  const b = at(false);
  ok(b.p.ride, 'without a bolt the bright road did not take her along');
  for (let i = 0; i < 60 && b.p.ride; i++) step(b, {});
  ok(!b.p.ride && b.p.calm > 0.5, 'a ride ended without a moment to look round');
}

console.log(`thunder: ${n} checks passed`);
