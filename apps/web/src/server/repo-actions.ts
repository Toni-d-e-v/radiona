'use server';

import { randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import {
  createProjectRepo,
  deleteProjectRepo,
  getMembership,
  getProjectOrg,
  getProjectRepo,
  listProjectRepos,
  recordActivity,
  setGithubCredentials,
  updateProjectRepo,
} from '@radiona/db';
import {
  canAccess,
  githubTokenSchema,
  linkRepoSchema,
  updateRepoSchema,
  type Actor,
} from '@radiona/shared';
import type { ActionState } from '@/lib/action-state';
import { encryptSecret } from '@/lib/crypto';
import { DEMO_ENABLED } from '@/lib/demo';
import { GithubClient, GithubError, githubForOrg, parseRepoInput } from '@/lib/github';
import { getActor } from '@/lib/session';
import { appUrl } from '@/lib/urls';
import { isSafeDocsPath, normalizeDocsPath } from './services/docs-plan';
import { syncRepoDocs } from './services/docs-sync';

const SIGNED_OUT = 'You’re signed out. Sign in and try again.';

function firstError(issues: { message: string }[]): string {
  return issues[0]?.message ?? 'Invalid input';
}

// --- the org's GitHub token (owner only) -------------------------------------

export async function saveGithubTokenAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };
  if (DEMO_ENABLED) return { error: 'GitHub is turned off in the demo.' };
  if (!canAccess(actor, { type: 'orgSecrets', orgId: actor.orgId }, 'write')) {
    return { error: 'Only the owner can connect GitHub.' };
  }
  const parsed = githubTokenSchema.safeParse({ token: formData.get('token') });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };

  let login: string;
  try {
    ({ login } = await new GithubClient(parsed.data.token).viewer());
  } catch (error) {
    return { error: error instanceof GithubError ? error.message : 'GitHub didn’t accept it.' };
  }
  await setGithubCredentials(actor.orgId, {
    githubToken: encryptSecret(parsed.data.token),
    githubLogin: login,
  });
  revalidatePath('/settings/github');
  return { ok: true, message: `Connected as ${login}.` };
}

export async function removeGithubTokenAction(_prev: ActionState): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };
  if (!canAccess(actor, { type: 'orgSecrets', orgId: actor.orgId }, 'write')) {
    return { error: 'Only the owner can disconnect GitHub.' };
  }
  await setGithubCredentials(actor.orgId, { githubToken: null, githubLogin: null });
  revalidatePath('/settings/github');
  return { ok: true, message: 'GitHub disconnected. Linked repositories stop syncing.' };
}

// --- repositories linked to a project ----------------------------------------

type Access = { ok: true; actor: Actor } | { ok: false; error: string };
type LinkAccess =
  | { ok: true; actor: Actor; link: NonNullable<Awaited<ReturnType<typeof getProjectRepo>>> }
  | { ok: false; error: string };

async function repoAccess(projectId: string): Promise<Access> {
  const actor = await getActor();
  if (!actor) return { ok: false, error: SIGNED_OUT };
  const org = await getProjectOrg(projectId);
  if (!org || org.orgId !== actor.orgId) return { ok: false, error: 'Project not found.' };
  const { role: membership, grants } = await getMembership(projectId, actor.id);
  const resource = { type: 'projectRepo' as const, orgId: org.orgId, membership, grants };
  if (!canAccess(actor, resource, 'write')) {
    return { ok: false, error: 'You can’t change this project’s repositories.' };
  }
  return { ok: true, actor };
}

async function linkedRepo(formData: FormData): Promise<LinkAccess> {
  const link = await getProjectRepo(String(formData.get('repoId')));
  if (!link) return { ok: false, error: 'Repository not found.' };
  const access = await repoAccess(link.projectId);
  return access.ok ? { ok: true, actor: access.actor, link } : access;
}

