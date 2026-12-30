'use client';
import Cabinet from '@/components/cabinet';
import { create, step, levels } from '@/lib/bao-belt-game';
import { draw } from '@/lib/bao-belt-scene';
const game = {
  slug: 'bao-belt',
  title: 'Bao Belt',
  genre: 'Kitchen rush',
  accent: '#ffad82',
  tip: 'Match the highlighted bao. Each order adds time. A wrong bun costs two seconds.',
  goal: 'Serve every ticket without a mistake for three stars.',
  controls: 'Left / Right choose · Space packs · X brakes after 3 orders',
  create,
  step,
  levels,
  draw,
};
export default function Page() {
  return <Cabinet game={game} />;
}
