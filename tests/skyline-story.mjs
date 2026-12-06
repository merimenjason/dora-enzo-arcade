// Skyline Guardians: ChapterGame (lib/skyline-story.ts), the kit's contract, and the MRT hop (lib/skyline-mrt.ts), run
// with a fixture chapter set in East Coast Park (taken out of play in memory, so this also checks a chapter sees its own district before it
// is in play). Four stages: fly to a point from the station; a timed stage that lends the shield and puts up a meter while
// two drones are blasted; land on a moving boat; fly in through a dome's door. A bot clears it, a seed replays it, a timer
// running out is "Try again", and a retry resets the stage. Runs against .checks/.
import assert from 'node:assert/strict';
import { NONE, BODY_Y, SkylineGame, insideSolid } from '../.checks/skyline-game.js';
import { FreeFlight, FREE_PADS, STATION_PADS } from '../.checks/skyline-free.js';
import { districtById } from '../.checks/skyline-districts.js';
import { edgeOf, regionFor } from '../.checks/skyline-world.js';
import { MRT_ON, RIDE_T, liveStations, stationById, arrival } from '../.checks/skyline-mrt.js';
import { MINDS } from '../.checks/skyline-ai.js';
import { ChapterGame, playChapter } from '../.checks/skyline-story.js';
import { NO_RULES, stageKey } from '../.checks/skyline-story-kit.js';
import { CHAPTERS, CARDS, chapterByN } from '../.checks/skyline-chapters.js';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; };
const I = (o = {}) => ({ ...NONE, ...o });
const run = (g, o, ticks) => { const ev = []; for (let k = 0; k < ticks; k++) ev.push(...g.step(I(o))); return ev; };
const near = (g, [x, y, z], r) => Math.hypot(g.hero.x - x, g.hero.y + BODY_Y - y, g.hero.z - z) < r;

// ---- the fixture: East Coast gets a rooftop and a kiosk (in memory only), and a four-stage chapter ----
const ec = districtById('eastcoast'); ok(ec.ready, 'East Coast is in play (switched on by packet I)'); ec.ready = false; // the fixture takes it out again, in memory only, so a chapter must still bring its own district

ec.pads.push({ id: 'fx-roof', name: 'the fixture roof', x: 660, y: 12, z: 0, r: 4 });
ec.landmarks.push({ id: 'fx-kiosk', name: 'kiosk', model: 'fx', x: 640, z: 80, rot: 0, solids: [{ k: 'box', x0: 636, x1: 644, y0: 0, y1: 6, z0: 76, z1: 84 }] });
const POINT = [640, 30, 40], DOOR = [700, 4, 150], MID = [700, 5, 122];
const boat = { id: 'fx-boat', name: 'the boat', x: 560, y: 1.5, z: 70, r: 4 }, BOAT = [boat], NOPADS = [];
const DOME = [{ k: 'shell', x: 700, z: 120, rx: 16, ry: 15, rz: 16, t: 1, hole: 3.5, door: { yaw: 0, w: 8, h: 8 } }], NOSOLIDS = [];
const fx = (g) => (g.fx ??= { k: 0 });
const rules = {
  begin(g, n) { g.fx = { k: 0 }; if (n === 1) { for (const i of [0, 1]) g.addDrone(620 + i * 10, 30, 40, { tag: 'fx' }); g.meter('fx', 'Drones', 2, 2); } },
  tick(g, n, ev) {
    if (n === 0 && near(g, POINT, 6)) g.clear(ev);
    if (n === 1) { const left = g.drones.filter((d) => d.tag === 'fx' && d.state !== 'defeat').length; g.meter('fx', 'Drones', left, 2, left === 1, ev); if (!left) g.clear(ev); }
    if (n === 2) g.mover(boat, 560 + 6 * Math.sin(g.stageT / 120), 1.5, 70);
    if (n === 3) { if (!fx(g).k && near(g, DOOR, 5)) fx(g).k = 1; if (fx(g).k && near(g, MID, 5)) g.clear(ev); }
  },
  goal(g, n) {
    const at = ([x, y, z], label, kind) => ({ x, y, z, label, kind });
    if (n === 0) return at(POINT, 'Fly to the point', 'ring');
    if (n === 1) { const d = g.nearestDrone(); return d ? at([d.x, d.y, d.z], 'Blast the drones', 'drone') : at(POINT, 'Wait', 'none'); }
    if (n === 2) return at([boat.x, boat.y, boat.z], g.padUnder()?.id === 'fx-boat' ? 'Hold C to land on the boat' : 'Fly over the boat', 'pad');
    return fx(g).k ? at(MID, 'Fly inside', 'ring') : at(DOOR, 'Fly to the door', 'ring');
  },
  landed(g, n, p, ev) { if (n === 2 && p.id === 'fx-boat') g.clear(ev); },
  pads: (g, n) => (n === 2 ? BOAT : NOPADS),
  solids: (g, n) => (n === 3 ? DOME : NOSOLIDS),
  knockedOut: () => 'The fixture knocked you out.',
};
const S = (i, o = {}) => ({ id: `fx-${i + 1}`, name: `Stage ${i + 1}`, idea: 'an idea', news: 'news', keys: 'keys', beacon: [600, 14, 0], start: [600, 14, 0, 0], ...o });
const FX = { n: 9, id: 'fixture', district: 'eastcoast', name: 'Fixture', station: 'marine-parade-mrt', ready: true,
  kaki: { open: 'Order placed! 1 × fixture.', done: 'Order failed.', next: 'Order rescheduled.' },
  stages: [S(0), S(1, { timer: { assist: 120, strict: 90 }, lends: 'shield', beacon: [620, 24, 20] }), S(2, { beacon: [575, 14, 50], start: [575, 14, 50, 0] }), S(3, { beacon: [700, 10, 190], start: [700, 10, 190, 0] })],
  rules };

