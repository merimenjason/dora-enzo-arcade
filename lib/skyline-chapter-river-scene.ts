// Skyline Guardians, chapter 2: Up the river, its drawing (the set pieces, Kaki's rig, the props). Packet C-river owns this
// file; lib/skyline-story-scene.ts lists it, and the scene calls it through drawerFor. Drawing only: it reads the game (and
// the chapter's state, riverOf), never changes it. The contract is in docs/skyline-chapters.md, "P0 contracts".
// Kaki's art (packet K1, docs/skyline-chapters-notes/K1.md) is asked for through ctx.model: the rigs by their root,
// 'kaki/kaki.glb#kaki-rig' and 'kaki/rig-tug.glb#tug-rig', with their clips on a mixer, and the props 'cooler' and
// 'bumboat-tag' by name. Until packet I lists the glbs in KAKI (lib/skyline-city.ts) ctx.model returns null, and a
// placeholder of plain shapes stands in, named 'kaki', 'rig-tug', 'cooler', 'bumboat-tag'. The rest is drawn here: the
// gold ring round the escorted boat (grey while the hero is out of it), the column of light under a falling cooler, the
// red column of a water arc, the hatch's glow, and the tug sinking while Kaki pops out and zips off.
import * as T from 'three/webgpu';
import type { ChapterDrawer, DrawCtx } from './skyline-story-scene';
import type { ChapterGame } from './skyline-story';
import { TUG, TUGBOSS, coolers, escort, riverOf } from './skyline-chapter-river';

const UP = new T.Vector3(0, 1, 0), GOLD = 0xffc83a, GREY = 0x8a8f96, RED = 0xff4a3a, ORANGE = 0xff8a2a;

/** a placeholder: a group of plain shapes under one named node, so the real model (same name) drops in later */
function kit() {
  const geos: T.BufferGeometry[] = [], mats: T.Material[] = [];
  const mat = (color: number, o: Partial<{ emissive: number; opacity: number; basic: boolean }> = {}) => {
    const m = o.basic ? new T.MeshBasicMaterial({ color, transparent: o.opacity !== undefined, opacity: o.opacity ?? 1, depthWrite: o.opacity === undefined, side: T.DoubleSide })
      : new T.MeshStandardMaterial({ color, roughness: 0.6, emissive: o.emissive ?? 0x000000, emissiveIntensity: o.emissive ? 1 : 0 });
    mats.push(m); return m;
  };
  const mesh = (g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) => { geos.push(g); const o = new T.Mesh(g, m); o.position.set(x, y, z); return o; };
  const box = (w: number, h: number, d: number, m: T.Material, x = 0, y = 0, z = 0) => mesh(new T.BoxGeometry(w, h, d), m, x, y, z);
  return { geos, mats, mat, mesh, box, dispose: () => { for (const g of geos) g.dispose(); for (const m of mats) m.dispose(); } };
}
type Kit = ReturnType<typeof kit>;

