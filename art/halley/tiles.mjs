// node tiles.mjs <page> <folder>     the running game's page -> each rival by himself, raw and fired, and Enzo: PNGs, once before black and once before
// blue, so that tiles.py can cut them out and set them into the tiles of the title, the years' cards and the shelf. No window is opened.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const [page, to, only] = process.argv.slice(2);
// how high to look, how far to stand off, from which side, how he stands: his face must read at the size of a thumb
const SHOTS = {
  1: { y: 1.7, far: 7.6, turn: 0.28 },
  2: { y: 2.85, far: 4.9, turn: 0.62 },
  3: { y: 2.0, far: 6.9, turn: 0.35 },
  4: { y: 1.35, far: 8.2, turn: 0, foe: { posed: 1 } },
  5: { y: 1.95, far: 9.2, turn: 0.1 },
  6: { y: 2.35, far: 7.2, turn: 0.12 },
  7: { y: 1.2, far: 9.8, turn: 0.08 },
  8: { y: 1.95, far: 7.8, turn: -0.3 },
  9: { y: 3.2, far: 5.7, turn: 0.35 },
  enzo: { y: 1.1, far: 5.2, turn: 0.2, enzo: { cheer: 0.6, mood: 'glad' } },
};
mkdirSync(to, { recursive: true });
const b = await chromium.launch({
    channel: 'chromium',
    headless: true,
    args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu'],
  }),
  p = await b.newPage({ viewport: { width: 480, height: 480 }, deviceScaleFactor: 2 });
p.on('pageerror', (e) => console.log(e.message));
for (const [n, q] of Object.entries(SHOTS)) {
  if (only && !only.split(',').includes(n)) continue;
  await p.goto(`${page}?seed=3&who=${n === 'enzo' ? 1 : n}`);
  await p.waitForSelector('main[data-screen="play"]', { timeout: 90000 });
  await p.addStyleTag({ content: 'main>*:not(canvas){display:none!important}' });
  await p.evaluate(
    ([q, REST]) => {
      const h = window.__halley,
        s = h.scene,
        c = s.cast,
        me = q.enzo ? c.enzo.root : c.foe.root;
      h.manual = true;
      window.__fire = 1;
      window.__dark = true;
      const move = c.foe.move.bind(c.foe);
      c.foe.move = (P) => move(Object.assign(P, REST, q.foe ?? {}));
      const up = c.update.bind(c);
      c.update = (g, ...a) => {
        Object.assign(g.r, { x: 0, z: -5, vx: 0, vz: 0 });
        c.told = { enzo: { x: q.enzo ? 0 : 9, z: q.enzo ? -5 : 9, turn: q.turn, moves: q.enzo ?? {} }, dora: { x: 0, z: 12, turn: 0, moves: {} } };
        up(g, ...a);
        c.foe.kiln.fire.value = window.__fire;
        c.foe.root.rotation.y = q.turn;
      };
      // only he is drawn, and nothing is laid over the picture
      const ink = s.flat.clone();
      s.scene.fog = null;
      s.pipe.render = () => {
        const seen = [];
        s.scene.traverse((o) => {
          if (!(o.isMesh || o.isPoints || o.isSprite) || !o.visible) return;
          let a = o;
          while (a && a !== me) a = a.parent;
          if (!a) (o.visible = false), seen.push(o);
        });
        const was = s.scene.background;
        s.scene.background = ink.set(window.__dark ? '#000000' : '#0000ff');
        const [gl, fl] = [s.glow.intensity, s.fill.intensity];
        s.glow.intensity = 0;
        s.fill.intensity = 2.4;
        s.cam.position.set(0, q.y + 0.35, -5 + q.far);
        s.cam.fov = 24;
        s.cam.aspect = 1;
        s.cam.updateProjectionMatrix();
        s.cam.lookAt(0, q.y, -5);
        s.r.render(s.scene, s.cam);
        s.scene.background = was;
        s.glow.intensity = gl;
        s.fill.intensity = fl;
        for (const o of seen) o.visible = true;
      };
    },
    [
      q,
      Object.fromEntries(
        'run puff flop strain hit happy sad thrown topple dazzle scared posed wind daze tangle wrap split lifted lean guess cock thru lx ly face away up'
          .split(' ')
          .map((k) => [k, 0]),
      ),
    ],
  );
  await p.waitForTimeout(1500);
  for (const fire of n === 'enzo' ? [1] : [0, 1]) {
    // he breathes: both pictures must be of the same moment
    const two = await p.evaluate(async (fire) => {
      const s = window.__halley.scene,
        out = [];
      window.__fire = s.cast.foe.kiln.fire.value = fire;
      for (const dark of [true, false]) {
        window.__dark = dark;
        s.pipe.render();
        const o = new OffscreenCanvas(960, 960);
        o.getContext('2d').drawImage(document.querySelector('canvas'), 0, 0, 960, 960);
        out.push(o);
      }
      return Promise.all(
        out.map(async (o) => {
          const f = new Uint8Array(await (await o.convertToBlob({ type: 'image/png' })).arrayBuffer());
          let t = '';
          for (let i = 0; i < f.length; i += 9000) t += String.fromCharCode(...f.subarray(i, i + 9000));
          return btoa(t);
        }),
      );
    }, fire);
    two.forEach((d, i) => writeFileSync(`${to}/${n}-${fire}-${'ab'[i]}.png`, Buffer.from(d, 'base64')));
  }
}
await b.close();
