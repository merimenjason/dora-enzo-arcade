// Squall: which animation clip each hero state plays. Every state has its own clip in public/art/squall/{dora,enzo}.glb
// (built by art/blender/chinchilla.py with art/blender/squall_clips.py); no state borrows another state's clip.
// tests/squall.mjs checks the map is one-to-one and that every clip is in both .glb files.
export type AnimState =
  | 'idle' | 'run' | 'jump' | 'land' | 'climbUp' | 'climbDown' | 'shimmy' | 'hang' | 'grab' | 'catch' | 'pullUp'
  | 'caught' | 'fall' | 'push' | 'pull' | 'handIn' | 'carry' | 'cheer' | 'shiver';

export const CLIP: Record<AnimState, string> = {
  idle: 'idle', run: 'run', jump: 'jump', land: 'land', climbUp: 'climb-up', climbDown: 'climb-down', shimmy: 'shimmy',
  hang: 'hang', grab: 'grab', catch: 'catch', pullUp: 'pull-up', caught: 'caught', fall: 'fall', push: 'push',
  pull: 'pull', handIn: 'hand-in', carry: 'carry', cheer: 'cheer', shiver: 'shiver',
};

/** clips that play once and hold their last frame; the rest loop */
export const ONE_SHOT: ReadonlySet<AnimState> = new Set<AnimState>(['grab', 'catch', 'pullUp', 'caught', 'push', 'pull', 'handIn', 'land']);
