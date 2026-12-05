// Skyline Guardians: the chapters' drawing, one drawer per chapter (docs/skyline-chapters.md, "P0 contracts"). Each
// chapter's set pieces, Kaki's rig and its props live in lib/skyline-chapter-<id>-scene.ts as a ChapterDrawer, listed
// here; packet S calls drawerFor(id).create(ctx) when a chapter starts, frame(g, dt) every frame, and dispose() when it
// ends. Drawing only: a drawer reads the game and never changes it. Kept out of the Node test build (it needs three).
import type * as T from 'three/webgpu';
import type { ChapterGame } from './skyline-story';
import { SCENE as river } from './skyline-chapter-river-scene';
import { SCENE as chinatown } from './skyline-chapter-chinatown-scene';
import { SCENE as gardens } from './skyline-chapter-gardens-scene';
import { SCENE as kallang } from './skyline-chapter-kallang-scene';
import { SCENE as sentosa } from './skyline-chapter-sentosa-scene';
import { SCENE as orchard } from './skyline-chapter-orchard-scene';
import { SCENE as rochor } from './skyline-chapter-rochor-scene';
import { SCENE as changi } from './skyline-chapter-changi-scene';

/** what a drawer is handed: the scene, a group of its own (removed and freed for it on dispose), and a loaded model by
 *  its node name from the district GLBs (null if not loaded), cloned for the drawer to place */
export interface DrawCtx {
  scene: T.Scene; root: T.Group;
  model(name: string): T.Object3D | null;
}
export interface ChapterDraw {
  /** every frame while the chapter runs (dt in seconds) */
  frame(g: ChapterGame, dt: number): void;
  /** the chapter is over: free anything made outside ctx.root */
  dispose(): void;
}
export interface ChapterDrawer { id: string; create(ctx: DrawCtx): ChapterDraw }
export const DRAWERS: ChapterDrawer[] = [river, chinatown, gardens, kallang, sentosa, orchard, rochor, changi];
export const drawerFor = (id: string): ChapterDrawer | null => DRAWERS.find((d) => d.id === id) ?? null;
