import type { Metadata } from 'next';
import { Bricolage_Grotesque, Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const display = Bricolage_Grotesque({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-display',
  display: 'swap',
});
const sans = Inter({ subsets: ['latin', 'latin-ext'], variable: '--font-sans', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap' });

export const metadata: Metadata = {
  title: 'radiona — the open-source workspace for agencies',
  description:
    'Documents, tasks, time tracking, invoices and a client portal in one place. Self-hosted, free and open source under AGPL-3.0.',
  openGraph: {
    title: 'radiona — the open-source workspace for agencies',
    description:
      'Run your client work on your own server: live documents, tasks, time, invoices and a client portal. Free under AGPL-3.0.',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
