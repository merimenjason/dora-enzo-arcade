// Skyline Guardians, chapter 7: Light-up (docs/skyline-chapters.md, 'Chapter 7'). Kaki has ordered the Christmas light-up,
// all of it, and the Guardians follow it down Orchard Road at dusk. Four stages, one new idea each:
//   7.1 Arch by arch: a goal that is only open for a while. Fly the eight light-up arches in order, each while it glows;
//       a missed arch goes dark and lights again 3 s later.
//   7.2 Gift drop: several things falling at once. Riders tip gift boxes off ION Orchard; catch them as they fall and drop
//       them into the basket at the Christmas tree's foot.
//   7.3 Istana hush: a no-blast zone. Riders hide in the Istana's garden party, inside a green line where no blast works;
//       pull them out with the tractor beam (lent again here), then blast them outside.
//   7.4 Boss, the ribbon-mech: two weak spots at once. Hit both antenna bulbs one right after the other (or lock both with
//       the rocket pods, lent here) to unwrap a ribbon layer off the tree; three layers, while it sweeps red ribbon bands.
// Nothing is timed. Packet C-orchard owns this file; it never edits lib/skyline-game.ts or lib/skyline-ai.ts. The stages'
// state lives in an Orchard record per game (orchardOf), made fresh in begin(), so a retry resets it and the drawer
// (lib/skyline-chapter-orchard-scene.ts) and the tests can read it. Pure numbers, no DOM.
import { BODY_Y, DT, TPS, fwdOf, rightOf, rng, wrap, NONE, type Drone, type Ev, type Goal, type Input, type Shape } from './skyline-game.js';
import { ARCHES, roadZ } from './skyline-district-orchard.js';
import { VERBS } from './skyline-suits.js';
import type { Mind } from './skyline-ai.js';
import type { ChapterGame } from './skyline-story.js';
import type { Chapter, ChapterBot, ChapterRules, StageSpec } from './skyline-story-kit.js';

const PI = Math.PI;
/** positions are rounded to the millimetre every tick: Math.sin and Math.cos can differ in the last bit between CPUs (x86
 *  CI, arm64 Macs), and the chapters' fingerprint hashes the events that carry them */
const q3 = (v: number) => Math.round(v * 1000) / 1000;
const flat = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz);
const A = (g: ChapterGame) => (g.assist ? 'assist' : 'strict');

// ---- 7.1 Arch by arch ----
/** where each arch is flown through: its middle at 8 m (the district's course hoops), east to west */
export const ARCH_AT: [number, number, number][] = ARCHES.map((x) => [x, 8, q3(roadZ(x))]);
/** an arch is passed by crossing its plane between the legs (9 m each side, r 0.8) and under its top (14 m, the garland
 *  from 12 m): within `half` of the road's middle and under `top`. It stays lit for `lit` seconds (counting only while
 *  you are within `near` metres of it), and a dark arch lights again after `relight` seconds */
export const ARCH = { half: 8, top: 13, lit: { assist: 8, strict: 5 }, relight: 3, near: 60 } as const;

// ---- 7.2 Gift drop ----
/** where the riders over ION Orchard's podium tip the gifts (x, z): over the pavement in front of its LED face */
export const ION_DROP: [number, number][] = [[-672, -322], [-658, -320], [-644, -322], [-632, -320]];
export const DROP_Y = 26;
/** the basket on the plaza at the Christmas tree's foot (K1's `basket-ring`, r 2.2, 0.8 m tall): clear of the tree's r 6
 *  ring, of Ngee Ann City's podium (z -285) and of Orchard station's landing reach, so dropping in never lands you */
export const BASKET = { x: -545, y: 0, z: -297, top: 0.8 };
/** gifts in all, how many must reach the basket, how many fall at once, how fast, the catch (a sphere round the gift, or
 *  under it in its column of light), and the basket's reach (across, and how high over its rim a drop still goes in).
 *  A gift drifts down slowly while you are more than `near` metres off, so it waits while you take the others over */
export const GIFTS = {
  assist: { total: 8, need: 5, atOnce: 1, fall: 2.5, catchR: 4.5, col: { r: 6, below: 12, above: 4 }, reach: 6, over: 9 },
  strict: { total: 8, need: 6, atOnce: 2, fall: 3.5, catchR: 3.5, col: { r: 4, below: 8, above: 3 }, reach: 4.5, over: 7 },
  drift: 0.5, near: 30, gap: 90,
} as const;

// ---- 7.3 Istana hush ----
/** the green line round the Istana's garden party (a circle on the lawn, clear of the main building at z -395) */
export const LAWN = { x: -425, z: -362, r: 26 };
/** where the riders hide among the lawn trees, all on the south, east and west of the lawn, so you can pull from outside
 *  the line without backing into the Istana. Help on takes the first five */
export const HIDE: [number, number, number][] = [[-425, 4, -344], [-441, 4, -354], [-409, 4.5, -354], [-443, 5, -366], [-407, 4, -366], [-433, 3.5, -348], [-416, 5, -349]];
export const HUSH = { assist: 5, strict: 7, back: 3, shh: 3 * TPS } as const;
export const inLawn = (x: number, z: number) => flat(x, z, LAWN.x, LAWN.z) < LAWN.r;

