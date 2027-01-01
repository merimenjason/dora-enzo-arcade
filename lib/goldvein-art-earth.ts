import {
  CELL_AIR,
  CELL_AMBER,
  CELL_CRYSTAL,
  CELL_GRANITE,
  CELL_JADE,
  CELL_LAVA,
  CELL_OBSIDIAN,
  CELL_ROOT,
  CELL_SIZE as S,
  CELL_WATER,
  GRID_W as NX,
  GRID_H as NY,
  WORLD_W as W,
  WORLD_H as H,
  SURFACE_Y,
  type GoldveinState,
} from './goldvein-game.js';
import { art, glint, glow, layer, oval, stroke, wash, type Ink } from './goldvein-art.js';
import { crystal, paintEarth, painter, paintSky, paintTunnels, skyLife } from './goldvein-art-depths.js';

const N = NX * NY;
const stride = NX + 1;
const step = [1, stride, -1, -stride];

// Each exposed cell edge is a directed half-edge. Walking with solid material
// on the right keeps holes and single-cell islands intact, even at corners.
// Joining through the midpoints rounds the 10 px grid without changing topology.
class Contours {
  private edges = new Uint8Array(stride * (NY + 1));
  private marks = new Uint8Array(N);
  private corners = new Int32Array(4 * N);

  trace(test: (i: number) => boolean) {
    const e = this.edges,
      m = this.marks;
    for (let i = 0; i < N; i++) m[i] = +test(i);
    for (let i = 0; i < N; i++) {
      if (!m[i]) continue;
      const v = i + Math.floor(i / NX);
      if (!m[i - NX]) e[v] |= 1;
      if ((i + 1) % NX === 0 || !m[i + 1]) e[v + 1] |= 2;
      if (!m[i + NX]) e[v + stride + 1] |= 4;
      if (i % NX === 0 || !m[i - 1]) e[v + stride] |= 8;
    }
    const outline = new Path2D();
    for (let start = 0; start < e.length; start++) {
      while (e[start]) {
        let v = start,
          d = 31 - Math.clz32(e[v]);
        const pts = this.corners;
        let n = 0;
        do {
          pts[n++] = v;
          e[v] &= ~(1 << d);
          v += step[d];
          const next = (d + 1) % 4;
          d = e[v] & (1 << next) ? next : e[v] & (1 << d) ? d : (d + 3) % 4;
        } while (v !== start);
        // At large scales a local weighted average eliminates the sawtooth
        // on diagonal cuts. Tiny ore islands keep their full silhouette.
        let ax = 0,
          ay = 0;
        for (let j = -1; j <= n; j++) {
          const k = pts[(j + n) % n],
            a = pts[(j + n - 1) % n],
            b = pts[(j + 1) % n];
          let x = (k % stride) * S,
            y = Math.floor(k / stride) * S;
          if (n > 10) {
            x = 0.4 * x + 0.3 * S * ((a % stride) + (b % stride));
            y = 0.4 * y + 0.3 * S * (Math.floor(a / stride) + Math.floor(b / stride));
          }
          if (j === 0) outline.moveTo((ax + x) / 2, (ay + y) / 2);
          if (j > 0) outline.quadraticCurveTo(ax, ay, (ax + x) / 2, (ay + y) / 2);
          ax = x;
          ay = y;
        }
        outline.closePath();
      }
    }
    return outline;
  }
}

const X = (i: number) => (i % NX) * S + S / 2;
const Y = (i: number) => Math.floor(i / NX) * S + S / 2;
const liquid = (v: number) => v === CELL_WATER || v === CELL_LAVA;

function horizonPath(top: Float32Array) {
  const p = new Path2D();
  p.moveTo(-24, H + 24);
  p.lineTo(-24, top[0]);
  for (let j = 0; j < NX; j++) {
    const y = top[j];
    p.quadraticCurveTo(j * S + S / 2, y, (j + 1) * S, (y + (top[j + 1] ?? y)) / 2);
  }
  p.lineTo(W + 24, top[NX - 1]);
  p.lineTo(W + 24, H + 24);
  p.closePath();
  return p;
}

