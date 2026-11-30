'use client';

import { useEffect } from 'react';
import { Printer } from 'lucide-react';
import { Button } from '@/components/ui';

/** Opens the print dialog once the page has drawn, so "Save as PDF" is one step away. */
export function AutoPrint({ auto }: { auto: boolean }) {
  useEffect(() => {
    if (!auto) return;
    // Images inside the document must finish loading before the dialog freezes the page.
    const run = () => window.setTimeout(() => window.print(), 300);
    if (document.readyState === 'complete') run();
    else window.addEventListener('load', run, { once: true });
  }, [auto]);
  return (
    <Button type="button" variant="primary" onClick={() => window.print()}>
      <Printer />
      Print or save as PDF
    </Button>
  );
}