// ---- 7.4 Boss: the ribbon-mech ----
/** the giant Christmas tree in Ngee Ann City's plaza: the rig stands on its foot (K2's rig-ribbon.glb origin) */
export const TREE = { x: -560, z: -293 };
/** the rig: its spool at 25 m (`bodyHeight`), the two antenna baubles at 31 m, 2.75 m to each side and 0.9 m forward of
 *  the middle (K2's `bulb.1` and `bulb.2` anchors, rest pose); its body's solid; how fast it turns to face you (rad/s);
 *  3 ribbon layers; the window to hit the second bulb (ticks); the dock, the safe pause after each layer, the fall */
export const RIBBON = { y: 25, bulbY: 31, side: 2.75, fwd: 0.9, r: 4.5, y0: 21.5, y1: 28.5, turn: 0.35, layers: 3, window: { assist: 180, strict: 120 }, dock: 100, pause: 90, down: 150 } as const;
/** the red ribbon band: its warning (ticks), the sweep (with help off it goes round twice, so staying in it costs two
 *  cells), how long the bulbs glow between bands, its half-height, and how far round the tree it reaches. A band comes
 *  first after the dock and after each layer's pause, so every layer is a dodge and then the bulbs */
export const BAND = { warn: { assist: 150, strict: 84 }, sweep: { assist: 36, strict: 110 }, gap: { assist: 300, strict: 180 }, half: 3.6, halfOff: 5, reach: 60 } as const;
const BULB_HP = 99;
/** where bulb i (0 the left, 1 the right) is with the rig facing yaw */
export function bulbAt(yaw: number, i: number): [number, number, number] {
  const [fx, fz] = fwdOf(yaw), [rx, rz] = rightOf(yaw), s = i === 0 ? -1 : 1;
  return [q3(TREE.x + rx * s * RIBBON.side + fx * RIBBON.fwd), RIBBON.bulbY, q3(TREE.z + rz * s * RIBBON.side + fz * RIBBON.fwd)];
}

// ---- the state of a stage, per game ----
export interface Gift { x: number; y: number; z: number; state: 'fall' | 'held' | 'in' | 'broken'; t: number }
export interface Rider { id: number; home: [number, number, number]; state: 'hide' | 'out' | 'down' }
export interface Mech {
  state: 'dock' | 'idle' | 'pause' | 'down'; t: number; yaw: number; layers: number;
  bulbs: [number, number]; pinged: [boolean, boolean]; window: number; windowMax: number;
  band: 'off' | 'warn' | 'sweep'; bt: number; bandY: number;
  /** the bulbs glowing (between bands) last tick */
  lit: boolean;
}
export interface Orchard {
  /** 7.1: the arch to fly through next, ticks it stays lit (0: dark), ticks till a dark one lights again */
  cur: number; litT: number; darkT: number; wrongT: number;
  /** 7.2: the gifts tipped so far, the wait to the next, how many are in the basket, broken */
  gifts: Gift[]; wait: number; delivered: number; broken: number;
  /** 7.3: the riders, how many are down outside the line, the "shh" toast's cool-down */
  riders: Rider[]; downed: number; shhT: number;
  /** 7.4 */
  mech: Mech | null;
  /** where the hero's body was at the end of the last tick (the arches' crossing) */
  px: number; py: number; pz: number;
}
const STATE = new WeakMap<ChapterGame, Orchard>();
const fresh = (): Orchard => ({ cur: 0, litT: 0, darkT: 0, wrongT: 0, gifts: [], wait: 60, delivered: 0, broken: 0, riders: [], downed: 0, shhT: 0, mech: null, px: 0, py: 0, pz: 0 });
/** the chapter's state for a game (the drawer and the tests read it) */
export const orchardOf = (g: ChapterGame): Orchard => { let s = STATE.get(g); if (!s) { s = fresh(); STATE.set(g, s); } return s; };
const drone = (g: ChapterGame, id: number) => g.drones.find((d) => d.id === id);
export const gifts = (g: ChapterGame) => GIFTS[A(g)];
export const bandHalf = (g: ChapterGame) => (g.assist ? BAND.half : BAND.halfOff);
/** is the hero in (or within `more` metres of) the red band, within its reach round the tree */
export const inBand = (g: ChapterGame, y: number, more = 0) => Math.abs(g.hero.y + BODY_Y - y) < bandHalf(g) + more && flat(g.hero.x, g.hero.z, TREE.x, TREE.z) < BAND.reach;
/** is the hero where a falling gift is caught: near it, or under it in its column of light */
export function underGift(g: ChapterGame, c: Gift): boolean {
  if (c.state !== 'fall') return false; const k = gifts(g), h = g.hero, up = c.y - (h.y + BODY_Y);
  return Math.hypot(h.x - c.x, up, h.z - c.z) < k.catchR || (flat(h.x, h.z, c.x, c.z) < k.col.r && up < k.col.below && up > -k.col.above);
}
/** the falling gift that will land first (the gold one; the others are silver) */
export const nextGift = (s: Orchard) => s.gifts.filter((c) => c.state === 'fall').reduce<Gift | null>((a, c) => (!a || c.y < a.y ? c : a), null);

