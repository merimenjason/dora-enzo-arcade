// Skyline Guardians: the chapters host (docs/skyline-chapters.md, "How chapters run" and "P0 contracts"). ChapterGame
// runs one chapter (lib/skyline-story-kit.ts) the way SkylineGame runs chapter 1: a golden beacon starts each stage, the
// chapter's rules tick it and clear it, a knock-out or a timer running out is "Try again", and beating the last stage wins.
// It flies over Free Flight's city (its rooftops and solids), plus its own district even before that district is ready,
// with the soft edge round the old world and its district. Chapter 1 never comes here: it is SkylineGame, untouched.
// Pure numbers, no DOM.
import { BODY_Y, SkylineGame, TPS, type Drone, type Ev, type Goal, type Input, type Opts, type Pad, type Run, type Shape, type StageDef } from './skyline-game.js';
import { FREE_PADS, FREE_SOLIDS } from './skyline-free.js';
import { districtById, solidsOfDistrict, type DistrictId } from './skyline-districts.js';
import { regionFor } from './skyline-world.js';
import { stationById, stationSolid } from './skyline-mrt.js';
import { freshSuit, type SuitSave, type VerbId } from './skyline-suits.js';
import { makeBot, type Mind } from './skyline-ai.js';
import { stageKey, type Chapter, type ChapterBot, type StageSpec } from './skyline-story-kit.js';
import type { Bounds } from './skyline-districts.js';

export interface ChapterOpts extends Omit<Opts, 'stage' | 'run'> {
  chapter: Chapter;
  /** the stage to continue from (0 is the first), with the run's totals so far */
  stage?: number; run?: Run | null;
}
/** a meter the page shows under the goal line (a satay count, a heat bar, a "Maxwell" fill) */
export interface Meter { label: string; v: number; max: number; warn: boolean }

const BLANK: StageSpec = { id: 'none', name: 'Coming soon', idea: '', news: '', keys: '', beacon: [0, 20, 0], start: [0, 20, 0, 0] };

/** the place a won chapter has saved: the last district it reaches (chapter 9 ends in Jewel Changi, not East Coast) */
export const savedName = (c: Chapter) => districtById(c.also?.length ? c.also[c.also.length - 1] : c.district).name;
export class ChapterGame extends SkylineGame {
  /** set in the constructor's body: SkylineGame's constructor calls begin() before it is, and gets SkylineGame's own */
  readonly chapter!: Chapter;
  /** the suit the player owns (the Workshop's), and the powers the story has lent on top of it */
  owned: SuitSave | null = null; lent: VerbId[] = [];
  /** the meters up now, by id */
  meters: Record<string, Meter> = {};
  /** ticks left on a timed stage, or null */
  timer: number | null = null;
  private queued: Ev[] = [];
  private basePads: Pad[] = []; private baseSolids: Shape[] = []; private citySolids: Shape[] | null = null; private where: Bounds[] = [];

  constructor(o: ChapterOpts) {
    super({ seed: o.seed, assist: o.assist, who: o.who, stage: 0, suit: o.suit ?? null });
    const c = o.chapter, ds = [c.district, ...(c.also ?? [])].map(districtById);
    (this as { chapter: Chapter }).chapter = c; this.owned = o.suit ?? null;
    // the city as Free Flight has it, plus this chapter's own districts and stations (in play or not)
    const own = ds.filter((d) => !d.ready), stations = ds.flatMap((d) => (d.station ? [d.station] : []));
    this.basePads = [...FREE_PADS, ...own.flatMap((d) => d.pads), ...stations.map(({ id, name, x, y, z, r }) => ({ id, name, x, y, z, r }))];
    this.baseSolids = [...FREE_SOLIDS, ...(own.flatMap(solidsOfDistrict) as Shape[]), ...stations.map(stationSolid)];
    this.where = regionFor((id) => districtById(id).ready || ds.some((d) => d.id === id));
    const s = Math.max(0, Math.min(c.stages.length - 1, Math.floor(o.stage ?? 0)));
    this.stage = s; this.active = false; this.full = s === 0;
    if (s > 0 && o.run) { const r = o.run; this.full = r.full; this.stats = { rings: r.rings, drones: r.drones, hits: r.hits, kos: r.kos, misses: r.misses, time: r.time }; }
    // the powers lent by the stages before this one stay lent
    for (const sp of c.stages.slice(0, s)) if (sp.lends && !this.lent.includes(sp.lends)) this.lent.push(sp.lends);
    this.rewear(); if (s === 0) this.pop(c.kaki.open, 'kaki');
    // the first stage starts standing on the chapter's station; a later one flying in towards its beacon
    const st = stationById(c.station);
    if (s === 0 && st) Object.assign(this.hero, { x: st.x, y: st.y, z: st.z, yaw: districtById(c.district).gate[3], vx: 0, vy: 0, vz: 0, state: 'stand', t: 0, pad: st.id, padFrom: null, left: null });
    else { const [x, y, z, yaw] = this.spec.start; Object.assign(this.hero, { x: x - 18 * Math.sin(yaw + Math.PI), y, z: z - 18 * Math.cos(yaw + Math.PI), yaw, vx: 0, vy: 0, vz: 0, state: 'fly', t: 0, pad: null, padFrom: null, left: null }); }
  }