function paintStone(c: Ink, v: number, p: Path2D, grid: Uint8Array) {
  const granite = v === CELL_GRANITE;
  const line = granite ? '#d2d5df' : '#b277eb';
  const main = granite ? '#64607b' : '#211433';
  art(c, p, main, '#140c24', 6);
  c.save();
  c.clip(p);
  for (let i = 0; i < N; i++) {
    if (grid[i] !== v || i % 2 === 0) continue;
    const x = X(i),
      y = Y(i);
    c.save();
    c.translate(x, y);
    c.rotate(Math.sin(i) * 0.6);
    art(c, 'M-13 0 L-4 -12 L13 -5 L5 12 L-5 10Z', granite ? '#817f94' : '#362659', main, 1.8);
    art(c, 'M-13 0 L-4 -12 L13 -5 L-4 -7Z', granite ? '#b7b5c6' : '#8367b7');
    art(c, 'M-13 0 L-5 10 L5 12 L7 4Z', granite ? '#404159' : '#160c2a');
    c.restore();
  }
  art(c, p, null, line, 4);
  c.restore();
}

function paintRoots(c: Ink, p: Path2D, grid: Uint8Array) {
  art(c, p, '#633831', '#210d23', 5);
  art(c, p, null, '#d18344', 1.65);
  c.save();
  c.clip(p);
  const rng = painter(65);
  for (let i = 0; i < N; i++) {
    if (grid[i] !== CELL_ROOT || i % 2) continue;
    c.save();
    c.translate(X(i), Y(i));
    c.rotate(rng(0.46) - 0.23);
    art(c, 'M-16 10 Q4 10 7 -10 L15 -10 Q6 12 -8 14Z', '#ac602d', '#46202d', 1.7);
    art(c, 'M-13 10 Q1 10 8 -9', null, '#feba62', 1.5);
    if (i % 8 === 0) {
      art(c, 'M-8 2 Q-7 -9 8 -6 Q5 5 -8 2Z', '#99ba49', '#2f3924', 1.8);
      stroke(c, '#e8ed6d', 1.4, -7, 2, 3, -4);
    }
    c.restore();
  }
  c.restore();
}

type Gem = { cell: number; type: number };
function placeGems(c: Ink, grid: Uint8Array) {
  const gems: Gem[] = [];
  const rng = painter(71);
  const occupied = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const v = grid[i];
    if (v !== CELL_JADE && v !== CELL_AMBER) continue;
    const jade = v === CELL_JADE;
    if (occupied[i]) continue;
    let core = i,
      best = -1;
    for (let dy = 0; dy <= 3; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const at = i + dx + dy * NX;
        if (grid[at] !== v || occupied[at]) continue;
        let score = 0;
        for (let y = -2; y <= 2; y++)
          for (let x = -2; x <= 2; x++) {
            if (grid[at + x + y * NX] === v) score += 1 / (1 + x * x + y * y);
          }
        if (score > best) {
          best = score;
          core = at;
        }
      }
    }
    for (let y = -3; y <= 3; y++)
      for (let x = -3; x <= 3; x++) {
        const at = core + x + y * NX;
        if (grid[at] === v) occupied[at] = 1;
      }
    const scale = Math.min(1, best / 5.2);
    c.save();
    c.translate(X(core), Y(core));
    c.scale(scale, scale);
    gems.push({ cell: core, type: v });
    if (jade) {
      glow(c, 0, 0, 55, '#0eefad', 0.32);
      crystal(c, -3, 12, 0.82, -0.67, '#25c58b', '#0a7465');
      crystal(c, -1, 17, 1.22, rng(0.3) - 0.12, '#59ffbf', '#169b82');
      crystal(c, 3, 17, 0.91, 0.74, '#1fe9a1', '#0e8577');
      crystal(c, -7, 20, 0.5, -1.12, '#7efbde', '#11a969');
    } else {
      glow(c, 0, 0, 48, '#ff6e25', 0.61);
      oval(c, 0, 0, 17, 18, wash(c, -16, 17, '#ffe75c', '#ff8d20', '#cc3923', '#ff9d21'), '#471926', 2);
      // A vein of light splits the volatile amber; round silhouette vs. jade spires.
      art(c, 'M3 -13 L-8 3 L-1 2 L-4 13 L9 -3 L2 -2Z', '#fff496', '#bb4220', 1.2);
      oval(c, -8, -10, 5.3, 2.3, '#fff9c9', undefined, 1, -0.62);
      oval(c, 10, 8, 2, 1.3, '#ffc568');
    }
    c.restore();
  }
  return gems;
}

