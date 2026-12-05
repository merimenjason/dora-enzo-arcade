// Skyline Guardians, chapter 9: Wheels up, its drawing (the set pieces, Kaki's rig, the props). Packet C-changi owns this
// file; lib/skyline-story-scene.ts lists it, and the scene calls it through drawerFor. Drawing only: it reads the game (and
// the chapter's state, changiOf), never changes it. The contract is in docs/skyline-chapters.md, "P0 contracts".
// Kaki's art (packets K1 and K2, docs/skyline-chapters-notes/K2.md) is asked for through ctx.model: the rigs by their root,
// 'kaki/kaki.glb#kaki-rig' and 'kaki/rig-bottler.glb#bottler-rig', with their clips on a mixer. Until packet I lists the
// glbs in KAKI (lib/skyline-city.ts) ctx.model returns null, and placeholders of plain shapes stand in, named 'kaki',
// 'rig-bottler', 'cargo-jet'. The rest is drawn here:
//  - 9.1: a green food bag under each real delivery drone, a red tag and a SwarmCo-orange band on each of Kaki's riders;
//  - 9.2: Kaki's cargo drone heading east for the airport, too far to chase;
//  - 9.3: the gold ring (r 9) over Jewel's oculus;
//  - 9.4: the bottler over the Rain Vortex's pool, the glowing valve, the streaks flowing into the funnel (faster as it
//    gulps), the funnel's red flare as it winds up, and the ending: the Rain Vortex pours again, Kaki pops out, blinks,
//    zooms up through the oculus and onto a cargo jet on the runway, and the jet climbs out east. The story goes on:
//    the page then shows "Chapter 10: coming soon".
// Inside Jewel the frame rate runs near 50 fps, so the extras are few meshes: the streaks are one InstancedMesh.
import * as T from 'three/webgpu';
import type { ChapterDrawer, DrawCtx } from './skyline-story-scene';
import type { ChapterGame } from './skyline-story';
import { BOTTLER, CAB_AT, JEWEL, MARINE, MOUTH, VALVE_AT, changiOf, pullOf } from './skyline-chapter-changi';

const GOLD = 0xffc83a, RED = 0xe8322a, ORANGE = 0xff8a2a, GREEN = 0x2fb36a, GREY = 0x6a7078;
/** the runway (lib/skyline-district-changi.ts): the cargo jet waits on it, pointing east */
const RUNWAY = { x: 1157, z: 20 };
const STREAKS = 36;

function kit() {
  const geos: T.BufferGeometry[] = [], mats: T.Material[] = [];
  const mat = (color: number, o: Partial<{ emissive: number; opacity: number; basic: boolean }> = {}) => {
    const m = o.basic ? new T.MeshBasicMaterial({ color, transparent: o.opacity !== undefined, opacity: o.opacity ?? 1, depthWrite: o.opacity === undefined, side: T.DoubleSide })
      : new T.MeshStandardMaterial({ color, roughness: 0.6, emissive: o.emissive ?? 0x000000, emissiveIntensity: o.emissive ? 1 : 0 });
    mats.push(m); return m;
  };
  const mesh = (g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) => { geos.push(g); const o = new T.Mesh(g, m); o.position.set(x, y, z); return o; };
  const box = (w: number, h: number, d: number, m: T.Material, x = 0, y = 0, z = 0) => mesh(new T.BoxGeometry(w, h, d), m, x, y, z);
  const cyl = (r0: number, r1: number, h: number, m: T.Material, x = 0, y = 0, z = 0, open = false) => mesh(new T.CylinderGeometry(r0, r1, h, 24, 1, open), m, x, y, z);
  return { geos, mats, mat, mesh, box, cyl, dispose: () => { for (const g of geos) g.dispose(); for (const m of mats) m.dispose(); } };
}
type Kit = ReturnType<typeof kit>;

/** Kaki: a round rider drone with a screen face and an insulated food bag for a body (as chapter 2's placeholder) */
function kakiPlaceholder(k: Kit): T.Group {
  const g = new T.Group(); g.name = 'kaki';
  g.add(k.box(1.6, 1.4, 1.4, k.mat(GREEN), 0, 0, 0));
  g.add(k.mesh(new T.SphereGeometry(0.75, 16, 12), k.mat(0xf4f1ea), 0, 1.15, 0));
  g.add(k.box(0.9, 0.55, 0.08, k.mat(0x1d2633, { emissive: 0x1d2633 }), 0, 1.15, -0.7));
  const face = k.mat(0x9ff7ff, { emissive: 0x9ff7ff }), eyes = new T.Group(); eyes.name = 'kaki-eyes';
  for (const x of [-0.2, 0.2]) eyes.add(k.box(0.12, 0.16, 0.04, face, x, 1.22, -0.76));
  g.add(eyes, k.box(0.34, 0.06, 0.04, face, 0, 1.04, -0.76));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(k.mesh(new T.CylinderGeometry(0.42, 0.42, 0.06, 14), k.mat(0x3a3f47), x * 1.1, 0.8, z * 0.9));
  return g;
}
/** the vortex bottler, in its own frame (as the glb: +z its front, the origin the pool's middle): four legs, the rim at
 *  13 m with six valve housings, the funnel up to its mouth at 16 m, the bottle in the pool, Kaki's cab off the front */
