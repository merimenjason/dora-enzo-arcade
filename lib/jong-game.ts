// Jong: the rules of a lion dance on high poles (梅花桩) at a shop opening in Joo Chiat. Deterministic, no DOM: the
// engine owns the beat, counted in ticks (60 a second), so the game plays the same muted and Node tests drive it.
//
// One lion, two dancers: Dora is the head (she picks the next pole, works the eyes and jaw, reaches for the lettuce),
// Enzo is the tail (he lifts her for the big jumps). The lion stands on a pole; a few poles ahead are highlighted as
// choices, one per direction (left, ahead, right). The player picks one and presses jump on the drum beat. A small
// hop needs only Dora on the beat; a big leap needs both dancers (solo, Enzo is a bot that always hits it). A press off
// the beat is a stumble: a wobble, a loss of cheer, and the jump is tried again; nobody falls off. Flourishes (blink,
// jaw snap, head shake) on the beat raise the crowd's cheer. A wobbling pole sways more the longer you stand on it,
// firecrackers bang on the off-beats to startle you (shake the lion's head at them), and on the last pole the lion
// rears up on the beat to pluck the lettuce and its red packet (cai qing), chews, and bows.
export const TPS = 60;
export const DT = 1 / TPS;
/** ticks per beat: 90 beats a minute */
export const BEAT = 40;
/** the tick of beat 0 */
export const FIRST_BEAT = 60;
/** how far from the beat (in ticks, either side) a press still counts: wide with assist on, tighter without */
export const WINDOW = { assist: 12, strict: 6 } as const;
/** within this many ticks of the beat a press is perfect */
export const PERFECT = 4;
/** beats of drum before the dance starts */
export const COUNT_IN = 4;
/** a jump longer or higher than this is a big leap that needs both dancers */
export const LEAP_DIST = 1.7;
export const LEAP_RISE = 0.45;
export const CHEER_START = 30;
export const CHEER = { perfect: 5, good: 2, leapPerfect: 8, leapGood: 4, flourish: 3, flourishOff: 0, flourishSame: 0, scare: 8, chew: 4, pluck: 10, stumble: -12, startle: -6, wobble: -5, restless: -2 } as const;
/** beats standing still before the crowd gets restless */
export const RESTLESS_AFTER = 6;
/** beats on the wobbling pole before it starts to throw the lion about */
export const WOBBLE_AFTER = 3;
/** firecrackers bang on the off-beats for this many beats */
export const FIRE_BEATS = 3;
/** beats the lion spends in the finale: rearing up to pluck, chewing the lettuce, then the bow */
export const PLUCK_BEATS = 2, CHEW_BEATS = 4, BOW_BEATS = 2;
export const SAVE_KEY = 'jong-v1';

export type Dir = 'left' | 'ahead' | 'right';
export const DIRS: Dir[] = ['left', 'ahead', 'right'];
export type Kind = 'hop' | 'leap' | 'pluck';
export type Flourish = 'blink' | 'jaw' | 'shake';
export const FLOURISHES: Flourish[] = ['blink', 'jaw', 'shake'];
export interface Pole { id: number; x: number; z: number; h: number; wobble?: boolean; fire?: boolean; last?: boolean; next: number[] }
export interface Choice { dir: Dir; to: number; kind: Kind }

/** the slice stage: thirteen steel poles on the red mat outside the new shop, forward is +z, right is +x (metres) */
export const POLES: Pole[] = [
  { id: 0, x: 0, z: 0, h: 1.0, next: [1, 2] },
  { id: 1, x: -0.9, z: 1.2, h: 1.25, next: [3, 4] },
  { id: 2, x: 0.95, z: 1.15, h: 1.0, next: [4, 5] },
  { id: 3, x: -1.0, z: 2.45, h: 1.55, next: [6, 7] },
  { id: 4, x: 0.05, z: 2.5, h: 1.15, wobble: true, next: [6, 7] },
  { id: 5, x: 1.1, z: 2.4, h: 1.35, next: [7, 8] },
  { id: 6, x: -0.6, z: 4.4, h: 1.7, next: [9, 10] },
  { id: 7, x: 0.55, z: 3.75, h: 1.3, fire: true, next: [9, 10] },
  { id: 8, x: 1.3, z: 4.3, h: 1.85, next: [10] },
  { id: 9, x: -0.3, z: 5.75, h: 1.45, fire: true, next: [11, 10] },
  { id: 10, x: 0.85, z: 5.55, h: 1.75, next: [11] },
  { id: 11, x: 0.0, z: 7.0, h: 2.1, next: [12] },
  { id: 12, x: 0.0, z: 8.3, h: 2.4, last: true, next: [] },
];
export const LAST = POLES.length - 1;

