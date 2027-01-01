// Definitely Not Sheep: nothing untrue on the screen. Rules that hold in every tick, watched over many runs of bots and of any keys.
// What is asked here is worked out anew from the places of things, or from what happens next, never by the words' own reasons.
import assert from 'node:assert/strict';
import { player } from '../.checks/sheep-bot.js';
import { AIR, BELIEVE, CARRY, CHUTE, COME, HERD, LEAP, NONE, ROLL, SEAT, SHUT, TICK, create, here, step } from '../.checks/sheep-game.js';
import { shown, speak, voice } from '../.checks/sheep-words.js';

const arg = (k, d) => Number(process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d),
  N = arg('n', 6),
  SECS = arg('secs', 150),
  said = {},
  wrong = new Map();
const D = (a, b, c, d) => Math.hypot(a - c, b - d);
/** the same side of every wall? walked in small steps: from here to there without touching anything */
const open = (g, x, z) => {
  const { f, p } = g,
    n = Math.ceil(D(x, z, p.x, p.z) / 0.8);
  for (let i = 0; i <= n; i++) {
    const u = i / (n || 1),
      X = x + (p.x - x) * u,
      Z = z + (p.z - z) * u,
      d = D(X, Z, f.gap.x, f.gap.z);
    if (d > f.gap.r0 + 4 && d < f.gap.r1 - 4) return false;
    if (D(X, Z, f.rock.x, f.rock.z) < f.rock.r - 5 && D(X, Z, f.rock.hollow.x, f.rock.hollow.z) > f.rock.hollow.r + 4) return false;
    const c = Math.cos(f.barn.yaw),
      s = Math.sin(f.barn.yaw),
      a = (X - f.barn.x) * c + (Z - f.barn.z) * s,
      b = (Z - f.barn.z) * c - (X - f.barn.x) * s;
    for (const [w, h, o, m, k] of [
      [a, f.barn.hx, b, f.barn.hz, 0],
      [b, f.barn.hz, a, f.barn.hx, 1],
    ])
      if (Math.abs(Math.abs(w) - h) < 0.45 && Math.abs(o) < m - 0.5 && !(f.door.open && !k && w > 0 && Math.abs(o) < 8.6)) return false;
  }
  return true;
};
let ticks = 0,
  rings = 0,
  strays = 0,
  longest = 0;
