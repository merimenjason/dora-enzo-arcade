/**
 * Whiskerwatch: Rodent Bastion — Painted Storybook Art & Multi-Frame Animation Loader
 * Preloads 3 painted sanctuary maps, portrait icons, 11 multi-frame animation strips
 * (fox, armadillo, owl, condor, chinchilla, hamster, gerbil, guineapig, capybara,
 * glider, hedgehog), and 8 Dora & Enzo hero idle/run/sprint/skill frames.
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
  | 'rodent-glider'
  | 'rodent-hedgehog'
  | 'prop-haywall'
  | 'foe-fox'
  | 'foe-armadillo'
  | 'foe-owl'
  | 'foe-condor'
  | 'anim-fox'
  | 'anim-armadillo'
  | 'anim-owl'
  | 'anim-condor'
  | 'anim-chinchilla'
  | 'anim-hamster'
  | 'anim-gerbil'
  | 'anim-guineapig'
  | 'anim-capybara'
  | 'anim-glider'
  | 'anim-hedgehog'
  | 'dora-idle'
  | 'dora-run'
  | 'dora-sprint'
  | 'dora-volley'
  | 'enzo-idle'
  | 'enzo-run'
  | 'enzo-charge'
  | 'enzo-slam';

export const ANIM_FRAME_COUNTS: Partial<Record<WwArtKey, number>> = {
  'anim-fox': 4,
  'anim-armadillo': 4,
  'anim-owl': 4,
  'anim-condor': 4,
  'anim-chinchilla': 3,
  'anim-hamster': 4,
  'anim-gerbil': 4,
  'anim-guineapig': 4,
  'anim-capybara': 4,
  'anim-glider': 4,
  'anim-hedgehog': 4,
};

const SOURCES: Record<WwArtKey, string> = {
  'map-courtyard': '/art/whiskerwatch/map-courtyard.webp',
  'map-falls': '/art/whiskerwatch/map-falls.webp',
  'map-summit': '/art/whiskerwatch/map-summit.webp',
  'rodent-chinchilla': '/art/whiskerwatch/rodent-chinchilla.webp',
  'rodent-hamster': '/art/whiskerwatch/rodent-hamster.webp',
  'rodent-gerbil': '/art/whiskerwatch/rodent-gerbil.webp',
  'rodent-guineapig': '/art/whiskerwatch/rodent-guineapig.webp',
  'rodent-capybara': '/art/whiskerwatch/rodent-capybara.webp',
  'rodent-glider': '/art/whiskerwatch/rodent-glider.webp',
  'rodent-hedgehog': '/art/whiskerwatch/rodent-hedgehog.webp',
  'prop-haywall': '/art/whiskerwatch/prop-haywall.webp',
  'foe-fox': '/art/whiskerwatch/foe-fox.webp',
  'foe-armadillo': '/art/whiskerwatch/foe-armadillo.webp',
  'foe-owl': '/art/whiskerwatch/foe-owl.webp',
  'foe-condor': '/art/whiskerwatch/foe-condor.webp',
  'anim-fox': '/art/whiskerwatch/anim-fox.webp',
  'anim-armadillo': '/art/whiskerwatch/anim-armadillo.webp',
  'anim-owl': '/art/whiskerwatch/anim-owl.webp',
  'anim-condor': '/art/whiskerwatch/anim-condor.webp',
  'anim-chinchilla': '/art/whiskerwatch/anim-chinchilla.webp',
  'anim-hamster': '/art/whiskerwatch/anim-hamster.webp',
  'anim-gerbil': '/art/whiskerwatch/anim-gerbil.webp',
  'anim-guineapig': '/art/whiskerwatch/anim-guineapig.webp',
  'anim-capybara': '/art/whiskerwatch/anim-capybara.webp',
  'anim-glider': '/art/whiskerwatch/anim-glider.webp',
  'anim-hedgehog': '/art/whiskerwatch/anim-hedgehog.webp',
  'dora-idle': '/art/iron-whisker/hero-dora-idle.webp',
  'dora-run': '/art/iron-whisker/hero-dora-run.webp',
  'dora-sprint': '/art/whiskerwatch/hero-dora-sprint.webp',
  'dora-volley': '/art/whiskerwatch/hero-dora-volley.webp',
  'enzo-idle': '/art/iron-whisker/hero-enzo-idle.webp',
  'enzo-run': '/art/iron-whisker/hero-enzo-run.webp',
  'enzo-charge': '/art/whiskerwatch/hero-enzo-charge.webp',
  'enzo-slam': '/art/whiskerwatch/hero-enzo-slam.webp',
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
  kind:
    | 'wall'
    | 'chinchilla'
    | 'hamster'
    | 'gerbil'
    | 'guineapig'
    | 'capybara'
    | 'glider'
    | 'hedgehog',
): string {
  if (kind === 'wall') return SOURCES['prop-haywall'];
  return SOURCES[`rodent-${kind}`];
}
