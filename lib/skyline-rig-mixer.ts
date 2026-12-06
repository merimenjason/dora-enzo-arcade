// Skyline Guardians: one AnimationMixer for a K1/K2 rig (Kaki, a boss rig), for the chapters' drawers. The rigs' body clips
// (`idle`, `windup`, `attack`, `hurt`, `dock`, `move`) play one at a time; their part clips (`pop-3`, `pull-2`, `shut-5`)
// key only their own part's bones, so they layer over the body clip, play once and hold their end. `defeat` keys every
// bone and plays alone. See docs/skyline-chapters-notes/K2.md.
import * as T from 'three/webgpu';

export interface RigMixer {
  update(dt: number): void;
  /** a once body clip still playing */
  busy(): boolean;
  /** a body clip (looping, or once holding its last pose), unless it is already the one playing; a name the rig hasn't is ignored */
  play(name: string, once?: boolean): void;
  /** a part clip, once, held at its end; `end` jumps straight there (a part out of play from the start) */
  part(name: string, end?: boolean): void;
  /** a part clip taken off (the part back as the body clip has it) */
  stop(name: string): void;
  /** a clip alone: every other clip off (for `defeat`) */
  solo(name: string): void;
}

/** null if the object has no clips (a placeholder shape, or the glb's bare mesh) */
export function rigMixer(o: T.Object3D): RigMixer | null {
  if (!o.animations?.length) return null;
  const mx = new T.AnimationMixer(o), clip = (n: string) => T.AnimationClip.findByName(o.animations, n);
  let now = '', cur: T.AnimationAction | null = null, once1 = false;
  const body = (n: string, once: boolean) => {
    const c = clip(n); if (!c) return; now = n; once1 = once; cur?.stop();
    const a = (cur = mx.clipAction(c)); a.reset(); if (once) { a.setLoop(T.LoopOnce, 1); a.clampWhenFinished = true; } else a.setLoop(T.LoopRepeat, Infinity); a.play();
  };
  return {
    update: (dt) => mx.update(dt),
    busy: () => !!cur && once1 && cur.time < cur.getClip().duration - 1e-3,
    play(n, once = false) { if (n !== now) body(n, once); },
    part(n, end = false) {
      const c = clip(n); if (!c) return; const a = mx.clipAction(c); if (a.isRunning() || (a.enabled && a.time > 0 && !end)) return;
      a.reset(); a.setLoop(T.LoopOnce, 1); a.clampWhenFinished = true; a.play(); if (end) a.time = c.duration;
    },
    stop(n) { const c = clip(n); if (c) mx.clipAction(c).stop(); },
    solo(n) { if (n === now) return; mx.stopAllAction(); body(n, true); },
  };
}
