'use client';

import { createContext, useContext } from 'react';

/** What blocks inside the editor need to reach the page's linked repositories. */
export interface RepoContextValue {
  pageId: string;
  repos: { id: string; fullName: string }[];
  editable: boolean;
}

export const RepoContext = createContext<RepoContextValue>({
  pageId: '',
  repos: [],
  editable: false,
});

export function useRepoContext(): RepoContextValue {
  return useContext(RepoContext);
}
