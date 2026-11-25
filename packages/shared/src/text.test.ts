import { describe, expect, it } from 'vitest';
import { contentDisposition, escapeHtml, isUuid, splitSnippet } from './text';

describe('text helpers', () => {
  it('validates uuids', () => {
    expect(isUuid('215dee97-49ba-492f-b713-590803c5914d')).toBe(true);
    expect(isUuid('abc')).toBe(false);
  });
  it('escapes html', () => {
    expect(escapeHtml('<svg/onload=x>"&\'')).toBe('&lt;svg/onload=x&gt;&quot;&amp;&#39;');
  });
  it('splits a snippet into plain and matched text', () => {
    expect(splitSnippet('a \uE000hit\uE001 <b>')).toEqual([
      { text: 'a ', match: false },
      { text: 'hit', match: true },
      { text: ' <b>', match: false },
    ]);
  });
  it('produces a Latin-1 safe content-disposition', () => {
    const value = contentDisposition('ponuda-čšž "1".pdf');
    expect(/^[\x20-\x7e]*$/.test(value)).toBe(true);
    expect(value).toContain("filename*=UTF-8''ponuda-%C4%8D");
  });
});
