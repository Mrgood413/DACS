import { describe, expect, it } from 'vitest';
import { getNextWaveIndex } from './getNextWaveIndex';

describe('getNextWaveIndex', () => {
  it('chuyển sang wave kế tiếp và lặp lại từ đầu lịch', () => {
    expect(getNextWaveIndex(0, 3)).toBe(1);
    expect(getNextWaveIndex(2, 3)).toBe(0);
  });

  it('trả 0 khi lịch wave rỗng hoặc chỉ số không hợp lệ', () => {
    expect(getNextWaveIndex(0, 0)).toBe(0);
    expect(getNextWaveIndex(Number.NaN, 3)).toBe(0);
  });
});
