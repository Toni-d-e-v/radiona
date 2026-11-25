import { redirect } from 'next/navigation';
import { FileStack } from 'lucide-react';
import { listTemplates } from '@radiona/db';
import { requireStaff, isOwnerAdmin } from '@/lib/guards';
import { ActionForm } from '@/components/ui/ActionForm';
import { deleteTemplateAction } from '@/server/template-actions';
import { Button, Card, EmptyState, PageHeader } from '@/components/ui';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Templates' };

export default async function TemplatesPage() {
  const actor = await requireStaff();
  if (!isOwnerAdmin(actor)) redirect('/dashboard');

  const templates = await listTemplates(actor.orgId);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageHeader
        title="Project templates"
        meta={
          <span className="text-ink-muted">Reusable blueprints of a project’s pages and tasks</span>
        }
      />

      {templates.length === 0 ? (
        <EmptyState
          icon={FileStack}
          title="No templates yet"
          description="Open a project and choose “Save as template” to capture its page tree and task set."
        />
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {templates.map((template) => (
              <li key={template.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[0.8125rem] font-medium text-ink">{template.name}</p>
                  {template.description ? (
                    <p className="mt-0.5 text-xs text-ink-muted">{template.description}</p>
                  ) : null}
                </div>
                <ActionForm
                  action={deleteTemplateAction}
                  confirm={{
                    title: `Delete ${template.name}?`,
                    body: 'Projects already created from it are not affected.',
                    confirmLabel: 'Delete template',
                  }}
                >
                  <input type="hidden" name="templateId" value={template.id} />
                  <Button type="submit" variant="ghost" size="sm" className="text-danger">
                    Delete
                  </Button>
                </ActionForm>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
