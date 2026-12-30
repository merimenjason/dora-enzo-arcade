'use client';
import Cabinet from '@/components/cabinet';
import { create, step, levels } from '@/lib/copper-canyon-game';
import { draw } from '@/lib/copper-canyon-scene';
const game = {
  slug: 'copper-canyon',
  title: 'Copper Canyon',
  genre: 'Mine cart runner',
  accent: '#ffce60',
  tip: 'Switch away from red gates. Jump over rocks. Duck under striped beams.',
  goal: 'Keep all hearts and collect 90% of the ore for three stars.',
  controls: 'Left / Right switch · Space jumps · Hold Down to duck',
  create,
  step,
  levels,
  draw,
};
export default function Page() {
  return <Cabinet game={game} />;
}
