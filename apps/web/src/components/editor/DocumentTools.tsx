'use client';

import { useRef, useState } from 'react';
import { Download, FileCode, FileText, Printer, Upload } from 'lucide-react';
import { IMPORT_EXTENSIONS, IMPORT_MAX_BYTES } from '@radiona/shared';
import { Button, Menu, MenuItem } from '@/components/ui';
import { useToast } from '@/components/ui/Toast';
import { useDocumentIO } from './document-io';

/** What the tools need from the live editor, without tying them to its schema. */
export interface DocumentIO {
  toMarkdown: () => string;
  toHtml: () => Promise<string>;
  /** Insert a file's contents; resolves to what happened, for the toast. */
  importFile: (file: File) => Promise<string>;
}

/** "Launch plan: v2" → "launch-plan-v2". */
function fileSlug(title: string): string {
  const slug = title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return slug || 'document';
}

function download(name: string, type: string, body: string): void {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeHtml(text: string): string {
  return text.replace(
    /[&<>"]/g,
    (c) => `&${{ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot' }[c]};`,
  );
}

/** Import and Export for the open document; nothing until its editor has loaded. */
export function DocumentTools({
  pageId,
  title,
  canWrite,
}: {
  pageId: string;
  title: string;
  canWrite: boolean;
}) {
  const io = useDocumentIO(pageId);
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const name = fileSlug(title);
  if (!io) return null;
  const tools = io;

  async function importFile(file: File): Promise<void> {
    if (file.size > IMPORT_MAX_BYTES) {
      toast.error('That file is over 2 MB.');
      return;
    }
    setBusy(true);
    try {
      toast.ok(await tools.importFile(file));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'That file didn’t import.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-1">
      {canWrite ? (
        <>
          <input
            ref={input}
            type="file"
            aria-label="File to import into this document"
            accept={IMPORT_EXTENSIONS.map((extension) => `.${extension}`).join(',')}
            className="sr-only"
            tabIndex={-1}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void importFile(file);
            }}
          />
          <Button
            type="button"
            variant="ghost"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            <Upload />
            {busy ? 'Importing…' : 'Import'}
          </Button>
        </>
      ) : null}
      <Menu
        trigger={
          <Button type="button" variant="ghost">
            <Download />
            Export
          </Button>
        }
      >
        <MenuItem onClick={() => download(`${name}.md`, 'text/markdown', tools.toMarkdown())}>
          <FileText />
          Markdown (.md)
        </MenuItem>
        <MenuItem
          onClick={() =>
            void io
              .toHtml()
              .then((body) =>
                download(
                  `${name}.html`,
                  'text/html',
                  `<!doctype html>\n<html>\n<head>\n<meta charset="utf-8">\n<title>${escapeHtml(title)}</title>\n</head>\n<body>\n<h1>${escapeHtml(title)}</h1>\n${body}\n</body>\n</html>\n`,
                ),
              )
          }
        >
          <FileCode />
          HTML (.html)
        </MenuItem>
        <MenuItem
          onClick={() => window.open(`/print/pages/${pageId}?auto=1`, '_blank', 'noopener')}
        >
          <Printer />
          PDF (print)
        </MenuItem>
      </Menu>
    </div>
  );
}
