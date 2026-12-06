// Skyline Guardians: the city's models, drawn. Loads the district GLBs (art/blender/skyline_city.py and, for the chapters
// round, art/blender/skyline_<district>.py) and places every landmark, terrace, tree and mover from lib/skyline-districts.ts.
// Draw calls are the cost, so each district's static models are baked into one mesh per material; the Supertree crowns,
// the trucks, boats, cable cars, planes and bikes are instanced; the big landmarks swap to their -lod1 model beyond 180 m;
// and a district (or, for a district longer than 320 m, each of its culling cells) more than 450 m from the camera is
// hidden. The moving parts: the Flyer's wheel (turned by flyerSpin, the same angle the engine uses for the cat on its
// capsule), the Merlion's spout, the boats bobbing, the cable cars swaying, the planes climbing, the traffic, the MRT and
// the bikes along their paths, and the water's scrolling ripples.
//
// A district that is not ready is not drawn, except for a chapter set in it (ChapterGame flies over its own district before
// it is ready): the scene asks for it with `ensure` and shows it with `extra`. A new district's glb, or a node in it, that
// has not landed yet is skipped (its art packet may lag its data), so a district can be tested before its art is in.
import * as T from 'three/webgpu';
import type { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { DISTRICTS, NEW_DISTRICTS, districtById, liveDistricts, rowUnits, type Bounds, type District, type DistrictId, type DShape, type Mover } from './skyline-districts';
import { ESPLANADE, SUPERTREES } from './skyline-game';
import { FLYER, flyerSpin } from './skyline-free';

const art = (n: string) => `/art/skyline/${n}`;
/** material names that have a webp of their own in public/art/skyline/ (the rest are flat colours, or carry their painting
 *  in the glb). Marina Bay's list is the five first districts' together; a new district's tiles are in its own folder
 *  (public/art/skyline/<id>/<tile>.webp), so they are looked up by the glb they come from (`tileOf`) */
const TEX = new Set(DISTRICTS.filter((d) => !NEW_DISTRICTS.includes(d.id)).flatMap((d) => d.tex));
/** leaf cards and the lattice: cut out by the webp's alpha, both sides, and not toon (the outline pass would draw the whole card) */
const ALPHA = new Set(['raintree', 'palm', 'supertree-lattice']);
/** the models drawn with a far level, the node's -lod1 copy (each district lists its own in `lods`) */
const LODS = new Set(DISTRICTS.flatMap((d) => d.lods));
/** the landmarks round's detailed models, one glb each in hd/ (docs/skyline-landmarks.md) */
const HD = ['merlion', 'mbs', 'esplanade', 'helix', 'artscience', 'fullerton', 'buddha-tooth', 'mariamman', 'flyer', 'stadium'];
/** the chapters round's movers, which are not in props.glb: the node in their district's glb (docs/skyline-chapters.md, "Art
 *  list"), else a plain stand-in built here until that glb lands */
/** where a shophouse-row look is modelled: Rochor's murals are in its own glb, the rest in props.glb */
const rowLook = (look: string) => (look.startsWith('mural-') ? `rochor.glb#${look}` : `props.glb#${look}`);
const MOVER_NODE: Partial<Record<Mover['kind'], string>> = { cablecar: 'sentosa.glb#cable-cabin', plane: 'changi.glb#jet', bike: 'eastcoast.glb#bike' };
/** the chapters' rigs and props in public/art/skyline/kaki/ (packets K1 and K2), by bare name: `file` adds the .glb itself,
 *  so 'kaki.glb' would ask for kaki.glb.glb (a quiet 404, as these are optional) */
const KAKI = ['kaki', 'props-story', 'rig-tug', 'rig-locker', 'rig-kite', 'rig-crawler', 'rig-lifter', 'rig-ribbon', 'rig-spray', 'rig-bottler'];
export const LOD_AT = 180, CULL_AT = 450;
type Toon = (map: T.Texture | null, color: number, rim: number, extra?: Partial<T.MeshToonNodeMaterialParameters>) => T.Material;
type Run = { m: Mover; parts: T.InstancedMesh[]; pts: T.Vector3[]; cum: number[]; len: number; boat: boolean };
/** a group the city culls: a district, one culling cell of a long one, or a long one's district-wide water and roads */
export type Cell = { id: DistrictId; g: T.Group; b: Bounds; extra: boolean };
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
const distTo = (b: Bounds, x: number, z: number) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1));

