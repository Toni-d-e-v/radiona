/**
 * @-mentions in comment bodies use the form `@email@domain` (e.g. `@sam@acme.com`).
 * We extract the email addresses so the server can notify mentioned users. Only
 * users who are members of the relevant project are actually notified.
 */
const MENTION_RE = /@([a-z0-9._+-]+@[a-z0-9-]+\.[a-z0-9.-]+)/gi;

export function extractMentionEmails(body: string): string[] {
  const found = new Set<string>();
  for (const match of body.matchAll(MENTION_RE)) {
    if (match[1]) found.add(match[1].toLowerCase());
  }
  return [...found];
}
