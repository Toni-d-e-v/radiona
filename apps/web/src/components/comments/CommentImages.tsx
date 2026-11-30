'use client';

import { useState } from 'react';
import * as Ariakit from '@ariakit/react';
import { fileSrc, ImageViewer, type ViewerImage } from '@/components/ui/ImageViewer';

/** A comment's images as thumbnails; one opens large in a modal, not a new tab. */
export function CommentImages({ images }: { images: ViewerImage[] }) {
  const dialog = Ariakit.useDialogStore();
  const [index, setIndex] = useState(0);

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
                src={fileSrc(image)}
                alt={image.filename}
                loading="lazy"
                className="max-h-40 max-w-full cursor-zoom-in rounded border border-line object-contain hover:border-line-strong sm:max-w-xs"
              />
            </button>
          </li>
        ))}
      </ul>

      <ImageViewer dialog={dialog} images={images} index={index} onIndex={setIndex} />
    </>
  );
}
