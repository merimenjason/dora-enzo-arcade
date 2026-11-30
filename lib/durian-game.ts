// Durian Runtuh: the rules. A night in a Pulau Ubin orchard. Durians drop; a shadow on the ground shows where. Dora stands
// under one to catch it on the pile on her head, and takes the pile to Enzo's lorry: a pile of n pays n + (n-1) + ... + 1,
// so one tall pile beats many short ones. A hit loses it. Each night brings one new thing. Deterministic, no DOM: a seed
// replays a night exactly, and the Node tests and the bot drive it directly.
export const TPS = 60;
export const DT = 1 / TPS;
export const SAVE_KEY = 'durian-v1';
/** the clearing, in metres: x right, z towards the camera */
export const HALF_X = 8.4, HALF_Z = 4.6;
export const LORRY = { x: -6.6, z: -1.2, r: 2.3 };
export const MAX_PILE = 12, SPEED = 5.2, SLOW_EACH = 0.1, CATCH_R = { assist: 1.05, strict: 0.75 } as const;
export const COCO_R = 0.8, BOAR_R = 0.75, MAC_R = 0.7, THROW_RANGE = 9, THROW_T = 18;
/** ticks a falling thing's shadow shows before it lands */
export const WARN = { assist: 120, strict: 90 } as const;
/** a hit pays this, and what the durian was worth on the pile: throwing never costs points */
export const HIT = 30;
export const BOAR_WARN = 84, STUN_T = 66, HAND_EVERY = 5, SAFE_T = 90;
/** points for a pile: 10, 30, 60, 100 ... */
export const payFor = (n: number) => 5 * n * (n + 1);

export type Kind = 'durian' | 'gold' | 'coconut';
export interface Night { id: number; name: string; news: string; secs: number; every: number; gold: number; coconut: number; macaque: number; boar: number; stars: [number, number, number] }
/** `every`: seconds between durians; `gold`, `coconut`, `macaque`, `boar`: seconds between those (0: none tonight) */
export const NIGHTS: Night[] = [
  { id: 0, name: 'First drop', news: 'Stand on a ring to catch the durian. Take the pile to Enzo.', secs: 60, every: 1.5, gold: 0, coconut: 0, macaque: 0, boar: 0, stars: [400, 900, 1500] },
  { id: 1, name: 'Monkey business', news: 'Macaques steal from your pile. Space throws a durian at them.', secs: 70, every: 1.4, gold: 0, coconut: 0, macaque: 10, boar: 0, stars: [400, 900, 1600] },
  { id: 2, name: 'The boar path', news: 'A red path means a boar is about to charge. Step off it.', secs: 70, every: 1.35, gold: 0, coconut: 0, macaque: 0, boar: 7.5, stars: [400, 900, 1550] },
  { id: 3, name: 'Mind your head', news: 'A red ring is a coconut. Keep out of it.', secs: 75, every: 1.3, gold: 0, coconut: 2.2, macaque: 16, boar: 0, stars: [400, 1000, 1800] },
  { id: 4, name: 'The king falls', news: 'A golden ring is a Musang King. It counts as three.', secs: 90, every: 1.2, gold: 9, coconut: 4.5, macaque: 17, boar: 13, stars: [700, 1700, 3100] },
];
export interface Drop { id: number; kind: Kind; x: number; z: number; t: number; warn: number }
export interface Boar { id: number; z: number; dir: 1 | -1; x: number; warn: number; state: 'warn' | 'charge' | 'dizzy' | 'gone'; t: number }
export interface Macaque { id: number; x: number; z: number; state: 'peek' | 'chase' | 'flee' | 'dizzy' | 'gone'; t: number; loot: boolean; face: number }
export interface Shot { id: number; x0: number; z0: number; t: number; at: 'boar' | 'macaque'; to: number; gold: boolean; pts: number }
export type Ev =
  | { k: 'shadow'; kind: Kind } | { k: 'catch'; n: number; gold: boolean } | { k: 'splat'; x: number; z: number; kind: Kind } | { k: 'full' }
  | { k: 'throw' } | { k: 'notarget' } | { k: 'empty' } | { k: 'hit'; at: 'boar' | 'macaque'; x: number; z: number; pts: number }
  | { k: 'macaque' } | { k: 'steal' } | { k: 'boar' } | { k: 'bonk'; by: 'boar' | 'coconut'; lost: number }
  | { k: 'hand'; n: number; left: number } | { k: 'paid'; n: number; pts: number } | { k: 'hurry' } | { k: 'over' };
