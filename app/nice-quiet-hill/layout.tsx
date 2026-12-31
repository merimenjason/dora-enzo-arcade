import type { Metadata } from 'next';
export const metadata: Metadata = {
  title: 'A Nice Quiet Hill · Dora & Enzo’s Arcade',
  description: 'A small town on a sunny hill. Put houses side by side, ring them, and buy a bell for the top.',
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
