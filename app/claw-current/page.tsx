'use client';
import Cabinet from '@/components/cabinet';
import { create, step, levels } from '@/lib/claw-current-game';
import { draw } from '@/lib/claw-current-scene';
const game = {
  slug: 'claw-current',
  title: 'Claw & Current',
  genre: 'Deep sea salvage',
  accent: '#6ae5f2',
  tip: 'Tap a target or time the swing. Steer the catch past red mines on the way up.',
  goal: 'Beat the quota with four drops left for three stars.',
  controls: 'Space drops or recalls · Left / Right steer · X swings',
  create,
  step,
  levels,
  draw,
};
export default function Page() {
  return <Cabinet game={game} />;
}
