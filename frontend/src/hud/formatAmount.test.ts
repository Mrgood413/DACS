import { describe, expect, it } from 'vitest';
import { formatAmount } from './formatAmount';

describe('formatAmount', () => {
  it.each([
    [0, '0'],
    [999, '999'],
    [1000, '1k'],
    [1599, '1.5k'],
    [999_999, '999.9k'],
    [1_000_000, '1m'],
    [2_350_000, '2.3m'],
    [1_200_000_000, '1.2b'],
  ])('%i → %s', (amount, text) => {
    expect(formatAmount(amount)).toBe(text);
  });
});
