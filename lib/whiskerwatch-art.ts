/**
 * Whiskerwatch: Rodent Bastion — Painted Storybook Art Loader
 * Preloads all 17 hand-painted gouache `.webp` assets (3 maps, 6 rodent structures,
 * 4 raiders/boss, and 4 Dora & Enzo hero sprites).
 */

export type WwArtKey =
  | 'map-courtyard'
  | 'map-falls'
  | 'map-summit'
  | 'rodent-chinchilla'
  | 'rodent-hamster'
  | 'rodent-gerbil'
  | 'rodent-guineapig'
  | 'rodent-capybara'
  | 'prop-haywall'
  | 'foe-fox'
  | 'foe-armadillo'
  | 'foe-owl'
  | 'foe-condor'
  | 'dora-idle'
  | 'dora-run'
  | 'enzo-idle'
  | 'enzo-run';

const SOURCES: Record<WwArtKey, string> = {
  'map-courtyard': '/art/whiskerwatch/map-courtyard.webp',
  'map-falls': '/art/whiskerwatch/map-falls.webp',
  'map-summit': '/art/whiskerwatch/map-summit.webp',
  'rodent-chinchilla': '/art/whiskerwatch/rodent-chinchilla.webp',
  'rodent-hamster': '/art/whiskerwatch/rodent-hamster.webp',
  'rodent-gerbil': '/art/whiskerwatch/rodent-gerbil.webp',
  'rodent-guineapig': '/art/whiskerwatch/rodent-guineapig.webp',
  'rodent-capybara': '/art/whiskerwatch/rodent-capybara.webp',
  'prop-haywall': '/art/whiskerwatch/prop-haywall.webp',
  'foe-fox': '/art/whiskerwatch/foe-fox.webp',
  'foe-armadillo': '/art/whiskerwatch/foe-armadillo.webp',
  'foe-owl': '/art/whiskerwatch/foe-owl.webp',
  'foe-condor': '/art/whiskerwatch/foe-condor.webp',
  'dora-idle': '/art/iron-whisker/hero-dora-idle.webp',
  'dora-run': '/art/iron-whisker/hero-dora-run.webp',
  'enzo-idle': '/art/iron-whisker/hero-enzo-idle.webp',
  'enzo-run': '/art/iron-whisker/hero-enzo-run.webp',
};

const cache = new Map<WwArtKey, HTMLImageElement>();
let started = false;

export function preloadWhiskerwatchArt(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  for (const [key, src] of Object.entries(SOURCES) as Array<
    [WwArtKey, string]
  >) {
    const img = new Image();
    img.src = src;
    cache.set(key, img);
  }
}

if (typeof window !== 'undefined') {
  preloadWhiskerwatchArt();
}

export function getWhiskerwatchArt(key: WwArtKey): HTMLImageElement | null {
  if (!started) preloadWhiskerwatchArt();
  const img = cache.get(key);
  if (img && img.complete && img.naturalWidth > 0) return img;
  return null;
}

export function buildKindArtSrc(
  kind: 'wall' | 'chinchilla' | 'hamster' | 'gerbil' | 'guineapig' | 'capybara',
): string {
  if (kind === 'wall') return SOURCES['prop-haywall'];
  return SOURCES[`rodent-${kind}`];
}
