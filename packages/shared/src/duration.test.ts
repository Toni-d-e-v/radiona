import { describe, expect, it } from 'vitest';
import { durationInput, parseDuration } from './duration';

describe('parseDuration', () => {
  it.each([
    ['1', 60],
    ['1.5', 90],
    ['1,5', 90],
    ['.25', 15],
    ['1:30', 90],
    ['0:05', 5],
    ['1h 30m', 90],
    ['2h', 120],
    ['1.5h', 90],
    ['90m', 90],
    ['45 min', 45],
    [' 8 ', 480],
  ])('reads %s', (text, minutes) => {
    expect(parseDuration(text)).toBe(minutes);
  });

  it.each(['', '0', '-1', 'abc', '1:75', '1.5.2', '.', '1001', '1e3', 'h', 'm'])(
    'rejects %s',
    (text) => {
      expect(parseDuration(text)).toBeNull();
    },
  );

  it('round-trips every whole minute', () => {
    for (let minutes = 1; minutes <= 24 * 60; minutes += 1) {
      expect(parseDuration(durationInput(minutes))).toBe(minutes);
    }
  });
});
