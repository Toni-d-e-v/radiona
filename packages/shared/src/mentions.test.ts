import { describe, expect, it } from 'vitest';
import {
  encodeMentions,
  extractMentionEmails,
  extractMentionIds,
  mentionsToText,
  splitMentions,
} from './mentions';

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

describe('mention tokens', () => {
  const ana = '11111111-2222-4333-8444-555555555555';
  const marko = '66666666-7777-4888-8999-aaaaaaaaaaaa';

  it('encodes picked names, longest first, and leaves the rest alone', () => {
    const body = encodeMentions('@Ana Kovač and @Ana, ping @Marko. Email a@b.com stays.', [
      { label: 'Ana', userId: marko },
      { label: 'Ana Kovač', userId: ana },
    ]);
    expect(body).toBe(
      `@[Ana Kovač](${ana}) and @[Ana](${marko}), ping @Marko. Email a@b.com stays.`,
    );
    expect(extractMentionIds(body)).toEqual([ana, marko]);
  });

  it('does not double-encode', () => {
    const once = encodeMentions('hi @Ana', [{ label: 'Ana', userId: ana }]);
    expect(encodeMentions(once, [{ label: 'Ana', userId: ana }])).toBe(once);
  });

  it('reads back as text and as parts', () => {
    const body = `Thanks @[Ana Kovač](${ana})!`;
    expect(mentionsToText(body)).toBe('Thanks @Ana Kovač!');
    expect(splitMentions(body)).toEqual([
      { text: 'Thanks ' },
      { mention: { name: 'Ana Kovač', userId: ana } },
      { text: '!' },
    ]);
  });

  it('keeps the old email form working, but not inside tokens', () => {
    expect(extractMentionEmails(`@sam@acme.com and @[x@y.com](${ana})`)).toEqual(['sam@acme.com']);
  });
});