export function dirTo(a: Pole, b: Pole): Dir {
  const ang = Math.atan2(b.x - a.x, b.z - a.z);
  return ang < -0.35 ? 'left' : ang > 0.35 ? 'right' : 'ahead';
}
export function kindOf(a: Pole, b: Pole): Kind {
  return Math.hypot(b.x - a.x, b.z - a.z) > LEAP_DIST || b.h - a.h > LEAP_RISE ? 'leap' : 'hop';
}
export function choicesAt(id: number): Choice[] {
  const p = POLES[id];
  if (p.last) return [{ dir: 'ahead', to: -1, kind: 'pluck' }];
  return p.next.map((to) => ({ dir: dirTo(p, POLES[to]), to, kind: kindOf(p, POLES[to]) }))
    .sort((a, b) => DIRS.indexOf(a.dir) - DIRS.indexOf(b.dir));
}

// ---------------------------------------------------------------- what each dancer is doing, and its clip
export type DoraState = 'ready' | 'hop' | 'leap' | 'land' | 'stumble' | 'balance' | 'bow' | 'pluck' | 'celebrate' | 'blink' | 'jaw' | 'shake';
export type EnzoState = 'ready' | 'hop' | 'leap' | 'lift' | 'land' | 'stumble' | 'balance' | 'bow' | 'celebrate';
export type LionState = 'idle' | 'blink' | 'jaw' | 'shake' | 'roar';
/** one animation clip per state, never shared: the clip names in public/art/jong/dora.glb and enzo.glb */
export const DORA_CLIP: Record<DoraState, string> = {
  ready: 'jong-ready', hop: 'jong-hop', leap: 'jong-leap', land: 'jong-land', stumble: 'jong-stumble', balance: 'jong-balance',
  bow: 'jong-bow', pluck: 'jong-pluck', celebrate: 'jong-celebrate', blink: 'jong-blink', jaw: 'jong-jaw', shake: 'jong-shake',
};
export const ENZO_CLIP: Record<EnzoState, string> = {
  ready: 'jong-ready', hop: 'jong-hop', leap: 'jong-leap', lift: 'jong-lift', land: 'jong-land', stumble: 'jong-stumble',
  balance: 'jong-balance', bow: 'jong-bow', celebrate: 'jong-celebrate',
};
/** the lion's own clips (public/art/jong/lion.glb): eyelids, jaw and head on bones */
export const LION_CLIP: Record<LionState, string> = { idle: 'idle', blink: 'blink', jaw: 'jaw', shake: 'shake', roar: 'roar' };

// ---------------------------------------------------------------- seeded randomness
export function rng(seed: number) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

export type Phase = 'intro' | 'stand' | 'air' | 'stumble' | 'pluck' | 'chew' | 'bow' | 'done';
export type Grade = 'perfect' | 'good';
export type Why = 'late' | 'early' | 'enzo' | 'startle' | 'wobble';
export type Ev =
  | { type: 'beat'; n: number; bang: false }
  | { type: 'bang'; n: number }
  | { type: 'select'; dir: Dir; to: number }
  | { type: 'nochoice'; dir: Dir }
  | { type: 'jump'; kind: Kind; grade: Grade; to: number; off: number; sync: boolean }
  | { type: 'land'; at: number; kind: Kind }
  | { type: 'stumble'; why: Why; off: number }
  | { type: 'wait' }
  | { type: 'flourish'; move: Flourish; onBeat: boolean; gain: number }
  | { type: 'fire'; at: number }
  | { type: 'scare' }
  | { type: 'restless' }
  | { type: 'pluck'; grade: Grade }
  | { type: 'chew' }
  | { type: 'bow' }
  | { type: 'done' };

export interface Input { dir?: Dir | null; jump?: boolean; lift?: boolean; flourish?: Flourish | null }
export interface Stats { perfect: number; good: number; stumbles: number; late: number; early: number; offSync: number; syncLeaps: number; leaps: number; hops: number; flourishes: number; scares: number; startles: number; wobbles: number; jumps: number; ticks: number; path: number[] }
export interface Opts { seed?: number; assist?: boolean; twoP?: boolean }

