// Skyline Guardians, chapter 7: Light-up, its drawing (the set pieces, Kaki's rig, the props). Packet C-orchard owns this
// file; lib/skyline-story-scene.ts lists it, and the scene calls it through drawerFor. Drawing only: it reads the game (and
// the chapter's state, orchardOf), never changes it. The contract is in docs/skyline-chapters.md, "P0 contracts".
// Kaki's art (packet K1, docs/skyline-chapters-notes/K1.md) is asked for through ctx.model: the rigs by their root,
// 'kaki/kaki.glb#kaki-rig' and 'kaki/rig-ribbon.glb#ribbon-rig', with their clips on one mixer each (the ribbon-mech's
// body clip plus its part clips ping-1/2 and unwrap-1/2/3 together), and the props 'gift-box' and 'basket-ring' by name.
// Until packet I lists the glbs in KAKI (lib/skyline-city.ts) ctx.model returns null, and a placeholder of plain shapes
// stands in, named 'kaki', 'rig-ribbon', 'gift-box', 'basket-ring'. The rest is drawn here: the lit arch's gold outline
// and its draining ring, the gifts' columns of light (gold for the next one down, silver for the others), the Istana's
// green dashed line and the dazed stars over a rider pulled out, the red ribbon band, and the gold ring round the bulb
// still to hit. The base scene draws the bulbs and the lawn riders as stock drones (tags 'bulb' and 'rider').
import * as T from 'three/webgpu';
import type { ChapterDrawer, DrawCtx } from './skyline-story-scene';
import type { ChapterGame } from './skyline-story';
import { ARCH, ARCH_AT, BASKET, LAWN, RIBBON, TREE, BAND, ION_DROP, DROP_Y, orchardOf, gifts, nextGift, bandHalf, bulbAt } from './skyline-chapter-orchard';

const GOLD = 0xffc83a, SILVER = 0xd8dde6, GREY = 0x6d7178, RED = 0xff3a3a, GREEN = 0x3ad66a;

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

/** Kaki: a round rider drone with a screen face and an insulated food bag for a body (as chapter 2's placeholder) */
function kakiPlaceholder(k: Kit): T.Group {
  const g = new T.Group(); g.name = 'kaki';
  g.add(k.box(1.6, 1.4, 1.4, k.mat(0x2fb36a), 0, 0, 0));
  g.add(k.mesh(new T.SphereGeometry(0.75, 16, 12), k.mat(0xf4f1ea), 0, 1.15, 0));
  g.add(k.box(0.9, 0.55, 0.08, k.mat(0x1d2633, { emissive: 0x1d2633 }), 0, 1.15, -0.7));
  const face = k.mat(0x9ff7ff, { emissive: 0x9ff7ff });
  for (const x of [-0.2, 0.2]) g.add(k.box(0.12, 0.16, 0.04, face, x, 1.22, -0.76));
  g.add(k.box(0.34, 0.06, 0.04, face, 0, 1.04, -0.76));
  // a Santa hat: it is the light-up
  g.add(k.mesh(new T.ConeGeometry(0.5, 0.9, 12), k.mat(0xd8282e), 0, 2.1, 0)); g.add(k.mesh(new T.SphereGeometry(0.16, 8, 6), k.mat(0xffffff), 0, 2.6, 0));
  return g;
}
/** the ribbon-mech: a cab wrapped round the Christmas tree's trunk, two ribbon booms with a bulb each at their tips, and
 *  three ribbon layers round the body (they fall away one by one). Origin at the tree's foot, facing -z */