export interface Input { x: number; z: number; act: boolean }
export type DoraState = 'idle' | 'run' | 'hold' | 'holdrun' | 'catch' | 'throw' | 'bonk' | 'hand' | 'cheer' | 'sad';
export type EnzoState = 'idle' | 'beckon' | 'receive' | 'worry' | 'cheer' | 'sad';
/** one clip per state, never shared: the clip names in public/art/durian/*.glb */
export const DORA_CLIPS: Record<DoraState, string> = { idle: 'idle', run: 'run', hold: 'hold', holdrun: 'holdrun', catch: 'ub-catch', throw: 'throw', bonk: 'bonk', hand: 'hand', cheer: 'ub-cheer', sad: 'sad' };
export const ENZO_CLIPS: Record<EnzoState, string> = { idle: 'idle', beckon: 'beckon', receive: 'receive', worry: 'worry', cheer: 'ub-cheer', sad: 'sad' };

export function rng(seed: number) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export interface Opts { seed?: number; assist?: boolean; night?: number }

export class DurianGame {
  readonly night: Night; readonly assist: boolean; readonly seed: number;
  t = 0; score = 0; over = false;
  x = -2; z = 0.6; vx = 0; vz = 0; face = 0;
  /** the pile on her head, bottom first; true is a golden one */
  pile: boolean[] = [];
  drops: Drop[] = []; boars: Boar[] = []; macs: Macaque[] = []; shots: Shot[] = [];
  stun = 0; safe = 0; catchT = -99; throwT = -99; fullT = -999;
  /** handing the pile over: how many points' worth went up, and ticks to the next */
  giving: { n: number; wait: number } | null = null;
  stats = { caught: 0, splat: 0, best: 0, trips: 0, thrown: 0, hits: 0, stolen: 0, bonks: 0, gold: 0 };
  events: Ev[] = []; dora: DoraState = 'idle'; doraT = 0; enzo: EnzoState = 'idle'; enzoT = 0;
  private rnd: () => number; private ids = 1; private next: Record<'durian' | 'gold' | 'coconut' | 'macaque' | 'boar', number>; private paidT = -999; private lossT = -999;
  constructor(o: Opts = {}) {
    this.seed = o.seed ?? 1; this.assist = o.assist ?? true; this.night = NIGHTS[clamp(o.night ?? 0, 0, NIGHTS.length - 1)]; this.rnd = rng(this.seed * 7919 + this.night.id * 131);
    const n = this.night, at = (s: number, first: number) => (s ? Math.round(first * TPS) : Infinity);
    // the first durian drops beside her at once; the night's new thing comes early, so its card is still fresh
    this.next = { durian: 20, gold: at(n.gold, 5), coconut: at(n.coconut, 4), macaque: at(n.macaque, 6), boar: at(n.boar, 5) };
  }
  get secondsLeft() { return Math.max(0, Math.ceil(this.night.secs - this.t / TPS)); }
  get weight() { return this.pile.reduce((s, g) => s + (g ? 3 : 1), 0); }
  get stars() { return this.night.stars.filter((s) => this.score >= s).length; }
  get atLorry() { return Math.hypot(this.x - LORRY.x, this.z - LORRY.z) < LORRY.r; }
  get landR() { return this.assist ? CATCH_R.assist : CATCH_R.strict; }
  private emit(e: Ev) { this.events.push(e); }
  private setD(s: DoraState) { if (s !== this.dora) { this.dora = s; this.doraT = this.t; } }
  private setE(s: EnzoState) { if (s !== this.enzo) { this.enzo = s; this.enzoT = this.t; } }
  /** what Space would hit now */
  target(): { at: 'boar' | 'macaque'; id: number; x: number; z: number } | null {
    let best: { at: 'boar' | 'macaque'; id: number; x: number; z: number } | null = null, bd = THROW_RANGE;
    const taken = (at: string, id: number) => this.shots.some((s) => s.at === at && s.to === id);
    for (const m of this.macs) { const d = Math.hypot(m.x - this.x, m.z - this.z); if ((m.state === 'chase' || m.state === 'peek') && d < bd && !taken('macaque', m.id)) { bd = d; best = { at: 'macaque', id: m.id, x: m.x, z: m.z }; } }
    for (const b of this.boars) { const d = Math.hypot(b.x - this.x, b.z - this.z); if (b.state === 'charge' && d < bd && !taken('boar', b.id)) { bd = d; best = { at: 'boar', id: b.id, x: b.x, z: b.z }; } }
    return best;
  }
  step(i: Input): Ev[] {
    this.events = []; this.t++;
    if (this.over) { this.pose(0); return this.events; }
    const left = this.night.secs * TPS - this.t;
    if (left === 10 * TPS) this.emit({ k: 'hurry' });
    if (left <= 0) {
      // whatever is already being handed over still counts
      if (this.giving) { while (this.pile.length) this.give(); this.pay(); }
      this.over = true; this.emit({ k: 'over' }); this.pose(0); return this.events;
    }
    this.spawn(left);
    this.move(i);
    this.fall(); this.runBoars(); this.runMacs(); this.fly();
    if (i.act) this.throwTop();
    this.hand();
    if (this.stun > 0) this.stun--; if (this.safe > 0) this.safe--;
    this.pose(Math.hypot(this.vx, this.vz));
    return this.events;
  }
  private move(i: Input) {
    // she stands still while the pile goes up (a second at most), so a tall one is never paid in two halves
    const busy = this.stun > 0 || this.giving !== null; let dx = busy ? 0 : clamp(i.x, -1, 1), dz = busy ? 0 : clamp(i.z, -1, 1);
    const l = Math.hypot(dx, dz); if (l > 1) { dx /= l; dz /= l; }
    const v = SPEED - SLOW_EACH * this.pile.length;
    this.vx = dx * v; this.vz = dz * v;
    this.x = clamp(this.x + this.vx * DT, -HALF_X, HALF_X); this.z = clamp(this.z + this.vz * DT, -HALF_Z, HALF_Z);
    // the lorry is solid
    const bx = LORRY.x - 1.1, bz = LORRY.z - 1.0; if (this.x < bx + 0.9 && this.z < bz + 1.0) { if (bx + 0.9 - this.x < bz + 1.0 - this.z) this.x = bx + 0.9; else this.z = bz + 1.0; }
    if (l > 0.1) this.face = Math.atan2(dx, dz);
  }
  private spawn(left: number) {
    const n = this.night, warn = this.assist ? WARN.assist : WARN.strict;
    if (left < warn + 30) return;
    const jit = (s: number) => Math.round(s * TPS * (0.8 + this.rnd() * 0.4));
    if (this.t >= this.next.durian) { this.drop('durian'); this.next.durian = this.t + jit(n.every); }
    if (this.t >= this.next.gold) { this.drop('gold'); this.next.gold = this.t + jit(n.gold); }
    if (this.t >= this.next.coconut) { this.drop('coconut'); this.next.coconut = this.t + jit(n.coconut); }
    if (this.t >= this.next.macaque) { const s = this.rnd() < 0.5 ? -1 : 1; this.macs.push({ id: this.ids++, x: s * (HALF_X + 0.6) , z: s < 0 ? 2.4 + this.rnd() * 1.8 : -3 + this.rnd() * 6.5, state: 'peek', t: 0, loot: false, face: -s }); this.emit({ k: 'macaque' }); this.next.macaque = this.t + jit(n.macaque); }
    if (this.t >= this.next.boar) {
      // a lane through where she is, but never across the lorry's ring: loading is safe from boars
      const z = clamp(this.z + (this.rnd() - 0.5) * 1.6, LORRY.z + LORRY.r + BOAR_R + 0.1, HALF_Z - 0.4), dir = this.rnd() < 0.5 ? 1 : -1;
      this.boars.push({ id: this.ids++, z, dir, x: -dir * (HALF_X + 2.2), warn: this.assist ? BOAR_WARN : 60, state: 'warn', t: 0 }); this.emit({ k: 'boar' }); this.next.boar = this.t + jit(n.boar);
    }
  }
  private drop(kind: Kind) {
    const first = this.t < 60; let x = 0, z = 0;
    for (let k = 0; k < 14; k++) {
      x = first ? 0.6 : -HALF_X + 0.9 + this.rnd() * (2 * HALF_X - 1.8); z = first ? 0.6 : -HALF_Z + 0.7 + this.rnd() * (2 * HALF_Z - 1.4);
      if (!first && kind !== 'coconut' && Math.hypot(x - this.x, z - this.z) > 7.5) continue; // always one she can reach
      if (Math.hypot(x - LORRY.x, z - LORRY.z) < 2.9 || (x < LORRY.x && z < LORRY.z + 1)) continue;
      if (this.drops.every((d) => Math.hypot(d.x - x, d.z - z) > 2.1)) break;
    }
    if (Math.hypot(x - LORRY.x, z - LORRY.z) < 2.6) return;
    this.drops.push({ id: this.ids++, kind, x, z, t: 0, warn: this.assist ? WARN.assist : WARN.strict }); this.emit({ k: 'shadow', kind });
  }
  private fall() {
    for (const d of this.drops) {
      d.t++; if (d.t < d.warn) continue;
      const near = Math.hypot(d.x - this.x, d.z - this.z);
      if (d.kind === 'coconut') { if (near < COCO_R && !this.safe) this.bonk('coconut'); else this.emit({ k: 'splat', x: d.x, z: d.z, kind: d.kind }); continue; }
      if (near < this.landR && this.stun <= 0 && !this.giving) {
        if (this.pile.length >= MAX_PILE) { this.fullT = this.t; this.emit({ k: 'full' }); this.emit({ k: 'splat', x: d.x, z: d.z, kind: d.kind }); continue; }
        this.pile.push(d.kind === 'gold'); this.catchT = this.t; this.stats.caught++; if (d.kind === 'gold') this.stats.gold++;
        this.stats.best = Math.max(this.stats.best, this.pile.length); this.emit({ k: 'catch', n: this.pile.length, gold: d.kind === 'gold' });
      } else { this.stats.splat++; this.emit({ k: 'splat', x: d.x, z: d.z, kind: d.kind }); }
    }
    this.drops = this.drops.filter((d) => d.t < d.warn);
  }
  private bonk(by: 'boar' | 'coconut') {
    // a coconut knocks off the top three; a boar scatters the lot
    const lost = by === 'boar' ? this.pile.length : Math.min(3, this.pile.length);
    this.pile.length -= lost; if (this.giving) this.pay(); this.stun = STUN_T; this.safe = STUN_T + SAFE_T; this.stats.bonks++; this.lossT = this.t; this.emit({ k: 'bonk', by, lost });
  }
  private runBoars() {
    for (const b of this.boars) {
      b.t++;
      if (b.state === 'warn') { if (b.t >= b.warn) { b.state = 'charge'; b.t = 0; } }
      else if (b.state === 'charge') {
        b.x += b.dir * 9.5 * DT;
        if (!this.safe && Math.abs(b.x - this.x) < BOAR_R + 0.2 && Math.abs(b.z - this.z) < BOAR_R) this.bonk('boar');
        if (Math.abs(b.x) > HALF_X + 2.6 && b.t > 30) b.state = 'gone';
      } else if (b.state === 'dizzy' && b.t > 100) b.state = 'gone';
    }
    this.boars = this.boars.filter((b) => b.state !== 'gone');
  }
  private runMacs() {
    for (const m of this.macs) {
      m.t++;
      if (m.state === 'peek') { if (m.t > (this.assist ? 70 : 45)) { m.state = 'chase'; m.t = 0; } }
      else if (m.state === 'chase') {
        const dx = this.x - m.x, dz = this.z - m.z, d = Math.hypot(dx, dz) || 1, v = this.assist ? 3.3 : 4.1; m.x += dx / d * v * DT; m.z += dz / d * v * DT; m.face = Math.atan2(dx, dz);
        if (d < MAC_R && !this.safe) { if (this.pile.length) { this.pile.pop(); m.loot = true; this.stats.stolen++; this.lossT = this.t; this.safe = 40; this.emit({ k: 'steal' }); } m.state = 'flee'; m.t = 0; }
        else if (m.t > 9 * TPS) { m.state = 'flee'; m.t = 0; }
      } else if (m.state === 'flee') { const s = m.x >= 0 ? 1 : -1; m.x += s * 6 * DT; m.face = s * Math.PI / 2; if (Math.abs(m.x) > HALF_X + 1.6) m.state = 'gone'; }
      else if (m.state === 'dizzy' && m.t > 80) { m.state = 'flee'; m.t = 0; }
    }
    this.macs = this.macs.filter((m) => m.state !== 'gone');
  }
  private throwTop() {
    if (this.stun > 0 || this.giving) return;
    if (!this.pile.length) { this.emit({ k: 'empty' }); return; }
    const g = this.target(); if (!g) { this.emit({ k: 'notarget' }); return; }
    const w = this.weight, gold = this.pile.pop()!, pts = HIT + payFor(w) - payFor(this.weight); this.giving = null; this.stats.thrown++; this.throwT = this.t; this.face = Math.atan2(g.x - this.x, g.z - this.z);
    this.shots.push({ id: this.ids++, x0: this.x, z0: this.z, t: 0, at: g.at, to: g.id, gold, pts }); this.emit({ k: 'throw' });
  }
  private fly() {
    for (const s of this.shots) {
      if (++s.t < THROW_T) continue;
      const o = s.at === 'boar' ? this.boars.find((b) => b.id === s.to) : this.macs.find((m) => m.id === s.to);
      if (o && o.state !== 'dizzy') { o.state = 'dizzy'; o.t = 0; this.stats.hits++; this.score += s.pts; this.emit({ k: 'hit', at: s.at, x: o.x, z: o.z, pts: s.pts }); }
    }
    this.shots = this.shots.filter((s) => s.t < THROW_T);
  }
  private give() { const gold = this.pile.pop(); this.giving!.n += gold ? 3 : 1; this.emit({ k: 'hand', n: this.giving!.n, left: this.pile.length }); }
  private pay() { const g = this.giving!; const pts = payFor(g.n); this.giving = null; if (!g.n) return; this.score += pts; this.stats.trips++; this.paidT = this.t; this.emit({ k: 'paid', n: g.n, pts }); }
  private hand() {
    if (this.atLorry && this.stun <= 0 && this.pile.length && !this.giving) this.giving = { n: 0, wait: 0 };
    const g = this.giving; if (!g) return;
    if (!this.pile.length) { this.pay(); return; }
    if (--g.wait <= 0) { g.wait = HAND_EVERY; this.give(); if (!this.pile.length) this.pay(); }
  }
  private pose(v: number) {
    const held = this.pile.length > 0, t = this.t;
    if (this.over) { this.setD(this.stars ? 'cheer' : 'sad'); this.setE(this.stars ? 'cheer' : 'sad'); return; }
    this.setD(this.stun > 0 ? 'bonk' : t - this.throwT < 22 ? 'throw' : this.giving ? 'hand' : t - this.catchT < 12 ? 'catch' : v > 0.2 ? (held ? 'holdrun' : 'run') : held ? 'hold' : 'idle');
    this.setE(this.giving ? 'receive' : t - this.paidT < 80 && this.paidT >= this.lossT ? 'cheer' : t - this.lossT < 80 ? 'worry' : held && this.pile.length >= 4 ? 'beckon' : 'idle');
  }
}

