// Skyline Guardians, chapter 6: Island hop, its drawing (the set pieces, Kaki's rig, the props). Packet C-sentosa owns this
// file; lib/skyline-story-scene.ts lists it, and packet S calls it from the scene. Drawing only: it reads the game, never
// changes it. The contract is in docs/skyline-chapters.md, "P0 contracts".
//
// Kaki and the globe-lifter are K1's and K2's models: `kaki/kaki.glb#kaki-rig` and `kaki/rig-lifter.glb#lifter-rig`. They
// load only once `KAKI` in lib/skyline-city.ts lists those files; until then a simple placeholder of the same size stands
// in. The models are placed still, in their rest pose, with no clips played (as Gardens'); a pod that is popped, or not in
// play with help on (pods 5 and 6), has its `pod.i` bone scaled to nothing, and the `globe-gift` mesh is hidden on the rig
// once the globe drops (the falling globe is drawn here, as the stage's own object).
//  - 6.1: the jammed red cabin round the 'cabin' drone (it hides the drone inside it), and a gold dock ring at Sentosa
//    station on the cable, bright while towing;
//  - 6.2: the gold arrow along the line asked for, from its start to past its last rider;
//  - 6.3: the kites caught in the palms (the next one bright), the one being carried trailing on its string, the freed
//    ones flying over the lifeguard tower, the tower's teal landing ring while carrying, and wind streaks while a gust blows;
//  - 6.4: the lifter (Kaki in its cab) flying its line, the red column, the dropped globe (round the 'globe' drone), the
//    beam's line to it once caught, the plinth's gold ring, and Kaki zooming off north after the win. While the lifter
//    has the globe, the district's own globe (sentosa.glb `uss-globe`) is hidden, and shown again after.
// The base scene draws every drone; the cabin and the globe are drones too (tags 'cabin', 'globe'), each hidden inside
// the prop drawn round it here. The scene should skip those two tags (a note for packet I).
import * as T from 'three/webgpu';
import type { ChapterDrawer, DrawCtx } from './skyline-story-scene';
import type { ChapterGame } from './skyline-story';
import { rigMixer } from './skyline-rig-mixer';
import { BODY_Y } from './skyline-game';
import { GLOBE, KITES, LIFTER, LINES, PLINTH, TOW, cabinAt, lineOf, view } from './skyline-chapter-sentosa';

const PI = Math.PI, GOLD = 0xffc24a, ORANGE = 0xff7a1a, TEAL = 0x3ae8d0, RED = 0xff3a2a, CABIN_RED = 0xd8262e;
const KITE_COLS = [0xff4f8b, 0x3ab0ff, 0xffd23a, 0x6be36b];

