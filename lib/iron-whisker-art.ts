/**
 * Iron Whisker Express — Painted Storybook Art Loader
 * Preloads all 22 hand-painted gouache `.webp` assets from `/art/iron-whisker/`.
 */

import type { CarKind } from './iron-whisker-game';

export type ArtKey =
  | 'bg-viaduct'
  | 'bg-canyon'
  | 'bg-storm'
  | 'bg-depot'
  | `car-${CarKind}`
  | 'hero-dora-idle'
  | 'hero-dora-run'
  | 'hero-enzo-idle'
  | 'hero-enzo-run'
  | 'enemy-fox'
  | 'enemy-owl'
  | 'enemy-badger'
  | 'boss-cougar';

const ALL_KEYS: ArtKey[] = [
  'bg-viaduct',
  'bg-canyon',
  'bg-storm',
  'bg-depot',
  'car-locomotive',
  'car-mortar',
  'car-kettle',
  'car-caboose',
  'car-roaster',
  'car-magnet',
  'car-grinder',
  'car-tesla',
  'car-dustbath',
  'car-springboard',
  'hero-dora-idle',
  'hero-dora-run',
  'hero-enzo-idle',
  'hero-enzo-run',
  'enemy-fox',
  'enemy-owl',
  'enemy-badger',
  'boss-cougar',
];

const cache = new Map<ArtKey, HTMLImageElement>();
let started = false;

export function preloadIronWhiskerArt(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  for (const key of ALL_KEYS) {
    const img = new Image();
    img.decoding = 'async';
    img.src = `/art/iron-whisker/${key}.webp`;
    img.onload = () => {
      cache.set(key, img);
    };
  }
}

export function getIronWhiskerArt(key: ArtKey): HTMLImageElement | null {
  if (!started) preloadIronWhiskerArt();
  const img = cache.get(key);
  if (img && img.complete && img.naturalWidth > 0) return img;
  return null;
}
