import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: "Whisker Smash: Pickleball Overdrive — Dora & Enzo's Arcade",
  description:
    'Neo-shonen cel-shaded anime pickleball starring Dora and Enzo. Master Kitchen dinks, Just-Frame Clash Parries, manga cut-in superpowers, and a 5-chapter Story Mode.',
};

export default function WhiskerSmashLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}
