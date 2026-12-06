/**
 * Whisker Smash: Pickleball Overdrive — Painted Anime Art & Cut-In Portrait Loader
 */

export type WsArtKey =
  | 'portrait-dora'
  | 'portrait-enzo'
  | 'portrait-duo'
  | 'portrait-rooftop'
  | 'portrait-hawker'
  | 'portrait-onsen'
  | 'portrait-bellspire'
  | 'portrait-skydome';

const SOURCES: Record<WsArtKey, string> = {
  'portrait-dora': '/art/whisker-smash/portrait-dora.webp',
  'portrait-enzo': '/art/whisker-smash/portrait-enzo.webp',
  'portrait-duo': '/art/whisker-smash/portrait-duo.webp',
  'portrait-rooftop': '/art/whisker-smash/portrait-rooftop.webp',
  'portrait-hawker': '/art/whisker-smash/portrait-hawker.webp',
  'portrait-onsen': '/art/whisker-smash/portrait-onsen.webp',
  'portrait-bellspire': '/art/whisker-smash/portrait-bellspire.webp',
  'portrait-skydome': '/art/whisker-smash/portrait-skydome.webp',
};

const cache = new Map<WsArtKey, HTMLImageElement>();
let started = false;

export function preloadWhiskerSmashArt(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  for (const [k, src] of Object.entries(SOURCES) as Array<[WsArtKey, string]>) {
    const img = new Image();
    img.src = src;
    cache.set(k, img);
  }
}

if (typeof window !== 'undefined') {
  preloadWhiskerSmashArt();
}

export function getWhiskerSmashArt(key: WsArtKey): HTMLImageElement | null {
  if (!started) preloadWhiskerSmashArt();
  const img = cache.get(key);
  if (img && img.complete && img.naturalWidth > 0) return img;
  return null;
}

export function portraitSrc(key: WsArtKey): string {
  return SOURCES[key];
}