  // ---- what SkylineGame asks of its mode ----
  /** this stage's spec */
  get spec(): StageSpec { return this.chapter?.stages[this.stage] ?? BLANK; }
  override get stageDef(): StageDef {
    if (!this.chapter) return super.stageDef;
    const s = this.spec; return { id: this.stage, name: s.name, verb: s.idea, news: s.news, keys: s.keys, beacon: s.beacon, start: s.start };
  }
  override get pads(): Pad[] {
    if (!this.chapter) return super.pads;
    const x = this.active && !this.won ? this.chapter.rules.pads?.(this, this.stage) : undefined; if (!x?.length) return this.basePads;
    for (const p of x) this.known.set(p.id, p); return [...this.basePads, ...x];
  }
  /** a stage's pad stays known after the stage (the hero may still be standing on it, or just have left it) */
  private known = new Map<string, Pad>();
  override padOf(id: string): Pad { return super.padOf(id) ?? this.known.get(id)!; }
  override get solids(): Shape[] {
    if (!this.chapter) return super.solids;
    const x = this.active && !this.won ? this.chapter.rules.solids?.(this, this.stage) : undefined; return x?.length ? [...this.baseSolids, ...x] : this.baseSolids;
  }
  override get region(): Bounds[] { return this.chapter ? this.where : super.region; }
  /** every pad gets the wider landing reach (chapter 1's landing order doesn't apply) */
  override funnels(): boolean { return true; }
  protected override whereIs(x: number, z: number): DistrictId {
    for (const id of [this.chapter.district, ...(this.chapter.also ?? [])]) { const b = districtById(id).bounds; if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1) return id; }
    return super.whereIs(x, z);
  }

  /** start stage n where the hero is (from its beacon), or at its start (a retry) */
  override begin(n: number, place: boolean) {
    if (!this.chapter) { super.begin(n, place); return; }
    this.stage = n; this.resetStage();
    for (const id of Object.keys(this.meters)) this.meter(id, '', null);
    const s = this.spec; this.timer = s.timer ? Math.round((this.assist ? s.timer.assist : s.timer.strict) * TPS) : null;
    if (s.lends) this.lend(s.lends);
    if (place) { const [x, y, z, yaw] = s.start; Object.assign(this.hero, { x, y, z, yaw, vx: 0, vy: 0, vz: 0, state: 'fly', t: 0, pad: null, padFrom: null, left: null }); }
    this.chapter.rules.begin(this, n);
    // as chapter 1: flying into a beacon turns the hero to face the stage's first goal
    if (!place) { const q = this.goal(), dx = q.x - this.hero.x, dz = q.z - this.hero.z; if (Math.hypot(dx, dz) > 1) this.hero.yaw = Math.atan2(-dx, -dz); }
  }
  override goal(): Goal {
    if (!this.chapter) return super.goal();
    const h = this.hero;
    if (this.won) return { x: h.x, y: h.y, z: h.z, label: `${savedName(this.chapter)} is safe!`, kind: 'none' };
    if (!this.active) return super.goal();
    return this.chapter.rules.goal(this, this.stage);
  }
  override step(inp: Input): Ev[] {
    const ev = super.step(inp); if (this.queued.length) ev.unshift(...this.queued.splice(0)); return ev;
  }
  protected override tickMode(ev: Ev[]) {
    const h = this.hero;
    if (!this.active) { const [x, y, z] = this.spec.beacon; if (Math.hypot(h.x - x, h.y + BODY_Y - y, h.z - z) < 8) { this.begin(this.stage, false); ev.push({ k: 'stage', n: this.stage }); } return; }
    if (this.timer !== null && --this.timer <= 0) { this.timer = 0; this.fail('Out of time: try again!', ev); return; }
    this.chapter.rules.tick(this, this.stage, ev);
  }
  protected override knockedOut(ev: Ev[]) { this.fail(this.chapter.rules.knockedOut?.(this, this.stage) ?? 'Knocked out.', ev); }
  protected override onLanded(p: Pad, ev: Ev[]) {
    ev.push({ k: 'land', pad: p.id });
    if (this.active && !this.won) this.chapter.rules.landed?.(this, this.stage, p, ev);
  }

  // ---- the kit: what a chapter's rules call ----
  /** the stage is done: the next one's beacon goes up, or the chapter is won (Kaki's "Order failed" and "Rerouting to") */
  override clear(ev: Ev[]) {
    ev.push({ k: 'clear', n: this.stage }); this.timer = null;
    for (const id of Object.keys(this.meters)) this.meter(id, '', null, 1, false, ev);
    if (this.stage >= this.chapter.stages.length - 1) {
      this.won = true; this.hero.state = 'cheer'; this.hero.t = 0; ev.push({ k: 'win' });
      ev.push({ k: 'toast', text: this.chapter.kaki.done, from: 'kaki' }, { k: 'toast', text: this.chapter.kaki.next, from: 'kaki' }); return;
    }
    this.stage++; this.active = false; this.drones = this.drones.filter((d) => d.state === 'defeat');
  }
  /** the stage is lost: "Try again" with the reason */
  fail(why: string, ev: Ev[]) { if (this.failed) return; this.failed = why; ev.push({ k: 'fail', why }); }
  /** seconds left on a timed stage (the page shows it, red in the last 10), or null */
  get timeLeft(): number | null { return this.timer === null ? null : Math.ceil(this.timer / TPS); }
  /** put up, change or (v null) take down a meter; the page hears it as a 'meter' event */
  meter(id: string, label: string, v: number | null, max = 1, warn = false, ev?: Ev[]) {
    if (v === null) { if (!(id in this.meters)) return; delete this.meters[id]; }
    else { const m = this.meters[id]; if (m && m.label === label && m.v === v && m.max === max && m.warn === warn) return; this.meters[id] = { label, v, max, warn }; }
    (ev ?? this.queued).push({ k: 'meter', id, label, v, max, warn });
  }
  /** a toast: Kaki's delivery-app notification, or a plain line */
  pop(text: string, from: 'kaki' | 'info' = 'info') { this.queued.push({ k: 'toast', text, from }); }
  /** lend a suit power for the rest of the story run (worn on top of what is owned; a 'lend' event the first time) */
  lend(v: VerbId) {
    if (this.lent.includes(v)) return; this.lent.push(v); this.rewear(); this.queued.push({ k: 'lend', verb: v });
  }
  /** the owned suit with the lent powers on (tier 1 if not owned, and on even if taken off in the Workshop). The page calls it
   *  after a Workshop change or a stage's stars, so a lent power stays on */
  rewear(suit: SuitSave | null = this.owned) {
    this.owned = suit;
    if (!this.lent.length) { this.wear(this.owned); return; }
    const s = this.owned ?? freshSuit(), owned = { ...s.owned };
    for (const v of this.lent) owned[v] = Math.max(1, owned[v] ?? 0);
    this.wear({ ...s, owned, off: s.off.filter((x) => !this.lent.includes(x as VerbId)) });
  }
  /** swap some of the city's solids, for this game only: `f` maps the city's own list (a dome for an open shell, a solid
   *  taken out), and null puts it back. The swap keeps the list's other entries, so the solids' grid stays valid */
  swapSolids(f: ((city: readonly Shape[]) => Shape[]) | null) { const city = (this.citySolids ??= this.baseSolids); this.baseSolids = f ? f(city) : city; }
  /** a drone of the chapter's own (its rules move it; blasts, beams, rockets and dashes hit it as any other) */
  addDrone(x: number, y: number, z: number, o: Partial<Drone> = {}): Drone {
    const d: Drone = { id: this.ids++, x, y, z, hp: 2, state: 'idle', t: 0, satay: false, ex: x, ey: y, ez: z, boss: false, face: 0, prev: 'idle', ...o };
    this.drones.push(d); return d;
  }
  /** move a drone the way the crane-mech's drones go (circle the hero, wind up, dash at where they were): set boss on it */
  chase(d: Drone, ev: Ev[]) { this.tickDrone(d, ev); }
  /** move a pad (a boat, a cable car, a moving platform): a hero standing on it, or landing on it, moves with it */
  mover(p: Pad, x: number, y: number, z: number) {
    const dx = x - p.x, dy = y - p.y, dz = z - p.z, h = this.hero; p.x = x; p.y = y; p.z = z;
    if (h.pad === p.id && (h.state === 'stand' || h.state === 'land')) { h.x += dx; h.y += dy; h.z += dz; if (h.padFrom) h.padFrom = [h.padFrom[0] + dx, h.padFrom[1] + dz]; }
  }
  /** the run's own random stream (seeded: a seed replays a chapter exactly) */
  rand() { return this.r(); }
  /** the suit save's key for this stage's stars */
  get key() { return stageKey(this.chapter.n, this.stage); }
}