function ribbonPlaceholder(k: Kit) {
  const rig = new T.Group(); rig.name = 'rig-ribbon';
  const body = k.mesh(new T.CylinderGeometry(RIBBON.r * 0.8, RIBBON.r, RIBBON.y1 - RIBBON.y0, 20), k.mat(0x2b3440), 0, RIBBON.y, 0); rig.add(body);
  rig.add(k.box(3.2, 2.2, 0.3, k.mat(0x1d2633, { emissive: 0x1d2633 }), 0, RIBBON.y + 1.5, -RIBBON.r * 0.92)); // the cab's screen
  const layers: T.Mesh[] = [], colours = [0xd8282e, 0xffc83a, 0x2fbf71];
  for (let i = 0; i < 3; i++) { const l = k.mesh(new T.TorusGeometry(RIBBON.r + 0.25, 0.42, 8, 32), k.mat(colours[i], { emissive: colours[i] >> 2 }), 0, RIBBON.y - 2 + i * 2, 0); l.rotation.x = Math.PI / 2; l.name = `unwrap-${i + 1}`; layers.push(l); rig.add(l); }
  for (const s of [-1, 1]) {
    const boom = k.box(0.5, 0.5, RIBBON.side * 2, k.mat(0x59626c), s * RIBBON.side * 0.5, RIBBON.bulbY - 0.9, 0); boom.rotation.y = Math.PI / 2; rig.add(boom);
    rig.add(k.box(0.4, 1.6, 0.4, k.mat(0x59626c), s * RIBBON.side, RIBBON.bulbY - 0.9, -RIBBON.fwd * 0.5));
  }
  const seat = new T.Object3D(); seat.position.set(0, RIBBON.y1 + 1.2, 0); rig.add(seat);
  return { rig, layers, seat };
}
/** a wrapped present: red, with a gold ribbon both ways and a bow (0.7 m, as K1's gift-box) */
function giftPlaceholder(k: Kit, red: T.Material, gold: T.Material): T.Group {
  const g = new T.Group(); g.name = 'gift-box';
  g.add(k.box(0.7, 0.7, 0.7, red)); g.add(k.box(0.74, 0.74, 0.14, gold)); g.add(k.box(0.14, 0.74, 0.74, gold));
  const bow = k.mesh(new T.TorusGeometry(0.14, 0.05, 6, 12), gold, 0, 0.42, 0); g.add(bow); return g;
}
/** the gift basket at the tree: a woven ring 2.2 m across the rim, 0.8 m tall, with a gold rim */
function basketPlaceholder(k: Kit): T.Group {
  const g = new T.Group(); g.name = 'basket-ring';
  g.add(k.mesh(new T.CylinderGeometry(2.2, 1.9, 0.8, 28, 1, true), k.mat(0xa8743c), 0, 0.4, 0));
  g.add(k.mesh(new T.CylinderGeometry(1.9, 1.9, 0.08, 28), k.mat(0x7a5228), 0, 0.04, 0));
  const rim = k.mesh(new T.TorusGeometry(2.2, 0.12, 6, 32), k.mat(GOLD, { emissive: 0x4a3500 }), 0, 0.8, 0); rim.rotation.x = Math.PI / 2; g.add(rim);
  return g;
}
/** a little SwarmCo courier drone parked on ION's roof edge, dropping the gifts */
function dropperPlaceholder(k: Kit, m: T.Material): T.Group {
  const g = new T.Group(); g.add(k.box(1.4, 0.5, 1.4, m));
  for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) g.add(k.mesh(new T.CylinderGeometry(0.4, 0.4, 0.05, 10), k.mat(0x3a3f47), x, 0.3, z));
  return g;
}

/** a K1 rig, turned to face the game's forward (-z; the glbs face +z), on one mixer: a body clip that changes, and the
 *  part clips (ping-i, unwrap-i) played alongside it. null if the model isn't loaded */
function rigged(ctx: DrawCtx, node: string, name: string) {
  const m = ctx.model(node); if (!m) return null;
  const g = new T.Group(); g.name = name; m.rotation.y = Math.PI; g.add(m);
  const mixer = new T.AnimationMixer(m), clips = (m as T.Object3D & { animations?: T.AnimationClip[] }).animations ?? m.userData.animations ?? [];
  let body: T.AnimationAction | null = null, now = '';
  const action = (clip: string) => { const c = T.AnimationClip.findByName(clips, clip); return c ? mixer.clipAction(c) : null; };
  /** the body clip: idle, move, windup, attack, hurt, dock, defeat (once, clamped, where asked) */
  const play = (clip: string, once = false) => {
    if (clip === now) return; const a = action(clip); if (!a) return; now = clip;
    if (once) { a.setLoop(T.LoopOnce, 1); a.clampWhenFinished = true; } else a.setLoop(T.LoopRepeat, Infinity);
    a.reset().play(); if (body && body !== a) body.crossFadeTo(a, 0.2, false); body = a;
  };
  /** a part clip alongside the body: once (and held at its end, for unwrap-i, which ends at scale 0.001) */
  const part = (clip: string, hold: boolean) => { const a = action(clip); if (!a) return; a.setLoop(T.LoopOnce, 1); a.clampWhenFinished = hold; a.reset().play(); };
  /** put the parts back (a retry): stop every part clip */
  const resetParts = () => { for (const c of clips) if (/^(ping|unwrap)-\d$/.test(c.name)) mixer.clipAction(c).stop(); };
  play('idle');
  return { g, mixer, play, part, resetParts };
}

