// The Road Has Teeth: the finish: two tall pencils and a chequered cloth over the end of the road, little flags all the way up to it,
// and a chequered line to go over. Made once; there is none where the road ends in her mouth.
import * as THREE from 'three/webgpu';
import { SIDE, clamp, place, spot } from './teeth-road.js';
import { LINE, type Game } from './teeth-game.js';
import { at, box, carve, cyl, join } from './teeth-wood.js';
import { mesh, type Kit } from './teeth-figures.js';
import { basis } from './teeth-head.js';

const RED = '#b9391f',
  CREAM = '#f6ead0',
  INK = '#22262f',
  WIDE = 13.2,
  HIGH = 25,
  FLAGS = 15,
  STEP = 19;
const FONT = "270px 'Lilita One', 'Arial Rounded MT Bold', sans-serif";
/** the cloth: cream, red letters, a chequered band above and below */
function cloth() {
  const c = document.createElement('canvas');
  c.width = 1536;
  c.height = 512;
  const x = c.getContext('2d')!,
    n = 24,
    q = c.width / n;
  const draw = () => {
    x.fillStyle = CREAM;
    x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = INK;
    for (let i = 0; i < n; i++)
      for (const [r, y] of [
        [0, 0],
        [1, q],
        [0, c.height - q * 2],
        [1, c.height - q],
      ])
        if ((i + r) % 2) x.fillRect(i * q, y, q, q);
    x.fillStyle = RED;
    x.font = FONT;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('FINISH', c.width / 2, c.height / 2 + 8, c.width * 0.86);
  };
  draw();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  // nobody waits for the letters: if they come later than the rest, the cloth is painted again
  void document.fonts.load(FONT, 'FINISH').then(
    () => {
      draw();
      t.needsUpdate = true;
    },
    () => {},
  );
  return t;
}
function checks() {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 64;
  const x = c.getContext('2d')!;
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 2; j++) {
      x.fillStyle = (i + j) % 2 ? INK : CREAM;
      x.fillRect(i * 32, j * 32, 32, 32);
    }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export class Gate {
  private root = new THREE.Group();
  private flags: THREE.InstancedMesh;
  private P = spot();
  private O = new THREE.Object3D();
  private there = false;
  constructor(S: THREE.Scene, kit: Kit) {
    S.add(this.root);
    const R = 0.75;
    // two pencils, points up, painted in red and cream like the poles at a fair
    mesh(
      this.root,
      join(
        [-1, 1].flatMap((k) => [
          ...Array.from({ length: 6 }, (_, i) =>
            carve(cyl(R, R, HIGH / 6, 6), i % 2 ? RED : CREAM, at(k * WIDE, HIGH * ((i + 0.5) / 6) - 3, 0)),
          ),
          carve(cyl(0.18, R, 2.6, 6), { c: '#d8b384', k: 'wood' }, at(k * WIDE, HIGH - 1.7, 0)),
          carve(cyl(0.02, 0.2, 0.7, 6), INK, at(k * WIDE, HIGH - 0.1, 0)),
        ]),
      ),
      kit.soft,
    );
    // a cloth that hangs a little, one side each way so that the word is never back to front
    const map = cloth();
    for (const k of [1, -1]) {
      const g = new THREE.PlaneGeometry(WIDE * 2, 8.6, 24, 1),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) / WIDE;
        p.setY(i, p.getY(i) - (1 - u * u) * 1.3);
      }
      const o = new THREE.Mesh(g, new THREE.MeshBasicNodeMaterial({ map, color: new THREE.Color(0.92, 0.92, 0.92) }));
      o.position.set(0, HIGH - 7.4, k * 0.06);
      if (k < 0) o.rotation.y = Math.PI;
      o.frustumCulled = false;
      this.root.add(o);
    }
    const line = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 4).rotateX(-Math.PI / 2),
      new THREE.MeshBasicNodeMaterial({ map: checks(), polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    );
    line.position.set(0, 0.12, 0);
    line.frustumCulled = false;
    this.root.add(line);
    // little flags up both sides of the last straight
    const flag = new THREE.BufferGeometry();
    flag.setAttribute('position', new THREE.Float32BufferAttribute([0, 6.4, 0, 0, 3.6, 0, 0, 5, 3.4, 0, 6.4, 0, 0, 5, 3.4, 0, 3.6, 0], 3));
    flag.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0.5, 0, 1, 1, 0.5, 0, 0], 2));
    flag.computeVertexNormals();
    this.flags = new THREE.InstancedMesh(join([carve(box(0.22, 7.4, 0.22), CREAM, at(0, 2.8, 0)), carve(flag, RED)]), kit.soft, FLAGS * 2);
    this.flags.frustumCulled = false;
    this.flags.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    S.add(this.flags);
    this.lay(null);
  }
  lay(g: Game | null) {
    this.there = !!g && !g.race.chase;
    this.root.visible = this.flags.visible = this.there;
  }
  warm(on: boolean) {
    this.root.visible = this.flags.visible = on || this.there;
  }
  /** it stands on her, so it goes where she goes */
  draw(g: Game) {
    if (!this.there) return;
    const { P, O } = this,
      s = g.t.len - LINE - 1;
    basis(this.root, place(g.b, s, 0, 0, P));
    if (g.S < s - 900) return;
    for (let i = 0; i < FLAGS; i++)
      for (const k of [0, 1]) {
        place(g.b, clamp(s - 8 - (i + 0.5) * STEP, 2, g.t.len - 2), (k ? 1 : -1) * 6 * SIDE, 1.4, P);
        basis(O, P);
        O.updateMatrix();
        this.flags.setMatrixAt(i * 2 + k, O.matrix);
      }
    this.flags.instanceMatrix.needsUpdate = true;
  }
}
