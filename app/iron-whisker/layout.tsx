import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Iron Whisker Express · Dora & Enzo’s Arcade',
  description:
    'Snowpiercer meets FTL meets Balatro: Dora and Enzo run a modular brass steam train through predator territory, chaining train-car synergies and battling the Iron Cougar Dreadnought.',
};

export default function IronWhiskerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
