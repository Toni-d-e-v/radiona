import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DocArticle } from '@/components/DocArticle';
import { ALL_DOCS, loadDoc } from '@/docs';

export const dynamicParams = false;

export function generateStaticParams() {
  return ALL_DOCS.map((doc) => ({ slug: doc.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const doc = ALL_DOCS.find((d) => d.slug === slug);
  return { title: doc ? `${doc.title} — radiona docs` : 'radiona docs' };
}

export default async function DocPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const doc = await loadDoc(slug);
  if (!doc) notFound();
  return <DocArticle doc={doc} />;
}
