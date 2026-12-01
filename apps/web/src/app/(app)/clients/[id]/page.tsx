import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  Archive,
  FolderOpen,
  Globe,
  Mail,
  MapPin,
  MoreHorizontal,
  Phone,
  Receipt,
  UserRound,
} from 'lucide-react';
import {
  actorHasProjectInClient,
  getClientById,
  getOrganizationById,
  listClientPendingInvites,
  listClientPortalUsers,
  listInvoices,
  listProjectsForActor,
  listProjectsForClient,
  listTemplates,
  listProjectRates,
  listUnbilledEntries,
  listClientMembers,
  listClientMemberCandidates,
} from '@radiona/db';
import { canAccess, formatMoney, STARTER_TEMPLATES } from '@radiona/shared';
import { requireStaff } from '@/lib/guards';
import {
  EditClientButton,
  InviteClientButton,
  NewProjectButton,
} from '@/components/workspace/forms';
import { NewFromTemplateButton } from '@/components/templates/forms';
import { NewInvoiceButton } from '@/components/invoices/NewInvoiceButton';
import { ImageUpload } from '@/components/images/ImageUpload';
import { archiveClientAction } from '@/server/workspace-actions';
import { ActionForm } from '@/components/ui/ActionForm';
import {
  ActionMenuItem,
  AppPage,
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Menu,
  RelativeDate,
  Section,
  StatusDot,
} from '@/components/ui';
import { SetCrumbs } from '@/components/shell/chrome';
import { toBillable } from '@/lib/billable';
import {
  formatDay,
  formatMinutes,
  invoiceDisplayStatus,
  isInvoiceOverdue,
  projectStatusLabel,
  projectStatusTone,
} from '@/lib/status';

