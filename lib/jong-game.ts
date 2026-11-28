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
//
// Three stages of rising difficulty, each its own pole field and tempo: the shop opening in Joo Chiat, a lunchtime show
// at a void deck, and the evening finale on more and taller poles. Higher poles need a leap up, big drops need Enzo to
// cushion them, and now and then the crowd calls out for a flourish.
export const TPS = 60;
export const DT = 1 / TPS;
/** ticks per beat on the first stage: 90 beats a minute (each stage has its own, `Stage.beat`) */
export const BEAT = 40;
/** the tick of beat 0 */
export const FIRST_BEAT = 60;
/** how far from the beat (in ticks, either side) a press still counts at 90 beats a minute: wide with assist on,
 * tighter without; faster stages shrink it with the beat, so it never reaches the next beat */
export const WINDOW = { assist: 12, strict: 6 } as const;
/** within this many ticks of the beat a press is perfect (at 90 a minute) */
export const PERFECT = 4;
/** beats of drum before the dance starts */
export const COUNT_IN = 4;
/** a jump longer or higher than this is a big leap that needs both dancers */
export const LEAP_DIST = 1.7;
export const LEAP_RISE = 0.45;
/** a drop deeper than this is a big leap too: Enzo has to cushion the landing */
export const LEAP_DROP = 0.8;
/** beats the crowd keeps calling for a flourish before it gives up */
export const CALL_BEATS = 4;
export const CHEER_START = 30;
export const CHEER = { perfect: 5, good: 2, leapPerfect: 8, leapGood: 4, flourish: 3, flourishOff: 0, flourishSame: 0, scare: 8, call: 7, chew: 4, pluck: 10, stumble: -12, startle: -6, wobble: -5, restless: -2 } as const;
/** beats standing still before the crowd gets restless */
export const RESTLESS_AFTER = 6;
/** beats on the wobbling pole before it starts to throw the lion about */
export const WOBBLE_AFTER = 3;
/** firecrackers bang on the off-beats for this many beats */
export const FIRE_BEATS = 3;
/** beats the lion spends in the finale: rearing up to pluck, chewing the lettuce, then the bow */
export const PLUCK_BEATS = 2, CHEW_BEATS = 4, BOW_BEATS = 2;
export const SAVE_KEY = 'jong-v2';

export type Dir = 'left' | 'ahead' | 'right';
export const DIRS: Dir[] = ['left', 'ahead', 'right'];
export type Kind = 'hop' | 'leap' | 'pluck';
export type Flourish = 'blink' | 'jaw' | 'shake';
export const FLOURISHES: Flourish[] = ['blink', 'jaw', 'shake'];
export interface Pole { id: number; x: number; z: number; h: number; wobble?: boolean; fire?: boolean; last?: boolean; call?: Flourish; next: number[] }
/** `dh` is how much higher (or, negative, lower) the pole is than the one you stand on */
export interface Choice { dir: Dir; to: number; kind: Kind; dh: number }