export class JongGame {
  readonly seed: number; readonly assist: boolean; readonly twoP: boolean; readonly win: number;
  t = 0; phase: Phase = 'intro'; phaseT = 0;
  /** the pole the lion is on (or jumping from) */
  at = 0;
  /** the selected choice on this pole */
  sel = 0;
  cheer = CHEER_START;
  stats: Stats = { perfect: 0, good: 0, stumbles: 0, late: 0, early: 0, offSync: 0, syncLeaps: 0, leaps: 0, hops: 0, flourishes: 0, scares: 0, startles: 0, wobbles: 0, jumps: 0, ticks: 0, path: [0] };
  events: Ev[] = [];
  /** the jump in the air: from, to, kind, the tick it left and the tick it lands (on a beat) */
  air: { from: number; to: number; kind: Kind; t0: number; t1: number } | null = null;
  /** a leap waiting for its second dancer: the beat it is on, and who has pressed with what offset */
  pend: { beat: number; dora: number | null; enzo: number | null } | null = null;
  /** firecrackers going off: the first and last beat of their bangs, and whether the lion has shaken its head at them */
  fire: { from: number; to: number; scared: boolean; at: number } | null = null;
  /** when the lion landed on this pole (beat number) and when it last jumped */
  standSince = 0;
  /** the last flourish: which, and on what beat */
  lastFlourish: { move: Flourish; beat: number; t: number } | null = null;
  sameRun = 0;
  /** what each dancer and the lion head are doing, and since which tick */
  dora: DoraState = 'ready'; doraT = 0; enzo: EnzoState = 'ready'; enzoT = 0; lion: LionState = 'idle'; lionT = 0;
  /** how hard the pole under the lion is swaying, 0..1 */
  sway = 0;
  stumbleT = 0; lastWhy: Why | null = null;
  firesLeft: number[];
  private rnd: () => number;

  constructor(o: Opts = {}) {
    this.seed = o.seed ?? 1; this.assist = o.assist ?? true; this.twoP = o.twoP ?? false;
    this.win = this.assist ? WINDOW.assist : WINDOW.strict;
    this.rnd = rng(this.seed);
    // the firecracker poles: the stage's fire poles, and which one fires first is the seed's
    this.firesLeft = POLES.filter((p) => p.fire).map((p) => p.id);
    this.sel = this.defaultSel();
  }

  // ---------------------------------------------------------------- the beat
  /** beat number of a tick (fractional), negative before the first beat */
  beatAt(t = this.t) { return (t - FIRST_BEAT) / BEAT; }
  beatTick(n: number) { return FIRST_BEAT + n * BEAT; }
  /** the nearest beat to tick t, and how far t is from it (negative = early) */
  nearest(t = this.t) { const n = Math.round(this.beatAt(t)); return { n, off: t - this.beatTick(n) }; }
  /** 0 on the beat, rising to 1 just before the next */
  get beatFrac() { const b = this.beatAt(); return b - Math.floor(b); }
  get beatN() { return Math.floor(this.beatAt()); }
  /** the next n beats from now: ticks until each, and whether firecrackers bang on its off-beat */
  upcoming(n: number) {
    const out: { n: number; dt: number; bang: boolean }[] = [];
    const b0 = Math.ceil(this.beatAt() - this.win / BEAT);
    for (let k = b0; k < b0 + n; k++) out.push({ n: k, dt: this.beatTick(k) - this.t, bang: !!this.fire && k >= this.fire.from && k <= this.fire.to });
    return out;
  }
  get choices() { return choicesAt(this.at); }
  get choice(): Choice | null { return this.phase === 'stand' || this.phase === 'intro' ? this.choices[this.sel] ?? null : null; }
  get lanterns() { return Math.min(5, Math.floor(this.cheer / 20 + 1e-9)); }
  get over() { return this.phase === 'done'; }
  get stars() { return this.cheer >= 80 ? 3 : this.cheer >= 55 ? 2 : 1; }
  pole(id = this.at) { return POLES[id]; }

