import { describe, expect, it } from 'vitest';
import { ServerBlockNoteEditor } from '@blocknote/server-util';
import { editorSchema } from '@radiona/shared/editor';
import { linkFileBlocks } from './file-links';

const editor = ServerBlockNoteEditor.create({ schema: editorSchema });
const render = (url: string) =>
  editor.blocksToFullHTML([{ type: 'file', props: { url, name: 'Offer.pdf' } }] as Parameters<
    typeof editor.blocksToFullHTML
  >[0]);

describe('file blocks in static views', () => {
  it('link our own files', async () => {
    const html = linkFileBlocks(await render('/api/files/7f0c1e8a-3b8e-4a43-9a52-2d6f1f0e9c11'));
    expect(html).toContain(
      '<a class="bn-file-name" href="/api/files/7f0c1e8a-3b8e-4a43-9a52-2d6f1f0e9c11"',
    );
    expect(html).toContain('>Offer.pdf</a>');
  });

  it('never link anything but files and web addresses', async () => {
    const html = linkFileBlocks(await render('javascript:alert(1)'));
    expect(html).not.toContain('<a ');
  });
});
