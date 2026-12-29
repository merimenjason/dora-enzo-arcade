// Merlion on Leave: the Haze. Its puffs are four painted clouds, and its face is not a set of pieces: one soft picture drawn in
// the cloud itself, hollows for the eyes, ridges of cloud for the brows and a mouth with a smoky edge.
import * as T from 'three/webgpu';
import { Fn, attribute, abs, sin, cameraWorldMatrix, float, length, max, mix, positionGeometry, smoothstep, step, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
type Keep = <X extends { dispose(): void }>(o: X) => X;
/** one painted puff per copy: ip place, is size, ic colour, ix.x how white-hot */
export function puffMaterial(tex: T.Texture, time: N, keep: Keep): T.MeshBasicNodeMaterial {
  const m = keep(new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, fog: false })), ip: N = attribute('ip', 'vec3'), is: N = attribute('is', 'vec3'), ic: N = attribute('ic', 'vec3'), ix: N = attribute('ix', 'vec4'), g: N = positionGeometry, W: N = cameraWorldMatrix;
  const h: N = (ip.x as N).mul(0.613).add((ip.y as N).mul(0.371)).fract().toVarying(), cell: N = h.mul(4).floor(), flip: N = step(0.5, h.mul(17.3).fract()), e: N = g.xy.mul(1.12), w: N = (time as N).mul(0.5).add(h.mul(31)), n1: N = sin(e.y.mul(3.1).add(w)).mul(0.6).add(sin(e.x.mul(4.7).sub(w.mul(1.3))).mul(0.3)), n2: N = sin(e.x.mul(3.4).add(w.mul(0.9))).mul(0.6).add(sin(e.y.mul(5.1).add(w)).mul(0.3));
  // the painting rolls slowly in itself
  const q: N = e.mul(0.5).add(0.5).add(vec2(n1, n2).mul(0.028)).clamp(0.012, 0.988), u: N = vec2(mix(q.x, float(1).sub(q.x), flip), q.y), t: N = (texture(tex, u.add(vec2(cell.mod(2), cell.div(2).floor())).mul(0.5)) as N).r, edge: N = smoothstep(1.02, 0.78, g.xy.length()), lit: N = t.toVar();
  m.positionNode = ip.add(W.element(0).xyz.mul(g.x.mul(is.x).mul(1.95))).add(W.element(1).xyz.mul(g.y.mul(is.y).mul(1.95))).add(W.element(2).xyz.mul(is.x.mul(0.3)));
  m.colorNode = mix(ic, vec3(1, 1, 1), ix.x.mul(0.7).clamp(0, 1)).mul(lit.mul(1.55).add(0.26)).add(vec3(0.5, 0.33, 0.15).mul(lit.mul(lit)).mul(0.62)); m.opacityNode = smoothstep(0.05, 0.4, t).mul(edge).mul(0.97); return m;
}
/** the face: `open` eyes 0..1, `look` sideways, `tilt` of the brows, `browY`, `bend` of the mouth (up is a smile), `gape` 0..1, `wide` */
export class HazeFace {
  g = new T.Group(); open = uniform(1); look = uniform(0); tilt = uniform(0); browY = uniform(4.6); bend = uniform(-1); gape = uniform(0); wide = uniform(1); white = uniform(0);
  constructor(time: N, keep: Keep) {
    const m = keep(new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false })), P: N = (uv() as N).sub(0.5).mul(vec2(21, 19)), t: N = (time as N).mul(0.55), /* sines, not noise: this covers half the screen, twice */ warp: N = vec2(sin(P.y.mul(0.9).add(t)).mul(0.5).add(sin(P.x.mul(1.3).sub(t.mul(1.4)).add(P.y.mul(0.6))).mul(0.3)), sin(P.x.mul(0.8).sub(t.mul(0.9))).mul(0.5).add(sin(P.y.mul(1.4).add(t.mul(1.2)).add(P.x.mul(0.5))).mul(0.3))), fine: N = sin(P.x.mul(4.3).add(sin(P.y.mul(3.1).add(t)).mul(1.4))).mul(sin(P.y.mul(4.7).sub(sin(P.x.mul(2.7).sub(t)).mul(1.4)))).mul(0.6), draw: N = Fn(() => { const p: N = P.add(warp.mul(0.42)).toVar();
    const dark = vec3(0.17, 0.105, 0.085), soft = vec3(0.3, 0.215, 0.185), o: N = vec4(0, 0, 0, 0).toVar(), over = (c: N, a: N) => { const k: N = a.clamp(0, 1).toVar(); o.assign(vec4(mix(o.xyz, c, k.div(k.add(float(o.w).mul(k.oneMinus())).max(0.001))), k.add(float(o.w).mul(k.oneMinus())))); }, side: N = p.x.sign(), a: N = vec2(p.x.abs(), p.y), op: N = this.open;
    // hollows in the cloud, and a round soft eye in each
    const e: N = a.sub(vec2(4.2, 1.15)), hollow: N = length(e.div(vec2(3.3, op.mul(2.1).add(1.1)))); over(mix(soft, vec3(0.62, 0.55, 0.5), this.white), smoothstep(1.05, 0.35, hollow).mul(0.72));
    const ball: N = length(e.div(vec2(2.02, op.mul(1.95).add(0.09)))); over(mix(vec3(0.78, 0.69, 0.58), vec3(1, 0.96, 0.87), smoothstep(-1.4, 1.2, e.y)), smoothstep(1.02, 0.86, ball));
    const iris: N = vec2(p.x.sub(side.mul(4.2)).sub(this.look), e.y.add(op.mul(0.28))), inEye: N = smoothstep(1, 0.88, ball), pup: N = length(iris.div(vec2(1.18, op.mul(1.22).add(0.09)))); over(dark, smoothstep(1.04, 0.86, pup).mul(inEye)); over(vec3(1, 0.98, 0.93), smoothstep(1.1, 0.8, length(iris.sub(vec2(0.36, op.mul(0.5))).div(0.4))).mul(inEye).mul(step(0.3, op))); over(vec3(0.75, 0.62, 0.52), smoothstep(1.1, 0.7, length(iris.sub(vec2(-0.34, op.mul(-0.5))).div(0.24))).mul(inEye).mul(step(0.5, op)));
    // a heavy lid of cloud, and the brow above it: a lit ridge with its shadow underneath
    const lid: N = e.y.sub(op.mul(1.95).add(0.1)).add(e.x.mul(e.x).mul(0.11)); over(soft, exp2(lid.div(0.34)).mul(smoothstep(2.6, 1.7, e.x.abs())).mul(0.85));
    const b: N = a.sub(vec2(4.2, this.browY)).toVar(), r: N = b.y.add(b.x.mul(this.tilt)).add(b.x.mul(b.x).mul(0.07)).toVar(), taper: N = smoothstep(3.3, 1.7, b.x.abs().add(fine.mul(0.5))); over(dark, exp2(r.add(0.55).div(0.62)).mul(taper).mul(0.62)); over(mix(vec3(0.44, 0.33, 0.28), vec3(0.86, 0.72, 0.58), smoothstep(-0.6, 0.8, r)), smoothstep(1.02, 0.5, r.abs().div(taper.mul(0.72).add(0.16)).add(fine.mul(0.16))).mul(taper).mul(0.96));
    // the mouth: a smoky line that bends either way, or a round hollow it breathes through
    const mx: N = p.x.div(this.wide), my: N = p.y.add(3.7), line: N = my.sub((this.bend as N).mul(mx.mul(mx).mul(0.17).sub(0.55))), ends: N = smoothstep(3.05, 2.1, mx.abs()), w: N = float(0.36).add(ends.mul(0.2)); over(dark, smoothstep(1.5, 0.55, line.abs().div(w)).mul(ends).mul(float(1).sub(this.gape)).mul(0.92));
    const hole: N = length(vec2(mx, my).div(vec2(2.35, 2.1).mul((this.gape as N).max(0.02)))).add(fine.mul(0.1)); over(soft, smoothstep(1.35, 0.8, hole).mul(step(0.05, this.gape)).mul(0.8)); over(dark, smoothstep(1.02, 0.7, hole).mul(step(0.05, this.gape)));
    // cheeks, when it smiles
    over(vec3(0.95, 0.56, 0.4), smoothstep(1, 0, length(a.sub(vec2(6.1, -1.9)).div(vec2(1.7, 1.15)))).mul((this.bend as N).clamp(0, 1)).mul(0.5));
    return o; })().toVar(); m.colorNode = draw.xyz; m.opacityNode = float(draw.w).mul(0.97); const q = new T.Mesh(keep(new T.PlaneGeometry(21, 19)), m); q.renderOrder = 4; this.g.add(q); { const d = keep(new T.MeshBasicNodeMaterial({ transparent: true, fog: false, alphaTest: 0.5 })); d.colorWrite = false; d.opacityNode = m.opacityNode; const z = new T.Mesh(q.geometry, d); z.renderOrder = 3.5; z.position.z = -0.05; this.g.add(z); } // it stands in front of the brown air, so it has to have a depth void abs; void max;
  }
}
const exp2 = (v: N): N => v.mul(v).negate().exp();
