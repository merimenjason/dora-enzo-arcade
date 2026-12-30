'use client';
import Cabinet from '@/components/cabinet';
import { create, step, levels } from '@/lib/lotus-leap-game';
import { draw } from '@/lib/lotus-leap-scene';
const game = {
  slug: 'lotus-leap',
  title: 'Lotus Leap',
  genre: 'Lily pad puzzle',
  accent: '#aae98a',
  tip: 'Hop one pad at a time. Dots show visits left. Reach the flower last.',
  goal: 'Solve without hints or undo for three stars.',
  controls: 'Arrows hop · Space hints · X undoes',
  create,
  step,
  levels,
  draw,
};
export default function Page() {
  return <Cabinet game={game} />;
}
