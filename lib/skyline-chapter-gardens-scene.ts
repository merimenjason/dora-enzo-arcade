// Skyline Guardians, chapter 4: Grove lights, its drawing (the set pieces, Kaki's rig, the props). Packet C-gardens owns this
// file; lib/skyline-story-scene.ts lists it, and packet S calls it from the scene. Drawing only: it reads the game, never
// changes it. The contract is in docs/skyline-chapters.md, "P0 contracts".
//
// Kaki, the kite-rig and the props are K1's models (docs/skyline-chapters-notes/K1.md): `kaki/kaki.glb#kaki-rig`,
// `kaki/rig-kite.glb#kite-rig`, and `grove-switch`, `orchid-crate` and `anchor-pin` from props-story.glb. They load only
// once `KAKI` in lib/skyline-city.ts lists those files; until then (or if one is missing) a simple placeholder shape of
// the same size stands in. The models are placed still, in their rest pose, with no clips played. The base scene draws every drone; the crate, the pins and the
// core are drones too (tags 'crate', 'pin', 'core'), and the scene should skip those three tags, as they are drawn here.
import * as T from 'three/webgpu';
import type { ChapterDrawer, DrawCtx } from './skyline-story-scene';
import type { ChapterGame } from './skyline-story';
import { rigMixer } from './skyline-rig-mixer';
import { BODY_Y } from './skyline-game';
import { SWITCHES, DOME_PAD, RIG, gardensOf, bandHalf, beamWouldTake } from './skyline-chapter-gardens';

const basic = (color: number, opacity = 1) => new T.MeshBasicNodeMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
const toon = (color: number, emissive = 0) => new T.MeshStandardNodeMaterial({ color, emissive, roughness: 0.7 });

/** a model by its node name, or the placeholder; either way scaled and put in `root` */
function prop(ctx: DrawCtx, model: string, name: string, make: () => T.Object3D, fit?: (o: T.Object3D) => void): T.Object3D {
  const m = ctx.model(model), o = m ?? make(); if (m && fit) fit(m); o.name = name; ctx.root.add(o); return o;
}
/** the kite-rig model: K1's kite is about 24 by 29 m with its own six cables and pins; here it is shrunk to the rules'
 *  rig and its cable and pin bones are folded away, because the pins are the rules' own, drawn below */
function fitKite(o: T.Object3D) {
  o.scale.setScalar((RIG.r * 2.2) / 26);
  o.traverse((b) => { if (/^(cable|pin)[._]?\d$/.test(b.name)) b.scale.setScalar(1e-4); });
}
/** Kaki: a round orange-and-cream courier bird with a delivery bag (placeholder) */
function kakiShape() {
  const g = new T.Group(), body = new T.Mesh(new T.SphereGeometry(0.9, 16, 12), toon(0xf08a3c)), belly = new T.Mesh(new T.SphereGeometry(0.62, 12, 10), toon(0xfff1d6));
  belly.position.set(0, -0.15, 0.45); const beak = new T.Mesh(new T.ConeGeometry(0.22, 0.5, 8), toon(0xffc533)); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.2, 0.95);
  const bag = new T.Mesh(new T.BoxGeometry(0.9, 0.8, 0.6), toon(0x2fbf71)); bag.position.set(0, 0.1, -0.9);
  const eyeM = basic(0x1b1b1b); for (const s of [-1, 1]) { const e = new T.Mesh(new T.SphereGeometry(0.1, 8, 6), eyeM); e.position.set(0.3 * s, 0.4, 0.78); g.add(e); }
  g.add(body, belly, beak, bag); return g;
}
/** the kite-rig: a green diamond kite with a hub (placeholder) */
function rigShape() {
  const g = new T.Group(), sail = new T.Mesh(new T.OctahedronGeometry(1, 0), toon(0x2fbf71, 0x0a3018));
  sail.scale.set(RIG.r * 1.3, RIG.h * 0.5, RIG.r * 1.3); const hub = new T.Mesh(new T.CylinderGeometry(RIG.r * 0.55, RIG.r * 0.7, RIG.h, 16), toon(0x40464f));
  const rim = new T.Mesh(new T.TorusGeometry(RIG.r, 0.35, 8, 32), toon(0xffc533, 0x3a2a00)); rim.rotation.x = Math.PI / 2;
  g.add(sail, hub, rim); return g;
}
const switchShape = () => { const g = new T.Group(), post = new T.Mesh(new T.CylinderGeometry(0.15, 0.2, 1.4, 8), toon(0x40464f)), bulb = new T.Mesh(new T.SphereGeometry(0.6, 12, 10), toon(0x8a7a4a)); post.position.y = -0.7; bulb.name = 'bulb'; g.add(post, bulb); return g; };
const crateShape = () => { const g = new T.Group(), box = new T.Mesh(new T.BoxGeometry(2.2, 1.6, 1.6), toon(0xb07a45)); const fl = new T.Mesh(new T.SphereGeometry(0.5, 10, 8), toon(0xd96ad9)); fl.position.y = 1; for (const x of [-0.6, 0.6]) { const f = fl.clone(); f.position.x = x; g.add(f); } g.add(box); return g; };
const pinShape = () => { const g = new T.Group(), shaft = new T.Mesh(new T.CylinderGeometry(0.35, 0.35, 2.6, 10), toon(0xffc533, 0x4a3500)), head = new T.Mesh(new T.TorusGeometry(0.6, 0.2, 8, 16), toon(0xffc533, 0x4a3500)); head.position.y = 1.6; g.add(shaft, head); return g; };

