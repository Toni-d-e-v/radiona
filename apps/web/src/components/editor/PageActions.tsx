'use client';

import { useActionState } from 'react';
import { Archive, Check, MoreHorizontal } from 'lucide-react';
import type { Visibility } from '@radiona/shared';
import { archivePageAction, setVisibilityAction } from '@/server/page-actions';
import { Button, Menu, MenuItem, MenuLabel, VisibilityGauge } from '@/components/ui';
import { ActionForm } from '@/components/ui/ActionForm';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';
import type { ActionState } from '@/lib/action-state';

const LEVELS: Visibility[] = ['private', 'internal', 'client', 'public'];

const DESCRIPTIONS: Record<Visibility, string> = {
  private: 'Only you, plus owners and admins',
  internal: 'Your team on this project',
  client: 'Your team and the client',
  public: 'Anyone with the link',
};

/** Visibility picker + archive, collapsed into the document header. */
export function PageActions({
  pageId,
  visibility,
  shareSlot,
}: {
  pageId: string;
  visibility: Visibility;
  shareSlot?: React.ReactNode;
}) {
  const [state, action] = useActionState(setVisibilityAction, {} as ActionState);
  // No inline error surface in a menu — failures have to be toasted.
  useRefreshOnSuccess(state, { toastErrors: true });

  return (
    <div className="flex items-center gap-1.5">
      <Menu
        trigger={
          <Button type="button" variant="ghost" size="sm">
            <VisibilityGauge visibility={visibility} />
          </Button>
        }
      >
        <MenuLabel>Who can see this</MenuLabel>
        {LEVELS.map((level) => (
          <MenuItem
            key={level}
            render={
              <form action={action}>
                <input type="hidden" name="pageId" value={pageId} />
                <input type="hidden" name="visibility" value={level} />
                <button type="submit" className="flex w-full items-center gap-2 text-left">
                  <VisibilityGauge visibility={level} showLabel={false} />
                  <span className="flex-1">
                    <span className="block capitalize">{level}</span>
                    <span className="block text-[0.6875rem] text-ink-subtle">
                      {DESCRIPTIONS[level]}
                    </span>
                  </span>
                  {level === visibility ? <Check className="size-3.5 text-accent" /> : null}
                </button>
              </form>
            }
          />
        ))}
      </Menu>

      {shareSlot}

      <Menu
        trigger={
          <Button type="button" variant="ghost" size="sm" aria-label="More actions">
            <MoreHorizontal />
          </Button>
        }
      >
        <MenuItem
          render={
            <ActionForm
              action={archivePageAction}
              confirm={{
                title: 'Archive this document?',
                body: 'It leaves the sidebar and any public link stops working. You can restore it later.',
                confirmLabel: 'Archive document',
              }}
            >
              <input type="hidden" name="pageId" value={pageId} />
              <button
                type="submit"
                className="flex w-full items-center gap-2 text-left text-danger"
              >
                <Archive />
                Archive document
              </button>
            </ActionForm>
          }
        />
      </Menu>
    </div>
  );
}
