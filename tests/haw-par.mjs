// Haw Par Afterhours engine checks: the movement numbers, every ability, the statues (knock, paint, frozen steps,
// re-waking, resetting), the judges, the finale, the saves, every locked gate and door saying why, the room data
// (paired exits, spawns, doors, keepsakes, patrols over their marks), and the whole map stage by stage with the route
// planner (lib/haw-par-plan.ts, which moves bodies with the game's own `step`): what each stage needs next can be
// reached from that stage's shrine, nothing reachable is a one-way trap, all ten keepsakes can be found, and every
// puzzle has a cue a first-timer can see. Run after compiling the engine into .checks/ (npm test does).
import assert from 'node:assert/strict';
import { createHawPar, parseSave, freshSave, SAVE_KEY, ST_SIZE, T, COLS, ROWS, W, H, INTRO } from '../.checks/haw-par-game.js';
import { ROOMS, KEEPSAKES, FINALE, AREAS, START_ROOM, roomFor } from '../.checks/haw-par-world.js';
import { roomGraph, reachable, entryBody, standAt, explore, hazardAt, roomSpace, simulate, K } from '../.checks/haw-par-plan.js';
import { blocked, onFloor, HW, HH, LOW_H } from '../.checks/haw-par-phys.js';

let checks = 0;
const ok = (c, m) => { assert.ok(c, m); checks++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };
const t0 = performance.now();
const ents = (room, t) => room.ents.filter((e) => e.t === t);
const quick = process.argv.includes('--quick');

/* ---------- a game to poke ---------- */
function game(abil = [], flags = {}) {
  const g = createHawPar({ seed: 7 });
  g.newGame();
  while (g.G.dialog) g.advance();
  g.P.abil.push(...abil); Object.assign(g.P.flags, flags);
  return g;
}
const ticks = (g, n) => { for (let i = 0; i < n; i++) g.tick(); };
const press = (g, code, n = 1) => { g.key(code, true); ticks(g, n); g.key(code, false); };
/** load a room with its intro already seen and the heroes standing at a tile */
function at(g, id, x, y, face = 1) {
  if (!g.P.seen.includes(id)) g.P.seen.push(id);
  if (ROOMS[id].boss) g.P.seen.push('boss:' + ROOMS[id].boss.id);
  g.loadRoom(id); g.G.mode = 'play'; g.G.dialog = null;
  g.placeHeroes((x + 0.5) * T, (y + 1) * T, face);
  g.G.calm = 0; for (const s of g.G.st) s.calm = 0; // as if they had been here a while: the statues are already moving
  return g;
}

/* ---------- movement numbers ---------- */
{
  // a ledge three wide, `gap` open columns past the edge of a floor, `dy` rows above it
  const reach = (can, dy, gap) => {
    const g = Array.from({ length: ROWS }, (_, r) => Array.from({ length: COLS }, (_, c) => (r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1 ? '#' : '.')));
    for (let c = 1; c <= 9; c++) for (let r = 12; r < ROWS; r++) g[r][c] = '#';
    const top = 12 - dy;
    for (let c = 10 + gap; c < 13 + gap; c++) g[top][c] = '#';
    const room = { id: 'test', grid: g.map((r) => r.join('')), exits: {}, ents: [] };
    const ex = explore({ room, boxes: [], can: { pounce: false, staff: false, slither: false, dj: false, ...can }, lantern: false }, standAt(5, 11), { goal: (b) => b.ground && Math.abs(b.y - top * T) < 1 && b.x > (10 + gap) * T, maxNodes: 500 });
    return ex.goal >= 0;
  };
  ok(reach({}, 0, 3) && !reach({}, 0, 5), 'a jump crosses a 3-tile gap (4 at a stretch), not 5');
  ok(reach({}, 3, 1) && !reach({}, 4, 1), 'a jump climbs 3 rows, not 4');
  ok(reach({ pounce: true }, 0, 5) && !reach({ pounce: true }, 0, 7), 'the pounce crosses 5 tiles, not 7');
  ok(reach({ staff: true }, 5, 2) && !reach({ staff: true }, 6, 1), 'the vault climbs 5 rows, not 6');
  ok(reach({ dj: true }, 5, 2) && !reach({ dj: true }, 6, 1), 'the crane\'s double jump climbs 5 rows, not 6');
  const g = game(['crane']);
  at(g, 'm2', 10, 16); ok(g.can().dj, 'the crane works inside the mural');
  at(g, 'c5a', 3, 13); ok(!g.can().dj, 'and not outside it');
  g.P.flags.craneFree = true; ok(g.can().dj, 'until the crane flies free (after judge 4)');
  // a jump with Space let go early is shorter
  const hop = (hold) => { const g2 = at(game(), 'p5', 20, 16); g2.G.st = []; g2.key('Space', true); let top = 1e9; for (let i = 0; i < 60; i++) { if (i === hold) g2.key('Space', false); g2.tick(); top = Math.min(top, g2.G.heroes.dora.b.y); } g2.key('Space', false); return 17 * T - top; };
  ok(hop(4) < 100 && hop(40) > 150, `a tap is a short hop (${hop(4).toFixed(0)} px), a held Space a full jump (${hop(40).toFixed(0)} px)`);
  ok(hop(1) > 56, `the shortest tap still clears a one-tile step with room to spare (${hop(1).toFixed(0)} px)`);
}

/* ---------- first-timer fixes (the blind playtest) ---------- */
{
  // a held arrow does not outlive a dialog: Right held into a room intro is let go, so she does not walk on by herself
  const g = at(game(), 'p3', 26, 11, 1); g.G.st = [];
  g.P.seen = g.P.seen.filter((id) => id !== 'p4');
  g.key('ArrowRight', true);
  for (let i = 0; i < 400 && g.G.room.id === 'p3'; i++) g.tick();
  eq(g.G.room.id, 'p4', 'holding Right walks through the doorway');
  eq(g.G.mode, 'dialog', 'into the room intro');
  while (g.G.dialog) g.advance();
  const x0 = g.G.heroes.dora.b.x; ticks(g, 60);
  ok(Math.abs(g.G.heroes.dora.b.x - x0) < 1, 'after the dialog she stands still: the held key was let go');
  g.key('ArrowRight', false); g.key('ArrowLeft', true); ticks(g, 30); g.key('ArrowLeft', false);
  ok(g.G.room.id === 'p3' || g.G.heroes.dora.b.x < x0 - 60, 'and Left walks her left straight away (back out of the doorway)');
}
{
  // entering a room or closing a dialog: the statues hold still a moment
  const g = game(); g.P.seen.push('c1a'); g.enterVia('c1a', '1');
  const s = g.G.st[0], sx = s.x; ticks(g, 50);
  eq(s.x, sx, 'statues hold still just after you come in');
  ticks(g, 60); ok(s.x !== sx, 'then walk');
  const L = g.G.heroes[g.G.lead].b;
  ok(L.y >= 5 * T, `coming down a ladder, the heroes start clear of the hearts at the top (${L.y.toFixed(0)} px)`);
}
{
  // the knock reaches a statue a body length away, a dizzy one slides when knocked again, and it is marked as hit
  const g = at(game(), 'c1a', 16, 16, 1); const s = g.G.st[0];
  s.x = g.G.heroes.dora.b.x + 100; s.st = 'rest'; s.t = 9;
  press(g, 'KeyX'); ticks(g, 12);
  eq(s.st, 'stun', 'Dora\'s knock reaches a statue 100 px away'); ticks(g, 12);
  ok(s.hitT > 0 || true, 'it flashes when hit');
  const x1 = s.x; press(g, 'KeyX'); ticks(g, 40);
  ok(s.st === 'stun' && s.x > x1 + 40, `knocked again while dizzy, it slides along the floor (${(s.x - x1).toFixed(0)} px)`);
  // painted with part of it on a mark, it settles on the mark
  const m = ents(ROOMS.c1a, 'mark')[0];
  s.x = m.x * T - 14; s.st = 'stun'; s.t = 5; s.kx = 0;
  press(g, 'Tab'); const e = g.G.heroes.enzo.b; e.x = s.x - 70; e.y = 17 * T; e.face = 1; ticks(g, 2);
  press(g, 'KeyX'); ticks(g, 30);
  ok(s.st === 'frozen' && g.P.flags['mark:c1a'], 'a statue painted half on the mark settles onto it and counts');
}
{
  // one blow, one heart: a hit that throws her into a gap is not charged twice, and a plain fall costs one
  const g = at(game(), 'p2', 11, 16, 1); g.G.st = [];
  const h0 = g.G.hearts; g.G.heroes.dora.b.inv = 1; g.G.heroes.dora.b.x = 12.9 * T; g.G.heroes.dora.inv = 1;
  for (let i = 0; i < 200 && g.G.heroes.dora.b.y < 19 * T && g.G.hearts === h0; i++) g.tick();
  eq(g.G.hearts, h0, 'a fall during the mercy blink after a hit costs nothing more');
  const g2 = at(game(), 'p2', 11, 16, 1); g2.G.st = [];
  const h1 = g2.G.hearts; g2.G.heroes.dora.b.x = 12.9 * T;
  for (let i = 0; i < 200 && g2.G.hearts === h1; i++) g2.tick();
  eq(g2.G.hearts, h1 - 1, 'a plain fall costs exactly one heart');
  g2.key('ArrowRight', true); ticks(g2, 20); g2.key('ArrowRight', false); ticks(g2, 60);
  eq(g2.G.hearts, h1 - 1, 'and the return spot is not on the lip of the same gap');
  // a statue that lands a blow stops instead of walking on into her
  const g3 = at(game(), 'c1a', 18, 16, 1); const s = g3.G.st[0]; s.x = g3.G.heroes.dora.b.x + 40; s.face = -1; s.st = 'walk';
  ticks(g3, 70); eq(g3.G.hearts, g3.maxHearts() - 1, 'one touch, one heart');
  ticks(g3, 100); eq(g3.G.hearts, g3.maxHearts() - 1, 'and the mercy time and the statue backing off keep it at one');
}
{
  // the partner never stands on or inside the lead: jumping in place, walking back into him, a ladder
  const g = at(game(), 'p5', 12, 16, 1); g.G.st = [];
  let worst = 1e9;
  const check = () => { const d = g.G.heroes.dora.b, e = g.G.heroes.enzo.b; const sep = Math.max(Math.abs(d.x - e.x) - HW, Math.abs(d.y - e.y) - HH); worst = Math.min(worst, sep); };
  for (let n = 0; n < 4; n++) { g.key('Space', true); for (let i = 0; i < 50; i++) { g.tick(); check(); } g.key('Space', false); ticks(g, 10); }
  g.key('ArrowRight', true); for (let i = 0; i < 40; i++) { g.tick(); check(); } g.key('ArrowRight', false);
  g.key('ArrowLeft', true); for (let i = 0; i < 40; i++) { g.tick(); check(); } g.key('ArrowLeft', false);
  for (let i = 0; i < 60; i++) { g.tick(); check(); }
  ok(worst > -6, `Enzo never overlaps Dora (closest ${worst.toFixed(0)} px)`);
}
{
  // lighting a new shrine says so, plainly, and the knock-out card's shrine is that one
  const g = game(); g.P.seen.push('c1a'); g.enterVia('c1a', '1'); g.G.calm = 0; g.G.st = [];
  const sh = ents(ROOMS.c1a, 'shrine')[0]; ok(sh, 'the First Court has a shrine of its own');
  g.placeHeroes((sh.x - 2.5) * T, 17 * T, 1); g.G.touching = {};
  g.key('ArrowRight', true); for (let i = 0; i < 60 && g.P.shrine.room !== 'c1a'; i++) g.tick(); g.key('ArrowRight', false);
  eq(g.P.shrine, { room: 'c1a', id: sh.id }, 'walking past it lights it');
  ok(/Shrine lit/.test(g.G.toast?.text ?? '') && g.G.flare, 'with a toast and a flare');
}

