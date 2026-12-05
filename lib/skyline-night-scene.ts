// Skyline Guardians, Marina Bay Lights: the night sky's drawing (the rules are in lib/skyline-night.ts and FreeFlight).
// Everything here is shown only while the sky is night:
// - the facades swap to their night paintings (art/skyline_night_tex.py), and their lit windows glow (an emissive map
//   faded in by one uniform, so day costs nothing);
// - the lights: the promenade lamps round the bay and the street lamps, the MBS SkyPark's rim, the Helix's two strands,
//   the Supertrees' crowns, the Flyer's rim and the Merlion's floodlight, all one instanced mesh of glow cards (one draw
//   call), and their reflections on the bay (one more);
// - the show: the three launch barges, the hijackers' warning lights, the light-trail hoops with a dotted line to the
//   next, and the fireworks, a pool of sprites, each burst a rising shell, a flash, the bloom and its glow on the water.
import * as T from 'three/webgpu';
import { texture, uniform, vec3 } from 'three/tsl';
import { BAY, SUPERTREES, HELIX, MBS, MERLION } from './skyline-game';
import { SUPERTREES_MORE, liveDistricts } from './skyline-districts';
import { FLYER, type FreeFlight } from './skyline-free';
import { BARGES, BARGE_DECK, BARGE_HALF, TRAIL, SHOW_AT } from './skyline-night';

const art = (n: string) => `/art/skyline/${n}`;
/** the facade tiles with a night painting (night/<name>.webp and night/<name>-lit.webp); hd-mbs-glass is hd/mbs-glass */
export const NIGHT_FACADES = ['glass-a', 'glass-b', 'glass-c', 'glass-d', 'hdb', 'shophouse-a', 'shophouse-b', 'shophouse-c', 'shophouse-d', 'mbs-facade', 'colonial', 'pinnacle', 'peoples-park', 'warehouse', 'mbs-glass'];
/** the eight bursts' colours (their glow on the water and the light they throw), as painted in the atlas */
const BURST_C = [0xffc24a, 0xff5ac8, 0x3ae8e0, 0xffd27a, 0xa070ff, 0xb4ff4a, 0xffffff, 0xff5a4a];
/** the shell's climb before the burst blooms (s): the sprites lag the engine's burst by this much, the sound too */
export const SHELL_T = 0.55;
type Glow = { x: number; y: number; z: number; s: number; c: number; kind?: 'tree' | 'helix' | 'hijack' | 'barge' | 'dot' };
type Burst = { s: T.Sprite; flash: T.Sprite; shell: T.Sprite; pool: T.Mesh; t: number; from: T.Vector3; to: T.Vector3; size: number; c: number; kind: number; on: boolean };
const PI = Math.PI, tmpM = new T.Matrix4(), tmpQ = new T.Quaternion(), tmpV = new T.Vector3(), tmpS = new T.Vector3(), tmpC = new T.Color();
const tmpR = new T.Vector3(), tmpU = new T.Vector3();
/** the show's firework colours: pink, cyan, violet, lime and white-gold, the light trail's hoops run through them */
const FW_HUES = [0xff5ac8, 0x5ae8ff, 0xb07aff, 0x8aff7a, 0xfff0c0];

export class NightScene {
  on = false; group = new T.Group();
  /** the lit windows' strength: 0 by day (the emissive maps add nothing), 1 at night */
  lit = uniform(0);
  private loader = new T.TextureLoader(); private texs = new Map<string, T.Texture>(); private swapped = new Map<T.Material, { day: T.Texture | null; night: T.Texture | null }>();
  private glows!: T.InstancedMesh; private glowCap = 0; private reflCap = 0; private fixed: Glow[] = []; private live: Glow[] = []; private refl!: T.InstancedMesh; private reflAt: { x: number; z: number; c: number; s: number }[] = [];
  private barges: T.Group[] = []; private hoops: T.Mesh[] = []; private bursts: Burst[] = []; private ready = false;
  /** a burst's light on the city: how bright and what colour, fading */
  flash = 0; flashC = new T.Color(0xffffff);

  constructor(private scene: T.Scene, private facades: () => { m: T.Material; name: string }[]) { this.group.visible = false; scene.add(this.group); }

