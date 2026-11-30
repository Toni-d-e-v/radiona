import 'server-only';
import {
  canUserAccessComment,
  getCommentParent,
  listOrgAdmins,
  listProjectMembers,
} from '@radiona/db';

export interface MentionCandidate {
  id: string;
  name: string;
  avatarUrl: string | null;
}

/**
 * People worth suggesting after "@" in a thread: the project's members and the
 * workspace's owners and admins, kept only when they could read the comment.
 * Names and avatars only; emails never reach the browser.
 */
export async function listMentionCandidates(
  entityType: 'page' | 'task',
  entityId: string,
  viewerId: string,
): Promise<MentionCandidate[]> {
  const parent = await getCommentParent(entityType, entityId);
  if (!parent) return [];
  const [members, admins] = await Promise.all([
    listProjectMembers(parent.projectId),
    listOrgAdmins(parent.orgId),
  ]);
  const people = new Map<string, MentionCandidate>();
  for (const member of members) {
    people.set(member.userId, {
      id: member.userId,
      name: member.name,
      avatarUrl: member.avatarUrl,
    });
  }
  for (const admin of admins) {
    if (!people.has(admin.id))
      people.set(admin.id, { id: admin.id, name: admin.name, avatarUrl: null });
  }
  people.delete(viewerId);

  const readable = await Promise.all(
    [...people.values()].map(async (person) =>
      (await canUserAccessComment(person.id, entityType, entityId, 'read')) ? person : null,
    ),
  );
  return readable
    .filter((person): person is MentionCandidate => person !== null)
    .sort((a, b) => a.name.localeCompare(b.name));
}
