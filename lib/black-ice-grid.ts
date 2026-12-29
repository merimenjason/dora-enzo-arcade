// Black Ice: the ice itself. A grid of 12.5 cm cells, no polygons: a cut is a line of CUT cells, and whatever a cut
// leaves unattached is a piece. The one rule: every time a line lands, the ice is relabelled, and of the parts each old
// piece fell into, the largest stays and the smaller ones break off. Loops that cross themselves, touch old holes, touch
// the shore or enclose one another all come out of that rule; there is no loop detection anywhere. No DOM, no randomness.

export const CELL = 0.125;
export const LAND = 0, ICE = 1, CUT = 2, WATER = 3, BRIDGE = 4, SLAB = 5, FLOE = 6;
/** FLOE is a loose piece afloat in its hole: floor to walk on, but no longer part of the lake */
/** m²: a smaller offcut is only crumbs (it joins the cut), a larger one is too big to tip and stays put */
export const CRUMB = 0.22, MAX_SLAB = 92;
/** a piece with no room in it for a disc of this radius is a sliver: it crumbles, and the line goes on */
export const SLIVER = 0.44;

/** which edges count: not the stroke's own last `skip` metres, only those within `cone` of (hx, hz), only water and shore when `hard` */
export interface Reach { stroke?: number; dist?: number; skip?: number; hx?: number; hz?: number; cone?: number; hard?: boolean }
export interface Field { w: number; h: number; d: Float32Array; x: number; z: number }
export interface Piece { cells: Int32Array; area: number; cx: number; cz: number }
export interface Resolved { pieces: Piece[]; tooBig: { area: number; x: number; z: number }[]; crumbs: number[] }

/** 8-connected cells from a to b, both included. Ice is 4-connected, so an 8-connected line always separates it. */
export function rasterLine(w: number, h: number, x0: number, z0: number, x1: number, z1: number, out: number[] = []) {
  let i = Math.floor(x0 / CELL), j = Math.floor(z0 / CELL); const i1 = Math.floor(x1 / CELL), j1 = Math.floor(z1 / CELL);
  const di = Math.abs(i1 - i), dj = -Math.abs(j1 - j), si = i < i1 ? 1 : -1, sj = j < j1 ? 1 : -1; let e = di + dj;
  for (;;) {
    if (i >= 0 && j >= 0 && i < w && j < h) out.push(j * w + i);
    if (i === i1 && j === j1) return out;
    const e2 = 2 * e; if (e2 >= dj) { e += dj; i += si; } if (e2 <= di) { e += di; j += sj; }
  }
}

export class IceGrid {
  w: number; h: number; n: number;
  st: Uint8Array;
  /** 1 where the water was open from the start (stage 3's lead) */
  lead: Uint8Array;
  label: Int32Array;
  /** which stroke cut the cell, and how far along it */
  stroke: Int32Array; dist: Float32Array;
  /** bumped whenever a cell's look changes */
  version = 0;
  startArea = 0;
  private next: Int32Array; private stack: Int32Array; private count = 0;
  private first: number[] = []; private size: number[] = []; private parent: number[] = [];

