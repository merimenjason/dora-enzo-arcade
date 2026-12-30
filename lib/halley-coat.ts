// Halley's Backhand: what the sculpted bodies wear. Their paint is a picture; over it goes the clay of this moon: raw and dusty until
// the last blow, then glossy, with the crackle. The eyes, the lids and the mouth are drawn on the sculpted eyeballs and lips
// themselves, so they always sit exactly where they belong and look wherever they like.
import * as T from 'three/webgpu';
import {
  abs,
  dot,
  float,
  length,
  materialColor,
  max,
  min,
  mix,
  mx_noise_float,
  normalGeometry,
  positionGeometry,
  pow,
  select,
  sin,
  smoothstep,
  sRGBTransferEOTF,
  texture,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import { K, dress } from './halley-clay.js';
import {
  edge,
  uChar,
  uLit,
  uRim,
  type Kiln,
  type N,
} from './halley-figures.js';
import type { Model } from './halley-model.js';

/** how somebody's eyes and mouth are made */
export interface Look {
  /** the ball at its rim, the ball further in, the pupil */ eye: [
    string,
    string,
    string,
  ];
  /** how light the raw clay is; and how much of its own light he has, against the dark behind him */ tone?: number;
  light?: number;
  /** a ring of colour round the pupil: how much larger */ iris?: [
    string,
    number,
  ];
  /** how large the ball is, against the hole it shows in; the pupil, across and high */ ball: number;
  pupil: [number, number];
  /** the lid, and the line along it */ lid: [string, string];
  /** the middle, half as wide, where the lips meet there, how they curve (u², u⁴), how far it can open */ mouth: [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  /** two front teeth: how large */ teeth?: number;
  /** the pupils of eyes that sit at the sides of the head: how far to the front, and up */ gaze?: [
    number,
    number,
  ];
  /** shut, the eye is as it was painted */ own?: boolean;
}
/** what the face does now */
export interface Face {
  mat: T.MeshStandardNodeMaterial;
  /** where the eyes look, -1 to 1 */ look: T.Vector2;
  /** 1 as made; small when frightened */ wide: { value: number };
  /** each 0 open to 1 shut; how much the cheeks push up; and the slant of the lid, + for angry */ lids: T.Vector4;
  dizzy: { value: number };
  /** how far it has turned */ spin: { value: number };
  open: { value: number };
  /** the corners: + smiling, - down */ smile: { value: number };
}
const lin = (c: string) => uniform(new T.Color(c));
export function coat(
  m: Model,
  o: {
    look: Look;
    kiln?: Kiln;
    /** blast soot shows on her */ char?: boolean;
    /** how large the figure is in the game: the marks of the clay go by it */ size: number;
    /** how much of the paint shows before it is fired */ show?: number;
  },
): Face {
  const L = o.look,
    mat = new T.MeshStandardNodeMaterial({ roughness: 0.7 }),
    pic: N = texture(m.skin!),
    // whoever stands in the dark is darkened by this
    paint: N = (sRGBTransferEOTF(pic.rgb) as N).mul(materialColor),
    skinned: N = pic.a,
    p: N = positionGeometry,
    u = {
      look: uniform(new T.Vector2()),
      wide: uniform(1),
      lids: uniform(new T.Vector4()),
      dizzy: uniform(0),
      spin: uniform(0),
      open: uniform(0),
      smile: uniform(0),
    },
    g = u as unknown as Record<string, N>;
  let glow: N = vec3(0.85, 0.94, 1.1).mul(edge).mul(uRim);
  if (o.kiln) {
    const { fire, wash, washC } = o.kiln,
      lum: N = dot(paint, vec3(0.3, 0.59, 0.11)),
      // before it is fired the clay keeps the painting's light and dark, and a breath of its colours
      raw: N = mix(vec3(lum), paint, float(o.show ?? 0.4))
        .mul(mix(vec3(1), K.body as N, 0.45))
        // the darkest paint is lifted most: raw clay is dusty, and all nine must read as well as each other
        .mul(pow(max(lum, 0.004), -0.35).mul(uniform(L.tone ?? 1)))
        .add(vec3(0.03, 0.022, 0.016)),
      // a habit he has borrowed shows as a wash of its owner's glaze
      // out of the kiln the colours are deeper and brighter than they were painted
      own: N = mix(
        (washC as N).mul(lum.mul(1.5).add(0.25)),
        max(mix(vec3(lum), paint, 1.32), 0).mul(1.28),
        smoothstep(0, 0.05, fire as N),
      );
    glow = glow
      .add(paint.mul(uLit))
      .add(mix(raw, own, fire as N).mul(uniform(L.light ?? 0.08)));
    dress(mat, {
      raw,
      fired: (fire as N).max(wash),
      thick: float(0.5),
      craze: fire,
      deep: own.mul(own).mul(0.22).add(own.mul(0.78)),
      thin: own.mul(1.02).add(0.07),
      crack: mix(
        own.mul(0.3),
        vec3(0.95, 0.55, 0.1),
        uniform(o.kiln.gold ? 1 : 0) as N,
      ),
      size: 0.33 * o.size,
      dent: 0.26,
      gloss: 0.8,
      glow,
    });
  } else {
    glow = glow.add(paint.mul(o.char ? 0.13 : 0.1));
    dress(mat, {
      raw: paint,
      fired: float(1),
      thick: float(0.5),
      craze: float(0),
      deep: paint.mul(vec3(0.9, 0.9, 0.93)),
      thin: paint.mul(1.04),
      size: 0.3 * o.size,
      dent: 0.16,
      gloss: 0.45,
      glow,
    });
  }
  let col = mat.colorNode as N,
    rough = mat.roughnessNode as N,
    own = mat.emissiveNode as N;
  if (o.char) {
    // blast soot is a smoky glaze: brown and blue-black, in patches that shrink, and it takes the light out of her
    const smoke: N = mx_noise_float(p.mul(1.7 * o.size).add(3.3))
        .add(mx_noise_float(p.mul(4.1 * o.size)).mul(0.35))
        .mul(0.55)
        .add(0.5),
      soot: N = smoothstep(0, 0.34, (uChar as N).mul(0.78).sub(smoke)).toVar();
    col = mix(
      col,
      mix(vec3(0.045, 0.03, 0.026), vec3(0.05, 0.075, 0.13), smoke),
      soot.mul(0.9),
    );
    own = own.mul(float(1).sub(soot.mul(0.75)));
  }
  // ---- the eyes ----
  const four = (e: number[]) =>
      uniform(new T.Vector4(e[0], e[1], e[2], e[3])) as N,
    E = m.eyes.map((e) => four(e)),
    // how deep it lies, the way it is turned (cos, sin), how far its outer corner goes up
    F = m.eyes.map((e) => four([e[4], Math.cos(e[5]), Math.sin(e[5]), e[6]]));
  if (E.length > 1) {
    const mid = (m.eyes[0][0] + m.eyes[1][0]) / 2,
      left: N = p.x.greaterThan(uniform(mid)),
      e: N = select(left, E[0], E[1]),
      s: N = select(left, float(1), float(-1)),
      f: N = select(left, F[0], F[1]),
      R: N = e.z.mul(uniform(L.ball)),
      // across the eye, on its own plane
      wide: N = p.x.sub(e.x).mul(f.y).sub(p.z.sub(f.x).mul(f.z)),
      high: N = p.y.sub(e.y).sub(wide.mul(s).mul(f.w)),
      deep: N = p.x.sub(e.x).mul(f.z).add(p.z.sub(f.x).mul(f.y)),
      q: N = vec2(wide, high).div(R).toVar(),
      gaze: N = uniform(new T.Vector2(...(L.gaze ?? [0, 0]))),
      to: N = q
        .sub(vec2(gaze.x.mul(s).negate(), gaze.y))
        .sub(g.look.mul(vec2(0.34, 0.26))),
      r: N = length(to),
      hole: N = uniform(new T.Vector2(...L.pupil)),
      pup: N = length(to.div(hole.mul(g.wide))),
      ball: N = mix(
        lin(L.eye[1]) as N,
        lin(L.eye[0]) as N,
        // wide pupils when she is sad: the red draws back into the dark, or the eyes look sore
        max(smoothstep(0.35, 1.05, r), smoothstep(1.12, 1.4, g.wide).mul(0.86)),
      )
        // the lashes throw a shade over the top, and light gathers low down
        .mul(float(1).sub(smoothstep(1.12, 1.4, g.wide).mul(0.62)))
        .mul(
          smoothstep(1.15, -0.2, q.y.add(r.mul(0.1)))
            .mul(0.75)
            .add(0.4),
        ),
      iris: N = mix(
        ball,
        (lin(L.iris?.[0] ?? '#000') as N).mul(
          // dark at its rim, light low down
          smoothstep(1.05, 0.7, pup.div(uniform(L.iris?.[1] ?? 0.001)))
            .mul(0.5)
            .add(0.62)
            .sub(q.y.mul(0.35)),
        ),
        smoothstep(1.08, 0.94, pup.div(uniform(L.iris?.[1] ?? 0.001))),
      ),
      seen: N = mix(iris, lin(L.eye[2]) as N, smoothstep(1.12, 0.88, pup)),
      // round and round, when the stars come out
      turn: N = sin(
        (q.y as N).atan(q.x).add(length(q).mul(9)).sub(g.spin.mul(s)),
      ),
      swirl: N = mix(
        lin(L.eye[2]) as N,
        vec3(0.92, 0.9, 0.86),
        smoothstep(-0.15, 0.15, turn),
      ),
      spark: N = max(
        smoothstep(0.23, 0.17, length(q.sub(vec2(-0.3, 0.33)))),
        smoothstep(0.11, 0.07, length(q.sub(vec2(0.3, -0.3)))).mul(0.7),
      ).mul(float(1).sub(g.dizzy)),
      eye: N = mix(seen, swirl, g.dizzy).add(spark),
      // the lids: across from the nose outwards, and up
      a: N = wide.div(e.z).mul(s),
      b: N = high.div(e.w),
      shut: N = select(left, g.lids.x, g.lids.y),
      top: N = float(1.3)
        .sub(shut.mul(2.35))
        .add(g.lids.w.mul(a).mul(0.55))
        .sub(a.mul(a).mul(0.18)),
      low: N = float(-1.35)
        .add(g.lids.z.mul(2.1))
        .add(float(1).sub(a.mul(a)).mul(0.35).mul(g.lids.z)),
      lid: N = max(
        smoothstep(top.sub(0.07), top.add(0.07), b),
        smoothstep(low.add(0.07), low.sub(0.07), b),
      ),
      line: N = max(
        smoothstep(0.26, 0.1, abs(b.sub(top))).mul(
          smoothstep(0.03, 0.12, shut),
        ),
        smoothstep(0.24, 0.1, abs(b.sub(low))).mul(
          smoothstep(0.03, 0.12, g.lids.z),
        ),
      ),
      over: N = mix(
        mix(
          (lin(L.lid[0]) as N).mul(b.mul(0.1).add(0.92)),
          lin(L.lid[1]) as N,
          line,
        ),
        col,
        uniform(L.own ? 1 : 0),
      ),
      face: N = mix(eye, over, lid),
      on: N = float(1)
        .sub(skinned)
        .mul(smoothstep(0, 0.02, p.z))
        // an oval that is drawn, not cut out
        .max(
          smoothstep(1.04, 0.96, length(vec2(a, b)))
            .mul(smoothstep(0.075, 0.06, abs(deep)))
            .mul(uniform(m.eyes[0][7])),
        )
        .toVar();
    col = mix(col, face, on);
    rough = mix(rough, mix(float(0.12), float(0.6), lid), on);
    own = mix(own, mix(eye.mul(0.28), face.mul(0.2), lid), on);
  }
  // ---- the mouth ----
  if (L.mouth[1]) {
    const M = uniform(
        new T.Vector4(...(L.mouth.slice(0, 4) as T.Vector4Tuple)),
      ) as N,
      M2 = uniform(new T.Vector2(L.mouth[4], L.mouth[5])) as N,
      // a sad mouth is small and turns down
      down0: N = min(g.smile, 0),
      x: N = p.x.sub(M.x).div(M.y.mul(down0.mul(0.38).add(1))),
      xx: N = x.mul(x),
      lip: N = M.z
        .add(
          xx.mul(
            M.w.add(
              g.smile
                .mul(0.03)
                .add(down0.mul(0.055))
                // a small mouth bends less
                .mul(min(1, M.y.mul(10))),
            ),
          ),
        )
        .add(xx.mul(xx).mul(M2.x)),
      deep: N = g.open.mul(M2.y).mul(pow(max(float(1).sub(xx), 0), 0.55)),
      d: N = lip.sub(p.y),
      soft = 0.0035,
      in1: N = smoothstep(-soft, soft, d)
        .mul(smoothstep(soft, -soft, d.sub(deep)))
        .mul(smoothstep(0.004, 0.012, deep))
        .mul(smoothstep(0, 0.2, normalGeometry.z))
        .mul(smoothstep(0.1, 0.12, p.z))
        .toVar(),
      down: N = d.div(max(deep, 0.001)),
      tongue: N = smoothstep(0.5, 0.62, down.add(float(0.25).sub(xx.mul(0.9)))),
      tooth: N = uniform(L.teeth ?? 0),
      teeth: N = smoothstep(1.02, 0.96, abs(x).div(max(tooth, 0.001)))
        .mul(smoothstep(0.36, 0.3, d.div(M2.y)))
        .mul(smoothstep(0.02, 0.07, abs(x)))
        .mul(smoothstep(0.01, 0.02, tooth)),
      inside: N = mix(
        mix(vec3(0.05, 0.006, 0.012), vec3(0.6, 0.13, 0.16), tongue),
        vec3(0.85, 0.83, 0.78),
        teeth,
      );
    col = mix(col, inside, in1);
    rough = mix(rough, float(0.45), in1);
    own = mix(own, inside.mul(0.12), in1);
  }
  mat.colorNode = col;
  mat.roughnessNode = rough;
  mat.emissiveNode = own;
  return {
    mat,
    look: u.look.value,
    wide: u.wide,
    lids: u.lids.value,
    dizzy: u.dizzy,
    spin: u.spin,
    open: u.open,
    smile: u.smile,
  };
}
