// A Nice Quiet Hill: the country he walks through. It goes past and he stays: sky, fields, trees, small houses, clouds, the sea.
import * as T from 'three/webgpu';
import {
  abs, atan, attribute, cameraPosition, cos, dot, float, floor, fract, length, max, mix as mixT, mx_noise_float, normalize, positionGeometry, positionWorld, sin,
  smoothstep, uniform, vec2, vec3, vertexColor,
} from 'three/tsl';
import { GOLDV, PI, at, ball, box, clay, cyl, dice, join, part, uT } from './hill-kit.js';
import { small } from './hill-tree.js';
import { NOW, SKY } from './hill-sky.js';

/** metres a second, and how high the ground lies before he gets up and after: seen from the crown */
export const SPEED = 9,
  HILL = -3.8,
  STAND = -43;
/** the camera looks from this side */
export const AZ = (-21 * PI) / 180;
export const U = {
  /** how far he has gone */ go: uniform(0),
  ground: uniform(HILL),
  sea: uniform(-90),
  /** 0 while he is a hill, 1 when he stands */ up: uniform(0),
  gust: uniform(0),
  moon: uniform(0),
  /** how quickly the country falls away: so that from up here one sees its rim, and the sky over it */ bend: uniform(2.9e-4),
  /** 1 in the pepper wood: everything that hangs there is ripe */ red: uniform(0),
  /** 1 when everything lies under snow */ snow: uniform(0),
  /** nothing grows this near to him */ room: uniform(13.5),
  haze: SKY.low,
  top: SKY.top,
};
type N = ReturnType<typeof float>;
export const aI = () => attribute('aI', 'vec4') as unknown as { x: N; y: N; z: N; w: N };
const white = vec3(0.93, 0.94, 1);
/** a colour of the day */
export const hue = (k: keyof typeof NOW) => vec3(NOW[k] as never);
/** trees take their colours from the day (see hill-tree). n: every one a little different, third: what hangs there */
/** what would stand in front of the eye makes itself small */
export const clear = (x: N, z: N, a: number, b: number) => smoothstep(a, b, length(vec2(x, z).sub(cameraPosition.xz)));
export const dyed = (n: N | ReturnType<typeof uniform>, third = mixT(hue('leaf'), vec3(0.86, 0.02, 0.01), U.red)) => {
  const c = vertexColor().rgb,
    rib = smoothstep(0.75, 0.3, c.y),
    leaf = smoothstep(0.1, 0.2, c.y).mul(smoothstep(0.5, 0.2, c.x.add(c.z)));
  return hue('stem').mul(smoothstep(0.5, 0.6, c.x)).add(mixT(mixT(hue('leaf'), hue('leaf2'), (n as N).mul(0.4)), hue('leaf2').mul(1.12), rib).mul(leaf)).add(third.mul(smoothstep(0.5, 0.6, c.z)));
};
/** how far the ground has fallen at a place */
export const fall = (x: unknown, z: unknown) => (x as N).mul(x as N).add((z as N).mul(z as N)).mul(U.bend);
export const wrap = (z: N, w: number) => {
  const q = z.sub(U.go);
  return q.sub(floor(q.div(w).add(0.5)).mul(w)) as unknown as N;
};
export function many(geo: T.BufferGeometry, a: number[]) {
  const q = new T.InstancedBufferGeometry();
  for (const k in geo.attributes) q.setAttribute(k, geo.attributes[k]);
  if (geo.index) q.setIndex(geo.index);
  q.instanceCount = a.length / 4;
  q.setAttribute('aI', new T.InstancedBufferAttribute(new Float32Array(a), 4));
  return q;
}
/** a round of ground, finer where one stands */
function rim() {
  const g = new T.RingGeometry(0.01, 1, 72, 40).rotateX(-PI / 2),
    q = g.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const r = Math.hypot(q.getX(i), q.getZ(i)),
      k = (2100 * r ** 2.2) / Math.max(r, 1e-6);
    q.setXYZ(i, q.getX(i) * k, 0, q.getZ(i) * k);
  }
  return g;
}
export function makeWorld(S: T.Scene) {
  const rnd = dice(7),
    add = (geo: T.BufferGeometry, m: T.Material, cast = false) => {
      const o = new T.Mesh(geo, m);
      o.frustumCulled = false;
      o.castShadow = cast;
      o.receiveShadow = true;
      S.add(o);
      return o;
    };
  // the sky, with a moon at night
  const skyM = new T.MeshBasicNodeMaterial({ side: T.BackSide, depthWrite: false, fog: false }),
    d = normalize(positionGeometry),
    moon = smoothstep(0.9985, 0.9988, dot(d, normalize(vec3(0.42, 0.12, -0.9))));
  skyM.colorNode = mixT(vec3(U.haze as never), vec3(U.top as never), smoothstep(-0.02, 0.45, d.y)).add(moon.mul(U.moon).mul(1.5));
  const sky = add(new T.SphereGeometry(2400, 32, 20), skyM);
  sky.receiveShadow = false;
  sky.renderOrder = -10;
  // the ground: fields and a road; a soft shadow where the large one stands
  {
    const m = new T.MeshStandardNodeMaterial({ roughness: 1 }),
      p = positionWorld,
      q = vec2(p.x, p.z.add(U.go)),
      n1 = mx_noise_float(q.mul(0.021)),
      n2 = mx_noise_float(q.mul(0.13)),
      sh = length(vec2(p.x.sub(20), p.z.add(5)).div(vec2(30, 17))),
      blob = float(1).sub(smoothstep(0.55, 1.05, sh).oneMinus().mul(U.up).mul(0.45));
    // fields with a sure edge, and a road with a brown line on both sides, as wide as it can be seen from up here
    const patch = smoothstep(0.03, 0.045, n1).mul(0.85).add(smoothstep(0.24, 0.255, n1).mul(-0.5)),
      off = abs(p.x.sub(24).add(sin(p.z.add(U.go).mul(0.03)).mul(8))),
      off2 = abs(p.x.add(58).add(sin(p.z.add(U.go).mul(0.019)).mul(21))),
      // and paths that wander wherever they like
      n3 = abs(mx_noise_float(q.mul(0.0125).add(vec2(7.3, 1.1)))),
      r1 = max(max(smoothstep(2.6, 2.3, off), smoothstep(2.2, 1.9, off2)), smoothstep(0.022, 0.019, n3)),
      r0 = max(max(smoothstep(3.1, 2.8, off), smoothstep(2.7, 2.4, off2)), smoothstep(0.029, 0.026, n3)),
      soft = float(1).sub(smoothstep(90, 330, length(p.xz)));
    let c = mixT(hue('grass'), hue('field'), patch.mul(mixT(float(0.6), float(1), soft)));
    // tufts and small flowers, only near by
    const cell = floor(q.div(3.4)),
      luck = fract(sin(dot(cell, vec2(12.99, 78.23))).mul(43758.5)),
      in1 = fract(q.div(3.4)).sub(0.5).sub(vec2(luck.sub(0.5), fract(luck.mul(7.3)).sub(0.5)).mul(0.5)),
      close = float(1).sub(smoothstep(60, 130, length(p.xz))).mul(float(1).sub(U.snow)),
      rr = length(in1).mul(float(1).add(cos(atan(in1.y, in1.x).mul(5)).mul(0.16)));
    c = mixT(c, mixT(hue('leaf2'), hue('field').mul(0.8), smoothstep(0.5, 0.52, luck)), smoothstep(0.3, 0.27, length(in1.mul(vec2(1, 1.8)))).mul(smoothstep(0.3, 0.31, luck)).mul(close).mul(0.55));
    c = mixT(c, vec3(1, 0.95, 0.84), smoothstep(0.17, 0.15, rr).mul(smoothstep(0.8, 0.81, luck)).mul(close));
    c = mixT(c, vec3(1, 0.62, 0.05), smoothstep(0.065, 0.05, length(in1)).mul(smoothstep(0.8, 0.81, luck)).mul(close));
    c = mixT(c, hue('stem').mul(0.6), r0.mul(soft).mul(0.8));
    c = mixT(c, hue('road'), r1);
    m.colorNode = c.mul(n2.mul(0.05).add(1)).mul(blob);
    const g = rim();
    m.positionNode = vec3(positionGeometry.x, U.ground.sub(fall(positionGeometry.x, positionGeometry.z)), positionGeometry.z);
    add(g, m);
  }
  // trees; what is close to him lies under his feet
  {
    const g = small(),
      a: number[] = [];
    for (let i = 0; i < 2600; i++) {
      const x = (rnd() - 0.5) * 620,
        c = Math.sin(x * 0.031 + 2) + Math.sin(i * 0.013) * 0.7;
      if (c < -0.2 && i % 3) continue;
      a.push(x, rnd() * 620 + Math.sin(i) * 9, 1.15 + rnd() * 1.3, rnd());
    }
    const m = clay({ side: T.DoubleSide }),
      i = aI(),
      z = wrap(i.y, 620),
      r = length(vec2(i.x, z)),
      // none stands before his face, on the side from which one looks
      k = i.z.mul(smoothstep(U.room, U.room.add(1), r)).mul(smoothstep(15, 16.5, length(vec2(i.x.add(5), z.sub(17))))).mul(clear(i.x as N, z as N, 7, 12)),
      ps = positionGeometry.mul(k),
      gust = U.gust.mul(smoothstep(150, 10, r)).mul(smoothstep(-6, 8, z));
    m.positionNode = vec3(ps.x.add(i.x), ps.y.mul(float(1).sub(gust.mul(0.6))).add(U.ground).sub(fall(i.x, z)), ps.z.add(z).add(ps.y.mul(gust).mul(1.6)));
    m.colorNode = mixT(dyed(i.w as N), white, U.snow.mul(smoothstep(1.55, 1.9, positionGeometry.y)));
    add(many(g, a), m, true);
  }
  // villages
  {
    const g = join([part(box(2, 1.6, 2.6), '#fff0d2', at(0, 0.8, 0)), part(cyl(0, 1.9, 1.3, 4), '#d9261a', at(0, 2.2, 0, 1, 1, 1.25, 0, PI / 4)), part(box(0.4, 0.5, 2.7), '#6b3413', at(0.3, 0.9, 0), 1)]),
      b: number[] = [];
    for (let v = 0; v < 9; v++) {
      const cx = (v % 2 ? 1 : -1) * (40 + rnd() * 90),
        cz = v * 69;
      for (let j = 0; j < 14; j++) b.push(cx + (rnd() - 0.5) * 32, cz + (rnd() - 0.5) * 32, 0.9 + rnd() * 0.5, rnd());
    }
    const m = clay(),
      i = aI(),
      p = positionGeometry;
    m.positionNode = vec3(p.x.mul(i.z).add(i.x), p.y.mul(i.z).add(U.ground).sub(fall(i.x, wrap(i.y, 620))), p.z.mul(i.z).add(wrap(i.y, 620)));
    // three colours of roof
    const roof = mixT(mixT(vec3(0.7, 0.03, 0.02), vec3(0.93, 0.42, 0.03), smoothstep(0.33, 0.34, i.w)), vec3(0.02, 0.14, 0.55), smoothstep(0.66, 0.67, i.w));
    m.colorNode = mixT(mixT(m.colorNode as never, roof, smoothstep(1.52, 1.56, p.y)), white, U.snow.mul(smoothstep(1.5, 1.7, p.y)));
    add(many(g, b), m, true);
  }
  // hills, none of which will ever get up
  {
    const g = part(new T.SphereGeometry(1, 22, 9, 0, PI * 2, 0, PI / 2), '#7f888a'),
      h: number[] = [];
    for (let j = 0; j < 70; j++) {
      const s = j % 2 ? 1 : -1,
        r = 14 + rnd() * 40;
      h.push(s * (70 + r + rnd() * 380), j * 20 + rnd() * 20, r, 0.35 + rnd() * 0.4);
    }
    const m = clay(),
      i = aI(),
      p = positionGeometry;
    m.positionNode = vec3(p.x.mul(i.z).add(i.x), p.y.mul(i.z).mul(i.w).add(U.ground).sub(fall(i.x, wrap(i.y, 1400))), p.z.mul(i.z).add(wrap(i.y, 1400)));
    // a lighter cap with a waving edge
    m.colorNode = mixT(hue('hill'), hue('leaf2'), smoothstep(0.62, 0.66, p.y.add(sin(p.x.mul(9)).mul(0.05)).add(sin(p.z.mul(7)).mul(0.05))).mul(0.75));
    add(many(g, h), m);
  }
  // the sea: swells roll in from ahead, white where they meet him
  const seaM = new T.MeshStandardNodeMaterial({ roughness: 0.3 }),
    sea = (() => {
      const g = new T.PlaneGeometry(900, 900, 180, 180).rotateX(-PI / 2),
        p = positionGeometry,
        zz = p.z.add(U.go.mul(0.55)),
        h = sin(zz.mul(0.11).add(uT.mul(0.9))).mul(0.55).add(sin(p.x.mul(0.17).add(zz.mul(0.07)).sub(uT.mul(1.3))).mul(0.3)),
        r = length(p.xz);
      seaM.positionNode = vec3(p.x, h.mul(smoothstep(420, 60, r)).add(U.sea).sub(fall(p.x, p.z)), p.z);
      const n = mx_noise_float(vec2(p.x, zz).mul(0.34)),
        n2 = mx_noise_float(vec2(p.x.mul(0.5), zz).mul(0.09).add(uT.mul(0.05))),
        foam = smoothstep(17, 12.5, length(vec2(p.x, p.z.sub(1))).add(n.mul(3)).add(sin(uT.mul(2.2)).mul(0.5)))
          .add(smoothstep(0.42, 0.55, n2.add(n.mul(0.3))).mul(0.45))
          .add(smoothstep(4, 0, abs(abs(p.x).sub(9).sub(p.z.mul(-0.22))).add(n.mul(4))).mul(smoothstep(0, -20, p.z)).mul(smoothstep(-130, -20, p.z)).mul(0.7));
      // long lighter bands, and foam with an edge one could cut out
      seaM.colorNode = mixT(hue('sea').mul(smoothstep(0.1, 0.16, h).mul(0.35).add(0.85)), vec3(0.97, 0.95, 0.9), smoothstep(0.35, 0.5, foam));
      return add(g, seaM);
    })();
  // clouds at the height of his shoulders: they give the height away
  const cloudM = new T.MeshStandardNodeMaterial({ roughness: 1 }),
    clouds = (() => {
      const a: number[] = [];
      for (let i = 0; i < 26; i++) {
        const cx = (i % 2 ? 1 : -1) * (46 + rnd() * 220),
          cz = i * 24,
          cy = -27 + rnd() * 20;
        for (let j = 0; j < 7; j++) a.push(cx + (rnd() - 0.5) * 30, cz + (rnd() - 0.5) * 16, 3 + rnd() * 4.6, cy + rnd() * 3);
      }
      const i = aI(),
        p = positionGeometry;
      cloudM.positionNode = vec3(p.x.mul(i.z).add(i.x), p.y.mul(i.z).mul(0.55).add(i.w).add(U.ground.add(43)).sub(fall(i.x, wrap(i.y.add(uT.mul(1.5)) as never, 624))), p.z.mul(i.z).add(wrap(i.y.add(uT.mul(1.5)) as never, 624)));
      cloudM.colorNode = hue('cloud');
      cloudM.emissiveNode = hue('cloud').mul(0.22);
      return add(many(part(ball(1, 12), '#ffffff'), a), cloudM);
    })();
  void GOLDV;
  return { sky, sea, clouds };
}