// ---- the registry and the stubs ----
ok(CHAPTERS.length === 8 && CHAPTERS.every((c, i) => c.n === i + 2 && c.ready) && chapterByN(2).id === 'river' && chapterByN(9).district === 'eastcoast' && chapterByN(9).also.join() === 'changi', 'chapters 2 to 9 are listed in order, all ready');
ok(CARDS.length === 9 && CARDS[0].n === 1 && CARDS[0].ready && CARDS.slice(1).every((c) => c.ready), 'the chapter list: Marina Bay, then all eight chapters ready');
for (const c of CHAPTERS) ok(stationById(c.station) && districtById(c.district).station?.id === c.station, `chapter ${c.n} starts on ${c.station}, its district's station`);
{ const g = new ChapterGame({ seed: 1, chapter: CHAPTERS[0] }); run(g, {}, 30); ok(!g.failed && !g.won && g.goal().label.startsWith('Fly into the beacon'), 'a stub chapter runs without falling over'); }

// ---- starting: on the station, Kaki's order, the district, the beacon ----
{ const g = new ChapterGame({ seed: 1, chapter: FX }), st = stationById('marine-parade-mrt');
  ok(g.hero.state === 'stand' && g.hero.pad === st.id && g.hero.x === st.x && g.hero.z === st.z && !g.active && g.stage === 0, 'stage 1 starts standing on the chapter\'s station, its beacon waiting');
  const ev = g.step(I()); ok(ev.some((e) => e.k === 'toast' && e.from === 'kaki' && e.text === FX.kaki.open), 'Kaki\'s order comes as a toast on the first tick');
  ok(ev.some((e) => e.k === 'district' && e.id === 'eastcoast') && g.district === 'eastcoast', 'and the banner names East Coast Park, ready or not');
  ok(g.goal().kind === 'beacon' && g.goal().label === 'Fly into the beacon to start Stage 1: Stage 1' && g.stageDef.verb === 'an idea', 'the goal is the beacon; the card has the stage\'s idea');
  ok(g.pads.some((p) => p.id === 'fx-roof') && insideSolid(640, 3, 80, 0.5, g.solids) && !FREE_PADS.some((p) => p.id === 'fx-roof'), 'the chapter flies over its own district\'s pads and solids (Free Flight does not)');
  ok(edgeOf(800, 200, g.region).d === 0 && edgeOf(800, 200, regionFor((id) => districtById(id).ready)).d > 0, 'its district is flyable for the chapter, though not in Free Flight\'s region without it');
  ok(g.key === stageKey(9, 0) && g.key === 900, 'the stage\'s stars key'); }

