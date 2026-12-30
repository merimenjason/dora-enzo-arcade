import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { colors, traffic, TAU, type Tow, type P } from './two-tonne-game';
const red = 0xfc4c28,
  tan = 0xffbc59,
  metal = 0x214165,
  navy = 0x1c2641,
  cream = 0xfff4cf,
  glass = 0x42b5bc;
type Group = T.Group;
function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
const boxGeo = new T.BoxGeometry(),
  sphereGeo = new T.SphereGeometry(1, 16, 12),
  cylGeo = new T.CylinderGeometry(1, 1, 1, 18),
  coneGeo = new T.ConeGeometry(1, 1, 12),
  torusGeo = new T.TorusGeometry(1, 0.09, 7, 32);
function part(
  g: Group,
  geo: T.BufferGeometry,
  color: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color, roughness: 0.68, metalness: 0.04 }));
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  g.add(m);
  return m;
}
const block = (g: Group, color: number, x: number, y: number, z: number, w: number, h: number, d: number) =>
  part(g, boxGeo, color, x, y, z, w, h, d);
const ball = (g: Group, color: number, x: number, y: number, z: number, w: number, h = w, d = w) =>
  part(g, sphereGeo, color, x, y, z, w, h, d);
const post = (g: Group, color: number, x: number, y: number, z: number, r: number, h: number) =>
  part(g, cylGeo, color, x, y, z, r, h, r);
const ring = (g: Group, color: number, x: number, y: number, z: number, r: number) =>
  part(g, torusGeo, color, x, y, z, r, r, r);