  private defaultSel() { const c = choicesAt(this.at); const a = c.findIndex((x) => x.dir === 'ahead'); return a >= 0 ? a : 0; }
  private emit(e: Ev) { this.events.push(e); }
  private gain(n: number) { this.cheer = Math.max(0, Math.min(100, this.cheer + n)); }
  private setDora(s: DoraState) { if (this.dora !== s) { this.dora = s; this.doraT = this.t; } }
  private setEnzo(s: EnzoState) { if (this.enzo !== s) { this.enzo = s; this.enzoT = this.t; } }
  private setLion(s: LionState) { this.lion = s; this.lionT = this.t; }
  private go(p: Phase) { this.phase = p; this.phaseT = this.t; }
  private grade(off: number): Grade { return Math.abs(off) <= PERFECT ? 'perfect' : 'good'; }

  // ---------------------------------------------------------------- one tick
  step(inp: Input = {}) {
    this.events = [];
    if (this.phase === 'done') { this.t++; this.settle(); return this.events; }
    this.t++; this.stats.ticks = this.t;
    const onBeat = (this.t - FIRST_BEAT) % BEAT === 0 && this.t >= FIRST_BEAT, n = Math.round(this.beatAt());
    if (onBeat) this.beat(n);
    const halfBeat = this.t >= FIRST_BEAT && (this.t - FIRST_BEAT) % BEAT === BEAT / 2 && this.fire && n >= this.fire.from && n <= this.fire.to;
    if (halfBeat) this.emit({ type: 'bang', n });

    // the air: land on the beat
    if (this.phase === 'air' && this.air && this.t >= this.air.t1) this.land();
    if (this.phase === 'stumble' && this.t - this.stumbleT >= BEAT * 0.75) { this.go('stand'); }

    if (inp.dir) this.pick(inp.dir);
    if (inp.flourish) this.flourish(inp.flourish);
    if (inp.jump || inp.lift) this.press(!!inp.jump, !!inp.lift);
    // a leap whose second dancer never came
    if (this.pend && this.t > this.beatTick(this.pend.beat) + this.win) {
      const p = this.pend; this.pend = null;
      if (p.dora !== null && p.enzo === null) this.stumble('enzo', 0);
      else if (p.enzo !== null && p.dora === null) { /* Enzo pressed alone: he just bounced, no harm */ }
    }
    this.settle();
    return this.events;
  }

  private beat(n: number) {
    this.emit({ type: 'beat', n, bang: false });
    if (this.phase === 'intro' && n >= COUNT_IN - 1) { this.go('stand'); this.standSince = n; }
    else if (this.phase === 'stand') {
      const still = n - this.standSince;
      if (this.pole().wobble && still > WOBBLE_AFTER && !this.pend) {
        // the pole throws the lion about: a wobble and a loss of cheer, then it steadies for a few beats
        this.gain(CHEER.wobble); this.stats.wobbles++; this.emit({ type: 'stumble', why: 'wobble', off: 0 }); this.lastWhy = 'wobble';
        this.standSince = n; this.setDora('stumble'); this.setEnzo('stumble');
      } else if (still > RESTLESS_AFTER && !this.pole().last) { this.gain(CHEER.restless); this.emit({ type: 'restless' }); }
    }
    if (this.fire && n > this.fire.to) {
      if (!this.fire.scared) {
        this.stats.startles++; this.gain(CHEER.startle); this.emit({ type: 'stumble', why: 'startle', off: 0 }); this.lastWhy = 'startle';
        if (this.phase === 'stand') { this.go('stumble'); this.stumbleT = this.t; this.setDora('stumble'); this.setEnzo('stumble'); }
      }
      this.fire = null;
    }
    if (this.phase === 'pluck' && n >= this.beatAt(this.phaseT) + PLUCK_BEATS - 0.01) { this.go('chew'); this.emit({ type: 'chew' }); }
    else if (this.phase === 'chew' && n >= Math.round(this.beatAt(this.phaseT)) + CHEW_BEATS) { this.go('bow'); this.emit({ type: 'bow' }); }
    else if (this.phase === 'bow' && n >= Math.round(this.beatAt(this.phaseT)) + BOW_BEATS) { this.go('done'); this.emit({ type: 'done' }); }
  }

  private pick(d: Dir) {
    if (this.phase !== 'stand' && this.phase !== 'intro' && this.phase !== 'stumble') return;
    const i = this.choices.findIndex((c) => c.dir === d);
    if (i < 0) { this.emit({ type: 'nochoice', dir: d }); return; }
    if (i !== this.sel) { this.sel = i; this.pend = null; }
    this.emit({ type: 'select', dir: d, to: this.choices[i].to });
  }

