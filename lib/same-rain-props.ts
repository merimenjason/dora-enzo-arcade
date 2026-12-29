// Same Rain's things that change: trees that grow and un-grow, the boat and its wreck, canopies, arches, bits that fly,
// key caps. Their pictures and their movement only; lib/same-rain-scene.ts says when.
import * as T from 'three/webgpu';
import { length, normalWorld, smoothstep, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { ART } from './same-rain-art';
import { canvasTex } from './same-rain-set';
import { L, bough, smooth, surge, type Kind, type Plant } from './same-rain-game';
import { card, type Painter, type Paints } from './same-rain-paint';
const PI = Math.PI, sin = Math.sin, cos = Math.cos, min = Math.min, max = Math.max, abs = Math.abs;
const o3 = new T.Object3D(), tc = new T.Color(), HIDE = new T.Matrix4().makeScale(0, 0, 0);
const rnd = (n: number) => { const s = sin(n * 91.7 + 47.3) * 24634.634; return s - Math.floor(s); };
/** pops past full size and settles */
export const pop = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 - Math.exp(-6 * u) * cos(u * 13) * (1 - u));

/** a broken bit of paving: a rough five-sided slab */
function shard() { const p = [0.5, 0.1, 0.18, 0.46, -0.36, 0.38, -0.52, -0.12, 0.02, -0.44], s = new T.Shape(); for (let i = 0; i < 10; i += 2) s[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); const g = new T.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: false }); g.translate(0, 0, -0.12); return g; }
const stoneMat = (t: T.Texture) => { const m = new T.MeshBasicNodeMaterial({ side: T.DoubleSide, fog: false }); m.colorNode = texture(t, uv().mul(0.7)).rgb.mul(3.2).mul(normalWorld.y.mul(0.3).add(normalWorld.x.mul(0.12)).add(0.62)); return m; };
/** a drop in the air: a bright rim, clear in the middle */
const dropMat = () => { const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: T.DoubleSide }), d = length(uv().sub(0.5)).mul(2), g = length(uv().sub(vec2(0.42, 0.6))).mul(5); m.colorNode = vec4(vec3(0.8, 0.88, 1).mul(smoothstep(0.1, 0.9, d).mul(0.3).add(0.5)).add(smoothstep(1, 0.2, g).mul(0.7)), smoothstep(1, 0.6, d).mul(0.62)); return m; };
/** a loose oval leaf, a little folded */
function leafGeo() { const g = new T.PlaneGeometry(1, 0.5, 4, 2), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i); a.setXYZ(i, x, y * Math.sqrt(max(0.02, 1 - x * x * 4)), abs(y) * 0.5 - x * x * 0.4); } g.computeVertexNormals(); return g; }
/** flying bits of one kind, drawn as instances */
export class Bits {
  mesh: T.InstancedMesh; private n: number; private i = 0; private d: { x: number; y: number; z: number; vx: number; vy: number; vz: number; rx: number; rz: number; sx: number; sz: number; s: number; life: number; max: number; b: number }[];
  constructor(sc: T.Object3D, readonly kind: 'chunk' | 'leaf' | 'drop' | 'spark', n: number, private wet?: ((x: number, s: number) => void) | null, stone: T.Texture | null = null) {
    const geo = kind === 'chunk' ? shard() : kind === 'leaf' ? leafGeo() : kind === 'drop' ? new T.PlaneGeometry(0.7, 1) : new T.IcosahedronGeometry(0.5, 0);
    const mat = kind === 'spark' ? new T.MeshBasicMaterial({ color: 0xffffff }) : kind === 'drop' ? dropMat() : kind === 'chunk' && stone ? stoneMat(stone) : new T.MeshLambertMaterial({ side: T.DoubleSide, flatShading: true });
    this.mesh = new T.InstancedMesh(geo, mat, n); this.n = n; this.mesh.frustumCulled = false; this.d = Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, sx: 0, sz: 0, s: 0, life: 0, max: 1, b: 0 })); for (let i = 0; i < n; i++) { this.mesh.setMatrixAt(i, HIDE); this.mesh.setColorAt(i, tc.set(0xffffff)); } sc.add(this.mesh);
  }
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, s: number, c: number, life = 1.6, glow = 1) { const p = this.d[this.i]; Object.assign(p, { x, y, z, vx, vy, vz, s, life, max: life, b: 0, rx: Math.random() * 6, rz: Math.random() * 6, sx: (Math.random() - 0.5) * 16, sz: (Math.random() - 0.5) * 16 }); this.mesh.setColorAt(this.i, tc.set(c).multiplyScalar(glow)); this.i = (this.i + 1) % this.n; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; }
  update(dt: number, t: number) {
    const leaf = this.kind === 'leaf', spark = this.kind === 'spark';
    for (let i = 0; i < this.n; i++) {
      const p = this.d[i]; if (p.life <= 0) continue; p.life -= dt;
      if (leaf) { p.vy = max(p.vy - 11 * dt, -1.5 - rnd(i)); p.vx *= 1 - 1.4 * dt; p.vz *= 1 - 1.4 * dt; p.x += (p.vx + sin(t * 2.6 + i) * 0.9) * dt; } else { p.vy -= (spark ? 5 : 27) * dt; p.x += p.vx * dt; }
      p.y += p.vy * dt; p.z += p.vz * dt; p.rx += p.sx * dt * (leaf ? 0.25 : 1); p.rz += p.sz * dt * (leaf ? 0.25 : 1);
      if (p.y < 0.04 && p.vy < 0) { if (this.kind === 'chunk' && p.b < 1) { p.b++; p.vy *= -0.32; p.vx *= 0.5; p.y = 0.05; if (this.wet && p.z > -1.4 && rnd(i + t) > 0.6) this.wet(p.x, p.s); } else if (leaf) { p.y = 0.04; p.vx = p.vz = 0; p.vy = 0; p.sx = p.sz = 0; p.rx = PI / 2; p.rz = 0; } else p.life = 0; }
      if (p.life <= 0) { this.mesh.setMatrixAt(i, HIDE); continue; }
      o3.position.set(p.x, p.y, p.z); if (this.kind === 'drop') { o3.rotation.set(0, 0, Math.atan2(-p.vx, p.vy)); const v = min(0.9, Math.hypot(p.vx, p.vy) * 0.07); o3.scale.set(p.s * 0.8, p.s * (0.8 + v), 1); } else { o3.rotation.set(p.rx, 0, p.rz); o3.scale.setScalar(p.s * min(1, (p.life / p.max) * 4)); } o3.updateMatrix(); this.mesh.setMatrixAt(i, o3.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

interface Clump { m: T.Mesh; x: number; y: number; d: number; s: number; w: number }
/** the leaves of one crown: painted sprays that pop out one after another and never quite hold still */
class Crown {
  g = new T.Group(); private c: Clump[] = [];
  constructor(P: Painter, into: T.Object3D, seed: number, spots: readonly (readonly [number, number, number, number])[]) { into.add(this.g); spots.forEach(([x, y, z, w], i) => { const m = card(P, this.g, 'leaves', `leaf${Math.floor(rnd(i * 3 + seed) * 6)}`, x, z, { w, y, flip: rnd(i + seed) > 0.5, sx: 4, sy: 2, rim: 3 }); this.c.push({ m, x, y, d: abs(x) / 12 + rnd(i + seed * 2) * 0.2, s: rnd(i) * 6, w }); }); }
  /** u: how far out they are; y: how far the crown still has to rise */
  update(u: number, dy: number, t: number, gust: number, end = 99) { this.g.visible = u > 0.01; if (!this.g.visible) return; for (const c of this.c) { const k = pop((u * 1.45 - c.d) / 0.5); c.m.visible = k > 0.01 && c.x < end; c.m.scale.set(k, k * (1 + sin(t * 1.1 + c.s) * 0.02), 1); c.m.position.set(c.x * (0.6 + 0.4 * min(1, k)), c.y + dy + sin(t * 0.9 + c.s) * 0.06, c.m.position.z); c.m.rotation.z = sin(t * 0.8 + c.s) * 0.022 + sin(t * 19 + c.s) * 0.05 * gust; } }
}

/** a rain tree or a coconut palm, drawn at any point of its growth: it is painted out from its root, with a bright edge */
export class Tree {
  g = new T.Group(); private trunk: T.Mesh; private k = uniform(0); private limbs: T.Mesh[] = []; /** the bough to the right, one for each length it can have */ private far: { m: T.Mesh; b: number }[] = []; private crown: Crown | null = null; private rubble: T.Mesh;
  constructor(P: Painter, sc: T.Object3D, readonly p: Plant, private seed: number, kind = 0) {
    const h = p.h, palm = !!p.palm, [a, b] = p.reach; sc.add(this.g);
    if (palm) {
      const H = h / 0.69; this.trunk = card(P, this.g, 'plants', 'palm1', 0.12, -0.62, { h: H, rim: 3, sy: 10, grow: { k: this.k, x: 0.48, y: 0, asp: 0.5 } });
      this.limbs.push(card(P, this.g, 'plants', 'frond', -0.3, -0.3, { w: b + 0.3, ax: 0, y: -((b + 0.3) * 0.309) + 0.12, rim: 3, sx: 8 }), card(P, this.g, 'plants', 'frond', 0.3, -0.34, { w: -a + 0.3, ax: 1, flip: true, y: -((-a + 0.3) * 0.309) + 0.1, rim: 3 }));
    } else {
      const f = h / 5.75, W = 14.98 * f; this.trunk = card(P, this.g, ['wood', 'wood2', 'wood3'][kind % 3], 'rainwood', 0, -0.62, { w: W, ax: [0.387, 0.348, 0.372][kind % 3], rim: 3, sx: 10, sy: 10, grow: { k: this.k, x: [0.387, 0.348, 0.372][kind % 3], y: 0.02, asp: 1.363 } });
      // the bough she walks on: level, mossy, and clear of leaves
      const limb = (len: number, right: boolean) => { const w = len + 0.75, cut = max(0, 1 - w / 10.4), H = 1.12; const m = card(P, this.g, 'leaves', 'limb', right ? -0.75 : 0.75, right ? -0.7 : -0.72, { w, h: H, ax: right ? 0 : 1, flip: !right, u0: cut, u1: 1, y: -H + 0.13, rim: 3, sx: 8 }); this.limbs.push(m); return m; }; for (const q of new Set(p.holes.map((o) => bough(p, o)[1]))) this.far.push({ m: limb(q, true), b: q }); limb(-a, false);
      const n = Math.round((b - a) * 0.95 + 5), spots: [number, number, number, number][] = []; for (let i = 0; i < n; i++) { const u = (i + 0.3 + rnd(i + seed) * 0.4) / n, arch = sin(u * PI); spots.push([a - 2 + u * (b - a + 4), h + 1.5 + arch * 2.6 + rnd(i * 5 + seed) * 1.1, -0.9 - rnd(i * 7 + seed) * 2.2, 4 + rnd(i * 3 + seed) * 1.8]); } for (let i = 0; i < n * 0.6; i++) { const u = (i + 0.5) / (n * 0.6); spots.push([a - 0.6 + u * (b - a + 1.4), h + 3.4 + sin(u * PI) * 2.6, -0.55 - rnd(i) * 0.2, 4.6 + rnd(i + seed) * 1.4]); } this.crown = new Crown(P, this.g, seed, spots);
    }
    this.rubble = card(P, this.g, 'rubble', `rubble${Math.round(seed) % 6}`, 0.1, -0.2, { w: 3.7, sx: 3, sy: 2, rim: 2 });
  }
  update(cam: number, t: number) {
    const p = this.p, k = p.mound === L.fig ? 0 : p.k, h = p.h; this.g.position.x = p.mound; this.g.visible = k > 0 && abs(p.mound - cam) < 40; if (!this.g.visible) return;
    const s = surge(k), growing = k < 1, fat = smooth(k / 0.5), jolt = growing && k > 0.14 ? 1 - k : 0; this.trunk.scale.set(0.3 + 0.7 * fat, max(0.001, s), 1); this.k.value = growing ? 0.34 + 0.72 * smooth((k - 0.24) / 0.5) : 1.2;
    const u = pop((k - 0.42) / 0.36); for (const m of this.limbs) { m.visible = k > 0.36; m.scale.set(max(0.001, 0.15 + 0.85 * u), 1, 1); m.userData.y ??= m.position.y; m.position.y = m.userData.y + h * s; }
    const end = bough(p)[1]; for (const f of this.far) if (f.b !== end) f.m.visible = false; this.crown?.update(growing ? max(0, (k - 0.36) / 0.6) : 1, h * s - h, t, jolt, end < p.reach[1] ? end + 2.2 : 99); this.g.rotation.z = sin(t * 46) * 0.03 * jolt + sin(t * 0.7 + this.seed) * 0.003;
    const r = pop((k - 0.08) / 0.24); this.rubble.scale.set(r, r, 1); this.rubble.visible = r > 0.01 && p.id !== 'palm3';
  }
}

/** the fig that has had sixty years to fill the pavement. Pulled up in 1965, it runs backwards: tips first, root last. */
export class OldFig {
  g = new T.Group(); private k = uniform(1); private wood: T.Mesh; private crown: Crown; private rubble: T.Mesh;
  constructor(P: Painter, sc: T.Object3D) {
    this.g.position.x = L.fig; sc.add(this.g); this.wood = card(P, this.g, 'fig', 'fig', 0, -0.5, { w: 16.5, ax: 0.38, rim: 3, sx: 12, sy: 10, grow: { k: this.k, x: 0.38, y: 0.02, asp: 1.617, c: 1 } });
    const spots: [number, number, number, number][] = []; for (let i = 0; i < 24; i++) { const u = (i + 0.5) / 24; spots.push([-8.4 + u * 20, 8.2 + sin(u * PI) * 1.6 + rnd(i) * 1.7, i % 3 ? -0.8 - rnd(i + 4) * 2 : -0.3, 4.8 + rnd(i + 2) * 2]); } this.crown = new Crown(P, this.g, 5, spots); this.rubble = card(P, this.g, 'leaves', 'rubble', -2.9, -0.15, { w: 3.2, rim: 2 });
  }
  update(k: number, cam: number, t: number) { this.g.visible = k > 0 && abs(L.fig - cam) < 34; if (!this.g.visible) return; const go = k < 1 ? 1 - k : 0; this.k.value = k >= 1 ? 1.2 : 0.08 + 0.95 * smooth(k * 1.05); this.wood.scale.set(1 - go * go * 0.35, 1 - go * go * 0.25, 1); this.wood.visible = k > 0.05; this.crown.update(k >= 1 ? 1 : max(0, (k - 0.35) / 0.65), -go * 3.4, t, go > 0 ? 1 : 0); this.rubble.scale.setScalar(max(0.001, smooth(k * 2))); this.g.rotation.z = go > 0 ? sin(t * 41) * 0.012 : 0; }
}

/** one bazaar canopy with its goods: pops up out of the street, and dips when it is bounced on */
export class Canopy {
  g = new T.Group(); private c: T.Mesh; private table: T.Mesh | null = null; private dip = 0; private dv = 0;
  constructor(P: Painter, sc: T.Object3D, x0: number, x1: number, readonly y: number, i: number) { this.g.position.set((x0 + x1) / 2, 0, 0); sc.add(this.g); if (i % 2 === 0 || y > 2.2) this.table = card(P, this.g, 'market', 'fruit', 0, -1.1, { w: min(2.5, x1 - x0 - 0.5), rim: 2, mirror: true }); this.c = card(P, this.g, 'market', `canopy${i % 5}`, 0, -0.25, { w: x1 - x0 + 0.3, h: y + 0.05, rim: 2, sx: 6, sy: 6, tint: i > 4 ? 0xffd0a0 : 0xffffff }); }
  update(u: number, dt: number) { const k = pop(u); this.g.visible = u > 0; if (!this.g.visible) return; this.dv += (-this.dip * 260 - this.dv * 11) * dt; this.dip += this.dv * dt; this.c.scale.set((0.3 + 0.7 * k) * (1 + this.dip * 0.25), max(0.001, k * (1 - this.dip / this.y)), 1); if (this.table) this.table.scale.setScalar(max(0.001, pop(u * 1.2 - 0.25))); }
  hit(v = 3.4) { this.dv = v; }
}

const INK = '#1a1830';
/** what E will do, as a small picture made from the game's own paintings: no words */
function picture(g: CanvasRenderingContext2D, P: Paints, kind: Kind | 'want' | 'wantBoth', nut: boolean) {
  const fill = (c: string) => { g.fillStyle = c; g.fill(); }, poly = (c: string, ...p: number[]) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); fill(c); }, line = (c: string, w: number, ...p: number[]) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
  const arrow = (x: number, y: number, up: boolean, c = '#d81e2c', k = 1) => { const s = (up ? -1 : 1) * k, w = k; g.save(); g.shadowColor = '#fff'; g.shadowBlur = 6; poly(c, x, y + s * 28, x + w * 24, y + s * 2, x + w * 10, y + s * 2, x + w * 10, y - s * 24, x - w * 10, y - s * 24, x - w * 10, y + s * 2, x - w * 24, y + s * 2); g.restore(); }, drop = (x: number, y: number, s: number) => { g.beginPath(); g.moveTo(x, y - s * 1.7); g.quadraticCurveTo(x + s * 1.2, y, x, y + s * 0.9); g.quadraticCurveTo(x - s * 1.2, y, x, y - s * 1.7); fill('#1f8fe0'); }, waves = (y: number, n = 2) => { for (let i = 0; i < n; i++) { g.strokeStyle = '#1f8fe0'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); for (let x = 34; x <= 158; x += 4) g[x === 34 ? 'moveTo' : 'lineTo'](x, y + i * 19 + sin(x * 0.13 + i * 2) * 5); g.stroke(); } };
  /** a painted piece, its middle at x, its foot at y */
  const paint = (sheet: string, name: string, x: number, y: number, w: number, h: number, crop = 1) => { const [sx, sy, sw, sh] = ART[sheet].r[name], k = min(w / sw, h / (sh * crop)); g.drawImage(P.image(sheet), sx, sy, sw, sh * crop, x - (sw * k) / 2, y - sh * crop * k, sw * k, sh * crop * k); };
  switch (kind) {
    case 'pick': if (nut) paint('nut', 'nut', 78, 166, 128, 150); else paint('leaves', 'tin', 78, 166, 118, 150); arrow(152, 92, true); break;
    // what an empty hole is short of: the plant in its tin, over the earth that is waiting for it
    case 'want': paint('leaves', 'earth', 92, 176, 140, 44); if (nut) paint('nut', 'nut', 92, 142, 110, 116); else paint('leaves', 'tin', 92, 142, 96, 118); break;
    case 'wantBoth': paint('leaves', 'earth', 92, 176, 140, 44); paint('leaves', 'tin', 58, 142, 70, 104); paint('nut', 'nut', 126, 142, 78, 92); break;
    case 'plant': paint('leaves', 'earth', 88, 174, 132, 60); if (nut) paint('nut', 'nut', 88, 146, 122, 118, 0.62); else paint('leaves', 'seedling', 88, 156, 116, 132, 0.8); arrow(156, 92, false, '#2a8f3a'); break;
    case 'pull': paint('leaves', 'earth', 84, 176, 126, 46); if (nut) paint('plants', 'palm1', 84, 160, 110, 146); else paint('leaves', 'sapling', 84, 160, 110, 148); arrow(154, 88, true); break;
    case 'boat': paint('props-a', 'sampan', 96, 132, 172, 80); waves(144, 2); poly('#2a8f3a', 74, 40, 112, 40, 112, 24, 144, 50, 112, 76, 112, 60, 74, 60); break;
    case 'tip': paint('props-b', 'bucketDown', 80, 124, 116, 104); for (const [x, y, s] of [[146, 104, 13], [158, 138, 14], [128, 148, 12]]) drop(x, y, s); waves(166, 1); break;
    case 'cord': poly('#2f86d8', 22, 34, 170, 34, 152, 72, 124, 58, 96, 76, 68, 58, 40, 72); line(INK, 7, 78, 66, 78, 116); g.strokeStyle = '#e2452a'; g.lineWidth = 11; g.beginPath(); g.arc(78, 132, 15, 0, PI * 2); g.stroke(); for (const [x, y] of [[124, 98], [146, 126], [118, 148]]) drop(x, y, 12); break;
    case 'drain': paint('props-b', 'drain', 96, 172, 140, 104); arrow(52, 44, false, '#1f8fe0', 0.9); arrow(142, 44, false, '#1f8fe0', 0.9); break;
    case 'fill': arrow(96, 58, true, '#1f8fe0'); for (const x of [40, 152]) drop(x, 84, 14); waves(122, 2); break;
    case 'stall': paint('market', 'fruit', 96, 172, 136, 126); paint('market', 'awning', 96, 74, 160, 60); break;
    case 'paint': paint('props-b', 'board', 88, 170, 140, 140); line('#9a6a3a', 13, 164, 36, 128, 80); poly('#c8ccd8', 132, 68, 140, 78, 124, 94, 116, 86); poly('#e8407a', 116, 86, 124, 94, 100, 112); break;
    case 'hens': paint('animals', 'cock', 96, 166, 150, 136); break;
    case 'cat': paint('animals', 'kittenWet', 78, 164, 104, 132); paint('props-b', 'saucer', 146, 166, 66, 30); break;
    case 'talk': g.beginPath(); g.roundRect(30, 40, 132, 84, 30); fill('#fff'); g.strokeStyle = INK; g.lineWidth = 6; g.stroke(); poly('#fff', 64, 116, 98, 116, 58, 152); line(INK, 6, 64, 124, 58, 152, 94, 125); for (const x of [66, 96, 126]) { g.beginPath(); g.arc(x, 82, 9, 0, PI * 2); fill(INK); } break;
    case 'give': paint('props-b', 'umbOpen', 96, 166, 160, 144); break;
  }
}
export const KINDS: readonly Kind[] = ['plant', 'pick', 'pull', 'boat', 'tip', 'cord', 'drain', 'fill', 'stall', 'paint', 'hens', 'cat', 'talk', 'give'];
const capTex = new Map<string, T.CanvasTexture>();
/** a key cap: a keyboard key with one letter or arrow on it; E has the picture of what it will do beside it */
export function keyCap(P: Paints, glyph: string, kind?: Kind | 'want' | 'wantBoth', nut = false) {
  const W = kind ? 372 : 192, key = kind ? kind + (nut ? 'Nut' : '') + (kind.startsWith('want') ? glyph : '') : glyph; let t = capTex.get(key);
  if (!t) { t = canvasTex(W, 192, (g) => { const r = (x: number, y: number, w: number, h: number, q: number, c: string) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, q); g.fill(); };
    if (kind) { g.save(); g.translate(180, 0); r(4, 8, 176, 172, 88, INK); r(12, 16, 160, 156, 78, '#ffe9b8'); g.translate(12, 12); g.scale(0.85, 0.85); picture(g, P, kind, nut); g.restore(); }
    r(16, 20, 160, 160, 34, INK); r(16, 12, 160, 152, 34, '#cfc8b4'); r(28, 18, 136, 128, 26, '#fffaf0'); g.fillStyle = INK; if (glyph === 'E') { g.font = '900 104px "Arial Rounded MT Bold", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('E', 96, 88); } else { g.translate(96, 82); g.rotate({ up: 0, right: PI / 2, down: PI, left: -PI / 2 }[glyph] ?? 0); g.beginPath(); g.moveTo(0, -46); g.lineTo(44, 4); g.lineTo(17, 4); g.lineTo(17, 44); g.lineTo(-17, 44); g.lineTo(-17, 4); g.lineTo(-44, 4); g.closePath(); g.fill(); } }); capTex.set(key, t); }
  const m = new T.Mesh(new T.PlaneGeometry(W / 192, 1), new T.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false })); m.renderOrder = 50; m.visible = false; return m;
}
export const dropCaps = () => { for (const t of capTex.values()) t.dispose(); capTex.clear(); };
