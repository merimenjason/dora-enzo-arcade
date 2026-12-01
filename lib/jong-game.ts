// Jong: the rules of a lion dance on high poles (梅花桩) at a shop opening in Joo Chiat. Deterministic, no DOM: the
// engine owns the beat, counted in ticks (60 a second), so the game plays the same muted and Node tests drive it.
//
// One lion, two dancers: Dora is the head and Enzo the tail. Each stage is one line of poles that ends at the lettuce.
// The player presses jump on the drum beat and the lion hops to the next pole; long gaps, climbs and deep drops are big
// leaps. A press off the beat is a stumble: a wobble and the end of the streak, and the jump is tried again; nobody
// falls off and nothing drains while you wait. On some poles there is an order first: the crowd calls for a show-off
// (stage 2), or firecrackers go off (stage 3). One key answers both, on the beat, and the jump waits until it is
// answered. On the last pole the lion rears up on the beat to pluck the lettuce and its red packet (cai qing), chews and
// bows by itself.
//
// Three stages, each adding one thing: the shop opening in Joo Chiat (jump), a lunchtime show at a void deck (crowd
// calls) and the evening finale (firecrackers too), with more, taller poles and a faster drum. With two players a big
// leap needs Enzo's key on the same beat as Dora's; solo he always lifts on it.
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
export const LEAP_DIST = 1.2;
export const LEAP_RISE = 0.45;
/** a drop deeper than this is a big leap too: Enzo has to cushion the landing */
export const LEAP_DROP = 0.8;
/** the score: every jump, every answered order and the pluck earn this, and one more once this many in a row have had no
 * stumble. A stumble earns nothing, and the try after it earns only `again` */
export const POINTS = { perfect: 3, good: 2, streak: 1, again: 1 } as const;
export const STREAK = 3;
/** the share of a stage's best possible score that lights each of the three lanterns */
export const LANTERNS = [0.35, 0.6, 0.85];
/** beats the lion spends in the finale: rearing up to pluck, chewing the lettuce, then the bow */
export const PLUCK_BEATS = 2, CHEW_BEATS = 4, BOW_BEATS = 2;
/** the lion blinks by itself after this many beats standing */
export const BLINK_EVERY = 4;
export const SAVE_KEY = 'jong-v3', OLD_SAVE_KEY = 'jong-v2';

export type Kind = 'hop' | 'leap' | 'pluck';
export type Flourish = 'blink' | 'jaw' | 'shake';
/** what a pole asks for before you can leave it: the crowd calling for a move, or firecrackers to shake the head at */
export type OrderKind = 'call' | 'fire';
export interface Pole { id: number; x: number; z: number; h: number; wobble?: boolean; fire?: boolean; last?: boolean; call?: 'blink' | 'jaw' }
/** the jump ahead; `dh` is how much higher (or, negative, lower) the next pole is than the one you stand on */
export interface Next { to: number; kind: Kind; dh: number }

