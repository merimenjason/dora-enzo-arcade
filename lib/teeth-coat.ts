// The Road Has Teeth: what each of the four is painted with. One coat for the road, the kerb and the flanks, one for the fins.
// Everything is measured in metres on her body, so a dot stays where the hand put it whatever she does.
import * as TSL from 'three/tsl';
import { WOOD, dotRow, dots, grain, hash1, paint, pixel, scales, slope, type N } from './teeth-paint.js';
import type { Serpent } from './teeth-world.js';
/* eslint-disable @typescript-eslint/no-explicit-any */
const { vec2, vec3, float, mix, smoothstep, fract, floor, abs, max, min, sin, mod, clamp, step: sstep } = TSL as N;

export type Kind = Serpent['fin'];
interface Colours {
  /** the two big colours, the dots on each, the road and its bands, the row along the edge */ a: string;
  b: string;
  onA: string;
  onB: string;
  road: string;
  band: string;
  edge: string;
  kerb: string;
  dark: string;
}
export const COLOURS: Record<Kind, Colours> = {
  rag: {
    a: '#a34a34',
    b: '#86ad98',
    onA: '#ecd9b4',
    onB: '#efe5cc',
    road: '#2a201b',
    band: '#5d4b3d',
    edge: '#efe2c4',
    kerb: '#dcb57c',
    dark: '#3a1712',
  },
  lamp: {
    a: '#0d3b36',
    b: '#0a2526',
    onA: '#e8fbf3',
    onB: '#8fd8c6',
    road: '#16272b',
    band: '#2a454a',
    edge: '#d9f3ea',
    kerb: '#a9c4b4',
    dark: '#031011',
  },
  spiral: {
    a: '#ddd07c',
    b: '#cc7d94',
    onA: '#1c1620',
    onB: '#fbe9ee',
    road: '#26202c',
    band: '#493d52',
    edge: '#f3e9dd',
    kerb: '#e2d3b8',
    dark: '#17121b',
  },
  plate: {
    a: '#6d2c40',
    b: '#33466f',
    onA: '#efdcb4',
    onB: '#b9cbe8',
    road: '#2b2528',
    band: '#4c4348',
    edge: '#ead9ae',
    kerb: '#cdb083',
    dark: '#1d0f18',
  },
};
/** how wide the bare rail is, in metres round her from the edge of the road */
const RAIL = 2.5;
export interface Coat {
  col: N;
  rough: N;
  /** how the surface leans: along, across */ lean: N;
  /** where the boost's gold runs */ glow: N;
}

