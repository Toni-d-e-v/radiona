import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { getPublicPageBySlug } from '@radiona/db';
import { canAccess } from '@radiona/shared';
import {
  isExpired,
  renderSnapshotHtml,
  unlockCookieName,
  unlockCookieValid,
} from '@/lib/public-page';
import { cn } from '@/lib/cn';
import { brandAccentStyle } from '@/lib/branding';
import { UnlockForm } from '@/components/public/UnlockForm';

export const dynamic = 'force-dynamic';

function excerpt(text: string | null): string {
  if (!text) return 'A page shared from radiona.';
  return text.replace(/\s+/g, ' ').trim().slice(0, 160);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = await getPublicPageBySlug(slug);
  if (!page || !page.published || page.visibility !== 'public') {
    return { title: 'Page unavailable' };
  }
  // Metadata is served before the gate below, so a locked or expired page gets none of its own.
  if (isExpired(page) || page.publicPasswordHash) {
    return { title: page.orgName, robots: { index: false } };
  }
  const title = `${page.title} · ${page.orgName}`;
  const description = excerpt(page.contentText);
  return {
    title,
    description,
    openGraph: { title, description, type: 'article', siteName: page.orgName },
    twitter: { card: 'summary', title, description },
  };
}

export default async function PublicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = await getPublicPageBySlug(slug);

  const available = page && page.published && page.visibility === 'public' && !isExpired(page);

  if (!page || !available) {
    return (
      <main className="density-comfortable flex min-h-screen flex-col items-center justify-center gap-3 bg-canvas px-6 text-center">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">
          Page unavailable
        </h1>
        <p className="max-w-sm text-sm text-ink-muted">
          This link is invalid, has been unpublished, or has expired. Ask whoever shared it for an
          up-to-date link.
        </p>
      </main>
    );
  }

  const jar = await cookies();
  const unlocked =
    !page.publicPasswordHash ||
    unlockCookieValid(slug, page.publicPasswordHash, jar.get(unlockCookieName(slug))?.value);

  // Authoritative gate: the same canAccess used everywhere else.
  const worldReadable = canAccess(
    null,
    {
      type: 'page',
      orgId: page.orgId,
      projectId: '',
      membership: null,
      visibility: page.visibility,
      published: page.published,
      authorId: null,
      publicUnlocked: unlocked,
      publicExpired: isExpired(page),
    },
    'read',
  );

  const brand = brandAccentStyle(page.primaryColor);

  if (!worldReadable) {
    return (
      <main
        className={cn(
          'density-comfortable flex min-h-screen flex-col items-center justify-center bg-canvas px-6',
          brand && 'brand-scope',
        )}
        style={brand}
      >
        <div className="w-full max-w-sm">
          <p className="mb-6 font-display text-base font-semibold tracking-tight text-ink">
            {page.orgName}
          </p>
          <div className="rounded-lg border border-line bg-surface p-6">
            <UnlockForm slug={slug} />
          </div>
        </div>
      </main>
    );
  }

  // Images and files in the document load through this page's own path, where the unlock
  // cookie applies and the brand domain serves them.
  // A public link never shows invoices or time: those render as placeholders.
  const html = (await renderSnapshotHtml(page.content, page.contentText, 'anonymous'))
    .replaceAll('src="/api/files/', `src="/p/${slug}/files/`)
    .replaceAll('href="/api/files/', `href="/p/${slug}/files/`);

  return (
    <div
      className={cn('density-comfortable min-h-screen bg-canvas', brand && 'brand-scope')}
      style={brand}
    >
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-2xl items-center px-6">
          <span className="flex items-center gap-2.5">
            <span className="size-2.5 rotate-45 rounded-[1px] bg-accent" aria-hidden />
            <span className="font-display text-base font-semibold tracking-tight text-ink">
              {page.orgName}
            </span>
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-6 py-14">
        <h1 className="font-display text-4xl font-semibold leading-tight tracking-tight text-ink">
          {page.title}
        </h1>
        <div className="mt-8 h-px w-12 bg-accent" aria-hidden />
        <article className="prose-radiona mt-8" dangerouslySetInnerHTML={{ __html: html }} />
      </main>

      <footer className="border-t border-line py-8">
        <p className="mx-auto max-w-2xl px-6 text-xs text-ink-subtle">
          Published by {page.orgName}.
        </p>
      </footer>
    </div>
  );
}
