// Skyline Guardians, chapter 8: Lane colours, its drawing (packet C-rochor): the Haji Lane bunting (A-rochor's
// 'rochor.glb#rochor-bunting', strung across the lane at the ceiling's height) and the lane's hoops; the rooftop water
// tanks, the one that rattles and the sprayer peeking out of it; the busy side's glow at Tekka Centre or the House of Tan
// Teng Niah and the riders perched there; and the spray-mech (K2's 'kaki/rig-spray.glb#spray-rig', its 'shield-glow'
// cloned per instance and set to the colour that gets through), its red column, the "Tab: Enzo" sign over it, the sparks
// where blasts glance off, and Kaki on its lid. The hero's blasts are tinted by who fired them (Dora orange, Enzo lime):
// the scene draws every blast as the same white sprite. Each model falls back to a simple placeholder while ctx.model
// returns nothing (the scene loads the rigs once packet I lists them in KAKI). Drawing only: it reads the game and the
// chapter's state (rochorOf), never changes them. lib/skyline-story-scene.ts lists it.
import * as T from 'three/webgpu';
import type { ChapterDrawer } from './skyline-story-scene';
import type { ChapterGame } from './skyline-story';
import type { Who } from './skyline-game';
import { BUNTING_X, CEIL, HERO, HOOPS, HOOP_R, LANE, MECH, PEEK, SIDES, TANKS, TANK_TOP, BOSS8, rochorOf } from './skyline-chapter-rochor';

/** the heroes' trim (lib/skyline-suits.ts TRIM): the shield, the sign and the blasts wear it */
const TRIM: Record<Who, number> = { dora: 0xff9a3a, enzo: 0x9be84a };
const RED = 0xff3b30, GOLD = 0xffc94a, SWARM = 0xf07a1a, DARK = 0x2a2420, STEEL = 0x8a929c;
const FLAGS = [0xe8414a, 0xffc94a, 0x3fb6e8, 0x9be84a, 0xd85ad8, 0xff9a3a];
const toon = (c: number) => new T.MeshToonNodeMaterial({ color: c });
const glow = (c: number, o = 0.9) => new T.MeshBasicNodeMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

