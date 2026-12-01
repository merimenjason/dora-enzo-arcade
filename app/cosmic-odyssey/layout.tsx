import type { Metadata } from 'next';

export const metadata: Metadata = {
  title:
    'Chinchilla Cosmic Odyssey: The Great Hay-Heist · Dora & Enzo’s Arcade',
  description:
    'Pilot The Sunflower Seed with Dora and Enzo across the Chinchilla Constellation, reel in glowing hay pellets with the Tractor Beam, crack Data-Vaults, and defeat Meowthra, the Feline Hoarder.',
};

export default function CosmicOdysseyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