function bottlerPlaceholder(k: Kit) {
  const rig = new T.Group(); rig.name = 'rig-bottler';
  const steel = k.mat(0x59626c), orange = k.mat(ORANGE), glass = k.mat(0x8fd6ff, { basic: true, opacity: 0.45 });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const l = k.box(0.6, 13.5, 0.6, steel, x * 7, 6.5, z * 7); l.rotation.set(z * 0.08, 0, -x * 0.08); rig.add(l); }
  rig.add(k.mesh(new T.TorusGeometry(7, 0.6, 8, 32), orange, 0, 13, 0)).children.at(-1)!.rotation.set(Math.PI / 2, 0, 0);
  const funnelMat = k.mat(0x3a4450, { emissive: RED }) as T.MeshStandardMaterial; funnelMat.emissiveIntensity = 0;
  const funnel = k.cyl(5.6, 2.2, 3, funnelMat, 0, 14.5, 0, true); funnel.name = 'funnel'; rig.add(funnel);
  const bottle = k.cyl(4, 4, 11, glass, 0, 5.5, 0); bottle.name = 'bottle'; rig.add(bottle);
  rig.add(k.cyl(1.6, 4, 1.5, glass, 0, 11.7, 0));
  const cab = new T.Group(); cab.name = 'cab'; cab.position.set(0, 13, 7.2);
  cab.add(k.box(3, 2.4, 2.4, k.mat(0xeeeeea)), k.box(3.2, 0.3, 2.6, orange, 0, 1.3, 0), k.box(2.2, 1.0, 0.1, k.mat(0x1d2633, { emissive: 0x2a6f8a }), 0, 0.2, 1.22));
  rig.add(cab);
  const valves: T.Group[] = [];
  for (const [x, y, z] of [[-4.667, 14.3, 4.667], [4.667, 14.3, 4.667], [-4.667, 14.3, -4.667], [4.667, 14.3, -4.667], [-6.6, 14.3, 0], [6.6, 14.3, 0]]) {
    const v = new T.Group(); v.position.set(x, y, z); v.add(k.box(1.2, 0.8, 1.2, k.mat(0x2a2f36), 0, -0.5, 0));
    const wheel = k.mesh(new T.TorusGeometry(0.7, 0.16, 6, 16), k.mat(GOLD, { emissive: GOLD }), 0, 0.3, 0); wheel.rotation.x = Math.PI / 2; wheel.name = 'wheel'; v.add(wheel);
    valves.push(v); rig.add(v);
  }
  return { rig, funnelMat, valves, cab };
}
/** a cargo jet (SwarmCo orange tail), nose towards -z as the game's forward */
function jetPlaceholder(k: Kit): T.Group {
  const g = new T.Group(); g.name = 'cargo-jet';
  const white = k.mat(0xf2f2ee), orange = k.mat(ORANGE);
  const body = k.cyl(2.2, 2.2, 34, white); body.rotation.x = Math.PI / 2; g.add(body);
  const nose = k.mesh(new T.SphereGeometry(2.2, 12, 8), white, 0, 0, -17); g.add(nose);
  g.add(k.box(38, 0.5, 6, white, 0, -0.6, 1), k.box(13, 0.4, 3.5, white, 0, 0.6, 15), k.box(0.5, 7, 5, orange, 0, 4.5, 15));
  for (const x of [-9, 9]) { const e = k.cyl(1.1, 1.1, 4.5, k.mat(GREY), x, -1.8, -1); e.rotation.x = Math.PI / 2; g.add(e); }
  return g;
}
/** a rig of K2's (or Kaki's), turned to face the game's forward, its body clips on one action and its valve clips on their
 *  own (each shut valve clamped on the last frame of its shut-i); or null if not loaded */