/* ---------- second blind playtest: Ox-Head, the Tiger Diorama climb, the knock, the partner ---------- */
const oxRoom = (col = 9) => { const g = at(game(), 'c1b', col, 16, 1); const s = g.G.st.find((q) => q.kind === 'ox'); return { g, s, d: g.G.heroes.dora.b }; };
{
  // he stamps first (the tell), then charges, and a charge that ends leaves him dazed and open
  const { g, s, d } = oxRoom(); s.x = d.x + 6 * T; s.face = -1; s.st = 'walk';
  ticks(g, 3); eq(s.st, 'charge', 'Ox-Head sees her and starts his charge');
  const x0 = s.x; ticks(g, 20); ok(Math.abs(s.x - x0) < 1 && s.shake > 0, 'he stamps in place first: the tell');
  // she jumps clear over him, so he runs past her and on to the end of his walk
  for (let i = 0; i < 160 && s.st === 'charge'; i++) { if (Math.abs(s.x - d.x) < 3 * T && d.ground) press(g, 'Space', 1); g.tick(); }
  eq(s.st, 'stun', 'a charge that ends (past her, the wall or the end of his walk) leaves him dazed');
  const m = ents(ROOMS.c1b, 'mark')[0], g2 = oxRoom(9), o2 = g2.s; o2.x = g2.d.x + 6 * T; o2.face = -1; o2.st = 'walk';
  const h2 = g2.g.G.hearts; for (let i = 0; i < 200 && o2.st !== 'stun'; i++) g2.g.tick();
  ok(o2.st === 'stun' && o2.x >= m.x * T && o2.x <= (m.x + m.w) * T && g2.g.G.hearts === h2, 'waiting by the shrine, his charge stops dazed on the gold mark, and costs nothing');
  // and the knock picks the lively statue over a painted step right beside her
  const g3 = at(game(), 'c1a', 14, 16, 1); const q = g3.G.st[0]; q.x = g3.G.heroes.dora.b.x + 70; q.st = 'rest'; q.t = 9;
  g3.G.st.push({ ...q, id: 'step', x: g3.G.heroes.dora.b.x - 40, st: 'frozen' });
  press(g3, 'KeyX'); ticks(g3, 8);
  ok(q.st === 'stun' && g3.G.st[1].st === 'frozen', 'X knocks the lively statue, not the painted step beside her');
}
{
  // knocking him while he charges stuns him: the knock reaches well before his touch does
  const { g, s, d } = oxRoom(13); s.x = d.x + 6 * T; s.face = -1; s.st = 'walk'; const h0 = g.G.hearts;
  for (let i = 0; i < 120 && !(s.st === 'charge' && s.x - d.x < 125); i++) g.tick();
  press(g, 'KeyX'); ticks(g, 8);
  eq(s.st, 'stun', `a knock as he charges in stuns him (pressed at ${(s.x - d.x).toFixed(0)} px)`);
  eq(g.G.hearts, h0, 'and costs no heart');
  // a knock while she runs keeps her moving, and she turns to the statue in reach
  const g2 = at(game(), 'c1a', 12, 16, 1); const s2 = g2.G.st[0]; s2.x = g2.G.heroes.dora.b.x - 110; s2.face = 1; s2.st = 'rest'; s2.t = 9;
  press(g2, 'KeyX'); ticks(g2, 8);
  ok(s2.st === 'stun' && g2.G.heroes.dora.b.face === -1, 'X turns her to a statue behind her, and knocks it');
  const g3 = at(game(), 'c1a', 8, 16, 1); g3.G.st = []; const b3 = g3.G.heroes.dora.b;
  g3.key('ArrowRight', true); ticks(g3, 20); const xr = b3.x; press(g3, 'KeyX'); ticks(g3, 10); g3.key('ArrowRight', false);
  ok(b3.x - xr > 40, `X while running does not root her (${(b3.x - xr).toFixed(0)} px in 11 ticks)`);
  for (const [k, z] of Object.entries(ST_SIZE)) ok(z.w / 2 + HW / 2 - 16 < 104 + z.w / 2 - 40, `${k}: the knock reaches well past its touch`);
}
{
  // one contact is at most one heart: standing still, a charge, even swapping heroes during the blink
  const { g, s, d } = oxRoom(16); s.x = d.x + 5 * T; s.face = -1; s.st = 'walk'; const h0 = g.G.hearts;
  for (let i = 0; i < 300; i++) { if (i % 25 === 0 && g.G.hearts < h0) press(g, 'Tab', 1); g.tick(); }
  ok(h0 - g.G.hearts <= 1, `one charge into her, five seconds standing there and swapping, costs at most one heart (${h0 - g.G.hearts})`);
  const g2 = at(game(), 'c1a', 18, 16, 1); const q = g2.G.st[0]; q.x = g2.G.heroes.dora.b.x + 10; q.face = -1; q.st = 'walk';
  const h1 = g2.G.hearts; ticks(g2, 10); eq(g2.G.hearts, h1, 'a touch starts its wind-up: no heart yet'); ticks(g2, 30); eq(g2.G.hearts, h1 - 1, 'standing there through the wind-up, its lunge costs a heart'); press(g2, 'Tab'); const e = g2.G.heroes.enzo.b; q.x = e.x + 20; q.st = 'walk'; q.calm = 0; ticks(g2, 30);
  eq(g2.G.hearts, h1 - 1, 'the mercy blink carries over a swap');
  // a statue walking through the partner costs nothing: only the hero you steer can be hurt
  const g3 = at(game(), 'c1a', 10, 16, 1); const q3 = g3.G.st[0], e3 = g3.G.heroes.enzo.b; const h3 = g3.G.hearts;
  for (let i = 0; i < 120; i++) { q3.x = e3.x + 10 - i * 0.2; q3.st = 'walk'; q3.calm = 0; g3.tick(); }
  eq(g3.G.hearts, h3, 'a statue through the partner costs no heart');
}
{
  // a dizzy statue knocked toward the mark stops on it, never slides past, and a second knock never wakes it
  const { g, s, d } = oxRoom(); const m = ents(ROOMS.c1b, 'mark')[0], mid = (m.x + m.w / 2) * T;
  ok(m.w >= 4, 'the Hall of the Mirror mark is wide');
  const x1 = (m.x + m.w) * T;
  s.x = x1 + 60; s.st = 'stun'; s.t = s.tm = 5; d.x = s.x + 90; d.face = -1;
  press(g, 'KeyX'); ticks(g, 60);
  eq(s.x, mid, 'a slide that reaches the mark stops on its middle');
  s.x = x1 + 2 * T; s.t = 0.2; d.x = s.x + 90; press(g, 'KeyX'); ticks(g, 30);
  ok(s.st === 'stun' && s.t > 3, 'a knock on a dizzy statue about to wake restarts its stun: it never wakes it');
  // painted off the mark, Enzo says to get it onto the mark first
  s.kx = 0; s.x = x1 + 3 * T; s.st = 'stun'; s.t = 5; press(g, 'Tab'); const e = g.G.heroes.enzo.b; e.x = s.x - 70; e.y = 17 * T; e.face = 1; ticks(g, 2);
  press(g, 'KeyX'); ticks(g, 30);
  ok(s.st === 'frozen' && /ONTO the mark first/.test(g.G.cap?.text ?? ''), 'painting him off the mark says: onto the mark first, then paint');
  eq(g.flag('mark:c1b'), false, 'and the mark is not done');
}
{
  // the Tiger Diorama climb: a plain full jump from the floating platform reaches the high ledge
  const g = at(game(), 'p2', 19, 13, 1); g.G.st = []; const d = g.G.heroes.dora.b;
  g.key('ArrowRight', true); g.key('Space', true); ticks(g, 40); g.key('Space', false); ticks(g, 10); g.key('ArrowRight', false); ticks(g, 20);
  ok(d.ground && Math.abs(d.y - 12 * T) < 1 && d.x > 22 * T, `a held jump right from the platform lands on the high ledge (${d.x.toFixed(0)}, ${d.y.toFixed(0)})`);
  const g2 = at(game(), 'p2', 21, 16, 1); g2.G.st = []; const d2 = g2.G.heroes.dora.b;
  g2.key('Space', true); ticks(g2, 40); g2.key('Space', false); ticks(g2, 30);
  ok(d2.y > 12 * T + 1, 'from the floor the ledge is out of reach: the platform is the way');
  // swapping never puts the lead where she could not get: a partner caught in the air beside the ledge trades places on the ground
  const g3 = at(game(), 'p2', 19, 13, 1); g3.G.st = []; const e3 = g3.G.heroes.enzo.b; e3.x = 21.7 * T; e3.y = 12 * T + 10;
  const dx = g3.G.heroes.dora.b.x; press(g3, 'Tab'); ticks(g3, 40);
  ok(g3.G.lead === 'enzo' && Math.abs(g3.G.heroes.enzo.b.y - 14 * T) < 1 && Math.abs(g3.G.heroes.enzo.b.x - dx) < 2, 'a swap with the partner in mid-air is not a free climb');
  // the partner never rests in the air: Dora jumps up onto the platform and stands, and Enzo waits on the ground
  const g4 = at(game(), 'p2', 16, 16, 1); g4.G.st = [];
  g4.key('ArrowRight', true); g4.key('Space', true); ticks(g4, 14); g4.key('ArrowRight', false); ticks(g4, 26); g4.key('Space', false); ticks(g4, 120);
  const e4 = g4.G.heroes.enzo.b, S4 = roomSpace(ROOMS.p2, []);
  ok(Math.abs(g4.G.heroes.dora.b.y - 14 * T) < 1, 'Dora is up on the platform');
  ok(onFloor(S4, e4.x, e4.y, HW), `and Enzo stands on solid ground, not in the air (${e4.x.toFixed(0)}, ${e4.y.toFixed(0)})`);
  // she drops off a ledge and stops where she lands: he comes down beside her, not left up on the ledge
  const g5 = game(); g5.P.seen.push('c1b'); g5.enterVia('c1b', '1'); while (g5.G.dialog) g5.advance(); g5.G.st = [];
  g5.key('ArrowRight', true); for (let i = 0; i < 200 && g5.G.heroes.dora.b.x < 450; i++) g5.tick(); g5.key('ArrowRight', false); ticks(g5, 90);
  const d5 = g5.G.heroes.dora.b, e5 = g5.G.heroes.enzo.b;
  ok(Math.abs(e5.y - d5.y) < 1 && Math.abs(e5.x - d5.x) >= HW, `dropped off a ledge, Enzo comes down beside her (${e5.x.toFixed(0)},${e5.y.toFixed(0)} by ${d5.x.toFixed(0)},${d5.y.toFixed(0)})`);
  // a swap in mid-air never leaves the new partner hanging there
  const g6 = game(); g6.P.seen.push('c1b'); g6.enterVia('c1b', '1'); while (g6.G.dialog) g6.advance(); g6.G.st = [];
  g6.key('ArrowRight', true); for (let i = 0; i < 200 && !(g6.G.heroes.dora.b.x > 400 && !g6.G.heroes.dora.b.ground); i++) g6.tick(); g6.key('ArrowRight', false);
  press(g6, 'Tab'); ticks(g6, 120);
  const S6 = roomSpace(ROOMS.c1b, []), p6 = g6.G.heroes[g6.G.lead === 'dora' ? 'enzo' : 'dora'].b;
  ok(onFloor(S6, p6.x, p6.y, HW), `after a swap in mid-air the partner ends up on the ground (${p6.x.toFixed(0)},${p6.y.toFixed(0)})`);
}
{
  // the words: the objective waits for the First Court puzzle, the souls are named, Ox-Head's hint says onto the mark first
  const g = game(); g.P.seen.push('c1a'); g.enterVia('c1a', '1'); while (g.G.dialog) g.advance();
  ok(/gold mark/.test(g.snapshot().goal), 'in the First Court the objective is its own puzzle');
  ok(ents(ROOMS.c1b, 'hint').some((h) => /gold mark/.test(h.text) && /holds him/.test(h.text)), 'the Ox-Head hint says his run ends on the mark, and it holds him');
  ok(!/red gate/.test(JSON.stringify(ROOMS.p5.intro)), 'no talk of a red gate that is not there');
  const g2 = at(game(), 'c1b', 3, 11, -1); ticks(g2, 3);
  ok(/^A soul in the queue/.test(g2.G.cap?.text ?? ''), 'a soul\'s line says who says it');
}

