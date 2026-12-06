// Skyline Guardians, chapter 5: Match day, its drawing (the set pieces, Kaki's rig, the props). Packet C-kallang owns this
// file; lib/skyline-story-scene.ts lists it, and packet S calls it from the scene. Drawing only: it reads the game, never
// changes it. The contract is in docs/skyline-chapters.md, "P0 contracts".
//
// Kaki, the roof-crawler rig and the match-ball crate are packet K1/K2's models ('kaki/kaki.glb#kaki-rig',
// 'kaki/rig-crawler.glb#crawler-rig', and props-story's ball-crate with its match-ball on top), the rigs' clips played on
// one AnimationMixer each; each falls back to a simple placeholder shape if its glb is missing. Everything else is set-piece drawing that stays:
//  - 5.1: the eight gold hoops round the Kallang Basin (the next one bright, the passed ones gone) and Kaki's rider, with
//    its name tag and a trail;
//  - 5.2: a crate slung under each hauler, and gold lock brackets on each one the rockets would lock;
//  - 5.3: the marked Flyer capsule with the teal landing ring on its roof, and the engineer waving on it until picked up;
//  - 5.4: the stadium's roof gap (a gold ring with a draining ring of bulbs while open), the two roof panels sliding apart
//    and shut, the red spray column, the crawler rig with Kaki in its cab, and Kaki zooming off south after the win.
import * as T from 'three/webgpu';
import type { ChapterDrawer, DrawCtx } from './skyline-story-scene';
import type { ChapterGame } from './skyline-story';
import { rigMixer } from './skyline-rig-mixer';
import { HOOPS, ROOF, STADIUM, WHEEL, view } from './skyline-chapter-kallang';

const PI = Math.PI, GOLD = 0xffc24a, ORANGE = 0xff7a1a, TEAL = 0x3ae8d0, RED = 0xff3a2a;
const fwdTo = (o: T.Object3D, x: number, z: number) => { o.rotation.y = Math.atan2(x - o.position.x, z - o.position.z); };

/** a canvas sprite with a line of text (the rider's name tag) */
function tag(text: string, bg: string, fg: string): T.Sprite {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d')!;
  x.fillStyle = bg; x.beginPath(); x.roundRect(4, 8, 248, 48, 14); x.fill(); x.fillStyle = fg; x.font = 'bold 28px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 33);
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  const s = new T.Sprite(new T.SpriteNodeMaterial({ map: tex, transparent: true, depthWrite: false })); s.scale.set(4, 1, 1); return s;
}
/** lock brackets: four gold corners, as the HUD's lock cue */
function brackets(): T.Sprite {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; x.strokeStyle = '#ffc24a'; x.lineWidth = 10; x.lineCap = 'round';
  for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const cx = 64 + a * 54, cy = 64 + b * 54; x.beginPath(); x.moveTo(cx, cy - b * 26); x.lineTo(cx, cy); x.lineTo(cx - a * 26, cy); x.stroke(); }
  const tex = new T.CanvasTexture(c); const s = new T.Sprite(new T.SpriteNodeMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false })); s.scale.setScalar(4.2); s.renderOrder = 5; return s;
}

