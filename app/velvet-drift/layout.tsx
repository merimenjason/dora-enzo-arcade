import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: "Velvet Drift — Dora & Enzo's Arcade",
  description:
    'Carve 4 stylized 3D downhill mountain circuits in Dora & Enzo’s Kei-Drift Truck with slip-angle touge physics, Apex Clip sparks, Nitro Surge, live 3D Ghost racing, and Enzo’s Touge Garage.',
};

export default function VelvetDriftLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}
