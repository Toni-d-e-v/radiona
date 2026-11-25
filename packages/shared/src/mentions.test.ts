import { describe, expect, it } from 'vitest';
import { extractMentionEmails } from './mentions';

describe('extractMentionEmails', () => {
  it('extracts a single mention', () => {
    expect(extractMentionEmails('hey @sam@acme.com please review')).toEqual(['sam@acme.com']);
  });
  it('extracts multiple and dedupes case-insensitively', () => {
    expect(extractMentionEmails('@a@x.com and @b@y.io and again @A@x.com')).toEqual([
      'a@x.com',
      'b@y.io',
    ]);
  });
  it('returns empty when there are no mentions', () => {
    expect(extractMentionEmails('no mentions here')).toEqual([]);
  });
});
