import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Crown of the Gasing · Dora & Enzo’s Arcade',
  description:
    'Take Dora and Enzo through seven Singapore districts in The Midnight Run. Forge custom spinning tops, challenge 28 rivals and face a friend in a local duel.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
