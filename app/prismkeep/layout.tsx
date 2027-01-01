import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Prismkeep · Dora & Enzo’s Arcade',
  description:
    'Alphonse Mucha Art-Nouveau stained-glass & brass astrolabe time-slice ricochet roguelite starring Dora & Enzo across four cathedral sanctums.',
};

export default function PrismkeepLayout({ children }: { children: React.ReactNode }) {
  return children;
}