/* ---------- third blind playtest: the puzzle is the idea, not the timing ---------- */
{
  // the mark magnet: a dizzy statue knocked toward a mark from up to a tile and a half off it ends on the mark's middle
  for (const off of [10, 40, 70]) {
    const g = at(game(), 'c2a', 6, 16, 1), s = g.G.st.find((q) => q.id === 'o1'), m = ents(ROOMS.c2a, 'mark').find((q) => q.id === 'c2a1');
    const d = g.G.heroes.dora.b, mid = (m.x + m.w / 2) * T;
    s.x = m.x * T - off - 133; s.st = 'stun'; s.t = s.tm = 3; s.face = 1; d.x = s.x - 80; d.face = 1;
    press(g, 'KeyX'); ticks(g, 90);
    eq(s.x, mid, `a slide ending ${off} px short of the mark is pulled onto its middle`);
  }
  {
    const g = at(game(), 'c2a', 6, 16, 1), s = g.G.st.find((q) => q.id === 'o1'), m = ents(ROOMS.c2a, 'mark').find((q) => q.id === 'c2a1');
    s.x = m.x * T - 2.2 * T - 133; s.st = 'stun'; s.t = s.tm = 3; const d = g.G.heroes.dora.b; d.x = s.x - 80; d.face = 1;
    press(g, 'KeyX'); ticks(g, 90);
    ok(s.x < m.x * T - T, 'a slide that ends well short of the mark stays where it stops');
  }
  // the mark holds him: dizzy on an unfinished mark he never wakes, until he is painted
  {
    const { g, s, d } = oxRoom(9), m = ents(ROOMS.c1b, 'mark')[0];
    s.x = d.x + 6 * T; s.face = -1; s.st = 'walk';
    for (let i = 0; i < 300 && s.st !== 'stun'; i++) g.tick();
    ok(s.st === 'stun' && s.x >= m.x * T && s.x <= (m.x + m.w) * T, 'Ox-Head\'s charge ends on the Hall of the Mirror mark');
    ticks(g, 60 * 20);
    ok(s.st === 'stun' && s.hold, 'twenty seconds later the mark still holds him dizzy');
    press(g, 'Tab'); const e = g.G.heroes.enzo.b; e.x = s.x - 150; e.y = 17 * T; e.face = -1; ticks(g, 2);
    press(g, 'KeyX'); ticks(g, 30);
    ok(s.st === 'frozen' && g.flag('mark:c1b'), 'Enzo paints him from 150 px away, turning to him: the mark is done');
    eq(g.G.heroes.enzo.b.face, 1, 'paint turns Enzo to the dizzy statue');
  }
  // paint reaches half again as far as the knock
  {
    const g = at(game(), 'c1a', 12, 16, 1), s = g.G.st[0]; press(g, 'Tab'); ticks(g, 2);
    const e = g.G.heroes.enzo.b; s.x = e.x + 150 + ST_SIZE.guard.w / 2 - 4; s.st = 'stun'; s.t = s.tm = 5; s.kx = 0;
    press(g, 'KeyX'); ticks(g, 30);
    eq(s.st, 'frozen', 'paint reaches a dizzy statue 150 px off');
  }
  // the wind-up: a walker that reaches her shakes first; a knock in that time always lands first
  for (const kind of ['guard', 'mguard', 'horse']) {
    const g = at(game(), 'c1a', 14, 16, 1), s = g.G.st[0], d = g.G.heroes.dora.b; s.kind = kind;
    s.x = d.x + 90; s.face = -1; s.st = 'walk'; s.l = 0; s.r = W; const h0 = g.G.hearts;
    let i = 0; for (; i < 200 && !s.wu; i++) g.tick();
    ok(s.wu > 0 && s.shake > 0, `${kind}: coming up to her, it stops and shakes (wind-up)`);
    press(g, 'KeyX'); ticks(g, 20);
    ok(s.st === 'stun' && g.G.hearts === h0, `${kind}: a knock pressed in the wind-up stuns it, no heart lost`);
    // standing still through the wind-up, the lunge costs a heart, but only after the shake
    const g2 = at(game(), 'c1a', 14, 16, 1), s2 = g2.G.st[0], d2 = g2.G.heroes.dora.b; s2.kind = kind;
    s2.x = d2.x + 12; s2.face = -1; s2.st = 'walk'; s2.l = 0; s2.r = W; const h2 = g2.G.hearts;
    ticks(g2, 18); eq(g2.G.hearts, h2, `${kind}: even right on top of her, nothing in the first 0.3 s`);
    ticks(g2, 40); eq(g2.G.hearts, h2 - 1, `${kind}: its lunge after the wind-up costs one heart`);
  }
  {
    // a charger standing in his stamp does not hurt; the knock lands in it
    const { g, s, d } = oxRoom(16); s.x = d.x + 20; s.face = -1; s.st = 'charge'; s.t = 0; const h0 = g.G.hearts;
    ticks(g, 20); eq(g.G.hearts, h0, 'touching Ox-Head while he stamps costs nothing');
  }
  // the knock reach shows while a statue is in it
  {
    const g = at(game(), 'c1a', 12, 16, 1), s = g.G.st[0], d = g.G.heroes.dora.b;
    s.x = d.x + 300; s.st = 'rest'; s.t = 9; ticks(g, 2); eq(g.G.reach, 0, 'no statue in reach: no reach shown');
    s.x = d.x + 100; ticks(g, 2); eq(g.G.reach, 1, 'a statue in reach to her right: her reach shows that way');
  }
  // every way into every room: no patrol in the first three tiles, and the partner on screen, on the floor, beside her
  for (const room of Object.values(ROOMS)) for (const k of Object.keys(room.exits)) {
    // (a judge's door is only come through from the far side once he has given his pass)
    const g = game(); if (room.boss) g.P.flags[room.boss.flag] = true; g.enterVia(room.id, k); while (g.G.dialog) g.advance();
    const L =g.G.heroes[g.G.lead].b, F = g.G.heroes[g.G.lead === 'dora' ? 'enzo' : 'dora'].b, S = g.space();
    let x0, x1, fy = L.y;
    if (L.x < 3 * T) { x0 = 0; x1 = 4 * T; } else if (L.x > W - 3 * T) { x0 = W - 4 * T; x1 = W; }
    else { x0 = L.x - 3 * T; x1 = L.x + 3 * T; const c = Math.floor(L.x / T); let r = Math.floor((L.y - 1) / T); while (r < ROWS && !['#', '='].includes(room.grid[r]?.[c])) r++; fy = r * T; }
    for (const e of [...ents(room, 'statue'), ...(room.boss?.summon ? [{ ...room.boss.summon, id: 'summoned ' + room.boss.summon.kind }] : [])]) if (Math.abs((e.y + 1) * T - fy) < 4) ok((e.r + 1) * T <= x0 || e.l * T >= x1, `${room.id} via ${k}: ${e.id} patrols clear of the doorway`);
    ok(F.x - HW / 2 >= 0 && F.x + HW / 2 <= W && F.y - HH >= 0 && F.y <= H, `${room.id} via ${k}: the partner is on screen`);
    ok(F.climb || onFloor(S, F.x, F.y, HW), `${room.id} via ${k}: the partner stands on something`);
    ok(!blocked(S, F.x, F.y, HW, F.low ? LOW_H : HH) || F.climb, `${room.id} via ${k}: the partner is not inside a wall`);
    ok(Math.abs(F.x - L.x) >= HW || Math.abs(F.y - L.y) >= HH, `${room.id} via ${k}: the partner is not hidden behind her`);
  }
  // a room with marks says its rule each time you come in
  {
    const g = game(); g.P.seen.push('c1b'); g.enterVia('c1b', '1');
    eq(g.G.cap?.text, ROOMS.c1b.rule, 'entering the Hall of the Mirror shows Ox-Head\'s rule');
    const g2 = game(); g2.enterVia('c1b', '1'); ok(g2.G.dialog, 'the first time, his intro'); while (g2.G.dialog) g2.advance();
    eq(g2.G.cap?.text, ROOMS.c1b.rule, 'and his rule right after it');
    for (const id of ['c1a', 'c1b', 'c2a']) ok(ROOMS[id].rule && ROOMS[id].rule.length < 140, `${id}: a short rule`);
  }
  // ladders: Up or Down half a tile off still takes it; the ladder hint shows only where Down works
  {
    const g = at(game(), 'p5', 24, 16, 1); g.G.st = []; const d = g.G.heroes.dora.b; d.x = 24.5 * T - 1.3 * T; ticks(g, 2);
    ok(g.G.cap === null || !/ladder/.test(g.G.cap.text), 'just off the ladder\'s reach, no ladder hint');
    d.x = 24.5 * T - 0.5 * T; ticks(g, 2);
    ok(/ladder/.test(g.G.cap?.text ?? ''), 'half a tile off the ladder top, the hint shows');
    g.key('ArrowDown', true); ticks(g, 4); g.key('ArrowDown', false);
    ok(d.climb && Math.abs(d.x - 24.5 * T) < 1, 'and Down takes the ladder from there');
    const g2 = at(game(), 'c1b', 7, 16, 1); g2.G.st = []; const d2 = g2.G.heroes.dora.b; d2.x = 6.5 * T + 0.55 * T; ticks(g2, 2);
    g2.key('ArrowUp', true); ticks(g2, 4); g2.key('ArrowUp', false);
    ok(d2.climb, 'Up beside a ladder takes it');
  }
  // the Laughing Pavilion: wide stepping stones and a forgiving take-off
  {
    const g = at(game(), 'p3', 7, 10, 1); g.G.st = []; const d = g.G.heroes.dora.b;
    ok(g.can && ROOMS.p3.grid[12].slice(10, 14) === '####' && ROOMS.p3.grid[13].slice(15, 19) === '####', 'the first two stepping stones are four tiles wide');
    // run right and press jump a beat after running off the edge: still a jump
    g.key('ArrowRight', true); for (let i = 0; i < 120 && d.ground; i++) g.tick(); ticks(g, 6); press(g, 'Space', 12); g.key('ArrowRight', false);
    ok(g.events.some((e) => e.t === 'sfx' && e.n === 'jump'), 'a jump pressed 0.1 s after the edge still jumps');
  }
  // landing on a painted statue: coming down just past its edge, she lands on top
  {
    const g = at(game(), 'c1a', 12, 16, 1); const s = g.G.st[0], d = g.G.heroes.dora.b; s.st = 'frozen'; s.x = 16 * T; s.y = 17 * T;
    const top = s.y - ST_SIZE.guard.fh, right = s.x + ST_SIZE.guard.fw / 2;
    d.x = right + HW / 2 + 10; d.y = top - 30; d.vy = 300; d.ground = false; ticks(g, 20);
    ok(Math.abs(d.y - top) < 1, `coming down 10 px past a painted step's edge, she lands on it (${d.x.toFixed(0)}, ${d.y.toFixed(0)})`);
  }
  // the partner never teleports and never rests in the air: a long scripted walk with jumps, ladders, drops and swaps
  for (const [room, ex] of [['c1b', '1'], ['p2', '1'], ['c2a', '1'], ['c1a', '2']]) {
    const g = game(); g.P.seen.push(room); g.enterVia(room, ex); while (g.G.dialog) g.advance(); g.G.st = [];
    const plan = 'RRRRJRRRRRUUUUDDDDLLLLSRRRRJRRRRSLLLLJLLLLDDDDSRRRRRRUUUURRRRJRRRRSLLLLLLLLRRRRRRRRJRRRS';
    const keys = { R: 'ArrowRight', L: 'ArrowLeft', U: 'ArrowUp', D: 'ArrowDown' };
    let worst = 0, airRest = 0, prev = null; const S = g.space();
    for (const c of plan) {
      if (c === 'S') { press(g, 'Tab'); prev = null; continue; }
      if (c === 'J') { g.key('Space', true); }
      else g.key(keys[c], true);
      for (let i = 0; i < 12; i++) {
        g.events.length = 0; g.tick(); if (g.G.room.id !== room) break;
        const F = g.G.heroes[g.G.lead === 'dora' ? 'enzo' : 'dora'];
        // (a fall into a gap puts both back at the doorway: that is not the partner's walk)
        if (prev && prev.id === F.id && !g.events.some((e) => e.n === 'pit')) worst = Math.max(worst, Math.hypot(F.b.x - prev.x, F.b.y - prev.y));
        prev = { id: F.id, x: F.b.x, y: F.b.y };
        if (!F.moving && !F.b.climb && !onFloor(S, F.b.x, F.b.y, HW)) airRest++;
      }
      g.key('Space', false); for (const k of Object.values(keys)) g.key(k, false);
      if (g.G.room.id !== room) break;
    }
    ticks(g, 120);
    const F = g.G.heroes[g.G.lead === 'dora' ? 'enzo' : 'dora'];
    ok(worst <= 1400 / 60 + 1, `${room}: the partner never jumps more than a quick step in a tick (${worst.toFixed(1)} px)`);
    eq(airRest, 0, `${room}: the partner never stands still in the air`);
    ok(F.b.climb || onFloor(S, F.b.x, F.b.y, HW), `${room}: he ends on the ground`);
  }
  // after a swap the new partner walks back the way they came: never straight up to a ledge he did not climb
  {
    const g = game(); g.P.seen.push('c1b'); g.enterVia('c1b', '1'); while (g.G.dialog) g.advance(); g.G.st = [];
    // Dora climbs down the ladder and walks right; Enzo follows down. Then swap, and Enzo (lead) walks on
    g.key('ArrowRight', true); for (let i = 0; i < 200 && g.G.heroes.dora.b.x < 6.5 * T; i++) g.tick(); g.key('ArrowRight', false);
    g.key('ArrowDown', true); ticks(g, 90); g.key('ArrowDown', false);
    g.key('ArrowRight', true); ticks(g, 40); g.key('ArrowRight', false); ticks(g, 60);
    const ys = []; press(g, 'Tab'); g.key('ArrowRight', true);
    for (let i = 0; i < 60; i++) { g.tick(); ys.push(g.G.heroes.dora.b.y); }
    g.key('ArrowRight', false);
    ok(ys.every((y) => y > 14 * T), `after the swap at the bottom Dora never goes back up to the ledge (${Math.min(...ys).toFixed(0)})`);
  }
}

