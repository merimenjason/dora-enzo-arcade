import type { Metadata } from 'next';
export const metadata: Metadata = {
  title: 'Lend Me Your Thunder · Dora & Enzo’s Arcade',
  description: 'Catch a bolt out of the sky, throw it into the crowd and watch it jump. Five storms, five beasts, and blue sky behind the last one.',
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
