import 'server-only';
import { NextResponse } from 'next/server';
import { resolveApiToken } from '@radiona/db';
import type { Actor, ApiTokenScope } from '@radiona/shared';
import { rateLimit } from './rate-limit';

/**
 * Bearer-token authentication for `/api/v1` and `/api/mcp`. A token resolves to
 * its user's `Actor`, and from there every handler runs the same `canAccess`
 * checks as the UI. Nothing here grants access by itself.
 */

export interface ApiCaller {
  actor: Actor;
  scope: ApiTokenScope;
  tokenId: string;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** 600 requests a minute per token: enough for a docs sync, not for a scraper. */
const PER_TOKEN_LIMIT = 600;

export async function authenticateApiRequest(request: Request): Promise<ApiCaller> {
  if (process.env.DEMO_MODE === '1') throw new ApiError(404, 'Not found');
  const header = request.headers.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) throw new ApiError(401, 'Send an API token as `Authorization: Bearer rdn_…`');

  const caller = await resolveApiToken(token);
  if (!caller) throw new ApiError(401, 'That token is unknown, revoked or expired');

  const limit = rateLimit(`api:${caller.tokenId}`, PER_TOKEN_LIMIT, 60_000);
  if (!limit.ok) throw new ApiError(429, `Too many requests; retry in ${limit.retryAfterSeconds}s`);
  return caller;
}

/** Read-only tokens may look but never change anything. */
export function requireWriteScope(caller: ApiCaller): void {
  if (caller.scope !== 'write') throw new ApiError(403, 'This token is read-only');
}

/**
 * Run a handler with uniform JSON errors. Unknown errors are logged and returned
 * as a bare 500, so internals never reach the caller.
 */
export async function apiHandler(
  request: Request,
  handle: (caller: ApiCaller) => Promise<unknown>,
): Promise<NextResponse> {
  try {
    const caller = await authenticateApiRequest(request);
    const result = await handle(caller);
    return NextResponse.json(result ?? { ok: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export function apiErrorResponse(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error('[api] unexpected error:', error);
  return NextResponse.json({ error: 'Internal error' }, { status: 500 });
}

/** Parse a JSON body, or fail with 400. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError(400, 'The body must be JSON');
  }
}