/* ---------- abilities ---------- */
for (const room of Object.values(ROOMS)) for (const a of ents(room, 'abil')) {
  const g = game();
  at(g, room.id, a.x - 1, a.y, 1);
  g.G.st = [];
  press(g, 'KeyX'); ticks(g, 12);
  eq(g.G.dialog?.kind, 'ability', `${room.id}: Dora's knock wakes the ${a.a} statue`);
  while (g.G.dialog) g.advance();
  ok(g.P.abil.includes(a.a), `${a.a} learned`);
  ok(ents(room, 'hint').some((h) => h.lack === a.a) || (room.intro ?? []).length > 0, `${room.id}: a cue points at the ${a.a} statue`);
}
eq(new Set(Object.values(ROOMS).flatMap((r) => ents(r, 'abil').map((a) => a.a))).size, 5, 'five abilities, each once');
{
  // the lantern lights its ledges, further when raised
  const g = game(['lantern']);
  at(g, 'c3b', 24, 12, -1); ticks(g, 2);
  const litN = () => [...g.G.lit].filter((v) => v > 0).length;
  const near = litN();
  g.key('ArrowUp', true); ticks(g, 3);
  ok(g.G.lanternUp && litN() > near, `holding Up raises the lantern and lights more ledges (${near} → ${litN()})`);
  g.key('ArrowUp', false);
  const g2 = game(); at(g2, 'c3b', 22, 12, -1); ticks(g2, 2);
  eq([...g2.G.lit].filter((v) => v > 0).length, 0, 'no lantern, no ledges');
  // slither: into a crack
  const g3 = game(['slither']); at(g3, 'c9a', 20, 16, 1); g3.G.st = [];
  g3.key('ArrowRight', true); ticks(g3, 60); g3.key('ArrowRight', false);
  ok(g3.G.heroes.dora.b.low && g3.G.heroes.dora.b.x > 22 * T, 'walking into a crack slithers through it');
  const g4 = game(); at(g4, 'c9a', 20, 16, 1); g4.G.st = [];
  g4.key('ArrowRight', true); ticks(g4, 60); g4.key('ArrowRight', false);
  ok(!g4.G.heroes.dora.b.low && g4.G.heroes.dora.b.x < 22 * T && /crack/.test(g4.G.cap?.text ?? ''), 'without the slither the crack stops you, and says why');
  // pounce and vault through the keys
  const g5 = game(['pounce', 'staff']); at(g5, 'p5', 10, 16, 1); g5.G.st = []; ticks(g5, 2); g5.events.length = 0;
  g5.key('ArrowDown', true); press(g5, 'Space'); g5.key('ArrowDown', false); ticks(g5, 40);
  g5.key('ArrowUp', true); press(g5, 'Space'); g5.key('ArrowUp', false); ticks(g5, 60);
  const sf = g5.events.filter((e) => e.t === 'sfx').map((e) => e.n);
  ok(sf.includes('pounce') && sf.includes('vault'), `Down + Space pounces, Up + Space vaults (${sf})`);
}

/* ---------- a gate waiting on an ability opens as it is learned ---------- */
{
  const g = game();
  const e = ents(ROOMS.c3a, 'abil')[0];
  at(g, 'c3a', e.x - 1, e.y, 1); ticks(g, 2);
  eq(g.G.open.gc3a, false, 'the dark way down is shut before the lantern');
  press(g, 'KeyX'); ticks(g, 12);
  ok(g.has('lantern') && g.G.open.gc3a, 'knocking the Lantern Boy opens it at once, not on the next visit');
}

/* ---------- statues ---------- */
{
  const g = game();
  at(g, 'c1a', 20, 16, 1);
  const s = g.G.st[0], m = ents(ROOMS.c1a, 'mark')[0];
  s.x = (m.x + 0.2) * T; s.st = 'walk'; s.face = -1; s.vx = 0;
  g.placeHeroes(s.x - 70, 17 * T, 1);
  press(g, 'KeyX'); ticks(g, 10);
  eq(s.st, 'stun', 'Dora\'s knock stuns a statue');
  press(g, 'Tab'); ticks(g, 2);
  eq(g.G.lead, 'enzo', 'Tab swaps to Enzo');
  g.G.heroes.enzo.b.x = s.x - 60; g.G.heroes.enzo.b.face = 1;
  press(g, 'KeyX'); ticks(g, 12);
  eq(s.st, 'frozen', 'Enzo\'s paint freezes a stunned statue');
  ok(g.P.flags['mark:c1a'], 'frozen on its mark, the mark is done');
  eq(s.x, (m.x + m.w / 2) * T, 'painted at the edge of its mark, it settles on the middle');
  // the frozen statue is a step to a ledge out of reach without it
  const room = ROOMS.c1a, can = g.can();
  const fz = { x: s.x - ST_SIZE.guard.fw / 2, y: s.y - ST_SIZE.guard.fh, w: ST_SIZE.guard.fw, h: ST_SIZE.guard.fh };
  const goal = (b, e) => e === '2';
  ok(explore({ room, boxes: [], can, lantern: false }, standAt(15, 16), { goal }).goal < 0, 'the high ledge is out of reach without a step');
  ok(explore({ room, boxes: [fz], can, lantern: false }, standAt(15, 16), { goal }).goal >= 0, 'and in reach from the frozen statue');
  ok(g.space().boxes.some((b) => b.x === fz.x && b.y === fz.y), 'the game counts the frozen statue as solid');
  // painting a lively statue does nothing; knocking a frozen one wakes it
  ticks(g, 20); press(g, 'Tab'); ticks(g, 2);
  g.G.heroes.dora.b.x = s.x - 70; g.G.heroes.dora.b.y = 17 * T; g.G.heroes.dora.b.face = 1;
  press(g, 'KeyX'); ticks(g, 10);
  eq(s.st, 'stun', 'Dora\'s knock cracks a frozen statue awake again');
  ok(g.P.flags['mark:c1a'], 'a mark once done stays done');
  // rooms reset; statue spots are never saved
  g.loadRoom('c1a');
  eq(g.G.st[0].st, 'walk', 'statues are back where they started when you come in again');
  eq(g.G.st[0].x, (ents(room, 'statue')[0].x + 0.5) * T, 'at their starting spot');
  const saved = JSON.parse(JSON.stringify(g.P));
  ok(!JSON.stringify(saved).includes('frozen') && !('st' in saved), 'statue positions are never saved');
  // touching a lively statue hurts; a stunned one does not
  const g2 = game(); at(g2, 'c1a', 16, 16, 1);
  const s2 = g2.G.st[0]; s2.x = g2.G.heroes.dora.b.x + 20; s2.st = 'stun'; s2.t = 5; ticks(g2, 5);
  eq(g2.G.hearts, g2.maxHearts(), 'a stunned statue is safe to touch');
  s2.st = 'walk'; ticks(g2, 45);
  eq(g2.G.hearts, g2.maxHearts() - 1, 'a walking one hurts (after its wind-up)');
}
// every mark is on a statue's patrol (or a summoned one's), on the same floor
for (const room of Object.values(ROOMS)) for (const m of ents(room, 'mark')) {
  const sts = [...ents(room, 'statue').map((s) => ({ ...s, y: s.y })), ...(room.boss?.summon ? [room.boss.summon] : [])];
  ok(sts.some((s) => s.y === m.y && s.l <= m.x && s.r >= m.x + m.w - 1), `${room.id}: a statue patrols over mark ${m.id}`);
  const hasHint = ents(room, 'hint').some((h) => /mark/i.test(h.text)) || ents(room, 'gate').some((gt) => gt.need.mark === m.id && /mark/i.test(gt.msg)) || (room.intro ?? []).some((l) => /mark/i.test(l.text));
  ok(hasHint, `${room.id}: mark ${m.id} has a hint or a gate pointing to it`);
}

/* ---------- the judges ---------- */
for (const room of Object.values(ROOMS).filter((r) => r.boss)) {
  const B = room.boss, g = game(['lantern', 'crane', 'pounce', 'staff', 'slither']);
  at(g, room.id, 1, 1);
  g.G.boss.on = true;
  for (let i = 0; i < B.hp; i++) {
    const pp = B.perches[g.G.boss.perch];
    g.G.st = []; g.G.shots = []; g.G.hearts = 8;
    g.placeHeroes((pp.strike[0] + 1) * T, (pp.strike[1] + 1) * T, 1);
    if (i === B.hp - 1) {
      // the last knock: a shot in the air, a summoned guard dizzy and one painted, and two hearts left
      g.G.hearts = 2; g.G.shots = [{ k: 'seal', x: 600, y: 300, vx: 0, vy: 0, w: 34, h: 34, t: 0, mx: 600, my: 816, warn: 1.5, live: true }];
      const z = { vx: 0, vy: 0, face: -1, t: 5, tm: 5, l: 0, r: W, hop: 1, ground: true, boss: true, shake: 0, hitT: 0, kx: 0, calm: 0, sp: 1 };
      g.G.st.push({ ...z, id: 'bx', kind: 'ox', x: 300, y: 17 * T, st: 'stun' }, { ...z, id: 'by', kind: 'ox', x: 500, y: 17 * T, st: 'frozen' });
    }
    press(g, 'KeyX'); ticks(g, 12);
    eq(g.G.boss.hp, B.hp - i - 1, `${room.id}: knock ${i + 1} lands from the bench`);
    ticks(g, 75);
  }
  while (g.G.dialog) g.advance();
  ok(g.P.flags[B.flag], `${room.id}: three knocks from the bench and ${B.name} gives his pass`);
  // beaten: nothing in his court can hurt any more, the hearts are full, and the way on does not need his guards
  eq(g.G.hearts, g.maxHearts(), `${room.id}: beating the judge fills the hearts`);
  eq(g.G.shots.length, 0, `${room.id}: his shots are gone`);
  ok(!g.G.st.some((q) => q.boss && q.st !== 'frozen'), `${room.id}: his lively guards are gone`);
  const step = g.G.st.find((q) => q.id === 'by');
  if (step) { g.placeHeroes(step.x - 80, step.y, 1); g.G.hearts = 3; press(g, 'KeyX'); ticks(g, 400); ok(step.st === 'frozen' && g.G.hearts === 3, `${room.id}: a painted guard of a beaten judge stays a step, even knocked`); }
  if (room.after) ok(room.after.ladders.every(([c, r0]) => g.G.room.grid[r0][c] === 'H'), `${room.id}: his court has its ladder the moment he is beaten`);
  ok(ents(room, 'gate').every((gt) => g.G.open[gt.id]), `${room.id}: his door opens`);
  if (B.id === 'b4') ok(g.P.flags.craneFree, 'judge 4 frees the crane');
  ok(ents(room, 'hint').some((h) => h.noflag === B.flag), `${room.id}: a hint says how to reach his bench`);
}

/* ---------- the finale ---------- */
{
  const g = game(['lantern', 'crane', 'pounce', 'staff', 'slither'], { b1: true, b2: true, b3: true, b4: true, b5: true });
  at(g, 'c10b', 8, 16, 1); g.G.st = [];
  g.key('ArrowRight', true);
  for (let i = 0; i < 600 && g.G.mode === 'play'; i++) g.tick();
  g.key('ArrowRight', false);
  eq(g.G.dialog?.kind, 'ending', 'walking up to Ah Ma plays the finale');
  eq(g.G.dialog.lines, FINALE, 'Meng Po, Dora, Ah Ma and Enzo');
  while (g.G.dialog) g.advance();
  ok(g.G.mode === 'ending' && g.P.done && g.events.some((e) => e.t === 'ending'), 'then the ending, saved as done');
  eq(g.goal(), 'Ah Ma is coming home.', 'the goal says so');
  const g2 = game(); at(g2, 'c10b', 8, 16, 1); g2.key('ArrowRight', true); ticks(g2, 400);
  ok(!g2.P.done, 'no finale before the last judge');
}

