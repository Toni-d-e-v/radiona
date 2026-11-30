'use client';

import * as Ariakit from '@ariakit/react';
import { ChevronLeft, ChevronRight, ExternalLink, X } from 'lucide-react';

export interface ViewerImage {
  id: string;
  filename: string;
}

/** Where an uploaded file's bytes are served. */
export const fileSrc = (image: ViewerImage): string => `/api/files/${image.id}`;

/** Types a browser shows in an <img>; anything else downloads. */
export const VIEWABLE_IMAGES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];

/**
 * A picture shown large over the page, with arrows between several. The caller
 * owns the dialog store and which image is current.
 */
export function ImageViewer({
  dialog,
  images,
  index,
  onIndex,
}: {
  dialog: Ariakit.DialogStore;
  images: ViewerImage[];
  index: number;
  onIndex: (index: number) => void;
}) {
  const current = images[index] ?? images[0];
  const many = images.length > 1;
  const step = (by: number) => onIndex((index + by + images.length) % images.length);

  return (
    <Ariakit.Dialog
      store={dialog}
      backdrop={<div className="fixed inset-0 z-40 animate-fade-in bg-scrim/80" />}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 p-4 sm:p-10"
      onKeyDown={(event) => {
        if (!many) return;
        if (event.key === 'ArrowRight') step(1);
        if (event.key === 'ArrowLeft') step(-1);
      }}
    >
      {current ? (
        <>
          <Ariakit.DialogHeading className="sr-only">{current.filename}</Ariakit.DialogHeading>
          {/* Clicking the dark area around the picture closes it. */}
          <div
            aria-hidden
            className="absolute inset-0 cursor-zoom-out"
            onClick={() => dialog.hide()}
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={fileSrc(current)}
            alt={current.filename}
            className="relative max-h-[calc(100dvh-8rem)] max-w-full animate-pop-in rounded-lg object-contain shadow-pop"
          />
          <div className="relative flex items-center gap-2 rounded-lg border border-line bg-surface-raised px-2 py-1 text-meta text-ink-muted shadow-pop">
            {many ? (
              <button
                type="button"
                aria-label="Previous image"
                className="rounded p-1 hover:bg-surface-sunken hover:text-ink"
                onClick={() => step(-1)}
              >
                <ChevronLeft className="size-4" />
              </button>
            ) : null}
            <span className="max-w-[40vw] truncate">
              {current.filename}
              {many ? ` · ${index + 1} of ${images.length}` : ''}
            </span>
            {many ? (
              <button
                type="button"
                aria-label="Next image"
                className="rounded p-1 hover:bg-surface-sunken hover:text-ink"
                onClick={() => step(1)}
              >
                <ChevronRight className="size-4" />
              </button>
            ) : null}
            <a
              href={fileSrc(current)}
              target="_blank"
              rel="noreferrer"
              aria-label="Open the original in a new tab"
              className="rounded p-1 hover:bg-surface-sunken hover:text-ink"
            >
              <ExternalLink className="size-4" />
            </a>
            <Ariakit.DialogDismiss
              aria-label="Close image"
              className="rounded p-1 hover:bg-surface-sunken hover:text-ink"
            >
              <X className="size-4" />
            </Ariakit.DialogDismiss>
          </div>
        </>
      ) : null}
    </Ariakit.Dialog>
  );
}
