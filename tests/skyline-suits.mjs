// Skyline Guardians suit upgrades (lib/skyline-suits.ts and the engine): the Workshop's rules (the wallet, the order the
// powers come in, buying, taking off, paint jobs, the save), each stat tier, each of the four powers (the shield, the
// tractor beam, the rocket pods and the sonic dash), the training runs, and the Free Flight calls that need a power.
// Runs against the compiled engine in .checks/.
import assert from 'node:assert/strict';
import { SkylineGame, NONE, SPEED, HP, BODY_Y, TPS, fwdOf } from '../.checks/skyline-game.js';
import { FreeFlight, EVENT_KINDS, SUIT_KINDS, ALL_KINDS, freshFree, parseFree } from '../.checks/skyline-free.js';
import {
  SLOTS, VERB_ORDER, VERBS, TRAINING, TOTAL_COST, SPEED_MUL, ARMOUR_HP, POWER_MAX, PAINTS, SUIT_KEY, freshSuit, parseSuit, wallet, lifetime, blocked, buy, equip,
  partsOn, untrained, paintOpen, storyStars, nextUp, PART_BONE,
} from '../.checks/skyline-suits.js';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; };
const I = (o = {}) => ({ ...NONE, ...o });
const run = (g, o, ticks) => { const ev = []; for (let k = 0; k < ticks; k++) ev.push(...g.step(I(o))); return ev; };
const at = (g, x, y, z, yaw = 0) => Object.assign(g.hero, { x, y, z, yaw, state: 'fly', t: 0, pad: null, left: null });
/** a suit with these slots owned (and every verb in it trained) */
const suit = (owned, trained = Object.keys(owned).filter((k) => VERB_ORDER.includes(k))) => ({ ...freshSuit(), owned, trained });
const FULL = suit({ thrusters: 3, armour: 2, cells: 2, shield: 1, tractor: 1, pods: 1, dash: 1 });
/** a drone hanging in open air over the bay, ahead of a hero at (0, 30, 0) facing north */
const drone = (g, x, y, z, o = {}) => { const d = { id: 900 + g.drones.length, x, y, z, hp: 2, state: 'idle', t: 0, satay: false, ex: x, ey: y, ez: z, boss: false, face: 0, prev: 'idle', ...o }; g.drones.push(d); return d; };
const story = (s, o = {}) => { const g = new SkylineGame({ seed: 4, suit: s, ...o }); g.begin(2, true); g.drones = []; g.spawned = 99; at(g, 0, 30, 0); return g; };

// ---- the Workshop's rules ----
ok(SUIT_KEY === 'skyline-suit-v1', 'the save key');
ok(TOTAL_COST === 630, 'the whole tree costs 630 stars');
ok(SLOTS.every((s) => s.tiers.every((t) => t.parts.every((p) => PART_BONE[p]))), 'every part has its bone');
{
  const s = freshSuit();
  ok(wallet(0, s) === 0 && blocked(s, 'thrusters', 0) === 'Needs 15 ★', 'a fresh suit has nothing to spend, and the card says what it needs');
  ok(blocked(s, 'cells', 999) === 'Needs Bubble shield', 'power cells need the shield first');
  ok(blocked(s, 'tractor', 999) === 'Needs Bubble shield', 'the tractor beam needs the shield');
  const a = buy(s, 'shield', 30); ok(a && a.spent === 30 && a.owned.shield === 1 && wallet(30, a) === 0, 'buying spends from the wallet');
  ok(blocked(a, 'tractor', 999)?.includes('training'), 'the next power waits for the last one\'s training');
  ok(untrained(a) === 'shield', 'a bought power is waiting for its training');
  const b = { ...a, trained: ['shield'] }; ok(!blocked(b, 'tractor', 999) && untrained(b) === null, 'trained: the next power is on sale');
  ok(buy(s, 'thrusters', 14) === null, 'can\'t buy without the stars');
  const c = buy(buy(buy(s, 'thrusters', 999), 'thrusters', 999), 'thrusters', 999); ok(c.owned.thrusters === 3 && blocked(c, 'thrusters', 999) === 'Fully upgraded', 'tiers go one after another, to the top');
  ok(partsOn(c).join() === 'thruster-1,thruster-2,thruster-3', 'tiers are cumulative: every part up to the tier shows');
  const d = equip(c, 'thrusters', false); ok(partsOn(d).length === 0 && d.off.includes('thrusters'), 'an upgrade taken off hides its parts');
  ok(equip(d, 'thrusters', true).off.length === 0, 'and goes back on');
  const st = { ...s, story: [0, 1, 2, 3, 4], full: true }; ok(storyStars(st) === 20 && lifetime(10, st) === 30 && wallet(10, st) === 30, 'the story pays 3 a stage and 5 for a whole run');
  ok(!paintOpen('chilli', 99, s) && paintOpen('chilli', 100, s) && paintOpen('chilli', 80, st), 'paint jobs open on stars ever earned, the story\'s too');
  ok(nextUp(s) === 'thrusters' && nextUp(a) === 'thrusters', 'the Workshop suggests the curve\'s order');
  const p = parseSuit(JSON.stringify({ ...c, off: ['thrusters', 'dash'], owned: { ...c.owned, dash: 9 }, paint: 'nope', story: [0, 0, 7] }));
  ok(p.owned.dash === 1 && p.paint === 'stock' && p.story.join() === '0' && p.off.join() === 'thrusters,dash', 'a bad save is tidied, not misread');
  ok(parseSuit('{').spent === 0 && parseSuit(null).v === 1, 'no save, a fresh suit');
  ok(PAINTS.filter((x) => !x.show).map((x) => x.stars).join() === '0,100,250,450', 'paint jobs at 100, 250 and 450 stars');
  ok(!paintOpen('lights', 9999, s) && paintOpen('lights', 0, s, 1) && PAINTS.find((x) => x.id === 'lights')?.show, 'Marina lights opens with a night show finished, not with stars');
}

