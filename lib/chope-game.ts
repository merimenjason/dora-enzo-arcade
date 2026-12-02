// Chope! rules. A hawker centre floor of tables; each turn Dora drops one tissue packet on one empty seat, then whoever is
// next in the queue walks in and takes the seat their habit says. Deterministic and DOM-free: `resolve` is the only thing
// that moves the game on, and the preview, the real turn, the solver, the hint and the bots all call it.
export type Kind = 'otter' | 'lizard' | 'pangolin' | 'myna' | 'rooster';
export type Role = 'dora' | 'enzo' | 'ama' | 'gong' | 'kid' | 'civet' | 'civet2';
export type NeedKind = 'together' | 'pair' | 'fan' | 'dry' | 'face' | 'bag' | 'quiet';
export interface Table { x: number; y: number; n: 2 | 3 | 4; robot?: boolean }
export interface Level {
  id: number; name: string; centre: number; isNew: string;
  tables: Table[]; doors: [number, number][]; fan: [number, number][]; drains: [number, number][];
  wobbly: number[]; early: [Kind, number][];
  queue: { k: Kind; d: number }[]; per: number;
  group: Role[]; needs: NeedKind[];
  /** the stool by the bowl of ice kacang: seat someone there for a star */
  treat: number;
  /** the fewest packets that can seat everyone: a star for doing it in that many */
  par: number;
  /** a line of packets that earns three stars */
  best: number[];
}
export interface Seat { id: number; table: number; side: 0 | 1; row: number; x: number; y: number; opp: number; near: number[]; wobbly: boolean; robot: boolean }
export const KINDS: Kind[] = ['otter', 'lizard', 'pangolin', 'myna', 'rooster'];
export const SEAT_DX = 106, SEAT_DY = 135, BREEZE = 185, SMELL = 130;
/** seat codes: 0 empty, 1 packet, 2 and 3 packet the robot takes in 1 or 2 turns, 10+kind a stranger, 21 and 22 a rooster with 1 or 2 turns left */
export const isPacket = (c: number) => c >= 1 && c <= 3;
export const isStranger = (c: number) => c >= 10;
export const kindOf = (c: number): Kind => (c >= 20 ? 'rooster' : KINDS[c - 10]);
export interface State { turn: number; occ: number[] }
export interface Arrival { kind: Kind; seat: number; from: number; n: number }
export interface Step { state: State; seat: number; arrivals: Arrival[]; cleared: number[]; left: number[]; over: '' | 'won' | 'lost'; stars: number; spare: number; check: Check }
/** `ok`: this is so right now. `lock`: and it can no longer come undone, so the list may tick it. */
export interface NeedState { kind: NeedKind; ok: boolean; have: number; want: number; lock: boolean }
export interface Check { needs: NeedState[]; all: boolean; seats: { role: Role; seat: number }[] }

const seatCache = new WeakMap<Level, Seat[]>();
export function seatsOf(l: Level): Seat[] {
  let s = seatCache.get(l);
  if (s) return s;
  s = [];
  l.tables.forEach((t, ti) => {
    const base = s!.length;
    for (let row = 0; row < t.n; row++) for (const side of [0, 1] as const) {
      const id = base + row * 2 + side, near = [base + row * 2 + (1 - side)];
      if (row > 0) near.push(id - 2);
      if (row < t.n - 1) near.push(id + 2);
      s!.push({ id, table: ti, side, row, x: t.x + (side ? SEAT_DX : -SEAT_DX), y: Math.round(t.y + (row - (t.n - 1) / 2) * SEAT_DY), opp: near[0], near, wobbly: l.wobbly.includes(id), robot: !!t.robot });
    }
  });
  seatCache.set(l, s);
  return s;
}
const d2 = (s: Seat, p: [number, number]) => (s.x - p[0]) ** 2 + (s.y - p[1]) ** 2;
export const turnsOf = (l: Level) => Math.ceil(l.queue.length / l.per);
export const fanAt = (l: Level, turn: number): [number, number] | null => (l.fan.length ? l.fan[turn % l.fan.length] : null);
export const breezy = (l: Level, seat: Seat, turn: number) => { const f = fanAt(l, turn); return !!f && d2(seat, f) <= BREEZE * BREEZE; };
export const smelly = (l: Level, seat: Seat) => l.drains.some((d) => d2(seat, d) <= SMELL * SMELL);
export function start(l: Level): State { const occ = seatsOf(l).map(() => 0); for (const [k, s] of l.early) occ[s] = k === 'rooster' ? 22 : 10 + KINDS.indexOf(k); return { turn: 0, occ }; }
export const canDrop = (l: Level, s: State, seat: number) => s.turn < turnsOf(l) && s.occ[seat] === 0;