const yawTo = (fx: number, fz: number, tx: number, tz: number) => Math.atan2(-(tx - fx), -(tz - fz));
const S = (n: number, o: Omit<StageSpec, 'id' | 'sky'>): StageSpec => ({ id: `orchard-${n}`, sky: 'dusk', ...o });
export const STAGES_7: StageSpec[] = [
  S(1, { name: 'Arch by arch', idea: 'a goal that is only open for a while', beacon: [-400, 9, q3(roadZ(-400))], start: [-400, 9, q3(roadZ(-400)), PI / 2],
    news: 'Kaki has the light-up arches on a timer, and they only stay lit while a Guardian keeps up. Fly through each arch while it glows gold. Miss one and it goes dark, then lights again.',
    keys: 'Fly through the gold arch, under its top · WASD fly · Space up · C down · Shift boost' }),
  S(2, { name: 'Gift drop', idea: 'several things falling at once', beacon: [-650, 12, -306], start: [-650, 12, -306, 0],
    news: 'Kaki\'s riders are tipping gift boxes off ION Orchard. Get under a falling gift to catch it, then drop the gifts into the basket at the Christmas tree\'s foot.',
    keys: 'Get under a falling gift: its column of light · the gold one lands next · fly low over the basket: drop them in' }),
  S(3, { name: 'Istana hush', idea: 'a no-blast zone', lends: 'tractor', beacon: [-425, 10, -326], start: [-425, 10, -326, 0],
    news: 'Riders are hiding in the Istana\'s garden party, where no one may blast. Stay outside the green line, face a rider and hold I to pull it out past the line, then blast it.',
    keys: 'Face a rider and hold I: pull it past the green line · then J or click · J does nothing inside' }),
  S(4, { name: 'Ribbon-mech', idea: 'two weak spots at once', lends: 'pods', beacon: [-560, 22, -330], start: [-560, 22, -330, PI],
    news: 'Kaki is wrapping the giant Christmas tree from a ribbon-mech over Ngee Ann City. Hit both glowing bulbs, one right after the other, to unwrap a layer. Three layers! A red band: go up or down.',
    keys: 'J on one bulb, then quickly J on the other · or U: rockets lock both · red band: Space or C' }),
];

// ---- 7.1 ----
function tickArches(g: ChapterGame, s: Orchard, ev: Ev[]) {
  const h = g.hero, by = h.y + BODY_Y, [ax, ay, az] = ARCH_AT[s.cur], k = ARCH.lit[A(g)];
  if (s.wrongT > 0) s.wrongT--;
  // flown through its plane, between the legs and under the top, this tick
  if ((s.px - ax) * (h.x - ax) <= 0 && s.px !== h.x && Math.abs(h.z - az) < ARCH.half && by < ARCH.top && by > 0.5) {
    if (s.litT > 0) {
      ev.push({ k: 'hit', x: ax, y: ay, z: az, kill: false, boss: false }); s.cur++;
      g.meter('arches', 'Arches', s.cur, ARCH_AT.length, false, ev);
      if (s.cur >= ARCH_AT.length) { g.meter('lit', '', null, 1, false, ev); g.pop('The whole of Orchard Road is lit!', 'info'); g.clear(ev); return; }
      s.litT = k * TPS; s.darkT = 0;
    } else if (s.wrongT <= 0) { s.wrongT = 3 * TPS; g.pop('That arch is dark: wait for it to light up, then fly through', 'info'); }
  }
  const [nx, , nz] = ARCH_AT[s.cur];
  if (s.litT > 0) { if (flat(h.x, h.z, nx, nz) < ARCH.near && --s.litT <= 0) { s.litT = 0; s.darkT = ARCH.relight * TPS; } }
  else if (--s.darkT <= 0) { s.darkT = 0; s.litT = k * TPS; }
  if (s.litT > 0) g.meter('lit', 'Arch lit', Math.ceil(s.litT / TPS), k, s.litT <= 2 * TPS, ev);
  else g.meter('lit', 'Arch lights again in', Math.ceil(s.darkT / TPS), ARCH.relight, true, ev);
}

