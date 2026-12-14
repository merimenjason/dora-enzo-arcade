import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'The Battle Chins · Dora & Enzo’s Arcade',
  description: 'A Battle Cats-style 2D lane tower defense starring Dora, Enzo and their Toa Payoh buddies marching across Singapore.',
};

export default function BattleChinsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
