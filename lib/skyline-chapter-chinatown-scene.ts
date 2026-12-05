// Skyline Guardians, chapter 3: Lantern night, its drawing (packet C-chinatown): the lantern crate, the hooks and the
// lantern lines over Pagoda Street (lit once hung, and lit for the rest of the chapter), the lantern the hero carries,
// Mdm Lim's stall and its guard ring, the red glow on the throwing rider and the foam pellets, the orange glow on riders
// perched on Maxwell's roof, and the Pinnacle locker: its doors, the cannon over each, the bolts (red, teal once bounced)
// and Kaki in the cab, who pops out and zips off when the last door is emptied. Kaki and the rig are K1's models
// ('kaki/kaki.glb#kaki-rig' and 'kaki/rig-locker.glb#locker-rig', their clips played on one AnimationMixer each), and the
// props 'lantern' and 'foam-pellet' from props-story.glb; each falls back to a simple placeholder shape while ctx.model
// returns nothing (the scene loads them once packet I lists them in KAKI). The hooks hang on lines across the street, so
// they stay drawer shapes (K1's 'lantern-hook' is a wall bracket). Drawing only: it reads the game and the chapter's
// state (ctState), never changes them. lib/skyline-story-scene.ts lists it.
import * as T from 'three/webgpu';
import type { ChapterDrawer } from './skyline-story-scene';
import type { ChapterGame } from './skyline-story';
import { BOSS3, CRATE, GUARD, HOOKS, LOCKER, STALL, cannonAt, ctState, doorAt } from './skyline-chapter-chinatown';

const RED = 0xd8342c, GOLD = 0xffc94a, TEAL = 0x3fd6c8, ORANGE = 0xff8a1f, SWARM = 0xf07a1a, PAPER = 0xf2e6c8, DARK = 0x2a2420;
const toon = (c: number) => new T.MeshToonNodeMaterial({ color: c });
const glow = (c: number, o = 0.9) => new T.MeshBasicNodeMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });

/** a paper lantern: a red drum with gold caps and a tassel (placeholder for props-story.glb#lantern) */
function lantern(model: (n: string) => T.Object3D | null): T.Object3D {
  const g = new T.Group(), m = model('lantern');
  // K1's lantern hangs down from its loop at 0, 0.85 m long: lift it so its middle is where the placeholder's is
  if (m) { m.position.y = 0.45; g.add(m); const lit = new T.Mesh(new T.SphereGeometry(0.6, 12, 8), glow(0xffa040, 0)); lit.name = 'lit'; g.add(lit); return g; }
  const body = new T.Mesh(new T.SphereGeometry(0.55, 14, 10).scale(1, 0.85, 1), toon(RED)); g.add(body);
  for (const y of [0.5, -0.5]) { const c = new T.Mesh(new T.CylinderGeometry(0.28, 0.28, 0.14, 12), toon(GOLD)); c.position.y = y; g.add(c); }
  const tas = new T.Mesh(new T.CylinderGeometry(0.05, 0.12, 0.5, 6), toon(GOLD)); tas.position.y = -0.85; g.add(tas);
  const lit = new T.Mesh(new T.SphereGeometry(0.62, 12, 8).scale(1, 0.85, 1), glow(0xffa040, 0)); lit.name = 'lit'; g.add(lit);
  return g;
}
/** Kaki: K1's rig, or a round delivery drone with a screen face (two eyes and a smile) on a food bag; `real` says which */
function kaki(model: (n: string) => T.Object3D | null): { o: T.Object3D; real: boolean } {
  const m = model('kaki/kaki.glb#kaki-rig'); if (m) return { o: m, real: true };
  const g = new T.Group(), bag = new T.Mesh(new T.BoxGeometry(2.4, 2, 2), toon(SWARM)); g.add(bag);
  const head = new T.Mesh(new T.SphereGeometry(1.3, 16, 12), toon(0xf4f1ea)); head.position.y = 1.9; g.add(head);
  const screen = new T.Mesh(new T.CircleGeometry(0.95, 20), new T.MeshBasicNodeMaterial({ color: 0x1b2a36 })); screen.position.set(0, 1.9, -1.25); screen.rotation.y = Math.PI; g.add(screen);
  for (const x of [-0.35, 0.35]) { const e = new T.Mesh(new T.CircleGeometry(0.14, 10), new T.MeshBasicNodeMaterial({ color: 0x7ff0ff })); e.position.set(x, 2.1, -1.27); e.rotation.y = Math.PI; e.name = 'eye'; g.add(e); }
  const smile = new T.Mesh(new T.TorusGeometry(0.32, 0.06, 6, 16, Math.PI), new T.MeshBasicNodeMaterial({ color: 0x7ff0ff })); smile.position.set(0, 1.75, -1.27); smile.rotation.set(0, Math.PI, Math.PI); g.add(smile);
  for (const s of [-1, 1]) { const rot = new T.Mesh(new T.CylinderGeometry(0.9, 0.9, 0.08, 16), glow(0xcfd8e0, 0.5)); rot.position.set(s * 1.6, 3.1, 0); rot.name = 'rotor'; g.add(rot); }
  return { o: g, real: false };
}
/** one AnimationMixer per rig: `loop` runs a looping clip, `once` plays a clip once and holds its last pose */
function mixerFor(o: T.Object3D) {
  const mx = new T.AnimationMixer(o), clip = (n: string) => T.AnimationClip.findByName(o.animations, n);
  return {
    update: (dt: number) => mx.update(dt),
    loop(n: string) { const c = clip(n); if (c) mx.clipAction(c).reset().play(); },
    once(n: string) { const c = clip(n); if (!c) return; const a = mx.clipAction(c); a.reset(); a.setLoop(T.LoopOnce, 1); a.clampWhenFinished = true; a.play(); },
    stop(n: string) { const c = clip(n); if (c) mx.clipAction(c).stop(); },
    reset(n: string) { mx.stopAllAction(); const c = clip(n); if (c) mx.clipAction(c).reset().play(); },
  };
}