// ---- 7.2 ----
function tickGifts(g: ChapterGame, s: Orchard, ev: Ev[]) {
  const k = gifts(g), h = g.hero, b = { x: h.x, y: h.y + BODY_Y, z: h.z };
  const falling = s.gifts.filter((c) => c.state === 'fall').length;
  if (s.gifts.length < k.total && falling < k.atOnce && --s.wait <= 0) {
    const [x, z] = ION_DROP[s.gifts.length % ION_DROP.length];
    s.gifts.push({ x: q3(x + (g.rand() * 2 - 1) * 3), y: DROP_Y, z, state: 'fall', t: 0 }); s.wait = GIFTS.gap; ev.push({ k: 'slip' });
  }
  let held = 0;
  for (const c of s.gifts) {
    c.t++;
    if (c.state === 'fall') {
      c.y -= (flat(h.x, h.z, c.x, c.z) > GIFTS.near ? GIFTS.drift : k.fall) * DT;
      if (h.state !== 'ko' && underGift(g, c)) { c.state = 'held'; c.t = 0; ev.push({ k: 'catch' }); }
      else if (c.y <= 0.35) { c.y = 0.35; c.state = 'broken'; c.t = 0; s.broken++; g.stats.misses++; ev.push({ k: 'splash' }); g.pop('Oops! A gift hit the pavement', 'info'); }
    }
    if (c.state === 'held') { c.x = h.x; c.y = h.y + 0.6 + held * 0.75; c.z = h.z; held++; }
  }
  g.carrying = held > 0;
  // dropped in: over the basket, low enough
  if (held && flat(b.x, b.z, BASKET.x, BASKET.z) < k.reach && b.y - (BASKET.y + BASKET.top) < k.over) {
    for (const c of s.gifts) if (c.state === 'held') { c.state = 'in'; c.t = 0; c.x = BASKET.x; c.y = BASKET.top; c.z = BASKET.z; }
    s.delivered += held; g.carrying = false; ev.push({ k: 'deliver', pad: 'basket' });
    if (s.delivered >= k.need) { g.meter('gifts', '', null, 1, false, ev); g.pop('Every gift is back under the tree. Return to sender!', 'info'); g.clear(ev); return; }
    if (s.delivered >= 2 && s.delivered - held < 2) g.pop('Your delivery is running late. Sorry lah!', 'kaki');
  }
  g.meter('gifts', 'Gifts in the basket', s.delivered, k.need, false, ev);
  // too many broken to make it: try again
  const left = k.total - s.gifts.length + s.gifts.filter((c) => c.state === 'fall').length;
  if (s.delivered + held + left < k.need) g.fail('Too many gifts hit the pavement: try again!', ev);
}

// ---- 7.3 ----
function tickHush(g: ChapterGame, s: Orchard, ev: Ev[]) {
  if (s.shhT > 0) s.shhT--;
  let shh = false;
  // the garden party swallows every blast and rocket: a soft "shh", and nothing happens
  const before = g.shots.length + g.rockets.length;
  g.shots = g.shots.filter((p) => !inLawn(p.x, p.z));
  g.rockets = g.rockets.filter((p) => !inLawn(p.x, p.z));
  if (g.shots.length + g.rockets.length < before) shh = true;
  for (const r of s.riders) {
    const d = drone(g, r.id); if (!d || r.state === 'down') continue;
    const inside = inLawn(d.x, d.z), held = g.tow?.k === 'drone' && g.tow.id === d.id;
    if (d.state === 'defeat') {
      // a beam blast, a splash or a reel-in that reached it inside the line: it shrugs it off
      if (inside) { d.state = 'idle'; d.t = 0; d.hp = 1; shh = true; }
      else { r.state = 'down'; s.downed++; continue; }
    }
    if (d.state === 'hurt') { d.state = 'idle'; d.t = 0; } d.hp = 1;
    if (r.state === 'hide') {
      if (!inside) { r.state = 'out'; if (held) g.tow = null; ev.push({ k: 'stun', x: q3(d.x), y: q3(d.y), z: q3(d.z) }); }
      else if (!held) {
        // let go inside the line: it sneaks back to its tree
        const [hx, hy, hz] = r.home, dx = hx - d.x, dy = hy - d.y, dz = hz - d.z, L = Math.hypot(dx, dy, dz), sp = HUSH.back * DT;
        if (L <= sp) { d.x = hx; d.y = hy; d.z = hz; } else { d.x += dx / L * sp; d.y += dy / L * sp; d.z += dz / L * sp; }
      }
    } else if (r.state === 'out' && inside) r.state = 'hide';
  }
  if (shh && s.shhT <= 0) { s.shhT = HUSH.shh; g.pop('Shh! No blasting in the Istana: pull them out with I', 'info'); }
  g.meter('riders', 'Riders out of the Istana', s.downed, s.riders.length, false, ev);
  if (s.downed >= s.riders.length) { g.pop('The garden party goes on, quietly. Return to sender!', 'info'); g.clear(ev); }
}

