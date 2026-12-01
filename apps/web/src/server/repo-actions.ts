'use server';

import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import {
  deleteProjectRepo,
  getMembership,
  getProjectOrg,
  getProjectRepo,
  recordActivity,
  setGithubCredentials,
  updateProjectRepo,
} from '@radiona/db';
import { canAccess, githubTokenSchema, updateRepoSchema, type Actor } from '@radiona/shared';
import type { ActionState } from '@/lib/action-state';
import { encryptSecret } from '@/lib/crypto';
import { DEMO_ENABLED } from '@/lib/demo';
import { GithubClient, GithubError, githubForOrg } from '@/lib/github';
import { getActor } from '@/lib/session';
import { isSafeDocsPath, normalizeDocsPath } from './services/docs-plan';
import { syncRepoDocs } from './services/docs-sync';
import { linkRepoFor } from './services/repo-links';
import { commitPageToGithub } from './services/docs-commit';
import { rateLimit } from '@/lib/rate-limit';
import { ApiError } from '@/lib/api-auth';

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
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };
  try {
    const { link, message } = await linkRepoFor(
      actor,
      {
        projectId: formData.get('projectId'),
        repo: formData.get('repo'),
        docsPath: formData.get('docsPath') ?? 'docs',
        docsSync: formData.get('docsSync') === 'on',
      },
      after,
    );
    revalidatePath(`/projects/${link.projectId}/code`);
    return { ok: true, message };
  } catch (error) {
    if (error instanceof ApiError) return { error: error.message };
    throw error;
  }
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

/** Commit a synced page back to its file on GitHub. Markdown comes from the live editor. */
export async function commitPageAction(input: {
  pageId: string;
  markdown: string;
  message: string;
  overwrite: boolean;
}): Promise<ActionState & { commitUrl?: string; conflict?: boolean }> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };
  if (!rateLimit(`gh-commit:${actor.id}`, 30, 60 * 60_000).ok) {
    return { error: 'That’s a lot of commits. Try again in a while.' };
  }
  try {
    const { commitUrl, path } = await commitPageToGithub(actor, String(input.pageId), input);
    revalidatePath('/', 'layout');
    return { ok: true, message: `Committed ${path} to GitHub.`, commitUrl };
  } catch (error) {
    if (error instanceof ApiError) return { error: error.message, conflict: error.status === 409 };
    throw error;
  }
}