/** the seat a stranger takes now, or -1 when every stool is gone. Where two seats suit them equally they take the one nearer their door (no stage has a tie beyond that). */
export function choose(l: Level, occ: number[], q: { k: Kind; d: number }, turn: number): number {
  const seats = seatsOf(l), door = l.doors[q.d], fan = fanAt(l, turn);
  let best = -1, b0 = 0, b1 = 0;
  for (const s of seats) {
    if (occ[s.id] !== 0 || s.wobbly) continue;
    const near = d2(s, door);
    let a = 0;
    if (q.k === 'lizard') a = fan ? d2(s, fan) : 0;
    else if (q.k === 'pangolin') a = isStranger(occ[s.opp]) ? 0 : 1;
    else if (q.k === 'myna') { for (const o of seats) if (o.table === s.table && isStranger(occ[o.id])) a--; }
    if (best < 0 || a < b0 || (a === b0 && near < b1)) { best = s.id; b0 = a; b1 = near; }
  }
  return best;
}

/** true when the stranger's own wish leaves two or more stools equal and the door decides between them */
export function tied(l: Level, occ: number[], q: { k: Kind; d: number }, turn: number): boolean {
  if (q.k === 'otter' || q.k === 'rooster') return false;
  const seats = seatsOf(l), fan = fanAt(l, turn), a = (s: Seat) => q.k === 'lizard' ? (fan ? d2(s, fan) : 0) : q.k === 'pangolin' ? (isStranger(occ[s.opp]) ? 0 : 1) : -seats.filter((o) => o.table === s.table && isStranger(occ[o.id])).length;
  const v = seats.filter((s) => occ[s.id] === 0 && !s.wobbly).map(a); if (v.length < 2) return false; const m = Math.min(...v); return v.filter((x) => x === m).length > 1;
}
/** how a stranger weighs the free stools, best first: `d` is the straight line from the door (from the fan for the lizard). `fits`
 *  says whether the stool is what they are after (the pangolin: someone across; the myna: the fullest table). */
export function rank(l: Level, occ: number[], q: { k: Kind; d: number }, turn: number): { seat: number; d: number; fits: boolean }[] {
  const o = occ.slice(), out: { seat: number; d: number; fits: boolean }[] = [], seats = seatsOf(l), fan = fanAt(l, turn), from = q.k === 'lizard' && fan ? fan : l.doors[q.d];
  const crowd = (i: number) => seats.filter((z) => z.table === seats[i].table && isStranger(occ[z.id])).length; let most = -1;
  for (;;) { const s = choose(l, o, q, turn); if (s < 0) break; o[s] = 1; if (most < 0) most = crowd(s); out.push({ seat: s, d: Math.round(Math.sqrt(d2(seats[s], from)) / 10), fits: q.k === 'pangolin' ? isStranger(occ[seats[s].opp]) : q.k === 'myna' ? crowd(s) === most : true }); if (out.length > 2) break; }
  return out;
}

const roleOf = (r: Role) => (r === 'civet2' ? 'civet' : r);
const connected = (seats: Seat[], set: number[]) => { const got = [set[0]]; for (let i = 0; i < got.length; i++) for (const n of seats[got[i]].near) if (set.includes(n) && !got.includes(n)) got.push(n); return got.length === set.length; };
function cluster(seats: Seat[], ok: (i: number) => boolean): number[] { const seen = new Set<number>(), out: number[] = []; for (const s of seats) { if (seen.has(s.id) || !ok(s.id)) continue; const got = [s.id]; seen.add(s.id); for (let i = 0; i < got.length; i++) for (const n of seats[got[i]].near) if (!seen.has(n) && ok(n)) { seen.add(n); got.push(n); } out.push(got.length); } return out; }
function combos(a: number[], k: number): number[][] { if (k === 0) return [[]]; const out: number[][] = []; for (let i = 0; i <= a.length - k; i++) for (const r of combos(a.slice(i + 1), k - 1)) out.push([a[i], ...r]); return out; }
export const groupA = (l: Level) => l.group.filter((r) => roleOf(r) !== 'civet');
export const groupB = (l: Level) => l.group.filter((r) => roleOf(r) === 'civet');

