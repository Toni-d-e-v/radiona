import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/**
 * tailwind-merge only knows Tailwind's stock scales. Our type ramp is custom
 * (`text-title/h2/h3/body/ui/meta/label`), so out of the box it misfiled those
 * as text-colour or text-alignment utilities and dropped one side of any
 * `cn('text-label', 'text-left')` — which is how table headers lost their size
 * and casing while neighbouring cells kept theirs.
 *
 * Declaring the scale here puts it in the right conflict group.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{ text: ['title', 'h2', 'h3', 'body', 'ui', 'meta', 'label'] }],
    },
  },
});

/** Merge conditional class names, with later Tailwind utilities winning. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
