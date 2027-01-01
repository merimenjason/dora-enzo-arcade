import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Goldvein · Dora & Enzo’s Arcade',
  description:
    'Pilot Dora and Enzo’s auger, carve your escape through living earth, and hunt seven guardians. Choose a rig, build a settlement and find the Heart of the Vein.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
