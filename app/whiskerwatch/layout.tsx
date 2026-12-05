import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Whiskerwatch: Rodent Bastion · Dora & Enzo’s Arcade',
  description:
    'Hand-painted RTS mazing tower defense starring Dora, Enzo, and an all-star crew of pet rodent towers across three Andean sanctuaries.',
};

export default function WhiskerwatchLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
