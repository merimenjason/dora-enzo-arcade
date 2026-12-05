// Skyline Guardians, chapter 6: Island hop, its drawing (the set pieces, Kaki's rig, the props). Packet C-sentosa owns this
// file; lib/skyline-story-scene.ts lists it, and packet S calls it from the scene. Drawing only: it reads the game, never
// changes it. The contract is in docs/skyline-chapters.md, "P0 contracts".
import type { ChapterDrawer } from './skyline-story-scene';

export const SCENE: ChapterDrawer = {
  id: 'sentosa',
  create: () => ({ frame: () => {}, dispose: () => {} }),
};
