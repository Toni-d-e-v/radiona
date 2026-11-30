'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import * as Ariakit from '@ariakit/react';
import { Download, Image as ImageIcon, Paperclip, Trash2, Upload } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Section } from '@/components/ui';
import { ActionForm } from '@/components/ui/ActionForm';
import { ImageViewer, VIEWABLE_IMAGES } from '@/components/ui/ImageViewer';
import { deleteFileAction, setFileVisibilityAction } from '@/server/file-actions';

interface FileItem {
  id: string;
  filename: string;
  sizeBytes: number;
  mimeType: string;
  clientVisible: boolean;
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
  canShare = canUpload,
}: {
  projectId: string;
  files: FileItem[];
  canUpload: boolean;
  /** May show files to the client (the server checks this too). */
  canShare?: boolean;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Pictures open in a viewer; everything else downloads.
  const viewer = Ariakit.useDialogStore();
  const images = files.filter((file) => VIEWABLE_IMAGES.includes(file.mimeType));
  const [shown, setShown] = useState(0);

  async function onChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);

    const body = new FormData();
    body.set('projectId', projectId);
    body.set('file', file);
    const input = event.target;
    const res = await fetch('/api/files', { method: 'POST', body }).catch(() => null);

    setBusy(false);
    input.value = '';
    if (!res?.ok) {
      setError(
        res?.status === 413 ? 'That file is over the 25 MB limit.' : 'Upload failed. Try again.',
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
        <EmptyState
          icon={Paperclip}
          title="No files yet"
          description="Files are internal until you share them with the client. 25 MB each."
        />
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {files.map((file) => (
              <li key={file.id} className="flex flex-wrap items-center justify-end gap-x-2 pr-3">
                {images.includes(file) ? (
                  <button
                    type="button"
                    aria-label={`View ${file.filename}`}
                    onClick={() => {
                      setShown(images.indexOf(file));
                      viewer.show();
                    }}
                    className="flex min-w-0 flex-1 basis-56 items-center justify-between gap-3 px-4 py-2.5 text-ui transition-colors hover:bg-surface-sunken text-left"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <ImageIcon className="size-3.5 shrink-0 text-ink-subtle" />
                      <span className="truncate text-ink">{file.filename}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-3 tabular text-meta text-ink-muted">
                      {file.clientVisible ? <Badge tone="accent">Shared</Badge> : null}
                      {humanSize(file.sizeBytes)}
                    </span>
                  </button>
                ) : (
                  <a
                    href={`/api/files/${file.id}`}
                    className="flex min-w-0 flex-1 basis-56 items-center justify-between gap-3 px-4 py-2.5 text-ui transition-colors hover:bg-surface-sunken"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Download className="size-3.5 shrink-0 text-ink-subtle" />
                      <span className="truncate text-ink">{file.filename}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-3 tabular text-meta text-ink-muted">
                      {file.clientVisible ? <Badge tone="accent">Shared</Badge> : null}
                      {humanSize(file.sizeBytes)}
                    </span>
                  </a>
                )}
                {canUpload ? (
                  <>
                    {canShare ? (
                      <ActionForm action={setFileVisibilityAction}>
                        <input type="hidden" name="fileId" value={file.id} />
                        <input
                          type="hidden"
                          name="clientVisible"
                          value={file.clientVisible ? 'false' : 'true'}
                        />
                        <Button
                          type="submit"
                          variant="ghost"
                          size="sm"
                          aria-label={
                            file.clientVisible
                              ? `Hide ${file.filename} from the client`
                              : `Share ${file.filename} with the client`
                          }
                        >
                          {file.clientVisible ? 'Stop sharing' : 'Share with client'}
                        </Button>
                      </ActionForm>
                    ) : null}
                    <ActionForm
                      action={deleteFileAction}
                      confirm={{
                        title: `Delete ${file.filename}?`,
                        body: 'The file is removed permanently.',
                        confirmLabel: 'Delete file',
                      }}
                    >
                      <input type="hidden" name="fileId" value={file.id} />
                      <Button
                        type="submit"
                        variant="ghost"
                        size="sm"
                        aria-label={`Delete ${file.filename}`}
                        className="text-danger hover:bg-danger/10"
                      >
                        <Trash2 />
                      </Button>
                    </ActionForm>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {error ? <p className="text-xs text-danger">{error}</p> : null}
      <ImageViewer dialog={viewer} images={images} index={shown} onIndex={setShown} />
    </Section>
  );
}