function create(ctx: DrawCtx) {
  const k = kit(), root = ctx.root, model = (name: string, make: () => T.Object3D) => { const m = ctx.model(name); if (m) { m.name = name; return m; } return make(); };
  // 7.1: the lit arch's gold outline (a half ring over the road, in the plane x = the arch's x) and its draining ring
  const archMat = k.mat(GOLD, { basic: true, opacity: 0.9 }) as T.MeshBasicMaterial;
  const arch = k.mesh(new T.TorusGeometry(ARCH.half, 0.35, 8, 40, Math.PI), archMat); arch.name = 'arch-lit'; arch.rotation.y = Math.PI / 2;
  const drainMat = k.mat(GOLD, { basic: true, opacity: 0.8 }) as T.MeshBasicMaterial, drain = k.mesh(new T.RingGeometry(1.1, 1.5, 48, 1, 0, Math.PI * 2), drainMat); drain.name = 'arch-timer';
  const drainGeos = new Map<number, T.RingGeometry>();
  // 7.2: the gifts, their columns, the basket, the droppers on ION
  const red = k.mat(0xd8282e), gold = k.mat(GOLD, { emissive: 0x3a2800 });
  const giftObjs: T.Object3D[] = [], cols: T.Mesh[] = [];
  const colGold = k.mat(GOLD, { basic: true, opacity: 0.22 }), colSilver = k.mat(SILVER, { basic: true, opacity: 0.12 }), colGeo = new T.CylinderGeometry(1, 1, 1, 32, 1, true); k.geos.push(colGeo);
  const basket = model('basket-ring', () => basketPlaceholder(k)); basket.position.set(BASKET.x, BASKET.y, BASKET.z);
  const basketGlow = k.mesh(new T.RingGeometry(2.4, 2.9, 40), k.mat(GOLD, { basic: true, opacity: 0.6 }), BASKET.x, 0.25, BASKET.z); basketGlow.rotation.x = -Math.PI / 2;
  const dropM = k.mat(0x2fb36a), droppers = ION_DROP.map(([x, z]) => { const d = dropperPlaceholder(k, dropM); d.position.set(x, DROP_Y + 0.8, z); return d; });
  // 7.3: the Istana's green line (dashed, just above the lawn) and the dazed stars
  const pts: T.Vector3[] = []; for (let i = 0; i <= 96; i++) { const a = (i / 96) * Math.PI * 2; pts.push(new T.Vector3(LAWN.x + Math.cos(a) * LAWN.r, 0.6, LAWN.z + Math.sin(a) * LAWN.r)); }
  const lineGeo = new T.BufferGeometry().setFromPoints(pts); k.geos.push(lineGeo);
  const lineMat = new T.LineDashedMaterial({ color: GREEN, dashSize: 2.2, gapSize: 1.4 }); k.mats.push(lineMat);
  const lawnLine = new T.Line(lineGeo, lineMat); lawnLine.computeLineDistances(); lawnLine.name = 'istana-line';
  const lawnWall = k.mesh(new T.CylinderGeometry(LAWN.r, LAWN.r, 8, 64, 1, true), k.mat(GREEN, { basic: true, opacity: 0.08 }), LAWN.x, 4, LAWN.z); lawnWall.name = 'istana-wall';
  const starM = k.mat(0xffe680, { emissive: 0xffd23a }), dazes: T.Group[] = [];
  const daze = () => { const g = new T.Group(); for (let i = 0; i < 4; i++) { const s = k.mesh(new T.OctahedronGeometry(0.22, 0), starM); const a = (i / 4) * Math.PI * 2; s.position.set(Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9); g.add(s); } root.add(g); return g; };
  // 7.4: the rig, Kaki, the band, the window ring
  const ph = ribbonPlaceholder(k), art = rigged(ctx, 'kaki/rig-ribbon.glb#ribbon-rig', 'rig-ribbon'), rig = art?.g ?? ph.rig;
  const kakiArt = rigged(ctx, 'kaki/kaki.glb#kaki-rig', 'kaki'), kaki = kakiArt?.g ?? kakiPlaceholder(k);
  const bulbOn = k.mat(0xfff27a, { emissive: 0xffd23a }), bulbOff = k.mat(0x6a5a2a), bulbHit = k.mat(0x9ff7ff, { emissive: 0x7ef0ff });
  const bulbs = [0, 1].map(() => k.mesh(new T.SphereGeometry(0.9, 14, 10), bulbOff));
  // the red band: a slab of red haze as far round the tree as it reaches (closed, so from inside it the view goes red,
  // and its top and bottom show from above and below), and the ribbon itself swinging round close in, brighter
  const bandMat = k.mat(RED, { basic: true, opacity: 0.2 }) as T.MeshBasicMaterial, ribbonMat = k.mat(RED, { basic: true, opacity: 0.6 }) as T.MeshBasicMaterial;
  const band = new T.Group(); band.name = 'ribbon-band';
  const slab = k.mesh(new T.CylinderGeometry(BAND.reach, BAND.reach, 1, 64, 1, false), bandMat), sweep = k.mesh(new T.CylinderGeometry(12, 12, 1, 48, 1, true, 0, Math.PI * 1.2), ribbonMat);
  slab.name = 'ribbon-band-slab'; sweep.name = 'ribbon-band-sweep'; band.add(slab, sweep);
  const winMat = k.mat(GOLD, { basic: true, opacity: 0.85 }) as T.MeshBasicMaterial, win = k.mesh(new T.TorusGeometry(1.8, 0.14, 8, 40), winMat); win.name = 'bulb-window';
  for (const o of [arch, drain, basket, basketGlow, lawnLine, lawnWall, rig, kaki, band, win, ...droppers, ...bulbs]) { o.visible = false; root.add(o); }
  let t = 0, lastLayers: number = RIBBON.layers, lastPing: [boolean, boolean] = [false, false];
  return {
    frame(g: ChapterGame, dt: number) {
      t += dt; const S = orchardOf(g), live = g.active && !g.won, n = g.stage;
      // 7.1: the arch to fly through, gold while lit with its timer draining round, grey while dark
      const a1 = live && n === 0 && S.cur < ARCH_AT.length; arch.visible = drain.visible = a1;
      if (a1) {
        const [x, , z] = ARCH_AT[S.cur], lit = S.litT > 0, max = ARCH.lit[g.assist ? 'assist' : 'strict'] * 60;
        arch.position.set(x, ARCH.top - ARCH.half + 0.5, z); arch.scale.setScalar(lit ? 1 + Math.sin(t * 6) * 0.02 : 1);
        archMat.color.setHex(lit ? GOLD : GREY); archMat.opacity = lit ? 0.9 : 0.45 + Math.sin(t * 5) * 0.1;
        const f = lit ? Math.max(0.02, S.litT / max) : 0, key = Math.round(f * 48);
        let geo = drainGeos.get(key); if (!geo) { geo = new T.RingGeometry(1.1, 1.5, 48, 1, Math.PI / 2, Math.max(0.01, (key / 48) * Math.PI * 2)); drainGeos.set(key, geo); k.geos.push(geo); }
        drain.geometry = geo; drain.visible = lit; drain.position.set(x, ARCH.top + 1.6, z); drain.rotation.y = Math.PI / 2;
        drainMat.color.setHex(f < 0.3 ? 0xff7a3a : GOLD);
      }
      // 7.2: every gift falling (with its column of light), held (stacked on Dora) or in the basket
      const a2 = live && n === 1; basket.visible = basketGlow.visible = a2; for (const d of droppers) d.visible = a2;
      if (a2) for (const [i, d] of droppers.entries()) d.position.y = DROP_Y + 0.8 + Math.sin(t * 2 + i) * 0.2;
      (basketGlow.material as T.MeshBasicMaterial).opacity = g.carrying ? 0.55 + Math.sin(t * 6) * 0.3 : 0.3;
      const gs = a2 ? S.gifts : [], next = a2 ? nextGift(S) : null, col = gifts(g).col;
      while (giftObjs.length < gs.length) { const o = model('gift-box', () => giftPlaceholder(k, red, gold)); root.add(o); giftObjs.push(o); const c = k.mesh(colGeo, colSilver); root.add(c); cols.push(c); }
      let held = 0;
      giftObjs.forEach((o, i) => {
        const c = gs[i]; o.visible = !!c && c.state !== 'broken' && c.state !== 'in'; cols[i].visible = !!c && c.state === 'fall';
        if (!c || !o.visible) return;
        if (c.state === 'held') { o.position.set(g.hero.x, g.hero.y - 0.1 - held * 0.72, g.hero.z); o.rotation.y = g.hero.yaw; held++; }
        else { o.position.set(c.x, c.y, c.z); o.rotation.y = t * 1.5 + i; }
        if (c.state === 'fall') { const h = col.below + col.above; cols[i].material = c === next ? colGold : colSilver; cols[i].scale.set(col.r, h, col.r); cols[i].position.set(c.x, c.y - col.below + h / 2, c.z); }
      });
      // 7.3: the green line and its faint wall; stars over a rider that has been pulled out (it's dazed: blast it)
      const a3 = live && n === 2; lawnLine.visible = lawnWall.visible = a3;
      const out = a3 ? S.riders.filter((r) => r.state === 'out') : [];
      while (dazes.length < out.length) dazes.push(daze());
      dazes.forEach((z, i) => { const r = out[i], d = r ? g.drones.find((q) => q.id === r.id) : undefined; z.visible = !!d; if (d) { z.position.set(d.x, d.y + 1.3, d.z); z.rotation.y = t * 4; } });
      // 7.4: the ribbon-mech round the tree
      const m = live && n === 3 ? S.mech : null; rig.visible = !!m; band.visible = win.visible = false; for (const b of bulbs) b.visible = !!m && m.state !== 'down';
      if (!m) { kaki.visible = false; lastLayers = RIBBON.layers; lastPing = [false, false]; return; }
      const down = m.state === 'down' ? Math.min(1, m.t / RIBBON.down) : 0;
      rig.position.set(TREE.x, m.state === 'dock' ? (1 - Math.min(1, m.t / RIBBON.dock)) * 8 : Math.sin(t * 1.1) * 0.2, TREE.z); rig.rotation.y = m.yaw;
      // the layers: a retry puts them back; each one unwrapped falls away (placeholder) or plays its unwrap clip
      if (m.layers > lastLayers) { art?.resetParts(); for (const l of ph.layers) { l.visible = true; l.scale.setScalar(1); } }
      if (m.layers < lastLayers) for (let L = RIBBON.layers - lastLayers; L < RIBBON.layers - m.layers; L++) art?.part(`unwrap-${3 - L}`, true); // K1's order: 3, 2, 1
      ph.layers.forEach((l, i) => { l.visible = i < m.layers; });
      // a bulb just hit: its ping clip
      for (const i of [0, 1]) if (m.pinged[i] && !lastPing[i]) art?.part(`ping-${i + 1}`, false);
      lastLayers = m.layers; lastPing = [m.pinged[0], m.pinged[1]];
      if (art) {
        const clip = m.state === 'down' ? 'defeat' : m.state === 'dock' ? 'dock' : m.state === 'pause' ? 'hurt' : m.band === 'warn' ? 'windup' : m.band === 'sweep' ? 'attack' : 'idle';
        art.play(clip, clip === 'defeat' || clip === 'dock' || clip === 'hurt'); art.mixer.update(dt);
      }
      // the bulbs: dim during a band or a pause, glowing between, blue once hit (out of the aim)
      bulbs.forEach((b, i) => { const [x, y, z] = bulbAt(m.yaw, i); b.position.set(x, y, z); b.material = m.pinged[i] ? bulbHit : m.lit ? bulbOn : bulbOff; b.scale.setScalar(m.lit && !m.pinged[i] ? 1 + Math.sin(t * 8 + i * 3) * 0.12 : 1); });
      // the gold ring round the bulb still to hit while the window is open, shrinking as it closes
      const one = m.pinged[0] !== m.pinged[1] && m.window > 0; win.visible = one;
      if (one) { const i = m.pinged[0] ? 1 : 0, [x, y, z] = bulbAt(m.yaw, i), f = m.window / m.windowMax; win.position.set(x, y, z); win.rotation.y = m.yaw; win.scale.setScalar(0.7 + f * 0.8); winMat.color.setHex(f < 0.35 ? 0xff7a3a : GOLD); }
      // the red band: faint and flickering while it warns, bright while it sweeps
      band.visible = m.band !== 'off';
      if (band.visible) {
        band.position.set(TREE.x, m.bandY, TREE.z); band.scale.y = bandHalf(g) * 2;
        bandMat.opacity = m.band === 'sweep' ? 0.32 : 0.1 + 0.08 * Math.sin(t * 10); ribbonMat.opacity = m.band === 'sweep' ? 0.75 : 0.3;
        sweep.rotation.y = m.band === 'sweep' ? t * 6 : m.yaw + Math.PI * 0.4;
      }
      // Kaki: in the cab (on its roof, in the placeholder) until the last layer goes; then it pops out and zips off north-east
      if (kakiArt) { kakiArt.play(down > 0 ? 'zoom-off' : m.state === 'pause' ? 'wave' : 'idle', down > 0); kakiArt.mixer.update(dt); }
      const seat = new T.Vector3(0, RIBBON.y1 + 1.2, 0).add(rig.position); kaki.visible = !art || down > 0;
      kaki.position.copy(seat); kaki.rotation.y = m.yaw;
      if (down > 0) { const u = down * down; kaki.position.set(seat.x + 50 * u, seat.y + 3 + 30 * u, seat.z - 40 * u); kaki.rotation.y = -Math.PI * 0.75; rig.position.y -= down * 2; }
    },
    dispose() { k.dispose(); },
  };
}

export const SCENE: ChapterDrawer = { id: 'orchard', create };
