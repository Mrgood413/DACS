import { describe, expect, it } from 'vitest';
import { hasMatchDurationElapsed } from './hasMatchDurationElapsed';

describe('hasMatchDurationElapsed', () => {
  it('kết thúc đúng tại mốc thời lượng trận', () => {
    expect(hasMatchDurationElapsed(899.9, 900)).toBe(false);
    expect(hasMatchDurationElapsed(900, 900)).toBe(true);
    expect(hasMatchDurationElapsed(901, 900)).toBe(true);
  });

  it('không kết thúc với thời gian không hữu hạn hoặc âm', () => {
    expect(hasMatchDurationElapsed(Number.NaN, 900)).toBe(false);
    expect(hasMatchDurationElapsed(-1, 900)).toBe(false);
  });
});