  private press(dora: boolean, enzo: boolean) {
    if (this.phase === 'intro') { if (dora) this.emit({ type: 'wait' }); return; }
    if (this.phase !== 'stand') return;
    const c = this.choice; if (!c) return;
    const { n, off } = this.nearest();
    const ok = Math.abs(off) <= this.win;
    if (c.kind === 'hop') {
      if (!dora) return; // Enzo's press on a hop: he just follows her
      if (!ok) return this.stumble(off > 0 ? 'late' : 'early', off);
      return this.launch(c, off, true);
    }
    // a leap or the pluck: both dancers on the same beat
    if (!ok) { if (dora) this.stumble(off > 0 ? 'late' : 'early', off); else if (this.twoP) this.stumble('enzo', off); return; }
    if (!this.pend || this.pend.beat !== n) this.pend = { beat: n, dora: null, enzo: null };
    if (dora && this.pend.dora === null) this.pend.dora = off;
    if (enzo && this.pend.enzo === null) this.pend.enzo = off;
    // solo: Enzo is a bot who is always on the beat
    if (!this.twoP && this.pend.dora !== null) this.pend.enzo = 0;
    if (this.pend.dora !== null && this.pend.enzo !== null) {
      const worst = Math.abs(this.pend.dora) >= Math.abs(this.pend.enzo) ? this.pend.dora : this.pend.enzo;
      this.pend = null; this.launch(c, worst, true);
    }
  }

  private launch(c: Choice, off: number, sync: boolean) {
    const g = this.grade(off), { n } = this.nearest();
    this.stats[g]++; this.stats.jumps++;
    if (c.kind === 'pluck') {
      this.gain(CHEER.pluck + (g === 'perfect' ? CHEER.perfect : CHEER.good)); this.emit({ type: 'pluck', grade: g });
      this.go('pluck'); this.phaseT = this.beatTick(n); this.setDora('pluck'); this.setEnzo('lift'); this.setLion('roar'); return;
    }
    if (c.kind === 'leap') { this.stats.leaps++; if (sync) this.stats.syncLeaps++; this.gain(g === 'perfect' ? CHEER.leapPerfect : CHEER.leapGood); }
    else { this.stats.hops++; this.gain(g === 'perfect' ? CHEER.perfect : CHEER.good); }
    const beats = c.kind === 'leap' ? 2 : 1;
    this.air = { from: this.at, to: c.to, kind: c.kind, t0: this.t, t1: this.beatTick(n + beats) };
    this.emit({ type: 'jump', kind: c.kind, grade: g, to: c.to, off, sync });
    this.go('air'); this.setDora(c.kind === 'leap' ? 'leap' : 'hop'); this.setEnzo(c.kind === 'leap' ? 'lift' : 'hop');
  }

  private land() {
    const a = this.air!; this.air = null;
    this.at = a.to; this.stats.path.push(a.to); this.sel = this.defaultSel(); this.pend = null;
    this.standSince = Math.round(this.beatAt()); this.go('stand');
    this.emit({ type: 'land', at: this.at, kind: a.kind });
    this.setDora('land'); this.setEnzo('land');
    const p = this.pole();
    if (p.fire && this.firesLeft.includes(p.id)) {
      this.firesLeft = this.firesLeft.filter((x) => x !== p.id);
      // the bangs start a beat after landing (or two: the seed's), on the off-beats
      const n = this.standSince + 1 + (this.rnd() < 0.5 ? 0 : 1);
      this.fire = { from: n, to: n + FIRE_BEATS - 1, scared: false, at: p.id };
      this.emit({ type: 'fire', at: p.id });
    }
  }

  private stumble(why: Why, off: number) {
    this.stats.stumbles++; if (why === 'late') this.stats.late++; else if (why === 'early') this.stats.early++; else if (why === 'enzo') this.stats.offSync++;
    this.gain(CHEER.stumble); this.lastWhy = why; this.pend = null;
    this.emit({ type: 'stumble', why, off });
    this.go('stumble'); this.stumbleT = this.t; this.setDora('stumble'); this.setEnzo('stumble');
  }

