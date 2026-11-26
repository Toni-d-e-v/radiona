import type { Actor } from '@radiona/shared';
import { logoutAction } from '@/server/auth-actions';
import { Rail, type RailData } from '@/components/shell/Rail';
import { UserMenu } from '@/components/shell/UserMenu';
import { RailDocsProvider } from '@/components/shell/RailDocs';
import { ChromeProvider } from '@/components/shell/chrome';
import { Topbar } from '@/components/shell/Topbar';

/**
 * The authenticated staff shell: one navigation rail, one topbar, one content
 * column.
 *
 * The providers wrap everything because the rail and the topbar render above the
 * routes that know what belongs in them — a project layout supplies its document
 * tree and its breadcrumb trail upward into chrome that was already on screen.
 */
export function AppShell({
  actor,
  userName,
  avatarUrl,
  rail,
  children,
}: {
  actor: Actor;
  userName: string;
  avatarUrl: string | null;
  rail: RailData;
  children: React.ReactNode;
}) {
  return (
    <ChromeProvider>
      <RailDocsProvider>
        <div className="density-compact flex min-h-screen bg-canvas">
          <Rail
            data={rail}
            userSlot={
              <UserMenu
                userName={userName}
                avatarUrl={avatarUrl}
                role={actor.orgRole ?? actor.kind}
                onSignOut={logoutAction}
              />
            }
          />

          <div className="flex min-w-0 flex-1 flex-col">
            <Topbar />
            <main id="main" className="min-w-0 flex-1 p-gutter">
              {children}
            </main>
          </div>
        </div>
      </RailDocsProvider>
    </ChromeProvider>
  );
}