/** Kaki: a round rider drone with a screen face (two eyes and a smile) and an insulated food bag for a body */
function kakiPlaceholder(k: Kit): T.Group {
  const g = new T.Group(); g.name = 'kaki';
  g.add(k.box(1.6, 1.4, 1.4, k.mat(0x2fb36a), 0, 0, 0)); // the food bag, SwarmCo green
  const head = k.mesh(new T.SphereGeometry(0.75, 16, 12), k.mat(0xf4f1ea), 0, 1.15, 0); g.add(head);
  const screen = k.box(0.9, 0.55, 0.08, k.mat(0x1d2633, { emissive: 0x1d2633 }), 0, 1.15, -0.7); g.add(screen);
  const face = k.mat(0x9ff7ff, { emissive: 0x9ff7ff });
  for (const x of [-0.2, 0.2]) g.add(k.box(0.12, 0.16, 0.04, face, x, 1.22, -0.76));
  g.add(k.box(0.34, 0.06, 0.04, face, 0, 1.04, -0.76));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(k.mesh(new T.CylinderGeometry(0.42, 0.42, 0.06, 14), k.mat(0x3a3f47), x * 1.1, 0.8, z * 0.9));
  return g;
}
/** the Tug-locker: a river tug with a stack of SwarmCo parcel lockers, the glowing hatch at its stern (+z), three bumboats in tow */
function tugPlaceholder(k: Kit): { rig: T.Group; hatch: T.Mesh; hatchMat: T.MeshStandardMaterial; seat: T.Object3D } {
  const rig = new T.Group(); rig.name = 'rig-tug';
  const orange = k.mat(ORANGE), steel = k.mat(0x59626c), white = k.mat(0xeeeeea);
  rig.add(k.box(7, 2.6, 18, k.mat(0x2b3a4a), 0, 1.0, 0));       // hull
  rig.add(k.box(7.2, 0.5, 18.4, k.mat(0x111111), 0, 2.4, 0));   // fender band
  rig.add(k.box(4.4, 4.2, 4.4, white, 0, 4.6, -4.2));          // cab
  rig.add(k.box(4.8, 0.4, 4.8, orange, 0, 6.9, -4.2));
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) rig.add(k.box(2.6, 2.2, 2.6, i === 2 && j === 1 ? orange : steel, j ? 1.4 : -1.4, 3.5, 0.4 + i * 2.7));
  for (let i = 0; i < 3; i++) rig.add(k.box(5.4, 2.0, 2.6, orange, 0, 5.8, 0.4 + i * 2.7));
  const hatchMat = k.mat(GOLD, { emissive: GOLD }) as T.MeshStandardMaterial, hatch = k.box(3.0, 2.4, 0.3, hatchMat, 0, TUG.hatchY, TUG.hatchBack);
  hatch.name = 'rig-tug-hatch'; rig.add(hatch);
  const seat = new T.Object3D(); seat.position.set(0, 7.9, -4.2); rig.add(seat);
  // three bumboats in tow on a line from the stern
  for (let i = 0; i < 3; i++) { const b = k.box(3.2, 1.2, 8, k.mat(0x9b5a2a), 0, 0.5, 15 + i * 11); rig.add(b); rig.add(k.box(3.4, 0.3, 4, k.mat(0xc9302c), 0, 2.2, 15 + i * 11)); }
  return { rig, hatch, hatchMat, seat };
}
function boatPlaceholder(k: Kit): T.Group {
  const g = new T.Group(); g.name = 'bumboat';
  g.add(k.box(3.2, 1.2, 8, k.mat(0x9b5a2a), 0, 0.5, 0)); g.add(k.box(3.4, 0.3, 4.4, k.mat(0xc9302c), 0, 2.3, 0));
  for (const [x, z] of [[-1.5, -2], [1.5, -2], [-1.5, 2], [1.5, 2]]) g.add(k.box(0.15, 1.2, 0.15, k.mat(0x333333), x, 1.6, z));
  return g;
}
function tagPlaceholder(k: Kit): T.Group {
  const g = new T.Group(); g.name = 'bumboat-tag';
  g.add(k.box(0.12, 2.2, 0.12, k.mat(0x333333), 0, 1.1, 0)); g.add(k.box(1.6, 1.0, 0.1, k.mat(ORANGE, { emissive: ORANGE }), 0.8, 2.0, 0));
  return g;
}
function coolerPlaceholder(k: Kit): T.Group {
  const g = new T.Group(); g.name = 'cooler';
  g.add(k.box(1.3, 0.8, 0.9, k.mat(0x2f7fd8), 0, 0, 0)); g.add(k.box(1.36, 0.18, 0.96, k.mat(0xf4f4f4), 0, 0.48, 0));
  return g;
}

/** a K1 rig, turned to face the game's forward (-z; the glbs face +z), its clips on a mixer; or null if not loaded */
function rigged(ctx: DrawCtx, node: string, name: string) {
  const m = ctx.model(node); if (!m) return null;
  const g = new T.Group(); g.name = name; m.rotation.y = Math.PI; g.add(m);
  const mixer = new T.AnimationMixer(m), clips = (m as T.Object3D & { animations?: T.AnimationClip[] }).animations ?? m.userData.animations ?? [];
  let now = '';
  const play = (clip: string, once = false) => {
    if (clip === now) return; const c = T.AnimationClip.findByName(clips, clip); if (!c) return; now = clip;
    mixer.stopAllAction(); const a = mixer.clipAction(c); if (once) { a.setLoop(T.LoopOnce, 1); a.clampWhenFinished = true; } a.reset().play();
  };
  play('idle');
  return { g, mixer, play };
}

