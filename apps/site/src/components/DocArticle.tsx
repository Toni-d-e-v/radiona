import Link from 'next/link';
import { ALL_DOCS, type RenderedDoc } from '@/docs';
import { GITHUB_URL } from '@/lib';

/** One documentation page: the text, what's on it, and the way onward. */
export function DocArticle({ doc }: { doc: RenderedDoc }) {
  const index = ALL_DOCS.findIndex((d) => d.slug === doc.slug);
  const prev = ALL_DOCS[index - 1];
  const next = ALL_DOCS[index + 1];

  return (
    <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_13rem]">
      <article className="min-w-0">
        <h1 className="font-display text-[clamp(2.1rem,4vw,2.9rem)] font-semibold leading-[1.05] tracking-[-0.03em]">
          {doc.title}
        </h1>
        <div className="doc-prose mt-8" dangerouslySetInnerHTML={{ __html: doc.html }} />

        <div className="mt-14 flex flex-wrap justify-between gap-4 border-t border-rule pt-6 text-[15px]">
          {prev ? (
            <Link href={`/docs/${prev.slug}`} className="group flex flex-col">
              <span className="text-[13px] text-graphite-faint">Previous</span>
              <span className="font-medium group-hover:text-indigo">{prev.title}</span>
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link href={`/docs/${next.slug}`} className="group flex flex-col text-right">
              <span className="text-[13px] text-graphite-faint">Next</span>
              <span className="font-medium group-hover:text-indigo">{next.title}</span>
            </Link>
          ) : null}
        </div>
        <a
          href={`${GITHUB_URL}/edit/main/docs/${doc.slug}.md`}
          className="mt-6 inline-block text-[13.5px] text-graphite-faint underline-offset-4 hover:text-graphite hover:underline"
        >
          Improve this page on GitHub
        </a>
      </article>

      {doc.headings.length > 1 ? (
        <aside className="hidden xl:block">
          <div className="sticky top-24">
            <p className="pb-2 text-[13px] text-graphite-faint">On this page</p>
            <ul className="flex flex-col gap-1.5 text-[13.5px]">
              {doc.headings.map((heading) => (
                <li key={heading.id}>
                  <a href={`#${heading.id}`} className="text-graphite-soft hover:text-graphite">
                    {heading.text}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      ) : null}
    </div>
  );
}