  constructor(public width: number, public depth: number, inside: (x: number, z: number) => boolean) {
    this.w = Math.round(width / CELL); this.h = Math.round(depth / CELL); this.n = this.w * this.h;
    this.st = new Uint8Array(this.n); this.lead = new Uint8Array(this.n); this.label = new Int32Array(this.n);
    this.stroke = new Int32Array(this.n); this.dist = new Float32Array(this.n); this.next = new Int32Array(this.n); this.uf = new Int32Array(this.n); this.stack = new Int32Array(this.n);
    for (let j = 1; j < this.h - 1; j++) for (let i = 1; i < this.w - 1; i++) if (inside((i + 0.5) * CELL, (j + 0.5) * CELL)) this.st[j * this.w + i] = ICE;
    this.settle();
  }
  /** take the ice as it stands as whole (after a stage has shaped it) */
  settle() { this.settleLabels(); this.startArea = this.area(); this.version++; }
  settleLabels() { this.relabel(); this.label.set(this.next); this.knit(); }
  // ---- what is joined to what, among everything that is not ice. A new crack can only set a piece free when both its ends
  // are already joined some other way, so this answers at once what would otherwise take a relabelling of the whole lake
  private uf: Int32Array;
  private root(c: number) { const u = this.uf; while (u[c] !== c) { u[c] = u[u[c]]; c = u[c]; } return c; }
  private tie(c: number) { const { w, st, uf } = this; for (const d of [1, -1, w, -w, w + 1, w - 1, 1 - w, -w - 1]) { const e = c + d; if (e >= 0 && e < this.n && st[e] !== ICE) { const a = this.root(c), b = this.root(e); if (a !== b) uf[a] = b; } } }
  private knit() { const { uf, st, n, w } = this; for (let c = 0; c < n; c++) uf[c] = c; for (let c = 0; c < n; c++) { if (st[c] === ICE) continue; for (const d of [1, w, w + 1, w - 1]) { const e = c + d; if (e < n && st[e] !== ICE) { const a = this.root(c), b = this.root(e); if (a !== b) uf[a] = b; } } } }
  joined(a: number, b: number) { return this.st[a] !== ICE && this.st[b] !== ICE && this.root(a) === this.root(b); }
  /** cuts near (x, z) close up again. Returns how many cells */
  heal(which: (c: number) => boolean) { let k = 0; for (let c = 0; c < this.n; c++) if (this.st[c] === CUT && which(c)) { this.st[c] = ICE; k++; } if (k) { this.settleLabels(); this.healed++; this.version++; } return k; }
  /** bumped whenever a line is wiped, so that the picture can wipe it too */
  healed = 0;
  area() { let a = 0; for (let c = 0; c < this.n; c++) if (this.st[c] === ICE || this.st[c] === CUT || this.st[c] === FLOE) a++; return a * CELL * CELL; }
  at(x: number, z: number) { const i = Math.floor(x / CELL), j = Math.floor(z / CELL); return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i; }
  state(x: number, z: number) { const c = this.at(x, z); return c < 0 ? LAND : this.st[c]; }
  floor(x: number, z: number) { const s = this.state(x, z); return s === ICE || s === CUT || s === BRIDGE || s === FLOE; }
  /** room to stand: the middle and a ring of radius r are all floor */
  can(x: number, z: number, r: number) {
    if (!this.floor(x, z)) return false;
    for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; if (!this.floor(x + Math.cos(a) * r, z + Math.sin(a) * r)) return false; }
    return true;
  }
  save() { return { st: this.st.slice(), label: this.label.slice(), stroke: this.stroke.slice(), dist: this.dist.slice() }; }
  load(s: ReturnType<IceGrid['save']>) { this.st.set(s.st); this.label.set(s.label); this.stroke.set(s.stroke); this.dist.set(s.dist); this.knit(); this.healed++; this.version++; }

  /** label the 4-connected ice */
  private relabel() {
    const { st, next, stack, w, n, label } = this; next.fill(0); this.count = 0; this.first.length = this.size.length = this.parent.length = 0;
    for (let s = 0; s < n; s++) {
      if (next[s] || st[s] !== ICE) continue;
      const id = ++this.count; let top = 0, size = 0; stack[top++] = s; next[s] = id;
      while (top) {
        const c = stack[--top]; size++;
        // the border cells are never ice, so the four neighbours always exist
        if (!next[c + 1] && st[c + 1] === ICE) { next[c + 1] = id; stack[top++] = c + 1; }
        if (!next[c - 1] && st[c - 1] === ICE) { next[c - 1] = id; stack[top++] = c - 1; }
        if (!next[c + w] && st[c + w] === ICE) { next[c + w] = id; stack[top++] = c + w; }
        if (!next[c - w] && st[c - w] === ICE) { next[c - w] = id; stack[top++] = c - w; }
      }
      this.first.push(s); this.size.push(size); this.parent.push(label[s]);
    }
  }
  /** the labels (index into size/first) that are the smaller part of the piece they came from */
  private loose() {
    const best = new Map<number, number>(); for (let k = 0; k < this.count; k++) { const b = best.get(this.parent[k]); if (b === undefined || this.size[k] > this.size[b]) best.set(this.parent[k], k); }
    const out: number[] = []; for (let k = 0; k < this.count; k++) if (best.get(this.parent[k]) !== k) out.push(k); return out;
  }
  /** cells no crack running by itself may ever cut loose: what the hut stands on */ keep: number[] = [];
  /** how many pieces worth dropping are loose; none, if what must be kept is on one of them */
  freed(min: number) { this.relabel(); let n = 0; for (const k of this.loose()) { if (this.keep.some((c) => this.next[c] === k + 1)) return 0; const a = this.size[k] * CELL * CELL; if (a >= min && a <= MAX_SLAB && !this.thin(k)) n++; } return n; }
  /** no room anywhere in piece k for a disc of SLIVER: too thin to stand on or to drop */
  private thin(k: number) { if (this.size[k] * CELL * CELL > 9) return false; const { w, next } = this, id = k + 1, r = Math.floor(SLIVER / CELL), rim = [[r, 0], [-r, 0], [0, r], [0, -r], [r - 1, r - 1], [r - 1, 1 - r], [1 - r, r - 1], [1 - r, 1 - r]].map(([a, b]) => b * w + a), seen = new Set([this.first[k]]), q = [this.first[k]]; while (q.length) { const c = q.pop()!; if (rim.every((d) => next[c + d] === id)) return false; for (const d of [1, -1, w, -w]) if (next[c + d] === id && !seen.has(c + d)) { seen.add(c + d); q.push(c + d); } } return true; }

  /** cut the given cells. Returns whether anything changed */
  cut(cells: number[], stroke: number, dist: number) {
    let hit = false; for (const c of cells) { if (this.st[c] !== ICE) continue; this.st[c] = CUT; this.stroke[c] = stroke; this.dist[c] = dist; this.tie(c); hit = true; }
    if (hit) this.version++; return hit;
  }
  /** the nearest edge the crack could run to: a cut, a hole or the shore, leaving out the line she has only just drawn */
  nearestEdge(x: number, z: number, r: number, o: Reach = {}) { return this.edges(x, z, r, o)[0] ?? null; }
  /** the nearest edge in each of twelve directions, nearest first: the first may be a line that leads nowhere */
  edges(x: number, z: number, r: number, o: Reach = {}) {
    const R = Math.ceil(r / CELL), ci = Math.floor(x / CELL), cj = Math.floor(z / CELL), best = new Array<number>(12).fill(-1), bd = new Array<number>(12).fill(r * r);
    for (let j = Math.max(0, cj - R); j <= Math.min(this.h - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(this.w - 1, ci + R); i++) {
      const c = j * this.w + i, s = this.st[c]; const line = s === CUT;
      if (!(line && !o.hard) && s !== WATER && s !== LAND && s !== FLOE) continue;
      if (line && this.stroke[c] === o.stroke && (o.dist ?? 0) - this.dist[c] < (o.skip ?? 0)) continue;
      const dx = (i + 0.5) * CELL - x, dz = (j + 0.5) * CELL - z, d = dx * dx + dz * dz, k = Math.min(11, Math.floor(((Math.atan2(dz, dx) + Math.PI) / (Math.PI * 2)) * 12)); if (d >= bd[k]) continue;
      if (o.cone !== undefined && d > 0.04 && dx * o.hx! + dz * o.hz! < o.cone * Math.sqrt(d)) continue;
      bd[k] = d; best[k] = c;
    }
    return best.map((c, k) => ({ c, x: ((c % this.w) + 0.5) * CELL, z: (Math.floor(c / this.w) + 0.5) * CELL, d: Math.sqrt(bd[k]) })).filter((e) => e.c >= 0).sort((a, b) => a.d - b.d);
  }
  /** cut from a to b only if that sets a piece of at least `min` m² loose; otherwise nothing changes */
  tryJoin(x0: number, z0: number, x1: number, z1: number, stroke: number, dist: number, min: number) { const a = this.at(x0, z0), b = this.at(x1, z1); return a >= 0 && b >= 0 && (this.st[a] === ICE || this.joined(a, b)) && this.tryCells(rasterLine(this.w, this.h, x0, z0, x1, z1), stroke, dist, min); }
  /** the same for any set of cells, such as several short cracks at once */
  tryCells(cells: number[], stroke: number, dist: number, min: number) {
    const fresh = [...new Set(cells)].filter((c) => this.st[c] === ICE); for (const c of fresh) this.st[c] = CUT;
    const ok = this.freed(min) > 0; for (const c of fresh) this.st[c] = ICE; if (ok) this.cut(fresh, stroke, dist); return ok;
  }

  /** cut through necks of ice up to about a third of a metre wide between two edges, if that sets free a piece of at least
   *  `min` m² that this stroke runs beside. Returns whether anything was cut */
  seal(stroke: number, dist: number, min: number) {
    const { w, h, n, st, next } = this, disc = [-2, -1, 0, 1, 2].flatMap((j) => [-2, -1, 0, 1, 2].filter((i) => i * i + j * j < 7).map((i) => j * w + i)), fat = new Uint8Array(n), neck: number[] = [];
    for (let j = 2; j < h - 2; j++) for (let c = j * w + 2, e = c + w - 4; c < e; c++) if (st[c] !== ICE && (st[c + 1] === ICE || st[c - 1] === ICE || st[c + w] === ICE || st[c - w] === ICE)) for (const d of disc) fat[c + d] = 1;
    // the edges swollen by two cells and shrunk again: whatever ice stays covered lies in a neck
    for (let j = 2; j < h - 2; j++) for (let c = j * w + 2, e = c + w - 4; c < e; c++) if (st[c] === ICE && fat[c] && disc.every((d) => fat[c + d] || st[c + d] !== ICE)) neck.push(c);
    if (!neck.length) return false; for (const c of neck) st[c] = CUT; this.relabel(); const take = new Set<number>();
    for (const k of this.loose()) {
      const area = this.size[k] * CELL * CELL; if (area < min || area > MAX_SLAB || this.thin(k)) continue; let hers = false; const near: number[] = [];
      for (let c = 0; c < n; c++) if (next[c] === k + 1) for (const d of disc) if (st[c + d] === CUT) { if (this.stroke[c + d] === stroke && !neck.includes(c + d)) hers = true; near.push(c + d); } if (hers) for (const c of near) take.add(c);
    }
    for (const c of neck) st[c] = ICE; if (!take.size) return false; const cells = new Set<number>(neck.filter((c) => take.has(c))); for (let r = 0; r < 4; r++) for (const c of neck) if (!cells.has(c) && [1, -1, w, -w, w + 1, w - 1, 1 - w, -1 - w].some((d) => cells.has(c + d))) cells.add(c);
    return this.tryCells([...cells], stroke, dist, min);
  }
  /** how far (x, z) is from the nearest place without floor, up to half a metre */
  clear(x: number, z: number) { const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL); let best = 0.25; for (let j = cj - 4; j <= cj + 4; j++) for (let i = ci - 4; i <= ci + 4; i++) { const s = i < 0 || j < 0 || i >= this.w || j >= this.h ? LAND : this.st[j * this.w + i]; if (s === ICE || s === CUT || s === BRIDGE || s === FLOE) continue; const dx = Math.max(0, Math.abs((i + 0.5) * CELL - x) - CELL / 2), dz = Math.max(0, Math.abs((j + 0.5) * CELL - z) - CELL / 2), d = dx * dx + dz * dz; if (d < best) best = d; } return Math.sqrt(best); }
  /** relabel, and break off every loose piece: its cells (with the cut round it, and any spike too thin to stand) become SLAB */
  resolve(mine = 0): Resolved {
    const res: Resolved = { pieces: [], tooBig: [], crumbs: [] };
    for (let round = 0; round < 5; round++) {
      this.relabel(); const loose = this.loose(); if (!loose.length) { this.label.set(this.next); break; } const thin = new Set(loose.filter((k) => this.thin(k))); this.label.set(this.next);
      let took = false;
      for (const k of loose) {
        const area = this.size[k] * CELL * CELL, id = k + 1, cells = this.collect(this.first[k], id); if (!cells.length) continue;
        // a sliver along a hole falls away in crumbs and the hole's edge moves out to the line; anywhere else it is just a thick line
        if (area < CRUMB || thin.has(k)) { const wet = cells.some((c) => [1, -1, this.w, -this.w, 2, -2, 2 * this.w, -2 * this.w].some((d) => this.st[c + d] === WATER)); 
          // it belongs to the newer of the lines beside it, so that it is rubbed out along with that one
          if (!wet) { let id = 0; for (const c of cells) for (const d of [1, -1, this.w, -this.w, 2, -2, 2 * this.w, -2 * this.w]) if (this.st[c + d] === CUT && this.stroke[c + d] > id) id = this.stroke[c + d]; for (const c of cells) this.stroke[c] = id; }
          for (const c of cells) { this.st[c] = wet ? WATER : CUT; this.label[c] = 0; } for (const c of cells) this.tie(c); if (wet) res.crumbs.push(...cells); took = true; continue; }
        // half the lake does not go down for the hut's sake: only a piece cut round it does
        if (area > MAX_SLAB || (area > 26 && this.keep.some((c) => this.label[c] === id))) { const m = this.middle(cells); res.tooBig.push({ area, x: m.x, z: m.z }); continue; }
        // the hut's ice goes only when the line she has just cut runs along it. Cut off some other way, by old lines and holes that
        // happened to meet, it freezes fast again
        if (this.keep.some((c) => this.label[c] === id)) { const by: number[] = []; for (const c of cells) for (const d of [1, -1, this.w, -this.w, 2, -2, 2 * this.w, -2 * this.w]) if (this.st[c + d] === CUT) by.push(c + d); if (!by.some((c) => this.stroke[c] === mine)) { if (by.length) { for (const c of by) this.st[c] = ICE; this.healed++; took = true; } continue; } }
        const all = this.dress(cells); for (const c of all) { this.st[c] = SLAB; this.label[c] = 0; } for (const c of all) this.tie(c);
        const m = this.middle(all); res.pieces.push({ cells: Int32Array.from(all), area: all.length * CELL * CELL, cx: m.x, cz: m.z }); took = true;
      }
      this.version++; if (!took) break;
    }
    return res;
  }
  private collect(seed: number, id: number) {
    const out: number[] = []; if (this.label[seed] !== id || this.st[seed] !== ICE) { // the seed was taken by a neighbour's spikes: find another
      seed = -1; for (let c = 0; c < this.n; c++) if (this.label[c] === id && this.st[c] === ICE) { seed = c; break; } if (seed < 0) return out;
    }
    const seen = new Set([seed]), q = [seed]; while (q.length) { const c = q.pop()!; out.push(c); for (const d of [1, -1, this.w, -this.w]) { const e = c + d; if (!seen.has(e) && this.label[e] === id && this.st[e] === ICE) { seen.add(e); q.push(e); } } }
    return out;
  }
  private middle(cells: ArrayLike<number>) { let x = 0, z = 0; for (let k = 0; k < cells.length; k++) { x += cells[k] % this.w; z += Math.floor(cells[k] / this.w); } return { x: (x / cells.length + 0.5) * CELL, z: (z / cells.length + 0.5) * CELL }; }
  /** a piece plus the cut round it, plus whatever spikes of the ice left behind are under about half a metre wide */
  private dress(cells: number[]) {
    const { w, st } = this, own = new Set(cells); let edge = cells;
    for (let ring = 0; ring < 2; ring++) { const more: number[] = []; for (const c of edge) for (const d of [1, -1, w, -w, w + 1, w - 1, -w + 1, -w - 1]) { const e = c + d; if (st[e] === CUT && !own.has(e)) { own.add(e); more.push(e); } } edge = more; }
    let i0 = w, i1 = 0, j0 = this.h, j1 = 0; for (const c of own) { const i = c % w, j = (c - i) / w; if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j; }
    i0 = Math.max(2, i0 - 8); j0 = Math.max(2, j0 - 8); i1 = Math.min(w - 3, i1 + 8); j1 = Math.min(this.h - 3, j1 + 8);
    const W = i1 - i0 + 1, H = j1 - j0 + 1, open = new Uint8Array(W * H), solid = (c: number) => !own.has(c) && st[c] !== WATER && st[c] !== SLAB && st[c] !== FLOE;
    const disc: number[] = []; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (a * a + b * b <= 5) disc.push(b * w + a);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const c = j * w + i; if (!disc.every((d) => solid(c + d))) continue;
      for (const d of disc) { const e = c + d, ei = e % w, ej = (e - ei) / w; if (ei >= i0 && ei <= i1 && ej >= j0 && ej <= j1) open[(ej - j0) * W + ei - i0] = 1; }
    }
    const q = [...own]; while (q.length) {
      const c = q.pop()!; for (const d of [1, -1, w, -w]) {
        const e = c + d, i = e % w, j = (e - i) / w; if (own.has(e) || i <= i0 + 2 || i >= i1 - 2 || j <= j0 + 2 || j >= j1 - 2) continue;
        if ((st[e] === ICE || st[e] === CUT) && !open[(j - j0) * W + i - i0]) { own.add(e); q.push(e); }
      }
    }
    return [...own];
  }
  private far: Int16Array | null = null; private farAt = -1;
  /** how far each cell is from the nearest place there is no floor, in thirds of a cell (chamfer, two sweeps) */
  private edge() {
    const { w, h, n, st } = this, D = (this.far ??= new Int16Array(n)); if (this.farAt === this.version) return D; this.farAt = this.version;
    for (let c = 0; c < n; c++) { const s = st[c]; D[c] = s === ICE || s === CUT || s === BRIDGE || s === FLOE ? 999 : 0; }
    for (let j = 1; j < h - 1; j++) for (let c = j * w + 1, e = c + w - 2; c < e; c++) if (D[c]) { let m = D[c - 1] + 3; let k = D[c - w] + 3; if (k < m) m = k; k = D[c - w - 1] + 4; if (k < m) m = k; k = D[c - w + 1] + 4; if (k < m) m = k; if (m < D[c]) D[c] = m; }
    for (let j = h - 2; j > 0; j--) for (let c = (j + 1) * w - 2, e = j * w; c > e; c--) if (D[c]) { let m = D[c + 1] + 3; let k = D[c + w] + 3; if (k < m) m = k; k = D[c + w + 1] + 4; if (k < m) m = k; k = D[c + w - 1] + 4; if (k < m) m = k; if (m < D[c]) D[c] = m; }
    return D;
  }
  /** how far every half-metre of floor is from (x, z) on foot, for something of radius r: -1 where there is no way */
  // two good squares may still have a slit of water between them, so each step is tried on the way too
  field(x: number, z: number, r: number): Field {
    const S = 0.5, w = Math.floor(this.width / S), h = Math.floor(this.depth / S), d = new Float32Array(w * h).fill(-1), ok = new Uint8Array(w * h), E = this.edge(), fw = this.w, R0 = (r - 0.06) / CELL * 3, R1 = (r * 0.72 - 0.06) / CELL * 3; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) ok[j * w + i] = E[(j * 4 + 2) * fw + i * 4 + 2] >= R0 ? 1 : 0;
    // she may be standing on a spit too thin for whoever is coming: then the nearest place it can stand will do
    const near: number[] = []; for (const R of [1.1, 2, 3.4]) if (!near.length) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (ok[j * w + i] && Math.hypot((i + 0.5) * S - x, (j + 0.5) * S - z) < R) { d[j * w + i] = Math.hypot((i + 0.5) * S - x, (j + 0.5) * S - z); near.push(j * w + i); }
    let q = near; while (q.length) { const n: number[] = []; for (const c of q) { const i = c % w, j = (c - i) / w; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= w || v >= h || !ok[v * w + u] || (a && b && (!ok[j * w + u] || !ok[v * w + i]))) continue; const e = v * w + u, t = d[c] + (a && b ? 0.7071 : 0.5); if (d[e] < 0 || t < d[e] - 1e-3) { const m = (j * 4 + 2) * fw + i * 4 + 2, st = b * fw + a; if (E[m + st] < R1 || E[m + 2 * st] < R1 || E[m + 3 * st] < R1) continue; d[e] = t; n.push(e); } } } q = n; }
    return { w, h, d, x, z };
  }
  /** where to make for next on the way downhill from (x, z) in a field: the place itself when it is close and clear, null
   *  when there is no way. A walker keeps to the point it was given until it gets there, or it would dither between two
   *  ways round of the same length */
  onward(f: Field, x: number, z: number, r: number): { x: number; z: number; there: boolean } | null {
    const slim = r * 0.72, L = Math.hypot(f.x - x, f.z - z), n = Math.ceil(L / 0.25); let clear = L < 7; for (let k = 1; k < n && clear; k++) if (!this.can(x + ((f.x - x) * k) / n, z + ((f.z - z) * k) / n, r) && L - (L * k) / n > r + 0.2) clear = false; if (clear) return { x: f.x, z: f.z, there: true };
    const i = Math.floor(x / 0.5), j = Math.floor(z / 0.5); let best = -1, bd = 1e9; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= f.w || v >= f.h) continue; const t = f.d[v * f.w + u]; if (t < 0) continue; const px = (u + 0.5) * 0.5, pz = (v + 0.5) * 0.5, m = Math.hypot(px - x, pz - z); if (m < 0.2 || ![0.12, 0.35, 0.6, 1].every((q) => q >= m || this.can(x + ((px - x) * q) / m, z + ((pz - z) * q) / m, slim))) continue; if (t + m * 1.02 < bd) { bd = t + m * 1.02; best = v * f.w + u; } }
    // a step or two further on, so the way curves instead of jerking from square to square
    if (best < 0) return null; const u = best % f.w, v = (best - u) / f.w; return { x: (u + 0.5) * 0.5, z: (v + 0.5) * 0.5, there: false };
  }
  heading(f: Field, x: number, z: number, r: number) { const p = this.onward(f, x, z, r); return p && Math.atan2(p.x - x, p.z - z); }
  fill(cells: ArrayLike<number>, state: number) { for (let k = 0; k < cells.length; k++) { this.st[cells[k]] = state; this.label[cells[k]] = 0; } for (let k = 0; k < cells.length; k++) this.tie(cells[k]); this.version++; }
  /** floor a person at (x, z) can walk to, as a mask */
  reach(x: number, z: number) {
    const seen = new Uint8Array(this.n), s = this.at(x, z), { w, st, stack } = this; if (s < 0) return seen; const ok = (c: number) => st[c] === ICE || st[c] === CUT || st[c] === BRIDGE || st[c] === FLOE; if (!ok(s)) return seen;
    let top = 0; stack[top++] = s; seen[s] = 1; while (top) { const c = stack[--top]; for (const d of [1, -1, w, -w]) { const e = c + d; if (!seen[e] && ok(e)) { seen[e] = 1; stack[top++] = e; } } }
    return seen;
  }
}