// ---- stat tiers ----
for (let t = 0; t <= 3; t++) {
  const g = story(suit(t ? { thrusters: t } : {})); const x0 = g.hero.z; run(g, { mx: 1 }, 60);
  ok(Math.abs((x0 - g.hero.z) - SPEED * SPEED_MUL[t]) < 0.01, `thrusters ${t}: a second of flying covers ${(SPEED * SPEED_MUL[t]).toFixed(1)} m`);
}
for (let t = 0; t <= 2; t++) for (const assist of [true, false]) { const g = new SkylineGame({ assist, suit: suit(t ? { armour: t } : {}) }); ok(g.maxHp === (assist ? HP.assist : HP.strict) + ARMOUR_HP[t] && g.hp === g.maxHp, `armour ${t}, help ${assist ? 'on' : 'off'}: ${g.maxHp} energy cells`); }
{
  const g = new SkylineGame({ suit: suit({ shield: 1 }) }); ok(g.powerMax === POWER_MAX[0] && g.power === 100, 'the shield brings the power bar');
  ok(new SkylineGame({ suit: suit({ shield: 1, cells: 2 }) }).powerMax === POWER_MAX[2], 'power cells make it bigger');
  ok(new SkylineGame({ suit: suit({ thrusters: 2 }) }).powerMax === 0, 'no power without a power to use it');
  const off = new SkylineGame({ suit: { ...suit({ shield: 1, armour: 2 }), off: ['shield', 'armour'] } }); ok(off.powerMax === 0 && off.maxHp === HP.assist && !off.has('shield'), 'an upgrade taken off does nothing');
}

// ---- the bubble shield (hold K) ----
{
  const g = story(suit({ shield: 1 })), ev = run(g, { shield: true }, 1); ok(g.shieldOn && ev.some((e) => e.k === 'shield' && e.on), 'holding K raises the shield');
  ok(g.pose === 'shield', 'with its own pose');
  const hp = g.hp, e2 = []; g.hurtHero(e2); ok(g.hp === hp && e2.some((e) => e.k === 'block'), 'a hit while it is up is blocked');
  run(g, { shield: true }, 60); ok(Math.abs(g.power - (100 - VERBS.shield.drain * 61 / 60)) < 0.6, 'it drains 30 power a second');
  const e3 = run(g, { shield: true }, 200); ok(!g.shieldOn && e3.some((e) => e.k === 'shield' && e.pop), 'at empty it pops');
  const e4 = run(g, { shield: false }, 1).concat(run(g, { shield: true }, 1)); ok(!g.shieldOn && e4.some((e) => e.k === 'nopower'), 'and won\'t go up again on an empty bar');
  run(g, {}, 45 + 60 * 3); ok(g.power > 30 && g.power < 100, 'the bar refills once left alone');
  run(g, { shield: true }, 2); run(g, {}, 2); ok(!g.shieldOn, 'letting go of K drops it');
  const h = story(null), e5 = run(h, { shield: true }, 30); ok(!h.shieldOn && !e5.some((e) => e.k === 'shield' || e.k === 'nopower'), 'K does nothing without the upgrade');
}

