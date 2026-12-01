import { NextResponse } from 'next/server';
import { ApiError, apiErrorResponse, authenticateApiRequest } from '@/lib/api-auth';
import { TOOLS } from '@/server/mcp/tools';
import { handleMessage } from '@/server/mcp/protocol';

/**
 * MCP over Streamable HTTP, stateless (build-plan Phase 15). Authenticated with a
 * personal API token, so a model acts with exactly its owner's permissions:
 *
 *   claude mcp add --transport http radiona https://…/api/mcp \
 *     --header "Authorization: Bearer rdn_…"
 */

const MAX_BATCH = 20;

function describe(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  console.error('[mcp] tool failed:', error);
  return 'Something went wrong on the server.';
}

export async function POST(request: Request) {
  let caller;
  try {
    caller = await authenticateApiRequest(request);
  } catch (error) {
    return apiErrorResponse(error);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } },
      { status: 400 },
    );
  }

  const messages = Array.isArray(body) ? body.slice(0, MAX_BATCH) : [body];
  const answers = (
    await Promise.all(messages.map((message) => handleMessage(message, caller, TOOLS, describe)))
  ).filter((answer) => answer !== null);

  // Only notifications: accepted, nothing to say.
  if (answers.length === 0) return new NextResponse(null, { status: 202 });
  return NextResponse.json(Array.isArray(body) ? answers : answers[0]);
}

/** No server-initiated stream: this server only answers requests. */
export function GET() {
  return new NextResponse(null, { status: 405, headers: { Allow: 'POST' } });
}

export function DELETE() {
  return new NextResponse(null, { status: 405, headers: { Allow: 'POST' } });
}
