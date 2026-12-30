'use client';
import Cabinet from '@/components/cabinet';
import { create, step, levels } from '@/lib/sunspoke-game';
import { draw } from '@/lib/sunspoke-scene';
const game = {
  slug: 'sunspoke',
  title: 'Sunspoke',
  genre: 'Orbital defense',
  accent: '#ffbd5a',
  tip: 'Turn either shield into the dotted impact marker. Blue comets repair the sun.',
  goal: 'Keep all four hearts for three stars.',
  controls: 'Left / Right rotate · Space flares',
  create,
  step,
  levels,
  draw,
};
export default function Page() {
  return <Cabinet game={game} />;
}
