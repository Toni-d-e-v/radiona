'use client';

import { useEffect, useMemo, useState } from 'react';
import * as Ariakit from '@ariakit/react';
import { FileCode, X } from 'lucide-react';
import { listRepoFilesAction, readRepoFileAction } from '@/server/code-actions';
import { Button, Field, FormMessage, Input, Select } from '@/components/ui';
import { cn } from '@/lib/cn';

export interface CodeRefProps {
  repo: string;
  path: string;
  sha: string;
  startLine: number;
  endLine: number;
  language: string;
  snippet: string;
}

/** Keeps a document readable: longer excerpts belong in the repository. */
const MAX_EXCERPT = 300;

interface Loaded {
  sha: string;
  lines: string[];
  language: string;
  truncated: boolean;
}

/**
 * Pick a file and a line range from a linked repository. The chosen lines are
 * copied into the block, pinned to the commit they were read at.
 */
export function CodeRefPicker({
  pageId,
  repos,
  onInsert,
  onClose,
}: {
  pageId: string;
  repos: { id: string; fullName: string }[];
  onInsert: (props: CodeRefProps) => void;
  onClose: () => void;
}) {
  const [repoId, setRepoId] = useState(repos[0]?.id ?? '');
  const [paths, setPaths] = useState<string[] | null>(null);
  const [query, setQuery] = useState('');
  const [path, setPath] = useState<string | null>(null);
  const [file, setFile] = useState<Loaded | null>(null);
  const [start, setStart] = useState(1);
  const [end, setEnd] = useState(1);
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const repo = repos.find((r) => r.id === repoId);

  useEffect(() => {
    if (!repoId) return;
    let live = true;
    setPaths(null);
    setPath(null);
    setFile(null);
    setError(undefined);
    void listRepoFilesAction(pageId, repoId).then((result) => {
      if (!live) return;
      if (result.ok) setPaths(result.data.paths);
      else setError(result.error);
    });
    return () => {
      live = false;
    };
  }, [pageId, repoId]);

  const matches = useMemo(() => {
    if (!paths) return [];
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return paths.filter((p) => words.every((word) => p.toLowerCase().includes(word))).slice(0, 50);
  }, [paths, query]);

  async function open(next: string) {
    setPath(next);
    setFile(null);
    setBusy(true);
    setError(undefined);
    try {
      const result = await readRepoFileAction({ pageId, repoId, path: next });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setFile(result.data);
      setStart(1);
      setEnd(Math.min(result.data.lines.length, 30) || 1);
    } finally {
      setBusy(false);
    }
  }

  function pickLine(line: number, extend: boolean) {
    if (extend) {
      setStart(Math.min(start, line));
      setEnd(Math.max(start, line));
    } else {
      setStart(line);
      setEnd(line);
    }
  }

  const total = file?.lines.length ?? 0;
  const rangeError =
    start < 1 || end < start || end > total
      ? `Pick lines between 1 and ${total}.`
      : end - start + 1 > MAX_EXCERPT
        ? `Keep it to ${MAX_EXCERPT} lines or fewer.`
        : undefined;

  function insert() {
    if (!file || !path || !repo || rangeError) return;
    onInsert({
      repo: repo.fullName,
      path,
      sha: file.sha,
      startLine: start,
      endLine: end,
      language: file.language,
      snippet: file.lines.slice(start - 1, end).join('\n'),
    });
  }

  return (
    <Ariakit.Dialog
      open
      onClose={onClose}
      backdrop={<div className="fixed inset-0 z-40 animate-fade-in bg-scrim/60" />}
      className="fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[min(52rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col animate-pop-in rounded-lg border border-line bg-surface-raised shadow-pop"
    >
      <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
        <Ariakit.DialogHeading className="font-display text-h3 font-semibold text-ink">
          Code from a repository
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss
          className="rounded p-1 text-ink-subtle transition-colors hover:bg-surface-sunken hover:text-ink"
          aria-label="Close"
        >
          <X className="size-4" />
        </Ariakit.DialogDismiss>
      </div>

      <div className="grid min-h-0 flex-1 gap-4 overflow-hidden p-4 md:grid-cols-[18rem_1fr]">
        <div className="flex min-h-0 flex-col gap-3">
          {repos.length > 1 ? (
            <Field label="Repository">
              <Select value={repoId} onChange={(event) => setRepoId(event.target.value)}>
                {repos.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.fullName}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}
          <Field label="File">
            <Input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={paths ? `Search ${paths.length} files` : 'Loading files…'}
              aria-label="Search files"
            />
          </Field>
          <ul
            className="min-h-0 flex-1 overflow-y-auto rounded-md border border-line"
            aria-label="Files"
          >
            {matches.map((p) => (
              <li key={p}>
                <button
                  type="button"
                  onClick={() => void open(p)}
                  className={cn(
                    'flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-meta text-ink hover:bg-surface-sunken',
                    p === path && 'bg-accent-weak text-accent-ink',
                  )}
                >
                  <FileCode className="size-3.5 shrink-0 text-ink-subtle" aria-hidden />
                  <span className="truncate font-mono">{p}</span>
                </button>
              </li>
            ))}
            {paths && matches.length === 0 ? (
              <li className="px-2.5 py-2 text-meta text-ink-muted">No files match.</li>
            ) : null}
          </ul>
        </div>

        <div className="flex min-h-0 flex-col gap-3">
          {file ? (
            <>
              <div className="flex flex-wrap items-end gap-3">
                <Field label="From line">
                  <Input
                    type="number"
                    min={1}
                    max={total}
                    value={start}
                    onChange={(event) => setStart(Number(event.target.value))}
                    className="w-24"
                  />
                </Field>
                <Field label="To line">
                  <Input
                    type="number"
                    min={1}
                    max={total}
                    value={end}
                    onChange={(event) => setEnd(Number(event.target.value))}
                    className="w-24"
                  />
                </Field>
                <p className="pb-2 text-meta text-ink-muted">
                  Click a line number; shift-click to extend.
                </p>
              </div>
              <div className="min-h-0 flex-1 overflow-auto rounded-md border border-line bg-surface">
                <pre className="text-meta leading-5">
                  {file.lines.map((text, index) => {
                    const line = index + 1;
                    const picked = line >= start && line <= end;
                    return (
                      <div key={line} className={cn('flex', picked && 'bg-accent-weak')}>
                        <button
                          type="button"
                          onClick={(event) => pickLine(line, event.shiftKey)}
                          className="w-12 shrink-0 select-none pr-2 text-right text-ink-subtle hover:text-ink"
                          aria-label={`Line ${line}`}
                        >
                          {line}
                        </button>
                        <code className="whitespace-pre pr-3 text-ink">{text || ' '}</code>
                      </div>
                    );
                  })}
                </pre>
              </div>
              {file.truncated ? (
                <p className="text-meta text-ink-muted">
                  Only the first lines of this file are shown.
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-ui text-ink-muted">
              {busy ? 'Opening…' : 'Choose a file to pick lines from it.'}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
        <FormMessage error={error ?? (file ? rangeError : undefined)} />
        <div className="ml-auto flex gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={!file || Boolean(rangeError)}
            onClick={insert}
          >
            Insert {file && !rangeError ? `${end - start + 1} lines` : 'code'}
          </Button>
        </div>
      </div>
    </Ariakit.Dialog>
  );
}
