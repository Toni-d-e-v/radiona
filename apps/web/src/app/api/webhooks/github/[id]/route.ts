import { createHmac, timingSafeEqual } from 'node:crypto';
import { after, NextResponse } from 'next/server';
import { getProjectRepo } from '@radiona/db';
import { decryptSecret } from '@/lib/crypto';
import { rateLimit } from '@/lib/rate-limit';
import { pushTouchesDocs } from '@/server/services/docs-plan';
import { syncRepoDocs } from '@/server/services/docs-sync';

type Context = { params: Promise<{ id: string }> };

const MAX_BODY = 5 * 1024 * 1024;

/** GitHub's `X-Hub-Signature-256`: HMAC-SHA256 of the raw body, compared in constant time. */
function signatureMatches(body: string, header: string | null, secret: string): boolean {
  if (!header?.startsWith('sha256=')) return false;
  const expected = Buffer.from(createHmac('sha256', secret).update(body).digest('hex'));
  const given = Buffer.from(header.slice('sha256='.length));
  return expected.length === given.length && timingSafeEqual(expected, given);
}

interface PushPayload {
  ref?: string;
  commits?: { added?: string[]; modified?: string[]; removed?: string[] }[];
}

/**
 * Push events from a linked repository. Unknown links and bad signatures get the
 * same 404, so the endpoint reveals nothing. The sync runs after the response;
 * GitHub only waits ten seconds.
 */
export async function POST(request: Request, { params }: Context) {
  const { id } = await params;
  if (!rateLimit(`gh-webhook:${id}`, 60, 60_000).ok) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }
  const notFound = NextResponse.json({ error: 'Not found' }, { status: 404 });
  const link = await getProjectRepo(id);
  if (!link) return notFound;
  const secret = decryptSecret(link.webhookSecret);
  if (!secret) return notFound;

  const body = await request.text();
  if (body.length > MAX_BODY) return NextResponse.json({ error: 'Too large' }, { status: 413 });
  if (!signatureMatches(body, request.headers.get('x-hub-signature-256'), secret)) return notFound;

  const event = request.headers.get('x-github-event');
  if (event === 'ping') return NextResponse.json({ ok: true });
  if (event !== 'push') return NextResponse.json({ ok: true, ignored: event });

  let payload: PushPayload;
  try {
    payload = JSON.parse(body) as PushPayload;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const onDefaultBranch = payload.ref === `refs/heads/${link.defaultBranch}`;
  if (
    !link.docsSync ||
    !onDefaultBranch ||
    !pushTouchesDocs(payload.commits ?? [], link.docsPath)
  ) {
    return NextResponse.json({ ok: true, synced: false });
  }

  after(async () => {
    await syncRepoDocs(link);
  });
  return NextResponse.json({ ok: true, synced: true }, { status: 202 });
}
