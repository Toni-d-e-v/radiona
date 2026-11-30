import { redirect } from 'next/navigation';
import { CheckSquare, FileText, LibraryBig, MoreHorizontal, Trash2 } from 'lucide-react';
import { listClientsForActor, listProjectsForActor, listTemplates } from '@radiona/db';
import {
  canAccess,
  STARTER_TEMPLATES,
  templateStructureSchema,
  type StarterPage,
  type TemplatePage,
} from '@radiona/shared';
import { requireStaff } from '@/lib/guards';
import { deleteTemplateAction } from '@/server/template-actions';
import { NewTemplateButton, UseTemplateButton } from '@/components/templates/forms';
import {
  ActionMenuItem,
  AppPage,
  Button,
  Card,
  EmptyState,
  Menu,
  PageHeader,
  RelativeDate,
} from '@/components/ui';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Templates' };

const PREVIEW = 4;

function flattenStarter(pages: StarterPage[]): string[] {
  return pages.flatMap((page) => [page.title, ...flattenStarter(page.children ?? [])]);
}

function flatten(pages: TemplatePage[]): string[] {
  return pages.flatMap((page) => [page.title, ...flatten(page.children)]);
}

export default async function TemplatesPage() {
  const actor = await requireStaff();
  if (!canAccess(actor, { type: 'org', orgId: actor.orgId }, 'write')) redirect('/dashboard');

  const [rows, projects, clients] = await Promise.all([
    listTemplates(actor.orgId),
    listProjectsForActor(actor),
    listClientsForActor(actor),
  ]);
  const templates = rows.map((row) => {
    const parsed = templateStructureSchema.safeParse(row.structure);
    return {
      ...row,
      pages: parsed.success ? flatten(parsed.data.pages) : [],
      tasks: parsed.success ? parsed.data.tasks.map((task) => task.title) : [],
    };
  });
  const clientOptions = clients.map((client) => ({ id: client.id, name: client.name }));
  const newTemplate =
    projects.length > 0 ? (
      <NewTemplateButton
        projects={projects.map((project) => ({
          id: project.id,
          name: `${project.name} (${project.clientName})`,
        }))}
      />
    ) : null;

  return (
    <AppPage>
      <PageHeader
        title="Templates"
        meta={
          <span className="text-ink-muted">
            Start a project with its documents and tasks already in place.
          </span>
        }
        actions={newTemplate}
      />

      <section aria-labelledby="starters" className="flex flex-col gap-3">
        <div>
          <h2 id="starters" className="text-h3 text-ink">
            Starter templates
          </h2>
          <p className="mt-0.5 text-meta text-ink-muted">
            Built in, with documents already written. Make a project from one, adjust it, and save
            it as your own.
          </p>
        </div>
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {STARTER_TEMPLATES.map((starter) => (
            <li key={starter.id} className="min-w-0">
              <Card className="flex h-full flex-col">
                <div className="px-4 pt-4">
                  <h3 className="text-h3 text-ink">{starter.name}</h3>
                  <p className="mt-0.5 text-meta text-ink-muted">{starter.description}</p>
                </div>
                <div className="grid flex-1 grid-cols-2 gap-4 p-4">
                  <Contents icon={FileText} one="document" items={flattenStarter(starter.pages)} />
                  <Contents
                    icon={CheckSquare}
                    one="task"
                    items={starter.tasks.map((task) => task.title)}
                  />
                </div>
                {clientOptions.length > 0 ? (
                  <div className="border-t border-line px-4 py-3">
                    <UseTemplateButton
                      template={{ id: starter.id, name: starter.name }}
                      clients={clientOptions}
                    />
                  </div>
                ) : null}
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <h2 className="text-h3 text-ink">Your templates</h2>

      {templates.length === 0 ? (
        <EmptyState
          icon={LibraryBig}
          title="No templates yet"
          description={
            newTemplate
              ? 'Save a project you’d repeat. Its documents and tasks become the starting point for the next one.'
              : 'Templates are made from a project. Create one under a client first.'
          }
          action={newTemplate}
        />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {templates.map((template) => (
            <li key={template.id} className="min-w-0">
              <Card className="flex h-full flex-col">
                <div className="flex items-start gap-2 px-4 pt-4">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-h3 text-ink [overflow-wrap:anywhere]">{template.name}</h2>
                    <p className="mt-0.5 text-meta text-ink-muted">
                      {template.description || (
                        <>
                          Saved <RelativeDate date={template.createdAt} />
                        </>
                      )}
                    </p>
                  </div>
                  <Menu
                    trigger={
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`More actions for ${template.name}`}
                      >
                        <MoreHorizontal />
                      </Button>
                    }
                  >
                    <ActionMenuItem
                      action={deleteTemplateAction}
                      fields={{ templateId: template.id }}
                      className="text-danger"
                      confirm={{
                        title: `Delete ${template.name}?`,
                        body: 'Projects already created from it are not affected.',
                        confirmLabel: 'Delete template',
                      }}
                    >
                      <Trash2 />
                      Delete template
                    </ActionMenuItem>
                  </Menu>
                </div>

                <div className="grid flex-1 grid-cols-2 gap-4 p-4">
                  <Contents icon={FileText} one="document" items={template.pages} />
                  <Contents icon={CheckSquare} one="task" items={template.tasks} />
                </div>

                {clientOptions.length > 0 ? (
                  <div className="border-t border-line px-4 py-3">
                    <UseTemplateButton
                      template={{ id: template.id, name: template.name }}
                      clients={clientOptions}
                    />
                  </div>
                ) : null}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </AppPage>
  );
}

/** What you get, by name — a count alone can't tell two templates apart. */
function Contents({
  icon: Icon,
  one,
  items,
}: {
  icon: React.ComponentType<{ className?: string }>;
  one: string;
  items: string[];
}) {
  const rest = items.length - PREVIEW;
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-1.5 text-meta font-medium text-ink">
        <Icon className="size-3.5 shrink-0 text-ink-subtle" />
        {items.length === 0
          ? `No ${one}s`
          : `${items.length} ${one}${items.length === 1 ? '' : 's'}`}
      </p>
      <ul className="mt-1.5 flex flex-col gap-0.5 text-meta text-ink-muted">
        {items.slice(0, PREVIEW).map((item, index) => (
          <li key={index} className="truncate" title={item}>
            {item}
          </li>
        ))}
        {rest > 0 ? <li className="text-ink-subtle">and {rest} more</li> : null}
      </ul>
    </div>
  );
}