/** Who would sit on which packet, and which needs that meets. The family only counts packets touching each other at one table: as
 *  many of them as can sit are sat the way that ticks most, and a need is ticked only for someone who really has a seat. */
export function check(l: Level, st: State, keep?: Map<number, Role>): Check {
  const seats = seatsOf(l), { occ, turn } = st, packs = seats.filter((s) => isPacket(occ[s.id])).map((s) => s.id), A = groupA(l), B = groupB(l);
  const loud = (i: number) => seats[i].near.some((n) => isStranger(occ[n])), kids = A.filter((r) => roleOf(r) === 'kid'), big = Math.max(0, ...cluster(seats, (i) => isPacket(occ[i])));
  const specials = A.filter((r) => r !== 'dora' && r !== 'enzo'), plain = A.filter((r) => r === 'dora' || r === 'enzo');
  let best: { score: number; needs: NeedState[]; seats: { role: Role; seat: number }[] } | null = null;
  for (let m = Math.min(big, A.length); m >= 0 && !best; m--) for (const setA of combos(packs, m)) {
    if (m && !connected(seats, setA)) continue;
    const rest = packs.filter((p) => !setA.includes(p)), twos = B.length ? combos(rest, 2).filter((b) => connected(seats, b) && !b.some((i) => seats[i].wobbly)) : [], ones = rest.filter((i) => !seats[i].wobbly).map((i) => [i]), setsB = twos.length ? twos : B.length && m === A.length && ones.length ? ones : [[]];
    for (const setB of setsB) {
      const used = [...setA, ...setB];
      const done = (at: Partial<Record<Role, number>>, left: number[]) => {
        if (left.length > plain.length || left.some((i) => seats[i].wobbly)) return;
        const full = m === A.length, ama = at.ama, still = used.every((i) => occ[i] === 1), needs = l.needs.map((kind): NeedState => { const n = judge(kind); return { ...n, lock: n.ok && full && still && kind !== 'quiet' && !(kind === 'fan' && l.fan.length > 1) }; });
        function judge(kind: NeedKind): Omit<NeedState, 'lock'> {
          if (kind === 'together') return { kind, ok: full, have: m, want: A.length };
          if (kind === 'pair') return { kind, ok: setB.length === B.length, have: setB.length, want: B.length };
          if (kind === 'dry') { const who = kids.length ? kids.map((r) => at[r]) : setA, have = who.filter((i) => i !== undefined && !smelly(l, seats[i])).length, want = kids.length || A.length; return { kind, ok: have >= want, have, want }; }
          const ok = kind === 'fan' ? ama !== undefined && breezy(l, seats[ama], turn) : kind === 'face' ? ama !== undefined && seats[ama].opp === at.gong
            : kind === 'bag' ? full && packs.some((p) => !used.includes(p) && seats[p].near.some((n) => setA.includes(n))) : full && used.every((i) => !loud(i));
          return { kind, ok, have: ok ? 1 : 0, want: 1 };
        }
        const score = needs.reduce((s, n) => s + (n.ok ? 20 : 0) + n.have, 0) + (used.includes(l.treat) ? 0.5 : 0) + (keep ? [...keep].filter(([i, r]) => (at[r] ?? (r === plain[0] ? left[0] : r === plain[1] ? left[1] : -1)) === i).length * 0.01 : 0);
        if (!best || score > best.score) best = { score, needs, seats: [...(Object.entries(at) as [Role, number][]).map(([role, seat]) => ({ role, seat })), ...left.map((seat, i) => ({ role: plain[i], seat })), ...setB.map((seat, i) => ({ role: B[i], seat }))] };
      };
      const place = (k: number, left: number[], at: Partial<Record<Role, number>>) => {
        if (k === specials.length) { done(at, left); return; }
        for (const i of left) if (!seats[i].wobbly || roleOf(specials[k]) === 'kid') place(k + 1, left.filter((x) => x !== i), { ...at, [specials[k]]: i });
        if (left.length < specials.length - k + plain.length) place(k + 1, left, at);
      };
      place(0, setA, {});
    }
  }
  const b = best as { needs: NeedState[]; seats: { role: Role; seat: number }[] } | null;
  const all = !!b && b.needs.every((n) => n.ok);
  return { needs: (b?.needs ?? l.needs.map((kind) => ({ kind, ok: false, have: 0, want: 1, lock: false }))).map((n) => ({ ...n, lock: n.lock || all })), all, seats: b?.seats ?? [] };
}