export const SCENE: ChapterDrawer = {
  id: 'sentosa',
  create(ctx: DrawCtx) {
    const root = ctx.root, mats: T.Material[] = [], geos: T.BufferGeometry[] = [];
    const mat = (color: number, o: { glow?: boolean; opacity?: number; side?: T.Side } = {}) => {
      const m = o.glow ? new T.MeshBasicNodeMaterial({ color }) : new T.MeshStandardNodeMaterial({ color, roughness: 0.6, metalness: 0.1 });
      if (o.opacity !== undefined) { m.transparent = true; m.opacity = o.opacity; m.depthWrite = false; } if (o.side !== undefined) m.side = o.side; mats.push(m); return m;
    };
    const geo = <G extends T.BufferGeometry>(g: G) => { geos.push(g); return g; };
    const mesh = (g: T.BufferGeometry, m: T.Material, parent: T.Object3D = root) => { const o = new T.Mesh(g, m); parent.add(o); return o; };
    /** a model from the loaded GLBs ('file#node'), or the placeholder built here; `real` says which */
    const node = (model: string, name: string, make: () => T.Object3D) => { const m = ctx.model(model), o = m ?? make(); o.name = name; root.add(o); return { o, real: !!m }; };

    // ---- Kaki (placeholder): a courier bag with a screen face and four little rotors ----
    const kakiShape = () => {
      const k = new T.Group(); mesh(geo(new T.BoxGeometry(1.6, 1.4, 1.4)), mat(ORANGE), k);
      const scr = mesh(geo(new T.BoxGeometry(1.2, 0.8, 0.1)), mat(0x10161c), k); scr.position.set(0, 0.15, 0.72);
      for (const s of [-1, 1]) { const e = mesh(geo(new T.SphereGeometry(0.12, 8, 6)), mat(0x6ff7ff, { glow: true }), k); e.position.set(s * 0.25, 0.25, 0.79); }
      const smile = mesh(geo(new T.TorusGeometry(0.22, 0.04, 6, 12, PI)), mat(0x6ff7ff, { glow: true }), k); smile.position.set(0, 0.05, 0.79); smile.rotation.z = PI;
      for (const s of [-1, 1]) for (const f of [-1, 1]) { const r = mesh(geo(new T.CylinderGeometry(0.45, 0.45, 0.06, 12)), mat(0x2a2f36, { opacity: 0.6 }), k); r.position.set(s * 1.05, 0.75, f * 0.7); }
      return k;
    };
    const kaki = node('kaki/kaki.glb#kaki-rig', 'kaki', kakiShape).o, kakiMx = rigMixer(kaki); kakiMx?.play('idle');

    // ---- 6.1: the jammed cabin and the dock ring ----
    const cabin = new T.Group(); cabin.name = 'jammed-cabin'; root.add(cabin);
    const shell = mesh(geo(new T.BoxGeometry(4.4, 3.2, 3.6)), mat(CABIN_RED), cabin); shell.position.y = 0;
    const glassM = mat(0x9fd8ff, { glow: true, opacity: 0.85 });
    for (const s of [-1, 1]) { const w = mesh(geo(new T.PlaneGeometry(3.4, 1.2)), glassM, cabin); w.position.set(0, 0.4, s * 1.81); if (s < 0) w.rotation.y = PI; }
    const roof = mesh(geo(new T.BoxGeometry(4.6, 0.25, 3.8)), mat(0xf2f2f2), cabin); roof.position.y = 1.7;
    const grip = mesh(geo(new T.BoxGeometry(0.25, 2.6, 0.25)), mat(0x3a3f46), cabin); grip.position.y = 3.0;
    const tourists = Array.from({ length: 3 }, (_, i) => { const t = mesh(geo(new T.SphereGeometry(0.28, 8, 6)), mat([0xf2c9a0, 0x8a5a3c, 0xffe0bd][i]), cabin); t.position.set(-1.2 + i * 1.2, 0.45, 1.65); return t; });
    const dock = mesh(geo(new T.TorusGeometry(3.2, 0.3, 8, 36)), mat(GOLD, { glow: true }));
    const dockDim = mat(GOLD, { glow: true, opacity: 0.35 });
    const dockAt = cabinAt(TOW.dock); dock.position.set(dockAt[0], dockAt[1], dockAt[2]); dock.lookAt(cabinAt(TOW.dock - 0.05)[0], dockAt[1], cabinAt(TOW.dock - 0.05)[2]);
    const dockBright = dock.material as T.Material;

    // ---- 6.2: the gold arrow ----
    const arrow = new T.Group(); arrow.name = 'line-arrow'; root.add(arrow);
    const arrowM = mat(GOLD, { glow: true, opacity: 0.8 });
    const shaft = mesh(geo(new T.BoxGeometry(0.9, 0.9, 1)), arrowM, arrow);
    const head = mesh(geo(new T.ConeGeometry(1.6, 2.6, 3)), arrowM, arrow); head.rotation.x = PI / 2;
    const tailRing = mesh(geo(new T.TorusGeometry(1.6, 0.18, 8, 28)), mat(GOLD, { glow: true }), arrow);

    // ---- 6.3: kites, wind streaks, the tower ring ----
    const kiteShape = (c: number) => {
      const k = new T.Group(); const sail = mesh(geo(new T.OctahedronGeometry(1, 0)), mat(c, { side: T.DoubleSide }), k); sail.scale.set(1.1, 1.5, 0.08);
      const tail = mesh(geo(new T.BoxGeometry(0.06, 2.2, 0.06)), mat(0xffffff), k); tail.position.y = -2.4;
      for (let i = 0; i < 3; i++) { const bow = mesh(geo(new T.BoxGeometry(0.4, 0.12, 0.04)), mat(c), k); bow.position.y = -1.8 - i * 0.6; }
      return k;
    };
    const kites = KITES.map((_, i) => { const k = kiteShape(KITE_COLS[i]); root.add(k); return k; });
    const stringM = mat(0xffffff, { opacity: 0.7 }), string = mesh(geo(new T.CylinderGeometry(0.03, 0.03, 1, 4)), stringM);
    const towerRing = mesh(geo(new T.RingGeometry(3.2, 4, 36)), mat(TEAL, { glow: true, opacity: 0.85, side: T.DoubleSide })); towerRing.rotation.x = -PI / 2;
    const windM = mat(0x8fd6ff, { glow: true, opacity: 0.8 }), windG = geo(new T.BoxGeometry(0.22, 0.22, 6));
    const streaks = Array.from({ length: 24 }, () => mesh(windG, windM));
    const seeds = streaks.map((_, i) => [Math.sin(i * 12.9898) * 0.5 + 0.5, Math.sin(i * 78.233) * 0.5 + 0.5, Math.sin(i * 39.425) * 0.5 + 0.5]);

    // ---- 6.4: the lifter, the red column, the globe, the plinth ----
    const rigShape = () => {
      const r = new T.Group(); const hub = mesh(geo(new T.CylinderGeometry(3, 3.4, 1.8, 16)), mat(0x40464f), r);
      const parasol = mesh(geo(new T.ConeGeometry(4.5, 1.6, 12)), mat(0xff6a8a), r); parasol.position.y = 1.8; hub.position.y = 0;
      LIFTER.pods.forEach(([x, y, z], i) => {
        const arm = mesh(geo(new T.BoxGeometry(0.5, 0.4, Math.hypot(x, z))), mat(0x3a3f46), r); arm.position.set(x / 2, 0, z / 2); arm.rotation.y = Math.atan2(x, z);
        const pod = new T.Group(); pod.name = `pod.${i + 1}`; pod.position.set(x, y, z); r.add(pod);
        mesh(geo(new T.CylinderGeometry(1.8, 1.8, 1.2, 16, 1, true)), mat(i % 2 ? 0xfff1d6 : 0x2fb0ff, { side: T.DoubleSide }), pod);
        const glow = mesh(geo(new T.TorusGeometry(1.8, 0.14, 6, 24)), mat(0xffe36a, { glow: true }), pod); glow.rotation.x = PI / 2; glow.position.y = 0.6;
      });
      const cab = new T.Group(); cab.name = 'cab'; cab.position.set(0, 2.2, 4); r.add(cab); mesh(geo(new T.BoxGeometry(2.4, 2, 2)), mat(CABIN_RED), cab);
      const sling = mesh(geo(new T.CylinderGeometry(0.15, 0.15, LIFTER.below - GLOBE.r, 6)), mat(0x3a3f46), r); sling.position.y = -(LIFTER.below - GLOBE.r) / 2;
      const gift = new T.Group(); gift.name = 'globe-gift'; gift.position.y = -LIFTER.below; r.add(gift); gift.add(giftShape());
      return r;
    };
    /** the gift-wrapped globe: a blue-and-silver ball with a red ribbon cross and a bow */
    function giftShape() {
      const g = new T.Group(); mesh(geo(new T.SphereGeometry(GLOBE.r, 28, 20)), mat(0x3a7fd8), g);
      const rib = mat(0xe8283a); for (const a of [0, PI / 2]) { const t = mesh(geo(new T.TorusGeometry(GLOBE.r + 0.05, 0.25, 6, 40)), rib, g); t.rotation.y = a; }
      for (const s of [-1, 1]) { const b = mesh(geo(new T.TorusGeometry(0.9, 0.3, 6, 16)), rib, g); b.position.set(s * 0.8, GLOBE.r + 0.6, 0); b.rotation.y = PI / 2; }
      return g;
    }
    const lifter = node('kaki/rig-lifter.glb#lifter-rig', 'lifter-rig', rigShape), rig = lifter.o;
    const podBones = LIFTER.pods.map((_, i) => rig.getObjectByName(`pod.${i + 1}`)), rigGift = rig.getObjectByName('globe-gift');
    const cabNode = rig.getObjectByName('cab'), dockNode = rig.getObjectByName('dock'), rigMx = rigMixer(rig); rigMx?.play('idle');
    let shot = false;
    const dropped = node('kaki/rig-lifter.glb#globe-gift', 'globe-dropped', giftShape).o;
    if (dropped.parent !== root) root.add(dropped); dropped.position.set(0, 0, 0);
    const column = mesh(geo(new T.CylinderGeometry(LIFTER.R, LIFTER.R, 80, 24, 1, true)), mat(RED, { glow: true, opacity: 0.35, side: T.DoubleSide }));
    const tether = mesh(geo(new T.CylinderGeometry(0.12, 0.12, 1, 6)), mat(0x7ff7ff, { glow: true, opacity: 0.7 }));
    const plinth = mesh(geo(new T.TorusGeometry(PLINTH.r - 0.5, 0.35, 8, 48)), mat(GOLD, { glow: true })); plinth.rotation.x = PI / 2; plinth.position.set(PLINTH.x, PLINTH.y + 0.3, PLINTH.z);
    /** the district's own globe, hidden while the lifter has it */
    const homeGlobes: T.Object3D[] = []; let looked = 0;
    const findGlobes = () => { homeGlobes.length = 0; ctx.scene.traverse((o) => { if (/^uss-globe(-lod\d)?$/.test(o.name) && !root.getObjectById(o.id)) { const q = (o.parent as T.LOD | null)?.isLOD ? o.parent! : o; if (!homeGlobes.includes(q)) homeGlobes.push(q); } }); };
    // (a LOD sets its levels' visibility itself every frame, so it is the LOD that is hidden)
    let won = 0;

    const lineTo = (o: T.Object3D, ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
      const L = Math.hypot(bx - ax, by - ay, bz - az) || 1e-3; o.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2); o.scale.set(1, L, 1);
      o.lookAt(bx, by, bz); o.rotateX(PI / 2);
    };
    return {
      frame(g: ChapterGame, dt: number) {
        const v = view(g), s = g.active && !g.won ? g.stage : -1, h = g.hero, now = g.t / 60;
        // 6.1
        const cd = v.cabin.d; cabin.visible = s === 0 && !!cd && cd.state !== 'defeat'; dock.visible = s === 0;
        if (cabin.visible && cd) {
          cabin.position.set(cd.x, cd.y, cd.z); cabin.rotation.y = cd.face + PI / 2; cabin.rotation.z = v.cabin.held ? Math.sin(now * 3) * 0.04 : 0.12; // jammed: tipped on its grip
          tourists.forEach((t, i) => (t.position.y = 0.45 + Math.abs(Math.sin(now * 5 + i)) * (v.cabin.held ? 0.25 : 0.05)));
        }
        if (s === 0) { dock.material = v.cabin.held ? dockBright : dockDim; dock.scale.setScalar(v.cabin.held ? 1 + Math.sin(now * 5) * 0.06 : 1); }
        // 6.2
        arrow.visible = s === 1 && !v.riders.every((r) => g.drones.find((d) => d.id === r.id)?.state === 'defeat');
        if (arrow.visible) {
          const L = lineOf(v.line, g.assist ? LINES.n.assist : LINES.n.strict), [tx, ty, tz] = L.tail, [hx, , hz] = L.head, len = Math.hypot(hx - tx, hz - tz), y = ty - 1.2;
          arrow.position.set(tx, y, tz); arrow.rotation.y = Math.atan2(hx - tx, hz - tz);
          shaft.scale.z = len - 2.2; shaft.position.set(0, 0, (len - 2.2) / 2); head.position.set(0, 0, len - 1.1);
          tailRing.position.set(0, 1.2, 0); tailRing.scale.setScalar(v.tail ? 1.3 + Math.sin(now * 8) * 0.1 : 1); (arrowM as T.MeshBasicNodeMaterial).opacity = v.tail ? 0.95 : 0.6 + Math.sin(now * 4) * 0.15;
        }
        // 6.3
        const breeze = s === 2;
        kites.forEach((k, i) => {
          k.visible = breeze;
          if (!breeze) return;
          const [x, y, z] = KITES[i];
          if (i < v.kite) { const p = g.padOf('siloso-lifeguard'); k.position.set(p.x + (i - 1.5) * 4, p.y + 14 + Math.sin(now * 2 + i) * 1.2, p.z + 6); k.rotation.set(0, 0, Math.sin(now * 3 + i) * 0.3); }
          else if (i === v.kite && v.carrying) { k.position.set(h.x + Math.sin(h.yaw) * 2, h.y + BODY_Y + 6.5 + Math.sin(now * 4) * 0.4, h.z + Math.cos(h.yaw) * 2); k.rotation.set(0, h.yaw, Math.sin(now * 5) * 0.25); k.scale.setScalar(0.7); }
          else { k.position.set(x, y + (i === v.kite ? Math.sin(now * 3) * 0.3 : 0), z); k.rotation.set(0.3, 0, i === v.kite ? Math.sin(now * 6) * 0.2 : 0.6); k.scale.setScalar(i === v.kite ? 1.15 : 0.85); }
        });
        string.visible = breeze && v.carrying;
        if (string.visible) { const k = kites[v.kite]; lineTo(string, h.x, h.y + BODY_Y + 0.6, h.z, k.position.x, k.position.y - 1, k.position.z); }
        towerRing.visible = breeze && v.carrying;
        if (towerRing.visible) { const p = g.padOf('siloso-lifeguard'); towerRing.position.set(p.x, p.y + 0.1, p.z); towerRing.scale.setScalar(1 + Math.sin(now * 4) * 0.05); }
        const blow = breeze && v.gust.blowing;
        streaks.forEach((o, i) => {
          o.visible = blow; if (!blow) return;
          const [a, b, c] = seeds[i], dx = (v.gust.k % 2 ? 0.6 : -0.6), L = Math.hypot(dx, 1), wx = dx / L, wz = -1 / L, run = ((now * 14 + a * 40) % 40) - 20;
          o.position.set(h.x + (b - 0.5) * 22 + wx * run, h.y + BODY_Y + (c - 0.5) * 8, h.z + (a - 0.5) * 30 + wz * run); o.rotation.y = Math.atan2(wx, wz);
        });
        (windM as T.MeshBasicNodeMaterial).opacity = 0.7 + Math.sin(now * 9) * 0.1;
        // 6.4
        const boss = s === 3 || (g.won && g.stage === 3);
        rig.visible = boss; column.visible = s === 3 && !!v.shot; plinth.visible = s === 3 && v.caught;
        if (boss) {
          const L = v.lift; rig.position.set(L.x, L.y, L.z); rig.rotation.y = L.yaw; rig.rotation.x = v.safe > 0 ? Math.sin(now * 14) * 0.06 : 0;
          const n = g.assist ? LIFTER.n.assist : LIFTER.n.strict;
          podBones.forEach((b, i) => {
            if (!b) return; const id = v.pods[i], d = id === undefined ? null : g.drones.find((q) => q.id === id);
            // with the rig's clips: a pod out of play (5 and 6 with help on) is popped to its end at once, a beaten one plays
            // its pop; without them (the placeholder) it is scaled away
            if (rigMx && !g.won) { if (i >= n) rigMx.part(`pop-${i + 1}`, true); else if (!d || d.state === 'defeat') rigMx.part(`pop-${i + 1}`); else { rigMx.stop(`pop-${i + 1}`); b.scale.setScalar(d.state === 'hurt' ? 1.15 : 1); } return; }
            if (!rigMx) b.scale.setScalar(i >= n || !d || d.state === 'defeat' ? 1e-4 : d.state === 'hurt' ? 1.15 : 1);
          });
          if (rigMx) {
            // the body: windup while the confetti column warns, attack as it fires, hurt while it reels, defeat alone on the
            // win; drop-1 opens the claw once the globe has gone
            if (g.won) rigMx.solo('defeat');
            else { if (shot && !v.shot) rigMx.play('attack', true); else if (v.shot) rigMx.play('windup', true); else if (v.safe > 0) rigMx.play('hurt', true); else if (!rigMx.busy()) rigMx.play('idle'); }
            if (v.globe && !g.won) rigMx.part('drop-1'); else if (!v.globe && !g.won) rigMx.stop('drop-1');
            shot = !!v.shot; rigMx.update(dt); rig.updateMatrixWorld(true);
          }
          if (rigGift) rigGift.visible = !v.globe;
          if (!g.won) { won = 0; kaki.visible = true; kakiMx?.play('idle'); if (dockNode) { dockNode.getWorldPosition(kaki.position); kaki.scale.setScalar(1); } else { const c = cabNode ? cabNode.getWorldPosition(new T.Vector3()) : new T.Vector3(L.x, L.y + 2.2, L.z); kaki.position.set(c.x, c.y + 1.6, c.z); kaki.scale.setScalar(0.8); } kaki.rotation.y = L.yaw; }
        }
        if (column.visible && v.shot) { column.position.set(v.shot.x, 40, v.shot.z); (column.material as T.MeshBasicNodeMaterial).opacity = 0.25 + 0.2 * Math.abs(Math.sin(now * (v.shot.t < 30 ? 24 : 10))); }
        dropped.visible = boss && !!v.globe && !v.home;
        if (dropped.visible && v.globe) { dropped.position.set(v.globe.x, v.globe.y, v.globe.z); dropped.rotation.y += dt * (v.caught ? 0.4 : 1.5); }
        tether.visible = s === 3 && v.caught && !!v.globe && !v.home;
        if (tether.visible && v.globe) lineTo(tether, h.x, h.y + BODY_Y, h.z, v.globe.x, v.globe.y + GLOBE.r, v.globe.z);
        // the district's own globe is up in the lifter's claw (or falling) until it is home
        if (looked <= 0) { findGlobes(); looked = 2; } else looked -= dt;
        for (const o of homeGlobes) o.visible = !(s === 3);
        // the win: Kaki pops out of the cab and zooms off north, for Orchard ("Rerouting to: Orchard Road")
        if (g.won && g.stage === 3) {
          won += dt; const L = v.lift, k = Math.max(0, won - 1.2);
          kaki.visible = won < 6; kaki.position.set(L.x + k * 2, L.y + 4 + Math.min(1, won) * 3 + k * k * 3, L.z - k * k * 9); kaki.rotation.y = PI; kakiMx?.play(won < 1.2 ? 'pop-out' : 'zoom-off', true);
        } else if (!boss) {
          // Kaki watches the other stages from close by
          kaki.scale.setScalar(1);
          if (s === 0 && cd) { kaki.visible = true; const [x, y, z] = cabinAt(TOW.from - 0.06); kaki.position.set(x, y + 4.6 + Math.sin(now * 2) * 0.2, z); kaki.rotation.y = Math.atan2(h.x - x, h.z - z); }
          else if (s === 1) { kaki.visible = true; kaki.position.set(GLOBE.x, GLOBE.y + GLOBE.r + 4 + Math.sin(now * 2) * 0.3, GLOBE.z); kaki.rotation.y = Math.atan2(h.x - GLOBE.x, h.z - GLOBE.z); }
          else if (s === 2) { kaki.visible = true; kaki.position.set(-470, 16 + Math.sin(now * 1.5) * 0.6, 530); kaki.rotation.y = Math.atan2(h.x + 470, h.z - 530); }
          else kaki.visible = false;
        }
        if (kaki.visible) kakiMx?.update(dt);
      },
      dispose() { for (const o of homeGlobes) o.visible = true; for (const m of mats) m.dispose(); for (const g of geos) g.dispose(); },
    };
  },
};
