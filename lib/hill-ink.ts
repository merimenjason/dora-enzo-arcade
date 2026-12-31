// A Nice Quiet Hill: the brown line. The whole picture is drawn once, and then one sure dark line is laid round every shape, as on a
// picture painted behind glass. The line is found in the depths: where something stands clear of what is behind it. Patterns that
// lie flat on a wall have no line of their own.
import * as T from 'three/webgpu';
import { makeQuick } from './hill-quick.js';
import { Fn, abs, float, length, max, min, mix, pass, screenSize, screenUV, smoothstep, texture, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { SKY } from './hill-sky.js';

export function makeInk(R: T.WebGPURenderer, S: T.Scene, cam: T.PerspectiveCamera) {
  const P = pass(S, cam) as ReturnType<typeof pass> & { updateBeforeType: string },
    near = uniform(0.5),
    back = uniform(3000),
    /** half as wide as the line, in points of the glass */ wide = uniform(1.15),
    /** from here on the line of small things grows pale */ far = uniform(95),
    line = uniform(new T.Color('#331204')),
    strong = uniform(0.94),
    /** the line round Dora and Enzo: its colour, and how wide it is, in points */ rim = uniform(new T.Color('#331204')),
    broad = uniform(2.4),
    /** the small picture of his foot: middle and half its size on the glass, and whether it is there */ box = uniform(new T.Vector4(0.2, 0.2, 0.1, 0.1)),
    foot = uniform(0),
    col = P.getTextureNode(),
    dep = P.getTextureNode('depth'),
    small = new T.RenderTarget(444, 344, { type: T.HalfFloatType, samples: R.samples }),
    // one over the distance: along anything flat it changes evenly, so that only true edges are left over
    w = (uv: ReturnType<typeof vec2>) => float(1).div(near).sub(dep.sample(uv as never).x.mul(float(1).div(near).sub(float(1).div(back))));
  // drawn whenever it is asked for, also twice in one frame
  P.updateBeforeType = T.NodeUpdateType.RENDER;
  const out = Fn(() => {
    const uv = screenUV,
      p = vec2(wide).div(screenSize),
      c = w(uv as never),
      a = w(uv.add(vec2(p.x, 0)) as never),
      b = w(uv.sub(vec2(p.x, 0)) as never),
      d = w(uv.add(vec2(0, p.y)) as never),
      e = w(uv.sub(vec2(0, p.y)) as never),
      q = p.mul(0.72),
      f = w(uv.add(q) as never),
      g = w(uv.sub(q) as never),
      h = w(uv.add(vec2(q.x, q.y.negate())) as never),
      i = w(uv.add(vec2(q.x.negate(), q.y)) as never),
      k = max(max(abs(a.add(b).sub(c.mul(2))), abs(d.add(e).sub(c.mul(2)))), max(abs(f.add(g).sub(c.mul(2))), abs(h.add(i).sub(c.mul(2))))),
      // the nearest thing here
      n = max(max(max(a, b), max(d, e)), c),
      z = float(1).div(n),
      j = smoothstep(0.011, 0.03, k.div(n)).mul(strong).mul(mix(float(1), float(0.12), smoothstep(far, far.mul(2.4), z)));
    let o = mix(col.sample(uv as never).rgb, vec3(line as never), j);
    // whoever is marked gets one line of the same width all round, over everything that is not marked itself
    const e1 = vec2(broad).div(screenSize),
      a0 = (x: number, y: number) => col.sample(uv.add(e1.mul(vec2(x, y))) as never).a,
      ring = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => a0(Math.cos((n * Math.PI) / 4), Math.sin((n * Math.PI) / 4))),
      out1 = ring.reduce((q, v) => min(q, v)).oneMinus(),
      self = col.sample(uv as never).a.clamp(0, 1);
    o = mix(o, vec3(rim as never), smoothstep(0.15, 0.7, out1).mul(self));
    const s = uv.sub(box.xy).div(box.zw),
      r = abs(s).sub(vec2(0.86, 0.82)).div(vec2(0.14, 0.18)),
      m = length(max(r, vec2(0, 0))),
      // the frame first, then what is in it
      inside = smoothstep(1.0, 0.94, m).mul(foot),
      deep = smoothstep(0.72, 0.66, m).mul(foot);
    o = mix(o, vec3(line as never), inside);
    o = mix(o, texture(small.texture, min(max(s.mul(0.5).add(0.5), vec2(0, 0)), vec2(1, 1))).rgb, deep);
    return vec4(o, 1);
  })();
  const pipe = new T.RenderPipeline(R, out as never);
  const air = new T.Color(),
    quick = makeQuick(R);
  return {
    line, wide, far, foot, box, strong, rim,
    render(s: T.Scene = S, c: T.PerspectiveCamera = cam) {
      P.scene = s;
      P.camera = c;
      near.value = c.near;
      back.value = c.far;
      wide.value = 1.05 * R.getPixelRatio();
      broad.value = 2.4 * R.getPixelRatio();
      quick.tick();
      pipe.render();
    },
    /** a picture that is kept: drawn once for the shaders, and again when they are ready */
    async twice<A>(draw: () => A) {
      draw();
      await quick.settle();
      return draw();
    },
    settle: quick.settle,
    /** the foot is drawn apart, without a line */
    inset(c: T.Camera) {
      const was = S.background;
      S.background = air;
      air.copy(SKY.low.value as T.Color);
      R.setRenderTarget(small);
      R.render(S, c);
      S.background = was;
      R.setRenderTarget(null);
    },
    /** prepares whatever o holds for this way of drawing */
    async ready(o: T.Object3D = S) {
      const was = R.getRenderTarget();
      R.setRenderTarget(P.renderTarget);
      const p = R.compileAsync(o, cam, S);
      R.setRenderTarget(was);
      await p;
      await quick.settle();
    },
    /** while somebody plays: one thing in a frame, first its shader and then once drawn far under the ground, where nobody sees it */
    async gently(tops: T.Object3D[], now = false) {
      const next = () => (now ? null : new Promise((r) => requestAnimationFrame(r))),
        all: T.Object3D[] = [];
      for (const r of tops) r.traverse((o) => void ((o as T.Mesh).isMesh && all.push(o)));
      const was = all.map((o) => [o.visible, o.frustumCulled]),
        seen = tops.map((o) => o.visible);
      for (const o of all) o.visible = o.frustumCulled = false;
      for (const o of all) {
        await next();
        const t = R.getRenderTarget();
        R.setRenderTarget(P.renderTarget);
        o.visible = true;
        const p = R.compileAsync(o, cam, S);
        o.visible = false;
        R.setRenderTarget(t);
        await p.catch(() => {});
      }
      await quick.settle(now);
      for (const o of tops) {
        o.visible = true;
        o.position.y -= 4000;
      }
      for (const o of all) {
        o.visible = true;
        await next();
        await next();
      }
      if (now) {
        this.render();
        await quick.settle();
        this.render();
      }
      all.forEach((o, i) => ([o.visible, o.frustumCulled] = was[i]));
      tops.forEach((o, i) => {
        o.visible = seen[i];
        o.position.y += 4000;
      });
    },
    /** the same, but without waiting for the driver */
    async begin() {
      const was = R.getRenderTarget();
      R.setRenderTarget(P.renderTarget);
      const p = R.compileAsync(S, cam, S);
      R.setRenderTarget(was);
      await p;
    },
  };
}
export type Ink = ReturnType<typeof makeInk>;
