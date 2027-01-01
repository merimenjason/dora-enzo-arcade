// Definitely Not Sheep: everything the screen claims, worked out from the rules, without a page. A word stands exactly as long as it is
// true: each has its reason, asked in every tick, and goes the moment the reason does. tests/sheep-true.mjs watches it over many runs.
import { BULL, CRANE, SNAKE } from './sheep-beast.js';
import { awake } from './sheep-sleep.js';
import { hookNear } from './sheep-hook.js';
import { netAt, onIce, toPier, torn } from './sheep-lake.js';
import { alive } from './sheep-siege.js';
import { SLAM, roofAhead } from './sheep-slam.js';
import { ALL, strong } from './sheep-crowd.js';
import { latchNear, reachOf } from './sheep-latch.js';
import { SHIELDS, WOODEN, above, across, barnAt, doorAt, gapAt, inBarn, inRock, off, onThin, rockAt, shore, type How } from './sheep-field.js';
import { COME, FLOOR, LEAP, BELIEVE, does, free, here, landing, type Act, type Ev, type Game, type Input } from './sheep-game.js';
import { aim, ear, held as isHeld, pasture, takes } from './sheep-road.js';
import type { Huh } from './sheep-answer.js';
import { station } from './sheep-castle.js';
import { LEGS } from './sheep-flight.js';
import { APART, BOTH, CALLS, FIGHTS, FLIES, GROWS, HOME, HUSH, MANY, REACH, SITS, before, hovers, offers, sore } from './sheep-high.js';
import { belly, holdAt, safe, wants, warned } from './sheep-slope.js';
import { TOWER, needOf, thought, wolvesNear, type Thought } from './sheep-wolves.js';

const { hypot, abs, max, min, sqrt } = Math;
export const DOES: Record<Act, string> = { none: '', charge: 'charge', strike: 'strike', fly: 'fly', baa: 'baa!' };
const BY: Act[] = ['charge', 'strike', 'fly'];
interface Word {
  id: number;
  text: string;
  size: number;
  /** at the longest */ ms: number;
  /** big news: nobody takes its place for two seconds, and no hint beside it */ big: boolean;
  /** a picture beside it: a beast 0..2, or the wolf's face */ pic: number | 'wolf' | 'door' | 'horn' | null;
  /** still true? A new text = true, but the number has changed */ holds: () => boolean | string;
  /** written on the thing itself; else in the middle */ at: { x: number; z: number } | null;
}
export interface Voice {
  id: number;
  now: Word | null;
  age: number;
  /** what she has done so far, for the hints */ ran: number;
  stood: number;
  deeds: number;
  picked: number;
  /** seconds since the last deed, since the last other beast */ since: number;
  /** a flight that goes to a roof */ over: boolean;
  /** how often everybody has been called, and has flown */ called: number;
  flown: number;
  /** when something last gave way */ broke: number;
  /** the tower's own opinion of itself */ boast: number;
  /** what the number has just done, and how long ago */ sum: number;
  ago: number;
  n: number;
  /** a baa that was too small: said when the baa has faded, unless something came of it after all */ small: number;
  /** how often they have said baa, and how long the next line still waits */ baas: number;
  wait: number;
  /** when they said it for the first time */ first: number;
  /** what the two still have to say, and what one of them is saying */ lines: [number, string][];
  line: { who: number; text: string; t: number } | null;
  /** lines that have been said */ told: string[];
}
/** seconds big news stands, whatever else happens */
const NEWS = 2;
export const voice = (): Voice => ({ id: 0, now: null, age: 0, ran: 0, stood: 0, deeds: 0, picked: 0, since: 99, over: false, called: 0, flown: 0, broke: -9, boast: 0, sum: 0, ago: 9, n: -1, lines: [], line: null, told: [], baas: 0, first: -99, wait: 0, small: 0 });
export interface Stray {
  x: number;
  z: number;
  n: number;
  /** a wolf has them */ held: boolean;
}
export interface Shown {
  /** the word in the middle */ word: { id: number; text: string; size: number; pic: number | 'wolf' | 'door' | 'horn' | null; at: { x: number; z: number } | null } | null;
  /** what to press */ tip: string;
  n: number;
  kind: number;
  on: boolean;
  act: Act;
  /** the tile is lit: it would answer now */ free: boolean;
  /** what the tile says */ deed: string;
  /** nothing is to be done but this one thing: only its key is there */ calm?: 'x' | 'space' | 'none';
  /** how full its ring is, 0 = none */ ring: number;
  faces: (Thought | null)[];
  /** hers, but not with her */ strays: Stray[];
  ring3: { x: number; z: number } | null;
  /** somebody says something: what, and over which head */ bubble: { text: string; x: number; y: number; z: number } | null;
  /** Dora (0) or Enzo (1) says something, over their own head */ talk: { who: number; text: string } | null;
  /** beside the number, for a moment: how many came or went */ delta: number;
  /** a shut door: what it still takes */ door: { x: number; z: number; n: number; how: How } | null;
  /** the shut gate says why: three bells, or so many sheep */ gate: { x: number; z: number; need: number; how: How | 'ice' } | null;
  /** the road: what comes next and what it takes (0 = anybody) */ aim: { x: number; z: number; need: number; how: How | 'crack' | 'down' | 'hook' | 'over' | 'his' | ''; who?: string; /** the beast it takes */ kind?: number } | null;
  /** too few for that: where some are grazing */ wild: { x: number; z: number; n: number } | null;
  /** new wool from this place */ wool: number;
}
const door = (g: Game) => {
    const o = doorAt(g.f, g.p.x, g.p.z);
    return o ? hypot(g.p.x - o.x, g.p.z - o.z) : 1e9;
  },
  mouth = (g: Game) => {
    const q = rockAt(g.f, g.p.x, g.p.z);
    if (!q || !q.way.length) return 1e9;
    const { way } = q,
      e = way[way.length - 2],
      d = hypot(g.p.x - way[1].x, g.p.z - way[1].z);
    return q.hollow ? d : min(d, hypot(g.p.x - e.x, g.p.z - e.z));
  },
  /** how far from the nearest thing with a number on it */
  near = (g: Game) => min(door(g), g.f.gate.open ? 1e9 : hypot(g.p.x - g.f.gate.x, g.p.z - g.f.gate.z)),
  /** how far from the nearest machine of the wolves, of one kind or of any */
  machine = (g: Game, kind = -1) => (g.siege?.E ?? []).reduce((d, e) => (alive(e) && (kind < 0 || e.kind === kind) ? min(d, hypot(e.x - g.p.x, e.z - g.p.z)) : d), 1e9),
  size = (g: Game) => (g.b.on ? (g.b.kind === SNAKE ? 3 : g.b.q!.s * 6) : 1),
  watched = (g: Game) => g.packs.some((k) => k.w.some((w) => w.st === 'here' && thought(g, w))),
  /** how far from the thorns: from the rock outside, from the wall inside */
  thorns = (g: Game) => {
    const { p } = g,
      q = rockAt(g.f, p.x, p.z);
    if (!q) return 1e9;
    return q.hollow && inRock(g.f, p.x, p.z) === 2 ? q.hollow.r - hypot(p.x - q.hollow.x, p.z - q.hollow.z) : off(q, p.x, p.z);
  },
  /** how far from the edge of the gap */
  brink = (g: Game) => {
    if (g.f.isles.length) return abs(shore(g.f, g.p.x, g.p.z));
    const e = g.f.rifts.reduce((d, r) => (r.on ? min(d, abs(abs(across(r, g.p.x, g.p.z)) - r.half)) : d), 1e9);
    if (e < 1e9) return e;
    const q = gapAt(g.f, g.p.x, g.p.z);
    if (!q) return 1e9;
    const d = hypot(g.p.x - q.x, g.p.z - q.z);
    return min(abs(d - q.r1), abs(d - q.r0));
  };
