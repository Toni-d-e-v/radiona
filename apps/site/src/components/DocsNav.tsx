'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib';

export function DocsNav({
  groups,
}: {
  groups: { title: string; docs: { slug: string; title: string }[] }[];
}) {
  const path = usePathname().replace(/\/$/, '');
  const current = path === '/docs' ? 'getting-started' : path.split('/').pop();
  return (
    <nav aria-label="Documentation" className="flex flex-col gap-6 text-[14.5px]">
      {groups.map((group) => (
        <div key={group.title}>
          <p className="pb-2 font-display text-[15px] font-semibold">{group.title}</p>
          <ul className="flex flex-col border-l border-rule">
            {group.docs.map((doc) => {
              const active = doc.slug === current;
              return (
                <li key={doc.slug}>
                  <Link
                    href={`/docs/${doc.slug}`}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      '-ml-px block border-l-2 py-1.5 pl-3.5 transition-colors',
                      active
                        ? 'border-indigo font-medium text-graphite'
                        : 'border-transparent text-graphite-soft hover:border-graphite-faint hover:text-graphite',
                    )}
                  >
                    {doc.title}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
