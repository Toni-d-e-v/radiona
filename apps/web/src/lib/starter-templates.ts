import 'server-only';
import {
  getStarterTemplate,
  type StarterPage,
  type TemplatePage,
  type TemplateStructure,
} from '@radiona/shared';
import { markdownToDocument } from './import-document';

async function toPage(page: StarterPage): Promise<TemplatePage> {
  const { content, text } = await markdownToDocument(page.markdown);
  return {
    title: page.title,
    icon: page.icon,
    visibility: page.visibility,
    content,
    contentText: text,
    children: await Promise.all((page.children ?? []).map(toPage)),
  };
}

/** A built-in starter as the structure project creation clones; null for an unknown id. */
export async function starterStructure(id: string): Promise<TemplateStructure | null> {
  const starter = getStarterTemplate(id);
  if (!starter) return null;
  return {
    pages: await Promise.all(starter.pages.map(toPage)),
    tasks: starter.tasks,
  };
}