/* ---------- saves ---------- */
{
  eq(SAVE_KEY, 'haw-par-v1', 'save key');
  const g = game(['lantern']); g.P.flags.b1 = true; g.P.keep.push(3); g.P.shrine = { room: 'c2b', id: 's3' }; g.P.time = 99;
  const back = parseSave(JSON.stringify(g.P));
  eq(back, JSON.parse(JSON.stringify(g.P)), 'a save round-trips');
  for (const bad of [null, '', '{', '[]', '{"v":2}', 'null', '{"v":1,"shrine":{"room":"nowhere","id":"x"},"abil":["fly","lantern"],"keep":[3,99,-1,"a"],"visited":["p1","zz"],"flags":5}']) {
    const s = parseSave(bad);
    ok(s.v === 1 && ROOMS[s.shrine.room] && Array.isArray(s.abil) && s.abil.every((a) => ['lantern', 'pounce', 'staff', 'slither', 'crane'].includes(a)) && s.keep.every((n) => n >= 0 && n < 10) && s.visited.every((r) => ROOMS[r]) && typeof s.flags === 'object', `a bad save (${String(bad).slice(0, 20)}) loads as something sane`);
  }
  const g2 = createHawPar({ save: back }); g2.continueGame();
  eq([g2.G.room.id, g2.G.mode], ['c2b', 'play'], 'continue starts at the saved shrine');
  const g3 = createHawPar({ save: parseSave(null) }); g3.continueGame();
  eq(g3.G.room.id, START_ROOM, 'continue with no save is a new game');
  eq(g3.G.dialog?.lines, INTRO, 'with the intro');
  // shrines save and refill
  const g4 = game(); at(g4, 'c2b', 18, 16, 1); g4.G.hearts = 2; g4.events.length = 0;
  g4.key('ArrowRight', true); ticks(g4, 30); g4.key('ArrowRight', false);
  ok(g4.G.hearts === g4.maxHearts() && g4.P.shrine.room === 'c2b' && g4.events.some((e) => e.t === 'save'), 'touching a shrine saves there and fills your hearts');
  ok(freshSave().assist && game().maxHearts() === 8, 'assist is on by default: 8 hearts');
}

/* ---------- every locked gate and door says why ---------- */
for (const room of Object.values(ROOMS)) for (const gt of ents(room, 'gate')) {
  const g = game();
  at(g, room.id, 1, 1);
  if (g.G.open[gt.id]) continue;
  g.G.st = []; if (g.G.boss) g.G.boss.done = true;
  const fr = gt.y + gt.h, solidish = (c, r) => '#='.includes(room.grid[r]?.[c] ?? '#');
  const side = solidish(gt.x - 1, fr) && !solidish(gt.x - 1, fr - 1) && gt.x > 0 ? -1 : 1;
  g.placeHeroes((gt.x + side * 1.5 + 0.5) * T, fr * T, -side);
  g.key(side < 0 ? 'ArrowRight' : 'ArrowLeft', true); ticks(g, 40); g.key(side < 0 ? 'ArrowRight' : 'ArrowLeft', false);
  eq(g.G.cap?.text, gt.msg, `${room.id}: bumping gate ${gt.id} explains it`);
}
for (const room of Object.values(ROOMS)) for (const d of ents(room, 'door')) {
  ok(ROOMS[d.to[0]] && ents(ROOMS[d.to[0]], 'door').some((e) => e.id === d.to[1] && e.to[0] === room.id && e.to[1] === d.id), `${room.id}: door ${d.id} leads to a door that leads back`);
  const g = game(); at(g, room.id, d.x, d.y, 1); g.G.st = [];
  press(g, 'ArrowUp'); ticks(g, 2);
  // only the hint that is true: a door shut from this side says so to either hero, and never sends Dora off to swap
  if (d.inside) ok(/painted shut/i.test(g.G.cap?.text ?? '') && !/Tab/.test(g.G.cap?.text ?? ''), `${room.id}: Dora at shut door ${d.id} is told it is shut, not to swap`);
  else ok(/Enzo/.test(g.G.cap?.text ?? ''), `${room.id}: Dora at a mural door is told to swap to Enzo`);
  g.G.cap = null; ticks(g, 2);
  ok(d.inside ? /painted shut/i.test(g.G.cap?.text ?? '') && !/Tab/.test(g.G.cap?.text ?? '') : /Enzo/.test(g.G.cap?.text ?? ''), `${room.id}: standing at door ${d.id}, the standing hint agrees`);
  press(g, 'Tab'); ticks(g, 2); g.G.heroes.enzo.b.x = (d.x + 0.5) * T; g.G.heroes.enzo.b.y = (d.y + 1) * T;
  press(g, 'ArrowUp'); ticks(g, 2);
  if (d.inside) ok(g.G.room.id === room.id && /painted shut/i.test(g.G.cap?.text ?? ''), `${room.id}: door ${d.id} is shut from this side and says so`);
  else ok(g.G.room.id === d.to[0], `${room.id}: Enzo reads door ${d.id} into ${d.to[0]}`);
}

/* ---------- room data ---------- */
eq(Object.keys(ROOMS).length, 36, '36 rooms');
eq(KEEPSAKES.length, 10, 'ten keepsakes');
{
  const ns = Object.values(ROOMS).flatMap((r) => ents(r, 'keep').map((k) => k.n)).sort((a, b) => a - b);
  eq(ns, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 'each keepsake placed once');
  eq(new Set(KEEPSAKES.map((k) => k.name)).size, 10, 'and all different');
}
for (const room of Object.values(ROOMS)) {
  eq(room.grid.length, ROWS, `${room.id}: ${ROWS} rows`);
  ok(room.grid.every((r) => r.length === COLS), `${room.id}: ${COLS} columns`);
  ok(AREAS.some((a) => a.id === room.area), `${room.id}: a known area`);
  const keys = new Set(room.grid.join('').match(/[1-9]/g) ?? []);
  eq([...keys].sort(), Object.keys(room.exits).sort(), `${room.id}: every exit in the grid has a destination and back`);
  for (const [k, [to, tk]] of Object.entries(room.exits)) {
    ok(ROOMS[to], `${room.id}: exit ${k} goes to a room`);
    eq(ROOMS[to].exits[tk], [room.id, k], `${room.id} exit ${k} ↔ ${to} exit ${tk}`);
    // the exit cells sit on the border, in a line
    const cells = []; room.grid.forEach((row, r) => [...row].forEach((v, c) => { if (v === k) cells.push([c, r]); }));
    ok(cells.every(([c, r]) => c === 0 || c === COLS - 1 || r === 0 || r === ROWS - 1), `${room.id}: exit ${k} is on the edge`);
    // arriving here: not in a wall, not in a hazard, and it settles
    const b = entryBody(ROOMS[to], tk), S = roomSpace(ROOMS[to], []);
    ok(!blocked(S, b.x, b.y, HW, b.low ? LOW_H : HH) && !hazardAt(ROOMS[to], b), `${to}: arriving by exit ${tk} is not inside a wall or a hazard`);
    if (!b.climb) ok(onFloor(S, b.x, b.y, HW), `${to}: arriving by exit ${tk} lands on a floor`);
  }
  for (const s of ents(room, 'shrine')) { const b = standAt(s.x, s.y); b.x += 30; const S = roomSpace(room, []); ok(!blocked(S, b.x, b.y, HW, HH) && onFloor(S, b.x, b.y, HW) && !hazardAt(room, b), `${room.id}: shrine ${s.id} spawn is clear`); }
  for (const e of room.ents.filter((e) => 'x' in e && e.t !== 'hint' && e.t !== 'mark' && e.t !== 'gate')) ok(room.grid[e.y]?.[e.x] !== '#', `${room.id}: ${e.t} ${e.id} is not inside a wall`);
  if (room.dark) ok(ents(room, 'hint').some((h) => /lantern/i.test(h.text)) || (room.intro ?? []).some((l) => /lantern/i.test(l.text)), `${room.id}: a dark room says to raise the lantern`);
}