// ---------------------------------------------------------------- the save
export interface Save { v: 1; open: number; night: number; best: { score: number; stars: number }[]; muted: boolean; assist: boolean }
export const freshSave = (): Save => ({ v: 1, open: 1, night: 0, best: NIGHTS.map(() => ({ score: 0, stars: 0 })), muted: false, assist: true });
export function parseSave(raw: string | null): Save {
  const f = freshSave(); let s: Partial<Save> | null = null; try { s = JSON.parse(raw ?? ''); } catch { /* a bad save */ }
  if (!s || s.v !== 1) return f;
  f.open = clamp(Math.round(Number(s.open)) || 1, 1, NIGHTS.length); f.night = clamp(Math.round(Number(s.night)) || 0, 0, f.open - 1); f.muted = !!s.muted; f.assist = s.assist !== false;
  f.best = f.best.map((_, i) => ({ score: Math.max(0, Number(s!.best?.[i]?.score) || 0), stars: clamp(Number(s!.best?.[i]?.stars) || 0, 0, 3) }));
  return f;
}
export function record(s: Save, g: DurianGame): { save: Save; best: boolean; opened: boolean } {
  const i = g.night.id, b = s.best[i], best = g.score > b.score, opened = g.stars > 0 && i + 1 < NIGHTS.length && s.open < i + 2;
  return { save: { ...s, open: opened ? i + 2 : s.open, best: s.best.map((x, k) => (k === i ? { score: Math.max(x.score, g.score), stars: Math.max(x.stars, g.stars) } : x)) }, best, opened };
}
