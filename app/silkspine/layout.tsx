import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Silkspine · Dora & Enzo’s Arcade',
  description:
    'Ukiyo-e ink-wash & Kintsugi gold-leaf grapple-slingshot action roguelite starring Dora & Enzo across four colossal painted guardians.',
};

export default function SilkspineLayout({ children }: { children: React.ReactNode }) {
  return children;
}