function create(ctx: DrawCtx) {
  const k = kit(), root = ctx.root, model = (name: string, make: () => T.Object3D) => { const m = ctx.model(name); if (m) { m.name = name; return m; } return make(); };
  // 2.1: the tagged boat and its ring
  const boat = new T.Group(); boat.name = 'escort-boat'; boat.add(model('bumboat', () => boatPlaceholder(k)), model('bumboat-tag', () => tagPlaceholder(k)));
  const ringMat = k.mat(GOLD, { basic: true, opacity: 0.75 }) as T.MeshBasicMaterial, ring = k.mesh(new T.RingGeometry(0.94, 1, 72), ringMat); ring.name = 'escort-ring'; ring.rotation.x = -Math.PI / 2;
  // 2.2: the cooler (on its carrier, falling, held) and its column of light
  const cooler = model('cooler', () => coolerPlaceholder(k));
  const colMat = k.mat(GOLD, { basic: true, opacity: 0.18 }), column = k.mesh(new T.CylinderGeometry(1, 1, 1, 40, 1, true), colMat); column.name = 'cooler-light';
  // 2.4: the rig, Kaki in its cab, the red column
  const tug = tugPlaceholder(k), tugArt = rigged(ctx, 'kaki/rig-tug.glb#tug-rig', 'rig-tug'), rig = tugArt?.g ?? tug.rig;
  const kakiArt = rigged(ctx, 'kaki/kaki.glb#kaki-rig', 'kaki'), kaki = kakiArt?.g ?? kakiPlaceholder(k);
  const arcMat = k.mat(RED, { basic: true, opacity: 0.28 }), arc = k.mesh(new T.CylinderGeometry(TUGBOSS.arcR, TUGBOSS.arcR, 60, 40, 1, true), arcMat); arc.name = 'arc-column';
  for (const o of [boat, ring, cooler, column, rig, kaki, arc]) { o.visible = false; root.add(o); }
  let t = 0;
  return {
    frame(g: ChapterGame, dt: number) {
      t += dt; const S = riverOf(g), live = !!S && g.active && !g.won, n = g.stage;
      // 2.1
      const esc = live && n === 0; boat.visible = ring.visible = esc;
      if (esc && S) {
        const b = S.boat; boat.position.set(b.x, 0.2 + Math.sin(t * 2) * 0.08, b.z); boat.rotation.y = b.yaw;
        const R = escort(g).ring; ring.position.set(b.x, 0.35, b.z); ring.scale.setScalar(R);
        ringMat.color.setHex(b.inside || b.s === 0 ? GOLD : GREY); ringMat.opacity = b.inside ? 0.75 : 0.5 + Math.sin(t * 8) * 0.2;
      }
      // 2.2
      const c = live && n === 1 ? S?.cooler ?? null : null; cooler.visible = !!c && c.state !== 'splash'; column.visible = !!c && c.state === 'fall';
      if (c) {
        cooler.position.set(c.x, c.y, c.z); cooler.rotation.y = c.state === 'fall' ? t * 2 : 0;
        if (c.state === 'fall') { const col = coolers(g).col, hgt = col.below + col.above; column.scale.set(col.r, hgt, col.r); column.position.set(c.x, c.y - col.below + hgt / 2, c.z); }
      }
      // 2.4
      const tb = live && n === 3 ? S?.tug ?? null : null; if (!tb) kaki.visible = false; rig.visible = !!tb; arc.visible = !!tb && tb.state === 'windup';
      if (tb) {
        const sink = tb.state === 'sink' ? Math.min(1, tb.t / TUGBOSS.sink) : 0, rise = tb.state === 'rise' ? 1 - tb.t / TUGBOSS.rise : 0;
        rig.position.set(TUG.x, -sink * 4 - rise * 3, TUG.z); rig.rotation.y = tb.yaw; rig.rotation.z = Math.sin(t * 1.3) * 0.015 + sink * 0.2;
        tug.hatchMat.emissiveIntensity = tb.exposed ? 1.6 + Math.sin(t * 10) * 0.4 : 0.35; tug.hatch.visible = tb.state !== 'sink';
        if (tugArt) { tugArt.play(tb.state === 'rise' ? 'dock' : tb.state === 'windup' ? 'windup' : tb.state === 'sink' ? 'defeat' : 'idle', tb.state !== 'idle' && tb.state !== 'pause'); tugArt.mixer.update(dt); }
        if (kakiArt) { kakiArt.play(sink > 0 ? 'zoom-off' : tb.state === 'pause' ? 'wave' : 'idle', sink > 0); kakiArt.mixer.update(dt); }
        // Kaki sits in the cab; when the tug goes down it pops out, blinks, and zips off up the river towards Chinatown
        const seat = new T.Vector3(0, 7.9, -4.2).applyAxisAngle(UP, tb.yaw).add(new T.Vector3(TUG.x, rig.position.y, TUG.z));
        kaki.position.copy(seat); kaki.rotation.y = tb.yaw;
        // K1's tug shows Kaki's face on its own cab screen: the drone itself only appears as it pops out
        kaki.visible = !tugArt || sink > 0;
        if (sink > 0) { const u = sink * sink; kaki.position.set(seat.x - 40 * u, seat.y + 3 + 30 * u, seat.z + 60 * u); kaki.rotation.y = Math.PI * 0.8; }
        if (arc.visible) { const w = Math.min(1, tb.t / 30); arc.position.set(tb.tx, 30, tb.tz); arc.scale.set(w, 1, w); arcMat.opacity = 0.2 + 0.15 * Math.sin(t * 14); }
      }
    },
    dispose() { k.dispose(); },
  };
}

export const SCENE: ChapterDrawer = { id: 'river', create };
