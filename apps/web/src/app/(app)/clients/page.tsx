import Link from 'next/link';
import { Building2 } from 'lucide-react';
import { listClientsForActor } from '@radiona/db';
import { canAccess } from '@radiona/shared';
import { requireStaff } from '@/lib/guards';
import { NewClientButton } from '@/components/workspace/forms';
import { AppPage, Button, Card, EmptyState, PageHeader } from '@/components/ui';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Clients' };

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ archived?: string }>;
}) {
  const actor = await requireStaff();
  const archived = (await searchParams).archived === '1';
  const clients = await listClientsForActor(actor, { archived });
  const canCreate = canAccess(actor, { type: 'client', orgId: actor.orgId }, 'write');

  return (
    <AppPage width="prose">
      <PageHeader
        title={archived ? 'Archived clients' : 'Clients'}
        meta={
          <span className="text-ink-muted">
            {clients.length} {clients.length === 1 ? 'client' : 'clients'}
          </span>
        }
        actions={
          canCreate ? (
            <>
              <Button asChild variant="ghost">
                <Link href={archived ? '/clients' : '/clients?archived=1'}>
                  {archived ? 'Active clients' : 'Archived'}
                </Link>
              </Button>
              <NewClientButton />
            </>
          ) : null
        }
      />

      {clients.length === 0 ? (
        <EmptyState
          icon={Building2}
          title={archived ? 'Nothing archived' : 'No clients yet'}
          description={
            canCreate
              ? 'Add your first client, then create projects under them.'
              : 'You’ll see clients here once you’re added to one of their projects.'
          }
          action={canCreate && !archived ? <NewClientButton /> : null}
        />
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {clients.map((client) => (
              <li key={client.id}>
                <Link
                  href={`/clients/${client.id}`}
                  className="flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-surface-sunken"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-ink">{client.name}</span>
                    {client.contactEmail ? (
                      <span className="block truncate text-xs text-ink-muted">
                        {client.contactEmail}
                      </span>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-xs text-ink-muted">
                    {client.projectCount} {client.projectCount === 1 ? 'project' : 'projects'}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </AppPage>
  );
}