/** forward is +z, right is +x (metres); heights run from knee-high to near three metres. A wobbling pole sways under the lion, to look at only */
const P = (id: number, x: number, z: number, h: number, o: Partial<Pole> = {}): Pole => ({ id, x, z, h, ...o });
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
    P(0, 0, 0, 0.9),
    P(1, 0.1, 1.0, 0.55),
    P(2, -0.1, 2.0, 0.95),
    P(3, 0.1, 3.5, 1.35),
    P(4, -0.1, 4.5, 1.0, { wobble: true }),
    P(5, 0.1, 5.5, 1.4),
    P(6, -0.1, 7.0, 2.0),
    P(7, 0, 8.1, 2.3, { last: true }),
  ] },
  { id: 1, key: 'voiddeck', name: 'The lunchtime show', place: 'a void deck in Tampines, noon', beat: 34, drum: [2, 0, 1, 1, 2, 0, 1, 0], poles: [
    P(0, 0, 0, 0.6),
    P(1, 0.1, 1.0, 1.0),
    P(2, -0.1, 2.0, 1.3, { call: 'jaw' }),
    P(3, 0.1, 3.0, 0.9),
    P(4, -0.1, 4.35, 1.5),
    P(5, 0.1, 5.35, 1.7, { call: 'blink', wobble: true }),
    P(6, -0.1, 6.35, 1.3),
    P(7, 0.1, 7.7, 2.0, { call: 'jaw' }),
    P(8, 0, 8.7, 2.35, { last: true }),
  ] },
  { id: 2, key: 'evening', name: 'The evening finale', place: 'Joo Chiat Road, after dark', beat: 30, drum: [2, 0, 1, 2, 0, 1, 2, 1], poles: [
    P(0, 0, 0, 1.0),
    P(1, 0.1, 1.0, 0.55),
    P(2, -0.1, 2.0, 0.95, { fire: true }),
    P(3, 0.1, 3.35, 1.6),
    P(4, -0.1, 4.35, 1.3, { call: 'jaw' }),
    P(5, 0.1, 5.35, 1.7, { wobble: true }),
    P(6, -0.1, 6.35, 2.1, { fire: true }),
    P(7, 0.1, 7.7, 2.5),
    P(8, -0.1, 8.7, 2.2, { call: 'blink' }),
    P(9, 0, 9.7, 2.8, { last: true }),
  ] },
];
/** the first stage's poles (the tests and the scene's start card use them) */
export const POLES: Pole[] = STAGES[0].poles;
export const LAST = POLES.length - 1;
/** the ticks either side of the beat that count, and that are perfect, at a stage's tempo */
export function windowFor(beat: number, assist: boolean) { return Math.round((assist ? WINDOW.assist : WINDOW.strict) * beat / BEAT); }
export function perfectFor(beat: number) { return Math.max(3, Math.round(PERFECT * beat / BEAT)); }

export function kindOf(a: Pole, b: Pole): Kind {
  return Math.hypot(b.x - a.x, b.z - a.z) > LEAP_DIST || b.h - a.h > LEAP_RISE || a.h - b.h > LEAP_DROP ? 'leap' : 'hop';
}
export function nextFrom(id: number, poles: Pole[] = POLES): Next {
  const p = poles[id], q = poles[id + 1];
  return p.last ? { to: -1, kind: 'pluck', dh: 0 } : { to: q.id, kind: kindOf(p, q), dh: +(q.h - p.h).toFixed(2) };
}
/** the presses a stage asks for (every jump, every order and the pluck) and the score for doing them all perfectly */
export function stepsOf(st: Stage) { return st.poles.length + st.poles.filter((p) => p.call || p.fire).length; }
export function maxScore(st: Stage) { const n = stepsOf(st); return n * POINTS.perfect + Math.max(0, n - STREAK + 1) * POINTS.streak; }
/** the score that lights each lantern on a stage */
export function thresholds(st: Stage) { return LANTERNS.map((f) => Math.ceil(maxScore(st) * f)); }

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
export type Why = 'late' | 'early' | 'enzo';
/** `off` is how many ticks from the beat the press was (negative = early) */
export type Ev =
  | { type: 'beat'; n: number; bang: false }
  | { type: 'bang'; n: number }
  | { type: 'jump'; kind: Kind; grade: Grade; to: number; off: number; gain: number }
  | { type: 'land'; at: number; kind: Kind }
  | { type: 'stumble'; why: Why; off: number }
  | { type: 'wait' }
  | { type: 'order'; kind: OrderKind; move: Flourish; at: number }
  | { type: 'held' }
  | { type: 'answer'; kind: OrderKind; move: Flourish; grade: Grade; off: number; gain: number }
  | { type: 'flourish'; move: Flourish }
  | { type: 'pluck'; grade: Grade; off: number; gain: number }
  | { type: 'chew' }
  | { type: 'bow' }
  | { type: 'done' };

/** jump is Space, lift is Enter (Enzo, two players), show is E */
export interface Input { jump?: boolean; lift?: boolean; show?: boolean }
export interface Stats { perfect: number; good: number; stumbles: number; late: number; early: number; offSync: number; leaps: number; hops: number; scares: number; calls: number; jumps: number; bestStreak: number; ticks: number; path: number[] }
export interface Opts { seed?: number; assist?: boolean; twoP?: boolean; stage?: number }

