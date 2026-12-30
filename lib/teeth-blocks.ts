// The Road Has Teeth: plain coloured blocks, for what is only ever seen far away.
import * as THREE from 'three/webgpu';
import type { Geo } from './teeth-wood.js';

export function part(geo: Geo, col: string, m?: THREE.Matrix4): Geo {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (m) g.applyMatrix4(m);
  g.deleteAttribute('uv');
  const n = g.attributes.position.count,
    c = new Float32Array(n * 3),
    k = new THREE.Color(col);
  for (let i = 0; i < n; i++) c.set([k.r, k.g, k.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
