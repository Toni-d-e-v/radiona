import { Landing } from '@/components/Landing';
import { COPY } from '@/copy';

export const metadata = {
  alternates: { canonical: '/', languages: { hr: '/hr' } },
};

export default function LandingPage() {
  return <Landing copy={COPY.en} />;
}
