import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Archive, FolderOpen, MoreHorizontal } from 'lucide-react';
import {
  actorHasProjectInClient,
  getClientById,
  listProjectsForActor,
  listProjectsForClient,
  listTemplates,
} from '@radiona/db';
import { canAccess } from '@radiona/shared';
import { requireStaff } from '@/lib/guards';
import { EditClientButton, NewProjectButton } from '@/components/workspace/forms';
import { NewFromTemplateButton } from '@/components/templates/forms';
import { archiveClientAction } from '@/server/workspace-actions';
import { ActionForm } from '@/components/ui/ActionForm';
import {
  ActionMenuItem,
  AppPage,
  Button,
  Card,
  EmptyState,
  Menu,
  PageHeader,
  StatusDot,
} from '@/components/ui';
import { SetCrumbs } from '@/components/shell/chrome';
import { projectStatusLabel, projectStatusTone } from '@/lib/status';

export const dynamic = 'force-dynamic';

export default async function ClientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireStaff();
  const { id } = await params;

  const client = await getClientById(id);
  if (!client || client.orgId !== actor.orgId) notFound();

  const hasProject = await actorHasProjectInClient(actor, client.id);
  if (
    !canAccess(
      actor,
      { type: 'client', orgId: actor.orgId, actorHasProjectInClient: hasProject },
      'read',
    )
  ) {
    notFound();
  }

  const canManage = canAccess(actor, { type: 'client', orgId: actor.orgId }, 'write');
  // A member sees only the projects they are on, not the client's whole list.
  const visible = new Set((await listProjectsForActor(actor)).map((project) => project.id));
  const projects = (await listProjectsForClient(client.id)).filter(
    (project) => canManage || visible.has(project.id),
  );
  const templates = canManage ? await listTemplates(actor.orgId) : [];

  return (
    <AppPage className="max-w-[60rem]">
      <SetCrumbs crumbs={[{ label: 'Clients', href: '/clients' }, { label: client.name }]} />
      <PageHeader
        title={client.name}
        meta={
          client.contactName || client.contactEmail ? (
            <>
              {client.contactName ? (
                <span className="text-ink-muted">{client.contactName}</span>
              ) : null}
              {client.contactEmail ? (
                <a
                  href={`mailto:${client.contactEmail}`}
                  className="text-accent-ink [overflow-wrap:anywhere] hover:underline"
                >
                  {client.contactEmail}
                </a>
              ) : null}
            </>
          ) : null
        }
        actions={
          canManage ? (
            <>
              <EditClientButton
                client={{
                  id: client.id,
                  name: client.name,
                  contactName: client.contactName,
                  contactEmail: client.contactEmail,
                  notes: client.notes,
                }}
              />
              {client.archivedAt ? (
                <ActionForm action={archiveClientAction}>
                  <input type="hidden" name="clientId" value={client.id} />
                  <input type="hidden" name="archived" value="false" />
                  <Button type="submit" variant="primary">
                    Restore
                  </Button>
                </ActionForm>
              ) : (
                <>
                  <NewFromTemplateButton clientId={client.id} templates={templates} />
                  <NewProjectButton clientId={client.id} />
                  <Menu
                    trigger={
                      <Button type="button" variant="ghost" aria-label="More actions">
                        <MoreHorizontal />
                      </Button>
                    }
                  >
                    <ActionMenuItem
                      action={archiveClientAction}
                      fields={{ clientId: client.id }}
                      className="text-danger"
                      confirm={{
                        title: `Archive ${client.name}?`,
                        body: 'The client and its projects leave every list, including the portal. Nothing is deleted — restore it from Clients → Archived.',
                        confirmLabel: 'Archive client',
                      }}
                    >
                      <Archive />
                      Archive
                    </ActionMenuItem>
                  </Menu>
                </>
              )}
            </>
          ) : null
        }
      />

      {client.notes && canManage ? (
        <p className="max-w-prose whitespace-pre-line text-ui text-ink-muted">{client.notes}</p>
      ) : null}

      {projects.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title="No projects yet"
          description={
            canManage
              ? 'Create a project to start adding documents, tasks, and time.'
              : 'Nothing has been shared with you under this client.'
          }
        />
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {projects.map((project) => (
              <li key={project.id}>
                <Link
                  href={`/projects/${project.id}`}
                  className="flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-surface-sunken"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-ui font-medium text-ink">
                      {project.name}
                    </span>
                    {project.description ? (
                      <span className="block truncate text-meta text-ink-muted">
                        {project.description}
                      </span>
                    ) : null}
                  </span>
                  <StatusDot
                    tone={projectStatusTone(project.status)}
                    className="shrink-0 text-meta"
                  >
                    {projectStatusLabel(project.status)}
                  </StatusDot>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </AppPage>
  );
}