export class JongGame {
  readonly seed: number; readonly assist: boolean; readonly twoP: boolean; readonly win: number;
  readonly stage: Stage; readonly poles: Pole[];
  /** ticks per beat on this stage, and the ticks either side of the beat that are perfect */
  readonly beatLen: number; readonly perfect: number;
  /** what this pole asks for before the jump: it stays up until E answers it on the beat */
  order: { kind: OrderKind; move: Flourish; since: number } | null = null;
  t = 0; phase: Phase = 'intro'; phaseT = 0;
  /** the pole the lion is on (or jumping from) */
  at = 0;
  score = 0; streak = 0;
  /** the last press stumbled: the next one that lands is only a second try */
  private again = false;
  stats: Stats = { perfect: 0, good: 0, stumbles: 0, late: 0, early: 0, offSync: 0, leaps: 0, hops: 0, scares: 0, calls: 0, jumps: 0, bestStreak: 0, ticks: 0, path: [0] };
  events: Ev[] = [];
  /** the jump in the air: from, to, kind, the tick it left and the tick it lands (on a beat) */
  air: { from: number; to: number; kind: Kind; t0: number; t1: number } | null = null;
  /** a leap waiting for its second dancer: the beat it is on, and who has pressed with what offset */
  pend: { beat: number; dora: number | null; enzo: number | null } | null = null;
  /** when the lion landed on this pole (beat number) */
  standSince = 0;
  /** the beat the last order was answered on: one press a beat */
  private answered = -99;
  /** what each dancer and the lion head are doing, and since which tick */
  dora: DoraState = 'ready'; doraT = 0; enzo: EnzoState = 'ready'; enzoT = 0; lion: LionState = 'idle'; lionT = 0;
  /** how hard the pole under the lion is swaying, 0..1 */
  sway = 0;
  stumbleT = 0; lastWhy: Why | null = null;
  readonly marks: number[];

  constructor(o: Opts = {}) {
    this.seed = o.seed ?? 1; this.assist = o.assist ?? true; this.twoP = o.twoP ?? false;
    this.stage = STAGES[Math.max(0, Math.min(STAGES.length - 1, o.stage ?? 0))]; this.poles = this.stage.poles;
    this.beatLen = this.stage.beat; this.perfect = perfectFor(this.beatLen);
    this.win = windowFor(this.beatLen, this.assist); this.marks = thresholds(this.stage);
  }

  // ---------------------------------------------------------------- the beat
  /** beat number of a tick (fractional), negative before the first beat */
  beatAt(t = this.t) { return (t - FIRST_BEAT) / this.beatLen; }
  beatTick(n: number) { return FIRST_BEAT + n * this.beatLen; }
  /** the nearest beat to tick t, and how far t is from it (negative = early) */
  nearest(t = this.t) { const n = Math.round(this.beatAt(t)); return { n, off: t - this.beatTick(n) }; }
  get next(): Next { return nextFrom(this.at, this.poles); }
  /** how many of the three lanterns are lit, and how full each one is (0..1) */
  get lanterns() { return this.marks.filter((m) => this.score >= m).length; }
  get fills() { return this.marks.map((m, i) => { const a = i ? this.marks[i - 1] : 0; return Math.max(0, Math.min(1, (this.score - a) / (m - a))); }); }
  get max() { return maxScore(this.stage); }
  /** an order has just been answered on this beat: the next press is on the next one */
  get resting() { return this.nearest().n === this.answered; }
  get over() { return this.phase === 'done'; }
  pole(id = this.at) { return this.poles[id]; }
  get last() { return this.poles.length - 1; }

  private emit(e: Ev) { this.events.push(e); }
  private setDora(s: DoraState) { if (this.dora !== s) { this.dora = s; this.doraT = this.t; } }
  private setEnzo(s: EnzoState) { if (this.enzo !== s) { this.enzo = s; this.enzoT = this.t; } }
  private setLion(s: LionState) { this.lion = s; this.lionT = this.t; }
  private go(p: Phase) { this.phase = p; this.phaseT = this.t; }
  private grade(off: number): Grade { return Math.abs(off) <= this.perfect ? 'perfect' : 'good'; }
  /** a press on the beat: the points it earns, with one more while the streak runs */
  private earn(g: Grade) {
    this.streak++; this.stats[g]++; this.stats.bestStreak = Math.max(this.stats.bestStreak, this.streak);
    const n = this.again ? POINTS.again : POINTS[g] + (this.streak >= STREAK ? POINTS.streak : 0); this.again = false; this.score += n; return n;
  }

