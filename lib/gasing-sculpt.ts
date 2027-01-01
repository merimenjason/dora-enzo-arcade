// A batch is one moving part, regardless of how many painted details it carries.
// Bake the local transforms and per-vertex colours once at the workbench.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const TURN = Math.PI * 2;
export type Point = [number, number, number];
type Paint = THREE.ColorRepresentation;
const upright: Point = [0, 0, 0];

export class Sculpture {
  private pieces: THREE.BufferGeometry[] = [];

  add(shape: THREE.BufferGeometry, color: Paint, [x, y, z]: Point, rotation: Point = upright) {
    shape.rotateX(rotation[0]).rotateY(rotation[1]).rotateZ(rotation[2]).translate(x, y, z);
    if (!shape.hasAttribute('color')) {
      const paint = new THREE.Color(color);
      const data = new THREE.BufferAttribute(new Float32Array(shape.getAttribute('position').count * 3), 3);
      for (let i = 0; i < data.count; i++) data.setXYZ(i, paint.r, paint.g, paint.b);
      shape.setAttribute('color', data);
    }
    // Keep shared vertices on lathes and spheres. Three's octahedron is
    // non-indexed, so give only that primitive a sequential index.
    if (!shape.index) shape.setIndex(Array.from({ length: shape.getAttribute('position').count }, (_, i) => i));
    this.pieces.push(shape);
  }

  oval(c: Paint, p: Point, [w, h, d]: Point, tilt: Point = upright, n = 12) {
    this.add(new THREE.SphereGeometry(1, n, Math.max(6, Math.ceil(n * 0.66))).scale(w, h, d), c, p, tilt);
  }
  box(c: Paint, p: Point, size: Point, tilt: Point = upright) {
    this.add(new THREE.BoxGeometry(...size), c, p, tilt);
  }
  drum(c: Paint, p: Point, r: number, h: number, base = r, n = 16, tilt: Point = upright) {
    this.add(new THREE.CylinderGeometry(r, base, h, n), c, p, tilt);
  }
  turn(c: Paint, p: Point, profile: [number, number][], n = 28) {
    this.add(
      new THREE.LatheGeometry(
        profile.map(([r, y]) => new THREE.Vector2(r, y)),
        n
      ),
      c,
      p
    );
  }
  ring(c: Paint, p: Point, r: number, t: number, tilt: Point = [Math.PI / 2, 0, 0], n = 24, arc = TURN) {
    this.add(new THREE.TorusGeometry(r, t, 6, n, arc), c, p, tilt);
  }
  cord(c: Paint, coords: Point[], r: number, n = 10) {
    this.add(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coords.map((p) => new THREE.Vector3(...p))), n, r, 6),
      c,
      upright
    );
  }
  mount(parent: THREE.Object3D, metalness = 0.06, roughness = 0.56, shadow = false) {
    const geometry = mergeGeometries(this.pieces);
    this.pieces.length = 0;
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({ vertexColors: true, metalness, roughness })
    );
    mesh.castShadow = shadow;
    mesh.receiveShadow = shadow;
    parent.add(mesh);
    return mesh;
  }
}
