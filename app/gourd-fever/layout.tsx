import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: "Gourd Fever — Dora & Enzo's Arcade",
  description:
    'Peggle × Balatro clockwork pegboard roguelike! Launch 6 specialty orbs across 10 spinning-gear boards, stack 18 rule-breaking Relics in Enzo’s Vault, and trigger slow-mo FEVER TIME!',
};

export default function GourdFeverLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}
