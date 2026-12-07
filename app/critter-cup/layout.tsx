import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: "Critter Cup: Rodent Rumble — Dora & Enzo's Arcade",
  description:
    'Draft, merge, and battle a 5-rodent squad starring Dora and Enzo across a 10-round tournament auto-battler with 6 shop tiers, snacks, gear perks, synergies, and 60fps painted animations.',
};

export default function CritterCupLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}
