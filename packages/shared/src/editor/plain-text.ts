/**
 * Flatten a BlockNote block tree into plaintext for full-text search. Used by the
 * collab server on every save and by the web app when it creates a page from
 * markdown, so both index a document the same way.
 */
export function blocksToPlainText(blocks: unknown): string {
  const lines: string[] = [];

  const readInline = (content: unknown): string => {
    if (typeof content === 'string') return content;
    if (!Array.isArray(content)) return '';
    return content
      .map((node) => {
        if (node && typeof node === 'object') {
          const record = node as Record<string, unknown>;
          if (typeof record.text === 'string') return record.text;
          const props =
            record.props && typeof record.props === 'object'
              ? (record.props as Record<string, unknown>)
              : {};
          // A mention reads as "@Name", so search finds who was mentioned.
          if (record.type === 'mention') {
            return typeof props.name === 'string' ? `@${props.name}` : '';
          }
          // A repository tag reads as its label.
          if (record.type === 'repoRef') {
            return typeof props.label === 'string' ? props.label : '';
          }
          // Links wrap their own inline content array.
          if (Array.isArray(record.content)) return readInline(record.content);
        }
        return '';
      })
      .join('');
  };

  const walk = (nodes: unknown): void => {
    if (!Array.isArray(nodes)) return;
    for (const node of nodes) {
      if (!node || typeof node !== 'object') continue;
      const record = node as Record<string, unknown>;
      // A code excerpt has no inline content: index its path and its lines.
      if (record.type === 'codeRef' && record.props && typeof record.props === 'object') {
        const { path, snippet } = record.props as Record<string, unknown>;
        if (typeof path === 'string' && path) lines.push(path);
        if (typeof snippet === 'string' && snippet.trim()) lines.push(snippet.trim());
      }
      const line = readInline(record.content).trim();
      if (line) lines.push(line);
      if (Array.isArray(record.children)) walk(record.children);
    }
  };

  walk(blocks);
  return lines.join('\n');
}
