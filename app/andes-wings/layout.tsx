import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Andes Wings: Skyline Gliders — Dora & Enzo Arcade',
  description:
    'Soar across 4 open-sky 3D Andean worlds as Dora & Enzo! Dive-to-swoop gliding, live 3D AI wingman, Whisker Graze combos, Aurora Borealis skies, and Zen Free-Flight.',
};

export default function AndesWingsLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}
