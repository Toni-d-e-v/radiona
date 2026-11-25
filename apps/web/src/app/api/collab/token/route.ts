import { NextResponse } from 'next/server';
import { z } from 'zod';
import { canUserAccessPage } from '@radiona/db';
import { signCollabToken } from '@radiona/shared/collab';
import { getActor } from '@/lib/session';
import { rateLimitByIp } from '@/lib/rate-limit';

/**
 * Mints a short-lived collab token — but only after verifying the caller has
 * WRITE access to the page. The collab server re-verifies both the signature
 * and access on connect (defense in depth).
 */
const bodySchema = z.object({ pageId: z.string().uuid() });

export async function POST(request: Request) {
  const limit = await rateLimitByIp('collab-token', 120, 60_000);
  if (!limit.ok) return NextResponse.json({ error: 'Rate limited' }, { status: 429 });

  const actor = await getActor();
  if (!actor) return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });

  const secret = process.env.COLLAB_SECRET;
  if (!secret) return NextResponse.json({ error: 'Collab not configured' }, { status: 500 });

  const allowed = await canUserAccessPage(actor.id, parsed.data.pageId, 'write');
  if (!allowed) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const token = await signCollabToken({ pageId: parsed.data.pageId, userId: actor.id }, secret);
  return NextResponse.json({ token });
}
