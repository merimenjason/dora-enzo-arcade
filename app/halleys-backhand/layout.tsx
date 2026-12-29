import type { Metadata } from 'next';
export const metadata: Metadata = {
  title: 'Halley’s Backhand · Dora & Enzo’s Arcade',
  description:
    'A sport played on the moon with a comet. Every hit makes it hotter, and nobody wants to be under it when it goes.',
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
