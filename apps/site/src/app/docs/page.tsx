import { notFound } from 'next/navigation';
import { DocArticle } from '@/components/DocArticle';
import { loadDoc } from '@/docs';

export const metadata = { title: 'Documentation — radiona' };

/** The docs open on Getting started. */
export default async function DocsHome() {
  const doc = await loadDoc('getting-started');
  if (!doc) notFound();
  return <DocArticle doc={doc} />;
}