function rigged(ctx: DrawCtx, node: string, name: string) {
  const m = ctx.model(node); if (!m) return null;
  const g = new T.Group(); g.name = name; m.rotation.y = Math.PI; g.add(m);
  const mixer = new T.AnimationMixer(m), clips: T.AnimationClip[] = (m as T.Object3D & { animations?: T.AnimationClip[] }).animations ?? m.userData.animations ?? [];
  let now = '', body: T.AnimationAction | null = null; const shut = new Set<string>();
  const play = (clip: string, once = false) => {
    if (clip === now) return; const c = T.AnimationClip.findByName(clips, clip); if (!c) return; now = clip;
    const a = mixer.clipAction(c); if (once) { a.setLoop(T.LoopOnce, 1); a.clampWhenFinished = true; } else a.setLoop(T.LoopRepeat, Infinity);
    a.reset().play(); if (body && body !== a) body.stop(); body = a;
  };
  /** shut valve i (1 to 6): its clip once, held on its last frame; `now` skips to that frame (help on's unused valves at load) */
  const close = (i: number, at = false) => {
    const id = `shut-${i}`; if (shut.has(id)) return; const c = T.AnimationClip.findByName(clips, id); if (!c) return; shut.add(id);
    const a = mixer.clipAction(c); a.setLoop(T.LoopOnce, 1); a.clampWhenFinished = true; a.reset().play(); if (at) a.time = c.duration;
  };
  play('idle');
  return { g, mixer, play, close };
}