export class City {
  groups: Cell[] = [];
  private files: Record<string, GLTF | null> = {}; private mats = new Map<string, T.Material>(); private texs = new Map<string, T.Texture>();
  private runs: Run[] = []; private crowns: { near: T.InstancedMesh[]; far: T.InstancedMesh[]; at: [number, number, number, number][] } = { near: [], far: [], at: [] };
  private wheels: T.Object3D[] = []; private spinners: T.Object3D[] = []; private vortex: T.Texture | null = null; private spout: T.Object3D | null = null; private ripples: T.Texture[] = [];
  private built = new Set<DistrictId>(); private shown = new Set<DistrictId>(); private waterKit: { riverM: T.Material; basinM: T.Material; road: T.Material } | null = null;
  /** the shells (Jewel's dome) a loaded model draws, so the scene doesn't draw them again */
  modelled = new Set<DShape>();
  /** the water: the river's ribbon and the basin, with ripples that scroll */
  waterBay!: T.Material;

  constructor(private scene: T.Scene, private loader: GLTFLoader, private toon: Toon, private loadTex: T.TextureLoader) {}

  async load() {
    const names = ['props', ...HD.map((n) => `hd/${n}`), ...liveDistricts().map((d) => d.id)];
    const got = await Promise.all(names.map((n) => this.file(n))); void got;
    for (const d of liveDistricts()) this.build(d, false);
  }
  /** a glb by name, loaded once; a new district's that is not there yet is null (the old ones must load) */
  private async file(n: string): Promise<GLTF | null> {
    if (n in this.files) return this.files[n];
    const optional = (NEW_DISTRICTS as string[]).includes(n) || n.startsWith('kaki/');
    try { this.files[n] = await this.loader.loadAsync(art(`${n}.glb`)); } catch (e) { if (!optional) throw e; this.files[n] = null; }
    return this.files[n];
  }
  /** a district that is not ready, built for a chapter set in it: its rows, trees and movers, and its glb's models once its
   *  art has landed (its art packet lists its tiles in `tex` then; before that the glb is not asked for, as a 404 is a page
   *  error to the browser checks) */
  async ensure(ids: DistrictId[]) {
    for (const id of ids) {
      if (this.built.has(id)) continue; this.built.add(id); const d = districtById(id);
      if (d.tex.length) await this.file(d.id); this.build(d, true);
      if (this.waterKit) this.waterOf(d);
    }
  }
  /** which not-ready districts to show (a chapter's own); every other extra is hidden */
  extra(ids: DistrictId[]) { this.shown = new Set(ids); }
  /** a texture for a stripped glb material: one repeat per tile, as the glb's uvs are in tile units, and not flipped (an hd-x tile is hd/x.webp) */
  private tex(n: string, flip = false) {
    const key = `${n}:${flip}`; let t = this.texs.get(key); if (t) return t;
    t = this.loadTex.load(art(n.startsWith('hd-') ? `hd/${n.slice(3)}.webp` : `${n}.webp`)); t.flipY = flip; t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; this.texs.set(key, t); return t;
  }
  /** a material's tile and the key it is shared under: a new district's own tiles are '<id>/<tile>' (their own folder) */
  private tileOf(n: string, src: string): string | null {
    const d = (NEW_DISTRICTS as string[]).includes(src) ? districtById(src as DistrictId) : null;
    if (d?.tex.includes(n)) return `${d.id}/${n}`;
    return TEX.has(n) ? n : null;
  }
  /** one shared material per glb material name (per district folder for a new district's tiles) */
  private mat(old: T.MeshStandardMaterial, src = ''): T.Material {
    // (a new district's flat colours are its own too, so two districts' 'c-roof' can differ)
    const n = old.name, tile = old.map ? null : this.tileOf(n, src), key = tile ?? ((NEW_DISTRICTS as string[]).includes(src) ? `${src}:${n}` : n); let m = this.mats.get(key); if (m) return m;
    const map = old.map ?? (tile ? this.tex(tile) : null);
    if (n === 'c-light') m = new T.MeshBasicNodeMaterial({ color: old.emissive && old.emissive.getHex() ? old.emissive : old.color });
    else if (n === 'c-water') m = new T.MeshStandardNodeMaterial({ color: old.color, transparent: true, opacity: 0.7, roughness: 0.25, metalness: 0.1 });
    // the Merlion's jet: white water, a little see-through, lit like the toon world so it doesn't read as a grey pipe
    else if (n === 'c-jet') m = this.toon(null, 0xf2fbff, 0.6, { transparent: true, opacity: 0.86, depthWrite: false });
    else if (n === 'glass-clear' || n === 'jewel-glass') m = this.toon(map, map ? 0xffffff : old.color.getHex(), 0.4, { transparent: true, opacity: n === 'jewel-glass' ? 0.55 : 0.35, depthWrite: false, side: n === 'jewel-glass' ? T.DoubleSide : T.FrontSide });
    else if (ALPHA.has(n)) m = new T.MeshLambertNodeMaterial({ map, alphaTest: 0.5, side: T.DoubleSide, color: n === 'supertree-lattice' ? 0xf4d4ff : 0xffffff });
    else m = this.toon(map, map ? 0xffffff : old.color.getHex(), n.startsWith('c-') ? 0.15 : 0.25);
    this.mats.set(key, m); return m;
  }
  /** a node from a glb, copied: 'file#node'; null if the file or node is not there */
  private find(model: string) {
    const [f, nm] = model.replace('.glb', '').split('#'), o = this.files[f]?.scene.getObjectByName(nm); if (!o) return null;
    let skinned = false; o.traverse((q) => { if ((q as T.SkinnedMesh).isSkinnedMesh) skinned = true; });
    // a rigged model keeps its skeleton (and its glb's clips, on `animations`, for the drawer's mixer)
    const c = skinned ? cloneSkinned(o) : o.clone(true); c.traverse((q) => (q.userData.src = f)); if (skinned) c.animations = this.files[f]!.animations; return c;
  }
  private exists(model: string) { const [f, nm] = model.replace('.glb', '').split('#'); return !!this.files[f]?.scene.getObjectByName(nm); }
  private node(model: string) { const o = this.find(model); if (!o) throw new Error(`no ${model}`); return o; }
  private placed(model: string, x: number, y: number, z: number, yaw: number, sy = 1) { const o = this.node(model); o.position.set(x, y, z); o.rotation.set(0, yaw, 0); o.scale.y *= sy; o.updateMatrixWorld(true); return o; }
  private matOf(c: T.Mesh) { return this.mat(c.material as T.MeshStandardMaterial, String(c.userData.src ?? '')); }
  /** every mesh in `o` into the per-material buckets, in world space */
  private bake(o: T.Object3D, into: Map<T.Material, T.BufferGeometry[]>) {
    o.updateMatrixWorld(true);
    o.traverse((c) => { const m = c as T.Mesh; if (!m.isMesh) return; const mat = this.matOf(m); let l = into.get(mat); if (!l) into.set(mat, (l = [])); l.push(flat(m.geometry, m.matrixWorld)); });
  }
  /** a node's meshes as instanced meshes, one per material, `n` instances */
  private instancedOf(o: T.Object3D, n: number) {
    o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.updateMatrixWorld(true); const out: T.InstancedMesh[] = [];
    o.traverse((c) => { const m = c as T.Mesh; if (!m.isMesh) return; const im = new T.InstancedMesh(flat(m.geometry, m.matrixWorld), this.matOf(m), n); im.receiveShadow = true; im.frustumCulled = false; out.push(im); });
    return out;
  }
  private instanced(model: string, n: number) { return this.instancedOf(this.node(model), n); }

