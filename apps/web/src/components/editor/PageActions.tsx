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
  shareSlot,
}: {
  pageId: string;
  visibility: Visibility;
  /** Only the page's creator may make it private. */
  isAuthor: boolean;
  shareSlot?: React.ReactNode;
}) {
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
          level === 'private' && !isAuthor ? (
            <MenuItem key={level} disabled className="cursor-not-allowed opacity-60">
              <VisibilityChip visibility={level} compact />
              <span className="flex-1">
                <span className="block">Private</span>
                <span className="block text-label text-ink-subtle">
                  Only the person who created it can make it private
                </span>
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

      {shareSlot}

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
    </div>
  );
}
