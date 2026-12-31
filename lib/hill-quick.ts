// A Nice Quiet Hill: WebGL 2 only. The renderer links one shader after the other there and waits a whole frame for each; and what
// turns up later is linked while the picture stands still. Here all of them are begun at once, the driver works on them side by
// side, and a thing is drawn from the first frame on in which its shader is ready.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type * as T from 'three/webgpu';

export function makeQuick(R: T.WebGPURenderer) {
  const b = (R as any).backend,
    many = !b.isWebGPUBackend && !!b.parallel,
    wait: [any, any][] = [];
  const done = b._completeCompile,
    make = b.createRenderPipeline;
  /** finishes what the driver has ready, but begins none after so many milliseconds; true: nothing is left. The first question about
      a new shader may take the driver fifty of them */
  function tick(ms = 4) {
    const t = performance.now();
    for (let i = 0; i < wait.length; ) {
      const [o, p] = wait[i],
        d = b.get(p);
      if (b.gl.getProgramParameter(d.programGPU, b.parallel.COMPLETION_STATUS_KHR)) {
        wait.splice(i, 1);
        done.call(b, o, p);
        if (performance.now() - t > ms) return false;
      } else i++;
    }
    return !wait.length;
  }
  if (many) {
    b.createRenderPipeline = (o: any) => make.call(b, o, null);
    b._completeCompile = (o: any, p: any) => void wait.push([o, p]);
  }
  return {
    tick,
    /** waits until nothing is left; now: nobody is playing yet, so it need not be spread over many frames */
    async settle(now = true) {
      while (!tick(now ? 1e9 : 4)) await new Promise((r) => (now ? setTimeout(r, 4) : requestAnimationFrame(r)));
    },
  };
}