// ---- a bot clears the whole chapter, and a seed replays it exactly ----
const runs = [];
for (const assist of [true, false]) for (const mind of ['casual', 'steady']) {
  const r = playChapter(FX, MINDS[mind], 3, { assist }, 600); runs.push(r);
  ok(r.won && r.stageTicks.length === 4, `${mind} bot, help ${assist ? 'on' : 'off'}: clears the fixture (${(r.ticks / 60).toFixed(0)} s, ${r.fails} retries)`);
  const k = (e) => r.events.filter((x) => x.k === e);
  ok(k('stage').length >= 4 && k('clear').length === 4 && k('win').length === 1 && k('lend').length === 1 && k('lend')[0].verb === 'shield', 'four stage cards, four clears, the win, and one shield lent');
  ok(k('toast').map((e) => e.text).join('|') === [FX.kaki.open, FX.kaki.done, FX.kaki.next].join('|'), 'Kaki: the order, "Order failed", and the next line');
  ok(k('meter').some((e) => e.id === 'fx' && e.v === 2) && k('meter').some((e) => e.id === 'fx' && e.v === 1 && e.warn) && k('meter').some((e) => e.id === 'fx' && e.v === null), 'the meter goes up, counts down, and comes down');
  ok(r.game.goal().label === 'East Coast Park is safe!', 'and the district is safe');
}
{ const a = playChapter(FX, MINDS.casual, 7, {}, 600), b = playChapter(FX, MINDS.casual, 7, {}, 600);
  ok(a.ticks === b.ticks && JSON.stringify(a.events) === JSON.stringify(b.events), 'a seed replays the chapter tick for tick'); }

// ---- continuing, lending, the timer, retries ----
{ const g = new ChapterGame({ seed: 2, chapter: FX, stage: 2, run: { rings: 0, drones: 2, hits: 1, kos: 0, misses: 0, time: 999, full: true } });
  ok(g.stage === 2 && !g.active && g.hero.state === 'fly' && g.has('shield') && g.stats.time === 999 && g.full, 'continuing at stage 3: flying in towards its beacon, the shield lent by stage 2 still on, the run\'s totals kept');
  ok(!new ChapterGame({ seed: 2, chapter: FX }).has('shield') && !new SkylineGame({ seed: 2 }).has('shield'), 'nothing is lent before its stage (and chapter 1 never lends)'); }
{ const g = new ChapterGame({ seed: 2, chapter: FX, stage: 1 }); g.begin(1, true); const ev0 = g.step(I());
  ok(ev0.some((e) => e.k === 'lend' && e.verb === 'shield') && g.has('shield') && g.powerMax === 100, 'stage 2 lends the shield (the base power bar, owning nothing)');
  ok(g.timeLeft === 120, 'a timed stage: 120 s with help on');
  const ev = run(g, {}, 120 * 60); ok(g.failed === 'Out of time: try again!' && ev.filter((e) => e.k === 'fail').length === 1, 'running out of time is "Try again"');
  g.retry(); ok(!g.failed && g.active && g.timeLeft === 120 && g.hp === g.maxHp && g.drones.filter((d) => d.state !== 'defeat').length === 2, 'a retry: back at the start, the clock and the drones reset');
  const off = new ChapterGame({ seed: 2, chapter: FX, stage: 1, assist: false }); off.begin(1, true); ok(off.timeLeft === 90, 'and 90 s with help off'); }
{ const g = new ChapterGame({ seed: 2, chapter: FX, stage: 1 }); g.begin(1, true); g.hero.state = 'ko'; g.hero.t = 999; const ev = run(g, {}, 1);
  ok(ev.some((e) => e.k === 'fail' && e.why === 'The fixture knocked you out.'), 'a knock-out says what the chapter says'); }

// ---- a moving pad carries a hero standing on it ----
{ const g = new ChapterGame({ seed: 2, chapter: FX, stage: 2 }); g.begin(2, true);
  Object.assign(g.hero, { x: boat.x, y: boat.y + 3, z: boat.z, state: 'fly' }); const ev = run(g, { down: true }, 90);
  ok(g.hero.state === 'stand' && g.hero.pad === 'fx-boat' && ev.some((e) => e.k === 'clear'), 'landing on the moving boat clears the stage');
  const g2 = new ChapterGame({ seed: 2, chapter: FX, stage: 2 }); g2.begin(2, true); Object.assign(g2.hero, { x: boat.x + 1, y: boat.y, z: boat.z, state: 'stand', pad: 'fx-boat' });
  const dx = g2.hero.x - boat.x; g2.mover(boat, boat.x + 5, boat.y + 1, boat.z - 2); ok(Math.abs(g2.hero.x - boat.x - dx) < 1e-9 && g2.hero.y === boat.y, 'mover: the hero standing on a pad moves with it'); }

