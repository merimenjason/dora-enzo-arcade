// The Road Has Teeth: getting every shader ready before anybody is racing.
import type * as THREE from 'three/webgpu';

/** Draw once with every pipeline that is missing built side by side, off the main thread, instead of one after another on it. What is
 *  not ready is simply left out of that picture; when this is done the next one has everything. */
export async function buildAll(R: THREE.WebGPURenderer, draw: () => void) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const B = R.backend as any,
    own = B.createRenderPipeline,
    all: Promise<unknown>[] = [];
  B.createRenderPipeline = function (o: unknown, p: Promise<unknown>[] | null) {
    return own.call(this, o, p ?? all);
  };
  try {
    draw();
  } finally {
    delete B.createRenderPipeline;
  }
  await Promise.all(all);
}

/** wait until what was asked for has really been drawn, and not only sent off */
export async function drawn(R: THREE.WebGPURenderer) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { device, gl } = R.backend as any;
  if (device) await device.queue.onSubmittedWorkDone();
  else if (gl) {
    const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    for (let i = 0; i < 600 && gl.clientWaitSync(f, 0, 0) === gl.TIMEOUT_EXPIRED; i++) await new Promise((k) => setTimeout(k, 16));
    gl.deleteSync(f);
  }
  await new Promise(requestAnimationFrame);
}
