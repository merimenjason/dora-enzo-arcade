// A Nice Quiet Hill: small pictures of the houses for the cards, taken with the same light as the town.
import * as T from 'three/webgpu';
import { KINDS } from './hill-town.js';
import { gifts as models } from './hill-gifts.js';
import type { Houses } from './hill-houses.js';
import { M0 } from './hill-kit.js';
import type { Ink } from './hill-ink.js';
import type { Giant } from './hill-giant.js';

export async function thumbs(ink: Ink, canvas: HTMLCanvasElement, aspect: number, H: Houses) {
  const s2 = new T.Scene(),
    c2 = new T.PerspectiveCamera(30, aspect, 0.1, 100),
    l = new T.DirectionalLight('#fff0d8', 2.2),
    out: string[] = [];
  l.position.set(-4, 6, 5);
  s2.add(l, new T.HemisphereLight('#ffffff', '#e2b98a', 2.1));
  s2.background = new T.Color('#f7e3bc');
  for (let i = 0; i < KINDS.length; i++) {
    const G = new T.Group(),
      h = i === 6 ? 4.4 : 2.8;
    G.add(new T.Mesh(H.tops[i], M0));
    if (!i) {
      const s = new T.Mesh(H.sail, M0);
      s.position.set(0, 1.92, 1.13);
      s.rotation.z = 0.5;
      G.add(s);
    }
    s2.add(G);
    c2.position.set(-3.2, h * 0.5 + 2.4, 7.8);
    c2.lookAt(0, h * 0.5, 0);
    ink.render(s2, c2);
    if (!i) await ink.settle();
    ink.render(s2, c2);
    const cv = document.createElement('canvas'),
      n = canvas.height;
    cv.width = cv.height = 160;
    cv.getContext('2d')!.drawImage(canvas, (canvas.width - n) / 2, 0, n, n, 0, 0, 160, 160);
    s2.remove(G);
    out.push(cv.toDataURL('image/webp', 0.9));
  }
  return out;
}
/** the presents of the evening, each a wide small picture */
export async function gifts(ink: Ink, canvas: HTMLCanvasElement, aspect: number, H: Houses) {
  const s2 = new T.Scene(),
    c2 = new T.PerspectiveCamera(20, aspect, 0.1, 100),
    l = new T.DirectionalLight('#fff0d8', 2.4),
    lawn = new T.Mesh(new T.CylinderGeometry(60, 60, 0.1, 40), new T.MeshStandardNodeMaterial({ color: '#7fb845', roughness: 1 })),
    out: Record<string, string> = {},
    all = models(H);
  l.position.set(-4, 7, 6);
  lawn.position.set(0, -0.06, -52);
  s2.add(l, new T.HemisphereLight('#ffffff', '#e2b98a', 2.2), lawn);
  s2.background = new T.Color('#4cc3ea');
  for (const id in all) {
    // one at a time: somebody may already be playing
    await new Promise((r) => setTimeout(r, 90));
    const m = new T.Mesh(all[id], M0),
      b = new T.Box3().setFromBufferAttribute(all[id].attributes.position as T.BufferAttribute),
      mid = (b.max.y + Math.min(0, b.min.y)) / 2,
      // the picture is three and a third times as wide as it is high
      tall = Math.max((b.max.y - b.min.y) * 1.06, ((b.max.x - b.min.x) * 1.06) / 3.3),
      // only the middle of the glass is kept, as wide as it is
      far = ((tall * 3.3) / aspect / 2) / Math.tan((10 * Math.PI) / 180);
    s2.add(m);
    c2.position.set(0, mid + far * 0.07, far);
    c2.lookAt(0, mid, 0);
    await ink.twice(() => ink.render(s2, c2));
    const cv = document.createElement('canvas'),
      h = canvas.width / 3.3;
    cv.width = 462;
    cv.height = 140;
    cv.getContext('2d')!.drawImage(canvas, 0, (canvas.height - h) / 2, canvas.width, h, 0, 0, 462, 140);
    s2.remove(m);
    m.geometry.dispose();
    out[id] = cv.toDataURL('image/webp', 0.9);
  }
  return out;
}
/** a small picture of a visitor's face, for the bar at the top */
const BEHIND: Record<string, string> = { bramble: '#58c8ec', barnacle: '#ffc21f', kettle: '#ff9d86', she: '#ffd98a' };
/** how far the eye goes back, and how far under the crown it looks */
const SIT: Record<string, [number, number]> = { bramble: [50, 6], barnacle: [50, 5], kettle: [50, 6], she: [36, 5] };
export async function face(ink: Ink, canvas: HTMLCanvasElement, S: T.Scene, sky: T.Object3D, fill: T.HemisphereLight, name: string, f: { b: Giant; g: T.Group; hat: T.Group }, aspect: number, fresh: () => void) {
  const [far, low] = SIT[name];
  const c = new T.PerspectiveCamera(26, aspect, 1, 400),
    cv = document.createElement('canvas');
  cv.width = cv.height = 160;
  await ink.twice(() => {
    const v = new T.Vector3(),
      was = f.g.visible;
    fresh();
    f.g.visible = true;
    f.g.position.set(0, 300, 0);
    f.g.rotation.y = 0;
    f.b.pose({ ph: 0, stride: 0, open: 1 }, 1);
    f.g.updateMatrixWorld(true);
    v.applyMatrix4(f.hat.matrixWorld);
    c.position.set(v.x - 12, v.y - low + 1, v.z + far);
    c.lookAt(v.x, v.y - low, v.z + 2);
    const back = S.background;
    S.background = new T.Color(BEHIND[name]);
    sky.visible = false;
    const bright = fill.intensity;
    fill.intensity += 2.4;
    ink.render(S, c);
    fill.intensity = bright;
    S.background = back;
    sky.visible = true;
    cv.getContext('2d')!.drawImage(canvas, (canvas.width - canvas.height) / 2, 0, canvas.height, canvas.height, 0, 0, 160, 160);
    f.g.visible = was;
  });
  return cv.toDataURL('image/webp', 0.9);
}