/** a word for a no: why, and how long that stays so */
function no(g: Game, v: Voice, e: Extract<Ev, { type: 'shy' }>): [string, Word['holds'], (number | 'door' | 'horn' | null)?] | null {
  const { b, f } = g,
    far = size(g) + 7;
  switch (e.why) {
    case 'shut':
      // no word, but who can do it
      return ['Shut tight', () => door(g) < 11 + far && !(b.on && b.kind === BULL), BULL];
    case 'wall':
      // only the bull is told where to push, and only when the door is in the picture
      if (!(b.on && b.kind === BULL && door(g) < 30)) return null;
      return ['Only the door gives', () => b.on && b.kind === BULL && door(g) < 26 && inBarn(f, g.p.x, g.p.z, far + 3)];
    case 'shield':
      return ['Shields!', () => machine(g, SHIELDS) < 14 + far && !(b.on && b.kind === SNAKE), SNAKE];
    case 'heavy':
      return ['Too heavy to pull', () => machine(g) < 26 + far && b.on && b.kind === SNAKE, BULL];
    case 'roof':
      if (e.what === 'gate') return [g.place.shut ?? 'It opens with the mill', () => !g.f.gate.open && near(g) < 14 + far];
      return ['No door. From above!', () => !b.alt && !!barnAt(f, g.p.x, g.p.z, 14 + far), CRANE];
    case 'fence':
      return ['The gate is the way out', () => !b.on && f.holes.some((h) => hypot(h.x - g.p.x, h.z - g.p.z) < 16)];
    case 'net':
      return [`Still in a net: ${torn(g)} of ${g.lake!.cut.length} torn`, () => toPier(g) < 26 && torn(g) < g.lake!.cut.length, BULL];
    case 'solid':
      return ['Too thick', () => b.on && b.kind === BULL && !b.deed];
    case 'few': {
      const need = e.need ?? 0;
      if (g.lake && e.what === 'gap') return [`Too small: ${strong(g)} of ${need}`, () => strong(g) < need && toPier(g) < 26 && `Too small: ${strong(g)} of ${need}`, SNAKE];
      if (e.what === 'engine') return [`Too small: ${strong(g)} of ${need}`, () => strong(g) < need && machine(g, WOODEN) < 22 + far && `Too small: ${strong(g)} of ${need}`, 'horn'];
      return [`Too small: ${strong(g)} of ${need}`, () => strong(g) < need && near(g) < 14 + far && `Too small: ${strong(g)} of ${need}`, 'door'];
    }
    case 'ear':
      return ['It opens to a voice', () => !!ear(g, 26 + far), 'horn'];
    case 'push':
      return ['Push! Let go of Space', () => b.on && near(g) < 14 + far];
    case 'latch':
      return [b.on ? 'Let go and stand still' : 'Stand still', () => !g.sneak && door(g) < 20 + far && !!latchNear(g)];
    case 'steep':
      return ['Too steep', () => f.ledges.some((l) => abs(above(l, g.p.x, g.p.z)) < 7 + far)];
    case 'jump':
      return ['Let go: all down', () => b.on && f.ledges.some((l) => above(l, g.p.x, g.p.z) > 0 && above(l, g.p.x, g.p.z) < 12 + far)];
    case 'bells':
      return ['Three bells open it', () => !f.gate.open && hypot(g.p.x - f.gate.x, g.p.z - f.gate.z) < 26];
    case 'bolt':
      return [doorAt(f, g.p.x, g.p.z)?.how === 'latch' ? 'Locked' : 'Bolted', () => !!doorAt(f, g.p.x, g.p.z)?.bolt && near(g) < 16 + far];
    case 'deep':
      return b.on && b.kind === SNAKE ? ['X reaches it', () => !!hookNear(g)] : ['Too far for short necks', () => !(b.on && b.kind === SNAKE) && brink(g) < far + 4, SNAKE];
    case 'solo':
      return ['A lever, over the thin snow', () => near(g) < 14 + far && g.f.doors.some((o) => o.how === 'solo' && !o.open)];
    case 'crust':
      return ['Too thin for all of you', () => !!onThin(f, g.p.x, g.p.z, 10 + far) && !g.slope?.out, BULL];
    case 'thorns':
      return ['Thorns!', () => thorns(g) < far && !b.alt && inRock(f, g.p.x, g.p.z) !== 1];
    case 'narrow':
      return ['Too wide', () => b.on && b.kind !== SNAKE && mouth(g) < 14 + far, SNAKE];
    case 'one':
      return g.kind === SNAKE && !g.held ? ['Hold Space', () => !g.held && !b.on && g.kind === SNAKE && mouth(g) < 22, SNAKE] : ['Too wide', () => !b.on && g.kind !== SNAKE && mouth(g) < 22, SNAKE];
    case 'ground':
      if (g.lake) return ['Too deep. Who is that?', () => toPier(g) < 40 && !b.alt && brink(g) < far && !(b.on && b.kind === SNAKE), SNAKE];
      return ['No ground', () => !(b.on && b.kind === CRANE) && !b.alt && brink(g) < far && g.drop <= 0, g.place.kinds > CRANE ? CRANE : null];
    case 'x':
      // (not where a net hangs over it)
      if (b.kind === CRANE && f.net?.on && abs(g.p.z - f.net.z) < 30) return null;
      // not for what she has only just done
      if (v.since < 2) return null;
      return [`X: ${DOES[BY[b.kind]]}`, () => b.on && !b.deed && does(g, true) === BY[g.b.kind] && ((b.kind === BULL && door(g) < 14 + far) || (b.kind === CRANE && brink(g) < far))];
  }
}
/** and where there was nothing to be had: one word for what it was instead */
const HUH: Partial<Record<Huh, [string, (number | null)?]>> = {
  lever: ['Their own cheese!'],
  graze: ['Only grass'],
  lick: ['Cold!'],
  room: ['No room to fly'],
  shiver: ['B-b-baa'],
  beside: ['Beside it', CRANE],
};
/** the baa itself: nothing takes its place while it sounds */
const b0 = (w: Word) => /^ba/i.test(w.text);
/** after every tick */
export function speak(g: Game, v: Voice, inp: Input, dt: number) {
  const say = (text: string, size: number, ms: number, holds: Word['holds'], big = false, pic: Word['pic'] = null, at: Word['at'] = null) => {
    if (v.now?.big && !big && v.age < NEWS * 1000) return;
    v.now = { id: ++v.id, text, size, ms, holds, big, pic, at };
    v.age = 0;
  };
  // the number: what it has just done
  const d = g.count - v.n;
  v.ago += dt;
  if (v.n >= 0 && d) {
    if (v.ago > 1.1 || d * v.sum < 0) v.sum = 0;
    v.sum += d;
    v.ago = 0;
  }
  v.n = g.count;
  v.age += dt * 1000;
  v.since += dt;
  v.boast = max(0, v.boast - dt);
  if (inp.x || inp.z) v.ran += dt;
  if (inp.pick >= 0) v.picked++;
  if (g.place.id && g.tick === 1) {
    v.lines = [...(g.place.talk ?? [])];
    v.told = [];
    // from the second place on she knows how to stand up
    if (g.place.id > 1 || g.crowd) v.stood = v.deeds = v.ran = 1;
    // (back where it all began)
    if (g.crowd && g.place.id === 1) v.lines = [[1, `We were ${FLOOR} when we left here.`]];
  }
  if (g.ev.some((e) => e.type === 'home10')) {
    v.lines = [[0, 'Home. Count them.'], [1, `${g.count} sheep. And 3000 \u2026`], [0, '\u2026 definitely not sheep.']];
    v.wait = 1.4;
  }
  // it comes to pieces, and nobody finds a word for that
  if (g.ev.some((e) => e.type === 'apart')) {
    v.lines = [];
    v.line = v.now = null;
  }
  // one after the other, and never beside big news
  for (const e of g.ev) {
    const o = e.type === 'clang' && g.time - v.broke < 2 ? undefined : g.place.cue?.[e.type + ('i' in e ? e.i : '')];
    // once: the second time it is not funny any more
    if (o && !v.told.includes(o[1])) {
      v.told.push(o[1]);
      v.lines = [o];
      // after the noise
      v.wait = e.type === 'heave' ? 0.1 : e.type === 'cloud' && e.i === 9 ? 0.4 : 1;
    }
  }
  // (and the very last one has time)
  const last = g.high?.stage === HOME && !v.lines.length;
  // (whoever shouts is not talking; and then it is a little late for what was still to be said)
  const loud = !!v.now && b0(v.now) && v.age < 1000;
  if (g.ev.some((e) => e.type === 'split')) v.line = null;
  if (v.line && !loud && (v.line.t += dt) > (last ? 9 : 1.3 + v.line.text.length * 0.055)) v.line = null;
  v.wait -= dt;
  if (!v.line && v.wait <= 0 && v.lines.length && !v.now?.big && !g.out) v.line = { who: v.lines[0][0], text: v.lines.shift()![1], t: 0 };
  for (const e of g.ev) {
    if (e.type === 'stand') v.stood++;
    if (e.type === 'break' || e.type === 'crush' || e.type === 'wreck') {
      v.broke = g.time;
      // (and what was too thick a moment ago is not the last word on it)
      if (v.now?.text.startsWith('Too thick')) v.now = null;
    }
    // (beside the bird with its beak in the ground)
    if (e.type === 'slam' && g.high && sore(g.high)?.need === CRANE && !g.ev.some((o) => o.type === 'torn')) say('Beside it! On to its back', 1.1, 2600, () => true, false, CRANE);
    if (e.type === 'called') v.called++;
    if (e.type === 'flap' && g.b.all) v.flown++;
    if (e.type === 'charge' || e.type === 'strike' || e.type === 'flap' || e.type === 'baa') {
      v.deeds++;
      v.since = 0;
    }
    if (e.type === 'baa') {
      if (!v.baas) v.first = g.time;
      v.baas++;
      // first of all it is a baa, whatever comes of it
      say(e.n < 100 ? 'baa' : e.n < 400 ? 'BAA!' : 'BAAAAA!', 0.9 + min(1.8, sqrt(e.n) / 14), 1000, () => v.age < 900);
      const need = needOf(g);
      v.small = (watched(g) && strong(g) < need) || (g.place.id && !watched(g) && (ear(g)?.need ?? 0) > strong(g)) ? 1.05 : 0;
    } else if (e.type === 'echo') v.small = 0;
    else if (e.type === 'break' || e.type === 'flee' || e.type === 'faint') v.small = 0;
    else if (e.type === 'shy') {
      const o = (e.why === 'solid' || e.why === 'wall') && g.time - v.broke < 2 ? null : no(g, v, e);
      if (o && !(v.now && b0(v.now))) say(o[0], 0.8, 1500, o[1], false, o[2] ?? null, { x: e.x, z: e.z });
    } else if (e.type === 'huh') {
      const o = HUH[e.what];
      if (o && !(v.now && b0(v.now) && v.age < 500)) say(o[0], 0.8, 1400, () => true, false, o[1] ?? null, { x: e.x, z: e.z });
    } else if (e.type === 'bell' && e.left) {
      const n = 3 - e.left;
      say(n === 1 ? 'One bell of three' : 'Two bells of three', 1.2, 2600, () => g.bells.filter((b) => b.rung).length === n, true);
    } else if (e.type === 'bell' && g.place.id) say(e.home ? `All home: +${e.home}` : warned(g) ? 'The bell is yours' : 'Safe up to here', 1.1, 2200, () => true, true);
    else if (e.type === 'unbolt') say(g.f.doors[e.i].how === 'latch' ? 'The key!' : 'Unbolted', 1.2, 2000, () => true, false, null, g.f.doors[e.i].how === 'latch' ? null : { x: e.x, z: e.z });
    else if (e.type === 'thousand') {
      say('A thousand!', 1.7, 2600, () => true, true);
      v.lines = [[0, 'A thousand! I know them all by name.'], [1, 'What is that one called?'], [0, 'Sheep.']];
      v.wait = 2.2;
    } else if (e.type === 'scatter') say('Scattered! Back to the bell', 1.3, 3200, () => true, true);
    else if (e.type === 'done') say(g.place.hurrah ? g.place.hurrah : g.place.id ? 'The way is open' : 'The gate is open', 1.4, 3400, () => g.f.gate.open && !g.out, true);
    else if (e.type === 'net' && !e.left) say('It is free!', 1.4, 2600, () => true, true);
    else if (e.type === 'gale') say(`Too light: ${strong(g)} of ${g.f.gale!.need}`, 1.1, 2400, () => g.f.gale!.on && `Too light: ${strong(g)} of ${g.f.gale!.need}`, false, 'door');
    else if (e.type === 'gust') say('Windy out there', 1, 1100, () => g.b.gust > 0 || (g.b.alt > 0 && v.age < 900));
    else if (e.type === 'tower') v.boast = 30;
    else if (e.type === 'topple') v.boast = v.small = 0;
  }
  if (v.small && (v.small = max(0, v.small - dt)) <= 0) {
    const { x, z } = g.p,
      need = needOf(g);
    // if she walks off, or they change their minds, it is over
    if (watched(g) && strong(g) < need) say(`Too small: ${strong(g)} of ${need}`, 1.1, 2000, () => strong(g) < need && g.b.on && watched(g) && hypot(g.p.x - x, g.p.z - z) < 4 && `Too small: ${strong(g)} of ${need}`, false, 'wolf');
    else if ((ear(g)?.need ?? 0) > strong(g)) say(`Too small: ${strong(g)} of ${ear(g)!.need}`, 1.1, 2000, () => (ear(g)?.need ?? 0) > strong(g) && `Too small: ${strong(g)} of ${ear(g)!.need}`, false, 'door', { x: ear(g)!.x, z: ear(g)!.z });
  }
  if (v.now) {
    const o = v.age < v.now.ms && v.now.holds();
    if (!o) v.now = null;
    else if (o !== true) v.now.text = o;
  }
}
/** Whoever says something says it over their own head: the top one of the tower, or the nearest wolf that laughs */
function bubble(g: Game, v: Voice): Shown['bubble'] {
  const { p } = g,
    k = g.packs.find((q) => q.tower),
    t = k?.w[TOWER - 1];
  if (t && v.boast > 0 && hypot(t.x - p.x, t.z - p.z) < 48) return { text: '\u201cWe are one big bear.\u201d', x: t.x, y: t.y, z: t.z };
  // the present on wheels: they have practised
  const gift = g.siege?.E.find((e) => e.kind === WOODEN && alive(e));
  if (gift && !v.line && hypot(gift.x - p.x, gift.z - p.z) < 70 && gift.t % 5 < 2.6) return { text: gift.t % 10 < 5 ? '\u201cBaa.\u201d' : '\u201cSay it nicer, Olaf.\u201d', x: gift.x, y: 25, z: gift.z };
  let d = 40,
    o: Shown['bubble'] = null;
  // (not while one of the two is speaking)
  if (v.line) return null;
  // asleep they count whoever goes by; awake, and before a bull, they do not believe it
  for (const q of g.packs)
    if (q.nap === 'camp')
      for (const w of q.w) {
        const e = hypot(w.x - p.x, w.z - p.z) + (w.doubt > 0.2 && w.sleep < 1 ? -40 : 0);
        if (w.st !== 'here' || e >= d) continue;
        if (w.doubt > 0.2 && w.sleep < 1) o = { text: '\u201cI must be dreaming.\u201d', x: w.x, y: w.y, z: w.z };
        else if (w.sum >= 3 && !w.arms.length && (w.sleep >= 1 ? w.wake < 0.45 : w.wake < 0.9)) o = { text: `\u2026 ${Math.floor(w.sum)} sheep \u2026`, x: w.x, y: w.y, z: w.z };
        else continue;
        d = e;
      }
  if (o) return o;
  if (g.high) return g.high.woof > 0.35 && g.high.woof < 3 && g.high.stage <= SITS ? { text: '\u201cWoof?\u201d', x: g.high.mob.x[g.high.first], y: -3.6, z: g.high.mob.z[g.high.first] } : null;
  const h = g.castle;
  if (h && h.stage > 1 && h.stage < 5 && hypot(h.def.way - p.x, h.def.cheese - p.z) < 100) {
    // somebody in there has his back to it all, and is particular about his soup
    const u = h.t % 6,
      text = h.stage === 2 ? 'Hm hm hmm \u2026' : h.stage === 3 ? (h.t < 3 ? 'Who slammed the door?' : 'More salt.') : 'More cheese.';
    if (u < 3) return { text: `\u201c${text}\u201d`, x: h.def.way + 8, y: 5, z: h.def.cheese + 14 };
  }
  if (h && h.fall > 5.3 && !g.out) return { text: '\u201cAfter you.\u201d', x: g.f.gate.x + 9.5, y: 4, z: g.f.gate.z + 4 };
  // up there they have put a sheep of their own, to look dreadful
  if (h && !h.fall && h.dread < 5.6) return { text: h.dread < 2 ? '\u201cBaa!\u201d' : h.dread < 3.8 ? '\u201cIs it dreadful enough?\u201d' : '\u201cI would run away.\u201d', x: g.f.gate.x, y: 22, z: g.f.gate.z - 11 };
  const s = g.slope;
  if (s) {
    // a snowman who says so himself, and three who have never done this before
    const w = g.packs[s.def.man.pack]?.w[0],
      k = s.skis.find((q) => (q.st === 'wait' ? hypot(q.x - p.x, q.z - p.z) < 80 : q.st === 'go' || q.t < 3));
    if (w && !s.found && hypot(w.x - p.x, w.z - p.z) < 44) return { text: '\u201cI am a snowman.\u201d', x: w.x, y: 9, z: w.z };
    if (k && !s.big && hypot(k.x - p.x, k.z - p.z) < 80) return { text: k.st === 'wait' ? '\u201cIt looks easy.\u201d' : k.st === 'go' ? '\u201cHow does it stop?\u201d' : '\u201cLike that.\u201d', x: k.x, y: 3, z: k.z };
  }
  for (const q of g.packs)
    for (const w of q.w) {
      const e = hypot(w.x - p.x, w.z - p.z);
      if (w.ha > 0.25 && w.prey < 0 && e < d && thought(g, w) === 'laugh') {
        d = e;
        o = { text: 'ha ha ha', x: w.x, y: w.y, z: w.z };
      }
    }
  return o;
}
/** the strays, those of one place together */
function strays(g: Game): Stray[] {
  const { a } = g,
    L: Stray[] = [];
  for (let i = 0; i < a.n; i++) {
    if (!a.tag[i]) continue;
    const held = isHeld(g, i);
    if (!held && a.st[i] !== COME && a.st[i] !== LEAP) continue;
    // the next moment it is in: no number for that
    if (!held && here(g, i)) continue;
    let o = L.find((q) => q.held === held && hypot(q.x - a.x[i], q.z - a.z[i]) < 14);
    if (!o) {
      if (L.length > 5) continue;
      L.push((o = { x: a.x[i], z: a.z[i], n: 0, held }));
    }
    o.n++;
    o.x += (a.x[i] - o.x) / o.n;
    o.z += (a.z[i] - o.z) / o.n;
  }
  // out of the thorns they hop one by one: the number stays where the ring is
  for (const o of L)
    for (const q of g.f.rocks) if (q.hollow && hypot(q.hollow.x - o.x, q.hollow.z - o.z) < q.hollow.r + 7) Object.assign(o, { x: q.hollow.x, z: q.hollow.z });
  return L;
}
const tip = (g: Game, v: Voice, mv: boolean) => {
  const { b } = g;
  if (g.out || g.at || (v.now?.big && v.age < NEWS * 1000)) return '';
  // (through the ice: as long as it is down nobody stands up again)
  if (g.spent && g.held && !b.on && !g.high) return 'Let go of Space';
  if (!v.stood) return b.on ? '' : 'Hold Space';
  if (!v.deeds) return !b.on ? 'Hold Space, then X' : free(g) && b.t > b.T ? `X: ${DOES[does(g, mv)]}` : '';
  // everybody stands for the first time: how it flies is said until it has flown. (What comes down the slope goes first)
  if (b.all && b.t > b.T && v.flown < 1 && !warned(g) && !g.slope?.out && !g.slope?.roll && !g.slope?.big) return 'Run, and hold X: fly';
  if (v.ran < 0.7) return 'Arrows: run';
  const s = g.slope;
  if (s && !g.done) {
    const at = holdAt(g) >= 0,
      bull = b.on && b.kind === BULL;
    if (s.roll) return '';
    if (s.big && !s.split && strong(g) >= takes(g, g.f.gate)) return !b.on ? '1, and hold Space' : does(g, mv) !== 'baa' ? (b.deed ? '' : 'Stand still') : b.t > b.T ? 'X: baa!' : '';
    if (s.out) {
      const far = hypot(s.d.x - g.p.x, s.d.z - g.p.z);
      if (warned(g)) return far < belly(g) ? 'Safe under the belly' : s.d.z > s.def.base + 2 ? 'Safe down here' : 'Back under the belly!';
      // what only she can do, as soon as she is near it
      const near0 = (q: { x: number; z: number }) => hypot(q.x - s.d.x, q.z - s.d.z) < 24;
      if (s.def.levers.some((q, i) => !s.pulled[i] && near0(q))) return 'To the lever!';
      if (s.def.sledges.some((q, i) => !s.slid[i] && near0(q))) return 'To the sledge!';
      // (as long as she has done it only once or twice)
      return g.slope!.pulled.every((t) => t) ? (s.tail.length ? 'Bring them to the bull' : '') : s.out < 6 ? 'Arrows: Dora runs' : '';
    }
    if (warned(g) && safe(g) === 'flat' && s.n < 4) return 'Stay a snake';
    if (warned(g) && !safe(g)) return at ? '1, and hold Space' : s.n < 8 && s.def.holds.some((q) => hypot(q.x - g.p.x, q.z - g.p.z) < 62) ? 'To the hoofprints!' : s.n < 8 && mouth(g) < 20 && !(b.on && b.kind === SNAKE) ? '2, and hold Space' : '';
    // (only as long as there is something out there for her)
    if (at && wants(g, 78)) return !bull ? '1, and hold Space' : mv && !b.deed ? 'Stand still' : '';
  }
  const hi = g.high;
  if (hi) {
    const o = sore(hi),
      far = o ? hypot(o.x - g.p.x, o.z - g.p.z) : 0;
    if (hi.stage === FIGHTS) {
      if (hi.act === 'puff') return '';
      if (hi.act === 'wind') return !b.on ? '' : hi.foe.kind === SNAKE ? 'It closes in! Let go of Space' : 'Let go of Space!';
      if (o) {
        const is = b.on && b.kind === o.need;
        if (b.on && b.deed === SLAM) return '';
        if (o.need === CRANE) return b.on && b.kind === CRANE && b.deed === CRANE + 1 ? (hovers(g) || far < 24 ? '1: fall as a bull' : '') : is ? (b.t > b.T ? 'X: fly' : '') : '3, and hold Space';
        if (o.need === BULL ? far > (is ? REACH : 44) || before(g, hi) : far >= 28) return o.need === BULL ? 'Behind it!' : 'To the end of its tail!';
        return !is ? `${o.need + 1}, and hold Space` : offers(g, hi) ? `X: ${BY[o.need]}` : '';
      }
      return !b.on && hi.act === 'idle' && hi.at > 5 ? 'Hold Space' : '';
    }
    if (hi.stage === HUSH) return hi.t > 2.6 && !hi.woof ? 'Arrows: Dora, all by herself' : '';
    if (hi.stage === SITS) return hi.t > 1.6 ? 'X: softly' : '';
    if (hi.stage === BOTH) return 'Hold Space: everybody';
    // (and when somebody down there waves)
    if (hi.stage === FLIES && LEGS[hi.flight!.leg].id === 7 && hi.flight!.t > 1) return 'X: wave';
    if (hi.stage === FLIES) return hi.t > 3 && hi.t < 9 ? 'Arrows: lean. X: wave' : '';
    if (hi.stage >= APART) return '';
  }
  const h = g.castle;
  if (h && !g.done) {
    const at = station(h),
      r = g.f.rifts[h.def.rift],
      is = (k: number) => b.on && b.kind === k;
    if (h.row.k === 2 && h.row.i >= 0 && !is(SNAKE)) return '2: down the drain!';
    if (at && h.stage < 3) return !is(at.kind) ? `${at.kind + 1}, and hold Space: Enzo too` : at.kind === BULL && b.t > b.T && !b.deed ? 'X: Enzo too' : '';
    if (at && h.down < 0.82 && !h.hold) return is(CRANE) ? '' : '3, and hold Space: Enzo too';
    if (h.stage === 3 && b.on) return hypot(g.p.x - r.bridge!.x, g.p.z - r.z) < 60 ? 'Over the bridge! Hold Space' : '';
    if (h.stage === 4) return hypot(g.p.x - h.def.plate.x, g.p.z - h.def.plate.z) > 9 ? '' : is(BULL) ? (mv && !b.deed ? 'Stand still' : '') : '1, and hold Space';
  }
  // thin ice: only as long as it matters
  if (g.lake && g.lake.strain > 0.12 && onIce(g, g.p.x, g.p.z) && !g.b.alt && g.drop <= 0) return b.on ? (netAt(g) ? 'Hold it: it breaks' : 'Thin ice! Let go') : mv ? '' : 'Thin ice! Run';
  if (netAt(g, 14) && !b.on && !torn(g)) return 'Hold Space: break the ice';
  if (torn(g) === g.lake?.cut.length && toPier(g) < g.lake?.def.pier.r! + 3 && strong(g) >= g.lake!.def.need) return b.on && b.kind === SNAKE ? 'Hold it' : '2, and hold Space';
  // in the air, and over a roof it is big enough for
  const r = b.on && b.kind === CRANE && b.deed === CRANE + 1 && b.alt > 0.5 ? roofAhead(g) : null;
  // (as long as it would hit)
  v.over = !!r && strong(g) >= takes(g, g.f.doors[r.door]) && !g.f.doors[r.door].bolt;
  if (v.over) return b.all ? 'Let go of X: down through it' : '1: fall as a bull';
  // the latch, until one of them is open
  const la = latchNear(g),
    at = la && la.d < reachOf(g) ? g.f.doors[la.i] : null;
  // somebody is up: only what is still missing
  if (strong(g) < g.f.gate.need && awake(g, g.p.x, g.p.z, 40)) return b.on ? 'Awake! Let go of Space' : mv ? 'Awake! Stand still' : '';
  if (g.sneak) return 'Enzo opens it';
  if (hookNear(g) && !b.deed && b.t > b.T && !g.hooks.some((h) => h.done)) return b.all ? 'X: pull them up' : 'X: strike';
  // as a bull he sits on the horns and cannot get down, at any pen
  if (at && strong(g) < g.f.gate.need && b.on && b.kind === BULL) return 'Let go';
  if (at && !b.alt && !g.f.doors.some((o) => o.how === 'latch' && o.open)) return 'Stand still';
  // the voice, the first time it would work
  if (g.place.id === 2 && g.time > v.first + 0.8 && g.time < v.first + 5.8) return 'Running, X: charge. Standing, X: baa!';
  if (g.place.id === 2 && !v.baas && wolvesNear(g) && strong(g) >= needOf(g)) return !b.on ? 'Hold Space' : does(g, mv) !== 'baa' ? (b.deed ? '' : 'Stand still') : b.t > b.T ? 'X: baa' : '';
  // too few for a baa: then the horns, the head or the wings have to do it
  const k = g.packs.find((q) => q.tower);
  if (k && b.on && strong(g) < k.need && !b.deed && hypot(k.home.x - g.p.x, k.home.z - g.p.z) < 40) return 'Run at them, then X';
  // those who have been home with everybody can call them anywhere
  if (g.crowd && v.called < 1) return !b.on && g.time > 1.2 && g.time < 24 ? '4, and hold Space: everybody' : '';
  return '';
};
/** nobody is told to hold what is held: which beast it takes is all that is left to say */
const unheld = (g: Game, t: string) =>
  !g.held && !g.b.on ? t : t.startsWith('Hold Space') ? '' : t.replace(/^(\d), and hold Space/, (_, k) => `${k}: ${['bull', 'snake', 'crane', 'everybody'][k - 1]}`).replace(/ Hold Space$/, '');
