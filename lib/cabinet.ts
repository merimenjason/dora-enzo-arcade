export type Key = 'left' | 'right' | 'up' | 'down' | 'a' | 'b';
export type Input = {
  held: Partial<Record<Key, boolean>>;
  tap: Partial<Record<Key, boolean>>;
  point?: { x: number; y: number };
};
export function initial(level: number) {
  return {
    level,
    t: 0,
    score: 0,
    status: 'play' as 'play' | 'won' | 'lost',
    stars: 0,
    events: [] as { x: number; y: number; text: string; bad: boolean }[],
  };
}
export type Run = ReturnType<typeof initial>;
export function signal(s: Run, x: number, y: number, text: string, bad = false) {
  s.events.push({ x, y, text, bad });
}
export function finish(s: Run, won: boolean, silver: boolean, gold: boolean) {
  s.status = won ? 'won' : 'lost';
  s.stars = won ? 1 + Number(silver) + Number(gold) : 0;
}
export const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));
export function random(seed: number) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
