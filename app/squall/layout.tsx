import type { Metadata } from 'next';
export const metadata: Metadata = {
  title: 'Squall · Dora & Enzo’s Arcade',
  description: 'A Sumatra squall is ninety seconds from an HDB block in Ang Mo Kio. Dora climbs the outside, pole to pole, grabbing the washing and handing it in at Enzo’s lit window before the rain gets it.',
};
export default function SquallLayout({ children }: { children: React.ReactNode }) { return children; }