/** The faces shown on the packets while the group is not complete. A face once given to a packet stays on it: nobody swaps from
 *  move to move. Ah Ma, Ah Gong and the kid are only shown on a stool that suits them; a packet may wait without a face. */
export function faces(l: Level, states: State[]): { role: Role; seat: number }[] {
  const seats = seatsOf(l); let at = new Map<number, Role>();
  for (const st of states) {
    const c = check(l, st, at); if (c.all) return c.seats;
    const set = c.seats.filter((q) => roleOf(q.role) !== 'civet').map((q) => q.seat), keep = new Map([...at].filter(([i]) => set.includes(i) && isPacket(st.occ[i])));
    for (const i of set.filter((q) => !keep.has(q)).sort((a, b) => a - b)) {
      const got = [...keep.values()], ama = [...keep].find(([, r]) => r === 'ama')?.[0], suits = (r: Role): number => got.includes(r) ? 0
        : r === 'ama' && l.needs.includes('fan') ? (l.fan.length === 1 && breezy(l, seats[i], st.turn) ? 3 : 0)
        : r === 'gong' && l.needs.includes('face') ? (ama !== undefined && seats[i].opp === ama ? 4 : 0)
        : r === 'kid' ? (seats[i].wobbly ? 4 : !l.wobbly.length && l.needs.includes('dry') && !smelly(l, seats[i]) ? 1 : 0)
        : seats[i].wobbly || (r !== 'gong' && l.needs.includes('fan') && (l.fan.length > 1 || breezy(l, seats[i], st.turn))) || (l.needs.includes('face') && r !== 'gong' && seats[i].near.some((n) => keep.get(n) === 'ama')) ? 0 : r === 'dora' || r === 'enzo' ? 2 : 1;
      const best = groupA(l).map((r) => ({ r, v: suits(r) })).sort((a, b) => b.v - a.v)[0]; if (best.v) keep.set(i, best.r);
    }
    at = keep;
  }
  return [...at].map(([seat, role]) => ({ seat, role }));
}

/** one whole turn: the packet, the arrivals, the leavers, the robot, the fan, and whether Enzo can sit everyone down */
export function resolve(l: Level, st: State, seat: number, fast = false): Step {
  const seats = seatsOf(l), occ = st.occ.slice(), N = turnsOf(l), arrivals: Arrival[] = [], cleared: number[] = [], left: number[] = [];
  const old = st.occ;
  occ[seat] = seats[seat].robot ? 3 : 1;
  for (let i = st.turn * l.per; i < Math.min(l.queue.length, (st.turn + 1) * l.per); i++) {
    const q = l.queue[i], s = choose(l, occ, q, st.turn);
    if (s >= 0) occ[s] = q.k === 'rooster' ? 22 : 10 + KINDS.indexOf(q.k);
    arrivals.push({ kind: q.k, seat: s, from: q.d, n: i });
  }
  for (const s of seats) {
    const c = old[s.id];
    if (c === 22) occ[s.id] = 21; else if (c === 21) { occ[s.id] = 0; left.push(s.id); } else if (c === 3) occ[s.id] = 2;
  }
  const state = { turn: st.turn + 1, occ }, spare = N - state.turn;
  let c = fast && !roomy(l, state) ? null : check(l, state);
  let won = !!c?.all; // the robot comes round last: a packet that finishes the lunch beats it
  if (!won) { for (const s of seats) if (old[s.id] === 2) { occ[s.id] = 0; cleared.push(s.id); } if (cleared.length) { c = fast && !roomy(l, state) ? null : check(l, state); won = !!c?.all; } }
  const over = won ? 'won' : state.turn >= N || !state.occ.some((_, i) => canDrop(l, state, i)) ? 'lost' : '';
  return { state, seat, arrivals, cleared, left, over, spare, stars: won ? starsFor(l, c!, state.turn) : 0, check: c ?? { needs: [], all: false, seats: [] } };
}
/** one star for seating everyone, one for doing it in the fewest packets, one for a seat by the ice kacang */
export const atTreat = (l: Level, c: Check) => c.seats.some((q) => q.seat === l.treat);
export const starsFor = (l: Level, c: Check, packets: number) => 1 + (packets <= l.par ? 1 : 0) + (atTreat(l, c) ? 1 : 0);
/** quick test: enough packets, touching, for the family */
function roomy(l: Level, s: State) { let n = 0; for (const c of s.occ) if (isPacket(c)) n++; return n >= l.group.length && cluster(seatsOf(l), (i) => isPacket(s.occ[i])).some((k) => k >= groupA(l).length); }