export const SCENE: ChapterDrawer = {
  id: 'gardens',
  create(ctx) {
    const root = ctx.root, kaki = prop(ctx, 'kaki/kaki.glb#kaki-rig', 'kaki', kakiShape), rig = prop(ctx, 'kaki/rig-kite.glb#kite-rig', 'rig-kite', rigShape, fitKite);
    const kakiMx = rigMixer(kaki), rigMx = rigMixer(rig), dock = rig.getObjectByName('dock'), at = new T.Vector3();
    kakiMx?.play('idle'); rigMx?.play('idle');
    const switches = SWITCHES.map(([x, y, z]) => { const o = prop(ctx, 'grove-switch', 'switch', switchShape); o.position.set(x, o.getObjectByName('bulb') ? y : y - 1, z); return o; });
    const litM = toon(0xfff27a, 0xffd23a), offM = toon(0x8a7a4a);
    const crate = prop(ctx, 'orchid-crate', 'orchid-crate', crateShape);
    const pad = new T.Mesh(new T.CylinderGeometry(DOME_PAD.r, DOME_PAD.r, 0.25, 32), basic(0xffc533, 0.85)); pad.position.set(DOME_PAD.x, DOME_PAD.y + 0.15, DOME_PAD.z); root.add(pad);
    const pins: T.Object3D[] = [], cables: T.Line[] = [], cableM = new T.LineBasicNodeMaterial({ color: 0x2b2b2b });
    const band = new T.Mesh(new T.CylinderGeometry(RIG.reach, RIG.reach, 1, 48, 1, true), new T.MeshBasicNodeMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.3, side: T.DoubleSide, depthWrite: false }));
    band.position.set(RIG.x, 0, RIG.z); root.add(band);
    const core = new T.Mesh(new T.SphereGeometry(1.6, 16, 12), toon(0xff5a3a, 0xff3010)); root.add(core);
    const aimM = new T.LineDashedNodeMaterial({ color: 0x7ef0ff, dashSize: 0.6, gapSize: 0.5 }), aimGeo = new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]), aim = new T.Line(aimGeo, aimM); root.add(aim);
    let t = 0, downT = 0;
    return {
      frame(g: ChapterGame, dt: number) {
        t += dt; const s = gardensOf(g), n = g.stage, r = s.rig;
        // Kaki on the rig in the boss, otherwise on a perch above the Cloud Forest
        // (the rig stays up 3 s once beaten, for its defeat clip, as Kaki pops out and zooms off)
        downT = r?.state === 'down' ? downT + dt : 0;
        rig.visible = !!r && (r.state !== 'down' || (!!rigMx && downT < 3)); kaki.visible = downT < 5;
        if (r) { rig.position.set(RIG.x, r.y + Math.sin(t * 1.3) * 0.3 - Math.max(0, downT - 1) * 4, RIG.z); rig.rotation.y = t * 0.25; rig.updateMatrixWorld(true); if (dock && rigMx) dock.getWorldPosition(at); else at.set(RIG.x, r.y + RIG.h * 0.5 + 1.2, RIG.z); kaki.position.copy(at); }
        else kaki.position.set(RIG.x, 62 + Math.sin(t * 2) * 0.4, RIG.z);
        if (downT > 0) { const k = Math.max(0, downT - 1.2); kaki.position.set(RIG.x - k * 4, (r?.y ?? RIG.y) + Math.min(1, downT) * 3 + k * k * 3, RIG.z + k * k * 9); }
        kaki.rotation.y = downT > 1.2 ? Math.PI : Math.atan2(g.hero.x - kaki.position.x, g.hero.z - kaki.position.z);
        if (kakiMx) { kakiMx.play(downT > 1.2 ? 'zoom-off' : downT > 0 ? 'pop-out' : 'idle', downT > 0); kakiMx.update(dt); }
        if (rigMx && r) {
          // its clips: windup while the band warns, attack as it sweeps, sag once its pins are out, hurt on the core's hits, defeat when down;
          // each pin being pulled (held by the tractor) plays its pull-<n>, and a pin pulled out keeps its pose
          const cd = r.core != null ? g.drones.find((d) => d.id === r.core) : undefined;
          const clip = r.state === 'down' ? 'defeat' : r.state === 'warn' ? 'windup' : r.state === 'sweep' ? 'attack' : r.state === 'sag' ? 'sag' : cd?.state === 'hurt' ? 'hurt' : rigMx.busy() ? '' : 'idle';
          if (clip === 'defeat') rigMx.solo(clip); else rigMx.play(clip, clip !== 'idle');
          if (r.state !== 'down') s.pins.forEach((p, i) => { if (p.hold > 0 || p.out) rigMx.part(`pull-${i + 1}`); else rigMx.stop(`pull-${i + 1}`); });
          rigMx.update(dt);
        }
        // the switches: only in 4.1, lit gold once touched
        switches.forEach((o, i) => { o.visible = n === 0; const b = o.getObjectByName('bulb') as T.Mesh | undefined; if (b) b.material = s.lit[i] ? litM : offM; const lever = o.getObjectByName('grove-switch-lever'); if (lever) lever.rotation.x = s.lit[i] ? -0.7 : 0.7; o.scale.setScalar(s.lit[i] ? 1 : 1 + Math.sin(t * 4 + i) * 0.08); });
        // the orchid crate and the gold pad: 4.3
        const c = s.crate; crate.visible = n === 2 && !!c; pad.visible = n === 2 && !!c && !c.done;
        if (c) crate.position.set(c.x, c.y, c.z);
        // the pins and their cables up to the rig: 4.4
        while (pins.length < s.pins.length) { pins.push(prop(ctx, 'anchor-pin', 'anchor-pin', pinShape)); const l = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]), cableM); cables.push(l); root.add(l); }
        pins.forEach((o, i) => {
          const p = s.pins[i], on = !!p && !p.out && n === 3; o.visible = on; cables[i].visible = on && !!r; if (!p || !on) return;
          const wob = p.hold > 0 ? Math.sin(t * 40) * 0.12 * (p.hold / 90) : 0; o.position.set(p.x + wob, p.y + (p.hold / 90) * 1.2, p.z);
          if (r) { const a = cables[i].geometry.attributes.position as T.BufferAttribute; a.setXYZ(0, p.x, p.y + 1.6, p.z); a.setXYZ(1, RIG.x, r.y, RIG.z); a.needsUpdate = true; }
        });
        // the red band: faint while it warns, bright while it sweeps
        const live = !!r && (r.state === 'warn' || r.state === 'sweep'); band.visible = live;
        if (r && live) { band.position.y = r.bandY; band.scale.y = bandHalf(g) * 2; (band.material as T.MeshBasicNodeMaterial).opacity = r.state === 'sweep' ? 0.55 : 0.18 + 0.12 * Math.sin(t * 10); }
        // the core, once the rig has sagged
        const cd = r?.core != null ? g.drones.find((d) => d.id === r.core) : undefined; core.visible = !!cd && cd.state !== 'defeat';
        if (cd) { core.position.set(cd.x, cd.y, cd.z); core.scale.setScalar(1 + Math.sin(t * 6) * 0.1); }
        // a dotted line from Dora to what the beam would take now (the same cone check as the rules)
        const q = g.goal(), h = g.hero; aim.visible = q.kind === 'item' && !g.tow && beamWouldTake(g, q.x, q.y, q.z);
        if (aim.visible) { const a = aimGeo.attributes.position as T.BufferAttribute; a.setXYZ(0, h.x, h.y + BODY_Y, h.z); a.setXYZ(1, q.x, q.y, q.z); a.needsUpdate = true; aim.computeLineDistances(); }
      },
      dispose() { for (const m of [litM, offM, cableM, aimM]) m.dispose(); aimGeo.dispose(); },
    };
  },
};