// ---- the tractor beam (hold I) ----
{
  const g = story(suit({ shield: 1, tractor: 1 })), d = drone(g, 0, 31, -30); d.hp = 9;
  const e1 = run(g, { tractor: true }, 1); ok(g.tow?.id === d.id && e1.some((e) => e.k === 'tow'), 'holding I takes hold of the drone in front');
  ok(g.pose === 'tractor', 'with its own pose');
  const z0 = d.z; run(g, { tractor: true }, 30); ok(d.z > z0 + 6, 'and reels it in');
  const e2 = run(g, { tractor: true }, 120); ok(d.state === 'defeat' && e2.some((e) => e.k === 'reeled'), 'a drone reeled all the way in is downed, however tough');
  const side = drone(g, 30, 30, 0), e3 = run(g, { tractor: true }, 10); ok(!g.tow && side.state !== 'defeat' && !e3.some((e) => e.k === 'tow'), 'it only takes hold in front');
  run(g, {}, 1); ok(!g.tow, 'letting go lets go');
}

// ---- the rocket pods (tap U) ----
{
  const g = story(suit({ shield: 1, tractor: 1, pods: 1 })); const ds = [-8, -3, 3, 8].map((x) => drone(g, x, 31, -35));
  const e1 = run(g, { pods: true }, 1); const v = e1.find((e) => e.k === 'rockets'); ok(v && v.n === 4 && v.locks === 4 && g.rockets.length === 4, 'a tap of U fires four rockets, one locked on each drone');
  ok(g.power === 100 - VERBS.pods.cost && g.pose === 'rockets', 'it costs 40 power, with its own pose');
  run(g, { pods: true }, 1); run(g, {}, 1); const e2 = run(g, { pods: true }, 1); ok(!e2.some((e) => e.k === 'rockets'), 'then the pods reload for two seconds');
  run(g, {}, 120); ok(ds.every((d) => d.state === 'defeat'), 'each rocket does 2 damage: four snatchers downed in one volley');
  const a = drone(g, 0, 31, -30, { armour: true }); g.fireAt = null; const e3 = []; g.damageDrone(a, 1, e3); ok(a.hp === 2 && e3.some((e) => e.k === 'armor'), 'a palm blast clangs off armour');
  run(g, {}, 60); const e4 = run(g, { pods: true }, 1).concat(run(g, {}, 120)); ok(a.state === 'defeat' && e4.some((e) => e.k === 'crack'), 'a rocket cracks it');
  const b = story(suit({ shield: 1, tractor: 1, pods: 1 })); b.power = 39; const e5 = run(b, { pods: true }, 1); ok(!b.rockets.length && e5.some((e) => e.k === 'nopower'), 'not enough power: no volley, and the HUD is told');
  // the crane-mech: a volley at its open cab
  const m = new SkylineGame({ seed: 2, suit: suit({ shield: 1, tractor: 1, pods: 1 }) }); m.begin(4, true); Object.assign(m.boss, { state: 'idle', open: 200 });
  const yaw = Math.atan2(-(0 - m.hero.x), -(14 - m.hero.z)); m.hero.yaw = yaw; const hp = m.boss.hp; run(m, { pods: true }, 1); run(m, {}, 150); ok(m.boss.hp < hp, 'rockets hurt the crane-mech\'s open cab');
}

