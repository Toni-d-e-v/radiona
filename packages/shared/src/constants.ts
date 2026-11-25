/**
 * Cross-cutting constants shared by the web app and the collab server.
 *
 * Domain constants (enums, the visibility ladder, permission logic) land here
 * in later phases. Phase 0 keeps this to the bare identity of the product so
 * both apps and the tooling agree on one source of truth.
 */

export const APP_NAME = 'radiona' as const;

/**
 * Page visibility ladder, ordered least- to most-exposed. The ordering is the
 * backbone of the access model enforced from Phase 2 onward — a reader granted
 * a level may read everything at or below it, never above.
 */
export const VISIBILITY_LADDER = ['private', 'internal', 'client', 'public'] as const;
export type Visibility = (typeof VISIBILITY_LADDER)[number];

/**
 * The Yjs XML fragment name BlockNote stores its document under. The web editor
 * and the collab server's snapshot derivation must agree on this exact value
 * (it is BlockNote's default).
 */
export const COLLAB_FRAGMENT = 'prosemirror' as const;

/** Collab room (Yjs document) name for a page. */
export function pageRoom(pageId: string): string {
  return `page:${pageId}`;
}

/** Parse a page id out of a room name, or null if it isn't a page room. */
export function pageIdFromRoom(room: string): string | null {
  const prefix = 'page:';
  return room.startsWith(prefix) ? room.slice(prefix.length) : null;
}