// ---- 7.4 ----
const NOSOLIDS: Shape[] = [];
const MECH_SOLIDS: Shape[] = [{ k: 'cyl', x: TREE.x, z: TREE.z, r: RIBBON.r, y0: RIBBON.y0, y1: RIBBON.y1 }];
function beginMech(g: ChapterGame, s: Orchard) {
  const h = g.hero, yaw = q3(yawTo(TREE.x, TREE.z, h.x, h.z));
  const ids = [0, 1].map((i) => { const [x, y, z] = bulbAt(yaw, i); return g.addDrone(x, y, z, { tag: 'bulb', hp: BULB_HP, state: 'defeat', face: yaw }).id; }) as [number, number];
  s.mech = { state: 'dock', t: 0, yaw, layers: RIBBON.layers, bulbs: ids, pinged: [false, false], window: 0, windowMax: RIBBON.window[A(g)], band: 'off', bt: 0, bandY: 0, lit: false };
  g.meter('ribbon', 'Ribbon layers left', RIBBON.layers, RIBBON.layers);
  g.pop('Order update: your rider is docking into the ribbon-mech 😊', 'kaki');
}
function tickMech(g: ChapterGame, s: Orchard, ev: Ev[]) {
  const m = s.mech!, h = g.hero, a = A(g); m.t++;
  if (m.state === 'down') {
    for (const id of m.bulbs) { const d = drone(g, id); if (d && d.state !== 'defeat') { d.state = 'defeat'; d.t = 0; } }
    if (m.t >= RIBBON.down) g.clear(ev); return;
  }
  // it turns, slowly, to face you
  const want = yawTo(TREE.x, TREE.z, h.x, h.z), turn = wrap(want - m.yaw), maxT = RIBBON.turn * DT;
  m.yaw = q3(wrap(m.yaw + Math.max(-maxT, Math.min(maxT, turn))));
  // after the dock and after each layer's safe pause, it swings its booms first: the red ribbon band
  if ((m.state === 'dock' && m.t >= RIBBON.dock) || (m.state === 'pause' && m.t >= RIBBON.pause)) { m.state = 'idle'; m.t = 0; startBand(g, m, ev); }
  if (m.state === 'idle') {
    // the band: a warning at your height, then a sweep round the tree; then the bulbs glow until the next one (which
    // never starts while a window is open)
    m.bt++;
    if (m.band === 'off' && m.bt >= BAND.gap[a] && m.window <= 0) startBand(g, m, ev);
    else if (m.band === 'warn' && m.bt >= BAND.warn[a]) { m.band = 'sweep'; m.bt = 0; ev.push({ k: 'strike', a: 'sweep' }); }
    else if (m.band === 'sweep') { if (inBand(g, m.bandY)) g.hurtHero(ev); if (m.bt >= BAND.sweep[a]) { m.band = 'off'; m.bt = 0; } }
  }
  // the bulbs glow (and take hits) only between bands
  const open = m.state === 'idle' && m.band === 'off', woke = open && !m.lit; m.lit = open;
  const hit: [boolean, boolean] = [false, false];
  m.bulbs.forEach((id, i) => {
    const d = drone(g, id)!, [x, y, z] = bulbAt(m.yaw, i); d.x = x; d.y = y; d.z = z; d.face = m.yaw; d.t++;
    if (!open) { d.hp = BULB_HP; if (d.state !== 'defeat') { d.state = 'defeat'; d.t = 0; } return; }
    if (woke) { d.hp = BULB_HP; d.state = 'idle'; d.t = 0; return; }
    if (m.pinged[i]) { d.hp = BULB_HP; return; }
    // a blast, a rocket, a beam: the bulb pings, and stays lit (out of the aim) until the window closes
    if (d.hp < BULB_HP || d.state === 'defeat') hit[i] = true;
    d.hp = BULB_HP; if (d.state === 'hurt') { d.state = 'idle'; d.t = 0; }
  });
  for (const i of [0, 1]) if (hit[i]) { m.pinged[i] = true; const d = drone(g, m.bulbs[i])!; d.state = 'defeat'; d.t = 0; }
  if (m.pinged[0] && m.pinged[1]) {
    // both: a layer springs loose, and a safe pause
    m.layers--; m.pinged = [false, false]; m.window = 0; m.band = 'off'; m.bt = 0; g.meter('window', '', null, 1, false, ev);
    g.meter('ribbon', 'Ribbon layers left', m.layers, RIBBON.layers, m.layers === 1, ev); ev.push({ k: 'phase', n: RIBBON.layers - m.layers });
    if (m.layers <= 0) {
      m.state = 'down'; m.t = 0; g.meter('ribbon', '', null, 1, false, ev); g.pop('Return to sender! The ribbons spring loose and Kaki pops out of the cab', 'info');
      for (const q of g.drones) if (q.state !== 'defeat') { q.state = 'defeat'; q.t = 0; } return;
    }
    m.state = 'pause'; m.t = 0; g.pop(m.layers === 2 ? 'Your delivery is running late. Sorry lah!' : 'Rerouting… rerouting… please hold!', 'kaki'); return;
  }
  if (hit[0] !== hit[1]) m.window = m.windowMax;
  if (m.window > 0 && (m.pinged[0] || m.pinged[1])) {
    m.window--; g.meter('window', 'Hit the other bulb!', Math.ceil(m.window / TPS), Math.ceil(m.windowMax / TPS), true, ev);
    if (m.window <= 0) {
      for (const i of [0, 1]) if (m.pinged[i]) { const d = drone(g, m.bulbs[i])!; d.state = 'idle'; d.t = 0; }
      m.pinged = [false, false]; m.bt = 0; g.meter('window', '', null, 1, false, ev); g.pop('Too slow: the bulb dimmed. Hit both, one right after the other', 'info');
    }
  }
}
const startBand = (g: ChapterGame, m: Mech, ev: Ev[]) => { m.band = 'warn'; m.bt = 0; m.bandY = q3(Math.max(4, g.hero.y + BODY_Y)); ev.push({ k: 'windup', a: 'sweep' }); };

