'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, Paperclip, Upload } from 'lucide-react';
import { Button, Card, Section } from '@/components/ui';

interface FileItem {
  id: string;
  filename: string;
  sizeBytes: number;
  mimeType: string;
}

function humanSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function Attachments({
  projectId,
  files,
  canUpload,
}: {
  projectId: string;
  files: FileItem[];
  canUpload: boolean;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);

    const body = new FormData();
    body.set('projectId', projectId);
    body.set('file', file);
    const res = await fetch('/api/files', { method: 'POST', body });

    setBusy(false);
    event.target.value = '';
    if (!res.ok) {
      setError(
        res.status === 413 ? 'That file is over the 25 MB limit.' : 'Upload failed. Try again.',
      );
      return;
    }
    router.refresh();
  }

  return (
    <Section
      title={`Files (${files.length})`}
      action={
        canUpload ? (
          <>
            <input
              ref={inputRef}
              type="file"
              onChange={onChange}
              className="sr-only"
              aria-label="Upload a file"
            />
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
            >
              <Upload />
              {busy ? 'Uploading…' : 'Upload'}
            </Button>
          </>
        ) : null
      }
    >
      {files.length === 0 ? (
        <p className="flex items-center gap-2 text-xs text-ink-muted">
          <Paperclip className="size-3.5" />
          No files attached to this project yet.
        </p>
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {files.map((file) => (
              <li key={file.id}>
                <a
                  href={`/api/files/${file.id}`}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 text-[0.8125rem] transition-colors hover:bg-surface-sunken"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Download className="size-3.5 shrink-0 text-ink-subtle" />
                    <span className="truncate text-ink">{file.filename}</span>
                  </span>
                  <span className="shrink-0 tabular text-xs text-ink-muted">
                    {humanSize(file.sizeBytes)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {error ? <p className="text-xs text-danger">{error}</p> : null}
    </Section>
  );
}
