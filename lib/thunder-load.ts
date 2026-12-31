// Lend Me Your Thunder: how the picture gets ready without ever standing still. Every shader is asked for on the side, whatever has not
// got its own yet is left out of the picture, and a frame spends only a few milliseconds on things never drawn before.
// (The same idea as in Halley's Backhand.)
import type * as THREE from 'three/webgpu';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any; // three keeps these parts to itself
export class Loader {
  made = 0;
  done = 0;
  /** milliseconds a frame may spend on what it has never drawn */ budget = 10;
  /** things that had to wait for the next frame */ waiting = 0;
  private spent = 0;
  private inner = 0;
  private known = new WeakMap<object, Set<string>>();
  constructor(r: THREE.WebGPURenderer) {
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
    q._renderObjectDirect = (...a: N[]) => {
      const [o, m, , , , , , pass] = a,
        k = `${m.id}/${q._currentRenderContext?.id}/${pass ?? ''}`;
      let s = this.known.get(o);
      if (s?.has(k)) return draw.apply(q, a);
      if (this.spent > this.budget) {
        this.waiting++;
        return;
      }
      if (!s) this.known.set(o, (s = new Set()));
      s.add(k);
      // drawing one may draw others first: only its own time counts here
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
  /** a new frame begins */
  frame() {
    this.spent = this.waiting = 0;
  }
  get ready() {
    return !this.waiting && this.done >= this.made;
  }
}
