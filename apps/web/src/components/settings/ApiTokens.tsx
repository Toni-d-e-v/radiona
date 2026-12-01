'use client';

import { useState } from 'react';
import { Check, Copy, KeyRound } from 'lucide-react';
import type { ApiTokenListItem } from '@radiona/db';
import { createApiTokenAction, revokeApiTokenAction } from '@/server/api-token-actions';
import {
  ActionForm,
  Badge,
  Button,
  Field,
  FormMessage,
  Input,
  Mono,
  RelativeDate,
  Select,
} from '@/components/ui';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';

/**
 * Personal API tokens: for scripts, the GitHub docs sync and AI agents (MCP).
 * A token can do exactly what you can, so it's shown once and stored hashed.
 */
export function ApiTokens({ tokens, appUrl }: { tokens: ApiTokenListItem[]; appUrl: string }) {
  const [created, setCreated] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState(false);
  const [refreshState, setRefreshState] = useState({});
  useRefreshOnSuccess(refreshState);

  async function submit(formData: FormData) {
    setPending(true);
    setError(undefined);
    try {
      const result = await createApiTokenAction(formData);
      if (result.token) {
        setCreated(result.token);
        setCopied(false);
        setRefreshState(result);
      } else {
        setError(result.error ?? 'The token wasn’t created.');
      }
    } finally {
      setPending(false);
    }
  }

  async function copy(text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(true);
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="text-ui text-ink-muted">
        For scripts, the GitHub docs sync and AI assistants. A token acts as you, with your
        permissions. The REST API is at <Mono>{appUrl}/api/v1</Mono> and MCP at{' '}
        <Mono>{appUrl}/api/mcp</Mono>.
      </p>

      {created ? (
        <div
          role="status"
          className="flex flex-col gap-2 rounded-md border border-line bg-surface-raised p-3"
        >
          <p className="text-ui text-ink">Copy your token now. You won’t see it again.</p>
          <div className="flex items-center gap-2">
            <Input readOnly value={created} className="font-mono" aria-label="New API token" />
            <Button type="button" onClick={() => void copy(created)}>
              {copied ? <Check /> : <Copy />}
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
        </div>
      ) : null}

      <form action={(formData) => void submit(formData)} className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_auto_auto]">
          <Field label="Name" hint="What uses it, e.g. “Claude Code” or “docs sync”.">
            <Input name="name" required maxLength={80} />
          </Field>
          <Field label="Access">
            <Select name="scope" defaultValue="write">
              <option value="write">Read and write</option>
              <option value="read">Read only</option>
            </Select>
          </Field>
          <Field label="Expires">
            <Select name="expiresInDays" defaultValue="">
              <option value="">Never</option>
              <option value="30">In 30 days</option>
              <option value="90">In 90 days</option>
              <option value="365">In a year</option>
            </Select>
          </Field>
        </div>
        <FormMessage error={error} />
        <div>
          <Button type="submit" disabled={pending}>
            <KeyRound />
            {pending ? 'Creating…' : 'Create token'}
          </Button>
        </div>
      </form>

      {tokens.length > 0 ? (
        <ul className="flex flex-col divide-y divide-line border-t border-line">
          {tokens.map((token) => (
            <li key={token.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-ui text-ink">{token.name}</span>
                <span className="text-meta text-ink-muted">
                  <Mono>{token.prefix}…</Mono> · used{' '}
                  {token.lastUsedAt ? <RelativeDate date={token.lastUsedAt} /> : 'never'}
                  {token.expiresAt ? (
                    <>
                      {' '}
                      · expires <RelativeDate date={token.expiresAt} />
                    </>
                  ) : null}
                </span>
              </div>
              <Badge>{token.scope === 'read' ? 'Read only' : 'Read and write'}</Badge>
              <ActionForm
                action={revokeApiTokenAction}
                confirm={{
                  title: `Revoke “${token.name}”?`,
                  body: 'Anything using this token stops working immediately.',
                  confirmLabel: 'Revoke',
                  tone: 'danger',
                }}
              >
                <input type="hidden" name="tokenId" value={token.id} />
                <Button type="submit" variant="ghost" size="sm">
                  Revoke
                </Button>
              </ActionForm>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
