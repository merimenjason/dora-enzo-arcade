// Skyline Guardians: the city's models, drawn. Loads the six district GLBs (art/blender/skyline_city.py) and places every
// landmark, terrace, tree and mover from lib/skyline-districts.ts. Draw calls are the cost, so each district's static
// models are baked into one mesh per material; the Supertree crowns, the trucks and boats are instanced; the big
// landmarks swap to their -lod1 model beyond 180 m; and a district more than 450 m from the camera is hidden. The
// moving parts: the Flyer's wheel (turned by flyerSpin, the same angle the engine uses for the cat on its capsule), the
// Merlion's spout, the boats bobbing and the traffic and the MRT along their paths, and the water's scrolling ripples.
import * as T from 'three/webgpu';
import type { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DISTRICTS, rowUnits, type Bounds, type DistrictId, type Mover } from './skyline-districts';
import { ESPLANADE, SUPERTREES } from './skyline-game';
import { FLYER, flyerSpin } from './skyline-free';

const art = (n: string) => `/art/skyline/${n}`;
/** material names that have a webp of their own (the rest are flat colours, or carry their painting in the glb) */
const TEX = new Set(['bark', 'bridge-iron', 'bumboat', 'bus', 'canopy', 'car', 'cloud-forest', 'colonial', 'dome-glass', 'esplanade', 'glass-a', 'glass-b', 'glass-c', 'glass-d', 'gopuram', 'grass', 'hawker-roof', 'hdb', 'hd-esplanade-glass', 'hd-frp', 'hd-fullerton-wall', 'hd-mbs-glass', 'hd-temple-roof', 'hd-temple-wall', 'indoor-stadium', 'lotus', 'mbs-facade', 'mrt', 'palm', 'peoples-park', 'pinnacle', 'plaza', 'raintree', 'roof', 'roof-tile', 'scales', 'shophouse-a', 'shophouse-b', 'shophouse-c', 'shophouse-d', 'skypark-top', 'stadium', 'steel', 'stone', 'supertree', 'supertree-lattice', 'temple-red', 'warehouse', 'waterfall']);
/** leaf cards and the lattice: cut out by the webp's alpha, both sides, and not toon (the outline pass would draw the whole card) */
const ALPHA = new Set(['raintree', 'palm', 'supertree-lattice']);
const LODS = new Set(['merlion', 'mbs', 'artscience', 'helix', 'anderson', 'fullerton', 'mariamman', 'buddha-tooth', 'flyer', 'flyer-terminal', 'stadium', 'flower-dome', 'cloud-forest']);
/** the landmarks round's detailed models, one glb each in hd/ (docs/skyline-landmarks.md) */
const HD = ['merlion', 'mbs', 'esplanade', 'helix', 'artscience', 'fullerton', 'buddha-tooth', 'mariamman', 'flyer', 'stadium'];
export const LOD_AT = 180, CULL_AT = 450;
type Toon = (map: T.Texture | null, color: number, rim: number, extra?: Partial<T.MeshToonNodeMaterialParameters>) => T.Material;
type Run = { m: Mover; parts: T.InstancedMesh[]; pts: T.Vector3[]; cum: number[]; len: number; boat: boolean };
const dummy = new T.Object3D();

/** a copy of a geometry with plain float position, normal and uv, moved by `m` (the glbs are quantised by meshopt) */
function flat(g: T.BufferGeometry, m: T.Matrix4) {
  const n = g.attributes.position.count, out = new T.BufferGeometry();
  const copy = (a: T.BufferAttribute | T.InterleavedBufferAttribute | undefined, size: number) => {
    const f = new Float32Array(n * size); if (a) for (let i = 0; i < n; i++) { f[i * size] = a.getX(i); f[i * size + 1] = a.getY(i); if (size > 2) f[i * size + 2] = a.getZ(i); }
    return new T.BufferAttribute(f, size);
  };
  out.setAttribute('position', copy(g.attributes.position as T.BufferAttribute, 3)); out.setAttribute('uv', copy(g.attributes.uv as T.BufferAttribute | undefined, 2));
  if (g.attributes.normal) out.setAttribute('normal', copy(g.attributes.normal as T.BufferAttribute, 3));
  const idx = new Uint32Array(g.index ? g.index.count : n); for (let i = 0; i < idx.length; i++) idx[i] = g.index ? g.index.getX(i) : i; out.setIndex(new T.BufferAttribute(idx, 1));
  out.applyMatrix4(m); if (!g.attributes.normal) out.computeVertexNormals(); return out;
}

