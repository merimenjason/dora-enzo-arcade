import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Lapis · Dora & Enzo’s Arcade', description: 'A peeling duel over a giant slab of rainbow kueh lapis. Take a sheet, see what it uncovers, and leave your rival the crumbs.' };
export default function LapisLayout({ children }: { children: React.ReactNode }) { return children; }