/** a canvas sprite with a line of text on a dark pill (readable on sky and on the park) */
function sign(): { s: T.Sprite; set(text: string, fg: number): void } {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d')!;
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  const s = new T.Sprite(new T.SpriteNodeMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false })); s.scale.set(14, 14 * 96 / 512, 1); s.renderOrder = 6;
  let was = '';
  return {
    s,
    set(text, fg) {
      if (text + fg === was) return; was = text + fg;
      x.clearRect(0, 0, 512, 96); x.fillStyle = 'rgba(16,20,28,0.88)'; x.beginPath(); x.roundRect(6, 8, 500, 80, 30); x.fill();
      x.strokeStyle = hex(fg); x.lineWidth = 6; x.stroke();
      x.fillStyle = hex(fg); x.font = 'bold 44px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 50);
      tex.needsUpdate = true;
    },
  };
}
/** one length of bunting across the lane: K1/A-rochor's model, or a rope with little triangle flags */
function bunting(model: (n: string) => T.Object3D | null): T.Object3D {
  const m = model('rochor.glb#rochor-bunting');
  if (m) {
    // its flags are flat c-* colours; drawn as they come they read black under the lane's roofs, so each gets a two-sided
    // toon material of its own colour
    m.traverse((o) => { const q = o as T.Mesh; if (!q.isMesh) return; const re = (x: T.Material) => { const c = (x as T.MeshStandardMaterial).color; const n = toon(c ? c.getHex() : 0xffffff); n.side = T.DoubleSide; return n; }; q.material = Array.isArray(q.material) ? q.material.map(re) : re(q.material); });
    return m;
  }
  const g = new T.Group(), rope = new T.Mesh(new T.BoxGeometry(0.06, 0.06, 13), toon(DARK)); g.add(rope);
  const flag = new T.ConeGeometry(0.32, 0.7, 3).rotateX(Math.PI);
  for (let k = 0; k < 14; k++) { const f = new T.Mesh(flag, toon(FLAGS[k % FLAGS.length])); f.position.set(0, -0.4 - Math.sin((k / 13) * Math.PI) * 0.25, -6.2 + k * 0.95); g.add(f); }
  return g;
}
/** Kaki: K1's rig, or a round delivery drone with a screen face on a food bag; `real` says which */
function kaki(model: (n: string) => T.Object3D | null): { o: T.Object3D; real: boolean } {
  const m = model('kaki/kaki.glb#kaki-rig'); if (m) return { o: m, real: true };
  const g = new T.Group(), bag = new T.Mesh(new T.BoxGeometry(2.4, 2, 2), toon(SWARM)); g.add(bag);
  const head = new T.Mesh(new T.SphereGeometry(1.3, 16, 12), toon(0xf4f1ea)); head.position.y = 1.9; g.add(head);
  const screen = new T.Mesh(new T.CircleGeometry(0.95, 20), new T.MeshBasicNodeMaterial({ color: 0x1b2a36 })); screen.position.set(0, 1.9, 1.25); g.add(screen);
  for (const x of [-0.35, 0.35]) { const e = new T.Mesh(new T.CircleGeometry(0.14, 10), new T.MeshBasicNodeMaterial({ color: 0x7ff0ff })); e.position.set(x, 2.1, 1.27); e.name = 'eye'; g.add(e); }
  const smile = new T.Mesh(new T.TorusGeometry(0.32, 0.06, 6, 16, Math.PI), new T.MeshBasicNodeMaterial({ color: 0x7ff0ff })); smile.position.set(0, 1.75, 1.27); smile.rotation.z = Math.PI; g.add(smile);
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
/** the spray-mech placeholder: a SwarmCo paint tin with two spray cans (orange and lime) and a shield cage (r 5.6) */
function mechShape(shieldM: T.Material): T.Group {
  const g = new T.Group();
  const drum = new T.Mesh(new T.CylinderGeometry(3, 3, 4.6, 24), toon(SWARM)); g.add(drum);
  const lid = new T.Mesh(new T.CylinderGeometry(3.15, 3.15, 0.4, 24), toon(STEEL)); lid.position.y = 2.4; g.add(lid);
  const band = new T.Mesh(new T.CylinderGeometry(3.05, 3.05, 1, 24), toon(0xf4f1ea)); g.add(band);
  for (const [s, c] of [[-1, TRIM.dora], [1, TRIM.enzo]] as const) {
    const arm = new T.Mesh(new T.BoxGeometry(2.4, 0.4, 0.4), toon(STEEL)); arm.position.set(s * 4, 0.4, 0); g.add(arm);
    const can = new T.Mesh(new T.CylinderGeometry(0.75, 0.75, 2.6, 14), toon(c)); can.position.set(s * 4.6, 0.4, 0); g.add(can);
    const cap = new T.Mesh(new T.CylinderGeometry(0.4, 0.5, 0.5, 10), toon(0xf4f1ea)); cap.position.set(s * 4.6, 1.95, 0); g.add(cap);
  }
  const nozzle = new T.Mesh(new T.CylinderGeometry(0.5, 1, 1.2, 12), toon(DARK)); nozzle.position.y = -2.9; g.add(nozzle);
  // the cage: three hoops and eight ribs
  for (const y of [-2.4, 0, 2.4]) { const r = Math.sqrt(5.6 * 5.6 - y * y), h = new T.Mesh(new T.TorusGeometry(r, 0.12, 6, 40).rotateX(Math.PI / 2), shieldM); h.position.y = y; g.add(h); }
  for (let k = 0; k < 8; k++) { const rib = new T.Mesh(new T.TorusGeometry(5.6, 0.1, 6, 32, Math.PI), shieldM); rib.rotation.set(0, (k * Math.PI) / 8, Math.PI / 2); rib.rotation.order = 'YXZ'; g.add(rib); }
  const lamp = new T.Mesh(new T.SphereGeometry(0.5, 10, 8), shieldM); lamp.position.y = 2.9; g.add(lamp);
  return g;
}

export const SCENE: ChapterDrawer = {
  id: 'rochor',
  create: (ctx) => {
    const root = ctx.root, model = (n: string) => ctx.model(n);
    // ---- 8.1: the bunting across Haji Lane, and its hoops ----
    const lane = new T.Group(); root.add(lane);
    const strings = BUNTING_X.map((x) => { const b = bunting(model); b.position.set(x, CEIL.on, LANE.z); lane.add(b); return b; });
    const hoops = HOOPS.map((p, i) => {
      const last = i === HOOPS.length - 1, m = new T.Mesh(new T.TorusGeometry(1, 0.1, 8, 36), glow(last ? GOLD : 0x7fe0ff, 0.85));
      m.position.set(p[0], p[1], p[2]); m.rotation.y = Math.PI / 2; lane.add(m); return m;
    });
    // ---- 8.2: the water tanks on the north row's roofs ----
    const tanks = TANKS.map(([x, z]) => {
      const g = new T.Group(), body = new T.Mesh(new T.CylinderGeometry(1.5, 1.5, 2.8, 16), toon(0xb8c2c8)); body.position.y = 1.4 + 0.7; g.add(body);
      const legs = new T.Mesh(new T.BoxGeometry(2.2, 0.7, 2.2), toon(DARK)); legs.position.y = 0.35; g.add(legs);
      const top = new T.Mesh(new T.ConeGeometry(1.6, 0.6, 16), toon(0x8a949c)); top.position.y = TANK_TOP - LANE.roof - 0.1; g.add(top);
      const warn = new T.Mesh(new T.SphereGeometry(2.2, 14, 10), glow(RED, 0)); warn.position.y = 2; g.add(warn);
      g.position.set(x, LANE.roof, z); root.add(g); return { g, body, warn };
    });
    // ---- 8.3: the busy side's glow ring, and the perched riders' glows ----
    const sideRing = new T.Mesh(new T.TorusGeometry(16, 0.35, 8, 64).rotateX(Math.PI / 2), glow(0xff8a1f, 0.7)); sideRing.visible = false; root.add(sideRing);
    const halo = (c: number) => { const m = new T.Mesh(new T.SphereGeometry(1.7, 14, 10), glow(c, 0.35)); m.visible = false; root.add(m); return m; };
    const perchGlows = Array.from({ length: 4 }, () => halo(0xff8a1f));
    // ---- 8.4: the spray-mech, its red column, its sign, the sparks, Kaki ----
    const rig = new T.Group(); root.add(rig);
    const rigModel = model('kaki/rig-spray.glb#spray-rig'), rigMx = rigModel ? mixerFor(rigModel) : null;
    // the rig's shield material is shared by every clone of it: give this one its own before the colour is set
    let shieldM: T.MeshBasicNodeMaterial | T.MeshToonNodeMaterial = glow(TRIM.enzo, 0.85);
    if (rigModel) {
      let own: T.Material | null = null;
      rigModel.traverse((o) => { const m = o as T.Mesh; if (!m.isMesh) return; const swap = (x: T.Material) => (x.name === 'shield-glow' ? (own ??= x.clone()) : x); m.material = Array.isArray(m.material) ? m.material.map(swap) : swap(m.material); });
      if (own) shieldM = own as T.MeshToonNodeMaterial; rig.add(rigModel); rigMx!.loop('idle');
    } else rig.add(mechShape(shieldM));
    const colM = glow(RED, 0.3); colM.side = T.DoubleSide; const column = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 32, 1, true), colM); column.visible = false; root.add(column);
    const disc = new T.Mesh(new T.RingGeometry(0.85, 1, 40).rotateX(-Math.PI / 2), glow(RED, 0.9)); disc.visible = false; root.add(disc);
    const tab = sign(); root.add(tab.s);
    const sparks = Array.from({ length: 8 }, () => { const m = new T.Mesh(new T.SphereGeometry(0.6, 10, 8), glow(0xffffff, 0.9)); m.visible = false; root.add(m); return m; });
    const K = kaki(model), kakiObj = K.o, kakiMx = K.real ? mixerFor(kakiObj) : null; root.add(kakiObj); kakiMx?.loop('idle');
    // ---- the hero's blasts, tinted by who fired them ----
    const orbs: T.Mesh[] = [], orbM: Record<Who, T.MeshBasicNodeMaterial> = { dora: glow(TRIM.dora, 0.85), enzo: glow(TRIM.enzo, 0.85) };
    const orbG = new T.SphereGeometry(0.45, 10, 8);
    let t = 0, was = { col: '' as string, state: '', end: false, hits: 0, mech: null as unknown }, kakiT = 0;
    const setShield = (c: number) => { (shieldM as T.MeshBasicNodeMaterial).color.setHex(c); };
    return {
      frame(g: ChapterGame, dt: number) {
        t += dt; const s = rochorOf(g), st = g.won ? 4 : g.stage, act = g.active && !g.won, pulse = 0.5 + 0.5 * Math.sin(t * 6), H = g.assist ? 'on' : 'off';
        // 8.1: the bunting hangs at this help setting's ceiling, all chapter long (it's the weekend); the hoops in 8.1 only
        for (const b of strings) b.position.y = CEIL[H];
        hoops.forEach((m, i) => {
          m.visible = st === 0 && i >= s.hoop; const r = HOOP_R[H]; m.scale.setScalar(r * (i === s.hoop && act ? 1 + pulse * 0.06 : 1));
          (m.material as T.MeshBasicNodeMaterial).opacity = i === s.hoop ? 0.95 : 0.4;
        });
        // 8.2: the tanks (help on uses the first six); the one about to be peeked out of shakes and glows
        const nT = PEEK[H].riders;
        tanks.forEach((k, i) => {
          k.g.visible = i < nT; const r = s.riders.find((q) => q.i === i), cur = st === 1 && act && s.cur === i;
          const rattle = cur && s.phase === 'rattle', down = st > 1 || (!!r && r.down);
          k.body.rotation.z = rattle ? Math.sin(t * 40) * 0.08 : 0; k.body.position.x = rattle ? Math.sin(t * 33) * 0.12 : 0;
          (k.warn.material as T.MeshBasicNodeMaterial).opacity = rattle ? 0.25 + 0.25 * pulse : cur && s.phase === 'peek' ? 0.15 : 0;
          (k.body.material as T.MeshToonNodeMaterial).color.setHex(down ? 0x9fd8a8 : 0xb8c2c8);
        });
        // 8.3: the side under attack glows, and so does every rider perched on a roof
        sideRing.visible = st === 2 && act;
        if (sideRing.visible) { const sd = SIDES[s.busy]; sideRing.position.set(sd.x, sd.y + 0.6, sd.z); sideRing.scale.setScalar(sd.id === 'tekka' ? 1.6 + pulse * 0.08 : 0.9 + pulse * 0.06); }
        const perched = st === 2 && act ? g.drones.filter((d) => d.tag === 'luncher' && d.state === 'attack') : [];
        perchGlows.forEach((m, i) => { const d = perched[i]; m.visible = !!d; if (d) { m.position.set(d.x, d.y, d.z); m.scale.setScalar(0.9 + pulse * 0.2); } });
        // 8.4: the mech
        const m = s.mech, here = st === 3 || (g.won && g.stage === 3);
        rig.visible = here && !!m && (s.end < 140 || !g.won); kakiObj.visible = here && !!m && kakiT < 4;
        if (m && here) {
          if (was.mech !== m) { was = { col: '', state: '', end: false, hits: 0, mech: m }; kakiT = 0; rigMx?.reset('idle'); kakiMx?.reset('idle'); rig.rotation.set(0, 0, 0); }
          const e = s.end, sink = e > 0 ? Math.min(6, (e / 150) * 6) : 0;
          rig.position.set(MECH.x, m.y - sink, MECH.z); rig.rotation.y = Math.atan2(g.hero.x - MECH.x, g.hero.z - MECH.z);
          if (!rigModel && e > 0) rig.rotation.z = Math.min(0.9, e / 120);
          // the shield's colour: the hero whose blasts get through (it swaps at the middle of the rig's swap-1 clip)
          if (m.col !== was.col) { if (was.col && rigMx) { rigMx.once('swap-1'); setTimeout(() => setShield(TRIM[m.col]), 250); } else setShield(TRIM[m.col]); was.col = m.col; }
          (shieldM as T.MeshBasicNodeMaterial).opacity = m.reel > 0 ? 0.35 + 0.5 * pulse : 0.85;
          if (rigMx) {
            if (m.state !== was.state) { if (m.state === 'warn') rigMx.once('windup'); if (m.state === 'strike') { rigMx.stop('windup'); rigMx.once('attack'); } if (m.state === 'idle') { rigMx.stop('attack'); rigMx.stop('windup'); } }
            if (m.hits > was.hits && e === 0) rigMx.once('hurt');
            if (e > 0 && !was.end) { rigMx.stop('idle'); rigMx.once('defeat'); }
            rigMx.update(dt);
          }
          was.state = m.state; was.hits = m.hits;
          // the red column: a pulsing warning ring and a thin column, then the spray, solid
          const B = BOSS8[H], col = act && e === 0 && (m.state === 'warn' || m.state === 'strike');
          column.visible = col; disc.visible = col;
          if (col) {
            // a column of red paint mist, ground to sky (it catches a hero at any height, as the rules do)
            const hot = m.state === 'strike', top = 60;
            column.position.set(m.tx, top / 2, m.tz); column.scale.set(B.col, top, B.col); colM.opacity = hot ? 0.6 : 0.12 + 0.22 * pulse;
            disc.position.set(m.tx, 0.3, m.tz); disc.scale.setScalar(B.col); (disc.material as T.MeshBasicNodeMaterial).opacity = hot ? 1 : 0.5 + 0.5 * pulse;
          }
          // the sign over it: which hero gets through, in that hero's colour
          tab.s.visible = act && e === 0; tab.s.position.set(MECH.x, m.y + 9, MECH.z);
          tab.set(m.reel > 0 ? 'Changing colour…' : g.who === m.col ? `${HERO[m.col]}: blast it!` : `Tab: ${HERO[m.col]}`, TRIM[m.col]);
          // sparks where the wrong colour glanced off
          sparks.forEach((q, i) => { const gq = m.glance[i]; q.visible = !!gq; if (gq) { q.position.set(gq.x, gq.y, gq.z); q.scale.setScalar(0.6 + gq.t * 0.08); (q.material as T.MeshBasicNodeMaterial).opacity = Math.max(0, 0.95 - gq.t * 0.05); } });
          // Kaki on the lid; at the end it pops out and zips off east, towards Changi
          if (e > 0 || g.won) kakiT += dt;
          const top = m.y + 3.4 - sink;
          if (kakiT > 0) { const k = Math.max(0, kakiT - 0.6); kakiObj.position.set(MECH.x + k * k * 30, top + Math.min(3, kakiT * 6) + k * k * 8, MECH.z - k * k * 4); kakiObj.rotation.y = Math.PI / 2; }
          else { kakiObj.position.set(MECH.x, top + Math.sin(t * 2) * 0.2, MECH.z); kakiObj.rotation.y = rig.rotation.y; }
          if (kakiMx) { if (kakiT > 0 && !was.end) { kakiMx.stop('idle'); kakiMx.once('pop-out'); } kakiMx.update(dt); }
          else kakiObj.traverse((o) => { if (o.name === 'rotor') o.rotation.y += dt * 30; if (o.name === 'eye') o.scale.y = Math.sin(t * 1.7) > 0.96 ? 0.1 : 1; });
          was.end = e > 0 || g.won;
        } else { column.visible = disc.visible = tab.s.visible = false; sparks.forEach((q) => (q.visible = false)); }
        // the hero's blasts, by who fired them
        const live = act ? g.shots : [];
        while (orbs.length < live.length) { const o = new T.Mesh(orbG, orbM.dora); root.add(o); orbs.push(o); }
        orbs.forEach((o, i) => { const p = live[i]; o.visible = !!p; if (p) { o.position.set(p.x, p.y, p.z); o.material = orbM[s.blast.get(p.id) ?? g.who]; o.scale.setScalar(g.who === 'enzo' && s.blast.get(p.id) === 'enzo' ? 1.2 : 1); } });
      },
      dispose() { /* everything lives under ctx.root, which the scene frees */ },
    };
  },
};