  /** a district's models: one group per culling cell (each baked into one mesh per material), plus a district-wide group
   *  for a long district's water and roads. A new district's glb or node that is missing is skipped */
  private build(d: District, extra: boolean) {
    this.built.add(d.id); const isNew = NEW_DISTRICTS.includes(d.id), missing: string[] = [];
    const cells = d.cells.length ? d.cells : [d.bounds];
    const gs = cells.map((b, i) => { const g = new T.Group(); g.name = cells.length > 1 ? `${d.id}-${i}` : d.id; this.scene.add(g); this.groups.push({ id: d.id, g, b, extra }); return g; });
    const buckets = cells.map(() => new Map<T.Material, T.BufferGeometry[]>());
    // the cell a spot belongs to: the one holding it, else the nearest
    const cellOf = (x: number, z: number) => { let best = 0, bd = Infinity; cells.forEach((b, i) => { const q = distTo(b, x, z); if (q < bd) { bd = q; best = i; } }); return best; };
    const has = (model: string) => { const ok = this.exists(model); if (!ok) missing.push(model); return ok; };
    let dome = 0;
    for (const l of [...d.landmarks, ...d.fillers]) {
      if (isNew && !has(l.model)) continue;
      const nm = l.model.split('#')[1], c = cellOf(l.x, l.z), bucket = buckets[c], g = gs[c];
      for (const s of l.solids) if (s.k === 'shell') this.modelled.add(s);
      if (nm === 'supertree-trunk') { this.bake(this.placed(l.model, l.x, 0, l.z, l.yaw, l.y / 30), bucket); this.crowns.at.push([l.x, l.y - 3, l.z, l.yaw]); continue; }
      if (nm === 'skyway') { this.bake(this.node(l.model), bucket); continue; }
      if (nm === 'esplanade-dome') { const e = ESPLANADE.domes[dome], o = this.placed(l.model, e.x, 0, e.z, 0); o.scale.set(...ESPLANADE.draw[dome++]); this.bake(o, bucket); continue; }
      if (LODS.has(nm) && this.exists(`${l.model}-lod1`)) {
        const lod = new T.LOD(), near = this.dress(this.node(l.model)), far = this.dress(this.node(`${l.model}-lod1`)); near.position.set(0, 0, 0); far.position.set(0, 0, 0);
        lod.addLevel(near, 0); lod.addLevel(far, LOD_AT); lod.position.set(l.x, l.y, l.z); lod.rotation.y = l.yaw; g.add(lod);
        if (nm === 'merlion') { const s = this.dress(this.placed('hd/merlion.glb#merlion-spout', l.x, l.y, l.z, l.yaw)); g.add(s); this.spout = s; }
        // the Flyer's wheel is a child on both levels: turn both, so it keeps turning from afar
        if (nm === 'flyer') for (const w of [near.getObjectByName('flyer-wheel'), far.getObjectByName('flyer-wheel-lod1')]) if (w) this.wheels.push(w);
        // the Universal Studios globe's ring turns on both levels too
        if (nm === 'uss-globe') for (const r of [near.getObjectByName('uss-ring'), far.getObjectByName('uss-ring-lod1')]) if (r) this.spinners.push(r);
        continue;
      }
      this.bake(this.placed(l.model, l.x, l.y, l.z, l.yaw), bucket);
    }
    // a district's cables (the cable cars' lines): its glb's 1 m 'cable-span' stretched along each span, point to point
    const span = `${d.id}.glb#cable-span`;
    for (const line of d.cables ?? []) if (this.exists(span)) for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]], o = this.node(span); o.position.set(...a); o.lookAt(b[0], b[1], b[2]); o.scale.z = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      this.bake(o, buckets[cellOf((a[0] + b[0]) / 2, (a[2] + b[2]) / 2)]);
    }
    for (const r of d.rows) for (const u of rowUnits(r)) { const lm = rowLook(u.look); if (!isNew || has(lm)) this.bake(this.placed(lm, u.x, 0, u.z, u.yaw), buckets[cellOf(u.x, u.z)]); }
    for (const tr of d.trees) tr.at.forEach(([x, z], i) => this.bake(this.placed(`props.glb#${tr.kind}`, x, 0, z, i * 2.1 + x * 0.1), buckets[cellOf(x, z)]));
    buckets.forEach((bucket, c) => { for (const [m, gs2] of bucket) { const me = new T.Mesh(mergeGeometries(gs2), m); me.receiveShadow = true; gs[c].add(me); for (const q of gs2) q.dispose(); } });
    // a mover whose path crosses cells goes in the district-wide group, so it isn't hidden with one cell while it is in another
    for (const m of d.movers) { const cs = new Set(m.path.map(([x, , z]) => cellOf(x, z))); this.mover(m, cs.size > 1 ? this.wide(d) : gs[[...cs][0]]); }
    if (d.id === 'changi') { const v = this.mats.get('changi/vortex-water') as T.MeshStandardMaterial | undefined; this.vortex = v?.map ?? null; }
    if (d.id === 'gardens') this.crownsIn(gs[0]);
    if (missing.length) console.warn(`skyline city: ${d.id} is drawn without ${missing.length} model(s) not in its glb yet (${[...new Set(missing)].slice(0, 6).join(', ')})`);
  }
  /** the group a district's water and roads go in: its own (one cell), or a district-wide one (a long district) */
  private wide(d: District) {
    const own = this.groups.filter((q) => q.id === d.id); if (!d.cells.length) return own[0].g;
    const w = own.find((q) => q.g.name === `${d.id}-wide`); if (w) return w.g;
    const g = new T.Group(); g.name = `${d.id}-wide`; this.scene.add(g); this.groups.push({ id: d.id, g, b: d.bounds, extra: own[0]?.extra ?? false }); return g;
  }
  private dress(o: T.Object3D) { o.traverse((c) => { const m = c as T.Mesh; if (m.isMesh) { m.material = this.matOf(m); m.receiveShadow = true; } }); return o; }
  /** a loaded node by its name, cloned with the city's materials, for a chapter's drawer: 'file#node', or a bare node name
   *  looked for in every glb loaded (the district glbs, props, the landmarks and Kaki's when it has landed); null if none */
  model(name: string): T.Object3D | null {
    if (name.includes('#')) { const o = this.find(name); return o ? this.dress(o) : null; }
    for (const f of Object.keys(this.files)) { if (this.files[f]?.scene.getObjectByName(name)) return this.dress(this.node(`${f}.glb#${name}`)); }
    return null;
  }
  /** Kaki, the SwarmCo rigs and the story props (public/art/skyline/kaki/, packets K1 and K2), for the chapters' drawers:
   *  loaded once, the first time a chapter starts; any not landed yet is skipped */
  kaki() { return (this.kakiP ??= Promise.all(KAKI.map((n) => this.file(`kaki/${n}`))).then(() => undefined)); }
  private kakiP: Promise<void> | null = null;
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
  /** a stand-in for a chapters-round mover whose glb has not landed: a red cable car cabin, a white jet, a cyclist. Its length
   *  runs along x, as the models' do */
  private standIn(kind: Mover['kind']) {
    const o = new T.Group(), m = (c: number) => ({ material: new T.MeshStandardMaterial({ color: c, name: `c-${kind}-${c.toString(16)}` }) });
    const add = (g: T.BufferGeometry, c: number) => { const q = new T.Mesh(g, m(c).material); o.add(q); };
    if (kind === 'cablecar') { add(new T.BoxGeometry(2.6, 2.2, 2.2).translate(0, -3.2, 0), 0xd83a3a); add(new T.BoxGeometry(2.7, 0.7, 2.3).translate(0, -1.8, 0), 0xf4f4f0); add(new T.CylinderGeometry(0.08, 0.08, 2.2, 6).translate(0, -1.1, 0), 0x404850); }
    else if (kind === 'plane') { add(new T.CylinderGeometry(1.4, 1.1, 22, 12).rotateZ(Math.PI / 2), 0xf4f6f8); add(new T.BoxGeometry(5, 0.3, 26).translate(1, -0.4, 0), 0xe8ecf0); add(new T.BoxGeometry(2.4, 4.2, 0.3).translate(-10, 2.4, 0), 0x1c3a78); add(new T.BoxGeometry(2.2, 0.25, 8).translate(-10, 0.6, 0), 0xe8ecf0); }
    else { add(new T.TorusGeometry(0.34, 0.05, 6, 16).translate(-0.55, 0.38, 0), 0x303438); add(new T.TorusGeometry(0.34, 0.05, 6, 16).translate(0.55, 0.38, 0), 0x303438); add(new T.BoxGeometry(1.1, 0.08, 0.08).translate(0, 0.62, 0), 0x2a8fd8); add(new T.CapsuleGeometry(0.2, 0.5, 4, 8).translate(0, 1.2, 0), 0xf0b030); }
    return o;
  }
  private mover(m: Mover, g: T.Group) {
    const pts = m.path.map(([x, y, z]) => new T.Vector3(x, y, z)); if (!m.pingpong) pts.push(pts[0].clone());
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
    const own = this.find(`props.glb#${m.kind}`) ?? (MOVER_NODE[m.kind] ? this.find(MOVER_NODE[m.kind]!) : null) ?? this.standIn(m.kind);
    const parts = this.instancedOf(own, m.count); for (const p of parts) g.add(p);
    this.runs.push({ m, parts, pts, cum, len: cum[cum.length - 1], boat: m.kind === 'bumboat' });
  }
  private at(r: Run, s: number, out: T.Vector3) {
    let i = 1; while (i < r.cum.length - 1 && r.cum[i] < s) i++; const a = r.pts[i - 1], b = r.pts[i], u = (s - r.cum[i - 1]) / Math.max(1e-6, r.cum[i] - r.cum[i - 1]);
    return { p: out.copy(a).lerp(b, Math.min(1, Math.max(0, u))), dx: b.x - a.x, dy: b.y - a.y, dz: b.z - a.z };
  }

  /** each frame: cull far districts and cells, the Supertree crowns' level of detail, the movers, the wheel, the spout and the water */
  update(ticks: number, t: number, cam: T.Vector3) {
    for (const d of this.groups) d.g.visible = (!d.extra || this.shown.has(d.id)) && (d.id === 'bay' || distTo(d.b, cam.x, cam.z) < CULL_AT);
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
      if (!r.parts[0]?.parent?.visible) continue;
      const kind = r.m.kind;
      for (let k = 0; k < r.m.count; k++) {
        let s = t * r.m.speed + (k * (r.m.pingpong ? 2 : 1) * r.len) / r.m.count, back = false;
        if (r.m.pingpong) { s %= 2 * r.len; if (s > r.len) { s = 2 * r.len - s; back = true; } } else s %= r.len;
        const { p, dx, dy, dz } = this.at(r, s, v), sx = back ? -dx : dx, sy = back ? -dy : dy, sz = back ? -dz : dz;
        // the model's length runs along its local x: turn that onto the way it is going (a plane also noses up as it climbs)
        const pitch = kind === 'plane' ? Math.atan2(sy, Math.hypot(sx, sz) || 1) : 0;
        const roll = r.boat ? Math.sin(t * 1.6 + k) * 0.04 : kind === 'cablecar' ? Math.sin(t * 1.1 + k * 1.7) * 0.05 : 0;
        dummy.position.copy(p); dummy.rotation.set(roll, Math.atan2(-sz, sx), pitch); dummy.scale.setScalar(1);
        if (r.boat) dummy.position.y += Math.sin((t / 4) * Math.PI * 2 + k * 2) * 0.12; // the bumboat's 4 s bob
        dummy.updateMatrix(); for (const im of r.parts) { im.setMatrixAt(k, dummy.matrix); im.instanceMatrix.needsUpdate = true; }
      }
    }
    for (const w of this.wheels) w.rotation.z = flyerSpin(ticks);
    for (const r of this.spinners) r.rotation.y = t * 0.4;
    // the Rain Vortex falls: its water tile scrolls down (chapter 9's drawer takes it over while the bottler drinks it)
    if (this.vortex && !this.vortexHeld) this.vortex.offset.y = -t * 0.5;
    if (this.spout) { const k = 1 + Math.sin(t * 5) * 0.04; this.spout.scale.set(k, 1, 1 + Math.sin(t * 5 + 1) * 0.03); }
    for (const [i, r] of this.ripples.entries()) { r.offset.x = t * (i ? 0.006 : 0.01); r.offset.y = t * (i ? -0.004 : 0.007); }
  }
  /** a chapter's drawer that scrolls the Rain Vortex itself sets this while it does */
  vortexHeld = false;
  /** how many groups are drawn now, and their names (for the checks) */
  cells() { return this.groups.map((d) => ({ name: d.g.name, on: d.g.visible })); }
  /** the Singapore River as a ribbon along its centre line, the Kallang Basin, and the roads */
  water(normal: T.Texture, riverMap: T.Texture, bayMap: T.Texture) {
    this.ripples.push(normal);
    // the river wears the bay's teal water (its own green-teal painting read as a lawn from the air), a touch greener
    const wm = (map: T.Texture, color: number) => new T.MeshStandardNodeMaterial({ map, normalMap: normal, normalScale: new T.Vector2(0.6, 0.6), roughness: 0.3, metalness: 0.1, color });
    this.waterKit = { riverM: wm(riverMap, 0xd0f0ec), basinM: wm(bayMap, 0xd8f4ff), road: this.toon(this.tex('road', true), 0xffffff, 0) };
    for (const id of this.built) this.waterOf(districtById(id));
  }
  private waterOf(d: District) {
    const { riverM, basinM, road } = this.waterKit!, g = this.wide(d);
    for (const w of d.water) {
      if (w.k === 'ellipse') { if (d.id === 'bay') continue; const o = new T.Mesh(new T.CircleGeometry(1, 64).rotateX(-Math.PI / 2), basinM); o.scale.set(w.rx, 1, w.rz); o.position.set(w.x, 0.03, w.z); o.receiveShadow = true; g.add(o); continue; }
      g.add(this.ribbon(w.pts, w.w, 0.025, riverM, 24));
    }
    for (const r of d.roads) g.add(this.ribbon(r.pts, r.w, 0.02, road, 12));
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
  /** every shared glb material by its name (the night sky swaps the facades' paintings: lib/skyline-night-scene.ts); a new
   *  district's own tiles are named '<id>/<tile>' */
  materials() { return [...this.mats].map(([name, m]) => ({ name, m })); }
  /** the wheel's hub and the angle it is at, for checks */
  flyer() { return { hub: [FLYER.x, FLYER.y, FLYER.z], angle: this.wheels[0]?.rotation.z ?? null, wheels: this.wheels.map((w) => w.rotation.z) }; }
}
