'use client';

import { useRef } from 'react';
import { Upload } from 'lucide-react';
import { IMPORT_EXTENSIONS } from '@radiona/shared';
import { importPageAction } from '@/server/page-actions';
import { Button } from '@/components/ui';
import { useFormAction } from '@/lib/use-form-action';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';

/** Pick a .md, .mdx or .txt file; it becomes a new document and opens. */
export function ImportDocumentButton({ projectId }: { projectId: string }) {
  const [state, form, pending] = useFormAction(importPageAction);
  useRefreshOnSuccess(state, { toastErrors: true });
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <form {...form} ref={formRef}>
      <input type="hidden" name="projectId" value={projectId} />
      <input
        ref={inputRef}
        type="file"
        name="file"
        aria-label="Markdown or text file to import"
        accept={IMPORT_EXTENSIONS.map((extension) => `.${extension}`).join(',')}
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          if (event.target.files?.length) formRef.current?.requestSubmit();
        }}
      />
      <Button
        type="button"
        variant="secondary"
        disabled={pending}
        onClick={() => inputRef.current?.click()}
      >
        <Upload />
        {pending ? 'Importing…' : 'Import'}
      </Button>
    </form>
  );
}
