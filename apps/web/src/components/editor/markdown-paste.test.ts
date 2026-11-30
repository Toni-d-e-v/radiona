import { describe, expect, it } from 'vitest';
import {
  cleanNotionCode,
  hasFencedCode,
  looksLikeMarkdown,
  normalizeLineEndings,
} from './markdown-paste';

const crlf = (text: string) => text.replace(/\n/g, '\r\n');

describe('markdown paste detection', () => {
  const doc = '**User Model**\n\n```jsx\n{\n  userId: String, // id\n}\n```\n';

  it('recognizes a fenced block copied on Windows, once line endings are normalized', () => {
    expect(looksLikeMarkdown(normalizeLineEndings(crlf(doc)))).toBe(true);
  });

  it.each([
    ['heading', '# Title\n\nText'],
    ['bullets', '- one\n- two'],
    ['numbers', '1. one\n2. two'],
    ['table', '| a | b |\n| --- | --- |\n| 1 | 2 |'],
    ['quote', '> said'],
    ['link', 'see [docs](https://example.com)'],
    ['bold', 'this is **important** here'],
    ['inline code', 'run `pnpm dev` now'],
    ['tilde fence', '~~~\ncode\n~~~'],
  ])('recognizes %s', (_name, text) => {
    expect(looksLikeMarkdown(text)).toBe(true);
  });

  it.each([
    ['prose', 'Just a sentence, with a comma.\nAnd another line.'],
    ['an unclosed fence', '```jsx\nconst a = 1;'],
    ['a lone dash line', '- just one item'],
    ['an email', 'write to me@example.com'],
    ['arithmetic', '2 * 3 = 6'],
  ])('leaves %s alone', (_name, text) => {
    expect(looksLikeMarkdown(text)).toBe(false);
  });

  it('normalizes every kind of line ending', () => {
    expect(normalizeLineEndings('a\r\nb\rc\nd')).toBe('a\nb\nc\nd');
  });
});

describe('cleanNotionCode', () => {
  const notion = [
    '### Security Headers',
    '',
    '```jsx \\',
    'app.use(helmet({ \\',
    'contentSecurityPolicy: false \\',
    '}));',
    '',
    '```',
  ].join('\n');

  it('drops Notion’s line markers, from the language too', () => {
    expect(cleanNotionCode(notion)).toBe(
      [
        '### Security Headers',
        '',
        '```jsx',
        'app.use(helmet({',
        'contentSecurityPolicy: false',
        '}));',
        '```',
      ].join('\n'),
    );
  });

  it('keeps real line continuations in ordinary code blocks', () => {
    const shell = ['```sh', 'docker run \\', '  -p 80:80 nginx', '```'].join('\n');
    expect(cleanNotionCode(shell)).toBe(shell);
  });

  it('leaves text outside code alone', () => {
    const text = 'First line \\\nsecond line';
    expect(cleanNotionCode(text)).toBe(text);
  });
});

describe('hasFencedCode', () => {
  it('finds a fence even with Notion’s markers', () => {
    expect(hasFencedCode('Intro\n\n``` \\\nbackend/ \\\n```\n')).toBe(true);
    expect(hasFencedCode('Use ``` to start code')).toBe(false);
  });
});
