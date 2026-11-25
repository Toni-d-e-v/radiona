import { hashPassword } from '@radiona/shared/auth';
import { createConnection } from './client';
import { drizzle } from 'drizzle-orm/postgres-js';
import * as schema from './schema';

/**
 * Seeds a demo instance: one org + owner, a client with a project, a few pages
 * across the visibility ladder, and tasks (one client-visible). Idempotent —
 * re-running is a no-op once the demo org exists.
 *
 * Demo owner credentials: owner@example.com / password123
 */
async function main(): Promise<void> {
  const sql = createConnection(process.env.DATABASE_URL ?? undefined);
  const db = drizzle(sql, { schema });

  try {
    const existing = await db.query.organizations.findFirst({
      where: (o, { eq }) => eq(o.name, 'Demo Agency'),
    });
    if (existing) {
      console.log('Seed: demo data already present, skipping.');
      return;
    }

    await db.transaction(async (tx) => {
      const [org] = await tx
        .insert(schema.organizations)
        .values({ name: 'Demo Agency', primaryColor: '#4f46e5' })
        .returning();
      if (!org) throw new Error('failed to create organization');

      const [owner] = await tx
        .insert(schema.users)
        .values({
          orgId: org.id,
          email: 'owner@example.com',
          passwordHash: await hashPassword('password123'),
          name: 'Demo Owner',
          kind: 'staff',
          orgRole: 'owner',
        })
        .returning();
      if (!owner) throw new Error('failed to create owner');

      const [client] = await tx
        .insert(schema.clients)
        .values({
          orgId: org.id,
          name: 'Acme Inc',
          contactName: 'Wile E. Coyote',
          contactEmail: 'wile@acme.example',
        })
        .returning();
      if (!client) throw new Error('failed to create client');

      const [project] = await tx
        .insert(schema.projects)
        .values({
          clientId: client.id,
          name: 'Website Redesign',
          slug: 'website-redesign',
          description: 'Marketing site refresh for Acme.',
          status: 'active',
          createdBy: owner.id,
        })
        .returning();
      if (!project) throw new Error('failed to create project');

      await tx.insert(schema.projectMembers).values({
        projectId: project.id,
        userId: owner.id,
        role: 'lead',
      });

      // A client guest scoped to this project — exercises the portal + e2e suite.
      const [guest] = await tx
        .insert(schema.users)
        .values({
          orgId: org.id,
          email: 'guest@example.com',
          passwordHash: await hashPassword('guestpass1'),
          name: 'Acme Guest',
          kind: 'client',
          orgRole: null,
        })
        .returning();
      if (!guest) throw new Error('failed to create client guest');

      await tx.insert(schema.projectMembers).values({
        projectId: project.id,
        userId: guest.id,
        role: 'client_guest',
      });

      // Staff with no project membership — exercises access isolation.
      await tx.insert(schema.users).values({
        orgId: org.id,
        email: 'outsider@example.com',
        passwordHash: await hashPassword('password123'),
        name: 'Otto Outsider',
        kind: 'staff',
        orgRole: 'member',
      });

      const block = (text: string) => [
        { type: 'paragraph', content: [{ type: 'text', text, styles: {} }] },
      ];

      await tx.insert(schema.pages).values([
        {
          projectId: project.id,
          title: 'Internal brief',
          visibility: 'internal',
          content: block('Internal-only planning notes.'),
          contentText: 'Internal-only planning notes.',
          createdBy: owner.id,
          sortOrder: 0,
        },
        {
          projectId: project.id,
          title: 'Client kickoff',
          visibility: 'client',
          content: block('Welcome! Here is the plan for your redesign.'),
          contentText: 'Welcome! Here is the plan for your redesign.',
          createdBy: owner.id,
          sortOrder: 1,
        },
        {
          projectId: project.id,
          title: 'Public roadmap',
          visibility: 'public',
          published: true,
          publicSlug: 'acme-roadmap',
          content: block('Our public roadmap for the Acme site.'),
          contentText: 'Our public roadmap for the Acme site.',
          createdBy: owner.id,
          sortOrder: 2,
        },
      ]);

      await tx.insert(schema.tasks).values([
        {
          projectId: project.id,
          title: 'Audit current site',
          status: 'in_progress',
          priority: 'high',
          assigneeId: owner.id,
          clientVisible: true,
          createdBy: owner.id,
          sortOrder: 0,
        },
        {
          projectId: project.id,
          title: 'Draft internal budget',
          status: 'todo',
          priority: 'medium',
          clientVisible: false,
          createdBy: owner.id,
          sortOrder: 1,
        },
      ]);
    });

    console.log('Seed: created demo org + owner + client/project/pages/tasks.');
    console.log('Seed: owner login  → owner@example.com / password123');
    console.log('Seed: staff, no projects → outsider@example.com / password123');
    console.log('Seed: client guest → guest@example.com / guestpass1');
  } finally {
    await sql.end();
  }
}

main().catch((error: unknown) => {
  console.error('Seed failed:', error);
  process.exitCode = 1;
});