function cutaway(c: Ink, source: HTMLCanvasElement, path: Path2D, s: GoldveinState) {
  c.clearRect(0, 0, W, H);
  c.drawImage(source, 0, 0);
  c.save();
  c.lineJoin = 'round';
  c.globalCompositeOperation = 'source-atop';
  art(c, path, null, '#120c2150', 19);
  art(c, path, null, '#150819a3', 10);
  art(c, path, null, s.biome.soilStroke + 'be', 4);
  c.globalCompositeOperation = 'destination-out';
  art(c, path, '#000');
  c.restore();
}

export class Earth {
  private sky = layer(W + 50, 380);
  private soil = layer(W, H);
  private tunnels = layer(W, H);
  private foreground = layer(W, H);
  private path = new Contours();
  private top = new Float32Array(NX);
  private last = new Uint8Array(N);
  private skyReady = false;
  private gems: Gem[] = [];
  private currents: number[] = [];
  private water = new Path2D();
  private lava = new Path2D();

  newlyDug(s: GoldveinState, i: number) {
    return this.last[i] !== CELL_AIR && !liquid(this.last[i]) && s.terrain[i] === CELL_AIR;
  }

  private bake(s: GoldveinState) {
    const g = s.terrain,
      b = s.biome,
      rng = painter(s.seed);
    for (let i = 0; i < NX; i++) this.top[i] = s.surface[i] ?? SURFACE_Y;
    const horizon = horizonPath(this.top);
    const c = this.soil;
    c.clearRect(0, 0, W, H);
    this.tunnels.clearRect(0, 0, W, H);
    const seed = s.seed + s.terrainVersion * 313;
    paintTunnels(this.tunnels, b, seed, horizon);
    paintEarth(c, b, seed, horizon, this.top);
    paintRoots(
      c,
      this.path.trace((i) => g[i] === CELL_ROOT),
      g
    );
    for (const v of [CELL_GRANITE, CELL_OBSIDIAN])
      paintStone(
        c,
        v,
        this.path.trace((i) => g[i] === v),
        g
      );
    for (const v of [CELL_JADE, CELL_AMBER]) {
      const p = this.path.trace((i) => g[i] === v);
      const amber = v === CELL_AMBER;
      art(c, p, amber ? '#75341e' : '#134e42', '#1d0e2691', 6);
      c.save();
      c.clip(p);
      for (let i = 0; i < N; i++)
        if (g[i] === v) {
          const x = X(i),
            y = Y(i);
          oval(c, x + rng(6) - 3, y + rng(6) - 3, 2 + rng(5), 2 + rng(4), amber ? '#c55a23' : '#229a74');
          oval(c, x, y, 2, 1.5, amber ? '#ffc338' : '#91ecc5');
        }
      c.restore();
    }
    this.gems = placeGems(c, g);
  }

