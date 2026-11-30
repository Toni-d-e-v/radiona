import type { Metadata } from 'next';
import { Landing } from '@/components/Landing';
import { COPY } from '@/copy';

export const metadata: Metadata = {
  title: 'radiona — radni prostor otvorenog koda za agencije',
  description:
    'Dokumenti, zadaci, sati, računi i portal za klijente na jednom mjestu. Na vašem serveru, besplatno pod AGPL-3.0.',
  alternates: { canonical: '/hr', languages: { en: '/' } },
  openGraph: {
    title: 'radiona — radni prostor otvorenog koda za agencije',
    description:
      'Dokumenti, zadaci, sati, računi i portal za klijente. Na vašem serveru, besplatno.',
    locale: 'hr_HR',
    images: ['/og.png'],
  },
};

export default function LandingHr() {
  return <Landing copy={COPY.hr} />;
}