/** all that is claimed at this moment */
export function shown(g: Game, v: Voice): Shown {
  const mv = hypot(g.inp.x, g.inp.z) > 0.1,
    act = does(g, mv),
    near = act === 'baa',
    told = unheld(g, tip(g, v, mv)),
    // (not to whoever is in the middle of something)
    hint = g.b.deed && told.startsWith('Stand still') ? '' : told,
    // not the same thing twice
    o = v.now?.text === hint ? null : v.now,
    { gate: e } = g.f,
    { p } = g,
    d = doorAt(g.f, p.x, p.z),
    big = g.siege?.E.find((q) => q.need && alive(q)) ?? null,
    // the wolves' opinion, or else that of whatever has ears
    need = act === 'baa' && !wolvesNear(g) ? (ear(g)?.need ?? BELIEVE) : needOf(g),
    to = g.place.id && !g.out ? aim(g) : null;
  const hi = g.high && g.high.stage >= APART ? g.high : null;
  if (hi) {
    // nothing of all this counts any more, except one number
    const all = hi.stage >= GROWS;
    return {
      word: null,
      tip: hint,
      n: g.count + (hi.stage >= CALLS ? min(MANY, hi.come) : 0),
      kind: g.kind,
      on: all,
      act: 'none',
      free: hi.stage === SITS && hi.t > 0.8,
      deed: hi.stage === SITS ? 'softly' : '',
      calm: hi.stage === SITS ? 'x' : hi.stage === BOTH || hi.stage === GROWS ? 'space' : 'none',
      ring: 0,
      faces: [],
      strays: [],
      ring3: null,
      bubble: bubble(g, v),
      talk: v.line && !(v.now && b0(v.now) && v.age < 1000) ? { who: v.line.who, text: v.line.text } : null,
      delta: 0,
      door: null,
      gate: null,
      aim: null,
      wild: null,
      wool: g.road.wool,
    };
  }
  return {
    word: o && { id: o.id, text: o.text, size: o.size, pic: o.pic, at: o.at },
    tip: hint,
    n: strong(g),
    kind: g.all ? ALL : g.kind,
    on: g.b.on,
    act,
    free: free(g),
    deed: near && strong(g) < need ? `${strong(g)} of ${need}` : DOES[act],
    // (the mountains do not count)
    ring: near && (wolvesNear(g) || ear(g)) ? min(1, strong(g) / need) : 0,
    faces: g.packs.flatMap((q) => q.w.map((w) => thought(g, w))),
    strays: strays(g),
    ring3: landing(g),
    bubble: bubble(g, v),
    talk: v.line && !(v.now && b0(v.now) && v.age < 1000) ? { who: v.line.who, text: v.line.text } : null,
    delta: v.ago < 1.1 ? v.sum : 0,
    door: toPier(g) < 40 ? { x: g.lake!.def.pier.x, z: g.lake!.def.pier.z, n: g.lake!.def.need, how: 'roof' } : big && machine(g, big.kind) < 70 ? { x: big.x, z: big.z, n: takes(g, big), how: 'ram' } : d && d.how !== 'latch' && (d.need ? takes(g, d) : d.how === 'solo' ? 0 : d.hp) > 0 && hypot(d.x - p.x, d.z - p.z) < 60 ? { x: d.x, z: d.z, n: d.need ? takes(g, d) : d.hp, how: d.how } : null,
    // (behind the lake it is not a question of how many: it is frozen shut)
    gate: g.lake && !e.open && hypot(e.x - p.x, e.z - p.z) < 60 ? { x: e.x, z: e.z, need: 0, how: 'ice' } : (g.bells.length || e.need) && !e.open && hypot(e.x - p.x, e.z - p.z) < 34 ? { x: e.x, z: e.z, need: takes(g, e), how: e.how } : null,
    // (on the last hill nothing is marked but what hurts it)
    aim: !to || (g.high && !sore(g.high)) ? null : { x: to.x, z: to.z, need: to.x === g.f.gate.x && to.z === g.f.gate.z ? 0 : takes(g, to), how: to.his !== undefined ? 'his' : (to.how ?? ''), who: to.who, kind: to.his },
    wild: to && strong(g) < takes(g, to) ? pasture(g) : null,
    wool: g.road.wool,
  };
}