/** forward is +z, right is +x (metres); heights run from knee-high to near three metres */
const P = (id: number, x: number, z: number, h: number, next: number[], o: Partial<Pole> = {}): Pole => ({ id, x, z, h, next, ...o });
export interface Stage {
  id: number; key: 'shop' | 'voiddeck' | 'evening'; name: string; place: string;
  /** ticks per beat */
  beat: number;
  /** the drum pattern for one bar of four beats, in eighth notes: 2 a big hit, 1 a light one, 0 a rest */
  drum: number[];
  poles: Pole[];
}
export const STAGES: Stage[] = [
  { id: 0, key: 'shop', name: 'The shop opening', place: 'Joo Chiat Road, afternoon', beat: 40, drum: [2, 0, 1, 0, 2, 0, 1, 0], poles: [
    P(0, 0, 0, 0.9, [1, 2]),
    P(1, -0.9, 1.2, 1.3, [3, 4]),
    P(2, 0.95, 1.15, 0.55, [4, 5]),
    P(3, -1.0, 2.45, 1.7, [6, 7]),
    P(4, 0.05, 2.5, 1.0, [6, 7], { wobble: true }),
    P(5, 1.1, 2.4, 0.5, [7, 8]),
    P(6, -0.6, 4.4, 2.2, [9, 10], { call: 'blink' }),
    P(7, 0.55, 3.75, 1.3, [9, 10], { fire: true }),
    P(8, 1.3, 4.3, 1.9, [10]),
    P(9, -0.3, 5.75, 1.6, [11, 10], { fire: true }),
    P(10, 0.85, 5.55, 2.0, [11]),
    P(11, 0.0, 7.0, 2.35, [12]),
    P(12, 0.0, 8.3, 2.6, [], { last: true }),
  ] },
  { id: 1, key: 'voiddeck', name: 'The lunchtime show', place: 'a void deck in Tampines, noon', beat: 34, drum: [2, 0, 1, 1, 2, 0, 1, 0], poles: [
    P(0, 0, 0, 0.6, [1, 2]),
    P(1, -0.85, 1.1, 1.0, [3, 4]),
    P(2, 0.9, 1.2, 0.45, [4, 5]),
    P(3, -1.2, 2.4, 1.4, [6]),
    P(4, 0, 2.6, 0.8, [6, 7], { wobble: true }),
    P(5, 1.15, 2.5, 0.5, [7, 8]),
    P(6, -0.8, 4.0, 1.9, [9, 10], { call: 'blink' }),
    P(7, 0.4, 3.9, 1.0, [9, 10], { fire: true }),
    P(8, 1.5, 4.1, 0.6, [10, 11]),
    P(9, -1.1, 5.6, 1.3, [12]),
    P(10, 0.3, 5.5, 1.6, [12, 13], { call: 'jaw' }),
    P(11, 1.4, 5.7, 0.9, [13], { fire: true }),
    P(12, -0.5, 7.1, 2.0, [14]),
    P(13, 0.7, 7.0, 1.4, [14]),
    P(14, 0.1, 8.4, 2.3, [], { last: true }),
  ] },
  { id: 2, key: 'evening', name: 'The evening finale', place: 'Joo Chiat Road, after dark', beat: 30, drum: [2, 0, 1, 2, 0, 1, 2, 1], poles: [
    P(0, 0, 0, 1.0, [1, 2]),
    P(1, -1.0, 1.2, 1.4, [3, 4]),
    P(2, 1.0, 1.2, 0.6, [4, 5]),
    P(3, -1.4, 2.6, 1.9, [6, 7], { call: 'shake' }),
    P(4, 0, 2.5, 1.0, [6, 7], { wobble: true }),
    P(5, 1.3, 2.5, 0.5, [7, 8], { fire: true }),
    P(6, -1.1, 4.1, 2.4, [9, 10]),
    P(7, 0.5, 4.0, 1.3, [9, 10]),
    P(8, 1.6, 4.0, 0.8, [10, 11], { wobble: true }),
    P(9, -1.0, 5.6, 2.0, [12, 13], { fire: true }),
    P(10, 0.4, 5.6, 1.7, [12, 13], { call: 'blink' }),
    P(11, 1.5, 5.7, 1.1, [13]),
    P(12, -0.6, 7.2, 2.6, [14, 15]),
    P(13, 0.8, 7.1, 2.1, [14, 15], { fire: true, call: 'jaw' }),
    P(14, -0.3, 8.7, 2.2, [16]),
    P(15, 0.9, 8.6, 2.6, [16]),
    P(16, 0.2, 10.0, 2.9, [], { last: true }),
  ] },
];
/** the first stage's poles (the tests and the scene's start card use them) */
export const POLES: Pole[] = STAGES[0].poles;
export const LAST = POLES.length - 1;
/** the ticks either side of the beat that count, and that are perfect, at a stage's tempo */
export function windowFor(beat: number, assist: boolean) { return Math.round((assist ? WINDOW.assist : WINDOW.strict) * beat / BEAT); }
export function perfectFor(beat: number) { return Math.max(3, Math.round(PERFECT * beat / BEAT)); }

