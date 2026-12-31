import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Crown of the Gasing · Dora & Enzo’s Arcade',
  description:
    'Whip-launch carved teak-and-brass gasing tops across seven handcrafted 3D diorama bowls, forge modular Crowns, Cores and Tips, and out-spin seven eccentric Master Spinners.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
