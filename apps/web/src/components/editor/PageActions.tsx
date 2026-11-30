'use client';

import { Archive, Check, MoreHorizontal } from 'lucide-react';
import type { Visibility } from '@radiona/shared';
import { archivePageAction, setVisibilityAction } from '@/server/page-actions';
import { ActionMenuItem, Button, Menu, MenuItem, MenuLabel, VisibilityChip } from '@/components/ui';

const LEVELS: Visibility[] = ['private', 'internal', 'client', 'public'];

const DESCRIPTIONS: Record<Visibility, string> = {
  private: 'Only you, plus owners and admins',
  internal: 'Your team on this project',
  client: 'Your team and the client',
  public: 'Your team and the client — publish to add a link',
};

/** Visibility picker + archive, collapsed into the document header. */
export function PageActions({
  pageId,
  visibility,
  isAuthor,
  canShare = true,
  canDelete = true,
  shareSlot,
}: {
  pageId: string;
  visibility: Visibility;
  /** Only the page's creator may make it private. */
  isAuthor: boolean;
  /** May set Client or Public (the server checks this too). */
  canShare?: boolean;
  /** May archive (the server checks this too). */
  canDelete?: boolean;
  shareSlot?: React.ReactNode;
}) {
  const locked = (level: Visibility): string | null =>
    level === 'private' && !isAuthor
      ? 'Only the person who created it can make it private'
      : (level === 'client' || level === 'public') && !canShare && level !== visibility
        ? 'You can’t share with the client on this project'
        : null;
  return (
    <div className="flex items-center gap-1.5">
      <Menu
        trigger={
          <Button type="button" variant="ghost" size="sm">
            <VisibilityChip visibility={visibility} />
          </Button>
        }
      >
        <MenuLabel>Who can see this</MenuLabel>
        {LEVELS.map((level) =>
          locked(level) ? (
            <MenuItem key={level} disabled className="cursor-not-allowed opacity-60">
              <VisibilityChip visibility={level} compact />
              <span className="flex-1">
                <span className="block capitalize">{level}</span>
                <span className="block text-label text-ink-subtle">{locked(level)}</span>
              </span>
            </MenuItem>
          ) : (
            <ActionMenuItem
              key={level}
              action={setVisibilityAction}
              fields={{ pageId, visibility: level }}
            >
              <VisibilityChip visibility={level} compact />
              <span className="flex-1">
                <span className="block capitalize">{level}</span>
                <span className="block text-label text-ink-subtle">{DESCRIPTIONS[level]}</span>
              </span>
              {level === visibility ? <Check className="size-3.5 text-accent-ink" /> : null}
            </ActionMenuItem>
          ),
        )}
      </Menu>

      {canShare ? shareSlot : null}

      {canDelete ? (
        <Menu
          trigger={
            <Button type="button" variant="ghost" size="sm" aria-label="More actions">
              <MoreHorizontal />
            </Button>
          }
        >
          <ActionMenuItem
            action={archivePageAction}
            fields={{ pageId }}
            className="text-danger"
            confirm={{
              title: 'Archive this document?',
              body: 'It and any documents nested under it leave the sidebar, and public links stop working. You can restore them from Docs → Archived.',
              confirmLabel: 'Archive document',
            }}
          >
            <Archive />
            Archive document
          </ActionMenuItem>
        </Menu>
      ) : null}
    </div>
  );
}