  // ---------------------------------------------------------------- one tick
  step(inp: Input = {}) {
    this.events = [];
    if (this.phase === 'done') { this.t++; this.settle(); return this.events; }
    this.t++; this.stats.ticks = this.t;
    const B = this.beatLen, onBeat = (this.t - FIRST_BEAT) % B === 0 && this.t >= FIRST_BEAT, n = Math.round(this.beatAt());
    if (onBeat) this.beat(n);
    const halfBeat = this.t >= FIRST_BEAT && (this.t - FIRST_BEAT) % B === Math.floor(B / 2);
    if (halfBeat && this.order?.kind === 'fire' && this.beatAt() > this.order.since) this.emit({ type: 'bang', n });

    // the air: land on the beat
    if (this.phase === 'air' && this.air && this.t >= this.air.t1) this.land();
    if (this.phase === 'stumble' && this.t - this.stumbleT >= B * 0.75) { this.go('stand'); }

    if (inp.show) this.show();
    if (inp.jump || (inp.lift && this.twoP)) this.press(!!inp.jump, !!inp.lift && this.twoP);
    // a leap whose second dancer never came
    if (this.pend && this.t > this.beatTick(this.pend.beat) + this.win) {
      const p = this.pend; this.pend = null;
      if (p.dora !== null && p.enzo === null) this.stumble('enzo', 0); // Enzo pressing alone just bounces, no harm
    }
    this.settle();
    return this.events;
  }

  private beat(n: number) {
    this.emit({ type: 'beat', n, bang: false });
    if (this.phase === 'intro' && n >= COUNT_IN - 1) { this.go('stand'); this.standSince = n; }
    else if (this.phase === 'stand' && !this.order && !this.pend && n > this.standSince && (n - this.standSince) % BLINK_EVERY === 0) this.perform('blink');
    if (this.phase === 'pluck' && n >= this.beatAt(this.phaseT) + PLUCK_BEATS - 0.01) { this.go('chew'); this.emit({ type: 'chew' }); this.perform('jaw'); }
    else if (this.phase === 'chew' && n >= Math.round(this.beatAt(this.phaseT)) + CHEW_BEATS) { this.go('bow'); this.emit({ type: 'bow' }); }
    else if (this.phase === 'chew') this.perform('jaw');
    else if (this.phase === 'bow' && n >= Math.round(this.beatAt(this.phaseT)) + BOW_BEATS) { this.go('done'); this.emit({ type: 'done' }); }
  }

  private press(dora: boolean, enzo: boolean) {
    if (this.phase === 'intro') { if (dora) this.emit({ type: 'wait' }); return; }
    if (this.phase !== 'stand') return;
    if (this.order) { if (dora) this.emit({ type: 'held' }); return; } // the jump waits for the order
    const c = this.next, { n, off } = this.nearest(), ok = Math.abs(off) <= this.win;
    if (this.resting) return; // one press a beat
    if (c.kind !== 'leap' || !this.twoP) {
      if (!dora) return; // Enzo's press on a hop or the pluck: he just follows her. Solo he is always on the beat
      return ok ? this.launch(c, off) : this.stumble(off > 0 ? 'late' : 'early', off);
    }
    // a big leap with two players: both dancers on the same beat
    if (!ok) { if (dora) this.stumble(off > 0 ? 'late' : 'early', off); else this.stumble('enzo', off); return; }
    if (!this.pend || this.pend.beat !== n) this.pend = { beat: n, dora: null, enzo: null };
    if (dora && this.pend.dora === null) this.pend.dora = off;
    if (enzo && this.pend.enzo === null) this.pend.enzo = off;
    if (this.pend.dora !== null && this.pend.enzo !== null) this.launch(c, Math.abs(this.pend.dora) >= Math.abs(this.pend.enzo) ? this.pend.dora : this.pend.enzo);
  }