// ---- the sonic dash (tap X) ----
{
  const g = story(suit({ shield: 1, tractor: 1, pods: 1, dash: 1 })); const ds = [5, 8, 11].map((a) => drone(g, 0, 31, -a));
  const z0 = g.hero.z, e1 = run(g, { dash: true }, 1); ok(e1.some((e) => e.k === 'dash') && g.pose === 'dash', 'a tap of X dashes, with its own pose');
  run(g, {}, VERBS.dash.ticks); ok(Math.abs((z0 - g.hero.z) - VERBS.dash.dist) < 0.05, 'twelve metres in a quarter of a second');
  const z1 = g.hero.z; run(g, {}, 10); ok(g.hero.z === z1, 'then a dead stop: no momentum');
  ok(ds.every((d) => d.stun > 0), 'every drone it passes is stunned');
  const d = ds[0], hp = d.hp, e2 = []; g.damageDrone(d, 1, e2); ok(d.hp === hp - 2, 'a stunned drone takes double damage');
  const x0 = d.x, y0 = d.ey; run(g, {}, 30); ok(d.state === 'defeat' || Math.abs(d.x - x0) < 0.01, 'and doesn\'t move');
  const s = story(suit({ shield: 1, tractor: 1, pods: 1, dash: 1 })), x1 = s.hero.x; run(s, { dash: true, sx: 1 }, 1); run(s, {}, 20); ok(s.hero.x - x1 > 11.9, 'it goes the way the keys say');
  const k = story(suit({ shield: 1, tractor: 1, pods: 1, dash: 1 })); run(k, { dash: true }, 2); const hp2 = k.hp, e3 = []; k.hurtHero(e3); ok(k.hp === hp2, 'nothing hurts mid-dash');
  run(k, { dash: false }, 1); const e4 = run(k, { dash: true }, 1); ok(!e4.some((e) => e.k === 'dash'), 'a second dash waits for the cooldown');
}

// ---- determinism: the same seed and suit replay the same run ----
{
  const trace = () => { const g = new FreeFlight({ seed: 9, suit: FULL }), out = []; for (let t = 0; t < 1800; t++) { const k = t % 240; const ev = g.step(I({ mx: 1, turn: t % 400 < 60 ? 1 : 0, shield: k < 20, tractor: k > 40 && k < 90, pods: k === 100, dash: k === 150, fire: t % 30 === 0 })); out.push(`${g.hero.x.toFixed(3)},${g.hero.z.toFixed(3)},${g.power.toFixed(3)},${ev.map((e) => e.k).join('')}`); } return out.join(';'); };
  ok(trace() === trace(), 'a run with every power is the same every time');
}