  private flourish(m: Flourish) {
    const ok = this.phase === 'stand' || this.phase === 'chew' || this.phase === 'intro';
    if (!ok) return;
    const { n, off } = this.nearest(), onBeat = Math.abs(off) <= this.win;
    // one flourish a beat
    if (this.lastFlourish && this.lastFlourish.beat === n && this.t - this.lastFlourish.t < BEAT) return;
    this.sameRun = this.lastFlourish?.move === m ? this.sameRun + 1 : 0;
    let gain: number = onBeat ? CHEER.flourish : CHEER.flourishOff;
    if (this.phase === 'intro') gain = 0;
    if (onBeat && this.sameRun >= 2) gain = CHEER.flourishSame;
    if (this.phase === 'chew' && m === 'jaw' && onBeat) gain = CHEER.chew;
    if (m === 'shake' && this.fire && !this.fire.scared && (onBeat || this.assist) && this.beatAt() >= this.fire.from - 1) {
      this.fire.scared = true; this.stats.scares++; gain = CHEER.scare; this.emit({ type: 'scare' });
    }
    this.lastFlourish = { move: m, beat: n, t: this.t };
    this.stats.flourishes++; this.gain(gain);
    this.emit({ type: 'flourish', move: m, onBeat, gain });
    this.setLion(m); if (this.phase !== 'chew') this.setDora(m);
  }

  /** what the dancers fall back to when a move has played out */
  private settle() {
    const since = (t: number) => this.t - t;
    if (this.lion !== 'idle' && since(this.lionT) > (this.lion === 'roar' ? BEAT * PLUCK_BEATS : 24)) this.lion = 'idle';
    const p = this.pole(), wob = !!p.wobble && (this.phase === 'stand' || this.phase === 'stumble');
    const still = this.beatAt() - this.standSince;
    this.sway = wob ? Math.min(1, 0.25 + Math.max(0, still) / (WOBBLE_AFTER + 1)) : Math.max(0, this.sway - 0.05);
    const rest: DoraState = wob ? 'balance' : 'ready';
    const restE: EnzoState = wob ? 'balance' : 'ready';
    switch (this.phase) {
      case 'intro': case 'stand':
        if ((['blink', 'jaw', 'shake'] as DoraState[]).includes(this.dora) && since(this.doraT) < 24) break;
        if (this.dora === 'land' && since(this.doraT) < 14) break;
        if (this.dora === 'stumble' && since(this.doraT) < 24) break;
        this.setDora(rest); this.setEnzo(restE); break;
      case 'stumble': this.setDora('stumble'); this.setEnzo('stumble'); break;
      case 'air': if (this.enzo === 'lift' && this.air?.kind === 'leap' && since(this.enzoT) > 12) this.setEnzo('leap'); break;
      case 'pluck': this.setDora('pluck'); this.setEnzo('lift'); break;
      case 'chew': this.setDora('celebrate'); this.setEnzo('celebrate'); break;
      case 'bow': case 'done': this.setDora('bow'); this.setEnzo('bow'); break;
    }
  }

  /** where the lion is, for the scene: x, y (top of the pole or in the air), z, and how far through a jump (0..1) */
  where() {
    if (this.air) {
      const a = POLES[this.air.from], b = POLES[this.air.to], k = Math.min(1, (this.t - this.air.t0) / Math.max(1, this.air.t1 - this.air.t0));
      const arc = (this.air.kind === 'leap' ? 1.1 : 0.55) + Math.max(0, b.h - a.h) * 0.5;
      return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, y: a.h + (b.h - a.h) * k + Math.sin(Math.PI * k) * arc, k, from: a.id, to: b.id };
    }
    const p = this.pole(); return { x: p.x, z: p.z, y: p.h, k: 0, from: p.id, to: p.id };
  }
}

// ---------------------------------------------------------------- bots
export type BotKind = 'perfect' | 'human' | 'casual';
/** plays the game through the same inputs as a player. `human` reacts after 12 to 15 ticks and presses with a little
 * noise round the beat; `casual` is slower, sloppier, picks any pole and sometimes shows off. With `enzo` it also
 * plays the tail dancer's key (for two-player runs), with its own reaction and noise. */