function watch(name, seed, make) {
  const g = make(),
    bot = player(name, seed),
    v = voice(),
    apart = new Float32Array(g.a.x.length),
    ground = new Float32Array(g.a.x.length),
    px = new Float32Array(g.a.x.length),
    pz = new Float32Array(g.a.x.length),
    ps = new Uint8Array(g.a.x.length),
    { a, b, p, f } = g,
    bad = (rule, what) => {
      const k = `${rule}: ${what}`;
      if (!wrong.has(k)) wrong.set(k, `${name} ${seed} at ${g.time.toFixed(2)} s, ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
    };
  const log = [];
  let ring = null,
    keys = '',
    promise = null,
    news = null,
    hp = f.door.hp;
  while (g.time < SECS && !(g.out > 7.5)) {
    let inp = bot(g);
    // a promise is tried out: the word says X does this
    const word = shown(g, v),
      told = [word.word?.text, word.tip].find((t) => t?.startsWith('X: '))?.slice(3).replace('!', '');
    if (told && !promise && g.want <= 0) {
      inp = { ...inp, ...g.inp, hold: true, deed: true, pick: -1 };
      promise = { told, t: g.time };
    } else if (promise) inp = { ...inp, hold: true, deed: false, pick: -1 };
    g.ev = [];
    const n0 = g.count;
    step(g, inp);
    speak(g, v, inp, TICK);
    ticks++;
    const s = shown(g, v),
      w = s.word?.text ?? '';
    // (nobody is told to hold what is held, or to let go of what is not)
    for (const t of [s.tip, w]) if (inp.hold ? /hold space/i.test(t) : /let go of space/i.test(t)) bad('space', `${t}, and it ${inp.hold ? 'is' : 'is not'} held`);
    // ---- one flock, one number ----
    let mine = 0,
      seated = 0,
      held = 0,
      away = 0;
    for (let i = 0; i < a.n; i++) {
      if (a.mine[i]) mine++;
      if (ps[i] === HERD && (a.st[i] === HERD || a.st[i] === COME) && D(a.x[i], a.z[i], px[i], pz[i]) > 3) bad('jump', 'one is suddenly somewhere else');
      px[i] = a.x[i];
      pz[i] = a.z[i];
      ps[i] = a.st[i];
      if (a.mine[i] && a.tag[i]) bad('number', 'one is with her and astray');
      if (a.st[i] === SEAT) seated++;
      if (!a.mine[i] && !a.tag[i]) continue;
      const kept = a.st[i] === CARRY || a.st[i] === SHUT;
      if (kept) held++;
      // (whoever is as good as in has no number of its own)
      else if (a.tag[i] && !here(g, i)) away++;
      if (kept || a.st[i] === SEAT || a.st[i] === LEAP || a.st[i] === CHUTE || b.alt > 0.4 || g.drop > 0 || g.out > 0) {
        if (a.st[i] !== LEAP) apart[i] = 0;
        else apart[i] += TICK;
      } else if (open(g, a.x[i], a.z[i]) && (b.on || D(a.x[i], a.z[i], p.x, p.z) < g.R * 2 + 22)) apart[i] = 0;
      else apart[i] += TICK;
      longest = Math.max(longest, apart[i]);
      if (apart[i] > 3) bad('left behind', `state ${a.st[i]} for more than 3 s`);
      // the same without the time in the air while the beast falls apart
      ground[i] = apart[i] && a.st[i] !== AIR ? ground[i] + TICK : 0;
      if (a.mine[i] && a.st[i] === HERD && ground[i] > 1) bad('number', 'counted, but behind a wall');
    }
    if (s.n !== mine) bad('number', `the counter says ${s.n}, ${mine} are with her`);
    if (b.on && !b.job && (seated !== mine || b.n !== mine)) bad('number', `the beast is ${b.n}, ${seated} sit, ${mine} are hers`);
    const shownAway = s.strays.reduce((x, o) => x + o.n, 0);
    if (s.strays.length < 6 && shownAway !== held + away) bad('strays', `${shownAway} shown, ${held + away} are`);
    strays += away;
    for (const e of g.ev) {
      if ((e.type === 'baa' || e.type === 'stand') && e.n !== g.count && e.n !== n0) bad('number', `${e.type} of ${e.n}, the counter says ${g.count}`);
      if (e.type === 'break' || (e.type === 'clang' && f.door.hp !== hp)) {
        if (hp - f.door.hp !== n0) bad('number', `the door felt ${hp - f.door.hp}, the counter said ${n0}`);
      }
    }
    hp = f.door.hp;
    // ---- the ring on the ground ----
    // (asked to fall through a roof it goes there, and nowhere else)
    const now = `${inp.x} ${inp.z} ${inp.hold} ${b.over}`;
    if (now !== keys) ring = null;
    keys = now;
    if (s.ring3) {
      const { x, z } = s.ring3,
        d = D(x, z, f.gap.x, f.gap.z);
      rings++;
      if (d > f.gap.r0 && d < f.gap.r1) bad('ring', 'over the gap');
      if (D(x, z, f.rock.x, f.rock.z) < f.rock.r) bad('ring', 'in the thorns');
      if (Math.abs(x) > 116 || Math.abs(z) > 86) bad('ring', 'on the fence');
      if (ring && D(ring.x, ring.z, x, z) > 0.8) bad('ring', 'it wanders though nobody steers');
      ring = { x, z };
    }
    if (g.ev.some((e) => e.type === 'touch')) {
      if (ring && D(ring.x, ring.z, p.x, p.z) > 0.8) bad('ring', `came down ${D(ring.x, ring.z, p.x, p.z).toFixed(1)} beside it`);
      ring = null;
    }
    // ---- words ----
    if (w) said[w.replace(/\d+/g, 'n')] = 1 + (said[w.replace(/\d+/g, 'n')] ?? 0);
    if (s.tip) said[`(${s.tip})`] = 1 + (said[`(${s.tip})`] ?? 0);
    const wolves = g.packs.flatMap((k) => k.w).filter((o) => o.st === 'here' && D(o.x, o.z, p.x, p.z) < 53),
      barn = D(p.x, p.z, f.barn.x, f.barn.z),
      rock = D(p.x, p.z, f.rock.x, f.rock.z),
      crack = D(p.x, p.z, 59, -13),
      is = (t) => w.startsWith(t);
    if (is('Shut') && (f.door.hp <= 0 || (b.on && b.kind === 0) || D(p.x, p.z, f.door.x, f.door.z) > 36)) bad('word', 'Shut, and it is open, far off, or said to the bull');
    if (is('Only the door') && (f.door.hp <= 0 || barn > 50 || !b.on || b.kind !== 0 || D(p.x, p.z, f.door.x, f.door.z) > 27)) bad('word', 'Only the door gives, but not to the bull before the door');
    if (is('Three bells') && (f.gate.open || D(p.x, p.z, f.gate.x, f.gate.z) > 28)) bad('word', 'Three bells, far from the gate or after them');
    if (is('Thorns') && (rock > f.rock.r + 36 || barn < 30)) bad('word', 'Thorns, and there are none');
    if (is('Too wide') && (crack > 48 || (b.on && b.kind === 1))) bad('word', 'Too wide, for the snake or far from the gap');
    if (is('Too wide') && g.kind === 1) bad('word', 'too wide, said to the snake');
    if (is('Hold Space') && b.on) bad('word', 'told to hold Space, which she does');
    if (is('No ground') && (Math.abs(D(p.x, p.z, f.gap.x, f.gap.z) - 25) > 34 || (b.on && b.kind === 2))) bad('word', 'No ground, and there is, or it flies');
    if (is('Too small') && (!wolves.length || g.count >= BELIEVE || w !== `Too small: ${s.n} of ${BELIEVE}`)) bad('word', `${w}, with ${s.n} and ${wolves.length} wolves`);
    if (s.bubble?.text === 'ha ha ha') {
      const o = wolves.find((q) => q.x === s.bubble.x && q.z === s.bubble.z);
      if (!o) bad('bubble', 'over nobody');
      if (b.on && g.count >= BELIEVE) bad('bubble', 'laughing at something that big');
    }
    // big news is read to the end, and no hint beside it
    if (news && g.time - news.t < 1.85 && w !== news.w && !(g.out > 0)) bad('news', `${news.w}, and after ${(g.time - news.t).toFixed(1)} s ${w || 'nothing'}`);
    // (but for the one that has to stay for as long as she glides)
    if (news && g.time - news.t < 2 && s.tip && s.tip !== '1: fall as a bull') bad('news', `${s.tip} beside ${news.w}`);
    for (const e of g.ev) if (e.type === 'bell' || e.type === 'done') news = { w, t: g.time };
    // the number and what it says it has just done
    log.push([g.time, s.n - n0]);
    while (log.length && log[0][0] < g.time - 12) log.shift();
    if (s.n !== n0 && Math.sign(s.delta) !== Math.sign(s.n - n0)) bad('number', `it went by ${s.n - n0} and says ${s.delta}`);
    if (s.delta && !log.some((_, i) => log.slice(i).reduce((x, o) => x + o[1], 0) === s.delta)) bad('number', `says ${s.delta}, and that never happened`);
    if (s.door && (s.door.n !== f.door.hp || f.door.hp <= 0)) bad('door', 'another number than it takes');
    if (s.gate && f.gate.open) bad('gate', 'says shut, and is open');
    if (is('One bell') && g.bells.filter((o) => o.rung).length !== 1) bad('word', w);
    if (is('Two bells') && g.bells.filter((o) => o.rung).length !== 2) bad('word', w);
    if (is('The gate') && (g.bells.some((o) => !o.rung) || g.out)) bad('word', w);
    if (s.tip.startsWith('Hold Space') && b.on) bad('tip', 'hold Space, and she does');
    if (s.tip.startsWith('Run at') && !(b.on && g.count < BELIEVE && g.packs.some((k) => k.tower && D(k.w[0].x, k.w[0].z, p.x, p.z) < 48))) bad('tip', 'run at whom?');
    if (s.tip.startsWith('Arrows') && Math.hypot(p.vx, p.vz) > 5 && v.ran > 1) bad('tip', 'run, and she does');
    // ---- promises ----
    if (promise) {
      const got = g.ev.map((e) => ({ charge: 'charge', strike: 'strike', flap: 'fly', baa: 'baa' })[e.type]).find(Boolean);
      if (got) {
        if (got !== promise.told) bad('promise', `X: ${promise.told}, and it did ${got}`);
        promise = null;
      } else if (g.time - promise.t > 0.6) {
        bad('promise', `X: ${promise.told}, and nothing came`);
        promise = null;
      }
    }
    // ---- faces ----
    let i = 0;
    for (const k of g.packs)
      for (const o of k.w) {
        const t = s.faces[i++];
        if (t === 'terror' && o.st !== 'flee' && !(b.on && s.n >= BELIEVE)) bad('face', 'afraid of nothing');
        if (t === 'laugh' && ((b.on && s.n >= BELIEVE) || o.st !== 'here')) bad('face', 'laughs at something big');
        if (t && o.st === 'gone') bad('face', 'of a wolf that is gone');
      }
    if (s.act === 'baa' && !wolves.length && b.kind) bad('tile', 'baa, and nobody to hear it');
  }
  return g;
}
// no bot breaks the door right after a wall has said no, so here it is done: the word must be gone in the same tick
for (const [kind, x, z, dx, dz, text] of [
  [0, -59, 3.5, -0.75, -0.66, 'Only the door gives'],
  [1, -36, 6, -1, -1, 'Shut tight'],
]) {
  const g = create(5, { start: 230 }),
    v = voice(),
    inp = { ...NONE, x: dx, z: dz, hold: true };
  g.packs = [];
  g.kind = kind;
  Object.assign(g.p, { x, z, yaw: Math.atan2(dz, dx) });
  const go = () => {
    g.ev = [];
    step(g, inp);
    speak(g, v, inp, TICK);
    return shown(g, v).word?.text;
  };
  let w;
  for (let i = 0; i < 420 && w !== text; i++) w = go();
  assert.equal(w, text, `${text}: never said`);
  assert.equal(go(), text, 'and it stands');
  g.f.door.hp = 0;
  g.f.door.open = true;
  assert.notEqual(go(), text, `${text}: still there after the door`);
}
const from = (seed) => () => {
  const g = create(seed);
  // in every second run the first pack has fled long ago, and the tower comes in a moment
  if (seed % 2 === 0) Object.assign(g, { back: 18, stood: 9 });
  return g;
};
for (const [name, runs] of [
  ['good', N],
  ['casual', N],
  ['chaos', N * 3],
  ['random', N * 2],
  ['loose', 2],
  ['bull', 2],
  ['snake', 2],
  ['crane', 2],
]) {
  let bells = 0;
  for (let s = 1; s <= runs; s++) bells += watch(name, s, from(s)).stats.bells.length;
  console.log(`${name.padEnd(7)} ${runs} runs, ${(bells / runs).toFixed(1)} bells`);
}
void NONE, ROLL;
console.log(Object.entries(said).sort((x, y) => y[1] - x[1]).map(([k, c]) => `${k} ${(c * TICK).toFixed(0)} s`).join(' | '));
console.log(`${ticks} ticks, ring in ${rings}, longest anybody was left behind ${longest.toFixed(2)} s`);
for (const [k, o] of wrong) console.log(`NOT ${k} (${o})`);
assert.equal(wrong.size, 0, `${wrong.size} untrue things`);
console.log('nothing untrue');
