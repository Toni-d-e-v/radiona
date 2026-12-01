import Link from 'next/link';
import { GitBranch } from 'lucide-react';
import { listProjectRepos } from '@radiona/db';
import { canAccess } from '@radiona/shared';
import { LinkRepoForm, RepoCard } from '@/components/repos/RepoForms';
import { AppPage, EmptyState } from '@/components/ui';
import { requireProject } from '@/lib/project-access';
import { appUrl } from '@/lib/urls';
import { githubConnection, webhookSecretOf } from '@/server/services/repos';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Code' };

/** Repositories linked to the project: code for documents, and the docs sync. Team only. */
export default async function ProjectCodePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { actor, project, membership, grants } = await requireProject(id);
  const resource = { type: 'projectRepo' as const, orgId: actor.orgId, membership, grants };
  const canLink = canAccess(actor, resource, 'write');
  const [repos, connection] = await Promise.all([
    listProjectRepos(project.id),
    githubConnection(actor.orgId),
  ]);
  const isOwner = canAccess(actor, { type: 'orgSecrets', orgId: actor.orgId }, 'write');

  if (!connection.connected && repos.length === 0) {
    return (
      <AppPage className="max-w-[52rem]">
        <EmptyState
          icon={GitBranch}
          title="GitHub isn’t connected"
          description={
            isOwner
              ? 'Add a GitHub token, then link this project’s repositories to pick code into documents and sync their docs folder.'
              : 'Ask the owner to connect GitHub in Settings. Then repositories can be linked here.'
          }
          action={
            isOwner ? (
              <Link className="text-ui text-accent-ink underline" href="/settings/github">
                Connect GitHub
              </Link>
            ) : undefined
          }
        />
      </AppPage>
    );
  }

  return (
    <AppPage className="flex max-w-[52rem] flex-col gap-[var(--section-gap)]">
      {repos.length === 0 ? (
        <p className="text-ui text-ink-muted">
          Link a repository to pick code into documents, tag files and pull requests with{' '}
          <kbd>#</kbd>, and mirror its docs folder into pages.
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {repos.map((repo) => (
            <li key={repo.id}>
              <RepoCard
                repo={{
                  id: repo.id,
                  fullName: `${repo.owner}/${repo.repo}`,
                  defaultBranch: repo.defaultBranch,
                  docsPath: repo.docsPath,
                  docsSync: repo.docsSync,
                  docsRootPageId: repo.docsRootPageId,
                  lastSyncedAt: repo.lastSyncedAt?.toISOString() ?? null,
                  lastSyncError: repo.lastSyncError,
                  hasWebhook: Boolean(repo.webhookId),
                }}
                projectId={project.id}
                canChange={canLink}
                manualWebhook={
                  canLink && !repo.webhookId
                    ? {
                        url: `${appUrl()}/api/webhooks/github/${repo.id}`,
                        secret: webhookSecretOf(repo) ?? '',
                      }
                    : null
                }
              />
            </li>
          ))}
        </ul>
      )}
      {canLink && connection.connected ? <LinkRepoForm projectId={project.id} /> : null}
    </AppPage>
  );
}
