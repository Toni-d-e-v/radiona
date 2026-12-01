import { Server } from '@hocuspocus/server';
import * as Y from 'yjs';
import { APP_NAME, pageIdFromRoom } from '@radiona/shared';
import { verifyCollabToken } from '@radiona/shared/collab';
import {
  canUserAccessPage,
  getPageById,
  getPageDocState,
  savePageDocState,
  savePageSnapshot,
} from '@radiona/db';
import { deriveSnapshot, docFromSnapshot } from './snapshot';
import { handleInternalRequest, isInternalRequest } from './internal';

/**
 * Hocuspocus collaboration server (build-plan.md §6).
 *
 * Auth is enforced twice: the web app mints a signed collab token only after
 * verifying page WRITE access, and `onAuthenticate` here re-verifies the token
 * AND re-checks write access against the DB via the shared `canAccess`. On
 * store, the Yjs binary is persisted and the BlockNote snapshot + plaintext are
 * derived into `pages.content` / `pages.content_text`.
 */

const port = Number.parseInt(process.env.COLLAB_PORT ?? '1234', 10);
const secret = process.env.COLLAB_SECRET;
if (!secret) {
  throw new Error('COLLAB_SECRET is not set. Copy .env.example to .env and configure it.');
}
const collabSecret: string = secret;

const RECHECK_MS = 15_000;

interface CollabContext {
  userId: string;
  checkedAt: number;
}

const server = new Server<CollabContext>({
  port,
  name: `${APP_NAME}-collab`,

  async onAuthenticate({ token, documentName }) {
    const pageId = pageIdFromRoom(documentName);
    if (!pageId) throw new Error('Unknown room');

    const claims = await verifyCollabToken(token, collabSecret);
    if (!claims || claims.pageId !== pageId) {
      throw new Error('Invalid collaboration token');
    }

    // Re-check write access against the database — the token is necessary, not
    // sufficient. A user whose access was revoked cannot edit even with a
    // still-valid token.
    const allowed = await canUserAccessPage(claims.userId, pageId, 'write');
    if (!allowed) throw new Error('Forbidden');

    return { userId: claims.userId, checkedAt: Date.now() };
  },

  // Access is re-checked while a connection is open, not just when it starts, so
  // removing someone from a project ends their editing session too.
  async beforeHandleMessage({ context, documentName }) {
    const now = Date.now();
    if (now - context.checkedAt < RECHECK_MS) return;
    const pageId = pageIdFromRoom(documentName);
    if (!pageId || !(await canUserAccessPage(context.userId, pageId, 'write'))) {
      throw new Error('Forbidden');
    }
    context.checkedAt = now;
  },

  // Server-to-server writes from the web app (see internal.ts). Throwing ends
  // Hocuspocus's own handling once the response has been sent.
  async onRequest({ request, response, instance }) {
    if (!isInternalRequest(request)) return;
    try {
      await handleInternalRequest(request, response, instance, collabSecret);
    } catch (error) {
      console.error('[collab] internal request failed:', error);
      if (!response.headersSent) {
        response.writeHead(500, { 'Content-Type': 'application/json' });
        response.end(JSON.stringify({ error: 'Internal error' }));
      }
    }
    // Hocuspocus stops its default handling when this hook throws.
    throw null;
  },

  async onLoadDocument({ documentName, document }) {
    const pageId = pageIdFromRoom(documentName);
    if (!pageId) return document;
    const state = await getPageDocState(pageId);
    if (state) {
      Y.applyUpdate(document, new Uint8Array(state));
      return document;
    }
    // Pages created from a snapshot (templates, seed) have no Yjs state yet. Start
    // from the snapshot, or the first keystroke would overwrite it with a blank doc.
    const page = await getPageById(pageId);
    const seeded = docFromSnapshot(page?.content);
    if (seeded) {
      const update = Y.encodeStateAsUpdate(seeded);
      // Persist now: rebuilding twice would mint different Yjs ids and, merged into a
      // reconnecting client, duplicate every block.
      await savePageDocState(pageId, Buffer.from(update));
      Y.applyUpdate(document, update);
    }
    return document;
  },

  async onStoreDocument({ documentName, document }) {
    const pageId = pageIdFromRoom(documentName);
    if (!pageId) return;

    // 1) Persist the authoritative CRDT state.
    await savePageDocState(pageId, Buffer.from(Y.encodeStateAsUpdate(document)));

    // 2) Derive + persist the render snapshot and search plaintext.
    const { content, text } = deriveSnapshot(document);
    await savePageSnapshot(pageId, content, text);
  },
});

server
  .listen()
  .then(() => {
    console.log(`[collab] ${APP_NAME} collaboration server listening on :${port}`);
  })
  .catch((error: unknown) => {
    console.error('[collab] failed to start:', error);
    process.exitCode = 1;
  });
