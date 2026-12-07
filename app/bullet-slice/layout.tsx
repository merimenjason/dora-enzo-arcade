import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: "Bullet Slice — Dora & Enzo's Arcade",
  description:
    'Synth-noir 1-hit slow-mo katana action starring Dora & Enzo. Bend time, deflect bullets back at enemies, shatter neon glass, defeat Samurai Iron-Beak, and watch automatic 1× real-time replays.',
};

export default function BulletSliceLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}
