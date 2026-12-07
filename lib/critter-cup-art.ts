/**
 * Critter Cup: Rodent Rumble — Painted Multi-Frame Sprite Strip Loader
 * 12 hand-painted 4-frame transparent WebP strips (48 animation frames total):
 * Frame 0 = Ready Idle | Frame 1 = Attack Strike | Frame 2 = Special Skill | Frame 3 = Hurt Recoil
 */

import type { CritterArtId } from './critter-cup-game';

export const CRITTER_ART_IDS: CritterArtId[] = [
  'dora',
  'enzo',
  'capybara',
  'hedgehog',
  'glider',
  'hamster',
  'gerbil',
  'guineapig',
  'marmot',
  'mochi',
  'fox',
  'condor',
];

export const CRITTER_FRAME_COUNT = 4;

const cache = new Map<CritterArtId, HTMLImageElement>();
let started = false;

export function critterStripSrc(id: CritterArtId): string {
  return `/art/critter-cup/anim-${id}.webp`;
}

export function preloadCritterCupArt(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  for (const id of CRITTER_ART_IDS) {
    const img = new Image();
    img.src = critterStripSrc(id);
    cache.set(id, img);
  }
}

export function getCritterStrip(id: CritterArtId): HTMLImageElement | null {
  if (!started) preloadCritterCupArt();
  const img = cache.get(id);
  if (!img || !img.complete || img.naturalWidth === 0) return null;
  return img;
}
