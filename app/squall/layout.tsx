import type { Metadata } from 'next';
export const metadata: Metadata = {
  title: 'Squall · Dora & Enzo’s Arcade',
  description: 'A Sumatra squall is ninety seconds from an HDB block in Ang Mo Kio. Dora climbs the outside, pole to pole, grabbing the washing; Enzo runs the corridors inside, pushing poles out as bridges and pulling them in.',
};
export default function SquallLayout({ children }: { children: React.ReactNode }) { return children; }
