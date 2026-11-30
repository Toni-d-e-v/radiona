import { describe, expect, it } from 'vitest';
import { createFromTemplateSchema, templateTaskSchema } from './schemas/workspace';
import {
  STARTER_TEMPLATES,
  getStarterTemplate,
  isStarterTemplateId,
  type StarterPage,
} from './starter-templates';

const allPages = (pages: StarterPage[]): StarterPage[] =>
  pages.flatMap((page) => [page, ...allPages(page.children ?? [])]);

describe('starter templates', () => {
  it('have unique ids the create-project form accepts', () => {
    const ids = STARTER_TEMPLATES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(isStarterTemplateId(id)).toBe(true);
      expect(getStarterTemplate(id)?.id).toBe(id);
      const parsed = createFromTemplateSchema.safeParse({
        clientId: '11111111-2222-4333-8444-555555555555',
        templateId: id,
        name: 'New project',
      });
      expect(parsed.success).toBe(true);
    }
  });

  it('every document has a title and content, every task is valid', () => {
    for (const template of STARTER_TEMPLATES) {
      expect(template.pages.length).toBeGreaterThan(0);
      for (const page of allPages(template.pages)) {
        expect(page.title.trim()).not.toBe('');
        expect(page.markdown.trim().length).toBeGreaterThan(20);
      }
      for (const task of template.tasks)
        expect(templateTaskSchema.safeParse(task).success).toBe(true);
    }
  });

  it('never stores secrets in client-visible pages', () => {
    for (const template of STARTER_TEMPLATES) {
      for (const page of allPages(template.pages)) {
        if (page.visibility === 'client' || page.visibility === 'public') {
          expect(page.markdown.toLowerCase()).not.toContain('password:');
        }
      }
    }
  });

  it('rejects ids that only look like starters', () => {
    expect(isStarterTemplateId('starter-../x')).toBe(false);
    expect(getStarterTemplate('starter-nope')).toBeUndefined();
  });
});