  private tex(n: string, like?: T.Texture | null) {
    const key = `${n}|${like?.flipY ?? ''}|${like?.repeat.x ?? 1}`; let t = this.texs.get(key); if (t) return t;
    t = this.loader.load(art(n)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    if (like) { t.flipY = like.flipY; t.wrapS = like.wrapS; t.wrapT = like.wrapT; t.repeat.copy(like.repeat); t.offset.copy(like.offset); } else { t.wrapS = t.wrapT = T.ClampToEdgeWrapping; }
    this.texs.set(key, t); return t;
  }
  private async texAsync(n: string, like?: T.Texture | null) {
    const t = await this.loader.loadAsync(art(n)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    if (like) { t.flipY = like.flipY; t.wrapS = like.wrapS; t.wrapT = like.wrapT; t.repeat.copy(like.repeat); t.offset.copy(like.offset); }
    t.needsUpdate = true; return t;
  }

  /** builds the lights, the barges, the hoops and the burst pool, once, the first time night falls */
  private build() {
    if (this.ready) return; this.ready = true; const G = this.group;
    // the glow cards: every light in the city, one instanced quad each, turned to the camera each frame
    const F = this.fixed, lamp = 0xffd58a;
    for (let a = 0; a < PI * 2; a += 9 / ((BAY.rx + BAY.rz) / 2 + 4)) F.push({ x: Math.cos(a) * (BAY.rx + 4), y: 5.5, z: Math.sin(a) * (BAY.rz + 4), s: 2.6, c: lamp });
    for (const d of liveDistricts()) for (const r of d.roads) for (let i = 1; i < r.pts.length; i++) {
      const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L;
      for (let s = 0; s < L; s += 18) for (const side of [-1, 1]) F.push({ x: ax + ((bx - ax) * s) / L + nx * side * (r.w / 2 + 1.2), y: 6, z: az + ((bz - az) * s) / L + nz * side * (r.w / 2 + 1.2), s: 2.2, c: lamp });
    }
    // the SkyPark's rim, a ring of white light along both long edges, and the three towers' crowns
    for (let z = MBS.park.z0; z <= MBS.park.z1; z += 2.5) for (const x of [MBS.park.x0, MBS.park.x1]) F.push({ x, y: MBS.park.y1 + 0.4, z, s: 1.6, c: 0xfff4d8 });
    for (const z of MBS.towers) F.push({ x: (MBS.x0 + MBS.x1) / 2, y: MBS.h - 4, z, s: 9, c: 0xffe2a8 });
    // the Helix: two strands winding along it, pink and cyan (they chase along it, set each frame)
    for (let k = 0; k < 120; k++) F.push({ x: 0, y: 0, z: 0, s: 1.1, c: k % 2 ? 0x5af0ff : 0xff6ad8, kind: 'helix' });
    // the Supertrees: a ring round each crown, and a glow up the trunk, colours cycling
    for (const [x, z, h] of [...SUPERTREES, ...SUPERTREES_MORE]) {
      for (let k = 0; k < 10; k++) { const a = (k / 10) * PI * 2; F.push({ x: x + Math.cos(a) * 6.5, y: h - 1, z: z + Math.sin(a) * 6.5, s: 2.4, c: 0xc070ff, kind: 'tree' }); }
      F.push({ x, y: h * 0.55, z, s: 5, c: 0xa060ff, kind: 'tree' });
    }
    // the Flyer's rim, in the wheel's plane, and its hub
    for (let k = 0; k < 64; k++) { const a = (k / 64) * PI * 2; F.push({ x: FLYER.x + Math.cos(a) * FLYER.r, y: FLYER.y + Math.sin(a) * FLYER.r, z: FLYER.z, s: 1.8, c: 0xbfe8ff }); }
    F.push({ x: FLYER.x, y: FLYER.y, z: FLYER.z, s: 6, c: 0xbfe8ff });
    // the Merlion, floodlit from the promenade: a broad warm glow on its body, and the lamp throwing it
    const [mfx, mfz] = [Math.sin(MERLION.face), Math.cos(MERLION.face)];
    F.push({ x: MERLION.x, y: 6, z: MERLION.z, s: 14, c: 0xfff0d0 }, { x: MERLION.x + mfx * 9, y: 1.5, z: MERLION.z + mfz * 9, s: 3, c: 0xffffff });
    // the Esplanade's durians, softly lit
    for (const [x, z] of [[-2, -88], [24, -94]]) F.push({ x, y: 12, z, s: 18, c: 0xffcf8a });
    const N = F.length + 160, gm = new T.MeshBasicNodeMaterial({ map: this.tex('night/fw-lamp.webp'), transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false });
    this.glows = new T.InstancedMesh(new T.PlaneGeometry(1, 1), gm, N); this.glowCap = N; this.glows.frustumCulled = false; this.glows.renderOrder = 4;
    for (let i = 0; i < N; i++) this.glows.setColorAt(i, tmpC.setHex(0xffffff)); G.add(this.glows);
    // the reflections: a streak on the water under each bright light by the bay, laid flat and turned toward the camera
    for (const g of F) if (Math.hypot(g.x / (BAY.rx + 8), g.z / (BAY.rz + 8)) < 1.25 && g.y < 70 && g.s >= 1.6 && g.kind !== 'helix') this.reflAt.push({ x: g.x, z: g.z, c: g.c, s: g.s });
    for (const [x, z] of [[MBS.x0 - 4, 10], [MBS.x0 - 4, 30], [MBS.x0 - 4, 50], [MERLION.x + 6, MERLION.z]]) this.reflAt.push({ x, z, c: 0xffe2a8, s: 8 });
    const rm = new T.MeshBasicNodeMaterial({ map: this.tex('night/fw-reflect.webp'), transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false });
    this.refl = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), rm, this.reflAt.length + 24); this.reflCap = this.refl.count; this.refl.frustumCulled = false; this.refl.renderOrder = 3;
    for (let i = 0; i < this.refl.count; i++) this.refl.setColorAt(i, tmpC.setHex(0xffffff)); G.add(this.refl);
    // the barges: a steel hull with the painted deck on top, and a rack of mortar tubes
    const hullM = new T.MeshLambertNodeMaterial({ color: 0x3a4250 }), deckM = new T.MeshLambertNodeMaterial({ map: this.tex('night/barge.webp'), color: 0xc8d0e0 }), tubeM = new T.MeshLambertNodeMaterial({ color: 0x5a6470 });
    deckM.emissive.setHex(0x0c0e1a);
    for (const b of BARGES) {
      const g = new T.Group(); g.position.set(b.x, 0, b.z);
      const hull = new T.Mesh(new T.BoxGeometry(BARGE_HALF.x * 2, BARGE_DECK + 0.4, BARGE_HALF.z * 2), hullM); hull.position.y = (BARGE_DECK - 0.4) / 2;
      const deck = new T.Mesh(new T.PlaneGeometry(BARGE_HALF.x * 2, BARGE_HALF.z * 2).rotateX(-PI / 2), deckM); deck.position.y = BARGE_DECK + 0.01;
      const tubes: T.BufferGeometry[] = []; for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) tubes.push(new T.CylinderGeometry(0.35, 0.4, 1.6, 10).translate(-4.5 + i * 3, BARGE_DECK + 0.8, -1.2 + k * 2.4));
      const geo = tubes.reduce((acc, q) => { acc.push(q); return acc; }, [] as T.BufferGeometry[]); const rack = new T.Group(); for (const q of geo) rack.add(new T.Mesh(q, tubeM));
      g.add(hull, deck, rack); this.barges.push(g); G.add(g);
    }
    // the light trail's hoops: glowing rings, the next one gold and turning
    const hm = (c: number) => new T.MeshBasicNodeMaterial({ map: this.tex('night/fw-hoop.webp'), color: c, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false });
    for (const [x, y, z] of TRAIL) { const m = new T.Mesh(new T.PlaneGeometry(1, 1), hm(0x8fe8ff)); m.position.set(x, y, z); m.visible = false; this.hoops.push(m); G.add(m); }
    // the fireworks pool: each slot its own materials (its fade is its own), sharing the textures
    for (let i = 0; i < 18; i++) {
      const sp = (n: string) => { const s = new T.Sprite(new T.SpriteNodeMaterial({ map: this.tex(`night/${n}.webp`), transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); s.visible = false; s.renderOrder = 5; G.add(s); return s; };
      const pool = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), new T.MeshBasicNodeMaterial({ map: this.tex('night/fw-lamp.webp'), transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); pool.visible = false; pool.renderOrder = 3; G.add(pool);
      this.bursts.push({ s: sp('burst-0'), flash: sp('fw-flash'), shell: sp('fw-shell'), pool, t: 0, from: new T.Vector3(), to: new T.Vector3(), size: 1, c: 0xffffff, kind: 0, on: false });
    }
    // the eight burst kinds' maps, loaded now so a burst never waits on one
    for (let k = 0; k < 8; k++) this.tex(`night/burst-${k}.webp`);
  }

  /** night falls (or lifts): the facades' night paintings and lit windows, the lights, the show's props */
  async setNight(on: boolean) {
    if (on === this.on) return; this.on = on; if (on) this.build(); this.group.visible = on; this.lit.value = on ? 1 : 0;
    for (const { m, name } of this.facades()) {
      // a new district's tiles are '<id>/<tile>' (lib/skyline-city.ts), each with its night pair in night/<id>/ (its painting
      // and its lit windows, black where none); one that has not landed stays as it is by day
      const tm = m as T.MeshToonNodeMaterial, f = name.replace(/^hd-/, ''), own = f.includes('/'); if (!own && !NIGHT_FACADES.includes(f)) continue;
      let sw = this.swapped.get(tm);
      if (!sw) {
        sw = { day: tm.map, night: null }; this.swapped.set(tm, sw);
        const [night, lit] = await Promise.all([this.texAsync(`night/${f}.webp`, tm.map).catch(() => null), this.texAsync(`night/${f}-lit.webp`, tm.map).catch(() => null)]);
        sw.night = night ?? sw.day; const e = (tm as unknown as { emissiveNode: ReturnType<typeof vec3> | null }).emissiveNode;
        if (lit) (tm as unknown as { emissiveNode: unknown }).emissiveNode = (e ?? vec3(0, 0, 0)).add(texture(lit).rgb.mul(this.lit).mul(1.5));
      }
      tm.map = this.on ? sw.night : sw.day; tm.needsUpdate = true;
    }
  }

  /** a burst from the engine: the next free slot rises from its barge (or the water under it) and blooms SHELL_T later */
  burst(x: number, y: number, z: number, kind: number, size: number) {
    if (!this.ready) return; const b = this.bursts.find((q) => !q.on) ?? this.bursts.reduce((a, q) => (q.t > a.t ? q : a));
    const near = BARGES.reduce((a, q) => (Math.hypot(q.x - x, q.z - z) < Math.hypot(a.x - x, a.z - z) ? q : a));
    const fromBarge = Math.hypot(near.x - x, near.z - z) < 30; b.from.set(fromBarge ? near.x : x, BARGE_DECK + 1, fromBarge ? near.z : z); b.to.set(x, y, z);
    b.t = 0; b.size = size; b.kind = kind; b.c = BURST_C[kind % BURST_C.length]; b.on = true;
    (b.s.material as T.SpriteNodeMaterial).map = this.tex(`night/burst-${kind % 8}.webp`); (b.s.material as T.SpriteNodeMaterial).needsUpdate = true; b.s.material.rotation = (x * 7 + z * 3) % (PI * 2);
    ((b.pool.material as T.MeshBasicNodeMaterial).color).setHex(b.c);
  }
  /** what is in the air now (for the checks): bursts blooming, shells climbing */
  stats() { return { bursts: this.bursts.filter((b) => b.on && b.t >= SHELL_T).length, shells: this.bursts.filter((b) => b.on && b.t < SHELL_T).length, glows: this.fixed.length, hoops: this.hoops.filter((h) => h.visible).length, barges: this.barges.length }; }

  /** each frame at night: the lights turned to the camera, the show's props, the bursts */
  update(g: FreeFlight | null, cam: T.Camera, t: number, dt: number) {
    if (!this.on || !this.ready) return;
    const q = cam.quaternion, s = g?.show ?? null, live = this.live; live.length = 0;
    // the hijackers' warning lights, and each barge's lamp: red while it is being hijacked, gold once saved, dark when lost
    if (s && s.phase !== 'wait' && g) {
      s.barges.forEach((b, i) => {
        const B = BARGES[i], hij = !b.saved && !b.lost && b.held > 0, c = b.saved ? 0xffd84a : b.lost ? 0x303040 : hij ? (Math.sin(t * 10) > 0 ? 0xff3030 : 0x601010) : 0x8fe8ff;
        live.push({ x: B.x, y: BARGE_DECK + 3.2, z: B.z, s: b.saved ? 4.5 : 3.2, c, kind: 'barge' });
        if (!b.saved && !b.lost) for (const d of g.drones) if (b.ids.includes(d.id) && d.state !== 'defeat') live.push({ x: d.x, y: d.y + 0.9, z: d.z, s: 2.2, c: 0xff3a5a, kind: 'hijack' });
      });
    }
    // the light trail: firework hoops, nothing like the day's gold time-trial hoops (a player took one for the other). The next
    // is a pink and cyan ring whose colour runs through the show's shell colours, crowned with a ring of twinkling sparks like
    // a bursting chrysanthemum; the one after is faint; a dotted line in the same colours runs from the hero to the next
    const trail = s?.phase === 'trail' ? s.hoop : -1, hue = FW_HUES[Math.floor(t * 1.6) % FW_HUES.length];
    this.hoops.forEach((m, i) => {
      m.visible = trail >= 0 && i >= trail && i <= trail + 1; if (!m.visible) return;
      const next = i === trail, R = g?.ringR ?? 4; m.scale.setScalar(R * 2.6 * (next ? 1 + Math.sin(t * 5) * 0.05 : 0.9)); m.lookAt(cam.position); m.rotateZ(t * (next ? 0.8 : 0.3));
      (m.material as T.MeshBasicNodeMaterial).color.setHex(next ? tmpC.setHex(0xffffff).lerp(new T.Color(hue), 0.45).getHex() : 0xc890ff); (m.material as T.Material).opacity = next ? 1 : 0.4;
    });
    if (trail >= 0 && g) {
      const [x, y, z] = TRAIL[trail], h = g.hero, L = Math.hypot(x - h.x, y - h.y, z - h.z), n = Math.min(14, Math.floor(L / 4));
      for (let k = 1; k < n; k++) { const u = k / n, wob = (t * 1.5 + k * 0.25) % 1; live.push({ x: h.x + (x - h.x) * u, y: h.y + 1 + (y - h.y - 1) * u, z: h.z + (z - h.z) * u, s: 0.6 + wob * 0.4, c: k % 2 ? 0xff7ad8 : 0x7af0ff, kind: 'dot' }); }
      const R = (g.ringR ?? 4) * 1.55, rx = tmpR.set(1, 0, 0).applyQuaternion(q), ry = tmpU.set(0, 1, 0).applyQuaternion(q);
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * PI * 2 - t * 0.6, tw = (Math.sin(t * 9 + k * 1.7) + 1) / 2, rr = R * (1 + tw * 0.12);
        live.push({ x: x + (rx.x * Math.cos(a) + ry.x * Math.sin(a)) * rr, y: y + (rx.y * Math.cos(a) + ry.y * Math.sin(a)) * rr, z: z + (rx.z * Math.cos(a) + ry.z * Math.sin(a)) * rr, s: 0.9 + tw * 0.9, c: FW_HUES[k % FW_HUES.length], kind: 'dot' });
      }
    }
    // the glow cards: the fixed lights (the Helix's strands and the Supertrees' colours move), then the live ones
    const N = this.glowCap; let i = 0;
    const put = (x: number, y: number, z: number, sz: number, c: number) => { if (i >= N) return; tmpM.compose(tmpV.set(x, y, z), q, tmpS.setScalar(sz)); this.glows.setMatrixAt(i, tmpM); this.glows.setColorAt(i, tmpC.setHex(c)); i++; };
    const [ax, ay, az] = HELIX.a, [bx, , bz] = HELIX.b; let hk = 0;
    for (const f of this.fixed) {
      if (f.kind === 'helix') {
        const strand = hk % 2, u = ((Math.floor(hk / 2) / 60) + t * 0.02) % 1, a = u * PI * 2 * 9 + strand * PI, along = [ax + (bx - ax) * u, az + (bz - az) * u], nx = -(bz - az), nz = bx - ax, nl = Math.hypot(nx, nz);
        hk++; put(along[0] + (nx / nl) * Math.cos(a) * HELIX.r, ay + Math.sin(a) * HELIX.r, along[1] + (nz / nl) * Math.cos(a) * HELIX.r, f.s, f.c); continue;
      }
      if (f.kind === 'tree') { const k = (Math.sin(t * 0.7 + f.x * 0.05 + f.y * 0.1) + 1) / 2; tmpC.setHex(0xb060ff).lerp(new T.Color(0x40e0ff), k); put(f.x, f.y, f.z, f.s, tmpC.getHex()); continue; }
      put(f.x, f.y, f.z, f.s, f.c);
    }
    for (const f of live) put(f.x, f.y, f.z, f.s, f.c);
    this.glows.count = i; this.glows.instanceMatrix.needsUpdate = true; if (this.glows.instanceColor) this.glows.instanceColor.needsUpdate = true;
    // the reflections: long streaks on the water, pointing at the camera; and each blooming burst's glow on the bay
    let r = 0; const cp = cam.position, RN = this.reflCap;
    const streak = (x: number, z: number, w: number, len: number, c: number, k: number) => {
      if (r >= RN) return; const yaw = Math.atan2(cp.x - x, cp.z - z), off = len * 0.45;
      tmpM.compose(tmpV.set(x + Math.sin(yaw) * off, 0.06, z + Math.cos(yaw) * off), tmpQ.setFromAxisAngle(tmpS.set(0, 1, 0), yaw), tmpS.set(w, 1, len)); this.refl.setMatrixAt(r, tmpM); this.refl.setColorAt(r, tmpC.setHex(c).multiplyScalar(k)); r++;
    };
    for (const a of this.reflAt) streak(a.x, a.z, a.s * 1.1, a.s * 5, a.c, 0.55 + Math.sin(t * 2 + a.x) * 0.1);
    // the fireworks: climb, flash, bloom, droop and fade
    this.flash = Math.max(0, this.flash - dt * 2.2);
    for (const b of this.bursts) {
      if (!b.on) continue; b.t += dt; const u = b.t - SHELL_T;
      b.shell.visible = u < 0; if (u < 0) { const k = b.t / SHELL_T; b.shell.position.lerpVectors(b.from, b.to, 1 - (1 - k) * (1 - k)); b.shell.scale.set(1.4, 5, 1); continue; }
      const life = 2.4, k = u / life; if (k >= 1) { b.on = false; b.s.visible = b.flash.visible = b.pool.visible = false; continue; }
      if (!b.s.visible) { this.flash = Math.max(this.flash, Math.min(1, b.size / 30)); this.flashC.setHex(b.c); }
      b.s.visible = true; const grow = 1 - Math.pow(1 - Math.min(1, u / 0.4), 3);
      b.s.position.set(b.to.x, b.to.y - u * u * 1.2, b.to.z); b.s.scale.setScalar(b.size * (0.25 + 0.75 * grow) * (1 + k * 0.15)); b.s.material.opacity = k < 0.5 ? 1 : 1 - (k - 0.5) * 2;
      b.flash.visible = u < 0.3; b.flash.position.copy(b.to); b.flash.scale.setScalar(b.size * 0.7 * (1 - u / 0.3) + 1); b.flash.material.opacity = 1 - u / 0.3;
      b.pool.visible = true; b.pool.position.set(b.to.x, 0.07, b.to.z); b.pool.scale.setScalar(b.size * 1.6); (b.pool.material as T.Material).opacity = 0.5 * (1 - k);
      streak(b.to.x, b.to.z, b.size * 0.5, Math.min(60, b.size * 3), b.c, 1 - k);
    }
    this.refl.count = r; this.refl.instanceMatrix.needsUpdate = true; if (this.refl.instanceColor) this.refl.instanceColor.needsUpdate = true;
    void SHOW_AT;
  }
}
