import { GITHUB_URL, SELF_HOST_GUIDE } from '@/lib';
import { COPY, type Copy } from '@/copy';

export function GitHubMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className={className} fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

function Logo() {
  return (
    <a
      href="/"
      className="flex items-center gap-2 font-display text-[19px] font-semibold tracking-[-0.02em]"
    >
      <span className="size-[11px] rotate-45 rounded-[2px] bg-indigo" aria-hidden />
      radiona
    </a>
  );
}

/** The bar at the top of every page of the site. */
export function SiteHeader({ copy = COPY.en }: { copy?: Copy }) {
  // Section links stay on the page in the reader's language.
  const base = copy.lang === 'hr' ? '/hr' : '';
  return (
    <header className="sticky top-0 z-40 border-b border-rule/70 bg-plaster/85 backdrop-blur">
      <nav
        aria-label="Main"
        className="mx-auto flex max-w-page items-center gap-6 px-5 py-3 sm:px-8"
      >
        <Logo />
        <span className="ml-auto hidden gap-6 text-[14.5px] text-graphite-soft md:flex">
          <a href={`${base}/#tour`} className="hover:text-graphite">
            {copy.nav.features}
          </a>
          <a href={`${base}/#visibility`} className="hover:text-graphite">
            {copy.nav.portal}
          </a>
          <a href={`${base}/#self-host`} className="hover:text-graphite">
            {copy.nav.selfHost}
          </a>
          <a href="/docs" className="hover:text-graphite">
            {copy.nav.docs}
          </a>
        </span>
        <a
          href={copy.nav.otherHref}
          hrefLang={copy.lang === 'hr' ? 'en' : 'hr'}
          className="hidden rounded-md px-2 py-1 text-[13.5px] text-graphite-soft hover:bg-plaster-deep hover:text-graphite sm:block"
        >
          {copy.nav.other}
        </a>
        <a
          href={GITHUB_URL}
          className="ml-auto flex items-center gap-2 rounded-lg bg-graphite px-3.5 py-2 text-[14px] font-medium text-paper transition-colors hover:bg-night md:ml-0"
        >
          <GitHubMark className="size-4" />
          GitHub
        </a>
      </nav>
    </header>
  );
}

export function SiteFooter({ copy = COPY.en }: { copy?: Copy }) {
  return (
    <footer className="bg-night text-[#9AA0AA]">
      <div className="mx-auto flex max-w-page flex-wrap items-center gap-x-6 gap-y-2 border-t border-white/10 px-5 py-6 text-[13.5px] sm:px-8">
        <span>{copy.footer.license}</span>
        <a href={GITHUB_URL} className="hover:text-white">
          {copy.footer.source}
        </a>
        <a href="/docs" className="hover:text-white">
          {copy.footer.docs}
        </a>
        <a href={SELF_HOST_GUIDE} className="hover:text-white">
          {copy.footer.selfHost}
        </a>
        <a href={`${GITHUB_URL}/issues`} className="hover:text-white">
          {copy.footer.issues}
        </a>
        <a
          href="https://www.dumancic.dev"
          className="group flex items-center gap-1.5 sm:ml-auto"
          title="Toni Dumančić"
        >
          <span>{copy.footer.madeBy}</span>
          <span className="font-medium text-white underline decoration-white/30 underline-offset-4 transition-colors group-hover:decoration-white">
            dumancic.dev
          </span>
        </a>
      </div>
    </footer>
  );
}
