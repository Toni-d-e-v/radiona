/**
 * Fills the public demo with a believable agency. Wipes everything first, so it
 * runs only with DEMO_MODE=1 (the database layer refuses otherwise).
 *
 *   DEMO_MODE=1 DATABASE_URL=… pnpm --filter @radiona/web seed:demo
 */
import { mkdir, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import {
  addProjectMember,
  createClient,
  createComment,
  createDemoUser,
  createInvoice,
  createManualEntry,
  createProjectFromStructure,
  listPagesForProject,
  listTasksForProject,
  resetAllDataForDemo,
  setMemberTitle,
  updateInvoiceStatus,
  updateOrganization,
  updatePageMeta,
  updateTask,
} from '@radiona/db';
import { createOrgWithOwner } from '@radiona/db';
import { starterToStructure, type MarkdownToDocument } from '@radiona/shared';
import { DEMO_ACCOUNTS } from '../src/lib/demo';

// An ES module, so BlockNote loads its ESM build; the app does the same through Next.
const { ServerBlockNoteEditor } = await import('@blocknote/server-util');
const editor = ServerBlockNoteEditor.create();
const convert: MarkdownToDocument = async (markdown) => ({
  content: await editor.tryParseMarkdownToBlocks(markdown),
  // Search text until the collab server derives its own on first edit.
  text: markdown
    .replace(/[#*|`>[\]-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim(),
});

const DAY = 86_400_000;
const daysAgo = (n: number, hour = 10) => {
  const d = new Date(Date.now() - n * DAY);
  d.setUTCHours(hour, 0, 0, 0);
  return d;
};
const ymd = (d: Date) => d.toISOString().slice(0, 10);

async function main(): Promise<void> {
  if (process.env.DEMO_MODE !== '1') throw new Error('Set DEMO_MODE=1 to seed the demo.');

  await resetAllDataForDemo();
  const uploads = process.env.LOCAL_STORAGE_PATH;
  if (uploads) {
    // Empty it, not remove it: in Docker the folder itself is a mounted volume.
    await mkdir(uploads, { recursive: true });
    for (const entry of await readdir(uploads)) {
      await rm(join(uploads, entry), { recursive: true, force: true });
    }
  }

  // The owner exists only so that someone does; visitors sign in as Ana (admin),
  // who cannot reach email or storage settings.
  const owner = await createOrgWithOwner({
    orgName: 'Studio Nord',
    name: 'Ivo Horvat',
    email: 'owner@studionord.example',
    password: crypto.randomUUID(),
  });
  if (!owner) throw new Error('could not create the demo workspace');
  const orgId = owner.orgId;

  await updateOrganization(orgId, {
    defaultCurrency: 'EUR',
    defaultRateCents: 6000,
    primaryColor: '#4f46e5',
    invoiceDetails:
      'Studio Nord d.o.o.\nIlica 10, 10000 Zagreb\nOIB 12345678901\nIBAN HR12 2340 0091 1100 0000 0',
    invoiceFooter: 'Thank you. Please pay within 14 days to the IBAN above.',
    invoiceTaxPercent: '25.00',
    invoiceDueDays: 14,
  });

  const ana = await createDemoUser({
    orgId,
    email: DEMO_ACCOUNTS.agency.email,
    password: DEMO_ACCOUNTS.agency.password,
    name: 'Ana Kovač',
    kind: 'staff',
    orgRole: 'admin',
  });
  const marko = await createDemoUser({
    orgId,
    email: 'marko@studionord.example',
    password: crypto.randomUUID(),
    name: 'Marko Babić',
    kind: 'staff',
    orgRole: 'member',
  });

  const acme = await createClient({
    orgId,
    name: 'Acme Inc',
    contactName: 'Ivana Perić',
    contactEmail: DEMO_ACCOUNTS.client.email,
    description: 'Outdoor gear maker, 40 people. New website for the spring range.',
    website: 'https://acme.example',
    address: 'Savska 41\n10000 Zagreb',
    taxId: 'HR98765432109',
  });
  const lumen = await createClient({
    orgId,
    name: 'Lumen Café',
    contactName: 'Petra Marić',
    contactEmail: 'petra@lumen.example',
    description: 'Specialty coffee, three locations. Rebrand before the fourth opens.',
  });
  const northwind = await createClient({
    orgId,
    name: 'Northwind Studio',
    contactName: 'Luka Novak',
    contactEmail: 'luka@northwind.example',
    description: 'Architecture practice on a monthly retainer for site and social.',
  });

  const ivana = await createDemoUser({
    orgId,
    email: DEMO_ACCOUNTS.client.email,
    password: DEMO_ACCOUNTS.client.password,
    name: 'Ivana Perić',
    kind: 'client',
    orgRole: null,
  });

  async function project(clientId: string, starter: string, name: string) {
    const structure = await starterToStructure(starter, convert);
    if (!structure) throw new Error(`missing starter ${starter}`);
    const { projectId } = await createProjectFromStructure({
      clientId,
      name,
      createdBy: ana.id,
      structure,
    });
    return projectId;
  }

  const website = await project(acme.id, 'starter-website', 'Website redesign');
  const brand = await project(lumen.id, 'starter-brand', 'Brand identity');
  const retainer = await project(northwind.id, 'starter-retainer', 'Monthly retainer');

  await addProjectMember(website, marko.id, 'member');
  await addProjectMember(retainer, marko.id, 'member');
  await addProjectMember(website, ivana.id, 'client_guest');
  await setMemberTitle(website, ana.id, 'Project lead');
  await setMemberTitle(website, marko.id, 'Developer');

  // A launch plan the team is writing, shared with the client.
  const pages = await listPagesForProject(website);
  const brief = pages.find((p) => p.title === 'Project brief');
  if (brief) await updatePageMeta(brief.id, { visibility: 'client' });

  // Move the website project along.
  const tasks = await listTasksForProject(website);
  const byTitle = (title: string) => tasks.find((t) => t.title === title);
  const plan: [string, Parameters<typeof updateTask>[1]][] = [
    ['Kickoff call', { status: 'done', assigneeId: ana.id }],
    ['Send logo, photos and existing texts', { status: 'done', assigneeId: ivana.id }],
    [
      'Approve the sitemap',
      { status: 'in_progress', assigneeId: ivana.id, dueDate: ymd(new Date(Date.now() + 3 * DAY)) },
    ],
    ['Homepage design', { status: 'in_progress', assigneeId: ana.id, priority: 'high' }],
    ['Inner page designs', { assigneeId: ana.id }],
    ['Build the site', { assigneeId: marko.id, dueDate: ymd(new Date(Date.now() + 21 * DAY)) }],
    ['Test on phones and browsers', { assigneeId: marko.id }],
  ];
  for (const [title, patch] of plan) {
    const task = byTitle(title);
    if (task) await updateTask(task.id, patch);
  }

  const sitemap = byTitle('Approve the sitemap');
  if (sitemap) {
    const question = await createComment({
      projectId: website,
      entityType: 'task',
      entityId: sitemap.id,
      authorId: ivana.id,
      body: 'Looks good overall. Can we add a separate page for the repair service?',
    });
    await createComment({
      projectId: website,
      entityType: 'task',
      entityId: sitemap.id,
      authorId: ana.id,
      parentCommentId: question.id,
      body: `Yes, added under Services. @[Marko Babić](${marko.id}) can you check the URL structure?`,
    });
  }

  // Hours: some already billed, some waiting.
  const log = (
    projectId: string,
    userId: string,
    d: number,
    minutes: number,
    description: string,
  ) =>
    createManualEntry({
      projectId,
      userId,
      minutes,
      description,
      billable: true,
      rateCents: 6000,
      startedAt: daysAgo(d),
    });

  const northwindLastMonth = [
    await log(retainer, ana.id, 40, 180, 'Homepage updates'),
    await log(retainer, marko.id, 38, 240, 'Blog template'),
    await log(retainer, ana.id, 33, 120, 'Social posts for the competition'),
  ];
  await log(retainer, ana.id, 6, 90, 'Project page: Riverside house');
  await log(retainer, marko.id, 4, 150, 'Image optimisation');

  const acmeBilled = [
    await log(website, ana.id, 20, 240, 'Discovery workshop'),
    await log(website, ana.id, 18, 180, 'Sitemap and content plan'),
  ];
  await log(website, ana.id, 5, 390, 'Homepage design');
  await log(website, ana.id, 3, 200, 'Homepage design, second round');
  await log(website, marko.id, 2, 120, 'Hosting and staging setup');
  await log(brand, ana.id, 9, 300, 'Competitor research');
  await log(brand, ana.id, 7, 240, 'Logo directions');

  const paid = await createInvoice({
    orgId,
    clientId: northwind.id,
    entryIds: northwindLastMonth.map((e) => e.id),
    lines: [{ description: 'Hosting, last month', quantity: 1, unitAmountCents: 4000 }],
    taxRatePercent: 25,
    currency: 'EUR',
    issueDate: ymd(daysAgo(30)),
    dueDate: ymd(daysAgo(16)),
    notes: 'Retainer, last month.',
  });
  if ('id' in paid) {
    await updateInvoiceStatus(paid.id, 'sent');
    await updateInvoiceStatus(paid.id, 'paid');
  }
  const sent = await createInvoice({
    orgId,
    clientId: acme.id,
    entryIds: acmeBilled.map((e) => e.id),
    lines: [],
    taxRatePercent: 25,
    currency: 'EUR',
    issueDate: ymd(daysAgo(12)),
    dueDate: ymd(new Date(Date.now() + 2 * DAY)),
    notes: 'Website redesign, phase one: discovery and sitemap.',
  });
  if ('id' in sent) await updateInvoiceStatus(sent.id, 'sent');

  console.log(`Demo ready: ${DEMO_ACCOUNTS.agency.email} / ${DEMO_ACCOUNTS.agency.password}`);
  process.exit(0);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
