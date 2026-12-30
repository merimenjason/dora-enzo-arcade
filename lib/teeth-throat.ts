// The Road Has Teeth: the way down her throat, on the last road: a carved, painted gullet that takes its light from the car's own fire,
// rings of teeth to go under, and at the far end the morning, with more teeth round it.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { DS, type Track } from './teeth-road.js';
import { inst, seeded, type Skin } from './teeth-skin.js';
import { dotRow, grain, hash1, paint, pixel, scales } from './teeth-paint.js';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any; // a shader node
const {
    attribute,
    varying,
    vec2,
    vec3,
    float,
    mix,
    smoothstep,
    exp,
    pow,
    sin,
    cos,
    abs,
    max,
    floor,
    mod,
    uniform,
    positionGeometry,
    normalGeometry,
    step: sstep,
  } = TSL as N,
  PI = Math.PI,
  WIDE = 16.7,
  HIGH = 16.2;
export class Throat {
  /** where the road ends */ private uEnd: N = uniform(1e6);
  private wall: THREE.Mesh;
  private teeth: THREE.Mesh;
  constructor(
    S: THREE.Scene,
    private skin: Skin,
  ) {
    const add = (m: THREE.Material, cast: boolean) => {
      const o = new THREE.Mesh(new THREE.BufferGeometry(), m);
      o.frustumCulled = false;
      o.castShadow = cast;
      S.add(o);
      return o;
    };
    this.wall = add(this.wallMat(), false);
    this.teeth = add(this.toothMat(), false);
  }
  /** what lights things in here. s: metres along */
  private fire(s: N) {
    const { uS, uT } = this.skin,
      d = s.sub(uS),
      // the car's own fire goes along with it; a gulp of light runs on ahead; and there is morning at the end
      own = exp(pow(d.sub(9).div(36), 2).negate()),
      gulp = pow(
        sin(s.mul(0.042).sub(uT.mul(6.2)))
          .mul(0.5)
          .add(0.5),
        7,
      ),
      dawn = exp(s.sub(this.uEnd).div(46));
    return vec3(0.17, 0.12, 0.15)
      .add(vec3(0.95, 0.56, 0.3).mul(own))
      .add(vec3(0.62, 0.25, 0.14).mul(gulp))
      .add(vec3(0.75, 0.68, 0.54).mul(dawn));
  }
  private wallMat() {
    const m: N = new THREE.MeshStandardNodeMaterial({ roughness: 0.55, side: THREE.DoubleSide }),
      p = positionGeometry;
    this.skin.onRoad(m, p, normalGeometry);
    const q = varying(vec2(p.x, attribute('aW', 'float'))),
      pw = pixel(q),
      // plates, laid like the roof of a mouth, and two rows of dots by every rib
      L = 6,
      H = 4.4,
      s = scales(vec2(q.y.div(H), q.x.div(L))),
      id = hash1(mod(s.id, 97)),
      far = smoothstep(0.3, 0.75, pw.div(H)),
      band = floor(q.x.div(36)),
      col = mix(
        mix(paint('#a8382f'), paint('#7a2340'), sstep(0.5, id)),
        paint('#c25a3a'),
        sstep(
          0.78,
          hash1(vec2(mod(band, 91), 4))
            .mul(0.5)
            .add(id.mul(0.5)),
        ),
      ),
      g = grain(vec2(q.x.mul(0.05), q.y.mul(0.2))),
      rib = abs(mod(q.x.add(6), 12).sub(6)),
      turn = s.ang.div(PI).add(0.5),
      rim = dotRow(turn.mul(9), s.rho.sub(0.8).mul(3.24), 0.3, pw.div(H).mul(5.6)).mul(sstep(0, s.ly)),
      row = max(
        dotRow(q.y.div(0.9), rib.sub(1.9).div(0.9), 0.32, pw.div(0.9)),
        dotRow(q.y.div(0.6), rib.sub(2.8).div(0.6), 0.27, pw.div(0.6)),
      );
    let c: N = col.mul(s.shade.mul(0.6).add(0.4)).mul(s.rim.mul(far.oneMinus()).mul(0.4).oneMinus()).mul(g.x.mul(0.6).add(0.7));
    c = mix(c, paint('#f0cf9c'), rim.mul(0.85));
    c = mix(c, paint('#f6e6c4'), row);
    m.colorNode = c;
    m.emissiveNode = c.mul(this.fire(q.x));
    return m;
  }
  private toothMat() {
    const m: N = new THREE.MeshStandardNodeMaterial({ roughness: 0.4 }),
      i = attribute('aI', 'vec4'), // along, round (0 is her right, a half turn her left), how long, a number of its own
      p = positionGeometry,
      n = normalGeometry,
      ca = cos(i.y),
      sa = sin(i.y),
      long = i.z,
      fat = long.mul(0.5).add(0.6),
      // each leans back towards you a little
      along = p.x.mul(fat).sub(p.y.mul(p.y).mul(long).mul(0.28)),
      r = float(1).sub(p.y.mul(long).div(HIGH)),
      place = vec3(i.x.add(along), ca.mul(WIDE).mul(r).sub(sa.mul(p.z).mul(fat)), sa.mul(HIGH).mul(r).add(1).add(ca.mul(p.z).mul(fat)));
    this.skin.onRoad(m, place, vec3(n.x, ca.mul(n.y).negate().sub(sa.mul(n.z)), sa.mul(n.y).negate().add(ca.mul(n.z))));
    const h = varying(p.y),
      g = grain(varying(vec2(p.y.mul(0.35).add(i.w), p.x.add(p.z).mul(0.4).add(i.w.mul(3))))),
      c = mix(paint('#8a4a33'), paint('#f3e4c3'), smoothstep(0.02, 0.16, h.add(g.y.sub(0.5).mul(0.12)))).mul(g.x.mul(0.45).add(0.72));
    m.colorNode = c;
    m.emissiveNode = c.mul(varying(this.fire(i.x))).mul(0.9);
    return m;
  }
  lay(t: Track) {
    const from = t.tags.throat ? t.tags.throat[0] + 10 : -900,
      to = t.tags.throat ? t.len - 5 : -880,
      M = 25,
      rows = Math.max(2, Math.ceil((to - from) / DS) + 1),
      pos = new Float32Array(rows * M * 3),
      nor = new Float32Array(rows * M * 3),
      wide = new Float32Array(rows * M),
      idx: number[] = [],
      swap = (o: THREE.Mesh, g: THREE.BufferGeometry) => {
        o.geometry.dispose();
        o.geometry = g;
      };
    this.uEnd.value = t.tags.throat ? t.len : 1e6;
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < M; j++) {
        // from under one kerb, up over, to under the other
        const a = -0.2 + ((PI + 0.4) * j) / (M - 1),
          k = i * M + j;
        pos.set([Math.min(to, from + i * DS), Math.cos(a) * WIDE, 1 + Math.sin(a) * HIGH], k * 3);
        nor.set([0, -Math.cos(a), -Math.sin(a)], k * 3);
        wide[k] = (a - PI / 2) * 16.5;
        if (i && j) idx.push(k - M - 1, k - M, k, k - M - 1, k, k - 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('aW', new THREE.BufferAttribute(wide, 1));
    g.setIndex(idx);
    swap(this.wall, g);
    const a: number[] = [],
      rnd = seeded(31),
      ring = (s: number, n: number, long: number) => {
        for (let i = 0; i < n; i++) {
          const u = (i + 0.5) / n;
          // short by the kerbs, long over the road, and never one like the next
          a.push(
            s + (rnd() - 0.5) * 2,
            0.24 + (PI - 0.48) * u,
            long * (0.62 + 0.38 * Math.sin(u * PI)) * (i % 2 ? 0.72 : 1) * (0.9 + rnd() * 0.2),
            rnd(),
          );
        }
      };
    if (t.tags.throat) {
      ring(from + 1, 13, 5.4);
      for (let s = from + 72; s < to - 50; s += 72) ring(s, 9, 4.4);
      ring(to - 26, 11, 4.6);
      ring(to - 2, 13, 6.4);
    } else a.push(-900, 0, 0.01, 0);
    const tooth = new THREE.ConeGeometry(0.42, 1, 9, 5).translate(0, 0.5, 0),
      q = tooth.attributes.position;
    // rounder than a cone: a tooth somebody has cut with a knife
    for (let i = 0; i < q.count; i++) {
      const y = q.getY(i),
        k = Math.sqrt(Math.max(0, 1 - y)) / Math.max(0.05, 1 - y);
      if (y < 0.99) q.setXYZ(i, q.getX(i) * k, y, q.getZ(i) * k);
    }
    tooth.computeVertexNormals();
    swap(this.teeth, inst(tooth, a.length / 4, [['aI', new Float32Array(a), 4]]));
  }
  show(on: boolean) {
    this.wall.visible = this.teeth.visible = on;
  }
}