// ---- Free Flight: the power calls join the bag only when the power is worn and trained ----
{
  ok(EVENT_KINDS.length === 5 && ALL_KINDS.length === 9 && Object.keys(freshFree().events).length === 9, 'five calls for everyone, four that need a power');
  ok(parseFree(JSON.stringify({ ...freshFree(), events: { storm: 3 } })).events.storm === 3, 'their counts are saved');
  const seen = (s) => { const g = new FreeFlight({ seed: 5, suit: s }); const kinds = new Set(); for (let i = 0; i < 18; i++) { g.event = null; g.drones = []; kinds.add(g.spawn().kind); g.cancelEvent(); } return kinds; };
  const none = seen(null); ok(SUIT_KINDS.every(([k]) => !none.has(k)), 'no suit: no power calls');
  const all = seen(FULL); ok(SUIT_KINDS.every(([k]) => all.has(k)), 'every power worn and trained: every power call turns up');
  const untr = seen({ ...FULL, trained: [] }); ok(SUIT_KINDS.every(([k]) => !untr.has(k)), 'a power not yet trained brings no call');
}
// each power call can be done with its power
{
  const g = new FreeFlight({ seed: 6, suit: FULL }); at(g, -40, 30, -20); g.step(NONE); g.event = null; g.drones = []; g.gap = 1e9;
  const e = g.spawn('lift'); ok(e.kind === 'lift' && g.crate && e.pad, 'a heavy lift: a crate and a pad to take it to');
  const c = g.crate; at(g, c.x, c.y + 3, c.z + 12, 0); const e1 = run(g, { tractor: true }, 30); ok(g.tow?.k === 'crate' && e1.some((x) => x.k === 'tow' && x.what === 'crate'), 'the beam takes hold of the crate');
  const z0 = g.hero.z; run(g, { tractor: true, mx: 1 }, 60); ok(Math.abs((z0 - g.hero.z) - SPEED * SPEED_MUL[3] * VERBS.tractor.towSpeed) < 0.05, 'towing slows the hero to 0.6x');
  const p = g.pads.find((q) => q.id === e.pad); let done = null;
  for (let t = 0; t < 90 * TPS && !done; t++) { const h = g.hero, dx = p.x - h.x, dz = p.z - h.z, L = Math.hypot(dx, dz); g.hero.yaw = Math.atan2(-dx, -dz); const want = p.y + 4.5 - h.y; for (const x of g.step(I({ tractor: true, mx: L > 1.2 ? 1 : 0, up: want > 0.5, down: want < -0.5 }))) if (x.k === 'done') done = x; }
  ok(done && done.kind === 'lift' && !g.crate, 'towed to the pad: delivered');
  run(g, { tractor: false }, 1);
  const s = new FreeFlight({ seed: 7, suit: FULL }); at(s, -40, 30, -20); s.step(NONE); s.event = null; s.drones = []; s.gap = 1e9;
  const se = s.spawn('storm'); ok(se.kind === 'storm' && se.ids.length === 3, 'a drone storm: three drones with help on');
  let hurt = 0, blocked2 = 0; for (let t = 0; t < 900; t++) for (const x of s.step(I({ shield: true }))) { if (x.k === 'hurt') hurt++; if (x.k === 'block' || x.k === 'bounce') blocked2++; }
  ok(blocked2 > 0, `its bolts bounce off the shield (${blocked2} blocked, ${hurt} hurt while the bar ran dry)`);
  ok(s.drones.filter((d) => se.ids.includes(d.id)).length === 3, 'the storm\'s drones are still up: a shield alone only bounces bolts back');
  // the storm's charged shells: blasts glance off, and only a drone's own bolt, bounced back off the shield, breaks its shell
  for (const seed of [11, 12, 13]) for (const assist of [true, false]) {
    const play = (mode, react) => {
      const g = new FreeFlight({ seed, suit: FULL, assist }); at(g, -40, 30, -20); g.step(NONE); g.event = null; g.drones = []; g.gap = 1e9; g.trainAt = null;
      const e = g.spawn('storm'); let end = null, hurt = 0, glanced = 0, broke = 0; const seen = [];
      for (let t = 0; t < 70 * TPS && !end; t++) {
        const h = g.hero, q = g.goal(), o = {}; const dx = q.x - h.x, dz = q.z - h.z, L = Math.hypot(dx, dz), up = q.y - (h.y + BODY_Y); h.yaw = Math.atan2(-dx, -dz); o.mx = L > 9 ? 1 : 0; o.up = up > 1; o.down = up < -1; o.fire = t % 8 < 4;
        // a person: sees a red bolt fly (or a drone glow late in its wind-up) and holds K a reaction late, until it bounces
        seen.push(g.bolts.some((b) => !b.foam && !b.back) || g.drones.some((d) => d.kind === 'storm' && d.state === 'windup' && d.t > (assist ? 55 : 40)));
        if (mode === 'both') o.shield = seen[Math.max(0, seen.length - 1 - react)];
        for (const x of g.step(I(o))) { if ((x.k === 'done' || x.k === 'missed') && x.kind === 'storm') end = x; if (x.k === 'hurt') hurt++; if (x.k === 'deflect') glanced++; if (x.k === 'shellbreak') broke++; }
      }
      return { end: end?.k ?? 'still on', hurt, glanced, broke, secs: Math.round(g.t / TPS) };
    };
    const b = play('blast', 0); ok(b.end !== 'done' && b.glanced > 0 && b.broke === 0, `storm, seed ${seed}, help ${assist ? 'on' : 'off'}: blasting alone glances off the shells (${b.glanced} glanced, ${b.end})`);
    for (const react of [12, 28]) { const r = play('both', react); ok(r.end === 'done' && r.broke === (assist ? 3 : 4) && r.hurt <= 1, `storm, seed ${seed}, help ${assist ? 'on' : 'off'}: shield ${react} ticks late, then blast: cleared in ${r.secs} s, ${r.broke} shells broken, ${r.hurt} hurt`); }
  }
  const a = new FreeFlight({ seed: 8, suit: FULL }); a.step(NONE); a.event = null; a.drones = []; a.gap = 1e9; const ae = a.spawn('armoured');
  ok(a.drones.filter((d) => ae.ids.includes(d.id)).every((d) => d.armour), 'armoured snatchers wear armour');
  const sp = new FreeFlight({ seed: 8, suit: FULL }); sp.step(NONE); sp.event = null; sp.drones = []; sp.gap = 1e9; const spe = sp.spawn('speedy');
  ok(sp.drones.filter((d) => spe.ids.includes(d.id)).every((d) => d.kind === 'speedy' && d.hp === 3), 'speedy snatchers are tougher');
}
// the storm, the armoured snatchers and the speedy snatchers played through with their power: chase the nearest, use the power, blast
for (const [kind, verb] of [['storm', 'shield'], ['armoured', 'pods'], ['speedy', 'dash']]) for (const seed of [11, 12]) {
  const g = new FreeFlight({ seed, suit: FULL }); at(g, -40, 30, -20); g.step(NONE); g.event = null; g.drones = []; g.gap = 1e9; const e = g.spawn(kind); let end = null, used = 0;
  for (let t = 0; t < 70 * TPS && !end; t++) {
    const h = g.hero, ds = g.drones.filter((d) => e.ids.includes(d.id) && d.state !== 'defeat').sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z)), d = ds[0];
    const o = {}; if (d) { const dx = d.x - h.x, dz = d.z - h.z, L = Math.hypot(dx, dz), up = d.y - (h.y + BODY_Y); h.yaw = Math.atan2(-dx, -dz); o.mx = L > 9 ? 1 : 0; o.boost = L > 30; o.up = up > 1; o.down = up < -1; o.fire = t % 8 < 4;
      if (verb === 'shield') o.shield = g.bolts.some((b) => Math.hypot(b.x - h.x, b.y - h.y - BODY_Y, b.z - h.z) < 9);
      if (verb === 'pods') o.pods = ds.some((q) => q.armour) && t % 20 === 0;
      if (verb === 'dash') o.dash = !d.stun && L < 11 && t % 10 === 0; }
    for (const x of g.step(I(o))) { if ((x.k === 'done' || x.k === 'missed') && x.kind === kind) end = x; if (x.k === 'shield' && x.on || x.k === 'rockets' || x.k === 'dash') used++; }
  }
  ok(end?.k === 'done', `${kind} call cleared with the ${verb} (seed ${seed}: ${end?.k ?? 'still on'}, ${used} uses, ${Math.round(g.t / TPS)} s)`);
}
// the tractor beam also catches a stuck cat from range
{
  const g = new FreeFlight({ seed: 3, suit: FULL }); g.step(NONE); g.event = null; g.drones = []; g.gap = 1e9; let e;
  for (let i = 0; i < 10 && (!e || e.where === 'a Singapore Flyer capsule'); i++) { g.event = null; e = g.spawn('cat'); }
  const [fx, fz] = [0, -1]; at(g, e.x - fx * 25, e.y - BODY_Y, e.z - fz * 25, 0); g.trainAt = null;
  let got = false; for (let t = 0; t < 240 && !got; t++) for (const x of g.step(I({ tractor: true }))) if (x.k === 'pickup') got = true;
  ok(got && g.carrying, 'a stuck cat reeled in from 25 m is caught');
}