export class City {
  groups: { id: DistrictId; g: T.Group; b: Bounds }[] = [];
  private files: Record<string, GLTF> = {}; private mats = new Map<string, T.Material>(); private texs = new Map<string, T.Texture>();
  private runs: Run[] = []; private crowns: { near: T.InstancedMesh[]; far: T.InstancedMesh[]; at: [number, number, number, number][] } = { near: [], far: [], at: [] };
  private wheels: T.Object3D[] = []; private spout: T.Object3D | null = null; private ripples: T.Texture[] = [];
  /** the water: the river's ribbon and the basin, with ripples that scroll */
  waterBay!: T.Material;

  constructor(private scene: T.Scene, private loader: GLTFLoader, private toon: Toon, private loadTex: T.TextureLoader) {}

  async load() {
    const names = ['bay', 'river', 'chinatown', 'kallang', 'gardens', 'props', ...HD.map((n) => `hd/${n}`)];
    const got = await Promise.all(names.map((n) => this.loader.loadAsync(art(`${n}.glb`)))); names.forEach((n, i) => (this.files[n] = got[i]));
    this.build();
  }
  /** a texture for a stripped glb material: one repeat per tile, as the glb's uvs are in tile units, and not flipped (an hd-x tile is hd/x.webp) */
  private tex(n: string, flip = false) {
    const key = `${n}:${flip}`; let t = this.texs.get(key); if (t) return t;
    t = this.loadTex.load(art(n.startsWith('hd-') ? `hd/${n.slice(3)}.webp` : `${n}.webp`)); t.flipY = flip; t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; this.texs.set(key, t); return t;
  }
  /** one shared material per glb material name */
  private mat(old: T.MeshStandardMaterial): T.Material {
    const n = old.name; let m = this.mats.get(n); if (m) return m;
    const map = old.map ?? (TEX.has(n) ? this.tex(n) : null);
    if (n === 'c-light') m = new T.MeshBasicNodeMaterial({ color: old.emissive && old.emissive.getHex() ? old.emissive : old.color });
    else if (n === 'c-water') m = new T.MeshStandardNodeMaterial({ color: old.color, transparent: true, opacity: 0.7, roughness: 0.25, metalness: 0.1 });
    // the Merlion's jet: white water, a little see-through, lit like the toon world so it doesn't read as a grey pipe
    else if (n === 'c-jet') m = this.toon(null, 0xf2fbff, 0.6, { transparent: true, opacity: 0.86, depthWrite: false });
    else if (n === 'glass-clear') m = this.toon(null, old.color.getHex(), 0.4, { transparent: true, opacity: 0.35, depthWrite: false });
    else if (ALPHA.has(n)) m = new T.MeshLambertNodeMaterial({ map, alphaTest: 0.5, side: T.DoubleSide, color: n === 'supertree-lattice' ? 0xf4d4ff : 0xffffff });
    else m = this.toon(map, map ? 0xffffff : old.color.getHex(), n.startsWith('c-') ? 0.15 : 0.25);
    this.mats.set(n, m); return m;
  }
  /** a node from a glb, copied: 'file#node' */
  private node(model: string) {
    const [f, nm] = model.replace('.glb', '').split('#'), o = this.files[f]?.scene.getObjectByName(nm); if (!o) throw new Error(`no ${model}`);
    return o.clone(true);
  }
  private placed(model: string, x: number, y: number, z: number, yaw: number, sy = 1) { const o = this.node(model); o.position.set(x, y, z); o.rotation.set(0, yaw, 0); o.scale.y *= sy; o.updateMatrixWorld(true); return o; }
  /** every mesh in `o` into the per-material buckets, in world space */
  private bake(o: T.Object3D, into: Map<T.Material, T.BufferGeometry[]>) {
    o.updateMatrixWorld(true);
    o.traverse((c) => { const m = c as T.Mesh; if (!m.isMesh) return; const mat = this.mat(m.material as T.MeshStandardMaterial); let l = into.get(mat); if (!l) into.set(mat, (l = [])); l.push(flat(m.geometry, m.matrixWorld)); });
  }
  /** a node's meshes as instanced meshes, one per material, `n` instances */
  private instanced(model: string, n: number) {
    const o = this.node(model); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.updateMatrixWorld(true); const out: T.InstancedMesh[] = [];
    o.traverse((c) => { const m = c as T.Mesh; if (!m.isMesh) return; const im = new T.InstancedMesh(flat(m.geometry, m.matrixWorld), this.mat(m.material as T.MeshStandardMaterial), n); im.receiveShadow = true; im.frustumCulled = false; out.push(im); });
    return out;
  }

