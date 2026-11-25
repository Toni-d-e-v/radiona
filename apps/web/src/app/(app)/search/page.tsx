import Link from 'next/link';
import { SearchIcon } from 'lucide-react';
import { searchAccessible } from '@radiona/db';
import { splitSnippet } from '@radiona/shared';
import { requireStaff } from '@/lib/guards';
import { AppPage, Badge, Button, Card, EmptyState, Input, PageHeader } from '@/components/ui';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Search' };

const TONE = { page: 'accent', task: 'info', comment: 'neutral' } as const;

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const actor = await requireStaff();
  const { q } = await searchParams;
  const query = q?.trim() ?? '';
  const results = query ? await searchAccessible(actor, query) : [];

  return (
    <AppPage width="prose">
      <PageHeader
        title="Search"
        meta={
          query ? (
            <span className="text-ink-muted">
              {results.length} {results.length === 1 ? 'result' : 'results'} for “{query}”
            </span>
          ) : (
            <span className="text-ink-muted">Pages, tasks, and comments you have access to</span>
          )
        }
      />

      <form className="flex gap-2">
        <Input
          name="q"
          defaultValue={query}
          autoFocus
          placeholder="Search pages, tasks, comments…"
          className="h-9 flex-1"
        />
        <Button type="submit" variant="primary" size="lg">
          Search
        </Button>
      </form>

      {!query ? null : results.length === 0 ? (
        <EmptyState
          icon={SearchIcon}
          title={`Nothing matches “${query}”`}
          description="Try a different word. Search only covers projects you can access."
        />
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {results.map((result) => (
              <li key={`${result.type}-${result.id}`} className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <Badge tone={TONE[result.type]}>{result.type}</Badge>
                  <Link href={result.link} className="font-medium text-ink hover:underline">
                    {result.title}
                  </Link>
                  <span className="truncate text-xs text-ink-subtle">· {result.projectName}</span>
                </div>
                {result.snippet ? (
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                    {splitSnippet(result.snippet).map((part, index) =>
                      part.match ? (
                        <mark key={index} className="bg-accent-weak font-semibold text-accent">
                          {part.text}
                        </mark>
                      ) : (
                        <span key={index}>{part.text}</span>
                      ),
                    )}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </AppPage>
  );
}
