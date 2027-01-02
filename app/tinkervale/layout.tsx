import type { Metadata } from 'next';
import './tinkervale.css';

export const metadata: Metadata = {
  title: 'Tinkervale — Dora & Enzo Arcade',
  description:
    'Pilot Dora & Enzo across four handcrafted stop-motion miniature tabletop dioramas, placing kinetic brass contraptions, overclocks, and Rube-Goldberg combos against colossal wind-up bosses.',
};

export default function TinkervaleLayout({ children }: { children: React.ReactNode }) {
  return children;
}
