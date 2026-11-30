import { DocsNav } from '@/components/DocsNav';
import { SiteFooter, SiteHeader } from '@/components/SiteChrome';
import { DOC_GROUPS } from '@/docs';

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <SiteHeader />
      <div className="mx-auto grid w-full max-w-page flex-1 gap-10 px-5 py-12 sm:px-8 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-14">
        <aside>
          <details className="group rounded-lg border border-rule bg-plaster px-4 py-3 lg:hidden">
            <summary className="cursor-pointer list-none font-medium [&::-webkit-details-marker]:hidden">
              Browse the documentation
            </summary>
            <div className="pt-4">
              <DocsNav groups={DOC_GROUPS} />
            </div>
          </details>
          <div className="sticky top-24 hidden lg:block">
            <DocsNav groups={DOC_GROUPS} />
          </div>
        </aside>
        <main className="min-w-0">{children}</main>
      </div>
      <SiteFooter />
    </div>
  );
}