  private launch(c: Next, off: number) {
    const g = this.grade(off), { n } = this.nearest(), gain = this.earn(g);
    this.pend = null; this.stats.jumps++;
    if (c.kind === 'pluck') {
      this.emit({ type: 'pluck', grade: g, off, gain });
      this.go('pluck'); this.phaseT = this.beatTick(n); this.setDora('pluck'); this.setEnzo('lift'); this.setLion('roar'); return;
    }
    if (c.kind === 'leap') this.stats.leaps++; else this.stats.hops++;
    this.air = { from: this.at, to: c.to, kind: c.kind, t0: this.t, t1: this.beatTick(n + (c.kind === 'leap' ? 2 : 1)) };
    this.emit({ type: 'jump', kind: c.kind, grade: g, to: c.to, off, gain });
    this.go('air'); this.setDora(c.kind === 'leap' ? 'leap' : 'hop'); this.setEnzo(c.kind === 'leap' ? 'lift' : 'hop');
  }

  private land() {
    const a = this.air!; this.air = null;
    this.at = a.to; this.stats.path.push(a.to); this.pend = null;
    this.standSince = Math.round(this.beatAt()); this.go('stand');
    this.emit({ type: 'land', at: this.at, kind: a.kind });
    this.setDora('land'); this.setEnzo('land');
    const p = this.pole();
    if (p.call || p.fire) {
      this.order = { kind: p.fire ? 'fire' : 'call', move: p.fire ? 'shake' : p.call!, since: this.standSince };
      this.emit({ type: 'order', kind: this.order.kind, move: this.order.move, at: this.at });
    }
  }

  private stumble(why: Why, off: number) {
    this.stats.stumbles++; if (why === 'late') this.stats.late++; else if (why === 'early') this.stats.early++; else this.stats.offSync++;
    this.streak = 0; this.again = true; this.lastWhy = why; this.pend = null;
    this.emit({ type: 'stumble', why, off });
    this.go('stumble'); this.stumbleT = this.t; this.setDora('stumble'); this.setEnzo('stumble');
  }

  /** the show-off key: it answers the order on the beat, and does nothing when there is none */
  private show() {
    const o = this.order; if (!o || this.phase !== 'stand') return;
    const { n, off } = this.nearest();
    if (Math.abs(off) > this.win) return this.stumble(off > 0 ? 'late' : 'early', off);
    const g = this.grade(off), gain = this.earn(g);
    if (o.kind === 'fire') this.stats.scares++; else this.stats.calls++;
    this.order = null; this.answered = n; this.standSince = n;
    this.emit({ type: 'answer', kind: o.kind, move: o.move, grade: g, off, gain });
    this.perform(o.move);
  }
  /** the lion plays a show-off move: for an order, or by itself while it waits and as it chews */
  private perform(m: Flourish) { this.emit({ type: 'flourish', move: m }); this.setLion(m); if (this.phase !== 'chew') this.setDora(m); }