// ---- the dome: in through the door, out through the oculus ----
{ const g = new ChapterGame({ seed: 2, chapter: FX, stage: 3 }); g.begin(3, true);
  ok(g.solids.includes(DOME[0]), 'the stage\'s own solids are in play');
  Object.assign(g.hero, { x: 700, y: 3, z: 160, yaw: 0, state: 'fly' }); run(g, { mx: 1 }, 150); ok(g.won && g.hero.z < 136 && g.hero.x === 700, 'straight in through the door, to the middle: the chapter is won');
  const w = new ChapterGame({ seed: 2, chapter: FX, stage: 3 }); w.begin(3, true); w.fx.k = 0;
  Object.assign(w.hero, { x: 712, y: 3, z: 120, yaw: Math.PI / 2, state: 'fly' }); run(w, { mx: -1 }, 120); ok(w.hero.x < 716 && w.hero.x > 700, 'flying out through the side wall: held inside');
  Object.assign(w.hero, { x: 700, y: 8, z: 120, state: 'fly' }); run(w, { up: true }, 180); ok(w.hero.y > 16 && Math.abs(w.hero.x - 700) < 1e-6 && Math.abs(w.hero.z - 120) < 1e-6, 'and straight up out through the oculus'); }

// ---- the MRT (on in Free Flight since packet I; still on or off per game) ----
{ ok(MRT_ON === true && new FreeFlight({ seed: 1 }).pads.some((p) => p.id.endsWith('-mrt')) && !new FreeFlight({ seed: 1, mrt: false }).pads.some((p) => p.id.endsWith('-mrt')), 'Free Flight has the stations (MRT_ON), and a game made with mrt: false has none');
  ok(STATION_PADS.length === 10 && liveStations().every((s) => s.line && s.y === 4 && !insideSolid(s.x, s.y + BODY_Y, s.z, 1.0, new FreeFlight({ seed: 1, mrt: true }).solids)), 'the ten stations in play each have a line and are clear to stand on');
  const g = new FreeFlight({ seed: 1, mrt: true }); g.gap = 1e9; ok(g.pads.some((p) => p.id === 'bayfront-mrt'), 'with the MRT on, the stations are pads');
  const land = (id) => { const p = g.padOf(id); Object.assign(g.hero, { x: p.x, y: p.y + 3, z: p.z, state: 'fly', pad: null, left: null }); return run(g, { down: true }, 90); };
  let ev = land('bayfront-mrt'); ok(g.ride?.phase === 'card' && ev.some((e) => e.k === 'ride' && e.phase === 'open' && e.at === 'bayfront-mrt') && g.save.stations.includes('bayfront-mrt'), 'landing on Bayfront opens the ride card');
  ok(g.rides.length === 0 && !g.rideTo('gardens-mrt'), 'nowhere visited yet: nothing to ride to');
  ev = run(g, { up: true }, 5); ok(!g.ride && ev.some((e) => e.k === 'ride' && e.phase === 'cancel'), 'taking off from the card closes it');
  Object.assign(g.hero, { x: 200, y: 40, z: 100, state: 'fly' }); run(g, {}, 2); ok(g.save.stations.includes('gardens-mrt'), 'flying over the Gardens visits its station');
  land('bayfront-mrt'); ok(g.rides.join() === 'gardens-mrt' && g.rideTo('gardens-mrt'), 'now the card offers the Gardens');
  ev = g.step(I({ mx: 1 })); const x0 = g.hero.x, t0 = g.t; ok(ev.some((e) => e.k === 'ride' && e.phase === 'go' && e.to === 'gardens-mrt'), 'the train leaves');
  ev = run(g, { mx: 1, up: true }, RIDE_T - 2); ok(g.hero.x === x0 && g.ride?.phase === 'ride' && !ev.some((e) => e.k === 'call'), 'on the train: keys do nothing, no calls');
  ev = run(g, {}, 3); const a = arrival('gardens-mrt');
  ok(ev.some((e) => e.k === 'ride' && e.phase === 'arrive' && e.to === 'gardens-mrt') && g.hero.state === 'stand' && g.hero.pad === 'gardens-mrt' && g.hero.x === a.x && g.hero.yaw === a.yaw && g.t - t0 <= RIDE_T + 3, 'three seconds later: standing on the Gardens station, facing into the district');
  ok(!g.ride, 'arriving does not open the card again'); }
console.log(`skyline story: ${n} checks passed`);