  private build() {
    for (const d of DISTRICTS) {
      const g = new T.Group(); g.name = d.id; this.scene.add(g); this.groups.push({ id: d.id, g, b: d.bounds });
      const bucket = new Map<T.Material, T.BufferGeometry[]>();
      let dome = 0;
      for (const l of [...d.landmarks, ...d.fillers]) {
        const nm = l.model.split('#')[1];
        if (nm === 'supertree-trunk') { this.bake(this.placed(l.model, l.x, 0, l.z, l.yaw, l.y / 30), bucket); this.crowns.at.push([l.x, l.y - 3, l.z, l.yaw]); continue; }
        if (nm === 'skyway') { this.bake(this.node(l.model), bucket); continue; }
        if (nm === 'esplanade-dome') { const e = ESPLANADE.domes[dome], o = this.placed(l.model, e.x, 0, e.z, 0); o.scale.set(...ESPLANADE.draw[dome++]); this.bake(o, bucket); continue; }
        if (LODS.has(nm)) {
          const lod = new T.LOD(), near = this.dress(this.node(l.model)), far = this.dress(this.node(`${l.model}-lod1`)); near.position.set(0, 0, 0); far.position.set(0, 0, 0);
          lod.addLevel(near, 0); lod.addLevel(far, LOD_AT); lod.position.set(l.x, l.y, l.z); lod.rotation.y = l.yaw; g.add(lod);
          if (nm === 'merlion') { const s = this.dress(this.placed('hd/merlion.glb#merlion-spout', l.x, l.y, l.z, l.yaw)); g.add(s); this.spout = s; }
          // the Flyer's wheel is a child on both levels: turn both, so it keeps turning from afar
          if (nm === 'flyer') for (const w of [near.getObjectByName('flyer-wheel'), far.getObjectByName('flyer-wheel-lod1')]) if (w) this.wheels.push(w);
          continue;
        }
        this.bake(this.placed(l.model, l.x, l.y, l.z, l.yaw), bucket);
      }
      for (const r of d.rows) for (const u of rowUnits(r)) this.bake(this.placed(`props.glb#${u.look}`, u.x, 0, u.z, u.yaw), bucket);
      for (const tr of d.trees) tr.at.forEach(([x, z], i) => this.bake(this.placed(`props.glb#${tr.kind}`, x, 0, z, i * 2.1 + x * 0.1), bucket));
      for (const [m, gs] of bucket) { const me = new T.Mesh(mergeGeometries(gs), m); me.receiveShadow = true; g.add(me); for (const q of gs) q.dispose(); }
      for (const m of d.movers) this.mover(m, g);
      if (d.id === 'gardens') this.crownsIn(g);
    }
  }
  private dress(o: T.Object3D) { o.traverse((c) => { const m = c as T.Mesh; if (m.isMesh) { m.material = this.mat(m.material as T.MeshStandardMaterial); m.receiveShadow = true; } }); return o; }
  /** the Supertree crowns, the old six's too: two instanced sets, the full crown near and the -lod1 one far */
  private crownsIn(g: T.Group) {
    for (const [x, z, h] of SUPERTREES) if (!this.crowns.at.some(([cx, , cz]) => cx === x && cz === z)) this.crowns.at.push([x, h - 3, z, 0]);
    const n = this.crowns.at.length; this.crowns.near = this.instanced('gardens.glb#supertree-crown', n); this.crowns.far = this.instanced('gardens.glb#supertree-crown-lod1', n);
    for (const im of [...this.crowns.near, ...this.crowns.far]) { im.count = 0; g.add(im); }
    // the camera's raycast meets the near crowns: their bounds span the whole grove (a sphere taken while count is 0 would
    // be empty and the ray would skip them), and each crown's own reach for the fade below
    for (const im of this.crowns.near) im.boundingSphere = new T.Sphere(new T.Vector3(160, 40, 60), 160);
    const b = new T.Box3(); for (const im of this.crowns.near) { im.geometry.computeBoundingBox(); b.union(im.geometry.boundingBox!); }
    this.crownReach = { y0: b.min.y, y1: b.max.y, r: Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) };
  }
  private crownReach = { y0: 0, y1: 4, r: 5.7 };
  /** the near Supertree crowns, solid to the chase camera (they are instanced, so a plain mesh list misses them) */
  crownSolids(): T.Object3D[] { return this.groups.find((d) => d.id === 'gardens')?.g.visible ? this.crowns.near : []; }
  private mover(m: Mover, g: T.Group) {
    const pts = m.path.map(([x, y, z]) => new T.Vector3(x, y, z)); if (!m.pingpong) pts.push(pts[0].clone());
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
    const parts = this.instanced(`props.glb#${m.kind}`, m.count); for (const p of parts) g.add(p);
    this.runs.push({ m, parts, pts, cum, len: cum[cum.length - 1], boat: m.kind === 'bumboat' });
  }
  private at(r: Run, s: number, out: T.Vector3) {
    let i = 1; while (i < r.cum.length - 1 && r.cum[i] < s) i++; const a = r.pts[i - 1], b = r.pts[i], u = (s - r.cum[i - 1]) / Math.max(1e-6, r.cum[i] - r.cum[i - 1]);
    return { p: out.copy(a).lerp(b, Math.min(1, Math.max(0, u))), dx: b.x - a.x, dz: b.z - a.z };
  }

  /** each frame: cull far districts, the Supertree crowns' level of detail, the movers, the wheel, the spout and the water */
  update(ticks: number, t: number, cam: T.Vector3) {
    for (const d of this.groups) { const dx = Math.max(d.b.x0 - cam.x, 0, cam.x - d.b.x1), dz = Math.max(d.b.z0 - cam.z, 0, cam.z - d.b.z1); d.g.visible = d.id === 'bay' || Math.hypot(dx, dz) < CULL_AT; }
    const gardens = this.groups.find((d) => d.id === 'gardens')!.g;
    if (gardens.visible) {
      let nn = 0, nf = 0;
      for (const [x, y, z, yaw] of this.crowns.at) {
        // a camera at a crown (inside its box, give or take 0.6 m) would clip its near face and see the outline pass's dark shell from inside (a
        // black wedge filled the view under a crown): that crown is left out until the camera is clear of it
        const cr = this.crownReach; if (cam.y > y + cr.y0 - 0.6 && cam.y < y + cr.y1 + 0.6 && Math.hypot(x - cam.x, z - cam.z) < cr.r + 0.6) continue;
        dummy.position.set(x, y, z); dummy.rotation.set(0, yaw, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); const near = Math.hypot(x - cam.x, y - cam.y, z - cam.z) < LOD_AT;
        for (const im of near ? this.crowns.near : this.crowns.far) im.setMatrixAt(near ? nn : nf, dummy.matrix); if (near) nn++; else nf++;
      }
      for (const im of this.crowns.near) { im.count = nn; im.instanceMatrix.needsUpdate = true; } for (const im of this.crowns.far) { im.count = nf; im.instanceMatrix.needsUpdate = true; }
    }
    const v = new T.Vector3();
    for (const r of this.runs) {
      if (!r.parts[0].parent?.visible) continue;
      for (let k = 0; k < r.m.count; k++) {
        let s = t * r.m.speed + (k * (r.m.pingpong ? 2 : 1) * r.len) / r.m.count, back = false;
        if (r.m.pingpong) { s %= 2 * r.len; if (s > r.len) { s = 2 * r.len - s; back = true; } } else s %= r.len;
        const { p, dx, dz } = this.at(r, s, v), sx = back ? -dx : dx, sz = back ? -dz : dz;
        // the model's length runs along its local x: turn that onto the way it is going
        dummy.position.copy(p); dummy.rotation.set(r.boat ? Math.sin(t * 1.6 + k) * 0.04 : 0, Math.atan2(-sz, sx), 0); dummy.scale.setScalar(1);
        if (r.boat) dummy.position.y += Math.sin((t / 4) * Math.PI * 2 + k * 2) * 0.12; // the bumboat's 4 s bob
        dummy.updateMatrix(); for (const im of r.parts) { im.setMatrixAt(k, dummy.matrix); im.instanceMatrix.needsUpdate = true; }
      }
    }
    for (const w of this.wheels) w.rotation.z = flyerSpin(ticks);
    if (this.spout) { const k = 1 + Math.sin(t * 5) * 0.04; this.spout.scale.set(k, 1, 1 + Math.sin(t * 5 + 1) * 0.03); }
    for (const [i, r] of this.ripples.entries()) { r.offset.x = t * (i ? 0.006 : 0.01); r.offset.y = t * (i ? -0.004 : 0.007); }
  }
  /** the Singapore River as a ribbon along its centre line, the Kallang Basin, and the roads */
  water(normal: T.Texture, riverMap: T.Texture, bayMap: T.Texture) {
    this.ripples.push(normal);
    // the river wears the bay's teal water (its own green-teal painting read as a lawn from the air), a touch greener
    const wm = (map: T.Texture, color: number) => new T.MeshStandardNodeMaterial({ map, normalMap: normal, normalScale: new T.Vector2(0.6, 0.6), roughness: 0.3, metalness: 0.1, color });
    const riverM = wm(riverMap, 0xd0f0ec), basinM = wm(bayMap, 0xd8f4ff), road = this.toon(this.tex('road', true), 0xffffff, 0);
    for (const d of DISTRICTS) {
      const g = this.groups.find((q) => q.id === d.id)!.g;
      for (const w of d.water) {
        if (w.k === 'ellipse') { if (d.id === 'bay') continue; const o = new T.Mesh(new T.CircleGeometry(1, 64).rotateX(-Math.PI / 2), basinM); o.scale.set(w.rx, 1, w.rz); o.position.set(w.x, 0.03, w.z); o.receiveShadow = true; g.add(o); continue; }
        g.add(this.ribbon(w.pts, w.w, 0.025, riverM, 24));
      }
      for (const r of d.roads) g.add(this.ribbon(r.pts, r.w, 0.02, road, 12));
    }
  }
  /** a flat strip `w` wide along a line, its uvs running along it (one repeat every `tile` metres) */
  private ribbon(pts: [number, number][], w: number, y: number, m: T.Material, tile: number) {
    const pos: number[] = [], uv: number[] = [], idx: number[] = []; let s = 0;
    pts.forEach(([x, z], i) => {
      const [px, pz] = pts[Math.max(0, i - 1)], [nx, nz] = pts[Math.min(pts.length - 1, i + 1)], dx = nx - px, dz = nz - pz, L = Math.hypot(dx, dz) || 1, ox = (-dz / L) * w / 2, oz = (dx / L) * w / 2;
      if (i) s += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
      pos.push(x + ox, y, z + oz, x - ox, y, z - oz); uv.push(0, s / tile, w / tile, s / tile);
      if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    });
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    if (geo.attributes.normal.getY(0) < 0) { geo.setIndex(idx.map((_, k) => idx[k - (k % 3) + [0, 2, 1][k % 3]])); geo.computeVertexNormals(); }
    const o = new T.Mesh(geo, m); o.receiveShadow = true; return o;
  }
  /** every shared glb material by its name (the night sky swaps the facades' paintings: lib/skyline-night-scene.ts) */
  materials() { return [...this.mats].map(([name, m]) => ({ name, m })); }
  /** the wheel's hub and the angle it is at, for checks */
  flyer() { return { hub: [FLYER.x, FLYER.y, FLYER.z], angle: this.wheels[0]?.rotation.z ?? null, wheels: this.wheels.map((w) => w.rotation.z) }; }
}