export async function linkRepoAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = linkRepoSchema.safeParse({
    projectId: formData.get('projectId'),
    repo: formData.get('repo'),
    docsPath: formData.get('docsPath') ?? 'docs',
    docsSync: formData.get('docsSync') === 'on',
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };
  const access = await repoAccess(parsed.data.projectId);
  if (!access.ok) return { error: access.error };
  const { actor } = access;

  const name = parseRepoInput(parsed.data.repo);
  if (!name) return { error: 'Enter a repository like owner/name or its GitHub link.' };
  const docsPath = normalizeDocsPath(parsed.data.docsPath);
  if (!isSafeDocsPath(docsPath)) return { error: 'That docs folder isn’t a valid path.' };

  const github = await githubForOrg(actor.orgId);
  if (!github) return { error: 'Ask the owner to connect GitHub in Settings → GitHub first.' };
  if (
    (await listProjectRepos(parsed.data.projectId)).some(
      (r) =>
        r.owner.toLowerCase() === name.owner.toLowerCase() &&
        r.repo.toLowerCase() === name.repo.toLowerCase(),
    )
  ) {
    return { error: 'That repository is already linked here.' };
  }

  let defaultBranch: string;
  try {
    ({ defaultBranch } = await github.repo(name.owner, name.repo));
  } catch (error) {
    return { error: error instanceof GithubError ? error.message : 'GitHub didn’t answer.' };
  }

  const secret = randomBytes(32).toString('hex');
  const link = await createProjectRepo({
    projectId: parsed.data.projectId,
    owner: name.owner,
    repo: name.repo,
    defaultBranch,
    docsPath,
    docsSync: parsed.data.docsSync,
    webhookSecret: encryptSecret(secret),
    createdBy: actor.id,
  });

  // Try to set the push webhook up ourselves; the tab shows manual steps otherwise.
  let webhookNote = '';
  const hookUrl = `${appUrl()}/api/webhooks/github/${link.id}`;
  if (hookUrl.startsWith('https://')) {
    try {
      const webhookId = await github.createPushWebhook(name.owner, name.repo, hookUrl, secret);
      await updateProjectRepo(link.id, { webhookId });
    } catch {
      webhookNote = ' Add the push webhook by hand (see below).';
    }
  }

  await recordActivity({
    orgId: actor.orgId,
    projectId: link.projectId,
    actorId: actor.id,
    action: 'linked',
    entityType: 'repository',
    entityId: link.id,
  });
  if (link.docsSync) {
    after(async () => {
      const fresh = await getProjectRepo(link.id);
      if (fresh) await syncRepoDocs(fresh);
    });
  }
  revalidatePath(`/projects/${link.projectId}/code`);
  return {
    ok: true,
    message: `Linked ${name.owner}/${name.repo}.${link.docsSync ? ' Docs are syncing.' : ''}${webhookNote}`,
  };
}

export async function updateRepoAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const found = await linkedRepo(formData);
  if (!found.ok) return { error: found.error };
  const parsed = updateRepoSchema.safeParse({
    docsPath: formData.get('docsPath') ?? '',
    docsSync: formData.get('docsSync') === 'on',
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };
  const docsPath = normalizeDocsPath(parsed.data.docsPath);
  if (!isSafeDocsPath(docsPath)) return { error: 'That docs folder isn’t a valid path.' };
  await updateProjectRepo(found.link.id, { docsPath, docsSync: parsed.data.docsSync });
  revalidatePath(`/projects/${found.link.projectId}/code`);
  return { ok: true, message: 'Saved.' };
}

export async function syncRepoNowAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const found = await linkedRepo(formData);
  if (!found.ok) return { error: found.error };
  const result = await syncRepoDocs(found.link);
  revalidatePath(`/projects/${found.link.projectId}`, 'layout');
  return result.ok ? { ok: true, message: result.message } : { error: result.message };
}

export async function unlinkRepoAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const found = await linkedRepo(formData);
  if (!found.ok) return { error: found.error };
  const { link, actor } = found;
  if (link.webhookId) {
    const github = await githubForOrg(actor.orgId);
    await github?.deleteWebhook(link.owner, link.repo, link.webhookId).catch(() => undefined);
  }
  await deleteProjectRepo(link.id);
  await recordActivity({
    orgId: actor.orgId,
    projectId: link.projectId,
    actorId: actor.id,
    action: 'unlinked',
    entityType: 'repository',
    entityId: link.id,
  });
  revalidatePath(`/projects/${link.projectId}/code`);
  return { ok: true, message: `Unlinked ${link.owner}/${link.repo}. Its pages stay.` };
}