const at = (x: number, y: number, z: number, label: string, kind: Goal['kind']): Goal => ({ x, y, z, label, kind });
const rules: ChapterRules = {
  begin(g, n) {
    const s = fresh(); STATE.set(g, s); const h = g.hero, a = A(g); s.px = h.x; s.py = h.y + BODY_Y; s.pz = h.z;
    if (n === 0) { s.litT = ARCH.lit[a] * TPS; g.meter('arches', 'Arches', 0, ARCH_AT.length); }
    if (n === 1) { s.wait = 45; g.meter('gifts', 'Gifts in the basket', 0, GIFTS[a].need); }
    if (n === 2) {
      for (const p of HIDE.slice(0, HUSH[a])) s.riders.push({ id: g.addDrone(p[0], p[1], p[2], { tag: 'rider', hp: 1, face: 0 }).id, home: p, state: 'hide' });
      g.meter('riders', 'Riders out of the Istana', 0, s.riders.length);
    }
    if (n === 3) beginMech(g, s);
  },
  tick(g, n, ev) {
    const s = orchardOf(g), h = g.hero;
    if (n === 0) tickArches(g, s, ev); else if (n === 1) tickGifts(g, s, ev); else if (n === 2) tickHush(g, s, ev); else if (s.mech) tickMech(g, s, ev);
    s.px = h.x; s.py = h.y + BODY_Y; s.pz = h.z;
    for (const d of g.drones) { d.x = q3(d.x); d.y = q3(d.y); d.z = q3(d.z); }
    for (const p of g.shots) { p.x = q3(p.x); p.y = q3(p.y); p.z = q3(p.z); p.vx = q3(p.vx); p.vy = q3(p.vy); p.vz = q3(p.vz); }
    for (const p of g.rockets) { p.x = q3(p.x); p.y = q3(p.y); p.z = q3(p.z); p.vx = q3(p.vx); p.vy = q3(p.vy); p.vz = q3(p.vz); }
  },
  goal(g, n) {
    const s = orchardOf(g), h = g.hero;
    if (n === 0) {
      if (s.cur >= ARCH_AT.length) return at(h.x, h.y, h.z, 'Orchard Road is lit!', 'none');
      const [x, y, z] = ARCH_AT[s.cur];
      return at(x, y, z, s.litT > 0 ? `Through the lit arch! (${s.cur + 1} of ${ARCH_AT.length})` : 'That arch went dark: it lights again in a moment', 'ring');
    }
    if (n === 1) {
      const k = gifts(g), c = nextGift(s), held = s.gifts.filter((q) => q.state === 'held').length;
      if (c && (!held || flat(h.x, h.z, c.x, c.z) < GIFTS.near)) return at(c.x, c.y, c.z, `Get under the gold gift, in its column of light, to catch it (${s.delivered} of ${k.need} in the basket)`, 'item');
      if (held) return at(BASKET.x, BASKET.y + BASKET.top + 1.5, BASKET.z, `Fly low over the basket at the tree's foot: drop ${held === 1 ? 'the gift' : `all ${held} gifts`} in`, 'ring');
      const [x, z] = ION_DROP[s.gifts.length % ION_DROP.length];
      return at(x, DROP_Y, z, 'The riders on ION Orchard are about to tip another gift', 'item');
    }
    if (n === 2) {
      const live = s.riders.filter((r) => r.state !== 'down').map((r) => ({ r, d: drone(g, r.id)! })).filter((o) => o.d);
      if (!live.length) return at(h.x, h.y, h.z, 'The garden party is safe!', 'none');
      const out = live.find((o) => o.r.state === 'out');
      if (out) return at(out.d.x, out.d.y, out.d.z, 'It\'s out past the line! Blast it: J or click', 'drone');
      const held = live.find((o) => g.tow?.k === 'drone' && g.tow.id === o.d.id);
      if (held) return at(held.d.x, held.d.y, held.d.z, 'Keep holding I: pull it out past the green line!', 'item');
      const o = live.reduce((p, q) => (Math.hypot(q.d.x - h.x, q.d.z - h.z) < Math.hypot(p.d.x - h.x, p.d.z - h.z) ? q : p));
      return at(o.d.x, o.d.y, o.d.z, inLawn(h.x, h.z) ? 'No blasting in the Istana: fly out past the green line, then pull a rider out with I'
        : `No blasting in the Istana: face a rider and hold I to pull it out (${s.downed} of ${s.riders.length})`, 'item');
    }
    const m = s.mech; if (!m) return at(TREE.x, RIBBON.y, TREE.z, 'The ribbon-mech', 'boss');
    const [mx, my, mz] = [TREE.x, RIBBON.bulbY, TREE.z];
    if (m.state === 'down') return at(mx, my, mz, 'The ribbon-mech is down! Return to sender!', 'none');
    if (m.state === 'dock') return at(mx, my, mz, 'Kaki is docking into the ribbon-mech!', 'boss');
    if (m.state === 'pause') return at(mx, my, mz, `A ribbon layer springs loose! ${m.layers} to go: get ready`, 'boss');
    if (m.band !== 'off') return at(mx, my, mz, inBand(g, m.bandY, 2) ? 'Red ribbon band! Go up (Space) or down (C), out of the red' : 'The red ribbon band is coming round: stay out of it, then hit the bulbs', 'boss');
    let q: Goal;
    const one = m.pinged[0] !== m.pinged[1];
    if (one) { const i = m.pinged[0] ? 1 : 0, [x, y, z] = bulbAt(m.yaw, i); q = at(x, y, z, `Hit the other bulb now! (${Math.ceil(m.window / TPS)} s)`, 'drone'); }
    else {
      const [b0, b1] = [bulbAt(m.yaw, 0), bulbAt(m.yaw, 1)], d0 = Math.hypot(b0[0] - h.x, b0[2] - h.z), d1 = Math.hypot(b1[0] - h.x, b1[2] - h.z), [x, y, z] = d0 <= d1 ? b0 : b1;
      q = at(x, y, z, `Hit both glowing bulbs, one right after the other: J, J (or U) · ${m.layers} layers left`, 'drone');
    }
    return q;
  },
  solids: (g, n) => { if (n !== 3) return NOSOLIDS; const m = orchardOf(g).mech; return m && m.state !== 'down' ? MECH_SOLIDS : NOSOLIDS; },
  knockedOut: (g, n) => (n === 3 ? 'The ribbon-mech\'s red band knocked you out of the sky.' : 'Knocked out.'),
  bot: (m, seed) => orchardBot(m, seed),
};