/** a bot for any stage whose goal() says what to do: makeBot's flying (its reaction delay, wobble and wall-climbing),
 *  plus what makeBot only does in chapter 1's own stages: holding C over a pad goal, and tapping fire at a drone goal
 *  roughly in front (every m.tap ticks, as makeBot does) */
export function goalBot(m: Mind, seed: number): ChapterBot {
  const base = makeBot(m, seed); let tap = 0;
  return (g) => {
    const inp = base(g), h = g.hero; if (!g.active || g.won || h.state !== 'fly') return inp;
    const q = g.goal(), dx = q.x - h.x, dz = q.z - h.z, flat = Math.hypot(dx, dz);
    if (q.kind === 'pad' && flat < 3.5 && h.y >= q.y - 1) { inp.down = true; inp.up = false; inp.mx = 0; }
    if (q.kind === 'drone') { const [fx, fz] = [-Math.sin(h.yaw), -Math.cos(h.yaw)]; if (flat < 80 && (dx * fx + dz * fz) / Math.max(flat, 1e-6) > 0.75 && ++tap >= m.tap) { tap = 0; inp.fire = true; } }
    return inp;
  };
}
/** the bot for a chapter: its own, or goalBot */
export const chapterBot = (c: Chapter, m: Mind, seed: number): ChapterBot => c.rules.bot?.(m, seed) ?? goalBot(m, seed);
/** play a chapter through with a bot, retrying each failed stage (as playRun does for chapter 1) */
export function playChapter(c: Chapter, m: Mind, seed: number, o: Omit<ChapterOpts, 'chapter'> = {}, maxSecs = 1500) {
  const g = new ChapterGame({ seed, ...o, chapter: c }), bot = chapterBot(c, m, seed), stageTicks: number[] = [], events: Ev[] = []; let fails = 0, t0 = 0;
  while (!g.won && g.t < maxSecs * TPS) {
    const ev = g.step(bot(g)); events.push(...ev);
    for (const e of ev) if (e.k === 'stage') t0 = g.t; else if (e.k === 'clear') stageTicks.push(g.t - t0);
    if (g.failed && g.failT > 60) { fails++; g.retry(); }
  }
  return { won: g.won, ticks: g.t, fails, stageTicks, stage: g.stage, events, game: g };
}
