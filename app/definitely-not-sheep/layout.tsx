import type { Metadata } from 'next';
export const metadata: Metadata = {
  title: 'Definitely Not Sheep · Dora & Enzo’s Arcade',
  description:
    'Three hundred sheep on each other’s shoulders, in the shape of a bull. The wolves are not sure what they are looking at.',
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
