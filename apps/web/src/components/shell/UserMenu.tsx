'use client';

import Link from 'next/link';
import { ChevronsUpDown, LogOut, UserRound } from 'lucide-react';
import { Avatar, Menu, MenuItem, MenuLabel, MenuSeparator } from '@/components/ui';
import { ThemeToggle } from './ThemeToggle';

const ROLE_LABELS: Record<string, string> = {
  owner: 'Owner',
  admin: 'Admin',
  member: 'Member',
  staff: 'Staff',
  client: 'Client',
};

/** Sits at the foot of the rail, so the menu opens upward into free space. */
export function UserMenu({
  userName,
  avatarUrl,
  role,
  onSignOut,
}: {
  userName: string;
  avatarUrl: string | null;
  role: string;
  onSignOut: () => Promise<void>;
}) {
  return (
    <Menu
      placement="top-start"
      trigger={
        <button
          type="button"
          aria-label="Account and settings"
          className="flex w-full items-center gap-2 rounded px-1.5 py-1 text-ui text-ink transition-colors hover:bg-surface-sunken"
        >
          <Avatar name={userName} src={avatarUrl} size="md" />
          <span className="min-w-0 flex-1 truncate text-left">{userName}</span>
          <ChevronsUpDown className="size-3.5 shrink-0 text-ink-subtle" aria-hidden />
        </button>
      }
    >
      <MenuLabel>
        {userName} · {ROLE_LABELS[role] ?? role}
      </MenuLabel>
      <MenuSeparator />
      <MenuItem render={<Link href="/settings/account" />}>
        <UserRound />
        Account settings
      </MenuItem>
      <MenuSeparator />
      <MenuLabel>Theme</MenuLabel>
      <ThemeToggle />
      <MenuSeparator />
      <form action={onSignOut}>
        <MenuItem render={<button type="submit" />} className="w-full">
          <LogOut />
          Sign out
        </MenuItem>
      </form>
    </Menu>
  );
}