  /** what the dancers fall back to when a move has played out */
  private settle() {
    const since = (t: number) => this.t - t;
    if (this.lion !== 'idle' && since(this.lionT) > (this.lion === 'roar' ? this.beatLen * PLUCK_BEATS : 24)) this.lion = 'idle';
    const wob = !!this.pole().wobble && (this.phase === 'stand' || this.phase === 'stumble');
    this.sway = wob ? Math.min(0.5, 0.25 + Math.max(0, this.beatAt() - this.standSince) * 0.1) : Math.max(0, this.sway - 0.05);
    switch (this.phase) {
      case 'intro': case 'stand':
        if ((['blink', 'jaw', 'shake'] as DoraState[]).includes(this.dora) && since(this.doraT) < 24) break;
        if (this.dora === 'land' && since(this.doraT) < 14) break;
        this.setDora(wob ? 'balance' : 'ready'); this.setEnzo(wob ? 'balance' : 'ready'); break;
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
 * noise round the beat; `casual` is slower, sloppier, and now and then presses jump when an order is up. In two players
 * it also plays the tail dancer's key, with its own noise. */
export class Bot {
  private r: () => number; private target = -1; private enzoAt = -1; private seen = ''; private slip = -1;
  constructor(readonly kind: BotKind = 'human', seed = 1, readonly enzo = false) { this.r = rng(seed * 7919 + 13); }
  private gauss() { let s = 0; for (let i = 0; i < 4; i++) s += this.r(); return (s - 2) * 1.73; }
  private noise() { return this.kind === 'perfect' ? 0 : this.kind === 'human' ? Math.round(this.gauss() * 3 + 1.5) : Math.round(this.gauss() * 4.5 + 2.5); }
  input(g: JongGame): Input {
    const inp: Input = {}, now = `${g.phase} ${g.at} ${g.order?.kind ?? ''}`;
    if (now !== this.seen) {
      this.seen = now; this.target = this.enzoAt = this.slip = -1;
      if (g.phase !== 'stand') return inp;
      const react = this.kind === 'perfect' ? 1 : this.kind === 'human' ? 12 + Math.floor(this.r() * 4) : 18 + Math.floor(this.r() * 14);
      const lead = this.kind === 'perfect' ? 4 : this.kind === 'human' ? 10 : 12 + Math.floor(this.r() * g.beatLen);
      const b = this.nextBeatAfter(g, g.t + react + lead);
      this.target = b + this.noise(); if (this.enzo) this.enzoAt = b + this.noise();
      if (this.kind === 'casual' && g.order && this.r() < 0.4) this.slip = g.t + react;
    }
    if (this.slip >= 0 && g.t >= this.slip) { inp.jump = true; this.slip = -1; }
    else if (this.target >= 0 && g.t >= this.target) { if (g.order) inp.show = true; else inp.jump = true; this.target = -1; }
    if (this.enzoAt >= 0 && g.t >= this.enzoAt) { inp.lift = true; this.enzoAt = -1; }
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
/** v3: per-stage best scores and lanterns. A v2 save (cheer scores, kept under its own key) hands over its open stages and
 * settings, but not its bests: the score is a different one now */
export interface StageBest { best: number; stars: number; perfect: number; cleared: number }
export interface Save { v: 3; assist: boolean; twoP: boolean; muted: boolean; plays: number; stage: number; unlocked: number; stages: StageBest[] }
const freshBest = (): StageBest => ({ best: 0, stars: 0, perfect: 0, cleared: 0 });
export function freshSave(): Save { return { v: 3, assist: true, twoP: false, muted: false, plays: 0, stage: 0, unlocked: 1, stages: STAGES.map(freshBest) }; }
export function parseSave(s: string | null, old: string | null = null): Save {
  return readSave(s, 3) ?? readSave(old, 2) ?? freshSave();
}
function readSave(s: string | null, v: 2 | 3): Save | null {
  if (!s) return null;
  try {
    const o = JSON.parse(s); if (!o || o.v !== v) return null;
    const num = (x: unknown) => { const k = Number(x); return Number.isFinite(k) && k > 0 ? k : 0; };
    const unlocked = Math.max(1, Math.min(STAGES.length, Math.floor(num(o.unlocked))));
    const stages = STAGES.map((_, i) => { const b = v === 3 && Array.isArray(o.stages) ? o.stages[i] : null; return b && typeof b === 'object' ? { best: num(b.best), stars: Math.min(3, num(b.stars)), perfect: num(b.perfect), cleared: num(b.cleared) } : freshBest(); });
    return { v: 3, assist: typeof o.assist === 'boolean' ? o.assist : true, twoP: !!o.twoP, muted: !!o.muted, plays: num(o.plays), stage: Math.min(unlocked - 1, Math.floor(num(o.stage))), unlocked, stages };
  } catch { return null; }
}
/** the save after a finished dance; `best` is true when it beat the stage's old best score, `opened` when it opened the next stage */
export function record(s: Save, g: JongGame): { save: Save; best: boolean; opened: boolean } {
  const i = g.stage.id, old = s.stages[i] ?? freshBest(), best = g.score > old.best;
  const stages = s.stages.map((b, k) => k !== i ? b : { best: Math.max(b.best, g.score), stars: Math.max(b.stars, g.over ? g.lanterns : 0), perfect: Math.max(b.perfect, g.stats.perfect), cleared: b.cleared + (g.over ? 1 : 0) });
  const unlocked = g.over ? Math.max(s.unlocked, Math.min(STAGES.length, i + 2)) : s.unlocked;
  return { best, opened: unlocked > s.unlocked, save: { ...s, plays: s.plays + 1, stages, unlocked } };
}
