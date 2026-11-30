'use client';

import { useState } from 'react';
import * as Ariakit from '@ariakit/react';
import { ChevronLeft, ChevronRight, ExternalLink, X } from 'lucide-react';

interface CommentImage {
  id: string;
  filename: string;
}

const src = (image: CommentImage): string => `/api/files/${image.id}`;

/** A comment's images as thumbnails; one opens large in a modal, not a new tab. */
export function CommentImages({ images }: { images: CommentImage[] }) {
  const dialog = Ariakit.useDialogStore();
  const [index, setIndex] = useState(0);
  const current = images[index] ?? images[0];
  const many = images.length > 1;
  const step = (by: number) => setIndex((i) => (i + by + images.length) % images.length);

  return (
    <>
      <ul className="mt-2 flex flex-wrap gap-2">
        {images.map((image, i) => (
          <li key={image.id}>
            <button
              type="button"
              aria-label={`Open ${image.filename}`}
              className="block rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              onClick={() => {
                setIndex(i);
                dialog.show();
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src(image)}
                alt={image.filename}
                loading="lazy"
                className="max-h-40 max-w-full cursor-zoom-in rounded border border-line object-contain hover:border-line-strong sm:max-w-xs"
              />
            </button>
          </li>
        ))}
      </ul>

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
              src={src(current)}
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
                href={src(current)}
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
    </>
  );
}
