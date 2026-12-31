// A Nice Quiet Hill: the town as it was this morning, kept in the browser, so that nobody loses it.
import { create, type Game } from '@/lib/hill-game';

const KEY = 'nice-quiet-hill';
export function keep(g: Game) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...g, ev: [] }));
  } catch {
    // no room, or not allowed: then the town lasts as long as the page
  }
}
export function kept(): Game | null {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Game | null;
    if (!o || o.v !== 1 || !(o.day >= 2) || !Array.isArray(o.houses)) return null;
    // what has been added to the rules since then gets its first value
    const n = create(1);
    return { ...n, ...o, ties: o.ties ?? Array.from({ length: o.joinedUp ?? 0 }, (_, k) => k), nose: { ...n.nose, ...o.nose }, ups: { ...n.ups, ...o.ups }, stats: { ...n.stats, ...o.stats }, ev: [] };
  } catch {
    return null;
  }
}
export function forget() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // nothing was kept
  }
}
