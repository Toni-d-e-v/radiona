/**
 * @-mentions in comment bodies.
 *
 * Picked from the suggestions, a mention is stored as `@[Display name](user-id)`:
 * the id says who to notify, the name is what readers see. An id rather than an
 * email, so a client reading the thread never learns the team's addresses.
 * The older typed form `@sam@acme.com` still notifies.
 */
const MENTION_RE = /@([a-z0-9._+-]+@[a-z0-9-]+\.[a-z0-9.-]+)/gi;
const TOKEN_RE =
  /@\[([^\]\n]{1,80})\]\(([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\)/gi;

export function extractMentionEmails(body: string): string[] {
  const found = new Set<string>();
  // Tokens first out of the way, so a name that looks like an email isn't read as one.
  for (const match of body.replace(TOKEN_RE, '').matchAll(MENTION_RE)) {
    if (match[1]) found.add(match[1].toLowerCase());
  }
  return [...found];
}

/** User ids mentioned with the picker. */
export function extractMentionIds(body: string): string[] {
  const found = new Set<string>();
  for (const match of body.matchAll(TOKEN_RE)) {
    if (match[2]) found.add(match[2].toLowerCase());
  }
  return [...found];
}

/** The body as a person reads it: `@[Ana](id)` becomes `@Ana`. For emails and previews. */
export function mentionsToText(body: string): string {
  return body.replace(TOKEN_RE, (_, name: string) => `@${name}`);
}

export type MentionPart = { text: string } | { mention: { name: string; userId: string } };

/** Split a body into plain text and mentions, for rendering. */
export function splitMentions(body: string): MentionPart[] {
  const parts: MentionPart[] = [];
  let last = 0;
  for (const match of body.matchAll(TOKEN_RE)) {
    const at = match.index ?? 0;
    if (at > last) parts.push({ text: body.slice(last, at) });
    parts.push({ mention: { name: match[1] ?? '', userId: (match[2] ?? '').toLowerCase() } });
    last = at + match[0].length;
  }
  if (last < body.length) parts.push({ text: body.slice(last) });
  return parts;
}

/**
 * Turn the `@Name` labels a person typed or picked into tokens before saving.
 * Longest labels first, so "@Ana Kovač" wins over "@Ana".
 */
export function encodeMentions(text: string, picked: { label: string; userId: string }[]): string {
  let out = text;
  for (const { label, userId } of [...picked].sort((a, b) => b.label.length - a.label.length)) {
    const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Not already inside a token, and not the start of a longer word.
    out = out.replace(
      new RegExp(`(^|[^\\[\\w])@${escaped}(?![\\w\\]])`, 'g'),
      (_, before: string) => `${before}@[${label}](${userId})`,
    );
  }
  return out;
}
