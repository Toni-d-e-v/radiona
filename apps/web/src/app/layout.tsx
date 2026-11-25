import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { ThemeScript } from '@/components/shell/ThemeToggle';
import { ToastProvider } from '@/components/ui/Toast';
import './globals.css';

/**
 * Fonts are self-hosted at build time by next/font — no runtime CDN call, which
 * matters for an app that runs on someone else's server.
 */
const sans = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const mono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'radiona',
    template: '%s · radiona',
  },
  description: 'Self-hosted client workspace for agencies.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body className={`${sans.variable} ${mono.variable} min-h-screen`}>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[200] focus:rounded focus:border focus:border-line focus:bg-surface-raised focus:px-3 focus:py-2 focus:text-ui focus:text-ink focus:shadow-pop"
        >
          Skip to content
        </a>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