/** Closed outlines of a cell mask (value 1 inside), in metres: blurred and traced at one half, so the ice left behind
 *  (drawn from the same blur) and the piece that came out of it share one smooth edge. Inside is on the left. */
export function outlines(mask: (i: number, j: number) => number, i0: number, j0: number, i1: number, j1: number): [number, number][][] {
  const W = i1 - i0 + 5, H = j1 - j0 + 5; let a = new Float32Array(W * H); let b = new Float32Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) a[j * W + i] = mask(i + i0 - 2, j + j0 - 2);
  for (let k = 0; k < 2; k++) { blur3(a, b, W, H); [a, b] = [b, a]; }
  const next = new Map<number, number[]>(), pts = new Map<number, [number, number]>();
  const key = (i: number, j: number, v: number) => (j * W + i) * 2 + v;
  const px = (i: number) => (i + i0 - 2 + 0.5) * CELL, pz = (j: number) => (j + j0 - 2 + 0.5) * CELL;
  const h = (i: number, j: number) => { const k = key(i, j, 0); if (!pts.has(k)) { const p = a[j * W + i], q = a[j * W + i + 1], t = (0.5 - p) / (q - p); pts.set(k, [px(i) + t * CELL, pz(j)]); } return k; };
  const v = (i: number, j: number) => { const k = key(i, j, 1); if (!pts.has(k)) { const p = a[j * W + i], q = a[(j + 1) * W + i], t = (0.5 - p) / (q - p); pts.set(k, [px(i), pz(j) + t * CELL]); } return k; };
  const seg = (f: number, t: number) => { const l = next.get(f); if (l) l.push(t); else next.set(f, [t]); };
  for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
    const A = a[j * W + i] > 0.5, B = a[j * W + i + 1] > 0.5, C = a[(j + 1) * W + i + 1] > 0.5, D = a[(j + 1) * W + i] > 0.5, code = +A | (+B << 1) | (+C << 2) | (+D << 3); if (!code || code === 15) continue;
    const T = () => h(i, j), Bo = () => h(i, j + 1), L = () => v(i, j), R = () => v(i + 1, j);
    switch (code) {
      case 1: seg(T(), L()); break; case 2: seg(R(), T()); break; case 3: seg(R(), L()); break; case 4: seg(Bo(), R()); break;
      case 5: seg(T(), L()); seg(Bo(), R()); break; case 6: seg(Bo(), T()); break; case 7: seg(Bo(), L()); break; case 8: seg(L(), Bo()); break;
      case 9: seg(T(), Bo()); break; case 10: seg(R(), T()); seg(L(), Bo()); break; case 11: seg(R(), Bo()); break; case 12: seg(L(), R()); break;
      case 13: seg(T(), R()); break; case 14: seg(L(), T()); break;
    }
  }
  const loops: [number, number][][] = [];
  for (const start of [...next.keys()]) {
    if (!next.get(start)?.length) continue; const loop: [number, number][] = []; let k = start;
    for (;;) { const l = next.get(k); if (!l?.length) break; loop.push(pts.get(k)!); k = l.pop()!; if (k === start) break; }
    if (loop.length > 5) loops.push(loop);
  }
  return loops;
}
export function blur3(a: Float32Array, b: Float32Array, W: number, H: number) {
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const l = i ? i - 1 : 0, r = i < W - 1 ? i + 1 : i, u = j ? j - 1 : 0, d = j < H - 1 ? j + 1 : j;
    b[j * W + i] = (a[u * W + l] + a[u * W + r] + a[d * W + l] + a[d * W + r] + 2 * (a[u * W + i] + a[d * W + i] + a[j * W + l] + a[j * W + r]) + 4 * a[j * W + i]) / 16;
  }
}
export const signedArea = (p: [number, number][]) => { let s = 0; for (let k = 0, l = p.length - 1; k < p.length; l = k++) s += p[l][0] * p[k][1] - p[k][0] * p[l][1]; return s / 2; };