  private sync(s: GoldveinState, reset: boolean) {
    const g = s.terrain;
    let dirty = reset,
      fluid = reset;
    for (let i = 0; i < N; i++) {
      if (this.last[i] === g[i]) continue;
      dirty = true;
      if (liquid(this.last[i]) || liquid(g[i])) fluid = true;
      this.last[i] = g[i];
    }
    if (!dirty) return;
    if (fluid) {
      this.water = this.path.trace((i) => g[i] === CELL_WATER);
      this.lava = this.path.trace((i) => g[i] === CELL_LAVA);
      this.currents = [];
      for (let i = 0; i < N; i++) if (liquid(g[i])) this.currents.push(i);
    }
    // Air above the horizon is sky. At an open shaft, extend the cut through the grass.
    const air = this.path.trace((i) => {
      if (liquid(g[i])) return true;
      if (g[i] !== CELL_AIR) return false;
      const top = this.top[i % NX];
      if (Y(i) >= top) return true;
      return Y(i) > top - 49 && g[Math.floor(top / S) * NX + (i % NX)] === CELL_AIR;
    });
    const fg = this.foreground;
    cutaway(fg, this.soil.canvas, air, s);
    for (let i = 0; i < N; i++) {
      if (g[i] === CELL_CRYSTAL && (i % 2 === 0 || g[i - 1] !== CELL_CRYSTAL)) {
        crystal(fg, X(i), Y(i) + 7, 0.52 + 0.24 * Math.sin(i), Math.sin(i) * 0.57, '#c594ff', '#7a49ce');
      }
    }
  }

  private fluids(c: Ink, t: number) {
    if (!this.currents.length) return;
    art(c, this.water, '#057bc890', '#54ddfa', 1.4);
    art(c, this.lava, '#f4441dcb', '#ffd168', 2.2);
    for (const i of this.currents) {
      const x = X(i),
        y = Y(i),
        hot = this.last[i] === CELL_LAVA;
      if (this.last[i - NX] !== this.last[i]) {
        const dy = 1.5 * Math.sin(t * 4 + x * 0.083) - 3;
        stroke(c, hot ? '#fff375' : '#98f8ff', 2, x - 5, y + dy, x + 5, y + dy);
      }
      if (i % 11 === 0) {
        const a = t * 3 + i;
        glow(c, x, y, hot ? 37 : 26, hot ? '#ff7628' : '#36e3ff', 0.32 + 0.15 * Math.sin(a));
        oval(c, x + Math.cos(a) * 2, y - 5 * Math.sin(a), 1.7, 2.4, hot ? '#ffcc4c' : '#bbedff8a');
      } else if (i % 7 === 0)
        stroke(c, hot ? '#ffcc4c8a' : '#9afcfe80', 1.4, x - 2, y, x + 3, y + Math.sin(i + t));
    }
  }

  draw(c: Ink, s: GoldveinState, source: HTMLImageElement | undefined, t: number, reset: boolean) {
    if (reset) this.bake(s);
    const ready = !!source?.naturalWidth;
    if (reset || this.skyReady !== ready) {
      paintSky(this.sky, s.biome, source);
      this.skyReady = ready;
    }
    this.sync(s, reset);
    c.save();
    c.translate(s.reducedMotion ? -25 : -10 - (30 * s.player.x) / W, 0);
    c.drawImage(this.sky.canvas, 0, 0);
    skyLife(c, s.biome, t);
    c.restore();
    c.drawImage(this.tunnels.canvas, 0, 0);
    c.drawImage(this.foreground.canvas, 0, 0);
    this.fluids(c, t);
    for (const { cell, type } of this.gems) {
      if (this.last[cell] !== type) continue;
      const x = X(cell),
        y = Y(cell);
      const pulse = 0.5 + 0.5 * Math.sin(t * 3.7 + cell);
      glow(c, x, y, 48, type === CELL_JADE ? '#3cffb2' : '#ff992a', 0.08 + 0.16 * pulse);
      if (pulse > 0.45) glint(c, x - 6, y - 11, (pulse - 0.45) * 16, '#fffbdc');
    }
  }
}