export const SCENE: ChapterDrawer = {
  id: 'chinatown',
  create: (ctx) => {
    const root = ctx.root, model = (n: string) => ctx.model(n);
    // ---- 3.1: the crate, the lantern lines, the hooks and their lanterns, the carried lantern ----
    const crate = new T.Group(); crate.add(new T.Mesh(new T.BoxGeometry(3, 1.4, 2.2), toon(0x9a6a3a)));
    for (let k = 0; k < 4; k++) { const l = lantern(model); l.scale.setScalar(0.7); l.position.set(-0.9 + (k % 2) * 1.8, 1.0, k < 2 ? -0.4 : 0.4); crate.add(l); }
    crate.position.set(CRATE[0], 0.7, CRATE[2]); root.add(crate);
    const wireM = toon(DARK), hooks: { hook: T.Object3D; lamp: T.Object3D; ring: T.Mesh }[] = [];
    for (const [x, y, z] of HOOKS) {
      const wire = new T.Mesh(new T.BoxGeometry(0.06, 0.06, 16), wireM); wire.position.set(x, y + 1.2, 8); root.add(wire);
      const hook = new T.Mesh(new T.TorusGeometry(0.3, 0.07, 6, 12, Math.PI * 1.5), toon(GOLD)); hook.position.set(x, y + 0.8, z); root.add(hook);
      const lamp = lantern(model); lamp.position.set(x, y, z); lamp.visible = false; root.add(lamp);
      const ring = new T.Mesh(new T.TorusGeometry(1.6, 0.12, 8, 28), glow(GOLD, 0.85)); ring.position.set(x, y, z); ring.visible = false; root.add(ring);
      hooks.push({ hook, lamp, ring });
    }
    const carried = lantern(model); carried.visible = false; root.add(carried);
    // ---- 3.2: Mdm Lim's stall, the guard ring, the red glow, the pellets ----
    const stall = new T.Group(); { const b = new T.Mesh(new T.BoxGeometry(3.4, 1.2, 2), toon(0x5a7a4a)); b.position.y = 0.6; stall.add(b);
      const aw = new T.Mesh(new T.BoxGeometry(3.8, 0.12, 2.6), toon(0xc84030)); aw.position.y = 2.6; aw.rotation.z = 0.12; stall.add(aw);
      for (const x of [-1.6, 1.6]) { const p = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 2.6, 6), toon(DARK)); p.position.set(x, 1.3, 0.9); stall.add(p); } }
    stall.position.set(STALL[0], 0, STALL[2]); stall.rotation.y = Math.PI / 2; root.add(stall);
    const guard = new T.Mesh(new T.TorusGeometry(3, 0.1, 8, 40).rotateX(Math.PI / 2), glow(GOLD, 0.6)); guard.position.set(GUARD[0], GUARD[1] - 1.5, GUARD[2]); root.add(guard);
    const halo = (c: number) => { const m = new T.Mesh(new T.SphereGeometry(1.6, 14, 10), glow(c, 0.35)); m.visible = false; root.add(m); return m; };
    const redGlow = halo(RED), perchGlows = Array.from({ length: 3 }, () => halo(ORANGE));
    const pellet = model('foam-pellet') ?? new T.Mesh(new T.SphereGeometry(0.35, 10, 8), toon(0xff9ad0)); pellet.visible = false; root.add(pellet);
    // ---- 3.4: the Pinnacle locker, its doors and cannons, the bolt, Kaki ----
    const rig = new T.Group(); root.add(rig); const rigModel = model('kaki/rig-locker.glb#locker-rig'), rigMx = rigModel ? mixerFor(rigModel) : null;
    const W = LOCKER.x1 - LOCKER.x0, Hh = LOCKER.y1 - LOCKER.y0, D = LOCKER.z1 - LOCKER.z0;
    // K1's locker: origin at its base centre, doors on its +Z face (three.js), so it turns round to face north
    if (rigModel) { rigModel.position.set(LOCKER.x, LOCKER.y0, (LOCKER.z0 + LOCKER.z1) / 2); rigModel.rotation.y = Math.PI; rig.add(rigModel); rigMx!.loop('idle'); }
    else { const box = new T.Mesh(new T.BoxGeometry(W, Hh, D), toon(SWARM)); box.position.set(LOCKER.x, LOCKER.y0 + Hh / 2, (LOCKER.z0 + LOCKER.z1) / 2); rig.add(box);
      const band = new T.Mesh(new T.BoxGeometry(W + 0.2, 0.6, D + 0.2), toon(DARK)); band.position.set(LOCKER.x, LOCKER.y0 + 1.5, (LOCKER.z0 + LOCKER.z1) / 2); rig.add(band); }
    // turned round, the rig's door.1 (its local x -5.4) is at world x +5.4: game door i (west to east) is rig door 4 - i
    const rigDoor = (i: number) => 4 - i, muzzle = new T.Vector3();
    const doors: { panel: T.Mesh; inside: T.Mesh; can: T.Group; warn: T.Mesh }[] = [];
    const mkDoors = (n: number) => {
      for (const d of doors) { rig.remove(d.panel, d.inside, d.can); } doors.length = 0;
      for (let i = 0; i < n; i++) {
        const [x, y, z] = doorAt(i, n), w = 3.2;
        const panel = new T.Mesh(new T.BoxGeometry(w, 5.5, 0.3), toon(0xd8d2c4)); panel.position.set(x, y, z + 0.4); rig.add(panel);
        const inside = new T.Mesh(new T.PlaneGeometry(w - 0.4, 5.1), glow(GOLD, 0.95)); inside.position.set(x, y, z + 0.2); inside.rotation.y = Math.PI; inside.visible = false; rig.add(inside);
        const [cx, cy, cz] = cannonAt(i, n), can = new T.Group(); const barrel = new T.Mesh(new T.CylinderGeometry(0.5, 0.65, 2.6, 12).rotateX(Math.PI / 2), toon(0x4a4f58)); can.add(barrel);
        const warn = new T.Mesh(new T.SphereGeometry(0.9, 12, 8), glow(RED, 0)); warn.position.z = -1.4; can.add(warn); can.position.set(cx, cy, cz); rig.add(can);
        // the rig has its own doors and cannons (opened and wound up by its clips); the glows stay
        if (rigModel) { panel.visible = false; barrel.visible = false; }
        doors.push({ panel, inside, can, warn });
      }
    };
    const bolt = new T.Mesh(new T.SphereGeometry(0.55, 12, 8), glow(RED, 0.95)); bolt.visible = false; root.add(bolt);
    const K = kaki(model), kakiObj = K.o, kakiMx = K.real ? mixerFor(kakiObj) : null; root.add(kakiObj); kakiMx?.loop('idle');
    const fresh = () => ({ glow: false, shot: false, open: -1, end: false, zoom: false, doors: null as unknown });
    let shown = -1, nDoors = 0, t = 0, was = fresh();
    return {
      frame(g: ChapterGame, dt: number) {
        t += dt; const s = ctState(g), st = g.won ? 4 : g.stage, act = g.active && !g.won, pulse = 0.5 + 0.5 * Math.sin(t * 6);
        if (shown !== st) shown = st;
        // 3.1, and the street stays lit afterwards
        const hooksN = g.assist ? 5 : 6;
        crate.visible = st === 0;
        hooks.forEach((k, i) => {
          const done = st > 0 || (st === 0 && act && i < s.hung), next = st === 0 && act && i === s.hung && i < hooksN;
          k.hook.visible = i < hooksN; k.lamp.visible = done && i < hooksN; k.ring.visible = next;
          if (next) { k.ring.lookAt(g.hero.x, g.hero.y + 1, g.hero.z); k.ring.scale.setScalar(1 + pulse * 0.15); }
          const lit = k.lamp.getObjectByName('lit') as T.Mesh | undefined; if (lit) (lit.material as T.MeshBasicNodeMaterial).opacity = done ? 0.35 + 0.1 * Math.sin(t * 2 + i) : 0;
        });
        carried.visible = st === 0 && act && s.holding;
        if (carried.visible) { const h = g.hero, rx = Math.cos(h.yaw), rz = -Math.sin(h.yaw), sw = Math.sin(t * 5) * 0.25; carried.position.set(h.x + rx * 1.0, h.y + 0.4, h.z + rz * 1.0); carried.rotation.set(sw, 0, sw * 0.6); }
        // 3.2
        stall.visible = st >= 1; guard.visible = st === 1 && act; if (guard.visible) guard.scale.setScalar(1 + pulse * 0.05);
        const red = st === 1 && act && s.red !== null ? g.drones.find((d) => d.id === s.red) : null;
        redGlow.visible = !!red && s.phase === 'glow'; if (red) { redGlow.position.set(red.x, red.y, red.z); redGlow.scale.setScalar(0.8 + pulse * 0.4); }
        const p = st === 1 && act ? s.shots[0] : undefined; pellet.visible = !!p; if (p) { pellet.position.set(p.x, p.y, p.z); pellet.rotation.x += dt * 8; }
        // 3.3: perched riders glow orange
        const perched = st === 2 && act ? g.drones.filter((d) => d.tag === 'lunch' && d.state === 'attack') : [];
        perchGlows.forEach((m, i) => { const d = perched[i]; m.visible = !!d; if (d) { m.position.set(d.x, d.y, d.z); m.scale.setScalar(0.9 + pulse * 0.2); } });
        // 3.4
        rig.visible = st === 3 && (g.active || g.stage === 3); kakiObj.visible = rig.visible || (g.won && s.end < 999);
        const want = s.doors.length || BOSS3[g.assist ? 'on' : 'off'].doors; if (want !== nDoors) { nDoors = want; mkDoors(want); }
        doors.forEach((d, i) => {
          const q = s.doors[i], open = !!q && q.open > 0, done = !!q && q.done;
          d.panel.visible = !rigModel && !open && !done; d.inside.visible = open; if (open) (d.inside.material as T.MeshBasicNodeMaterial).opacity = 0.7 + 0.3 * pulse;
          (d.warn.material as T.MeshBasicNodeMaterial).opacity = act && st === 3 && i === s.cur && s.glow > 0 ? 0.5 + 0.5 * pulse : 0;
          d.can.lookAt(g.hero.x, g.hero.y + 1, g.hero.z);
        });
        const b = st === 3 && act ? s.shots[0] : undefined; bolt.visible = !!b;
        if (b) { bolt.position.set(b.x, b.y, b.z); (bolt.material as T.MeshBasicNodeMaterial).color.setHex(b.back ? TEAL : RED); }
        // the rig's clips: the cannon over the next door winds up and fires, a bounced bolt opens its door, then defeat
        const e = g.won ? 150 : s.end;
        // a retried boss stage starts with fresh doors: shut the rig's doors again and start over
        if (st === 3 && s.doors !== was.doors) { const first = was.doors === null; was = fresh(); was.doors = s.doors; if (!first) { rigMx?.reset('idle'); kakiMx?.reset('idle'); } }
        if (rigMx && st === 3) {
          const glowing = act && s.glow > 0, shot = act && !!s.shots[0] && !s.shots[0].back, opened = s.doors.findIndex((q) => q.open > 0), d = s.doors[s.cur];
          if (glowing && !was.glow && d) rigMx.once(`windup-${rigDoor(d.i)}`);
          if (shot && !was.shot && d) { rigMx.stop(`windup-${rigDoor(d.i)}`); rigMx.once(`fire-${rigDoor(d.i)}`); }
          if (opened >= 0 && opened !== was.open) rigMx.once(`open-${rigDoor(s.doors[opened].i)}`);
          if (e > 0 && !was.end) { rigMx.stop('idle'); rigMx.once('defeat'); }
          was.glow = glowing; was.shot = shot; was.open = opened;
        }
        rigMx?.update(dt);
        // the cannon glows sit on the rig's muzzles once it is drawn
        if (rigModel && st === 3) { rigModel.updateMatrixWorld(true); doors.forEach((q, i) => { const m = rigModel.getObjectByName(`muzzle.${rigDoor(s.doors[i]?.i ?? i)}`); if (m) { m.getWorldPosition(muzzle); q.can.position.copy(muzzle); } }); }
        // Kaki in the cab; when the last door is emptied it pops out and zips off north-east, towards the Gardens (K1's
        // rig does that in its pop-out and zoom-off clips; the placeholder is moved instead)
        const k = Math.min(1, e / 150), top = LOCKER.y1 + 1.2, face = Math.atan2(g.hero.x - LOCKER.x, g.hero.z - LOCKER.z0);
        if (kakiMx) {
          const dock = rigModel?.getObjectByName('dock'); if (dock) { dock.getWorldPosition(muzzle); kakiObj.position.copy(muzzle); } else kakiObj.position.set(LOCKER.x, top, (LOCKER.z0 + LOCKER.z1) / 2);
          if (e === 0) kakiObj.position.y += Math.sin(t * 2) * 0.2;
          kakiObj.rotation.y = e > 0 ? Math.PI * 0.75 : face;
          if (e > 0 && !was.end) { kakiMx.stop('idle'); kakiMx.once('pop-out'); }
          if (e >= 70 && !was.zoom) { was.zoom = true; kakiMx.stop('pop-out'); kakiMx.once('zoom-off'); }
          kakiMx.update(dt);
        } else {
          kakiObj.position.set(LOCKER.x + k * k * 60, top + (e > 0 ? Math.min(4, e / 10) + k * k * 30 : Math.sin(t * 2) * 0.2), (LOCKER.z0 + LOCKER.z1) / 2 - k * k * 80);
          kakiObj.rotation.y = e > 0 ? Math.PI * 0.75 : face + Math.PI;
          kakiObj.traverse((o) => { if (o.name === 'rotor') o.rotation.y += dt * 30; if (o.name === 'eye') o.scale.y = Math.sin(t * 1.7) > 0.96 ? 0.1 : 1; });
        }
        was.end = e > 0;
        if (g.won && e >= 150) kakiObj.visible = false;
      },
      dispose() { /* everything lives under ctx.root, which the scene frees */ },
    };
  },
};