export class Bot {
  private r: () => number; private target = -1; private dirDone = false; private react = -1; private enzoAt = -1; private lastAt = -1; private lastPhase: Phase | '' = '';
  private flourishAt = -1; private fl: Flourish = 'blink';
  constructor(readonly kind: BotKind = 'human', seed = 1, readonly enzo = false) { this.r = rng(seed * 7919 + 13); }
  private gauss() { let s = 0; for (let i = 0; i < 4; i++) s += this.r(); return (s - 2) * 1.73; }
  private noise() { return this.kind === 'perfect' ? 0 : this.kind === 'human' ? Math.round(this.gauss() * 3 + 1.5) : Math.round(this.gauss() * 4.5 + 2.5); }
  input(g: JongGame): Input {
    const inp: Input = {};
    if (g.phase !== this.lastPhase || g.at !== this.lastAt) {
      this.lastPhase = g.phase; this.lastAt = g.at; this.target = -1; this.dirDone = false; this.enzoAt = -1;
      this.react = g.t + (this.kind === 'perfect' ? 1 : this.kind === 'human' ? 12 + Math.floor(this.r() * 4) : 18 + Math.floor(this.r() * 14));
    }
    // firecrackers: shake the head at them on a beat
    if (g.fire && !g.fire.scared && this.flourishAt < 0 && g.beatAt() >= g.fire.from - 1) this.flourishAt = this.nextBeatAfter(g, g.t + 8) + this.noise(), this.fl = 'shake';
    if ((g.phase === 'chew') && this.flourishAt < 0) { this.flourishAt = this.nextBeatAfter(g, g.t + 6) + this.noise(); this.fl = 'jaw'; }
    if (this.flourishAt >= 0 && g.t >= this.flourishAt) { inp.flourish = this.fl; this.flourishAt = -1; }
    if (g.phase !== 'stand' || g.t < this.react) return inp;
    if (!this.dirDone) {
      const cs = g.choices;
      const want = this.kind === 'casual' ? cs[Math.floor(this.r() * cs.length)] : cs.find((c) => c.kind === 'hop') ?? cs[0];
      inp.dir = want.dir; this.dirDone = true;
      // a casual player waits a beat or two, and now and then shows off first
      const lead = this.kind === 'perfect' ? 4 : this.kind === 'human' ? 10 : 20 + Math.floor(this.r() * BEAT);
      if (this.kind !== 'perfect' && this.r() < 0.35 && this.flourishAt < 0) { this.flourishAt = this.nextBeatAfter(g, g.t + 4) + this.noise(); this.fl = FLOURISHES[Math.floor(this.r() * 3)]; }
      const b = this.nextBeatAfter(g, g.t + lead + (this.flourishAt >= 0 ? BEAT : 0));
      this.target = b + this.noise();
      if (this.enzo) this.enzoAt = b + this.noise();
      return inp;
    }
    if (this.target >= 0 && g.t >= this.target) { inp.jump = true; this.target = -1; }
    if (this.enzoAt >= 0 && g.t >= this.enzoAt) { inp.lift = true; this.enzoAt = -1; }
    // after a stumble the bot is back in 'stand' on the same pole: the phase change resets it
    return inp;
  }
  private nextBeatAfter(g: JongGame, t: number) { return g.beatTick(Math.ceil(g.beatAt(t))); }
}

/** runs a whole stage with a bot; returns the finished game */
export function playBot(kind: BotKind, seed: number, o: Opts = {}, maxTicks = 60 * 60 * 6) {
  const g = new JongGame({ seed, ...o }), b = new Bot(kind, seed, !!o.twoP);
  while (!g.over && g.t < maxTicks) g.step(b.input(g));
  return g;
}

// ---------------------------------------------------------------- the save
export interface Save { v: 1; assist: boolean; twoP: boolean; muted: boolean; plays: number; cleared: number; best: number; bestStars: number; bestPerfect: number }
export function freshSave(): Save { return { v: 1, assist: true, twoP: false, muted: false, plays: 0, cleared: 0, best: 0, bestStars: 0, bestPerfect: 0 }; }
export function parseSave(s: string | null): Save {
  const f = freshSave(); if (!s) return f;
  try {
    const o = JSON.parse(s); if (!o || o.v !== 1) return f;
    return { v: 1, assist: typeof o.assist === 'boolean' ? o.assist : f.assist, twoP: !!o.twoP, muted: !!o.muted, plays: +o.plays || 0, cleared: +o.cleared || 0, best: +o.best || 0, bestStars: +o.bestStars || 0, bestPerfect: +o.bestPerfect || 0 };
  } catch { return f; }
}
/** the save after a finished dance; `best` is true when it beat the old best cheer */
export function record(s: Save, g: JongGame): { save: Save; best: boolean } {
  const best = g.cheer > s.best;
  return { best, save: { ...s, plays: s.plays + 1, cleared: s.cleared + (g.over ? 1 : 0), best: Math.max(s.best, g.cheer), bestStars: Math.max(s.bestStars, g.over ? g.stars : 0), bestPerfect: Math.max(s.bestPerfect, g.stats.perfect) } };
}