export function dirTo(a: Pole, b: Pole): Dir {
  const ang = Math.atan2(b.x - a.x, b.z - a.z);
  return ang < -0.35 ? 'left' : ang > 0.35 ? 'right' : 'ahead';
}
export function kindOf(a: Pole, b: Pole): Kind {
  return Math.hypot(b.x - a.x, b.z - a.z) > LEAP_DIST || b.h - a.h > LEAP_RISE || a.h - b.h > LEAP_DROP ? 'leap' : 'hop';
}
export function choicesAt(id: number, poles: Pole[] = POLES): Choice[] {
  const p = poles[id];
  if (p.last) return [{ dir: 'ahead', to: -1, kind: 'pluck', dh: 0 }];
  return p.next.map((to) => ({ dir: dirTo(p, poles[to]), to, kind: kindOf(p, poles[to]), dh: +(poles[to].h - p.h).toFixed(2) }))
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
  | { type: 'call'; move: Flourish }
  | { type: 'answer'; move: Flourish }
  | { type: 'restless' }
  | { type: 'pluck'; grade: Grade }
  | { type: 'chew' }
  | { type: 'bow' }
  | { type: 'done' };

export interface Input { dir?: Dir | null; jump?: boolean; lift?: boolean; flourish?: Flourish | null }
export interface Stats { perfect: number; good: number; stumbles: number; late: number; early: number; offSync: number; syncLeaps: number; leaps: number; hops: number; flourishes: number; scares: number; calls: number; startles: number; wobbles: number; jumps: number; ticks: number; path: number[] }
export interface Opts { seed?: number; assist?: boolean; twoP?: boolean; stage?: number }

export class JongGame {
  readonly seed: number; readonly assist: boolean; readonly twoP: boolean; readonly win: number;
  readonly stage: Stage; readonly poles: Pole[];
  /** ticks per beat on this stage, and the ticks either side of the beat that are perfect */
  readonly beatLen: number; readonly perfect: number;
  /** the crowd calling for a flourish: which, and the last beat it will wait for it */
  call: { move: Flourish; until: number } | null = null;
  t = 0; phase: Phase = 'intro'; phaseT = 0;
  /** the pole the lion is on (or jumping from) */
  at = 0;
  /** the selected choice on this pole */
  sel = 0;
  cheer = CHEER_START;
  stats: Stats = { perfect: 0, good: 0, stumbles: 0, late: 0, early: 0, offSync: 0, syncLeaps: 0, leaps: 0, hops: 0, flourishes: 0, scares: 0, calls: 0, startles: 0, wobbles: 0, jumps: 0, ticks: 0, path: [0] };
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
    this.stage = STAGES[Math.max(0, Math.min(STAGES.length - 1, o.stage ?? 0))]; this.poles = this.stage.poles;
    this.beatLen = this.stage.beat; this.perfect = perfectFor(this.beatLen);
    this.win = windowFor(this.beatLen, this.assist);
    this.rnd = rng(this.seed);
    // the firecracker poles: the stage's fire poles, and which one fires first is the seed's
    this.firesLeft = this.poles.filter((p) => p.fire).map((p) => p.id);
    this.sel = this.defaultSel();
  }

  // ---------------------------------------------------------------- the beat
  /** beat number of a tick (fractional), negative before the first beat */
  beatAt(t = this.t) { return (t - FIRST_BEAT) / this.beatLen; }
  beatTick(n: number) { return FIRST_BEAT + n * this.beatLen; }
  /** the nearest beat to tick t, and how far t is from it (negative = early) */
  nearest(t = this.t) { const n = Math.round(this.beatAt(t)); return { n, off: t - this.beatTick(n) }; }
  /** 0 on the beat, rising to 1 just before the next */
  get beatFrac() { const b = this.beatAt(); return b - Math.floor(b); }
  get beatN() { return Math.floor(this.beatAt()); }
  /** the next n beats from now: ticks until each, and whether firecrackers bang on its off-beat */
  upcoming(n: number) {
    const out: { n: number; dt: number; bang: boolean }[] = [];
    const b0 = Math.ceil(this.beatAt() - this.win / this.beatLen);
    for (let k = b0; k < b0 + n; k++) out.push({ n: k, dt: this.beatTick(k) - this.t, bang: !!this.fire && k >= this.fire.from && k <= this.fire.to });
    return out;
  }
  get choices() { return choicesAt(this.at, this.poles); }
  get choice(): Choice | null { return this.phase === 'stand' || this.phase === 'intro' ? this.choices[this.sel] ?? null : null; }
  get lanterns() { return Math.min(5, Math.floor(this.cheer / 20 + 1e-9)); }
  get over() { return this.phase === 'done'; }
  get stars() { return this.cheer >= 80 ? 3 : this.cheer >= 55 ? 2 : 1; }
  pole(id = this.at) { return this.poles[id]; }
  get last() { return this.poles.length - 1; }

  private defaultSel() { const c = choicesAt(this.at, this.poles); const a = c.findIndex((x) => x.dir === 'ahead'); return a >= 0 ? a : 0; }
  private emit(e: Ev) { this.events.push(e); }
  private gain(n: number) { this.cheer = Math.max(0, Math.min(100, this.cheer + n)); }
  private setDora(s: DoraState) { if (this.dora !== s) { this.dora = s; this.doraT = this.t; } }
  private setEnzo(s: EnzoState) { if (this.enzo !== s) { this.enzo = s; this.enzoT = this.t; } }
  private setLion(s: LionState) { this.lion = s; this.lionT = this.t; }
  private go(p: Phase) { this.phase = p; this.phaseT = this.t; }
  private grade(off: number): Grade { return Math.abs(off) <= this.perfect ? 'perfect' : 'good'; }

  // ---------------------------------------------------------------- one tick
  step(inp: Input = {}) {
    this.events = [];
    if (this.phase === 'done') { this.t++; this.settle(); return this.events; }
    this.t++; this.stats.ticks = this.t;
    const B = this.beatLen, onBeat = (this.t - FIRST_BEAT) % B === 0 && this.t >= FIRST_BEAT, n = Math.round(this.beatAt());
    if (onBeat) this.beat(n);
    const halfBeat = this.t >= FIRST_BEAT && (this.t - FIRST_BEAT) % B === Math.floor(B / 2) && this.fire && n >= this.fire.from && n <= this.fire.to;
    if (halfBeat) this.emit({ type: 'bang', n });

    // the air: land on the beat
    if (this.phase === 'air' && this.air && this.t >= this.air.t1) this.land();
    if (this.phase === 'stumble' && this.t - this.stumbleT >= B * 0.75) { this.go('stand'); }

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
    if (this.call && n > this.call.until) this.call = null;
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
    this.emit({ type: 'jump', kind: c.kind, grade: g, to: c.to, off, sync }); this.call = null;
    this.go('air'); this.setDora(c.kind === 'leap' ? 'leap' : 'hop'); this.setEnzo(c.kind === 'leap' ? 'lift' : 'hop');
  }

  private land() {
    const a = this.air!; this.air = null;
    this.at = a.to; this.stats.path.push(a.to); this.sel = this.defaultSel(); this.pend = null;
    this.standSince = Math.round(this.beatAt()); this.go('stand');
    this.emit({ type: 'land', at: this.at, kind: a.kind });
    this.setDora('land'); this.setEnzo('land');
    const p = this.pole();
    if (p.call) { this.call = { move: p.call, until: this.standSince + CALL_BEATS }; this.emit({ type: 'call', move: p.call }); }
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
    if (this.lastFlourish && this.lastFlourish.beat === n && this.t - this.lastFlourish.t < this.beatLen) return;
    this.sameRun = this.lastFlourish?.move === m ? this.sameRun + 1 : 0;
    let gain: number = onBeat ? CHEER.flourish : CHEER.flourishOff;
    if (this.phase === 'intro') gain = 0;
    if (onBeat && this.sameRun >= 2) gain = CHEER.flourishSame;
    if (this.phase === 'chew' && m === 'jaw' && onBeat) gain = CHEER.chew;
    if (this.call && this.call.move === m && onBeat && this.phase === 'stand') {
      gain = CHEER.call; this.stats.calls++; this.emit({ type: 'answer', move: m }); this.call = null;
    } else if (m === 'shake' && this.fire && !this.fire.scared && (onBeat || this.assist) && this.beatAt() >= this.fire.from - 1) {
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
    if (this.lion !== 'idle' && since(this.lionT) > (this.lion === 'roar' ? this.beatLen * PLUCK_BEATS : 24)) this.lion = 'idle';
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
      const a = this.poles[this.air.from], b = this.poles[this.air.to], k = Math.min(1, (this.t - this.air.t0) / Math.max(1, this.air.t1 - this.air.t0));
      // a jump up arcs higher; a drop barely rises before it falls
      const arc = (this.air.kind === 'leap' ? 0.95 : 0.5) + Math.max(0, b.h - a.h) * 0.55 - Math.max(0, a.h - b.h) * 0.3;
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
    if (g.call && g.phase === 'stand' && this.flourishAt < 0 && (this.kind !== 'casual' || this.r() < 0.5)) { this.flourishAt = this.nextBeatAfter(g, g.t + 8) + this.noise(); this.fl = g.call.move; }
    if ((g.phase === 'chew') && this.flourishAt < 0) { this.flourishAt = this.nextBeatAfter(g, g.t + 6) + this.noise(); this.fl = 'jaw'; }
    if (this.flourishAt >= 0 && g.t >= this.flourishAt) { inp.flourish = this.fl; this.flourishAt = -1; }
    if (g.phase !== 'stand' || g.t < this.react) return inp;
    if (!this.dirDone) {
      const cs = g.choices;
      const want = this.kind === 'casual' ? cs[Math.floor(this.r() * cs.length)] : cs.find((c) => c.kind === 'hop') ?? cs[0];
      inp.dir = want.dir; this.dirDone = true;
      // a casual player waits a beat or two, and now and then shows off first
      const lead = this.kind === 'perfect' ? 4 : this.kind === 'human' ? 10 : 20 + Math.floor(this.r() * g.beatLen);
      if (this.kind !== 'perfect' && this.r() < 0.35 && this.flourishAt < 0) { this.flourishAt = this.nextBeatAfter(g, g.t + 4) + this.noise(); this.fl = FLOURISHES[Math.floor(this.r() * 3)]; }
      const b = this.nextBeatAfter(g, g.t + lead + (this.flourishAt >= 0 ? g.beatLen : 0));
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
/** v2: per-stage bests and which stages are open (v1 saves had one stage and are ignored) */
export interface StageBest { best: number; stars: number; perfect: number; cleared: number }
export interface Save { v: 2; assist: boolean; twoP: boolean; muted: boolean; plays: number; stage: number; unlocked: number; stages: StageBest[] }
const freshBest = (): StageBest => ({ best: 0, stars: 0, perfect: 0, cleared: 0 });
export function freshSave(): Save { return { v: 2, assist: true, twoP: false, muted: false, plays: 0, stage: 0, unlocked: 1, stages: STAGES.map(freshBest) }; }
export function parseSave(s: string | null): Save {
  const f = freshSave(); if (!s) return f;
  try {
    const o = JSON.parse(s); if (!o || o.v !== 2) return f;
    const unlocked = Math.max(1, Math.min(STAGES.length, Math.floor(+o.unlocked) || 1));
    const stages = STAGES.map((_, i) => { const b = Array.isArray(o.stages) ? o.stages[i] : null; return b && typeof b === 'object' ? { best: +b.best || 0, stars: +b.stars || 0, perfect: +b.perfect || 0, cleared: +b.cleared || 0 } : freshBest(); });
    return { v: 2, assist: typeof o.assist === 'boolean' ? o.assist : f.assist, twoP: !!o.twoP, muted: !!o.muted, plays: +o.plays || 0, stage: Math.max(0, Math.min(unlocked - 1, Math.floor(+o.stage) || 0)), unlocked, stages };
  } catch { return f; }
}
/** the save after a finished dance; `best` is true when it beat the stage's old best cheer, `opened` when it opened the next stage */
export function record(s: Save, g: JongGame): { save: Save; best: boolean; opened: boolean } {
  const i = g.stage.id, old = s.stages[i] ?? freshBest(), best = g.cheer > old.best;
  const stages = s.stages.map((b, k) => k !== i ? b : { best: Math.max(b.best, g.cheer), stars: Math.max(b.stars, g.over ? g.stars : 0), perfect: Math.max(b.perfect, g.stats.perfect), cleared: b.cleared + (g.over ? 1 : 0) });
  const unlocked = g.over ? Math.max(s.unlocked, Math.min(STAGES.length, i + 2)) : s.unlocked;
  return { best, opened: unlocked > s.unlocked, save: { ...s, plays: s.plays + 1, stages, unlocked } };
}