export const SCENE: ChapterDrawer = {
  id: 'kallang',
  create(ctx: DrawCtx) {
    const root = ctx.root, mats: T.Material[] = [], geos: T.BufferGeometry[] = [];
    const mat = (color: number, o: { glow?: boolean; opacity?: number; side?: T.Side } = {}) => {
      const m = o.glow ? new T.MeshBasicNodeMaterial({ color }) : new T.MeshStandardNodeMaterial({ color, roughness: 0.6, metalness: 0.1 });
      if (o.opacity !== undefined) { m.transparent = true; m.opacity = o.opacity; m.depthWrite = false; } if (o.side !== undefined) m.side = o.side; mats.push(m); return m;
    };
    const geo = <G extends T.BufferGeometry>(g: G) => { geos.push(g); return g; };
    const mesh = (g: T.BufferGeometry, m: T.Material, parent: T.Object3D = root) => { const o = new T.Mesh(g, m); parent.add(o); return o; };
    /** a model from the loaded GLBs by node name, or the placeholder built here */
    const node = (model: string, name: string, make: () => T.Object3D) => { const o = ctx.model(model) ?? make(); o.name = name; root.add(o); return o; };

    // ---- Kaki (placeholder): a round rider drone, an insulated orange food bag for a body, a screen face ----
    const kakiShape = () => {
      const k = new T.Group(); mesh(geo(new T.BoxGeometry(1.6, 1.4, 1.4)), mat(ORANGE), k);
      const scr = mesh(geo(new T.BoxGeometry(1.2, 0.8, 0.1)), mat(0x10161c), k); scr.position.set(0, 0.15, -0.72);
      for (const s of [-1, 1]) { const e = mesh(geo(new T.SphereGeometry(0.12, 8, 6)), mat(0x6ff7ff, { glow: true }), k); e.position.set(s * 0.25, 0.25, -0.79); }
      const smile = mesh(geo(new T.TorusGeometry(0.22, 0.04, 6, 12, PI)), mat(0x6ff7ff, { glow: true }), k); smile.position.set(0, 0.05, -0.79); smile.rotation.z = PI;
      for (const s of [-1, 1]) for (const f of [-1, 1]) { const r = mesh(geo(new T.CylinderGeometry(0.45, 0.45, 0.06, 12)), mat(0x2a2f36, { opacity: 0.6 }), k); r.position.set(s * 1.05, 0.75, f * 0.7); }
      return k;
    };
    const kaki = node('kaki/kaki.glb#kaki-rig', 'kaki', kakiShape), kakiMx = rigMixer(kaki); kakiMx?.play('idle');

    // ---- 5.1: hoops and the rider ----
    const hoopM = mat(GOLD, { glow: true }), hoopDim = mat(GOLD, { glow: true, opacity: 0.35 }), hoopG = geo(new T.TorusGeometry(5.5, 0.35, 8, 40));
    const hoops = HOOPS.map(([x, y, z], i) => { const o = mesh(hoopG, hoopDim); o.position.set(x, y, z); const [nx, , nz] = HOOPS[(i + 1) % HOOPS.length]; fwdTo(o, nx, nz); return o; });
    const rider = new T.Group(); rider.name = 'rider'; root.add(rider); rider.add(kakiShape()); rider.scale.setScalar(1.3);
    const name = tag('Kaki Rider · Zoom', '#ff7a1a', '#1a0d00'); name.position.set(0, 2.2, 0); rider.add(name);
    const trailM = mat(ORANGE, { glow: true, opacity: 0.5 }), trailG = geo(new T.SphereGeometry(0.35, 6, 4));
    const trail = Array.from({ length: 10 }, () => mesh(trailG, trailM)); const trailAt: T.Vector3[] = [];

    // ---- 5.2: crates under the haulers, lock brackets ----
    const crateShape = () => { const c = new T.Group(); mesh(geo(new T.BoxGeometry(1.6, 1.2, 1.6)), mat(0xe8e2d0), c); const b = mesh(geo(new T.SphereGeometry(0.5, 10, 8)), mat(0xffffff), c); b.position.y = 0.85; const p = mesh(geo(new T.SphereGeometry(0.2, 5, 4)), mat(0x111111), c); p.position.set(0, 1.25, 0); return c; };
    const crates: T.Object3D[] = [], locks: T.Sprite[] = [];
    const crateOf = () => { const c = ctx.model('kaki/props-story.glb#ball-crate'), b = ctx.model('kaki/props-story.glb#match-ball'); if (!c) return crateShape(); if (b) { b.position.y = 1.1; c.add(b); } return c; };
    for (let i = 0; i < 6; i++) { const c = crateOf(); c.name = 'match-ball-crate'; root.add(c); crates.push(c); const l = brackets(); root.add(l); locks.push(l); }

    // ---- 5.3: the marked capsule, its landing ring, the engineer ----
    const capsule = new T.Group(); capsule.name = 'flyer-capsule'; root.add(capsule);
    const shellM = mat(0x9fd8ff, { opacity: 0.55 }); const body = mesh(geo(new T.SphereGeometry(1, 20, 14)), shellM, capsule); body.scale.set(3.4, 2, 2.2); body.position.y = -WHEEL.roof + 0.1;
    const roofRing = mesh(geo(new T.RingGeometry(3.6, 4.4, 40)), mat(TEAL, { glow: true, opacity: 0.85, side: T.DoubleSide }), capsule); roofRing.rotation.x = -PI / 2; roofRing.position.y = 0.05;
    const eng = new T.Group(); capsule.add(eng); mesh(geo(new T.CylinderGeometry(0.35, 0.4, 1.2, 10)), mat(0xff9a1a), eng).position.y = 0.6; const head = mesh(geo(new T.SphereGeometry(0.3, 10, 8)), mat(0xf2c9a0), eng); head.position.y = 1.45;
    const arm = mesh(geo(new T.BoxGeometry(0.15, 0.8, 0.15)), mat(0xff9a1a), eng); arm.position.set(0.45, 1.3, 0);

    // ---- 5.4: the roof gap, the panels, the spray, the crawler rig ----
    const gapY = STADIUM.ry - 0.6, gap = new T.Group(); root.add(gap); gap.position.set(STADIUM.x, gapY, STADIUM.z);
    const gapRing = mesh(geo(new T.TorusGeometry(ROOF.gap, 0.45, 8, 60)), mat(GOLD, { glow: true }), gap); gapRing.rotation.x = PI / 2;
    const bulbG = geo(new T.SphereGeometry(0.5, 8, 6)), bulbOn = mat(0xfff0a0, { glow: true }), bulbOff = mat(0x5a4a20);
    const bulbs = Array.from({ length: 24 }, (_, i) => { const b = mesh(bulbG, bulbOn, gap); const a = (i / 24) * 2 * PI; b.position.set(Math.cos(a) * (ROOF.gap + 1.4), 0.5, Math.sin(a) * (ROOF.gap + 1.4)); return b; });
    const panelM = mat(0xdfe6ea, { side: T.DoubleSide }), panelG = geo(new T.CircleGeometry(ROOF.gap + 0.6, 32, -PI / 2, PI));
    const panels = [-1, 1].map((s) => { const p = mesh(panelG, panelM, gap); p.rotation.x = -PI / 2; if (s < 0) p.rotation.z = PI; p.position.y = 0.4; return { p, s }; });
    const spray = mesh(geo(new T.CylinderGeometry(ROOF.sprayR, ROOF.sprayR, STADIUM.ry, 24, 1, true)), mat(RED, { glow: true, opacity: 0.35, side: T.DoubleSide }));
    const rigShape = () => {
      const r = new T.Group(); mesh(geo(new T.BoxGeometry(6, 1.6, 4)), mat(ORANGE), r);
      for (const s of [-1, 1]) for (const k of [-1, 0, 1]) { const l = mesh(geo(new T.BoxGeometry(0.3, 0.3, 3)), mat(0x3a3f46), r); l.position.set(k * 2.2, 0.8, s * 2.6); l.rotation.x = s * 0.7; }
      for (const s of [-1, 1]) { const rv = mesh(geo(new T.SphereGeometry(0.18, 6, 4)), mat(0x9aa0a8), r); rv.position.set(s * 2.6, -0.85, 1.6); }
      return r;
    };
    const rig = node('kaki/rig-crawler.glb#crawler-rig', 'rig-crawler', rigShape), rigMx = rigMixer(rig), dock = rig.getObjectByName('dock');
    rigMx?.play('idle'); const at = new T.Vector3();
    let won = 0, sprayed = false, hurtT = 0;

    return {
      frame(g: ChapterGame, dt: number) {
        const v = view(g), s = g.active && !g.won ? g.stage : -1, h = g.hero, now = g.t / 60;
        // 5.1
        hoops.forEach((o, i) => { o.visible = s === 0 && i >= v.hoop; o.material = i === v.hoop ? hoopM : hoopDim; if (i === v.hoop) o.scale.setScalar(1 + Math.sin(now * 5) * 0.05); else o.scale.setScalar(1); });
        rider.visible = s === 0;
        if (s === 0) {
          const [x, y, z, yaw] = v.rider; rider.position.set(x, y + Math.sin(now * 6) * 0.2, z); rider.rotation.y = yaw + PI;
          trailAt.unshift(rider.position.clone()); trailAt.length = Math.min(trailAt.length, 20);
          trail.forEach((t, i) => { const p = trailAt[i * 2]; t.visible = !!p; if (p) { t.position.copy(p); t.scale.setScalar(1 - i / 11); } });
        } else { trail.forEach((t) => (t.visible = false)); trailAt.length = 0; }
        // 5.2
        const haul = s === 1 ? g.drones.filter((d) => d.tag === 'hauler') : [];
        crates.forEach((c, i) => { const d = haul[i]; c.visible = !!d && d.state !== 'defeat'; if (d) { c.position.set(d.x, d.y - 2, d.z); c.rotation.y = d.face; } });
        const [fx, fz] = [-Math.sin(h.yaw), -Math.cos(h.yaw)], cone = 1.1 + (g.assist ? 0.2 : 0);
        locks.forEach((l, i) => {
          const d = haul[i], ok = !!d && d.state !== 'defeat' && !!d.armour && g.has('pods'); l.visible = false; if (!ok) return;
          const dx = d.x - h.x, dz = d.z - h.z, flat = Math.hypot(dx, dz), dist = Math.hypot(flat, d.y - h.y);
          if (dist > 80 || (flat > 3 && Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / Math.max(flat, 1e-6)))) > cone)) return;
          l.visible = true; l.position.set(d.x, d.y, d.z); l.material.rotation = Math.sin(now * 4) * 0.08;
        });
        // 5.3
        capsule.visible = s === 2;
        if (s === 2) { const p = v.capsule; capsule.position.set(p.x, p.y, p.z); roofRing.visible = !v.aboard; roofRing.scale.setScalar((p.r / 4.4) * (1 + Math.sin(now * 4) * 0.04)); eng.visible = !v.aboard; arm.rotation.z = Math.sin(now * 8) * 0.6; }
        // 5.4
        const boss = s === 3 || (g.won && g.stage === 3);
        gap.visible = s === 3; rig.visible = boss && !!v.crawler; spray.visible = s === 3 && !!v.spray;
        if (s === 3) {
          const open = v.hole / ROOF.gap, left = v.roof.open ? v.roof.left / (g.assist ? ROOF.open.assist : ROOF.open.strict) : 0;
          gapRing.visible = v.roof.open || v.roof.left <= 3; (gapRing.material as T.MeshBasicNodeMaterial).color.setHex(v.roof.open ? GOLD : 0xb08a30);
          bulbs.forEach((b, i) => { b.visible = v.roof.open; b.material = i / bulbs.length < left ? bulbOn : bulbOff; });
          for (const { p, s: sd } of panels) p.position.x = sd * open * (ROOF.gap + 1);
          if (v.spray) { spray.position.set(v.spray.x, STADIUM.ry / 2, v.spray.z); (spray.material as T.MeshBasicNodeMaterial).opacity = 0.25 + 0.2 * Math.abs(Math.sin(now * 12)); }
        }
        if (boss && v.crawler) {
          const c = v.crawler; rig.position.set(c.x, c.y + 0.6, c.z); rig.rotation.y = c.face; rig.rotation.z = !rigMx && c.state === 'hurt' ? Math.sin(now * 40) * 0.08 : 0;
          if (rigMx) {
            // its clips: windup while the spray warns, attack as it lands, hurt on a hit, defeat on the win, else idle
            if (c.state === 'hurt') hurtT = 0.5; else hurtT = Math.max(0, hurtT - dt);
            if (sprayed && !v.spray) rigMx.play('attack', true);
            else if (g.won || c.state === 'defeat') rigMx.solo('defeat');
            else if (hurtT > 0) rigMx.play('hurt', true);
            else if (v.spray) rigMx.play('windup', true);
            else if (!rigMx.busy()) rigMx.play('idle');
            sprayed = !!v.spray; rigMx.update(dt); rig.updateMatrixWorld(true);
          }
          if (!g.won) { won = 0; kaki.visible = true; if (dock) { dock.getWorldPosition(at); kaki.position.copy(at); } else kaki.position.set(c.x, c.y + 2, c.z); kaki.rotation.y = c.face; kakiMx?.play('idle'); }
        }
        // the win: Kaki pops out of the cab, blinks, and zooms off south over the city ("Rerouting to: Sentosa")
        if (g.won && g.stage === 3 && v.crawler) {
          won += dt; const c = v.crawler, k = Math.max(0, won - 1.2);
          kaki.visible = won < 6; kaki.position.set(c.x - k * 4, c.y + 2 + Math.min(1, won) * 3 + k * k * 3, c.z + k * k * 9); kaki.rotation.y = PI; kakiMx?.play(won < 1.2 ? 'pop-out' : 'zoom-off', true);
          rig.position.y = Math.max(1, c.y + 0.6 - won * 4);
        } else if (!boss) kaki.visible = false;
        if (kaki.visible) kakiMx?.update(dt);
      },
      dispose() { for (const m of mats) { const mm = m as T.SpriteNodeMaterial; mm.map?.dispose(); m.dispose(); } for (const g of geos) g.dispose(); for (const o of [name, ...locks]) { o.material.map?.dispose(); o.material.dispose(); } },
    };
  },
};
