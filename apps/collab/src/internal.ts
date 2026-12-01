import { createHash } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Hocuspocus } from '@hocuspocus/server';
import { pageRoom } from '@radiona/shared';
import { verifyInternalWrite } from '@radiona/shared/collab';
import { canUserAccessPage } from '@radiona/db';
import { replaceDocumentContent } from './snapshot';

/**
 * `POST /internal/pages/:id/replace` — the web app replacing a page's content on
 * behalf of a user (API, MCP, GitHub docs sync). Going through the live room is
 * the only correct write once a page has Yjs state: open editors get the change
 * at once and the normal store hook persists state + snapshot.
 *
 * Authorization: a one-minute token signed with COLLAB_SECRET, bound to this page
 * and to the SHA-256 of the body, plus a fresh DB check of the user's write access.
 * Nginx doesn't forward /internal/, but the token is what actually protects it.
 */

const PATH = /^\/internal\/pages\/([0-9a-f-]{36})\/replace$/;
const MAX_BODY = 8 * 1024 * 1024;

export function isInternalRequest(request: IncomingMessage): boolean {
  return (request.url ?? '').startsWith('/internal/');
}

function send(response: ServerResponse, status: number, body: object): void {
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(body));
}

async function readBody(request: IncomingMessage): Promise<Buffer | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
    size += buffer.length;
    if (size > MAX_BODY) return null;
    chunks.push(buffer);
  }
  return Buffer.concat(chunks);
}

export async function handleInternalRequest(
  request: IncomingMessage,
  response: ServerResponse,
  instance: Hocuspocus,
  secret: string,
): Promise<void> {
  const match = PATH.exec((request.url ?? '').split('?')[0] ?? '');
  if (request.method !== 'POST' || !match?.[1]) {
    send(response, 404, { error: 'Not found' });
    return;
  }
  const pageId = match[1];

  const header = request.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const claims = token ? await verifyInternalWrite(token, secret) : null;
  if (!claims || claims.pageId !== pageId) {
    send(response, 401, { error: 'Unauthorized' });
    return;
  }

  const body = await readBody(request);
  if (!body) {
    send(response, 413, { error: 'Too large' });
    return;
  }
  if (createHash('sha256').update(body).digest('hex') !== claims.bodySha256) {
    send(response, 401, { error: 'Unauthorized' });
    return;
  }
  if (!(await canUserAccessPage(claims.userId, pageId, 'write'))) {
    send(response, 403, { error: 'Forbidden' });
    return;
  }

  let blocks: unknown;
  try {
    blocks = (JSON.parse(body.toString('utf8')) as { blocks?: unknown }).blocks;
  } catch {
    send(response, 400, { error: 'Invalid JSON' });
    return;
  }

  const connection = await instance.openDirectConnection(pageRoom(pageId), {
    userId: claims.userId,
    checkedAt: Date.now(),
  });
  try {
    let failure: unknown = null;
    await connection.transact((document) => {
      try {
        replaceDocumentContent(document, blocks);
      } catch (error) {
        failure = error;
      }
    });
    if (failure) {
      send(response, 400, { error: 'Invalid blocks' });
      return;
    }
  } finally {
    // Disconnecting runs the store hooks, which persist state and snapshot.
    await connection.disconnect();
  }
  send(response, 200, { ok: true });
}