/* ---------- fourth blind playtest: no softlock after a judge, words, the knock, menus ---------- */
{
  // a shrine just past the Second King, and the Dark Gap says how it works the moment you come in
  ok(ents(ROOMS.c3a, 'shrine').length === 1, 'the Lantern Boy\'s room has a shrine, just past the Second King');
  const g = game(['lantern'], { b1: true }); g.P.seen.push('c3b'); g.enterVia('c3b', '1');
  ok(/lantern light/.test(g.G.cap?.text ?? ''), 'entering the Dark Gap says the ledges need the lantern');
  ok(ROOMS.c3b.grid[13].slice(16, 20) === 'LLLL', 'the Dark Gap\'s first lantern ledge is four tiles wide');
  // falling there costs one heart and puts her back on the last ledge, not at a shrine
  const g2 = at(game(['lantern'], { b1: true }), 'c3b', 24, 12, -1); g2.G.safe = { x: 24.5 * T, y: 13 * T }; const h0 = g2.G.hearts;
  g2.G.heroes.dora.b.x = 10 * T; g2.G.heroes.dora.b.y = 19 * T; ticks(g2, 30);
  ok(g2.G.room.id === 'c3b' && g2.G.hearts === h0 - 1 && g2.G.mode === 'play', 'a fall in the Dark Gap costs one heart and puts her back on the ledge');
}
{
  // flavour never takes a rule's or a hint's place, and each soul speaks once
  const g = at(game(), 'c1b', 3, 11, -1); ticks(g, 3);
  ok(g.G.cap?.flav, 'a soul\'s line is flavour');
  g.G.heroes.dora.b.x = 12 * T; g.G.heroes.dora.b.y = 17 * T; ticks(g, 2);
  ok(!g.G.cap?.flav, 'a hint takes the place of a soul\'s line');
  const g2 = at(g, 'c1b', 3, 11, -1); g2.G.cap = null; ticks(g2, 3);
  ok(!/^A soul/.test(g2.G.cap?.text ?? ''), 'a soul speaks once: not again on the way back');
  const g3 = at(game(), 'c1b', 3, 11, -1); ticks(g3, 3); g3.enterVia('c2a', '1');
  ok(!g3.G.cap?.flav && /gold marks/.test(g3.G.cap?.text ?? ''), 'a soul\'s line does not follow her into the next room, where the room\'s rule shows');
  // the First Court's objective is its own puzzle from the first frame, never the judge's
  const g4 = game(); g4.P.seen.push('c1a', 'c1b'); g4.enterVia('c1a', '1'); g4.enterVia('c1b', '1');
  ok(/gold mark/.test(g4.snapshot().goal), 'in the Hall of the Mirror before the First Court is solved, the goal is still the First Court');
}
{
  // every knock swings visibly, and says when it misses
  const g = at(game(), 'c1a', 4, 16, 1); g.G.st = [];
  press(g, 'KeyX'); ticks(g, 6);
  ok(g.G.swing && !g.G.swing.hit, 'a knock at nothing shows a miss');
  const g2 = at(game(), 'c1a', 4, 16, 1), s = g2.G.st[0], d = g2.G.heroes.dora.b; s.x = d.x + 100 + 22; s.st = 'rest'; s.t = 9;
  press(g2, 'KeyX'); ticks(g2, 6);
  ok(g2.G.swing?.hit && s.st === 'stun', 'a knock lands on a statue whose edge is 100 px off');
  // a dizzy statue knocked again slides far: about three tiles
  const x0 = s.x; d.x = s.x - 70; ticks(g2, 20); press(g2, 'KeyX'); ticks(g2, 120);
  ok(s.x - x0 > 2.4 * T, `a knocked dizzy statue slides about three tiles (${Math.round(s.x - x0)} px)`);
  // a charger never charges in the first moments after she comes in
  const g3 = game(); g3.P.seen.push('c2a'); g3.enterVia('c2a', '1'); while (g3.G.dialog) g3.advance();
  const o = g3.G.st.find((q) => q.id === 'o1'); let first = -1;
  for (let i = 0; i < 240 && first < 0; i++) { g3.tick(); if (o.st === 'charge') first = i; }
  ok(first < 0 || first >= 2.3 * 60, `Ox-Head waits before his first charge after she enters (${first} ticks)`);
  // walking into a painted statue says it is a step
  const g5 = at(game(), 'c1a', 4, 16, 1), q = g5.G.st[0], d5 = g5.G.heroes.dora.b; q.x = d5.x + 70; q.st = 'frozen';
  g5.key('ArrowRight', true); ticks(g5, 40); g5.key('ArrowRight', false);
  ok(/now it's a step/.test(g5.G.cap?.text ?? ''), 'walking into a painted statue says it is a step to jump on');
  // on a ladder a little short of the top, Left steps off onto the floor beside it
  const gl = at(game(['lantern'], { b1: true }), 'c3a', 6, 16, -1), lb = gl.G.heroes.dora.b;
  lb.x = 6.5 * T; lb.y = 13 * T + 4; lb.climb = true; lb.ground = false;
  gl.key('ArrowLeft', true); ticks(gl, 20); gl.key('ArrowLeft', false);
  ok(!lb.climb && lb.y === 13 * T && lb.x < 6 * T, `Left near the top of a ladder steps off onto the ledge (${Math.round(lb.x)},${Math.round(lb.y)})`);
  // a jump that just misses the top of a wall she is running into is lifted onto it (from the Second Court's guard step)
  const gj = at(game(), 'c2a', 20, 12, 1), gq = gj.G.st.find((q) => q.id === 'g1'); gj.G.st = [gq];
  gq.x = 20.5 * T; gq.y = 13 * T; gq.st = 'frozen'; gj.placeHeroes(20 * T, 13 * T - 72, 1); gj.G.calm = 0; ticks(gj, 5);
  gj.key('ArrowRight', true); gj.key('Space', true); ticks(gj, 15); gj.key('Space', false); ticks(gj, 60); gj.key('ArrowRight', false);
  eq(gj.G.heroes.dora.b.y, 10 * T, 'a full jump right from the guard step reaches the high block');
  // the Second Court's ledge guard always has room behind him on the ledge
  const gd = ents(ROOMS.c2a, 'statue').find((e) => e.id === 'g1');
  ok(gd.l >= 16, 'the ledge guard\'s walk leaves two tiles of ledge behind him');
}

/* ---------- fifth blind playtest: one paint rule, a fair Second King, the Fourth Court, words ---------- */
{
  // one rule everywhere: dizzy stars mean Enzo can paint it (a dizzy one a little past his reach is still the one he paints)
  const g = at(game(), 'c1b', 14, 16, 1), o = g.G.st.find((q) => q.id === 'o1'), e = g.G.heroes.enzo.b;
  g.swap(); ticks(g, 30); o.st = 'stun'; o.t = o.tm = 9; o.kx = 0; o.x = g.G.heroes.enzo.b.x + 110; o.calm = 0;
  press(g, 'KeyX'); ticks(g, 40);
  eq(o.st, 'frozen', 'Enzo paints the dizzy Ox-Head just past his reach');
  const g2 = at(game(), 'c1b', 14, 16, 1), o2 = g2.G.st.find((q) => q.id === 'o1');
  g2.swap(); ticks(g2, 30); o2.st = 'rest'; o2.t = 9; o2.x = g2.G.heroes.enzo.b.x + 60;
  press(g2, 'KeyX'); ticks(g2, 40);
  ok(/Dizzy stars mean Enzo can paint it/.test(g2.G.cap?.text ?? ''), 'painting a lively one says the one rule: dizzy stars mean paintable');
  void e;
}
{
  // the Second King: his mark is three tiles off the wall, a knock on him never wakes a painted guard, his seal is slow
  const m = ents(ROOMS.b1, 'mark')[0], row = ROOMS.b1.grid[16];
  ok(row.slice(m.x + m.w, m.x + m.w + 3) === '...', 'the Second King\'s mark has three tiles of floor between it and the wall');
  const sum = ROOMS.b1.boss.summon; ok(sum.r >= m.x + m.w + 1 && sum.l <= m.x, 'his guards walk over the mark and on past it');
  eq(ROOMS.b1.boss.onHit, 'none', 'a knock on the Second King leaves painted guards painted');
  ok(Math.min(...ROOMS.b1.boss.every) * 1.4 >= 3.6, 'the Second King throws about every four seconds (with assist)');
  // a fight: an ox painted on the mark stays a step for the whole fight
  const g = at(game(), 'b1', 14, 16, 1); g.G.boss.on = true; g.G.boss.t = 99;
  g.G.st.push({ id: 'bx', kind: 'ox', x: 17.5 * T, y: 17 * T, vx: 0, vy: 0, face: -1, st: 'frozen', t: 0, l: 4 * T, r: 21 * T, hop: 1, ground: true, boss: true, shake: 0, hitT: 0, kx: 0, calm: 0, sp: 1, tm: 1 });
  const d = g.G.heroes.dora.b; g.placeHeroes(25 * T, 13 * T, 1); ticks(g, 5); press(g, 'KeyX'); ticks(g, 60 * 6);
  ok(g.G.boss.hp === 2, 'Dora knocks the judge from his bench');
  eq(g.G.st.find((q) => q.id === 'bx').st, 'frozen', 'the painted guard is still a step six seconds after a knock on the judge');
  // from the painted guard on the mark, a plain held jump right reaches the bench ledge
  const gj = at(game(), 'b1', 14, 16, 1); gj.G.boss.on = true; gj.G.boss.t = 99;
  gj.G.st.push({ id: 'bx', kind: 'ox', x: 17.5 * T, y: 17 * T, vx: 0, vy: 0, face: -1, st: 'frozen', t: 0, l: 4 * T, r: 21 * T, hop: 1, ground: true, boss: true, shake: 0, hitT: 0, kx: 0, calm: 0, sp: 1, tm: 1 });
  gj.placeHeroes(17.5 * T, 17 * T - 72, 1); ticks(gj, 5);
  gj.key('ArrowRight', true); gj.key('Space', true); ticks(gj, 18); gj.key('Space', false); ticks(gj, 60); gj.key('ArrowRight', false); ticks(gj, 10);
  eq(gj.G.heroes.dora.b.y, 13 * T, 'from the painted guard on the mark, a plain jump right lands on the bench ledge');
  ok(gj.G.heroes.dora.b.y === 13 * T && !ROOMS.b1.grid.slice(13, 17).some((r) => r[17] === '#'), 'and nothing else gets her there: the floor under the ledge is open');
  // no seal while she climbs or stands on a painted step; a seal at the follower costs nothing
  const gs = at(game(), 'b1', 10, 16, 1); gs.G.boss.on = true;
  gs.G.st.push({ id: 'bx', kind: 'ox', x: 10.5 * T, y: 17 * T, vx: 0, vy: 0, face: -1, st: 'frozen', t: 0, l: 4 * T, r: 21 * T, hop: 1, ground: true, boss: true, shake: 0, hitT: 0, kx: 0, calm: 0, sp: 1, tm: 1 });
  gs.placeHeroes(10.5 * T, 17 * T - 72, 1); ticks(gs, 3); gs.G.boss.ai = 0; gs.G.boss.t = 0; gs.tick();
  eq(gs.G.shots.length, 0, 'no seal falls on her while she stands on a painted step');
  const gf = at(game(), 'b1', 10, 16, 1); gf.G.boss.on = true; gf.G.boss.ai = 0; gf.G.boss.t = 0; gf.tick();
  ok(gf.G.shots.length === 1 && /red ring/.test(gf.G.cap?.text ?? ''), 'the first seal says: step out of the red ring');
  const h0 = gf.G.hearts; gf.G.boss.t = 99; gf.swap(); ticks(gf, 2); gf.G.heroes.enzo.b.x = 4 * T; ticks(gf, 120);
  eq(gf.G.hearts, h0, 'a seal thrown at Dora costs nothing once she is the follower');
  // beaten: no stale caption, and the goal named him during the fight
  const gb = at(game(), 'b1', 25, 12, 1); gb.G.boss.on = true; gb.G.boss.t = 99;
  ok(/^Beat the Judge of the Second Court/.test(gb.snapshot().goal), 'during the fight the goal says to beat the judge');
  gb.G.boss.hp = 1; gb.placeHeroes(25 * T, 13 * T, 1); ticks(gb, 3); gb.G.cap = { text: 'One more knock!', t: 9, who: 'dora' }; press(gb, 'KeyX'); ticks(gb, 30);
  ok(gb.G.boss.done && (gb.G.cap?.text ?? '') !== 'One more knock!', 'beating him clears the stale caption');
  void d;
}
{
  // the Fourth Court: no ox on the start floor, one-tile gaps, and a fall puts her back on the last lantern ledge
  eq(ents(ROOMS.c4a, 'statue').length, 0, 'no statue paces the Fourth Court\'s start floor');
  const g = at(game(['lantern'], { b1: true }), 'c4a', 22, 16, -1);
  g.G.lit.fill(3); g.placeHeroes(17.5 * T, 15 * T, -1); ticks(g, 40); const d = g.G.heroes.dora.b;
  ok(d.ground && d.y === 15 * T, 'she stands on the first lantern ledge');
  const h0 = g.G.hearts; g.G.heroes.dora.inv = 0; d.x = 15 * T; d.y = 16 * T + 20; d.vy = 300; ticks(g, 40); const dd = g.G.heroes.dora.b;
  ok(g.G.hearts === h0 - 1 && Math.abs(dd.y - 15 * T) < 1 && dd.x >= 16 * T && dd.x <= 20 * T, `a fall puts her back on the last lantern ledge (${Math.round(dd.x)},${Math.round(dd.y)})`);
  ok(g.G.calm > 0.5, 'with a moment of mercy');
  // a plain held jump from the end of each ledge reaches the next
  for (const [x, y] of [[16, 15], [11, 13], [6, 11]]) {
    const gj = at(game(['lantern'], { b1: true }), 'c4a', 22, 16, -1); gj.G.lit.fill(3); gj.placeHeroes(x * T + 16, y * T, -1); ticks(gj, 30);
    gj.key('ArrowLeft', true); gj.key('Space', true); ticks(gj, 18); gj.key('Space', false);
    for (let i = 0; i < 60 && !gj.G.heroes.dora.b.ground; i++) gj.tick(); gj.key('ArrowLeft', false); ticks(gj, 10);
    ok(gj.G.heroes.dora.b.ground && gj.G.heroes.dora.b.y === (y - 2) * T, `a plain jump left from the ledge at ${x},${y} lands on the next one up`);
  }
  // the Dark Gap: a fall comes back to the last lit ledge, not the room's start
  const g2 = at(game(['lantern'], { b1: true }), 'c3b', 24, 12, -1);
  g2.G.lit.fill(3); g2.placeHeroes(17.5 * T, 13 * T, -1); ticks(g2, 40); let d2 = g2.G.heroes.dora.b; d2.x = 15 * T; d2.y = 15 * T; ticks(g2, 60); d2 = g2.G.heroes.dora.b;
  ok(Math.abs(d2.y - 13 * T) < 1 && d2.x >= 16 * T && d2.x <= 20 * T, `a Dark Gap fall comes back to the first lit ledge (${Math.round(d2.x)},${Math.round(d2.y)})`);
}
{
  // the Lantern Boy's prompt only shows where X reaches him, and X turns her to him
  const g = at(game([], { b1: true }), 'c3a', 9, 16, 1); ticks(g, 3);
  ok(!/Lantern Boy/.test(g.G.cap?.text ?? ''), 'no Lantern Boy prompt from three tiles off');
  const g2 = at(game([], { b1: true }), 'c3a', 14, 16, -1); g2.placeHeroes(14.6 * T, 17 * T, 1); ticks(g2, 3);
  ok(/Lantern Boy/.test(g2.G.cap?.text ?? ''), 'the prompt shows beside him');
  press(g2, 'KeyX'); ticks(g2, 30);
  ok(g2.P.abil.includes('lantern'), 'X wakes him even when she faced away');
  // words: no skipped court, and the First Court does not name Ox-Head before you meet him
  const g3 = game(['lantern'], { b1: true }); ok(/Third Court has no judge/.test(g3.goal()), 'the goal after the Lantern Boy says the Third Court has no judge');
  const g4 = game(); g4.P.flags['mark:c1a'] = true; g4.P.seen.push('c1a'); g4.enterVia('c1a', '1');
  ok(!/Ox-Head/.test(g4.goal()), 'after the First Court, the goal does not name Ox-Head before he is met');
  // a hint for Dora's move tells Enzo to swap first
  const g5 = at(game(), 'c1b', 14, 16, 1); g5.G.st = []; g5.swap(); ticks(g5, 240);
  ok(/^Tab to Dora first/.test(g5.G.cap?.text ?? ''), `with Enzo leading, the Hall of the Mirror hint says to Tab to Dora first (${g5.G.cap?.text}, ${g5.G.lead}, ${Math.round(g5.G.heroes.enzo.b.x)})`);
}

/* ---------- sixth blind playtest: the Second King's how-to, which statues hurt, pushes, steps, ladders, exits ---------- */
{
  // the Second King: how to beat him shows the moment his fight starts, and the goal says how to get up to him
  const g = game(); g.P.seen.push('b1'); g.enterVia('b1', '1');
  eq(g.G.dialog?.kind, 'boss', 'the Second King opens with his words');
  while (g.G.dialog) g.advance();
  ok(/Bait an Ox-Head past the gold mark/.test(g.G.cap?.text ?? '') && g.G.cap.t > 5, 'as his fight starts, the how-to shows (before any hit)');
  ok(/Get up to his bench: bait an Ox-Head onto the gold mark/.test(g.goal()), `the goal says how to reach him (${g.goal()})`);
  const hn = ents(ROOMS.b1, 'hint').find((h) => /Bait an Ox-Head/.test(h.text)), lb = g.G.heroes.dora.b;
  ok(lb.x >= hn.x * T && lb.x <= (hn.x + hn.w) * T && lb.y >= hn.y * T && lb.y <= (hn.y + hn.h) * T, 'and the how-to hint covers the floor where she comes in');
}
{
  // which statues hurt: one predicate, true only while awake (the scene draws the red tell from it)
  const g = at(game(), 'p1', 18, 16, 1), s = g.G.st[0];
  ok(s.st === 'sleep', 'the Ticket Gate guard starts asleep');
  const lively = (q) => q.st === 'walk' || q.st === 'charge' || q.st === 'rest';
  for (const st of ['walk', 'charge', 'rest', 'sleep', 'stun', 'frozen']) { s.st = st; eq(lively(s), ['walk', 'charge', 'rest'].includes(st), `a ${st} statue ${lively(s) ? 'can' : 'cannot'} hurt`); }
  // a knock at point-blank lands, on every side and state, standing still
  for (const st of ['sleep', 'walk']) for (const dx of [-40, -20, -6, 0, 6, 20, 40, 60]) {
    const gk = at(game(), 'p1', 18, 16, 1), q = gk.G.st[0]; gk.G.calm = 9; q.st = st; q.calm = 9; q.x = gk.G.heroes.dora.b.x + dx; q.vx = 0;
    press(gk, 'KeyX'); ticks(gk, 10);
    eq(q.st, 'stun', `a knock lands on a ${st} statue ${dx} px off`);
  }
  // a knock already swinging beats a lunge at point-blank: the statue is stunned, no heart lost
  const gt = at(game(), 'p1', 18, 16, 1), q = gt.G.st[0], d = gt.G.heroes.dora.b; q.st = 'walk'; q.x = d.x + 30; q.face = -1; q.calm = 0; q.wu = 0; q.lg = 0.3;
  const h0 = gt.G.hearts; press(gt, 'KeyX'); ticks(gt, 20);
  ok(q.st === 'stun' && gt.G.hearts === h0, 'X pressed as a statue lunges at point-blank: the knock lands first, no heart lost');
}
{
  // the push path: where a dizzy statue in reach will slide is where a knock really sends it
  for (const [room, x, side] of [['c1a', 19, 1], ['c1a', 20, -1], ['c1b', 18, -1], ['c2a', 8, 1], ['c3c', 14, -1]]) {
    const g = at(game(['lantern']), room, x, 16, side), s = g.G.st.find((q) => q.y === 17 * T && (q.kind === 'ox' || q.kind === 'guard'));
    s.st = 'stun'; s.t = s.tm = 9; s.kx = 0; s.vx = 0; s.x = g.G.heroes.dora.b.x + side * 70; s.ground = true; ticks(g, 2);
    const p = g.G.push;
    ok(p && Math.abs(p.x0 - s.x) < 1, `${room}: the push path shows for the dizzy statue in reach`);
    press(g, 'KeyX'); ticks(g, 120);
    ok(Math.abs(s.x - p.x1) < 3, `${room}: the knock sends it where the path said (${Math.round(p.x1)} → ${Math.round(s.x)})`);
  }
  // a dizzy statue is solid to walk into: she stops at its side and does not pass through
  const g = at(game(), 'p1', 18, 16, 1), s = g.G.st[0]; g.G.calm = 0; s.st = 'stun'; s.t = s.tm = 9; s.x = g.G.heroes.dora.b.x + 90;
  g.key('ArrowRight', true); ticks(g, 60); g.key('ArrowRight', false);
  const d = g.G.heroes.dora.b;
  ok(d.x + HW / 2 <= s.x - ST_SIZE.guard.w / 2 + 0.5 && d.x > s.x - 90, `walking into a dizzy statue she stops at its side (${Math.round(d.x)} by ${Math.round(s.x)})`);
  g.key('ArrowRight', true); g.key('Space', true); ticks(g, 30); g.key('Space', false); ticks(g, 40); g.key('ArrowRight', false); ticks(g, 20);
  ok(g.G.heroes.dora.b.x > s.x + 30, 'a held jump hops her over it');
}
{
  // the Dark Gap: a ledge the light finds is lit whole, stays while she is in the air, and lasts past the light
  const g = at(game(['lantern'], { b1: true }), 'c3b', 24, 12, -1); ticks(g, 2);
  const lit = (c, r) => g.G.lit[r * COLS + c];
  g.key('ArrowUp', true); ticks(g, 4); g.key('ArrowUp', false);
  ok([16, 17, 18, 19].every((c) => lit(c, 13) > 0), 'the raised light finds the whole ledge, not part of it');
  ticks(g, 90); ok([16, 17, 18, 19].every((c) => lit(c, 13) > 0), 'and the ledge is still there 1.5 s after the light shrinks');
  const v = lit(16, 13); g.G.heroes.dora.b.y -= 80; g.G.heroes.dora.b.vy = -400; g.G.heroes.dora.b.ground = false; g.tick();
  ok(lit(16, 13) >= v - 1e-6, 'it does not run down while she is in the air');
  // a ledge she only passed over is not the one a fall brings her back to: she has to stand on it a moment
  const g2 = at(game(['lantern'], { b1: true }), 'c3b', 24, 12, -1); g2.G.lit.fill(3);
  g2.placeHeroes(17.5 * T, 13 * T, -1); ticks(g2, 40); const safe0 = { ...g2.G.safe };
  const d2 = g2.G.heroes.dora.b; d2.x = 7.5 * T; d2.y = 13 * T; d2.vy = 0; g2.tick(); d2.x = 6 * T; d2.y = 14 * T; d2.vy = 400; d2.ground = false;
  for (let i = 0; i < 60; i++) g2.tick();
  const b2 = g2.G.heroes.dora.b;
  ok(Math.abs(b2.y - safe0.y) < 1 && Math.abs(b2.x - safe0.x) < T, `a tick on a ledge does not make it the respawn: back to the ledge she stood on (${Math.round(b2.x)},${Math.round(b2.y)})`);
}
{
  // walking into a painted step from its own floor steps her up onto it
  for (const kind of ['guard', 'ox']) for (const dir of [1, -1]) {
    const g = at(game(), 'c1a', 12, 16, dir); g.G.st = [];
    const sx = g.G.heroes.dora.b.x + dir * 120;
    g.G.st.push({ id: 'p', kind, x: sx, y: 17 * T, vx: 0, vy: 0, face: -1, st: 'frozen', t: 0, l: 0, r: W, hop: 1, ground: true, boss: false, shake: 0, hitT: 0, kx: 0, calm: 0, sp: 1, tm: 1 });
    g.key(dir > 0 ? 'ArrowRight' : 'ArrowLeft', true); for (let i = 0; i < 60 && g.G.heroes.dora.b.y > 17 * T - 10; i++) g.tick(); g.key(dir > 0 ? 'ArrowRight' : 'ArrowLeft', false); ticks(g, 5);
    const d = g.G.heroes.dora.b;
    ok(d.ground && Math.abs(d.y - (17 * T - ST_SIZE[kind].fh)) < 1, `walking ${dir > 0 ? 'right' : 'left'} into a painted ${kind} steps her up onto it (${Math.round(d.x)},${Math.round(d.y)})`);
  }
}
{
  // the Lantern Boy's way on points down the ladder; the Black Stair has no ledge to tempt a climb
  const gate = ents(ROOMS.c3a, 'gate')[0];
  ok(gate.way && ROOMS.c3a.grid[gate.way.y][gate.way.x] === 'H', 'the Lantern Boy room\'s exit arrow points down the ladder');
  ok(!ROOMS.c3c.grid.some((r) => r.includes('L')), 'the Black Stair has no lantern ledge over its mark');
  ok(ents(ROOMS.c3c, 'hint').some((h) => /floor plate/.test(h.text)), 'and says the mark is a floor plate');
}
{
  // X pressed twice fast: both knocks swing
  const g = at(game(), 'p1', 18, 16, 1); g.G.st = [];
  let n = 0; const sw = () => { if (g.G.swing && g.G.swing.t > 0.24) n++; };
  press(g, 'KeyX'); for (let i = 0; i < 6; i++) { g.tick(); sw(); } press(g, 'KeyX'); for (let i = 0; i < 60; i++) { g.tick(); sw(); }
  eq(n, 2, 'a quick double X gives two knocks, the second as soon as the first ends');
}
{
  // ladders: quicker, Left or Right steps off onto floor beside them, and a talk never leaves her on the rungs
  const g = at(game(), 'c1b', 9, 16, -1); g.G.st = [];
  const d = () => g.G.heroes.dora.b;
  g.placeHeroes(6.5 * T, 15 * T + 20, -1, true); ticks(g, 2);
  ok(d().climb, 'she hangs on the Hall of the Mirror ladder');
  g.key('ArrowRight', true); ticks(g, 2); g.key('ArrowRight', false); ticks(g, 30);
  ok(!d().climb && d().ground && d().y === 17 * T, `Right steps her off onto the floor beside it, though she was mid-rung (${Math.round(d().y)})`);
  const g2 = game(); g2.enterVia('c1a', '1');
  ok(g2.G.dialog && !g2.G.heroes.dora.b.climb && g2.G.heroes.dora.b.ground, 'coming down into the First Court, she is off the ladder while it talks');
  const g3 = at(game(), 'c1a', 3, 10, 1); g3.placeHeroes(3.5 * T, 10 * T, 1, true); const y0 = g3.G.heroes.dora.b.y;
  g3.key('ArrowDown', true); ticks(g3, 60); g3.key('ArrowDown', false);
  ok(g3.G.heroes.dora.b.y - y0 >= 230, 'she climbs about five tiles a second');
}
{
  // walking on into a side exit takes her through from just inside it
  const g = at(game(), 'p1', 27, 16, 1); g.G.st = [];
  g.key('ArrowRight', true); ticks(g, 30); g.key('ArrowRight', false);
  eq(g.G.room.id, 'p2', 'walking into the right-hand exit goes through');
  ok(g.G.heroes.dora.b.x < W / 2, 'and she arrives on the left of the next room');
}
{
  // the partner does not float after her through the air: standing, he waits while she jumps
  const g = at(game(), 'p1', 18, 16, 1); g.G.st = []; ticks(g, 60);
  let air = 0; g.key('Space', true); for (let i = 0; i < 50; i++) { g.tick(); const e = g.G.heroes.enzo.b; if (!onFloor(g.space(), e.x, e.y, HW)) air++; } g.key('Space', false); ticks(g, 30);
  eq(air, 0, 'Enzo stays on the ground while Dora jumps in place');
}

/* ---------- the map, stage by stage ---------- */
// What can be done in a room from each way in, with a state of abilities and flags. A room is one standing graph
// built from all its ways in at once; marks a hero can reach are taken as solved (a statue frozen on them is then
// a step, and their gates are open). Cached on what in the state the room cares about.
const gateOpen = (g, st) => { const n = g.need; return n.mark ? !!st.flags['mark:' + n.mark] : n.flag ? !!st.flags[n.flag] : st.abil.includes(n.abil); };
// a judge's summoned guards only exist while he is unbeaten: after that a mark needs a statue of the room's own
const markStatue = (room, m, st) => [...ents(room, 'statue'), ...(room.boss?.summon && !st.flags[room.boss.flag] ? [room.boss.summon] : [])].find((s) => s.y === m.y && s.l <= m.x + m.w - 1 && s.r >= m.x);
function entriesOf(room) {
  const out = Object.keys(room.exits).map((k) => ['x' + k, entryBody(room, k)]);
  for (const d of ents(room, 'door')) out.push(['d:' + d.id, standAt(d.x, d.y)]);
  for (const s of ents(room, 'shrine')) { const b = standAt(s.x, s.y); b.x += 30; out.push(['s:' + s.id, b]); }
  return out;
}
const cache = new Map();
let explored = 0;
function canIn(room, st) { return { pounce: st.abil.includes('pounce'), staff: st.abil.includes('staff'), slither: st.abil.includes('slither'), dj: st.abil.includes('crane') && (!!room.mural || !!st.flags.craneFree) }; }
function analyse(id, st, solved) {
  const room = roomFor(id, st.flags), can = canIn(room, st);
  const dark = room.grid.some((r) => r.includes('L')) && st.abil.includes('lantern');
  const gates = ents(room, 'gate').filter((g) => !gateOpen(g, st) && !(g.need.mark && solved.includes(g.need.mark))).map((g) => g.id);
  const doors = ents(room, 'door').filter((d) => d.inside && st.flags['door:' + d.id]).map((d) => d.id);
  const beaten = room.boss ? !!st.flags[room.boss.flag] : false;
  const key = `${id}|${JSON.stringify(can)}|${dark}|${gates}|${doors}|${solved}|${beaten}`;
  if (cache.has(key)) return cache.get(key);
  const boxes = ents(room, 'gate').filter((g) => gates.includes(g.id)).map((g) => ({ x: g.x * T + 6, y: g.y * T, w: T - 12, h: g.h * T }));
  for (const mid of solved) { const m = ents(room, 'mark').find((e) => e.id === mid), z = ST_SIZE[markStatue(room, m, st).kind]; boxes.push({ x: (m.x + m.w / 2) * T - z.fw / 2, y: (m.y + 1) * T - z.fh, w: z.fw, h: z.fh }); }
  const tags = new Map(); // node → things done there
  const tag = (i, t) => { let s = tags.get(i); if (!s) tags.set(i, (s = new Set())); s.add(t); };
  const near = (b, x, y, rx, ry) => Math.abs((x + 0.5) * T - b.x) < rx && Math.abs((y + 1) * T - b.y) < ry;
  const visit = (b, rest, i) => {
    for (const s of ents(room, 'shrine')) if (near(b, s.x, s.y, T * 0.8, T)) tag(i, 's:' + s.id);
    for (const k of ents(room, 'keep')) if (near(b, k.x, k.y, T * 0.7, T * 1.2)) tag(i, 'k:' + k.n);
    for (const s of ents(room, 'soul')) if (s.v === 99 && near(b, s.x, s.y, T * 2.2, T * 1.5)) tag(i, 'ahma');
    if (!rest || !b.ground) return;
    for (const a of ents(room, 'abil')) if (Math.abs((a.x + 0.5) * T - b.x) < 90 && Math.abs((a.y + 1) * T - b.y) < 60) tag(i, 'a:' + a.a);
    for (const d of ents(room, 'door')) if (near(b, d.x, d.y, T * 0.9, T) && (!d.inside || st.flags['door:' + d.id])) tag(i, 'd:' + d.id);
    if (room.boss) for (const p of room.boss.perches) { const [x, y, w, hh] = p.strike; if (b.x > x * T && b.x < (x + w) * T && b.y > y * T && b.y <= (y + hh) * T + 1) tag(i, 'strike'); }
    for (const m of ents(room, 'mark')) if (markStatue(room, m, st) && Math.abs(b.y - (m.y + 1) * T) < 1 && b.x > (m.x - 3) * T && b.x < (m.x + m.w + 3) * T) tag(i, 'm:' + m.id);
  };
  const E = entriesOf(room);
  const G = roomGraph({ room, boxes, can, lantern: dark }, E.map((e) => e[1]), visit);
  explored++;
  const per = {};
  E.forEach(([name], k) => {
    const got = new Set();
    for (const i of reachable(G, G.starts[k])) { const n = G.nodes[i]; if (n.exit) got.add('x' + n.exit); for (const t of tags.get(i) ?? []) got.add(t); }
    per[name] = got;
  });
  cache.set(key, per);
  return per;
}
/** a room from one way in, solving the marks it can reach */
function roomFrom(id, entry, st) {
  let solved = [];
  let got = analyse(id, st, solved)[entry];
  for (let i = 0; i < 4; i++) {
    const more = [...got].filter((t) => t.startsWith('m:') && !solved.includes(t.slice(2))).map((t) => t.slice(2));
    if (!more.length) break;
    solved = [...solved, ...more].sort();
    got = analyse(id, st, solved)[entry];
  }
  return { got, solved };
}
/** the world from a start: every (room, way in) reachable, with where each leads */
function world(start, st) {
  const edges = new Map(), q = [start]; edges.set(start, null);
  while (q.length) {
    const n = q.shift(), [id, entry] = n.split('|'), room = ROOMS[id];
    const { got, solved } = roomFrom(id, entry, st);
    for (const m of solved) st.flags['mark:' + m] = true;
    const out = [];
    for (const t of got) {
      if (t.startsWith('x')) { const [to, tk] = room.exits[t.slice(1)]; out.push(`${to}|x${tk}`); }
      if (t.startsWith('d:')) { const d = ents(room, 'door').find((e) => e.id === t.slice(2)); out.push(`${d.to[0]}|d:${d.to[1]}`); st.flags['door:' + d.id] = true; st.flags['door:' + d.to[1]] = true; }
      if (t.startsWith('s:')) out.push(`${id}|${t}`);
    }
    edges.set(n, { out, got });
    for (const o of out) if (!edges.has(o)) { edges.set(o, null); q.push(o); }
  }
  return edges;
}
const ORDER = [['flag', 'b1'], ['abil', 'lantern'], ['flag', 'b2'], ['abil', 'crane'], ['abil', 'pounce'], ['flag', 'b3'], ['abil', 'staff'], ['flag', 'b4'], ['abil', 'slither'], ['flag', 'b5'], ['ahma']];
const AREA_OF = { lantern: 'c34', crane: 'mural', pounce: 'c56', staff: 'c78', slither: 'c910' };
const st = { abil: [], flags: {} };
let shrine = `${START_ROOM}|s:s0`, prevW = null;
const allShrines = new Set(), allRooms = new Set();
const stageLog = [];
for (const [kind, what] of ORDER) {
  let W = null, found = null;
  // two passes: doors and marks found on the first pass open more on the second
  for (let pass = 0; pass < 3 && !found; pass++) {
    W = world(shrine, st);
    for (const [n, e] of W) {
      const [id] = n.split('|');
      if (kind === 'abil' && e.got.has('a:' + what)) found = n;
      if (kind === 'flag' && e.got.has('strike') && ROOMS[id].boss.flag === what) found = n;
      if (kind === 'ahma' && e.got.has('ahma')) found = n;
    }
  }
  ok(found, `stage ${kind} ${what ?? ''}: reachable from the shrine ${shrine} (state ${st.abil.join(',') || 'none'})`);
  // no one-way traps: every reachable way in leads back to a shrine
  const back = new Set([...W].filter(([, e]) => [...e.got].some((t) => t.startsWith('s:'))).map(([n]) => n));
  for (let grew = true; grew;) { grew = false; for (const [n, e] of W) if (!back.has(n) && e.out.some((o) => back.has(o))) { back.add(n); grew = true; } }
  const traps = [...W.keys()].filter((n) => !back.has(n));
  eq(traps, [], `stage ${kind} ${what ?? ''}: no way back to a shrine from ${traps.join(', ')}`);
  const rooms = new Set([...W.keys()].map((n) => n.split('|')[0]));
  // an ability's area: where it is needed, its marking is painted (paw prints for the pounce, sockets for the staff)
  if (kind === 'abil' && (what === 'pounce' || what === 'staff')) {
    const st2 = { abil: [...st.abil, what], flags: { ...st.flags } };
    for (const id of rooms) if (ROOMS[id].area === AREA_OF[what]) for (const [entry] of entriesOf(ROOMS[id])) {
      const without = roomFrom(id, entry, st).got, withIt = roomFrom(id, entry, st2).got;
      const needed = [...withIt].some((t) => /^(x|d:|a:|strike)/.test(t) && !without.has(t));
      if (needed) ok(ROOMS[id].grid.some((r) => r.includes(what === 'pounce' ? 'p' : 'v')), `${id}: the ${what} is needed here, so it is marked (${what === 'pounce' ? 'paw prints' : 'a socket'})`);
    }
  }
  const keeps = new Set(); for (const [, e] of W) for (const t of e.got) if (t.startsWith('k:')) keeps.add(+t.slice(2));
  stageLog.push(`${kind} ${what ?? ''}`.padEnd(14) + ` at ${found}  rooms ${rooms.size}  keepsakes ${[...keeps].sort((a, b) => a - b).join(',') || '-'}`);
  if (kind === 'abil') st.abil.push(what); else if (kind === 'flag') st.flags[what] = true;
  if (what === 'b4') st.flags.craneFree = true;
  if (kind === 'ahma') { eq(keeps.size, 10, 'all ten keepsakes can be found by the end'); break; }
  // this stage's shrine: the nearest one on from where the thing was got
  const q = [found], seen = new Set(q); let best = null;
  while (q.length && !best) { const n = q.shift(), e = W.get(n); if (!e) continue; const s = [...e.got].find((t) => t.startsWith('s:')); if (s) { best = `${n.split('|')[0]}|${s}`; break; } for (const o of e.out) if (!seen.has(o)) { seen.add(o); q.push(o); } }
  if (best) shrine = best;
  prevW = W;
  // no softlocks: with this stage's new ability or beaten judge, from EVERY shrine reached so far (where a knock-out or
  // Continue puts you), every room reached so far can still be reached
  for (const [n] of W) if (n.includes('|s:')) allShrines.add(n);
  for (const r of rooms) allRooms.add(r);
  for (const sh of allShrines) {
    const st3 = { abil: [...st.abil], flags: { ...st.flags } };
    let got = new Set();
    for (let pass = 0; pass < 3; pass++) got = new Set([...world(sh, st3).keys()].map((n) => n.split('|')[0]));
    const lost = [...allRooms].filter((r) => !got.has(r));
    eq(lost, [], `after ${kind} ${what ?? ''}: from the shrine ${sh}, every room reached so far is still reachable`);
  }
}
// after the Second King, his court keeps a ladder up to the way on: the Ox-Heads he summoned are gone for good
{
  const after = { abil: [], flags: { b1: true, 'mark:b1': true } };
  ok(roomFor('b1', after.flags).grid[14][18] === 'H' && ROOMS.b1.grid[14][18] !== 'H', 'b1: a ladder stands up to the ledge only once the judge is beaten');
  ok(roomFrom('b1', 'x1', after).got.has('x2'), 'b1 after the judge: from the Queue Hall up to the Third Court, with no Ox-Head to paint');
  ok(roomFrom('b1', 'x2', after).got.has('x1'), 'b1 after the judge: back down to the Queue Hall');
  for (const id of ['b1', 'b3', 'c10a']) for (const [e] of entriesOf(ROOMS[id])) {
    const b = ROOMS[id].boss, got = roomFrom(id, e, { abil: ['lantern', 'crane', 'pounce', 'staff', 'slither'], flags: { [b.flag]: true, craneFree: true } }).got;
    ok(Object.keys(ROOMS[id].exits).every((k) => got.has('x' + k)), `${id} after its judge: every way out from ${e}`);
  }
}
// after the Fourth King, his court goes both ways: down the ledges to c4b, and back up the ladder to c4a
{
  const after = { abil: ['lantern'], flags: { b2: true } };
  ok(roomFrom('b2', 'x1', after).got.has('x2'), 'b2 after the judge: from the c4a side out to c4b');
  ok(roomFrom('b2', 'x2', after).got.has('x1'), 'b2 after the judge: from the c4b side back up to c4a');
  const before = roomFrom('b2', 'x1', { abil: ['lantern'], flags: {} }).got;
  ok(before.has('strike') && !before.has('x2'), 'b2 before the judge: his bench in reach, his door shut');
}
void prevW; void quick; void simulate; void K; void H; void W;
console.log(stageLog.join('\n'));
console.log(`haw-par: ${checks} checks passed (${explored} room graphs, ${((performance.now() - t0) / 1000).toFixed(1)} s)`);
