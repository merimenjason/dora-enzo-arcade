import type { Metadata } from 'next';
export const metadata: Metadata = {
  title: 'The Road Has Teeth · Dora & Enzo’s Arcade',
  description: 'Race a hot rod down the backs of four sky serpents, slide every bend, and be off before they bite.',
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