// ---- the bot: a human-delay player (makeBot's reaction delay, wobble and wall-climbing) ----
/** is a point where the tractor beam would take it: the engine's cone (VERBS.tractor, wider with help on) and range */
export function beamWouldTake(g: ChapterGame, x: number, y: number, z: number) {
  const T = VERBS.tractor, h = g.hero, [fx, fz] = fwdOf(h.yaw), dx = x - h.x, dy = y - (h.y + BODY_Y), dz = z - h.z, fl = Math.hypot(dx, dz), d = Math.hypot(fl, dy);
  if (d > T.range || d < 0.5) return false; const yaw = Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / Math.max(fl, 1e-6))));
  return (fl <= 3 || yaw <= T.cone + (g.assist ? 0.25 : 0)) && Math.atan2(Math.abs(dy), fl) <= 1.1;
}
interface Seen { gx: number; gy: number; gz: number; kind: string; stage: number; active: boolean; lit: boolean; warn: boolean; bandY: number; held: boolean; one: boolean; idle: boolean }
export function orchardBot(m: Mind, seed: number): ChapterBot {
  const r = rng(seed * 59 + 13), past: Seen[] = []; let wob = 0, lag = m.delay[0], tap = 0, stuck = 0, lastX = 0, lastZ = 0, climb = 0, dodgeT = 0, dodgeUp = true, rest = false;
  return (g) => {
    const h = g.hero, q = g.goal(), s = orchardOf(g), mc = s.mech;
    past.push({ gx: q.x, gy: q.y, gz: q.z, kind: q.kind, stage: g.stage, active: g.active, lit: s.litT > 0, warn: !!mc && mc.band !== 'off', bandY: mc?.bandY ?? 0, held: !!g.tow,
      one: !!mc && mc.pinged[0] !== mc.pinged[1], idle: !!mc && mc.state === 'idle' });
    if (past.length > 40) past.shift();
    if (g.t % 30 === 0) lag = m.delay[0] + Math.floor(r() * (m.delay[1] - m.delay[0] + 1));
    if (g.t % 45 === 0) wob = (r() * 2 - 1) * m.noise;
    const o = past[Math.max(0, past.length - 1 - lag)], inp: Input = { ...NONE };
    if (h.state === 'stand') { inp.up = true; return inp; }
    if (h.state !== 'fly' && h.state !== 'switch') return inp;
    const act = o.active && g.active && o.stage === g.stage, by = h.y + BODY_Y;
    let tx = o.gx, ty = o.gy, tz = o.gz, stop = 1, face: number | null = null, beam = false, fire = false, hover = false;
    if (act && o.stage === 0) {
      // through the lit arch and on; at a dark one, wait on your side of it
      const side = Math.sign(h.x - o.gx) || 1;
      if (o.lit) { tx = Math.abs(h.x - o.gx) < 16 ? o.gx - side * 10 : o.gx; tz = o.gz; ty = 7.5; stop = 0; }
      else { tx = o.gx + side * 14; tz = o.gz; ty = 7.5; stop = 2; }
    }
    if (act && o.stage === 1) {
      if (o.kind === 'item' && o.gy >= DROP_Y - 0.01) { ty = 18; stop = 6; }
      else if (o.kind === 'item') { ty = o.gy - 3; stop = 0.8; }
      else { ty = flat(h.x, h.z, o.gx, o.gz) > 10 ? 8 : BASKET.top + 2.5; stop = 0.8; }
    }
    if (act && o.stage === 2) {
      // stand outside the green line, on the line from the lawn's middle through the rider, level with it
      let ox = o.gx - LAWN.x, oz = o.gz - LAWN.z; const L = Math.hypot(ox, oz) || 1; ox /= L; oz /= L;
      const R = o.kind === 'drone' ? Math.max(LAWN.r + 8, L + 8) : LAWN.r + 7;
      tx = LAWN.x + ox * R; tz = LAWN.z + oz * R; ty = Math.max(o.gy, 3.5); stop = 1.5; face = Math.atan2(-(o.gx - h.x), -(o.gz - h.z));
      const outside = !inLawn(h.x, h.z) && flat(h.x, h.z, LAWN.x, LAWN.z) > LAWN.r + 2;
      if (o.kind === 'item' && outside && beamWouldTake(g, o.gx, o.gy, o.gz)) beam = true;
      if (o.kind === 'item' && o.held && g.tow) { beam = true; hover = true; }
      if (o.kind === 'drone' && outside) fire = true;
    }
    if (act && o.stage === 3) {
      // a stand-off north of the tree (over the road), level with the bulbs, facing the one asked for
      let ox = h.x - TREE.x, oz = h.z - TREE.z; const L = Math.hypot(ox, oz) || 1; ox /= L; oz /= L; if (oz > -0.4) { ox = 0; oz = -1; }
      tx = TREE.x + ox * 22; tz = TREE.z + oz * 22; ty = RIBBON.bulbY - 1; stop = 2; face = Math.atan2(-(o.gx - h.x), -(o.gz - h.z));
      fire = o.kind === 'drone' && o.idle;
      // rockets, if you have them: one tap locks both bulbs
      if (m.beam && fire && !o.one && g.has('pods') && g.podCd === 0 && g.power >= VERBS.pods.cost && flat(h.x, h.z, tx, tz) < 6 && g.t % 4 === 0) inp.pods = true;
    }
    const fl = Math.hypot(tx - h.x, tz - h.z);
    let want = Math.atan2(-(tx - h.x), -(tz - h.z));
    if (face !== null && (fl < 6 || hover)) want = face;
    if (fl < 1 && face === null) want = h.yaw;
    const turn = wrap(want + wob - h.yaw); if (Math.abs(turn) > 0.08) inp.turn = turn > 0 ? -1 : 1;
    if (!hover && fl > stop) {
      const [fx, fz] = fwdOf(h.yaw), along = ((tx - h.x) * fx + (tz - h.z) * fz) / Math.max(fl, 1e-6), [rx, rz] = rightOf(h.yaw), across = ((tx - h.x) * rx + (tz - h.z) * rz) / Math.max(fl, 1e-6);
      if (face !== null && fl < 6) { inp.mx = along > 0.3 ? 1 : along < -0.3 ? -1 : 0; inp.sx = across > 0.3 ? 1 : across < -0.3 ? -1 : 0; }
      else if (Math.abs(turn) < 0.7) inp.mx = 1;
    }
    if (m.boost && fl > 40 && Math.abs(turn) < 0.3 && !g.carrying) inp.boost = true;
    const dy = ty - by; if (!hover) { if (dy > 1) inp.up = true; else if (dy < -1) inp.down = true; }
    // the beam: held while what it would take is the one asked for; with the bar empty, let go until it fills again
    if (g.power <= 1 && !g.tow) rest = true; else if (g.power >= g.powerMax * 0.7) rest = false;
    if (beam && !rest) inp.tractor = true;
    // the red band (its warning, then the sweep), seen late: keep out of it (a careless player doesn't)
    if (m.dodge !== false && o.warn && act && o.stage === 3) {
      const gap = bandHalf(g) + 2.5;
      if (dodgeT === 0) { dodgeT = 1; dodgeUp = by > o.bandY || o.bandY < 12; }
      if (dodgeUp && by < o.bandY + gap) { inp.up = true; inp.down = false; } else if (!dodgeUp && by > o.bandY - gap) { inp.down = true; inp.up = false; }
      else { inp.up = false; inp.down = false; }
    } else dodgeT = 0;
    // fire: tap J when what is asked for is roughly in front
    if (fire) { const [fx, fz] = fwdOf(h.yaw), ax = o.gx - h.x, az = o.gz - h.z, L = Math.hypot(ax, az); if (L < 80 && (ax * fx + az * fz) / Math.max(L, 1e-6) > 0.85 && ++tap >= m.tap) { tap = 0; inp.fire = true; } }
    if (g.t % 30 === 0) { const mv = Math.hypot(h.x - lastX, h.z - lastZ); stuck = (inp.mx || inp.sx) && mv < 2 ? stuck + 1 : 0; lastX = h.x; lastZ = h.z; if (stuck >= 2) climb = 50; }
    if (climb > 0) { climb--; inp.up = true; inp.down = false; }
    return inp;
  };
}

export const CHAPTER: Chapter = {
  n: 7, id: 'orchard', district: 'orchard', name: 'Light-up', station: 'orchard-mrt', ready: false,
  kaki: { open: 'Order placed! Christmas light-up × all. Pickup: Orchard Road.', done: 'Order failed.', next: 'Rerouting to: Little India & Kampong Glam.' },
  stages: STAGES_7,
  rules,
};
