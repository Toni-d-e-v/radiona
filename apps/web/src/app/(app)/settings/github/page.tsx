import { redirect } from 'next/navigation';
import { canAccess } from '@radiona/shared';
import { GithubTokenForm } from '@/components/settings/GithubTokenForm';
import { AppPage, Card } from '@/components/ui';
import { requireStaff } from '@/lib/guards';
import { githubConnection } from '@/server/services/repos';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'GitHub' };

export default async function GithubSettingsPage() {
  const actor = await requireStaff();
  if (!canAccess(actor, { type: 'orgSecrets', orgId: actor.orgId }, 'write')) {
    redirect('/dashboard');
  }
  const connection = await githubConnection(actor.orgId);
  return (
    <AppPage width="prose">
      <p className="text-ui text-ink-muted">
        A GitHub token lets projects link repositories: pick code into documents, tag files, commits
        and pull requests with <kbd>#</kbd>, and mirror a repository’s docs folder into pages. Use a
        fine-grained token with read access to <em>Contents</em> and <em>Metadata</em> on the
        repositories you need, plus read and write on <em>Webhooks</em> if radiona should set up
        docs sync by itself.
      </p>
      <Card className="p-5">
        <GithubTokenForm connected={connection.connected} login={connection.login} />
      </Card>
    </AppPage>
  );
}
