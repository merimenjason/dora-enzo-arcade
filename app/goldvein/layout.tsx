import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Goldvein · Dora & Enzo’s Arcade',
  description:
    'Swim through hand-painted destructible earth in Dora & Enzo’s brass auger-pod, breach into the sky, stack 24 Relics and 6 Duo Evolutions, discover buried secrets, and vanquish four colossal painted bosses.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
