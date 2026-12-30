// Halley's Backhand: how the picture gets ready without ever standing still. Three asks for a shader in the middle of a frame
// and the whole page waits for it: on a first visit there are more than a hundred, seconds of them. Here every one is asked
// for on the side, and whatever has not got its shader yet is left out of the picture until it has. What a frame may spend on
// things it has never drawn before is held to a few milliseconds; the rest have their turn in the next.
import type * as T from 'three/webgpu';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any; // three keeps these parts to itself
export class Loader {
  /** shaders asked for, and ready */ made = 0;
  done = 0;
  /** milliseconds a frame may spend on what it has never drawn */ budget = 12;
  /** how many shaders may be under way at once. Whatever the browser itself has to draw anew stands in line behind them */
  lane = 99;
  /** things that had to wait for the next frame */ waiting = 0;
  /** things drawn at least once */ drawn = 0;
  private spent = 0;
  private inner = 0;
  /** WebGL only: whether a shader may show for the first time now, and the mark behind the last one that did */
  private fresh = true;
  private gl: WebGL2RenderingContext | null = null;
  private mark: WebGLSync | null = null;
  private known = new WeakMap<object, Set<string>>();
  constructor(r: T.WebGPURenderer) {
    const q = r as N,
      p = q._pipelines,
      get = p?.getForRender,
      draw = q._renderObjectDirect;
    // another three may be built otherwise: then it loads as it always did
    if (!get || !draw || !p.isReady) return;
    p.getForRender = (o: N, list: Promise<void>[] | null = null) => {
      if (list) return get.call(p, o, list);
      const mine: Promise<void>[] = [],
        got = get.call(p, o, mine);
      for (const w of mine) {
        this.made++;
        void w.then(() => {
          this.done++;
        });
      }
      return got;
    };
    // with WebGL a shader that calls itself ready is only finished by the driver at its first draw, and everything waits for
    // that; while others are still being made it stands in line behind them, more than a second at worst. So nothing new is
    // shown until all that were asked for are made, and then the next one when the graphics chip is through with the last
    if (q.backend?.isWebGLBackend) {
      this.gl = q.backend.gl;
      const ready = p.isReady,
        shown = new WeakSet<object>();
      p.isReady = (o: N) => {
        if (!ready.call(p, o)) return false;
        const w = p.get(o).pipeline;
        if (shown.has(w)) return true;
        if (!this.fresh || this.done < this.made) {
          this.waiting++;
          return false;
        }
        this.fresh = false;
        queueMicrotask(this.flag);
        shown.add(w);
        return true;
      };
    }
    // whatever cannot be seen through casts a plain shadow; left alone, three works out its whole glaze again for it
    const cast = q._getShadowNodes;
    if (cast)
      q._getShadowNodes = (m: N) => {
        const c = m.colorNode;
        if (!c || m.transparent || m.alphaTest || m.map) return cast.call(q, m);
        m.colorNode = null;
        try {
          return cast.call(q, m);
        } finally {
          m.colorNode = c;
        }
      };
    q._renderObjectDirect = (...a: N[]) => {
      const [o, m, , , , , , pass] = a,
        k = `${m.id}/${q._currentRenderContext?.id}/${pass ?? ''}`;
      let s = this.known.get(o);
      if (s?.has(k)) return draw.apply(q, a);
      if (this.spent > this.budget || this.made - this.done >= this.lane) {
        this.waiting++;
        return;
      }
      if (!s) this.known.set(o, (s = new Set()));
      s.add(k);
      this.drawn++;
      // drawing one may draw others first (its shadows, the scene behind the last square): only its own time counts here
      const t = performance.now(),
        out = this.inner;
      this.inner = 0;
      try {
        draw.apply(q, a);
      } finally {
        const all = performance.now() - t;
        this.spent += all - this.inner;
        this.inner = out + all;
      }
    };
  }
  /** after the frame that showed something new: a mark in the queue of the graphics chip */
  private flag = () => {
    const gl = this.gl!;
    this.mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
  };
  /** a new frame begins */
  frame() {
    this.spent = this.waiting = 0;
    const gl = this.gl;
    if (!gl) return;
    if (
      this.mark &&
      gl.getSyncParameter(this.mark, gl.SYNC_STATUS) === gl.SIGNALED
    ) {
      gl.deleteSync(this.mark);
      this.mark = null;
      this.fresh = true;
    }
  }
  get ready() {
    return !this.waiting && this.done >= this.made;
  }
  /** 0 to 1 */
  get share() {
    const n = this.done * 8 + this.drawn;
    return n / Math.max(1, this.made * 8 + this.drawn + this.waiting);
  }
}
/** lets the page breathe between two pieces of work */
export const rest = () =>
  new Promise<void>((go) => {
    const c = new MessageChannel();
    c.port1.onmessage = () => {
      c.port1.close();
      go();
    };
    c.port2.postMessage(0);
  });