// ---- training runs ----
{
  const g = new FreeFlight({ seed: 2, suit: { ...suit({ shield: 1 }), trained: [] } }); at(g, -40, 30, -20); g.spawn('cat'); run(g, {}, 120);
  { const f = new FreeFlight({ seed: 3, suit: { ...suit({ shield: 1 }), trained: [] } }); at(f, -40, 30, -20); run(f, {}, 60 * TPS); ok(!f.event && !!f.trainAt, 'a power waiting to be learnt comes first: its beacon is out and no call starts'); }
  ok(!g.trainAt && g.goal().kind !== 'beacon', 'no beacon while a call is on: the marker points one way'); g.cancelEvent(); g.gap = 1e9; run(g, {}, 2); ok(!!g.trainAt, 'the beacon goes out once the call is over');
}
{
  const s = { ...suit({ shield: 1 }), trained: [] }, g = new FreeFlight({ seed: 2, suit: s }); at(g, -40, 30, -20);
  const e0 = run(g, {}, 2); ok(g.trainAt && e0.some((e) => e.k === 'trainbeacon' && e.verb === 'shield'), 'a bought power puts a training beacon out');
  ok(g.goal().label.startsWith('New power: Bubble shield') && g.goal().kind === 'beacon', 'and the goal points at it');
  ok(!run(g, {}, 600).some((e) => e.k === 'call'), 'no calls while a training beacon is waiting');
  const [x, y, z] = g.trainAt; at(g, x, y - BODY_Y, z); const e1 = run(g, {}, 1); ok(e1.some((e) => e.k === 'train') && g.training?.verb === 'shield', 'flying into it starts the drill');
  ok(g.drones.filter((d) => d.kind === 'drill').length === 3, 'three practice drones');
  // a first-timer: holds K whenever a red flash shows
  let n2 = 0, splats = 0, done = null;
  for (let t = 0; t < 40 * TPS && !done; t++) { const red = g.drones.some((d) => d.kind === 'drill' && d.state === 'windup' && d.t > 15) || g.bolts.length > 0; for (const e of g.step(I({ shield: red }))) { if (e.k === 'drill') n2++; if (e.k === 'splat') splats++; if (e.k === 'trained' || e.k === 'trainfail') done = e; } }
  ok(done?.k === 'trained' && s.trained.includes('shield') && done.stars === 3, `the umbrella drill, passed by holding K on each red flash (${n2} blocked, ${Math.round(g.t / TPS)} s)`);
  ok(!g.trainAt && !g.drones.some((d) => d.kind === 'drill' && d.state !== 'defeat'), 'the drill clears away');
  const f = new FreeFlight({ seed: 2, suit: { ...suit({ shield: 1 }), trained: [] } }); at(f, -40, 30, -20); f.step(NONE); f.startTraining('shield');
  const e2 = run(f, {}, 36 * TPS); ok(e2.some((e) => e.k === 'trainfail') && e2.some((e) => e.k === 'splat') && !f.suit.trained.length, 'never shielding: foam splats, time runs out, try again');
  ok(e2.findIndex((e) => e.k === 'trainbeacon') > e2.findIndex((e) => e.k === 'trainfail') && f.trainAt, 'and the beacon comes back');
}
for (const v of ['tractor', 'pods', 'dash']) {
  const owned = { shield: 1, tractor: 1, pods: 1, dash: 1 }, s = { ...suit(owned), trained: VERB_ORDER.slice(0, VERB_ORDER.indexOf(v)) };
  const g = new FreeFlight({ seed: 4, suit: s }); at(g, -40, 30, -20); g.step(NONE); g.event = null; g.drones = []; g.startTraining(v); ok(g.training?.verb === v, `${TRAINING[v].name} starts`);
  let done = null; const t0 = g.t;
  for (let t = 0; t < 30 * TPS && !done; t++) {
    // the obvious first-timer way: face the nearest target still to do and use the power the run names
    const left = g.drones.filter((d) => (d.kind === 'drill' || d.kind === 'balloon') && d.state !== 'defeat' && !g.training?.seen.includes(d.id)).sort((a, b) => Math.hypot(a.x - g.hero.x, a.z - g.hero.z) - Math.hypot(b.x - g.hero.x, b.z - g.hero.z));
    const d = left[0]; if (d && v !== 'dash') { const dx = d.x - g.hero.x, dz = d.z - g.hero.z; g.hero.yaw = Math.atan2(-dx, -dz); }
    const inp = v === 'tractor' ? { tractor: true } : v === 'pods' ? { pods: t % 30 === 0 } : { dash: t % 40 === 0 };
    for (const e of g.step(I(inp))) if (e.k === 'trained' || e.k === 'trainfail') done = e;
  }
  ok(done?.k === 'trained' && s.trained.includes(v), `${TRAINING[v].name}: passed in ${((g.t - t0) / TPS).toFixed(1)} s (limit ${TRAINING[v].seconds} s)`);
}
{
  // the pods drill teaches rockets: palm blasts bounce off its balloons
  const g = new FreeFlight({ seed: 4, suit: { ...suit({ shield: 1, tractor: 1, pods: 1 }), trained: ['shield', 'tractor'] } }); at(g, -40, 30, -20); g.step(NONE); g.startTraining('pods');
  const e = run(g, { fire: true }, 2).concat(run(g, { fire: false }, 1), run(g, { fire: true }, 120)); ok(e.some((x) => x.k === 'armor') && g.training.n === 0, 'blasting the balloons only clangs');
}
console.log(`skyline suits: ${n} checks passed`);