/** what will happen if a packet goes on `seat`, all the way down the queue with no more packets after it: the numbered tags on the floor */
export function forecast(l: Level, st: State, seat: number | null): { step: Step | null; later: Arrival[] } {
  const N = turnsOf(l);
  let s = st, step: Step | null = null;
  if (seat !== null && canDrop(l, st, seat)) { step = resolve(l, st, seat); s = step.state; }
  const later: Arrival[] = [], occ = s.occ.slice();
  if (!(step && step.over)) for (let t = s.turn; t < N; t++) {
    const was = occ.slice();
    for (let i = t * l.per; i < Math.min(l.queue.length, (t + 1) * l.per); i++) { const q = l.queue[i], c = choose(l, occ, q, t); if (c >= 0) occ[c] = q.k === 'rooster' ? 22 : 10 + KINDS.indexOf(q.k); later.push({ kind: q.k, seat: c, from: q.d, n: i }); }
    was.forEach((c, i) => { if (c === 22) occ[i] = 21; else if (c === 21) occ[i] = 0; else if (c === 3) occ[i] = 2; else if (c === 2) occ[i] = 0; });
  }
  return { step, later };
}

/** could this position still hold the family? a cheap upper bound for the solver */
export function hopeless(l: Level, s: State, spare: number) {
  const seats = seatsOf(l), r = turnsOf(l) - s.turn - spare; let have = 0;
  for (const c of s.occ) if (c === 1 || c === 3 || c === 2) have++;
  if (have + r < l.group.length || r < 0) return true;
  const A = groupA(l).length, can = (i: number) => s.occ[i] < 10 || s.occ[i] >= 20;
  const seen = new Set<number>();
  for (const x of seats) {
    if (seen.has(x.id) || !can(x.id)) continue;
    const got = [x.id]; seen.add(x.id); let p = 0;
    for (let i = 0; i < got.length; i++) { if (isPacket(s.occ[got[i]])) p++; for (const n of seats[got[i]].near) if (!seen.has(n) && can(n)) { seen.add(n); got.push(n); } }
    if (got.length >= A && p + r >= A) return false;
  }
  return true;
}
/** Looks for a line of seats that earns at least `stars` from here. Exhaustive, so null means there is none. It stops to breathe
 *  every few positions, so the page can search a little each frame. */
export function* search(l: Level, st: State, stars = 1): Generator<void, number[] | null> {
  const dead = new Set<string>(), seats = seatsOf(l), spare = stars > 2 ? turnsOf(l) - l.par : 0; let nodes = 0;
  function* go(s: State): Generator<void, number[] | null> {
    if (++nodes % 8 === 0) yield;
    if (hopeless(l, s, spare)) return null;
    const key = s.turn + ':' + String.fromCharCode(...s.occ.map((c) => c + 40));
    if (dead.has(key)) return null;
    const busy = (i: number) => (seats[i].near.some((m) => isPacket(s.occ[m])) ? 0 : 1), order = seats.map((q) => q.id).filter((i) => s.occ[i] === 0).sort((a, b) => busy(a) - busy(b) || a - b), next: [number, Step][] = [];
    for (const i of order) { const r = resolve(l, s, i, true); if (r.over === 'won') { if (r.stars >= stars) return [i]; } else if (!r.over) next.push([i, r]); }
    for (const [i, r] of next) { const rest: number[] | null = yield* go(r.state); if (rest) return [i, ...rest]; }
    dead.add(key);
    return null;
  }
  return yield* go(st);
}
export function solve(l: Level, st: State, stars = 1, cap = Infinity): { line: number[] | null; nodes: number; capped: boolean } {
  const g = search(l, st, stars); let n = 0;
  for (;;) { const r = g.next(); if (r.done) return { line: r.value, nodes: n * 8, capped: false }; if (++n * 8 >= cap) return { line: null, nodes: n * 8, capped: true }; }
}
/** the next packet towards the most stars still possible, or null when this position is lost and the player must undo */
export function* hintSearch(l: Level, st: State): Generator<void, { seat: number; stars: number; line: number[] } | null> { for (const stars of [3, 2, 1]) { const line: number[] | null = yield* search(l, st, stars); if (line) return { seat: line[0], stars, line }; } return null; }
const run = <T>(g: Generator<void, T>): T => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
export const hint = (l: Level, st: State) => run(hintSearch(l, st));