/** x: metres along. y: metres across the road. w: metres round her from the kerb outwards. wet and wall: 0 to 1 */
export function coat(kind: Kind, x: N, y: N, w: N, wet: N, wall: N): Coat {
  const C = COLOURS[kind],
    ax = abs(y),
    road = float(1).sub(smoothstep(9.86, 9.98, ax)),
    /** the curled edge is one long rail of bare wood */ flank = smoothstep(RAIL - 0.07, RAIL + 0.07, w),
    pw = pixel(vec2(x, ax.add(w))),
    long = vec2(x.mul(0.021), y.mul(0.085)),
    g = grain(long),
    fine = grain(vec2(x.mul(0.09), y.mul(0.31)));
  // ---- the road: dark oiled wood, laid in blocks, with one painted band after another streaming past
  const block = x.div(27),
    bid = floor(block),
    joint = smoothstep(0.1, 0.02, abs(fract(block).sub(0.5)).negate().add(0.5).mul(27)).mul(smoothstep(0.5, 0.1, pw)),
    tone = hash1(vec2(mod(bid, 97), 2))
      .mul(0.22)
      .add(0.89),
    slant = kind === 'spiral' ? x.add(y.mul(0.9)) : kind === 'plate' ? x : x.add(ax.mul(-0.32)),
    step = kind === 'plate' ? 13 : kind === 'lamp' ? 6 : 9,
    q = abs(fract(slant.div(step)).sub(0.5)),
    worn = smoothstep(0.32, 0.56, g.y.mul(0.6).add(fine.z.mul(0.4))),
    band = smoothstep(0.36, 0.37, q)
      .mul(mix(0.55, 1, worn))
      .mul(float(1).sub(smoothstep(7.6, 7.75, ax))),
    streak = g.x.sub(0.5).mul(0.85).add(fine.x.sub(0.5).mul(0.45));
  let roadC: N = mix(paint(C.road), paint(C.band), band.mul(0.8)).mul(streak.add(1)).mul(tone);
  // the row of dots along both edges: the line you drive by
  const rowU = x.div(1.5),
    row = dotRow(rowU, ax.sub(9.05).div(1.5), 0.27, pw.div(1.5)),
    row2 = dotRow(x.div(0.75), ax.sub(8.28).div(0.75), 0.24, pw.div(0.75));
  roadC = mix(roadC, paint(C.edge), row.mul(0.95));
  roadC = mix(roadC, paint(kind === 'spiral' ? C.b : kind === 'lamp' ? C.onB : C.b).mul(1.15), row2.mul(0.9));
  roadC = roadC.mul(joint.mul(0.65).oneMinus()).mul(mix(1, 0.72, wet));

  // ---- the kerb: bare pale wood, cut round with a gouge, and dark where two blocks meet
  const kg = grain(vec2(x.mul(0.045), w.mul(0.16).add(0.3))),
    cut = grain(vec2(x.mul(0.055), w.mul(0.12))),
    notch = smoothstep(
      0.16,
      0.05,
      abs(fract(x.div(4.5)).sub(0.5))
        .negate()
        .add(0.5)
        .mul(4.5),
    ).mul(smoothstep(0.7, 0.15, pw)),
    kerbC = paint(C.kerb)
      .mul(kg.x.mul(0.5).add(0.72))
      .mul(cut.w.mul(0.28).add(0.82))
      .mul(notch.mul(0.55).oneMinus())
      .mul(mix(1, 0.72, smoothstep(0.62, 0.8, hash1(vec2(mod(floor(x.div(4.5)), 97), 5)))));

  // ---- the flanks
  const wood = paint(WOOD).mul(
    grain(vec2(x.mul(0.06), w.mul(0.2)))
      .x.mul(0.7)
      .add(0.6),
  );
  let body: N,
    bodyR: N = float(0.42),
    scal: N = float(0);
  if (kind === 'spiral') {
    // three broad stripes that run round and round her, a row of dots riding every border
    const p = 21,
      s = x.sub(w.mul(1.05).mul(sstep(0, y).mul(2).sub(1))).div(p),
      f = fract(s),
      f3 = f.mul(3),
      k = floor(f3),
      inn = min(fract(f3), fract(f3).oneMinus()).mul(p / 3 / 1.45),
      c = mix(mix(paint(C.a), paint(C.b), sstep(0.5, k)), paint(C.dark), sstep(1.5, k)),
      dc = mix(mix(paint(C.onA), paint(C.onB), sstep(0.5, k)), paint(C.a), sstep(1.5, k)),
      du = w.div(0.95),
      r1 = dotRow(du, inn.sub(0.55).mul(1.15), 0.26, pw.mul(1.05)),
      r2 = dotRow(du.mul(1.9), inn.sub(1.15).mul(2), 0.24, pw.mul(2)),
      r3 = dotRow(du.mul(0.55), inn.sub(2.1).mul(0.62), 0.27, pw.mul(0.6));
    body = mix(c, dc, max(max(r1, r2), r3.mul(0.9)));
    scal = r1;
    bodyR = float(0.3);
  } else {
    const L = kind === 'plate' ? 8.5 : kind === 'lamp' ? 3.4 : 4.2,
      H = kind === 'plate' ? 6.6 : kind === 'lamp' ? 3.0 : 3.3,
      p = vec2(w.div(H), x.div(L)),
      s = scales(p),
      sw = pw.div(H),
      far = smoothstep(0.3, 0.75, sw),
      id = hash1(mod(s.id, 97)),
      turn = s.ang.div(Math.PI).add(0.5),
      nd = kind === 'plate' ? 13 : 9,
      aa = sw.mul(nd * 0.62),
      rim = dotRow(turn.mul(nd), s.rho.sub(0.8).mul(nd * 0.36), 0.3, aa).mul(sstep(0, s.ly)),
      rim2 = dotRow(turn.mul(nd - 2).add(0.5), s.rho.sub(0.54).mul(nd * 0.42), 0.25, aa.mul(1.15)).mul(sstep(0.02, s.ly)),
      heart = smoothstep(0.17, 0.12, TSL_len(s.lx.mul(1.5), s.ly.sub(0.12))).mul(far.oneMinus());
    if (kind === 'rag') {
      // a painted board above, scales below, and a line that wanders between them as the brush did
      const bend = w
          .sub(8.2)
          .add(sin(x.mul(0.21)).mul(1.1))
          .add(sin(x.mul(0.083)).mul(0.8)),
        low = smoothstep(-0.05, 0.05, bend),
        rowAt = (h: N, d: number, r: number, off = 0) => dotRow(x.div(d).add(off), h.div(d), r, pw.div(d)),
        a = paint(C.a).mul(mix(0.82, 1.16, grain(vec2(x.mul(0.013), w.mul(0.03))).y)),
        b = mix(paint(C.b).mul(1.06), paint(C.b).mul(0.7), id),
        scale = b.mul(s.shade.mul(0.55).add(0.45)).mul(s.rim.mul(far.oneMinus()).mul(0.3).oneMinus()),
        mid = w.sub(4.35).add(sin(x.mul(0.21)).mul(0.35)),
        // a flower every few metres: one big dot, and a ring of small ones round it
        cell = vec2(fract(x.div(3.6)).sub(0.5).mul(3.6), mid),
        rr = TSL_len(cell.x, cell.y),
        ang = (TSL as N).atan(cell.y, cell.x).div(6.28318).add(0.5),
        petals = dotRow(ang.mul(9), rr.sub(0.74).div(0.5), 0.27, pw.div(0.5)),
        eye = smoothstep(0.36, 0.32, rr).mul(smoothstep(0.5, 0.15, pw));
      body = mix(a, scale, low);
      body = mix(body, paint(C.onB), max(rim.mul(0.9), rim2.mul(0.75)).mul(low));
      body = mix(body, paint(C.a).mul(1.2), heart.mul(low));
      body = mix(
        body,
        paint(C.onA),
        max(max(rowAt(bend.add(0.72), 0.78, 0.31), rowAt(w.sub(RAIL + 0.42), 0.55, 0.28)), petals.mul(low.oneMinus())),
      );
      body = mix(body, paint(C.b).mul(1.35), max(eye, rowAt(bend.add(1.45), 0.5, 0.25, 0.5)).mul(low.oneMinus()));
      bodyR = float(0.46);
    } else if (kind === 'lamp') {
      const c = mix(paint(C.a), paint(C.b), id),
        // bubbles: strings of white dots that rise from her belly, big, small, smaller
        bub = dots(vec2(x.div(2.1).add(sin(w.mul(0.5)).mul(0.3)), w.div(1.3)), id.mul(0.12).add(0.14), pw.div(1.4), 0.5);
      body = c.mul(s.shade.mul(0.7).add(0.3)).add(paint(C.onB).mul(s.rim).mul(0.18));
      body = mix(body, paint(C.onA), max(rim.mul(0.85), bub.mul(0.75)));
      bodyR = float(0.2);
    } else {
      // coat over coat: where a scale has rubbed against its neighbour every older colour shows, one inside another
      const rub = grain(vec2(x.mul(0.05), w.mul(0.07)))
          .z.mul(0.6)
          .add(grain(vec2(x.mul(0.16), w.mul(0.2))).y.mul(0.4)),
        // worn through at the tip of each plate, where the next one rubs; hardly at all in the middle of it
        deep = clamp(
          rub
            .sub(0.66)
            .add(smoothstep(0.45, 1, s.rho).mul(0.2))
            .mul(5.2),
          0,
          1,
        ),
        coats = ['#5b2338', '#36507a', '#4d7f6a', '#a8553a', '#dccba0', '#8f6a2c'];
      let c: N = mix(paint(C.a), paint(C.b), sstep(0.5, id)).mul(id.mul(0.4).add(0.8));
      coats.slice(1).forEach((h, i) => {
        c = mix(c, paint(h), smoothstep(i * 0.17 + 0.04, i * 0.17 + 0.075, deep));
      });
      body = c.mul(s.shade.mul(0.65).add(0.35));
      body = mix(body, mix(paint(C.onA), paint(C.onB), sstep(0.5, id)), max(rim, rim2.mul(0.85)).mul(deep.oneMinus()));
    }
    scal = s.rim.mul(far.oneMinus()).add(rim.mul(0.6));
  }
  // chips: paint gone, the dark edge of it, and the wood below
  const age = kind === 'rag' ? 0.6 : kind === 'plate' ? 0.7 : 0.67,
    ch = grain(vec2(x.mul(0.071), w.mul(0.093)))
      .z.mul(0.62)
      .add(grain(vec2(x.mul(0.27), w.mul(0.33))).z.mul(0.38)),
    soft = pw.mul(0.05).add(0.01),
    chip = smoothstep(float(age), float(age).add(soft), ch),
    lipOf = smoothstep(age - 0.04, age, ch).sub(chip);
  body = mix(body.mul(lipOf.mul(0.3).oneMinus()), wood, chip);
  // the wall roads: broad hoops up her sides say that you may drive here
  body = mix(body, body.mul(1.25).add(0.03), wall.mul(smoothstep(0.3, 0.32, abs(fract(x.div(9)).sub(0.5)))));

  const under = smoothstep(9, 24, w),
    offRoad = mix(kerbC, body.mul(mix(1, 0.55, under)), flank),
    col = mix(offRoad, roadC, road),
    sl1 = slope(vec2(x.mul(0.055), w.mul(0.12))),
    sl2 = slope(vec2(x.mul(0.05), w.mul(0.075))),
    slR = slope(long),
    near = smoothstep(1.1, 0.2, pw);
  return {
    col,
    rough: mix(
      mix(float(0.62), mix(bodyR, float(0.85), chip), flank),
      mix(float(0.56).add(g.x.mul(0.28)).add(band.mul(0.08)), float(0.3), wet),
      road,
    ),
    lean: mix(mix(sl1.xy.mul(0.55), sl2.xy.mul(0.34), flank), vec2(slR.z.mul(0.12), slR.w.mul(0.3)), road).mul(near),
    glow: road.mul(band.mul(0.5).add(row.mul(1.6))).add(road.oneMinus().mul(mix(float(0.55), scal.mul(0.55), flank))),
  };
}
function TSL_len(a: N, b: N): N {
  return (TSL as N).length(vec2(a, b));
}

