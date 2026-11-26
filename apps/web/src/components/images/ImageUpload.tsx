'use client';

import { useRef } from 'react';
import { ImageUp, Trash2 } from 'lucide-react';
import { setImageAction } from '@/server/image-actions';
import { formDataOf, useAction } from '@/lib/use-action';
import { Button } from '@/components/ui';
import { cn } from '@/lib/cn';

/**
 * Pick a logo or photo; it uploads at once. The preview is the stored image, so
 * what you see is what everyone else sees.
 */
export function ImageUpload({
  purpose,
  clientId,
  current,
  label,
  fallback,
  round = false,
}: {
  purpose: 'org_logo' | 'client_logo' | 'avatar';
  clientId?: string;
  current: string | null;
  /** Names the image for assistive tech and in the buttons, e.g. "logo". */
  label: string;
  /** Shown when there is no image, e.g. initials. */
  fallback: React.ReactNode;
  round?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const { run, pending } = useAction();

  async function upload(file: File): Promise<void> {
    const data = new FormData();
    data.set('purpose', purpose);
    if (clientId) data.set('clientId', clientId);
    data.set('file', file);
    await run(() => setImageAction({}, data));
  }

  return (
    <div className="flex items-center gap-4">
      <span
        className={cn(
          'flex size-16 shrink-0 items-center justify-center overflow-hidden border border-line bg-surface-sunken text-h3 text-ink-muted',
          round ? 'rounded-full' : 'rounded-lg',
        )}
      >
        {current ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={current} alt={`Current ${label}`} className="size-full object-contain" />
        ) : (
          fallback
        )}
      </span>
      <div className="flex flex-col items-start gap-1.5">
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" disabled={pending} onClick={() => input.current?.click()}>
            <ImageUp />
            {pending ? 'Uploading…' : current ? `Replace ${label}` : `Upload ${label}`}
          </Button>
          {current ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() =>
                void run(() =>
                  setImageAction({}, formDataOf({ purpose, clientId: clientId ?? '' })),
                )
              }
            >
              <Trash2 />
              Remove
            </Button>
          ) : null}
        </div>
        <p className="text-meta text-ink-subtle">PNG, JPEG, GIF or WebP, up to 2 MB.</p>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        className="sr-only"
        aria-label={`Choose ${label}`}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void upload(file);
        }}
      />
    </div>
  );
}