function rod(g: Group, color: number, from: number[], to: number[], r: number) {
  const a = new T.Vector3(...from),
    b = new T.Vector3(...to),
    p = a.clone().lerp(b, 0.5),
    d = b.sub(a);
  const o = post(g, color, p.x, p.y, p.z, r, d.length());
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
  return o;
}
const originals = [boxGeo, sphereGeo, cylGeo, coneGeo, torusGeo];
// One vertex-coloured draw per rigid assembly; articulated joints stay independent.
function bake(g: Group) {
  const pieces: T.BufferGeometry[] = [];
  g.updateWorldMatrix(true, true);
  const inv = g.matrixWorld.clone().invert();
  g.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const geometry = o.geometry.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld));
    const count = geometry.attributes.position.count;
    const v = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) o.material.color.toArray(v, i * 3);
    geometry.setAttribute('color', new T.BufferAttribute(v, 3));
    geometry.deleteAttribute('uv');
    pieces.push(geometry.index ? geometry.toNonIndexed() : geometry);
    if (!originals.includes(o.geometry)) o.geometry.dispose();
    o.material.dispose();
  });
  g.clear();
  const combined = mergeGeometries(pieces);
  for (const p of pieces) p.dispose();
  g.add(new T.Mesh(combined, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.73 })));
  return g;
}
function figure(g: Group, grey: boolean, z: number) {
  const f = group(g, 0.57, 1.17, z);
  const coat = grey ? 0xa2a2b4 : 0xfff8df,
    eye = grey ? navy : 0xa22342;
  ball(f, grey ? tan : metal, 0, 0.4, 0, 0.54, 0.64, 0.46);
  ball(f, coat, 0, 1, 0, 0.63, 0.62, 0.58);
  for (const d of [-1, 1]) {
    ball(f, coat, -0.2, 1.39, d * 0.48, 0.19, 0.4, 0.33);
    ball(f, 0xfa9d98, -0.06, 1.4, d * 0.5, 0.1, 0.27, 0.21);
    ball(f, eye, 0.54, 1.03, d * 0.26, 0.09, 0.11, 0.082);
    ball(f, cream, 0.575, 0.49, d * 0.27, 0.17);
  }
  ball(f, 0x602930, 0.66, 0.87, 0, 0.082);
  ball(f, coat, -0.62, 0.56, 0.12, 0.28, 0.54, 0.27).rotation.z = 0.4;
  post(f, grey ? tan : navy, 0, 1.5, 0, 0.55, 0.13);
  post(f, grey ? tan : cream, 0, 1.61, 0, 0.42, 0.2);
  return bake(f);
}
function tug(scene: T.Scene, rig: number) {
  const stripe = [red, 0x39a678, 0xc42b4d, 0x9156c2][rig];
  const hull = group(scene),
    g = group(hull);
  for (const [y, col, w, h, d] of [
    [0.38, metal, 3.2, 0.82, 1.32],
    [0.71, stripe, 3.35, 0.65, 1.48],
    [1.1, cream, 3.22, 0.27, 1.44],
  ]) {
    block(g, col, 0, y, 0, w, h, d * 2);
    for (const k of [-1, 1]) post(g, col, k * w * 0.5, y, 0, d, h);
  }
  for (const k of [-1, 1]) {
    for (let j = -1; j < 2; j++) ring(g, navy, j * 1.25, 0.81, k * 1.53, 0.44);
    for (const x of [1.1, 2.25]) post(g, tan, x, 1.47, k * 0.84, 0.055, 0.58);
    rod(g, cream, [1.1, 1.75, k * 0.84], [2.25, 1.75, k * 0.84], 0.06);
  }
  block(g, stripe, -1.23, 1.99, 0, 1.87, 1.38, 2.25);
  block(g, glass, -1.23, 2.29, 0, 1.91, 0.56, 2.28);
  block(g, cream, -1.23, 2.77, 0, 2.2, 0.26, 2.58);
  post(g, navy, -1.64, 3.52, 0, 0.42, 1.4);
  post(g, red, -1.64, 3.86, 0, 0.43, 0.28);
  post(g, metal, -0.6, 3.36, 0, 0.07, 1.1);
  ball(g, tan, -0.6, 3.97, 0, 0.24);
  ring(g, red, -1.18, 2.94, 0.57, 0.45).rotation.x = 1.57;
  post(g, navy, 2.48, 1.52, 0, 0.37, 0.68);
  post(g, tan, 2.48, 1.86, 0, 0.42, 0.12);
  bake(g);
  return { hull, crew: [figure(hull, false, 0.57), figure(hull, true, -0.57)] };
}
function monster(scene: T.Scene, k: number) {
  const root = group(scene),
    h = group(root),
    col = colors[k];
  ball(h, col, 0, 1.6, 0, 5.2, 2.4, 5.4);
  ball(h, 0xffae67, 2.4, 1.28, 0, 3, 1.67, 4.1);
  for (const d of [-1, 1]) {
    rod(h, col, [3.5, 2, d * 1.8], [4.2, 4.6, d * 1.84], 0.42);
    ball(h, cream, 4.2, 4.6, d * 1.84, 1.23);
    ball(h, navy, 5.1, 4.72, d * 1.87, 0.48, 0.77, 0.68);
    ball(h, 0xffffff, 5.39, 5.07, d * 1.95, 0.24);
    ball(h, 0xff7061, 4.72, 2.12, d * 2.06, 0.43, 0.38, 0.61);
  }
  ball(h, 0x66243b, 5.26, 1.83, 0, 0.32, 0.62, 0.94);
  ball(h, 0xff807c, 5.48, 1.49, 0, 0.12, 0.21, 0.53);
  bake(h);
  const legs: Group[] = [],
    arms: Group[] = [];
  for (const d of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const foot = group(root, 1 - j * 1.8, 1.3, d * 3.9);
      rod(foot, col, [0, 0, 0], [0, 0.64, 2 * d], 0.53);
      rod(foot, col, [0, 0.64, 2 * d], [-0.45, -1.9, 3.1 * d], 0.4);
      ball(foot, tan, 0, 0.64, 2 * d, 0.54);
      legs.push(bake(foot));
    }
    const arm = group(root, 3, 1.74, d * 3.34);
    rod(arm, col, [0, 0, 0], [1.93, 0.21, 2.4 * d], 0.7);
    ball(arm, col, 2.12, 0.37, d * 2.44, 1.72, 1.39, 1.4);
    for (const j of [-1, 1])
      ball(arm, j === 1 ? col : 0xff8a4d, 3.37, 0.56 + j * 0.67, 2.28 * d, 1.5, 0.58, 0.98).rotation.z = j * 0.24;
    arms.push(bake(arm));
  }
  return { root, legs, arms };
}
function landmark(scene: T.Scene, k: number) {
  const h = group(scene);
  post(h, navy, 0, 0, 0, 4.51, 0.63);
  post(h, tan, 0, 0.36, 0, 4.33, 0.22);
  if (k === 0) {
    block(h, cream, 0, 1.27, 0, 6.2, 2, 4.4);
    for (let j = -3; j <= 3; j++) {
      block(h, j % 2 ? red : cream, j, 2.34, 0, 1, 0.46, 5.35);
      block(h, j % 2 ? tan : glass, j * 0.88, 1.29, 2.24, 0.78, 1, 0.21);
    }
    for (const x of [-2, 2]) ball(h, red, x, 3, 0, 0.56, 0.84, 0.56);
  } else if (k === 1) {
    ball(h, cream, 0, 1.56, 0, 4.62, 1.7, 4.28);
    post(h, metal, 0, 2.7, 0, 2.89, 0.7);
    post(h, 0x63be55, 0, 3.1, 0, 2.46, 0.25);
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      block(h, red, 4.45 * Math.cos(a), 1.24, 4.14 * Math.sin(a), 0.52, 1.22, 0.52);
    }
  } else if (k === 2) {
    ball(h, glass, 0, 0.58, 0, 4.25, 3.5, 4.18);
    for (let l = 0; l < 4; l++)
      for (let j = 0; j < 14 - l * 2; j++) {
        const a = (j * TAU) / (14 - l * 2),
          r = 3.85 - l * 0.78;
        const m = part(
          h,
          coneGeo,
          l % 2 ? tan : cream,
          r * Math.cos(a),
          1.33 + l * 0.92,
          r * Math.sin(a),
          0.84,
          1.7,
          0.85,
        );
        m.quaternion.setFromUnitVectors(
          new T.Vector3(0, 1, 0),
          new T.Vector3(Math.cos(a), 0.4 + l * 0.5, Math.sin(a)).normalize(),
        );
      }
  } else if (k === 3) {
    ring(h, cream, 0, 5, 0, 4.55);
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12,
        x = Math.cos(a) * 4.5,
        y = 5 + Math.sin(a) * 4.5;
      rod(h, glass, [0, 5, 0], [x, y, 0], 0.083);
      ball(h, i % 2 ? red : tan, x, y, 0, 0.65, 0.55, 0.64);
    }
    for (const d of [-1, 1]) rod(h, cream, [0, 5, 0], [2 * d, 0.4, 1], 0.3);
  } else if (k === 4) {
    for (const x of [-3, 0, 3]) {
      block(h, glass, x, 3, 0, 2.25, 5.33, 2.7);
      for (let i = 0; i < 6; i++) block(h, cream, x, 1 + i * 0.85, 0, 2.41, 0.17, 2.89);
    }
    ball(h, cream, 0, 6.1, 0, 6, 0.8, 2.28);
    ball(h, 0x68ab44, 0, 6.72, 0, 4.85, 0.35, 1.7);
  } else {
    ball(h, cream, 0, 3, 0, 2.25, 3, 2);
    for (let i = 0; i < 10; i++) {
      const a = (i * TAU) / 10;
      ball(h, tan, Math.cos(a) * 2.24, 6.1 + Math.sin(a) * 2, 0, 1.06);
    }
    ball(h, 0xfff7ce, 0, 6.3, 0.7, 2.44, 2.31, 2);
    for (const d of [-1, 1]) ball(h, metal, d * 0.94, 6.75, 2.42, 0.33);
    ball(h, metal, 0, 5.64, 2.54, 0.55, 0.55, 0.32);
    for (let i = 0; i < 8; i++) ball(h, 0x8cf3ff, 0, 5.66 - i * i * 0.066, 3 + i * 0.59, 0.4);
  }
  return bake(h);
}
function harbour(scene: T.Scene, k: number, night: boolean) {
  const city = group(scene);
  for (const z of [-32, 32]) {
    block(city, 0x495367, 0, 0.07, z, 100, 1.23, 7);
    for (let j = -10; j <= 10; j++) {
      const x = j * 4.62;
      block(city, j % 2 === 0 ? cream : tan, x, 0.7, z - Math.sign(z) * 3.22, 4.4, 0.24, 0.65);
      if (z > 0) continue;
      const h = 3 + Math.abs(Math.sin(j * 73 + k)) * 10;
      const tone = [0x428994, 0xb15e58, 0x318999, 0x9a93cc, 0xe49164, 0x4d678d][(j + 10 + k) % 6];
      block(city, tone, x, h / 2, -35, 4, h, 4);
      block(city, cream, x, h, -35, 4.22, 0.62, 4.3);
      for (let y = 1; y < h - 0.7; y += 1.7)
        for (const a of [-1, 0, 1])
          block(city, night ? 0xffdc83 : glass, x + a * 1.11, y, -32.97, 0.8, 0.74, 0.16);
    }
  }
  for (const d of [-1, 1]) {
    block(city, metal, 47 * d, 0.16, 0, 3.6, 1.35, 60);
    for (let j = -7; j <= 7; j++) {
      block(city, j % 2 ? tan : navy, 45 * d, 0.83, j * 4, 1.02, 0.33, 3.77);
      post(city, navy, 46 * d, 1.35, j * 4, 0.45, 1.38);
      if (j % 3 === 0) ball(city, tan, 46 * d, 2.03, j * 4, 0.56);
    }
    for (let j = 0; j < 4; j++) {
      const x = d * (14 + 8 * j);
      post(city, navy, x, 3, -30, 0.32, 6);
      block(city, red, x, 6, -30, 5.4, 0.47, 1.45);
      rod(city, tan, [x - 2, 6, -30], [x, 9, -30], 0.18);
      rod(city, tan, [x, 9, -30], [x + 2, 6, -30], 0.18);
    }
  }
  // Container stacks, cranes, palm-lined quays and a striped rescue station.
  for (const side of [-1, 1]) {
    for (let j = -4; j <= 4; j++) {
      const z = 6.25 * j,
        x = side * 48;
      if ((j + k) % 3 === 0) {
        post(city, 0xa56a43, x, 2.3, z, 0.32, 4.5);
        for (let leaf = 0; leaf < 7; leaf++) {
          const a = (leaf * TAU) / 7;
          const frond = ball(
            city,
            leaf % 2 ? 0x279870 : 0x86be5c,
            x + Math.sin(a) * 1.17,
            4.56,
            z + Math.cos(a) * 1.17,
            0.68,
            0.42,
            1.78,
          );
          frond.rotation.y = a;
        }
      } else {
        const c = [0xd65938, 0x438198, 0xe0a449, 0xdf7466, 0x396379][(j + 5 + k + (side === 1 ? 1 : 0)) % 5];
        block(city, c, x, 1.74, z, 2.38, 2.01, 5.18);
        for (let i = -3; i <= 3; i++) block(city, c, x, 2.77, z + i * 0.66, 2.26, 0.13, 0.21);
      }
    }
    for (let j = 0; j < 6; j++) {
      const x = side * (13.3 + j * 5.7);
      block(city, 0x586a7a, x, 0.44, 32.3, 5.44, 0.7, 6.65);
      block(city, cream, x, 1, 30, 3.82, 0.1, 0.22);
      if (j % 3 === 1) {
        for (let n = 0; n < 4; n++) {
          const bx = x + Math.sin(n * 5) * 1.35;
          block(city, n % 2 ? 0xae7040 : 0xd0924c, bx, 1.66 + n * 0.13, 31.5 + n * 0.85, 1.8, 1.76, 1.77);
          block(city, tan, bx, 1.7 + n * 0.13, 31.5 + n * 0.85, 0.32, 1.83, 1.86);
        }
      } else if (j % 3 === 0) {
        block(city, cream, x, 1.7, 33, 5.16, 2.56, 4.94);
        for (let a = -2; a <= 2; a++)
          block(city, a % 2 ? cream : k % 2 ? glass : red, x + a, 3.1, 33, 1, 0.43, 5.2);
      } else {
        post(city, metal, x, 2.1, 33, 0.15, 3.9);
        ball(city, night ? 0xffda8d : cream, x, 4, 33, 0.74);
      }
    }
  }
  for (let j = -9; j <= 9; j++) block(city, 0x9a603d, j * 0.86, 0.78, 29, 0.83, 0.7, 4.9);
  for (const x of [-8, 8]) post(city, metal, x, 1.24, 27, 0.55, 2.5);
  bake(city);
}
function sea(scene: T.Scene, night: boolean, k: number) {
  const colors = [0x13a7ab, 0x269fc0, 0x28ad99, 0x4572bf, 0x288eae, 0x208ead];
  const mat = new T.ShaderMaterial({
    uniforms: {
      clock: { value: 0 },
      tint: { value: new T.Color(night ? 0x263776 : colors[k]) },
      foam: { value: new T.Color(night ? 0x748eea : 0x99ffe0) },
    },
    vertexShader: `varying vec2 v;uniform float clock;void main(){v=position.xz;vec3 p=position;p.y+=.105*sin(p.x*1.05+clock)+.064*sin(p.z*2.+clock*2.);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec2 v;uniform float clock;uniform vec3 tint,foam;
void main(){
vec2 p=v+vec2(sin(v.y*.39+clock*.61)+cos(v.x*.25),sin(v.x*.28+v.y*.62+clock*.37)*.55);
float swell=sin(p.x*.23+p.y*.36+clock*.76)+sin(p.x*.47-p.y*.19-clock*.45);
float a=sin(p.x*1.27+clock+sin(p.y*1.4))+sin(p.y*4.6-clock+sin(p.x*.45+clock)*.72);
float f=smoothstep(1.7,2.,a)*smoothstep(-.2,2.,swell)*.72+.072*smoothstep(1.36,1.82,a);
f+=.14*smoothstep(1.,2.,swell)+.03*sin(p.y*1.9+clock);
float edge=max(abs(v.x)/45.,abs(v.y)/28.);
vec3 col=mix(tint*(.74+.21*cos(v.y*.21+v.x*.12+clock*.52)),foam,f+.35*smoothstep(.91,1.,edge)+.13*smoothstep(.98,1.,edge)*a);gl_FragColor=vec4(col,1.);
#include <colorspace_fragment>
}`,
  });
  const ocean = new T.Mesh(new T.PlaneGeometry(134, 91, 132, 90).rotateX(-Math.PI / 2), mat);
  scene.add(ocean);
  return mat.uniforms.clock;
}
function shadow(scene: T.Scene, r: number) {
  const o = new T.Mesh(
    new T.CircleGeometry(r, 32),
    new T.MeshBasicMaterial({ color: 0x052541, transparent: true, opacity: 0.42 }),
  );
  o.rotation.x = -Math.PI / 2;
  scene.add(o);
  return o;
}
function at(o: T.Object3D, p: P, y = 0) {
  o.position.set(p.x, y, p.z);
}
export function build(canvas: HTMLCanvasElement, s: Tow) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' });
  renderer.setSize(1440, 900, false);
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-50, 50, 31.25, -31.25, 0.1, 260);
  camera.position.set(0, 106, 68);
  camera.lookAt(0, 1, 0);
  camera.updateMatrixWorld();
  const bg = new T.Color(s.night ? 0x28204c : 0xffc577);
  scene.background = bg;
  const key = new T.DirectionalLight(s.night ? 0xffdfc5 : 0xfff2d2, 2.2);
  key.position.set(-22, 54, 28);
  const fill = new T.DirectionalLight(0x7fefff, 1.2);
  fill.position.set(12, 13, -19);
  scene.add(key, fill, new T.HemisphereLight(s.night ? 0xffb5de : 0xfff6e1, 0x9fbff9, 1.75));
  const time = sea(scene, s.night, s.k);
  harbour(scene, s.k, s.night);
  const ship = tug(scene, s.rig),
    monsterRig = monster(scene, s.k),
    shell = landmark(scene, s.k);
  const crShade = shadow(scene, 6),
    shipShade = shadow(scene, 3.3),
    cargoShade = shadow(scene, 4.6);
  shipShade.scale.y = 0.57;
  ship.hull.scale.setScalar(1.24);
  shipShade.scale.set(1.24, 0.79, 1);
  ship.crew.forEach((f) => f.scale.setScalar(1.17));
  const haz = group(scene);
  for (const b of s.moorings) {
    post(haz, navy, b.x, 1, b.z, 1.14, 1.9);
    post(haz, tan, b.x, 1.92, b.z, 1.17, 0.69);
    post(haz, red, b.x, 2.55, b.z, 0.37, 0.9);
  }
  bake(haz);
  const loot = Array.from({ length: 8 }, () => {
    const g = group(scene);
    block(g, tan, 0, 0, 0, 1.8, 1.8, 1.8);
    block(g, red, 0, 0.1, 0, 1.91, 1.91, 0.5);
    block(g, cream, 0, 0.1, 0, 0.5, 1.92, 1.92);
    return bake(g);
  });
  const ferries = traffic(s).map(() => {
    const f = group(scene);
    block(f, navy, 0, 0.5, 0, 7, 1.45, 3.1);
    ball(f, navy, 3.35, 0.54, 0, 1.12, 0.73, 1.55);
    block(f, red, 0, 1.23, 0, 6.98, 0.36, 3.21);
    block(f, cream, 0, 1.89, 0, 5.31, 1.36, 2.88);
    block(f, metal, 0, 2.36, 0, 5.49, 0.63, 2.98);
    block(f, cream, 0, 2.81, 0, 5.65, 0.4, 3.04);
    for (const z of [-0.9, 0.9]) post(f, red, -1.39, 3.6, z, 0.4, 1.42);
    return bake(f);
  });
  const v = new T.Vector3();
  function project(p: P, y = 0) {
    v.set(p.x, y, p.z).project(camera);
    return { x: (v.x + 1) * 720, y: (1 - v.y) * 450 };
  }
  function draw(q: Tow) {
    const t = q.t * 0.016667,
      b = q.boat,
      m = q.crab,
      r = monsterRig;
    time.value = t;
    at(ship.hull, b, 0.12 + 0.08 * Math.sin(t * 4));
    ship.hull.rotation.order = 'YXZ';
    ship.hull.rotation.y = -b.a;
    ship.hull.rotation.z = q.boost ? 0.16 : 0.049 * Math.sin(t * 5);
    ship.hull.rotation.x = 0.075 * Math.sin(t * 3);
    ship.crew.forEach((j, i) => {
      j.rotation.z = 0.14 * Math.sin(t * 6 + i);
      j.rotation.y = Math.sin(t * 2 + i) * 0.37 + (i && q.cables.length ? 0.88 : 0);
      j.position.y = 1.15 + 0.1 * Math.abs(Math.sin(t * 7 + i));
    });
    at(shipShade, b, 0.19);
    shipShade.rotation.z = -b.a;
    at(r.root, m, 0.18 + 0.23 * Math.sin(t * 4));
    r.root.rotation.y = -m.a;
    r.legs.forEach((g, j) => {
      g.rotation.x = Math.sin(9 * t + j * 1.9) * 0.27;
      g.rotation.y = 0.31 * Math.sin(t * 7 + j * 2.8);
    });
    r.arms.forEach((g, j) => {
      g.rotation.z = q.phase === 'aim' ? 0.9 : q.phase === 'rush' ? -0.23 : Math.sin(t * 3 + j) * 0.24;
      g.rotation.y = 0.15 * Math.cos(t * 5 + j);
    });
    at(crShade, m, 0.19);
    const detached = q.removed === q.plates;
    at(shell, detached ? q.cargo : m, detached ? 0.54 + 0.18 * Math.sin(t * 5) : 3.8 + 0.22 * Math.sin(t * 4));
    shell.rotation.y = detached ? q.cargo.a : q.phase === 'spin' ? -m.a : Math.sin(t * 0.85) * 0.12;
    shell.rotation.z = Math.sin(t * 3) * 0.044;
    cargoShade.visible = detached;
    at(cargoShade, q.cargo, 0.19);
    loot.forEach((g, i) => {
      g.visible = !!q.boxes[i];
      if (g.visible) {
        at(g, q.boxes[i], 1.04 + 0.3 * Math.cos(t * 4));
        g.rotation.y = t;
      }
    });
    if (q.rush)
      traffic(q).forEach((ship, i) => {
        const f = ferries[i];
        at(f, ship, 0.18 + 0.17 * Math.sin(t * 6 + i));
        f.rotation.y = ship.dir === 1 ? 0 : Math.PI;
      });
    renderer.render(scene, camera);
  }
  function dispose() {
    scene.traverse((o) => {
      if (o instanceof T.Mesh) {
        if (!originals.includes(o.geometry)) o.geometry.dispose();
        o.material.dispose();
      }
    });
    renderer.dispose();
  }
  return { draw, dispose, project };
}
export type Port = ReturnType<typeof build>;