/** a fin. p: metres up it, q: metres from its middle, inn: metres in from its edge, arc: metres along that edge, id: which one */
export function finCoat(kind: Kind, p: N, q: N, inn: N, arc: N, id: N) {
  const C = COLOURS[kind],
    pw = pixel(vec2(p, q)),
    g = grain(vec2(p.mul(0.08).add(id), q.mul(0.3))),
    rim = smoothstep(0.36, 0.3, inn),
    r1 = dotRow(arc.div(0.62), inn.sub(0.78).div(0.62), 0.3, pw.div(0.62)),
    r2 = dotRow(arc.div(0.42), inn.sub(1.42).div(0.42), 0.26, pw.div(0.42)),
    r3 = dotRow(p.div(1), q.div(1), 0.3, pw).mul(smoothstep(2, 2.3, inn.add(abs(q)))),
    low = smoothstep(1.7, 1.6, p.add(sin(q.mul(1.3)).mul(0.35))),
    chip = smoothstep(0.62, 0.64, grain(vec2(p.mul(0.13).add(id.mul(3)), q.mul(0.15))).z);
  let c: N;
  if (kind === 'lamp') c = mix(paint(C.a), paint(C.b), p.div(6));
  else if (kind === 'spiral')
    c = mix(mix(paint(C.a), paint(C.b), sstep(0.34, fract(id.mul(7)))), paint(C.dark), sstep(0.67, fract(id.mul(7))));
  else if (kind === 'plate') c = mix(paint(C.a), paint(C.b), sstep(0.5, id));
  else c = mix(paint(C.a).mul(id.mul(0.4).add(0.85)), paint(C.b), low);
  const dotC = kind === 'spiral' ? mix(paint(C.onB), paint(C.a), sstep(0.67, fract(id.mul(7)))) : paint(C.onA),
    second = kind === 'rag' ? mix(paint(C.b).mul(1.35), paint(C.a).mul(1.3), low) : dotC;
  c = c.mul(g.x.mul(0.35).add(0.83));
  c = mix(c, dotC, max(r1, r3));
  c = mix(c, second, r2);
  c = mix(c, paint(WOOD).mul(g.x.mul(0.6).add(0.65)), chip);
  c = mix(c, paint(C.kerb).mul(g.x.mul(0.5).add(0.75)), rim);
  return { col: c, rough: mix(float(kind === 'lamp' ? 0.25 : 0.45), float(0.75), max(rim, chip)) };
}
export const woodC = (uv: N, hex = WOOD): N => paint(hex).mul(grain(uv).x.mul(0.6).add(0.68));
export { vec3 };