import { ClientTeam } from '@/components/workspace/ClientTeam';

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
  const canBill = canAccess(actor, { type: 'billing', orgId: actor.orgId }, 'read');
  // A member sees only the projects they are on, not the client's whole list.
  const visible = new Set((await listProjectsForActor(actor)).map((project) => project.id));
  const [team, teamCandidates] = canManage
    ? await Promise.all([
        listClientMembers(client.id),
        listClientMemberCandidates(actor.orgId, client.id),
      ])
    : [[], []];
  const [allProjects, templates, people, pending, invoices, unbilled, org, rates] =
    await Promise.all([
      listProjectsForClient(client.id),
      canManage ? listTemplates(actor.orgId) : [],
      canManage ? listClientPortalUsers(client.id) : [],
      canManage ? listClientPendingInvites(client.id) : [],
      canBill ? listInvoices(actor.orgId, { clientId: client.id }) : [],
      canBill ? listUnbilledEntries(actor.orgId) : [],
      getOrganizationById(actor.orgId),
      canBill ? listProjectRates(actor.orgId) : [],
    ]);
  const projectRates = rates.filter((project) => project.clientId === client.id);
  const projects = allProjects.filter((project) => canManage || visible.has(project.id));
  const unbilledHere = unbilled.filter((entry) => entry.clientId === client.id);
  const unbilledMinutes = unbilledHere.reduce((sum, entry) => sum + entry.minutes, 0);
  const currency = org?.defaultCurrency ?? 'USD';
  const outstanding = invoices.filter((invoice) => invoice.status === 'sent');
  const overdue = outstanding.filter((invoice) =>
    isInvoiceOverdue(invoice.status, invoice.dueDate),
  );
  const sum = (list: typeof invoices): string => {
    const byCurrency = new Map<string, number>();
    for (const invoice of list) {
      byCurrency.set(
        invoice.currency,
        (byCurrency.get(invoice.currency) ?? 0) + invoice.totalCents,
      );
    }
    return byCurrency.size === 0
      ? formatMoney(0, currency)
      : [...byCurrency].map(([code, cents]) => formatMoney(cents, code)).join(' + ');
  };
  const archived = client.archivedAt !== null;
  const inviteProjects = projects
    .filter((project) => project.status !== 'archived')
    .map((project) => ({
      id: project.id,
      name: project.name,
      active: project.status === 'active',
    }));
  const hasContact = client.contactName || client.contactEmail || client.contactPhone;
  const hasCompany = client.website || client.taxId || client.address;

  return (
    <AppPage>
      <SetCrumbs crumbs={[{ label: 'Clients', href: '/clients' }, { label: client.name }]} />

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-surface text-h2 text-ink-muted">
            {client.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={client.logoUrl} alt="" className="size-full object-contain" />
            ) : (
              <span aria-hidden>{client.name.slice(0, 1).toUpperCase()}</span>
            )}
          </span>
          <div className="min-w-0">
            <h1 className="text-h2 text-ink [overflow-wrap:anywhere]">{client.name}</h1>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-meta text-ink-muted">
              {archived ? <Badge tone="neutral">Archived</Badge> : null}
              <span>
                {projects.length} {projects.length === 1 ? 'project' : 'projects'}
              </span>
              {client.website ? (
                <a
                  href={client.website}
                  target="_blank"
                  rel="noreferrer"
                  className="text-accent-ink hover:underline"
                >
                  {client.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                </a>
              ) : null}
            </p>
          </div>
        </div>

        {canManage ? (
          <div className="flex flex-wrap items-center gap-2">
            <EditClientButton client={client} />
            {archived ? (
              <ActionForm action={archiveClientAction}>
                <input type="hidden" name="clientId" value={client.id} />
                <input type="hidden" name="archived" value="false" />
                <Button type="submit" variant="primary">
                  Restore
                </Button>
              </ActionForm>
            ) : (
              <>
                <NewFromTemplateButton
                  clientId={client.id}
                  templates={[
                    // The agency's own first: once it has some, they are the likely pick.
                    ...templates.map(({ id, name }) => ({ id, name })),
                    ...STARTER_TEMPLATES.map(({ id, name }) => ({ id, name })),
                  ]}
                />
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
          </div>
        ) : null}
      </header>

      <div className="grid grid-cols-1 gap-[var(--section-gap)] lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-[var(--section-gap)]">
          <Section title="About">
            {client.description ? (
              <p className="max-w-prose whitespace-pre-line text-body text-ink">
                {client.description}
              </p>
            ) : (
              <p className="text-ui text-ink-muted">
                {canManage
                  ? 'No description yet. Use Edit details to say what they do and what you do for them.'
                  : 'No description yet.'}
              </p>
            )}
          </Section>

          <Section title="Projects">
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
          </Section>

          {canBill ? (
            <Section
              title="Billing"
              action={
                <Link
                  href={`/invoices?client=${client.id}`}
                  className="text-meta text-accent-ink hover:underline"
                >
                  All invoices
                </Link>
              }
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Fact label="Awaiting payment" value={sum(outstanding)} />
                <Fact label="Overdue" value={sum(overdue)} alert={overdue.length > 0} />
                <Card className="flex flex-col justify-between gap-2 px-4 py-3">
                  <span className="text-meta text-ink-muted">Not invoiced yet</span>
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-h3 tabular text-ink">
                      {formatMinutes(unbilledMinutes)}
                    </span>
                    {(unbilledHere.length > 0 || projectRates.length > 0) && !archived ? (
                      <NewInvoiceButton
                        clients={[{ id: client.id, name: client.name }]}
                        currency={currency}
                        entries={toBillable(unbilledHere)}
                        projectRates={projectRates}
                        clientId={client.id}
                        label="Invoice"
                        ariaLabel={`Invoice ${client.name}`}
                        taxPercent={String(Number(org?.invoiceTaxPercent ?? 0))}
                        dueDays={org?.invoiceDueDays ?? 14}
                        variant="secondary"
                        size="sm"
                      />
                    ) : null}
                  </span>
                </Card>
              </div>
              {invoices.length > 0 ? (
                <Card>
                  <ul className="divide-y divide-line">
                    {invoices.slice(0, 5).map((invoice) => {
                      const display = invoiceDisplayStatus(invoice.status, invoice.dueDate);
                      return (
                        <li key={invoice.id}>
                          <Link
                            href={`/invoices/${invoice.id}`}
                            className="flex items-center gap-3 px-4 py-2.5 text-ui transition-colors hover:bg-surface-sunken"
                          >
                            <Receipt className="size-4 shrink-0 text-ink-subtle" aria-hidden />
                            <span className="tabular font-medium text-ink">{invoice.number}</span>
                            <Badge tone={display.tone}>{display.label}</Badge>
                            <span className="ml-auto hidden text-meta text-ink-muted sm:inline">
                              Due {formatDay(invoice.dueDate)}
                            </span>
                            <span className="tabular font-medium text-ink">
                              {formatMoney(invoice.totalCents, invoice.currency)}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </Card>
              ) : null}
            </Section>
          ) : null}
        </div>

        <aside className="flex min-w-0 flex-col gap-[var(--section-gap)]">
          <Section title="Contact">
            <Card className="flex flex-col gap-2.5 p-4 text-ui">
              {hasContact ? (
                <>
                  {client.contactName ? <Line icon={UserRound}>{client.contactName}</Line> : null}
                  {client.contactEmail ? (
                    <Line icon={Mail}>
                      <a
                        href={`mailto:${client.contactEmail}`}
                        className="text-accent-ink hover:underline"
                      >
                        {client.contactEmail}
                      </a>
                    </Line>
                  ) : null}
                  {client.contactPhone ? (
                    <Line icon={Phone}>
                      <a href={`tel:${client.contactPhone}`} className="hover:underline">
                        {client.contactPhone}
                      </a>
                    </Line>
                  ) : null}
                </>
              ) : (
                <p className="text-ink-muted">No contact details yet.</p>
              )}
            </Card>
          </Section>

          {hasCompany || canManage ? (
            <Section title="Company">
              <Card className="flex flex-col gap-2.5 p-4 text-ui">
                {client.website ? (
                  <Line icon={Globe}>
                    <a
                      href={client.website}
                      target="_blank"
                      rel="noreferrer"
                      className="hover:underline"
                    >
                      {client.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                    </a>
                  </Line>
                ) : null}
                {client.address ? (
                  <Line icon={MapPin}>
                    <span className="whitespace-pre-line">{client.address}</span>
                  </Line>
                ) : null}
                {client.taxId ? (
                  <p className="text-ink">
                    <span className="text-ink-muted">VAT / OIB </span>
                    <span className="tabular">{client.taxId}</span>
                  </p>
                ) : null}
                {!hasCompany ? (
                  <p className="text-ink-muted">
                    Add an address and VAT number to print them on invoices.
                  </p>
                ) : null}
                {canManage ? (
                  <div className="mt-2 border-t border-line pt-3">
                    <ImageUpload
                      purpose="client_logo"
                      clientId={client.id}
                      current={client.logoUrl}
                      label="logo"
                      fallback={<span aria-hidden>{client.name.slice(0, 1).toUpperCase()}</span>}
                    />
                  </div>
                ) : null}
              </Card>
            </Section>
          ) : null}

          {canManage ? (
            <Section title="Team">
              <ClientTeam
                clientId={client.id}
                clientName={client.name}
                members={team}
                candidates={teamCandidates}
              />
            </Section>
          ) : null}

          {canManage ? (
            <Section
              title="Portal access"
              action={
                inviteProjects.length > 0 && !archived ? (
                  <InviteClientButton
                    clientId={client.id}
                    clientName={client.name}
                    projects={inviteProjects}
                  />
                ) : null
              }
            >
              <Card className="p-4">
                {people.length === 0 && pending.length === 0 ? (
                  <p className="text-ui text-ink-muted">
                    Nobody from {client.name} can sign in yet. Invite them to follow progress, read
                    shared documents and comment.
                  </p>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {people.map((person) => (
                      <li key={person.userId} className="flex items-start gap-2.5">
                        <Avatar
                          name={person.name}
                          src={person.avatarUrl}
                          size="md"
                          className="mt-0.5"
                        />
                        <span className="min-w-0 text-ui">
                          <span className="block truncate text-ink">{person.name}</span>
                          <span className="block truncate text-meta text-ink-muted">
                            {person.projects.map((project) => project.name).join(', ')}
                          </span>
                          <span className="block text-meta text-ink-subtle">
                            {person.lastLoginAt ? (
                              <>
                                Last signed in <RelativeDate date={person.lastLoginAt} />
                              </>
                            ) : (
                              'Hasn’t signed in yet'
                            )}
                          </span>
                        </span>
                      </li>
                    ))}
                    {pending.map((invite) => (
                      <li key={invite.email} className="flex items-start gap-2.5">
                        <Avatar name={null} size="md" className="mt-0.5" />
                        <span className="min-w-0 text-ui">
                          <span className="block truncate text-ink">{invite.email}</span>
                          <span className="block truncate text-meta text-ink-muted">
                            Invited to {invite.projects.join(', ')}
                          </span>
                          <span className="block text-meta text-ink-subtle">
                            Invitation expires <RelativeDate date={invite.expiresAt} />
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </Section>
          ) : null}

          {client.notes ? (
            <Section title="Internal notes">
              <p className="whitespace-pre-line text-ui text-ink-muted">{client.notes}</p>
            </Section>
          ) : null}
        </aside>
      </div>
    </AppPage>
  );
}

function Fact({ label, value, alert = false }: { label: string; value: string; alert?: boolean }) {
  return (
    <Card className="flex flex-col gap-1 px-4 py-3">
      <span className="text-meta text-ink-muted">{label}</span>
      <span className={alert ? 'text-h3 tabular text-danger' : 'text-h3 tabular text-ink'}>
        {value}
      </span>
    </Card>
  );
}

function Line({
  icon: Icon,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <p className="flex min-w-0 items-start gap-2 text-ink">
      <Icon className="mt-0.5 size-4 shrink-0 text-ink-subtle" />
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </p>
  );
}