// ---- play with undo ----
export class ChopeGame {
  history: Step[] = []; private base: State;
  constructor(public level: Level) { this.base = start(level); }
  get state(): State { return this.history.at(-1)?.state ?? this.base; }
  get over() { return this.history.at(-1)?.over ?? ''; }
  get left() { return turnsOf(this.level) - this.state.turn; }
  check(): Check { return check(this.level, this.state); }
  drop(seat: number): Step | null { if (this.over || !canDrop(this.level, this.state, seat)) return null; const s = resolve(this.level, this.state, seat); if (s.over === 'won') s.check = { ...s.check, seats: faces(this.level, [this.base, ...this.history.map((h) => h.state), s.state]) }; this.history.push(s); return s; }
  /** who is shown on the packets; `next` is the turn being looked at */
  faces(next?: State) { return faces(this.level, [this.base, ...this.history.map((h) => h.state), ...(next ? [next] : [])]); }
  /** why a seat can't be choped, in the player's words */
  why(seat: number): string { const c = this.state.occ[seat]; return this.over ? 'Enzo is here already' : isPacket(c) ? 'Already choped: your packet is there' : isStranger(c) ? `Taken: ${NAMES[kindOf(c)]} is eating there` : ''; }
  undo(): Step | null { return this.history.pop() ?? null; }
  restart() { this.history = []; }
  /** Enzo's advice: a seat, or how many packets to take back first. A generator: the page runs a slice of it each frame. */
  *hintSteps(): Generator<void, { seat: number; undo: number; stars: number; line: number[] }> { const past = [this.base, ...this.history.map((h) => h.state)], lost = !!this.over; for (let k = 0; k < past.length; k++) { if (k === 0 && lost) continue; const h: { seat: number; stars: number; line: number[] } | null = yield* hintSearch(this.level, past[past.length - 1 - k]); if (h) return { seat: h.seat, undo: k, stars: h.stars, line: h.line }; } return { seat: this.level.best[0], undo: this.history.length, stars: 3, line: this.level.best }; }
  hint() { return run(this.hintSteps()); }
}
export const NAMES: Record<Kind, string> = { otter: 'an office otter', lizard: 'a lizard uncle', pangolin: 'a pangolin auntie', myna: 'a school-kid myna', rooster: 'a rooster in a hurry' };
export const HABITS: Record<Kind, string> = { otter: 'sits nearest the door', lizard: 'sits nearest the fan', pangolin: 'sits straight across from a stranger', myna: 'sits at the table with most strangers', rooster: 'sits nearest the door, leaves in 2 turns' };
export const TITLES: Record<Kind, string> = { otter: 'Office otter', lizard: 'Lizard uncle', pangolin: 'Pangolin auntie', myna: 'School-kid myna', rooster: 'Rooster in a hurry' };

// ---- saves ----
export const SAVE_KEY = 'chope-v3';
export interface Save { v: 3; stars: number[]; muted: boolean; last: number; seen: string[] }
export const freshSave = (n: number): Save => ({ v: 3, stars: Array(n).fill(0), muted: false, last: 0, seen: [] });
export function parseSave(raw: string | null, n: number): Save {
  const f = freshSave(n);
  try { const p = JSON.parse(raw ?? ''); if (!p || p.v !== 3 || !Array.isArray(p.stars)) return f; for (let i = 0; i < n; i++) { const s = p.stars[i]; f.stars[i] = Number.isInteger(s) && s >= 0 && s <= 3 ? s : 0; } f.muted = p.muted === true; if (Array.isArray(p.seen)) f.seen = p.seen.filter((x: unknown) => typeof x === 'string').slice(0, 40); if (Number.isInteger(p.last) && p.last >= 0 && p.last < n && unlocked(f, p.last)) f.last = p.last; return f; } catch { return f; }
}
/** a stage opens when the one before has a star */
export const unlocked = (s: Save, i: number) => i === 0 || s.stars[i - 1] > 0;
export const record = (s: Save, i: number, stars: number): Save => ({ ...s, last: i, stars: s.stars.map((v, k) => (k === i ? Math.max(v, stars) : v)) });

export const rng = (seed: number) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
