import { describe, expect, it } from 'vitest';
import { APP_NAME, VISIBILITY_LADDER } from './index';

describe('shared constants', () => {
  it('names the product', () => {
    expect(APP_NAME).toBe('radiona');
  });

  it('orders the visibility ladder least- to most-exposed', () => {
    expect(VISIBILITY_LADDER).toEqual(['private', 'internal', 'client', 'public']);
  });
});
