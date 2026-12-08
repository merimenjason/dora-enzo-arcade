import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Defense of the Ancient Gourd — Dora & Enzo Arcade',
  description:
    'A 2.5D 3v3 Dota 2 Chinchilla MOBA starring Dora, Enzo, Master Yuzu, Pygmy Spike, Sugar Glider, and Captain Marmot. Last-hit, deny, contest River Runes, slay Roshan, and destroy the Dire Ancient!',
};

export default function AncientGourdLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}