function create(ctx: DrawCtx) {
  const k = kit(), root = ctx.root;
  // 9.1: bags and tags, pooled (twelve slots at most)
  const bagMat = k.mat(GREEN), tagMat = k.mat(RED, { emissive: RED }), bandMat = k.mat(ORANGE, { emissive: ORANGE });
  const bags: T.Group[] = [], tags: T.Group[] = [];
  for (let i = 0; i < 12; i++) {
    const b = new T.Group(); b.name = 'delivery-bag'; b.add(k.box(1.6, 1.4, 1.3, bagMat, 0, -1.4, 0), k.box(1.64, 0.14, 1.34, k.mat(0xf4f4f4), 0, -0.66, 0)); bags.push(b);
    const t = new T.Group(); t.name = 'rider-tag'; t.add(k.box(0.12, 1.4, 0.12, k.mat(0x333333), 0, 1.5, 0), k.box(1.6, 1.0, 0.1, tagMat, 0.8, 2.0, 0), k.mesh(new T.TorusGeometry(1.15, 0.14, 6, 20), bandMat, 0, 0, 0)); t.children[2].rotation.x = Math.PI / 2; tags.push(t);
  }
  // 9.2: Kaki's cargo drone, a parcel slung under it
  const courier = new T.Group(); courier.name = 'kaki-courier'; courier.add(kakiPlaceholder(k), k.box(2.2, 1.6, 2.2, k.mat(ORANGE), 0, -1.8, 0)); courier.scale.setScalar(1.6);
  // 9.3: the gold ring over the oculus
  const ringMat = k.mat(GOLD, { basic: true, opacity: 0.85 }) as T.MeshBasicMaterial, ring = k.mesh(new T.TorusGeometry(JEWEL.hole, 0.35, 8, 64), ringMat, JEWEL.x, JEWEL.ry + 0.6, JEWEL.z);
  ring.name = 'oculus-ring'; ring.rotation.x = Math.PI / 2;
  // 9.4: the bottler (K2's rig, or the placeholder), the glow on the lit valve, the streaks, Kaki, the cargo jet
  const ph = bottlerPlaceholder(k), art = rigged(ctx, 'kaki/rig-bottler.glb#bottler-rig', 'rig-bottler'), rig = art?.g ?? ph.rig;
  if (art) ph.rig.visible = false;
  rig.position.set(JEWEL.x, 0, JEWEL.z); rig.rotation.y = BOTTLER.yaw;
  const glowMat = k.mat(GOLD, { basic: true, opacity: 0.55 }) as T.MeshBasicMaterial, glow = k.mesh(new T.SphereGeometry(1.4, 16, 10), glowMat); glow.name = 'valve-glow';
  const flareMat = k.mat(RED, { basic: true, opacity: 0.3 }) as T.MeshBasicMaterial, flare = k.cyl(7.5, 4, 5, flareMat, MOUTH[0], MOUTH[1] - 1, MOUTH[2], true); flare.name = 'funnel-flare';
  const streakGeo = new T.BoxGeometry(0.12, 0.12, 2.4); k.geos.push(streakGeo);
  const streaks = new T.InstancedMesh(streakGeo, k.mat(0xcff4ff, { basic: true, opacity: 0.7 }), STREAKS); streaks.name = 'suction-streaks'; streaks.frustumCulled = false;
  const seeds = Array.from({ length: STREAKS }, (_, i) => ({ a: (i * 2.399) % (Math.PI * 2), y: 15 + ((i * 7) % 11), r: 0, s: (i * 0.137) % 1 }));
  const kakiArt = rigged(ctx, 'kaki/kaki.glb#kaki-rig', 'kaki'), kaki = kakiArt?.g ?? kakiPlaceholder(k), eyes = kaki.getObjectByName('kaki-eyes');
  const jet = jetPlaceholder(k);
  for (const o of [...bags, ...tags, courier, ring, rig, glow, flare, streaks, kaki, jet]) { o.visible = false; root.add(o); }
  // the Rain Vortex's water (changi.glb's 'vortex-water' tile): its texture scrolls up while the funnel drinks it, and down
  // again once the bottler is beaten; put back as found on dispose
  let water: T.Texture | null | undefined, water0 = 0;
  const findWater = () => {
    let found: T.Texture | null = null;
    ctx.scene.traverse((o) => { const m = (o as T.Mesh).material as T.MeshStandardMaterial | T.MeshStandardMaterial[] | undefined; for (const q of Array.isArray(m) ? m : m ? [m] : []) if (!found && q.name === 'vortex-water' && q.map) found = q.map; });
    water = found; if (found) water0 = (found as T.Texture).offset.y;
  };
  const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S1 = new T.Vector3(1, 1, 1), D = new T.Vector3(), Z = new T.Vector3(0, 0, 1);
  let t = 0, endT = -1, lastShut = 0, fixed = false;
  return {
    frame(g: ChapterGame, dt: number) {
      t += dt; const S = changiOf(g), n = g.stage, live = !!S && g.active && !g.won;
      // 9.1: a bag under each real delivery, a tag on each rider
      let nb = 0, nt = 0;
      if (live && n === 0) for (const d of g.drones) {
        if (d.state === 'defeat') continue;
        if (d.tag === 'friend' && nb < bags.length) { const b = bags[nb++]; b.visible = true; b.position.set(d.x, d.y, d.z); b.rotation.y = d.face; }
        else if (d.tag === 'rider' && nt < tags.length) { const q = tags[nt++]; q.visible = true; q.position.set(d.x, d.y, d.z); q.rotation.y = d.face + Math.sin(t * 6) * 0.15; }
      }
      for (let i = nb; i < bags.length; i++) bags[i].visible = false; for (let i = nt; i < tags.length; i++) tags[i].visible = false;
      // 9.2: Kaki's cargo drone, off east along the coast (a loop from Marine Parade to the airport, 40 m up)
      courier.visible = !!S && g.active && n === 1;
      if (courier.visible) { const u = (t / 14) % 1; courier.position.set(MARINE.x + 40 + u * 360, 40 + Math.sin(t * 2) * 0.6, MARINE.z - 30 + u * 20); courier.rotation.y = -Math.PI / 2 + 0.05; }
      // 9.3: the gold ring, until the hero is inside
      ring.visible = !!S && g.active && n === 2 && !S.inside; if (ring.visible) ringMat.opacity = 0.7 + Math.sin(t * 4) * 0.15;
      // 9.4
      const b = n === 3 ? S?.boss ?? null : null; rig.visible = !!b; if (!b) { glow.visible = flare.visible = streaks.visible = false; if (endT < 0) kaki.visible = jet.visible = false; }
      if (water === undefined && b) findWater();
      if (b) {
        if (!fixed) { fixed = true; if (art && b.valves.length < 6) for (let i = b.valves.length + 1; i <= 6; i++) art.close(i, true); if (!art) for (let i = b.valves.length; i < 6; i++) ph.valves[i].visible = false; }
        // the valves: the lit one glows, a shut one closes
        const shut = b.valves.filter((v) => v.shut).length;
        if (shut !== lastShut) { lastShut = shut; b.valves.forEach((v, i) => { if (v.shut) { if (art) art.close(i + 1); else ph.valves[i].getObjectByName('wheel')!.visible = false; } }); }
        const lit = b.lit >= 0 ? VALVE_AT[b.lit] : null; glow.visible = !!lit && b.state === 'valves';
        if (lit) { glow.position.set(lit[0], lit[1] + 0.4, lit[2]); glow.scale.setScalar(1 + Math.sin(t * 8) * 0.18); glowMat.opacity = 0.45 + Math.sin(t * 8) * 0.15; }
        // the funnel's red flare as it winds up and gulps
        const warn = b.gulp === 'windup' || b.gulp === 'gulp'; flare.visible = warn && b.state !== 'down';
        if (flare.visible) { flareMat.opacity = b.gulp === 'gulp' ? 0.45 : 0.18 + 0.15 * Math.abs(Math.sin(t * 9)); flare.rotation.y = t * (b.gulp === 'gulp' ? 9 : 4); }
        ph.funnelMat.emissiveIntensity = warn ? 0.6 + Math.sin(t * 12) * 0.3 : 0;
        // the streaks: water and air flowing into the mouth, faster while it gulps
        const p = pullOf(g); streaks.visible = p > 0;
        if (p > 0) {
          for (let i = 0; i < STREAKS; i++) {
            const s = seeds[i], u = (s.s + t * p * 0.12) % 1, r = 6 + (1 - u) * 26, y = MOUTH[1] + (s.y - MOUTH[1]) * (1 - u);
            P.set(MOUTH[0] + Math.cos(s.a + u * 0.8) * r, y, MOUTH[2] + Math.sin(s.a + u * 0.8) * r); D.set(MOUTH[0] - P.x, MOUTH[1] - P.y, MOUTH[2] - P.z).normalize();
            Q.setFromUnitVectors(Z, D); M.compose(P, Q, S1); streaks.setMatrixAt(i, M);
          }
          streaks.instanceMatrix.needsUpdate = true;
        }
        if (art) { art.play(b.state === 'rise' ? 'dock' : b.state === 'down' ? 'defeat' : b.gulp === 'windup' ? 'windup' : b.gulp === 'gulp' ? 'attack' : 'idle', b.state === 'rise' || b.state === 'down' || b.gulp === 'windup'); art.mixer.update(dt); }
        if (b.state === 'down' && endT < 0) endT = 0;
        // Kaki sits in the cab (K2's rig shows Kaki on the cab's own screen, so the drone shows only as it pops out)
        if (endT < 0) { kaki.visible = !art; kaki.position.set(CAB_AT[0], CAB_AT[1] + 1.6, CAB_AT[2]); kaki.rotation.y = BOTTLER.yaw; }
      }
      // the water: drunk upwards during the fight, pouring again after it
      if (water) water.offset.y = b && endT < 0 ? water.offset.y + dt * 0.4 : water.offset.y - dt * 0.5;
      // the ending (from the bottler going down, and on past the win while the results card shows)
      if (endT >= 0) {
        endT += dt; kaki.visible = true; jet.visible = true; if (kakiArt) { kakiArt.play(endT < 1.4 ? 'wave' : 'zoom-off', endT >= 1.4); kakiArt.mixer.update(dt); }
        const cab = new T.Vector3(CAB_AT[0], CAB_AT[1] + 1.6, CAB_AT[2]), top = new T.Vector3(JEWEL.x, JEWEL.ry + 8, JEWEL.z), onJet = new T.Vector3(RUNWAY.x, 4.5, RUNWAY.z + 6);
        if (endT < 1.4) { kaki.position.copy(cab).y += Math.min(1, endT * 2) * 2; if (eyes) eyes.visible = !(endT > 0.6 && endT < 0.75) && !(endT > 0.95 && endT < 1.1); } // pops out, blinks twice
        else if (endT < 3.2) { const u = (endT - 1.4) / 1.8; kaki.position.lerpVectors(cab, top, u * u); }
        else if (endT < 5) { const u = (endT - 3.2) / 1.8; kaki.position.lerpVectors(top, onJet, u); kaki.position.y += Math.sin(u * Math.PI) * 10; }
        else kaki.position.copy(onJet);
        kaki.rotation.y = endT < 3.2 ? BOTTLER.yaw : -Math.PI / 2;
        // the jet waits on the runway nose east, then rolls and climbs out east with Kaki aboard
        const roll = Math.max(0, endT - 5.2), x = RUNWAY.x + roll * roll * 6, y = 3.6 + Math.max(0, roll - 1.8) ** 2 * 3;
        jet.position.set(x, y, RUNWAY.z); jet.rotation.set(0, -Math.PI / 2, 0); jet.rotateX(Math.min(0.25, Math.max(0, roll - 1.8) * 0.12));
        if (endT >= 5) { kaki.position.set(x, y + 2.5, RUNWAY.z + 6); kaki.visible = endT < 6; }
        if (endT > 14) { jet.visible = kaki.visible = false; }
      }
    },
    dispose() { if (water) water.offset.y = water0; k.dispose(); },
  };
}

export const SCENE: ChapterDrawer = { id: 'changi', create };
