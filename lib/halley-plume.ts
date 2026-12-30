// Halley's Backhand: a chinchilla's tail. One plump brush of heavy locks (sculpted by art/halley/plume.py) on a chain of joints that
// follows whatever its owner does, a little late.
import * as T from 'three/webgpu';
import { skin } from './halley-figures.js';
import { Doll, model } from './halley-model.js';

export interface Plume {
  root: T.Group;
  j: T.Bone[];
}
export function plume(fur: string, tip: string, burn: boolean): Plume {
  const m = model('plume')!,
    g = m.geo.clone(),
    mat = skin('#ffffff', { char: burn }),
    a = new T.Color(fur),
    b = new T.Color(tip),
    uv = g.attributes.uv,
    c = new Float32Array(uv.count * 3),
    q = new T.Color();
  for (let i = 0; i < uv.count; i++) {
    const s = Math.max(0, Math.min(1, (uv.getY(i) - 0.3) / 0.45));
    q.copy(a)
      .lerp(b, s * s * (3 - 2 * s))
      // darker down between the locks
      .multiplyScalar(0.62 + 0.4 * Math.min(1, uv.getX(i) * 1.12));
    c.set([q.r, q.g, q.b], i * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(c, 3));
  mat.vertexColors = true;
  const d = new Doll({ ...m, geo: g }, mat),
    j = m.bones.map((e) => d.j[e.name].bone);
  for (const e of j) e.rotation.order = 'YXZ';
  return { root: d.frame, j };
}
